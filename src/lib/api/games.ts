import { getMockGameAvailability } from "@/mocks/games/game-status";
import { getWordleStatus } from "@/lib/api/wordle";
import type { GameAvailability } from "@/mocks/games/game-status";

interface WasteSortingAttemptsStatus {
  closed?: boolean;
  isOpen?: boolean;
  status?: string;
}

export async function getWasteSortingAvailability(): Promise<GameAvailability> {
  const mockStatus = getMockGameAvailability("wasteSorting");
  if (mockStatus) return mockStatus;

  const response = await fetch("/api/games/waste-sorting/attempts", {
    credentials: "include",
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Waste Sorting status request failed (${response.status})`);
  }

  const payload = (await response.json()) as WasteSortingAttemptsStatus;
  return payload.closed === true ||
    payload.isOpen === false ||
    payload.status === "closed"
    ? "closed"
    : "open";
}

export async function getWordleAvailability(): Promise<GameAvailability> {
  const mockStatus = getMockGameAvailability("wordle");
  if (mockStatus) return mockStatus;

  const status = await getWordleStatus();
  const dayThree = status.days.find((day) => day.day === 3);
  return dayThree?.state === "closed" ? "closed" : "open";
}
