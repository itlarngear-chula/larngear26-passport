import { isAdminMock, mockAdminApi } from "@/mocks/admin/mock";
import {
  AdminApiError,
  type AdminAccountMutationResponse,
  type AdminCreateAdminRequest,
  type AdminDashboardSummary,
  type AdminDeactivateCamperRequest,
  type AdminErrorCode,
  type AdminGetCamperResponse,
  type AdminGetHouseParams,
  type AdminGetHouseResponse,
  type AdminImportBatchDetail,
  type AdminImportCommitResponse,
  type AdminImportPreviewOptions,
  type AdminImportPreviewResponse,
  type AdminListAdminsResponse,
  type AdminListAuditParams,
  type AdminListAuditResponse,
  type AdminListCampersParams,
  type AdminListCampersResponse,
  type AdminListHousesResponse,
  type AdminUpdateAdminRoleRequest,
  type AdminUpdateCamperRequest,
  type AdminUpdateHouseRequest,
  type AdminUpdateHouseResponse,
  type AdminValidationDetail,
} from "@/types/admin";

interface RawErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

const KNOWN_ERROR_CODES = new Set<AdminErrorCode>([
  "VALIDATION_ERROR",
  "INVALID_QUERY",
  "UNAUTHORIZED",
  "SESSION_EXPIRED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "IMPORT_PREVIEW_STALE",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "NETWORK_ERROR",
  "UNKNOWN_ERROR",
]);

function mapStatusToErrorCode(status: number): AdminErrorCode {
  if (status === 400 || status === 422) return "VALIDATION_ERROR";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 413) return "PAYLOAD_TOO_LARGE";
  if (status === 415) return "UNSUPPORTED_MEDIA_TYPE";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "INTERNAL_ERROR";
  return "UNKNOWN_ERROR";
}

function normalizeErrorDetails(
  raw: unknown,
): ReadonlyArray<AdminValidationDetail> | undefined {
  if (!raw) return undefined;

  if (Array.isArray(raw)) {
    const items: Array<AdminValidationDetail> = [];
    for (const entry of raw) {
      if (!entry || typeof entry !== "object") continue;
      const rec = entry as Record<string, unknown>;
      const field = typeof rec.field === "string" ? rec.field : "";
      const message = typeof rec.message === "string" ? rec.message : "";
      if (!field && !message) continue;
      items.push({
        ...(typeof rec.row === "number" ? { row: rec.row } : {}),
        field,
        message,
      });
    }
    return items.length > 0 ? items : undefined;
  }

  if (typeof raw === "object") {
    const items: Array<AdminValidationDetail> = [];
    for (const [field, val] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof val === "string") {
        items.push({ field, message: val });
      } else if (Array.isArray(val) && typeof val[0] === "string") {
        items.push({ field, message: val[0] });
      }
    }
    return items.length > 0 ? items : undefined;
  }

  return undefined;
}

export function resolveAdminApiUrl(path: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  return `${baseUrl}${path}`;
}

function buildQueryString(
  entries: ReadonlyArray<[string, string | number | boolean | null | undefined]>,
): string {
  const params = new URLSearchParams();
  for (const [key, value] of entries) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

async function parseJsonSafe(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function buildAdminApiError(
  status: number,
  statusText: string,
  parsed: unknown,
): AdminApiError {
  const body = (parsed ?? {}) as RawErrorBody;
  const rawCode = body.error?.code;
  const code: AdminErrorCode =
    typeof rawCode === "string" &&
    KNOWN_ERROR_CODES.has(rawCode as AdminErrorCode)
      ? (rawCode as AdminErrorCode)
      : mapStatusToErrorCode(status);

  return new AdminApiError(
    code,
    status,
    body.error?.message ?? (statusText || code),
    normalizeErrorDetails(body.error?.details),
  );
}

async function requestAdminJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(resolveAdminApiUrl(path), {
      ...init,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch (error) {
    throw new AdminApiError(
      "NETWORK_ERROR",
      0,
      error instanceof Error ? error.message : "Network request failed",
    );
  }

  const parsed = await parseJsonSafe(res);
  if (!res.ok) {
    throw buildAdminApiError(res.status, res.statusText, parsed);
  }
  return parsed as T;
}

/**
 * React Query retry policy for Admin endpoints:
 * never retry 4xx client/permission/validation errors; retry transient 5xx/network once.
 */
export function shouldRetryAdminQuery(
  failureCount: number,
  error: unknown,
): boolean {
  if (failureCount >= 1) return false;
  if (error instanceof AdminApiError) {
    return error.status === 0 || error.status >= 500;
  }
  return true;
}

/* -------------------------------------------------------------------------- */
/*  Campers API                                                               */
/* -------------------------------------------------------------------------- */

export async function adminListCampers(
  params: AdminListCampersParams = {},
): Promise<AdminListCampersResponse> {
  if (isAdminMock()) return mockAdminApi.listCampers(params);
  const qs = buildQueryString([
    ["q", params.q?.trim()],
    ["houseId", params.houseId],
    ["onboarded", params.onboarded],
    ["active", params.active],
    ["sort", params.sort],
    ["limit", params.limit],
    ["cursor", params.cursor],
  ]);
  return requestAdminJson<AdminListCampersResponse>(`/api/admin/campers${qs}`);
}

export async function adminGetCamper(
  id: string,
): Promise<AdminGetCamperResponse> {
  if (isAdminMock()) return mockAdminApi.getCamper(id);
  return requestAdminJson<AdminGetCamperResponse>(
    `/api/admin/campers/${encodeURIComponent(id)}`,
  );
}

export async function adminUpdateCamper(
  id: string,
  body: AdminUpdateCamperRequest,
): Promise<AdminGetCamperResponse> {
  if (isAdminMock()) return mockAdminApi.updateCamper(id, body);
  return requestAdminJson<AdminGetCamperResponse>(
    `/api/admin/campers/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
  );
}

export async function adminDeactivateCamper(
  id: string,
  body: AdminDeactivateCamperRequest,
): Promise<AdminGetCamperResponse> {
  if (isAdminMock()) return mockAdminApi.deactivateCamper(id, body);
  return requestAdminJson<AdminGetCamperResponse>(
    `/api/admin/campers/${encodeURIComponent(id)}/deactivate`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
}

export async function adminReactivateCamper(
  id: string,
): Promise<AdminGetCamperResponse> {
  if (isAdminMock()) return mockAdminApi.reactivateCamper(id);
  return requestAdminJson<AdminGetCamperResponse>(
    `/api/admin/campers/${encodeURIComponent(id)}/reactivate`,
    {
      method: "POST",
    },
  );
}

export async function adminResetOnboarding(
  id: string,
): Promise<AdminGetCamperResponse> {
  if (isAdminMock()) return mockAdminApi.resetOnboarding(id);
  return requestAdminJson<AdminGetCamperResponse>(
    `/api/admin/campers/${encodeURIComponent(id)}/reset-onboarding`,
    {
      method: "POST",
    },
  );
}

/**
 * Uploads raw UTF-8 CSV for validation and preview.
 * Per docs/api/admin.md, HTTP 201 indicates a valid preview and HTTP 422 returns
 * the persisted batch summary + row errors (returned cleanly here so the CSV
 * wizard can display the full error table without losing `batchId` or counts).
 */
export async function adminImportPreview(
  csvText: string,
  options: AdminImportPreviewOptions,
): Promise<AdminImportPreviewResponse> {
  if (isAdminMock()) return mockAdminApi.importPreview(csvText, options);

  const qs = buildQueryString([
    ["fileName", options.fileName.trim()],
    ["updateExisting", options.updateExisting === true ? "true" : "false"],
  ]);

  let res: Response;
  try {
    res = await fetch(resolveAdminApiUrl(`/api/admin/campers/import/preview${qs}`), {
      method: "POST",
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
      },
      body: csvText,
      credentials: "include",
      cache: "no-store",
    });
  } catch (error) {
    throw new AdminApiError(
      "NETWORK_ERROR",
      0,
      error instanceof Error ? error.message : "Network request failed",
    );
  }

  const parsed = await parseJsonSafe(res);

  if (
    res.status === 422 &&
    parsed &&
    typeof parsed === "object" &&
    "batchId" in parsed &&
    "summary" in parsed
  ) {
    const preview = parsed as AdminImportPreviewResponse;
    return {
      batchId: preview.batchId,
      status: preview.status,
      summary: preview.summary,
    };
  }

  if (!res.ok) {
    throw buildAdminApiError(res.status, res.statusText, parsed);
  }
  return parsed as AdminImportPreviewResponse;
}

export async function adminGetImportBatch(
  batchId: string,
): Promise<AdminImportBatchDetail> {
  if (isAdminMock()) return mockAdminApi.getImportBatch(batchId);
  return requestAdminJson<AdminImportBatchDetail>(
    `/api/admin/campers/import/${encodeURIComponent(batchId)}`,
  );
}

export async function adminImportCommit(
  batchId: string,
): Promise<AdminImportCommitResponse> {
  if (isAdminMock()) return mockAdminApi.importCommit(batchId);
  return requestAdminJson<AdminImportCommitResponse>(
    `/api/admin/campers/import/${encodeURIComponent(batchId)}/commit`,
    {
      method: "POST",
    },
  );
}

/* -------------------------------------------------------------------------- */
/*  Houses API                                                                */
/* -------------------------------------------------------------------------- */

export async function adminListHouses(): Promise<AdminListHousesResponse> {
  if (isAdminMock()) return mockAdminApi.listHouses();
  return requestAdminJson<AdminListHousesResponse>("/api/admin/houses");
}

export async function adminGetHouse(
  id: string,
  params: AdminGetHouseParams = {},
): Promise<AdminGetHouseResponse> {
  if (isAdminMock()) return mockAdminApi.getHouse(id, params);
  const qs = buildQueryString([
    ["limit", params.limit],
    ["cursor", params.cursor],
  ]);
  return requestAdminJson<AdminGetHouseResponse>(
    `/api/admin/houses/${encodeURIComponent(id)}${qs}`,
  );
}

export async function adminUpdateHouse(
  id: string,
  body: AdminUpdateHouseRequest,
): Promise<AdminUpdateHouseResponse> {
  if (isAdminMock()) return mockAdminApi.updateHouse(id, body);
  return requestAdminJson<AdminUpdateHouseResponse>(
    `/api/admin/houses/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
  );
}

/* -------------------------------------------------------------------------- */
/*  Dashboard Summary & Audit Log API                                         */
/* -------------------------------------------------------------------------- */

export async function adminGetSummary(): Promise<AdminDashboardSummary> {
  if (isAdminMock()) return mockAdminApi.getSummary();
  return requestAdminJson<AdminDashboardSummary>("/api/admin/dashboard/summary");
}

export async function adminListAudit(
  params: AdminListAuditParams = {},
): Promise<AdminListAuditResponse> {
  if (isAdminMock()) return mockAdminApi.listAudit(params);
  const qs = buildQueryString([
    ["adminId", params.adminId],
    ["action", params.action],
    ["entityType", params.entityType],
    ["entityId", params.entityId],
    ["from", params.from],
    ["to", params.to],
    ["limit", params.limit],
    ["cursor", params.cursor],
  ]);
  return requestAdminJson<AdminListAuditResponse>(`/api/admin/audit${qs}`);
}

/* -------------------------------------------------------------------------- */
/*  Admin Accounts API                                                        */
/* -------------------------------------------------------------------------- */

export async function adminListAdmins(): Promise<AdminListAdminsResponse> {
  if (isAdminMock()) return mockAdminApi.listAdmins();
  return requestAdminJson<AdminListAdminsResponse>("/api/admin/admins");
}

export async function adminCreateAdmin(
  body: AdminCreateAdminRequest,
): Promise<AdminAccountMutationResponse> {
  if (isAdminMock()) return mockAdminApi.createAdmin(body);
  return requestAdminJson<AdminAccountMutationResponse>("/api/admin/admins", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function adminUpdateAdminRole(
  id: string,
  body: AdminUpdateAdminRoleRequest,
): Promise<AdminAccountMutationResponse> {
  if (isAdminMock()) return mockAdminApi.updateAdminRole(id, body);
  return requestAdminJson<AdminAccountMutationResponse>(
    `/api/admin/admins/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(body),
    },
  );
}
