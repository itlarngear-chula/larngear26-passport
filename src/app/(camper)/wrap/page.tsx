"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { WRAP_SLIDE_REGISTRY } from "@/components/wrap/registry";
import { WrapStateScreen } from "@/components/wrap/states/WrapStateScreen";
import { resolveWrapHouseTheme } from "@/components/wrap/theme/wrap-themes";
import { WrapViewer } from "@/components/wrap/viewer/WrapViewer";
import { useAuth } from "@/hooks/useAuth";
import { useMyBadges } from "@/hooks/useBadges";
import { useMyWrap } from "@/hooks/useWrap";
import {
  buildMyPassportSlide,
  withMyPassportSlide,
} from "@/lib/wrap/my-passport";
import { withShareCardSlide } from "@/lib/wrap/share-card";
import { markWrapSeen } from "@/lib/wrap/wrap-seen";

export default function CamperWrapPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useMyWrap();
  // The camper's own stamps. If they fail to load, the Wrap plays without them.
  const badges = useMyBadges();
  const snapshot = data?.snapshot;
  const badgeCollection = badges.data;

  // Home does not have to announce a Wrap that was opened from a link.
  const camperId = user?.id;
  const isPlayable = Boolean(snapshot);
  useEffect(() => {
    if (camperId && isPlayable) markWrapSeen(camperId);
  }, [camperId, isPlayable]);

  const houseName = data?.house?.name ?? "";
  const houseThemeKey = data?.house?.themeKey ?? null;
  const slides = useMemo(
    () =>
      snapshot
        ? withShareCardSlide(
            withMyPassportSlide(
              snapshot.slides,
              buildMyPassportSlide(badgeCollection),
            ),
            { name: houseName, themeKey: houseThemeKey },
          )
        : [],
    [snapshot, badgeCollection, houseName, houseThemeKey],
  );

  const theme = resolveWrapHouseTheme(
    data?.house?.themeKey,
    data?.house?.name ?? undefined,
  );

  if (isLoading) {
    return <WrapStateScreen kind="loading" theme={theme} />;
  }

  if (!data) {
    return (
      <WrapStateScreen
        kind="error"
        theme={theme}
        error={error}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  if (data.status === "no_house") {
    return <WrapStateScreen kind="no_house" theme={theme} />;
  }

  if (data.status === "not_open" || !data.isOpen) {
    return (
      <WrapStateScreen
        kind="not_open"
        theme={theme}
        opensAt={data.opensAt}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  if (data.status === "not_published" || !data.snapshot) {
    return (
      <WrapStateScreen
        kind="not_published"
        theme={theme}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  // Wait for the stamps so the passport slide does not appear mid-story.
  if (badges.isLoading) {
    return <WrapStateScreen kind="loading" theme={theme} />;
  }

  return (
    <WrapViewer
      slides={slides}
      theme={theme}
      registry={WRAP_SLIDE_REGISTRY}
      onClose={() => router.push("/")}
    />
  );
}
