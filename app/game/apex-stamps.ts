// =====================================================
// HELLSHOCK — APEX STAMPS
// A cinematic finisher flourish that SLAMS onto the screen when the player
// pushes a devour CHAIN past an escalating milestone. This is the payoff the
// core loop was missing: the big chains that ARE the whole fantasy used to pay
// out only a small text notification. Now a branded word punches in, holds,
// and fades — reinforcing "Power comes from risk. Healing comes from offense."
//
// Pure data + geometry (SSOT). No side effects, unit-testable. The engine picks
// the tier + ticks the timer; the renderer paints the SAME geometry this module
// computes. Purely additive: it is a centred screen-space overlay that works
// identically in landscape and portrait and never touches sim / AI / enemies.
// =====================================================

import { isPortrait } from './ui-layout';

/** A single escalation tier, keyed on the devour-chain depth that unlocks it. */
export interface ApexTier {
  /** Minimum chain count required for this stamp to fire. */
  minChain: number;
  /** The big stamped word. */
  word: string;
  /** Small line under the word. */
  sub: string;
  /** Primary fill colour (hex). */
  color: string;
  /** Accent / glow colour (hex). */
  accent: string;
  /** How long the stamp lives on screen (seconds). */
  life: number;
  /** Relative intensity 0..1 — drives shake, glow, impact-line density. */
  power: number;
}

// Ordered ascending by minChain. Words escalate from a savage snarl to a
// god-tier scream. Colours ramp orange -> red -> gold -> white-hot cyan.
export const APEX_TIERS: ApexTier[] = [
  { minChain: 3,  word: 'FRENZY',        sub: 'CHAIN x3',  color: '#FF7A1A', accent: '#FFB703', life: 1.05, power: 0.45 },
  { minChain: 5,  word: 'CARNAGE',       sub: 'CHAIN x5',  color: '#FF3B30', accent: '#FF7A1A', life: 1.15, power: 0.65 },
  { minChain: 8,  word: 'APEX PREDATOR', sub: 'CHAIN x8',  color: '#FFD700', accent: '#FF3B30', life: 1.35, power: 0.85 },
  { minChain: 12, word: 'UNCHAINED',     sub: 'CHAIN x12', color: '#8AF0FF', accent: '#FFFFFF', life: 1.6,  power: 1.0  },
];

/**
 * Return the highest tier whose minChain <= chain, or null if the chain has not
 * reached the first milestone. The caller is responsible for only FIRING a tier
 * once per chain (milestone-crossing guard) so stamps escalate rather than spam.
 */
export function pickApexTier(chain: number): ApexTier | null {
  let match: ApexTier | null = null;
  for (const t of APEX_TIERS) {
    if (chain >= t.minChain) match = t;
  }
  return match;
}

/** Timing envelope for a stamp: elapsed / life -> animation values. */
export interface ApexEnvelope {
  /** Overall opacity 0..1. */
  k: number;
  /** Word scale multiplier — overshoots on impact, settles, then drifts out. */
  scale: number;
  /** Impact punch 0..1 — high right at the slam, decays fast. Drives shake/flash. */
  punch: number;
  /** True once the stamp has fully expired. */
  done: boolean;
}

/**
 * Compute the animation envelope for a stamp.
 *  - Slam-in (first ~14%): scale overshoots to ~1.18 and snaps back, alpha ramps hard.
 *  - Hold (middle): full alpha, scale ~1.0.
 *  - Fade-out (last ~34%): alpha eases to 0, scale drifts up slightly (recoil).
 */
export function apexEnvelope(elapsed: number, life: number): ApexEnvelope {
  if (elapsed >= life) return { k: 0, scale: 1, punch: 0, done: true };
  const t = Math.max(0, elapsed) / life; // 0..1 normalised

  const inEnd = 0.14;
  const outStart = 0.66;

  let k: number;
  let scale: number;
  if (t < inEnd) {
    const p = t / inEnd; // 0..1 during slam-in
    // ease-out for a hard, fast arrival
    const eo = 1 - Math.pow(1 - p, 3);
    k = eo;
    // overshoot: start big (1.6), settle toward 1.0 with a tiny bounce past it
    scale = 1.6 - 0.72 * eo + Math.sin(p * Math.PI) * 0.06;
  } else if (t < outStart) {
    k = 1;
    scale = 1.0;
  } else {
    const p = (t - outStart) / (1 - outStart); // 0..1 during fade
    const ei = p * p; // ease-in fade
    k = 1 - ei;
    scale = 1.0 + p * 0.14; // gentle recoil drift
  }

  // Punch spikes at arrival then decays over the first ~30% of life.
  const punch = elapsed < life * 0.3
    ? Math.pow(1 - elapsed / (life * 0.3), 2)
    : 0;

  return { k, scale, punch, done: false };
}

export interface ApexStampLayout {
  cx: number;
  cy: number;
  wordF: number; // word font px
  subF: number;  // subtitle font px
  ringR: number; // shockwave ring base radius
}

/**
 * Screen-space placement. Anchored in the upper-centre band so the stamp never
 * buries the player tank (which sits at screen centre). Responsive across both
 * orientations — larger relative type on narrow portrait screens.
 */
export function computeApexStampLayout(w: number, h: number): ApexStampLayout {
  const portrait = isPortrait(w, h);
  const cx = w / 2;
  const cy = portrait ? h * 0.30 : h * 0.28;
  // Word size scales off the smaller axis so it reads on phones without
  // overflowing wide desktop canvases.
  const base = Math.min(w, h);
  const wordF = portrait
    ? Math.max(30, Math.min(64, base * 0.11))
    : Math.max(40, Math.min(96, base * 0.13));
  const subF = Math.max(11, wordF * 0.26);
  const ringR = base * (portrait ? 0.22 : 0.18);
  return { cx, cy, wordF, subF, ringR };
}
