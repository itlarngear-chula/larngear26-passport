"use client";

import { AppErrorView } from "@/components/errors/AppErrorView";
import "./globals.css";

/**
 * Replaces the root layout when it crashes, so it brings its own <html>
 * and <body>. The layout's fonts aren't loaded here; the system fallback
 * in --font-sans is fine for a rare screen like this.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="th" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <AppErrorView error={error} reset={reset} />
      </body>
    </html>
  );
}
