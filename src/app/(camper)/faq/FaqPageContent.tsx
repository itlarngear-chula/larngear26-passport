"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  ALL_FAQ_CATEGORY_ID,
  FaqCategoryTabs,
} from "@/components/faq/FaqCategoryTabs";
import { FaqItem } from "@/components/faq/FaqItem";
import { FaqSearchBox } from "@/components/faq/FaqSearchBox";
import {
  FaqEmptyState,
  FaqErrorState,
  FaqLoadingState,
  FaqNoResultsState,
} from "@/components/faq/states/FaqStates";
import { useFaqs } from "@/hooks/useFaq";
import { cn } from "@/lib/cn";
import {
  FAQ_ERROR_MESSAGES,
  getFaqErrorMessage,
  type FaqCategoryGroup,
} from "@/types/faq";
import { parseFaqHash, resolveFaqLocation, searchFaqs } from "./faq-view";
import { useFaqHash } from "./useFaqHash";

/** Picks the screen for the current request state. */
export function FaqPageContent() {
  const { data, error, isLoading, refetch } = useFaqs();

  // Data first: a failed background refresh must not hide a loaded list.
  if (data) {
    return data.categories.some((c) => c.faqs.length > 0) ? (
      <FaqBrowser categories={data.categories} />
    ) : (
      <FaqEmptyState />
    );
  }
  if (isLoading) return <FaqLoadingState />;
  return (
    <FaqErrorState
      // No error either means the request is paused because we're offline.
      message={
        error ? getFaqErrorMessage(error) : FAQ_ERROR_MESSAGES.NETWORK_ERROR
      }
      onRetry={() => void refetch()}
    />
  );
}

function FaqBrowser({
  categories,
}: {
  categories: ReadonlyArray<FaqCategoryGroup>;
}) {
  const [search, setSearch] = useState("");
  const [location, setLocation] = useFaqHash();
  const tabsRef = useRef<HTMLDivElement>(null);
  const triggersRef = useRef(new Map<string, HTMLButtonElement>());

  const { categoryId, faqId: openId } = resolveFaqLocation(
    categories,
    location,
  );
  const found = useMemo(
    () => searchFaqs(categories, search),
    [categories, search],
  );
  const inScope = categoryId ? found.filter((c) => c.id === categoryId) : found;
  const visible = inScope.filter((c) => c.faqs.length > 0);
  const visibleIds = visible.flatMap((c) => c.faqs.map((f) => f.id));
  const isSearching = search.trim() !== "";
  const activeTabId = categoryId ?? ALL_FAQ_CATEGORY_ID;

  // Keep the active tab in view when the tab strip overflows.
  useEffect(() => {
    tabsRef.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [activeTabId]);

  // Scroll to the linked FAQ on load and when a link changes the hash.
  // Opening an FAQ by hand fires no hashchange, so it never scrolls.
  useEffect(() => {
    let frame = 0;
    const scrollToLinkedFaq = () => {
      cancelAnimationFrame(frame);
      // Next frame: after React has rendered the linked category.
      frame = requestAnimationFrame(() => {
        const { faqId } = parseFaqHash(window.location.hash);
        if (faqId) {
          triggersRef.current.get(faqId)?.scrollIntoView({ block: "center" });
        }
      });
    };
    scrollToLinkedFaq();
    window.addEventListener("hashchange", scrollToLinkedFaq);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", scrollToLinkedFaq);
    };
  }, []);

  // Same keys as FaqAccordion, but across every category on the page.
  function handleKeyDown(id: string, event: KeyboardEvent) {
    const index = visibleIds.indexOf(id);
    const last = visibleIds.length - 1;
    const targets: Record<string, number> = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    triggersRef.current.get(visibleIds[target])?.focus();
  }

  return (
    <div className="space-y-5">
      <FaqSearchBox
        value={search}
        onChange={setSearch}
        // 16px text: iOS Safari zooms the page when a smaller input gets focus.
        className="[&_input]:text-input"
      />
      <div ref={tabsRef}>
        <FaqCategoryTabs
          categories={found.map((c) => ({
            id: c.id,
            name: c.name,
            count: c.faqs.length,
          }))}
          activeCategoryId={activeTabId}
          onSelectCategory={(id) =>
            setLocation({
              categoryId: id === ALL_FAQ_CATEGORY_ID ? null : id,
              faqId: null,
            })
          }
        />
      </div>

      <p role="status" className="sr-only">
        {isSearching && `พบ ${visibleIds.length} คำถาม`}
      </p>

      <div
        role="tabpanel"
        aria-label={
          categories.find((c) => c.id === categoryId)?.name ?? "ทั้งหมด"
        }
        className="space-y-8"
      >
        {visible.map((category) => (
          <section key={category.id} aria-labelledby={`faq-${category.id}`}>
            {/* The active tab already names a single category. */}
            <h2
              id={`faq-${category.id}`}
              className={cn(
                // Fallbacks: the house theme (IT-128) may not be loaded.
                "text-th-h4 mb-2 w-fit max-w-full rounded-full bg-[var(--house-soft,--alpha(var(--color-plain-cream)/15%))] px-4 py-1 wrap-break-word text-[color:var(--house-on-soft,var(--color-plain-cream))]",
                categoryId && "sr-only",
              )}
            >
              {category.name}
            </h2>
            {/* The Figma list has no divider lines. */}
            <div className="[&>div]:border-b-0">
              {category.faqs.map((faq) => (
                <FaqItem
                  key={faq.id}
                  item={faq}
                  isOpen={faq.id === openId}
                  onToggle={(id) =>
                    setLocation({
                      categoryId,
                      faqId: id === openId ? null : id,
                    })
                  }
                  onKeyDown={(event) => handleKeyDown(faq.id, event)}
                  buttonRef={(el) => {
                    if (el) triggersRef.current.set(faq.id, el);
                    else triggersRef.current.delete(faq.id);
                  }}
                />
              ))}
            </div>
          </section>
        ))}

        {visible.length === 0 &&
          (isSearching ? (
            <FaqNoResultsState
              query={search.trim()}
              onClear={() => setSearch("")}
            />
          ) : (
            <FaqEmptyState inCategory />
          ))}
      </div>
    </div>
  );
}
