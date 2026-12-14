import {
  WrapApiError,
  type AdminGenerateWrapRequest,
  type AdminGenerateWrapResponse,
  type AdminHouseWrapDetail,
  type AdminListWrapResponse,
  type AdminManualWrapInputs,
  type AdminUpdateSnapshotRequest,
  type AdminWrapSettings,
  type MyWrapResponse,
  type WrapSnapshot,
} from "@/types/wrap";
import {
  MOCK_CAMPER_WRAP_STATES,
  MOCK_WRAP_HOUSES,
  createInitialMockAdminState,
  createMockHouseSnapshot,
} from "./fixtures";

/**
 * Mock Wrap backend controlled by `NEXT_PUBLIC_WRAP_MOCK` (never active in production):
 *   "true" | "house-1" .. "house-8" -> full published Wrap for that house
 *   "missing_data"                  -> snapshot with sparse slides + unknown slide type
 *   "not_open"                      -> Wrap is not open yet
 *   "not_published"                 -> Wrap open, no published snapshot for house
 *   "no_house"                      -> Camper has no house assigned
 *   "error"                         -> Simulates a 500 API error
 */
const MOCK_FLAG = process.env.NEXT_PUBLIC_WRAP_MOCK;
const LATENCY_MS = 150;

const VALID_MOCK_MODES = new Set([
  "true",
  "house-1",
  "house-2",
  "house-3",
  "house-4",
  "house-5",
  "house-6",
  "house-7",
  "house-8",
  "missing_data",
  "not_open",
  "not_published",
  "no_house",
  "error",
]);

/**
 * Matches the explicit allowlist convention of `NEXT_PUBLIC_AUTH_MOCK`:
 * only recognized mode strings enable mock mode; anything else (including
 * "false", "0", or typos) falls back to the real API. Never active in production.
 */
export function isWrapMockFlag(flag: string | undefined): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    typeof flag === "string" &&
    VALID_MOCK_MODES.has(flag)
  );
}

export const isWrapMock = isWrapMockFlag(MOCK_FLAG);

const delay = () =>
  new Promise<void>((resolve) => setTimeout(resolve, LATENCY_MS));

let mockState = createInitialMockAdminState();

export function resetMockWrapState(): void {
  mockState = createInitialMockAdminState();
}

function resolveHouseIndexFromFlag(flag: string | undefined): number {
  const match = flag?.match(/^house-([1-8])$/i);
  if (match) return Number(match[1]) - 1;
  return 0;
}

export function getMockMyWrapForMode(mode: string): MyWrapResponse {
  if (mode === "error") {
    throw new WrapApiError(
      "INTERNAL_ERROR",
      500,
      "Mock Wrap API failure for error-state testing",
    );
  }
  if (
    mode === "not_open" ||
    mode === "not_published" ||
    mode === "no_house" ||
    mode === "missing_data"
  ) {
    return MOCK_CAMPER_WRAP_STATES[mode];
  }

  const houseIndex = resolveHouseIndexFromFlag(mode);
  const house = MOCK_WRAP_HOUSES[houseIndex];
  const detail = mockState.detailsByHouseId.get(house.id);

  if (!mockState.settings.isOpen) {
    return {
      status: "not_open",
      isOpen: false,
      opensAt: mockState.settings.opensAt,
      house,
      snapshot: null,
    };
  }

  if (!detail?.published) {
    return {
      status: "not_published",
      isOpen: true,
      opensAt: mockState.settings.opensAt,
      house,
      snapshot: null,
    };
  }

  return {
    status: "ready",
    isOpen: true,
    opensAt: mockState.settings.opensAt,
    house,
    snapshot: detail.published,
  };
}

function findSnapshotLocation(snapshotId: string): {
  detail: AdminHouseWrapDetail;
  slot: "draft" | "published";
  snapshot: WrapSnapshot;
} | null {
  for (const detail of mockState.detailsByHouseId.values()) {
    if (detail.draft?.id === snapshotId) {
      return { detail, slot: "draft", snapshot: detail.draft };
    }
    if (detail.published?.id === snapshotId) {
      return { detail, slot: "published", snapshot: detail.published };
    }
  }
  return null;
}

export const mockWrapApi = {
  async getMyWrap(): Promise<MyWrapResponse> {
    await delay();
    return getMockMyWrapForMode(MOCK_FLAG ?? "house-1");
  },

  async adminListWrap(): Promise<AdminListWrapResponse> {
    await delay();
    return {
      settings: { ...mockState.settings },
      houses: Array.from(mockState.detailsByHouseId.values()).map((d) => ({
        house: d.house,
        draftSnapshot: d.draft
          ? {
              id: d.draft.id,
              version: d.draft.version,
              updatedAt: d.draft.updatedAt,
              generatedAt: d.draft.generatedAt,
            }
          : null,
        publishedSnapshot: d.published
          ? {
              id: d.published.id,
              version: d.published.version,
              publishedAt: d.published.publishedAt,
              publishedBy: d.published.publishedBy,
            }
          : null,
        hasManualInputs: Object.keys(d.manualInputs).length > 0,
      })),
    };
  },

  async adminGetHouseWrap(houseId: string): Promise<AdminHouseWrapDetail> {
    await delay();
    const detail = mockState.detailsByHouseId.get(houseId);
    if (!detail) {
      throw new WrapApiError("NOT_FOUND", 404, `House "${houseId}" not found`);
    }
    return structuredClone(detail);
  },

  async adminGenerateWrap(
    input: AdminGenerateWrapRequest = {},
  ): Promise<AdminGenerateWrapResponse> {
    await delay();
    const targetIds =
      !input.houseId || input.houseId === "all"
        ? MOCK_WRAP_HOUSES.map((h) => h.id)
        : [input.houseId];

    const created: Array<WrapSnapshot> = [];
    for (const houseId of targetIds) {
      const idx = MOCK_WRAP_HOUSES.findIndex((h) => h.id === houseId);
      const detail = mockState.detailsByHouseId.get(houseId);
      if (idx === -1 || !detail) {
        throw new WrapApiError(
          "NOT_FOUND",
          404,
          `House "${houseId}" not found`,
        );
      }
      const nextVersion =
        Math.max(detail.published?.version ?? 0, detail.draft?.version ?? 0) +
        1;
      const draft: WrapSnapshot = {
        ...createMockHouseSnapshot(detail.house, idx, "draft", nextVersion),
        id: `30000000-0000-4000-8000-${String(idx + 1).padStart(4, "0")}${String(nextVersion).padStart(8, "0")}`,
        generatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      detail.draft = draft;
      created.push(structuredClone(draft));
    }

    return { snapshots: created };
  },

  async adminUpdateSnapshot(
    snapshotId: string,
    patch: AdminUpdateSnapshotRequest,
  ): Promise<WrapSnapshot> {
    await delay();
    const found = findSnapshotLocation(snapshotId);
    if (!found) {
      throw new WrapApiError("NOT_FOUND", 404, "Snapshot not found");
    }
    if (found.slot !== "draft") {
      throw new WrapApiError(
        "CONFLICT",
        409,
        "Published snapshots cannot be edited directly; edit a draft instead",
      );
    }
    found.detail.draft = {
      ...found.snapshot,
      slides: structuredClone(patch.slides),
      updatedAt: new Date().toISOString(),
    };
    return structuredClone(found.detail.draft);
  },

  async adminSaveManualInputs(
    houseId: string,
    inputs: AdminManualWrapInputs,
  ): Promise<AdminManualWrapInputs> {
    await delay();
    const detail = mockState.detailsByHouseId.get(houseId);
    if (!detail) {
      throw new WrapApiError("NOT_FOUND", 404, `House "${houseId}" not found`);
    }
    detail.manualInputs = { ...detail.manualInputs, ...inputs };
    return structuredClone(detail.manualInputs);
  },

  async adminPublish(snapshotId: string): Promise<WrapSnapshot> {
    await delay();
    const found = findSnapshotLocation(snapshotId);
    if (!found) {
      throw new WrapApiError("NOT_FOUND", 404, "Snapshot not found");
    }
    const now = new Date().toISOString();
    const published: WrapSnapshot = {
      ...found.snapshot,
      status: "published",
      publishedAt: now,
      publishedBy: "44444444-4444-4444-8444-444444444444",
      updatedAt: now,
    };
    found.detail.published = published;
    if (found.slot === "draft") {
      found.detail.draft = null;
    }
    return structuredClone(published);
  },

  async adminUnpublish(snapshotId: string): Promise<WrapSnapshot> {
    await delay();
    const found = findSnapshotLocation(snapshotId);
    if (!found) {
      throw new WrapApiError("NOT_FOUND", 404, "Snapshot not found");
    }
    const now = new Date().toISOString();
    const archived: WrapSnapshot = {
      ...found.snapshot,
      status: "archived",
      updatedAt: now,
    };
    if (found.slot === "published") {
      found.detail.published = null;
    }
    return structuredClone(archived);
  },

  async adminUpdateSettings(
    settings: AdminWrapSettings,
  ): Promise<AdminWrapSettings> {
    await delay();
    mockState.settings = { ...settings };
    return { ...mockState.settings };
  },
};
