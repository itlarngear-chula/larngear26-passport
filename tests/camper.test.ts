import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseCamperCredentials,
  verifyCamperCredentials,
} from "../src/lib/auth/verify-camper.ts";
import {
  clientIp,
  ipRateLimitKey,
  readLoginBody,
  consumeLoginAttempt,
} from "../src/lib/auth/login-request.ts";
import { importCredentials } from "../scripts/seed-camper-credentials.ts";
import type { SupabaseClient } from "@supabase/supabase-js";

for (const [password, expected] of [
  ["01022550", "2007-02-01"],
  ["29022547", "2004-02-29"],
  ["29022548", null],
  ["31042550", null],
  ["00012550", null],
  ["01132550", null],
  ["01002550", null],
  ["1022550", null],
  ["01020001", null],
  [" 01022550", null],
] as const) {
  test(`birth date ${password}`, () => {
    assert.equal(
      parseCamperCredentials({ identifier: " LG-001 ", password })?.birthDate ??
        null,
      expected,
    );
  });
}
test("credentials trim IDs, preserve case, reject malformed input and verify uniformly", async () => {
  assert.equal(
    parseCamperCredentials({ identifier: " lg-Ab ", password: "01022550" })
      ?.lgId,
    "lg-Ab",
  );
  for (const input of [
    null,
    [],
    { identifier: "x", password: "01022550" },
    { identifier: 123, password: "01022550" },
  ])
    assert.equal(parseCamperCredentials(input), null);
  const parsed = parseCamperCredentials({
    identifier: "LG-001",
    password: "01022550",
  })!;
  assert.equal(await verifyCamperCredentials(parsed, async () => null), null);
  assert.equal(
    await verifyCamperCredentials(parsed, async () => ({
      identity: {
        role: "camper",
        id: "1",
        lgId: "LG-001",
        firstName: null,
        lastName: null,
        nickname: null,
        houseId: null,
      },
      birthDate: "2007-02-02",
    })),
    null,
  );
});
test("trusted IP validation, mapped IPv4 and /64 grouping", () => {
  process.env.AUTH_TRUSTED_IP_HEADER = "x-test-ip";
  const read = (ip: string) =>
    clientIp(new Request("http://localhost", { headers: { "x-test-ip": ip } }));
  assert.equal(read("::ffff:192.0.2.1"), "192.0.2.1");
  assert.equal(read("0:0:0:0:0:ffff:c000:201"), "192.0.2.1");
  assert.equal(
    ipRateLimitKey(read("2001:0db8:1:2::abcd")),
    ipRateLimitKey(read("2001:db8:1:2:3:4:5:6")),
  );
  assert.notEqual(
    ipRateLimitKey(read("2001:db8:1:3::1")),
    ipRateLimitKey(read("2001:db8:1:2::1")),
  );
  assert.equal(ipRateLimitKey(read("::1")), "0:0:0:0::/64");
  assert.throws(() => read("1.2.3.4, 5.6.7.8"));
  delete process.env.AUTH_TRUSTED_IP_HEADER;
  assert.throws(() => clientIp(new Request("http://localhost")));
});
test("request byte boundary and malformed JSON", async () => {
  const request = (body: string) =>
    new Request("http://localhost", { method: "POST", body });
  assert.equal(
    (await readLoginBody(request('"' + "a".repeat(1022) + '"'))).oversized,
    false,
  );
  assert.equal(
    (await readLoginBody(request('"' + "a".repeat(1023) + '"'))).oversized,
    true,
  );
  assert.deepEqual(await readLoginBody(request("{")), {
    oversized: false,
    body: null,
  });
  assert.equal(
    (await readLoginBody(request('"' + "�".repeat(400) + '"'))).oversized,
    true,
  );
});
test("limiter validates RPC response and forwards daily window with hashed keys", async () => {
  const database = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      assert.equal(name, "consume_camper_login_attempt");
      assert.equal(args.window_seconds, 86400);
      assert.match(args.bucket_key as string, /^[a-f0-9]{64}$/);
      return { data: 20, error: null };
    },
  } as unknown as SupabaseClient;
  assert.equal(
    await consumeLoginAttempt(database, "private-id", 20, 86400),
    20,
  );
  for (const data of [-1, null, "0", 0.5])
    await assert.rejects(
      consumeLoginAttempt(
        {
          rpc: async () => ({ data, error: null }),
        } as unknown as SupabaseClient,
        "key",
        5,
      ),
    );
});
test("credential import validates before writing, dry-runs, and upserts idempotently", async () => {
  let writes = 0;
  const stored = new Map();
  const database = {
    from: (table: string) => ({
      select: () => ({
        eq: (_key: string, id: string) => ({
          maybeSingle: async () => ({
            data: id === "LG-001" ? { id: "camper-1" } : null,
            error: null,
          }),
        }),
      }),
      upsert: async (
        rows: Array<{ camper_id: string; birth_date: string }>,
        options: { onConflict: string },
      ) => {
        assert.equal(table, "camper_login_credentials");
        assert.equal(options.onConflict, "camper_id");
        writes++;
        for (const row of rows) stored.set(row.camper_id, row.birth_date);
        return { error: null };
      },
    }),
  } as unknown as SupabaseClient;
  const csv = 'lg_id,birth_date\n"LG-001","01022550"';
  assert.equal(await importCredentials(csv, database, true), 1);
  assert.equal(writes, 0);
  for (const invalid of [
    csv + "\nLG-001,01022550",
    csv + "\nLG-UNKNOWN,01022550",
    csv + "\nLG-002,31022550",
    "lg_id\nLG-001",
    "lg_id,birth_date,birth_date\nLG-001,01022550,01022550",
  ])
    await assert.rejects(importCredentials(invalid, database));
  assert.equal(writes, 0);
  await importCredentials(csv, database);
  await importCredentials(csv, database);
  assert.equal(stored.size, 1);
  assert.equal(stored.get("camper-1"), "2007-02-01");
});
