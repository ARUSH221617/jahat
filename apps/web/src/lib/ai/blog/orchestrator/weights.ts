/**
 * Step weights for calculating accurate overall run progress (PRD §71)
 * Total sum of base weights is 100%
 */
export const STEP_WEIGHTS: Record<string, number> = {
  editorial_planning: 3,
  title_guard: 3,
  search_intent: 3,
  cannibalization: 3,
  research: 12,
  outline: 5,
  brand_memory: 2,
  content_expansion: 20,
  fact_check: 14,
  entity_extraction: 3,
  smart_mention: 5,
  quality_evaluation: 6,
  semantic_seo: 7,
  visual_enhancement: 5,
  hero_image: 4,
  mdx_validation: 2,
  post_action: 3,
};

export const STEP_ORDER_MAP: Record<string, { order: number; name: string; nameFa: string }> = {
  editorial_planning: { order: 1, name: "Editorial Planning", nameFa: "برنامه‌ریزی محتوایی" },
  title_guard: { order: 2, name: "Title Collision Guard", nameFa: "گارد بررسی تکرار عنوان" },
  search_intent: { order: 3, name: "Search Intent Analysis", nameFa: "تحلیل قصد جستجو" },
  cannibalization: { order: 4, name: "Cannibalization Check", nameFa: "بررسی هم‌پوشانی محتوا" },
  research: { order: 5, name: "Deep Web Research", nameFa: "تحقیق و گردآوری منابع" },
  outline: { order: 6, name: "Outline Architecture", nameFa: "طراحی ساختار مقاله" },
  brand_memory: { order: 7, name: "Brand Memory Retrieval", nameFa: "بازیابی حافظه برند" },
  content_expansion: { order: 8, name: "Content Expansion", nameFa: "تولید و نگارش کامل مقاله" },
  fact_check: { order: 9, name: "Claim Fact Verification", nameFa: "راستی‌آزمایی ادعاها" },
  entity_extraction: { order: 10, name: "Entity & Knowledge Graph", nameFa: "استخراج موجودیت‌ها و گراف دانش" },
  smart_mention: { order: 11, name: "Smart Internal Linking", nameFa: "لینک‌سازی هوشمند و معرفی دوره‌ها" },
  quality_evaluation: { order: 12, name: "Quality Evaluation", nameFa: "ارزیابی چندبعدی کیفیت" },
  semantic_seo: { order: 13, name: "Semantic SEO Audit", nameFa: "بهینه‌سازی سئو معنایی" },
  visual_enhancement: { order: 14, name: "Visual Enhancement", nameFa: "تولید تصاویر بخش‌های مقاله" },
  hero_image: { order: 15, name: "Hero Image Generation", nameFa: "تولید تصویر شاخص" },
  mdx_validation: { order: 16, name: "MDX & Syntax Validation", nameFa: "اعتبارسنجی MDX و دیاگرام‌ها" },
  post_action: { order: 17, name: "CMS Submission", nameFa: "ثبت در صف بررسی تحریریه" },
};

/**
 * Calculates overall weighted progress (0 - 100) based on completed & active steps.
 */
export function calculateRunProgress(
  steps: Array<{ key: string; status: string; progressPercent: number }>
): number {
  let totalProgress = 0;

  for (const step of steps) {
    const weight = STEP_WEIGHTS[step.key] || 3;
    if (step.status === "SUCCEEDED" || step.status === "SKIPPED") {
      totalProgress += weight;
    } else if (step.status === "RUNNING" || step.status === "RETRYING") {
      const insideProgress = Math.min(100, Math.max(0, step.progressPercent || 0));
      totalProgress += weight * (insideProgress / 100);
    }
  }

  return Math.min(100, Math.round(totalProgress));
}
