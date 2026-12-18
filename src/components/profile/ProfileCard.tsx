import Image from "next/image";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type ProfileCardProps = {
  title: string;
  /** Background art: "wave" (Figma 1070:2086) or "corners" (1070:2125). */
  art: "wave" | "corners";
  /** Right of the title, e.g. a link. */
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
};

/** A card on the profile page: title, optional action, then the content. */
export function ProfileCard({
  title,
  art,
  action,
  className,
  children,
}: ProfileCardProps) {
  return (
    // #171b4a is Figma background/800; the token in globals.css is darker.
    <section
      className={cn(
        "text-base-white relative isolate overflow-hidden rounded-2xl bg-[#171b4a] p-4",
        className,
      )}
    >
      {art === "wave" ? (
        <Image
          src="/images/profile/card-wave.webp"
          alt=""
          fill
          sizes="552px"
          className="-z-1 object-cover"
        />
      ) : (
        <>
          <Image
            src="/images/profile/card-corner-top.webp"
            alt=""
            fill
            sizes="552px"
            className="-z-1 object-cover"
          />
          <div className="absolute top-[-15.64%] left-[-22.53%] -z-1 h-[147.84%] w-full">
            <Image
              src="/images/profile/card-corner-bottom.webp"
              alt=""
              fill
              sizes="552px"
            />
          </div>
        </>
      )}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-th-h3">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
