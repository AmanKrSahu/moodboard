import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import tls from 'node:tls';
import { spawn } from 'node:child_process';
import { config as loadEnv } from 'dotenv';

loadEnv({ path: path.resolve(process.cwd(), '.env.local') });
loadEnv({ path: path.resolve(process.cwd(), '.env') });

const PRISMA_CLI_ENTRY = path.resolve(process.cwd(), 'node_modules/prisma/build/index.js');
const PG_SSL_REQUEST_CODE = 80877103;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function runPrisma(args: string[], env: NodeJS.ProcessEnv, onDone?: () => void) {
  const child = spawn(process.execPath, [PRISMA_CLI_ENTRY, ...args], {
    stdio: 'inherit',
    env,
  });

  const forwardSignal = (signal: NodeJS.Signals) => {
    if (!child.killed) {
      child.kill(signal);
    }
  };

  process.on('SIGINT', forwardSignal);
  process.on('SIGTERM', forwardSignal);

  child.on('error', err => {
    process.off('SIGINT', forwardSignal);
    process.off('SIGTERM', forwardSignal);
    onDone?.();
    console.error('Failed to start Prisma CLI:', err.message);
    process.exit(1);
  });

  child.on('exit', code => {
    process.off('SIGINT', forwardSignal);
    process.off('SIGTERM', forwardSignal);
    onDone?.();
    process.exit(code ?? 1);
  });
}

async function main() {
  const prismaArgs = process.argv.slice(2);
  if (prismaArgs.length === 0) {
    console.error('Usage: tsx prisma/with-ipv4-bridge.ts <prisma args...>');
    process.exit(1);
  }

  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    runPrisma(prismaArgs, process.env);
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    runPrisma(prismaArgs, process.env);
    return;
  }

  const isLocal = LOOPBACK_HOSTS.has(parsedUrl.hostname.toLowerCase());
  const sslMode = parsedUrl.searchParams.get('sslmode')?.toLowerCase();
  if (isLocal || sslMode === 'disable') {
    runPrisma(prismaArgs, process.env);
    return;
  }

  // Use the unpooled/direct host for Prisma schema engine operations on Neon.
  const directHost = parsedUrl.hostname.replace('-pooler.', '.');
  const remotePort = Number(parsedUrl.port || 5432);

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(directHost, { all: true });
  } catch {
    runPrisma(prismaArgs, process.env);
    return;
  }

  const hasIpv6 = records.some(r => r.family === 6);
  const ipv4Record = records.find(r => r.family === 4);

  // Only bridge when DNS returns IPv6 alongside an IPv4 address (the case that triggers
  // P1001 timeouts in Prisma's Rust schema engine when IPv6 TCP 5432 is blackholed).
  if (!hasIpv6 || !ipv4Record) {
    runPrisma(prismaArgs, process.env);
    return;
  }

  const targetIp = ipv4Record.address;

  const server = net.createServer(clientSock => {
    // Hold client startup bytes until the upstream TLS 1.3 handshake completes.
    clientSock.pause();

    const upstreamRaw = net.createConnection({ host: targetIp, port: remotePort });
    let upstreamTls: tls.TLSSocket | null = null;
    let closed = false;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      clientSock.destroy();
      upstreamTls?.destroy();
      upstreamRaw.destroy();
    };

    clientSock.on('error', cleanup);
    clientSock.on('close', cleanup);
    upstreamRaw.on('error', cleanup);

    upstreamRaw.once('connect', () => {
      const sslRequest = Buffer.alloc(8);
      sslRequest.writeInt32BE(8, 0);
      sslRequest.writeInt32BE(PG_SSL_REQUEST_CODE, 4);
      upstreamRaw.write(sslRequest);
    });

    upstreamRaw.once('data', resp => {
      if (resp[0] !== 0x53) {
        // Server did not accept SSL ('S') — refuse rather than downgrading to plaintext.
        console.error('Upstream PostgreSQL server refused TLS upgrade.');
        cleanup();
        return;
      }

      upstreamTls = tls.connect({
        socket: upstreamRaw,
        servername: directHost,
        rejectUnauthorized: true,
      });

      upstreamTls.on('error', cleanup);
      upstreamTls.on('close', cleanup);
      upstreamTls.once('secureConnect', () => {
        clientSock.pipe(upstreamTls!);
        upstreamTls!.pipe(clientSock);
        clientSock.resume();
      });
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    runPrisma(prismaArgs, process.env);
    return;
  }

  const localUrl = new URL(parsedUrl.toString());
  localUrl.hostname = '127.0.0.1';
  localUrl.port = String(address.port);
  // Plaintext applies strictly to the ephemeral 127.0.0.1 loopback hop;
  // upstream to the database always uses verified TLS with the original SNI hostname.
  localUrl.searchParams.set('sslmode', 'disable');
  localUrl.searchParams.delete('channel_binding');

  runPrisma(prismaArgs, { ...process.env, DATABASE_URL: localUrl.toString() }, () => {
    server.close();
  });
}

main().catch(err => {
  console.error('IPv4 bridge error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
