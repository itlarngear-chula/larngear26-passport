/**
 * Wrap media (memory photos and the Staff video): limits, storage paths and
 * URL checks. No server imports, so the admin editor can use it too.
 */

export const WRAP_MEDIA_BUCKET = "wrap-media";

/** Photo slots on the memories slide. */
export const WRAP_MEMORY_PHOTO_MAX = 6;
/** Fits the polaroid in three lines; vowels and tone marks count too. */
export const WRAP_PHOTO_CAPTION_MAX = 100;

/** Largest photo the server takes; the editor resizes photos well below it. */
export const WRAP_PHOTO_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
/** Largest original photo the editor will try to resize. */
export const WRAP_PHOTO_SOURCE_MAX_BYTES = 20 * 1024 * 1024; // 20 MB
/** Longest side of a resized photo, sharp on phones at 3x. */
export const WRAP_PHOTO_MAX_EDGE = 1200;
/** Matches the bucket's file_size_limit; keeps the video quick on slow data. */
export const WRAP_VIDEO_MAX_BYTES = 25 * 1024 * 1024; // 25 MB

export const WRAP_PHOTO_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
/** MP4 and MOV only: WebM does not play on iPhones before iOS 17.4. */
export const WRAP_VIDEO_MIMES = ["video/mp4", "video/quicktime"] as const;

export type WrapPhotoMime = (typeof WRAP_PHOTO_MIMES)[number];
export type WrapVideoMime = (typeof WRAP_VIDEO_MIMES)[number];

const EXTENSIONS: Readonly<Record<WrapPhotoMime | WrapVideoMime, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
};

export function isWrapVideoMime(value: unknown): value is WrapVideoMime {
  return (WRAP_VIDEO_MIMES as ReadonlyArray<unknown>).includes(value);
}

/**
 * The upload Content-Type for a chosen video. Some Android browsers leave
 * File.type empty, so fall back to the file extension.
 */
export function wrapVideoContentType(
  type: string,
  name: string,
): WrapVideoMime | null {
  if (isWrapVideoMime(type)) return type;
  if (type !== "") return null;
  if (/\.mov$/i.test(name)) return "video/quicktime";
  if (/\.(mp4|m4v)$/i.test(name)) return "video/mp4";
  return null;
}

/**
 * Whether the editor should try to open a chosen photo. An empty type is
 * allowed (some Android browsers leave it blank); HEIC is not, since Chrome
 * cannot open it. iPhones turn HEIC into JPEG because the picker only asks
 * for JPEG, PNG or WebP, so never add HEIC to that list.
 */
export function isWrapPhotoPickType(type: string): boolean {
  return (
    type === "" || (WRAP_PHOTO_MIMES as ReadonlyArray<string>).includes(type)
  );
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
  /^houses\/[0-9a-f-]{36}\/(photos|video)\/[0-9a-f-]{36}\.(jpg|png|webp|mp4|mov)$/i;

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
