/**
 * Wrap media (memory photos and the Staff video): limits, storage paths and
 * URL checks. No server imports, so the admin editor can use it too.
 */

export const WRAP_MEDIA_BUCKET = "wrap-media";

/** Photo slots on the memories slide. */
export const WRAP_MEMORY_PHOTO_MAX = 6;
export const WRAP_PHOTO_CAPTION_MAX = 60;

export const WRAP_PHOTO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
/** Matches the bucket's file_size_limit (Supabase's default upload cap). */
export const WRAP_VIDEO_MAX_BYTES = 50 * 1024 * 1024; // 50 MB

export const WRAP_PHOTO_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const WRAP_VIDEO_MIMES = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export type WrapPhotoMime = (typeof WRAP_PHOTO_MIMES)[number];
export type WrapVideoMime = (typeof WRAP_VIDEO_MIMES)[number];

const EXTENSIONS: Readonly<Record<WrapPhotoMime | WrapVideoMime, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export function isWrapVideoMime(value: unknown): value is WrapVideoMime {
  return (WRAP_VIDEO_MIMES as ReadonlyArray<unknown>).includes(value);
}

/** houses/<house id>/<photos|video>/<random id>.<ext> */
export function buildWrapMediaPath(
  houseId: string,
  kind: "photos" | "video",
  mime: WrapPhotoMime | WrapVideoMime,
  id: string = crypto.randomUUID(),
): string {
  return `houses/${houseId}/${kind}/${id}.${EXTENSIONS[mime]}`;
}

export function wrapMediaPublicUrl(path: string, supabaseUrl: string): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${WRAP_MEDIA_BUCKET}/${path}`;
}

const MEDIA_PATH =
  /^houses\/[0-9a-f-]{36}\/(photos|video)\/[0-9a-f-]{36}\.(jpg|png|webp|mp4|webm|mov)$/i;

/**
 * True when `url` is a file in this project's Wrap media bucket. The server
 * passes its Supabase URL; without one (the browser) any https URL, or a
 * blob: URL from the mock uploader, passes and the server makes the final check.
 */
export function isWrapMediaUrl(
  url: unknown,
  kind: "photos" | "video",
  supabaseUrl?: string,
): url is string {
  if (typeof url !== "string" || url.length > 500) return false;
  if (supabaseUrl === undefined) return /^(https:\/\/|blob:)[^\s]+$/.test(url);

  const prefix = wrapMediaPublicUrl("", supabaseUrl);
  if (!url.startsWith(prefix)) return false;
  const match = MEDIA_PATH.exec(url.slice(prefix.length));
  return match !== null && match[1] === kind;
}
