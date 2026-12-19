"use client";

import { useEffect, useRef, useState } from "react";

export type CameraErrorReason = "denied" | "unavailable";

export interface QrCameraViewProps {
  /** When false, camera tracks are stopped immediately. */
  active: boolean;
  /** When true, video stays visible but QR decoding is paused (e.g. while verifying). */
  paused?: boolean;
  onDetect: (code: string) => void;
  onCameraError: (reason: CameraErrorReason) => void;
}

const DECODE_INTERVAL_MS = 160;

function stopStream(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function QrCameraView({
  active,
  paused = false,
  onDetect,
  onCameraError,
}: QrCameraViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  const onDetectRef = useRef(onDetect);
  const onErrorRef = useRef(onCameraError);
  const [resumeTick, setResumeTick] = useState(0);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    onDetectRef.current = onDetect;
  }, [onDetect]);

  useEffect(() => {
    onErrorRef.current = onCameraError;
  }, [onCameraError]);

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let timerId: number | null = null;
    let detected = false;
    let stoppedOnHide = false;

    const cleanup = () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
      stopStream(stream);
      stream = null;
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };

    const handleVisibilityOrHide = () => {
      if (document.hidden) {
        stoppedOnHide = true;
        cleanup();
      } else if (stoppedOnHide) {
        stoppedOnHide = false;
        setResumeTick((n) => n + 1);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrHide);
    window.addEventListener("pagehide", cleanup);

    async function startCamera() {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        if (!cancelled) onErrorRef.current("unavailable");
        return;
      }

      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false,
          });
        } catch (err) {
          // Fallback for desktop webcams that reject facingMode constraints
          if (
            err instanceof DOMException &&
            (err.name === "OverconstrainedError" ||
              err.name === "ConstraintNotSatisfiedError")
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
          } else {
            throw err;
          }
        }
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          onErrorRef.current("denied");
        } else {
          onErrorRef.current("unavailable");
        }
        return;
      }

      // If unmounted while getUserMedia was pending, stop tracks immediately.
      if (cancelled) {
        stopStream(stream);
        stream = null;
        return;
      }

      const video = videoRef.current;
      if (!video) {
        stopStream(stream);
        stream = null;
        return;
      }

      video.srcObject = stream;
      try {
        await video.play();
      } catch {
        // iOS Safari may throw AbortError if navigated away mid-play
        if (cancelled) {
          stopStream(stream);
          stream = null;
          return;
        }
      }

      let jsQR: typeof import("jsqr").default;
      try {
        ({ default: jsQR } = await import("jsqr"));
      } catch {
        cleanup();
        if (!cancelled) {
          onErrorRef.current("unavailable");
        }
        return;
      }
      if (cancelled) {
        cleanup();
        return;
      }

      timerId = window.setInterval(() => {
        if (cancelled || detected || pausedRef.current) return;
        const v = videoRef.current;
        const canvas = canvasRef.current;
        if (!v || !canvas || v.readyState < HTMLMediaElement.HAVE_ENOUGH_DATA) {
          return;
        }

        const width = v.videoWidth;
        const height = v.videoHeight;
        if (!width || !height) return;

        // Downscale wide frames to keep decode fast on low-end mobile devices
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(width, height));
        const targetW = Math.max(1, Math.round(width * scale));
        const targetH = Math.max(1, Math.round(height * scale));

        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(v, 0, 0, targetW, targetH);
        const imageData = ctx.getImageData(0, 0, targetW, targetH);
        const result = jsQR(imageData.data, targetW, targetH, {
          inversionAttempts: "dontInvert",
        });

        const raw = result?.data?.trim();
        if (raw) {
          detected = true;
          onDetectRef.current(raw);
        }
      }, DECODE_INTERVAL_MS);
    }

    void startCamera();

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityOrHide);
      window.removeEventListener("pagehide", cleanup);
      cleanup();
    };
  }, [active, resumeTick]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#11142a]">
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="h-full w-full object-cover"
      />
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {/* Dimmed overlay with centered 264x264 QR scan cutout (Figma A2) */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center pt-[174px]"
        aria-hidden="true"
      >
        <div className="relative h-[264px] w-[264px] rounded-[24px] shadow-[0_0_0_9999px_rgba(8,23,56,0.62)]">
          {/* 4 Lavender corner brackets */}
          <span className="absolute -top-0.5 -left-0.5 h-[38px] w-[38px] rounded-tl-[26px] border-t-4 border-l-4 border-[#dbbcf5]" />
          <span className="absolute -top-0.5 -right-0.5 h-[38px] w-[38px] rounded-tr-[26px] border-t-4 border-r-4 border-[#dbbcf5]" />
          <span className="absolute -bottom-0.5 -left-0.5 h-[38px] w-[38px] rounded-bl-[26px] border-b-4 border-l-4 border-[#dbbcf5]" />
          <span className="absolute -right-0.5 -bottom-0.5 h-[38px] w-[38px] rounded-br-[26px] border-r-4 border-b-4 border-[#dbbcf5]" />

          {/* Glowing scan bar (respects prefers-reduced-motion) */}
          {!paused && (
            <span className="absolute top-1/2 right-[18px] left-[18px] h-[2px] -translate-y-1/2 rounded-full bg-[#dbbcf5] shadow-[0_0_12px_#dbbcf5] motion-safe:animate-pulse" />
          )}
        </div>
      </div>
    </div>
  );
}
