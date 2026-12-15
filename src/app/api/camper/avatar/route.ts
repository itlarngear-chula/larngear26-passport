import { type NextRequest, NextResponse } from "next/server";
import {
  AUTH_NO_STORE,
  authError,
  requireCamper,
  requireSameOrigin,
} from "@/lib/auth/guards";
import {
  AVATAR_UPLOAD_MAX_BYTES,
  uploadCamperAvatar,
  validateAvatarBytes,
} from "@/lib/camper/avatar";

export async function POST(request: NextRequest) {
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  const auth = await requireCamper(request);
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request must be multipart/form-data with a file field.",
        },
      },
      { status: 400, headers: AUTH_NO_STORE },
    );
  }

  const entry = formData.get("file");
  if (!(entry instanceof Blob)) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: 'Missing "file" field in form data.',
        },
      },
      { status: 400, headers: AUTH_NO_STORE },
    );
  }

  if (entry.size > AVATAR_UPLOAD_MAX_BYTES) {
    return authError("PAYLOAD_TOO_LARGE", 413).response;
  }

  const bytes = new Uint8Array(await entry.arrayBuffer());
  const validated = validateAvatarBytes(bytes);
  if (!validated.ok) {
    if (validated.status === 413) {
      return authError("PAYLOAD_TOO_LARGE", 413).response;
    }
    return NextResponse.json(
      {
        error: {
          code: validated.code,
          message: validated.message,
        },
      },
      { status: validated.status, headers: AUTH_NO_STORE },
    );
  }

  try {
    const result = await uploadCamperAvatar(
      auth.user.id,
      bytes,
      validated.mimeType,
    );
    if (!result) return authError("ACCOUNT_NOT_FOUND", 404).response;
    return NextResponse.json(result, { status: 200, headers: AUTH_NO_STORE });
  } catch (error) {
    console.error("Failed to upload camper avatar", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}
