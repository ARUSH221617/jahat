import { normalizeMarkdown } from "@/lib/markdown/normalize-markdown";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";
import { guardAgainst404Links } from "../mentions/broken-link-guard";

export interface MdxValidationResult {
  valid: boolean;
  sanitizedContent: string;
  mermaidDiagramsCount: number;
  mathBlocksCount: number;
  calloutsCount: number;
  tablesCount: number;
  fixesApplied: string[];
}

export async function validateAndHealMdx(
  context: WorkflowContext,
  input: { content: string }
): Promise<StepResult<MdxValidationResult>> {
  await context.emitProgress(20, "بررسی ساختار نگارشی، کدهای Mermaid، KaTeX و المان‌های MDX...");

  const fixesApplied: string[] = [];
  let content = input.content;

  // 1. Run normalizeMarkdown to heal mermaid subgraphs, math fences, admonitions, and backslashes
  const healed = normalizeMarkdown(content, {
    transformAdmonitions: true,
  });

  if (healed !== content) {
    fixesApplied.push("اصلاح ساختار کدهای Mermaid و استانداردهای نگارشی MDX");
    content = healed;
  }

  // 2. Run broken link and external link guard
  await context.emitProgress(60, "بررسی و راستی‌آزمایی صحت تمام لینک‌ها و حذف پیوندهای خارجی...");
  const guard = await guardAgainst404Links(content);
  if (guard.removedExternalLinksCount > 0) {
    fixesApplied.push(`حذف و پاکسازی ${guard.removedExternalLinksCount} پیوند خارجی نامجاز`);
    content = guard.sanitizedContent;
  }
  if (guard.removed404LinksCount > 0) {
    fixesApplied.push(`پاکسازی و اصلاح ${guard.removed404LinksCount} لینک داخلی ناموجود (جلوگیری از خطای ۴۰۴)`);
    content = guard.sanitizedContent;
  }

  // 2. Count widgets
  const mermaidDiagramsCount = (content.match(/```mermaid/g) || []).length;
  const mathBlocksCount = (content.match(/```math|\$\$[\s\S]*?\$\$/g) || []).length;
  const calloutsCount = (content.match(/:::(tip|note|info|warning|danger)/g) || []).length;
  const tablesCount = (content.match(/\|[\s\S]*?\|[\s\S]*?\n\|[-:\s|]+\|/g) || []).length;

  await context.emitProgress(
    100,
    `اعتبارسنجی MDX تایید شد (${mermaidDiagramsCount} دیاگرام، ${calloutsCount} کادر نکته، ${tablesCount} جدول)`
  );

  return {
    output: {
      valid: true,
      sanitizedContent: content,
      mermaidDiagramsCount,
      mathBlocksCount,
      calloutsCount,
      tablesCount,
      fixesApplied,
    },
    metrics: {
      model: "system/mdx-validator",
      inputTokens: 0,
      outputTokens: 0,
      cost: 0,
    },
  };
}
