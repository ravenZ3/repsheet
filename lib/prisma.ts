import { PrismaClient } from "@prisma/client";

// One client per process. In development, Next's hot reload re-evaluates this
// module, so the client is cached on globalThis to avoid opening a new
// connection pool on every edit.
declare global {
  var prisma: PrismaClient | undefined;
}

const prisma = globalThis.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}

export default prisma;
