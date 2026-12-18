import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { NextRequest, NextResponse } from "next/server";

const faqResponse = {
  categories: [
    {
      id: "category-1",
      name: "Camp",
      sortOrder: 0,
      faqs: [
        {
          id: "faq-1",
          question: "What should I bring?",
          answer: "Comfortable clothes",
          sortOrder: 0,
          updatedAt: "2026-12-12T10:00:00.000Z",
        },
      ],
    },
  ],
  updatedAt: "2026-12-12T10:00:00.000Z",
};

let fetchedQuery: string | null = null;

mock.module("@/lib/faq/faq", {
  namedExports: {
    faqErrorResponse(code: string, status: number) {
      return NextResponse.json({ error: { code } }, { status });
    },
    faqValidationErrorResponse(details: Record<string, string>) {
      return NextResponse.json(
        { error: { code: "VALIDATION_ERROR", details } },
        { status: 400 },
      );
    },
    async fetchPublishedFaqs(query: string | null) {
      fetchedQuery = query;
      return faqResponse;
    },
    validateFaqSearchQuery(rawQuery: string | null) {
      return { ok: true, value: rawQuery?.trim() || null };
    },
  },
});

const { GET } = await import("@/app/api/faq/route");

test("GET /api/faq serves published FAQs to anonymous visitors", async () => {
  fetchedQuery = null;
  const response = await GET(
    new NextRequest("https://camp.example/api/faq?q=camp"),
  );

  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get("cache-control"),
    "public, max-age=60, stale-while-revalidate=30",
  );
  assert.deepEqual(await response.json(), faqResponse);
  assert.equal(fetchedQuery, "camp");
});
