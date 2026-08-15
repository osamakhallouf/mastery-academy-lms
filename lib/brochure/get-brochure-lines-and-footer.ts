import { env } from "@/lib/env";
import { stripLeadingAiPhrases } from "@/lib/description-clean";

import {
  cleanBrochureLine,
  hasHtmlTags,
  htmlToStructuredContent,
  parseDescriptionSections,
} from "./description";
import type { CourseForBrochure } from "./types";

const wrapLine = (text: string, max = 90) => {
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

/** Build brochure lines + footer from course (shared by GET and POST). */
export function getBrochureLinesAndFooter(course: CourseForBrochure): {
  lines: string[];
  footerLines: string[];
} {
  const courseTitle =
    (typeof course.title === "string" && course.title.trim()) || "Untitled Course";
  const categoryName =
    (course.category?.name && course.category.name.trim()) || "General";
  const descriptionText =
    typeof course.description === "string" && course.description.trim()
      ? stripLeadingAiPhrases(course.description.trim())
      : "";

  let objectives: string[];
  let outline: string[];
  let aboutLines: string[];

  if (hasHtmlTags(descriptionText)) {
    const parsed = htmlToStructuredContent(descriptionText);
    objectives = parsed.objectives;
    outline = parsed.outline;
    aboutLines = parsed.about;
  } else {
    const parsed = parseDescriptionSections(descriptionText);
    objectives = parsed.objectives;
    outline = parsed.outline;
    aboutLines = parsed.aboutLines;
  }

  const priceLabel =
    course.price != null && course.price > 0
      ? `Price: ${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(course.price)}`
      : "Available upon corporate request";

  const appUrl = (env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  const footerLines = [
    "---",
    "Mastery Academy",
    appUrl ? `Website: ${appUrl}` : "",
    "Request a Group Quote: Contact us via the website or WhatsApp +971557028756",
  ].filter(Boolean);

  const lines = [
    "Mastery Academy - Course Brochure",
    `Course: ${courseTitle}`,
    `Category: ${categoryName}`,
    "",
    "About the Course:",
    ...(aboutLines.length
      ? aboutLines.flatMap((l) => (l.startsWith("-") ? [l] : wrapLine(l)))
      : descriptionText
        ? wrapLine(cleanBrochureLine(descriptionText.slice(0, 800)))
        : ["Course description will be updated soon."]),
    "",
    "Target Audience:",
    "- Corporate leaders and managers",
    "- Quality and operations professionals",
    "- Technology and transformation teams",
    "",
    "Key Learning Objectives:",
    ...(objectives.length
      ? objectives.map((o) => `- ${o}`)
      : ["- Objectives will be shared upon request"]),
    "",
    "Core Modules / Outline:",
    ...(outline.length
      ? outline.map((item, index) => `${index + 1}. ${item}`)
      : ["Outline will be published soon."]),
    "",
    priceLabel,
    "",
  ];

  if (lines.length === 0) {
    lines.push("This brochure has no content yet. Please check back later.");
  }

  return { lines, footerLines };
}
