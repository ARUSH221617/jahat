export interface SeoCheck {
  id: string;
  label: string;
  status: "pass" | "warn" | "fail";
  details: string;
}

export interface SeoAnalysisResult {
  score: number;
  checks: SeoCheck[];
  critique: string[];
}

export function analyzePostSeo({
  title = "",
  content = "",
  slug = "",
  excerpt = "",
  metaTitle = "",
  metaDescription = "",
  featuredImage = "",
  keyword = "",
}: {
  title?: string;
  content?: string;
  slug?: string;
  excerpt?: string;
  metaTitle?: string;
  metaDescription?: string;
  featuredImage?: string;
  keyword?: string;
}): SeoAnalysisResult {
  const checks: SeoCheck[] = [];
  const critique: string[] = [];
  let points = 0;
  const maxPoints = 100;

  // Derive target keyword from title or explicit keyword
  const targetKeyword = (keyword || title.split(/[\s\-:,|]+/).slice(0, 3).join(" "))
    .toLowerCase()
    .trim();

  // 1. Title Length Check (15 pts)
  const titleLen = title.trim().length;
  if (titleLen >= 30 && titleLen <= 65) {
    points += 15;
    checks.push({
      id: "title-length",
      label: "Title Length (30-65 chars)",
      status: "pass",
      details: `Good length (${titleLen} characters)`,
    });
  } else if (titleLen > 0) {
    points += 8;
    checks.push({
      id: "title-length",
      label: "Title Length (30-65 chars)",
      status: "warn",
      details: `Current: ${titleLen} chars (recommend 30-65)`,
    });
    critique.push("Optimize post title length to between 30 and 65 characters.");
  } else {
    checks.push({
      id: "title-length",
      label: "Title Length",
      status: "fail",
      details: "Title is missing",
    });
    critique.push("Add a descriptive post title.");
  }

  // 2. Meta Description Check (15 pts)
  const effectiveMetaDesc = (metaDescription || excerpt || "").trim();
  const metaDescLen = effectiveMetaDesc.length;
  if (metaDescLen >= 120 && metaDescLen <= 160) {
    points += 15;
    checks.push({
      id: "meta-description",
      label: "Meta Description Length (120-160 chars)",
      status: "pass",
      details: `Optimal length (${metaDescLen} characters)`,
    });
  } else if (metaDescLen > 50) {
    points += 8;
    checks.push({
      id: "meta-description",
      label: "Meta Description Length",
      status: "warn",
      details: `Current: ${metaDescLen} chars (ideal 120-160)`,
    });
    critique.push("Adjust meta description length to 120-160 characters for best SERP snippet display.");
  } else {
    checks.push({
      id: "meta-description",
      label: "Meta Description Length",
      status: "fail",
      details: metaDescLen === 0 ? "Missing meta description" : "Too short (< 50 chars)",
    });
    critique.push("Provide a meta description with 120-160 characters.");
  }

  // 3. Content Word Count Check (20 pts)
  const cleanText = content.replace(/<[^>]*>/g, " ").replace(/[#*`_\[\]()]/g, " ");
  const words = cleanText.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  if (wordCount >= 600) {
    points += 20;
    checks.push({
      id: "word-count",
      label: "Content Word Count (600+ words)",
      status: "pass",
      details: `${wordCount} words (Comprehensive)`,
    });
  } else if (wordCount >= 250) {
    points += 12;
    checks.push({
      id: "word-count",
      label: "Content Word Count (600+ words)",
      status: "warn",
      details: `${wordCount} words (Recommend at least 600)`,
    });
    critique.push("Expand article content to at least 600 words for better depth and ranking.");
  } else {
    points += 3;
    checks.push({
      id: "word-count",
      label: "Content Word Count",
      status: "fail",
      details: `Thin content: ${wordCount} words`,
    });
    critique.push("Article is too short. Add more detailed sections, explanations, or examples.");
  }

  // 4. Heading Structure (15 pts)
  const hasH2 = /(?:^|\n)##\s+|<h2/i.test(content);
  const hasH3 = /(?:^|\n)###\s+|<h3/i.test(content);
  if (hasH2 && hasH3) {
    points += 15;
    checks.push({
      id: "headings",
      label: "Heading Hierarchy (H2 and H3)",
      status: "pass",
      details: "H2 and H3 subheadings present",
    });
  } else if (hasH2) {
    points += 10;
    checks.push({
      id: "headings",
      label: "Heading Hierarchy",
      status: "warn",
      details: "Has H2 but missing H3 subheadings",
    });
  } else {
    checks.push({
      id: "headings",
      label: "Heading Hierarchy",
      status: "fail",
      details: "No H2 subheadings found in content",
    });
    critique.push("Break content into logical sections with H2 (##) subheadings.");
  }

  // 5. Keyword in Title & Headings (15 pts)
  if (targetKeyword) {
    const inTitle = title.toLowerCase().includes(targetKeyword);
    const inHeadings = (hasH2 && content.toLowerCase().includes(targetKeyword));
    if (inTitle && inHeadings) {
      points += 15;
      checks.push({
        id: "keyword-presence",
        label: `Keyword Focus ("${targetKeyword}")`,
        status: "pass",
        details: "Keyword appears in title and subheadings",
      });
    } else if (inTitle || inHeadings) {
      points += 8;
      checks.push({
        id: "keyword-presence",
        label: `Keyword Focus ("${targetKeyword}")`,
        status: "warn",
        details: inTitle ? "Present in title but not in subheadings" : "Present in subheadings but not title",
      });
      critique.push(`Include target keyword "${targetKeyword}" in both title and at least one H2 heading.`);
    } else {
      checks.push({
        id: "keyword-presence",
        label: "Keyword Focus",
        status: "fail",
        details: `Keyword "${targetKeyword}" not found in title or headings`,
      });
      critique.push(`Include your target keyword in the title and H2 headings.`);
    }
  } else {
    points += 10;
  }

  // 6. Featured Image (10 pts)
  if (featuredImage && featuredImage.trim().length > 0) {
    points += 10;
    checks.push({
      id: "featured-image",
      label: "Featured Hero Image",
      status: "pass",
      details: "Featured image is attached",
    });
  } else {
    checks.push({
      id: "featured-image",
      label: "Featured Hero Image",
      status: "fail",
      details: "No featured image provided",
    });
    critique.push("Upload or generate a featured hero image to improve engagement and social sharing.");
  }

  // 7. Slug formatting (10 pts)
  const slugClean = (slug || "").trim();
  if (slugClean.length > 0 && /^[a-z0-9-]+$/i.test(slugClean)) {
    points += 10;
    checks.push({
      id: "url-slug",
      label: "SEO-friendly URL Slug",
      status: "pass",
      details: `Valid slug (/blog/${slugClean})`,
    });
  } else if (slugClean.length > 0) {
    points += 5;
    checks.push({
      id: "url-slug",
      label: "SEO-friendly URL Slug",
      status: "warn",
      details: "Contains special characters or spaces",
    });
    critique.push("Clean up the URL slug to contain only letters, numbers, and hyphens.");
  } else {
    checks.push({
      id: "url-slug",
      label: "SEO-friendly URL Slug",
      status: "fail",
      details: "Slug is missing",
    });
    critique.push("Define an SEO-friendly URL slug.");
  }

  const finalScore = Math.min(100, Math.max(0, points));

  return {
    score: finalScore,
    checks,
    critique: critique.length > 0 ? critique : ["Great job! All essential SEO criteria are satisfied."],
  };
}
