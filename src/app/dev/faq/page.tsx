"use client";

import { notFound } from "next/navigation";
import { useMemo, useState } from "react";
import { FaqAccordion } from "@/components/faq/FaqAccordion";
import {
  ALL_FAQ_CATEGORY_ID,
  FaqCategoryTabs,
} from "@/components/faq/FaqCategoryTabs";
import { FaqSearchBox } from "@/components/faq/FaqSearchBox";
import { getMockCamperFaqsForMode } from "@/mocks/faq/mock";
import { FAQ_ERROR_MESSAGES } from "@/types/faq";

type FaqDemoPreset =
  | "normal"
  | "many_categories"
  | "hundred_plus"
  | "empty_category"
  | "empty"
  | "long_answers"
  | "loading"
  | "error";

const PRESETS: ReadonlyArray<{ id: FaqDemoPreset; label: string }> = [
  { id: "normal", label: "ปกติ (3 หมวด)" },
  { id: "many_categories", label: "10 หมวด (เลื่อนแท็บ)" },
  { id: "hundred_plus", label: "108 ข้อ" },
  { id: "empty_category", label: "มีหมวดว่าง" },
  { id: "empty", label: "ไม่มี FAQ" },
  { id: "long_answers", label: "คำตอบยาว + XSS" },
  { id: "loading", label: "Loading" },
  { id: "error", label: "Error" },
];

export default function FaqDevDemoPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const [preset, setPreset] = useState<FaqDemoPreset>("normal");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryId, setActiveCategoryId] =
    useState<string>(ALL_FAQ_CATEGORY_ID);
  const [allowMultiple, setAllowMultiple] = useState(false);

  const fixture = useMemo(() => {
    if (preset === "loading" || preset === "error") {
      return { categories: [], updatedAt: null };
    }
    return getMockCamperFaqsForMode(preset);
  }, [preset]);

  const effectiveCategoryId =
    activeCategoryId === ALL_FAQ_CATEGORY_ID ||
    fixture.categories.some((c) => c.id === activeCategoryId)
      ? activeCategoryId
      : ALL_FAQ_CATEGORY_ID;

  const visibleItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    const scopedCategories =
      effectiveCategoryId === ALL_FAQ_CATEGORY_ID
        ? fixture.categories
        : fixture.categories.filter((c) => c.id === effectiveCategoryId);

    const flat = scopedCategories.flatMap((cat) => cat.faqs);
    if (!keyword) return flat;

    return flat.filter(
      (item) =>
        item.question.toLowerCase().includes(keyword) ||
        item.answer.toLowerCase().includes(keyword),
    );
  }, [effectiveCategoryId, fixture.categories, searchQuery]);

  const emptyVariant =
    searchQuery.trim().length > 0
      ? "no_results"
      : effectiveCategoryId !== ALL_FAQ_CATEGORY_ID
        ? "empty_category"
        : "empty";

  const handleSelectPreset = (nextPreset: FaqDemoPreset) => {
    setPreset(nextPreset);
    setActiveCategoryId(ALL_FAQ_CATEGORY_ID);
    setSearchQuery("");
  };

  return (
    <main className="from-background-900 via-background-500 to-background-700 text-plain-cream min-h-dvh bg-gradient-to-b px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Dev fixture toolbar */}
        <section className="border-plain-cream/15 bg-background-900/65 rounded-2xl border p-4 backdrop-blur-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-caption text-plain-pink-light font-semibold">
              FAQ Display Demo (IT-06-FE-02)
            </p>
            <label className="text-caption text-plain-cream/85 flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={allowMultiple}
                onChange={(e) => setAllowMultiple(e.target.checked)}
                className="accent-plain-pink"
              />
              เปิดหลายข้อพร้อมกัน
            </label>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`text-caption cursor-pointer rounded-full px-3 py-1 transition ${
                  preset === p.id
                    ? "bg-plain-pink text-background-900 font-semibold"
                    : "bg-plain-cream/10 text-plain-cream hover:bg-plain-cream/20"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </section>

        {/* Figma-aligned FAQs section */}
        <section
          aria-labelledby="faq-demo-heading"
          className="border-plain-cream/15 from-background-500/80 via-background-400/50 to-background-800/90 relative overflow-hidden rounded-3xl border bg-gradient-to-b px-6 py-10 shadow-2xl"
        >
          <div className="text-center">
            <h1
              id="faq-demo-heading"
              className="font-en-display text-plain-cream text-5xl font-bold tracking-wide drop-shadow-sm"
            >
              FAQs
            </h1>
          </div>

          <div className="mt-8 space-y-5">
            <FaqSearchBox
              value={searchQuery}
              onChange={setSearchQuery}
              disabled={preset === "loading"}
            />

            {fixture.categories.length > 0 && (
              <FaqCategoryTabs
                categories={fixture.categories.map((cat) => ({
                  id: cat.id,
                  name: cat.name,
                  count: cat.faqs.length,
                }))}
                activeCategoryId={effectiveCategoryId}
                onSelectCategory={setActiveCategoryId}
              />
            )}

            <FaqAccordion
              key={`${preset}-${effectiveCategoryId}`}
              items={visibleItems}
              allowMultiple={allowMultiple}
              defaultOpenIds={
                preset === "normal" && visibleItems[0]
                  ? [visibleItems[0].id]
                  : []
              }
              isLoading={preset === "loading"}
              error={
                preset === "error" ? FAQ_ERROR_MESSAGES.INTERNAL_ERROR : null
              }
              onRetry={() => handleSelectPreset("normal")}
              emptyVariant={emptyVariant}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery("")}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
