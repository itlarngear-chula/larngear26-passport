"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { WordleGameFlow } from "@/components/wordle/screens/WordleGameFlow";
import { wordleQueryKeys } from "@/hooks/useWordle";
import {
  setMockWordlePreset,
  type MockWordlePreset,
} from "@/mocks/wordle/mock";

const PRESETS: ReadonlyArray<{ id: MockWordlePreset; label: string }> = [
  { id: "open", label: "Mid-Camp (D3 Open)" },
  { id: "locked", label: "All Locked" },
  { id: "closed", label: "D1 Closed" },
  { id: "bonus_unlocked", label: "Bonus Unlocked" },
  { id: "bonus_solved", label: "Bonus Solved" },
  { id: "long_32", label: "5 & 32 Letters" },
  { id: "rate_limited", label: "Rate Limited" },
  { id: "error", label: "API Error" },
];

export function DevWordleGameClient() {
  const queryClient = useQueryClient();
  const [activePreset, setActivePreset] = useState<MockWordlePreset>("open");
  const [navNote, setNavNote] = useState<string | null>(null);

  const handleSwitchPreset = (preset: MockWordlePreset) => {
    setMockWordlePreset(preset);
    setActivePreset(preset);
    void queryClient.invalidateQueries({ queryKey: wordleQueryKeys.status() });
  };

  return (
    <main className="text-plain-cream min-h-dvh bg-[#040a1d] pb-8">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-center gap-1.5 px-4 pt-4">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => handleSwitchPreset(p.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              activePreset === p.id
                ? "bg-plain-lavender text-background-900"
                : "text-plain-cream/80 bg-white/10 hover:bg-white/20"
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {navNote && (
        <p className="text-plain-sky mt-2 text-center text-xs">{navNote}</p>
      )}

      <WordleGameFlow
        key={activePreset}
        camperName="น้องมุก"
        onBackToGames={() => setNavNote("กดปุ่ม ← เกมส์ (mock navigation)")}
        onBackHome={() => setNavNote("กดปุ่ม กลับหน้าหลัก (mock navigation)")}
      />
    </main>
  );
}
