// =====================================================
// HELLSHOCK - THE SPOILS (between-wave risk/reward draft)
// -----------------------------------------------------
// After a wave is cleared the operator is offered a choice of PACTS. Each
// pact is a player BOON bolted to a bite of extra DANGER. This is the
// missing agency+boon layer on top of the auto-rolled enemy wave modifiers:
// the modifiers twist the ENEMIES, the pacts empower (and endanger) the
// PLAYER, and the player chooses. It reinforces the core identity:
// "Power comes from risk. Survival comes from aggression."
//
// This module is PURE DATA + PURE GEOMETRY (no engine import, no side
// effects) so it is the single source of truth shared by the engine
// (hit-testing) and the renderer (drawing) - same discipline as
// ui-layout.ts / forge-layout.ts / mobile-layout.ts.
// =====================================================

import { isPortrait } from './ui-layout';

/** Run-scoped multipliers accumulated from the pacts the operator claims.
 *  All default to 1 (no effect). Reset at the start of every run. */
export interface RunBoons {
  outDamageMult: number;    // outgoing player damage (all sources)
  damageTakenMult: number;  // incoming damage to the player
  devourHealMult: number;   // heal gained per devour/chomp
  moveSpeedMult: number;    // reserved (not wired in v1)
  takenPacts: string[];     // names of claimed pacts, for the HUD
}

export function defaultRunBoons(): RunBoons {
  return {
    outDamageMult: 1,
    damageTakenMult: 1,
    devourHealMult: 1,
    moveSpeedMult: 1,
    takenPacts: [],
  };
}

/** A single draftable pact: one boon, one drawback, purely declarative. */
export interface Pact {
  id: string;
  name: string;
  accent: string;   // hex, the card's identity colour
  boon: string;     // one-line upside (shown green)
  risk: string;     // one-line downside (shown red)
  flavor: string;   // atmosphere line
  /** Multiplicative deltas folded into RunBoons on claim. */
  mods: Partial<{
    outDamageMult: number;
    damageTakenMult: number;
    devourHealMult: number;
    moveSpeedMult: number;
  }>;
  maxHpBonus?: number;      // flat max-HP change (+/-), also heals the delta
  instantHealPct?: number;  // 0..1 of maxHp healed immediately on claim
  hellstormAmmo?: number;   // flat shotgun ammo capacity change
}

/** The full catalogue. Each wave-clear offers 3 distinct picks from here.
 *  Tuned to be tempting but never free - every line has teeth. */
export const SPOILS_POOL: Pact[] = [
  {
    id: 'FERAL_EDGE',
    name: 'FERAL EDGE',
    accent: '#FF5A67',
    boon: '+25% outgoing damage',
    risk: '+15% damage taken',
    flavor: 'Sharpen everything. Bleed for it.',
    mods: { outDamageMult: 1.25, damageTakenMult: 1.15 },
  },
  {
    id: 'IRONHIDE',
    name: 'IRONHIDE',
    accent: '#7FD1FF',
    boon: '-25% damage taken',
    risk: '-15% devour healing',
    flavor: 'Plate over the wounds. Feed less, endure more.',
    mods: { damageTakenMult: 0.75, devourHealMult: 0.85 },
  },
  {
    id: 'BOTTOMLESS',
    name: 'BOTTOMLESS GUT',
    accent: '#39FF8A',
    boon: '+55% devour healing',
    risk: '-20 max hull',
    flavor: 'A hunger that mends. And thins the armour.',
    mods: { devourHealMult: 1.55 },
    maxHpBonus: -20,
  },
  {
    id: 'WARFOUNDRY',
    name: 'WARFOUNDRY',
    accent: '#FFB703',
    boon: '+30 max hull, patched now',
    risk: '+10% damage taken',
    flavor: 'More steel to bite through. More steel to keep hot.',
    mods: { damageTakenMult: 1.10 },
    maxHpBonus: 30,
    instantHealPct: 1,
  },
  {
    id: 'GLUTTONS_GAMBIT',
    name: "GLUTTON'S GAMBIT",
    accent: '#FF8A3D',
    boon: '+45% outgoing damage',
    risk: '+30% damage taken',
    flavor: 'All fang, no shield. Win fast or die faster.',
    mods: { outDamageMult: 1.45, damageTakenMult: 1.30 },
  },
  {
    id: 'SIEGE_RATIONS',
    name: 'SIEGE RATIONS',
    accent: '#C9A227',
    boon: '+4 HELLSTORM shells, full patch',
    risk: '-15% devour healing',
    flavor: 'Stockpile the drum. Lean off the bite.',
    mods: { devourHealMult: 0.85 },
    hellstormAmmo: 4,
    instantHealPct: 0.5,
  },
];

/** Quick lookup: name → accent colour. Used by HUD + game-over pact ledger. */
const _pactAccentMap = new Map<string, string>();
for (const p of SPOILS_POOL) _pactAccentMap.set(p.name, p.accent);
export function pactAccent(name: string): string { return _pactAccentMap.get(name) ?? '#AAAAAA'; }

export interface Rect { x: number; y: number; w: number; h: number; }

export interface SpoilsLayout {
  portrait: boolean;
  titleX: number;
  titleY: number;
  titlePx: number;
  subX: number;
  subY: number;
  subPx: number;
  cards: Rect[];      // index i maps to the i-th offered pact
  cardNamePx: number;
  cardBodyPx: number;
  skip: Rect;         // "press to skip / no pact" affordance
  skipPx: number;
}

/** Draft screen geometry. `n` = number of offered pacts (normally 3).
 *  PORTRAIT = single stacked column. LANDSCAPE = a centred row of cards. */
export function computeSpoilsLayout(w: number, h: number, n: number): SpoilsLayout {
  const portrait = isPortrait(w, h);

  if (portrait) {
    const marginX = Math.max(16, w * 0.055);
    const contentW = w - marginX * 2;
    const titlePx = Math.max(28, w * 0.085);
    const titleY = Math.max(64, h * 0.085);
    const subPx = Math.max(12, w * 0.034);
    const subY = titleY + titlePx * 0.72;

    const skipH = Math.max(46, h * 0.062);
    const skipY = h - skipH - Math.max(14, h * 0.02);
    const topStack = subY + subPx * 1.4;
    const bottomStack = skipY - Math.max(12, h * 0.016);
    const stackH = Math.max(120, bottomStack - topStack);
    const gap = Math.max(10, h * 0.014);
    const cardH = (stackH - gap * (n - 1)) / n;

    const cards: Rect[] = [];
    for (let i = 0; i < n; i++) {
      cards.push({ x: marginX, y: topStack + i * (cardH + gap), w: contentW, h: cardH });
    }
    return {
      portrait: true,
      titleX: w / 2, titleY, titlePx,
      subX: w / 2, subY, subPx,
      cards,
      cardNamePx: Math.max(18, w * 0.05),
      cardBodyPx: Math.max(12, w * 0.033),
      skip: { x: marginX, y: skipY, w: contentW, h: skipH },
      skipPx: Math.max(12, w * 0.032),
    };
  }

  // ---------------- LANDSCAPE (desktop quality bar) ----------------
  const titlePx = Math.max(34, Math.min(72, w * 0.045));
  const titleY = Math.max(90, h * 0.15);
  const subPx = Math.max(14, w * 0.014);
  const subY = titleY + titlePx * 0.62;

  const skipH = Math.max(40, h * 0.06);
  const skipW = Math.max(220, w * 0.2);
  const skipY = h - skipH - Math.max(24, h * 0.05);

  const rowTop = subY + subPx * 1.8;
  const rowBottom = skipY - Math.max(20, h * 0.03);
  const cardH = Math.max(180, Math.min(rowBottom - rowTop, h * 0.5));
  const rowY = rowTop + (rowBottom - rowTop - cardH) / 2;

  const gap = Math.max(18, w * 0.02);
  const marginX = Math.max(48, w * 0.06);
  const rowW = w - marginX * 2;
  const cardW = Math.min((rowW - gap * (n - 1)) / n, Math.max(240, w * 0.24));
  const totalW = cardW * n + gap * (n - 1);
  const startX = (w - totalW) / 2;

  const cards: Rect[] = [];
  for (let i = 0; i < n; i++) {
    cards.push({ x: startX + i * (cardW + gap), y: rowY, w: cardW, h: cardH });
  }
  return {
    portrait: false,
    titleX: w / 2, titleY, titlePx,
    subX: w / 2, subY, subPx,
    cards,
    cardNamePx: Math.max(20, cardW * 0.11),
    cardBodyPx: Math.max(13, cardW * 0.062),
    skip: { x: (w - skipW) / 2, y: skipY, w: skipW, h: skipH },
    skipPx: Math.max(13, w * 0.013),
  };
}
