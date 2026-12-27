import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateLoan, REFERENCE_SCHEMES_2026 } from "@/lib/finance/loan-engine";

const FinanceSchema = z.object({
  mode: z.enum(["FORWARD", "REVERSE"]).optional(),
  projectCost: z.number().min(0).max(5_000_000).optional(),
  availableCapital: z.number().min(0).max(5_000_000).optional(),
  marginPercent: z.number().min(5).max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = FinanceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid loan inputs." } },
        { status: 400 }
      );
    }

    const calculation = calculateLoan(parsed.data);
    return NextResponse.json({
      ok: true,
      data: { calculation, referenceSchemes2026: REFERENCE_SCHEMES_2026 },
      meta: { timestamp: new Date().toISOString() },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "CALCULATION_ERROR",
          message: err instanceof Error ? err.message : "Failed to calculate loan.",
        },
      },
      { status: 500 }
    );
  }
}
