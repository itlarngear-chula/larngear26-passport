import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { camperApi, toProfileFormErrors } from "../src/lib/api/camper.ts";
import { houseApi } from "../src/lib/api/house.ts";
import { ApiError, getApiErrorMessage } from "../src/lib/api/request.ts";
import { createCamperMock } from "../src/mocks/camper/mock-api.ts";
import type { MockScenario } from "../src/mocks/camper/fixtures.ts";
import { AuthError } from "../src/lib/auth/errors.ts";

// ---- real client (fetch stubbed) ----

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function stubFetch(status: number, body: unknown) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
    });
  }) as typeof fetch;
  return calls;
}

const PROFILE_RESPONSE = {
  profile: {
    id: "c1",
    lgId: "LG-001",
    firstName: null,
    lastName: null,
    nickname: null,
    displayName: "Chai",
    avatarKey: null,
    department: null,
    onboardingCompleted: true,
    onboardingCompletedAt: "2026-12-12T10:00:00.000Z",
  },
  house: null,
};

test("getProfile GETs /api/camper/profile with the cookie, no JSON header", async () => {
  const calls = stubFetch(200, PROFILE_RESPONSE);
  assert.deepEqual(await camperApi.getProfile(), PROFILE_RESPONSE);
  assert.equal(calls[0].url, "/api/camper/profile");
  assert.equal(calls[0].init?.credentials, "include");
  assert.equal(calls[0].init?.method, undefined);
  assert.deepEqual(calls[0].init?.headers, {});
});

test("updateProfile PATCHes JSON", async () => {
  const calls = stubFetch(200, PROFILE_RESPONSE);
  await camperApi.updateProfile({ displayName: "Chai" });
  assert.equal(calls[0].init?.method, "PATCH");
  assert.equal(calls[0].init?.body, JSON.stringify({ displayName: "Chai" }));
  assert.deepEqual(calls[0].init?.headers, {
    "Content-Type": "application/json",
  });
});

test("completeOnboarding POSTs to /api/camper/onboarding/complete", async () => {
  const calls = stubFetch(200, PROFILE_RESPONSE);
  await camperApi.completeOnboarding({ displayName: "Chai" });
  assert.equal(calls[0].url, "/api/camper/onboarding/complete");
  assert.equal(calls[0].init?.method, "POST");
});

test("getMyHouse unwraps { house }", async () => {
  stubFetch(200, { house: null });
  assert.equal(await houseApi.getMyHouse(), null);
});

test("getHouseMembers sends limit/offset only when given", async () => {
  const empty = {
    members: [],
    pagination: {
      limit: 20,
      offset: 0,
      total: 0,
      hasMore: false,
      nextOffset: null,
    },
    hasHouse: false,
  };
  let calls = stubFetch(200, empty);
  await houseApi.getHouseMembers();
  assert.equal(calls[0].url, "/api/houses/me/members");
  calls = stubFetch(200, empty);
  await houseApi.getHouseMembers({ limit: 50, offset: 100 });
  assert.equal(calls[0].url, "/api/houses/me/members?limit=50&offset=100");
});

test("VALIDATION_ERROR keeps status and details", async () => {
  stubFetch(400, {
    error: {
      code: "VALIDATION_ERROR",
      details: { displayName: "Display name cannot be empty.", bad: 1 },
    },
  });
  const err = await camperApi
    .updateProfile({ displayName: " " })
    .catch((e) => e);
  assert.ok(err instanceof ApiError);
  assert.equal(err.code, "VALIDATION_ERROR");
  assert.equal(err.status, 400);
  // Non-string detail values are dropped.
  assert.deepEqual(err.details, {
    displayName: "Display name cannot be empty.",
  });
});

test("shared auth codes pass through; unknown codes and bodies become UNKNOWN_ERROR", async () => {
  stubFetch(401, { error: { code: "SESSION_EXPIRED" } });
  let err = await camperApi.getProfile().catch((e) => e);
  assert.equal(err.code, "SESSION_EXPIRED");
  assert.equal(err.status, 401);

  stubFetch(418, { error: { code: "TEAPOT" } });
  err = await camperApi.getProfile().catch((e) => e);
  assert.equal(err.code, "UNKNOWN_ERROR");

  stubFetch(502, undefined);
  err = await houseApi.getMyHouse().catch((e) => e);
  assert.equal(err.code, "UNKNOWN_ERROR");
  assert.equal(err.status, 502);
});

test("a 2xx that isn't JSON is UNKNOWN_ERROR, not a SyntaxError", async () => {
  globalThis.fetch = (async () =>
    new Response("<html>gateway</html>", { status: 200 })) as typeof fetch;
  const err = await houseApi.getMyHouse().catch((e) => e);
  assert.ok(err instanceof ApiError);
  assert.equal(err.code, "UNKNOWN_ERROR");
  assert.equal(err.status, 200);
});

test("a rejected fetch is NETWORK_ERROR", async () => {
  globalThis.fetch = (async () => {
    throw new TypeError("Failed to fetch");
  }) as typeof fetch;
  const err = await houseApi.getMyHouse().catch((e) => e);
  assert.equal(err.code, "NETWORK_ERROR");
  assert.equal(err.status, null);
});

// ---- form error mapping ----

test("toProfileFormErrors splits editable fields from the rest", () => {
  const err = new ApiError("VALIDATION_ERROR", 400, {
    details: {
      displayName: "Display name cannot be empty.",
      lgId: 'Field "lgId" is read-only or not supported.',
    },
  });
  assert.deepEqual(toProfileFormErrors(err), {
    fieldErrors: { displayName: "Display name cannot be empty." },
    formError: 'Field "lgId" is read-only or not supported.',
  });
});

test("toProfileFormErrors: field-only errors leave formError null", () => {
  const err = new ApiError("VALIDATION_ERROR", 400, {
    details: { department: "Department must be at most 100 characters." },
  });
  assert.equal(toProfileFormErrors(err).formError, null);
});

test("toProfileFormErrors: VALIDATION_ERROR without details still gives a message", () => {
  const out = toProfileFormErrors(new ApiError("VALIDATION_ERROR", 400));
  assert.deepEqual(out.fieldErrors, {});
  assert.equal(
    out.formError,
    getApiErrorMessage(new ApiError("VALIDATION_ERROR", 400)),
  );
});

test("toProfileFormErrors: other errors become a form-level message", () => {
  assert.deepEqual(toProfileFormErrors(null), {
    fieldErrors: {},
    formError: null,
  });
  assert.equal(
    toProfileFormErrors(new ApiError("NETWORK_ERROR", null)).formError,
    "Can't reach the server. Check your connection.",
  );
  assert.equal(
    toProfileFormErrors(new AuthError("SESSION_EXPIRED", 401)).formError,
    "Your session has expired. Please sign in again.",
  );
  assert.equal(
    toProfileFormErrors(new Error("boom")).formError,
    "Something went wrong. Please try again.",
  );
});

// ---- mock fixtures ----

const mock = (scenario: MockScenario) =>
  createCamperMock({ scenario, latencyMs: 0 });

test("mock normal: profile, house and 12 members including the camper", async () => {
  const { camperApi: c, houseApi: h } = mock("normal");
  const { profile, house } = await c.getProfile();
  assert.equal(profile.onboardingCompleted, true);
  assert.equal(house?.id, (await h.getMyHouse())?.id);
  const page = await h.getHouseMembers();
  assert.equal(page.pagination.total, 12);
  assert.equal(page.pagination.hasMore, false);
  assert.equal(page.pagination.nextOffset, null);
  assert.ok(page.members.some((m) => m.id === profile.id));
  // Public fields only.
  assert.deepEqual(Object.keys(page.members[0]).sort(), [
    "avatarKey",
    "displayName",
    "id",
  ]);
});

test("mock large-house pages through 125 members, nulls last", async () => {
  const { houseApi: h } = mock("large-house");
  const seen: Array<string> = [];
  let offset: number | null = 0;
  let last;
  while (offset !== null) {
    last = await h.getHouseMembers({ limit: 50, offset });
    seen.push(...last.members.map((m) => m.id));
    offset = last.pagination.nextOffset;
  }
  assert.equal(seen.length, 125);
  assert.equal(new Set(seen).size, 125);
  assert.equal(last?.pagination.total, 125);
  const all = (await h.getHouseMembers({ limit: 50, offset: 100 })).members;
  assert.equal(all[all.length - 1].displayName, null);
});

test("mock empty-members: house but no members", async () => {
  const { houseApi: h } = mock("empty-members");
  assert.notEqual(await h.getMyHouse(), null);
  const page = await h.getHouseMembers();
  assert.deepEqual(page.members, []);
  assert.equal(page.hasHouse, true);
});

test("mock no-house: null house everywhere, hasHouse false", async () => {
  const { camperApi: c, houseApi: h } = mock("no-house");
  assert.equal((await c.getProfile()).house, null);
  assert.equal(await h.getMyHouse(), null);
  const page = await h.getHouseMembers();
  assert.deepEqual(page, {
    members: [],
    pagination: {
      limit: 20,
      offset: 0,
      total: 0,
      hasMore: false,
      nextOffset: null,
    },
    hasHouse: false,
  });
});

test("mock error: every call is 500 INTERNAL_ERROR", async () => {
  const { camperApi: c, houseApi: h } = mock("error");
  for (const call of [
    () => c.getProfile(),
    () => c.updateProfile({ displayName: "x" }),
    () => c.completeOnboarding({ displayName: "x" }),
    () => h.getMyHouse(),
    () => h.getHouseMembers(),
  ]) {
    const err = await call().catch((e) => e);
    assert.ok(err instanceof ApiError);
    assert.equal(err.code, "INTERNAL_ERROR");
    assert.equal(err.status, 500);
  }
});

test("mock new: onboarding completes and the new name shows in the member list", async () => {
  const { camperApi: c, houseApi: h } = mock("new");
  assert.equal((await c.getProfile()).profile.onboardingCompleted, false);
  const { profile } = await c.completeOnboarding({
    displayName: "  Chai  ",
    department: " ",
  });
  assert.equal(profile.displayName, "Chai");
  assert.equal(profile.department, null);
  assert.equal(profile.onboardingCompleted, true);
  assert.ok(profile.onboardingCompletedAt);
  const members = (await h.getHouseMembers({ limit: 50 })).members;
  assert.equal(members.find((m) => m.id === profile.id)?.displayName, "Chai");
});

test("mock validation matches the API rules", async () => {
  const { camperApi: c, houseApi: h } = mock("normal");
  const details = async (p: Promise<unknown>) =>
    ((await p.catch((e) => e)) as ApiError).details;

  assert.deepEqual(
    await details(c.updateProfile({ displayName: "", lgId: "x" } as never)),
    {
      lgId: 'Field "lgId" is read-only or not supported.',
      displayName: "Display name cannot be empty.",
    },
  );
  assert.deepEqual(await details(c.updateProfile({})), {
    _body: "Provide at least one editable field to update.",
  });
  assert.ok(
    (await details(c.updateProfile({ displayName: "x".repeat(51) })))
      ?.displayName,
  );
  assert.ok((await details(c.updateProfile({ avatarKey: " " })))?.avatarKey);
  assert.deepEqual(await details(c.completeOnboarding({} as never)), {
    displayName: "Display name is required to complete setup.",
  });
  assert.ok((await details(h.getHouseMembers({ limit: 51 })))?.limit);
  assert.ok((await details(h.getHouseMembers({ offset: -1 })))?.offset);
});

test("mock keeps edits in storage per scenario", async () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  };
  await createCamperMock({
    scenario: "new",
    latencyMs: 0,
    storage,
  }).camperApi.completeOnboarding({
    displayName: "Chai",
  });
  const reloaded = createCamperMock({ scenario: "new", latencyMs: 0, storage });
  assert.equal(
    (await reloaded.camperApi.getProfile()).profile.displayName,
    "Chai",
  );
  const other = createCamperMock({ scenario: "normal", latencyMs: 0, storage });
  assert.notEqual(
    (await other.camperApi.getProfile()).profile.displayName,
    "Chai",
  );
});
