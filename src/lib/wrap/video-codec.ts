/**
 * Reads which video codec an MP4 or MOV file uses, without decoding it.
 *
 * Only H.264 plays on every iPhone and Android phone. iPhones record HEVC by
 * default, which many Android phones cannot play, so the Wrap editor checks
 * the file before uploading it.
 *
 * MP4 and MOV share one layout: a list of boxes (size, type, contents). The
 * codec is the sample entry type inside moov > trak > mdia > minf > stbl >
 * stsd. The moov box can sit at the start or the end of the file, so this
 * walks the top-level box headers and reads only moov.
 */

export type WrapVideoCodec = "h264" | "hevc" | "other" | "unknown";

/** Reads bytes [start, end) of the file. */
export type ByteReader = (start: number, end: number) => Promise<Uint8Array>;

const CONTAINERS = new Set(["moov", "trak", "mdia", "minf", "stbl"]);
const H264 = new Set(["avc1", "avc3"]);
// Dolby Vision (iPhone HDR) is HEVC underneath.
const HEVC = new Set(["hvc1", "hev1", "dvh1", "dvhe"]);
const OTHER_VIDEO = new Set([
  "av01",
  "vp08",
  "vp09",
  "mp4v",
  "apch",
  "apcn",
  "apcs",
  "apco",
  "ap4h",
  "jpeg",
]);

/** A moov larger than this is not a phone video; give up rather than load it. */
const MAX_MOOV_BYTES = 32 * 1024 * 1024;
const MAX_BOXES = 10_000;

interface BoxHeader {
  type: string;
  /** Where the box's contents start. */
  body: number;
  /** Where the box ends. */
  end: number;
}

function fourcc(bytes: Uint8Array, at: number): string {
  return String.fromCharCode(
    bytes[at],
    bytes[at + 1],
    bytes[at + 2],
    bytes[at + 3],
  );
}

/** Reads a box header at `at` of `bytes`, whose first byte is file offset `base`. */
function readHeader(
  bytes: Uint8Array,
  at: number,
  base: number,
  limit: number,
): BoxHeader | null {
  if (at + 8 > bytes.length) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let size = view.getUint32(at);
  let headerLength = 8;
  if (size === 1) {
    // 64-bit size follows the type.
    if (at + 16 > bytes.length) return null;
    size = Number(view.getBigUint64(at + 8));
    headerLength = 16;
  } else if (size === 0) {
    // The box runs to the end of its parent.
    size = limit - (base + at);
  }
  const start = base + at;
  if (size < headerLength || start + size > limit) return null;
  return {
    type: fourcc(bytes, at + 4),
    body: start + headerLength,
    end: start + size,
  };
}

/** Collects the sample entry types of every stsd box inside `bytes`. */
function sampleEntryTypes(
  bytes: Uint8Array,
  from: number,
  to: number,
  found: Array<string>,
  depth = 0,
): void {
  if (depth > 8) return;
  let at = from;
  let boxes = 0;
  while (at + 8 <= to && boxes++ < MAX_BOXES) {
    const box = readHeader(bytes, at, 0, to);
    if (!box) return;
    if (CONTAINERS.has(box.type)) {
      sampleEntryTypes(bytes, box.body, box.end, found, depth + 1);
    } else if (box.type === "stsd") {
      // version/flags (4) and entry count (4), then the entries.
      const view = new DataView(bytes.buffer, bytes.byteOffset);
      if (box.body + 8 > box.end) return;
      const count = view.getUint32(box.body + 4);
      let entry = box.body + 8;
      for (let i = 0; i < count && entry + 8 <= box.end; i++) {
        const sample = readHeader(bytes, entry, 0, box.end);
        if (!sample) break;
        found.push(sample.type);
        entry = sample.end;
      }
    }
    at = box.end;
  }
}

/** The codec of a parsed moov box's video tracks. */
export function codecFromMoov(moov: Uint8Array): WrapVideoCodec {
  const types: Array<string> = [];
  sampleEntryTypes(moov, 0, moov.length, types);
  if (types.some((type) => HEVC.has(type))) return "hevc";
  if (types.some((type) => H264.has(type))) return "h264";
  if (types.some((type) => OTHER_VIDEO.has(type))) return "other";
  return "unknown";
}

/** Finds the moov box and reads which video codec the file uses. */
export async function detectVideoCodec(
  read: ByteReader,
  fileSize: number,
): Promise<WrapVideoCodec> {
  let offset = 0;
  let boxes = 0;
  while (offset + 8 <= fileSize && boxes++ < MAX_BOXES) {
    const header = await read(offset, Math.min(offset + 16, fileSize));
    const box = readHeader(header, 0, offset, fileSize);
    if (!box) return "unknown";
    if (box.type === "moov") {
      // Read the whole box so offsets inside it start at 0.
      if (box.end - offset > MAX_MOOV_BYTES) return "unknown";
      return codecFromMoov(await read(offset, box.end));
    }
    offset = box.end;
  }
  return "unknown";
}

/** Reads a browser File in pieces. */
export function fileByteReader(file: Blob): ByteReader {
  return async (start, end) =>
    new Uint8Array(await file.slice(start, end).arrayBuffer());
}

/** What to tell the admin about a video's codec, or null when it is fine. */
export function wrapVideoCodecProblem(codec: WrapVideoCodec): string | null {
  switch (codec) {
    case "h264":
      return null;
    case "hevc":
      return "วิดีโอนี้เป็น HEVC ซึ่ง Android บางเครื่องเปิดไม่ได้ กรุณา export เป็น MP4 (H.264) ก่อน เช่นบน iPhone ตั้งค่า > กล้อง > รูปแบบ > ใช้ได้กับทุกเครื่องมากที่สุด (Most Compatible) แล้วอัดใหม่ หรือ export จากแอปตัดต่อเป็น H.264";
    case "other":
      return "วิดีโอนี้ใช้ codec ที่ iPhone หรือ Android บางเครื่องเปิดไม่ได้ กรุณา export เป็น MP4 (H.264)";
    case "unknown":
      return "อ่านไฟล์วิดีโอนี้ไม่ได้ กรุณา export เป็น MP4 (H.264) แล้วลองใหม่";
  }
}
