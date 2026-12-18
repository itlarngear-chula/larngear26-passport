export const AVATAR_BUCKET = "avatars";
export const DEFAULT_AVATAR_URL = "/images/login-mascot.png";

export const PRESET_AVATAR_URLS: Readonly<Record<string, string>> = {
  "preset:dog-1": DEFAULT_AVATAR_URL,
  "preset:dog-2": "/images/avatars/dog-2.png",
  "preset:dog-3": "/images/avatars/dog-3.png",
  "preset:dog-4": "/images/avatars/dog-4.png",
};

const SAFE_STORAGE_KEY_RE = /^campers\/[0-9a-f-]+(?:\?v=\d+)?$/i;

/** Resolves a stored avatar key to a safe local or public storage URL. */
export function resolveAvatarUrl(
  avatarKey: string | null | undefined,
  supabaseUrl: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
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
