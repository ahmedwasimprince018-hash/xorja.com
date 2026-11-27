import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";

type CloudflareBindingEnv = {
  DATABASE_URL?: string;
  HYPERDRIVE?: { connectionString?: string };
};

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  prismaUrl: string | undefined;
};

// Keep one PrismaClient per Cloudflare request ExecutionContext so sockets are not
// shared across concurrent isolates in workerd.
const requestPrismaClients = new WeakMap<object, PrismaClient>();

function getRuntimeCloudflareContext(): { env?: CloudflareBindingEnv; ctx?: object } | null {
  try {
    const context = getCloudflareContext();
    return {
      env: context?.env as CloudflareBindingEnv | undefined,
      ctx: context?.ctx as object | undefined,
    };
  } catch {
    return null;
  }
}

function resolveDatabaseUrl(cfEnv?: CloudflareBindingEnv): string {
  const url =
    cfEnv?.HYPERDRIVE?.connectionString ||
    cfEnv?.DATABASE_URL ||
    process.env.DATABASE_URL ||
    "";

  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Set DATABASE_URL (PostgreSQL connection string) or bind HYPERDRIVE in Cloudflare Workers."
    );
  }
  return url;
}

function createPrismaClientForUrl(connectionString: string, isWorkerRequest: boolean): PrismaClient {
  const isPostgres =
    connectionString.startsWith("postgresql://") ||
    connectionString.startsWith("postgres://");

  if (isPostgres) {
    const adapter = new PrismaPg({
      connectionString,
      max: isWorkerRequest ? 1 : 5,
    });
    return new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }

  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export function getPrismaClient(): PrismaClient {
  const cfContext = getRuntimeCloudflareContext();
  const dbUrl = resolveDatabaseUrl(cfContext?.env);

  if (cfContext?.ctx) {
    const existing = requestPrismaClients.get(cfContext.ctx);
    if (existing) return existing;
    const client = createPrismaClientForUrl(dbUrl, true);
    requestPrismaClients.set(cfContext.ctx, client);
    return client;
  }

  if (globalForPrisma.prisma && globalForPrisma.prismaUrl === dbUrl) {
    return globalForPrisma.prisma;
  }

  const client = createPrismaClientForUrl(dbUrl, false);
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
    globalForPrisma.prismaUrl = dbUrl;
  }
  return client;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
