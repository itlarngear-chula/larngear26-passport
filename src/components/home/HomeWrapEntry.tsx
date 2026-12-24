"use client";

import { useState } from "react";
import { WrapArrivalDialog } from "@/components/wrap/WrapArrivalDialog";
import { WrapEntryCard } from "@/components/wrap/WrapEntryCard";
import { useAuth } from "@/hooks/useAuth";
import { useIsCamper } from "@/hooks/useProfile";
import { useMyWrap } from "@/hooks/useWrap";
import { hasSeenWrap, markWrapSeen } from "@/lib/wrap/wrap-seen";
import type { WrapHouseSummary } from "@/types/wrap";

/** Optional Home section: API failures and pending states leave no placeholder. */
export function HomeWrapEntry() {
  const { user } = useAuth();
  const isCamper = useIsCamper();
  const { data } = useMyWrap({ enabled: isCamper });

  if (
    !user ||
    data?.status !== "ready" ||
    !data.isOpen ||
    data.snapshot?.status !== "published" ||
    !data.house
  ) {
    return null;
  }

  return <OpenWrap key={user.id} camperId={user.id} house={data.house} />;
}

/** Mounted only once the Wrap is out, so the first visit after that announces it. */
function OpenWrap({
  camperId,
  house,
}: {
  camperId: string;
  house: WrapHouseSummary;
}) {
  const [isNew, setIsNew] = useState(() => !hasSeenWrap(camperId));
  const [isAnnounced, setIsAnnounced] = useState(isNew);

  return (
    <section aria-label="LG Wrap" className="mt-16 mb-6 w-full px-6">
      <WrapEntryCard
        houseName={house.name}
        houseThemeKey={house.themeKey}
        isNew={isNew}
        className="mx-auto w-full max-w-100"
      />
      {isAnnounced && (
        <WrapArrivalDialog
          houseName={house.name}
          houseThemeKey={house.themeKey}
          onOpen={() => {
            markWrapSeen(camperId);
            setIsNew(false);
          }}
          onLater={() => {
            // The card keeps its "new" sticker until the next visit.
            markWrapSeen(camperId);
            setIsAnnounced(false);
          }}
        />
      )}
    </section>
  );
}
