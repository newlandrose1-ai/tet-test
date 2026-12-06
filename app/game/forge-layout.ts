/**
 * HELLSHOCK — WORKSHOP (Forge) shared layout.
 *
 * Single source of truth for every clickable rectangle in the Workshop screen.
 * BOTH the engine hit-tests (updateForge) and the renderer draw (drawForge)
 * call computeForgeLayout(w, h) so their geometry can NEVER drift out of sync
 * again. (The previous bug came from the two sides hand-copying slightly
 * different numbers, leaving some ordnance cards unclickable.)
 */
import { ORDNANCE_CATALOG, GADGET_CATALOG } from './asset-config';
import { isPortrait } from './ui-layout';

export interface Rect { x: number; y: number; w: number; h: number; }

export interface ForgeLayout {
  pad: number;
  topH: number;
  bottomH: number;
  // Column panels
  ordPanel: Rect;
  gadgetPanel: Rect;
  schematic: Rect;
  // Selectable rows
  ordCards: Rect[];      // one per ORDNANCE_CATALOG entry
  gadgetCards: Rect[];   // one per GADGET_CATALOG entry
  // Tabs (top bar): switch the center content between loadout & teeth
  tabLoadout: Rect;
  tabTeeth: Rect;
  // TEETH view: doctrine cards (2x2), fills the content area when the teeth tab is active
  teethCards: Rect[];
  // Buttons
  equipBtn: Rect;
  backBtn: Rect;
}

/** Evenly stack `count` cards inside a panel body (below its header). */
function stackCards(
  panel: Rect, headH: number, count: number, gap: number, innerPad: number,
  extraRows = 0
): { cards: Rect[]; extra: Rect[] } {
  const bodyY = panel.y + headH;
  const bodyH = panel.h - headH - innerPad;
  const total = count + extraRows;
  const cardH = (bodyH - gap * (total - 1) - innerPad) / total;
  const cardX = panel.x + innerPad;
  const cardW = panel.w - innerPad * 2;
  const cards: Rect[] = [];
  const extra: Rect[] = [];
  for (let i = 0; i < total; i++) {
    const r: Rect = { x: cardX, y: bodyY + i * (cardH + gap), w: cardW, h: cardH };
    if (i < count) cards.push(r); else extra.push(r);
  }
  return { cards, extra };
}

export function computeForgeLayout(w: number, h: number): ForgeLayout {
  // ---------------------------------------------------------------------------
  // PORTRAIT (phones): the three landscape columns cannot survive on a narrow
  // screen, so we reflow into a single full-width vertical stack:
  //   [ compact schematic strip ] / [ ORDNANCE ] / [ FIELD GADGETS ].
  // Every field of ForgeLayout is still populated with valid rects, so the
  // renderer + hit-tester keep working unchanged (SSOT discipline preserved).
  // ---------------------------------------------------------------------------
  if (isPortrait(w, h)) {
    const pad = Math.max(10, Math.min(w, h) * 0.022);
    const topH = Math.max(112, h * 0.15);
    const bottomH = Math.max(56, h * 0.085);
    const contentY = topH;
    const contentH = h - topH - bottomH;

    const innerPad = Math.max(8, pad * 0.7);
    const cardGap = Math.max(6, pad * 0.5);
    const headH = Math.max(26, contentH * 0.05);

    const colX = pad;
    const colW = w - pad * 2;
    const gap = pad;

    // Vertical budget: a short schematic banner up top, then the two card panels.
    const schemH = Math.max(92, contentH * 0.19);
    const remaining = contentH - schemH - gap * 2;
    const ordH = remaining * 0.56;
    const gadH = remaining - ordH;

    const schematic: Rect = { x: colX, y: contentY, w: colW, h: schemH };
    const ordPanel: Rect = { x: colX, y: contentY + schemH + gap, w: colW, h: ordH };
    const gadgetPanel: Rect = { x: colX, y: ordPanel.y + ordH + gap, w: colW, h: gadH };

    const ord = stackCards(ordPanel, headH, ORDNANCE_CATALOG.length, cardGap, innerPad);
    const gad = stackCards(gadgetPanel, headH, GADGET_CATALOG.length, cardGap, innerPad);

    // Tabs sit on the lower row of the (taller) top bar, side by side.
    const tabGap = pad;
    const tabW = (colW - tabGap) / 2;
    const tabH = Math.max(34, topH * 0.34);
    const tabY = topH - tabH - Math.max(6, topH * 0.06);
    const tabLoadout: Rect = { x: colX, y: tabY, w: tabW, h: tabH };
    const tabTeeth: Rect = { x: colX + tabW + tabGap, y: tabY, w: tabW, h: tabH };

    // Teeth doctrines: keep the 2x2 grid (square-ish cards read well on phones).
    const teethGap = Math.max(10, pad);
    const teethCardW = (colW - teethGap) / 2;
    const teethCardH = (contentH - teethGap) / 2;
    const teethCards: Rect[] = [];
    for (let i = 0; i < 4; i++) {
      const gx = i % 2, gy = Math.floor(i / 2);
      teethCards.push({
        x: colX + gx * (teethCardW + teethGap),
        y: contentY + gy * (teethCardH + teethGap),
        w: teethCardW, h: teethCardH,
      });
    }

    // Bottom bar: two equal buttons across the full width.
    const btnH = Math.max(44, bottomH * 0.66);
    const btnY = h - bottomH + (bottomH - btnH) / 2;
    const btnGap = pad;
    const btnW = (colW - btnGap) / 2;
    const backBtn: Rect = { x: colX, y: btnY, w: btnW, h: btnH };
    const equipBtn: Rect = { x: colX + btnW + btnGap, y: btnY, w: btnW, h: btnH };

    return {
      pad, topH, bottomH,
      ordPanel, gadgetPanel, schematic,
      ordCards: ord.cards, gadgetCards: gad.cards,
      tabLoadout, tabTeeth, teethCards,
      equipBtn, backBtn,
    };
  }

  const pad = Math.max(12, Math.min(w, h) * 0.016);
  const topH = Math.max(72, h * 0.13);
  const bottomH = Math.max(58, h * 0.095);
  const contentY = topH;
  const contentH = h - topH - bottomH;

  const colGap = pad;
  const sideW = Math.max(220, w * 0.245);
  const centerW = w - 4 * colGap - 2 * sideW;
  const leftX = colGap;
  const centerX = leftX + sideW + colGap;
  const rightX = centerX + centerW + colGap;

  const headH = Math.max(30, contentH * 0.055);
  const innerPad = Math.max(8, pad * 0.6);
  const cardGap = Math.max(6, pad * 0.5);

  // ---- LEFT COLUMN: ORDNANCE (full height) ----
  const ordCount = ORDNANCE_CATALOG.length;
  const ordPanel: Rect = { x: leftX, y: contentY, w: sideW, h: contentH };
  const ord = stackCards(ordPanel, headH, ordCount, cardGap, innerPad);

  // ---- CENTER COLUMN: LIVE SCHEMATIC ----
  const schematic: Rect = { x: centerX, y: contentY, w: centerW, h: contentH };

  // ---- RIGHT COLUMN: FIELD GADGETS (full height) ----
  const gadgetCount = GADGET_CATALOG.length;
  const gadgetPanel: Rect = { x: rightX, y: contentY, w: sideW, h: contentH };
  const gad = stackCards(gadgetPanel, headH, gadgetCount, cardGap, innerPad);

  // ---- TOP-BAR TABS (LOADOUT / TEETH) ----
  const tabW = Math.max(128, w * 0.13);
  const tabH = Math.max(30, topH * 0.40);
  const tabGap = Math.max(8, pad * 0.5);
  const tabsTotal = tabW * 2 + tabGap;
  const tabsX = w / 2 - tabsTotal / 2;
  const tabY = topH - tabH - Math.max(6, topH * 0.10);
  const tabLoadout: Rect = { x: tabsX, y: tabY, w: tabW, h: tabH };
  const tabTeeth: Rect = { x: tabsX + tabW + tabGap, y: tabY, w: tabW, h: tabH };

  // ---- TEETH VIEW: 2x2 doctrine card grid across the whole content area ----
  const teethCols = 2, teethRows = 2;
  const teethGap = Math.max(12, pad);
  const teethX0 = leftX;
  const teethW0 = w - leftX * 2;
  const teethCardW = (teethW0 - teethGap * (teethCols - 1)) / teethCols;
  const teethCardH = (contentH - teethGap * (teethRows - 1)) / teethRows;
  const teethCards: Rect[] = [];
  for (let i = 0; i < teethCols * teethRows; i++) {
    const gx = i % teethCols, gy = Math.floor(i / teethCols);
    teethCards.push({
      x: teethX0 + gx * (teethCardW + teethGap),
      y: contentY + gy * (teethCardH + teethGap),
      w: teethCardW, h: teethCardH,
    });
  }

  // ---- BOTTOM BAR ----
  const btnH = Math.max(40, bottomH * 0.62);
  const btnY = h - bottomH + (bottomH - btnH) / 2;
  const backBtn: Rect = { x: leftX, y: btnY, w: Math.max(140, sideW * 0.6), h: btnH };
  const equipW = Math.max(200, sideW * 1.0);
  const equipBtn: Rect = { x: rightX + sideW - equipW, y: btnY, w: equipW, h: btnH };

  return {
    pad, topH, bottomH,
    ordPanel, gadgetPanel, schematic,
    ordCards: ord.cards,
    gadgetCards: gad.cards,
    tabLoadout, tabTeeth, teethCards,
    equipBtn, backBtn,
  };
}
