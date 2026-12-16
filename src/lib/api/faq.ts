import { isFaqMock, mockFaqApi } from "@/mocks/faq/mock";
import {
  FaqApiError,
  type AdminCreateCategoryRequest,
  type AdminCreateFaqRequest,
  type AdminFaqCategory,
  type AdminFaqItem,
  type AdminFaqListQuery,
  type AdminFaqListResponse,
  type AdminReorderRequest,
  type AdminRestoreFaqRequest,
  type AdminUpdateCategoryRequest,
  type AdminUpdateFaqRequest,
  type CamperFaqResponse,
  type FaqErrorCode,
} from "@/types/faq";

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
}

const KNOWN_ERROR_CODES = new Set<FaqErrorCode>([
  "VALIDATION_ERROR",
  "CATEGORY_NOT_EMPTY",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "SESSION_EXPIRED",
  "NOT_FOUND",
  "CONFLICT",
  "PAYLOAD_TOO_LARGE",
  "INTERNAL_ERROR",
]);

function normalizeDetails(
  raw: Record<string, unknown> | undefined,
): Record<string, string> | undefined {
  if (!raw) return undefined;
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") {
      result[key] = value;
    } else if (Array.isArray(value) && typeof value[0] === "string") {
      result[key] = value[0];
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

function mapStatusToCode(status: number): FaqErrorCode {
  if (status === 400) return "VALIDATION_ERROR";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 413) return "PAYLOAD_TOO_LARGE";
  if (status >= 500) return "INTERNAL_ERROR";
  return "UNKNOWN_ERROR";
}

export function resolveFaqApiUrl(path: string): string {
  const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
  return `${baseUrl}${path}`;
}

async function requestJson<T>(
  input: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(resolveFaqApiUrl(input), {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    throw new FaqApiError(
      "NETWORK_ERROR",
      null,
      error instanceof Error ? error.message : "Network error",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const body = (parsed ?? {}) as ApiErrorBody;
    const rawCode = body.error?.code;
    const code: FaqErrorCode =
      typeof rawCode === "string" &&
      KNOWN_ERROR_CODES.has(rawCode as FaqErrorCode)
        ? (rawCode as FaqErrorCode)
        : mapStatusToCode(response.status);
    throw new FaqApiError(
      code,
      response.status,
      body.error?.message ?? response.statusText,
      normalizeDetails(body.error?.details),
    );
  }

  return parsed as T;
}

/** `GET /api/faq` */
export async function getFaqs(q?: string): Promise<CamperFaqResponse> {
  if (isFaqMock) return mockFaqApi.getFaqs(q);
  const params = new URLSearchParams();
  if (q && q.trim().length > 0) {
    params.set("q", q.trim());
  }
  const qs = params.toString();
  return requestJson<CamperFaqResponse>(qs ? `/api/faq?${qs}` : "/api/faq");
}

/** `GET /api/admin/faq` */
export async function adminListFaqs(
  query: AdminFaqListQuery = {},
): Promise<AdminFaqListResponse> {
  if (isFaqMock) return mockFaqApi.adminListFaqs(query);
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.status) params.set("status", query.status);
  if (query.keyword?.trim()) params.set("keyword", query.keyword.trim());
  if (query.includeDeleted) params.set("includeDeleted", "true");
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.cursor) params.set("cursor", query.cursor);
  const qs = params.toString();
  return requestJson<AdminFaqListResponse>(
    qs ? `/api/admin/faq?${qs}` : "/api/admin/faq",
  );
}

/** `POST /api/admin/faq` */
export async function adminCreateFaq(
  payload: AdminCreateFaqRequest,
): Promise<AdminFaqItem> {
  if (isFaqMock) return mockFaqApi.adminCreateFaq(payload);
  const data = await requestJson<{ faq: AdminFaqItem }>("/api/admin/faq", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return data.faq;
}

/** `PATCH /api/admin/faq/:id` */
export async function adminUpdateFaq(
  id: string,
  payload: AdminUpdateFaqRequest,
): Promise<AdminFaqItem> {
  if (isFaqMock) return mockFaqApi.adminUpdateFaq(id, payload);
  const data = await requestJson<{ faq: AdminFaqItem }>(
    `/api/admin/faq/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return data.faq;
}

/** `DELETE /api/admin/faq/:id` */
export async function adminDeleteFaq(id: string): Promise<void> {
  if (isFaqMock) return mockFaqApi.adminDeleteFaq(id);
  await requestJson<void>(`/api/admin/faq/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/** `POST /api/admin/faq/:id/restore` */
export async function adminRestoreFaq(
  id: string,
  payload?: AdminRestoreFaqRequest,
): Promise<AdminFaqItem> {
  if (isFaqMock) return mockFaqApi.adminRestoreFaq(id, payload);
  const data = await requestJson<{ faq: AdminFaqItem }>(
    `/api/admin/faq/${encodeURIComponent(id)}/restore`,
    {
      method: "POST",
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    },
  );
  return data.faq;
}

/** `GET /api/admin/faq/categories` */
export async function adminListCategories(
  includeDeleted = false,
): Promise<Array<AdminFaqCategory>> {
  if (isFaqMock) return mockFaqApi.adminListCategories(includeDeleted);
  const path = includeDeleted
    ? "/api/admin/faq/categories?includeDeleted=true"
    : "/api/admin/faq/categories";
  const data = await requestJson<{ categories: Array<AdminFaqCategory> }>(path);
  return data.categories;
}

/** `POST /api/admin/faq/categories` */
export async function adminCreateCategory(
  payload: AdminCreateCategoryRequest,
): Promise<AdminFaqCategory> {
  if (isFaqMock) return mockFaqApi.adminCreateCategory(payload);
  const data = await requestJson<{ category: AdminFaqCategory }>(
    "/api/admin/faq/categories",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  return data.category;
}

/** `PATCH /api/admin/faq/categories/:id` */
export async function adminUpdateCategory(
  id: string,
  payload: AdminUpdateCategoryRequest,
): Promise<AdminFaqCategory> {
  if (isFaqMock) return mockFaqApi.adminUpdateCategory(id, payload);
  const data = await requestJson<{ category: AdminFaqCategory }>(
    `/api/admin/faq/categories/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
  return data.category;
}

/** `DELETE /api/admin/faq/categories/:id` */
export async function adminDeleteCategory(id: string): Promise<void> {
  if (isFaqMock) return mockFaqApi.adminDeleteCategory(id);
  await requestJson<void>(
    `/api/admin/faq/categories/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
    },
  );
}

/** `PUT /api/admin/faq/order` */
export async function adminReorder(
  payload: AdminReorderRequest,
): Promise<void> {
  if (isFaqMock) return mockFaqApi.adminReorder(payload);
  await requestJson<void>("/api/admin/faq/order", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}
