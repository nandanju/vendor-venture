interface Bucket {
  timestamps: number[];
  lastSeen: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 2000;
let opsSincePrune = 0;

function pruneExpired(now: number, maxAgeMs = 15 * 60_000) {
  for (const [k, b] of buckets.entries()) {
    if (now - b.lastSeen > maxAgeMs) buckets.delete(k);
  }
  if (buckets.size > MAX_BUCKETS) {
    const excess = buckets.size - MAX_BUCKETS;
    let removed = 0;
    for (const k of buckets.keys()) {
      buckets.delete(k);
      if (++removed >= excess) break;
    }
  }
}

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; remaining: number; resetAtMs: number } {
  const now = Date.now();
  if (++opsSincePrune >= 100) {
    opsSincePrune = 0;
    pruneExpired(now);
  }

  const windowStart = now - params.windowMs;
  const bucket = buckets.get(params.key) ?? { timestamps: [], lastSeen: now };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);
  bucket.lastSeen = now;

  if (bucket.timestamps.length >= params.limit) {
    buckets.set(params.key, bucket);
    return {
      allowed: false,
      remaining: 0,
      resetAtMs: (bucket.timestamps[0] ?? now) + params.windowMs,
    };
  }

  bucket.timestamps.push(now);
  buckets.set(params.key, bucket);
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - bucket.timestamps.length),
    resetAtMs: now + params.windowMs,
  };
}

export function getClientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "local";
}

export function sanitizeText(value: string, maxLen = 300): string {
  return value.replace(/[<>]/g, "").trim().slice(0, maxLen);
}

export function safeErrorMessage(err: unknown, fallback = "Internal server error."): string {
  if (process.env.NODE_ENV === "development" && err instanceof Error) {
    return err.message;
  }
  return fallback;
}
