import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

const id = "6f9139f0-4dc5-448b-871c-a52414fda71f";
const owner = "9050719c-9aba-4624-a205-ce0f9a71cc13";
const staff = { id: owner, role: "admin", adminRole: "staff" } as const;
const superAdmin = { id, role: "admin", adminRole: "super_admin" } as const;
const change = {
  row: 2,
  lgId: "LG-001",
  action: "updated",
  before: { houseId: null, houseName: null },
  after: { houseId: id, houseName: "House 1" },
};
let selected = "";
let ownerFilter: unknown;
let rpcCalls: Array<string> = [];
let version = "current";

mock.module("@supabase/supabase-js", {
  namedExports: {
    createClient: () => ({
      from: (table: string) => {
        assert.equal(table, "camper_import_batches");
        const query = {
          select(columns: string) {
            selected = columns;
            return query;
          },
          eq(column: string, value: unknown) {
            if (column === "admin_id") ownerFilter = value;
            return query;
          },
          async maybeSingle() {
            return {
              error: null,
              data: {
                id,
                admin_id: owner,
                file_name: "camper.csv",
                status: "previewed",
                summary: {
                  invalid: 0,
                  updateExisting: true,
                  reviewVersion: "current",
                },
                rows: [{ lg_id: "LG-001", house_id: id }],
              },
            };
          },
        };
        return query;
      },
      rpc: async (name: string, args: Record<string, unknown>) => {
        rpcCalls.push(name);
        if (name === "admin_commit_camper_import") {
          return { data: null, error: { code: "PDA02" } };
        }
        assert.equal(name, "admin_plan_camper_import");
        assert.equal(args.p_update_existing, true);
        return {
          error: null,
          data: { version, changes: [change, { action: "unchanged" }] },
        };
      },
    }),
  },
});

process.env.SUPABASE_URL = "http://localhost:54321";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

const { getCamperImportBatch, commitCamperImport } =
  await import("../src/lib/admin/camper-import.ts");

beforeEach(() => {
  selected = "";
  ownerFilter = undefined;
  rpcCalls = [];
  version = "current";
});

test("Staff batch detail scopes the uploader and excludes staged rows and review details", async () => {
  const batch = await getCamperImportBatch(staff, id);
  assert.equal(ownerFilter, owner);
  assert.ok(!selected.split(",").includes("rows"));
  assert.equal(batch.uploadedByAdminId, owner);
  assert.equal("review" in batch, false);
  assert.equal("reviewVersion" in batch.summary, false);
  assert.deepEqual(rpcCalls, []);
});

test("Super Admin sees the uploader and proposed house change", async () => {
  const batch = await getCamperImportBatch(superAdmin, id);
  assert.equal(batch.uploadedByAdminId, owner);
  assert.ok("review" in batch);
  assert.deepEqual(batch.review, {
    requiresNewPreview: false,
    changes: [change],
  });
  assert.equal("rows" in batch, false);
});

test("a changed review requires a fresh preview and the commit returns conflict", async () => {
  version = "changed";
  const batch = await getCamperImportBatch(superAdmin, id);
  assert.ok("review" in batch);
  assert.deepEqual(batch.review, { requiresNewPreview: true, changes: [] });
  await assert.rejects(commitCamperImport(superAdmin, id), {
    status: 409,
    code: "IMPORT_PREVIEW_STALE",
  });
});
