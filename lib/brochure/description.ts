import * as cheerio from "cheerio";

/** Remove AI artifacts and noise from a single line. */
export const cleanBrochureLine = (line: string): string => {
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
const hasHtmlTags = (text: string): boolean => /<[a-z][^>]*>/i.test(text);

/**
 * Parse HTML description into structured content using cheerio.
 * Returns { about: string[], objectives: string[], outline: string[] }.
 */
export function htmlToStructuredContent(html: string): {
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

  const objectivesHeadings = [
    "key learning objectives",
    "learning objectives",
    "objectives",
    "learning outcomes",
    "key takeaways",
  ];
  const outlineHeadings = [
    "core modules",
    "course outline",
    "outline",
    "modules",
    "syllabus",
    "topics",
    "course content",
  ];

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
        const item = cleanBrochureLine($(li).text().trim());
        if (!item) return;
        if (currentSection === "objectives") objectives.push(item);
        else if (currentSection === "outline") outline.push(item);
        else about.push(`- ${item}`);
      });
      return;
    }

    if (tag === "p" || tag.startsWith("h")) {
      const headingMatch = normalizeHeading(htmlText);
      if (objectivesHeadings.some((h) => headingMatch.includes(h) || headingMatch === h)) {
        currentSection = "objectives";
        return;
      }
      if (outlineHeadings.some((h) => headingMatch.includes(h) || headingMatch === h)) {
        currentSection = "outline";
        return;
      }
    }

    const cleaned = cleanBrochureLine(text);
    if (!cleaned) return;
    if (currentSection === "objectives") objectives.push(cleaned);
    else if (currentSection === "outline") outline.push(cleaned);
    else about.push(cleaned);
  });

  return { about, objectives, outline };
}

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

/** Detect if a line looks like a section heading. */
const isSectionHeading = (line: string): boolean => {
  const t = line.trim();
  if (/^#{1,3}\s+.+/.test(t)) return true;
  if (/^\*\*.+\*\*$/.test(t)) return true;
  if (/^[-*]\s*\*\*.+\*\*\s*$/.test(t)) return true;
  if (/^[A-Za-z][^:\n]{2,60}:\s*$/.test(t) && !t.startsWith("-") && !t.startsWith("*")) return true;
  return false;
};

/** Normalize section title for matching. */
const normalizeSectionTitle = (raw: string): string => {
  return raw
    .replace(/^#+\s*/, "")
    .replace(/\*\*/g, "")
    .replace(/^[-*]\s*/, "")
    .trim()
    .toLowerCase()
    .replace( /:?\s*$/, "");
};

/** Check if line is a bullet. */
const isBulletLine = (line: string): boolean => {
  const t = line.trim();
  return /^[-*•]\s+/.test(t) || /^\d+[.)]\s+/.test(t) || /^\.\s+/.test(t);
};

/** Extract bullet text. */
const toBulletText = (line: string): string => {
  const t = line.trim();
  const bullet = t.replace(/^[-*•]\s+/, "").replace(/^\d+[.)]\s+/, "").replace(/^\.\s+/, "").trim();
  return cleanBrochureLine(bullet);
};

/** Parse course description into sections by headings. */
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

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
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
        aboutLines.push(cleanBrochureLine(line));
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

    const cleaned = cleanBrochureLine(line);
    if (!cleaned) continue;
    if (currentSection === "objectives") objectives.push(cleaned);
    else if (currentSection === "outline") outline.push(cleaned);
    else aboutLines.push(cleaned);
  }

  return { objectives, outline, aboutLines };
}

export { hasHtmlTags };
