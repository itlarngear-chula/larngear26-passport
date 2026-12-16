"use client";

import { useRef, type KeyboardEvent } from "react";

export interface FaqCategoryTabItem {
  id: string;
  name: string;
  count?: number;
}

export interface FaqCategoryTabsProps {
  categories: ReadonlyArray<FaqCategoryTabItem>;
  activeCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
  showAllTab?: boolean;
  allLabel?: string;
  className?: string;
}

export const ALL_FAQ_CATEGORY_ID = "all";

/**
 * Horizontal scrollable FAQ category tabs (IT-06-FE-02).
 * Keyboard accessible with Left/Right/Home/End arrow keys.
 */
export function FaqCategoryTabs({
  categories,
  activeCategoryId,
  onSelectCategory,
  showAllTab = true,
  allLabel = "ทั้งหมด",
  className = "",
}: FaqCategoryTabsProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tabs: Array<FaqCategoryTabItem> = showAllTab
    ? [{ id: ALL_FAQ_CATEGORY_ID, name: allLabel }, ...categories]
    : [...categories];

  if (tabs.length === 0) return null;

  const handleKeyDown = (
    index: number,
    event: KeyboardEvent<HTMLButtonElement>,
  ) => {
    const count = tabs.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % count;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = count - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const target = tabs[nextIndex];
      tabRefs.current[nextIndex]?.focus();
      onSelectCategory(target.id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label="หมวดหมู่คำถามที่พบบ่อย"
      className={`flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden ${className}`}
    >
      {tabs.map((tab, idx) => {
        const isActive = tab.id === activeCategoryId;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            role="tab"
            type="button"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelectCategory(tab.id)}
            onKeyDown={(event) => handleKeyDown(idx, event)}
            className={`text-button focus-visible:outline-plain-pink shrink-0 cursor-pointer rounded-full border px-4 py-1.5 whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
              isActive
                ? "border-plain-cream bg-plain-cream text-background-900 font-semibold shadow-sm"
                : "border-plain-cream/25 bg-background-900/45 text-plain-cream/90 hover:border-plain-pink-light hover:text-plain-cream"
            }`}
          >
            <span>{tab.name}</span>
            {typeof tab.count === "number" && (
              <span
                className={`ml-1.5 text-xs ${
                  isActive ? "text-background-900/70" : "text-plain-cream/60"
                }`}
              >
                ({tab.count})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
