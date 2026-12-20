import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { getMyBadges } from "@/lib/api/badges";
import { camperApi } from "@/lib/api/camper";
import { authApi } from "@/lib/auth/client";

afterEach(() => mock.restoreAll());

/** A server that never answers: only the time limit ends the request. */
function mockSilentServer() {
  const timeout = new AbortController();
  const timeoutMock = mock.method(AbortSignal, "timeout", () => timeout.signal);
  mock.method(
    globalThis,
    "fetch",
    (_path: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", reject);
      }),
  );
  return { timeoutMock, runOut: () => timeout.abort() };
}

const LOADS = [
  { name: "the session", load: () => authApi.me() },
  { name: "the profile", load: () => camperApi.getProfile() },
  { name: "the badges", load: () => getMyBadges() },
];

for (const { name, load } of LOADS) {
  test(`loading ${name} fails after 10 s without an answer`, async () => {
    const { timeoutMock, runOut } = mockSilentServer();
    const result = load();
    runOut();
    await assert.rejects(result, { code: "NETWORK_ERROR" });
    assert.deepEqual(timeoutMock.mock.calls[0].arguments, [10_000]);
  });
}
