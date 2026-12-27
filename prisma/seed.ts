import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Vendor Venture database (Nagarbhavi, Bengaluru — PIN 560072)...");

  const userPass = await bcrypt.hash("vendor123", 10);
  const adminPass = await bcrypt.hash("admin123", 10);

  const demoUser = await prisma.user.upsert({
    where: { email: "entrepreneur@vendorventure.in" },
    update: {},
    create: {
      email: "entrepreneur@vendorventure.in",
      name: "Ananya Rao",
      passwordHash: userPass,
      role: "USER",
      loyaltyPoints: 20,
      preferredLanguage: "en",
      defaultCapital: 250000,
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@vendorventure.in" },
    update: {},
    create: {
      email: "admin@vendorventure.in",
      name: "Nagarbhavi Admin",
      passwordHash: adminPass,
      role: "ADMIN",
      loyaltyPoints: 0,
      preferredLanguage: "en",
      defaultCapital: 0,
    },
  });

  // Load sample ward baseline CSV (explicitly tagged PROXY_ESTIMATE until official Census/GBA upload)
  const wardCsvPath = path.join(process.cwd(), "data/sample/gba-wards-sample.csv");
  if (fs.existsSync(wardCsvPath)) {
    const lines = fs
      .readFileSync(wardCsvPath, "utf-8")
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      if (cols.length < 13) continue;
      await prisma.wardDemographic.upsert({
        where: { wardCode: cols[0] },
        update: {},
        create: {
          wardCode: cols[0],
          wardName: cols[1],
          corporation: cols[2],
          sourceType: cols[3],
          sourceLabel: cols[4],
          centerLat: Number(cols[5]),
          centerLng: Number(cols[6]),
          areaSqKm: Number(cols[7]),
          population: Number(cols[8]),
          households: Number(cols[9]),
          literacyRate: Number(cols[10]),
          workforceRate: Number(cols[11]),
          year: Number(cols[12]),
        },
      });
    }
  }

  // Load sample civic markers JSON
  const civicPath = path.join(process.cwd(), "data/sample/bengaluru-civic-sample.json");
  if (fs.existsSync(civicPath)) {
    const markers = JSON.parse(fs.readFileSync(civicPath, "utf-8")) as Array<{
      externalId: string;
      markerType: string;
      name: string;
      lat: number;
      lng: number;
      wardName?: string;
      sourceLabel?: string;
    }>;
    for (const m of markers) {
      await prisma.civicMarker.upsert({
        where: { externalId: m.externalId },
        update: {},
        create: {
          externalId: m.externalId,
          markerType: m.markerType,
          name: m.name,
          lat: m.lat,
          lng: m.lng,
          wardName: m.wardName ?? "Nagarbhavi",
          sourceLabel: m.sourceLabel ?? "Sample Bengaluru Open Data Template",
        },
      });
    }
  }

  // Seed initial community submissions workflow demonstration entries (no fake competitor inflation!)
  const existingCount = await prisma.communityBusiness.count();
  if (existingCount === 0) {
    const pendingShop = await prisma.communityBusiness.create({
      data: {
        name: "Sri Lakshmi Condiments & Tea Point",
        categoryId: "tiffin-restaurant",
        categoryLabel: "Tea & Snack Stall / Tiffin",
        address: "Near 9th Main Road, Nagarbhavi 2nd Stage, Bengaluru 560072",
        landmark: "Opposite BDA Park North Gate",
        lat: 12.9668,
        lng: 77.5112,
        status: "UNDER_REVIEW",
        meetingRoomId: "vv-room-seed-1",
        submittedById: demoUser.id,
      },
    });

    const verifiedShop = await prisma.communityBusiness.create({
      data: {
        name: "Nagarbhavi Fresh Mart & Provisions (Demo Workflow Sample)",
        categoryId: "supermarket-kirana",
        categoryLabel: "Grocery Store / Kirana",
        address: "80 Feet Road, near BDA Complex, Nagarbhavi, Bengaluru 560072",
        landmark: "200m south of BDA Complex signal",
        lat: 12.9661,
        lng: 77.5134,
        status: "VERIFIED",
        isDemo: true,
        adminNote: "Demo workflow sample — excluded from live scoring to preserve data honesty.",
        pointsAwarded: 20,
        submittedById: demoUser.id,
        reviewedById: adminUser.id,
        reviewedAt: new Date(),
      },
    });

    await prisma.loyaltyLedger.create({
      data: {
        userId: demoUser.id,
        delta: 20,
        reason: "Verified community shop: Nagarbhavi Fresh Mart & Provisions",
        referenceId: verifiedShop.id,
      },
    });

    await prisma.auditLog.createMany({
      data: [
        {
          actorId: demoUser.id,
          actorName: demoUser.name,
          action: "BUSINESS_SUBMITTED",
          entityType: "CommunityBusiness",
          entityId: pendingShop.id,
          entityName: pendingShop.name,
          statusTo: "UNDER_REVIEW",
          note: "Submitted for Admin Video Verification",
        },
        {
          actorId: adminUser.id,
          actorName: adminUser.name,
          action: "BUSINESS_VERIFIED",
          entityType: "CommunityBusiness",
          entityId: verifiedShop.id,
          entityName: verifiedShop.name,
          statusTo: "VERIFIED",
          note: "Approved & +20 Loyalty Points awarded",
        },
      ],
    });
  }

  console.log("Seed complete!");
  console.log("Demo User : entrepreneur@vendorventure.in / vendor123");
  console.log("Demo Admin: admin@vendorventure.in / admin123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
