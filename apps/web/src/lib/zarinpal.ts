export default class Zarinpal {
  private merchantId: string;
  public sandbox: boolean;

  constructor(merchantId: string, sandbox: boolean = false) {
    this.merchantId = merchantId;
    this.sandbox = sandbox;
  }

  // Payment request
  async paymentRequest(options: {
    amount: number;
    description: string;
    callback_url: string;
    mobile?: string;
    email?: string;
    currency?: string;
  }) {
    const baseUrl = this.sandbox 
      ? "https://sandbox.zarinpal.com/pg/v4/payment/request.json" 
      : "https://payment.zarinpal.com/pg/v4/payment/request.json";
    
    const payload = {
      merchant_id: this.merchantId,
      amount: options.amount,
      description: options.description,
      callback_url: options.callback_url,
      currency: options.currency || "IRT",
      metadata: {
        mobile: options.mobile || "",
        email: options.email || "",
      },
    };

    try {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let responseJson: any = null;
      try {
        responseJson = JSON.parse(responseText);
      } catch {
        // Not JSON
      }

      if (!response.ok) {
        console.error(`[ZARINPAL_REQUEST_FAILED] HTTP ${response.status}:`, responseJson || responseText);
        return responseJson || {
          errors: {
            code: response.status,
            message: `خطای HTTP ${response.status} از سرور زرین‌پال: ${responseText}`,
          },
        };
      }

      return responseJson;
    } catch (e) {
      console.error("[ZARINPAL_NETWORK_EXCEPTION]", e);
      throw e;
    }
  }

  // Verification request
  async verifyPayment(options: {
    amount: number;
    authority: string;
  }) {
    const baseUrl = this.sandbox 
      ? "https://sandbox.zarinpal.com/pg/v4/payment/verify.json" 
      : "https://payment.zarinpal.com/pg/v4/payment/verify.json";

    const payload = {
      merchant_id: this.merchantId,
      amount: options.amount,
      authority: options.authority,
    };

    try {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let responseJson: any = null;
      try {
        responseJson = JSON.parse(responseText);
      } catch {
        // Not JSON
      }

      if (!response.ok) {
        console.error(`[ZARINPAL_VERIFY_FAILED] HTTP ${response.status}:`, responseJson || responseText);
        return responseJson || {
          errors: {
            code: response.status,
            message: `خطای HTTP ${response.status} در تایید پرداخت زرین‌پال: ${responseText}`,
          },
        };
      }

      return responseJson;
    } catch (e) {
      console.error("[ZARINPAL_VERIFY_NETWORK_EXCEPTION]", e);
      throw e;
    }
  }

  // Get unverified requests
  async getAllUnverifiedRequests() {
    const baseUrl = this.sandbox 
      ? "https://sandbox.zarinpal.com/pg/v4/payment/unVerified.json" 
      : "https://payment.zarinpal.com/pg/v4/payment/unVerified.json";

    const payload = {
      merchant_id: this.merchantId,
    };

    try {
      const response = await fetch(baseUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      try {
        return JSON.parse(responseText);
      } catch {
        return null;
      }
    } catch (e) {
      console.error("[ZARINPAL_UNVERIFIED_EXCEPTION]", e);
      throw e;
    }
  }

  wasSuccessfull(response: any): boolean {
    return !!(response && response.data && (response.data.code === 100 || response.data.code === 101));
  }

  getAuthority(response: any): string | null {
    return response?.data?.authority || null;
  }

  getRedirectURL(response: any): string {
    const authority = this.getAuthority(response);
    return this.sandbox 
      ? `https://sandbox.zarinpal.com/pg/StartPay/${authority}` 
      : `https://www.zarinpal.com/pg/StartPay/${authority}`;
  }

  wasVerifySuccessfull(response: any): boolean {
    return !!(response && response.data && (response.data.code === 100 || response.data.code === 101));
  }

  getRefID(response: any): string | number | null {
    return response?.data?.ref_id || null;
  }

  translateError(response: any): string | null {
    if (!response) return null;

    const code = response?.errors?.code || response?.data?.code;
    const errorMessages: Record<number | string, string> = {
      [-9]: "خطای اعتبارسنجی مقادیر ارسالی به درگاه پرداخت (Validation error)",
      [-10]: "آی‌پی یا مرچنت‌کد نامعتبر است. لطفاً مرچنت کد و آی‌پی سرور را در پنل زرین‌پال بررسی فرمایید.",
      [-11]: "مرچنت‌کد فعال نیست یا درگاه تایید نشده است.",
      [-12]: "تعداد تلاش‌ها بیش از حد مجاز است. لطفاً کمی بعد مجدداً تلاش کنید.",
      [-15]: "ترمینال پرداخت شما به حالت تعلیق درآمده است.",
      [-16]: "سطح دسترسی مرچنت‌کد برای انجام این تراکنش کافی نیست.",
      [-30]: "اجازه دسترسی به تسویه اشتراکی شناور ندارید.",
      [-31]: "حساب بانکی تسویه حساب را در پنل زرین‌پال مشخص نکرده‌اید.",
      [-32]: "دسترسی تسویه با مبالغ تسهیم شده معتبر نیست.",
      [-33]: "درصدهای مشخص شده در تسهیم شناور با هم همخوانی ندارند.",
      [-34]: "مبلغ از کل سقف تسهیم بیشتر است.",
      [-35]: "تعداد افراد تسهیم بیش از حد مجاز است.",
      [-40]: "پارامترهای ارسالی نامعتبر است.",
      [-50]: "مبلغ پرداخت با مبلغ ارسال شده در مرحله درخواست تطابق ندارد.",
      [-51]: "پرداخت ناموفق بوده است.",
      [-52]: "خطای غیرمنتظره در سرور درگاه رخ داده است.",
      [-53]: "اتوریتی پرداخت نامعتبر است یا منقضی شده است.",
      [-54]: "درخواست پرداخت منقضی شده است.",
    };

    if (code !== undefined && errorMessages[code]) {
      return errorMessages[code];
    }

    if (response?.errors?.validations && Array.isArray(response.errors.validations) && response.errors.validations.length > 0) {
      const valStrings = response.errors.validations.map((v: any) =>
        typeof v === "object" ? Object.values(v).join(", ") : String(v)
      );
      return `خطای اعتبارسنجی: ${valStrings.join("; ")}`;
    }

    if (response?.errors?.message) {
      return String(response.errors.message);
    }

    if (response?.errors && Array.isArray(response.errors) && response.errors.length > 0) {
      return response.errors.join(", ");
    }

    if (response?.errors && typeof response.errors === "object") {
      const msgs = Object.values(response.errors).filter((v) => typeof v === "string");
      if (msgs.length > 0) return msgs.join(", ");
    }

    return null;
  }
}
