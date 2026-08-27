export interface EditorialPlanItem {
  title: string;
  topic: string;
  primaryKeyword: string;
}

function stripMarkdownCodeFence(value: string): string {
  return value.replace(/```(?:json)?/gi, "").trim();
}

function isEditorialPlanItem(value: unknown): value is EditorialPlanItem {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;
  return [item.title, item.topic, item.primaryKeyword].every(
    (field) => typeof field === "string" && field.trim().length > 0
  );
}

export function parseEditorialPlan(value: string): EditorialPlanItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripMarkdownCodeFence(value));
  } catch {
    throw new Error("پاسخ مدل برنامه‌ریز JSON معتبر نیست.");
  }

  const items = Array.isArray(parsed) ? parsed : [parsed];
  const validItems = items.filter(isEditorialPlanItem).map((item) => ({
    title: item.title.trim(),
    topic: item.topic.trim(),
    primaryKeyword: item.primaryKeyword.trim(),
  }));

  if (validItems.length === 0) {
    throw new Error("مدل برنامه‌ریز هیچ پست معتبری برنگرداند.");
  }

  return validItems;
}
