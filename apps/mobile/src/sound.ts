import { Platform, Vibration } from 'react-native';

let audioCtx: any = null;
let unlockInstalled = false;

function getAudioContext(): any {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

/**
 * Unlocks Web Audio on the first user click/tap so asynchronous incoming
 * balance notifications can always play the coin sound cleanly.
 */
export function installAudioUnlock(): void {
  if (unlockInstalled || Platform.OS !== 'web' || typeof window === 'undefined') return;
  unlockInstalled = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

function playBellPartial(
  ctx: any,
  startAt: number,
  freq: number,
  gainPeak: number,
  duration: number,
  type: 'sine' | 'triangle' = 'sine',
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startAt + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.02);
}

/**
 * Bright, luxurious metallic double-coin chime when funds / USDC arrive.
 */
export function playCoinReceivedSound(): void {
  if (Platform.OS !== 'web') {
    try {
      Vibration.vibrate([0, 35, 50, 45]);
    } catch {}
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + 0.01;
    // First bright coin clink (B5 + metallic overtones)
    playBellPartial(ctx, now, 987.77, 0.22, 0.24, 'sine');
    playBellPartial(ctx, now, 1975.53, 0.11, 0.16, 'triangle');
    playBellPartial(ctx, now, 3135.96, 0.05, 0.10, 'sine');

    // Second shimmering coin ring (E6 + sparkling harmonic tail)
    const t2 = now + 0.095;
    playBellPartial(ctx, t2, 1318.51, 0.25, 0.55, 'sine');
    playBellPartial(ctx, t2, 2637.02, 0.12, 0.36, 'triangle');
    playBellPartial(ctx, t2, 3951.07, 0.06, 0.22, 'sine');
  } catch {
    // Ignore autoplay-blocked edge cases
  }
}

/**
 * Clean upward fintech confirmation chime when funds / USDC are sent.
 */
export function playCoinSentSound(): void {
  if (Platform.OS !== 'web') {
    try {
      Vibration.vibrate(35);
    } catch {}
    return;
  }
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime + 0.01;
    playBellPartial(ctx, now, 783.99, 0.18, 0.18, 'sine');
    playBellPartial(ctx, now + 0.08, 1046.5, 0.22, 0.38, 'sine');
    playBellPartial(ctx, now + 0.08, 2093.0, 0.07, 0.24, 'triangle');
  } catch {
    // Ignore autoplay-blocked edge cases
  }
}
