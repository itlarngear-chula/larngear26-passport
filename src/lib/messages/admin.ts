import { type NextRequest, NextResponse } from "next/server";
import {
  MESSAGE_CONTENT_MAX_LENGTH,
  readMessageText,
} from "@/config/message-rules";
import {
  AUTH_NO_STORE,
  authError,
  requireAdmin,
  requireSameOrigin,
} from "@/lib/auth/guards";
import { readLoginBody } from "@/lib/auth/login-request";
import { authDatabase } from "@/lib/auth/session";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/;
const ADMIN_CONTENT_LIMIT = 500;
const FIELDS =
  "id,house_id,kind,content,created_at,edited_at,deleted_at,decoration,display_name,camper:campers!messages_author_camper_id_fkey(nickname)";

type Row = {
  id: string;
  kind: "message" | "announcement";
  house_id: string | null;
  content: string;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  decoration: string | null;
  display_name: string | null;
  camper: { nickname: string | null } | null;
};

function item(row: Row) {
  const admin = row.kind === "announcement";
  return {
    id: row.id,
    kind: row.kind,
    content: row.content,
    createdAt: row.created_at,
    editedAt: row.edited_at,
    deletedAt: row.deleted_at,
    target: row.house_id ?? (admin ? "all" : null),
    decoration: row.decoration,
    author: {
      role: admin ? "admin" : "camper",
      displayName: admin
        ? "Larngear Staff"
        : (row.display_name ?? row.camper?.nickname ?? "Camper"),
      avatarKey: null,
    },
  };
}

function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: AUTH_NO_STORE });
}

class RequestError extends Error {
  readonly code: "VALIDATION_ERROR" | "NOT_FOUND";

  constructor(code: RequestError["code"]) {
    super(code);
    this.code = code;
  }
}

function invalid(): never {
  throw new RequestError("VALIDATION_ERROR");
}
function missing(): never {
  throw new RequestError("NOT_FOUND");
}

type Context = { database: ReturnType<typeof authDatabase>; adminId: string };
export async function withAdminMessages(
  request: NextRequest,
  run: (context: Context) => Promise<NextResponse>,
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response;
  if (request.method !== "GET") {
    const origin = requireSameOrigin(request);
    if (!origin.ok) return origin.response;
  }
  try {
    return await run({ database: authDatabase(), adminId: auth.user.id });
  } catch (error) {
    if (error instanceof RequestError) {
      return authError(error.code, error.code === "NOT_FOUND" ? 404 : 400)
        .response;
    }
    console.error("Admin messages operation failed");
    return authError("INTERNAL_ERROR", 500).response;
  }
}

async function input(request: NextRequest) {
  const contentType = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") invalid();
  const { oversized, body } = await readLoginBody(request, 4096);
  if (oversized || !body || typeof body !== "object" || Array.isArray(body))
    invalid();
  return body as Record<string, unknown>;
}

function contentOf(value: unknown, max: number) {
  const parsed = readMessageText(value, "Message", max);
  if ("error" in parsed) invalid();
  return parsed.value;
}

function cursorOf(raw: string) {
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(raw)) invalid();
  try {
    const value: unknown = JSON.parse(
      Buffer.from(raw, "base64url").toString("utf8"),
    );
    if (!Array.isArray(value) || value.length !== 2) invalid();
    const [createdAt, id] = value;
    if (
      typeof createdAt !== "string" ||
      !TIMESTAMP.test(createdAt) ||
      !Number.isFinite(Date.parse(createdAt)) ||
      typeof id !== "string" ||
      !UUID.test(id)
    )
      invalid();
    const date = createdAt.slice(0, 10);
    const utcDate = new Date(date + "T00:00:00Z");
    if (date.startsWith("0000") || utcDate.toISOString().slice(0, 10) !== date)
      invalid();
    return { createdAt, id };
  } catch {
    return invalid();
  }
}

export async function listMessages(
  request: NextRequest,
  { database }: Context,
) {
  const params = request.nextUrl.searchParams;
  const target = params.get("target");
  const kind = params.get("kind");
  const deleted = params.get("includeDeleted");
  const rawLimit = params.get("limit") ?? "20";
  const before = params.get("before");
  if (target !== null && target !== "all" && !UUID.test(target)) invalid();
  if (kind !== null && kind !== "message" && kind !== "announcement") invalid();
  if (deleted !== null && deleted !== "true" && deleted !== "false") invalid();
  if (!/^(?:[1-9][0-9]?|100)$/.test(rawLimit)) invalid();
  const limit = Number(rawLimit);
  let query = database.from("messages").select(FIELDS);
  if (target === "all")
    query = query.is("house_id", null).eq("kind", "announcement");
  else if (target !== null) query = query.eq("house_id", target);
  if (kind !== null) query = query.eq("kind", kind);
  if (deleted !== "true") query = query.is("deleted_at", null);
  if (before !== null) {
    const { createdAt, id } = cursorOf(before);
    query = query.or(
      `created_at.lt.${createdAt},and(created_at.eq.${createdAt},id.lt.${id})`,
    );
  }
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (error || !data) throw new Error("Message list failed");
  const rows = (data as unknown as Array<Row>).slice(0, limit);
  const last = rows.at(-1);
  const nextCursor =
    data.length > limit && last
      ? Buffer.from(JSON.stringify([last.created_at, last.id])).toString(
          "base64url",
        )
      : null;
  return json({ items: rows.map(item), nextCursor });
}

export async function listTargets({ database }: Context) {
  const { data, error } = await database
    .from("houses")
    .select("id,name")
    .order("name")
    .order("id");
  if (error || !data) throw new Error("House targets failed");
  return json({ targets: [{ id: "all", name: "All houses" }, ...data] });
}

export async function createAnnouncement(
  request: NextRequest,
  { database, adminId }: Context,
) {
  const body = await input(request);
  const target = body.target;
  if (typeof target !== "string" || (target !== "all" && !UUID.test(target)))
    invalid();
  const content = contentOf(body.content, ADMIN_CONTENT_LIMIT);
  const { data, error } = await database
    .from("messages")
    .insert({
      kind: "announcement",
      house_id: target === "all" ? null : target,
      author_admin_id: adminId,
      content,
    })
    .select(FIELDS)
    .single();
  if (
    error?.code === "23503" &&
    error.message.includes('"messages_house_id_fkey"')
  )
    missing();
  if (error || !data) throw new Error("Announcement insert failed");
  return json({ item: item(data as unknown as Row) }, 201);
}

export async function editMessage(
  request: NextRequest,
  id: string,
  { database }: Context,
) {
  if (!UUID.test(id)) invalid();
  const body = await input(request);
  const { data: current, error: lookupError } = await database
    .from("messages")
    .select("decoration")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (lookupError) throw new Error("Message lookup failed");
  if (!current) missing();
  const content = contentOf(
    body.content,
    current.decoration === null
      ? ADMIN_CONTENT_LIMIT
      : MESSAGE_CONTENT_MAX_LENGTH,
  );
  const { data, error } = await database
    .from("messages")
    .update({ content, edited_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null)
    .select(FIELDS)
    .maybeSingle();
  if (error) throw new Error("Message edit failed");
  if (!data) missing();
  return json({ item: item(data as unknown as Row) });
}

export async function deleteMessage(
  id: string,
  { database, adminId }: Context,
) {
  if (!UUID.test(id)) invalid();
  const { data, error } = await database
    .from("messages")
    .update({
      deleted_at: new Date().toISOString(),
      deleted_by_admin_id: adminId,
    })
    .eq("id", id)
    .is("deleted_at", null)
    .select("id")
    .maybeSingle();
  if (error) throw new Error("Message deletion failed");
  if (!data) missing();
  return new NextResponse(null, { status: 204, headers: AUTH_NO_STORE });
}
