import Stripe from "stripe";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { stripe } from "@/lib/stripe";

export const runtime = "nodejs";

const jsonError = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status });

const isUniqueConstraintError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === "P2002";

export async function POST(req: Request) {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    console.warn("[STRIPE_WEBHOOK] missing_signature");
    return jsonError("Missing Stripe signature", 400);
  }

  const rawBody = await req.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch {
    console.warn("[STRIPE_WEBHOOK] invalid_signature");
    return jsonError("Invalid Stripe signature", 400);
  }

  if (event.type !== "checkout.session.completed") {
    console.info("[STRIPE_WEBHOOK] ignored_event", {
      eventId: event.id,
      eventType: event.type,
    });
    return NextResponse.json({ received: true });
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const courseId = session.metadata?.courseId?.trim();
  const userId = session.metadata?.userId?.trim();

  if (session.mode !== "payment" || !courseId || !userId) {
    console.warn("[STRIPE_WEBHOOK] invalid_checkout_metadata", {
      eventId: event.id,
      eventType: event.type,
    });
    return jsonError("Invalid checkout session metadata", 400);
  }

  try {
    const result = await db.$transaction(async (tx) => {
      const existingEvent = await tx.processedStripeEvent.findUnique({
        where: { stripeEventId: event.id },
        select: { id: true },
      });

      if (existingEvent) {
        return "duplicate" as const;
      }

      await tx.purchase.upsert({
        where: {
          userId_courseId: { userId, courseId },
        },
        update: {
          stripeSessionId: session.id,
        },
        create: {
          userId,
          courseId,
          stripeSessionId: session.id,
        },
      });

      await tx.processedStripeEvent.create({
        data: {
          stripeEventId: event.id,
          eventType: event.type,
        },
      });

      return "processed" as const;
    });

    console.info("[STRIPE_WEBHOOK] checkout_completed", {
      eventId: event.id,
      eventType: event.type,
      status: result,
    });

    return NextResponse.json({ received: true });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      console.info("[STRIPE_WEBHOOK] duplicate_event_race", {
        eventId: event.id,
        eventType: event.type,
      });
      return NextResponse.json({ received: true });
    }

    console.error("[STRIPE_WEBHOOK] processing_failed", {
      eventId: event.id,
      eventType: event.type,
      errorCode:
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code?: unknown }).code ?? "unknown")
          : "unknown",
    });

    return jsonError("Webhook processing failed", 500);
  }
}
