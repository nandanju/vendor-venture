import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { safeErrorMessage, sanitizeText } from "@/lib/security/rate-limit";

const DecisionSchema = z.object({
  decision: z.enum(["VERIFY", "REJECT", "UNDER_REVIEW"]),
  note: z.string().max(400).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin();
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = DecisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: { code: "VALIDATION_ERROR", message: "Invalid decision payload." } },
        { status: 400 }
      );
    }

    if (parsed.data.decision === "REJECT" && !parsed.data.note?.trim()) {
      return NextResponse.json(
        { ok: false, error: { code: "NOTE_REQUIRED", message: "An admin rejection reason note is required." } },
        { status: 400 }
      );
    }

    const note = parsed.data.note ? sanitizeText(parsed.data.note, 400) : null;

    const txResult = await prisma.$transaction(async (tx) => {
      const existing = await tx.communityBusiness.findUnique({ where: { id } });
      if (!existing) return null;

      if (parsed.data.decision === "VERIFY") {
        // Conditional atomic update avoids double-awarding points under concurrent admin clicks
        const claimed = await tx.communityBusiness.updateMany({
          where: { id, pointsAwarded: 0 },
          data: { pointsAwarded: 20 },
        });
        const awardNow = claimed.count > 0 ? 20 : 0;

        const updated = await tx.communityBusiness.update({
          where: { id },
          data: {
            status: "VERIFIED",
            adminNote: note ?? "Verified by Admin during review — promoted to live spatial dataset.",
            reviewedById: auth.user.id,
            reviewedAt: new Date(),
          },
        });

        if (awardNow > 0) {
          await tx.user.update({
            where: { id: existing.submittedById },
            data: { loyaltyPoints: { increment: awardNow } },
          });
          await tx.loyaltyLedger.create({
            data: {
              userId: existing.submittedById,
              delta: awardNow,
              reason: `Verified unmapped shop: ${existing.name}`,
              referenceId: existing.id,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: auth.user.id,
            actorName: auth.user.name,
            action: "BUSINESS_VERIFIED",
            entityType: "CommunityBusiness",
            entityId: existing.id,
            entityName: existing.name,
            statusTo: "VERIFIED",
            note: awardNow > 0 ? `Approved (+${awardNow} Pts awarded)` : "Confirmed verified",
          },
        });

        return updated;
      }

      if (parsed.data.decision === "REJECT") {
        // If reverting a previously verified shop, atomically claw back awarded loyalty points
        const clawback = existing.pointsAwarded > 0 ? existing.pointsAwarded : 0;
        const updated = await tx.communityBusiness.update({
          where: { id },
          data: {
            status: "REJECTED",
            adminNote: note,
            pointsAwarded: 0,
            reviewedById: auth.user.id,
            reviewedAt: new Date(),
          },
        });

        if (clawback > 0) {
          await tx.user.update({
            where: { id: existing.submittedById },
            data: { loyaltyPoints: { decrement: clawback } },
          });
          await tx.loyaltyLedger.create({
            data: {
              userId: existing.submittedById,
              delta: -clawback,
              reason: `Reverted verification: ${existing.name}`,
              referenceId: existing.id,
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorId: auth.user.id,
            actorName: auth.user.name,
            action: "BUSINESS_REJECTED",
            entityType: "CommunityBusiness",
            entityId: existing.id,
            entityName: existing.name,
            statusTo: "REJECTED",
            note: clawback > 0 ? `${note ?? "Rejected"} (-${clawback} Pts clawed back)` : (note ?? "Rejected by admin"),
          },
        });

        return updated;
      }

      const updated = await tx.communityBusiness.update({
        where: { id },
        data: {
          status: "UNDER_REVIEW",
          adminNote: note ?? existing.adminNote,
          reviewedById: auth.user.id,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: auth.user.id,
          actorName: auth.user.name,
          action: "BUSINESS_UNDER_REVIEW",
          entityType: "CommunityBusiness",
          entityId: existing.id,
          entityName: existing.name,
          statusTo: "UNDER_REVIEW",
          note: note ?? "Moved to active review",
        },
      });

      return updated;
    });

    if (!txResult) {
      return NextResponse.json(
        { ok: false, error: { code: "NOT_FOUND", message: "Submission not found." } },
        { status: 404 }
      );
    }

    return NextResponse.json({
      ok: true,
      data: { business: txResult },
      meta: { timestamp: new Date().toISOString() },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { code: "INTERNAL_ERROR", message: safeErrorMessage(err, "Decision failed.") } },
      { status: 500 }
    );
  }
}
