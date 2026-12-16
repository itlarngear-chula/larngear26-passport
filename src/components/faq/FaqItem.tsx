/* eslint-disable @next/next/no-img-element */
"use client";

import { useId, type KeyboardEvent } from "react";
import type { FaqItem as FaqItemData } from "@/types/faq";
import { FaqAnswer } from "./FaqAnswer";

export interface FaqItemProps {
  item: FaqItemData;
  isOpen: boolean;
  onToggle: (id: string) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLButtonElement>) => void;
  buttonRef?: (el: HTMLButtonElement | null) => void;
}

/**
 * Single FAQ accordion row aligned with Figma Landing Page FAQs (node 347:713):
 * bold cream question (`text-th-h1`), 4-point pastel star toggle artwork on the
 * right that flips smoothly when expanded, and safe `FaqAnswer` content below.
 */
export function FaqItem({
  item,
  isOpen,
  onToggle,
  onKeyDown,
  buttonRef,
}: FaqItemProps) {
  const reactId = useId();
  const buttonId = `faq-trigger-${reactId}`;
  const panelId = `faq-panel-${reactId}`;

  return (
    <div className="border-plain-cream/15 border-b py-4 first:pt-2 last:border-b-0">
      <h3 className="m-0">
        <button
          ref={buttonRef}
          id={buttonId}
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => onToggle(item.id)}
          onKeyDown={onKeyDown}
          className="group focus-visible:outline-plain-pink flex w-full cursor-pointer items-start justify-between gap-4 text-left focus-visible:rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          <span className="text-th-h1 text-plain-cream group-hover:text-plain-pink-light min-w-0 flex-1 break-words transition-colors">
            {item.question}
          </span>

          {/* Figma 4-point pastel star toggle icon (40x40px) */}
          <span
            aria-hidden
            className={`relative mt-0.5 h-10 w-10 shrink-0 overflow-hidden transition-transform duration-300 motion-reduce:transition-none ${
              isOpen ? "-scale-y-100 rotate-180" : ""
            }`}
          >
            <img
              src="/images/faq/star-toggle.png"
              alt=""
              className="pointer-events-none absolute top-[-181.25%] left-[-125%] h-[281.25%] w-[225%] max-w-none"
            />
          </span>
        </button>
      </h3>

      {isOpen && (
        <div
          id={panelId}
          role="region"
          aria-labelledby={buttonId}
          className="pt-2 pr-12"
        >
          <FaqAnswer content={item.answer} />
        </div>
      )}
    </div>
  );
}
