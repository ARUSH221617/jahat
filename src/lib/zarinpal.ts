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
    try {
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

      const response = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) return null;
      return await response.json();
    } catch (e) {
      console.error("paymentRequest error", e);
      return null;
    }
  }

  // Verification request
  async verifyPayment(options: {
    amount: number;
    authority: string;
  }) {
    try {
      const baseUrl = this.sandbox 
        ? "https://sandbox.zarinpal.com/pg/v4/payment/verify.json" 
        : "https://payment.zarinpal.com/pg/v4/payment/verify.json";

      const payload = {
        merchant_id: this.merchantId,
        amount: options.amount,
        authority: options.authority,
      };

      const response = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) return null;
      return await response.json();
    } catch (e) {
      console.error("verifyPayment error", e);
      return null;
    }
  }

  // Get unverified requests
  async getAllUnverifiedRequests() {
    try {
      const baseUrl = this.sandbox 
        ? "https://sandbox.zarinpal.com/pg/v4/payment/unVerified.json" 
        : "https://payment.zarinpal.com/pg/v4/payment/unVerified.json";

      const payload = {
        merchant_id: this.merchantId,
      };

      const response = await fetch(baseUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) return null;
      return await response.json();
    } catch (e) {
      console.error("getAllUnverifiedRequests error", e);
      return null;
    }
  }

  wasSuccessfull(response: any): boolean {
    return response && response.data && response.data.code === 100;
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
    return response && response.data && (response.data.code === 100 || response.data.code === 101);
  }

  getRefID(response: any): string | number | null {
    return response?.data?.ref_id || null;
  }

  translateError(response: any): string | null {
    if (response?.errors && response.errors.message) {
      return response.errors.message;
    }
    if (response?.errors && Array.isArray(response.errors) && response.errors.length > 0) {
      return response.errors[0];
    }
    if (response?.errors && typeof response.errors === "object") {
      const firstKey = Object.keys(response.errors)[0];
      if (firstKey) {
        return response.errors[firstKey];
      }
    }
    return null;
  }
}
