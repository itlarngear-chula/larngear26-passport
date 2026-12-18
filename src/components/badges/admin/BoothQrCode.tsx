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

export async function generateBoothQrPngDataUrl(
  value: string,
  pixelWidth = 600,
): Promise<string> {
  return QRCode.toDataURL(value, {
    width: pixelWidth,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#081738",
      light: "#FFFFFF",
    },
  });
}

interface QrRenderState {
  forValue: string;
  url: string | null;
  failed: boolean;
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
  const [qrState, setQrState] = useState<QrRenderState>({
    forValue: "",
    url: null,
    failed: false,
  });

  useEffect(() => {
    let cancelled = false;

    void generateBoothQrPngDataUrl(value, size * 2)
      .then((url) => {
        if (!cancelled) {
          setQrState({ forValue: value, url, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrState({ forValue: value, url: null, failed: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  const isCurrent = qrState.forValue === value;

  if (!isCurrent) {
    return (
      <div
        role="status"
        style={{ width: size, height: size }}
        className={`flex items-center justify-center rounded-xl border border-[#081738]/20 bg-white text-xs font-medium text-[#081738]/75 ${className}`}
      >
        กำลังสร้าง QR…
      </div>
    );
  }

  if (qrState.failed || !qrState.url) {
    return (
      <div
        role="alert"
        style={{ width: size, height: size }}
        className={`flex flex-col items-center justify-center rounded-xl border border-rose-500/40 bg-rose-50 p-3 text-center text-xs font-medium text-rose-700 ${className}`}
      >
        <span>สร้าง QR ไม่สำเร็จ</span>
        <span className="mt-1 text-[11px] font-normal text-rose-600">
          ใช้รหัส 8 หลักด้านล่างแทนได้
        </span>
      </div>
    );
  }

  return (
    <img
      src={qrState.url}
      alt={`QR Code สำหรับ ${label}`}
      width={size}
      height={size}
      className={`rounded-xl bg-white p-1.5 ${className}`}
    />
  );
}
