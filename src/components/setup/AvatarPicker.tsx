"use client";

/* eslint-disable @next/next/no-img-element -- sources include blob: and
   Supabase URLs, which next/image would need configuring for. */

import { Camera, LoaderCircle } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";
import { AVATAR_PRESETS } from "@/config/avatars";
import { DEFAULT_AVATAR_URL, resolveAvatarUrl } from "@/lib/camper/avatar-keys";
import { cn } from "@/lib/cn";
import { avatarChoices } from "./setup-form";

const LABELS = new Map<string, string>(
  AVATAR_PRESETS.map((p) => [p.key, p.label]),
);

function choiceLabel(key: string | null) {
  if (key === null) return "น้องหมาลานเกียร์ (รูปเริ่มต้น)";
  return LABELS.get(key) ?? "รูปที่อัปโหลด";
}

type AvatarPickerProps = {
  /** The chosen avatar key; null is the default dog. */
  value: string | null;
  onChange: (key: string | null) => void;
  /** Local preview of the upload, shown instead of its storage URL. */
  uploadPreview: string | null;
  onPickFile: (file: File) => void;
  uploading: boolean;
  error: string | null;
  disabled: boolean;
};

/**
 * Figma (UXUI-02 setup): the chosen avatar in a 160px circle, the next ones
 * smaller beside it, and a camera button to upload a photo. Swipe or use
 * the arrow keys to choose; the centred avatar is the chosen one.
 */
export function AvatarPicker({
  value,
  onChange,
  uploadPreview,
  onPickFile,
  uploading,
  error,
  disabled,
}: AvatarPickerProps) {
  const choices = avatarChoices(value);
  const selected = Math.max(choices.indexOf(value), 0);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const firstScroll = useRef(true);

  // Centre the chosen avatar: at once on first render, smoothly after.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const item = itemRefs.current[selected];
    if (!scroller || !item) return;
    const left =
      item.offsetLeft - (scroller.clientWidth - item.offsetWidth) / 2;
    if (Math.abs(scroller.scrollLeft - left) < 2) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    scroller.scrollTo({
      left,
      behavior: firstScroll.current || reduceMotion ? "instant" : "smooth",
    });
    firstScroll.current = false;
  }, [selected, choices.length]);

  useEffect(() => () => window.clearTimeout(settleTimer.current), []);

  // After a swipe settles, choose the avatar nearest the centre.
  function onScroll() {
    window.clearTimeout(settleTimer.current);
    settleTimer.current = window.setTimeout(() => {
      const scroller = scrollerRef.current;
      if (!scroller || disabled) return;
      const centre = scroller.scrollLeft + scroller.clientWidth / 2;
      let nearest = selected;
      let best = Infinity;
      itemRefs.current.forEach((item, i) => {
        if (!item) return;
        const d = Math.abs(item.offsetLeft + item.offsetWidth / 2 - centre);
        if (d < best) [best, nearest] = [d, i];
      });
      if (nearest !== selected) onChange(choices[nearest] ?? null);
    }, 120);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? choices.length - 1
          : selected + step;
    if (to === selected || to < 0 || to >= choices.length) return;
    e.preventDefault();
    onChange(choices[to] ?? null);
    itemRefs.current[to]?.focus({ preventScroll: true });
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // Picking the same file again still fires.
    if (file) onPickFile(file);
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative -mx-6 w-[calc(100%+3rem)]">
        <div
          ref={scrollerRef}
          role="radiogroup"
          aria-label="รูปโปรไฟล์"
          aria-disabled={disabled || undefined}
          onScroll={onScroll}
          onKeyDown={onKeyDown}
          // Side padding lets the first and last avatars reach the centre.
          className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain px-[calc(50%-5rem)] [&::-webkit-scrollbar]:hidden"
        >
          {choices.map((key, i) => {
            const isSelected = i === selected;
            const src =
              key !== null && key === value && uploadPreview
                ? uploadPreview
                : resolveAvatarUrl(key);
            return (
              <button
                key={key ?? "default"}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={choiceLabel(key)}
                tabIndex={isSelected ? 0 : -1}
                disabled={disabled}
                onClick={() => onChange(key)}
                className={cn(
                  // 160px circles; neighbours shrink to 96px with ~20px gaps.
                  "focus-visible:outline-neon-cyan -mx-1.5 size-40 shrink-0 snap-center overflow-hidden rounded-full transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none",
                  isSelected ? "scale-100" : "scale-60",
                  key === null &&
                    "border-plain-lavender border-2 border-dashed bg-[#F5F5F5]",
                )}
              >
                <img
                  src={src}
                  alt=""
                  draggable={false}
                  onError={(e) => {
                    // e.g. a mock upload, which has no real storage URL.
                    if (!e.currentTarget.src.endsWith(DEFAULT_AVATAR_URL))
                      e.currentTarget.src = DEFAULT_AVATAR_URL;
                  }}
                  className="size-full object-cover"
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={disabled || uploading}
          aria-label={uploading ? "กำลังอัปโหลดรูป" : "อัปโหลดรูปของตัวเอง"}
          // Bottom-right of the centred 160px circle.
          className="bg-neon-navy text-plain-cream focus-visible:outline-neon-cyan absolute top-30 left-[calc(50%+2.5rem)] flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-80"
        >
          {uploading ? (
            <LoaderCircle aria-hidden className="size-5 animate-spin" />
          ) : (
            <Camera aria-hidden className="size-5" />
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={onFile}
        />
      </div>

      <p aria-live="polite" className="text-body-sm min-h-5 text-center">
        {error ? (
          <span className="text-status-error">{error}</span>
        ) : uploading ? (
          <span className="text-background-900/60">กำลังอัปโหลดรูป…</span>
        ) : (
          <span className="sr-only">{choiceLabel(value)}</span>
        )}
      </p>
    </div>
  );
}
