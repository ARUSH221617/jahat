/**
 * @jest-environment node
 */

import { parseEditorialPlan } from "@/lib/planner-parser";
import { compileTemplate } from "@/lib/planner";

describe("planner response parsing and template compilation", () => {
  it("compiles template with $ in replacement values safely without corruption", () => {
    const template = "Topic: {{topic}}, Value: {{val}}";
    const compiled = compileTemplate(template, {
      topic: "Math formula $V_{\\text{Content}}$ and price $100",
      val: "Code variable $1 $&",
    });

    expect(compiled).toBe("Topic: Math formula $V_{\\text{Content}}$ and price $100, Value: Code variable $1 $&");
  });

  it("parses a fenced weekly plan", () => {
    const result = parseEditorialPlan(`\`\`\`json
      [{
        "title": "Study smarter",
        "topic": "Evidence-based study techniques",
        "primaryKeyword": "study techniques"
      }]
    \`\`\``);

    expect(result).toEqual([
      {
        title: "Study smarter",
        topic: "Evidence-based study techniques",
        primaryKeyword: "study techniques",
      },
    ]);
  });

  it("accepts one rebuilt plan item", () => {
    const result = parseEditorialPlan(JSON.stringify({
      title: "New title",
      topic: "New topic",
      primaryKeyword: "new keyword",
    }));

    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("New title");
  });

  it("rejects invalid planner output", () => {
    expect(() => parseEditorialPlan('{"title":"Missing fields"}')).toThrow(
      "مدل برنامه‌ریز هیچ پست معتبری برنگرداند."
    );
  });

  it("reports malformed JSON clearly", () => {
    expect(() => parseEditorialPlan("not-json")).toThrow(
      "پاسخ مدل برنامه‌ریز JSON معتبر نیست."
    );
  });
});
