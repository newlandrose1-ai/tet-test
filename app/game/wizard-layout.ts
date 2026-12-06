/**
 * HELLSHOCK — WORKSHOP WIZARD shared layout (SSOT).
 *
 * The Workshop is a 5-step build wizard:
 *   0 RIG      — chassis selection (folded in from the old Rig Selector)
 *   1 WEAPONS  — cannon tuning (arc/velocity/impact + attachment) & shotgun ammo
 *   2 ARSENAL  — ordnance + field gadgets + bite doctrine (teeth)
 *   3 SIGIL    — build overview + boss-sigil slot + NG+ toggle
 *   4 DEPLOY   — final review & launch
 *
 * BOTH the engine hit-tests (updateForge) and the renderer draw (drawForge)
 * consume these compute* functions so their geometry can never drift apart.
 */
import { ORDNANCE_CATALOG, GADGET_CATALOG, CANNON_ATTACHMENTS, SHOTGUN_AMMO_CATALOG } from './asset-config';
import { isPortrait, viewportMetrics } from './ui-layout';

export interface Rect { x: number; y: number; w: number; h: number; }

export const WIZARD_STEPS = ['RIGS', 'WEAPONS', 'ARSENAL', 'SIGILS', 'DEPLOY'] as const;
export type WizardStep = number; // 0..4

export interface WizardShell {
  pad: number;
  topH: number;
  bottomH: number;
  portrait: boolean;
  stepTabs: Rect[];   // 5 step pills
  content: Rect;      // working region between top bar and bottom bar
  prevBtn: Rect;      // bottom-left — previous step / exit
  nextBtn: Rect;      // bottom-right — next step / DEPLOY on last step
}

/** Compute the wizard shell (step bar + content region + nav buttons). */
export function computeWizardShell(w: number, h: number): WizardShell {
  const portrait = isPortrait(w, h);
  // Touch metrics: s = backing px per CSS px (1 on desktop); safe* = notch/home-bar insets.
  const { s, safeT, safeR, safeB, safeL } = viewportMetrics();
  const pad = Math.max(12 * s, Math.min(w, h) * 0.016) + Math.max(safeL, safeR);
  const topH = (portrait ? Math.max(120 * s, h * 0.17) : Math.max(96 * s, h * 0.15)) + safeT;
  const bottomH = (portrait ? Math.max(58 * s, h * 0.09) : Math.max(60 * s, h * 0.095)) + safeB;
  const contentY = topH;
  const contentH = h - topH - bottomH;
  const content: Rect = { x: pad, y: contentY, w: w - pad * 2, h: contentH };

  // Step pills sit on the lower band of the top bar.
  const n = WIZARD_STEPS.length;
  const barGap = Math.max(6, pad * 0.5);
  const barW = w - pad * 2;
  const pillW = (barW - barGap * (n - 1)) / n;
  const pillH = portrait ? Math.max(30 * s, topH * 0.30) : Math.max(30 * s, topH * 0.34);
  const pillY = topH - pillH - Math.max(8 * s, topH * 0.08);
  const stepTabs: Rect[] = [];
  for (let i = 0; i < n; i++) {
    stepTabs.push({ x: pad + i * (pillW + barGap), y: pillY, w: pillW, h: pillH });
  }

  // Bottom nav buttons.
  const navH = bottomH - safeB;
  const btnH = Math.max(42 * s, navH * 0.64);
  const btnY = h - bottomH + (navH - btnH) / 2;
  const btnW = portrait ? (barW - pad) / 2 : Math.max(190 * s, w * 0.17);
  const prevBtn: Rect = { x: pad, y: btnY, w: btnW, h: btnH };
  const nextBtn: Rect = { x: w - pad - btnW, y: btnY, w: btnW, h: btnH };

  return { pad, topH, bottomH, portrait, stepTabs, content, prevBtn, nextBtn };
}

/** RIGS step — fighting-game roster: a large detail plate for the focused rig
 *  plus a grid of square portrait tiles. Detail sits left (landscape) or on top
 *  (portrait); the tile grid fills the rest. */
export function computeRigDetail(content: Rect, portrait: boolean): Rect {
  const gap = Math.max(12, content.w * 0.014);
  if (portrait) return { x: content.x, y: content.y, w: content.w, h: content.h * 0.34 - gap / 2 };
  return { x: content.x, y: content.y, w: content.w * 0.36 - gap / 2, h: content.h };
}

export function computeRigCards(content: Rect, count: number, portrait: boolean): Rect[] {
  const gap = Math.max(8, content.w * 0.008);
  const detail = computeRigDetail(content, portrait);
  const outer = Math.max(12, content.w * 0.014);
  const grid: Rect = portrait
    ? { x: content.x, y: detail.y + detail.h + outer, w: content.w, h: content.h - detail.h - outer }
    : { x: detail.x + detail.w + outer, y: content.y, w: content.w - detail.w - outer, h: content.h };
  // Pick the column count that gives the biggest square tile.
  let best = 1, bestS = 0;
  for (let cols = 1; cols <= Math.max(1, count); cols++) {
    const rows = Math.ceil(count / cols);
    const s = Math.min((grid.w - gap * (cols - 1)) / cols, (grid.h - gap * (rows - 1)) / rows);
    if (s > bestS) { bestS = s; best = cols; }
  }
  const cols = best, rows = Math.ceil(count / cols), s = Math.max(24, bestS);
  const usedW = cols * s + gap * (cols - 1), usedH = rows * s + gap * (rows - 1);
  const ox = grid.x + (grid.w - usedW) / 2, oy = grid.y + (grid.h - usedH) / 2;
  const tiles: Rect[] = [];
  for (let i = 0; i < count; i++) {
    const gx = i % cols, gy = Math.floor(i / cols);
    tiles.push({ x: ox + gx * (s + gap), y: oy + gy * (s + gap), w: s, h: s });
  }
  return tiles;
}

export interface WeaponsLayout {
  cannonPanel: Rect;
  shotgunPanel: Rect;
  cannonInfo: Rect;       // fixed cannon spec readout (sliders removed)
  attachCards: Rect[];    // 3 cannon attachments
  ammoCards: Rect[];      // 4 shotgun ammo variants
}

/** WEAPONS step — cannon tuning (left/top) + shotgun ammo (right/bottom). */
export function computeWeaponsLayout(content: Rect, portrait: boolean): WeaponsLayout {
  const gap = Math.max(12, content.w * 0.014);
  const headH = Math.max(30, content.h * 0.07);
  const innerPad = Math.max(10, content.w * 0.012);

  let cannonPanel: Rect, shotgunPanel: Rect;
  if (portrait) {
    const ch = content.h * 0.6;
    cannonPanel = { x: content.x, y: content.y, w: content.w, h: ch - gap / 2 };
    shotgunPanel = { x: content.x, y: content.y + ch + gap / 2, w: content.w, h: content.h - ch - gap / 2 };
  } else {
    const cw = content.w * 0.56;
    cannonPanel = { x: content.x, y: content.y, w: cw - gap / 2, h: content.h };
    shotgunPanel = { x: content.x + cw + gap / 2, y: content.y, w: content.w - cw - gap / 2, h: content.h };
  }

  // --- Cannon: fixed spec readout (top ~42%), then attachment cards row. ---
  const cBodyY = cannonPanel.y + headH;
  const cBodyH = cannonPanel.h - headH - innerPad;
  const infoH = cBodyH * 0.42;
  const cannonInfo: Rect = {
    x: cannonPanel.x + innerPad,
    y: cBodyY,
    w: cannonPanel.w - innerPad * 2,
    h: infoH,
  };

  // Attachment cards: 3 across, filling the space below the spec readout
  // (leaving room for an "ATTACHMENTS" label above them).
  const labelH = Math.max(20, cBodyH * 0.1);
  const attachZoneY = cBodyY + infoH + innerPad + labelH;
  const attachZoneH = cannonPanel.y + cannonPanel.h - innerPad - attachZoneY;
  const attachCards: Rect[] = [];
  const aGap = Math.max(8, innerPad);
  const nA = CANNON_ATTACHMENTS.length;
  const aW = (cannonPanel.w - innerPad * 2 - aGap * (nA - 1)) / nA;
  const aH = Math.max(40, attachZoneH);
  for (let i = 0; i < nA; i++) {
    attachCards.push({ x: cannonPanel.x + innerPad + i * (aW + aGap), y: attachZoneY, w: aW, h: aH });
  }

  // --- Shotgun: 4 ammo cards stacked. ---
  const sBodyY = shotgunPanel.y + headH;
  const sBodyH = shotgunPanel.h - headH - innerPad;
  const ammoCards: Rect[] = [];
  const amGap = Math.max(8, innerPad);
  const nAm = SHOTGUN_AMMO_CATALOG.length;
  const amH = (sBodyH - amGap * (nAm - 1)) / nAm;
  for (let i = 0; i < nAm; i++) {
    ammoCards.push({
      x: shotgunPanel.x + innerPad, y: sBodyY + i * (amH + amGap),
      w: shotgunPanel.w - innerPad * 2, h: amH,
    });
  }

  return { cannonPanel, shotgunPanel, cannonInfo, attachCards, ammoCards };
}

export interface ArsenalLayout {
  subLoadout: Rect;
  subGadgets: Rect;
  subTeeth: Rect;
  ordPanel: Rect;
  gadgetPanel: Rect;
  schematic: Rect;
  ordCards: Rect[];
  gadgetCards: Rect[];
  teethCards: Rect[];
}

/** ARSENAL step — three dedicated pages: LOADOUT (ordnance) / GADGETS (field
 *  gadgets) / TEETH (bite doctrine). Ordnance and gadgets each own a full page
 *  now: a single panel of cards on the left with the schematic/help detail to
 *  the right (landscape) or stacked (portrait). */
export function computeArsenalLayout(content: Rect, portrait: boolean): ArsenalLayout {
  const gap = Math.max(10, content.w * 0.012);
  const innerPad = Math.max(8, content.w * 0.01);
  const cardGap = Math.max(6, gap * 0.5);
  const headH = Math.max(28, content.h * 0.06);

  // Sub-tabs (LOADOUT / GADGETS / TEETH) at top of content.
  const subH = Math.max(30, content.h * 0.07);
  // Menu rework: TEETH tab removed — two pages (ORDNANCE / GADGETS).
  const subW = portrait ? (content.w - gap) / 2 : Math.max(130, content.w * 0.15);
  const subLoadout: Rect = { x: content.x, y: content.y, w: subW, h: subH };
  const subGadgets: Rect = { x: content.x + subW + gap, y: content.y, w: subW, h: subH };
  const subTeeth: Rect = { x: -9999, y: -9999, w: 0, h: 0 };

  const bodyY = content.y + subH + gap;
  const bodyH = content.h - subH - gap;
  const body: Rect = { x: content.x, y: bodyY, w: content.w, h: bodyH };

  const stack = (panel: Rect, count: number): Rect[] => {
    const cy = panel.y + headH;
    const ch = panel.h - headH - innerPad;
    const cardH = (ch - cardGap * (count - 1)) / count;
    const cards: Rect[] = [];
    for (let i = 0; i < count; i++) {
      cards.push({ x: panel.x + innerPad, y: cy + i * (cardH + cardGap), w: panel.w - innerPad * 2, h: cardH });
    }
    return cards;
  };

  // LOADOUT and GADGETS are now separate pages that share the same footprint:
  // one card panel on the left, the schematic/help detail on the right
  // (landscape); stacked with the schematic on top (portrait). Only one is
  // shown at a time, so ordPanel and gadgetPanel occupy the same rect.
  let ordPanel: Rect, gadgetPanel: Rect, schematic: Rect;
  if (portrait) {
    const schemH = Math.max(80, body.h * 0.2);
    const panelRect: Rect = { x: body.x, y: body.y + schemH + gap, w: body.w, h: body.h - schemH - gap };
    schematic = { x: body.x, y: body.y, w: body.w, h: schemH };
    ordPanel = { ...panelRect };
    gadgetPanel = { ...panelRect };
  } else {
    const sideW = Math.max(240, body.w * 0.38);
    const panelRect: Rect = { x: body.x, y: body.y, w: sideW, h: body.h };
    schematic = { x: body.x + sideW + gap, y: body.y, w: body.w - sideW - gap, h: body.h };
    ordPanel = { ...panelRect };
    gadgetPanel = { ...panelRect };
  }

  const ordCards = stack(ordPanel, ORDNANCE_CATALOG.length);
  const gadgetCards = stack(gadgetPanel, GADGET_CATALOG.length);

  // Teeth 2x2 grid across body.
  const teethGap = Math.max(10, gap);
  const tW = (body.w - teethGap) / 2;
  const tH = (body.h - teethGap) / 2;
  const teethCards: Rect[] = [];
  void tW; void tH;

  return { subLoadout, subGadgets, subTeeth, ordPanel, gadgetPanel, schematic, ordCards, gadgetCards, teethCards };
}

export interface SigilLayout {
  sigilCards: Rect[];   // 3 boss sigils
  ngToggle: Rect;       // NG+ engage toggle
  summary: Rect;        // build overview panel
}

/** SIGIL step — 3 sigil slot cards + NG+ toggle + build overview. */
export function computeSigilLayout(content: Rect, portrait: boolean): SigilLayout {
  const gap = Math.max(12, content.w * 0.014);
  if (portrait) {
    const sigilRowH = content.h * 0.42;
    const cardW = (content.w - gap * 2) / 3;
    const sigilCards: Rect[] = [];
    for (let i = 0; i < 3; i++) sigilCards.push({ x: content.x + i * (cardW + gap), y: content.y, w: cardW, h: sigilRowH });
    const toggleH = Math.max(44, content.h * 0.1);
    const ngToggle: Rect = { x: content.x, y: content.y + sigilRowH + gap, w: content.w, h: toggleH };
    const summary: Rect = { x: content.x, y: ngToggle.y + toggleH + gap, w: content.w, h: content.y + content.h - (ngToggle.y + toggleH + gap) };
    return { sigilCards, ngToggle, summary };
  }
  // Landscape: left column = 3 sigil cards + NG toggle; right = summary.
  const leftW = content.w * 0.56;
  const cardW = (leftW - gap * 2) / 3;
  const cardH = Math.min(content.h * 0.62, 230);
  const sigilCards: Rect[] = [];
  for (let i = 0; i < 3; i++) sigilCards.push({ x: content.x + i * (cardW + gap), y: content.y, w: cardW, h: cardH });
  const ngToggle: Rect = { x: content.x, y: content.y + cardH + gap, w: leftW, h: Math.max(52, content.h * 0.12) };
  const summary: Rect = { x: content.x + leftW + gap, y: content.y, w: content.w - leftW - gap, h: content.h };
  return { sigilCards, ngToggle, summary };
}

export interface DeployLayout {
  summary: Rect;
  deployBtn: Rect;
}

/** DEPLOY step — final review panel + big launch button. */
export function computeDeployLayout(content: Rect, portrait: boolean): DeployLayout {
  const gap = Math.max(12, content.w * 0.014);
  const btnH = Math.max(56, content.h * 0.16);
  const summary: Rect = { x: content.x, y: content.y, w: content.w, h: content.h - btnH - gap };
  const btnW = portrait ? content.w : Math.min(content.w, content.w * 0.5);
  const deployBtn: Rect = { x: content.x + (content.w - btnW) / 2, y: content.y + content.h - btnH, w: btnW, h: btnH };
  return { summary, deployBtn };
}
