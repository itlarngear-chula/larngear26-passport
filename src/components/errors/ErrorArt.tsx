import Image from "next/image";

/* Illustrations for the error screens. All decorative (aria-hidden). */

function Sparkle({ className, fill }: { className: string; fill: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M12 2l2.6 6.9L22 12l-7.4 3.1L12 22l-2.6-6.9L2 12l7.4-3.1z"
        fill={fill}
      />
    </svg>
  );
}

const GEAR =
  "M43 4h14l2 11 7 3 9-6 10 10-6 9 3 7 11 2v14l-11 2-3 7 6 9-10 10-9-6-7 3-2 11H43l-2-11-7-3-9 6-10-10 6-9-3-7-11-2V43l11-2 3-7-6-9 10-10 9 6 7-3z";

/** 404: the mascot drifting inside a dashed orbit. */
export function LostMascotArt() {
  return (
    <div
      aria-hidden="true"
      className="relative flex size-[264px] items-center justify-center"
    >
      <div className="error-orbit border-plain-lavender/55 absolute inset-0 rounded-full border-2 border-dashed">
        <Sparkle
          fill="#f9eb4c"
          className="absolute -top-[11px] left-[121px] size-[22px]"
        />
        <Sparkle
          fill="#8efdea"
          className="absolute bottom-[30px] left-2 size-3.5"
        />
      </div>
      <div className="absolute inset-11 rounded-full bg-[radial-gradient(circle,rgb(219_188_245/0.28),transparent_70%)]" />
      <Image
        src="/images/login-mascot.png"
        alt=""
        width={210}
        height={129}
        priority
        className="error-float relative h-auto w-[210px]"
      />
      <span className="bg-plain-pink text-background-900 absolute right-1.5 bottom-[34px] rotate-[8deg] rounded-full px-3 py-1.5 text-[0.8125rem] font-bold">
        หาไม่เจอ?
      </span>
    </div>
  );
}

/** 500: a big gear stuck against a small one ("Larngear" = gear yard). */
export function JammedGearsArt() {
  return (
    <div aria-hidden="true" className="relative h-[220px] w-[240px]">
      <svg
        viewBox="0 0 100 100"
        className="error-jam absolute top-5 left-2.5 size-[150px]"
      >
        <path
          d={GEAR}
          fill="#dbbcf5"
          stroke="#081738"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="15" fill="#081738" />
        <path
          d="M50 4 46 24l8 8-6 14"
          fill="none"
          stroke="#081738"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <svg
        viewBox="0 0 100 100"
        className="absolute top-[104px] right-1.5 size-[92px]"
      >
        <path
          d={GEAR}
          fill="#fcacc9"
          stroke="#081738"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="15" fill="#081738" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        className="absolute top-10 right-[22px] size-10"
        fill="none"
        stroke="#f9eb4c"
        strokeWidth="2.5"
        strokeLinecap="round"
      >
        <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      </svg>
    </div>
  );
}

/** 403: an arched door with a padlock. */
export function LockedDoorArt() {
  return (
    <div
      aria-hidden="true"
      className="relative flex size-[220px] items-center justify-center"
    >
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(252_172_201/0.3),transparent_70%)]" />
      <div className="bg-background-400 border-plain-lavender relative flex h-44 w-[150px] items-center justify-center rounded-t-[75px] rounded-b-[18px] border-4 shadow-[0_12px_30px_rgb(8_23_56/0.5)]">
        <div className="border-plain-lavender/50 absolute inset-x-3.5 top-3.5 bottom-2.5 rounded-t-[60px] rounded-b-[10px] border-2 border-dashed" />
        <svg viewBox="0 0 42 42" className="relative size-16">
          <rect
            x="9"
            y="18"
            width="24"
            height="18"
            rx="5"
            fill="#fcacc9"
            stroke="#081738"
            strokeWidth="2.5"
          />
          <path
            d="M14 18v-4a7 7 0 0 1 14 0v4"
            fill="none"
            stroke="#fcacc9"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle cx="21" cy="26" r="2.6" fill="#081738" />
          <path
            d="M21 28v3"
            stroke="#081738"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <span className="bg-neon-yellow text-background-900 absolute bottom-[26px] left-0 -rotate-[8deg] rounded-full px-3 py-1.5 text-[0.8125rem] font-bold">
        ปิดอยู่นะ
      </span>
    </div>
  );
}

/** Offline: crossed-out Wi-Fi in a sticker circle with a ping ring. */
export function OfflineArt() {
  return (
    <div
      aria-hidden="true"
      className="relative flex size-[180px] items-center justify-center"
    >
      <div className="error-ping border-background-400 absolute inset-5 rounded-full border-[3px]" />
      <div className="bg-plain-cream border-background-900 flex size-32 items-center justify-center rounded-full border-4 shadow-[0_8px_0_#081738]">
        <svg
          viewBox="0 0 24 24"
          className="size-16"
          fill="none"
          stroke="#3f3f95"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 20h.01" />
          <path d="M8.5 16.4a5 5 0 0 1 7 0" />
          <path d="M5 12.9a10 10 0 0 1 5.2-2.8" />
          <path d="M19 12.9a10 10 0 0 0-2.1-1.6" />
          <path d="M2 8.8a15 15 0 0 1 4.2-2.7" />
          <path d="M22 8.8A15 15 0 0 0 10.7 4.6" />
          <path d="m2 2 20 20" stroke="#f43f5e" />
        </svg>
      </div>
    </div>
  );
}

/** Session expired: the login mascot dozing next to a stopwatch. */
export function SleepyMascotArt() {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-[190px] w-[240px] items-end justify-center"
    >
      <Image
        src="/images/login-mascot.png"
        alt=""
        width={220}
        height={135}
        className="error-nod h-auto w-[220px]"
      />
      <div className="bg-plain-cream border-background-900 absolute top-0 right-0 flex size-[72px] items-center justify-center rounded-full border-4 shadow-[0_6px_0_#081738]">
        <svg
          viewBox="0 0 24 24"
          className="size-9"
          fill="none"
          stroke="#3f3f95"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2" />
          <path d="M9 2h6" />
        </svg>
      </div>
      <p className="text-background-400 absolute top-[18px] left-1.5 -rotate-[10deg] text-[1.375rem] font-bold">
        z<span className="text-base">z</span>
      </p>
    </div>
  );
}
