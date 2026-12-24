/**
 * Browser-only helpers for the Wrap editor: shrink photos and grab a cover
 * frame from the Staff video before they are uploaded.
 *
 * Output is always JPEG: every browser can write it, while Safari cannot
 * write WebP from a canvas and would fall back to a much larger PNG.
 * Drawing to a canvas also drops EXIF data such as GPS location; modern
 * Safari and Chrome apply the photo's rotation when they draw it.
 */
import { WRAP_PHOTO_MAX_EDGE } from "./media";

const JPEG_QUALITY = 0.82;
const POSTER_MAX_EDGE = 1280;
const POSTER_TIMEOUT_MS = 10_000;

/** Scales width × height down so the longer side is at most `maxEdge`. */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** "IMG_0042.HEIC" → "IMG_0042.jpg" */
export function jpegFileName(name: string): string {
  const base = name.replace(/\.[^./\\]*$/, "") || "photo";
  return `${base}.jpg`;
}

async function canvasToJpeg(
  draw: CanvasImageSource,
  width: number,
  height: number,
  name: string,
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  // JPEG has no transparency: put see-through PNGs on white, not black.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(draw, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
  );
  if (!blob) throw new Error("Could not encode the image");
  return new File([blob], name, { type: "image/jpeg" });
}

/** Resizes a photo to a JPEG at most WRAP_PHOTO_MAX_EDGE on its long side. */
export async function resizeWrapPhoto(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    const size = fitWithin(
      image.naturalWidth,
      image.naturalHeight,
      WRAP_PHOTO_MAX_EDGE,
    );
    return await canvasToJpeg(
      image,
      size.width,
      size.height,
      jpegFileName(file.name),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

function waitFor(target: HTMLVideoElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Timed out waiting for ${event}`)),
      POSTER_TIMEOUT_MS,
    );
    target.addEventListener(
      event,
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
    target.addEventListener(
      "error",
      () => {
        clearTimeout(timer);
        reject(new Error("Could not read the video"));
      },
      { once: true },
    );
  });
}

/**
 * A JPEG of an early frame of the video, shown before it plays. iPhones do
 * not load a video until it is tapped, so without one the frame is blank.
 * Returns null when the browser cannot read a frame; the video still works.
 */
export async function captureVideoPoster(file: File): Promise<File | null> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  try {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const loaded = waitFor(video, "loadeddata");
    video.src = url;
    video.load();
    await loaded;

    const seeked = waitFor(video, "seeked");
    video.currentTime = Math.min(0.5, (video.duration || 1) / 2);
    await seeked;

    if (!video.videoWidth || !video.videoHeight) return null;
    const size = fitWithin(
      video.videoWidth,
      video.videoHeight,
      POSTER_MAX_EDGE,
    );
    return await canvasToJpeg(
      video,
      size.width,
      size.height,
      jpegFileName(`${file.name}-poster`),
    );
  } catch {
    return null;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
