/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";

export interface BoothQrCodeProps {
  value: string;
  label: string;
  size?: number;
  className?: string;
}

/**
 * Generates a real scannable ISO/IEC 18004 QR code PNG data URL on the client.
 * Never uses dangerouslySetInnerHTML.
 */
export function BoothQrCode({
  value,
  label,
  size = 180,
  className = "",
}: BoothQrCodeProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: "M",
      color: {
        dark: "#081738",
        light: "#FFFFFF",
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl(null);
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-xl bg-white/10 text-xs text-white/60 ${className}`}
      >
        กำลังสร้าง QR…
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR Code สำหรับ ${label}`}
      width={size}
      height={size}
      className={`rounded-xl bg-white p-1.5 ${className}`}
    />
  );
}
