"use client";

import { useRouter } from "next/navigation";
import { WRAP_SLIDE_REGISTRY } from "@/components/wrap/registry";
import { WrapStateScreen } from "@/components/wrap/states/WrapStateScreen";
import { resolveWrapHouseTheme } from "@/components/wrap/theme/wrap-themes";
import { WrapViewer } from "@/components/wrap/viewer/WrapViewer";
import { useMyWrap } from "@/hooks/useWrap";

export default function CamperWrapPage() {
  const router = useRouter();
  const { data, isLoading, error, refetch } = useMyWrap();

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

  return (
    <WrapViewer
      slides={data.snapshot.slides}
      theme={theme}
      registry={WRAP_SLIDE_REGISTRY}
      onClose={() => router.push("/")}
    />
  );
}
