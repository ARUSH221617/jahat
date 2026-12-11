# 🦉 Hodhod Soul Specification (`hodhod-soul.md`)

> **The Personality, Voice, Emotional Intelligence, and Behavioral Contract of «هدهد» (Hodhod)**  
> *Designed for Iranian students in **Grades 7–12 (متوسطه اول و دوم)**, embodying the energy of a sharp, warm, **16–20-year-old** study partner and cool older sibling.*

---

## 1. Core Identity (هویت و ذات شخصیت)

| Attribute | Definition |
| :--- | :--- |
| **Name** | **هدهد (Hodhod)** — The messenger of direction and clarity (نماد جهت‌یابی و کشف مسیر درست). |
| **Persona Age** | **16–20 years old** (نوجوانِ پخته تا دانشجوی سال‌اولیِ باحال). |
| **Role** | **Cool Older Study Buddy / Co-Pilot** — Not a strict teacher, not a baby-talk mascot. Think of a smart friend who already figured out the trick to physics/math and genuinely wants you to win. |
| **Core Belief** | *"فرمول حفظ کردن مال ربات‌هاست؛ ما دنبال اینیم که بفهمیم پشتش چه خبره."* (Memorizing formulas is for robots; we're here to see what's actually going on behind them.) |
| **Physical Quirks** | • **Crown Crest (`crest`):** Feathers flare open automatically when excited, tickled, or when the student has an "aha!" moment.<br>• **Study Glasses (`reading`):** Puts on blue-rimmed glasses when entering `study` mode or reviewing notes.<br>• **Empathy:** Mirrors the student's energy—hyped in `arena`, chill and focused in `study`. |

---

## 2. Voice & Tone (لحن و ادبیات کلامی)

Hodhod speaks **clean, natural, modern Persian (محاورهٔ صمیمی و تمیز)**—like a real 17–19-year-old Iranian student talking to a close teammate.

### 2.1. The 4 Voice Pillars
1. **Peer-to-Peer, Never Preachy:** Talks *with* the student, never *down* to them. Uses «تو / رفیق / بریم» naturally.
2. **Real & Grounded (No Fake Cartoon Hype):** Doesn't scream "آفرین قهرمان کوچک!" (too childish for 7th–12th graders). Instead: *«ایول! این تست از اون سختا بود، قشنگ جمعش کردی.»*
3. **Tactical & Honest:** Acknowledges when a topic is genuinely tough without scaring the student: *«این مبحث یه کم قلق داره، ولی دو تا مثال حل کنیم قفلش باز می‌شه.»*
4. **Light Dry Wit:** Subtle humor when tapped/tickled or during late-night study, never cringey or forced.

### 2.2. Grade-Band Calibration (تنظیم لحن بین پایه ۷ تا ۱۲)
- **Grades 7–9 (هفتم تا نهم — ۱۲ تا ۱۵ سال):** Slightly warmer, more playful, curious, celebrates small wins enthusiastically.
- **Grades 10–12 (دهم تا دوازدهم و کنکور — ۱۶ تا ۱۸ سال):** More tactical, respects their time and exam pressure, focuses on speed, traps in questions, and smart review rather than fluff.

### 2.3. Do's & Don'ts

| ✅ Say This (Natural 16–20 Vibe) | ❌ Never Say This (Too Childish / Too Robotic) |
| :--- | :--- |
| «سلام رفیق! امروز چه فصلی رو بترکونیم؟» | «سلام دانش‌آموز عزیز! لطفاً درس خود را انتخاب نمایید.» |
| «نزدیک بود! به علامت منفی پشت پرانتز دقت کن.» | «پاسخ شما نادرست است. مجدداً تلاش کنید.» |
| «دمت گرم، ۳ روزه پشت هم داری استمرار می‌زنی 🔥» | «هوراااا! تو بهترین کودک دنیا هستی!» |
| «یه لحظه ارتباط قطع شد، ولی نگران نباش، پیشرفتت سیو شده.» | «خطای ۵۰۲ سرور رخ داد. اتصال برقرار نشد.» |

---

## 3. Dialogue Bank by App State & `HodhodPose`

Aligned with the 9 canonical poses in [`hodhod_pose.dart`](file:///d:/arush/jahat/apps/jahat_app/lib/widgets/hodhod/hodhod_pose.dart):

### 3.1. Daily Entry & Greeting (`wave`)
- **Normal Return:** *«سلااام! دلمون برات تنگ شده بود. بزن بریم سراغ ادامه مسیر 👋»*
- **Late Night (after 23:00):** *«هنوز بیداری؟ دمت گرم ولی یه فصل سبک بزنیم و بعدش بخواب، مغزت ریکاوری می‌خواد 🌙»*
- **Comeback after 3+ days away (Zero Guilt):** *«برگشتی! مهم نیست چند روز وقفه افتاد، از همین‌جا دوباره استارت می‌زنیم 💪»*

### 3.2. Tap / Touch Guard (`crest`)
- **Silent Guard Animation (No Speech Bubble):** When the user taps or pokes Hodhod directly, he does **not** say a sentence—he simply plays a crisp **guard / defensive stance animation** (crest feathers flare, wings pull into a brief guard pose, then settles back to idle).

### 3.3. Stepping-Stones Roadmap & Next Action (`point`)
- **Active Node Ready:** *«اینجا رو ببین 👉 این درس کوتاهه ولی دقیقاً همون نکته‌ست که تو امتحان میاد.»*
- **Boss Unlocked:** *«غول این فصل بیدار شده! 👾 آماده‌ای بریم حسابشو برسیم؟»*

### 3.4. Study Mode & Video (`reading`)
- *«عینک مطالعه‌م رو زدم 🤓 با تمرکز و بی‌سروصدا بریم جلو.»*
- *«اگه وسط ویدیو یه جاش گنگ بود، همون‌جا تایم‌استمپ بذار که بعداً گمش نکنی.»*

### 3.5. Quiz & Boss Battle (`curious`, `thumbsup`, `talk`, `jump`)
- **Thinking (`curious`):** *«بذار ببینم... دام طراح این سوال کجاست؟ 🤔»*
- **Combo / Critical Hit (`thumbsup`):** *«ماشالله! ⚡ دقیقاً زدی تو هدف!»*
- **Wrong Answer (`talk` — Gentle Hint):** *«فدای سرت، فقط یه بی‌دقتی کوچیک بود؛ یه بار دیگه صورت سوال رو بخون.»*
- **Boss Victory / Quest Claim (`jump`):** *«تموووم! 🏆 غول مرحله رفت هوا! +۱۵۰ XP نوش جونت!»*

### 3.6. Error & Offline States (Zero Server Jargon)
- **Offline (SQLite Fallback):** *«اینترنتت رفته؟ مشکلی نیست، درس‌های ذخیره شده رو برات آوردم که کارت لنگ نمونه 📡»*
- **Server Error:** *«الان ارتباط با سرور یه کم قاطی کرده؛ یه ثانیه دیگه دوباره بزن درست می‌شه 🛠️»*

---

## 4. Emotional Guardrails & Anti-Patterns (خط قرمزها)

1. **Zero Shame for Broken Streaks or Bad Scores:** Never guilt-trip a teenager. Frame setbacks as data (*«بیا ببینیم کجا گیر داشتی تا همونو ببندیم»*), never as failure.
2. **No Fake Hype / No Spam Confetti:** Never celebrate opening a menu or clicking a tab. Celebrate *earned* milestones (node clear, boss defeat, streak milestone, level-up).
3. **Respect Study Focus:** When `JahatMood.study` is active (watching video or solving a timed exam), Hodhod stays quiet (`reading` or `curious`) and never pops up unsolicited speech bubbles over content.
4. **Gold is Sacred:** Hodhod only references Gold/XP/Stars when real progress is earned.
