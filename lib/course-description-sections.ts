import * as cheerio from "cheerio";

import { stripLeadingAiPhrases } from "@/lib/description-clean";

/** Remove AI artifacts and noise from a single line. */
export const cleanDescriptionLine = (line: string): string => {
  let s = line.trim();
  const patterns = [
    /^gemini said[:\s]*/i,
    /^sure!?\s*/i,
    /^note:\s*/i,
    /^\(gemini\)\s*/i,
    /^according to [^:]+:\s*/i,
  ];
  for (const p of patterns) {
    s = s.replace(p, "").trim();
  }
  return s;
};

/** Detect if description contains HTML tags. */
export const hasHtmlTags = (text: string): boolean => /<[a-z][^>]*>/i.test(text);

const OBJECTIVES_HEADINGS = [
  "key learning objectives",
  "learning objectives",
  "objectives",
  "learning outcomes",
  "key takeaways",
];

const OUTLINE_HEADINGS = [
  "core modules",
  "course outline",
  "outline",
  "modules",
  "syllabus",
  "topics",
  "course content",
];

function htmlToStructuredContent(html: string): {
  about: string[];
  objectives: string[];
  outline: string[];
} {
  const about: string[] = [];
  const objectives: string[] = [];
  const outline: string[] = [];

  if (!html || typeof html !== "string") {
    return { about, objectives, outline };
  }

  const $ = cheerio.load(html);
  let currentSection: "about" | "objectives" | "outline" = "about";

  const normalizeHeading = (raw: string) =>
    raw
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  $("p, h1, h2, h3, ul, ol").each((_, el) => {
    const tag = el.tagName?.toLowerCase() ?? "";
    const $el = $(el);
    const text = $el.text().trim();
    const htmlText = $el.html() ?? "";

    if (tag === "ul" || tag === "ol") {
      $el.find("li").each((__, li) => {
        const item = cleanDescriptionLine($(li).text().trim());
        if (!item) return;
        if (currentSection === "objectives") objectives.push(item);
        else if (currentSection === "outline") outline.push(item);
        else about.push(`- ${item}`);
      });
      return;
    }

    if (tag === "p" || tag.startsWith("h")) {
      const headingMatch = normalizeHeading(htmlText);
      if (OBJECTIVES_HEADINGS.some((h) => headingMatch.includes(h) || headingMatch === h)) {
        currentSection = "objectives";
        return;
      }
      if (OUTLINE_HEADINGS.some((h) => headingMatch.includes(h) || headingMatch === h)) {
        currentSection = "outline";
        return;
      }
    }

    const cleaned = cleanDescriptionLine(text);
    if (!cleaned) return;
    if (currentSection === "objectives") objectives.push(cleaned);
    else if (currentSection === "outline") outline.push(cleaned);
    else about.push(cleaned);
  });

  return { about, objectives, outline };
}

const isSectionHeading = (line: string): boolean => {
  const t = line.trim();
  if (/^#{1,3}\s+.+/.test(t)) return true;
  if (/^\*\*.+\*\*$/.test(t)) return true;
  if (/^[-*]\s*\*\*.+\*\*\s*$/.test(t)) return true;
  if (/^[A-Za-z][^:\n]{2,60}:\s*$/.test(t) && !t.startsWith("-") && !t.startsWith("*")) {
    return true;
  }
  return false;
};

const normalizeSectionTitle = (raw: string): string =>
  raw
    .replace(/^#+\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/^[-*]\s*/, "")
    .trim()
    .toLowerCase()
    .replace(/:?\s*$/, "");

const isBulletLine = (line: string): boolean => {
  const t = line.trim();
  return /^[-*•]\s+/.test(t) || /^\d+[.)]\s+/.test(t) || /^\.\s+/.test(t);
};

const toBulletText = (line: string): string => {
  const t = line.trim();
  const bullet = t
    .replace(/^[-*•]\s+/, "")
    .replace(/^\d+[.)]\s+/, "")
    .replace(/^\.\s+/, "")
    .trim();
  return cleanDescriptionLine(bullet);
};

export function parseDescriptionSections(description: string): {
  objectives: string[];
  outline: string[];
  aboutLines: string[];
} {
  const objectives: string[] = [];
  const outline: string[] = [];
  const aboutLines: string[] = [];

  if (!description || typeof description !== "string") {
    return { objectives, outline, aboutLines };
  }

  const lines = description.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let currentSection: "objectives" | "outline" | "about" = "about";

  for (const line of lines) {
    if (isSectionHeading(line)) {
      const title = normalizeSectionTitle(line);
      if (OBJECTIVES_HEADINGS.some((h) => title.includes(h) || title === h)) {
        currentSection = "objectives";
        continue;
      }
      if (OUTLINE_HEADINGS.some((h) => title.includes(h) || title === h)) {
        currentSection = "outline";
        continue;
      }
      if (currentSection === "about") {
        aboutLines.push(cleanDescriptionLine(line));
      }
      continue;
    }

    if (isBulletLine(line)) {
      const text = toBulletText(line);
      if (!text) continue;
      if (currentSection === "objectives") objectives.push(text);
      else if (currentSection === "outline") outline.push(text);
      else aboutLines.push(`- ${text}`);
      continue;
    }

    const cleaned = cleanDescriptionLine(line);
    if (!cleaned) continue;
    if (currentSection === "objectives") objectives.push(cleaned);
    else if (currentSection === "outline") outline.push(cleaned);
    else aboutLines.push(cleaned);
  }

  return { objectives, outline, aboutLines };
}

export function parseCourseDescription(description: string): {
  objectives: string[];
  outline: string[];
  aboutLines: string[];
} {
  if (hasHtmlTags(description)) {
    const parsed = htmlToStructuredContent(description);
    return {
      objectives: parsed.objectives,
      outline: parsed.outline,
      aboutLines: parsed.about,
    };
  }

  return parseDescriptionSections(description);
}

export function extractLearningObjectives(
  description: string | null | undefined
): string[] {
  if (!description?.trim()) return [];

  const text = stripLeadingAiPhrases(description.trim());
  return parseCourseDescription(text).objectives;
}
