/**
 * @jest-environment node
 */

import { POST } from "@/app/api/orders/route";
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
    },
    setting: {
      findUnique: jest.fn(),
    },
    order: {
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

describe("POST /api/orders", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 if user is unauthenticated", async () => {
    (auth as jest.Mock).mockResolvedValue(null);
    const req = new Request("http://localhost/api/orders", {
      method: "POST",
      body: JSON.stringify({ items: [] }),
    });

    const res = await POST(req as any);
    expect(res.status).toBe(401);
  });

  it("returns order price fields when creating a free order", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "user_123" } });
    (db.user.findUnique as jest.Mock).mockResolvedValue({ id: "user_123" });
    (db.product.findMany as jest.Mock).mockResolvedValue([
      { id: "prod_1", price: 100000 },
    ]);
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
          update: jest.fn().mockResolvedValue({}),
        },
      };
      return callback(tx);
    });

    const req = new Request("http://localhost/api/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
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

  it("returns order price fields when creating a paid order with ZarinPal", async () => {
    (auth as jest.Mock).mockResolvedValue({ user: { id: "user_123" } });
    (db.user.findUnique as jest.Mock).mockResolvedValue({ id: "user_123" });
    (db.product.findMany as jest.Mock).mockResolvedValue([
      { id: "prod_1", price: 200000 },
    ]);
    (db.coupon.findUnique as jest.Mock).mockResolvedValue({
      code: "DISCOUNT20",
      discountPercent: 20,
      active: true,
      expiresAt: null,
      maxUses: null,
      uses: 0,
    });
    (db.setting.findUnique as jest.Mock).mockImplementation(async ({ where }: { where: { key: string } }) => {
      if (where.key === "zarinpalMerchantId") {
        return { value: "12345678-1234-1234-1234-123456789012" };
      }
      return null;
    });
    (db.$transaction as jest.Mock).mockImplementation(async (callback) => {
      const tx = {
        order: {
          create: jest.fn().mockResolvedValue({ id: "order_456" }),
        },
        orderItem: {
          create: jest.fn().mockResolvedValue({}),
        },
        coupon: {
          update: jest.fn().mockResolvedValue({}),
        },
      };
      return callback(tx);
    });
    (db.order.update as jest.Mock).mockResolvedValue({});

    const req = new Request("http://localhost/api/orders", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        items: [{ id: "prod_1", quantity: 1 }],
        couponCode: "DISCOUNT20",
        firstName: "Jane",
        lastName: "Doe",
        phone: "09123456789",
      }),
    });
    (req as any).nextUrl = { origin: "http://localhost" };

    const res = await POST(req as any);
    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data).toMatchObject({
      id: "order_456",
      totalPrice: 200000,
      discountAmount: 40000,
      priceAfterDiscount: 160000,
      redirectUrl: "https://payment.zarinpal.com/pg/StartPay/A00000000000000000000000000000000000",
    });
  });
});
