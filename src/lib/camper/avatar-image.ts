/**
 * Turns a picked photo into an image POST /api/camper/avatar accepts:
 * a centred square, at most AVATAR_IMAGE_SIZE px, WebP (or JPEG where the
 * browser can't encode WebP), under the 2 MB limit. Phone photos are often
 * 3-10 MB, so uploading the original would fail.
 */
import { AVATAR_UPLOAD_MAX_BYTES } from "./avatar-keys";

/** Output edge in px: about 3x the largest avatar on screen. */
export const AVATAR_IMAGE_SIZE = 512;

export type AvatarImageErrorCode = "NOT_AN_IMAGE" | "UNREADABLE" | "TOO_LARGE";

export class AvatarImageError extends Error {
  readonly code: AvatarImageErrorCode;
  constructor(code: AvatarImageErrorCode) {
    super(code);
    this.name = "AvatarImageError";
    this.code = code;
  }
}

export type SquareCrop = {
  /** Source rectangle (a square), in source pixels. */
  sx: number;
  sy: number;
  side: number;
  /** Output edge: the side, capped at `max`. Never upscales. */
  size: number;
};

/** The largest centred square of a width x height image. */
export function squareCrop(
  width: number,
  height: number,
  max = AVATAR_IMAGE_SIZE,
): SquareCrop {
  const side = Math.min(width, height);
  return {
    sx: Math.floor((width - side) / 2),
    sy: Math.floor((height - side) / 2),
    side,
    size: Math.min(side, max),
  };
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, quality),
  );
}

/** Browser only. Throws AvatarImageError. */
export async function prepareAvatarImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/"))
    throw new AvatarImageError("NOT_AN_IMAGE");

  let bitmap: ImageBitmap;
  try {
    // from-image: honour EXIF rotation, so portrait photos stay upright.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // e.g. HEIC on a browser that can't decode it.
    throw new AvatarImageError("UNREADABLE");
  }

  try {
    const crop = squareCrop(bitmap.width, bitmap.height);
    if (crop.side === 0) throw new AvatarImageError("UNREADABLE");

    const canvas = document.createElement("canvas");
    canvas.width = crop.size;
    canvas.height = crop.size;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new AvatarImageError("UNREADABLE");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      bitmap,
      crop.sx,
      crop.sy,
      crop.side,
      crop.side,
      0,
      0,
      crop.size,
      crop.size,
    );

    for (const quality of [0.85, 0.7, 0.5]) {
      let blob = await toBlob(canvas, "image/webp", quality);
      // Older Safari silently returns PNG for unsupported types.
      if (!blob || blob.type !== "image/webp") {
        // JPEG has no transparency: without this, those parts turn black.
        ctx.globalCompositeOperation = "destination-over";
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, crop.size, crop.size);
        blob = await toBlob(canvas, "image/jpeg", quality);
      }
      if (blob && blob.size <= AVATAR_UPLOAD_MAX_BYTES) return blob;
    }
    throw new AvatarImageError("TOO_LARGE");
  } finally {
    bitmap.close();
  }
}
