import assert from "node:assert/strict";
import test from "node:test";
import {
  adminDeactivateCamper,
  adminGetCamper,
  adminGetHouse,
  adminGetImportBatch,
  adminGetSummary,
  adminImportCommit,
  adminImportPreview,
  adminListAudit,
  adminListCampers,
  adminListHouses,
  adminReactivateCamper,
  adminResetOnboarding,
  adminUpdateCamper,
  adminUpdateHouse,
  shouldRetryAdminQuery,
} from "@/lib/api/admin";
import { MOCK_TOTAL_CAMPERS } from "@/mocks/admin/fixtures";
import {
  getAdminMockScenario,
  isAdminMock,
  resetMockAdminState,
} from "@/mocks/admin/mock";
import {
  AdminApiError,
  getAdminErrorMessage,
  mapAdminValidationErrors,
  translateImportRowError,
} from "@/types/admin";

function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => Promise<void> | void,
) {
  const prev: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(vars)) {
    prev[key] = process.env[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  const restore = () => {
    for (const [key, value] of Object.entries(prev)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  };
  try {
    const out = fn();
    if (out && typeof (out as Promise<void>).then === "function") {
      return (out as Promise<void>).finally(restore);
    }
    restore();
  } catch (error) {
    restore();
    throw error;
  }
}

test("getAdminMockScenario enforces allowlist and disables mocks in production", () => {
  withEnv({ NODE_ENV: "development" }, () => {
    assert.equal(getAdminMockScenario("true"), "true");
    assert.equal(getAdminMockScenario("STAFF"), "staff");
    assert.equal(getAdminMockScenario("import_stale"), "import_stale");
    assert.equal(getAdminMockScenario("invalid_flag"), null);
    assert.equal(isAdminMock(""), false);
  });

  withEnv({ NODE_ENV: "production", NEXT_PUBLIC_ADMIN_MOCK: "true" }, () => {
    assert.equal(getAdminMockScenario(), null);
    assert.equal(isAdminMock(), false);
  });
});

test("mock fixtures provide 2,000 campers, 8 houses, pagination, search and filters", async () => {
  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "super_admin" },
    async () => {
      resetMockAdminState();

      const summary = await adminGetSummary();
      assert.equal(summary.campers.total, MOCK_TOTAL_CAMPERS);
      assert.ok(summary.campers.deactivated > 0);
      assert.ok(summary.campers.unassigned > 0);
      assert.equal(summary.houses.length, 8);

      const housesRes = await adminListHouses();
      assert.equal(housesRes.items.length, 8);

      // Cursor pagination produces distinct pages
      const page1 = await adminListCampers({ limit: 50, sort: "lg_id_asc" });
      assert.equal(page1.items.length, 50);
      assert.ok(page1.nextCursor);

      const page2 = await adminListCampers({
        limit: 50,
        sort: "lg_id_asc",
        cursor: page1.nextCursor,
      });
      assert.equal(page2.items.length, 50);
      assert.notEqual(page1.items[0].id, page2.items[0].id);

      // Search & filters
      const searchRes = await adminListCampers({ q: "LG26-0002" });
      assert.equal(searchRes.items.length, 1);
      assert.equal(searchRes.items[0].lgId, "LG26-0002");

      const deactivatedRes = await adminListCampers({ active: false, limit: 100 });
      assert.ok(deactivatedRes.items.length > 0);
      assert.ok(deactivatedRes.items.every((c) => c.deactivatedAt !== null));

      // Invalid cursor rejected
      await assert.rejects(
        () => adminListCampers({ cursor: "not-a-cursor" }),
        (err: unknown) =>
          err instanceof AdminApiError && err.code === "INVALID_QUERY",
      );
    },
  );
});

test("mock mode enforces staff vs super_admin permissions accurately", async () => {
  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "staff" },
    async () => {
      resetMockAdminState();

      const campers = await adminListCampers({ limit: 5 });
      const first = campers.items[0];
      assert.ok(first);

      // Staff can read camper/house/summary and edit non-house fields
      const detail = await adminGetCamper(first.id);
      assert.equal(detail.camper.id, first.id);

      const updated = await adminUpdateCamper(first.id, {
        displayName: "น้องข้าวปั้นอัปเดต",
      });
      assert.equal(updated.camper.displayName, "น้องข้าวปั้นอัปเดต");

      const houses = await adminListHouses();
      assert.equal(houses.items.length, 8);
      const houseDetail = await adminGetHouse(houses.items[0].id, { limit: 10 });
      assert.ok(houseDetail.members.items.length > 0);

      // Staff cannot reassign house, deactivate, reactivate, reset onboarding, edit house, or read audit
      await assert.rejects(
        () => adminUpdateCamper(first.id, { houseId: houses.items[1].id }),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
      await assert.rejects(
        () => adminDeactivateCamper(first.id, { reason: "ถอนตัว" }),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
      await assert.rejects(
        () => adminReactivateCamper(first.id),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
      await assert.rejects(
        () => adminResetOnboarding(first.id),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
      await assert.rejects(
        () => adminUpdateHouse(houses.items[0].id, { motto: "ใหม่" }),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
      await assert.rejects(
        () => adminListAudit(),
        (err: unknown) => err instanceof AdminApiError && err.status === 403,
      );
    },
  );
});

test("mock super_admin mutations update houses, summary, and append audit entries", async () => {
  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "super_admin" },
    async () => {
      resetMockAdminState();

      const beforeAudit = await adminListAudit({ limit: 50 });
      const campers = await adminListCampers({ limit: 2 });
      const target = campers.items[0];
      const houses = await adminListHouses();

      // Deactivate + Reactivate + Reset onboarding
      const deactivated = await adminDeactivateCamper(target.id, {
        reason: "ผู้ปกครองแจ้งถอนตัว",
      });
      assert.ok(deactivated.camper.deactivatedAt);

      const reactivated = await adminReactivateCamper(target.id);
      assert.equal(reactivated.camper.deactivatedAt, null);

      const reset = await adminResetOnboarding(target.id);
      assert.equal(reset.camper.onboardingCompletedAt, null);

      // House update validation + valid save
      await assert.rejects(
        () =>
          adminUpdateHouse(houses.items[0].id, {
            imageReference: "https://evil.example/x.png",
          }),
        (err: unknown) =>
          err instanceof AdminApiError && err.code === "VALIDATION_ERROR",
      );

      const updatedHouse = await adminUpdateHouse(houses.items[0].id, {
        motto: "คำขวัญใหม่",
        imageReference: "/images/houses/house-4.png",
      });
      assert.equal(updatedHouse.house.motto, "คำขวัญใหม่");
      assert.equal(updatedHouse.house.imageReference, "/images/houses/house-4.png");

      const afterAudit = await adminListAudit({ limit: 50 });
      assert.equal(afterAudit.items.length, beforeAudit.items.length + 4);
    },
  );
});

test("mock CSV import covers valid preview/review/commit, row errors, and stale scenario", async () => {
  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "super_admin" },
    async () => {
      resetMockAdminState();

      // Valid CSV import
      const validCsv = [
        "lg_id,first_name,last_name,nickname,house",
        "LG26-9001,สมชาย,ใจดี,ชาย,บ้าน 1",
        "LG26-9002,สมหญิง,ใจงาม,หญิง,บ้าน 2",
      ].join("\n");

      const preview = await adminImportPreview(validCsv, {
        fileName: "new_campers.csv",
        updateExisting: false,
      });
      assert.equal(preview.status, "previewed");
      assert.equal(preview.summary.created, 2);
      assert.equal(preview.summary.invalid, 0);

      const batchDetail = await adminGetImportBatch(preview.batchId);
      assert.equal(batchDetail.review?.requiresNewPreview, false);
      assert.equal(batchDetail.review?.changes.length, 2);

      const committed = await adminImportCommit(preview.batchId);
      assert.equal(committed.status, "committed");
      // Idempotent repeat commit
      const repeat = await adminImportCommit(preview.batchId);
      assert.equal(repeat.status, "committed");

      const found = await adminListCampers({ q: "LG26-9001" });
      assert.equal(found.items.length, 1);

      // Invalid CSV (unknown house + duplicate LG ID + bad format)
      const invalidCsv = [
        "lg_id,first_name,last_name,nickname,house",
        "LG26-9010,เอ,บี,ซี,บ้าน 99",
        "LG26-9011,ดี,อี,เอฟ,บ้าน 1",
        "LG26-9011,จี,เอช,ไอ,บ้าน 1",
        "x,เจ,เค,แอล,บ้าน 1",
      ].join("\n");

      const badPreview = await adminImportPreview(invalidCsv, {
        fileName: "bad.csv",
      });
      assert.equal(badPreview.status, "failed");
      assert.equal(badPreview.summary.invalid, 3);
      assert.equal(badPreview.summary.errors.length, 3);
    },
  );

  // Zero, import_errors, import_stale, and error scenarios
  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "zero" },
    async () => {
      const zeroSummary = await adminGetSummary();
      assert.equal(zeroSummary.campers.total, 0);
      assert.equal(zeroSummary.publishedFaqCount, 0);
    },
  );

  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "import_errors" },
    async () => {
      const preview = await adminImportPreview("lg_id\nX", {
        fileName: "broken.csv",
      });
      assert.equal(preview.status, "failed");
      assert.ok(preview.summary.errors.length > 0);
    },
  );

  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "import_stale" },
    async () => {
      await assert.rejects(
        () => adminImportCommit("30000000-0000-4000-8000-000000000001"),
        (err: unknown) =>
          err instanceof AdminApiError &&
          err.status === 409 &&
          err.code === "IMPORT_PREVIEW_STALE",
      );
    },
  );

  await withEnv(
    { NODE_ENV: "test", NEXT_PUBLIC_ADMIN_MOCK: "error" },
    async () => {
      await assert.rejects(
        () => adminGetSummary(),
        (err: unknown) => err instanceof AdminApiError && err.status === 500,
      );
    },
  );
});

test("real fetch client preserves 422 import preview, maps validation errors, and applies retry policy", async () => {
  const originalFetch = globalThis.fetch;

  await withEnv(
    {
      NODE_ENV: "test",
      NEXT_PUBLIC_ADMIN_MOCK: undefined,
      NEXT_PUBLIC_API_URL: "",
    },
    async () => {
      try {
        let capturedUrl = "";
        let capturedContentType = "";
        let capturedCredentials: RequestCredentials | undefined;

        // 1. 422 CSV preview preserves batchId and row errors
        globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = String(input);
          capturedContentType = new Headers(init?.headers).get("content-type") ?? "";
          capturedCredentials = init?.credentials;
          return new Response(
            JSON.stringify({
              batchId: "batch-422",
              status: "failed",
              summary: {
                created: 1,
                updated: 0,
                unchanged: 0,
                invalid: 1,
                updateExisting: false,
                errors: [
                  {
                    row: 18,
                    field: "house",
                    message: "House was not found.",
                  },
                ],
              },
              error: {
                code: "VALIDATION_ERROR",
                details: [
                  {
                    row: 18,
                    field: "house",
                    message: "House was not found.",
                  },
                ],
              },
            }),
            { status: 422, headers: { "Content-Type": "application/json" } },
          );
        }) as typeof fetch;

        const preview = await adminImportPreview("lg_id,house\nLG26-1,บ้าน 9", {
          fileName: "test.csv",
          updateExisting: true,
        });
        assert.equal(
          capturedUrl,
          "/api/admin/campers/import/preview?fileName=test.csv&updateExisting=true",
        );
        assert.equal(capturedContentType, "text/csv; charset=utf-8");
        assert.equal(capturedCredentials, "include");
        assert.equal(preview.batchId, "batch-422");
        assert.equal(preview.summary.errors[0].row, 18);

        // 2. 400 VALIDATION_ERROR with array details maps cleanly
        globalThis.fetch = (async () =>
          new Response(
            JSON.stringify({
              error: {
                code: "VALIDATION_ERROR",
                details: [
                  { field: "motto", message: "Too long" },
                  {
                    row: 87,
                    field: "lg_id",
                    message: "Duplicate LG ID (first seen on row 52).",
                  },
                ],
              },
            }),
            { status: 400, headers: { "Content-Type": "application/json" } },
          )) as typeof fetch;

        let caught: unknown = null;
        try {
          await adminUpdateHouse("house-1", { motto: "x".repeat(200) });
        } catch (err) {
          caught = err;
        }
        const mapped = mapAdminValidationErrors(caught);
        assert.equal(mapped.fieldErrors.motto, "Too long");
        assert.equal(mapped.rowErrors[0].row, 87);
        assert.equal(mapped.rowErrors[0].message, "LG ID ซ้ำกับแถว 52");
        assert.equal(mapped.formError, null);
      } finally {
        globalThis.fetch = originalFetch;
      }
    },
  );

  // Error message & retry policy checks
  assert.ok(
    getAdminErrorMessage(new AdminApiError("FORBIDDEN", 403, "Forbidden")).includes(
      "ไม่มีสิทธิ์",
    ),
  );
  assert.equal(
    translateImportRowError({
      row: 18,
      field: "house",
      message: "House was not found.",
    }),
    "ไม่พบชื่อหรือรหัสบ้านที่ระบุในระบบ",
  );
  assert.equal(
    shouldRetryAdminQuery(0, new AdminApiError("FORBIDDEN", 403, "403")),
    false,
  );
  assert.equal(
    shouldRetryAdminQuery(0, new AdminApiError("INTERNAL_ERROR", 500, "500")),
    true,
  );
  assert.equal(
    shouldRetryAdminQuery(1, new AdminApiError("INTERNAL_ERROR", 500, "500")),
    false,
  );
  assert.equal(
    shouldRetryAdminQuery(0, new AdminApiError("NETWORK_ERROR", 0, "Offline")),
    true,
  );
});
