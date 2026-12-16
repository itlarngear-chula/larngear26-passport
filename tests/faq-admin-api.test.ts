import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { FAQ_RULES } from "@/config/faq-rules";
import * as faqById from "@/app/api/admin/faq/[id]/route";
import * as restore from "@/app/api/admin/faq/[id]/restore/route";
import * as categoryById from "@/app/api/admin/faq/categories/[id]/route";
import * as categories from "@/app/api/admin/faq/categories/route";
import * as order from "@/app/api/admin/faq/order/route";
import * as faqs from "@/app/api/admin/faq/route";

const ADMIN_ID = "33333333-3333-4333-8333-333333333301";
const CATEGORY_ID = "11111111-1111-4111-8111-111111111101";
const FAQ_ID = "22222222-2222-4222-8222-222222222201";
const OTHER_FAQ_ID = "22222222-2222-4222-8222-222222222202";

const faqRow = {
  id: FAQ_ID,
  category_id: CATEGORY_ID,
  category_sort_order: 1,
  question: "Q",
  answer: "A",
  sort_order: 0,
  is_published: true,
  created_at: "2026-12-12T00:00:00+00:00",
  updated_at: "2026-12-12T00:00:00+00:00",
  updated_by: ADMIN_ID,
  deleted_at: null,
  deleted_by: null,
};

type DbCall = { method: string; path: string; body: Record<string, unknown> };

let role: "admin" | "camper";
let calls: Array<DbCall>;
/** Replies to the database requests made after the session lookup, in order. */
let replies: Array<{ status?: number; body: unknown }>;

process.env.SUPABASE_URL = "http://database.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-only";

beforeEach(() => {
  role = "admin";
  calls = [];
  replies = [];
});

globalThis.fetch = async (input, init) => {
  const url = new URL(String(input));
  const path = url.pathname.replace("/rest/v1/", "");
  if (path === "camper_login_sessions") {
    return Response.json([
      {
        expires_at: new Date(Date.now() + 60_000).toISOString(),
        camper: role === "camper" ? { id: ADMIN_ID, lg_id: "LG1" } : null,
        admin: role === "admin" ? { id: ADMIN_ID, role: "staff" } : null,
      },
    ]);
  }
  calls.push({
    method: init?.method ?? "GET",
    path,
    body: init?.body ? JSON.parse(String(init.body)) : {},
  });
  const reply = replies.shift();
  assert.ok(reply, `Unexpected database call: ${path}`);
  return Response.json(reply.body, { status: reply.status ?? 200 });
};

function request(method: string, body?: unknown, query = "", origin = true) {
  return new NextRequest(`http://localhost/api/admin/faq${query}`, {
    method,
    headers: {
      cookie: `lg_passport_session=${"a".repeat(43)}`,
      origin: origin ? "http://localhost" : "https://evil.example",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const params = (id = FAQ_ID) => ({ params: Promise.resolve({ id }) });

async function assertError(
  response: Response,
  status: number,
  code: string,
  fields?: Array<string>,
) {
  const { error } = await response.json();
  assert.equal(response.status, status);
  assert.equal(error.code, code);
  if (fields)
    assert.deepEqual(Object.keys(error.details).sort(), fields.sort());
}

const everyRoute = (origin = true) =>
  [
    ["GET faq", () => faqs.GET(request("GET", undefined, "", origin))],
    ["GET categories", () => categories.GET(request("GET"))],
    ["POST faq", () => faqs.POST(request("POST", {}, "", origin))],
    [
      "PATCH faq",
      () => faqById.PATCH(request("PATCH", {}, "", origin), params()),
    ],
    [
      "DELETE faq",
      () => faqById.DELETE(request("DELETE", undefined, "", origin), params()),
    ],
    [
      "POST restore",
      () => restore.POST(request("POST", undefined, "", origin), params()),
    ],
    ["POST categories", () => categories.POST(request("POST", {}, "", origin))],
    [
      "PATCH category",
      () => categoryById.PATCH(request("PATCH", {}, "", origin), params()),
    ],
    [
      "DELETE category",
      () =>
        categoryById.DELETE(request("DELETE", undefined, "", origin), params()),
    ],
    ["PUT order", () => order.PUT(request("PUT", {}, "", origin))],
  ] as const;

test("every admin route rejects campers before touching FAQ data", async () => {
  role = "camper";
  for (const [, run] of everyRoute())
    await assertError(await run(), 403, "FORBIDDEN");
  assert.equal(calls.length, 0);
});

test("every mutation rejects cross-origin requests", async () => {
  for (const [name, run] of everyRoute(false)) {
    if (name.startsWith("GET")) continue;
    await assertError(await run(), 403, "FORBIDDEN");
  }
  assert.equal(calls.length, 0);
});

test("invalid FAQ input reports every bad field", async () => {
  const response = await faqs.POST(
    request("POST", {
      categoryId: "nope",
      question: "x".repeat(FAQ_RULES.questionMax + 1),
      answer: " \r\n ",
      isPublished: "yes",
      sortOrder: 3,
    }),
  );
  await assertError(response, 400, "VALIDATION_ERROR", [
    "categoryId",
    "question",
    "answer",
    "isPublished",
    "sortOrder",
  ]);
  await assertError(
    await faqById.PATCH(request("PATCH", {}), params()),
    400,
    "VALIDATION_ERROR",
    ["_body"],
  );
  await assertError(
    await categories.POST(request("POST", { name: "a\0b" })),
    400,
    "VALIDATION_ERROR",
    ["name"],
  );
  await assertError(
    await categories.POST(request("POST", { name: "x".repeat(70_000) })),
    413,
    "PAYLOAD_TOO_LARGE",
  );
  assert.equal(calls.length, 0);
});

test("creating a FAQ keeps the answer text, appends it, and records the admin", async () => {
  replies = [{ body: [{ sort_order: 4 }] }, { status: 201, body: faqRow }];
  const response = await faqs.POST(
    request("POST", {
      categoryId: CATEGORY_ID,
      question: "  Q ",
      answer: " 1 < 2 and <b>B</b>\r\nC ",
    }),
  );
  assert.equal(response.status, 201);
  assert.equal((await response.json()).faq.categoryId, CATEGORY_ID);
  assert.deepEqual(calls[1].body, {
    category_id: CATEGORY_ID,
    question: "Q",
    answer: "1 < 2 and <b>B</b>\nC",
    sort_order: 5,
    updated_by: ADMIN_ID,
  });
});

test("hide, delete, and restore record who did it", async () => {
  replies = [{ body: [{ ...faqRow, is_published: false }] }];
  await faqById.PATCH(request("PATCH", { isPublished: false }), params());
  assert.deepEqual(calls[0].body, {
    is_published: false,
    updated_by: ADMIN_ID,
  });

  replies = [{ body: [{ id: FAQ_ID }] }];
  const deleted = await faqById.DELETE(request("DELETE"), params());
  assert.equal(deleted.status, 204);
  assert.ok(calls[1].body.deleted_at);
  assert.equal(calls[1].body.deleted_by, ADMIN_ID);
  assert.equal(calls[1].body.updated_by, ADMIN_ID);

  replies = [
    { body: [{ category_id: CATEGORY_ID }] },
    { body: [{ sort_order: 1 }] },
    { body: [faqRow] },
  ];
  const restored = await restore.POST(request("POST"), params());
  assert.equal(restored.status, 200);
  assert.deepEqual(calls[4].body, {
    category_id: CATEGORY_ID,
    sort_order: 2,
    deleted_at: null,
    deleted_by: null,
    updated_by: ADMIN_ID,
  });
});

test("database conflicts become contract errors", async () => {
  replies = [
    { body: [] },
    {
      status: 409,
      body: {
        code: "23505",
        message: 'violates "uq_faq_categories_active_name"',
      },
    },
  ];
  await assertError(
    await categories.POST(request("POST", { name: "Gear" })),
    400,
    "VALIDATION_ERROR",
    ["name"],
  );

  replies = [
    { body: [] },
    { status: 409, body: { code: "23503", message: "faqs_active_category" } },
  ];
  await assertError(
    await faqs.POST(
      request("POST", { categoryId: CATEGORY_ID, question: "Q", answer: "A" }),
    ),
    400,
    "VALIDATION_ERROR",
    ["categoryId"],
  );

  replies = [{ status: 409, body: { code: "23503", message: "active FAQs" } }];
  await assertError(
    await categoryById.DELETE(request("DELETE"), params(CATEGORY_ID)),
    409,
    "CATEGORY_NOT_EMPTY",
  );

  replies = [{ body: [] }];
  await assertError(
    await faqById.DELETE(request("DELETE"), params()),
    404,
    "NOT_FOUND",
  );
});

test("the list passes filters through and pages with a cursor", async () => {
  replies = [
    { body: [faqRow, { ...faqRow, id: OTHER_FAQ_ID, sort_order: 1 }] },
  ];
  const first = await faqs.GET(
    request(
      "GET",
      undefined,
      `?category=${CATEGORY_ID}&status=hidden&keyword=%20a%25%20&includeDeleted=true&limit=1`,
    ),
  );
  const page = await first.json();
  assert.equal(page.items.length, 1);
  assert.equal("category_sort_order" in page.items[0], false);
  assert.equal(calls[0].path, "rpc/list_admin_faqs");
  assert.equal(calls[0].body.p_limit, 2);
  assert.equal(calls[0].body.p_category_id, CATEGORY_ID);
  assert.equal(calls[0].body.p_is_published, false);
  assert.equal(calls[0].body.p_keyword, "a%");
  assert.equal(calls[0].body.p_include_deleted, true);

  replies = [{ body: [] }];
  const second = await faqs.GET(
    request("GET", undefined, `?cursor=${page.nextCursor}`),
  );
  assert.deepEqual(await second.json(), { items: [], nextCursor: null });
  assert.equal(calls[1].body.p_after_category_order, 1);
  assert.equal(calls[1].body.p_after_category_id, CATEGORY_ID);
  assert.equal(calls[1].body.p_after_order, 0);
  assert.equal(calls[1].body.p_after_id, FAQ_ID);
});

test("the list rejects invalid filters", async () => {
  await assertError(
    await faqs.GET(
      request(
        "GET",
        undefined,
        "?category=x&status=draft&keyword=%00&includeDeleted=1&limit=101&cursor=x",
      ),
    ),
    400,
    "VALIDATION_ERROR",
    ["category", "status", "keyword", "includeDeleted", "limit", "cursor"],
  );
});

test("reordering is one database call and rejects an incomplete set", async () => {
  const body = {
    target: "faqs",
    categoryId: CATEGORY_ID,
    ids: [OTHER_FAQ_ID, FAQ_ID],
  };
  replies = [{ body: true }];
  assert.equal((await order.PUT(request("PUT", body))).status, 204);
  assert.deepEqual(calls, [
    {
      method: "POST",
      path: "rpc/reorder_faqs",
      body: {
        p_category_id: CATEGORY_ID,
        p_ids: [OTHER_FAQ_ID, FAQ_ID],
        p_admin_id: ADMIN_ID,
      },
    },
  ]);

  replies = [{ body: false }];
  await assertError(
    await order.PUT(
      request("PUT", { target: "categories", ids: [CATEGORY_ID] }),
    ),
    400,
    "VALIDATION_ERROR",
    ["ids"],
  );
  await assertError(
    await order.PUT(request("PUT", { target: "faqs", ids: [] })),
    400,
    "VALIDATION_ERROR",
    ["categoryId", "ids"],
  );
});
