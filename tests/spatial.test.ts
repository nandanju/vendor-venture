import { describe, expect, it } from "vitest";
import {
  clamp,
  estimateCirclePolygonOverlap,
  haversineDistanceKm,
  isValidCoordinate,
  pointInPolygon,
} from "@/lib/geo/spatial";

describe("Spatial & Geo Helpers", () => {
  it("guards NaN and out-of-range coordinates safely", () => {
    expect(clamp(Number.NaN, 0, 10)).toBe(0);
    expect(clamp(Number.POSITIVE_INFINITY, 0, 10)).toBe(0);
    expect(isValidCoordinate(12.9646, 77.50659)).toBe(true);
    expect(isValidCoordinate(91, 77.5)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 77.5)).toBe(false);
    expect(haversineDistanceKm(12.9646, 77.50659, 12.9646, 77.50659)).toBe(0);
  });

  it("supports Polygon and MultiPolygon GeoJSON overlap estimation", () => {
    const square = [
      [77.5, 12.96],
      [77.52, 12.96],
      [77.52, 12.98],
      [77.5, 12.98],
      [77.5, 12.96],
    ] as Array<[number, number]>;
    expect(pointInPolygon(12.968, 77.512, square)).toBe(true);
    expect(pointInPolygon(12.9, 77.512, square)).toBe(false);

    const multiGeo = JSON.stringify({
      type: "MultiPolygon",
      coordinates: [[square]],
    });
    const overlap = estimateCirclePolygonOverlap(12.968, 77.512, 1, 12.97, 77.51, 4.8, multiGeo);
    expect(overlap.overlapFractionOfWard).toBeGreaterThan(0.3);
    expect(overlap.overlapFractionOfWard).toBeLessThanOrEqual(1);
  });
});
