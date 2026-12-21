import { AuthError, isApiErrorCode } from "@/lib/auth/errors";

export const gearSourceLabels = {
  base_activity: "คะแนนฐาน",
  wordle_daily: "Wordle รายวัน",
  wordle_bonus: "Wordle โบนัส",
  waste_sorting: "เกมแยกขยะ",
  badge: "Badge",
  manual: "ปรับยอดโดย Admin",
};
export type GearSourceSummary = { posted: number; calculated: number | null };
export type GameGearSummary = {
  houseId: string;
  wasteSorting: GearSourceSummary & { rawScore: number | null };
  wordle: GearSourceSummary & {
    dailyCorrect: Array<number> | null;
  };
};
export type GearHouse = { houseId: string; houseName: string; balance: number };
type GearTransaction = {
  id: string;
  houseId: string;
  amount: number;
  balanceAfter: number;
  source: keyof typeof gearSourceLabels;
  sourceRef: string;
  adminId: string | null;
  reason: string | null;
  createdAt: string;
};
export type ImportIssue = { row: number; field: string; message: string };
export type GearPreview = {
  batchId: string;
  rows: Array<{
    row: number;
    houseId: string;
    base: string;
    previousTarget: number;
    targetGear: number;
    delta: number;
  }>;
  errors: Array<ImportIssue>;
  pending: Array<ImportIssue>;
};

export class GearRequestError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

async function gearResponse(path: string, options?: RequestInit) {
  let response: Response;
  try {
    response = await fetch("/api/admin/gear" + path, {
      ...options,
      cache: "no-store",
    });
  } catch (error) {
    if (options?.signal?.aborted) throw error;
    throw new AuthError("NETWORK_ERROR", null);
  }
  if (response.ok) return response;
  const code = (await response.json().catch(() => null))?.error?.code;
  if (isApiErrorCode(code)) throw new AuthError(code, response.status);
  throw new GearRequestError(
    typeof code === "string" ? code : "INTERNAL_ERROR",
  );
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  return (await gearResponse(path, options)).json() as Promise<T>;
}

function basePath(houseId: string, base: string) {
  return (
    "/houses/" +
    encodeURIComponent(houseId) +
    "/bases/" +
    encodeURIComponent(base)
  );
}
function json(method: "POST" | "PUT", body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export const gearAdminClient = {
  async exportCsv(period: "day1-2" | "all") {
    return (await gearResponse("/export?period=" + period)).blob();
  },
  baseTarget(houseId: string, base: string, signal?: AbortSignal) {
    return request<{ targetGear: number }>(basePath(houseId, base), { signal });
  },
  saveBase(
    houseId: string,
    base: string,
    body: { targetGear: number; previousTarget: number; operationId: string },
  ) {
    return request<{
      targetGear: number;
      previousTarget: number;
      delta: number;
      balance: number;
    }>(basePath(houseId, base), json("PUT", body));
  },
  recalculate() {
    return request<{ changed: number }>("/recalculate", { method: "POST" });
  },
  adjust(body: {
    houseId: string;
    amount: number;
    reason: string;
    operationId: string;
  }) {
    return request<{ transaction: GearTransaction }>(
      "/adjustments",
      json("POST", body),
    );
  },
  houses: (signal?: AbortSignal) =>
    request<{ items: Array<GearHouse> }>("/houses", { signal }),
  history({
    houseId,
    source,
    cursor,
    signal,
  }: {
    houseId: string;
    source: string;
    cursor: string | null;
    signal: AbortSignal;
  }) {
    const params = new URLSearchParams({ scope: "admin" });
    if (houseId) params.set("houseId", houseId);
    if (source) params.set("source", source);
    if (cursor) params.set("cursor", cursor);
    return request<{
      items: Array<GearTransaction>;
      nextCursor: string | null;
    }>("/transactions?" + params, { signal });
  },
  gameSummary(signal?: AbortSignal) {
    return request<{ items: Array<GameGearSummary>; updatedAt: string | null }>(
      "/game-summary",
      { signal },
    );
  },
  preview(file: File) {
    const body = new FormData();
    body.set("file", file);
    return request<GearPreview>("/import/preview", { method: "POST", body });
  },
  confirm(batchId: string, operationId: string) {
    return request<{ changed: number; unchanged: number }>(
      "/import/" + encodeURIComponent(batchId) + "/commit",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operationId }),
      },
    );
  },
};
