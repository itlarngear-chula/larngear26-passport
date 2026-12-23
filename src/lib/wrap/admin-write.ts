import { type NextRequest, NextResponse } from "next/server";
import { requireAdminPermission } from "@/lib/admin/permissions";
import { validateAdminSlides } from "@/components/wrap/admin/wrap-admin-validation";
import { AUTH_NO_STORE, authError, requireSameOrigin } from "@/lib/auth/guards";
import { authDatabase } from "@/lib/auth/session";
import {
  KNOWN_WRAP_SLIDE_TYPES,
  type AdminGenerateWrapResponse,
  type AdminWrapSettings,
  type WrapSlide,
} from "@/types/wrap";
import { mapSnapshot } from "./admin-read";
import { generateWrapDrafts } from "./generate";

type Action = "edit" | "publish" | "unpublish";
type Database = ReturnType<typeof authDatabase>;

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const ISO_TIMESTAMP =
  /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;

const textFields = [
  "title",
  "swipeHint",
  "houseName",
  "headline",
  "subline",
  "label",
  "unit",
  "teaser",
  "tapHint",
  "text",
  "signoff",
  "subtitle",
  "message",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasSlideShape(value: unknown): value is WrapSlide {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !value.id.trim() ||
    typeof value.type !== "string" ||
    !KNOWN_WRAP_SLIDE_TYPES.some((type) => type === value.type) ||
    (value.hidden !== undefined && typeof value.hidden !== "boolean") ||
    (value.overriddenFields !== undefined &&
      (!Array.isArray(value.overriddenFields) ||
        !value.overriddenFields.every((field) => typeof field === "string"))) ||
    textFields.some(
      (key) => value[key] !== undefined && typeof value[key] !== "string",
    )
  )
    return false;

  if (value.type === "camp_intro") return typeof value.houseName === "string";
  if (value.type === "staff_letter") {
    return typeof value.text === "string" && typeof value.signoff === "string";
  }
  return true;
}

async function readBody(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function invalid(details: Record<string, string>) {
  return NextResponse.json(
    { error: { code: "VALIDATION_ERROR", details } },
    {
      status: 400,
      headers: AUTH_NO_STORE,
    },
  );
}

function parseSettings(body: unknown): AdminWrapSettings | null {
  if (!isRecord(body) || typeof body.isOpen !== "boolean") return null;
  if (body.opensAt === null) return { isOpen: body.isOpen, opensAt: null };
  if (typeof body.opensAt !== "string") return null;

  const date = ISO_TIMESTAMP.exec(body.opensAt)?.[1];
  const milliseconds = Date.parse(body.opensAt);
  if (!date || !Number.isFinite(milliseconds)) return null;
  const midnight = new Date(`${date}T00:00:00Z`);
  if (midnight.toISOString().slice(0, 10) !== date) return null;
  return { isOpen: body.isOpen, opensAt: body.opensAt };
}

async function withAdminWrite(
  request: NextRequest,
  permission: "wrap.edit" | "wrap.publish",
  action: (database: Database, adminId: string) => Promise<NextResponse>,
) {
  const auth = await requireAdminPermission(request, permission);
  if (!auth.ok) return auth.response;
  const origin = requireSameOrigin(request);
  if (!origin.ok) return origin.response;

  try {
    return await action(authDatabase(), auth.user.id);
  } catch (error) {
    console.error("Admin Wrap mutation failed", error);
    return authError("INTERNAL_ERROR", 500).response;
  }
}

export function writeWrapSnapshot(
  request: NextRequest,
  id: string,
  action: Action,
) {
  const permission = action === "edit" ? "wrap.edit" : "wrap.publish";
  return withAdminWrite(request, permission, async (database, adminId) => {
    if (!UUID.test(id)) return invalid({ id: "Expected a snapshot UUID." });
    let slides: Array<WrapSlide> | undefined;
    if (action === "edit") {
      const body = await readBody(request);
      if (
        !isRecord(body) ||
        !Array.isArray(body.slides) ||
        !body.slides.every(hasSlideShape)
      ) {
        return invalid({ slides: "Expected an array of Wrap slides." });
      }
      slides = body.slides;
      if (new Set(slides.map((slide) => slide.id)).size !== slides.length) {
        return invalid({ slides: "Slide IDs must be unique." });
      }
      // Media must be files in this project's Wrap bucket.
      const errors = validateAdminSlides(
        slides,
        process.env.SUPABASE_URL ?? "",
      );
      if (Object.keys(errors).length) return invalid(errors);
    }

    const { data, error } = await database
      .rpc("mutate_wrap_snapshot", {
        p_snapshot_id: id,
        p_admin_id: adminId,
        p_action: action,
        ...(slides ? { p_slides: slides } : {}),
      })
      .single();
    if (error?.code === "P0002") return authError("NOT_FOUND", 404).response;
    if (error?.code === "PW400") return invalid({ slides: error.message });
    if (error?.code === "PW409") {
      return NextResponse.json(
        { error: { code: "CONFLICT" } },
        {
          status: 409,
          headers: AUTH_NO_STORE,
        },
      );
    }
    if (error || !data) throw new Error("Could not mutate Wrap snapshot");
    return NextResponse.json(
      mapSnapshot(data as Parameters<typeof mapSnapshot>[0]),
      {
        headers: AUTH_NO_STORE,
      },
    );
  });
}

export function writeWrapSettings(request: NextRequest) {
  return withAdminWrite(request, "wrap.publish", async (database, adminId) => {
    const settings = parseSettings(await readBody(request));
    if (!settings)
      return invalid({
        settings:
          "Expected isOpen and an ISO 8601 opensAt with a timezone, or null.",
      });
    const { data, error } = await database
      .rpc("update_wrap_settings", {
        p_admin_id: adminId,
        p_is_open: settings.isOpen,
        p_opens_at: settings.opensAt,
      })
      .single();
    if (error || !data) throw new Error("Could not update Wrap settings");
    const row = data as { is_open: boolean; opens_at: string | null };
    return NextResponse.json(
      { isOpen: row.is_open, opensAt: row.opens_at },
      {
        headers: AUTH_NO_STORE,
      },
    );
  });
}

export function generateAdminWrap(request: NextRequest) {
  return withAdminWrite(request, "wrap.edit", async (database, adminId) => {
    const body = request.body === null ? {} : await readBody(request);
    if (!isRecord(body) || Object.keys(body).some((key) => key !== "houseId")) {
      return invalid({ houseId: 'Expected a house UUID or "all".' });
    }

    const target = body.houseId;
    if (
      target !== undefined &&
      target !== "all" &&
      (typeof target !== "string" || !UUID.test(target))
    ) {
      return invalid({ houseId: 'Expected a house UUID or "all".' });
    }

    const houseId = target === undefined || target === "all" ? null : target;
    const snapshots = await generateWrapDrafts(houseId, adminId, database);
    if (houseId !== null && snapshots.length === 0) {
      return authError("NOT_FOUND", 404).response;
    }
    return NextResponse.json(
      { snapshots } satisfies AdminGenerateWrapResponse,
      {
        headers: AUTH_NO_STORE,
      },
    );
  });
}
