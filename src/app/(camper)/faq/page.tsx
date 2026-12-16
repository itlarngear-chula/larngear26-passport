import type { Metadata } from "next";
import { FaqBackdrop } from "./FaqBackdrop";
import { FaqPageContent } from "./FaqPageContent";

export const metadata: Metadata = {
  title: "คำถามที่พบบ่อย | LG26 Passport",
};

export default function FaqPage() {
  return (
    <main className="text-plain-cream relative isolate min-h-dvh flex-1 overflow-hidden px-8 pt-16 pb-24">
      <FaqBackdrop />
      <div className="mx-auto max-w-2xl">
        <h1 className="font-en-display text-center text-5xl font-bold tracking-wide drop-shadow-md">
          FAQs
        </h1>
        <div className="mt-24">
          <FaqPageContent />
        </div>
      </div>
    </main>
  );
}
