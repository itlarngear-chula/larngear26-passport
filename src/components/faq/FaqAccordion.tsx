"use client";

import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import type { FaqItem as FaqItemData } from "@/types/faq";
import { FaqItem } from "./FaqItem";

export type FaqEmptyVariant = "empty" | "empty_category" | "no_results";

export interface FaqAccordionProps {
  items: ReadonlyArray<FaqItemData>;
  allowMultiple?: boolean;
  defaultOpenIds?: ReadonlyArray<string>;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyVariant?: FaqEmptyVariant;
  searchQuery?: string;
  onClearSearch?: () => void;
  className?: string;
}

const SKELETON_ROWS = [0, 1, 2, 3];

/**
 * Accessible FAQ accordion list (IT-06-FE-02).
 * Props-only (performs zero data fetching); supports single or multi-open
 * mode, Up/Down/Home/End keyboard navigation, and skeleton/empty/error states.
 */
export function FaqAccordion({
  items,
  allowMultiple = false,
  defaultOpenIds = [],
  isLoading = false,
  error = null,
  onRetry,
  emptyVariant = "empty",
  searchQuery,
  onClearSearch,
  className = "",
}: FaqAccordionProps) {
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(
    () => new Set(defaultOpenIds),
  );
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleToggle = useCallback(
    (id: string) => {
      setOpenIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
          return next;
        }
        if (!allowMultiple) {
          next.clear();
        }
        next.add(id);
        return next;
      });
    },
    [allowMultiple],
  );

  const handleKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
      const count = items.length;
      if (count === 0) return;

      let targetIndex: number | null = null;
      if (event.key === "ArrowDown") {
        targetIndex = (index + 1) % count;
      } else if (event.key === "ArrowUp") {
        targetIndex = (index - 1 + count) % count;
      } else if (event.key === "Home") {
        targetIndex = 0;
      } else if (event.key === "End") {
        targetIndex = count - 1;
      }

      if (targetIndex !== null) {
        event.preventDefault();
        triggerRefs.current[targetIndex]?.focus();
      }
    },
    [items.length],
  );

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="กำลังโหลดคำถามที่พบบ่อย"
        className={`space-y-4 ${className}`}
      >
        {SKELETON_ROWS.map((row) => (
          <div
            key={row}
            className="border-plain-cream/15 flex items-center justify-between gap-4 border-b py-4"
          >
            <div className="bg-plain-cream/15 h-7 w-3/4 animate-pulse rounded-lg" />
            <div className="bg-plain-cream/15 h-9 w-9 shrink-0 animate-pulse rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className={`border-status-error/40 bg-background-900/60 rounded-2xl border p-6 text-center ${className}`}
      >
        <p className="text-th-h2 text-plain-cream">ไม่สามารถโหลดข้อมูลได้</p>
        <p className="text-body text-plain-cream/75 mt-2">{error}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="text-button bg-plain-cream text-background-900 hover:bg-plain-pink-light focus-visible:outline-plain-pink mt-4 cursor-pointer rounded-full px-5 py-2 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            ลองใหม่อีกครั้ง
          </button>
        )}
      </div>
    );
  }

  if (items.length === 0) {
    const title =
      emptyVariant === "no_results"
        ? "ไม่พบคำถามที่ตรงกับคำค้นหา"
        : emptyVariant === "empty_category"
          ? "ยังไม่มีคำถามในหมวดหมู่นี้"
          : "ยังไม่มีคำถามที่พบบ่อยในขณะนี้";

    const description =
      emptyVariant === "no_results" && searchQuery
        ? `ลองใช้คำค้นหาอื่นแทน “${searchQuery}” หรือเลือกดูทุกหมวดหมู่`
        : "หากมีข้อสงสัยเพิ่มเติม สามารถสอบถามพี่ค่ายได้เลยนะครับ";

    return (
      <div
        className={`border-plain-cream/15 bg-background-900/40 rounded-2xl border p-8 text-center ${className}`}
      >
        <p className="text-th-h2 text-plain-cream">{title}</p>
        <p className="text-body text-plain-cream/70 mt-2 break-words">
          {description}
        </p>
        {emptyVariant === "no_results" && onClearSearch && (
          <button
            type="button"
            onClick={onClearSearch}
            className="text-button border-plain-cream/30 bg-background-800/70 text-plain-cream hover:border-plain-pink hover:text-plain-pink-light focus-visible:outline-plain-pink mt-4 cursor-pointer rounded-full border px-5 py-2 transition focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            ล้างคำค้นหา
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={className}>
      {items.map((item, idx) => (
        <FaqItem
          key={item.id}
          item={item}
          isOpen={openIds.has(item.id)}
          onToggle={handleToggle}
          onKeyDown={(event) => handleKeyDown(idx, event)}
          buttonRef={(el) => {
            triggerRefs.current[idx] = el;
          }}
        />
      ))}
    </div>
  );
}
