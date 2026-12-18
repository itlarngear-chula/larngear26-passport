import { isWordleMock, mockWordleApi } from "@/mocks/wordle/mock";
import {
  isKnownWordleBonusState,
  isKnownWordleDayState,
  WordleApiError,
  type AdminUpdateWordleWordRequest,
  type AdminUpdateWordleWordResponse,
  type AdminWordleSummaryResponse,
  type AdminWordleWordListResponse,
  type SubmitWordleAnswerRequest,
  type SubmitWordleAnswerResponse,
  type SubmitWordleBonusGuessRequest,
  type SubmitWordleBonusGuessResponse,
  type WordleErrorCode,
  type WordleStatusResponse,
} from "@/types/wordle";

interface RawErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
  };
}

const KNOWN_ERROR_CODES = new Set<WordleErrorCode>([
  "NOT_OPEN_YET",
  "ALREADY_ANSWERED",
  "CLOSED",
  "BONUS_LOCKED",
  "INVALID_LENGTH",
  "WORD_ALREADY_ANSWERED",
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "SESSION_EXPIRED",
  "NOT_FOUND",
  "CONFLICT",
  "RATE_LIMITED",
  "PAYLOAD_TOO_LARGE",
  "INTERNAL_ERROR",
]);

function normalizeDetails(
  raw: Record<string, unknown> | undefined,
): Record<string, string> | undefined {
  if (!raw || typeof raw !== "object") return undefined;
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

function mapStatusToErrorCode(status: number): WordleErrorCode {
  if (status === 400) return "VALIDATION_ERROR";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 413) return "PAYLOAD_TOO_LARGE";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "INTERNAL_ERROR";
  return "UNKNOWN_ERROR";
}

function parseRetryAfterHeader(header: string | null): number | undefined {
  if (!header) return undefined;
  const parsed = Number.parseInt(header, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

export function resolveWordleApiUrl(path: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  return `${baseUrl}${path}`;
}

function buildApiError(
  status: number,
  statusText: string,
  parsed: unknown,
  retryAfterHeader: string | null,
): WordleApiError {
  const body = (parsed ?? {}) as RawErrorBody;
  const rawCode = body.error?.code;
  const code: WordleErrorCode =
    typeof rawCode === "string" &&
    KNOWN_ERROR_CODES.has(rawCode as WordleErrorCode)
      ? (rawCode as WordleErrorCode)
      : mapStatusToErrorCode(status);

  return new WordleApiError(
    code,
    status,
    body.error?.message ?? statusText,
    normalizeDetails(body.error?.details),
    parseRetryAfterHeader(retryAfterHeader),
  );
}

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(resolveWordleApiUrl(path), {
      ...init,
      credentials: "include",
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch (error) {
    throw new WordleApiError(
      "NETWORK_ERROR",
      null,
      error instanceof Error ? error.message : "Network error",
    );
  }

  let parsed: unknown = null;
  let parseFailed = false;
  if (response.status !== 204) {
    try {
      parsed = await response.json();
    } catch {
      parsed = null;
      parseFailed = true;
    }
  }

  if (!response.ok) {
    throw buildApiError(
      response.status,
      response.statusText,
      parsed,
      response.headers.get("retry-after"),
    );
  }

  if (response.status !== 204 && parseFailed) {
    throw new WordleApiError(
      "UNKNOWN_ERROR",
      response.status,
      "Invalid JSON response",
    );
  }

  return parsed as T;
}

function sanitizeStatusResponse(
  raw: WordleStatusResponse,
): WordleStatusResponse {
  return {
    ...raw,
    days: (raw.days ?? []).map((day) => ({
      ...day,
      state: isKnownWordleDayState(day.state) ? day.state : "unknown",
    })),
    bonus: {
      ...raw.bonus,
      state: isKnownWordleBonusState(raw.bonus?.state)
        ? raw.bonus.state
        : "unknown",
      guesses: raw.bonus?.guesses ?? [],
    },
  };
}

export async function getWordleStatus(): Promise<WordleStatusResponse> {
  if (isWordleMock()) {
    return mockWordleApi.getWordleStatus();
  }
  const raw = await requestJson<WordleStatusResponse>("/api/wordle/status", {
    method: "GET",
  });
  return sanitizeStatusResponse(raw);
}

export async function submitWordleAnswer(
  input: SubmitWordleAnswerRequest,
): Promise<SubmitWordleAnswerResponse> {
  if (isWordleMock()) {
    return mockWordleApi.submitWordleAnswer(input);
  }
  return requestJson<SubmitWordleAnswerResponse>("/api/wordle/answer", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitWordleBonusGuess(
  input: SubmitWordleBonusGuessRequest,
): Promise<SubmitWordleBonusGuessResponse> {
  if (isWordleMock()) {
    return mockWordleApi.submitWordleBonusGuess(input);
  }
  return requestJson<SubmitWordleBonusGuessResponse>("/api/wordle/bonus", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function adminListWordleWords(): Promise<AdminWordleWordListResponse> {
  if (isWordleMock()) {
    return mockWordleApi.adminListWordleWords();
  }
  return requestJson<AdminWordleWordListResponse>("/api/admin/wordle/words", {
    method: "GET",
  });
}

export async function adminUpdateWordleWord(
  wordId: string,
  patch: AdminUpdateWordleWordRequest,
): Promise<AdminUpdateWordleWordResponse> {
  if (isWordleMock()) {
    return mockWordleApi.adminUpdateWordleWord(wordId, patch);
  }
  return requestJson<AdminUpdateWordleWordResponse>(
    `/api/admin/wordle/words/${encodeURIComponent(wordId)}`,
    {
      method: "PUT",
      body: JSON.stringify(patch),
    },
  );
}

export async function adminGetWordleSummary(): Promise<AdminWordleSummaryResponse> {
  if (isWordleMock()) {
    return mockWordleApi.adminGetWordleSummary();
  }
  return requestJson<AdminWordleSummaryResponse>("/api/admin/wordle/summary", {
    method: "GET",
  });
}
