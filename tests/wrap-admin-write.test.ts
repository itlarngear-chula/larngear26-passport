import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { NextRequest } from "next/server";

const snapshotId = "00000000-0000-4000-8000-000000000001";
const adminId = "00000000-0000-4000-8000-000000000002";
const validSlides = [{ id: "score", type: "game_score", points: 0 }];
const timestamp = "2026-12-18T09:00:00Z";

let rpcError: { code: string; message?: string } | null = null;
let allowed = true;
let adminRole: "staff" | "super_admin" = "super_admin";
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
        ? { ok: true, user: { id: adminId, adminRole } }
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

mock.module("@/lib/auth/session", {
  namedExports: {
    authDatabase: () => ({
      rpc: (name: string, args: Record<string, unknown>) => {
        if (name === "update_wrap_settings") {
          assert.equal(args.p_admin_id, adminId);
          return {
            single: async () => ({
              error: null,
              data: { is_open: args.p_is_open, opens_at: args.p_opens_at },
            }),
          };
        }
        return mutateSnapshot(name, args);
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
  adminRole = "staff";
  assert.equal((await publish(request(`${url}/publish`), context)).status, 403);
  assert.equal(
    (await unpublish(request(`${url}/unpublish`), context)).status,
    403,
  );
  assert.equal(
    (await updateSettings(request("settings", { isOpen: true, opensAt: null })))
      .status,
    403,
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

  adminRole = "super_admin";
  const published = await publish(request(`${url}/publish`), context);
  assert.equal((await published.json()).status, "published");
  const archived = await unpublish(request(`${url}/unpublish`), context);
  assert.equal((await archived.json()).status, "archived");

  rpcError = { code: "PW400", message: "Only editable fields may change" };
  const protectedEdit = await edit(
    request(url, { slides: validSlides }),
    context,
  );
  assert.equal(protectedEdit.status, 400);
  assert.equal(
    (await protectedEdit.json()).error.details.slides,
    "Only editable fields may change",
  );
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
