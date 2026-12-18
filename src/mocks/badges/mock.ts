import {
  BadgeApiError,
  type AdminBadgeBoothItem,
  type AdminBadgeBoothListResponse,
  type AdminBadgeSummaryResponse,
  type AdminRegenerateQrResponse,
  type AdminUpdateBoothRequest,
  type AdminUpdateBoothResponse,
  type BadgeScanResponse,
  type CamperBadgeCollectionResponse,
  type ScanBadgeRequest,
} from "@/types/badges";
import {
  MOCK_ADMIN_BADGE_SUMMARY,
  MOCK_ADMIN_BOOTHS,
  MOCK_BADGES_EMPTY,
  MOCK_BADGES_FULL,
  MOCK_BADGES_PARTIAL,
} from "./fixtures";

const MOCK_FLAG_ALLOWLIST = new Set(["1", "true", "yes", "on"]);
const MANUAL_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type MockBadgePreset =
  "empty" | "partial" | "full" | "no_house" | "error";

export function isBadgesMockFlag(
  raw: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): boolean {
  if (nodeEnv === "production") return false;
  if (!raw) return false;
  return MOCK_FLAG_ALLOWLIST.has(raw.trim().toLowerCase());
}

export function isBadgesMock(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return isBadgesMockFlag(process.env.NEXT_PUBLIC_BADGES_MOCK);
}

function normalizeManualCode(raw: string): string {
  return raw.replace(/[\s-]+/g, "").toUpperCase();
}

function createInitialState() {
  const booths: Array<AdminBadgeBoothItem> = MOCK_ADMIN_BOOTHS.map((b) => ({
    ...b,
  }));
  const earnedByBoothId = new Map<string, string>();
  for (const badge of MOCK_BADGES_PARTIAL.badges) {
    if (badge.earned && badge.earnedAt) {
      earnedByBoothId.set(badge.id, badge.earnedAt);
    }
  }
  return {
    booths,
    earnedByBoothId,
    preset: "partial" as MockBadgePreset,
    wrongManualCount: 0,
    regenCounter: 1,
  };
}

let state = createInitialState();

export function resetMockBadgesState(
  preset: MockBadgePreset = "partial",
): void {
  state = createInitialState();
  state.preset = preset;
  state.earnedByBoothId.clear();

  if (preset === "partial") {
    for (const badge of MOCK_BADGES_PARTIAL.badges) {
      if (badge.earned && badge.earnedAt) {
        state.earnedByBoothId.set(badge.id, badge.earnedAt);
      }
    }
  } else if (preset === "full") {
    for (const badge of MOCK_BADGES_FULL.badges) {
      if (badge.earned && badge.earnedAt) {
        state.earnedByBoothId.set(badge.id, badge.earnedAt);
      }
    }
  } else if (preset === "empty") {
    for (const badge of MOCK_BADGES_EMPTY.badges) {
      if (badge.earned && badge.earnedAt) {
        state.earnedByBoothId.set(badge.id, badge.earnedAt);
      }
    }
  }
}

function buildMockManualCode(seed: number): string {
  let value = seed * 2654435761;
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    value = (value * 1664525 + 1013904223) >>> 0;
    out += MANUAL_CODE_ALPHABET[value & 31];
  }
  return out;
}

export const mockBadgesApi = {
  async getMyBadges(): Promise<CamperBadgeCollectionResponse> {
    if (state.preset === "error") {
      throw new BadgeApiError("INTERNAL_ERROR", 500, "Mock API error");
    }

    const badges = state.booths.map((booth) => {
      const earnedAt = state.earnedByBoothId.get(booth.id) ?? null;
      return {
        id: booth.id,
        number: booth.number,
        name: booth.name,
        abbreviation: booth.abbreviation,
        badgeImage: booth.badgeImage,
        isActive: booth.isActive,
        earned: earnedAt !== null,
        earnedAt,
      };
    });

    badges.sort((a, b) => {
      if (a.earned !== b.earned) return a.earned ? -1 : 1;
      if (a.earned && b.earned && a.earnedAt && b.earnedAt) {
        const diff = Date.parse(b.earnedAt) - Date.parse(a.earnedAt);
        if (diff !== 0) return diff;
      }
      return a.number - b.number;
    });

    return {
      earnedCount: state.earnedByBoothId.size,
      totalCount: badges.length,
      badges,
    };
  },

  async scanBadge(input: ScanBadgeRequest): Promise<BadgeScanResponse> {
    if (
      state.preset === "error" ||
      input.code.trim().toUpperCase() === "MOCK-ERROR"
    ) {
      throw new BadgeApiError("INTERNAL_ERROR", 500, "Mock scan API error");
    }

    if (state.preset === "no_house") {
      return { status: "no_house", badge: null };
    }

    const trimmed = input.code.trim();
    const normalized = normalizeManualCode(trimmed);
    const usesManualLimit =
      input.method === "manual" ||
      /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(normalized);

    if (usesManualLimit && state.wrongManualCount >= 5) {
      return { status: "rate_limited", badge: null, retryAfter: 45 };
    }

    const booth = state.booths.find(
      (b) => b.qrToken === trimmed || b.manualCode === normalized,
    );

    if (!booth) {
      if (usesManualLimit) {
        state.wrongManualCount += 1;
        if (state.wrongManualCount > 5) {
          return { status: "rate_limited", badge: null, retryAfter: 45 };
        }
      }
      return { status: "invalid", badge: null };
    }

    if (!booth.isActive) {
      return { status: "inactive", badge: null };
    }

    const existing = state.earnedByBoothId.get(booth.id);
    if (existing) {
      return {
        status: "already_collected",
        badge: {
          id: booth.id,
          number: booth.number,
          name: booth.name,
          abbreviation: booth.abbreviation,
          badgeImage: booth.badgeImage,
          earnedAt: existing,
        },
      };
    }

    const earnedAt = new Date().toISOString();
    state.earnedByBoothId.set(booth.id, earnedAt);
    booth.scanCount += 1;

    return {
      status: "success",
      badge: {
        id: booth.id,
        number: booth.number,
        name: booth.name,
        abbreviation: booth.abbreviation,
        badgeImage: booth.badgeImage,
        earnedAt,
      },
    };
  },

  async adminListBooths(): Promise<AdminBadgeBoothListResponse> {
    if (state.preset === "error") {
      throw new BadgeApiError("INTERNAL_ERROR", 500, "Mock admin list error");
    }
    return {
      booths: state.booths.map((b) => ({ ...b })),
    };
  },

  async adminUpdateBooth(
    boothId: string,
    patch: AdminUpdateBoothRequest,
  ): Promise<AdminUpdateBoothResponse> {
    if (state.preset === "error") {
      throw new BadgeApiError("INTERNAL_ERROR", 500, "Mock admin update error");
    }
    const booth = state.booths.find((b) => b.id === boothId);
    if (!booth) {
      throw new BadgeApiError("NOT_FOUND", 404, "Booth not found");
    }
    if (patch.name !== undefined) booth.name = patch.name.trim();
    if (patch.abbreviation !== undefined) {
      booth.abbreviation = patch.abbreviation.trim();
    }
    if (patch.badgeImage !== undefined) booth.badgeImage = patch.badgeImage;
    if (patch.isActive !== undefined) booth.isActive = patch.isActive;
    booth.updatedAt = new Date().toISOString();
    booth.updatedBy = "mock-admin-id";
    return { booth: { ...booth } };
  },

  async adminRegenerateQr(boothId: string): Promise<AdminRegenerateQrResponse> {
    if (state.preset === "error") {
      throw new BadgeApiError("INTERNAL_ERROR", 500, "Mock regenerate error");
    }
    const booth = state.booths.find((b) => b.id === boothId);
    if (!booth) {
      throw new BadgeApiError("NOT_FOUND", 404, "Booth not found");
    }
    state.regenCounter += 1;
    booth.qrToken = `lg26-regen-${booth.number}-${state.regenCounter}-token`;
    booth.manualCode = buildMockManualCode(
      booth.number * 100 + state.regenCounter,
    );
    booth.updatedAt = new Date().toISOString();
    booth.updatedBy = "mock-admin-id";

    return {
      boothId: booth.id,
      number: booth.number,
      name: booth.name,
      abbreviation: booth.abbreviation,
      qrPayload: booth.qrToken,
      manualCode: booth.manualCode,
      updatedAt: booth.updatedAt,
      updatedBy: booth.updatedBy,
    };
  },

  async adminGetBadgeSummary(): Promise<AdminBadgeSummaryResponse> {
    if (state.preset === "error") {
      throw new BadgeApiError("INTERNAL_ERROR", 500, "Mock summary error");
    }
    return {
      totalUniqueScans: MOCK_ADMIN_BADGE_SUMMARY.totalUniqueScans,
      booths: MOCK_ADMIN_BADGE_SUMMARY.booths.map((b) => ({ ...b })),
      houses: MOCK_ADMIN_BADGE_SUMMARY.houses.map((h) => ({
        ...h,
        booths: h.booths.map((b) => ({ ...b })),
      })),
    };
  },
};
