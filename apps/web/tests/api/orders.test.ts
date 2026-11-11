/**
 * @jest-environment node
 */

import { POST } from "@/app/api/orders/route";
import { GET as getOrderById } from "@/app/api/orders/[id]/route";
import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("@/lib/zarinpal", () => {
  return jest.fn().mockImplementation(() => ({
    sandbox: false,
    paymentRequest: jest.fn().mockResolvedValue({
      status: 100,
      authority: "A00000000000000000000000000000000000",
    }),
    wasSuccessfull: jest.fn().mockReturnValue(true),
    getAuthority: jest.fn().mockReturnValue("A00000000000000000000000000000000000"),
    getRedirectURL: jest.fn().mockReturnValue("https://payment.zarinpal.com/pg/StartPay/A00000000000000000000000000000000000"),
    translateError: jest.fn(),
  }));
});

jest.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: jest.fn(),
    },
    product: {
      findMany: jest.fn(),
    },
    course: {
      findMany: jest.fn(),
    },
    book: {
      findMany: jest.fn(),
    },
    podcast: {
      findMany: jest.fn(),
    },
    coupon: {
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    setting: {
      findUnique: jest.fn(),
    },
    order: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      create: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe("Order API & Security [US1]", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (db.order.findMany as jest.Mock).mockResolvedValue([]);
  });

  describe("GET /api/orders/[id] - IDOR Protection", () => {
    it("returns 401 if user is unauthenticated", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      const req = new Request("http://localhost/api/orders/order_123");
      const res = await getOrderById(req as any, { params: Promise.resolve({ id: "order_123" }) });
      expect(res.status).toBe(401);
    });

    it("returns 403 if authenticated user is not the order owner and not admin", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_attacker", role: "USER" } });
      (db.order.findUnique as jest.Mock).mockResolvedValue({
        id: "order_123",
        userId: "user_victim",
        items: [],
      });
      const req = new Request("http://localhost/api/orders/order_123");
      const res = await getOrderById(req as any, { params: Promise.resolve({ id: "order_123" }) });
      expect(res.status).toBe(403);
    });

    it("returns 200 if authenticated user owns the order", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_owner", role: "USER" } });
      (db.order.findUnique as jest.Mock).mockResolvedValue({
        id: "order_123",
        userId: "user_owner",
        totalPrice: 100000,
        items: [],
      });
      const req = new Request("http://localhost/api/orders/order_123");
      const res = await getOrderById(req as any, { params: Promise.resolve({ id: "order_123" }) });
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.id).toBe("order_123");
    });
  });

  describe("POST /api/orders - Pricing & Validations", () => {
    it("returns 401 if user is unauthenticated", async () => {
      (auth as jest.Mock).mockResolvedValue(null);
      const req = new Request("http://localhost/api/orders", {
        method: "POST",
        body: JSON.stringify({ items: [] }),
      });

      const res = await POST(req as any);
      expect(res.status).toBe(401);
    });

    it("returns 400 when attempting duplicate purchase of already-owned course", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_123" } });
      (db.user.findUnique as jest.Mock).mockResolvedValue({ id: "user_123" });
      (db.product.findMany as jest.Mock)
        .mockResolvedValueOnce([
          { id: "prod_course_1", price: 100000, type: "COURSE", courses: [{ id: "course_1" }] },
        ])
        .mockResolvedValueOnce([
          { id: "prod_course_1", type: "COURSE", courses: [{ id: "course_1" }], bundleItems: [] },
        ]);

      // User already has a SUCCESS order for this course
      (db.order.findMany as jest.Mock).mockResolvedValueOnce([
        {
          items: [
            {
              productId: "prod_course_1",
              product: {
                id: "prod_course_1",
                type: "COURSE",
                courses: [{ id: "course_1" }],
                bundleItems: [],
              },
            },
          ],
        },
      ]);

      const req = new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ id: "prod_course_1", quantity: 1 }],
          firstName: "Ali",
          lastName: "Rezaei",
          phone: "09121111111",
        }),
      });
      (req as any).nextUrl = { origin: "http://localhost" };

      const res = await POST(req as any);
      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toContain("خریداری کرده‌اید");
    });

    it("clamps digital product quantity to 1 and calculates promotional discount correctly", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_123" } });
      (db.user.findUnique as jest.Mock).mockResolvedValue({ id: "user_123" });
      (db.product.findMany as jest.Mock)
        .mockResolvedValueOnce([
          {
            id: "prod_promo",
            price: 500000,
            type: "COURSE",
            courses: [
              {
                id: "c_promo",
                features: {
                  discountPrice: 350000,
                },
              },
            ],
          },
        ])
        .mockResolvedValueOnce([
          { id: "prod_promo", type: "COURSE", courses: [{ id: "c_promo" }], bundleItems: [] },
        ]);

      (db.order.findMany as jest.Mock).mockResolvedValue([]);
      (db.setting.findUnique as jest.Mock).mockImplementation(async ({ where }: { where: { key: string } }) => {
        if (where.key === "zarinpalMerchantId") {
          return { value: "12345678-1234-1234-1234-123456789012" };
        }
        return null;
      });

      let createdOrderItem: any = null;
      (db.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const tx = {
          order: {
            create: jest.fn().mockResolvedValue({ id: "order_promo_1" }),
          },
          orderItem: {
            create: jest.fn().mockImplementation((data) => {
              createdOrderItem = data.data;
              return Promise.resolve(createdOrderItem);
            }),
          },
          coupon: {
            updateMany: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(tx);
      });
      (db.order.update as jest.Mock).mockResolvedValue({});

      // Requesting quantity of 5 for digital course
      const req = new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ id: "prod_promo", quantity: 5 }],
          firstName: "John",
          lastName: "Doe",
          phone: "09123456789",
        }),
      });
      (req as any).nextUrl = { origin: "http://localhost" };

      const res = await POST(req as any);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data.totalPrice).toBe(350000);
      expect(createdOrderItem.quantity).toBe(1);
      expect(createdOrderItem.price).toBe(350000);
    });

    it("returns order price fields when creating a free order", async () => {
      (auth as jest.Mock).mockResolvedValue({ user: { id: "user_123" } });
      (db.user.findUnique as jest.Mock).mockResolvedValue({ id: "user_123" });
      (db.product.findMany as jest.Mock)
        .mockResolvedValueOnce([{ id: "prod_1", price: 100000, type: "COURSE", courses: [] }])
        .mockResolvedValueOnce([{ id: "prod_1", type: "COURSE", courses: [], bundleItems: [] }]);

      (db.order.findMany as jest.Mock).mockResolvedValue([]);
      (db.coupon.findUnique as jest.Mock).mockResolvedValue({
        code: "DISCOUNT100",
        discountPercent: 100,
        active: true,
        expiresAt: null,
        maxUses: null,
        uses: 0,
      });
      (db.setting.findUnique as jest.Mock).mockResolvedValue(null);
      (db.$transaction as jest.Mock).mockImplementation(async (callback) => {
        const tx = {
          order: {
            create: jest.fn().mockResolvedValue({ id: "order_123" }),
          },
          orderItem: {
            create: jest.fn().mockResolvedValue({}),
          },
          coupon: {
            findUnique: jest.fn().mockResolvedValue({
              id: "coupon_1",
              code: "DISCOUNT100",
              maxUses: null,
              uses: 0,
            }),
            update: jest.fn().mockResolvedValue({}),
            updateMany: jest.fn().mockResolvedValue({}),
          },
        };
        return callback(tx);
      });

      const req = new Request("http://localhost/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: [{ id: "prod_1", quantity: 1 }],
          couponCode: "DISCOUNT100",
          firstName: "John",
          lastName: "Doe",
          phone: "09123456789",
        }),
      });
      (req as any).nextUrl = { origin: "http://localhost" };

      const res = await POST(req as any);
      expect(res.status).toBe(201);
      const data = await res.json();
      expect(data).toMatchObject({
        id: "order_123",
        totalPrice: 100000,
        discountAmount: 100000,
        priceAfterDiscount: 0,
        redirectUrl: "/cart/complete?orderId=order_123&refId=FREE",
      });
    });
  });
});
