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

test("filterRenderableSlides skips hidden slides and unknown slide types safely", () => {
  const renderable = filterRenderableSlides(MOCK_MISSING_DATA_SNAPSHOT.slides);
  assert.equal(renderable.length, 3);
  assert.deepEqual(
    renderable.map((s) => s.type),
    ["intro", "stats", "outro"],
  );
  assert.equal(isKnownWrapSlide({ id: "x", type: "future_slide_type" }), false);
});

test("getSlideAssetUrls extracts deduplicated URLs and ignores unknown or empty slides", () => {
  assert.deepEqual(getSlideAssetUrls(undefined), []);
  assert.deepEqual(
    getSlideAssetUrls({ id: "u", type: "unknown_future_type" }),
    [],
  );
  assert.deepEqual(
    getSlideAssetUrls({
      id: "g1",
      type: "gallery",
      title: "Gallery",
      images: [
        { imageUrl: "/images/a.png", caption: "A" },
        { imageUrl: "/images/a.png", caption: "Dup" },
        { imageUrl: "   ", caption: "Blank" },
        { imageUrl: "/images/b.png", caption: "B" },
      ],
    }),
    ["/images/a.png", "/images/b.png"],
  );
});

test("mock fixtures cover all 8 houses and every camper Wrap state", () => {
  assert.equal(MOCK_WRAP_HOUSES.length, 8);

  for (let i = 1; i <= 8; i++) {
    const res = getMockMyWrapForMode(`house-${i}`);
    assert.equal(res.status, "ready");
    assert.equal(res.house?.name, `House ${i}`);
    assert.ok(res.snapshot && res.snapshot.slides.length >= 7);
  }

  assert.equal(getMockMyWrapForMode("not_open").status, "not_open");
  assert.equal(getMockMyWrapForMode("not_published").status, "not_published");
  assert.equal(getMockMyWrapForMode("no_house").status, "no_house");
  assert.equal(getMockMyWrapForMode("missing_data").status, "ready");

  assert.throws(
    () => getMockMyWrapForMode("error"),
    (err: unknown) =>
      err instanceof WrapApiError &&
      err.code === "INTERNAL_ERROR" &&
      err.status === 500,
  );
});

test("mockWrapApi supports full Admin generate, edit draft, publish, unpublish, and settings flow", async () => {
  const houseId = MOCK_WRAP_HOUSES[0].id;

  const list = await mockWrapApi.adminListWrap();
  assert.equal(list.houses.length, 8);
  assert.equal(list.settings.isOpen, true);

  // Editing an already-published snapshot is rejected with CONFLICT
  const publishedId = list.houses[0].publishedSnapshot!.id;
  await assert.rejects(
    () => mockWrapApi.adminUpdateSnapshot(publishedId, { slides: [] }),
    (err: unknown) => err instanceof WrapApiError && err.code === "CONFLICT",
  );

  // Generate a new draft for House 1
  const generated = await mockWrapApi.adminGenerateWrap({ houseId });
  assert.equal(generated.snapshots.length, 1);
  const draft = generated.snapshots[0];
  assert.equal(draft.status, "draft");
  assert.equal(draft.version, 2);

  // Edit the draft
  const updatedDraft = await mockWrapApi.adminUpdateSnapshot(draft.id, {
    slides: draft.slides.slice(0, 2),
  });
  assert.equal(updatedDraft.slides.length, 2);

  // Save manual inputs
  const savedManual = await mockWrapApi.adminSaveManualInputs(houseId, {
    awardTitle: "บ้านสายฮา",
  });
  assert.equal(savedManual.awardTitle, "บ้านสายฮา");

  // Publish draft -> replaces published version and clears draft
  const published = await mockWrapApi.adminPublish(draft.id);
  assert.equal(published.status, "published");
  assert.equal(published.version, 2);

  const detailAfterPublish = await mockWrapApi.adminGetHouseWrap(houseId);
  assert.equal(detailAfterPublish.draft, null);
  assert.equal(detailAfterPublish.published?.id, published.id);

  // Unpublish -> camper now sees not_published
  await mockWrapApi.adminUnpublish(published.id);
  assert.equal(getMockMyWrapForMode("house-1").status, "not_published");

  // Close Wrap globally -> camper sees not_open
  await mockWrapApi.adminUpdateSettings({
    isOpen: false,
    opensAt: "2026-12-22T00:00:00.000Z",
  });
  assert.equal(getMockMyWrapForMode("house-1").status, "not_open");
});

test("isWrapMockFlag uses strict allowlist matching NEXT_PUBLIC_AUTH_MOCK", () => {
  assert.equal(isWrapMockFlag("true"), true);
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
