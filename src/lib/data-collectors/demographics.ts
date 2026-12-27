import type { WardDemographic } from "@prisma/client";
import { prisma } from "@/lib/db";
import { estimateCirclePolygonOverlap } from "@/lib/geo/spatial";
import type { AnchorRecord, DemographicEstimate } from "@/types";

/**
 * Source C: Demographics / Population Catchment Layer.
 * Computes area-weighted population from ingested `ward_demographics` records.
 * Accepts preloaded `wards` to avoid redundant DB scans across radius comparisons.
 */
export async function collectDemographics(params: {
  lat: number;
  lng: number;
  radiusKm: number;
  anchors: AnchorRecord[];
  wards?: WardDemographic[];
}): Promise<DemographicEstimate> {
  const { lat, lng, radiusKm, anchors } = params;
  const circleAreaSqKm = Math.max(Math.PI * radiusKm * radiusKm, 0.5);

  const wards = params.wards ?? (await prisma.wardDemographic.findMany());
  if (wards.length > 0) {
    let weightedPop = 0;
    let weightedHouseholds = 0;
    let totalCoveredSqKm = 0;
    let literacySum = 0;
    let workforceSum = 0;
    let weightSum = 0;
    let hasDirect = false;
    const matchedWards: string[] = [];

    for (const ward of wards) {
      const { overlapFractionOfWard, circleAreaInsideWardSqKm } =
        estimateCirclePolygonOverlap(
          lat,
          lng,
          radiusKm,
          ward.centerLat,
          ward.centerLng,
          ward.areaSqKm,
          ward.polygonGeoJson
        );
      if (overlapFractionOfWard > 0.01) {
        const popContrib = ward.population * overlapFractionOfWard;
        const hhContrib = ward.households * overlapFractionOfWard;
        weightedPop += popContrib;
        weightedHouseholds += hhContrib;
        totalCoveredSqKm += circleAreaInsideWardSqKm;
        matchedWards.push(ward.wardName);
        if (ward.sourceType === "DIRECT_DATA") hasDirect = true;

        if (ward.literacyRate !== null && ward.literacyRate !== undefined) {
          literacySum += ward.literacyRate * popContrib;
        } else {
          literacySum += 88 * popContrib;
        }
        if (ward.workforceRate !== null && ward.workforceRate !== undefined) {
          workforceSum += ward.workforceRate * popContrib;
        } else {
          workforceSum += 46 * popContrib;
        }
        weightSum += popContrib;
      }
    }

    if (weightedPop >= 500) {
      // Scale remaining uncovered edge using average urban density of matched wards
      const avgDensity = weightedPop / Math.max(totalCoveredSqKm, 0.5);
      const coverageRatio = Math.min(1, totalCoveredSqKm / circleAreaSqKm);
      const finalPop =
        coverageRatio < 0.75
          ? Math.round(weightedPop + avgDensity * (circleAreaSqKm - totalCoveredSqKm) * 0.72)
          : Math.round(weightedPop);
      const finalHh = Math.round(
        weightedHouseholds * (finalPop / Math.max(weightedPop, 1))
      );

      return {
        estimatedPopulation: finalPop,
        householdsEstimate: finalHh,
        densityPerSqKm: finalPop / circleAreaSqKm,
        literacyRate: weightSum > 0 ? Math.round((literacySum / weightSum) * 10) / 10 : 88.5,
        workforceRate: weightSum > 0 ? Math.round((workforceSum / weightSum) * 10) / 10 : 46.2,
        dataStatus: hasDirect ? "DIRECT DATA" : "PROXY ESTIMATE",
        sourceLabel: hasDirect
          ? "Ingested Census 2011 / GBA-BWCC Ward Data"
          : "Ward Baseline Proxy (Upload official Census/GBA CSV for DIRECT DATA)",
        matchedWards: matchedWards.slice(0, 6),
        note: `Area-weighted overlap across ${matchedWards.length} ward record(s) (${Math.round(
          coverageRatio * 100
        )}% direct polygon/disc coverage).`,
      };
    }
  }

  // Explicit OSM residential/anchor-density fallback (NEVER silent 0!)
  const apts = anchors.filter(
    (a) => a.anchorType === "apartment" && a.distanceKm <= radiusKm
  ).length;
  const schools = anchors.filter(
    (a) =>
      (a.anchorType === "school" ||
        a.anchorType === "college" ||
        a.anchorType === "university") &&
      a.distanceKm <= radiusKm
  ).length;
  const stops = anchors.filter(
    (a) =>
      (a.anchorType === "transit_bus" || a.anchorType === "transit_rail") &&
      a.distanceKm <= radiusKm
  ).length;

  const estimatedDensity = Math.min(28000, Math.max(9500, 10500 + apts * 220 + schools * 650 + stops * 380));
  const fallbackPop = Math.round(estimatedDensity * circleAreaSqKm);

  return {
    estimatedPopulation: fallbackPop,
    householdsEstimate: Math.round(fallbackPop / 3.9),
    densityPerSqKm: estimatedDensity,
    literacyRate: 88.2,
    workforceRate: 45.8,
    dataStatus: "PROXY ESTIMATE",
    sourceLabel: "OSM Residential & Anchor-Density Fallback Proxy",
    matchedWards: [],
    note: `No uploaded ward polygon overlapped this pin. Extrapolated using ${apts} apartments, ${schools} education anchors & ${stops} transit nodes (Bengaluru urban baseline). Run scripts/ingest-demographics.ts to load official GBA/Census data.`,
  };
}
