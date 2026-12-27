import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/session";
import { checkRateLimit, getClientIp, safeErrorMessage } from "@/lib/security/rate-limit";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function detectImageExtension(bytes: Buffer): ".jpg" | ".png" | ".webp" | null {
  if (bytes.length < 12) return null;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return ".jpg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return ".png";
  }
  // WebP: RIFF....WEBP
  if (
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }
  return null;
}

export async function POST(req: Request) {
  const auth = await requireAuth();
  if (auth.errorResponse) return auth.errorResponse;

  const rl = checkRateLimit({
    key: `upload:${auth.user.id}:${getClientIp(req)}`,
    limit: 12,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: { code: "RATE_LIMITED", message: "Too many uploads. Wait a minute." } },
      { status: 429 }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: { code: "NO_FILE", message: "No image file provided." } },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES || file.size === 0) {
      return NextResponse.json(
        { ok: false, error: { code: "FILE_TOO_LARGE", message: "Photo must be between 1 byte and 5 MB." } },
        { status: 400 }
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const ext = detectImageExtension(bytes);
    if (!ext) {
      return NextResponse.json(
        {
          ok: false,
          error: {
            code: "INVALID_IMAGE_SIGNATURE",
            message: "File content is not a valid JPEG, PNG, or WebP image.",
          },
        },
        { status: 400 }
      );
    }

    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadDir, { recursive: true });

    const filename = `shop-${crypto.randomUUID()}${ext}`;
    await fs.writeFile(path.join(uploadDir, filename), bytes);

    return NextResponse.json(
      {
        ok: true,
        data: { url: `/uploads/${filename}`, filename },
        meta: { timestamp: new Date().toISOString() },
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: { code: "UPLOAD_ERROR", message: safeErrorMessage(err, "Failed to save image.") } },
      { status: 500 }
    );
  }
}
