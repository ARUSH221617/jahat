import { db } from "@/lib/db";
import { runBlogTaskWithMetrics } from "@/lib/ai/task-router";
import { WorkflowContext } from "../orchestrator/context";
import { StepResult } from "../orchestrator/step-contract";

export interface ExtractedEntity {
  name: string;
  type: "topic" | "skill" | "tool" | "concept" | "course" | "product";
  slug?: string;
  description?: string;
}

export interface ExtractedRelation {
  sourceName: string;
  targetName: string;
  relation:
    | "RELATED_TO"
    | "TEACHES"
    | "PREREQUISITE_OF"
    | "PART_OF"
    | "MENTIONS"
    | "TARGETS"
    | "SUPPORTS"
    | "FOLLOW_UP"
    | "TAUGHT_IN";
  confidence: number;
}

export interface KnowledgeGraphResult {
  entities: ExtractedEntity[];
  relations: ExtractedRelation[];
}

export async function extractAndLinkEntities(
  context: WorkflowContext,
  input: { content: string; topic: string }
): Promise<StepResult<KnowledgeGraphResult>> {
  await context.emitProgress(20, "استخراج موجودیت‌های مفهومی و روابط گراف دانش از متن...");

  const prompt = `Extract knowledge graph entities and semantic relationships from this educational article.

Topic: ${input.topic}

Content:
${input.content.slice(0, 7000)}

Instructions:
1. Extract 4-10 core concepts, tools, skills, or topics.
2. Formulate meaningful relationships between these entities using relations:
   [RELATED_TO, TEACHES, PREREQUISITE_OF, PART_OF, MENTIONS, TARGETS, SUPPORTS, FOLLOW_UP, TAUGHT_IN].

Return strictly a JSON object:
{
  "entities": [
    { "name": "Python", "type": "tool" },
    { "name": "Data Structures", "type": "skill" },
    { "name": "Algorithms", "type": "concept" }
  ],
  "relations": [
    {
      "sourceName": "Data Structures",
      "targetName": "Algorithms",
      "relation": "RELATED_TO",
      "confidence": 0.95
    },
    {
      "sourceName": "Data Structures",
      "targetName": "Python",
      "relation": "PART_OF",
      "confidence": 0.90
    }
  ]
}`;

  const result = await runBlogTaskWithMetrics({
    task: "entity_extraction",
    prompt,
    runContext: { runId: context.runId, stepKey: context.stepKey },
  });

  await context.emitProgress(70, "ذخیره و پیوند موجودیت‌ها در گراف پایگاه داده...");

  let entities: ExtractedEntity[] = [];
  let relations: ExtractedRelation[] = [];

  try {
    const match = result.content.match(/\{[\s\S]*\}/);
    if (match) {
      const parsed = JSON.parse(match[0]);
      entities = parsed.entities || [];
      relations = parsed.relations || [];
    }
  } catch (e) {}

  // Upsert entities in DB
  const entityIdMap = new Map<string, string>();
  for (const ent of entities) {
    try {
      const slug = ent.name
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9؀-ۿ-]/g, "");

      const record = await db.contentEntity.upsert({
        where: { slug: slug || undefined },
        create: {
          name: ent.name,
          type: ent.type || "concept",
          slug,
        },
        update: {
          name: ent.name,
          type: ent.type || "concept",
        },
      });
      entityIdMap.set(ent.name.toLowerCase(), record.id);
    } catch (dbErr) {
      // Non-blocking
    }
  }

  // Create relations
  for (const rel of relations) {
    const sourceId = entityIdMap.get(rel.sourceName.toLowerCase());
    const targetId = entityIdMap.get(rel.targetName.toLowerCase());

    if (sourceId && targetId && sourceId !== targetId) {
      try {
        await db.entityRelation.upsert({
          where: {
            sourceEntityId_targetEntityId_relation: {
              sourceEntityId: sourceId,
              targetEntityId: targetId,
              relation: rel.relation,
            },
          },
          create: {
            sourceEntityId: sourceId,
            targetEntityId: targetId,
            relation: rel.relation,
            confidence: rel.confidence || 0.9,
          },
          update: {
            confidence: rel.confidence || 0.9,
          },
        });
      } catch (dbErr) {}
    }
  }

  await context.emitProgress(
    100,
    `گراف دانش به‌روزرسانی شد: ${entities.length} موجودیت و ${relations.length} رابطه ثبت گردید.`
  );

  return {
    output: { entities, relations },
    metrics: {
      model: result.model,
      inputTokens: result.inputTokens,
      outputTokens: result.outputTokens,
      cost: result.cost,
    },
  };
}
