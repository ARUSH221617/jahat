import Prisma from '@prisma/client';
import pg from 'pg';

export const prisma = new Prisma.PrismaClient();

export async function checkPgVector(): Promise<boolean> {
  try {
    const result = await prisma.$queryRaw<Array<{ installed: boolean }>>`
      SELECT EXISTS (
        SELECT 1 FROM pg_extension WHERE extname = 'vector'
      ) as installed;
    `;
    return result[0]?.installed ?? false;
  } catch (error) {
    console.error('Failed to check pgvector extension:', error);
    return false;
  }
}
