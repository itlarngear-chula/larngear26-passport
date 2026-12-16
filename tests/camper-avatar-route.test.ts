import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { NextRequest, NextResponse } from "next/server";
import {
  AVATAR_UPLOAD_MAX_BYTES,
  validateAvatarBytes,
} from "@/lib/camper/avatar";

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

const NO_STORE = { "Cache-Control": "no-store" };

let sameOriginAllowed = true;
let authResult:
  | { ok: true; user: { id: string; role: "camper" } }
  | { ok: false; response: NextResponse } = {
  ok: true,
  user: { id: "3f741db2-1394-4a2b-a3c2-557531f231e8", role: "camper" },
};
let uploadHandler: () => Promise<{
  avatarKey: string;
  avatarUrl: string;
} | null> = async () => ({
  avatarKey: "storage:campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1",
  avatarUrl:
    "https://example.supabase.co/storage/v1/object/public/avatars/campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1",
});

mock.module("@/lib/auth/guards", {
  namedExports: {
    AUTH_NO_STORE: NO_STORE,
    authError(code: string, status: number) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: { code, message: code } },
          { status, headers: NO_STORE },
        ),
      };
    },
    requireSameOrigin() {
      if (sameOriginAllowed) return { ok: true };
      return {
        ok: false,
        response: NextResponse.json(
          { error: { code: "FORBIDDEN", message: "Cross-origin rejected" } },
          { status: 403, headers: NO_STORE },
        ),
      };
    },
    async requireCamper() {
      return authResult;
    },
  },
});

mock.module("@/lib/camper/avatar", {
  namedExports: {
    AVATAR_UPLOAD_MAX_BYTES,
    validateAvatarBytes,
    async uploadCamperAvatar() {
      return uploadHandler();
    },
  },
});

const { POST } = await import("@/app/api/camper/avatar/route");

function makeFormRequest(file?: Blob | string): NextRequest {
  const form = new FormData();
  if (file !== undefined) {
    form.append("file", file);
  }
  return new NextRequest("https://camp.example/api/camper/avatar", {
    method: "POST",
    body: form,
  });
}

test("POST /api/camper/avatar enforces same-origin, auth, form validation, size, 404, 500, and 200 no-store", async () => {
  // 1. Cross-origin rejected before auth/upload
  sameOriginAllowed = false;
  const crossOrigin = await POST(
    makeFormRequest(new Blob([PNG_BYTES], { type: "image/png" })),
  );
  assert.equal(crossOrigin.status, 403);
  sameOriginAllowed = true;

  // 2. Unauthenticated rejected
  authResult = {
    ok: false,
    response: NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
      { status: 401, headers: NO_STORE },
    ),
  };
  const unauth = await POST(
    makeFormRequest(new Blob([PNG_BYTES], { type: "image/png" })),
  );
  assert.equal(unauth.status, 401);
  authResult = {
    ok: true,
    user: { id: "3f741db2-1394-4a2b-a3c2-557531f231e8", role: "camper" },
  };

  // 3. Invalid multipart/form-data -> 400
  const invalidContentType = new NextRequest(
    "https://camp.example/api/camper/avatar",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ file: "nope" }),
    },
  );
  const badForm = await POST(invalidContentType);
  assert.equal(badForm.status, 400);
  assert.equal(badForm.headers.get("cache-control"), "no-store");

  // 4. Missing file field -> 400
  const missingFile = await POST(makeFormRequest());
  assert.equal(missingFile.status, 400);
  assert.equal(missingFile.headers.get("cache-control"), "no-store");

  // 5. Oversized Blob (> 2 MB) -> 413
  const bigBytes = new Uint8Array(AVATAR_UPLOAD_MAX_BYTES + 1);
  bigBytes.set(PNG_BYTES, 0);
  const tooLarge = await POST(
    makeFormRequest(new Blob([bigBytes], { type: "image/png" })),
  );
  assert.equal(tooLarge.status, 413);
  assert.equal(tooLarge.headers.get("cache-control"), "no-store");

  // 6. Account not found -> 404
  uploadHandler = async () => null;
  const notFound = await POST(
    makeFormRequest(new Blob([PNG_BYTES], { type: "image/png" })),
  );
  assert.equal(notFound.status, 404);
  const notFoundBody = (await notFound.json()) as {
    error: { code: string };
  };
  assert.equal(notFoundBody.error.code, "ACCOUNT_NOT_FOUND");

  // 7. Storage/DB failure -> 500 INTERNAL_ERROR
  uploadHandler = async () => {
    throw new Error("storage unavailable");
  };
  const failed = await POST(
    makeFormRequest(new Blob([PNG_BYTES], { type: "image/png" })),
  );
  assert.equal(failed.status, 500);
  const failedBody = (await failed.json()) as { error: { code: string } };
  assert.equal(failedBody.error.code, "INTERNAL_ERROR");

  // 8. Valid PNG upload -> 200 with Cache-Control: no-store
  uploadHandler = async () => ({
    avatarKey: "storage:campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1",
    avatarUrl:
      "https://example.supabase.co/storage/v1/object/public/avatars/campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1",
  });
  const okRes = await POST(
    makeFormRequest(new Blob([PNG_BYTES], { type: "image/png" })),
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get("cache-control"), "no-store");
  const okBody = (await okRes.json()) as {
    avatarKey: string;
    avatarUrl: string;
  };
  assert.ok(okBody.avatarKey.startsWith("storage:campers/"));
  assert.ok(okBody.avatarUrl.includes("/avatars/campers/"));
});
