import type { Prisma, PrismaClient } from '../generated/prisma/client.js';

/** Either the client or a transaction, so services can run inside a caller's transaction. */
export type Db = PrismaClient | Prisma.TransactionClient;
