import { authDatabase } from "@/lib/auth/session";

export const AVATAR_BUCKET = "avatars";
export const AVATAR_UPLOAD_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const DEFAULT_AVATAR_URL = "/images/login-mascot.png";

export const ALLOWED_AVATAR_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type AllowedAvatarMime = (typeof ALLOWED_AVATAR_MIMES)[number];

/**
 * Maps preset avatar keys to local static assets.
 * Any missing or null avatarKey falls back to `DEFAULT_AVATAR_URL` (dog mascot).
 */
export const PRESET_AVATAR_URLS: Readonly<Record<string, string>> = {
  "preset:dog-1": DEFAULT_AVATAR_URL,
  "preset:dog-2": "/images/avatars/dog-2.png",
  "preset:dog-3": "/images/avatars/dog-3.png",
  "preset:dog-4": "/images/avatars/dog-4.png",
};

export interface CamperAvatarUploadResult {
  avatarKey: string;
  avatarUrl: string;
}

export type AvatarValidationResult =
  | { ok: true; mimeType: AllowedAvatarMime }
  | {
      ok: false;
      status: 400 | 413;
      code: "VALIDATION_ERROR" | "PAYLOAD_TOO_LARGE";
      message: string;
    };

/**
 * Inspects file magic bytes to verify the actual image format (JPEG, PNG, WebP).
 * Prevents spoofed Content-Type headers, SVG/HTML uploads, and arbitrary files.
 */
export function detectImageMimeFromBytes(
  bytes: Uint8Array,
): AllowedAvatarMime | null {
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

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
    return "image/png";
  }

  // WebP: "RIFF" (0..3) + "WEBP" (8..11)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function validateAvatarBytes(bytes: Uint8Array): AvatarValidationResult {
  if (bytes.byteLength === 0) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Avatar image file is empty.",
    };
  }

  if (bytes.byteLength > AVATAR_UPLOAD_MAX_BYTES) {
    return {
      ok: false,
      status: 413,
      code: "PAYLOAD_TOO_LARGE",
      message: "Avatar image must be 2 MB or smaller.",
    };
  }

  const mimeType = detectImageMimeFromBytes(bytes);
  if (!mimeType) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Avatar must be a valid JPEG, PNG, or WebP image.",
    };
  }

  return { ok: true, mimeType };
}

export function buildCamperAvatarObjectPath(camperId: string): string {
  return `campers/${camperId}`;
}

export function buildStorageAvatarKey(
  camperId: string,
  version: number = Date.now(),
): string {
  return `storage:${buildCamperAvatarObjectPath(camperId)}?v=${version}`;
}

const SAFE_STORAGE_KEY_RE = /^campers\/[0-9a-f-]+(?:\?v=\d+)?$/i;

/**
 * Resolves a stored `avatar_key` into an image URL safe for `<img src>`.
 * - `null` / empty / unrecognized -> default dog mascot (`DEFAULT_AVATAR_URL`)
 * - `preset:*` -> mapped static asset
 * - `storage:campers/<id>?v=<ts>` -> Supabase public storage URL
 */
export function resolveAvatarUrl(
  avatarKey: string | null | undefined,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL ??
    process.env.SUPABASE_URL,
): string {
  if (!avatarKey) return DEFAULT_AVATAR_URL;

  const trimmed = avatarKey.trim();
  if (!trimmed) return DEFAULT_AVATAR_URL;

  if (trimmed.startsWith("preset:")) {
    return PRESET_AVATAR_URLS[trimmed] ?? DEFAULT_AVATAR_URL;
  }

  if (trimmed.startsWith("storage:")) {
    const rest = trimmed.slice("storage:".length);
    if (!SAFE_STORAGE_KEY_RE.test(rest) || rest.includes("..")) {
      return DEFAULT_AVATAR_URL;
    }
    const base = supabaseUrl?.replace(/\/+$/, "");
    if (!base) return DEFAULT_AVATAR_URL;
    return `${base}/storage/v1/object/public/${AVATAR_BUCKET}/${rest}`;
  }

  return DEFAULT_AVATAR_URL;
}

export async function uploadCamperAvatar(
  camperId: string,
  bytes: Uint8Array,
  mimeType: AllowedAvatarMime,
  database = authDatabase(),
  supabaseUrl?: string,
): Promise<CamperAvatarUploadResult | null> {
  const objectPath = buildCamperAvatarObjectPath(camperId);
  const { error: uploadError } = await database.storage
    .from(AVATAR_BUCKET)
    .upload(objectPath, bytes, {
      contentType: mimeType,
      upsert: true,
      cacheControl: "3600",
    });

  if (uploadError) {
    throw new Error(`Could not upload avatar: ${uploadError.message}`);
  }

  const avatarKey = buildStorageAvatarKey(camperId);
  const { data, error: updateError } = await database
    .from("campers")
    .update({ avatar_key: avatarKey })
    .eq("id", camperId)
    .select("id")
    .maybeSingle();

  if (updateError) {
    throw new Error("Could not save camper avatar_key");
  }
  if (!data) return null;

  return {
    avatarKey,
    avatarUrl: resolveAvatarUrl(avatarKey, supabaseUrl),
  };
}
