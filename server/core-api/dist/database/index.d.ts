import Prisma from '@prisma/client';
export declare const prisma: Prisma.PrismaClient<Prisma.Prisma.PrismaClientOptions, never, import("@prisma/client/runtime/library").DefaultArgs>;
export declare function checkPgVector(): Promise<boolean>;
