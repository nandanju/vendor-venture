import { prisma } from "@/lib/db";
import { boundingBox, haversineDistanceKm } from "@/lib/geo/spatial";
import type { RawPoiRecord } from "@/types";

/**
 * Source E: Vendor Venture Crowdsourced & Verified DB.
 * STRICT RULE: ONLY `VERIFIED` and non-demo entries count toward real-world competitor density and scoring.
 */
export async function collectVerifiedCommunityBusinesses(params: {
  lat: number;
  lng: number;
  radiusKm: number;
}): Promise<RawPoiRecord[]> {
  const bb = boundingBox(params.lat, params.lng, params.radiusKm);
  const verified = await prisma.communityBusiness.findMany({
    where: {
      status: "VERIFIED",
      isDemo: false,
      lat: { gte: bb.south, lte: bb.north },
      lng: { gte: bb.west, lte: bb.east },
    },
  });

  return verified
    .map((b) => {
      const distanceKm = haversineDistanceKm(params.lat, params.lng, b.lat, b.lng);
      return {
        id: `community-${b.id}`,
        communityId: b.id,
        name: b.name,
        lat: b.lat,
        lng: b.lng,
        categoryTag: b.categoryId,
        rawTags: {
          categoryId: b.categoryId,
          categoryLabel: b.categoryLabel,
          landmark: b.landmark ?? "",
          verified: "true",
        },
        sources: ["VERIFIED COMMUNITY"] as RawPoiRecord["sources"],
        address: b.address,
        distanceKm,
        isCommunityVerified: true,
        mapUrl: `https://www.openstreetmap.org/?mlat=${b.lat}&mlon=${b.lng}#map=18/${b.lat}/${b.lng}`,
      };
    })
    .filter((r) => r.distanceKm <= params.radiusKm);
}
