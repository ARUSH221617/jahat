import { randomInt } from 'crypto';
import { prisma } from '../../database/index.js';
const OTP_EXPIRY_MINUTES = 3;
const MAX_OTP_ATTEMPTS = 3;
export class AuthService {
    static normalizeMobile(mobile) {
        let clean = mobile.trim();
        if (clean.startsWith('+98')) {
            clean = '0' + clean.slice(3);
        }
        else if (clean.startsWith('98')) {
            clean = '0' + clean.slice(2);
        }
        return clean;
    }
    static normalizeBalePhone(mobile) {
        const clean = mobile.trim();
        if (clean.startsWith('+'))
            return clean;
        if (clean.startsWith('00'))
            return `+${clean.slice(2)}`;
        if (clean.startsWith('0'))
            return `+98${clean.slice(1)}`;
        return `+${clean}`;
    }
    static async sendTelegramOtp(telegramId, otp, config = {}) {
        const botToken = config.botToken || process.env.TELEGRAM_BOT_TOKEN;
        if (!botToken) {
            throw new Error('TELEGRAM_BOT_TOKEN environment variable is required');
        }
        if (!botToken || !telegramId) {
            return { success: false, message: 'Telegram credentials or user chat id missing' };
        }
        try {
            const text = `🔐 کد تایید ورود شما به سامانه جهت:\n\n👉 <code>${otp}</code> 👈\n\n⏰ اعتبار این کد ۲ دقیقه می‌باشد. از در اختیار گذاشتن این کد به دیگران اکیداً خودداری نمایید.`;
            const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    chat_id: telegramId,
                    text,
                    parse_mode: 'HTML',
                }),
            });
            const data = (await res.json());
            return { success: data.ok, message: data.ok ? 'OTP sent via Telegram' : data.description };
        }
        catch (err) {
            return { success: false, message: err.message };
        }
    }
    static async sendBaleOtp(phone, otp, config = {}) {
        const clientId = config.clientId || process.env.BALE_GATEWAY_USERNAME || '';
        const clientSecret = config.clientSecret || process.env.BALE_GATEWAY_PASSWORD || '';
        const apiUrl = config.apiUrl || process.env.BALE_API_URL || 'https://safir.bale.ai/api/v2';
        if (!clientId || !clientSecret)
            return { success: false, message: 'Bale credentials missing' };
        try {
            const authRes = await fetch(`${apiUrl}/auth/token`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'client_credentials',
                    client_id: clientId,
                    client_secret: clientSecret,
                    scope: 'read',
                }),
            });
            if (!authRes.ok)
                return { success: false, message: 'Failed to get Bale token' };
            const authData = (await authRes.json());
            if (!authData.access_token)
                return { success: false, message: 'Invalid Bale token' };
            const res = await fetch(`${apiUrl}/send_otp`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${authData.access_token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    phone: this.normalizeBalePhone(phone),
                    otp,
                }),
            });
            return { success: res.ok, message: res.ok ? 'OTP sent via Bale' : 'Bale send failed' };
        }
        catch (err) {
            return { success: false, message: err.message };
        }
    }
    static async sendMelipayamakOtp(phone, otp, config = {}) {
        const username = config.username || process.env.MELIPAYAMAK_USERNAME || '';
        const password = config.password || process.env.MELIPAYAMAK_PASSWORD || '';
        const from = config.from || process.env.MELIPAYAMAK_CALLER_NUMBER || '';
        const patternCode = config.patternCode || process.env.MELIPAYAMAK_SMS_PATTERN_CODE || '';
        if (!username || !password)
            return { success: false, message: 'Melipayamak credentials missing' };
        try {
            // Direct REST API for pattern SMS or standard send
            const cleanPhone = this.normalizeMobile(phone);
            if (patternCode) {
                const bodyId = Number(patternCode);
                const res = await fetch('https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username,
                        password,
                        text: [String(otp)],
                        to: cleanPhone,
                        bodyId,
                    }),
                });
                return { success: res.ok, message: 'OTP sent via Melipayamak pattern' };
            }
            else {
                const res = await fetch('https://rest.payamak-panel.com/api/SendSMS/SendSMS', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        username,
                        password,
                        to: cleanPhone,
                        from,
                        text: `کد تایید جهت ورود: ${otp}`,
                        isflash: false,
                    }),
                });
                return { success: res.ok, message: 'OTP sent via Melipayamak' };
            }
        }
        catch (err) {
            return { success: false, message: err.message };
        }
    }
    static async sendOtp(mobile, flow) {
        const cleanMobile = this.normalizeMobile(mobile);
        const user = await prisma.user.findUnique({ where: { mobile: cleanMobile } });
        if (flow === 'login' && !user) {
            throw new Error('کاربری با این شماره موبایل یافت نشد. لطفا ابتدا ثبت‌نام کنید.');
        }
        if (flow === 'register' && user) {
            throw new Error('این شماره موبایل قبلا ثبت شده است. لطفا وارد شوید.');
        }
        const code = randomInt(100000, 1000000);
        const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
        await prisma.otp.upsert({
            where: { mobile: cleanMobile },
            update: { code, attempts: 0, expiresAt, createdAt: new Date() },
            create: { mobile: cleanMobile, code, expiresAt },
        });
        const settingsRows = await prisma.setting.findMany({
            where: {
                key: {
                    in: [
                        'baleOtpActive',
                        'baleGatewayUsername',
                        'baleGatewayPassword',
                        'telegramOtpActive',
                        'telegramBotToken',
                        'melipayamakOtpActive',
                        'melipayamakUsername',
                        'melipayamakPassword',
                        'melipayamakApiKey',
                        'melipayamakCallerNumber',
                        'melipayamakSmsPatternCode',
                    ],
                },
            },
        });
        const settingsMap = settingsRows.reduce((acc, row) => {
            acc[row.key] = row.value;
            return acc;
        }, {});
        const baleActive = settingsMap['baleOtpActive'] !== 'false';
        const telegramActive = settingsMap['telegramOtpActive'] !== 'false';
        const melipayamakActive = settingsMap['melipayamakOtpActive'] === 'true';
        const promises = [];
        if (telegramActive && user?.telegramId) {
            promises.push(this.sendTelegramOtp(user.telegramId, code, {
                botToken: settingsMap['telegramBotToken'],
            }));
        }
        if (baleActive) {
            promises.push(this.sendBaleOtp(cleanMobile, code, {
                clientId: settingsMap['baleGatewayUsername'],
                clientSecret: settingsMap['baleGatewayPassword'],
            }));
        }
        if (melipayamakActive) {
            promises.push(this.sendMelipayamakOtp(cleanMobile, code, {
                username: settingsMap['melipayamakUsername'],
                password: settingsMap['melipayamakPassword'],
                apiKey: settingsMap['melipayamakApiKey'],
                from: settingsMap['melipayamakCallerNumber'],
                patternCode: settingsMap['melipayamakSmsPatternCode'],
            }));
        }
        if (!baleActive && !melipayamakActive) {
            promises.push(this.sendBaleOtp(cleanMobile, code));
        }
        await Promise.all(promises);
        return { success: true, message: 'OTP sent successfully.' };
    }
    static async verifyOtp(mobile, code) {
        const cleanMobile = this.normalizeMobile(mobile);
        const otpRecord = await prisma.otp.findUnique({ where: { mobile: cleanMobile } });
        if (!otpRecord) {
            throw new Error('کد تایید یافت نشد یا منقضی شده است.');
        }
        if (new Date() > otpRecord.expiresAt) {
            await prisma.otp.delete({ where: { mobile: cleanMobile } });
            throw new Error('کد تایید منقضی شده است.');
        }
        if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
            await prisma.otp.delete({ where: { mobile: cleanMobile } });
            throw new Error('تعداد تلاش‌های ناموفق بیش از حد مجاز است.');
        }
        if (otpRecord.code !== code) {
            await prisma.otp.update({
                where: { mobile: cleanMobile },
                data: { attempts: { increment: 1 } },
            });
            const rem = MAX_OTP_ATTEMPTS - (otpRecord.attempts + 1);
            throw new Error(`کد تایید نادرست است. ${rem} تلاش باقی مانده است.`);
        }
        await prisma.otp.delete({ where: { mobile: cleanMobile } });
        let user = await prisma.user.findUnique({ where: { mobile: cleanMobile } });
        let isNewUser = false;
        if (!user) {
            user = await prisma.user.create({
                data: { mobile: cleanMobile, role: 'USER' },
            });
            isNewUser = true;
        }
        return { success: true, user, isNewUser };
    }
    static async registerDeviceSession(userId, fingerprint, sessionToken) {
        const device = await prisma.device.upsert({
            where: { userId_fingerprint: { userId, fingerprint } },
            update: { lastSeenAt: new Date() },
            create: { userId, fingerprint },
        });
        const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
        return prisma.deviceSession.create({
            data: {
                deviceId: device.id,
                userId,
                sessionToken,
                expiresAt,
            },
        });
    }
    static async revokeSession(sessionToken) {
        return prisma.deviceSession.deleteMany({
            where: { sessionToken },
        });
    }
}
