import "server-only";
import MelipayamakApi from "melipayamak";

export interface MelipayamakConfig {
  username?: string;
  password?: string;
  apiKey?: string;
  from?: string;
  patternCode?: string;
}

export interface MelipayamakResult {
  success: boolean;
  message: string;
  http_code?: number;
  response?: unknown;
}

export default class MelipayamakService {
  private username: string;
  private password: string;
  private from: string;
  private patternCode: string;

  constructor(config: MelipayamakConfig = {}) {
    this.username = (
      config.username ??
      config.apiKey ??
      process.env.MELIPAYAMAK_USERNAME ??
      process.env.MELIPAYAMAK_API_KEY ??
      ""
    ).toString();
    this.password = (
      config.password ??
      process.env.MELIPAYAMAK_PASSWORD ??
      ""
    ).toString();
    this.from = (
      config.from ??
      process.env.MELIPAYAMAK_CALLER_NUMBER ??
      ""
    ).toString();
    this.patternCode = (
      config.patternCode ??
      process.env.MELIPAYAMAK_SMS_PATTERN_CODE ??
      ""
    ).toString();
  }

  /**
   * Sends an OTP using the melipayamak package.
   * If patternCode (bodyId) is configured, uses sms.sendByBaseNumber(text, to, bodyId).
   * Otherwise falls back to standard sms.send(to, from, text).
   */
  async sendOtp(
    mobile: string,
    otpCode: number | string
  ): Promise<MelipayamakResult> {
    if (!this.username) {
      return {
        success: false,
        message: "Melipayamak username/API key is missing.",
        http_code: 400,
      };
    }

    try {
      // Clean phone number (Ensure format 09xxxxxxxx)
      let phone = mobile.trim();
      if (phone.startsWith("+98")) {
        phone = "0" + phone.slice(3);
      } else if (phone.startsWith("98")) {
        phone = "0" + phone.slice(2);
      }

      const api = new MelipayamakApi(this.username, this.password);
      const sms = api.sms();

      const text = String(otpCode);
      let response: unknown;

      if (this.patternCode) {
        const bodyId = Number(this.patternCode) || this.patternCode;
        response = await sms.sendByBaseNumber(text, phone, bodyId);
      } else {
        response = await sms.send(phone, this.from, text);
      }

      return {
        success: true,
        message: "OTP sent successfully via Melipayamak.",
        response,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : "Failed to send SMS via Melipayamak.",
        http_code: 500,
      };
    }
  }
}
