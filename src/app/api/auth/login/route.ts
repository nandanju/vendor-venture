import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { checkRateLimit, getClientIp, safeErrorMessage } from "@/lib/security/rate-limit";

const LoginSchema = z.object({
  email: z.string().email().max(120),
  password: z.string().min(1).max(120),
  requireAdmin: z.boolean().optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit({ key: `login:${ip}`, limit: 15, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: { code: "RATE_LIMITED", message: "Too many login attempts. Wait a minute." } },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: { code: "VALIDATION_ERROR", message: "Please enter a valid email and password." },
        },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { ok: false, error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." } },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: { code: "INVALID_CREDENTIALS", message: "Invalid email or password." } },
        { status: 401 }
      );
    }

    if (parsed.data.requireAdmin && user.role !== "ADMIN") {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "NOT_ADMIN",
            message: "This account does not have Administrator portal privileges.",
          },
        },
        { status: 403 }
      );
    }

    const role = user.role === "ADMIN" ? "ADMIN" : "USER";
    const token = await createSessionToken({ userId: user.id, email: user.email, role });

    const safeUser = {
      id: user.id,
      email: user.email,
      name: user.name,
      role,
      loyaltyPoints: user.loyaltyPoints,
      preferredLanguage: user.preferredLanguage,
      defaultCapital: user.defaultCapital,
    };

    const res = NextResponse.json({
      ok: true,
      data: { user: safeUser },
      meta: { timestamp: new Date().toISOString() },
    });
    setSessionCookie(res, token, req);
    return res;
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: safeErrorMessage(err, "Login failed.") } },
      { status: 500 }
    );
  }
}
