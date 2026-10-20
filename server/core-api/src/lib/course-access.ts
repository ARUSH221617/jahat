import { prisma } from '../database/index.js';

/** Only the ADMIN role bypasses course ownership checks. */
export function isAdminRole(role?: string | null): boolean {
  return role?.toUpperCase() === 'ADMIN';
}

/**
 * Resolves paid course access for a user, including direct course purchases
 * and purchases of bundles that contain the course.
 */
export async function userHasCourseAccess(
  userId: string,
  courseId: string
): Promise<boolean> {
  if (!userId || !courseId) return false;

  const access = await prisma.order.findFirst({
    where: {
      userId,
      status: { in: ['COMPLETED', 'SUCCESS'] },
      items: {
        some: {
          product: {
            OR: [
              { courses: { some: { id: courseId } } },
              {
                bundleItems: {
                  some: { courses: { some: { id: courseId } } },
                },
              },
            ],
          },
        },
      },
    },
    select: { id: true },
  });

  return Boolean(access);
}
