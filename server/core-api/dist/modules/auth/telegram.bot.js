import { Telegraf, Markup } from "telegraf";
import { prisma } from "../../database/index.js";
import { getTelegramProxyAgent } from "./telegram.proxy.js";
const botToken = process.env.TELEGRAM_BOT_TOKEN;
const proxyAgent = getTelegramProxyAgent();
if (proxyAgent) {
    const proxyUrl = process.env.TELEGRAM_PROXY ||
        process.env.TELEGRAM_PROXY_URL ||
        process.env.HTTPS_PROXY ||
        process.env.HTTP_PROXY;
    console.log(`[Telegram Bot] Configured with proxy: ${proxyUrl}`);
}
const bot = botToken
    ? new Telegraf(botToken, proxyAgent ? { telegram: { agent: proxyAgent } } : undefined)
    : null;
// Normalize phone format
function normalizePhone(phone) {
    let p = phone.trim().replace(/\s+/g, "").replace(/-/g, "");
    if (p.startsWith("+98"))
        p = "0" + p.slice(3);
    if (p.startsWith("0098"))
        p = "0" + p.slice(4);
    if (p.startsWith("98"))
        p = "0" + p.slice(2);
    if (!p.startsWith("0") && p.length === 10)
        p = "0" + p;
    return p;
}
// Setup bot handlers
if (bot) {
    // /start command
    bot.start(async (ctx) => {
        const telegramId = ctx.from.id.toString();
        const firstName = ctx.from.first_name || "کاربر گرامی";
        // Check if user is already linked
        const user = await prisma.user.findFirst({
            where: { telegramId },
        });
        if (user) {
            return ctx.reply(`سلام ${user.name || firstName} عزیز! 👋\n\nحساب کاربری شما با شماره ${user.mobile} به این ربات متصل است.\nکدهای احراز هویت ورود به سایت جهت برای شما در همین صفحه ارسال خواهد شد.`, Markup.keyboard([
                ["ℹ️ راهنما", "👤 وضعیت حساب"],
            ]).resize());
        }
        return ctx.reply(`سلام ${firstName} عزیز! به ربات رسمی سامانه آموزشی جهت (@jahatedubot) خوش آمدید 🎓\n\nجهت دریافت کدهای ورود و احراز هویت پیامکی از طریق تلگرام، لطفا با کلیک روی دکمه زیر شماره تماس خود را تایید نمایید:`, Markup.keyboard([
            [Markup.button.contactRequest("📱 ارسال و ثبت شماره تماس")],
            ["ℹ️ راهنما"],
        ]).resize());
    });
    // Handle contact sharing
    bot.on("contact", async (ctx) => {
        const contact = ctx.message.contact;
        if (!contact)
            return;
        const senderId = ctx.from.id;
        if (contact.user_id && contact.user_id !== senderId) {
            return ctx.reply("❌ شماره تماس ارسالی باید متعلق به همین اکانت تلگرام باشد.");
        }
        const rawPhone = contact.phone_number;
        const mobile = normalizePhone(rawPhone);
        const telegramId = senderId.toString();
        const name = [contact.first_name, contact.last_name].filter(Boolean).join(" ");
        try {
            // Check if user exists by mobile
            const existingUser = await prisma.user.findUnique({
                where: { mobile },
            });
            if (existingUser) {
                await prisma.user.update({
                    where: { mobile },
                    data: { telegramId, name: existingUser.name || name },
                });
            }
            else {
                await prisma.user.create({
                    data: {
                        mobile,
                        telegramId,
                        name,
                        role: "USER",
                    },
                });
            }
            return ctx.reply(`✅ شماره شما (${mobile}) با موفقیت به سامانه جهت متصل شد!\n\nاز این پس کدهای ورود به سایت جهت (OTP) از طریق همین ربات برای شما ارسال خواهد شد.`, Markup.keyboard([
                ["ℹ️ راهنما", "👤 وضعیت حساب"],
            ]).resize());
        }
        catch (error) {
            console.error("Error linking telegram contact:", error);
            return ctx.reply("❌ متاسفانه در ثبت اطلاعات خطایی رخ داد. لطفا مجددا تلاش فرمایید.");
        }
    });
    // /help and help text
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "test.jahatedu.ir";
    const helpMessage = `📌 راهنمای ربات جهت:\n\n1. برای دریافت کدهای ورود (OTP)، دکمه «ارسال و ثبت شماره تماس» را بزنید.\n2. هنگام ورود به سایت ${baseUrl}، کد یکبار مصرف به این ربات ارسال می‌شود.\n3. پشتیبانی: @ar2216170`;
    bot.help((ctx) => {
        return ctx.reply(helpMessage);
    });
    bot.hears("ℹ️ راهنما", (ctx) => {
        return ctx.reply(helpMessage);
    });
    bot.hears("👤 وضعیت حساب", async (ctx) => {
        const telegramId = ctx.from.id.toString();
        const user = await prisma.user.findFirst({ where: { telegramId } });
        if (!user) {
            return ctx.reply("حساب کاربری یافت نشد. لطفا با ارسال شماره تماس خود ثبت‌نام فرمایید.");
        }
        return ctx.reply(`👤 اطلاعات حساب کاربری:\n• نام: ${user.name || "ثبت نشده"}\n• شماره تماس: ${user.mobile}\n• نقش: ${user.role}\n• وضعیت اتصال تلگرام: متصل ✅`);
    });
}
export async function startTelegramBot() {
    if (!bot) {
        console.warn("[Telegram Bot] TELEGRAM_BOT_TOKEN is not configured; skipping launch.");
        return;
    }
    try {
        bot.launch().catch((e) => console.error("Telegram bot runtime error:", e));
        console.log("Telegram Bot @jahatedubot launched successfully");
    }
    catch (err) {
        console.error("Failed to launch Telegram bot:", err);
    }
}
