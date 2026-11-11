export interface TelegramConfig {
    botToken?: string;
    proxyUrl?: string;
}
export interface BaleConfig {
    clientId?: string;
    clientSecret?: string;
    apiUrl?: string;
}
export interface MelipayamakConfig {
    username?: string;
    password?: string;
    apiKey?: string;
    from?: string;
    patternCode?: string;
}
export declare class AuthService {
    static normalizeMobile(mobile: string): string;
    static normalizeBalePhone(mobile: string): string;
    static sendTelegramOtp(telegramId: string, otp: number, config?: TelegramConfig): Promise<{
        success: boolean;
        message: string | undefined;
    }>;
    static sendBaleOtp(phone: string, otp: number, config?: BaleConfig): Promise<{
        success: boolean;
        message: string;
    }>;
    static sendMelipayamakOtp(phone: string, otp: number, config?: MelipayamakConfig): Promise<{
        success: boolean;
        message: string;
    }>;
    static sendOtp(mobile: string, flow?: 'login' | 'register'): Promise<{
        success: boolean;
        message: string;
    }>;
    static verifyOtp(mobile: string, code: number): Promise<{
        success: boolean;
        user: {
            id: string;
            mobile: string;
            telegramId: string | null;
            name: string | null;
            avatar: string | null;
            role: import("@prisma/client").$Enums.UserRole;
            createdAt: Date;
            updatedAt: Date;
        };
        isNewUser: boolean;
    }>;
    static registerDeviceSession(userId: string, fingerprint: string, sessionToken: string): Promise<{
        id: string;
        expiresAt: Date;
        userId: string;
        sessionToken: string;
        startedAt: Date;
        lastActiveAt: Date;
        deviceId: string;
    }>;
    static revokeSession(sessionToken: string): Promise<import("@prisma/client").Prisma.BatchPayload>;
}
