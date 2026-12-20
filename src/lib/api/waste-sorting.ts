import { wasteSortingMock } from "@/mocks/waste-sorting/mock";
import type {
  PlaysResponse,
  StartAttemptRequest,
  StartAttemptResponse,
} from "@/types/waste-sorting";
import { apiRequest } from "./request";

const ATTEMPTS_PATH = "/api/games/waste-sorting/attempts";

/**
 * Without this, a bad connection would leave the start screen loading or the
 * countdown stuck on 1.
 */
const TIMEOUT_MS = 5000;

const realWasteSortingApi = {
  /** How many plays the camper has left today. */
  getPlays(): Promise<PlaysResponse> {
    return apiRequest<PlaysResponse>(ATTEMPTS_PATH, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  },

  /**
   * Uses one play and starts the 30 seconds on the server at once. Throws
   * ATTEMPT_LIMIT_REACHED or WASTE_SORTING_CLOSED, or NETWORK_ERROR when there
   * is no answer in time.
   */
  startAttempt(body: StartAttemptRequest): Promise<StartAttemptResponse> {
    return apiRequest<StartAttemptResponse>(ATTEMPTS_PATH, {
      method: "POST",
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  },
};

/** Typed client for the Waste Sorting API. Uses the mock when its flag is set. */
export const wasteSortingApi: typeof realWasteSortingApi =
  wasteSortingMock ?? realWasteSortingApi;
