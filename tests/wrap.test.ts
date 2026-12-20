import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { shouldRetryWrapQuery } from "@/hooks/useWrap";
import { getSlideAssetUrls } from "@/lib/api/wrap";
import {
  getMockMyWrapForMode,
  isWrapMockFlag,
  mockWrapApi,
  resetMockWrapState,
} from "@/mocks/wrap/mock";
import {
  MOCK_MISSING_DATA_SNAPSHOT,
  MOCK_WRAP_HOUSES,
  resolveWrapHouseTheme,
} from "@/mocks/wrap/fixtures";
import {
  WrapApiError,
  filterRenderableSlides,
  getWrapErrorMessage,
  isKnownWrapSlide,
} from "@/types/wrap";

beforeEach(() => {
  resetMockWrapState();
});

test("filterRenderableSlides skips hidden slides, null-stat slides, and unknown types while keeping zero stats", () => {
  const renderable = filterRenderableSlides(MOCK_MISSING_DATA_SNAPSHOT.slides);
  assert.deepEqual(
    renderable.map((s) => s.type),
    ["cover", "game_score", "closing"],
  );
  assert.equal(renderable[1].type === "game_score" && renderable[1].points, 0);
  assert.equal(
    isKnownWrapSlide({ id: "x", type: "future_hologram_v9" }),
    false,
  );
});

test("getSlideAssetUrls returns deduplicated asset URLs and ignores unknown slides", () => {
  const coverAssets = getSlideAssetUrls({ id: "c", type: "cover" });
  assert.ok(coverAssets.includes("/images/wrap/v2/scorpion.png"));
  assert.equal(new Set(coverAssets).size, coverAssets.length);
  const treeAssets = getSlideAssetUrls({
    id: "m",
    type: "house_messages",
    count: 10,
  });
  assert.ok(treeAssets.includes("/images/wrap/v2/tree.webp"));
  assert.deepEqual(getSlideAssetUrls({ id: "u", type: "unknown_v2" }), []);
  assert.deepEqual(getSlideAssetUrls(undefined), []);
});

test("mock fixtures cover all 8 houses with exact Basil and Baboon Figma values and every camper state", () => {
  assert.equal(MOCK_WRAP_HOUSES.length, 8);

  const basil = getMockMyWrapForMode("basil");
  assert.equal(basil.status, "ready");
  assert.equal(basil.house?.name, "บาซิล");
  const basilSlides = filterRenderableSlides(basil.snapshot?.slides ?? []);
  assert.equal(basilSlides.length, 10);
  assert.equal(basilSlides[2].type === "badges" && basilSlides[2].count, 56);
  assert.equal(
    basilSlides[3].type === "passport" &&
      basilSlides[3].stamps.filter((stamp) => stamp.earned).length,
    14,
  );
  assert.equal(
    basilSlides[4].type === "game_score" && basilSlides[4].points,
    7890,
  );
  assert.equal(
    basilSlides[5].type === "leaderboard" &&
      basilSlides[5].entries.filter((entry) => entry.isMine).length,
    1,
  );
  assert.equal(
    basilSlides[7].type === "house_messages" && basilSlides[7].count,
    128,
  );

  const baboon = getMockMyWrapForMode("baboon");
  assert.equal(baboon.house?.name, "บาบูน");
  const baboonSlides = filterRenderableSlides(baboon.snapshot?.slides ?? []);
  assert.equal(baboonSlides[2].type === "badges" && baboonSlides[2].count, 62);
  assert.equal(
    baboonSlides[4].type === "game_score" && baboonSlides[4].points,
    7890,
  );
  assert.equal(
    baboonSlides[7].type === "house_messages" && baboonSlides[7].count,
    141,
  );

  assert.equal(getMockMyWrapForMode("not_open").status, "not_open");
  assert.equal(getMockMyWrapForMode("not_published").status, "not_published");
  assert.equal(getMockMyWrapForMode("no_house").status, "no_house");
  assert.throws(
    () => getMockMyWrapForMode("error"),
    (err: unknown) =>
      err instanceof WrapApiError && err.code === "INTERNAL_ERROR",
  );

  assert.equal(resolveWrapHouseTheme("basil").accentPrimary, "#5CE094");
  assert.equal(resolveWrapHouseTheme("bazooka").accentPrimary, "#FF7A70");
  assert.equal(resolveWrapHouseTheme("bamee").accentPrimary, "#FFD666");
  assert.equal(resolveWrapHouseTheme("banana").accentPrimary, "#FFF58A");
  assert.equal(resolveWrapHouseTheme("babylon").accentPrimary, "#7DBBFF");
  assert.equal(resolveWrapHouseTheme("bartender").accentPrimary, "#FF7892");
  assert.equal(resolveWrapHouseTheme("baroque").accentPrimary, "#7BE0FF");
  assert.equal(resolveWrapHouseTheme("baboon").accentPrimary, "#FCCDEB");
});

test("mockWrapApi supports full Admin generate, edit draft, publish, unpublish, and settings flow", async () => {
  const initialList = await mockWrapApi.adminListWrap();
  assert.equal(initialList.houses.length, 8);

  const houseId = MOCK_WRAP_HOUSES[0].id;
  const { snapshots } = await mockWrapApi.adminGenerateWrap({ houseId });
  assert.equal(snapshots.length, 1);
  const draft = snapshots[0];
  assert.equal(draft.status, "draft");
  assert.equal(draft.version, 2);

  // Editing published snapshot must be blocked with 409 CONFLICT
  const detail = await mockWrapApi.adminGetHouseWrap(houseId);
  assert.ok(detail.published);
  await assert.rejects(
    () =>
      mockWrapApi.adminUpdateSnapshot(detail.published!.id, {
        slides: draft.slides,
      }),
    (err: unknown) => err instanceof WrapApiError && err.code === "CONFLICT",
  );

  // Edit the draft
  const updatedDraft = await mockWrapApi.adminUpdateSnapshot(draft.id, {
    slides: draft.slides.slice(0, 3),
  });
  assert.equal(updatedDraft.slides.length, 3);

  // Publish draft -> replaces published version and clears draft
  const published = await mockWrapApi.adminPublish(draft.id);
  assert.equal(published.status, "published");
  assert.equal(published.version, 2);

  const detailAfterPublish = await mockWrapApi.adminGetHouseWrap(houseId);
  assert.equal(detailAfterPublish.draft, null);
  assert.equal(detailAfterPublish.published?.id, published.id);

  // Unpublish -> camper now sees not_published
  await mockWrapApi.adminUnpublish(published.id);
  assert.equal(getMockMyWrapForMode("basil").status, "not_published");

  // Close Wrap globally -> camper sees not_open
  await mockWrapApi.adminUpdateSettings({
    isOpen: false,
    opensAt: "2026-12-22T00:00:00.000Z",
  });
  assert.equal(getMockMyWrapForMode("basil").status, "not_open");
});

test("isWrapMockFlag uses strict allowlist matching NEXT_PUBLIC_AUTH_MOCK", () => {
  assert.equal(isWrapMockFlag("true"), true);
  assert.equal(isWrapMockFlag("basil"), true);
  assert.equal(isWrapMockFlag("baboon"), true);
  assert.equal(isWrapMockFlag("house-8"), true);
  assert.equal(isWrapMockFlag("not_open"), true);
  assert.equal(isWrapMockFlag("false"), false);
  assert.equal(isWrapMockFlag("0"), false);
  assert.equal(isWrapMockFlag("typo"), false);
  assert.equal(isWrapMockFlag(undefined), false);
});

test("shouldRetryWrapQuery skips 4xx errors and retries transient 5xx/network once", () => {
  assert.equal(
    shouldRetryWrapQuery(0, new WrapApiError("UNAUTHORIZED", 401)),
    false,
  );
  assert.equal(
    shouldRetryWrapQuery(0, new WrapApiError("NOT_FOUND", 404)),
    false,
  );
  assert.equal(
    shouldRetryWrapQuery(0, new WrapApiError("INTERNAL_ERROR", 500)),
    true,
  );
  assert.equal(
    shouldRetryWrapQuery(1, new WrapApiError("INTERNAL_ERROR", 500)),
    false,
  );
  assert.equal(
    shouldRetryWrapQuery(0, new WrapApiError("NETWORK_ERROR", null)),
    true,
  );
});

test("getWrapErrorMessage maps WrapApiError codes to static UI text", () => {
  assert.equal(
    getWrapErrorMessage(new WrapApiError("NOT_FOUND", 404, "raw server text")),
    "Wrap data could not be found.",
  );
  assert.equal(
    getWrapErrorMessage(new Error("raw")),
    "Something went wrong. Please try again.",
  );
});
