import { Pencil, ScanQrCode } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";

type ProfileActionsProps = {
  onEdit: () => void;
};

// Layout from the Figma file "LG Passport · Badge scan" (36:55). The edit
// button keeps the lavender of the main file (UI page, 426:2121).
export function ProfileActions({ onEdit }: ProfileActionsProps) {
  return (
    <div className="flex gap-2.5">
      <div className="relative min-w-0 flex-1">
        <Link
          href="/badges/scan"
          className="bg-neon-yellow text-button-lg text-background-900 focus-visible:outline-neon-cyan relative isolate flex h-12 items-center justify-center gap-2 overflow-hidden rounded-xl font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 max-[359px]:text-sm"
        >
          <Image
            src="/images/profile/scan.webp"
            alt=""
            fill
            sizes="420px"
            className="-z-1 object-cover"
          />
          <ScanQrCode aria-hidden className="size-5.5 shrink-0" />
          สแกนรับเหรียญ
        </Link>
        <Image
          src="/images/profile/scan-star.webp"
          alt=""
          width={30}
          height={31}
          className="pointer-events-none absolute -top-3.5 -left-3 -rotate-14"
        />
        <Image
          src="/images/profile/scan-sparkle.webp"
          alt=""
          width={26}
          height={31}
          className="pointer-events-none absolute -top-4.5 -right-0.5 rotate-8"
        />
      </div>
      <Button
        variant="lavender"
        size="sm"
        leftIcon={<Pencil aria-hidden />}
        onClick={onEdit}
        className="text-neon-navy h-12 w-33 shrink-0 gap-1.5 rounded-xl px-0 font-semibold"
      >
        แก้ไขโปรไฟล์
      </Button>
    </div>
  );
}
