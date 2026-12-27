import crypto from "crypto";
import { NextResponse } from "next/server";
import { runFullFeasibilityAnalysis } from "@/lib/pipeline/run-analysis";
import { safeErrorMessage } from "@/lib/security/rate-limit";
import { processBotMessage, type BotSessionState } from "@/lib/whatsapp/bot-engine";
import { matchCategoryInput, resolveLocationCoords } from "@/lib/whatsapp/match-helper";

interface PhoneSession {
  state: BotSessionState;
  updatedAt: number;
}
const sessions = new Map<string, PhoneSession>();

function pruneSessions() {
  const cutoff = Date.now() - 60 * 60_000;
  for (const [k, v] of sessions.entries()) {
    if (v.updatedAt < cutoff) sessions.delete(k);
  }
}

function verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (!appSecret) {
    return process.env.NODE_ENV !== "production";
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim();

  if (process.env.NODE_ENV === "production" && !expected) {
    return NextResponse.json(
      { ok: false, error: { code: "CONFIG_ERROR", message: "Webhook verify token not configured." } },
      { status: 500 }
    );
  }

  const targetToken = expected || "vendor-venture-verify-token";
  if (mode === "subscribe" && token === targetToken && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json(
    { ok: false, error: { code: "VERIFY_FAILED", message: "Invalid webhook verify token." } },
    { status: 403 }
  );
}

export async function POST(req: Request) {
  try {
    pruneSessions();
    const rawBody = await req.text();
    const signature = req.headers.get("x-hub-signature-256");
    if (!verifyMetaSignature(rawBody, signature)) {
      return NextResponse.json(
        { ok: false, error: { code: "INVALID_SIGNATURE", message: "Webhook signature mismatch." } },
        { status: 401 }
      );
    }

    const body = JSON.parse(rawBody);
    const message = body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    const from: string | undefined = message?.from;
    const text: string | undefined = message?.text?.body;

    if (!from || !text) {
      return NextResponse.json({ ok: true, data: { ignored: true } });
    }

    const current = sessions.get(from)?.state ?? { step: "MENU" };
    const reply = processBotMessage(text, current);
    let replyText = reply.text;
    let nextState = reply.nextState;

    if (reply.triggerAnalysis) {
      const coords = await resolveLocationCoords(reply.triggerAnalysis.location);
      const cat = matchCategoryInput(reply.triggerAnalysis.category);
      const { reportId, snapshot } = await runFullFeasibilityAnalysis({
        locationLabel: coords.label,
        lat: coords.lat,
        lng: coords.lng,
        radiusKm: 2,
        categoryId: cat.id,
        customCategory: cat.custom,
        availableCapital: reply.triggerAnalysis.capital,
      });
      const fallbackNote = coords.usedFallback
        ? "\n⚠️ _Exact pin not geocoded; defaulted to BDA Complex Nagarbhavi (560072)._"
        : "";
      replyText = [
        `📊 *Vendor Venture Report*`,
        `📍 ${snapshot.locationLabel} (${snapshot.radiusKm} km)${fallbackNote}`,
        `🎯 Score: *${snapshot.scoring.totalScore}/100 (${snapshot.scoring.verdictLabel})*`,
        `👥 Est. Pop: *${snapshot.demographics.estimatedPopulation.toLocaleString("en-IN")}* (${snapshot.demographics.dataStatus})`,
        `⚔️ Competitors: *${snapshot.pipeline.finalUniqueCompetitors}*`,
        `Report ID: ${reportId}`,
      ].join("\n");
      nextState = { step: "MENU", lastReportId: reportId };
    }

    sessions.set(from, { state: nextState, updatedAt: Date.now() });

    const token = process.env.WHATSAPP_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    let delivered = false;
    if (token && phoneId) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const metaRes = await fetch(`https://graph.facebook.com/v20.0/${phoneId}/messages`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: from,
            type: "text",
            text: { body: replyText },
          }),
          signal: controller.signal,
        });
        delivered = metaRes.ok;
      } finally {
        clearTimeout(timer);
      }
    }

    return NextResponse.json({
      ok: true,
      data: { from, replyText, nextStep: nextState.step, delivered },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { code: "WEBHOOK_ERROR", message: safeErrorMessage(err, "Webhook processing failed.") } },
      { status: 500 }
    );
  }
}
