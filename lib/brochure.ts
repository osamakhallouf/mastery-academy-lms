import { stripLeadingAiPhrases } from "@/lib/description-clean";
import {
  cleanDescriptionLine,
  parseCourseDescription,
} from "@/lib/course-description-sections";
import { normalizeTargetAudience } from "@/lib/target-audience";

export type BrochureCourseInput = {
  title: string | null;
  description: string | null;
  targetAudience: string[];
  price?: number | null;
  category?: { name: string | null } | null;
};

export type BrochureContent = {
  courseTitle: string;
  categoryName: string;
  aboutLines: string[];
  audienceItems: string[];
  objectives: string[];
  outline: string[];
  priceLabel: string;
};

const wrapLine = (text: string, max = 90): string[] => {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!word) continue;
    const next = current ? `${current} ${word}` : word;
    if (next.length > max) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) lines.push(current);
  return lines.length ? lines : [text];
};

export function getBrochureContent(course: BrochureCourseInput): BrochureContent {
  const courseTitle =
    (typeof course.title === "string" && course.title.trim()) || "Untitled Course";
  const categoryName =
    (course.category?.name && course.category.name.trim()) || "General";
  const descriptionText =
    typeof course.description === "string" && course.description.trim()
      ? stripLeadingAiPhrases(course.description.trim())
      : "";

  const { objectives, outline, aboutLines } = parseCourseDescription(descriptionText);
  const audienceItems = normalizeTargetAudience(course.targetAudience);

  const aboutContent =
    aboutLines.length > 0
      ? aboutLines
      : descriptionText
        ? wrapLine(cleanDescriptionLine(descriptionText.slice(0, 800)))
        : [];

  const priceLabel =
    course.price != null && course.price > 0
      ? `Price: ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(course.price)}`
      : "Available upon corporate request";

  return {
    courseTitle,
    categoryName,
    aboutLines: aboutContent,
    audienceItems,
    objectives,
    outline,
    priceLabel,
  };
}

/** True when the course has at least one substantive brochure section. */
export function isBrochureAvailable(course: BrochureCourseInput): boolean {
  const content = getBrochureContent(course);
  return (
    content.aboutLines.length > 0 ||
    content.audienceItems.length > 0 ||
    content.objectives.length > 0 ||
    content.outline.length > 0
  );
}

export function getBrochureLinesAndFooter(
  course: BrochureCourseInput,
  appUrl: string
): { lines: string[]; footerLines: string[] } {
  const content = getBrochureContent(course);
  const lines: string[] = [
    "Mastery Academy - Course Brochure",
    `Course: ${content.courseTitle}`,
    `Category: ${content.categoryName}`,
  ];

  if (content.aboutLines.length > 0) {
    lines.push(
      "",
      "About the Course:",
      ...content.aboutLines.flatMap((line) =>
        line.startsWith("-") ? [line] : wrapLine(line)
      )
    );
  }

  if (content.audienceItems.length > 0) {
    lines.push(
      "",
      "Target Audience:",
      ...content.audienceItems.map((item) => `- ${item}`)
    );
  }

  if (content.objectives.length > 0) {
    lines.push(
      "",
      "Key Learning Objectives:",
      ...content.objectives.map((objective) => `- ${objective}`)
    );
  }

  if (content.outline.length > 0) {
    lines.push(
      "",
      "Core Modules / Outline:",
      ...content.outline.map((item, index) => `${index + 1}. ${item}`)
    );
  }

  lines.push("", content.priceLabel, "");

  const footerLines = [
    "---",
    "Mastery Academy",
    appUrl ? `Website: ${appUrl}` : "",
    "Request a Group Quote: Contact us via the website or WhatsApp +971557028756",
  ].filter(Boolean);

  return { lines, footerLines };
}
