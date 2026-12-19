import { Pencil } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/cn";

type BioCardProps = {
  bio: string | null;
  onEdit: () => void;
};

// Figma bio card (UI page, 1070:2086).
export function BioCard({ bio, onEdit }: BioCardProps) {
  return (
    // #171b4a is Figma background/800; the token in globals.css is darker.
    <section className="text-base-white relative isolate overflow-hidden rounded-2xl bg-[#171b4a] p-4">
      <Image
        src="/images/profile/card-wave.webp"
        alt=""
        fill
        sizes="552px"
        className="-z-1 object-cover"
      />
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-th-h3">ประวัติ</h2>
        <button
          type="button"
          aria-label="แก้ไขประวัติ"
          onClick={onEdit}
          // after: the whole card is the target, not only the icon.
          className="text-plain-sky focus-visible:after:outline-neon-cyan outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:-outline-offset-2"
        >
          <Pencil aria-hidden className="size-4" />
        </button>
      </div>
      <p
        className={cn(
          "text-th-h4 mt-2 wrap-anywhere whitespace-pre-line",
          !bio && "text-base-muted font-normal",
        )}
      >
        {bio || "ยังไม่มีประวัติ"}
      </p>
    </section>
  );
}
