import {
  ADMIN_PERMISSIONS,
  type AdminPermission,
} from "@/config/admin-permissions";
import {
  computeMockSummary,
  createMockAuditEntries,
  createMockCampers,
  createMockHouses,
  MOCK_ADMIN_STAFF,
  MOCK_ADMIN_SUPER,
  MOCK_IMPORT_PREVIEW_WITH_ERRORS,
  MOCK_SUMMARY_ZERO,
} from "@/mocks/admin/fixtures";
import {
  AdminApiError,
  type AdminAccountItem,
  type AdminAccountMutationResponse,
  type AdminAuditAction,
  type AdminAuditEntry,
  type AdminAuditValue,
  type AdminCamper,
  type AdminCamperSort,
  type AdminCreateAdminRequest,
  type AdminDashboardSummary,
  type AdminDeactivateCamperRequest,
  type AdminGetCamperResponse,
  type AdminGetHouseParams,
  type AdminGetHouseResponse,
  type AdminHouse,
  type AdminImportBatchDetail,
  type AdminImportCommitResponse,
  type AdminImportPreviewOptions,
  type AdminImportPreviewResponse,
  type AdminImportReviewChange,
  type AdminImportRowError,
  type AdminListAdminsResponse,
  type AdminListAuditParams,
  type AdminListAuditResponse,
  type AdminListCampersParams,
  type AdminListCampersResponse,
  type AdminListHousesResponse,
  type AdminMockActor,
  type AdminUpdateAdminRoleRequest,
  type AdminUpdateCamperRequest,
  type AdminUpdateHouseRequest,
  type AdminUpdateHouseResponse,
} from "@/types/admin";

export type AdminMockScenario =
  | "true"
  | "super_admin"
  | "staff"
  | "zero"
  | "empty"
  | "error"
  | "import_errors"
  | "import_stale";

const VALID_SCENARIOS = new Set<AdminMockScenario>([
  "true",
  "super_admin",
  "staff",
  "zero",
  "empty",
  "error",
  "import_errors",
  "import_stale",
]);

const LG_ID_PATTERN = /^[A-Za-z0-9_-]{2,32}$/;
const HOUSE_IMAGE_PATTERN = /^\/images\/houses\/house-[1-8]\.png$/;
const MAX_IMPORT_ROWS = 2000;
const MAX_IMPORT_BYTES = 1024 * 1024;

export function getAdminMockScenario(
  raw = process.env.NEXT_PUBLIC_ADMIN_MOCK,
): AdminMockScenario | null {
  if (process.env.NODE_ENV === "production") return null;
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return VALID_SCENARIOS.has(normalized as AdminMockScenario)
    ? (normalized as AdminMockScenario)
    : null;
}

export function isAdminMock(raw = process.env.NEXT_PUBLIC_ADMIN_MOCK): boolean {
  return getAdminMockScenario(raw) !== null;
}

export function getMockAdminActor(
  scenario = getAdminMockScenario(),
): AdminMockActor {
  return scenario === "staff" ? MOCK_ADMIN_STAFF : MOCK_ADMIN_SUPER;
}

interface StoredMockBatch {
  detail: AdminImportBatchDetail;
  parsedRows: Array<{
    row: number;
    lgId: string;
    firstName: string | null;
    lastName: string | null;
    nickname: string | null;
    houseId: string | null;
  }>;
}

interface MockAdminStore {
  campers: Array<AdminCamper>;
  houses: Array<AdminHouse>;
  audit: Array<AdminAuditEntry>;
  admins: Array<AdminAccountItem>;
  batches: Map<string, StoredMockBatch>;
  seq: number;
}

let store: MockAdminStore | null = null;

function initStore(): MockAdminStore {
  const campers = createMockCampers();
  const houses = createMockHouses(campers);
  const audit = createMockAuditEntries();
  const admins: Array<AdminAccountItem> = [
    {
      id: MOCK_ADMIN_SUPER.id,
      studentId: "6630000121",
      role: "super_admin",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
    {
      id: MOCK_ADMIN_STAFF.id,
      studentId: "6630000221",
      role: "staff",
      createdAt: "2026-12-02T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    },
  ];
  return {
    campers,
    houses,
    audit,
    admins,
    batches: new Map(),
    seq: 100,
  };
}

function getStore(): MockAdminStore {
  store ??= initStore();
  return store;
}

export function resetMockAdminState(): void {
  store = null;
}

function syncHouseCounts(s: MockAdminStore): void {
  const fresh = createMockHouses(s.campers);
  const countMap = new Map(
    fresh.map((h) => [
      h.id,
      { memberCount: h.memberCount, onboardingCompleted: h.onboardingCompleted },
    ]),
  );
  for (const house of s.houses) {
    const counts = countMap.get(house.id);
    if (counts) {
      house.memberCount = counts.memberCount;
      house.onboardingCompleted = counts.onboardingCompleted;
    }
  }
}

function appendAudit(
  s: MockAdminStore,
  actor: AdminMockActor,
  action: AdminAuditAction,
  entityType: AdminAuditEntry["entityType"],
  entityId: string,
  before: Record<string, AdminAuditValue>,
  after: Record<string, AdminAuditValue>,
): void {
  s.seq += 1;
  const hex = s.seq.toString(16).padStart(12, "0");
  s.audit.unshift({
    id: `40000000-0000-4000-8000-${hex}`,
    adminId: actor.id,
    action,
    entityType,
    entityId,
    meta: { before, after },
    createdAt: new Date().toISOString(),
  });
}

function assertNotErrorScenario(scenario: AdminMockScenario | null): void {
  if (scenario === "error") {
    throw new AdminApiError(
      "INTERNAL_ERROR",
      500,
      "Simulated Admin API error.",
    );
  }
}

function assertPermission(
  actor: AdminMockActor,
  permission: AdminPermission,
): void {
  if (!ADMIN_PERMISSIONS[actor.adminRole].includes(permission)) {
    throw new AdminApiError("FORBIDDEN", 403, "Insufficient permissions.");
  }
}

function parseOffsetCursor(cursor: string | null | undefined): number {
  if (!cursor) return 0;
  const match = /^offset:(\d+)$/.exec(cursor);
  if (!match) {
    throw new AdminApiError("INVALID_QUERY", 400, "Invalid cursor.", [
      { field: "cursor", message: "Invalid cursor." },
    ]);
  }
  return Number.parseInt(match[1], 10);
}

function formatOffsetCursor(offset: number): string {
  return `offset:${offset}`;
}

function sortKeyName(c: AdminCamper): string {
  return (
    c.displayName ||
    c.nickname ||
    `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() ||
    c.lgId
  ).toLowerCase();
}

function compareCampers(
  a: AdminCamper,
  b: AdminCamper,
  sort: AdminCamperSort,
): number {
  if (sort === "lg_id_asc") return a.lgId.localeCompare(b.lgId);
  if (sort === "lg_id_desc") return b.lgId.localeCompare(a.lgId);
  const diff = sortKeyName(a).localeCompare(sortKeyName(b), "th");
  if (diff !== 0) return sort === "name_asc" ? diff : -diff;
  return a.lgId.localeCompare(b.lgId);
}

function parseSimpleCsv(csvText: string): {
  headers: Array<string>;
  rows: Array<{ rowNumber: number; values: Record<string, string>; fieldCount: number }>;
} {
  const cleaned = csvText.replace(/^\uFEFF/, "");
  const lines = cleaned.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const rows: Array<{
    rowNumber: number;
    values: Record<string, string>;
    fieldCount: number;
  }> = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(",").map((c) => c.trim());
    const values: Record<string, string> = {};
    for (let j = 0; j < headers.length; j += 1) {
      values[headers[j]] = cols[j] ?? "";
    }
    rows.push({ rowNumber: i + 1, values, fieldCount: cols.length });
  }

  return { headers, rows };
}

export const mockAdminApi = {
  async listCampers(
    params: AdminListCampersParams = {},
  ): Promise<AdminListCampersResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.read");

    if (scenario === "zero" || scenario === "empty") {
      return { items: [], nextCursor: null };
    }

    const s = getStore();
    const limit = Math.min(100, Math.max(1, params.limit ?? 25));
    const offset = parseOffsetCursor(params.cursor);
    const sort: AdminCamperSort = params.sort ?? "lg_id_asc";
    const q = params.q?.trim().toLowerCase() ?? "";

    const filtered = s.campers
      .filter((c) => {
        if (q) {
          const haystack = [
            c.lgId,
            c.firstName ?? "",
            c.lastName ?? "",
            c.nickname ?? "",
            c.displayName ?? "",
          ]
            .join(" ")
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        if (params.houseId && c.houseId !== params.houseId) return false;
        if (params.onboarded === true && !c.onboardingCompletedAt) return false;
        if (params.onboarded === false && c.onboardingCompletedAt) return false;
        if (params.active === true && c.deactivatedAt !== null) return false;
        if (params.active === false && c.deactivatedAt === null) return false;
        return true;
      })
      .sort((a, b) => compareCampers(a, b, sort));

    const slice = filtered.slice(offset, offset + limit).map((c) => ({ ...c }));
    const nextCursor =
      offset + limit < filtered.length
        ? formatOffsetCursor(offset + limit)
        : null;

    return { items: slice, nextCursor };
  },

  async getCamper(id: string): Promise<AdminGetCamperResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.read");

    const s = getStore();
    const camper = s.campers.find((c) => c.id === id);
    if (!camper) {
      throw new AdminApiError("NOT_FOUND", 404, "Camper not found.");
    }
    return { camper: { ...camper } };
  },

  async updateCamper(
    id: string,
    body: AdminUpdateCamperRequest,
  ): Promise<AdminGetCamperResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.write");

    const s = getStore();
    const camper = s.campers.find((c) => c.id === id);
    if (!camper) {
      throw new AdminApiError("NOT_FOUND", 404, "Camper not found.");
    }

    if ("houseId" in body && body.houseId !== camper.houseId) {
      assertPermission(actor, "campers.reassign");
      if (
        body.houseId !== null &&
        body.houseId !== undefined &&
        !s.houses.some((h) => h.id === body.houseId)
      ) {
        throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid house.", [
          { field: "houseId", message: "ไม่พบบ้านที่เลือก" },
        ]);
      }
    }

    const beforeHouse = camper.houseId;
    if ("displayName" in body) camper.displayName = body.displayName ?? null;
    if ("department" in body) camper.department = body.department ?? null;
    if ("avatarKey" in body) camper.avatarKey = body.avatarKey ?? null;
    if ("nickname" in body) camper.nickname = body.nickname ?? null;
    if ("houseId" in body) camper.houseId = body.houseId ?? null;
    camper.updatedAt = new Date().toISOString();

    syncHouseCounts(s);
    appendAudit(
      s,
      actor,
      "campers.update",
      "camper",
      camper.id,
      beforeHouse !== camper.houseId ? { houseId: beforeHouse } : {},
      beforeHouse !== camper.houseId ? { houseId: camper.houseId } : {},
    );

    return { camper: { ...camper } };
  },

  async deactivateCamper(
    id: string,
    body: AdminDeactivateCamperRequest,
  ): Promise<AdminGetCamperResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.deactivate");

    const reason = body.reason?.trim() ?? "";
    if (!reason || reason.length > 500) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid reason.", [
        { field: "reason", message: "กรุณาระบุเหตุผล 1–500 ตัวอักษร" },
      ]);
    }

    const s = getStore();
    const camper = s.campers.find((c) => c.id === id);
    if (!camper) {
      throw new AdminApiError("NOT_FOUND", 404, "Camper not found.");
    }

    const now = new Date().toISOString();
    camper.deactivatedAt = now;
    camper.updatedAt = now;
    syncHouseCounts(s);
    appendAudit(
      s,
      actor,
      "campers.deactivate",
      "camper",
      camper.id,
      { active: true },
      { active: false },
    );
    return { camper: { ...camper } };
  },

  async reactivateCamper(id: string): Promise<AdminGetCamperResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.deactivate");

    const s = getStore();
    const camper = s.campers.find((c) => c.id === id);
    if (!camper) {
      throw new AdminApiError("NOT_FOUND", 404, "Camper not found.");
    }

    camper.deactivatedAt = null;
    camper.updatedAt = new Date().toISOString();
    syncHouseCounts(s);
    appendAudit(
      s,
      actor,
      "campers.reactivate",
      "camper",
      camper.id,
      { active: false },
      { active: true },
    );
    return { camper: { ...camper } };
  },

  async resetOnboarding(id: string): Promise<AdminGetCamperResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.onboarding.reset");

    const s = getStore();
    const camper = s.campers.find((c) => c.id === id);
    if (!camper) {
      throw new AdminApiError("NOT_FOUND", 404, "Camper not found.");
    }

    const wasOnboarded = camper.onboardingCompletedAt !== null;
    camper.onboardingCompletedAt = null;
    camper.updatedAt = new Date().toISOString();
    syncHouseCounts(s);
    appendAudit(
      s,
      actor,
      "campers.reset_onboarding",
      "camper",
      camper.id,
      wasOnboarded ? { onboarded: true } : {},
      wasOnboarded ? { onboarded: false } : {},
    );
    return { camper: { ...camper } };
  },

  async importPreview(
    csvText: string,
    options: AdminImportPreviewOptions,
  ): Promise<AdminImportPreviewResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.import.preview");

    if (scenario === "import_errors") {
      return structuredClone(MOCK_IMPORT_PREVIEW_WITH_ERRORS);
    }

    const fileName = options.fileName?.trim() ?? "";
    if (!fileName || fileName.length > 255) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid fileName.", [
        { field: "fileName", message: "ชื่อไฟล์ต้องมีความยาว 1–255 ตัวอักษร" },
      ]);
    }

    const byteLength = new TextEncoder().encode(csvText).byteLength;
    if (byteLength > MAX_IMPORT_BYTES) {
      throw new AdminApiError("PAYLOAD_TOO_LARGE", 413, "CSV exceeds 1 MiB.");
    }

    const parsed = parseSimpleCsv(csvText);
    if (!parsed.headers.includes("lg_id")) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Missing lg_id header.", [
        { field: "headers", message: "ไฟล์ CSV ต้องมีคอลัมน์ lg_id" },
      ]);
    }
    if (parsed.rows.length > MAX_IMPORT_ROWS) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Too many rows.", [
        { field: "rows", message: "นำเข้าได้สูงสุด 2,000 แถวต่อไฟล์" },
      ]);
    }

    const s = getStore();
    const houseLookup = new Map<string, AdminHouse>();
    for (const h of s.houses) {
      houseLookup.set(h.id.toLowerCase(), h);
      houseLookup.set(h.name.toLowerCase(), h);
    }

    const existingByExact = new Map(s.campers.map((c) => [c.lgId, c]));
    const existingByLower = new Map(
      s.campers.map((c) => [c.lgId.toLowerCase(), c]),
    );

    const errors: Array<AdminImportRowError> = [];
    const seenIds = new Map<string, number>();
    const validRows: StoredMockBatch["parsedRows"] = [];
    const changes: Array<AdminImportReviewChange> = [];

    let created = 0;
    let updated = 0;
    let unchanged = 0;
    const updateExisting = options.updateExisting === true;

    for (const { rowNumber, values, fieldCount } of parsed.rows) {
      const lgId = values.lg_id ?? "";
      const lower = lgId.toLowerCase();

      if (fieldCount !== parsed.headers.length) {
        errors.push({
          row: rowNumber,
          field: "columns",
          message: "Column count does not match the header.",
        });
        continue;
      }
      if (!LG_ID_PATTERN.test(lgId)) {
        errors.push({
          row: rowNumber,
          field: "lg_id",
          message: "Expected 2–32 letters, digits, underscores, or hyphens.",
        });
        continue;
      }
      const prevRow = seenIds.get(lower);
      if (prevRow !== undefined) {
        errors.push({
          row: rowNumber,
          field: "lg_id",
          message: `Duplicate LG ID (first seen on row ${prevRow}).`,
        });
        continue;
      }
      seenIds.set(lower, rowNumber);

      const houseCol = (["house_id", "house_name", "house"] as const).find(
        (col) => values[col],
      );
      const matchedHouse = houseCol
        ? houseLookup.get(values[houseCol].toLowerCase()) ?? null
        : null;
      if (houseCol && !matchedHouse) {
        errors.push({
          row: rowNumber,
          field: houseCol,
          message: "House was not found.",
        });
        continue;
      }

      const existing = existingByExact.get(lgId);
      const caseMatch = existingByLower.get(lower);
      if (!existing && caseMatch) {
        errors.push({
          row: rowNumber,
          field: "lg_id",
          message: "Case-only collision with existing LG ID.",
        });
        continue;
      }

      const rowObj = {
        row: rowNumber,
        lgId,
        firstName: values.first_name || null,
        lastName: values.last_name || null,
        nickname: values.nickname || null,
        houseId: matchedHouse?.id ?? null,
      };
      validRows.push(rowObj);

      if (!existing) {
        created += 1;
        changes.push({
          row: rowNumber,
          action: "created",
          lgId,
          camperId: null,
          before: null,
          after: {
            firstName: rowObj.firstName,
            lastName: rowObj.lastName,
            nickname: rowObj.nickname,
            house: {
              id: matchedHouse?.id ?? null,
              name: matchedHouse?.name ?? null,
            },
          },
        });
      } else if (!updateExisting) {
        unchanged += 1;
      } else {
        const nextFirst = rowObj.firstName ?? existing.firstName;
        const nextLast = rowObj.lastName ?? existing.lastName;
        const nextNick = rowObj.nickname ?? existing.nickname;
        const nextHouseId = rowObj.houseId ?? existing.houseId;
        const changed =
          nextFirst !== existing.firstName ||
          nextLast !== existing.lastName ||
          nextNick !== existing.nickname ||
          nextHouseId !== existing.houseId;

        if (!changed) {
          unchanged += 1;
        } else {
          updated += 1;
          const prevHouse = s.houses.find((h) => h.id === existing.houseId);
          const nextHouse = s.houses.find((h) => h.id === nextHouseId);
          changes.push({
            row: rowNumber,
            action: "updated",
            lgId,
            camperId: existing.id,
            before: {
              firstName: existing.firstName,
              lastName: existing.lastName,
              nickname: existing.nickname,
              house: {
                id: prevHouse?.id ?? null,
                name: prevHouse?.name ?? null,
              },
            },
            after: {
              firstName: nextFirst,
              lastName: nextLast,
              nickname: nextNick,
              house: {
                id: nextHouse?.id ?? null,
                name: nextHouse?.name ?? null,
              },
            },
          });
        }
      }
    }

    s.seq += 1;
    const batchId = `30000000-0000-4000-8000-${s.seq.toString(16).padStart(12, "0")}`;
    const summary = {
      created,
      updated,
      unchanged,
      invalid: errors.length,
      errors,
      updateExisting,
    };
    const status = errors.length > 0 ? "failed" : "previewed";

    s.batches.set(batchId, {
      detail: {
        batchId,
        uploadedByAdminId: actor.id,
        fileName,
        status,
        summary,
        createdAt: new Date().toISOString(),
        committedAt: null,
        review:
          actor.adminRole === "super_admin" && errors.length === 0
            ? { requiresNewPreview: false, changes }
            : undefined,
      },
      parsedRows: validRows,
    });

    appendAudit(
      s,
      actor,
      "campers.import.preview",
      "camper_import_batch",
      batchId,
      {},
      {
        status,
        created,
        updated,
        unchanged,
        invalid: errors.length,
      },
    );

    return { batchId, status, summary };
  },

  async getImportBatch(batchId: string): Promise<AdminImportBatchDetail> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.import.preview");

    const s = getStore();
    const found = s.batches.get(batchId);
    if (!found) {
      throw new AdminApiError("NOT_FOUND", 404, "Import batch not found.");
    }
    if (
      actor.adminRole !== "super_admin" &&
      found.detail.uploadedByAdminId !== actor.id
    ) {
      throw new AdminApiError("NOT_FOUND", 404, "Import batch not found.");
    }
    const copy = structuredClone(found.detail);
    if (actor.adminRole !== "super_admin") {
      delete copy.review;
    }
    return copy;
  },

  async importCommit(batchId: string): Promise<AdminImportCommitResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "campers.import");

    if (scenario === "import_stale") {
      throw new AdminApiError(
        "IMPORT_PREVIEW_STALE",
        409,
        "Preview the file again before committing.",
        [{ field: "batchId", message: "Preview the file again before committing." }],
      );
    }

    const s = getStore();
    const found = s.batches.get(batchId);
    if (!found) {
      throw new AdminApiError("NOT_FOUND", 404, "Import batch not found.");
    }
    if (found.detail.summary.invalid > 0) {
      throw new AdminApiError(
        "VALIDATION_ERROR",
        400,
        "Cannot commit batch with validation errors.",
      );
    }
    if (found.detail.status === "committed") {
      return {
        batchId,
        status: "committed",
        summary: structuredClone(found.detail.summary),
      };
    }

    const now = new Date().toISOString();
    for (const row of found.parsedRows) {
      const existing = s.campers.find((c) => c.lgId === row.lgId);
      if (!existing) {
        s.seq += 1;
        s.campers.push({
          id: `20000000-0000-4000-8000-${(s.campers.length + s.seq).toString(16).padStart(12, "0")}`,
          lgId: row.lgId,
          firstName: row.firstName,
          lastName: row.lastName,
          nickname: row.nickname,
          displayName: row.nickname ? `น้อง${row.nickname}` : null,
          department: null,
          avatarKey: null,
          houseId: row.houseId,
          onboardingCompletedAt: null,
          deactivatedAt: null,
          createdAt: now,
          updatedAt: now,
        });
      } else if (found.detail.summary.updateExisting) {
        if (row.firstName) existing.firstName = row.firstName;
        if (row.lastName) existing.lastName = row.lastName;
        if (row.nickname) existing.nickname = row.nickname;
        if (row.houseId) existing.houseId = row.houseId;
        existing.updatedAt = now;
      }
    }

    found.detail.status = "committed";
    found.detail.committedAt = now;
    syncHouseCounts(s);
    appendAudit(
      s,
      actor,
      "campers.import",
      "camper_import_batch",
      batchId,
      { status: "previewed" },
      {
        status: "committed",
        created: found.detail.summary.created,
        updated: found.detail.summary.updated,
        unchanged: found.detail.summary.unchanged,
        invalid: 0,
      },
    );

    return {
      batchId,
      status: "committed",
      summary: structuredClone(found.detail.summary),
    };
  },

  async listHouses(): Promise<AdminListHousesResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "houses.read");

    const s = getStore();
    if (scenario === "zero" || scenario === "empty") {
      return {
        items: s.houses.map((h) => ({
          ...h,
          memberCount: 0,
          onboardingCompleted: 0,
        })),
      };
    }
    return { items: s.houses.map((h) => ({ ...h })) };
  },

  async getHouse(
    id: string,
    params: AdminGetHouseParams = {},
  ): Promise<AdminGetHouseResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "houses.read");

    const s = getStore();
    const house = s.houses.find((h) => h.id === id);
    if (!house) {
      throw new AdminApiError("NOT_FOUND", 404, "House not found.");
    }

    if (scenario === "zero" || scenario === "empty") {
      return {
        house: { ...house, memberCount: 0, onboardingCompleted: 0 },
        members: { items: [], nextCursor: null },
      };
    }

    const limit = Math.min(100, Math.max(1, params.limit ?? 25));
    const offset = parseOffsetCursor(params.cursor);
    const allMembers = s.campers
      .filter((c) => c.houseId === house.id)
      .sort((a, b) => a.id.localeCompare(b.id));

    const slice = allMembers.slice(offset, offset + limit).map((c) => ({
      id: c.id,
      lgId: c.lgId,
      firstName: c.firstName,
      lastName: c.lastName,
      nickname: c.nickname,
      displayName: c.displayName,
      department: c.department,
      avatarKey: c.avatarKey,
      onboardingCompletedAt: c.onboardingCompletedAt,
      deactivatedAt: c.deactivatedAt,
    }));

    return {
      house: { ...house },
      members: {
        items: slice,
        nextCursor:
          offset + limit < allMembers.length
            ? formatOffsetCursor(offset + limit)
            : null,
      },
    };
  },

  async updateHouse(
    id: string,
    body: AdminUpdateHouseRequest,
  ): Promise<AdminUpdateHouseResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "houses.write");

    const s = getStore();
    const house = s.houses.find((h) => h.id === id);
    if (!house) {
      throw new AdminApiError("NOT_FOUND", 404, "House not found.");
    }

    if (
      body.description !== undefined &&
      body.description !== null &&
      Array.from(body.description).length > 500
    ) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Description too long.", [
        { field: "description", message: "คำอธิบายบ้านต้องไม่เกิน 500 ตัวอักษร" },
      ]);
    }
    if (
      body.motto !== undefined &&
      body.motto !== null &&
      Array.from(body.motto).length > 160
    ) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Motto too long.", [
        { field: "motto", message: "คำขวัญต้องไม่เกิน 160 ตัวอักษร" },
      ]);
    }
    if (
      body.imageReference !== undefined &&
      body.imageReference !== null &&
      !HOUSE_IMAGE_PATTERN.test(body.imageReference)
    ) {
      throw new AdminApiError(
        "VALIDATION_ERROR",
        400,
        "Invalid imageReference.",
        [
          {
            field: "imageReference",
            message: "กรุณาเลือกภาพมาสคอตจากชุดที่มีในระบบเท่านั้น",
          },
        ],
      );
    }

    if ("description" in body) house.description = body.description ?? null;
    if ("motto" in body) house.motto = body.motto ?? null;
    if ("imageReference" in body) {
      house.imageReference = body.imageReference ?? null;
    }
    house.updatedAt = new Date().toISOString();

    appendAudit(s, actor, "houses.update", "house", house.id, {}, {});
    return { house: { ...house } };
  },

  async getSummary(): Promise<AdminDashboardSummary> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "dashboard.read");

    if (scenario === "zero" || scenario === "empty") {
      return structuredClone(MOCK_SUMMARY_ZERO);
    }
    const s = getStore();
    return computeMockSummary(s.campers, s.houses);
  },

  async listAudit(
    params: AdminListAuditParams = {},
  ): Promise<AdminListAuditResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "audit.read");

    if (scenario === "zero" || scenario === "empty") {
      return { items: [], nextCursor: null };
    }

    const s = getStore();
    const limit = Math.min(100, Math.max(1, params.limit ?? 25));
    const offset = parseOffsetCursor(params.cursor);
    const fromMs = params.from ? Date.parse(params.from) : null;
    const toMs = params.to ? Date.parse(params.to) : null;

    if (fromMs !== null && toMs !== null && fromMs > toMs) {
      throw new AdminApiError("INVALID_QUERY", 400, "from must be <= to.");
    }

    const filtered = s.audit.filter((entry) => {
      if (params.adminId && entry.adminId !== params.adminId) return false;
      if (params.action && entry.action !== params.action) return false;
      if (params.entityType && entry.entityType !== params.entityType) {
        return false;
      }
      if (params.entityId && entry.entityId !== params.entityId) return false;
      const ts = Date.parse(entry.createdAt);
      if (fromMs !== null && ts < fromMs) return false;
      if (toMs !== null && ts > toMs) return false;
      return true;
    });

    const slice = filtered
      .slice(offset, offset + limit)
      .map((entry) => structuredClone(entry));
    const nextCursor =
      offset + limit < filtered.length
        ? formatOffsetCursor(offset + limit)
        : null;

    return { items: slice, nextCursor };
  },

  async listAdmins(): Promise<AdminListAdminsResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "admins.manage");

    const s = getStore();
    return { items: s.admins.map((a) => ({ ...a })) };
  },

  async createAdmin(
    body: AdminCreateAdminRequest,
  ): Promise<AdminAccountMutationResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "admins.manage");

    const studentId = body.studentId?.trim() ?? "";
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
    if (!/^[0-9]{1,32}$/.test(studentId)) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid studentId.", [
        { field: "studentId", message: "รหัสนิสิตต้องเป็นตัวเลข 1–32 หลัก" },
      ]);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid email.", [
        { field: "email", message: "รูปแบบอีเมลไม่ถูกต้อง" },
      ]);
    }
    if (
      password.length < 12 ||
      new TextEncoder().encode(password).byteLength > 72
    ) {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid password.", [
        { field: "password", message: "รหัสผ่านต้องยาว 12–72 ตัวอักษร" },
      ]);
    }
    if (body.role !== "staff" && body.role !== "super_admin") {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid role.", [
        { field: "role", message: 'สิทธิ์ต้องเป็น "staff" หรือ "super_admin"' },
      ]);
    }

    const s = getStore();
    if (s.admins.some((a) => a.studentId === studentId)) {
      throw new AdminApiError("CONFLICT", 409, "Student ID already registered.", [
        { field: "studentId", message: "รหัสนิสิตนี้มีบัญชีผู้ดูแลอยู่แล้ว" },
      ]);
    }

    s.seq += 1;
    const now = new Date().toISOString();
    const created: AdminAccountItem = {
      id: `50000000-0000-4000-8000-${s.seq.toString(16).padStart(12, "0")}`,
      studentId,
      role: body.role,
      createdAt: now,
      updatedAt: now,
    };
    s.admins.push(created);
    appendAudit(s, actor, "admins.create", "admin", created.id, {}, { role: created.role });
    return { admin: { ...created } };
  },

  async updateAdminRole(
    id: string,
    body: AdminUpdateAdminRoleRequest,
  ): Promise<AdminAccountMutationResponse> {
    const scenario = getAdminMockScenario();
    assertNotErrorScenario(scenario);
    const actor = getMockAdminActor(scenario);
    assertPermission(actor, "admins.manage");

    if (body.role !== "staff" && body.role !== "super_admin") {
      throw new AdminApiError("VALIDATION_ERROR", 400, "Invalid role.");
    }
    if (id === actor.id && body.role !== "super_admin") {
      throw new AdminApiError(
        "VALIDATION_ERROR",
        400,
        "Cannot demote own account.",
        [{ field: "role", message: "ไม่สามารถลดสิทธิ์บัญชีผู้ดูแลของตัวเองได้" }],
      );
    }

    const s = getStore();
    const found = s.admins.find((a) => a.id === id);
    if (!found) {
      throw new AdminApiError("NOT_FOUND", 404, "Admin not found.");
    }

    if (found.role === "super_admin" && body.role === "staff") {
      const superCount = s.admins.filter((a) => a.role === "super_admin").length;
      if (superCount <= 1) {
        throw new AdminApiError("CONFLICT", 409, "At least one super_admin required.", [
          {
            field: "role",
            message: "ระบบต้องมีบัญชี super_admin อย่างน้อย 1 คนเสมอ",
          },
        ]);
      }
    }

    const prevRole = found.role;
    found.role = body.role;
    found.updatedAt = new Date().toISOString();
    if (prevRole !== found.role) {
      appendAudit(
        s,
        actor,
        "admins.update",
        "admin",
        found.id,
        { role: prevRole },
        { role: found.role },
      );
    }
    return { admin: { ...found } };
  },
};
