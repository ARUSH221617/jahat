import { Rewards } from "./rewards";
import Link from "next/link";
import { student, core, game } from "./data";
import { Hero, Hud } from "./library";
import { save, care } from "./actions";
import {
  BatteryCharging,
  Heart,
  Utensils,
  HandHeart,
  Trophy,
  Star,
} from "lucide-react";
import "./account.css";

const number = new Intl.NumberFormat("fa-IR");
export async function Account({ page }: { page: string }) {
  const { name, prefs } = await student();
  if (page === "profile")
    return (
      <>
        <Hero>
          <h1>{name || "پروفایل من"}</h1>
          <p>
            {[prefs.grade, prefs.goal].filter(Boolean).join(" • ") ||
              "پایه و هدف یادگیری‌ات را ثبت کن."}
          </p>
          <Link href="/learn/profile/edit">ویرایش پروفایل</Link>
        </Hero>
        <section>
          <Hud />
          <div className="account-tools">
            <Link href="/learn/reports">گزارش یادگیری</Link>
            <Link href="/learn/roadmap">دوره‌های من</Link>
            <Link href="/dashboard/orders">سفارش‌ها و رسیدها</Link>
            <Link href="/dashboard/devices">مدیریت دستگاه‌ها</Link>
            <Link href="/learn/settings">تنظیمات</Link>
          </div>
        </section>
      </>
    );
  const edit = page === "profile/edit",
    chat = page === "settings/chat",
    ai = page === "settings/ai";
  return (
    <section>
      <h1>
        {edit
          ? "ویرایش پروفایل"
          : ai
            ? "تنظیمات هوش مصنوعی"
            : chat
              ? "تنظیمات گفتگو"
              : "تنظیمات"}
      </h1>
      <form action={save}>
        {edit ? (
          <>
            <label>
              نام
              <input
                name="name"
                defaultValue={name ?? ""}
                required
                maxLength={60}
              />
            </label>
            <label>
              پایه تحصیلی
              <input name="grade" defaultValue={prefs.grade} />
            </label>
            <label>
              هدف یادگیری
              <input name="goal" defaultValue={prefs.goal} />
            </label>
          </>
        ) : chat ? (
          <label>
            دریافت پیام تازه
            <select name="chat" defaultValue={prefs.chat}>
              <option value="auto">خودکار</option>
              <option value="manual">دستی</option>
            </select>
          </label>
        ) : ai ? (
          <label>
            ورودی صوتی در گفتگو
            <select name="voice" defaultValue={prefs.voice}>
              <option value="off">خاموش</option>
              <option value="on">با درخواست من و اجازه مرورگر</option>
            </select>
          </label>
        ) : (
          <>
            <label>
              ظاهر
              <select name="theme" defaultValue={prefs.theme}>
                <option value="system">هماهنگ با دستگاه</option>
                <option value="light">روشن</option>
                <option value="dark">تیره</option>
              </select>
            </label>
            <label>
              حرکت
              <select name="motion" defaultValue={prefs.motion}>
                <option value="system">هماهنگ با دستگاه</option>
                <option value="reduce">کاهش حرکت</option>
              </select>
            </label>
          </>
        )}
        <button>ذخیره تغییرات</button>
      </form>
      <Link href="/learn/profile">پروفایل من</Link>
      <Link href="/dashboard/settings">تصویر و مشخصات حساب</Link>
      <Link href="/learn/settings/chat">تنظیمات گفتگو</Link>
      <Link href="/learn/settings/ai">تنظیمات هوش مصنوعی</Link>
      <Link href="/dashboard/devices">مدیریت نشست‌ها</Link>
    </section>
  );
}
export async function Game({ page }: { page: string }) {
  if (page === "leaderboard") {
    const { entries, myRank } = await core<{
      entries: { rank: number; name: string; xp: number; isMe: boolean }[];
      myRank: number | null;
    }>("gamification/leaderboard?period=all_time");
    return (
      <section className="learn-league">
        <Link href="/learn/gamification">بازگشت به پناهگاه</Link>
        <h1>جدول امتیازها</h1>
        {myRank != null && (
          <p>رتبهٔ تو در همهٔ دوره‌ها {number.format(myRank)} است.</p>
        )}
        {!entries.length ? (
          <p>هنوز امتیازی ثبت نشده.</p>
        ) : (
          <table>
            <caption>رتبه‌بندی بر اساس مجموع امتیاز تجربه</caption>
            <thead>
              <tr>
                <th scope="col">رتبه</th>
                <th scope="col">نام</th>
                <th scope="col">تجربه</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.rank} data-current={entry.isMe || undefined}>
                  <td>{number.format(entry.rank)}</td>
                  <th scope="row">
                    {entry.name}
                    {entry.isMe && " (تو)"}
                  </th>
                  <td>{number.format(entry.xp)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    );
  }
  if (page === "pet") {
    const { pet } = await core<{
      pet: {
        name: string;
        level: number;
        currentXp: number;
        requiredXpForNextStage: number;
        energy: number;
        hungerLevel: number;
        bond: number;
        happiness: number;
      };
    }>("gamification/pet");
    return (
      <>
        <Hero>
          <h1>{pet.name}</h1>
          <p>
            سطح {pet.level} • {pet.currentXp} امتیاز
          </p>
        </Hero>
        <section className="learn-pet-care">
          <h2>مراقبت از هدهد</h2>
          <dl className="learn-pet-stats">
            <div>
              <dt>
                <BatteryCharging aria-hidden="true" />
                انرژی
              </dt>
              <dd>{number.format(pet.energy)}٪</dd>
            </div>
            <div>
              <dt>
                <Heart aria-hidden="true" />
                شادی
              </dt>
              <dd>{number.format(pet.happiness)}٪</dd>
            </div>
            <div>
              <dt>
                <Utensils aria-hidden="true" />
                گرسنگی
              </dt>
              <dd>{number.format(pet.hungerLevel)}٪</dd>
            </div>
            <div>
              <dt>
                <HandHeart aria-hidden="true" />
                صمیمیت
              </dt>
              <dd>{number.format(pet.bond)}</dd>
            </div>
          </dl>
          <label>
            رشد هدهد
            <progress
              aria-label="رشد هدهد"
              max={pet.requiredXpForNextStage}
              value={pet.currentXp}
            />
          </label>
          <form action={care} className="row">
            <button name="action" value="FEED" disabled={pet.hungerLevel === 0}>
              غذا دادن
            </button>
            <button name="action" value="PLAY" disabled={pet.energy < 10}>
              بازی
            </button>
            <button name="action" value="SLEEP" disabled={pet.energy === 100}>
              استراحت
            </button>
          </form>
          <form action={care}>
            <label>
              نام جهت‌یار
              <input
                required
                defaultValue={pet.name}
                name="name"
                maxLength={24}
              />
            </label>
            <button name="action" value="RENAME">
              تغییر نام
            </button>
          </form>
        </section>
      </>
    );
  }
  const g = await game();
  const achievements = g.achievementCatalog.filter(
    (achievement) => achievement.isUnlocked,
  );
  const xpForLevel = Math.max(1, g.levelMaxXp - g.levelMinXp);
  const xpSinceLevel = Math.max(0, g.totalXp - g.levelMinXp);
  return (
    <>
      <Hero>
        <h1>پناهگاه جهت‌یار</h1>
        <Link href="/learn/gamification/pet">دیدار با هدهد</Link>
        <Link href="/learn/gamification/leaderboard">
          <Trophy size={18} aria-hidden="true" />
          جدول لیگ
        </Link>
      </Hero>
      <section>
        <Hud />
        <div className="learn-level-meter">
          <label>
            پیشرفت تا سطح {number.format(g.currentLevel + 1)}
            <progress value={xpSinceLevel} max={xpForLevel} />
          </label>
          <small>
            {number.format(Math.max(0, xpForLevel - xpSinceLevel))} امتیاز تا
            سطح بعدی
          </small>
        </div>
        <h2>دستاوردهای من</h2>
        {achievements.length ? (
          <ul className="learn-earned-badges">
            {achievements.map((achievement) => (
              <li key={achievement.id}>
                <Star size={17} fill="#ffcb00" aria-hidden="true" />
                {achievement.title}
              </li>
            ))}
          </ul>
        ) : (
          <Link href="/learn/roadmap">برای اولین دستاورد به مسیر برگرد</Link>
        )}
      </section>
      <Rewards />{" "}
    </>
  );
}
