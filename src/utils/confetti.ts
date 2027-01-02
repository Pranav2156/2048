import confetti from 'canvas-confetti';

export function fireWinConfetti() {
  // Keep particle count lightweight so low-end mobile GPUs stay responsive when 2048 appears
  const defaults: confetti.Options = {
    origin: { y: 0.6 },
    zIndex: 9999,
    disableForReducedMotion: true,
  };

  confetti({
    ...defaults,
    particleCount: 38,
    spread: 65,
    startVelocity: 42,
  });

  window.setTimeout(() => {
    confetti({
      ...defaults,
      particleCount: 28,
      spread: 95,
      decay: 0.91,
      scalar: 0.9,
    });
  }, 140);
}
