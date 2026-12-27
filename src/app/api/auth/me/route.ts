import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, requireAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { sanitizeText } from "@/lib/security/rate-limit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({
      ok: true,
      data: { user: null, ledger: [] },
      meta: { timestamp: new Date().toISOString() },
    });
  }

  const ledger = await prisma.loyaltyLedger.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    ok: true,
    data: { user, ledger },
    meta: { timestamp: new Date().toISOString() },
  });
}

const UpdateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  preferredLanguage: z.enum(["en", "kn", "hi", "te", "ta", "mr"]).optional(),
  defaultCapital: z.number().min(0).max(5_000_000).optional(),
});

export async function PATCH(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: { code: "INVALID_JSON", message: "Invalid JSON body." } },
      { status: 400 }
    );
  }
  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid profile fields." } },
      { status: 400 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: auth.user.id },
    data: {
      ...(parsed.data.name ? { name: sanitizeText(parsed.data.name, 80) } : {}),
      ...(parsed.data.preferredLanguage
        ? { preferredLanguage: parsed.data.preferredLanguage }
        : {}),
      ...(parsed.data.defaultCapital !== undefined
        ? { defaultCapital: parsed.data.defaultCapital }
        : {}),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      loyaltyPoints: true,
      preferredLanguage: true,
      defaultCapital: true,
    },
  });

  return NextResponse.json({
    ok: true,
    data: { user: updated },
    meta: { timestamp: new Date().toISOString() },
  });
}
