import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { UserSession } from "@/types";

export const SESSION_COOKIE_NAME = "vv_session";

// Ephemeral fallback ONLY for local dev/test when AUTH_SECRET is unset (never hardcoded!)
const globalForAuth = globalThis as unknown as { __vvDevSecret?: string };

function getSecretKey(): Uint8Array {
  const configured = process.env.AUTH_SECRET?.trim();
  const isProd = process.env.NODE_ENV === "production";

  if (configured && configured.length >= 32) {
    if (isProd && configured.startsWith("change-me-")) {
      throw new Error(
        "AUTH_SECRET uses the placeholder example value. Set a strong 32+ char secret in production."
      );
    }
    return new TextEncoder().encode(configured);
  }

  if (isProd) {
    throw new Error(
      "AUTH_SECRET environment variable must be set to at least 32 characters in production."
    );
  }

  if (!globalForAuth.__vvDevSecret) {
    globalForAuth.__vvDevSecret = crypto.randomBytes(48).toString("hex");
  }
  return new TextEncoder().encode(globalForAuth.__vvDevSecret);
}

export function shouldUseSecureCookie(req?: Request): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  if (req) {
    const proto = req.headers.get("x-forwarded-proto");
    if (proto) return proto.split(",")[0].trim() === "https";
    return req.url.startsWith("https://");
  }
  return process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL);
}

export async function createSessionToken(payload: {
  userId: string;
  email: string;
  role: "USER" | "ADMIN";
}): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; email: string; role: "USER" | "ADMIN" } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (typeof payload.userId !== "string" || typeof payload.email !== "string") {
      return null;
    }
    const role = payload.role === "ADMIN" ? "ADMIN" : "USER";
    return { userId: payload.userId, email: payload.email, role };
  } catch {
    return null;
  }
}

export function setSessionCookie(res: NextResponse, token: string, req?: Request) {
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(res: NextResponse, req?: Request) {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req),
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<UserSession | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const verified = await verifySessionToken(token);
    if (!verified) return null;

    const user = await prisma.user.findUnique({
      where: { id: verified.userId },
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
    if (!user) return null;
    return {
      ...user,
      role: user.role === "ADMIN" ? "ADMIN" : "USER",
    };
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<
  { user: UserSession; errorResponse: null } | { user: null; errorResponse: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          ok: false,
          error: { code: "UNAUTHORIZED", message: "Please sign in to continue." },
        },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireAdmin(): Promise<
  { user: UserSession; errorResponse: null } | { user: null; errorResponse: NextResponse }
> {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth;
  if (auth.user.role !== "ADMIN") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        {
          ok: false,
          error: { code: "FORBIDDEN", message: "Administrator privileges required." },
        },
        { status: 403 }
      ),
    };
  }
  return auth;
}
