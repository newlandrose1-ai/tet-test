// ============================================================
// QUALITY SETTINGS — performance/fidelity tiers
// ------------------------------------------------------------
// A single, centralized knob the player can drive from the
// Settings screen. Every performance-sensitive system reads its
// scalar from the active preset so we get real FPS wins on
// weaker machines without gutting the carnage on strong ones.
//
// DOCTRINE NOTE: lowering quality NEVER removes readable combat
// information (telegraphs, reticle, HUD) — it only trims
// decorative debris, glow blur, and afterimage layers. Aggression
// legibility is preserved at every tier.
// ============================================================

export type QualityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface QualityPreset {
  label: string;
  desc: string;
  /** Multiplies particle spawn counts at every emitter. */
  particleMult: number;
  /** Hard cap on simultaneously live particles. */
  poolMax: number;
  /** Multiplies EVERY canvas shadowBlur write (0 disables glow entirely). */
  blurScale: number;
  /** Multiplies the number of dash afterimage layers drawn. */
  afterimageMult: number;
  /** PERF SWEEP — max devicePixelRatio the backing canvas is allowed to use.
   *  Fill-rate scales with pixel count, so LOW renders at 1x even on retina panels. */
  dprCap: number;
  /** PERF SWEEP — selective bloom pass on/off (decorative glow only; never combat info). */
  bloomEnabled: boolean;
  /** PERF SWEEP — resolution of the offscreen glow buffer relative to the main canvas. */
  bloomScale: number;
  /** PERF SWEEP — multiplies the bullet smoke-trail emission rate (decorative). */
  smokeTrailMult: number;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  LOW: {
    label: 'LOW',
    desc: 'Max frame-rate. Glow blur off, minimal debris.',
    particleMult: 0.4,
    poolMax: 200,
    blurScale: 0.0,
    afterimageMult: 0.35,
    // CRISPNESS: even the potato floor renders at 1.25x so a high-DPI panel is
    // never a 1:1 upscale mush. Fill-rate is still cut hard vs HIGH's 2.0.
    dprCap: 1.25,
    bloomEnabled: false,
    bloomScale: 0.35,
    smokeTrailMult: 0.4,
  },
  MEDIUM: {
    label: 'MEDIUM',
    desc: 'Balanced. Full-resolution, softened glow, trimmed debris.',
    particleMult: 0.7,
    poolMax: 350,
    blurScale: 0.55,
    afterimageMult: 0.7,
    // CRISPNESS: MEDIUM keeps FULL backing resolution (2.0) so the common
    // governor step-down (HIGH->MEDIUM) recovers FPS by trimming particles,
    // glow and afterimages ONLY — the picture stays sharp, never fuzzy.
    dprCap: 2.0,
    bloomEnabled: true,
    bloomScale: 0.35,
    smokeTrailMult: 0.7,
  },
  HIGH: {
    label: 'HIGH',
    desc: 'Full carnage. Every splat, spark and glow.',
    particleMult: 1.0,
    poolMax: 500,
    blurScale: 1.0,
    afterimageMult: 1.0,
    dprCap: 2.0,
    bloomEnabled: true,
    bloomScale: 0.5,
    smokeTrailMult: 1.0,
  },
};

// Slider order (left = lightest, right = heaviest)
export const QUALITY_ORDER: QualityLevel[] = ['LOW', 'MEDIUM', 'HIGH'];

const STORAGE_KEY = 'hellshock_quality';

export function loadQuality(): QualityLevel {
  if (typeof window === 'undefined') return 'HIGH';
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === 'LOW' || v === 'MEDIUM' || v === 'HIGH') return v;
  } catch {
    /* ignore */
  }
  return 'HIGH';
}

export function saveQuality(q: QualityLevel): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, q);
  } catch {
    /* ignore */
  }
}
