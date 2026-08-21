/**
 * @jest-environment node
 */

import {
  loadTopicClusters,
  findRelatedTopicClusters,
  getSuggestedClusterLinks,
  extractKeywords,
  generateSlug,
  getEditorialDatasetExemplars,
  getResearchTopicExemplars,
} from "@/lib/ai/blog/mentions/topic-dataset";

describe("Topic Dataset and Knowledge Clusters Engine", () => {
  it("loads 20 topic clusters with complete metadata", () => {
    const clusters = loadTopicClusters();
    expect(clusters.length).toBe(20);

    const first = clusters[0];
    expect(first.topicNumber).toBe(1);
    expect(first.topicName).toBe("آموزش ریاضی هفتم");
    expect(first.sampleTitles.length).toBeGreaterThanOrEqual(5);
    expect(first.keywords.length).toBeGreaterThan(0);
    expect(first.slug).toBeDefined();

    const last = clusters[19];
    expect(last.topicNumber).toBe(20);
    expect(last.topicName).toBe("کمک والدین به یادگیری ریاضی");
    expect(last.sampleTitles.length).toBeGreaterThanOrEqual(5);
  });

  it("extracts clean Persian keywords filtering out common stop words", () => {
    const text = "بهترین روش مطالعه ریاضی برای گرفتن نمره بهتر در امتحان هفتم";
    const keywords = extractKeywords(text);

    expect(keywords).toContain("مطالعه");
    expect(keywords).toContain("ریاضی");
    expect(keywords).toContain("نمره");
    expect(keywords).toContain("امتحان");
    expect(keywords).toContain("هفتم");

    // Stop words should be omitted
    expect(keywords).not.toContain("برای");
    expect(keywords).not.toContain("در");
  });

  it("generates clean URL slugs from Persian text", () => {
    const slug1 = generateSlug("آموزش ریاضی هفتم از صفر تا تسلط");
    expect(slug1).toBe("آموزش-ریاضی-هفتم-از-صفر-تا-تسلط");

    const slug2 = generateSlug("چرا ریاضی را نمی‌فهمم؟");
    expect(slug2).toBe("چرا-ریاضی-را-نمی-فهمم");
  });

  it("finds related topic clusters for a query topic with relationship types", () => {
    const matches = findRelatedTopicClusters("روش مطالعه ریاضی", "برنامه‌ریزی و مرور", 4);

    expect(matches.length).toBeGreaterThan(0);
    const relatedTopicNames = matches.map((m) => m.cluster.topicName);

    // Should include related clusters like learning concepts, focus, exam prep, or grade 7 study methods
    const hasExpected = matches.some(
      (m) =>
        m.cluster.topicNumber === 9 || // روش مطالعه ریاضی هفتم
        m.cluster.topicNumber === 5 || // یادگیری مفهومی ریاضی
        m.cluster.topicNumber === 8 || // برنامه‌ریزی درسی
        m.cluster.topicNumber === 13 || // فراموش نکردن مطالب
        m.cluster.topicNumber === 14 // افزایش تمرکز
    );
    expect(hasExpected).toBe(true);

    const firstMatch = matches[0];
    expect(firstMatch.relevanceScore).toBeGreaterThan(0);
    expect(firstMatch.recommendedAnchor).toBeTruthy();
    expect(["pillar", "sibling", "prerequisite", "follow_up", "deep_dive"]).toContain(
      firstMatch.relationType
    );
  });

  it("identifies prerequisite and follow-up cluster relationships", () => {
    // Topic 10 (مطالعه برای امتحان) has follow-ups like 11 (نمونه سوال) and 17 (شب امتحان)
    const matches = findRelatedTopicClusters("مطالعه ریاضی هفتم برای امتحان", "امتحان", 4);
    expect(matches.length).toBeGreaterThan(0);

    const matchTopicNumbers = matches.map((m) => m.cluster.topicNumber);
    expect(
      matchTopicNumbers.includes(11) ||
      matchTopicNumbers.includes(17) ||
      matchTopicNumbers.includes(8) ||
      matchTopicNumbers.includes(9)
    ).toBe(true);
  });

  it("generates suggested internal cross-link anchors for articles", () => {
    const suggested = getSuggestedClusterLinks({
      topic: "حل مسائل ریاضی",
      primaryKeyword: "تکنیک حل مسئله",
      limit: 3,
    });

    expect(suggested.length).toBeGreaterThan(0);
    expect(suggested.length).toBeLessThanOrEqual(3);

    for (const link of suggested) {
      expect(link.title).toBeTruthy();
      expect(link.url).toMatch(/^\/blog\//);
      expect(link.anchorText).toBeTruthy();
      expect(link.categoryFa).toBeTruthy();
    }
  });

  it("getEditorialDatasetExemplars provides few-shot title and topic examples for planning agents", () => {
    const exemplars = getEditorialDatasetExemplars({ limit: 4 });
    expect(exemplars).toBeTruthy();
    expect(exemplars).toContain("الگو:");
    expect(exemplars).toContain("نمونه عناوین استاندارد و جذاب:");
    expect(exemplars).toContain("کلیدواژه‌ها:");
  });

  it("getResearchTopicExemplars provides pedagogical research angles and learning roadmaps", () => {
    const researchGuide = getResearchTopicExemplars("روش مطالعه ریاضی برای دانش‌آموزان ضعیف");
    expect(researchGuide).toBeTruthy();
    expect(researchGuide).toContain("رهنمودهای پژوهشی و سرفصل‌های مکمل");
    expect(researchGuide).toContain("مبحث مرتبط:");
  });
});
