import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import {
  checkRateLimit,
  getClientIp,
  safeErrorMessage,
  sanitizeText,
} from "@/lib/security/rate-limit";

const RegisterSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(120),
  password: z.string().min(6).max(120),
  preferredLanguage: z.enum(["en", "kn", "hi", "te", "ta", "mr"]).optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `register:${ip}`, limit: 10, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: { code: "RATE_LIMITED", message: "Too many registrations. Wait a minute." } },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Please provide valid name, email, and password (min 6 characters).",
          },
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json(
        { ok: false, error: { code: "EMAIL_EXISTS", message: "An account with this email already exists." } },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const user = await prisma.user.create({
      data: {
        email,
        name: sanitizeText(parsed.data.name, 80),
        passwordHash,
        role: "USER",
        preferredLanguage: parsed.data.preferredLanguage ?? "en",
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

    const token = await createSessionToken({ userId: user.id, email: user.email, role: "USER" });
    const res = NextResponse.json(
      { ok: true, data: { user }, meta: { timestamp: new Date().toISOString() } },
      { status: 201 }
    );
    setSessionCookie(res, token, req);
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: safeErrorMessage(err, "Registration failed.") },
      },
      { status: 500 }
    );
  }
}
