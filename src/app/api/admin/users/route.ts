import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function GET() {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      loyaltyPoints: true,
      preferredLanguage: true,
      createdAt: true,
      _count: {
        select: {
          reports: true,
          submissions: true,
        },
      },
    },
  });

  return NextResponse.json({
    ok: true,
    data: { users },
    meta: { timestamp: new Date().toISOString() },
  });
}
