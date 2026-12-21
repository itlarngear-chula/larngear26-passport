import type { NextRequest } from "next/server";
import { authDatabase } from "@/lib/auth/session";
import {
  adminJson,
  CamperApiError,
  invalidField,
  readAdminJson,
  requireUuid,
  UUID,
  readAdminBody,
} from "@/lib/admin/campers";
import { dbError, sources } from "./service";
import { parseGearCsv, validBase } from "./csv";

function operation(body: Record<string, unknown>) {
  return requireUuid(String(body.operationId), "operationId");
}
const ledgerColumns =
  "id,operationId:operation_id,houseId:house_id,amount,balanceAfter:balance_after,source,sourceRef:source_ref,adminId:admin_id,reason,createdAt:created_at";
export async function balances() {
  const { data, error } = await authDatabase()
    .from("gear_accounts")
    .select(
      "houseId:house_id,balance,updatedAt:updated_at,house:houses!inner(name)",
    )
    .order("house_id");
  dbError(error);
  return adminJson({
    items: (data ?? []).map(({ house, ...account }) => ({
      ...account,
      houseName: (Array.isArray(house) ? house[0] : house)?.name,
    })),
  });
}
export async function history(request: NextRequest) {
  const q = request.nextUrl.searchParams,
    house = q.get("houseId"),
    source = q.get("source"),
    scopes = q.getAll("scope"),
    limit = Number(q.get("limit") ?? 25);
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    scopes.length > 1 ||
    (scopes.length === 1 && scopes[0] !== "admin") ||
    (source !== null && !sources.includes(source)) ||
    (house !== null && !UUID.test(house))
  )
    throw new CamperApiError(400, "INVALID_QUERY");
  let query = authDatabase()
    .from("gear_transactions")
    .select(ledgerColumns)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (scopes[0] === "admin")
    query = query.in("source", ["base_activity", "manual"]);
  if (house) query = query.eq("house_id", house);
  if (source) query = query.eq("source", source);
  if (q.has("cursor")) {
    const [date, id, ...extra] = Buffer.from(q.get("cursor") ?? "", "base64url")
      .toString()
      .split("|");
    if (
      extra.length ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(
        date,
      ) ||
      Number.isNaN(Date.parse(date)) ||
      !UUID.test(id)
    )
      throw new CamperApiError(400, "INVALID_QUERY");
    query = query.or(
      "created_at.lt." +
        date +
        ",and(created_at.eq." +
        date +
        ",id.lt." +
        id +
        ")",
    );
  }
  const { data, error } = await query;
  if (error && ["22007", "22008", "22009"].includes(error.code))
    throw new CamperApiError(400, "INVALID_QUERY");
  dbError(error);
  const items = (data ?? []).slice(0, limit),
    last = items.at(-1);
  return adminJson({
    items,
    nextCursor:
      data && data.length > limit && last
        ? Buffer.from(last.createdAt + "|" + last.id).toString("base64url")
        : null,
  });
}
export async function adjustment(req: Request, admin: string) {
  const b = await readAdminJson(req);
  if (
    !Number.isSafeInteger(b.amount) ||
    b.amount === 0 ||
    typeof b.reason !== "string" ||
    !b.reason.trim()
  )
    invalidField("adjustment", "Expected a signed nonzero amount and a reason");
  const op = operation(b);
  const { data, error } = await authDatabase()
    .rpc("apply_gear_transaction", {
      p_house_id: requireUuid(String(b.houseId), "houseId"),
      p_operation_id: op,
      p_amount: b.amount,
      p_source: "manual",
      p_source_ref: op,
      p_admin_id: admin,
      p_reason: b.reason,
    })
    .select(ledgerColumns)
    .single();
  dbError(error);
  return adminJson({ transaction: data }, 201);
}
export async function baseTarget(houseId: string, base: string) {
  requireUuid(houseId, "houseId");
  if (!validBase(base)) invalidField("base", "Expected a valid base");
  const db = authDatabase();
  const account = await db
    .from("gear_accounts")
    .select("house_id")
    .eq("house_id", houseId)
    .maybeSingle();
  dbError(account.error);
  if (!account.data) throw new CamperApiError(404, "HOUSE_NOT_FOUND");
  const { data, error } = await db.rpc("gear_source_total", {
    p_house: houseId,
    p_source: "base_activity",
    p_ref: base,
  });
  dbError(error);
  return adminJson({ targetGear: data });
}
export async function baseEntry(
  req: Request,
  admin: string,
  houseId: string,
  base: string,
) {
  const b = await readAdminJson(req);
  if (
    !validBase(base) ||
    !Number.isSafeInteger(b.targetGear) ||
    Number(b.targetGear) < 0
  )
    invalidField(
      "targetGear",
      "Expected a valid base and a nonnegative whole target",
    );
  if (
    b.previousTarget !== undefined &&
    (!Number.isSafeInteger(b.previousTarget) || Number(b.previousTarget) < 0)
  ) {
    invalidField("previousTarget", "Expected a nonnegative whole target");
  }
  const { data, error } = await authDatabase().rpc("set_gear_target", {
    p_house: requireUuid(houseId, "houseId"),
    p_source: "base_activity",
    p_ref: base,
    p_admin: admin,
    p_operation: operation(b),
    p_target: b.targetGear,
    ...(b.previousTarget === undefined ? {} : { p_expected: b.previousTarget }),
  });
  dbError(error);
  return adminJson(data);
}
export async function preview(req: NextRequest, admin: string) {
  const contentType = req.headers.get("content-type") ?? "";
  const max = 512 * 1024;
  const body = await readAdminBody(req, max);
  let csv = body;
  if (contentType.startsWith("multipart/form-data")) {
    let form: FormData;
    try {
      form = await new Response(body, {
        headers: { "content-type": contentType },
      }).formData();
    } catch {
      invalidField("file", "Invalid form data");
    }
    const file = form.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".csv"))
      invalidField("file", "Upload a CSV file");
    csv = await file.text();
  } else if (contentType.split(";")[0] !== "text/csv") {
    invalidField("file", "Expected a CSV upload");
  }
  const db = authDatabase();
  const { data: houses, error } = await db.from("houses").select("id,name");
  dbError(error);
  const parsed = parseGearCsv(csv, houses ?? []);
  const reply = await db.rpc("preview_gear_import", {
    p_admin: admin,
    p_rows: parsed.rows,
    p_errors: parsed.errors,
  });
  dbError(reply.error);
  return adminJson({ ...reply.data, pending: parsed.pending });
}
export async function commit(req: Request, admin: string, batch: string) {
  const b = await readAdminJson(req);
  const { data, error } = await authDatabase().rpc("commit_gear_import", {
    p_admin: admin,
    p_batch: requireUuid(batch, "batchId"),
    p_operation: operation(b),
  });
  dbError(error, "BATCH_NOT_FOUND");
  return adminJson(data);
}
