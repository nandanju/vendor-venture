import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { safeErrorMessage } from "@/lib/security/rate-limit";

const SignalSchema = z.object({
  roomId: z.string().min(3).max(100),
  signalType: z.enum(["offer", "answer", "ice", "join", "leave", "call_invite", "call_end"]),
  payload: z.string().max(32_000),
});

async function authorizeRoom(roomId: string, userId: string, role: "USER" | "ADMIN") {
  if (role === "ADMIN") return true;
  const biz = await prisma.communityBusiness.findFirst({
    where: { meetingRoomId: roomId },
    select: { submittedById: true },
  });
  return Boolean(biz && biz.submittedById === userId);
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const body = await req.json();
    const parsed = SignalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid signaling message." } },
        { status: 400 }
      );
    }

    const allowed = await authorizeRoom(parsed.data.roomId, auth.user.id, auth.user.role);
    if (!allowed) {
      return NextResponse.json(
        { ok: false, error: { code: "FORBIDDEN", message: "Not authorized for this video room." } },
        { status: 403 }
      );
    }

    // Opportunistic TTL cleanup for signaling rows older than 2 hours
    prisma.webRtcSignal
      .deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 2 * 60 * 60_000) } } })
      .catch(() => {});

    // Always derive senderRole server-side from verified session
    const msg = await prisma.webRtcSignal.create({
      data: {
        roomId: parsed.data.roomId,
        senderRole: auth.user.role,
        senderId: auth.user.id,
        signalType: parsed.data.signalType,
        payload: parsed.data.payload,
      },
    });

    return NextResponse.json({
      ok: true,
      data: { signal: msg },
      meta: { timestamp: new Date().toISOString() },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { code: "SIGNAL_ERROR", message: safeErrorMessage(err, "Signaling write failed.") } },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(req.url);
  const roomId = searchParams.get("roomId");
  const afterRaw = searchParams.get("after");
  const mode = searchParams.get("mode");

  if (!roomId) {
    return NextResponse.json(
      { ok: false, error: { code: "ROOM_REQUIRED", message: "roomId query parameter required." } },
      { status: 400 }
    );
  }

  const allowed = await authorizeRoom(roomId, auth.user.id, auth.user.role);
  if (!allowed) {
    return NextResponse.json(
      { ok: false, error: { code: "FORBIDDEN", message: "Not authorized for this video room." } },
      { status: 403 }
    );
  }

  const parsedAfter = afterRaw ? new Date(afterRaw) : new Date(Date.now() - 30_000);
  if (Number.isNaN(parsedAfter.getTime())) {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_DATE", message: "Invalid 'after' timestamp." } },
      { status: 400 }
    );
  }

  if (mode === "sse") {
    const encoder = new TextEncoder();
    let closed = false;
    let interval: ReturnType<typeof setInterval> | null = null;

    const cleanup = () => {
      closed = true;
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };

    const stream = new ReadableStream({
      start(controller) {
        let lastTime = parsedAfter;
        const send = (obj: unknown) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
          } catch {
            cleanup();
          }
        };
        send({ type: "connected", roomId, ts: new Date().toISOString() });

        interval = setInterval(async () => {
          if (closed) return;
          try {
            const rows = await prisma.webRtcSignal.findMany({
              where: { roomId, createdAt: { gt: lastTime } },
              orderBy: { createdAt: "asc" },
              take: 30,
            });
            for (const row of rows) {
              send(row);
              lastTime = row.createdAt;
            }
          } catch {
            // ignore transient DB read issues
          }
        }, 1200);

        req.signal.addEventListener("abort", () => {
          cleanup();
          try {
            controller.close();
          } catch {
            // ignore
          }
        });
      },
      cancel() {
        cleanup();
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  const signals = await prisma.webRtcSignal.findMany({
    where: { roomId, createdAt: { gt: parsedAfter } },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  return NextResponse.json({
    ok: true,
    data: { signals },
    meta: { timestamp: new Date().toISOString() },
  });
}
