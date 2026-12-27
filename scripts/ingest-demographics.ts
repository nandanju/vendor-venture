import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

function parseArgs(): { file: string; sourceType: "DIRECT_DATA" | "PROXY_ESTIMATE" } {
  const args = process.argv.slice(2);
  let file = "";
  let sourceType: "DIRECT_DATA" | "PROXY_ESTIMATE" = "DIRECT_DATA";

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--file" && args[i + 1]) file = args[++i];
    if (args[i] === "--proxy") sourceType = "PROXY_ESTIMATE";
  }

  if (!file) {
    console.error(
      "Usage: npx tsx scripts/ingest-demographics.ts --file data/sample/gba-wards-sample.csv [--proxy]"
    );
    process.exit(1);
  }
  return { file, sourceType };
}

function getPolygonCentroidAndArea(ring: Array<[number, number]>) {
  let lngSum = 0;
  let latSum = 0;
  let area2 = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % n];
    lngSum += x1;
    latSum += y1;
    area2 += x1 * y2 - x2 * y1;
  }
  const lat = latSum / n;
  const lng = lngSum / n;
  // Convert deg² to km² near Bengaluru (~12.97°N)
  const kmPerDegLat = 111.32;
  const kmPerDegLng = 111.32 * Math.cos((lat * Math.PI) / 180);
  const areaSqKm = Math.max(0.05, Math.abs(area2 * 0.5) * kmPerDegLat * kmPerDegLng);
  return { lat, lng, areaSqKm };
}

async function main() {
  const { file, sourceType } = parseArgs();
  const fullPath = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`File not found: ${fullPath}`);
  }

  const raw = fs.readFileSync(fullPath, "utf-8");
  let imported = 0;

  if (fullPath.endsWith(".geojson") || fullPath.endsWith(".json")) {
    const json = JSON.parse(raw);
    const features = json.features ?? [];
    for (const f of features) {
      const props = f.properties ?? {};
      const geom = f.geometry;
      const ring =
        geom?.type === "Polygon"
          ? geom.coordinates?.[0]
          : geom?.type === "MultiPolygon"
            ? geom.coordinates?.[0]?.[0]
            : null;
      const calc = ring ? getPolygonCentroidAndArea(ring) : null;
      const wardCode = String(props.ward_code || props.WARD_NO || props.id || `WARD-${imported + 1}`);
      const wardName = String(props.ward_name || props.WARD_NAME || props.name || wardCode);
      const pop = Number(props.population || props.TOT_P || props.voters || 0);
      if (pop <= 0) continue;

      await prisma.wardDemographic.upsert({
        where: { wardCode },
        update: {
          wardName,
          corporation: String(props.corporation || "BWCC/GBA"),
          sourceType,
          sourceLabel: String(props.source_label || `Ingested GeoJSON (${path.basename(fullPath)})`),
          centerLat: Number(props.center_lat ?? calc?.lat ?? 12.96824),
          centerLng: Number(props.center_lng ?? calc?.lng ?? 77.51266),
          areaSqKm: Number(props.area_sq_km ?? calc?.areaSqKm ?? 2.5),
          population: pop,
          households: Number(props.households || Math.round(pop / 3.9)),
          literacyRate: props.literacy_rate ? Number(props.literacy_rate) : null,
          workforceRate: props.workforce_rate ? Number(props.workforce_rate) : null,
          polygonGeoJson: geom ? JSON.stringify(geom) : null,
          year: Number(props.year || 2025),
        },
        create: {
          wardCode,
          wardName,
          corporation: String(props.corporation || "BWCC/GBA"),
          sourceType,
          sourceLabel: String(props.source_label || `Ingested GeoJSON (${path.basename(fullPath)})`),
          centerLat: Number(props.center_lat ?? calc?.lat ?? 12.96824),
          centerLng: Number(props.center_lng ?? calc?.lng ?? 77.51266),
          areaSqKm: Number(props.area_sq_km ?? calc?.areaSqKm ?? 2.5),
          population: pop,
          households: Number(props.households || Math.round(pop / 3.9)),
          literacyRate: props.literacy_rate ? Number(props.literacy_rate) : null,
          workforceRate: props.workforce_rate ? Number(props.workforce_rate) : null,
          polygonGeoJson: geom ? JSON.stringify(geom) : null,
          year: Number(props.year || 2025),
        },
      });
      imported++;
    }
  } else {
    // CSV format
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const idx = (name: string) => headers.indexOf(name);

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.trim());
      const wardCode = cols[idx("ward_code")];
      if (!wardCode) continue;
      const pop = Number(cols[idx("population")] || 0);
      if (pop <= 0) continue;

      const rowSourceType =
        (cols[idx("source_type")] as "DIRECT_DATA" | "PROXY_ESTIMATE") || sourceType;

      await prisma.wardDemographic.upsert({
        where: { wardCode },
        update: {
          wardName: cols[idx("ward_name")] || wardCode,
          corporation: cols[idx("corporation")] || "BWCC/GBA",
          sourceType: rowSourceType,
          sourceLabel: cols[idx("source_label")] || path.basename(fullPath),
          centerLat: Number(cols[idx("center_lat")] || 12.96824),
          centerLng: Number(cols[idx("center_lng")] || 77.51266),
          areaSqKm: Number(cols[idx("area_sq_km")] || 2.5),
          population: pop,
          households: Number(cols[idx("households")] || Math.round(pop / 3.9)),
          literacyRate: cols[idx("literacy_rate")] ? Number(cols[idx("literacy_rate")]) : null,
          workforceRate: cols[idx("workforce_rate")] ? Number(cols[idx("workforce_rate")]) : null,
          year: Number(cols[idx("year")] || 2025),
        },
        create: {
          wardCode,
          wardName: cols[idx("ward_name")] || wardCode,
          corporation: cols[idx("corporation")] || "BWCC/GBA",
          sourceType: rowSourceType,
          sourceLabel: cols[idx("source_label")] || path.basename(fullPath),
          centerLat: Number(cols[idx("center_lat")] || 12.96824),
          centerLng: Number(cols[idx("center_lng")] || 77.51266),
          areaSqKm: Number(cols[idx("area_sq_km")] || 2.5),
          population: pop,
          households: Number(cols[idx("households")] || Math.round(pop / 3.9)),
          literacyRate: cols[idx("literacy_rate")] ? Number(cols[idx("literacy_rate")]) : null,
          workforceRate: cols[idx("workforce_rate")] ? Number(cols[idx("workforce_rate")]) : null,
          year: Number(cols[idx("year")] || 2025),
        },
      });
      imported++;
    }
  }

  await prisma.auditLog.create({
    data: {
      actorName: "CLI Ingest",
      action: "DATA_INGESTED",
      entityType: "WardDemographic",
      entityId: path.basename(fullPath),
      entityName: `${imported} ward records imported`,
      note: `Source type: ${sourceType}`,
    },
  });

  console.log(`Successfully ingested ${imported} ward demographic record(s) from ${path.basename(fullPath)}.`);
}

main()
  .catch((err) => {
    console.error("Demographics ingestion failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
