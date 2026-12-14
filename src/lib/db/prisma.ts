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

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaSchemaSignature: string | undefined;
};

let prodPrisma: PrismaClient | undefined;

/**
 * Returns the singleton PrismaClient configured with the Neon Serverless driver adapter.
 * Recreates the dev singleton automatically if the generated schema signature changes after HMR.
 */
export function getPrisma(): PrismaClient {
  if (process.env.NODE_ENV !== 'production') {
    if (
      !globalForPrisma.prisma ||
      globalForPrisma.prismaSchemaSignature !== CURRENT_SCHEMA_SIGNATURE
    ) {
      if (globalForPrisma.prisma) {
        void globalForPrisma.prisma.$disconnect().catch(() => {});
      }
      const adapter = new PrismaNeon({ connectionString: getDatabaseUrl() });
      globalForPrisma.prisma = new PrismaClient({ adapter });
      globalForPrisma.prismaSchemaSignature = CURRENT_SCHEMA_SIGNATURE;
    }
    return globalForPrisma.prisma;
  }

  if (!prodPrisma) {
    const adapter = new PrismaNeon({ connectionString: getDatabaseUrl() });
    prodPrisma = new PrismaClient({ adapter });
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
