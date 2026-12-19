/** Wire types for /api/games/waste-sorting. See docs/api/waste-sorting-results.md. */

/** GET /api/games/waste-sorting/attempts */
export type PlaysResponse = {
  attemptsUsed: number;
  /** Plays left today (Asia/Bangkok). */
  remainingAttempts: number;
  /**
   * True after the game closes on Day 3. Planned in IT-200 but not sent by the
   * API yet; until then only starting a round tells that the game is closed.
   */
  closed?: boolean;
};

/** POST /api/games/waste-sorting/attempts body. */
export type StartAttemptRequest = {
  /** A UUID. Sending the same one again returns the same attempt. */
  startRequestId: string;
};

export type StartAttemptResponse = {
  attemptId: string;
  /** 1-3, or null for an attempt that started before midnight. */
  attemptNumber: number | null;
  remainingAttempts: number;
  startedAt: string;
  endsAt: string;
  /** Time left in the round when the server answered. 0 = already over. */
  remainingMs: number;
};
