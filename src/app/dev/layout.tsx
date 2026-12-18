import type { ReactNode } from "react";
import { notFound } from "next/navigation";

/**
 * Single production guard covering all `app/dev/*` demo routes.
 */
export default function DevRoutesLayout({ children }: { children: ReactNode }) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <>{children}</>;
}
