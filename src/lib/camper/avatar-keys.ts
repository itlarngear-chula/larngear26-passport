/**
 * Avatar keys and URLs, without server imports, so client components can
 * resolve avatars too. The upload itself lives in ./avatar.ts (server only).
 */
import { AVATAR_PRESETS } from "@/config/avatars";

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
  ...Object.fromEntries(AVATAR_PRESETS.map((p) => [p.key, p.src])),
  "preset:dog-1": DEFAULT_AVATAR_URL,
  "preset:dog-2": "/images/avatars/dog-2.png",
  "preset:dog-3": "/images/avatars/dog-3.png",
  "preset:dog-4": "/images/avatars/dog-4.png",
};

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
