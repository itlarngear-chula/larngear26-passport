/**
 * Makes the share card PNG on the device and shares it. Nothing is uploaded.
 * Browser only.
 */
import type { HouseTheme } from "@/config/house-themes";
import { DEFAULT_AVATAR_URL } from "@/lib/camper/avatar-keys";
import type { CamperBadgeItem } from "@/types/badges";
import type { CamperProfileResponse } from "@/types/camper";
import { medalColor, waxShape } from "@/components/badges/medal-colors";
import { departmentBadge } from "../department-badge";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  drawShareCard,
  getCardName,
  getPassportNo,
  sortStamps,
  type ShareCard,
} from "./share-card";

const FILE_NAME = "larngear26-passport.png";
const ART_PATH = "/images/profile/share";
const DEFAULT_STAMP_URL = `${ART_PATH}/stamp.webp`;
/** Stop waiting when the server never answers. */
const LOAD_TIMEOUT_MS = 10_000;

export type ShareImageInput = {
  data: CamperProfileResponse;
  avatarUrl: string;
  theme: HouseTheme;
  badges: ReadonlyArray<CamperBadgeItem>;
};

/** The PNG as a file to share, and as a data URL to show. */
export type ShareImage = { file: File; url: string };

/** Throws when a picture of the card itself cannot be loaded. */
export async function createShareImage(
  input: ShareImageInput,
): Promise<ShareImage> {
  const font = getComputedStyle(document.body).fontFamily;
  const card = await loadCard(input);
  await loadFont(font, card);

  const canvas = document.createElement("canvas");
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available");
  drawShareCard(ctx, font, card);

  // Not toBlob(): Chrome waits until the page is idle, which took up to 7 s.
  const url = canvas.toDataURL("image/png");
  const blob = await (await fetch(url)).blob();
  if (blob.type !== "image/png") throw new Error("Could not export the card");
  return { file: new File([blob], FILE_NAME, { type: blob.type }), url };
}

async function loadCard({
  data: { profile, house },
  avatarUrl,
  theme,
  badges,
}: ShareImageInput): Promise<ShareCard> {
  const [background, paper, logo, doneArt, doneStar, avatar, flag, stamps] =
    await Promise.all([
      loadImage(`${ART_PATH}/background.webp`),
      loadImage(`${ART_PATH}/paper.webp`),
      loadImage(`${ART_PATH}/logo.webp`),
      loadImage("/images/profile/scan.webp"),
      loadImage("/images/profile/scan-star.webp"),
      loadImageOr(avatarUrl, DEFAULT_AVATAR_URL),
      house && theme.key !== "fallback"
        ? loadImage(`/images/profile/flag-${theme.key}.png`)
        : null,
      Promise.all(
        sortStamps(badges).map(async (badge) => ({
          label: badge.abbreviation,
          color: medalColor(badge.badgeImage),
          shape: waxShape(badge.abbreviation),
          image: badge.earned
            ? await loadImageOr(badge.badgeImage, DEFAULT_STAMP_URL)
            : null,
        })),
      ),
    ]);

  const passportNo = getPassportNo(profile.id);
  return {
    name: getCardName(profile, passportNo),
    passportNo,
    department: departmentBadge(profile.department),
    avatar,
    house: house &&
      flag && { name: house.name, color: theme.tokens.primary, flag },
    stamps,
    art: { background, paper, logo, doneArt, doneStar },
  };
}

async function loadImage(url: string): Promise<ImageBitmap> {
  const isOurs = new URL(url, location.href).origin === location.origin;
  const response = await fetch(url, {
    // Uploaded photos are on Supabase. The copy that an <img> left in the
    // browser cache may not be allowed on a canvas, so get a new one.
    cache: isOurs ? "default" : "reload",
    signal: AbortSignal.timeout(LOAD_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Could not load ${url}`);
  return createImageBitmap(await response.blob());
}

/** A missing photo or badge picture should not stop the camper from sharing. */
async function loadImageOr(
  url: string | null,
  fallbackUrl: string,
): Promise<ImageBitmap> {
  if (url) {
    try {
      return await loadImage(url);
    } catch {
      // Use the fallback.
    }
  }
  return loadImage(fallbackUrl);
}

/**
 * A canvas does not wait for fonts: load every letter the card uses. If that
 * fails or takes too long, the card uses the font of the device.
 */
async function loadFont(font: string, card: ShareCard) {
  const text = [
    card.name,
    card.passportNo,
    card.department,
    card.house?.name,
    ...card.stamps.map((stamp) => stamp.label),
    "PASSPORT NO. สังกัด: 0123456789 / STAMPS @…",
  ].join(" ");
  const loading = [400, 500, 600].map((weight) =>
    document.fonts.load(`${weight} 16px ${font}`, text),
  );
  await Promise.race([
    Promise.allSettled(loading),
    new Promise((resolve) => setTimeout(resolve, LOAD_TIMEOUT_MS)),
  ]);
}

/** True on phones and tablets that can share a picture to other apps. */
export function canShareImage(): boolean {
  // The browser only looks at the type, so the card is not needed yet.
  const sample = new File(["-"], FILE_NAME, { type: "image/png" });
  return (
    window.matchMedia("(pointer: coarse)").matches &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [sample] })
  );
}

/** Call it right after a tap: iOS refuses to open the share sheet later. */
export async function shareImage(file: File): Promise<void> {
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    // The camper closed the share sheet, or tapped twice.
    if (name === "AbortError" || name === "InvalidStateError") return;
    downloadImage(file);
  }
}

export function downloadImage(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // Later, because some browsers read it after click() returns.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
