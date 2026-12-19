"use client";

import { AppErrorView } from "@/components/errors/AppErrorView";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <AppErrorView error={error} reset={reset} />;
}
