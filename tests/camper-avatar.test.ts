import assert from "node:assert/strict";
import test from "node:test";
import {
  AVATAR_BUCKET,
  AVATAR_UPLOAD_MAX_BYTES,
  DEFAULT_AVATAR_URL,
  detectImageMimeFromBytes,
  resolveAvatarUrl,
  uploadCamperAvatar,
  validateAvatarBytes,
} from "@/lib/camper/avatar";

const JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
]);
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);

test("detectImageMimeFromBytes identifies JPEG, PNG, and WebP and rejects SVG/HTML/text", () => {
  assert.equal(detectImageMimeFromBytes(JPEG_BYTES), "image/jpeg");
  assert.equal(detectImageMimeFromBytes(PNG_BYTES), "image/png");
  assert.equal(detectImageMimeFromBytes(WEBP_BYTES), "image/webp");

  const svgBytes = new TextEncoder().encode(
    "<svg><script>alert(1)</script></svg>",
  );
  assert.equal(detectImageMimeFromBytes(svgBytes), null);
  assert.equal(detectImageMimeFromBytes(new Uint8Array([1, 2, 3])), null);
});

test("validateAvatarBytes enforces non-empty, 2MB max size, and valid image format", () => {
  assert.deepEqual(validateAvatarBytes(PNG_BYTES), {
    ok: true,
    mimeType: "image/png",
  });

  const empty = validateAvatarBytes(new Uint8Array(0));
  assert.equal(empty.ok, false);
  if (!empty.ok) assert.equal(empty.status, 400);

  const oversized = new Uint8Array(AVATAR_UPLOAD_MAX_BYTES + 1);
  oversized.set(JPEG_BYTES, 0);
  const tooBig = validateAvatarBytes(oversized);
  assert.equal(tooBig.ok, false);
  if (!tooBig.ok) {
    assert.equal(tooBig.status, 413);
    assert.equal(tooBig.code, "PAYLOAD_TOO_LARGE");
  }

  const html = validateAvatarBytes(
    new TextEncoder().encode("<html><body>not an image</body></html>"),
  );
  assert.equal(html.ok, false);
  if (!html.ok) assert.equal(html.status, 400);
});

test("resolveAvatarUrl falls back to the default picture and resolves preset/storage keys safely", () => {
  assert.equal(resolveAvatarUrl(null), DEFAULT_AVATAR_URL);
  assert.equal(resolveAvatarUrl(""), DEFAULT_AVATAR_URL);
  assert.equal(resolveAvatarUrl("preset:dog-1"), DEFAULT_AVATAR_URL);
  assert.equal(resolveAvatarUrl("preset:dog-2"), DEFAULT_AVATAR_URL);
  assert.equal(resolveAvatarUrl("preset:leo"), "/images/avatars/leo.png");
  assert.equal(resolveAvatarUrl("preset:unknown"), DEFAULT_AVATAR_URL);

  const storageKey =
    "storage:campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1797350000000";
  assert.equal(
    resolveAvatarUrl(storageKey, "https://example.supabase.co/"),
    `https://example.supabase.co/storage/v1/object/public/${AVATAR_BUCKET}/campers/3f741db2-1394-4a2b-a3c2-557531f231e8?v=1797350000000`,
  );

  // Reject path traversal and arbitrary external URLs
  assert.equal(
    resolveAvatarUrl("storage:../secrets/key", "https://example.supabase.co"),
    DEFAULT_AVATAR_URL,
  );
  assert.equal(
    resolveAvatarUrl(
      "https://evil.example/a.png",
      "https://example.supabase.co",
    ),
    DEFAULT_AVATAR_URL,
  );
  assert.equal(
    resolveAvatarUrl("javascript:alert(1)", "https://example.supabase.co"),
    DEFAULT_AVATAR_URL,
  );
});

test("uploadCamperAvatar uploads with upsert and updates campers.avatar_key", async () => {
  const camperId = "3f741db2-1394-4a2b-a3c2-557531f231e8";
  let uploadedBucket = "";
  let uploadedPath = "";
  let uploadedOpts: Record<string, unknown> = {};
  let savedKey = "";

  const fakeDb = {
    storage: {
      from(bucket: string) {
        uploadedBucket = bucket;
        return {
          async upload(
            path: string,
            _bytes: Uint8Array,
            opts: Record<string, unknown>,
          ) {
            uploadedPath = path;
            uploadedOpts = opts;
            return { error: null };
          },
        };
      },
    },
    from(table: string) {
      assert.equal(table, "campers");
      return {
        update(patch: { avatar_key: string }) {
          savedKey = patch.avatar_key;
          return {
            eq(col: string, val: string) {
              assert.equal(col, "id");
              assert.equal(val, camperId);
              return {
                select() {
                  return {
                    async maybeSingle() {
                      return { data: { id: camperId }, error: null };
                    },
                  };
                },
              };
            },
          };
        },
      };
    },
  };

  const result = await uploadCamperAvatar(
    camperId,
    PNG_BYTES,
    "image/png",
    fakeDb as never,
    "https://example.supabase.co",
  );

  assert.equal(uploadedBucket, AVATAR_BUCKET);
  assert.equal(uploadedPath, `campers/${camperId}`);
  assert.equal(uploadedOpts.contentType, "image/png");
  assert.equal(uploadedOpts.upsert, true);
  assert.ok(result);
  assert.equal(result.avatarKey, savedKey);
  assert.ok(result.avatarKey.startsWith(`storage:campers/${camperId}?v=`));
  assert.ok(
    result.avatarUrl.startsWith(
      `https://example.supabase.co/storage/v1/object/public/avatars/campers/${camperId}?v=`,
    ),
  );
});
