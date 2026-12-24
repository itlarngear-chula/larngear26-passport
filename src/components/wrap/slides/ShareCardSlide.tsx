/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { WrapSlideRenderProps } from "@/components/wrap/viewer/types";
import {
  loadShareCardFonts,
  renderShareCard,
  resolveShareCardFonts,
  SHARE_CARD_EXPORT_HEIGHT,
  SHARE_CARD_EXPORT_WIDTH,
  SHARE_CARD_WIDTH,
} from "@/lib/wrap/share-card-draw";
import { pickRandomPhotos, shareCardFileName } from "@/lib/wrap/share-card";
import type { WrapShareCardDesign, WrapShareCardSlide } from "@/types/wrap";
import { Glow, Starfield } from "./decor";
import { WRAP_COLORS, WrapCanvas } from "./WrapCanvas";

const DESIGNS: ReadonlyArray<{ key: WrapShareCardDesign; label: string }> = [
  { key: "stars", label: "ดวงดาว" },
  { key: "scrapbook", label: "สมุดภาพ" },
  { key: "cards", label: "การ์ดสะสม" },
];

const EMPTY_IMAGES: Record<WrapShareCardDesign, CardImage> = {
  stars: { status: "loading" },
  scrapbook: { status: "loading" },
  cards: { status: "loading" },
};

type CardImage =
  | { status: "loading" }
  | { status: "ready"; blob: Blob; url: string }
  | { status: "error" };

const PREVIEW_HEIGHT = 468;
const PREVIEW_WIDTH = Math.round(
  (PREVIEW_HEIGHT * SHARE_CARD_EXPORT_WIDTH) / SHARE_CARD_EXPORT_HEIGHT,
);
const THUMB_HEIGHT = 96;
const THUMB_WIDTH = Math.round(
  (THUMB_HEIGHT * SHARE_CARD_EXPORT_WIDTH) / SHARE_CARD_EXPORT_HEIGHT,
);

/** iPhone and iPad (iPadOS reports itself as a Mac with touch). */
function isAppleMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function canShareFile(file: File): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function isShareCancel(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Line icons in the Wrap style (round 1.8 px strokes). */
function Icon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

const ICON_SAVE = "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14";
const ICON_SHARE = "M12 15V4M7.5 8.5 12 4l4.5 4.5M6 12.5v7h12v-7";

const pill: CSSProperties = {
  height: 46,
  borderRadius: 999,
  fontFamily: "inherit",
  fontSize: 16,
  fontWeight: 500,
  cursor: "pointer",
  flex: 1,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 8,
};

/**
 * 15 · Keepsake card: the camper picks a design ("stars", "scrapbook" or
 * "cards") and saves or shares it as a picture. The preview is the exact PNG
 * that is saved, drawn on a canvas with a random few of the house photos.
 */
export function ShareCardSlide({
  slide,
  isActive,
  reducedMotion,
  onReplay,
  onClose,
}: WrapSlideRenderProps<WrapShareCardSlide>) {
  const fontProbeRef = useRef<HTMLDivElement | null>(null);
  const [design, setDesign] = useState<WrapShareCardDesign>("stars");
  const [images, setImages] =
    useState<Record<WrapShareCardDesign, CardImage>>(EMPTY_IMAGES);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isActive) return;
    const probe = fontProbeRef.current;
    if (!probe) return;
    let cancelled = false;
    const urls: Array<string> = [];
    // A new random pick of the uploaded house photos each time.
    const photos = pickRandomPhotos(slide.photoUrls, 6);

    void (async () => {
      const fonts = resolveShareCardFonts(probe);
      await loadShareCardFonts(fonts);
      // "stars" is shown first, so it is drawn first.
      for (const { key } of DESIGNS) {
        if (cancelled) return;
        try {
          const blob = await renderShareCard(key, slide, fonts, photos);
          if (cancelled) return;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          setImages((prev) => ({
            ...prev,
            [key]: { status: "ready", blob, url },
          }));
        } catch {
          if (!cancelled)
            setImages((prev) => ({ ...prev, [key]: { status: "error" } }));
        }
      }
    })();

    return () => {
      cancelled = true;
      for (const url of urls) URL.revokeObjectURL(url);
      setImages(EMPTY_IMAGES);
    };
  }, [isActive, slide]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const current = images[design];
  const ready = current.status === "ready" ? current : null;

  // The file is made right in the tap: iPhones allow the share sheet only
  // while the tap is fresh, so nothing slow may run before navigator.share.
  const cardFile = () =>
    ready
      ? new File([ready.blob], shareCardFileName(slide.houseName, design), {
          type: "image/png",
        })
      : null;

  const saveWithoutShareSheet = (file: File, savedNotice: string) => {
    // On iPhone a download never reaches Photos, and browsers inside other
    // apps such as LINE may ignore it, so do not say that it was saved.
    if (isAppleMobile()) {
      setNotice("กดค้างที่รูปด้านบน แล้วเลือกบันทึกรูปได้เลย");
      return;
    }
    downloadBlob(file, file.name);
    setNotice(savedNotice);
  };

  const share = async (file: File, saving: boolean) => {
    setBusy(true);
    try {
      await navigator.share({
        files: [file],
        ...(saving
          ? {}
          : { title: "Larngear Wrap 26", text: "#LarngearWrap26" }),
      });
    } catch (error) {
      if (!isShareCancel(error)) {
        saveWithoutShareSheet(file, "แชร์ไม่สำเร็จ เลยบันทึกรูปให้แทนนะ");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSave = () => {
    const file = cardFile();
    if (!file) return;
    // On iPhone, "บันทึกรูปภาพ" in the share sheet puts it in Photos;
    // a download would only reach the Files app.
    if (isAppleMobile() && canShareFile(file)) {
      void share(file, true);
      return;
    }
    saveWithoutShareSheet(file, "บันทึกรูปแล้ว");
  };

  const handleShare = () => {
    const file = cardFile();
    if (!file) return;
    if (canShareFile(file)) {
      void share(file, false);
      return;
    }
    saveWithoutShareSheet(
      file,
      "เครื่องนี้แชร์ตรงไม่ได้ เลยบันทึกรูปให้แทน โพสต์จากรูปนี้ได้เลย",
    );
  };

  const disabled = !ready || busy;

  return (
    <WrapCanvas
      background={`linear-gradient(180deg, ${WRAP_COLORS.indigo} 0%, ${WRAP_COLORS.navy} 100%)`}
      ariaLabel="เก็บการ์ด Wrap"
      reducedMotion={reducedMotion}
    >
      <div ref={fontProbeRef} aria-hidden style={{ display: "none" }} />
      <Glow
        left={200}
        top={-280}
        size={420}
        color={WRAP_COLORS.royal}
        opacity={0.7}
      />
      <Starfield seed={15} />

      <div
        className="wr-rise"
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 58,
          textAlign: "center",
        }}
      >
        <div
          style={{
            fontSize: 22,
            fontWeight: 500,
            textShadow: "0 0 16px rgba(219,188,245,.55)",
          }}
        >
          เก็บ Wrap ไว้เป็นที่ระลึก
        </div>
        <div style={{ fontSize: 13, color: WRAP_COLORS.lavender }}>
          เลือกแบบที่ชอบ แล้วบันทึกหรือแชร์ได้เลย
        </div>
      </div>

      {/* The preview handles its own touches, so a long press can save it. */}
      <div
        data-gesture-owner="true"
        className="wr-pop-in"
        style={{
          position: "absolute",
          left: (SHARE_CARD_WIDTH - PREVIEW_WIDTH) / 2,
          top: 116,
          width: PREVIEW_WIDTH,
          height: PREVIEW_HEIGHT,
          borderRadius: 14,
          overflow: "hidden",
          boxShadow: "0 18px 40px rgba(4,6,30,.55)",
          background: "rgba(255,255,255,.06)",
        }}
      >
        {ready ? (
          <img
            src={ready.url}
            alt={`การ์ด Wrap แบบ${DESIGNS.find(({ key }) => key === design)?.label ?? ""} ของบ้าน${slide.houseName}`}
            draggable={false}
            style={{
              width: "100%",
              height: "100%",
              display: "block",
              WebkitTouchCallout: "default",
              userSelect: "auto",
              WebkitUserSelect: "auto",
            }}
          />
        ) : (
          <div
            role="status"
            style={{
              height: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              color: WRAP_COLORS.lavender,
              textAlign: "center",
              padding: 16,
            }}
          >
            {current.status === "error"
              ? "สร้างการ์ดไม่สำเร็จ ลองปิดแล้วเปิด Wrap ใหม่อีกครั้งนะ"
              : "กำลังสร้างการ์ด…"}
          </div>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label="แบบการ์ด"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 600,
          display: "flex",
          justifyContent: "center",
          gap: 22,
        }}
      >
        {DESIGNS.map(({ key, label }) => {
          const selected = key === design;
          const image = images[key];
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={label}
              onClick={(event) => {
                event.stopPropagation();
                setDesign(key);
              }}
              style={{
                background: "none",
                border: 0,
                padding: 0,
                cursor: "pointer",
                fontFamily: "inherit",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 6,
                color: selected ? WRAP_COLORS.cream : WRAP_COLORS.lavender,
              }}
            >
              <span
                style={{
                  width: THUMB_WIDTH,
                  height: THUMB_HEIGHT,
                  borderRadius: 7,
                  overflow: "hidden",
                  display: "block",
                  background: "rgba(255,255,255,.08)",
                  outline: selected
                    ? `2px solid ${WRAP_COLORS.cream}`
                    : "1px solid rgba(219,188,245,.35)",
                  outlineOffset: selected ? 3 : 0,
                  opacity: selected ? 1 : 0.7,
                  transition: "opacity .2s, outline-offset .2s",
                }}
              >
                {image.status === "ready" && (
                  <img
                    src={image.url}
                    alt=""
                    draggable={false}
                    style={{ width: "100%", height: "100%", display: "block" }}
                  />
                )}
              </span>
              <span style={{ fontSize: 12, fontWeight: selected ? 500 : 300 }}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          left: 28,
          right: 28,
          top: 740,
          display: "flex",
          gap: 12,
        }}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation();
            handleSave();
          }}
          style={{
            ...pill,
            border: 0,
            background: WRAP_COLORS.cream,
            color: WRAP_COLORS.ink,
            opacity: disabled ? 0.5 : 1,
          }}
        >
          <Icon path={ICON_SAVE} />
          บันทึกรูป
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={(event) => {
            event.stopPropagation();
            handleShare();
          }}
          style={{
            ...pill,
            border: `1.5px solid ${WRAP_COLORS.cream}`,
            background: "rgba(254,255,237,.08)",
            color: WRAP_COLORS.cream,
            opacity: disabled ? 0.5 : 1,
          }}
        >
          <Icon path={ICON_SHARE} />
          แชร์
        </button>
      </div>

      <div
        role="status"
        aria-live="polite"
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 796,
          minHeight: 18,
          textAlign: "center",
          fontSize: 12.5,
          lineHeight: 1.4,
          color: notice ? WRAP_COLORS.mint : WRAP_COLORS.lavender,
        }}
      >
        {notice ?? "กดค้างที่รูปเพื่อบันทึกก็ได้นะ"}
      </div>

      <div
        style={{
          position: "absolute",
          left: 24,
          right: 24,
          top: 822,
          display: "flex",
          justifyContent: "center",
          gap: 26,
        }}
      >
        {[
          { label: "ดูอีกครั้ง", action: onReplay },
          { label: "กลับหน้าหลัก", action: onClose },
        ].map(({ label, action }) => (
          <button
            key={label}
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              action();
            }}
            style={{
              background: "none",
              border: 0,
              padding: "6px 4px",
              fontFamily: "inherit",
              fontSize: 14,
              color: WRAP_COLORS.cream,
              opacity: 0.85,
              textDecoration: "underline",
              textUnderlineOffset: 4,
              cursor: "pointer",
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </WrapCanvas>
  );
}
