"use client";

import { useMyWrap } from "@/hooks/useWrap";
import { useIsCamper } from "@/hooks/useProfile";
import { WrapEntryCard } from "@/components/wrap/WrapEntryCard";

/** Optional Home section: API failures and pending states leave no placeholder. */
export function HomeWrapEntry() {
  const isCamper = useIsCamper();
  const { data } = useMyWrap({ enabled: isCamper });

  if (
    data?.status !== "ready" ||
    !data.isOpen ||
    data.snapshot?.status !== "published" ||
    !data.house
  ) {
    return null;
  }

  return (
    <section aria-label="LG Wrap" className="mt-16 mb-6 w-full px-6">
      <WrapEntryCard
        houseThemeKey={data.house.themeKey}
        houseName={data.house.name}
        className="mx-auto w-full max-w-2xl text-left"
      />
    </section>
  );
}
