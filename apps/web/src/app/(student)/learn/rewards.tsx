import { db } from "@/lib/db";
import { student } from "./data";
import { revalidatePath } from "next/cache";

const cosmetics = [
  { id: "sky", name: "هاله آسمانی", price: 10, glow: "#55cdfd" },
  { id: "sun", name: "هاله خورشیدی", price: 20, glow: "#ffcb00" },
];
const gemCap = 50;
const tehranDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Tehran",
});
export async function aura() {
  const { id: userId } = await student();
  const pet = await db.petState.findUnique({
    where: { userId },
    select: { equipped: true },
  });
  return cosmetics.find((item) => item.id === pet?.equipped)?.glow;
}
async function equip(id: string) {
  "use server";
  const item = cosmetics.find((c) => c.id === id);
  if (!item) return;
  const { id: userId } = await student();
  await db.$transaction(async (tx) => {
    const key = "aura:" + item.id;
    const claim = await tx.learningClaim.createMany({
      data: [{ userId, key }],
      skipDuplicates: true,
    });
    const price = claim.count ? item.price : 0;
    const updated = await tx.petState.updateMany({
      where: { userId, gems: { gte: price } },
      data: { gems: { decrement: price }, equipped: item.id },
    });
    if (!updated.count) throw Error("Insufficient balance");
  });
  revalidatePath("/learn", "layout");
}
async function quests() {
  const { id: userId } = await student();
  const today = tehranDate.format(new Date());
  const day = new Date(today + "T00:00:00+03:30");
  const week = new Date(day.getTime() - ((day.getUTCDay() + 2) % 7) * 86400000);
  const [recalls, tests] = await Promise.all([
    db.recall.count({ where: { card: { userId }, createdAt: { gte: day } } }),
    db.examSubmission.count({
      where: {
        userId,
        submittedAt: { gte: week },
        isPassed: true,
        status: { not: "PENDING_REVIEW" },
      },
    }),
  ]);
  return [
    {
      key: "day:" + today,
      title: "امروز یک کارت مرور کن",
      done: recalls > 0,
      gems: 2,
    },
    {
      key: "week:" + week.toISOString(),
      title: "این هفته در یک آزمون قبول شو",
      done: tests > 0,
      gems: 8,
    },
  ];
}
async function claim(key: string) {
  "use server";
  const { id: userId } = await student();
  const quest = (await quests()).find((q) => q.key === key && q.done);
  if (!quest) return;
  const today = tehranDate.format(new Date());
  await db.$transaction(async (tx) => {
    const inserted = await tx.learningClaim.createMany({
      data: [{ userId, key }],
      skipDuplicates: true,
    });
    if (!inserted.count) return;
    const where = { userId };
    await tx.petState.upsert({ where, create: { userId }, update: {} });
    await tx.petState.updateMany({
      where: { userId, OR: [{ earnedOn: null }, { earnedOn: { lt: today } }] },
      data: { earnedOn: today, earnedToday: 0 },
    });
    const result = await tx.petState.updateMany({
      where: {
        userId,
        earnedOn: today,
        earnedToday: { lte: gemCap - quest.gems },
      },
      data: {
        gems: { increment: quest.gems },
        earnedToday: { increment: quest.gems },
      },
    });
    if (!result.count)
      await tx.learningClaim.delete({ where: { userId_key: { userId, key } } });
  });
  revalidatePath("/learn", "layout");
}
export async function Rewards({ home = false }: { home?: boolean }) {
  const { id: userId } = await student();
  const [pet, claims, list] = await Promise.all([
    db.petState.findUnique({ where: { userId } }),
    db.learningClaim.findMany({ where: { userId }, select: { key: true } }),
    quests(),
  ]);
  const has = (key: string) => claims.some((c) => c.key === key);
  return (
    <>
      <section>
        <h2>مأموریت‌ها</h2>
        <small>سقف دریافت روزانه {gemCap} الماس است.</small>
        {list.map((q) => (
          <form key={q.key} action={claim.bind(null, q.key)} className="row">
            <span>
              {q.title} • {q.gems} الماس
            </span>
            {has(q.key) ? (
              <strong>دریافت شد</strong>
            ) : q.done &&
              pet?.earnedOn === list[0].key.slice(4) &&
              pet.earnedToday + q.gems > gemCap ? (
              <span>سقف روزانه</span>
            ) : q.done ? (
              <button>دریافت پاداش</button>
            ) : null}
          </form>
        ))}
      </section>
      {!home && (
        <section>
          <h2>فروشگاه جهت‌یار</h2>
          <p>موجودی {pet?.gems ?? 0} الماس</p>
          {cosmetics.map((item) => {
            const bought = has("aura:" + item.id);
            return (
              <form
                key={item.id}
                action={equip.bind(null, item.id)}
                className="row"
              >
                <span
                  style={
                    bought
                      ? { borderBottom: "4px solid " + item.glow }
                      : undefined
                  }
                >
                  {item.name}
                </span>
                {pet?.equipped === item.id ? (
                  <strong>فعال</strong>
                ) : bought ? (
                  <button>فعال کن</button>
                ) : (
                  <details>
                    <summary>خرید با {item.price} الماس</summary>
                    {(pet?.gems ?? 0) >= item.price ? (
                      <button>تأیید خرید با {item.price} الماس</button>
                    ) : (
                      <p>الماس کافی نداری.</p>
                    )}
                  </details>
                )}
              </form>
            );
          })}
        </section>
      )}
    </>
  );
}
