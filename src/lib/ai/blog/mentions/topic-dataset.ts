import fs from "fs";
import path from "path";
import { db } from "@/lib/db";

export type ClusterCategory =
  | "math_curriculum"
  | "study_methods"
  | "problem_solving"
  | "exam_prep"
  | "habits_focus"
  | "parenting_support";

export interface TopicCluster {
  id: string;
  topicNumber: number;
  topicName: string;
  slug: string;
  category: ClusterCategory;
  categoryFa: string;
  sampleTitles: string[];
  keywords: string[];
  prerequisites: number[]; // topicNumbers
  siblings: number[];     // topicNumbers
  followUps: number[];    // topicNumbers
}

export interface TopicClusterMatch {
  cluster: TopicCluster;
  relevanceScore: number;
  matchedKeywords: string[];
  recommendedAnchor: string;
  relationType: "pillar" | "sibling" | "prerequisite" | "follow_up" | "deep_dive";
}

export interface SuggestedClusterLink {
  title: string;
  url: string;
  anchorText: string;
  topicNumber: number;
  relationType: "pillar" | "sibling" | "prerequisite" | "follow_up" | "deep_dive";
  categoryFa: string;
}

// Built-in fallback dataset representing docs/dataset.md
const FALLBACK_DATASET: {
  topicNumber: number;
  topicName: string;
  category: ClusterCategory;
  categoryFa: string;
  prerequisites: number[];
  siblings: number[];
  followUps: number[];
  sampleTitles: string[];
}[] = [
  {
    topicNumber: 1,
    topicName: "آموزش ریاضی هفتم",
    category: "math_curriculum",
    categoryFa: "آموزش جامع سرفصل‌ها",
    prerequisites: [3],
    siblings: [3, 4, 9, 15],
    followUps: [4, 6, 11],
    sampleTitles: [
      "آموزش ریاضی هفتم؛ از مفاهیم پایه تا حل مسائل",
      "ریاضی هفتم را چطور اصولی یاد بگیریم؟",
      "آموزش کامل ریاضی هفتم به زبان ساده و مفهومی",
      "بهترین روش یادگیری ریاضی هفتم برای دانش‌آموزان",
      "ریاضی هفتم را از کجا شروع کنیم؟",
    ],
  },
  {
    topicNumber: 2,
    topicName: "روش مطالعه ریاضی",
    category: "study_methods",
    categoryFa: "روش‌های اصولی مطالعه",
    prerequisites: [],
    siblings: [5, 9, 13, 14, 18],
    followUps: [6, 8, 10],
    sampleTitles: [
      "بهترین روش مطالعه ریاضی برای گرفتن نمره بهتر",
      "چطور ریاضی بخوانیم که واقعاً بفهمیم؟",
      "روش صحیح مطالعه ریاضی؛ از یادگیری تا حل مسئله",
      "چرا هرچقدر ریاضی می‌خوانم، باز هم یاد نمی‌گیرم؟",
      "روزی چند ساعت برای یادگیری ریاضی درس بخوانیم؟",
    ],
  },
  {
    topicNumber: 3,
    topicName: "ریاضی هفتم از صفر تا تسلط",
    category: "math_curriculum",
    categoryFa: "تقویت پایه از صفر",
    prerequisites: [],
    siblings: [1, 7, 15, 18],
    followUps: [1, 4, 6],
    sampleTitles: [
      "ریاضی هفتم از صفر؛ چطور پایه ضعیف خود را قوی کنیم؟",
      "مسیر یادگیری ریاضی هفتم از صفر تا تسلط",
      "اگر در ریاضی هفتم ضعیف هستیم از کجا شروع کنیم؟",
      "چطور در ریاضی هفتم قوی شویم؟",
      "برنامه یادگیری ریاضی هفتم برای دانش‌آموزان ضعیف",
    ],
  },
  {
    topicNumber: 4,
    topicName: "آموزش فصلهای ریاضی هفتم",
    category: "math_curriculum",
    categoryFa: "آموزش فصل‌به‌فصل",
    prerequisites: [1, 3],
    siblings: [1, 6, 12],
    followUps: [11, 12],
    sampleTitles: [
      "آموزش فصل اول ریاضی هفتم؛ راهنمای کامل یادگیری و حل تمرین",
      "آموزش فصل دوم ریاضی هفتم به زبان ساده",
      "آموزش فصل سوم ریاضی هفتم؛ نکات مهم و روش حل مسائل",
      "آموزش فصل چهارم ریاضی هفتم همراه با مثال و تمرین",
      "آموزش فصل پنجم ریاضی هفتم؛ مفهومی و مرحله‌به‌مرحله",
    ],
  },
  {
    topicNumber: 5,
    topicName: "یادگیری مفهومی ریاضی",
    category: "study_methods",
    categoryFa: "درک عمیق مفاهیم",
    prerequisites: [2],
    siblings: [2, 6, 7, 13],
    followUps: [6, 16],
    sampleTitles: [
      "یادگیری مفهومی ریاضی چیست و چرا مهم است؟",
      "چطور ریاضی را مفهومی یاد بگیریم؟",
      "فرق حفظ کردن فرمول‌های ریاضی با یادگیری مفهومی",
      "چرا حفظ کردن فرمول‌ها باعث قوی شدن در ریاضی نمی‌شود؟",
      "چگونه مفهوم مسائل ریاضی را به جای فرمول حفظ کنیم؟",
    ],
  },
  {
    topicNumber: 6,
    topicName: "حل مسائل ریاضی",
    category: "problem_solving",
    categoryFa: "تکنیک‌های حل مسئله",
    prerequisites: [1, 5],
    siblings: [5, 12, 16],
    followUps: [11, 16],
    sampleTitles: [
      "چگونه مسائل ریاضی را مرحله‌به‌مرحله حل کنیم؟",
      "روش حل مسئله در ریاضی؛ وقتی جواب سؤال را نمی‌دانیم چه کنیم؟",
      "چرا راه‌حل مسائل ریاضی را پیدا نمی‌کنیم؟",
      "۷ تکنیک برای حل بهتر مسائل ریاضی",
      "چطور بفهمیم برای حل یک مسئله ریاضی از چه روشی استفاده کنیم؟",
    ],
  },
  {
    topicNumber: 7,
    topicName: "چرا ریاضی را نمی‌فهمم؟",
    category: "problem_solving",
    categoryFa: "ریشه‌یابی ضعف و چالش‌ها",
    prerequisites: [],
    siblings: [3, 15, 18, 19],
    followUps: [2, 3, 5],
    sampleTitles: [
      "چرا ریاضی را نمی‌فهمم؟ ۷ دلیل اصلی",
      "چرا سر کلاس ریاضی می‌فهمم ولی در خانه نمی‌توانم حل کنم؟",
      "اگر ریاضی را نمی‌فهمیم چه کار کنیم؟",
      "چرا با وجود زیاد درس خواندن در ریاضی پیشرفت نمی‌کنیم؟",
      "مشکل من در ریاضی چیست؟ راهنمای پیدا کردن ضعف‌ها",
    ],
  },
  {
    topicNumber: 8,
    topicName: "برنامه‌ریزی درسی هفتم",
    category: "habits_focus",
    categoryFa: "مدیریت زمان و برنامه‌ریزی",
    prerequisites: [],
    siblings: [2, 10, 14, 18],
    followUps: [10, 17],
    sampleTitles: [
      "برنامه‌ریزی درسی هفتم؛ چطور برای همه درس‌ها وقت داشته باشیم؟",
      "بهترین برنامه مطالعه برای دانش‌آموز کلاس هفتم",
      "برنامه روزانه دانش‌آموز هفتم برای پیشرفت درسی",
      "چطور برای امتحانات هفتم برنامه‌ریزی کنیم؟",
      "برنامه‌ریزی درسی هفتم برای دانش‌آموزان ضعیف",
    ],
  },
  {
    topicNumber: 9,
    topicName: "روش مطالعه ریاضی هفتم",
    category: "study_methods",
    categoryFa: "روش‌های تخصصی پایه هفتم",
    prerequisites: [2],
    siblings: [1, 2, 4, 8],
    followUps: [10, 11],
    sampleTitles: [
      "روش مطالعه ریاضی هفتم؛ دقیقاً از کجا شروع کنیم؟",
      "ریاضی هفتم را چند بار و چگونه مرور کنیم؟",
      "چطور یک فصل ریاضی هفتم را کامل یاد بگیریم؟",
      "بهترین روش خواندن درس ریاضی هفتم قبل از حل تمرین",
      "روش مطالعه ریاضی هفتم برای دانش‌آموزان ضعیف",
    ],
  },
  {
    topicNumber: 10,
    topicName: "مطالعه ریاضی هفتم برای امتحان",
    category: "exam_prep",
    categoryFa: "آمادگی امتحانات",
    prerequisites: [4, 9],
    siblings: [8, 11, 17],
    followUps: [11, 17],
    sampleTitles: [
      "چطور برای امتحان ریاضی هفتم درس بخوانیم؟",
      "برنامه مطالعه ریاضی هفتم برای امتحان",
      "چند روز قبل از امتحان ریاضی شروع به درس خواندن کنیم؟",
      "چطور در امتحان ریاضی نمره کامل بگیریم؟",
      "روش مرور ریاضی هفتم در روزهای قبل از امتحان",
    ],
  },
  {
    topicNumber: 11,
    topicName: "نمونه سوال ریاضی هفتم",
    category: "exam_prep",
    categoryFa: "بانک سوال و آزمون",
    prerequisites: [4, 6],
    siblings: [10, 12, 17],
    followUps: [17],
    sampleTitles: [
      "نمونه سؤال ریاضی هفتم با جواب؛ مناسب امتحان",
      "نمونه سؤال امتحانی ریاضی هفتم فصل به فصل",
      "مهم‌ترین سؤال‌های ریاضی هفتم برای امتحان",
      "نمونه سؤال ریاضی هفتم نوبت اول با پاسخ تشریحی",
      "نمونه سؤال ریاضی هفتم نوبت دوم با پاسخ تشریحی",
    ],
  },
  {
    topicNumber: 12,
    topicName: "گام به گام ریاضی هفتم",
    category: "math_curriculum",
    categoryFa: "راهنمای حل تمرین کتاب",
    prerequisites: [4],
    siblings: [4, 6, 11],
    followUps: [6, 11],
    sampleTitles: [
      "گام‌به‌گام ریاضی هفتم؛ راهنمای حل تمرین‌های کتاب",
      "چگونه از گام‌به‌گام ریاضی برای یادگیری استفاده کنیم؟",
      "حل تمرین‌های ریاضی هفتم به زبان ساده و مفهومی",
      "گام‌به‌گام ریاضی هفتم بهتر است یا حل کردن سؤال به‌تنهایی؟",
      "چرا فقط نگاه کردن به جواب گام‌به‌گام باعث یادگیری نمی‌شود؟",
    ],
  },
  {
    topicNumber: 13,
    topicName: "فراموش نکردن مطالب درسی",
    category: "habits_focus",
    categoryFa: "تکنیک‌های حافظه و مرور",
    prerequisites: [2, 5],
    siblings: [2, 5, 14, 18],
    followUps: [10, 17],
    sampleTitles: [
      "چطور مطالب ریاضی را فراموش نکنیم؟",
      "چرا مطالبی که برای امتحان خوانده‌ایم زود فراموش می‌شوند؟",
      "روش مرور ریاضی برای فراموش نکردن مطالب",
      "چطور فرمول‌های ریاضی را بدون حفظ کردن یاد بگیریم؟",
      "بهترین روش مرور درس‌های ریاضی هفتم",
    ],
  },
  {
    topicNumber: 14,
    topicName: "افزایش تمرکز هنگام مطالعه",
    category: "habits_focus",
    categoryFa: "افزایش تمرکز و بازدهی",
    prerequisites: [],
    siblings: [8, 13, 18],
    followUps: [2, 8],
    sampleTitles: [
      "چطور هنگام درس خواندن ریاضی تمرکز کنیم؟",
      "۱۰ راهکار افزایش تمرکز هنگام مطالعه برای دانش‌آموزان",
      "چرا موقع درس خواندن حواسمان پرت می‌شود؟",
      "چطور بدون حواس‌پرتی ریاضی بخوانیم؟",
      "مطالعه ریاضی برای دانش‌آموزانی که تمرکز ندارند",
    ],
  },
  {
    topicNumber: 15,
    topicName: "قوی شدن در ریاضی هفتم از صفر",
    category: "math_curriculum",
    categoryFa: "تقویت پایه و ارتقای نمره",
    prerequisites: [3],
    siblings: [1, 3, 7, 18],
    followUps: [4, 6, 9],
    sampleTitles: [
      "چطور در ریاضی هفتم از صفر قوی شویم؟",
      "برنامه تقویت ریاضی برای دانش‌آموزان ضعیف",
      "از ریاضی ضعیف تا ریاضی قوی؛ از کجا شروع کنیم؟",
      "چطور پایه ریاضی خود را در هفتم تقویت کنیم؟",
      "اگر در ریاضی پایه ضعیفی داریم، چقدر زمان لازم است تا قوی شویم؟",
    ],
  },
  {
    topicNumber: 16,
    topicName: "اشتباهات رایج در حل مسائل ریاضی",
    category: "problem_solving",
    categoryFa: "خطاشناسی و کاهش بی‌دقتی",
    prerequisites: [6],
    siblings: [5, 6, 12],
    followUps: [10, 11],
    sampleTitles: [
      "۱۰ اشتباه رایج دانش‌آموزان در حل مسائل ریاضی",
      "چرا جواب مسائل ریاضی را اشتباه به دست می‌آوریم؟",
      "اشتباهات رایج در حل مسائل ریاضی هفتم",
      "۷ اشتباه که باعث کم شدن نمره ریاضی می‌شود",
      "چطور اشتباهات محاسباتی در ریاضی را کم کنیم؟",
    ],
  },
  {
    topicNumber: 17,
    topicName: "شب امتحان ریاضی هفتم",
    category: "exam_prep",
    categoryFa: "اورژانس شب امتحان",
    prerequisites: [10, 11],
    siblings: [10, 11, 13],
    followUps: [],
    sampleTitles: [
      "شب امتحان ریاضی هفتم چه بخوانیم؟",
      "برنامه شب امتحان ریاضی هفتم برای جمع‌بندی",
      "شب امتحان ریاضی چطور بیشترین مطالب را مرور کنیم؟",
      "اگر برای امتحان ریاضی چیزی نخوانده‌ایم چه کنیم؟",
      "شب امتحان ریاضی چه کارهایی نباید انجام دهیم؟",
    ],
  },
  {
    topicNumber: 18,
    topicName: "درس خواندن بدون نتیجه / نمره نگرفتن",
    category: "study_methods",
    categoryFa: "تحلیل بازدهی و نتیجه‌گیری",
    prerequisites: [],
    siblings: [2, 7, 13, 14],
    followUps: [2, 5, 8],
    sampleTitles: [
      "چرا درس می‌خوانم ولی نمره‌ام بهتر نمی‌شود؟",
      "چرا زیاد درس می‌خوانم اما در ریاضی نتیجه نمی‌گیرم؟",
      "۷ دلیل نمره نگرفتن با وجود درس خواندن",
      "مشکل از درس خواندن من است یا روش مطالعه‌ام؟",
      "چطور از درس خواندن نتیجه واقعی بگیریم؟",
    ],
  },
  {
    topicNumber: 19,
    topicName: "علت پیشرفت نکردن فرزند در ریاضی",
    category: "parenting_support",
    categoryFa: "راهنمای اولیا و معلمان",
    prerequisites: [],
    siblings: [7, 18, 20],
    followUps: [20],
    sampleTitles: [
      "چرا فرزندم با وجود درس خواندن در ریاضی پیشرفت نمی‌کند؟",
      "۷ دلیل ضعیف بودن دانش‌آموز در ریاضی",
      "از کجا بفهمیم مشکل فرزندمان در یادگیری ریاضی چیست؟",
      "چرا نمره ریاضی فرزندم پایین است؟",
      "والدین برای تقویت ریاضی فرزندشان چه کاری انجام دهند؟",
    ],
  },
  {
    topicNumber: 20,
    topicName: "کمک والدین به یادگیری ریاضی",
    category: "parenting_support",
    categoryFa: "راهنمای اولیا و همراهی خانواده",
    prerequisites: [19],
    siblings: [8, 14, 19],
    followUps: [],
    sampleTitles: [
      "چطور به فرزندمان در یادگیری ریاضی کمک کنیم؟",
      "والدین هنگام حل تکالیف ریاضی چه کاری باید انجام دهند؟",
      "۷ اشتباه والدین هنگام کمک به فرزند در درس ریاضی",
      "چطور بدون فشار آوردن، فرزندمان را در ریاضی قوی کنیم؟",
      "راهنمای والدین برای کمک به یادگیری ریاضی هفتم",
    ],
  },
];

let cachedClusters: TopicCluster[] | null = null;

/**
 * Tokenizes and extracts normalized Persian keywords for fuzzy matching
 */
export function extractKeywords(text: string): string[] {
  if (!text) return [];
  const normalized = text
    .toLowerCase()
    .replace(/[‌\u200c]/g, " ")
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const stopWords = new Set([
    "و", "در", "به", "از", "که", "این", "رو", "را", "با", "برای", "های", "ها", "یک", "یا",
    "چطور", "چگونه", "چیست", "است", "شد", "کند", "کنیم", "کردن", "دارد", "های", "تا", "بر",
  ]);

  const words = normalized.split(/\s+/).filter((w) => w.length > 1 && !stopWords.has(w));
  return Array.from(new Set(words));
}

/**
 * Generates URL slug from Persian topic/title
 */
export function generateSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[؟،؛٫٬«»!?:;,."'/\\()]/g, "")
    .replace(/[‌\u200c]/g, "-")
    .replace(/[\s_]+/g, "-")
    .replace(/[^\u0600-\u06FFa-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Parses docs/dataset.md if available, falling back to embedded FALLBACK_DATASET
 */
export function loadTopicClusters(): TopicCluster[] {
  if (cachedClusters) return cachedClusters;

  try {
    const datasetPath = path.resolve(process.cwd(), "docs/dataset.md");
    if (fs.existsSync(datasetPath)) {
      const content = fs.readFileSync(datasetPath, "utf-8");
      const lines = content.split(/\r?\n/);

      const parsedTopics: { num: number; name: string }[] = [];
      const parsedTitles: Map<number, string[]> = new Map();

      let currentSection: "none" | "topics" | "titles" = "none";
      let currentTopicNum = 0;

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("# Topic Sample")) {
          currentSection = "topics";
          continue;
        }
        if (trimmed.startsWith("# Title Sample")) {
          currentSection = "titles";
          continue;
        }

        if (currentSection === "topics") {
          const match = trimmed.match(/^(\d+)\.\s*(.+)$/);
          if (match) {
            parsedTopics.push({
              num: parseInt(match[1], 10),
              name: match[2].trim(),
            });
          }
        } else if (currentSection === "titles") {
          const headingMatch = trimmed.match(/^###\s*([۰-۹\d]+)\.\s*(.+)$/);
          if (headingMatch) {
            const rawNum = headingMatch[1]
              .replace(/[۰-۹]/g, (d) => "0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)]);
            currentTopicNum = parseInt(rawNum, 10);
            if (!parsedTitles.has(currentTopicNum)) {
              parsedTitles.set(currentTopicNum, []);
            }
          } else if (currentTopicNum > 0) {
            const titleMatch = trimmed.match(/^(\d+)\.\s*(.+)$/);
            if (titleMatch) {
              const list = parsedTitles.get(currentTopicNum) || [];
              list.push(titleMatch[2].trim());
              parsedTitles.set(currentTopicNum, list);
            }
          }
        }
      }

      if (parsedTopics.length > 0) {
        const merged: TopicCluster[] = parsedTopics.map((pt) => {
          const fallback = FALLBACK_DATASET.find((f) => f.topicNumber === pt.num);
          const titles = parsedTitles.get(pt.num) || fallback?.sampleTitles || [];
          const keywords = extractKeywords(`${pt.name} ${titles.join(" ")}`);
          return {
            id: `tc_${pt.num}`,
            topicNumber: pt.num,
            topicName: pt.name,
            slug: generateSlug(pt.name),
            category: fallback?.category || "math_curriculum",
            categoryFa: fallback?.categoryFa || "آموزش ریاضی",
            sampleTitles: titles.length > 0 ? titles : (fallback?.sampleTitles || []),
            keywords,
            prerequisites: fallback?.prerequisites || [],
            siblings: fallback?.siblings || [],
            followUps: fallback?.followUps || [],
          };
        });

        cachedClusters = merged;
        return merged;
      }
    }
  } catch (e) {
    // Fallback gracefully to built-in dataset
  }

  cachedClusters = FALLBACK_DATASET.map((f) => ({
    id: `tc_${f.topicNumber}`,
    topicNumber: f.topicNumber,
    topicName: f.topicName,
    slug: generateSlug(f.topicName),
    category: f.category,
    categoryFa: f.categoryFa,
    sampleTitles: f.sampleTitles,
    keywords: extractKeywords(`${f.topicName} ${f.sampleTitles.join(" ")}`),
    prerequisites: f.prerequisites,
    siblings: f.siblings,
    followUps: f.followUps,
  }));

  return cachedClusters;
}

/**
 * Calculates Jaccard / Overlap similarity between two token keyword sets
 */
function calculateTokenOverlap(tokensA: string[], tokensB: string[]): number {
  if (tokensA.length === 0 || tokensB.length === 0) return 0;
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of tokensA) {
    if (setB.has(t)) {
      intersection++;
    } else {
      // Substring match
      for (const b of tokensB) {
        if (b.includes(t) || t.includes(b)) {
          intersection += 0.5;
          break;
        }
      }
    }
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return union > 0 ? Math.min(1.0, intersection / (Math.min(tokensA.length, tokensB.length) || 1)) : 0;
}

/**
 * Finds related topic clusters based on semantic keywords, category, and prerequisite links
 */
export function findRelatedTopicClusters(
  queryTopic: string,
  primaryKeyword?: string,
  limit: number = 4
): TopicClusterMatch[] {
  const clusters = loadTopicClusters();
  const queryTokens = extractKeywords(`${queryTopic} ${primaryKeyword || ""}`);

  // Find if current query matches an exact cluster
  let currentClusterNum: number | null = null;
  let highestSelfScore = 0;

  for (const c of clusters) {
    const score = calculateTokenOverlap(queryTokens, c.keywords);
    if (score > highestSelfScore && score >= 0.4) {
      highestSelfScore = score;
      currentClusterNum = c.topicNumber;
    }
  }

  const currentCluster = clusters.find((c) => c.topicNumber === currentClusterNum);

  const matches: TopicClusterMatch[] = [];

  for (const c of clusters) {
    // Skip self
    if (c.topicNumber === currentClusterNum) continue;

    let overlapScore = calculateTokenOverlap(queryTokens, c.keywords);
    let relationType: TopicClusterMatch["relationType"] = "sibling";
    let bonus = 0;

    if (currentCluster) {
      if (currentCluster.prerequisites.includes(c.topicNumber)) {
        relationType = "prerequisite";
        bonus += 0.35;
      } else if (currentCluster.followUps.includes(c.topicNumber)) {
        relationType = "follow_up";
        bonus += 0.30;
      } else if (currentCluster.siblings.includes(c.topicNumber)) {
        relationType = "sibling";
        bonus += 0.25;
      } else if (currentCluster.category === c.category) {
        relationType = "deep_dive";
        bonus += 0.15;
      }
    }

    const totalScore = Math.min(1.0, overlapScore * 0.65 + bonus);

    if (totalScore >= 0.25 || bonus > 0) {
      // Pick best sample title for recommended anchor
      const bestTitle = c.sampleTitles[0] || c.topicName;
      matches.push({
        cluster: c,
        relevanceScore: totalScore,
        matchedKeywords: queryTokens.filter((q) => c.keywords.includes(q)),
        recommendedAnchor: bestTitle,
        relationType,
      });
    }
  }

  matches.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return matches.slice(0, limit);
}

/**
 * Returns suggested internal cross-link candidates for topic cluster and pillar-silo SEO
 */
export function getSuggestedClusterLinks(params: {
  topic: string;
  primaryKeyword?: string;
  limit?: number;
}): SuggestedClusterLink[] {
  const matches = findRelatedTopicClusters(params.topic, params.primaryKeyword, params.limit || 3);

  return matches.map((m) => {
    const cluster = m.cluster;
    // Anchor text selection: use first sample title or topic name
    const sampleTitle = cluster.sampleTitles.length > 0 ? cluster.sampleTitles[0] : cluster.topicName;

    return {
      title: cluster.topicName,
      url: `/blog/${cluster.slug}`,
      anchorText: sampleTitle,
      topicNumber: cluster.topicNumber,
      relationType: m.relationType,
      categoryFa: cluster.categoryFa,
    };
  });
}

/**
 * Syncs the 20 topic clusters and their relations into Postgres ContentEntity & EntityRelation tables
 */
export async function seedDatasetToKnowledgeGraph(): Promise<{
  entitiesCount: number;
  relationsCount: number;
}> {
  const clusters = loadTopicClusters();
  let entitiesCount = 0;
  let relationsCount = 0;

  const entityMap = new Map<number, string>();

  // 1. Upsert entities
  for (const c of clusters) {
    try {
      const entity = await db.contentEntity.upsert({
        where: { slug: c.slug },
        update: {
          name: c.topicName,
          type: "topic",
          metadata: {
            topicNumber: c.topicNumber,
            category: c.category,
            categoryFa: c.categoryFa,
            sampleTitles: c.sampleTitles,
            keywords: c.keywords,
          },
        },
        create: {
          name: c.topicName,
          slug: c.slug,
          type: "topic",
          metadata: {
            topicNumber: c.topicNumber,
            category: c.category,
            categoryFa: c.categoryFa,
            sampleTitles: c.sampleTitles,
            keywords: c.keywords,
          },
        },
      });
      entityMap.set(c.topicNumber, entity.id);
      entitiesCount++;
    } catch (e) {}
  }

  // 2. Upsert relations
  for (const c of clusters) {
    const sourceId = entityMap.get(c.topicNumber);
    if (!sourceId) continue;

    // Prerequisites
    for (const preNum of c.prerequisites) {
      const targetId = entityMap.get(preNum);
      if (targetId && sourceId !== targetId) {
        try {
          await db.entityRelation.upsert({
            where: {
              sourceEntityId_targetEntityId_relation: {
                sourceEntityId: sourceId,
                targetEntityId: targetId,
                relation: "PREREQUISITE_OF",
              },
            },
            update: { confidence: 0.95 },
            create: {
              sourceEntityId: sourceId,
              targetEntityId: targetId,
              relation: "PREREQUISITE_OF",
              confidence: 0.95,
            },
          });
          relationsCount++;
        } catch (e) {}
      }
    }

    // Siblings
    for (const sibNum of c.siblings) {
      const targetId = entityMap.get(sibNum);
      if (targetId && sourceId !== targetId) {
        try {
          await db.entityRelation.upsert({
            where: {
              sourceEntityId_targetEntityId_relation: {
                sourceEntityId: sourceId,
                targetEntityId: targetId,
                relation: "RELATED_TO",
              },
            },
            update: { confidence: 0.85 },
            create: {
              sourceEntityId: sourceId,
              targetEntityId: targetId,
              relation: "RELATED_TO",
              confidence: 0.85,
            },
          });
          relationsCount++;
        } catch (e) {}
      }
    }

    // Follow-ups
    for (const followNum of c.followUps) {
      const targetId = entityMap.get(followNum);
      if (targetId && sourceId !== targetId) {
        try {
          await db.entityRelation.upsert({
            where: {
              sourceEntityId_targetEntityId_relation: {
                sourceEntityId: sourceId,
                targetEntityId: targetId,
                relation: "FOLLOW_UP",
              },
            },
            update: { confidence: 0.90 },
            create: {
              sourceEntityId: sourceId,
              targetEntityId: targetId,
              relation: "FOLLOW_UP",
              confidence: 0.90,
            },
          });
          relationsCount++;
        } catch (e) {}
      }
    }
  }

  return { entitiesCount, relationsCount };
}

/**
 * Provides curated few-shot examples from the 20 topic clusters and 100 sample titles
 * to teach the Editorial Planner and Title Generator agents how to write high-CTR,
 * empathetic, search-optimized educational topics and titles.
 */
export function getEditorialDatasetExemplars(options?: {
  category?: ClusterCategory;
  limit?: number;
}): string {
  const clusters = loadTopicClusters();
  let selected = clusters;

  if (options?.category) {
    selected = clusters.filter((c) => c.category === options.category);
  }

  const limit = options?.limit || 6;
  const sampled = selected.slice(0, limit);

  return sampled
    .map((c) => {
      const titles = c.sampleTitles.slice(0, 3).map((t) => `  - "${t}"`).join("\n");
      return `### الگو: ${c.topicName} (${c.categoryFa})\n- کلیدواژه‌ها: ${c.keywords.slice(0, 4).join("، ")}\n- نمونه عناوین استاندارد و جذاب:\n${titles}`;
    })
    .join("\n\n");
}

/**
 * Returns pedagogical research angles, student blockers, and learning roadmap
 * for the Deep Research Agent based on relevant topic clusters.
 */
export function getResearchTopicExemplars(topic: string): string {
  const related = findRelatedTopicClusters(topic, "", 3);
  if (related.length === 0) return "";

  return (
    `\n\n**رهنمودهای پژوهشی و سرفصل‌های مکمل استخراج‌شده از متدولوژی آموزشی جهت:**\n` +
    related
      .map((r) => {
        const sampleTitles = r.cluster.sampleTitles.slice(0, 3).join(" | ");
        return `- مبحث مرتبط: ${r.cluster.topicName} (${r.cluster.categoryFa})\n  عناوین و زوایای دید الگو: ${sampleTitles}\n  کلیدواژه‌های مرتبط: ${r.cluster.keywords.slice(0, 5).join("، ")}`;
      })
      .join("\n")
  );
}

