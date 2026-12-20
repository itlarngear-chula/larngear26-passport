import { authDatabase } from "@/lib/auth/session";

import {
  AVATAR_BUCKET,
  AVATAR_UPLOAD_MAX_BYTES,
  buildCamperAvatarObjectPath,
  buildStorageAvatarKey,
  resolveAvatarUrl,
  type AllowedAvatarMime,
} from "./avatar-keys";

export {
  ALLOWED_AVATAR_MIMES,
  AVATAR_BUCKET,
  AVATAR_UPLOAD_MAX_BYTES,
  DEFAULT_AVATAR_URL,
  PRESET_AVATAR_URLS,
  buildCamperAvatarObjectPath,
  buildStorageAvatarKey,
  resolveAvatarUrl,
  type AllowedAvatarMime,
} from "./avatar-keys";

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

/**
 * Deletes the camper's uploaded photo once `avatarKey` no longer uses it, so
 * an unused photo does not stay in the public bucket. Does nothing if there is
 * no photo. Never throws: the profile is already saved at this point.
 */
export async function removeUnusedCamperAvatar(
  camperId: string,
  avatarKey: string | null,
  database = authDatabase(),
): Promise<void> {
  const objectPath = buildCamperAvatarObjectPath(camperId);
  if (avatarKey?.startsWith(`storage:${objectPath}`)) return;

  try {
    const { error } = await database.storage
      .from(AVATAR_BUCKET)
      .remove([objectPath]);
    if (error) throw error;
  } catch (error) {
    console.error("Could not delete unused camper avatar", error);
  }
}
