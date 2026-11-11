import Prisma from '@prisma/client';
export const prisma = new Prisma.PrismaClient();
export async function checkPgVector() {
    try {
        const result = await prisma.$queryRaw `
      SELECT EXISTS (
        SELECT 1 FROM pg_extension WHERE extname = 'vector'
      ) as installed;
    `;
        return result[0]?.installed ?? false;
    }
    catch (error) {
        console.error('Failed to check pgvector extension:', error);
        return false;
    }
}
