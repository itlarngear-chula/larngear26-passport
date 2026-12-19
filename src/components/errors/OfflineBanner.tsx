"use client";

import { Check, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { cn } from "@/lib/cn";
import "./error-screen.css";

const BACK_ONLINE_MS = 3000;

/**
 * Floating pill at the top of every page: shown while the device is
 * offline, then turns mint for a few seconds once the connection is back.
 * Mounted once in Providers.
 */
export function OfflineBanner() {
  const online = useOnlineStatus();
  const [prevOnline, setPrevOnline] = useState(online);
  const [backOnline, setBackOnline] = useState(false);

  // Derive "just reconnected" during render instead of in an effect.
  if (online !== prevOnline) {
    setPrevOnline(online);
    setBackOnline(online);
  }

  useEffect(() => {
    if (!backOnline) return;
    const timer = setTimeout(() => setBackOnline(false), BACK_ONLINE_MS);
    return () => clearTimeout(timer);
  }, [backOnline]);

  const visible = !online || backOnline;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-3 z-[60] mx-auto max-w-sm"
    >
      {visible && (
        <p
          key={online ? "online" : "offline"}
          className={cn(
            "error-drop-in text-background-900 flex items-center gap-2.5 rounded-full px-3.5 py-2.5 font-sans text-[0.8125rem] font-semibold shadow-[0_6px_18px_rgb(8_23_56/0.4)]",
            online ? "bg-plain-mint" : "bg-plain-cream",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-2.5 rounded-full",
              online ? "bg-status-success" : "bg-status-error",
            )}
          />
          <span className="flex-1">
            {online ? "กลับมาออนไลน์แล้ว" : "ออฟไลน์อยู่ กำลังรอสัญญาณ…"}
          </span>
          {online ? (
            <Check aria-hidden="true" className="size-[18px]" />
          ) : (
            <WifiOff
              aria-hidden="true"
              className="text-background-400 size-[18px]"
            />
          )}
        </p>
      )}
    </div>
  );
}
