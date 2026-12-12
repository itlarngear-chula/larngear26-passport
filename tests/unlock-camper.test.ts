import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { unlockCamper } from "../scripts/unlock-camper.ts";

test("unlock deletes exactly the chosen daily key, preserving IP and other accounts", async () => {
  const hash = (key: string) => createHash("sha256").update(key).digest("hex");
  const keys = new Set([
    hash("lg-day:LG-001"),
    hash("lg-day:lg-001"),
    hash("ip:192.0.2.1"),
    hash("lg-ip:LG-001:192.0.2.1"),
  ]);
  const database = {
    from: (table: string) => ({
      select: () => ({
        eq: (_column: string, id: string) => ({
          maybeSingle: async () => ({
            data: id === "LG-001" ? { id: "camper" } : null,
            error: null,
          }),
        }),
      }),
      delete: () => ({
        eq: async (column: string, key: string) => {
          assert.equal(table, "camper_login_limits");
          assert.equal(column, "key");
          keys.delete(key);
          return { error: null };
        },
      }),
    }),
  } as unknown as SupabaseClient;
  await unlockCamper(database, " LG-001 ");
  await unlockCamper(database, "LG-001");
  assert.equal(keys.size, 3);
  assert.equal(keys.has(hash("lg-day:LG-001")), false);
  await assert.rejects(unlockCamper(database, "bad id"), /Invalid/);
  await assert.rejects(unlockCamper(database, "LG-UNKNOWN"), /Unknown/);
  assert.equal(keys.size, 3);
});
test("unlock fails visibly on database errors", async () => {
  const database = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { id: "camper" }, error: null }),
        }),
      }),
      delete: () => ({ eq: async () => ({ error: new Error("offline") }) }),
    }),
  } as unknown as SupabaseClient;
  await assert.rejects(unlockCamper(database, "LG-001"), /Could not clear/);
});
