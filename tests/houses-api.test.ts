import assert from "node:assert/strict";
import test from "node:test";
import {
  HOUSE_MEMBERS_DEFAULT_LIMIT,
  HOUSE_MEMBERS_MAX_LIMIT,
  HOUSE_MEMBERS_MAX_OFFSET,
  fetchMyHouse,
  fetchMyHouseMembers,
  mapHouseMemberRow,
  parseMembersPagination,
} from "@/lib/houses/house";

test("parseMembersPagination applies defaults and validates bounds", () => {
  const defaults = parseMembersPagination(new URLSearchParams());
  assert.deepEqual(defaults, {
    ok: true,
    value: { limit: HOUSE_MEMBERS_DEFAULT_LIMIT, offset: 0 },
  });

  const valid = parseMembersPagination(
    new URLSearchParams({ limit: "50", offset: "100" }),
  );
  assert.deepEqual(valid, { ok: true, value: { limit: 50, offset: 100 } });

  const badZero = parseMembersPagination(new URLSearchParams({ limit: "0" }));
  assert.equal(badZero.ok, false);
  if (!badZero.ok) assert.ok(badZero.details.limit);

  const overMax = parseMembersPagination(
    new URLSearchParams({ limit: String(HOUSE_MEMBERS_MAX_LIMIT + 1) }),
  );
  assert.equal(overMax.ok, false);
  if (!overMax.ok) assert.ok(overMax.details.limit);

  const negativeOffset = parseMembersPagination(
    new URLSearchParams({ offset: "-1" }),
  );
  assert.equal(negativeOffset.ok, false);
  if (!negativeOffset.ok) assert.ok(negativeOffset.details.offset);

  const overOffset = parseMembersPagination(
    new URLSearchParams({ offset: String(HOUSE_MEMBERS_MAX_OFFSET + 1) }),
  );
  assert.equal(overOffset.ok, false);
  if (!overOffset.ok) assert.ok(overOffset.details.offset);

  const nonNumeric = parseMembersPagination(
    new URLSearchParams({ limit: "abc", offset: "1.5" }),
  );
  assert.equal(nonNumeric.ok, false);
  if (!nonNumeric.ok) {
    assert.ok(nonNumeric.details.limit);
    assert.ok(nonNumeric.details.offset);
  }
});

test("fetchMyHouse returns null house cleanly when camper has no house", async () => {
  let queried = false;
  const fakeDb = {
    from() {
      queried = true;
      throw new Error("Should not query DB when houseId is null");
    },
  };

  const result = await fetchMyHouse(null, fakeDb as never);
  assert.equal(queried, false);
  assert.deepEqual(result, { house: null });
});

test("fetchMyHouse maps house details and handles missing row", async () => {
  const calls: Array<{ table: string; column: string; value: string }> = [];
  const fakeDb = {
    from(table: string) {
      return {
        select() {
          return {
            eq(column: string, value: string) {
              calls.push({ table, column, value });
              return {
                async maybeSingle() {
                  if (value === "house-1") {
                    return {
                      data: {
                        id: "house-1",
                        name: "บ้านเกียร์ทอง",
                        color: "#F59E0B",
                        theme_key: "golden-gear",
                        description: "บ้านสายลุย",
                        motto: "ไปด้วยกันไปได้ไกล",
                        image_reference: "/houses/golden-gear.png",
                      },
                      error: null,
                    };
                  }
                  return { data: null, error: null };
                },
              };
            },
          };
        },
      };
    },
  };

  const found = await fetchMyHouse("house-1", fakeDb as never);
  assert.deepEqual(found, {
    house: {
      id: "house-1",
      name: "บ้านเกียร์ทอง",
      color: "#F59E0B",
      themeKey: "golden-gear",
      description: "บ้านสายลุย",
      motto: "ไปด้วยกันไปได้ไกล",
      imageReference: "/houses/golden-gear.png",
    },
  });
  assert.deepEqual(calls[0], {
    table: "houses",
    column: "id",
    value: "house-1",
  });

  const missing = await fetchMyHouse("house-missing", fakeDb as never);
  assert.deepEqual(missing, { house: null });
});

test("fetchMyHouseMembers returns empty response cleanly when camper has no house", async () => {
  let queried = false;
  const fakeDb = {
    from() {
      queried = true;
      throw new Error("Should not query DB when houseId is null");
    },
  };

  const result = await fetchMyHouseMembers(
    null,
    { limit: 20, offset: 0 },
    fakeDb as never,
  );
  assert.equal(queried, false);
  assert.deepEqual(result, {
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

test("fetchMyHouseMembers queries house_members_public scoped to session houseId with stable pagination for 100+ members", async () => {
  const recorded: {
    table?: string;
    select?: string;
    filter?: [string, string];
    orders: Array<[string, Record<string, unknown>]>;
    range?: [number, number];
  } = { orders: [] };

  const fakeRows = Array.from({ length: 50 }, (_, index) => ({
    id: `camper-${String(index + 1).padStart(3, "0")}`,
    display_name: `Camper ${String(index + 1).padStart(3, "0")}`,
    avatar_key: `avatar-${(index % 4) + 1}`,
    // Simulate unexpected extra columns to verify strict projection strips them
    lg_id: `LG-0${index}`,
    first_name: "Secret",
    department: "Computer",
  }));

  const fakeDb = {
    from(table: string) {
      recorded.table = table;
      return {
        select(columns: string) {
          recorded.select = columns;
          return {
            eq(column: string, value: string) {
              recorded.filter = [column, value];
              const chain = {
                order(col: string, opts: Record<string, unknown>) {
                  recorded.orders.push([col, opts]);
                  return chain;
                },
                async range(from: number, to: number) {
                  recorded.range = [from, to];
                  const slice = from === 0 ? fakeRows : fakeRows.slice(0, 25);
                  return { data: slice, count: 125, error: null };
                },
              };
              return chain;
            },
          };
        },
      };
    },
  };

  const firstPage = await fetchMyHouseMembers(
    "house-99",
    { limit: 50, offset: 0 },
    fakeDb as never,
  );

  assert.equal(recorded.table, "house_members_public");
  assert.equal(recorded.select, "id,display_name,avatar_key");
  assert.deepEqual(recorded.filter, ["house_id", "house-99"]);
  assert.deepEqual(recorded.orders, [
    ["display_name", { ascending: true, nullsFirst: false }],
    ["id", { ascending: true }],
  ]);
  assert.deepEqual(recorded.range, [0, 49]);
  assert.equal(firstPage.hasHouse, true);
  assert.equal(firstPage.members.length, 50);
  assert.deepEqual(firstPage.pagination, {
    limit: 50,
    offset: 0,
    total: 125,
    hasMore: true,
    nextOffset: 50,
  });

  // Verify strict projection: no lg_id / first_name / department leaked
  assert.deepEqual(Object.keys(firstPage.members[0]).sort(), [
    "avatarKey",
    "displayName",
    "id",
  ]);

  const lastPage = await fetchMyHouseMembers(
    "house-99",
    { limit: 50, offset: 100 },
    fakeDb as never,
  );
  assert.deepEqual(lastPage.pagination, {
    limit: 50,
    offset: 100,
    total: 125,
    hasMore: false,
    nextOffset: null,
  });
});

test("mapHouseMemberRow returns only approved public fields", () => {
  const mapped = mapHouseMemberRow({
    id: "c-1",
    display_name: "Nong A",
    avatar_key: null,
    // Extra properties passed at runtime
    ...({ lg_id: "LG-001", house_id: "h-1", first_name: "Real" } as Record<
      string,
      unknown
    >),
  });

  assert.deepEqual(mapped, {
    id: "c-1",
    displayName: "Nong A",
    avatarKey: null,
  });
});

test("fetchMyHouseMembers returns empty page instead of 500 when offset is past the end (PGRST103)", async () => {
  const fakeDb = {
    from() {
      return {
        select(_columns: string, opts?: { head?: boolean }) {
          return {
            eq() {
              if (opts?.head) {
                return Promise.resolve({ count: 12, error: null });
              }
              const chain = {
                order() {
                  return chain;
                },
                async range() {
                  return {
                    data: null,
                    count: null,
                    error: {
                      code: "PGRST103",
                      message: "Requested range not satisfiable",
                    },
                  };
                },
              };
              return chain;
            },
          };
        },
      };
    },
  };

  const page = await fetchMyHouseMembers(
    "house-99",
    { limit: 20, offset: 100 },
    fakeDb as never,
  );
  assert.deepEqual(page, {
    members: [],
    pagination: {
      limit: 20,
      offset: 100,
      total: 12,
      hasMore: false,
      nextOffset: null,
    },
    hasHouse: true,
  });
});
