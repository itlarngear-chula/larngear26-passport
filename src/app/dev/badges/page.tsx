import { notFound } from "next/navigation";
import Link from "next/link";
import { BadgeCollection } from "@/components/badges/BadgeCollection";
import { BadgePreview } from "@/components/badges/BadgePreview";

export default function DevBadgesPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return (
    <main className="min-h-dvh bg-[#081738] px-4 py-8 text-[#feffed]">
      <div className="mx-auto max-w-[402px] space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold">Dev Preview: Badges (IT-224)</h1>
          <Link
            href="/badges/scan"
            className="rounded-xl bg-[#dbbcf5] px-3 py-1.5 text-xs font-semibold text-[#07274d]"
          >
            เปิด /badges/scan
          </Link>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#b3cee9]">
            1. Profile Tab &ldquo;หลัก&rdquo; — BadgePreview (6 items)
          </p>
          <BadgePreview viewAllHref="#badge-collection" />
        </div>

        <div id="badge-collection" className="space-y-2">
          <p className="text-xs font-semibold text-[#b3cee9]">
            2. Profile Tab &ldquo;เหรียญตรา&rdquo; — BadgeCollection (18 items)
          </p>
          <BadgeCollection />
        </div>
      </div>
    </main>
  );
}
