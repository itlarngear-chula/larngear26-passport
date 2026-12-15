import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { validateMessage } from "@/components/messages/message-form";
import { announcementsApi } from "@/lib/api/announcements";
import { thaiDay } from "@/lib/thai-day";
import { createAnnouncementsMock } from "@/mocks/messages/announcements";

afterEach(() => mock.restoreAll());

test("the real client calls /api/messages/announcements with the session cookie", async () => {
  const fetchMock = mock.method(globalThis, "fetch", async () =>
    Response.json({ announcements: [] }),
  );
  assert.deepEqual(await announcementsApi.getAnnouncements(), {
    announcements: [],
  });
  const [path, init] = fetchMock.mock.calls[0].arguments;
  assert.equal(path, "/api/messages/announcements");
  assert.equal(init?.credentials, "include");
});

test("mock: announcements follow the scenario, newest first", async () => {
  const load = (scenario: Parameters<typeof createAnnouncementsMock>[0]) =>
    createAnnouncementsMock(scenario, 0).getAnnouncements();

  const dates = (await load("full")).announcements.map((a) => a.createdAt);
  assert.ok(dates.length > 1);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.deepEqual(await load("empty"), { announcements: [] });
  await assert.rejects(load("error"), { code: "INTERNAL_ERROR" });
});

test("thaiDay changes at midnight in Bangkok, not UTC", () => {
  assert.equal(thaiDay(new Date("2026-12-15T16:59:59Z")), "2026-12-15");
  assert.equal(thaiDay(new Date("2026-12-15T17:00:00Z")), "2026-12-16");
});

test("text the API cannot store is rejected, whole emoji are not", () => {
  assert.deepEqual(validateMessage({ name: "a🎄", content: "🎄" }), {});
  assert.deepEqual(
    Object.keys(validateMessage({ name: "a\ud83c", content: "a\0" })),
    ["name", "content"],
  );
});
