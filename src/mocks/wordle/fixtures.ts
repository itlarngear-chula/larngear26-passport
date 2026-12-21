import {
  deriveWordlePattern,
  getPatternTotalLength,
  type AdminWordleSummaryResponse,
  type AdminWordleWordItem,
  type WordleDayStatus,
  type WordleEvaluatedGuess,
  type WordleLetterResult,
  type WordleStatusResponse,
} from "@/types/wordle";

/**
 * Standard Wordle two-pass letter evaluator (exact matches first, then
 * remaining unmatched letters for `present` so duplicate letters are scored accurately).
 */
export function evaluateWordleGuess(
  rawGuess: string,
  rawAnswer: string,
): Array<WordleLetterResult> {
  const guess = rawGuess.toUpperCase().replace(/[^A-Z]/g, "");
  const answer = rawAnswer.toUpperCase().replace(/[^A-Z]/g, "");
  const feedback: Array<WordleLetterResult> = Array.from(
    { length: guess.length },
    () => "absent",
  );
  const remainingCounts = new Map<string, number>();

  for (let i = 0; i < answer.length; i += 1) {
    const ch = answer[i];
    if (guess[i] === ch) {
      feedback[i] = "correct";
    } else {
      remainingCounts.set(ch, (remainingCounts.get(ch) ?? 0) + 1);
    }
  }

  for (let i = 0; i < guess.length; i += 1) {
    if (feedback[i] === "correct") continue;
    const ch = guess[i];
    const available = remainingCounts.get(ch) ?? 0;
    if (available > 0) {
      feedback[i] = "present";
      remainingCounts.set(ch, available - 1);
    }
  }

  return feedback;
}

function makeEvaluatedGuess(
  guess: string,
  answer: string,
  submittedAt: string,
): WordleEvaluatedGuess {
  const normalizedGuess = guess.toUpperCase().replace(/[^A-Z]/g, "");
  const feedback = evaluateWordleGuess(normalizedGuess, answer);
  const isCorrect =
    feedback.length > 0 && feedback.every((state) => state === "correct");
  return {
    guess: normalizedGuess,
    feedback,
    isCorrect,
    submittedAt,
  };
}

/** Starting words per IT-208 (editable by Admin). */
export const MOCK_ADMIN_WORDLE_WORDS: ReadonlyArray<AdminWordleWordItem> = [
  {
    id: "wordle-word-day1",
    slot: "day1",
    day: 1,
    isBonus: false,
    answer: "ADMISSION",
    pattern: deriveWordlePattern("ADMISSION"),
    totalLength: 9,
    hint: "ก้าวแรกของการเข้ามาเป็นนิสิตคณะวิศวกรรมศาสตร์",
    opensAt: "2026-12-19T18:00:00+07:00",
    closesAt: "2026-12-19T23:59:00+07:00",
    answeredCount: 248,
    correctCount: 196,
    updatedAt: "2026-12-18T12:00:00.000Z",
    updatedBy: "admin-1",
    isPublished: true,
  },
  {
    id: "wordle-word-day2",
    slot: "day2",
    day: 2,
    isBonus: false,
    answer: "SIXSEVEN",
    pattern: deriveWordlePattern("SIXSEVEN"),
    totalLength: 8,
    hint: "เลขคู่หูสุดฮิตที่เจอบ่อยในค่ายปีนี้",
    opensAt: "2026-12-20T18:00:00+07:00",
    closesAt: "2026-12-20T23:59:00+07:00",
    answeredCount: 215,
    correctCount: 152,
    updatedAt: "2026-12-18T12:00:00.000Z",
    updatedBy: "admin-1",
    isPublished: true,
  },
  {
    id: "wordle-word-day3",
    slot: "day3",
    day: 3,
    isBonus: false,
    answer: "NIAOKAI",
    pattern: deriveWordlePattern("NIAOKAI"),
    totalLength: 7,
    hint: "เมนูคู่บุญเด็กค่ายที่กินเมื่อไหร่ก็อร่อย (ทับศัพท์)",
    opensAt: "2026-12-21T18:00:00+07:00",
    closesAt: "2026-12-21T23:59:00+07:00",
    answeredCount: 0,
    correctCount: 0,
    updatedAt: "2026-12-18T12:00:00.000Z",
    updatedBy: "admin-1",
    isPublished: false,
  },
  {
    id: "wordle-word-day4",
    slot: "day4",
    day: 4,
    isBonus: false,
    answer: "SEE YOU AT CU",
    pattern: deriveWordlePattern("SEE YOU AT CU"),
    totalLength: 10,
    hint: "คำสัญญาสุดท้ายก่อนแยกย้ายกลับบ้าน (4 คำ)",
    opensAt: "2026-12-22T18:00:00+07:00",
    closesAt: "2026-12-22T23:59:00+07:00",
    answeredCount: 0,
    correctCount: 0,
    updatedAt: "2026-12-18T12:00:00.000Z",
    updatedBy: "admin-1",
    isPublished: true,
  },
  {
    id: "wordle-word-bonus",
    slot: "bonus",
    day: null,
    isBonus: true,
    answer: "ITIM SKIBIDI",
    pattern: deriveWordlePattern("ITIM SKIBIDI"),
    totalLength: 11,
    hint: "ของหวานสุดไวรัลในตำนานลานเกียร์ (2 คำ)",
    opensAt: null,
    closesAt: null,
    answeredCount: 42,
    correctCount: 38,
    updatedAt: "2026-12-18T12:00:00.000Z",
    updatedBy: "admin-1",
    isPublished: true,
  },
];

function makeDayStatus(
  word: AdminWordleWordItem,
  state: WordleDayStatus["state"],
  submission: WordleEvaluatedGuess | null,
): WordleDayStatus {
  const day = word.day ?? 1;
  return {
    day,
    state,
    pattern: [...word.pattern],
    totalLength: word.totalLength,
    hint: state === "locked" ? null : word.hint,
    opensAt: word.opensAt ?? "2026-12-19T18:00:00+07:00",
    closesAt: word.closesAt ?? "2026-12-19T23:59:00+07:00",
    awardsGear: day === 1 || day === 2,
    submission,
  };
}

const [W1, W2, W3, W4, WBONUS] = MOCK_ADMIN_WORDLE_WORDS;

/** Preset 1: All days locked (before Day 1 18:00). */
export const MOCK_WORDLE_STATUS_LOCKED: WordleStatusResponse = {
  serverNow: "2026-12-19T15:00:00+07:00",
  currentDay: null,
  days: [
    makeDayStatus(W1, "locked", null),
    makeDayStatus(W2, "locked", null),
    makeDayStatus(W3, "locked", null),
    makeDayStatus(W4, "locked", null),
  ],
  bonus: {
    state: "locked",
    pattern: [...WBONUS.pattern],
    totalLength: WBONUS.totalLength,
    hint: null,
    guesses: [],
    solvedAt: null,
  },
};

/** Preset 2: Default mid-camp state (Day 1 correct, Day 2 wrong, Day 3 open, Day 4 locked). */
export const MOCK_WORDLE_STATUS_OPEN: WordleStatusResponse = {
  serverNow: "2026-12-21T19:15:00+07:00",
  currentDay: 3,
  days: [
    makeDayStatus(
      W1,
      "answered",
      makeEvaluatedGuess("ADMISSION", W1.answer, "2026-12-19T18:42:00+07:00"),
    ),
    makeDayStatus(
      W2,
      "answered",
      makeEvaluatedGuess("SEVENSIX", W2.answer, "2026-12-20T19:05:00+07:00"),
    ),
    makeDayStatus(W3, "open", null),
    makeDayStatus(W4, "locked", null),
  ],
  bonus: {
    state: "locked",
    pattern: [...WBONUS.pattern],
    totalLength: WBONUS.totalLength,
    hint: null,
    guesses: [],
    solvedAt: null,
  },
};

/** Preset 3: Day 1 missed & closed, Day 2 open, Day 3-4 locked. */
export const MOCK_WORDLE_STATUS_CLOSED: WordleStatusResponse = {
  serverNow: "2026-12-20T18:30:00+07:00",
  currentDay: 2,
  days: [
    makeDayStatus(W1, "closed", null),
    makeDayStatus(W2, "open", null),
    makeDayStatus(W3, "locked", null),
    makeDayStatus(W4, "locked", null),
  ],
  bonus: {
    state: "locked",
    pattern: [...WBONUS.pattern],
    totalLength: WBONUS.totalLength,
    hint: null,
    guesses: [],
    solvedAt: null,
  },
};

/** Preset 4: Day 4 answered correctly -> Bonus unlocked with 1 prior guess. */
export const MOCK_WORDLE_STATUS_BONUS_UNLOCKED: WordleStatusResponse = {
  serverNow: "2026-12-22T20:10:00+07:00",
  currentDay: 4,
  days: [
    makeDayStatus(
      W1,
      "answered",
      makeEvaluatedGuess("ADMISSION", W1.answer, "2026-12-19T18:42:00+07:00"),
    ),
    makeDayStatus(
      W2,
      "answered",
      makeEvaluatedGuess("SIXSEVEN", W2.answer, "2026-12-20T18:20:00+07:00"),
    ),
    makeDayStatus(
      W3,
      "answered",
      makeEvaluatedGuess("NIAOKAI", W3.answer, "2026-12-21T19:01:00+07:00"),
    ),
    makeDayStatus(
      W4,
      "answered",
      makeEvaluatedGuess("SEEYOUATCU", W4.answer, "2026-12-22T18:15:00+07:00"),
    ),
  ],
  bonus: {
    state: "unlocked",
    pattern: [...WBONUS.pattern],
    totalLength: WBONUS.totalLength,
    hint: WBONUS.hint,
    guesses: [
      makeEvaluatedGuess(
        "ITIMCHULAII",
        WBONUS.answer,
        "2026-12-22T18:22:00+07:00",
      ),
    ],
    solvedAt: null,
  },
};

/** Preset 5: Bonus solved. */
export const MOCK_WORDLE_STATUS_BONUS_SOLVED: WordleStatusResponse = {
  ...MOCK_WORDLE_STATUS_BONUS_UNLOCKED,
  bonus: {
    state: "solved",
    pattern: [...WBONUS.pattern],
    totalLength: WBONUS.totalLength,
    hint: WBONUS.hint,
    guesses: [
      makeEvaluatedGuess(
        "ITIMCHULAII",
        WBONUS.answer,
        "2026-12-22T18:22:00+07:00",
      ),
      makeEvaluatedGuess(
        "ITIMSKIBIDI",
        WBONUS.answer,
        "2026-12-22T18:24:00+07:00",
      ),
    ],
    solvedAt: "2026-12-22T18:24:00+07:00",
  },
};

const LONG_32_BONUS_ANSWER = "LARNGEAR PASSPORT ENGINEER CAMPFOUR";
const LONG_32_BONUS_PATTERN = deriveWordlePattern(LONG_32_BONUS_ANSWER);
const SHORT_5_ANSWER = "GEARS";
const SHORT_5_PATTERN = deriveWordlePattern(SHORT_5_ANSWER);

/**
 * Preset 6: Edge-case word lengths (5-letter daily + 32-letter multi-word bonus)
 * for layout and wrapping tests in FE-02 / FE-03.
 */
export const MOCK_WORDLE_STATUS_LONG_32: WordleStatusResponse = {
  serverNow: "2026-12-22T20:15:00+07:00",
  currentDay: 4,
  days: [
    {
      day: 1,
      state: "open",
      pattern: [...SHORT_5_PATTERN],
      totalLength: getPatternTotalLength(SHORT_5_PATTERN),
      hint: "คำทดสอบความยาว 5 ตัวอักษร",
      opensAt: "2026-12-19T18:00:00+07:00",
      closesAt: "2026-12-19T23:59:00+07:00",
      awardsGear: true,
      submission: null,
    },
    makeDayStatus(
      W2,
      "answered",
      makeEvaluatedGuess("SIXSEVEN", W2.answer, "2026-12-20T18:20:00+07:00"),
    ),
    makeDayStatus(
      W3,
      "answered",
      makeEvaluatedGuess("NIAOKAI", W3.answer, "2026-12-21T19:01:00+07:00"),
    ),
    makeDayStatus(
      W4,
      "answered",
      makeEvaluatedGuess("SEEYOUATCU", W4.answer, "2026-12-22T18:15:00+07:00"),
    ),
  ],
  bonus: {
    state: "unlocked",
    pattern: [...LONG_32_BONUS_PATTERN],
    totalLength: getPatternTotalLength(LONG_32_BONUS_PATTERN),
    hint: "คำโบนัสทดสอบความยาวสูงสุด 32 ตัวอักษร (4 คำ)",
    guesses: [],
    solvedAt: null,
  },
};

export const MOCK_ADMIN_WORDLE_SUMMARY: AdminWordleSummaryResponse = {
  totalCampersAnswered: 248,
  totalBonusSolves: 38,
  houses: [
    {
      houseId: "house-1",
      houseName: "บาซิล",
      color: "#009440",
      memberCount: 40,
      days: [
        { day: 1, answeredCount: 35, correctCount: 29 },
        { day: 2, answeredCount: 31, correctCount: 24 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 7,
    },
    {
      houseId: "house-2",
      houseName: "บาซูก้า",
      color: "#FE2510",
      memberCount: 38,
      days: [
        { day: 1, answeredCount: 32, correctCount: 25 },
        { day: 2, answeredCount: 28, correctCount: 20 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 5,
    },
    {
      houseId: "house-3",
      houseName: "บาหมี่",
      color: "#FFCC33",
      memberCount: 39,
      days: [
        { day: 1, answeredCount: 31, correctCount: 26 },
        { day: 2, answeredCount: 27, correctCount: 18 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 6,
    },
    {
      houseId: "house-4",
      houseName: "บานาน่า",
      color: "#FFFF66",
      memberCount: 37,
      days: [
        { day: 1, answeredCount: 29, correctCount: 21 },
        { day: 2, answeredCount: 25, correctCount: 17 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 4,
    },
    {
      houseId: "house-5",
      houseName: "บาบิโลน",
      color: "#27548A",
      memberCount: 40,
      days: [
        { day: 1, answeredCount: 34, correctCount: 28 },
        { day: 2, answeredCount: 30, correctCount: 22 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 5,
    },
    {
      houseId: "house-6",
      houseName: "บาเทนเดอร์",
      color: "#B22222",
      memberCount: 36,
      days: [
        { day: 1, answeredCount: 28, correctCount: 22 },
        { day: 2, answeredCount: 24, correctCount: 16 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 3,
    },
    {
      houseId: "house-7",
      houseName: "บารูเก้",
      color: "#33CCFF",
      memberCount: 38,
      days: [
        { day: 1, answeredCount: 30, correctCount: 23 },
        { day: 2, answeredCount: 26, correctCount: 19 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 4,
    },
    {
      houseId: "house-8",
      houseName: "บาบูน",
      color: "#FCCDEB",
      memberCount: 39,
      days: [
        { day: 1, answeredCount: 29, correctCount: 22 },
        { day: 2, answeredCount: 24, correctCount: 16 },
        { day: 3, answeredCount: 0, correctCount: 0 },
        { day: 4, answeredCount: 0, correctCount: 0 },
      ],
      bonusSolves: 4,
    },
  ],
};
