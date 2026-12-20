import type { Metadata } from "next";
import { Mitr } from "next/font/google";
import { WasteSortingGame } from "@/components/waste-sorting/WasteSortingGame";

// Only this game uses Mitr, so other pages do not load it.
const mitr = Mitr({
  subsets: ["latin", "thai"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "เพราะความจริงน่ะมีเพียงถังเดียวเท่านั้น! | LG26 Passport",
};

/** Waste Sorting game (IT-08). */
export default function WasteSortingPage() {
  return (
    <main className={`${mitr.className} bg-background-900 flex-1`}>
      <WasteSortingGame />
    </main>
  );
}
