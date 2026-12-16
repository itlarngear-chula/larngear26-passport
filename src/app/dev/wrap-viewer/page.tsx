"use client";

import { notFound } from "next/navigation";
import { useState } from "react";
import { WRAP_SLIDE_REGISTRY } from "@/components/wrap/registry";
import { WrapViewer } from "@/components/wrap/viewer/WrapViewer";
import {
  MOCK_MISSING_DATA_SNAPSHOT,
  MOCK_WRAP_HOUSES,
  createMockHouseSlides,
  resolveWrapHouseTheme,
} from "@/mocks/wrap/fixtures";

type DemoPreset =
  | "basil"
  | "bazooka"
  | "bamee"
  | "banana"
  | "babylon"
  | "bartender"
  | "baroque"
  | "baboon"
  | "missing_data"
  | "single_slide";

export default function WrapViewerDevPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const [preset, setPreset] = useState<DemoPreset>("basil");
  const [viewerOpen, setViewerOpen] = useState(false);

  const matchedHouseIndex = MOCK_WRAP_HOUSES.findIndex(
    (item) => item.themeKey === preset,
  );
  const houseIndex = matchedHouseIndex >= 0 ? matchedHouseIndex : 0;

  const house = MOCK_WRAP_HOUSES[houseIndex] ?? MOCK_WRAP_HOUSES[0];
  const theme = resolveWrapHouseTheme(house.themeKey, house.name);
  const slides =
    preset === "missing_data"
      ? MOCK_MISSING_DATA_SNAPSHOT.slides
      : preset === "single_slide"
        ? createMockHouseSlides(house, houseIndex).slice(0, 1)
        : createMockHouseSlides(house, houseIndex);

  return (
    <main className="bg-background-900 text-plain-cream min-h-dvh p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <h1 className="text-th-h1">WrapViewer Dev Demo (IT-04-FE-02)</h1>
        <p className="text-body text-plain-cream/75">
          เลือกบ้านหรือ edge case เพื่อทดสอบตัวเล่น Story (ปัดขึ้นบนหน้าปก,
          ปัดซ้าย/ขวา/ขึ้น/ลง, แตะซ้าย/ขวา, กดค้างเพื่อ pause, คีย์บอร์ดลูกศร,
          และแตะซองจดหมาย)
        </p>

        <div className="flex flex-wrap gap-2">
          {MOCK_WRAP_HOUSES.map((item, idx) => {
            const key = (item.themeKey ?? "basil") as DemoPreset;
            const selected = preset === key;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreset(key)}
                className={`text-button inline-flex items-center gap-2 rounded-full px-4 py-1.5 transition ${
                  selected
                    ? "bg-plain-cream text-background-900 font-semibold"
                    : "text-plain-cream bg-white/10 hover:bg-white/20"
                }`}
              >
                <span
                  aria-hidden
                  className="inline-block h-3 w-3 rounded-full border border-white/40"
                  style={{ backgroundColor: item.color ?? "#FCCDEB" }}
                />
                {idx + 1}. {item.name}
              </button>
            );
          })}

          {(["missing_data", "single_slide"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPreset(mode)}
              className={`text-button rounded-full px-4 py-1.5 transition ${
                preset === mode
                  ? "bg-plain-pink text-background-900 font-semibold"
                  : "text-plain-cream bg-white/10 hover:bg-white/20"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          className="text-button-lg bg-plain-cream text-background-900 rounded-full px-6 py-3 font-semibold"
        >
          เปิด WrapViewer (
          {matchedHouseIndex >= 0 ? `บ้าน${house.name}` : preset})
        </button>
      </div>

      {viewerOpen && (
        <WrapViewer
          slides={slides}
          theme={theme}
          registry={WRAP_SLIDE_REGISTRY}
          onClose={() => setViewerOpen(false)}
        />
      )}
    </main>
  );
}
