import type { Metadata } from "next";
import { AdminGearPanel } from "@/components/gear/AdminGearPanel";

export const metadata: Metadata = { title: "จัดการ Gear | LG26 Passport" };

export default function AdminGearPage() {
  return (
    <main className="min-h-dvh bg-[#101931] px-3 py-4 text-[#fff6d9] sm:px-6 sm:py-7 lg:px-8 lg:py-8">
      <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6">
        <header className="relative isolate overflow-hidden rounded-3xl border border-[#655d91] bg-[linear-gradient(115deg,#182343_28%,#323060_66%,#51437b)] px-5 py-5 sm:px-8 sm:py-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10"
          >
            <div className="absolute -right-12 -bottom-32 h-48 w-80 -rotate-12 rounded-[50%] bg-[linear-gradient(110deg,#aca6fc,#f4c9ee,#ffecab)] opacity-80 sm:-bottom-36 sm:h-56 sm:w-[31rem]" />
            <div className="absolute top-4 right-3 h-24 w-40 bg-[url('/images/wrap/constellation-lines.svg')] bg-contain bg-center bg-no-repeat opacity-35 sm:top-4 sm:right-12 sm:h-28 sm:w-72 sm:opacity-65" />
            <div className="absolute top-3 right-5 h-24 w-40 bg-[url('/images/wrap/constellation-stars.svg')] bg-contain bg-center bg-no-repeat opacity-50 sm:top-3 sm:right-14 sm:h-28 sm:w-72 sm:opacity-90" />
          </div>
          <p className="text-xs font-semibold tracking-[0.18em] text-[#e4d7fa]">
            LG26 PASSPORT
          </p>
          <h1 className="mt-2 text-2xl font-bold sm:text-4xl">จัดการ Gear</h1>
        </header>
        <AdminGearPanel />
      </div>
    </main>
  );
}
