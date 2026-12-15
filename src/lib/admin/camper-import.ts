import { parseCsv } from "../../../scripts/csv";

import {
  CamperApiError,
  invalidField,
  readAdminBody,
} from "@/lib/admin/campers";
import { authDatabase } from "@/lib/auth/session";
import type { AdminUser } from "@/lib/auth/types";

const MAX_ROWS = 2000;
const MAX_BYTES = 1024 * 1024;
const LOOKUP_BATCH_SIZE = 100;
const LG_ID = /^[A-Za-z0-9_-]{2,32}$/;

type ImportRow = {
  lg_id: string;
  first_name: string | null;
  last_name: string | null;
  nickname: string | null;
  house_id: string | null;
};

type RowError = { row: number; field: string; message: string };

export function validateCamperCsv(
  csv: ReturnType<typeof parseCsv>,
  houses: ReadonlyMap<string, string>,
) {
  const rows: Array<ImportRow> = [];
  const errors: Array<RowError> = [];
  const seenIds = new Map<string, number>();

  for (const { rowNumber: row, values, fieldCount } of csv.rows) {
    const lgId = values.lg_id;
    const normalizedId = lgId.toLowerCase();
    const firstSeen = seenIds.get(normalizedId);
    if (firstSeen === undefined && LG_ID.test(lgId))
      seenIds.set(normalizedId, row);

    if (fieldCount !== csv.headers.length) {
      errors.push({
        row,
        field: "columns",
        message: "Column count does not match the header.",
      });
      continue;
    }
    if (!LG_ID.test(lgId)) {
      errors.push({
        row,
        field: "lg_id",
        message: "Expected 2–32 letters, digits, underscores, or hyphens.",
      });
      continue;
    }
    if (firstSeen !== undefined) {
      errors.push({
        row,
        field: "lg_id",
        message: `Duplicate LG ID (first seen on row ${firstSeen}).`,
      });
      continue;
    }

    const houseField = (["house_id", "house_name", "house"] as const).find(
      (field) => values[field],
    );
    const houseId = houseField
      ? houses.get(values[houseField].toLowerCase())
      : null;
    if (houseField && !houseId) {
      errors.push({ row, field: houseField, message: "House was not found." });
      continue;
    }

    const invalidFieldName = (
      ["first_name", "last_name", "nickname"] as const
    ).find(
      (field) =>
        values[field]?.includes("\0") ||
        Array.from(values[field] ?? "").length > 100,
    );
    if (invalidFieldName) {
      errors.push({
        row,
        field: invalidFieldName,
        message: "Expected text of at most 100 characters.",
      });
      continue;
    }

    rows.push({
      lg_id: lgId,
      first_name: values.first_name || null,
      last_name: values.last_name || null,
      nickname: values.nickname || null,
      house_id: houseId ?? null,
    });
  }

  return { rows, errors };
}

export async function previewCamperImport(request: Request, admin: AdminUser) {
  const params = new URL(request.url).searchParams;
  const fileName = params.get("fileName")?.trim();
  const rawUpdate = params.get("updateExisting") ?? "false";
  if (!fileName || fileName.includes("\0") || fileName.length > 255) {
    invalidField("fileName", "Provide a filename of 1–255 characters.");
  }
  if (rawUpdate !== "true" && rawUpdate !== "false")
    invalidField("updateExisting", "Expected true or false.");
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "text/csv"
  ) {
    throw new CamperApiError(415, "UNSUPPORTED_MEDIA_TYPE");
  }
  const updateExisting = rawUpdate === "true";
  const text = await readAdminBody(request, MAX_BYTES);
  let csv: ReturnType<typeof parseCsv>;
  try {
    csv = parseCsv(text, { strict: true });
  } catch {
    invalidField("file", "Expected a well-formed CSV with an lg_id column.");
  }
  const supportedHeaders = new Set([
    "lg_id",
    "first_name",
    "last_name",
    "nickname",
    "house_id",
    "house_name",
    "house",
  ]);
  if (
    csv.headers.some((header) => !supportedHeaders.has(header)) ||
    new Set(csv.headers).size !== csv.headers.length
  ) {
    invalidField("headers", "Unexpected or duplicate CSV headers.");
  }
  if (csv.rows.length === 0 || csv.rows.length > MAX_ROWS) {
    invalidField("file", `Expected 1–${MAX_ROWS} data rows.`);
  }

  const database = authDatabase();
  const { data: houses, error: housesError } = await database
    .from("houses")
    .select("id,name");
  if (housesError) throw housesError;
  const houseIds = new Map<string, string>();
  for (const house of houses) {
    houseIds.set(house.name.trim().toLowerCase(), house.id);
    houseIds.set(house.id.toLowerCase(), house.id);
  }

  const { rows, errors } = validateCamperCsv(csv, houseIds);
  const ids = rows.map(({ lg_id }) => lg_id);
  const existing = new Map<string, ImportRow>();
  for (let offset = 0; offset < ids.length; offset += LOOKUP_BATCH_SIZE) {
    const { data, error } = await database
      .from("campers")
      .select("lg_id,first_name,last_name,nickname,house_id")
      .in("lg_id", ids.slice(offset, offset + LOOKUP_BATCH_SIZE));
    if (error) throw error;
    for (const row of data) existing.set(row.lg_id, row);
  }

  const summary = {
    created: 0,
    updated: 0,
    unchanged: 0,
    invalid: errors.length,
    errors,
    updateExisting,
  };
  for (const row of rows) {
    const current = existing.get(row.lg_id);
    if (!current) {
      summary.created++;
    } else if (
      updateExisting &&
      ((row.first_name !== null && row.first_name !== current.first_name) ||
        (row.last_name !== null && row.last_name !== current.last_name) ||
        (row.nickname !== null && row.nickname !== current.nickname) ||
        (row.house_id !== null && row.house_id !== current.house_id))
    ) {
      summary.updated++;
    } else {
      summary.unchanged++;
    }
  }

  const { data: batchId, error } = await database.rpc(
    "admin_preview_camper_import",
    {
      p_admin: admin.id,
      p_file_name: fileName,
      p_summary: summary,
      p_rows: errors.length ? [] : rows,
    },
  );
  if (error) throw error;
  return { batchId, status: "previewed", summary };
}

export async function getCamperImportBatch(admin: AdminUser, batchId: string) {
  let query = authDatabase()
    .from("camper_import_batches")
    .select("id,file_name,status,summary,created_at,committed_at")
    .eq("id", batchId);
  if (admin.adminRole === "staff") query = query.eq("admin_id", admin.id);

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  if (!data) throw new CamperApiError(404, "NOT_FOUND");
  return {
    batchId: data.id,
    fileName: data.file_name,
    status: data.status,
    summary: data.summary,
    createdAt: data.created_at,
    committedAt: data.committed_at,
  };
}

export async function commitCamperImport(admin: AdminUser, batchId: string) {
  const { data: summary, error } = await authDatabase().rpc(
    "admin_commit_camper_import",
    {
      p_admin: admin.id,
      p_batch: batchId,
    },
  );
  if (error?.code === "42501") throw new CamperApiError(403, "FORBIDDEN");
  if (error?.code === "23514" || error?.code === "23503") {
    invalidField(
      "batchId",
      "Preview an error-free file with valid houses before committing.",
    );
  }
  if (error) throw error;
  if (!summary) throw new CamperApiError(404, "NOT_FOUND");
  return { batchId, status: "committed", summary };
}
