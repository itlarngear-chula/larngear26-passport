"use client";

import { type ChangeEvent, useRef, useState } from "react";
import { adminUploadWrapPhoto, adminUploadWrapVideo } from "@/lib/api/wrap";
import {
  WRAP_MEMORY_PHOTO_MAX,
  WRAP_PHOTO_CAPTION_MAX,
  WRAP_PHOTO_MAX_BYTES,
  WRAP_PHOTO_MIMES,
  WRAP_VIDEO_MAX_BYTES,
  WRAP_VIDEO_MIMES,
} from "@/lib/wrap/media";
import {
  getWrapErrorMessage,
  type WrapMemoriesSlide,
  type WrapMemoryPhoto,
  type WrapStaffLetterSlide,
} from "@/types/wrap";
import type { SlideValidationErrors } from "./wrap-admin-validation";

const BUTTON =
  "rounded-lg border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-ink)] hover:border-[var(--admin-primary)] disabled:cursor-not-allowed disabled:opacity-50";
const ERROR = "text-xs font-medium text-[var(--admin-danger)]";
const HINT = "text-xs text-[var(--admin-ink-muted)]";

function megabytes(bytes: number) {
  return `${Math.round(bytes / 1024 / 1024)} MB`;
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className={ERROR}>{message}</span> : null;
}

interface MemoriesPhotosEditorProps {
  houseId: string;
  slide: WrapMemoriesSlide;
  disabled: boolean;
  errors: SlideValidationErrors;
  /** Changes the photo list. Called later too, when an upload finishes. */
  onChange: (
    update: (photos: Array<WrapMemoryPhoto>) => Array<WrapMemoryPhoto>,
  ) => void;
}

/** Upload, caption, reorder and remove the memories slide's photos. */
export function MemoriesPhotosEditor({
  houseId,
  slide,
  disabled,
  errors,
  onChange,
}: MemoriesPhotosEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const photos = slide.photos;
  const freeSlots = WRAP_MEMORY_PHOTO_MAX - photos.length - uploading;

  const handleFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length === 0) return;

    const problems: Array<string> = [];
    if (files.length > freeSlots) {
      problems.push(`ใส่ได้สูงสุด ${WRAP_MEMORY_PHOTO_MAX} รูป`);
    }
    const accepted = files.slice(0, Math.max(freeSlots, 0)).filter((file) => {
      if (!(WRAP_PHOTO_MIMES as ReadonlyArray<string>).includes(file.type)) {
        problems.push(`${file.name}: ใช้ได้เฉพาะ JPEG, PNG หรือ WebP`);
        return false;
      }
      if (file.size > WRAP_PHOTO_MAX_BYTES) {
        problems.push(
          `${file.name}: ไฟล์ใหญ่เกิน ${megabytes(WRAP_PHOTO_MAX_BYTES)}`,
        );
        return false;
      }
      return true;
    });

    setUploadError(problems.length ? problems.join(" · ") : null);
    if (accepted.length === 0) return;

    setUploading((count) => count + accepted.length);
    await Promise.all(
      accepted.map(async (file) => {
        try {
          const imageUrl = await adminUploadWrapPhoto(houseId, file);
          onChange((current) =>
            current.length < WRAP_MEMORY_PHOTO_MAX
              ? [...current, { imageUrl, caption: "" }]
              : current,
          );
        } catch (error) {
          setUploadError(`${file.name}: ${getWrapErrorMessage(error)}`);
        } finally {
          setUploading((count) => count - 1);
        }
      }),
    );
  };

  const move = (from: number, to: number) =>
    onChange((current) => {
      if (to < 0 || to >= current.length) return current;
      const next = [...current];
      const [photo] = next.splice(from, 1);
      next.splice(to, 0, photo);
      return next;
    });

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--admin-ink-secondary)]">
          รูปความทรงจำ ({photos.length}/{WRAP_MEMORY_PHOTO_MAX})
        </span>
        <button
          type="button"
          className={BUTTON}
          disabled={disabled || freeSlots <= 0}
          onClick={() => inputRef.current?.click()}
        >
          {uploading > 0 ? `กำลังอัปโหลด ${uploading} รูป…` : "+ เพิ่มรูป"}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={WRAP_PHOTO_MIMES.join(",")}
          multiple
          hidden
          onChange={handleFiles}
        />
      </div>

      {photos.length === 0 ? (
        <p className={HINT}>
          ยังไม่มีรูป น้อง ๆ จะเห็นกรอบรูปเปล่าจนกว่าจะเพิ่มรูป (JPEG, PNG, WebP
          ไม่เกิน {megabytes(WRAP_PHOTO_MAX_BYTES)})
        </p>
      ) : (
        <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <li
              key={photo.imageUrl ?? `empty-${index}`}
              className="flex flex-col gap-1.5 rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface)] p-2"
            >
              {photo.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- uploaded file, any host
                <img
                  src={photo.imageUrl}
                  alt={photo.caption || `รูปที่ ${index + 1}`}
                  className="aspect-[316/360] w-full rounded object-cover"
                />
              ) : (
                <div className="flex aspect-[316/360] w-full items-center justify-center rounded bg-[var(--admin-surface-subtle)] text-xs text-[var(--admin-ink-muted)]">
                  ไม่มีรูป
                </div>
              )}
              <input
                type="text"
                maxLength={WRAP_PHOTO_CAPTION_MAX}
                placeholder="คำบรรยาย (ไม่บังคับ)"
                disabled={disabled}
                value={photo.caption}
                onChange={(event) => {
                  const caption = event.target.value;
                  onChange((current) =>
                    current.map((item, i) =>
                      i === index ? { ...item, caption } : item,
                    ),
                  );
                }}
                className="text-body w-full rounded-md border border-[var(--admin-border-strong)] bg-[var(--admin-surface)] px-2 py-1 text-xs text-[var(--admin-ink)] focus:border-[var(--admin-primary)] focus:outline-none disabled:opacity-60"
              />
              <FieldError
                message={errors[`${slide.id}.photos.${index}.caption`]}
              />
              <FieldError
                message={errors[`${slide.id}.photos.${index}.imageUrl`]}
              />
              <div className="flex items-center justify-between gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    className={BUTTON}
                    aria-label={`เลื่อนรูปที่ ${index + 1} ขึ้น`}
                    disabled={disabled || index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    ←
                  </button>
                  <button
                    type="button"
                    className={BUTTON}
                    aria-label={`เลื่อนรูปที่ ${index + 1} ลง`}
                    disabled={disabled || index === photos.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    →
                  </button>
                </div>
                <button
                  type="button"
                  className={BUTTON}
                  disabled={disabled}
                  onClick={() =>
                    onChange((current) => current.filter((_, i) => i !== index))
                  }
                >
                  ลบ
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <FieldError message={uploadError ?? undefined} />
      <FieldError message={errors[`${slide.id}.photos`]} />
    </div>
  );
}

interface StaffVideoEditorProps {
  houseId: string;
  slide: WrapStaffLetterSlide;
  disabled: boolean;
  errors: SlideValidationErrors;
  onChange: (videoUrl: string | null) => void;
}

/** Upload, replace or remove the video inside the Staff letter. */
export function StaffVideoEditor({
  houseId,
  slide,
  disabled,
  errors,
  onChange,
}: StaffVideoEditorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const videoUrl = slide.videoUrl ?? null;

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!(WRAP_VIDEO_MIMES as ReadonlyArray<string>).includes(file.type)) {
      setUploadError("ใช้ได้เฉพาะไฟล์ MP4, WebM หรือ MOV");
      return;
    }
    if (file.size > WRAP_VIDEO_MAX_BYTES) {
      setUploadError(`ไฟล์ใหญ่เกิน ${megabytes(WRAP_VIDEO_MAX_BYTES)}`);
      return;
    }

    setUploadError(null);
    setUploading(true);
    try {
      onChange(await adminUploadWrapVideo(houseId, file));
    } catch (error) {
      setUploadError(getWrapErrorMessage(error));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-[var(--admin-ink-secondary)]">
        วิดีโอในจดหมาย
      </span>
      {videoUrl ? (
        <video
          src={videoUrl}
          controls
          playsInline
          preload="metadata"
          className="aspect-video w-full max-w-sm rounded-lg bg-black"
        />
      ) : (
        <p className={HINT}>
          ยังไม่มีวิดีโอ น้อง ๆ จะเห็นกรอบวิดีโอเปล่า (MP4, WebM, MOV ไม่เกิน{" "}
          {megabytes(WRAP_VIDEO_MAX_BYTES)})
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          className={BUTTON}
          disabled={disabled || uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading
            ? "กำลังอัปโหลด…"
            : videoUrl
              ? "เปลี่ยนวิดีโอ"
              : "+ อัปโหลดวิดีโอ"}
        </button>
        {videoUrl && (
          <button
            type="button"
            className={BUTTON}
            disabled={disabled || uploading}
            onClick={() => onChange(null)}
          >
            ลบวิดีโอ
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={WRAP_VIDEO_MIMES.join(",")}
          hidden
          onChange={handleFile}
        />
      </div>
      <FieldError message={uploadError ?? undefined} />
      <FieldError message={errors[`${slide.id}.videoUrl`]} />
    </div>
  );
}
