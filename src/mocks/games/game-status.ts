export type GameAvailability = "open" | "closed";
export type GameId = "wasteSorting" | "wordle";
export type GamesMockPreset =
  | "both-open"
  | "both-closed"
  | "waste-closed"
  | "wordle-closed"
  | "status-error";

const GAME_STATUS_FIXTURES: Record<
  Exclude<GamesMockPreset, "status-error">,
  { wasteSorting: GameAvailability; wordle: GameAvailability }
> = {
  "both-open": { wasteSorting: "open", wordle: "open" },
  "both-closed": { wasteSorting: "closed", wordle: "closed" },
  "waste-closed": { wasteSorting: "closed", wordle: "open" },
  "wordle-closed": { wasteSorting: "open", wordle: "closed" },
};

const MOCK_PRESETS = new Set<GamesMockPreset>([
  "both-open",
  "both-closed",
  "waste-closed",
  "wordle-closed",
  "status-error",
]);

export function getGamesMockPreset(
  nodeEnv: string = process.env.NODE_ENV,
): GamesMockPreset | null {
  if (nodeEnv === "production") return null;
  const raw = process.env.NEXT_PUBLIC_GAMES_MOCK?.trim().toLowerCase();
  return raw && MOCK_PRESETS.has(raw as GamesMockPreset)
    ? (raw as GamesMockPreset)
    : null;
}

export function getMockGameAvailability(game: GameId): GameAvailability | null {
  const preset = getGamesMockPreset();
  if (!preset) return null;
  if (preset === "status-error") {
    throw new Error("Mock game status service unavailable");
  }
  return GAME_STATUS_FIXTURES[preset][game];
}
