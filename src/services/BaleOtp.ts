import "server-only";

export interface BaleOTPServiceConfig {
  client_id?: string;
  client_secret?: string;
  apiUrl?: string;
}

export interface BaleOTPServiceResult {
  success: boolean;
  message: string;
  http_code?: number;
  response?: unknown;
}

export function normalizeBalePhone(mobile: string): string {
  const normalized = mobile.trim();

  if (!normalized) {
    return normalized;
  }

  if (normalized.startsWith("+")) {
    return normalized;
  }

  if (normalized.startsWith("00")) {
    return `+${normalized.slice(2)}`;
  }

  if (normalized.startsWith("0")) {
    return `+98${normalized.slice(1)}`;
  }

  return `+${normalized}`;
}

export default class BaleOTPService {
  private clientId: string;
  private clientSecret: string;
  private apiUrl: string;
  private accessToken: string | null = null;
  private tokenExpiresAt = 0;

  constructor(config: BaleOTPServiceConfig = {}) {
    this.clientId = (
      config.client_id ??
      process.env.BALE_GATEWAY_USERNAME ??
      ""
    ).toString();
    this.clientSecret = (
      config.client_secret ??
      process.env.BALE_GATEWAY_PASSWORD ??
      ""
    ).toString();
    this.apiUrl = (
      config.apiUrl ??
      process.env.BALE_API_URL ??
      "https://safir.bale.ai/api/v2"
    ).toString();
  }

  private async getAuthToken(): Promise<string | null> {
    if (this.accessToken && Date.now() / 1000 < this.tokenExpiresAt) {
      return this.accessToken;
    }

    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: this.clientId,
      client_secret: this.clientSecret,
      scope: "read",
    });

    const response = await fetch(`${this.apiUrl}/auth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    if (response.status !== 200) {
      return null;
    }

    const data = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
    };

    if (!data.access_token) {
      return null;
    }

    this.accessToken = data.access_token;
    this.tokenExpiresAt =
      Math.floor(Date.now() / 1000) + (data.expires_in ?? 0) - 60;

    return this.accessToken;
  }

  async sendOtp(
    mobile: string,
    otpCode: number,
  ): Promise<BaleOTPServiceResult> {
    const token = await this.getAuthToken();

    if (!token) {
      return {
        success: false,
        message: "Failed to authenticate with Bale service.",
        http_code: 500,
      };
    }

    const response = await fetch(`${this.apiUrl}/send_otp`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone: normalizeBalePhone(mobile),
        otp: otpCode,
      }),
    });

    const responseData = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;

    if (response.status === 200) {
      return {
        success: true,
        message: "OTP sent successfully via Bale.",
        response: responseData ?? undefined,
      };
    }

    return {
      success: false,
      message: `Bale API Error: ${responseData?.message ?? "Failed to send OTP via Bale."}`,
      http_code: response.status,
    };
  }
}
