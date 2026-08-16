import crypto from "crypto";
import { jsPDF } from "jspdf";
import { NextResponse } from "next/server";

import { apiError } from "@/lib/api-error";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getClientIpFromHeaders, rateLimit } from "@/lib/rate-limit";
import { sendResendEmail } from "@/lib/resend";
import {
  getBrochureLinesAndFooter,
  isBrochureAvailable,
  type BrochureCourseInput,
} from "@/lib/brochure";

const sanitizeText = (value: string) =>
  value.replace(/[^\x20-\x7E]/g, "").replace(/\s+/g, " ").trim();

const escapePdfText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

const BROCHURE_TTL_MS = 10 * 60 * 1000;

/** Valid email format. */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

/** Name: 2-100 chars, at least 2 letters (Latin or Arabic). Allows spaces, hyphens, apostrophes. */
function isValidBrochureName(name: string): boolean {
  const t = name.trim();
  if (t.length < 2 || t.length > 100) return false;
  const letters = t.match(/[A-Za-z\u0600-\u06FF\u0750-\u077F]/g);
  return (letters?.length ?? 0) >= 2;
}

/** Optional env: brochure signed URLs require BROCHURE_SIGNING_SECRET. */
const getSigningSecret = () => env.BROCHURE_SIGNING_SECRET ?? undefined;

const signDownload = (courseId: string, expires: number, secret: string) =>
  crypto
    .createHmac("sha256", secret)
    .update(`${courseId}:${expires}`)
    .digest("hex");

const validateSignature = (
  courseId: string,
  expires: number,
  signature: string,
  secret: string
) => {
  const expected = signDownload(courseId, expires, secret);
  return crypto.timingSafeEqual(
    Buffer.from(expected, "utf8"),
    Buffer.from(signature, "utf8")
  );
};

const LINE_HEIGHT = 14;
const MARGIN = 48;
const MAX_WIDTH = 90;

type CourseForBrochure = BrochureCourseInput & { id: string };

/** Build PDF buffer and filename for a course (for GET download or email attachment). */
function buildBrochurePdfForCourse(course: CourseForBrochure): {
  buffer: Buffer;
  filename: string;
} {
  const appUrl = (env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  const { lines, footerLines } = getBrochureLinesAndFooter(course, appUrl);
  const buffer = buildPdfWithJsPDF(lines, footerLines);
  const courseTitle =
    (typeof course.title === "string" && course.title.trim()) || "course";
  const filename = `course-brochure-${sanitizeText(courseTitle) || "course"}.pdf`;
  return { buffer, filename };
}

/** Build PDF using jsPDF with structured content. */
const buildPdfWithJsPDF = (
  lines: string[],
  footerLines: string[] = []
): Buffer => {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageHeight = doc.internal.pageSize.getHeight();
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxTextWidth = pageWidth - MARGIN * 2;

  let y = 72;

  const addText = (text: string, fontSize: number, isBold = false) => {
    doc.setFontSize(fontSize);
    doc.setFont("helvetica", isBold ? "bold" : "normal");
    const wrapped = doc.splitTextToSize(sanitizeText(text), maxTextWidth);
    for (const line of wrapped) {
      if (y > pageHeight - 50) {
        doc.addPage();
        y = MARGIN;
      }
      doc.text(line, MARGIN, y);
      y += LINE_HEIGHT;
    }
  };

  const addLine = (line: string, isHeader = false) => {
    addText(line || " ", isHeader ? 14 : 11, isHeader);
  };

  if (lines.every((s) => !s || s.length === 0)) {
    addLine("No content available for this brochure.");
  } else {
    for (const line of lines) {
      const isHeader =
        line === "Mastery Academy - Course Brochure" ||
        line === "About the Course:" ||
        line === "Target Audience:" ||
        line === "Key Learning Objectives:" ||
        line === "Core Modules / Outline:";
      addLine(line, isHeader);
    }
  }

  if (footerLines.length > 0) {
    if (y > pageHeight - 80) {
      doc.addPage();
      y = MARGIN;
    }
    y += LINE_HEIGHT;
    for (const line of footerLines) {
      addLine(line);
    }
  }

  const output = doc.output("arraybuffer");
  return Buffer.from(output);
};

export async function GET(
  req: Request,
  { params }: { params: { courseId: string } }
) {
  try {
    const ip = getClientIpFromHeaders(req.headers);
    const rate = await rateLimit(`brochure:get:${ip}`, {
      limit: 10,
      windowMs: 60_000,
    });

    if (!rate.success) {
      return apiError("Too many requests", 429);
    }

    const secret = getSigningSecret();
    if (!secret) {
      return apiError("Missing signing secret", 500);
    }

    const { searchParams } = new URL(req.url);
    const expiresParam = searchParams.get("expires");
    const signature = searchParams.get("signature");
    const expires = expiresParam ? Number(expiresParam) : 0;

    if (!expires || !signature) {
      return apiError("Unauthorized", 401);
    }

    if (Number.isNaN(expires) || Date.now() > expires) {
      return apiError("Link expired", 401);
    }

    if (!validateSignature(params.courseId, expires, signature, secret)) {
      return apiError("Unauthorized", 401);
    }

    const course = await db.course.findUnique({
      where: {
        id: params.courseId,
        isPublished: true,
      },
      select: {
        id: true,
        title: true,
        description: true,
        targetAudience: true,
        price: true,
        category: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!course) {
      return apiError("Not found", 404);
    }

    if (!isBrochureAvailable(course)) {
      return apiError("Brochure is not available for this course", 404);
    }

    const { buffer, filename } = buildBrochurePdfForCourse(course);

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("[COURSE_BROCHURE]", error);
    return apiError("Internal Error", 500);
  }
}

export async function POST(
  req: Request,
  { params }: { params: { courseId: string } }
) {
  try {
    const ip = getClientIpFromHeaders(req.headers);
    const rate = await rateLimit(`brochure:post:${ip}`, {
      limit: 8,
      windowMs: 60_000,
    });

    if (!rate.success) {
      return apiError("Too many requests", 429);
    }

    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const phone = typeof body?.phone === "string" ? body.phone.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim() : "";

    if (!name || !phone || !email) {
      return apiError("Name, email, and phone are required", 400);
    }

    if (!isValidEmail(email)) {
      return apiError("Please enter a valid email address", 400);
    }

    if (!isValidBrochureName(name)) {
      return apiError(
        "Name must be 2–100 characters and contain only letters, spaces, hyphens, or apostrophes",
        400
      );
    }

    const resendKey = env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.RESEND_FROM_EMAIL?.trim();
    if (!resendKey || !fromEmail) {
      return apiError(
        "Brochure delivery by email is not configured. Please try again later.",
        503
      );
    }

    const course = await db.course.findUnique({
      where: {
        id: params.courseId,
        isPublished: true,
      },
      select: {
        id: true,
        title: true,
        description: true,
        targetAudience: true,
        price: true,
        category: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!course) {
      return apiError("Not found", 404);
    }

    if (!isBrochureAvailable(course)) {
      return apiError("Brochure is not available for this course", 404);
    }

    const { buffer, filename } = buildBrochurePdfForCourse(course);

    const appUrl = (env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
    const courseTitle =
      (typeof course.title === "string" && course.title.trim()) || "Course";

    const result = await sendResendEmail({
      to: email,
      subject: `Your brochure: ${courseTitle}`,
      html: `
        <p>Hello ${sanitizeText(name)},</p>
        <p>Please find your course brochure attached.</p>
        <p>If you have any questions, contact us via our website or WhatsApp.</p>
        <p>— Mastery Academy${appUrl ? `<br><a href="${appUrl}">${appUrl}</a>` : ""}</p>
      `,
      attachments: [
        {
          filename,
          content: buffer.toString("base64"),
          contentType: "application/pdf",
        },
      ],
    });

    if (!result.ok) {
      console.error(
        "[COURSE_BROCHURE_POST] Resend failed:",
        result.error ?? "unknown"
      );
      return apiError(
        "We could not send the brochure to your email. Please try again later.",
        502
      );
    }

    await db.lead.create({
      data: {
        name,
        company: null,
        email,
        phone,
        courseId: course.id,
      },
    });

    return NextResponse.json({
      success: true,
      message: "The brochure has been sent to your email. Please check your inbox.",
    });
  } catch (error) {
    console.error("[COURSE_BROCHURE_POST]", error);
    return apiError("Internal Error", 500);
  }
}
