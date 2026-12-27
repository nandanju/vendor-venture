import type { CategoryConfig } from "@/lib/config/categories";
import { haversineDistanceKm, haversineDistanceMeters, isValidCoordinate } from "@/lib/geo/spatial";
import type { PipelineFunnelResult, RawPoiRecord, SourceTag } from "@/types";

const JUNK_NAMES = new Set([
  "",
  "unknown",
  "unnamed",
  "shop",
  "store",
  "business",
  "na",
  "n/a",
  "null",
  "undefined",
  "test",
  "-",
  ".",
]);

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|pvt|ltd|private|limited|shri|sri|new|bangalore|bengaluru|nagarbhavi)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Standard Jaro-Winkler similarity (0..1) for fuzzy business name deduplication.
 */
export function jaroWinklerSimilarity(aRaw: string, bRaw: string): number {
  const a = aRaw.trim();
  const b = bRaw.trim();
  if (!a.length && !b.length) return 1;
  if (!a.length || !b.length) return 0;
  if (a === b) return 1;

  const matchDistance = Math.floor(Math.max(a.length, b.length) / 2) - 1;
  const aMatches = new Array<boolean>(a.length).fill(false);
  const bMatches = new Array<boolean>(b.length).fill(false);

  let matches = 0;
  for (let i = 0; i < a.length; i++) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, b.length);
    for (let j = start; j < end; j++) {
      if (bMatches[j]) continue;
      if (a[i] !== b[j]) continue;
      aMatches[i] = true;
      bMatches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0;

  let t = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aMatches[i]) continue;
    while (!bMatches[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  const transpositions = t / 2;

  const jaro =
    (matches / a.length + matches / b.length + (matches - transpositions) / matches) / 3;

  // Winkler prefix boost up to 4 chars
  let prefix = 0;
  const maxPrefix = Math.min(4, a.length, b.length);
  for (let i = 0; i < maxPrefix; i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }

  return jaro + prefix * 0.1 * (1 - jaro);
}

function recordRichnessScore(r: RawPoiRecord): number {
  let score = 0;
  if (r.rating !== undefined) score += 4;
  if (r.userRatingsTotal !== undefined) score += 2;
  if (r.openingHours) score += 2;
  if (r.address) score += 2;
  if (r.priceLevel !== undefined) score += 1;
  if (r.sources.includes("GOOGLE PLACES")) score += 3;
  if (r.sources.includes("VERIFIED COMMUNITY")) score += 2;
  score += Math.min(3, Object.keys(r.rawTags ?? {}).length * 0.5);
  return score;
}

function mergeRecords(a: RawPoiRecord, b: RawPoiRecord): RawPoiRecord {
  const richA = recordRichnessScore(a);
  const richB = recordRichnessScore(b);
  const primary = richA >= richB ? a : b;
  const secondary = richA >= richB ? b : a;
  const mergedSources = Array.from(
    new Set<SourceTag>([...primary.sources, ...secondary.sources])
  );

  return {
    ...primary,
    osmId: primary.osmId ?? secondary.osmId,
    placeId: primary.placeId ?? secondary.placeId,
    communityId: primary.communityId ?? secondary.communityId,
    rating: primary.rating ?? secondary.rating,
    userRatingsTotal: primary.userRatingsTotal ?? secondary.userRatingsTotal,
    priceLevel: primary.priceLevel ?? secondary.priceLevel,
    openNow: primary.openNow ?? secondary.openNow,
    openingHours: primary.openingHours ?? secondary.openingHours,
    address: primary.address ?? secondary.address,
    mapUrl: primary.mapUrl ?? secondary.mapUrl,
    isCommunityVerified: primary.isCommunityVerified || secondary.isCommunityVerified,
    rawTags: { ...secondary.rawTags, ...primary.rawTags },
    sources: mergedSources,
  };
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function tokenMatchesText(token: string, text: string): boolean {
  const normalizedToken = token.toLowerCase().trim().replace(/_/g, " ");
  if (!normalizedToken) return false;
  const normalizedText = text.toLowerCase().replace(/[_/]+/g, " ");
  // Word-boundary match prevents false positives like "hp" in "shop" or "tea" in "steakhouse"
  const re = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(normalizedToken)}(?:$|[^a-z0-9])`, "i");
  return re.test(normalizedText);
}

export function matchesCategory(record: RawPoiRecord, category: CategoryConfig): boolean {
  if (
    record.isCommunityVerified &&
    (record.categoryTag === category.id ||
      record.rawTags?.categoryId === category.id)
  ) {
    return true;
  }

  const tagValues = Object.values(record.rawTags ?? {}).join(" ");
  const searchable = `${record.categoryTag} ${tagValues} ${record.name}`;

  if (category.id === "custom" && category.synonyms.length === 0) {
    return Boolean(record.rawTags?.shop || record.rawTags?.amenity || record.categoryTag);
  }

  for (const synonym of category.synonyms) {
    if (tokenMatchesText(synonym, searchable)) return true;
  }

  return false;
}

export const DEDUP_DISTANCE_METERS = 35;
export const DEDUP_NAME_SIMILARITY = 0.78;

/**
 * Exact 6-Stage Transparent Competitor Filtering & Cross-Source Deduplication Pipeline:
 * 1. rawRecords
 * 2. validRecords
 * 3. categoryMatch
 * 4. withinRadius
 * 5. duplicatesRemoved (exact osmId/placeId OR distance <= 35m AND Jaro-Winkler >= 0.78)
 * 6. finalUniqueCompetitors (sorted ascending by distanceKm)
 */
export function runCompetitorPipeline(params: {
  records: RawPoiRecord[];
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  category: CategoryConfig;
}): PipelineFunnelResult {
  const { records, centerLat, centerLng, radiusKm, category } = params;

  // Stage 1: Raw Records
  const rawRecords = records.length;

  // Stage 2: Valid Records
  const validList = records.filter((r) => {
    if (!isValidCoordinate(r.lat, r.lng)) return false;
    if (r.permanentlyClosed) return false;
    const trimmed = (r.name ?? "").trim().toLowerCase();
    if (!trimmed || JUNK_NAMES.has(trimmed)) return false;
    return true;
  });
  const validRecords = validList.length;

  // Stage 3: Category Match
  const categoryMatchedList = validList.filter((r) => matchesCategory(r, category));
  const categoryMatch = categoryMatchedList.length;

  // Stage 4: Within Radius (Haversine)
  const inRadiusList = categoryMatchedList
    .map((r) => ({
      ...r,
      distanceKm: haversineDistanceKm(centerLat, centerLng, r.lat, r.lng),
    }))
    .filter((r) => (r.distanceKm ?? Infinity) <= radiusKm);
  const withinRadius = inRadiusList.length;

  // Stage 5: Cross-Source Spatial + Fuzzy Name Deduplication
  const unique: RawPoiRecord[] = [];
  const dedupPairsSample: PipelineFunnelResult["dedupPairsSample"] = [];
  let duplicatesRemoved = 0;

  for (const candidate of inRadiusList) {
    let mergedIndex = -1;
    let mergeReason = "";
    let mergeSim = 1;
    let mergeDist = 0;

    const normCandidate = normalizeName(candidate.name);

    for (let i = 0; i < unique.length; i++) {
      const existing = unique[i];
      const exactOsm =
        Boolean(candidate.osmId && existing.osmId && candidate.osmId === existing.osmId);
      const exactPlace =
        Boolean(candidate.placeId && existing.placeId && candidate.placeId === existing.placeId);
      const exactCommunity =
        Boolean(
          candidate.communityId &&
            existing.communityId &&
            candidate.communityId === existing.communityId
        );

      if (exactOsm || exactPlace || exactCommunity) {
        mergedIndex = i;
        mergeReason = exactPlace
          ? "exact_place_id"
          : exactOsm
            ? "exact_osm_id"
            : "exact_community_id";
        mergeDist = haversineDistanceMeters(existing.lat, existing.lng, candidate.lat, candidate.lng);
        mergeSim = 1;
        break;
      }

      const distMeters = haversineDistanceMeters(
        existing.lat,
        existing.lng,
        candidate.lat,
        candidate.lng
      );

      if (distMeters <= DEDUP_DISTANCE_METERS) {
        const sim = jaroWinklerSimilarity(normalizeName(existing.name), normCandidate);
        if (sim >= DEDUP_NAME_SIMILARITY) {
          mergedIndex = i;
          mergeReason = "spatial_fuzzy_match";
          mergeDist = distMeters;
          mergeSim = sim;
          break;
        }
      }
    }

    if (mergedIndex >= 0) {
      const existing = unique[mergedIndex];
      const merged = mergeRecords(existing, candidate);
      merged.distanceKm = haversineDistanceKm(centerLat, centerLng, merged.lat, merged.lng);
      unique[mergedIndex] = merged;
      duplicatesRemoved++;
      if (dedupPairsSample.length < 15) {
        const droppedName =
          merged.name === candidate.name ? existing.name : candidate.name;
        dedupPairsSample.push({
          keptName: merged.name,
          droppedName,
          distanceMeters: Math.round(mergeDist * 10) / 10,
          similarity: Math.round(mergeSim * 100) / 100,
          reason: mergeReason,
        });
      }
    } else {
      unique.push(candidate);
    }
  }

  // Stage 6: Final Unique Competitors sorted ascending by distance
  unique.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));

  const osmCount = unique.filter((r) => r.sources.includes("OSM")).length;
  const googleCount = unique.filter((r) => r.sources.includes("GOOGLE PLACES")).length;
  const verifiedCommunityCount = unique.filter((r) =>
    r.sources.includes("VERIFIED COMMUNITY")
  ).length;

  return {
    rawRecords,
    validRecords,
    categoryMatch,
    withinRadius,
    duplicatesRemoved,
    finalUniqueCompetitors: unique.length,
    competitors: unique,
    nearestCompetitor: unique[0] ?? null,
    osmCount,
    googleCount,
    verifiedCommunityCount,
    dedupPairsSample,
  };
}
