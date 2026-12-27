import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

async function main() {
  const args = process.argv.slice(2);
  let file = "";
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--file" && args[i + 1]) file = args[++i];
  }
  if (!file) {
    console.error(
      "Usage: npx tsx scripts/ingest-civic-data.ts --file data/sample/bengaluru-civic-sample.json"
    );
    process.exit(1);
  }

  const fullPath = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
  const raw = fs.readFileSync(fullPath, "utf-8");
  const records: Array<Record<string, any>> = [];

  if (fullPath.endsWith(".json")) {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) records.push(...parsed);
    else if (Array.isArray(parsed.records)) records.push(...parsed.records);
    else if (Array.isArray(parsed.features)) {
      for (const f of parsed.features) {
        records.push({
          ...f.properties,
          lng: f.geometry?.coordinates?.[0],
          lat: f.geometry?.coordinates?.[1],
        });
      }
    }
  } else {
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const headers = lines[0].split(",").map((h) => h.trim());
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => (obj[h] = cols[idx] ?? ""));
      records.push(obj);
    }
  }

  let imported = 0;
  for (const r of records) {
    const lat = Number(r.lat ?? r.latitude);
    const lng = Number(r.lng ?? r.lon ?? r.longitude);
    const name = String(r.name ?? r.title ?? "").trim();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !name) continue;

    const extId = String(
      r.externalId ?? r.id ?? `civic-${name.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${lat.toFixed(4)}`
    );
    await prisma.civicMarker.upsert({
      where: { externalId: extId },
      update: {
        name,
        markerType: String(r.markerType ?? r.type ?? "commercial_node"),
        lat,
        lng,
        wardName: r.wardName ? String(r.wardName) : null,
        sourceLabel: String(r.sourceLabel ?? "Bengaluru Open Data / BWCC"),
      },
      create: {
        externalId: extId,
        name,
        markerType: String(r.markerType ?? r.type ?? "commercial_node"),
        lat,
        lng,
        wardName: r.wardName ? String(r.wardName) : null,
        sourceLabel: String(r.sourceLabel ?? "Bengaluru Open Data / BWCC"),
      },
    });
    imported++;
  }

  await prisma.auditLog.create({
    data: {
      actorName: "CLI Ingest",
      action: "DATA_INGESTED",
      entityType: "CivicMarker",
      entityId: path.basename(fullPath),
      entityName: `${imported} civic markers imported`,
    },
  });

  console.log(`Successfully ingested ${imported} civic marker(s) from ${path.basename(fullPath)}.`);
}

main()
  .catch((err) => {
    console.error("Civic ingestion failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
