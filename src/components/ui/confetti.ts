/**
 * One burst of confetti over the page (same effect as Magic UI's Confetti,
 * without its canvas/ref API). Loaded on demand so pages that never celebrate
 * skip the bundle. Nothing fires under prefers-reduced-motion.
 */
export async function fireConfetti(): Promise<void> {
  const { default: confetti } = await import("canvas-confetti");
  await confetti({
    particleCount: 120,
    spread: 75,
    origin: { y: 0.6 },
    disableForReducedMotion: true,
  });
}
