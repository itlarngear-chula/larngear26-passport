import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { NextRequest } from "next/server";

const ADMIN_ID = "34034794-e8dc-4a76-b406-d80b0260a86d";
const CAMPER_ID = "9050719c-9aba-4624-a205-ce0f9a71cc13";
const WORD_ID = "6f9139f0-4dc5-448b-871c-a52414fda71f";
const BONUS_ID = "7acaa27f-89c4-4f45-812e-6ea03c6cf672";
const HOUSE_ID = "11111111-1111-4111-8111-111111111209";

let principal: "camper" | "staff" | "super_admin" | "none" = "staff";
let rpcCalls: Array<Record<string, unknown>> = [];
let rpcResult: unknown = null;
let publishResult: unknown = null;
let rpcNames: Array<string> = [];

const wordRow = (overrides: Record<string, unknown> = {}) => ({
  id: WORD_ID,
  kind: "daily",
  day: 1,
  answer: "ADMISSION",
  pattern: [9],
  hint: null,
  opens_at: "2026-12-22T11:00:00+00:00",
  closes_at: "2026-12-22T16:59:00+00:00",
  updated_at: "2026-12-19T00:00:00+00:00",
  updated_by: null,
  answered_count: 0,
  correct_count: 0,
  is_published: true,
  ...overrides,
});

const VIEW_WORDS = [
  wordRow({
    id: BONUS_ID,
    kind: "bonus",
    day: null,
    answer: "ITIMSKIBIDI",
    pattern: [4, 7],
    hint: "Two words",
    answered_count: 5,
    correct_count: 2,
  }),
  wordRow({ id: "w3", day: 3, answer: "NIAOKAI", pattern: [7] }),
  wordRow({ answered_count: 12, correct_count: 7, updated_by: ADMIN_ID }),
  wordRow({ id: "w2", day: 2, answer: "SIXSEVEN", pattern: [8] }),
];

const HOUSE_ROWS = [
  {
    house_id: HOUSE_ID,
    house_name: "Zeta",
    house_color: "#112233",
    members: 10,
    campers_answered: 9,
    days: [
      { day: 1, answered: 8, correct: 6 },
      { day: 2, answered: 0, correct: 0 },
      { day: 3, answered: 1, correct: 1 },
    ],
    bonus_solves: 1,
  },
  {
    house_id: "22222222-2222-4222-8222-222222222209",
    house_name: "Alpha",
    house_color: null,
    members: 0,
    campers_answered: 0,
    days: [1, 2, 3].map((day) => ({ day, answered: 0, correct: 0 })),
    bonus_solves: 0,
  },
];

mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: (table: string) => {
        if (table === "admin_wordle_words")
          return { select: async () => ({ data: VIEW_WORDS, error: null }) };
        if (table === "admin_wordle_house_summary")
          return { select: async () => ({ data: HOUSE_ROWS, error: null }) };
        assert.equal(table, "camper_login_sessions");
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () =>
                principal === "none"
                  ? { data: null, error: null }
                  : {
                      data: {
                        expires_at: new Date(Date.now() + 60_000).toISOString(),
                        camper:
                          principal === "camper"
                            ? {
                                id: CAMPER_ID,
                                lg_id: "LG-1",
                                first_name: null,
                                last_name: null,
                                nickname: null,
                                house_id: HOUSE_ID,
                                deactivated_at: null,
                              }
                            : null,
                        admin:
                          principal === "camper"
                            ? null
                            : { id: ADMIN_ID, role: principal },
                      },
                      error: null,
                    },
            }),
          }),
        };
      },
      rpc: async (name: string, args: Record<string, unknown>) => {
        rpcCalls.push(args);
        rpcNames.push(name);
        if (name === "admin_set_wordle_published")
          return { data: publishResult, error: null };
        assert.equal(name, "admin_update_wordle_word");
        return { data: rpcResult, error: null };
      },
    }),
  },
});
process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

const { GET: listWords } =
  await import("../src/app/api/admin/wordle/words/route.ts");
const { PUT: updateWord } =
  await import("../src/app/api/admin/wordle/words/[id]/route.ts");
const { GET: summary } =
  await import("../src/app/api/admin/wordle/summary/route.ts");
const { normalizeAdminAnswer, parseWordUpdate, displayAnswer } =
  await import("../src/lib/wordle/admin.ts");

const COOKIE = `lg_passport_session=${"a".repeat(43)}`;

function get(path: string) {
  return new NextRequest(`http://localhost${path}`, {
    headers: { cookie: COOKIE },
  });
}

function put(
  body: unknown,
  { id = WORD_ID, origin = "http://localhost" } = {},
) {
  return updateWord(
    new NextRequest(`http://localhost/api/admin/wordle/words/${id}`, {
      method: "PUT",
      headers: {
        cookie: COOKIE,
        origin,
        "content-type": "application/json",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
}

const VALID = {
  answer: "admission",
  hint: "  A way in  ",
  opensAt: "2026-12-22T18:00:00+07:00",
  closesAt: "2026-12-22T23:59:00+07:00",
};

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

test("answers normalize to A-Z letters and derive the pattern from spaces", () => {
  assert.deepEqual(normalizeAdminAnswer("  see you   AT cu "), {
    ok: true,
    answer: "SEEYOUATCU",
    pattern: [3, 3, 2, 2],
  });
  assert.deepEqual(normalizeAdminAnswer("Niaokai"), {
    ok: true,
    answer: "NIAOKAI",
    pattern: [7],
  });
  assert.equal(displayAnswer("SEEYOUATCU", [3, 3, 2, 2]), "SEE YOU AT CU");
});

test("answers with other characters or over the limits are rejected", () => {
  for (const raw of [
    "",
    "   ",
    "ABC1",
    "ABC-DEF",
    "ÉCOLE",
    "สวัสดี",
    "TAB\tSEP",
    "LINE\nBREAK",
    "AAAAAAAAAAA ".repeat(2) + "AAAAAAAAAAA",
    "A".repeat(12),
    "A B C D E F G H I",
    `${"AAAAAAAA ".repeat(4)}${" ".repeat(93)}`,
    42,
    null,
  ]) {
    assert.equal(normalizeAdminAnswer(raw).ok, false, JSON.stringify(raw));
  }
  // 32 letters in total and 11 per word, as the Admin panel allows.
  assert.equal(
    normalizeAdminAnswer("AAAAAAAAAAA AAAAAAAAAAA AAAAAAAAAA").ok,
    true,
  );
  assert.equal(normalizeAdminAnswer("A".repeat(11)).ok, true);
  assert.equal(normalizeAdminAnswer("A B C D E F G H").ok, true);
});

test("PUT body fields are optional, validated when sent, and nothing extra", () => {
  const ok = parseWordUpdate(VALID);
  assert.ok(ok.ok);
  assert.deepEqual(ok.value, {
    answer: "ADMISSION",
    pattern: [9],
    hint: "A way in",
    opensAt: "2026-12-22T11:00:00.000Z",
    closesAt: "2026-12-22T16:59:00.000Z",
    confirmAnsweredEdit: false,
    isPublished: null,
  });

  // Left out, or null times (the Admin panel's bonus save), keeps stored values.
  const keep = {
    answer: null,
    pattern: null,
    hint: null,
    opensAt: null,
    closesAt: null,
    confirmAnsweredEdit: false,
    isPublished: null,
  };
  assert.deepEqual(parseWordUpdate({}), { ok: true, value: keep });
  const bonus = parseWordUpdate({
    answer: "itim skibidi",
    hint: "Two words",
    opensAt: null,
    closesAt: null,
    confirmAnsweredEdit: true,
  });
  assert.ok(bonus.ok);
  assert.deepEqual(bonus.value, {
    ...keep,
    answer: "ITIMSKIBIDI",
    pattern: [4, 7],
    hint: "Two words",
    confirmAnsweredEdit: true,
  });

  const cases: Array<[Record<string, unknown>, string]> = [
    [{ ...VALID, closesAt: VALID.opensAt }, "closesAt"],
    [{ ...VALID, opensAt: "2026-12-22T18:00:00" }, "opensAt"],
    [{ ...VALID, opensAt: "tomorrow" }, "opensAt"],
    [{ ...VALID, hint: "   " }, "hint"],
    [{ ...VALID, hint: null }, "hint"],
    [{ ...VALID, hint: "ก".repeat(301) }, "hint"],
    [{ ...VALID, hint: 5 }, "hint"],
    [{ ...VALID, hint: "bad\u0000" }, "hint"],
    [{ ...VALID, answer: null }, "answer"],
    [{ ...VALID, confirmAnsweredEdit: "yes" }, "confirmAnsweredEdit"],
    [{ ...VALID, confirmRegrade: true }, "confirmRegrade"],
    [{ ...VALID, pattern: [9] }, "pattern"],
    [{ ...VALID, answer: "ADM1SSION" }, "answer"],
  ];
  for (const [body, field] of cases) {
    const result = parseWordUpdate(body);
    assert.ok(!result.ok, field);
    assert.equal(result.code, "VALIDATION_ERROR");
    assert.ok(result.details?.[field], `${field}: ${JSON.stringify(result)}`);
  }
  assert.ok(parseWordUpdate({ ...VALID, hint: "ก".repeat(300) }).ok);
});

// ---------------------------------------------------------------------------
// Access
// ---------------------------------------------------------------------------

test("campers get FORBIDDEN from every Admin Wordle route and nothing is written", async () => {
  principal = "camper";
  rpcCalls = [];
  for (const response of [
    await listWords(get("/api/admin/wordle/words")),
    await summary(get("/api/admin/wordle/summary")),
    await put(VALID),
  ]) {
    assert.equal(response.status, 403);
    assert.deepEqual(await response.json(), { error: { code: "FORBIDDEN" } });
  }
  assert.equal(rpcCalls.length, 0);

  principal = "none";
  assert.equal((await listWords(get("/api/admin/wordle/words"))).status, 401);
  principal = "staff";
});

test("a cross-origin PUT is refused before the database", async () => {
  principal = "staff";
  rpcCalls = [];
  const response = await put(VALID, { origin: "https://example.test" });
  assert.equal(response.status, 403);
  assert.equal(rpcCalls.length, 0);
});

// ---------------------------------------------------------------------------
// GET /api/admin/wordle/words
// ---------------------------------------------------------------------------

test("lists Days 1-3 in order then the bonus, in the Admin panel's shape", async () => {
  principal = "staff";
  const response = await listWords(get("/api/admin/wordle/words"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const { words } = await response.json();
  assert.deepEqual(
    words.map((w: { day: number | null }) => w.day),
    [1, 2, 3, null],
  );
  assert.deepEqual(words[0], {
    id: WORD_ID,
    slot: "day1",
    day: 1,
    isBonus: false,
    answer: "ADMISSION",
    pattern: [9],
    totalLength: 9,
    hint: "",
    opensAt: "2026-12-22T11:00:00.000Z",
    closesAt: "2026-12-22T16:59:00.000Z",
    answeredCount: 12,
    correctCount: 7,
    updatedAt: "2026-12-19T00:00:00.000Z",
    updatedBy: ADMIN_ID,
    isPublished: true,
  });
  assert.deepEqual(
    words.map((w: { slot: string }) => w.slot),
    ["day1", "day2", "day3", "bonus"],
  );
  assert.equal(words[3].isBonus, true);
  assert.equal(words[3].answer, "ITIM SKIBIDI");
  assert.equal(words[3].hint, "Two words");
  assert.equal(words[3].answeredCount, 5);
  assert.equal(words[3].correctCount, 2);
});

// ---------------------------------------------------------------------------
// PUT /api/admin/wordle/words/:id
// ---------------------------------------------------------------------------

test("invalid answers return VALIDATION_ERROR with details and never reach the RPC", async () => {
  principal = "super_admin";
  rpcCalls = [];
  const response = await put({ ...VALID, answer: "NOT-OK 1" });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    error: {
      code: "VALIDATION_ERROR",
      details: { answer: "answer may contain only letters A-Z and spaces." },
    },
  });

  const badId = await put(VALID, { id: "not-a-uuid" });
  assert.equal(badId.status, 400);
  assert.ok((await badId.json()).error.details.id);

  const notJson = await put("{");
  assert.equal(notJson.status, 400);
  assert.equal(rpcCalls.length, 0);
});

test("a valid edit passes the acting Admin and the derived pattern to the RPC", async () => {
  principal = "staff";
  rpcCalls = [];
  rpcResult = {
    status: "updated",
    word: wordRow({ answer: "SEEYOUATCU", pattern: [3, 3, 2, 2] }),
    changedFields: ["answer", "pattern"],
    regradedCount: 0,
  };
  const response = await put({ ...VALID, answer: "see you at cu" });
  assert.equal(response.status, 200);
  assert.deepEqual(rpcCalls, [
    {
      p_admin: ADMIN_ID,
      p_word: WORD_ID,
      p_answer: "SEEYOUATCU",
      p_pattern: [3, 3, 2, 2],
      p_hint: "A way in",
      p_opens_at: "2026-12-22T11:00:00.000Z",
      p_closes_at: "2026-12-22T16:59:00.000Z",
      p_confirm_regrade: false,
    },
  ]);
  const body = await response.json();
  assert.equal(body.word.answer, "SEE YOU AT CU");
  assert.deepEqual(body.changedFields, ["answer", "pattern"]);
  assert.equal(body.regradedCount, 0);
});

test("changing a word with answers needs confirmAnsweredEdit, then reports the regrade", async () => {
  principal = "staff";
  rpcResult = { status: "needs_confirmation", answeredCount: 12 };
  const refused = await put({ ...VALID, answer: "ADMISSIONS" });
  assert.equal(refused.status, 409);
  const error = (await refused.json()).error;
  assert.equal(error.code, "WORD_ALREADY_ANSWERED");
  assert.equal(error.details.answeredCount, "12");
  assert.ok(error.details.confirmAnsweredEdit);

  rpcCalls = [];
  rpcResult = {
    status: "updated",
    word: wordRow({ answer: "ADMISSIONS", pattern: [10], answered_count: 12 }),
    changedFields: ["answer", "pattern"],
    regradedCount: 4,
  };
  const confirmed = await put({
    ...VALID,
    answer: "ADMISSIONS",
    confirmAnsweredEdit: true,
  });
  assert.equal(confirmed.status, 200);
  assert.equal(rpcCalls[0].p_confirm_regrade, true);
  assert.equal((await confirmed.json()).regradedCount, 4);
});

test("an unknown or Day 4 word is NOT_FOUND; a no-op edit returns no changed fields", async () => {
  principal = "staff";
  rpcResult = { status: "not_found" };
  assert.equal((await put(VALID)).status, 404);

  // One time sent: the database checks it against the stored other one.
  rpcResult = { status: "invalid_window" };
  const window = await put({ closesAt: "2026-12-21T18:00:00+07:00" });
  assert.equal(window.status, 400);
  assert.deepEqual((await window.json()).error, {
    code: "VALIDATION_ERROR",
    details: { closesAt: "closesAt must be after opensAt." },
  });

  rpcResult = { status: "unchanged", word: wordRow() };
  const response = await put(VALID);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(body.changedFields, []);
  assert.equal(body.regradedCount, 0);
});

// ---------------------------------------------------------------------------
// GET /api/admin/wordle/summary
// ---------------------------------------------------------------------------

test("summary returns totals and per-house counts sorted by name, no camper fields", async () => {
  principal = "staff";
  const response = await summary(get("/api/admin/wordle/summary"));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.totalCampersAnswered, 9);
  assert.equal(body.totalBonusSolves, 1);
  assert.deepEqual(
    body.houses.map((h: { houseName: string }) => h.houseName),
    ["Alpha", "Zeta"],
  );
  assert.deepEqual(body.houses[1], {
    houseId: HOUSE_ID,
    houseName: "Zeta",
    color: "#112233",
    memberCount: 10,
    days: [
      { day: 1, answeredCount: 8, correctCount: 6 },
      { day: 2, answeredCount: 0, correctCount: 0 },
      { day: 3, answeredCount: 1, correctCount: 1 },
    ],
    bonusSolves: 1,
  });
  assert.doesNotMatch(
    JSON.stringify(body),
    /camper_?id|lg_?id|first_?name|nickname|guess/i,
  );
});

test("isPublished publishes after the edit and is reported as a changed field", async () => {
  principal = "staff";
  const draft = wordRow({ is_published: false });
  rpcCalls = [];
  rpcNames = [];
  rpcResult = { status: "unchanged", word: draft };
  publishResult = { status: "updated", word: wordRow({ is_published: true }) };
  const published = await put({ ...VALID, isPublished: true });
  assert.equal(published.status, 200);
  assert.deepEqual(rpcNames, [
    "admin_update_wordle_word",
    "admin_set_wordle_published",
  ]);
  assert.equal(rpcCalls[1].p_published, true);
  const body = await published.json();
  assert.equal(body.word.isPublished, true);
  assert.deepEqual(body.changedFields, ["isPublished"]);

  // Already in that state: no publish call.
  rpcCalls = [];
  rpcNames = [];
  rpcResult = { status: "unchanged", word: wordRow() };
  assert.equal((await put({ ...VALID, isPublished: true })).status, 200);
  assert.deepEqual(rpcNames, ["admin_update_wordle_word"]);

  // Left out keeps the stored state; a non-boolean is refused.
  rpcCalls = [];
  assert.equal((await put(VALID)).status, 200);
  assert.equal(rpcCalls.length, 1);
  const bad = parseWordUpdate({ isPublished: "yes" });
  assert.ok(!bad.ok);
  assert.ok(bad.details?.isPublished);
});
