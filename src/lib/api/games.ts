import { getMockGameAvailability } from "@/mocks/games/game-status";
import { getWordleStatus } from "@/lib/api/wordle";
<<<<<<< HEAD
import { apiRequest } from "@/lib/api/request";
=======
>>>>>>> 1bc137775c0a5375a0189e6916d1642ca3a6a27f
import type { GameAvailability } from "@/mocks/games/game-status";

interface WasteSortingAttemptsStatus {
  closed?: boolean;
  isOpen?: boolean;
  status?: string;
}

export async function getWasteSortingAvailability(): Promise<GameAvailability> {
  const mockStatus = getMockGameAvailability("wasteSorting");
  if (mockStatus) return mockStatus;

  const payload = await apiRequest<WasteSortingAttemptsStatus>(
    "/api/games/waste-sorting/attempts",
    { method: "GET", cache: "no-store" },
  );
  return payload.isOpen === true ? "open" : "closed";
}

export async function getWordleAvailability(): Promise<GameAvailability> {
  const mockStatus = getMockGameAvailability("wordle");
  if (mockStatus) return mockStatus;

  const status = await getWordleStatus();
  return status.days.length > 0 &&
    status.days.every((day) => day.state === "closed") &&
    status.bonus.state !== "unlocked"
    ? "closed"
    : "open";
}
