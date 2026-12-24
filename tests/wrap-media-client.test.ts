import assert from "node:assert/strict";
import test from "node:test";
import { validateAdminSlides } from "@/components/wrap/admin/wrap-admin-validation";
import { getEarlyWrapAssetUrls, getSlideAssetUrls } from "@/lib/api/wrap";
import {
  WRAP_PHOTO_MAX_EDGE,
  WRAP_VIDEO_MIMES,
  buildWrapMediaPath,
  isWrapPhotoPickType,
  wrapMediaPublicUrl,
  wrapVideoContentType,
} from "@/lib/wrap/media";
import { fitWithin, jpegFileName } from "@/lib/wrap/media-browser";
import {
  type ByteReader,
  codecFromMoov,
  detectVideoCodec,
  wrapVideoCodecProblem,
} from "@/lib/wrap/video-codec";
import type { WrapSlide } from "@/types/wrap";

// --- Minimal MP4/MOV builder: box = size (4) + type (4) + contents. ---

function concat(...parts: Array<Uint8Array>): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function box(type: string, ...children: Array<Uint8Array>): Uint8Array {
  const body = concat(...children);
  const out = new Uint8Array(8 + body.length);
  new DataView(out.buffer).setUint32(0, out.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(body, 8);
  return out;
}

/** A box whose size is written in the 64-bit field (size = 1). */
function largeBox(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(16 + body.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, 1);
  out.set(new TextEncoder().encode(type), 4);
  view.setBigUint64(8, BigInt(out.length));
  out.set(body, 16);
  return out;
}

/** stsd: version/flags, entry count, then one sample entry per codec. */
function stsd(...codecs: Array<string>): Uint8Array {
  const header = new Uint8Array(8);
  new DataView(header.buffer).setUint32(4, codecs.length);
  return box(
    "stsd",
    header,
    ...codecs.map((codec) => box(codec, new Uint8Array(70))),
  );
}

function track(...codecs: Array<string>): Uint8Array {
  return box("trak", box("mdia", box("minf", box("stbl", stsd(...codecs)))));
}

const ftyp = box("ftyp", new TextEncoder().encode("isom0000mp41"));
const mdat = (bytes: number) => box("mdat", new Uint8Array(bytes));

function reader(file: Uint8Array) {
  const reads: Array<[number, number]> = [];
  const read: ByteReader = async (start, end) => {
    reads.push([start, end]);
    return file.slice(start, end);
  };
  return { read, reads };
}

test("detectVideoCodec reads H.264 and HEVC wherever moov sits", async () => {
  // Phone exports usually put moov first ("fast start").
  const h264 = concat(
    ftyp,
    box("moov", box("mvhd", new Uint8Array(100)), track("avc1"), track("mp4a")),
    mdat(5000),
  );
  assert.equal(await detectVideoCodec(reader(h264).read, h264.length), "h264");

  // iPhone recordings: HEVC, moov after the media data.
  const hevc = concat(
    ftyp,
    mdat(20_000),
    box("moov", track("mp4a"), track("hvc1")),
  );
  const hevcReads = reader(hevc);
  assert.equal(await detectVideoCodec(hevcReads.read, hevc.length), "hevc");
  // Only box headers and moov are read, never the media data.
  const bytesRead = hevcReads.reads.reduce((sum, [s, e]) => sum + e - s, 0);
  assert.ok(bytesRead < 1000, `read ${bytesRead} bytes`);

  // 64-bit box sizes (large mdat) are followed correctly.
  const large = concat(
    ftyp,
    largeBox("mdat", new Uint8Array(3000)),
    box("moov", track("avc3")),
  );
  assert.equal(
    await detectVideoCodec(reader(large).read, large.length),
    "h264",
  );

  // Dolby Vision (iPhone HDR) is HEVC, and HEVC wins over a second H.264 track.
  assert.equal(codecFromMoov(box("moov", track("dvh1"))), "hevc");
  assert.equal(
    codecFromMoov(box("moov", track("avc1"), track("hev1"))),
    "hevc",
  );
  assert.equal(codecFromMoov(box("moov", track("av01"))), "other");
  assert.equal(codecFromMoov(box("moov", track("mp4a"))), "unknown");
});

test("detectVideoCodec gives up on files it cannot read", async () => {
  const noMoov = concat(ftyp, mdat(100));
  assert.equal(
    await detectVideoCodec(reader(noMoov).read, noMoov.length),
    "unknown",
  );

  // A box claiming to run past the end of the file.
  const broken = concat(ftyp, box("moov", track("avc1")));
  new DataView(broken.buffer).setUint32(ftyp.length, broken.length * 2);
  assert.equal(
    await detectVideoCodec(reader(broken).read, broken.length),
    "unknown",
  );

  const notVideo = new TextEncoder().encode("hello, this is not a video");
  assert.equal(
    await detectVideoCodec(reader(notVideo).read, notVideo.length),
    "unknown",
  );
  assert.equal(
    await detectVideoCodec(reader(new Uint8Array()).read, 0),
    "unknown",
  );
});

test("only H.264 videos pass, with a Thai explanation otherwise", () => {
  assert.equal(wrapVideoCodecProblem("h264"), null);
  assert.match(wrapVideoCodecProblem("hevc") ?? "", /HEVC.*Android.*H\.264/);
  assert.match(wrapVideoCodecProblem("other") ?? "", /H\.264/);
  assert.match(wrapVideoCodecProblem("unknown") ?? "", /H\.264/);
});

test("video types: MP4 and MOV only, with an extension fallback", () => {
  assert.deepEqual([...WRAP_VIDEO_MIMES], ["video/mp4", "video/quicktime"]);
  assert.equal(wrapVideoContentType("video/mp4", "a.mp4"), "video/mp4");
  assert.equal(
    wrapVideoContentType("video/quicktime", "a.mov"),
    "video/quicktime",
  );
  // WebM does not play on older iPhones.
  assert.equal(wrapVideoContentType("video/webm", "a.webm"), null);
  // Some Android browsers leave the type empty.
  assert.equal(wrapVideoContentType("", "IMG_1.MOV"), "video/quicktime");
  assert.equal(wrapVideoContentType("", "clip.m4v"), "video/mp4");
  assert.equal(wrapVideoContentType("", "clip.webm"), null);
  assert.equal(wrapVideoContentType("", "clip"), null);
});

test("photo picking allows JPEG, PNG, WebP and blank types, never HEIC", () => {
  for (const type of ["image/jpeg", "image/png", "image/webp", ""])
    assert.equal(isWrapPhotoPickType(type), true, type);
  for (const type of ["image/heic", "image/heif", "image/gif", "video/mp4"])
    assert.equal(isWrapPhotoPickType(type), false, type);
});

test("photos shrink to fit 1200 px on the long side, keeping their shape", () => {
  assert.equal(WRAP_PHOTO_MAX_EDGE, 1200);
  // iPhone 12 MP landscape and portrait.
  assert.deepEqual(fitWithin(4032, 3024, 1200), { width: 1200, height: 900 });
  assert.deepEqual(fitWithin(3024, 4032, 1200), { width: 900, height: 1200 });
  // Android 50 MP.
  assert.deepEqual(fitWithin(8160, 6120, 1200), { width: 1200, height: 900 });
  // Small photos are never enlarged.
  assert.deepEqual(fitWithin(800, 600, 1200), { width: 800, height: 600 });
  // Extreme panoramas keep at least one pixel.
  assert.deepEqual(fitWithin(100_000, 10, 1200), { width: 1200, height: 1 });

  assert.equal(jpegFileName("IMG_0042.HEIC"), "IMG_0042.jpg");
  assert.equal(jpegFileName("beach.photo.png"), "beach.photo.jpg");
  assert.equal(jpegFileName("noext"), "noext.jpg");
  assert.equal(jpegFileName(".png"), "photo.jpg");
});

const SUPABASE = "https://wrap-test.supabase.co";
const HOUSE = "11111111-1111-4111-8111-111111111111";
const photo = (n: number) =>
  wrapMediaPublicUrl(
    buildWrapMediaPath(
      HOUSE,
      "photos",
      "image/jpeg",
      `00000000-0000-4000-8000-00000000000${n}`,
    ),
    SUPABASE,
  );
const video = wrapMediaPublicUrl(
  buildWrapMediaPath(HOUSE, "video", "video/mp4"),
  SUPABASE,
);

test("the Wrap starts loading uploaded photos and the video cover early", () => {
  const slides: Array<WrapSlide> = [
    { id: "cover", type: "cover", title: "Wrap" },
    {
      id: "memories",
      type: "memories",
      photos: [
        { imageUrl: photo(1), caption: "" },
        { imageUrl: null, caption: "placeholder" },
        { imageUrl: photo(2), caption: "" },
        { imageUrl: photo(1), caption: "duplicate" },
      ],
    },
    {
      id: "letter",
      type: "staff_letter",
      text: "hi",
      signoff: "x",
      videoUrl: video,
      posterUrl: photo(3),
    },
    {
      id: "hidden-memories",
      type: "memories",
      hidden: true,
      photos: [{ imageUrl: photo(4), caption: "" }],
    },
  ];
  assert.deepEqual(getEarlyWrapAssetUrls(slides), [
    photo(1),
    photo(2),
    photo(3),
  ]);
  // The video itself is never preloaded; only its cover is.
  assert.ok(!getEarlyWrapAssetUrls(slides).includes(video));
  assert.deepEqual(getSlideAssetUrls(slides[2]), [photo(3)]);
});

test("the video cover must be a photo from the Wrap media bucket", () => {
  const letter = {
    id: "letter",
    type: "staff_letter",
    text: "hi",
    signoff: "x",
  };
  assert.deepEqual(
    validateAdminSlides(
      [{ ...letter, videoUrl: video, posterUrl: photo(1) }],
      SUPABASE,
    ),
    {},
  );
  assert.deepEqual(
    validateAdminSlides(
      [{ ...letter, videoUrl: null, posterUrl: null }],
      SUPABASE,
    ),
    {},
  );
  assert.ok(
    validateAdminSlides([{ ...letter, posterUrl: video }], SUPABASE)[
      "letter.posterUrl"
    ],
  );
  assert.ok(
    validateAdminSlides(
      [{ ...letter, posterUrl: "https://evil.example/a.jpg" }],
      SUPABASE,
    )["letter.posterUrl"],
  );
});
