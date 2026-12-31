import { db } from "@/lib/db";

// Native checkout uses COMPLETED for free enrollment and verified gateway returns.
export const entitledOrder = {
  OR: [
    { status: { in: ["SUCCESS", "PAID"] } },
    { status: "COMPLETED", priceAfterDiscount: 0 },
    {
      status: "COMPLETED",
      paymentRefId: { not: null },
      NOT: [{ paymentRefId: { startsWith: "DEV_REF_" } }, { paymentRefId: "" }, {paymentRefId:"undefined"}],
    },
  ],
};
/**
 * Checks if a user has an active, paid enrollment for a given course ID,
 * including direct course purchase, bundle purchase, or admin privileges.
 */
export async function checkUserCourseAccess(
  userId: string,
  courseId: string,
  isAdmin: boolean = false
): Promise<boolean> {
  if (isAdmin) return true;
  if (!userId || !courseId) return false;

  // 1. Direct course purchase check in SUCCESS orders
  const directOrder = await db.order.findFirst({
    where: {
      userId,
      ...entitledOrder,
      items: {
        some: {
          product: {
            courses: { some: { id: courseId } },
          },
        },
      },
    },
    select: { id: true },
  });

  if (directOrder) return true;

  // 2. Bundle purchase check: user bought a BUNDLE product whose bundleItems contain a product with this course
  const bundleOrder = await db.order.findFirst({
    where: {
      userId,
      ...entitledOrder,
      items: {
        some: {
          product: {
            bundleItems: {
              some: {
                courses: { some: { id: courseId } },
              },
            },
          },
        },
      },
    },
    select: { id: true },
  });

  if (bundleOrder) return true;

  return false;
}

/**
 * Checks if a user already owns any of the products specified by productIds.
 * Used at checkout to prevent duplicate purchases.
 */
export async function checkUserOwnedProducts(
  userId: string,
  productIds: string[]
): Promise<{ hasOwned: boolean; ownedProductIds: string[] }> {
  if (!userId || productIds.length === 0) {
    return { hasOwned: false, ownedProductIds: [] };
  }

  // Find all products user already purchased in SUCCESS/PAID orders
  const paidOrders = await db.order.findMany({
    where: {
      userId,
      ...entitledOrder,
    },
    select: {
      items: {
        select: {
          productId: true,
          product: {
            select: {
              id: true,
              type: true,
              courses: { select: { id: true } },
              bundleItems: {
                select: {
                  id: true,
                  courses: { select: { id: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const ownedDirectProductIds = new Set<string>();
  const ownedCourseIds = new Set<string>();

  for (const order of paidOrders) {
    for (const item of order.items) {
      if (item.productId) ownedDirectProductIds.add(item.productId);
      if (item.product?.id) ownedDirectProductIds.add(item.product.id);
      if (item.product?.courses) {
        for (const c of item.product.courses) ownedCourseIds.add(c.id);
      }
      if (item.product?.bundleItems) {
        for (const bp of item.product.bundleItems) {
          ownedDirectProductIds.add(bp.id);
          if (bp.courses) {
            for (const c of bp.courses) ownedCourseIds.add(c.id);
          }
        }
      }
    }
  }

  // Check which candidate productIds match
  const candidateProducts = await db.product.findMany({
    where: { id: { in: productIds } },
    select: {
      id: true,
      courses: { select: { id: true } },
      bundleItems: {
        select: {
          id: true,
          courses: { select: { id: true } },
        },
      },
    },
  });

  const duplicateProductIds: string[] = [];

  for (const cp of candidateProducts) {
    if (ownedDirectProductIds.has(cp.id)) {
      duplicateProductIds.push(cp.id);
      continue;
    }
    // Check if any direct course or nested bundle course is already owned
    const hasOwnedCourse = cp.courses?.some((c) => ownedCourseIds.has(c.id));
    const hasOwnedBundleItem = cp.bundleItems?.some(
      (bp) =>
        ownedDirectProductIds.has(bp.id) ||
        bp.courses?.some((c) => ownedCourseIds.has(c.id))
    );
    if (hasOwnedCourse || hasOwnedBundleItem) {
      duplicateProductIds.push(cp.id);
      continue;
    }
  }

  return {
    hasOwned: duplicateProductIds.length > 0,
    ownedProductIds: duplicateProductIds,
  };
}

/**
 * Returns total count of accessible courses for a student, including bundle items.
 */
export async function getUserTotalAccessibleCoursesCount(userId: string): Promise<number> {
  if (!userId) return 0;

  const paidOrders = await db.order.findMany({
    where: {
      userId,
      ...entitledOrder,
    },
    select: {
      items: {
        select: {
          product: {
            select: {
              courses: { select: { id: true } },
              bundleItems: {
                select: {
                  courses: { select: { id: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  const accessibleCourseIds = new Set<string>();
  for (const order of paidOrders) {
    for (const item of order.items) {
      if (item.product?.courses) {
        for (const c of item.product.courses) accessibleCourseIds.add(c.id);
      }
      if (item.product?.bundleItems) {
        for (const bp of item.product.bundleItems) {
          if (bp.courses) {
            for (const c of bp.courses) accessibleCourseIds.add(c.id);
          }
        }
      }
    }
  }

  return accessibleCourseIds.size;
}
