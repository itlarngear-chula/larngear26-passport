import { type NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import { detectImageMimeFromBytes } from "@/lib/camper/avatar";
import {
  WRAP_MEDIA_BUCKET,
  WRAP_PHOTO_MAX_BYTES,
  WRAP_VIDEO_MAX_BYTES,
  buildWrapMediaPath,
  isWrapVideoMime,
  wrapMediaPublicUrl,
} from "./media";

type Database = ReturnType<typeof authDatabase>;

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface WrapPhotoUploadResponse {
  url: string;
}

export interface WrapVideoUploadResponse {
  /** One-time URL the browser PUTs the file to. */
  uploadUrl: string;
  /** Public URL of the video once it is uploaded. */
  url: string;
}

function invalid(field: string, message: string) {
  return NextResponse.json(
    { error: { code: "VALIDATION_ERROR", details: { [field]: message } } },
    { status: 400, headers: AUTH_NO_STORE },
  );
}

async function withAdminMedia(
  request: NextRequest,
  run: (database: Database, supabaseUrl: string) => Promise<NextResponse>,
) {
  const auth = await requireAdminPermission(request, "wrap.edit");
  if (!auth.ok) return auth.response;
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) {
    console.error("Wrap media upload needs SUPABASE_URL");
    return authError("INTERNAL_ERROR", 500).response;
  }
  try {
    return await run(authDatabase(), supabaseUrl);
  } catch (error) {
    console.error("Wrap media upload failed", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

async function houseExists(database: Database, houseId: string) {
  const { data, error } = await database
    .from("houses")
    .select("id")
    .eq("id", houseId)
    .maybeSingle();
  if (error) throw new Error("Could not check the house");
  return data !== null;
}

/** `POST /api/admin/wrap/media/photos` (multipart: houseId, file). */
export function uploadWrapPhoto(request: NextRequest) {
  return withAdminMedia(request, async (database, supabaseUrl) => {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return invalid("file", "Send multipart/form-data with houseId and file.");
    }
    const houseId = form.get("houseId");
    const file = form.get("file");
    if (typeof houseId !== "string" || !UUID.test(houseId))
      return invalid("houseId", "Expected a house UUID.");
    if (!(file instanceof Blob) || file.size === 0)
      return invalid("file", "Choose a photo.");
    if (file.size > WRAP_PHOTO_MAX_BYTES)
      return authError("PAYLOAD_TOO_LARGE", 413).response;

    // Trust the bytes, not the declared type.
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = detectImageMimeFromBytes(bytes);
    if (!mime) return invalid("file", "Photos must be JPEG, PNG or WebP.");
    if (!(await houseExists(database, houseId)))
      return authError("NOT_FOUND", 404).response;

    const path = buildWrapMediaPath(houseId, "photos", mime);
    const { error } = await database.storage
      .from(WRAP_MEDIA_BUCKET)
      .upload(path, bytes, { contentType: mime, cacheControl: "31536000" });
    if (error) throw new Error(`Could not upload Wrap photo: ${error.message}`);

    return NextResponse.json(
      {
        url: wrapMediaPublicUrl(path, supabaseUrl),
      } satisfies WrapPhotoUploadResponse,
      { headers: AUTH_NO_STORE },
    );
  });
}

/**
 * `POST /api/admin/wrap/media/video` ({ houseId, contentType, size }).
 * Videos are too large to pass through the app, so this returns a signed URL
 * the browser uploads to directly; the bucket enforces type and size again.
 */
export function createWrapVideoUpload(request: NextRequest) {
  return withAdminMedia(request, async (database, supabaseUrl) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = null;
    }
    const { houseId, contentType, size } = (body ?? {}) as Record<
      string,
      unknown
    >;
    if (typeof houseId !== "string" || !UUID.test(houseId))
      return invalid("houseId", "Expected a house UUID.");
    if (!isWrapVideoMime(contentType))
      return invalid("contentType", "Videos must be MP4, WebM or MOV.");
    if (typeof size !== "number" || !Number.isSafeInteger(size) || size <= 0)
      return invalid("size", "Expected the file size in bytes.");
    if (size > WRAP_VIDEO_MAX_BYTES)
      return authError("PAYLOAD_TOO_LARGE", 413).response;
    if (!(await houseExists(database, houseId)))
      return authError("NOT_FOUND", 404).response;

    const path = buildWrapMediaPath(houseId, "video", contentType);
    const { data, error } = await database.storage
      .from(WRAP_MEDIA_BUCKET)
      .createSignedUploadUrl(path);
    if (error || !data)
      throw new Error(`Could not sign Wrap video upload: ${error?.message}`);

    return NextResponse.json(
      {
        uploadUrl: data.signedUrl,
        url: wrapMediaPublicUrl(path, supabaseUrl),
      } satisfies WrapVideoUploadResponse,
      { headers: AUTH_NO_STORE },
    );
  });
}
