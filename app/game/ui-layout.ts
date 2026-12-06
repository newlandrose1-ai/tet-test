// =====================================================
// HELLSHOCK - Shared responsive UI layout helpers
// -----------------------------------------------------
// Single source of truth for screen geometry that must adapt between
// LANDSCAPE (the desktop quality bar, unchanged) and PORTRAIT (phones
// held upright). Both the GameEngine (hit-testing) and the Renderer
// (drawing) import from here so tap zones and painted UI can never drift
// apart (same discipline as forge-layout.ts / mobile-layout.ts).
//
// All coordinates are in CANVAS BACKING-STORE space (canvas.width/height),
// which is exactly the space InputManager maps pointer/touch events into
// and the space the renderer draws in. Never mix in CSS pixels here.
// =====================================================

export interface UIRect { x: number; y: number; w: number; h: number; }

/** A phone held upright: clearly taller than wide. A small bias avoids
 *  flip-flopping on near-square windows (tablets in split view). */
export function isPortrait(w: number, h: number): boolean {
  return h > w * 1.04;
}

/** A single UI scale factor. Landscape keeps the historical width-based
 *  feel; portrait scales off the SHORT edge so text never collapses to
 *  unreadable sizes on a narrow column. 1.0 ~= a 1280px-wide desktop. */
export function uiScale(w: number, h: number): number {
  if (isPortrait(w, h)) {
    // Base off width but with a healthy floor so a 360px phone still reads.
    return Math.max(0.82, Math.min(1.35, w / 460));
  }
  return Math.max(0.75, Math.min(1.6, w / 1280));
}

// =====================================================
// TOUCH VIEWPORT METRICS (mobile pass)
// -----------------------------------------------------
// Every pixel floor/threshold in these layouts is in canvas BACKING px. On a
// 2x phone that halves every "46px" floor to ~23 CSS px and stops the short-
// landscape branch from ever triggering. GameEngine.resize() publishes:
//   s     = backing px per CSS px on touch devices (1 on desktop, so desktop
//           layouts stay byte-identical)
//   safe* = safe-area insets (notch / home bar) in backing px (0 on desktop)
// Layout code multiplies its fixed floors by `s` and pads by the insets.
// =====================================================
export interface ViewportMetrics { s: number; safeT: number; safeR: number; safeB: number; safeL: number; }
const VIEWPORT: ViewportMetrics = { s: 1, safeT: 0, safeR: 0, safeB: 0, safeL: 0 };
let viewportVersion = 0;

export function setViewportMetrics(m: ViewportMetrics): void {
  if (m.s === VIEWPORT.s && m.safeT === VIEWPORT.safeT && m.safeR === VIEWPORT.safeR
    && m.safeB === VIEWPORT.safeB && m.safeL === VIEWPORT.safeL) return;
  VIEWPORT.s = m.s; VIEWPORT.safeT = m.safeT; VIEWPORT.safeR = m.safeR;
  VIEWPORT.safeB = m.safeB; VIEWPORT.safeL = m.safeL;
  viewportVersion++;
}

/** Live metrics (read-only by convention — do not mutate). */
export function viewportMetrics(): Readonly<ViewportMetrics> { return VIEWPORT; }
/** Bumped whenever the metrics change (used to invalidate memoised layouts). */
export function viewportMetricsVersion(): number { return viewportVersion; }

/** Shared BACK button rect (top-left) — engine shellBackHit + renderer drawBackButton.
 *  Desktop (s = 1, no insets) keeps the original 28/26/112×38 rect exactly. Touch screens
 *  get a ≥40 CSS px tall target tucked closer to the corner so it clears centred headers. */
export function computeBackButton(): UIRect {
  const { s, safeL, safeT } = VIEWPORT;
  if (s === 1) return { x: 28 + safeL, y: 26 + safeT, w: 112, h: 38 };
  return { x: 12 * s + safeL, y: 12 * s + safeT, w: 92 * s, h: 40 * s };
}

export interface TopoLayout {
  pad: number; gridX: number; gridTop: number; gridW: number; gridH: number; barH: number;
  dX: number; dY: number; dW: number; dH: number; compact: boolean;
}

/** TOPOGRAPHY (signal scan / DEPLOY) geometry — engine topoLayout + renderer drawTopography.
 *  Desktop (s = 1, no insets) is byte-identical to the original inline layout. */
export function computeTopoLayout(w: number, h: number): TopoLayout {
  const { s, safeT, safeR, safeB, safeL } = VIEWPORT;
  const compact = w < 780 * s;
  const pad = Math.max((compact ? 16 : 36) * s, w * 0.045) + Math.max(safeL, safeR);
  const gridX = pad;
  // Header text is drawn in backing px at fixed rows, so only the notch inset shifts the grid.
  const gridTop = (compact ? 150 : 110) + safeT;
  const gridW = w - pad * 2;
  let dW: number, dH: number, dX: number, dY: number, barH: number;
  if (compact) {
    dH = 46 * s;
    const dM = 14 * s + safeB;
    barH = 58 + dH + dM;
    dW = w - pad * 2; dX = pad; dY = h - dH - dM;
  } else {
    dH = 56 * s;
    barH = 92 * s + safeB;
    dW = Math.min(320 * s, w * 0.3); dX = w - pad - dW; dY = h - barH + (barH - safeB - dH) / 2;
  }
  const gridH = h - gridTop - barH - 20;
  return { pad, gridX, gridTop, gridW, gridH, barH, dX, dY, dW, dH, compact };
}

export interface MenuLayout {
  portrait: boolean;
  ui: number;
  titleX: number;
  titleY: number;
  titlePx: number;
  panel: UIRect;
  /** Ordered button rects — index i maps to the i-th entry of the shared
   *  btnDefs list held (identically) in engine + renderer. */
  buttons: UIRect[];
  btnLabelPx: number;
  btnSubPx: number;
  diff: UIRect[];
  diffLabelY: number;
}

/** Command Deck (main menu) geometry. `n` = number of action buttons. */
export function computeMenuLayout(w: number, h: number, n: number, weights?: number[]): MenuLayout {
  const portrait = isPortrait(w, h);
  const ui = uiScale(w, h);
  // Optional per-button height weighting so the deck can give the primary
  // action (DEPLOY) hero prominence while secondary plates stay compact.
  // Absent/mismatched weights fall back to uniform (all 1) — original layout.
  const wArr = (weights && weights.length === n) ? weights : new Array(n).fill(1);
  const wSum = wArr.reduce((a, b) => a + b, 0) || n;
  const { s, safeT, safeR, safeB, safeL } = VIEWPORT;

  if (portrait) {
    const marginX = Math.max(16 * s, w * 0.05) + Math.max(safeL, safeR);
    const contentW = w - marginX * 2;
    const titlePx = Math.max(30, w * 0.085);
    const titleX = marginX;
    const titleY = Math.max(58 * s, h * 0.09) + safeT;

    // Compact profile band directly under the title block.
    const panelY = titleY + titlePx * 0.9 + 22;
    const panelH = Math.min(h * 0.22, 210);
    const panel: UIRect = { x: marginX, y: panelY, w: contentW, h: panelH };

    // Difficulty strip pinned to the bottom, its label above it.
    const diffH = Math.max(48 * s, h * 0.058);
    const diffBottomPad = Math.max(20 * s, h * 0.03) + safeB;
    const diffY = h - diffH - diffBottomPad;
    const diffLabelY = diffY - 14;
    const diffGap = 12;
    const diffW = (contentW - diffGap * 2) / 3;
    const diff: UIRect[] = [0, 1, 2].map((i) => ({
      x: marginX + i * (diffW + diffGap), y: diffY, w: diffW, h: diffH,
    }));

    // Action buttons fill the space between the profile band and the
    // difficulty strip, stacked full-width for fat-finger tapping.
    const btnTop = panelY + panelH + Math.max(16, h * 0.022);
    const btnRegionH = diffLabelY - 18 - btnTop;
    const bGap = Math.max(10, btnRegionH * 0.03);
    // Floor kept tappable but low enough that stacked cards still clear the
    // difficulty strip on tall phones (390x844). With 8+ cards the floor drops
    // slightly so the extra SKILL TREE row fits without overlap.
    const pFloor = (n >= 8 ? 38 : 46) * s;
    const pUnit = (btnRegionH - bGap * (n - 1)) / wSum;
    const buttons: UIRect[] = [];
    let pY = btnTop;
    for (let i = 0; i < n; i++) {
      const bh = Math.max(pFloor, pUnit * wArr[i]);
      buttons.push({ x: marginX, y: pY, w: contentW, h: bh });
      pY += bh + bGap;
    }

    return {
      portrait, ui, titleX, titleY, titlePx, panel, buttons,
      btnLabelPx: Math.max(19, w * 0.05),
      btnSubPx: Math.max(11, w * 0.028),
      diff, diffLabelY,
    };
  }

  // ---- LANDSCAPE (preserved from the original inline layout) ----
  // A SHORT landscape viewport (phone rotated sideways, h < 560) cannot afford
  // the desktop's tall top margin + 92px bottom reserve: with 6-8 stacked
  // buttons the column collapses to ~10px rows that overlap their own labels.
  // We compress the vertical metrics ONLY for short heights; desktop landscape
  // (h >= 560, i.e. every real monitor incl. 1280x720 / 1024x660) keeps the
  // original values byte-for-byte so the quality bar is untouched.
  const shortLand = h < 560 * s;
  const marginX = Math.max(40 * s, w * 0.055) + Math.max(safeL, safeR);
  const topY = (shortLand ? Math.max(52 * s, h * 0.15) : Math.max(150 * s, h * 0.23)) + safeT;
  const bottomReserve = (shortLand ? 58 : 92) * s + safeB;
  const colGap = Math.max(28, w * 0.03);
  const contentW = w - marginX * 2;
  const panelW = Math.min(460, contentW * 0.44);
  const regionH = h - topY - bottomReserve;
  const panel: UIRect = { x: marginX, y: topY, w: panelW, h: regionH };
  const btnX = marginX + panelW + colGap;
  const btnW = w - marginX - btnX;
  const bGap = Math.max(shortLand ? 6 : 10, regionH * 0.022);
  const lUnit = (regionH - bGap * (n - 1)) / wSum;
  const buttons: UIRect[] = [];
  let lY = topY;
  for (let i = 0; i < n; i++) {
    const bh = lUnit * wArr[i];
    buttons.push({ x: btnX, y: lY, w: btnW, h: bh });
    lY += bh + bGap;
  }
  const diffGap = 14;
  const diffW = (btnW - diffGap * 2) / 3;
  const diffH = (shortLand ? 30 : 40) * s;
  const diffY = shortLand ? h - diffH - 12 * s - safeB : h - bottomReserve + 30 * s;
  const diff: UIRect[] = [0, 1, 2].map((i) => ({
    x: btnX + i * (diffW + diffGap), y: diffY, w: diffW, h: diffH,
  }));

  return {
    portrait, ui,
    titleX: marginX,
    titleY: (shortLand ? Math.max(34 * s, h * 0.085) : Math.max(70 * s, h * 0.1)) + safeT,
    titlePx: shortLand ? Math.max(24 * s, w * 0.028) : Math.max(34 * s, w * 0.036),
    panel, buttons,
    btnLabelPx: Math.max(18 * s, w * 0.017),
    btnSubPx: Math.max(10 * s, w * 0.009),
    diff, diffLabelY: diffY - 10,
  };
}

// =====================================================
// SIDEBAR SHELL LAYOUT — shared by SETTINGS / CODEX / RECORD info screens
// -----------------------------------------------------
// The left-rail "tabbed shell" (drawSidebar / sidebarHitTest) was authored
// for wide desktop only: it hardcodes a 52px tab stack and a bottom
// difficulty ROW inside a sidebar whose width is min(280, w*0.22). On a
// narrow phone the sidebar collapses to ~86px so the 3 difficulty buttons
// overlap into an unreadable smear; on a short landscape phone the tab
// stack runs vertically into the difficulty row. This SSOT keeps the
// desktop geometry BYTE-IDENTICAL (compact=false path) and only reflows
// when the viewport is genuinely cramped (compact=true).
// =====================================================

export interface SidebarTabRect extends UIRect { id: string; label: string; num: string; idx: number; }
export interface SidebarDiffRect extends UIRect { key: string; index: number; }
export interface SidebarLayout {
  compact: boolean;
  sw: number;
  /** Branding (HELL / SHOCK) baselines + separator + font size. */
  brandY1: number; brandY2: number; sepY: number; brandPx: number;
  tabs: SidebarTabRect[];
  diffLabelY: number;
  diffStacked: boolean;
  diff: SidebarDiffRect[];
  statusY: number;
}

const SIDEBAR_TABS: { id: string; label: string; num: string; idx: number }[] = [
  { id: 'MENU', label: 'DECK', num: '00', idx: 5 },
  { id: 'DEPLOY', label: 'DEPLOY', num: '01', idx: 0 },
  { id: 'SETTINGS', label: 'SYSTEMS', num: '02', idx: 4 },
];
const SIDEBAR_DIFF_KEYS = ['NORMAL', 'HARD', 'HELL'];

/** Geometry for the shared info-screen sidebar. Both renderer.drawSidebar
 *  and engine.sidebarHitTest MUST consume this so paint and tap zones can
 *  never drift. Desktop path is a 1:1 copy of the original inline values. */
export function computeSidebarLayout(w: number, h: number): SidebarLayout {
  const sw = Math.min(280, w * 0.22);
  const btnX = 16;
  const btnW = sw - 32;
  const statusY = h - 36;

  // Compact when the sidebar is too narrow for a 3-across difficulty row,
  // or too short for the full 52px tab stack to clear the difficulty block.
  const compact = sw < 210 || h < 560;

  if (!compact) {
    // ---- DESKTOP (legacy, byte-identical to the original drawSidebar) ----
    const btnH = 52, btnGap = 6, btnStartY = 120;
    const tabs: SidebarTabRect[] = SIDEBAR_TABS.map((tm, i) => ({
      ...tm, x: btnX, y: btnStartY + i * (btnH + btnGap), w: btnW, h: btnH,
    }));
    const diffY = h - 140;
    const diffBtnW = Math.floor((sw - 48) / 3);
    const diffBtnH = 28, diffGap = 4, diffStartX = 16;
    const diff: SidebarDiffRect[] = SIDEBAR_DIFF_KEYS.map((key, i) => ({
      key, index: 10 + i, x: diffStartX + i * (diffBtnW + diffGap), y: diffY,
      w: diffBtnW, h: diffBtnH,
    }));
    return {
      compact: false, sw, brandY1: 52, brandY2: 80, sepY: 96, brandPx: 28,
      tabs, diffLabelY: diffY - 8, diffStacked: false, diff, statusY,
    };
  }

  // ---- COMPACT (phones: narrow portrait or short landscape) ----
  // Stack difficulty vertically only when the sidebar is truly narrow;
  // a short-but-wide landscape sidebar keeps the 3-across row.
  const diffStacked = sw < 170;
  const diffStartX = 16;
  let diffBtnW: number, diffBtnH: number, diffGap: number, diffBlockH: number;
  if (diffStacked) {
    diffBtnW = sw - 32; diffBtnH = 22; diffGap = 4;
    diffBlockH = diffBtnH * 3 + diffGap * 2;
  } else {
    diffBtnW = Math.floor((sw - 48) / 3); diffBtnH = 28; diffGap = 4;
    diffBlockH = diffBtnH;
  }
  const diffBottomMargin = 16;
  const diffBlockTop = statusY - diffBottomMargin - diffBlockH;
  const diffLabelGap = 8;
  const diffLabelY = diffBlockTop - diffLabelGap;

  const diff: SidebarDiffRect[] = [];
  for (let i = 0; i < 3; i++) {
    if (diffStacked) {
      diff.push({ key: SIDEBAR_DIFF_KEYS[i], index: 10 + i, x: diffStartX,
        y: diffBlockTop + i * (diffBtnH + diffGap), w: diffBtnW, h: diffBtnH });
    } else {
      diff.push({ key: SIDEBAR_DIFF_KEYS[i], index: 10 + i,
        x: diffStartX + i * (diffBtnW + diffGap), y: diffBlockTop, w: diffBtnW, h: diffBtnH });
    }
  }

  // Branding scales down so "SHOCK" fits a skinny sidebar.
  const brandPx = Math.max(16, Math.min(28, sw * 0.28));
  const sepY = Math.round(brandPx * 3.4);
  const brandY1 = Math.round(brandPx * 1.85);
  const brandY2 = Math.round(brandPx * 2.85);

  // Tab stack fills the gap between branding and the difficulty label,
  // compressing height/gap as needed so it never overlaps difficulty.
  const navTop = sepY + 20;
  const navBottom = diffLabelY - 12;
  const n = SIDEBAR_TABS.length;
  const desiredBtnH = 52, desiredGap = 6;
  let btnH = desiredBtnH, btnGap = desiredGap;
  const avail = navBottom - navTop;
  if (avail < n * desiredBtnH + (n - 1) * desiredGap) {
    btnGap = 4;
    btnH = Math.max(26, Math.floor((avail - (n - 1) * btnGap) / n));
  }
  const tabs: SidebarTabRect[] = SIDEBAR_TABS.map((tm, i) => ({
    ...tm, x: btnX, y: navTop + i * (btnH + btnGap), w: btnW, h: btnH,
  }));

  return {
    compact: true, sw, brandY1, brandY2, sepY, brandPx,
    tabs, diffLabelY, diffStacked, diff, statusY,
  };
}

// =====================================================
// RIG SELECT — responsive layout SSOT
// -----------------------------------------------------
// Desktop / landscape: the original one-row-of-N-cards grid, returned
// BYTE-IDENTICAL so the quality-bar layout never regresses.
// Compact (portrait OR short landscape): a single focused card carousel
// with prev/next arrows, page dots and compact Equip / Run-bare buttons,
// so rich rig cards stay readable on phones instead of squishing to N cols.
// =====================================================

export interface RigCardRect extends UIRect { id: string; index: number; }
export interface RigSelectLayout {
  compact: boolean;
  portrait: boolean;
  cards: RigCardRect[];
  /** Right-hand rich details panel (landscape roster only; null in compact). */
  detail: UIRect | null;
  /** Columns in the left roster box-grid (landscape only). */
  gridCols: number;
  focusIndex: number;
  prevArrow: UIRect | null;
  nextArrow: UIRect | null;
  dotsY: number;
  confirm: UIRect;
  remove: UIRect;
  headingY: number;
  subY: number;
}

export function computeRigSelectLayout(
  w: number, h: number, order: string[], focusIndex: number,
): RigSelectLayout {
  const n = Math.max(1, order.length);
  const compact = isPortrait(w, h) || h < 560;

  if (!compact) {
    // ---- DESKTOP / LANDSCAPE ROSTER ----
    // Fighting-game character-select layout: a grid of compact rig BOXES on the
    // left, a rich DETAIL panel on the right showing the focused/hovered rig.
    const marginX = Math.max(40, w * 0.05);
    const topY = Math.max(118, h * 0.17);
    const bottomReserve = 92;
    const gridBottom = h - bottomReserve;
    const availH = Math.max(160, gridBottom - topY);

    const leftW = Math.min(Math.max(300, w * 0.34), 560);
    const gridCols = 2;
    const boxGap = 14;
    const boxW = (leftW - boxGap * (gridCols - 1)) / gridCols;
    const rows = Math.ceil(n / gridCols);
    const rawBoxH = (availH - boxGap * (rows - 1)) / rows;
    const boxH = Math.min(rawBoxH, 122);
    const cards: RigCardRect[] = order.map((id, i) => {
      const col = i % gridCols;
      const row = Math.floor(i / gridCols);
      return {
        id, index: i,
        x: marginX + col * (boxW + boxGap),
        y: topY + row * (boxH + boxGap),
        w: boxW, h: boxH,
      };
    });

    const detailX = marginX + leftW + 28;
    const detail: UIRect = { x: detailX, y: topY, w: Math.max(220, w - detailX - marginX), h: availH };

    // Confirm / run-bare buttons sit under the detail panel (right-aligned column).
    const btnH = 46;
    const btnY = h - bottomReserve + 24;
    const gapB = 16;
    const confirmW = Math.min(220, detail.w * 0.5);
    const removeW = Math.min(170, detail.w * 0.36);
    return {
      compact: false, portrait: false, cards, detail, gridCols, focusIndex,
      prevArrow: null, nextArrow: null, dotsY: 0,
      confirm: { x: detailX, y: btnY, w: confirmW, h: btnH },
      remove: { x: detailX + confirmW + gapB, y: btnY, w: removeW, h: btnH },
      headingY: 58, subY: 86,
    };
  }

  // ---- COMPACT CAROUSEL (portrait or short landscape) ----
  const portrait = isPortrait(w, h);
  const fi = Math.max(0, Math.min(n - 1, focusIndex));
  const marginX = Math.max(16, w * 0.05);
  const contentW = w - marginX * 2;
  const btnH = 42;
  const btnY = h - btnH - 14;
  const gapB = 12;
  const confirmW = (contentW - gapB) / 2;
  const removeW = confirmW;
  const navY = btnY - 50;
  const arrow = 44;
  const cardTop = Math.max(portrait ? 92 : 78, h * (portrait ? 0.14 : 0.20));
  const cardBottom = navY - 10;
  const card: RigCardRect = {
    id: order[fi], index: fi,
    x: marginX, y: cardTop, w: contentW, h: Math.max(120, cardBottom - cardTop),
  };
  return {
    compact: true, portrait,
    cards: [card], detail: null, gridCols: 1, focusIndex: fi,
    prevArrow: { x: marginX, y: navY, w: arrow, h: arrow },
    nextArrow: { x: w - marginX - arrow, y: navY, w: arrow, h: arrow },
    dotsY: navY + arrow / 2,
    confirm: { x: marginX, y: btnY, w: confirmW, h: btnH },
    remove: { x: marginX + confirmW + gapB, y: btnY, w: removeW, h: btnH },
    headingY: portrait ? 46 : 40, subY: portrait ? 66 : 58,
  };
}

// =====================================================
// DEVICE CLASSIFICATION — mobile / tablet / desktop
// -----------------------------------------------------
// A single, testable classifier the whole app can consult to make
// device-appropriate decisions (layout density, control hints, defaults).
// It is deliberately separate from `usingTouch` (the runtime "has the user
// ever touched the screen?" signal that gates the on-screen sticks): this
// answers "what KIND of device is this?" up front, from viewport + input
// capabilities, so we can adapt even before the first touch.
// =====================================================

export type DeviceClass = 'mobile' | 'tablet' | 'desktop';

export interface DeviceInfo {
  deviceClass: DeviceClass;
  portrait: boolean;
  hasTouch: boolean;
  coarsePointer: boolean;
  dpr: number;
  /** CSS-pixel viewport (NOT canvas backing store). */
  cssW: number;
  cssH: number;
}

/** Pure classifier (unit-testable). Decides the device class from the
 *  CSS-pixel viewport plus input capabilities. Keyed off the SHORT edge so
 *  the result is orientation-agnostic (a phone stays "mobile" in landscape). */
export function classifyDevice(
  cssW: number,
  cssH: number,
  hasTouch: boolean,
  coarsePointer: boolean,
): DeviceClass {
  const shortEdge = Math.min(cssW, cssH);
  const longEdge = Math.max(cssW, cssH);
  // A precise pointer and no touch is unambiguously a desktop / laptop.
  if (!hasTouch && !coarsePointer) return 'desktop';
  // Touch-capable but with a precise pointer on a big panel (touch-screen
  // laptop / external touch monitor) — still behaves like a desktop.
  if (!coarsePointer && shortEdge >= 900) return 'desktop';
  // Phones: a narrow short edge, or a modest long edge.
  if (shortEdge <= 500 || longEdge <= 820) return 'mobile';
  // Touch-first with a larger canvas → tablet.
  return 'tablet';
}

/** Read the live environment (SSR-guarded) and classify the device. */
export function detectDevice(): DeviceInfo {
  if (typeof window === 'undefined') {
    return {
      deviceClass: 'desktop', portrait: false, hasTouch: false,
      coarsePointer: false, dpr: 1, cssW: 1280, cssH: 720,
    };
  }
  const cssW = window.innerWidth;
  const cssH = window.innerHeight;
  const nav = window.navigator as any;
  const hasTouch = (nav?.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
  let coarsePointer = false;
  try {
    coarsePointer = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  } catch {
    /* very old browsers — leave false */
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  return {
    deviceClass: classifyDevice(cssW, cssH, hasTouch, coarsePointer),
    portrait: isPortrait(cssW, cssH),
    hasTouch, coarsePointer, dpr, cssW, cssH,
  };
}
