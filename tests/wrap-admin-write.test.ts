import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { NextRequest } from "next/server";

const snapshotId = "00000000-0000-4000-8000-000000000001";
const adminId = "00000000-0000-4000-8000-000000000002";
const validSlides = [{ id: "score", type: "game_score", points: 0 }];
const timestamp = "2026-12-18T09:00:00Z";

let rpcError: { code: string } | null = null;
let allowed = true;
const mutateSnapshot = mock.fn(
  (name: string, args: Record<string, unknown>) => {
    assert.equal(name, "mutate_wrap_snapshot");
    return {
      single: async () => ({
        error: rpcError,
        data: rpcError
          ? null
          : {
              id: snapshotId,
              house_id: "house",
              version: 1,
              status:
                args.p_action === "edit"
                  ? "draft"
                  : args.p_action === "publish"
                    ? "published"
                    : "archived",
              slides: validSlides,
              generated_at: timestamp,
              updated_at: timestamp,
              published_at: timestamp,
              published_by: adminId,
            },
      }),
    };
  },
);

mock.module("@/lib/auth/guards", {
  namedExports: {
    AUTH_NO_STORE: { "Cache-Control": "no-store" },
    requireAdmin: async () =>
      allowed
        ? { ok: true, user: { id: adminId } }
        : { ok: false, response: Response.json({}, { status: 403 }) },
    requireSameOrigin: (request: Request) =>
      request.headers.get("Origin") === new URL(request.url).origin
        ? { ok: true }
        : { ok: false, response: Response.json({}, { status: 403 }) },
    authError: (code: string, status: number) => ({
      response: Response.json({ error: { code } }, { status }),
    }),
  },
});

const secondHouseId = "00000000-0000-4000-8000-000000000003";
const readStats = mock.fn(async (args: Record<string, unknown>) => ({
  error: null,
  data: [snapshotId, secondHouseId]
    .filter((id) => args.p_house_id === null || id === args.p_house_id)
    .map((id) => ({
      house_id: id,
      house_name: "Sample house",
      waste_sorting_points: 25,
      message_count: 0,
    })),
}));
const saveDrafts = mock.fn(async (args: Record<string, unknown>) => ({
  error: null,
  data: (
    args.p_drafts as Array<{ house_id: string; slides: Array<unknown> }>
  ).map((draft) => ({
    ...draft,
    id: draft.house_id,
    version: 2,
    status: "draft",
    generated_at: timestamp,
    updated_at: timestamp,
  })),
}));

mock.module("@/lib/auth/session", {
  namedExports: {
    authDatabase: () => ({
      rpc: (name: string, args: Record<string, unknown>) => {
        if (name === "read_wrap_house_stats") return readStats(args);
        if (name === "save_wrap_drafts") return saveDrafts(args);
        return mutateSnapshot(name, args);
      },
      from: (table: string) => {
        assert.equal(table, "wrap_settings");
        return {
          update: (data: unknown) => ({
            eq: (key: string, value: number) => {
              assert.deepEqual([key, value], ["id", 1]);
              return {
                select: () => ({ single: async () => ({ error: null, data }) }),
              };
            },
          }),
        };
      },
    }),
  },
});

const { PATCH: edit } =
  await import("@/app/api/admin/wrap/snapshots/[id]/route");
const { POST: publish } =
  await import("@/app/api/admin/wrap/snapshots/[id]/publish/route");
const { POST: unpublish } =
  await import("@/app/api/admin/wrap/snapshots/[id]/unpublish/route");
const { PATCH: updateSettings } =
  await import("@/app/api/admin/wrap/settings/route");

function request(
  path: string,
  body?: unknown,
  origin = "https://camp.example",
) {
  return new NextRequest(`https://camp.example/api/admin/wrap/${path}`, {
    method: body === undefined ? "POST" : "PATCH",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const context = { params: Promise.resolve({ id: snapshotId }) };

test("Admin Wrap mutations enforce origin and role, validate input, and map database conflicts", async () => {
  const url = `snapshots/${snapshotId}`;
  allowed = false;
  assert.equal((await publish(request(`${url}/publish`), context)).status, 403);
  allowed = true;
  assert.equal(
    (
      await edit(
        request(url, { slides: validSlides }, "https://other.example"),
        context,
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await edit(
        request(url, { slides: [{ id: "bad", type: "staff_letter" }] }),
        context,
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await edit(
        request(url, { slides: [{ ...validSlides[0], points: -1 }] }),
        context,
      )
    ).status,
    400,
  );
  assert.equal(mutateSnapshot.mock.callCount(), 0);

  const edited = await edit(request(url, { slides: validSlides }), context);
  assert.equal(edited.status, 200);
  assert.equal((await edited.json()).slides[0].points, 0);
  assert.deepEqual(mutateSnapshot.mock.calls[0].arguments, [
    "mutate_wrap_snapshot",
    {
      p_snapshot_id: snapshotId,
      p_admin_id: adminId,
      p_action: "edit",
      p_slides: validSlides,
    },
  ]);

  const published = await publish(request(`${url}/publish`), context);
  assert.equal((await published.json()).status, "published");
  const archived = await unpublish(request(`${url}/unpublish`), context);
  assert.equal((await archived.json()).status, "archived");

  rpcError = { code: "PW409" };
  const conflict = await edit(request(url, { slides: validSlides }), context);
  assert.equal(conflict.status, 409);
  assert.equal((await conflict.json()).error.code, "CONFLICT");
  rpcError = { code: "P0002" };
  assert.equal((await publish(request(`${url}/publish`), context)).status, 404);
  rpcError = null;
});

test("Admin Wrap settings accept explicit timezones and null", async () => {
  for (const opensAt of ["2026-12-18T09:00:00", "2026-02-30T00:00:00Z"]) {
    assert.equal(
      (await updateSettings(request("settings", { isOpen: true, opensAt })))
        .status,
      400,
    );
  }
  for (const opensAt of ["2026-12-18T16:00:00+07:00", null]) {
    const settings = { isOpen: true, opensAt };
    const response = await updateSettings(request("settings", settings));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), settings);
  }
});

const { POST: generate } = await import("@/app/api/admin/wrap/generate/route");

test("Generate Wrap drafts enforces authorization and accepts one house or all houses", async () => {
  function generateRequest(body?: unknown, origin = "https://camp.example") {
    return new NextRequest("https://camp.example/api/admin/wrap/generate", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  allowed = false;
  assert.equal((await generate(generateRequest())).status, 403);
  allowed = true;
  assert.equal(
    (await generate(generateRequest({}, "https://other.example"))).status,
    403,
  );
  assert.equal(
    (await generate(generateRequest({ houseId: null }))).status,
    400,
  );
  assert.equal(
    (await generate(generateRequest({ houseId: "invalid" }))).status,
    400,
  );
  assert.equal(
    (await generate(generateRequest({ target: "all" }))).status,
    400,
  );
  assert.equal(readStats.mock.callCount(), 0);

  const missing = await generate(generateRequest({ houseId: adminId }));
  assert.equal(missing.status, 404);
  assert.equal(saveDrafts.mock.callCount(), 0);

  const single = await generate(generateRequest({ houseId: snapshotId }));
  assert.equal(single.status, 200);
  assert.equal(single.headers.get("cache-control"), "no-store");
  const { snapshots } = await single.json();
  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0].houseId, snapshotId);
  assert.equal(snapshots[0].status, "draft");
  assert.equal(snapshots[0].slides.length, 7);
  assert.equal(
    snapshots[0].slides.find(
      (slide: { id: string }) => slide.id === "game-score",
    ).points,
    null,
  );
  assert.equal(
    snapshots[0].slides.find(
      (slide: { id: string }) => slide.id === "house-messages",
    ).count,
    0,
  );

  for (const body of [{ houseId: "all" }, {}, undefined]) {
    const all = await generate(generateRequest(body));
    assert.equal(all.status, 200);
    assert.equal((await all.json()).snapshots.length, 2);
  }
});
