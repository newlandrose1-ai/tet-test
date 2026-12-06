// =====================================================
// HELLSHOCK - Mobile Control Layout (shared geometry)
// Single source of truth for the on-screen touch control rects.
// BOTH the InputManager (hit-testing) and the Renderer (drawing) call
// computeMobileLayout() so the tap zones and the painted buttons can
// never drift apart (same discipline as forge-layout.ts / pauseButtonRects).
//
// All coordinates are in CANVAS BACKING-STORE space (canvas.width/height),
// which is exactly the space that InputManager.setTouchPos maps touches into
// and that the renderer draws in. Do not mix in CSS pixels here.
// =====================================================

import { viewportMetrics, viewportMetricsVersion } from './ui-layout';

export interface MobileButton {
  key: string;   // logical id used by the input hit-test
  label: string; // short glyph/word painted on the button
  cx: number;
  cy: number;
  r: number;
}

export interface MobileRect { x: number; y: number; w: number; h: number; }

export interface MobileLayout {
  /** Max travel radius of either dynamic thumb-stick nub. */
  stickRadius: number;
  /** Deadzone fraction (0..1 of stickRadius) below which input is ignored. */
  deadzone: number;
  /** Aim-stick deadzone fraction (smaller than the move stick so aim stays instant). */
  aimDeadzone: number;
  /** Round action buttons (bottom-right cluster). */
  buttons: MobileButton[];
  /** Idle home of the right-thumb aim stick (former DASH slot) — drawn ring + triple-tap hint. */
  aimZone: { cx: number; cy: number; r: number };
  /** Rounded pause button (top-right). */
  pause: MobileRect;
  /** Camera zoom toggle (left of pause). */
  zoom: MobileRect;
}

/** Non-desktop camera field of view. Each step guarantees at least `span` world units across the
 *  long screen axis and span×9/16 across the short axis, independent of screen size and pixel
 *  density — WIDE ≈ a 1080p desktop view, MAX is pulled well past it. Cycled by the ZOOM button.
 *  Index 0 is the default. All values PROPOSED. */
export const MOBILE_ZOOM_LEVELS: { span: number; label: string }[] = [
  { span: 1500, label: 'WIDE' },
  { span: 2100, label: 'MAX' },
  { span: 1100, label: 'NEAR' },
];

/** Camera zoom (canvas px per world unit) that fits the given FOV span into a canvas. */
export function mobileFovZoom(canvasW: number, canvasH: number, span: number): number {
  const long = Math.max(canvasW, canvasH);
  const short = Math.min(canvasW, canvasH);
  return Math.min(long / span, short / (span * 0.5625));
}

/** Touch control size steps (scales the action-button radius). Index 1 is the default. PROPOSED. */
export const MOBILE_CONTROL_SIZES: { label: string; scale: number }[] = [
  { label: 'S', scale: 0.85 },
  { label: 'M', scale: 1 },
  { label: 'L', scale: 1.15 },
];

/** Aim-stick deadzone (fraction of stickRadius). PROPOSED. */
export const AIM_DEADZONE = 0.14;

/** Triple-tap dash on the aim pointer. windowMs = max gap between consecutive tap touch-downs;
 *  maxTapMs = longest press that still counts as a tap; moveTolFrac × stickRadius = drag distance
 *  that cancels the sequence. All PROPOSED. */
export const TAP_DASH = { windowMs: 450, maxTapMs: 220, moveTolFrac: 0.2 };

const CTL_SIZE_KEY = 'tet_mctl_v1';
const CTL_HAND_KEY = 'tet_mhand_v1';
let prefsLoaded = false;
let prefSize = 1;
let prefLeft = false;
let prefsVersion = 0;

function loadPrefs() {
  if (prefsLoaded) return;
  prefsLoaded = true;
  try {
    const v = parseInt(window.localStorage.getItem(CTL_SIZE_KEY) ?? '', 10);
    if (v >= 0 && v < MOBILE_CONTROL_SIZES.length) prefSize = v;
    prefLeft = window.localStorage.getItem(CTL_HAND_KEY) === '1';
  } catch { /* storage blocked — keep defaults */ }
}

/** Persisted touch-control preferences (size step + left-handed mirror). */
export function getMobilePrefs(): { sizeIdx: number; sizeLabel: string; leftHanded: boolean } {
  loadPrefs();
  return { sizeIdx: prefSize, sizeLabel: MOBILE_CONTROL_SIZES[prefSize].label, leftHanded: prefLeft };
}

export function cycleMobileControlSize() {
  loadPrefs();
  prefSize = (prefSize + 1) % MOBILE_CONTROL_SIZES.length;
  prefsVersion++;
  try { window.localStorage.setItem(CTL_SIZE_KEY, String(prefSize)); } catch { /* ignore */ }
}

export function setMobileLeftHanded(on: boolean) {
  loadPrefs();
  prefLeft = on;
  prefsVersion++;
  try { window.localStorage.setItem(CTL_HAND_KEY, on ? '1' : '0'); } catch { /* ignore */ }
}

let cachedLayout: MobileLayout | null = null;
let cachedW = -1, cachedH = -1, cachedV = -1, cachedP = -1;

export function computeMobileLayout(w: number, h: number): MobileLayout {
  // Memoised: called on every touch event and every rendered frame.
  const v = viewportMetricsVersion();
  loadPrefs();
  if (cachedLayout && w === cachedW && h === cachedH && v === cachedV && prefsVersion === cachedP) return cachedLayout;
  // s = backing px per CSS px on touch screens, so floors stay real-finger sized on 2–3× phones.
  const { s, safeT, safeR, safeB, safeL } = viewportMetrics();
  const base = Math.min(w, h);
  const R = Math.max(44 * s, base * 0.078) * MOBILE_CONTROL_SIZES[prefSize].scale; // action-button radius
  const stickRadius = Math.max(76 * s, base * 0.16);

  // Compact thumb cluster, clear of the notch / home bar. Anchor = FIRE, fanned up and inward;
  // 2.3R spacing (PROPOSED) — nearestButton resolves overlapping 1.35× touch circles by distance.
  // Left-handed mode mirrors the cluster to the bottom-left (pause/zoom stay top-right).
  const side = prefLeft ? -1 : 1;
  const ax = prefLeft ? R * 1.5 + safeL : w - R * 1.5 - safeR;
  const ay = h - R * 1.5 - safeB;

  const buttons: MobileButton[] = [
    { key: 'power', label: 'SEC', cx: ax, cy: ay, r: R },
    { key: 'chomp', label: 'ORD', cx: ax, cy: ay - R * 2.3, r: R * 0.9 },
    { key: 'ability', label: 'RIG', cx: ax - side * R * 1.95, cy: ay - R * 1.95, r: R * 0.9 },
    { key: 'gadget', label: 'GADGET', cx: ax - side * R * 4.4, cy: ay, r: R * 0.86 },
  ];
  // Right-thumb aim home: the former DASH slot. Purely the idle anchor + triple-tap hint ring —
  // the floating aim stick itself starts wherever the aim thumb lands on its half of the screen.
  const aimZone = { cx: ax - side * R * 2.3, cy: ay, r: R * 0.95 };

  const pw = Math.max(70 * s, base * 0.12);
  const ph = Math.max(38 * s, base * 0.062);
  const pause: MobileRect = { x: w - pw - R * 0.5 - safeR, y: R * 0.5 + safeT, w: pw, h: ph };

  const zw = Math.max(84 * s, base * 0.15);
  const zoom: MobileRect = { x: pause.x - zw - R * 0.3, y: pause.y, w: zw, h: ph };

  cachedLayout = { stickRadius, deadzone: 0.22, aimDeadzone: AIM_DEADZONE, buttons, aimZone, pause, zoom };
  cachedW = w; cachedH = h; cachedV = v; cachedP = prefsVersion;
  return cachedLayout;
}

/** Touch → button: the closest button (by distance / radius) whose 1.35× circle contains the
 *  point, so overlapping generous circles resolve to the button actually aimed at instead of
 *  whichever comes first in the list. */
export function nearestButton(L: MobileLayout, x: number, y: number): MobileButton | undefined {
  let best: MobileButton | undefined;
  let bestN = 1.35;
  for (let i = 0; i < L.buttons.length; i++) {
    const b = L.buttons[i];
    const n = Math.hypot(x - b.cx, y - b.cy) / b.r;
    if (n <= bestN) { bestN = n; best = b; }
  }
  return best;
}

/** Hit-test a round button. Coords in backing space. */
export function hitCircle(b: MobileButton, x: number, y: number): boolean {
  const dx = x - b.cx, dy = y - b.cy;
  // Generous 1.35x radius touch target so fat fingers still register.
  return dx * dx + dy * dy <= (b.r * 1.35) * (b.r * 1.35);
}

/** Hit-test the pause rect. Coords in backing space. */
export function hitRect(r: MobileRect, x: number, y: number): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}
