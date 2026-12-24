import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { NextRequest } from "next/server";
import {
  WRAP_PHOTO_CAPTION_MAX,
  WRAP_PHOTO_MAX_BYTES,
  WRAP_VIDEO_MAX_BYTES,
  buildWrapMediaPath,
  isWrapMediaUrl,
  wrapMediaPublicUrl,
} from "@/lib/wrap/media";

const SUPABASE = "https://wrap-test.supabase.co";
const HOUSE = "11111111-1111-4111-8111-111111111111";
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

let allowed = true;
let houseFound = true;
const uploads: Array<{ path: string; contentType?: string }> = [];
const signed: Array<string> = [];

mock.module("@/lib/auth/guards", {
  namedExports: {
    AUTH_NO_STORE: { "Cache-Control": "no-store" },
    requireSameOrigin: (request: Request) =>
      request.headers.get("Origin") === new URL(request.url).origin
        ? { ok: true }
        : { ok: false, response: Response.json({}, { status: 403 }) },
    authError: (code: string, status: number) => ({
      ok: false,
      response: Response.json({ error: { code } }, { status }),
    }),
  },
});

mock.module("@/lib/admin/permissions", {
  namedExports: {
    requireAdminPermission: async (_request: Request, permission: string) => {
      assert.equal(permission, "wrap.edit");
      return allowed
        ? { ok: true, user: { id: "admin" } }
        : { ok: false, response: Response.json({}, { status: 403 }) };
    },
  },
});

mock.module("@/lib/auth/session", {
  namedExports: {
    authDatabase: () => ({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: houseFound ? { id: HOUSE } : null,
              error: null,
            }),
          }),
        }),
      }),
      storage: {
        from: (bucket: string) => {
          assert.equal(bucket, "wrap-media");
          return {
            upload: async (
              path: string,
              _bytes: unknown,
              options: { contentType?: string },
            ) => {
              uploads.push({ path, contentType: options.contentType });
              return { data: { path }, error: null };
            },
            createSignedUploadUrl: async (path: string) => {
              signed.push(path);
              return {
                data: {
                  signedUrl: `${SUPABASE}/storage/v1/object/upload/sign/wrap-media/${path}?token=t`,
                  path,
                  token: "t",
                },
                error: null,
              };
            },
          };
        },
      },
    }),
  },
});

process.env.SUPABASE_URL = SUPABASE;
const photos = await import("@/app/api/admin/wrap/media/photos/route");
const video = await import("@/app/api/admin/wrap/media/video/route");
const { validateAdminSlides } =
  await import("@/components/wrap/admin/wrap-admin-validation");

const ORIGIN = "https://camp.example";

function photoRequest(file?: Blob, houseId = HOUSE, origin = ORIGIN) {
  const form = new FormData();
  form.set("houseId", houseId);
  if (file) form.set("file", file);
  return new NextRequest(`${ORIGIN}/api/admin/wrap/media/photos`, {
    method: "POST",
    headers: { Origin: origin },
    body: form,
  });
}

function videoRequest(body: unknown) {
  return new NextRequest(`${ORIGIN}/api/admin/wrap/media/video`, {
    method: "POST",
    headers: { Origin: ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("Wrap media URLs only accept files in the wrap-media bucket", () => {
  const photoPath = buildWrapMediaPath(HOUSE, "photos", "image/png");
  const videoPath = buildWrapMediaPath(HOUSE, "video", "video/mp4");
  assert.match(
    photoPath,
    new RegExp(`^houses/${HOUSE}/photos/[0-9a-f-]{36}\\.png$`),
  );
  const photoUrl = wrapMediaPublicUrl(photoPath, `${SUPABASE}/`);
  const videoUrl = wrapMediaPublicUrl(videoPath, SUPABASE);

  assert.equal(isWrapMediaUrl(photoUrl, "photos", SUPABASE), true);
  assert.equal(isWrapMediaUrl(videoUrl, "video", SUPABASE), true);
  assert.equal(isWrapMediaUrl(photoUrl, "video", SUPABASE), false);
  assert.equal(
    isWrapMediaUrl("https://evil.example/x.png", "photos", SUPABASE),
    false,
  );
  assert.equal(
    isWrapMediaUrl(
      photoUrl.replace(SUPABASE, "https://other.supabase.co"),
      "photos",
      SUPABASE,
    ),
    false,
  );
  assert.equal(isWrapMediaUrl(`${photoUrl}/../x`, "photos", SUPABASE), false);
  // No Supabase URL configured on the server fails closed.
  assert.equal(isWrapMediaUrl(photoUrl, "photos", ""), false);
  // The browser only checks the shape; mock uploads are blob: URLs.
  assert.equal(
    isWrapMediaUrl("blob:http://localhost:3000/abc", "photos"),
    true,
  );
  assert.equal(isWrapMediaUrl("javascript:alert(1)", "photos"), false);
});

test("Wrap slide validation checks memory photos and the Staff video", () => {
  const photoUrl = wrapMediaPublicUrl(
    buildWrapMediaPath(HOUSE, "photos", "image/jpeg"),
    SUPABASE,
  );
  const videoUrl = wrapMediaPublicUrl(
    buildWrapMediaPath(HOUSE, "video", "video/mp4"),
    SUPABASE,
  );
  const letter = {
    id: "staff-letter",
    type: "staff_letter",
    text: "hi",
    signoff: "x",
  };

  assert.deepEqual(
    validateAdminSlides(
      [
        {
          id: "memories",
          type: "memories",
          photos: [{ imageUrl: photoUrl, caption: "ค่าย" }],
        },
        { ...letter, videoUrl },
      ],
      SUPABASE,
    ),
    {},
  );
  assert.deepEqual(
    validateAdminSlides([{ ...letter, videoUrl: null }], SUPABASE),
    {},
  );

  const errors = validateAdminSlides(
    [
      {
        id: "memories",
        type: "memories",
        photos: [
          { imageUrl: "https://evil.example/a.jpg", caption: "" },
          {
            imageUrl: photoUrl,
            caption: "x".repeat(WRAP_PHOTO_CAPTION_MAX + 1),
          },
        ],
      },
      { ...letter, videoUrl: photoUrl },
    ],
    SUPABASE,
  );
  assert.ok(errors["memories.photos.0.imageUrl"]);
  assert.ok(errors["memories.photos.1.caption"]);
  assert.ok(errors["staff-letter.videoUrl"]);

  const tooMany = validateAdminSlides(
    [
      {
        id: "memories",
        type: "memories",
        photos: Array.from({ length: 7 }, () => ({
          imageUrl: photoUrl,
          caption: "",
        })),
      },
    ],
    SUPABASE,
  );
  assert.ok(tooMany["memories.photos"]);
});

test("POST /api/admin/wrap/media/photos checks the admin, the file and the house", async () => {
  allowed = false;
  assert.equal((await photos.POST(photoRequest(new Blob([PNG])))).status, 403);
  allowed = true;

  assert.equal(
    (
      await photos.POST(
        photoRequest(new Blob([PNG]), HOUSE, "https://evil.example"),
      )
    ).status,
    403,
  );
  assert.equal((await photos.POST(photoRequest())).status, 400);
  assert.equal(
    (await photos.POST(photoRequest(new Blob([PNG]), "not-a-uuid"))).status,
    400,
  );
  // A text file renamed to .png is still rejected.
  assert.equal(
    (
      await photos.POST(
        photoRequest(new Blob(["hello"], { type: "image/png" })),
      )
    ).status,
    400,
  );
  const big = new Uint8Array(WRAP_PHOTO_MAX_BYTES + 1);
  big.set(PNG);
  assert.equal((await photos.POST(photoRequest(new Blob([big])))).status, 413);

  houseFound = false;
  assert.equal((await photos.POST(photoRequest(new Blob([PNG])))).status, 404);
  houseFound = true;

  assert.equal(uploads.length, 0);
  const ok = await photos.POST(photoRequest(new Blob([PNG])));
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("cache-control"), "no-store");
  const { url } = (await ok.json()) as { url: string };
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0].contentType, "image/png");
  assert.equal(url, wrapMediaPublicUrl(uploads[0].path, SUPABASE));
  assert.equal(isWrapMediaUrl(url, "photos", SUPABASE), true);
});

test("POST /api/admin/wrap/media/video signs an upload for allowed videos only", async () => {
  const valid = { houseId: HOUSE, contentType: "video/mp4", size: 1024 };
  assert.equal(WRAP_VIDEO_MAX_BYTES, 25 * 1024 * 1024);
  // WebM does not play on older iPhones.
  assert.equal(
    (await video.POST(videoRequest({ ...valid, contentType: "video/webm" })))
      .status,
    400,
  );
  assert.equal(
    (await video.POST(videoRequest({ ...valid, contentType: "image/png" })))
      .status,
    400,
  );
  assert.equal(
    (await video.POST(videoRequest({ ...valid, size: 0 }))).status,
    400,
  );
  assert.equal(
    (await video.POST(videoRequest({ ...valid, houseId: "x" }))).status,
    400,
  );
  assert.equal(
    (
      await video.POST(
        videoRequest({ ...valid, size: WRAP_VIDEO_MAX_BYTES + 1 }),
      )
    ).status,
    413,
  );
  assert.equal(signed.length, 0);

  const ok = await video.POST(videoRequest(valid));
  assert.equal(ok.status, 200);
  const body = (await ok.json()) as { uploadUrl: string; url: string };
  assert.equal(signed.length, 1);
  assert.match(
    signed[0],
    new RegExp(`^houses/${HOUSE}/video/[0-9a-f-]{36}\\.mp4$`),
  );
  assert.match(body.uploadUrl, /\/object\/upload\/sign\/wrap-media\//);
  assert.equal(body.url, wrapMediaPublicUrl(signed[0], SUPABASE));
  assert.equal(isWrapMediaUrl(body.url, "video", SUPABASE), true);
});
