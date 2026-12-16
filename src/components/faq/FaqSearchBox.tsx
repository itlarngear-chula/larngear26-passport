"use client";

import { useEffect, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export interface FaqSearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  debounceMs?: number;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Debounced FAQ search input with clear button (IT-06-FE-02).
 */
export function FaqSearchBox({
  value,
  onChange,
  debounceMs = 250,
  placeholder = "ค้นหาคำถามที่พบบ่อย...",
  disabled = false,
  className = "",
}: FaqSearchBoxProps) {
  const [draft, setDraft] = useState(value);
  const [prevExternalValue, setPrevExternalValue] = useState(value);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<number | null>(null);

  // Sync draft when parent resets/changes `value` externally without effect setState
  if (value !== prevExternalValue) {
    setPrevExternalValue(value);
    setDraft(value);
  }

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleInputChange = (nextValue: string) => {
    setDraft(nextValue);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    if (debounceMs <= 0) {
      onChange(nextValue);
      return;
    }
    timerRef.current = window.setTimeout(() => {
      onChange(nextValue);
      timerRef.current = null;
    }, debounceMs);
  };

  const handleClear = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setDraft("");
    onChange("");
    inputRef.current?.focus();
  };

  return (
    <div
      role="search"
      className={`border-plain-cream/25 bg-background-900/55 focus-within:border-plain-pink focus-within:bg-background-900/75 relative flex items-center rounded-full border px-4 py-2.5 transition ${className}`}
    >
      <Search
        aria-hidden
        className="text-plain-cream/65 mr-2.5 h-4 w-4 shrink-0"
      />
      <input
        ref={inputRef}
        type="search"
        value={draft}
        disabled={disabled}
        maxLength={100}
        onChange={(e) => handleInputChange(e.target.value)}
        placeholder={placeholder}
        aria-label="ค้นหาคำถามที่พบบ่อย"
        className="text-body text-plain-cream placeholder:text-plain-cream/55 w-full min-w-0 bg-transparent focus:outline-none disabled:opacity-50 [&::-webkit-search-cancel-button]:hidden"
      />
      {draft.length > 0 && !disabled && (
        <button
          type="button"
          onClick={handleClear}
          aria-label="ล้างคำค้นหา"
          className="bg-plain-cream/15 text-plain-cream hover:bg-plain-cream/25 focus-visible:outline-plain-pink ml-2 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <X aria-hidden className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
