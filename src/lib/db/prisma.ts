import { PrismaNeon } from '@prisma/adapter-neon';
import { Prisma, PrismaClient } from '@/generated/prisma/client';

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL environment variable is not set. Add it to .env.local or your deployment environment.'
    );
  }
  return url;
}

const CURRENT_SCHEMA_SIGNATURE = [
  Object.keys(Prisma.ModelName).join(','),
  Object.keys(Prisma.SavedLinkScalarFieldEnum).join(','),
  Object.keys(Prisma.SourceScalarFieldEnum).join(','),
  Object.keys(Prisma.ProjectScalarFieldEnum).join(','),
  Object.keys(Prisma.TaskScalarFieldEnum).join(','),
].join('|');

const POOL_CONFIG = {
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
} as const;

const TRANSACTION_OPTIONS = {
  maxWait: 10_000,
  timeout: 15_000,
} as const;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaNeon(
    {
      connectionString: getDatabaseUrl(),
      ...POOL_CONFIG,
    },
    {
      onPoolError: err => {
        console.error('Neon pool error:', err.message);
      },
      onConnectionError: err => {
        console.error('Neon connection error:', err.message);
      },
    }
  );
  return new PrismaClient({
    adapter,
    transactionOptions: TRANSACTION_OPTIONS,
  });
}

const globalForPrisma = globalThis as unknown as {
  prismaClientsBySignature: Map<string, PrismaClient> | undefined;
};

let prodPrisma: PrismaClient | undefined;

/**
 * Returns the singleton PrismaClient configured with the Neon Serverless driver adapter.
 * In development, instances are keyed by generated schema signature so concurrent Turbopack
 * HMR chunks never disconnect or ping-pong each other's active Neon pools. Idle connections
 * are automatically released by `idleTimeoutMillis`.
 */
export function getPrisma(): PrismaClient {
  if (process.env.NODE_ENV !== 'production') {
    if (!globalForPrisma.prismaClientsBySignature) {
      globalForPrisma.prismaClientsBySignature = new Map();
    }
    const existing = globalForPrisma.prismaClientsBySignature.get(CURRENT_SCHEMA_SIGNATURE);
    if (existing) {
      return existing;
    }
    const client = createPrismaClient();
    globalForPrisma.prismaClientsBySignature.set(CURRENT_SCHEMA_SIGNATURE, client);
    return client;
  }

  if (!prodPrisma) {
    prodPrisma = createPrismaClient();
  }
  return prodPrisma;
}

export function getPrismaErrorCode(error: unknown): string | undefined {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return error.code;
  }
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }
  return undefined;
}
