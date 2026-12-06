// =====================================================
// HELLSHOCK - Input Manager
// Handles keyboard + mouse + touch input, decoupled from game logic.
//
// TOUCH has two distinct modes:
//   * MENU  (gameplayTouch === false): single-touch is synthesised into a
//     mouse pointer + mouseDown so every canvas menu / shell / pause screen
//     (all of which hit-test on mouseX/Y + mouseDown) is tappable.
//   * GAMEPLAY (gameplayTouch === true, set by the engine while PLAYING):
//     full multi-touch virtual controls — left thumb = analog move stick,
//     right thumb = aim + auto-fire stick, plus a bottom-right action-button
//     cluster and a top-right pause button. All of this is gated behind touch
//     so desktop keyboard/mouse behaviour is 100% unchanged.
// =====================================================

import { InputState, DEFAULT_KEY_BINDINGS } from './types';
import { computeMobileLayout, nearestButton, hitRect, MobileLayout, MOBILE_ZOOM_LEVELS, getMobilePrefs, TAP_DASH } from './mobile-layout';

const MOBILE_ZOOM_KEY = 'tet_mzoom_v1';

type TouchRole = 'move' | 'aim' | 'button' | 'menu';
interface ActiveTouch {
  role: TouchRole;
  startX: number; startY: number;
  curX: number; curY: number;
  buttonKey?: string;
  lastDX?: number; lastDY?: number; // last non-deadzone aim direction
  downT?: number;   // touch-down time (performance.now) — tap-length check
  moved?: boolean;  // dragged past TAP_DASH tolerance — not a tap
}

export interface StickVisual { active: boolean; ox: number; oy: number; nx: number; ny: number; }

export class InputManager {
  state: InputState = {
    keys: {},
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    rightMouseDown: false,
    dashPressed: false,
    driftDown: false,
    moveX: 0,
    moveY: 0,
    recentChars: '',
  };

  // True once any touch has ever occurred — the renderer uses this to decide
  // whether to paint the on-screen controls (never shown on desktop).
  usingTouch: boolean = false;
  // Set by the engine each frame: are we in live gameplay (PLAYING)?
  gameplayTouch: boolean = false;
  // Public stick snapshots for the renderer (dynamic — appear where pressed).
  moveStick: StickVisual = { active: false, ox: 0, oy: 0, nx: 0, ny: 0 };
  aimStick: StickVisual = { active: false, ox: 0, oy: 0, nx: 0, ny: 0 };
  // Which action buttons are currently held (for renderer highlight).
  pressedButtons: Set<string> = new Set();
  /** Touch-only camera zoom step (index into MOBILE_ZOOM_LEVELS), persisted per device. */
  mobileZoomIdx: number = 0;
  private mobileZoomLoaded = false;

  private loadMobileZoom() {
    if (this.mobileZoomLoaded) return;
    this.mobileZoomLoaded = true;
    try {
      const v = parseInt(window.localStorage.getItem(MOBILE_ZOOM_KEY) ?? '', 10);
      if (v >= 0 && v < MOBILE_ZOOM_LEVELS.length) this.mobileZoomIdx = v;
    } catch { /* storage blocked — keep default */ }
  }

  /** World-unit field of view for non-desktop play (see MOBILE_ZOOM_LEVELS). */
  mobileZoomSpan(): number {
    this.loadMobileZoom();
    return MOBILE_ZOOM_LEVELS[this.mobileZoomIdx].span;
  }

  mobileZoomLabel(): string {
    this.loadMobileZoom();
    return MOBILE_ZOOM_LEVELS[this.mobileZoomIdx].label;
  }

  private cycleMobileZoom() {
    this.loadMobileZoom();
    this.mobileZoomIdx = (this.mobileZoomIdx + 1) % MOBILE_ZOOM_LEVELS.length;
    try { window.localStorage.setItem(MOBILE_ZOOM_KEY, String(this.mobileZoomIdx)); } catch { /* ignore */ }
  }

  /** Physical→virtual key remap (built by applyBindings). */
  private remapKeys: Map<string, string> = new Map();
  /** Keys that were defaults for OTHER actions and got freed — must NOT trigger
   *  the old action if the player presses them physically. */
  private blockedKeys: Set<string> = new Set();

  private canvas: HTMLCanvasElement;
  private dashQueued: boolean = false;
  // Triple-tap dash state (aim pointer only; see TAP_DASH). No per-frame work, no allocations.
  private tapCount = 0;
  private tapLastDownT = 0;
  private tapPrevOk = false;
  private tapDashNoAim = false;
  // Last non-deadzone direction of the move / aim sticks (Final Stand lunge aim on touch).
  private lastMoveDX = 0; private lastMoveDY = 0;
  private lastAimDX = 0; private lastAimDY = 0;
  // Active gameplay touches keyed by Touch.identifier.
  private touches: Map<number, ActiveTouch> = new Map();
  // Touch tap latch (MENU mode only) — because update() runs at the START of a
  // frame (before state handlers read mouseDown), a fast tap must not clear
  // mouseDown before handlers see it. Deferred: armed -> pending -> cleared.
  private touchReleaseArmed: boolean = false;
  private touchReleasePending: boolean = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.bind();
  }

  private bind() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    // Window-level so a release over a DOM overlay (e.g. THE PIT paywall) never leaves a button stuck down.
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('contextmenu', (e: Event) => e.preventDefault());
    this.canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.onTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.onTouchEnd, { passive: false });
    this.canvas.addEventListener('touchcancel', this.onTouchEnd, { passive: false });
    window.addEventListener('blur', this.onFocusLost);
    window.addEventListener('orientationchange', this.onFocusLost);
    document.addEventListener('visibilitychange', this.onFocusLost);
  }

  private onFocusLost = () => { this.resetTapSequence(); };

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchEnd);
    window.removeEventListener('blur', this.onFocusLost);
    window.removeEventListener('orientationchange', this.onFocusLost);
    document.removeEventListener('visibilitychange', this.onFocusLost);
  }

  /** Engine calls this each frame. On the PLAYING->not transition we clear all
   *  gameplay-held touch state so nothing sticks (e.g. a held FIRE while the
   *  game pauses or the player dies). */
  setGameplayTouch(active: boolean) {
    if (this.gameplayTouch && !active) this.clearGameplayTouchState();
    this.gameplayTouch = active;
  }

  private clearGameplayTouchState() {
    this.resetTapSequence();
    this.touches.clear();
    this.state.moveX = 0;
    this.state.moveY = 0;
    this.state.mouseDown = false;
    this.state.rightMouseDown = false;
    this.state.keys['e'] = false;
    this.state.keys['q'] = false;
    this.state.keys['shift'] = false;
    this.state.keys['p'] = false;
    this.moveStick.active = false;
    this.aimStick.active = false;
    this.pressedButtons.clear();
  }

  /** Build remap + blocked-key tables from an action→physicalKey config.
   *  Called once at startup and whenever the player changes a binding. */
  applyBindings(bindings: Record<string, string>) {
    this.remapKeys.clear();
    this.blockedKeys.clear();
    // Collect which physical keys are now ASSIGNED to an action.
    const assignedPhys = new Set<string>();
    for (const [_action, physKey] of Object.entries(bindings)) {
      assignedPhys.add(physKey);
    }
    // Build physical→virtual map.  Virtual key = the DEFAULT physical key for
    // that action (so every inp.keys['w'] check keeps working unchanged).
    for (const [action, physKey] of Object.entries(bindings)) {
      const virtualKey = DEFAULT_KEY_BINDINGS[action];
      if (!virtualKey) continue; // unknown action
      if (physKey !== virtualKey) {
        this.remapKeys.set(physKey, virtualKey);
        // The old default is "freed" — block it ONLY if it isn't assigned to
        // another action now (in which case it'll remap through that path).
        if (!assignedPhys.has(virtualKey)) {
          this.blockedKeys.add(virtualKey);
        }
      }
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const phys = e.key.toLowerCase();
    // Secret codes always track the PHYSICAL key.
    if (e.key.length === 1) {
      this.state.recentChars = (this.state.recentChars + phys).slice(-16);
    }
    // Resolve through remap.
    const virt = this.remapKeys.get(phys) ?? phys;
    // Block freed default keys that no longer map to any action.
    if (this.blockedKeys.has(virt) && !this.remapKeys.has(phys)) return;
    this.state.keys[virt] = true;
    if (virt === ' ') {
      e.preventDefault();
      this.dashQueued = true;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const phys = e.key.toLowerCase();
    const virt = this.remapKeys.get(phys) ?? phys;
    if (this.blockedKeys.has(virt) && !this.remapKeys.has(phys)) return;
    this.state.keys[virt] = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? this.canvas.height / rect.height : 1;
    this.state.mouseX = (e.clientX - rect.left) * scaleX;
    this.state.mouseY = (e.clientY - rect.top) * scaleY;
  };

  private onMouseDown = (e: MouseEvent) => {
    if (e.button === 0) this.state.mouseDown = true;
    if (e.button === 2) this.state.rightMouseDown = true;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.state.mouseDown = false;
    if (e.button === 2) this.state.rightMouseDown = false;
  };

  // Map a Touch's client coords into canvas backing space (same math as mouse).
  private toCanvas(t: Touch): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? this.canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? this.canvas.height / rect.height : 1;
    return { x: (t.clientX - rect.left) * scaleX, y: (t.clientY - rect.top) * scaleY };
  }

  private layout(): MobileLayout {
    return computeMobileLayout(this.canvas.width, this.canvas.height);
  }

  // ---- MENU single-touch synth (unchanged behaviour) ----
  private setTouchPos(t: Touch) {
    const p = this.toCanvas(t);
    this.state.mouseX = p.x;
    this.state.mouseY = p.y;
  }

  private onTouchStart = (e: TouchEvent) => {
    e.preventDefault();
    this.usingTouch = true;
    if (this.gameplayTouch) {
      const L = this.layout();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const p = this.toCanvas(t);
        let role: TouchRole = 'move';
        let buttonKey: string | undefined;
        if (hitRect(L.pause, p.x, p.y)) { role = 'button'; buttonKey = 'pause'; }
        else if (hitRect(L.zoom, p.x, p.y)) { role = 'button'; buttonKey = 'zoom'; this.cycleMobileZoom(); }
        else {
          const btn = nearestButton(L, p.x, p.y);
          if (btn) { role = 'button'; buttonKey = btn.key; }
          else if ((p.x >= this.canvas.width / 2) !== getMobilePrefs().leftHanded) role = 'aim';
          else role = 'move';
        }
        this.touches.set(t.identifier, { role, buttonKey, startX: p.x, startY: p.y, curX: p.x, curY: p.y, downT: performance.now(), moved: false });
        // TRIPLE-TAP DASH: only aim-pointer touch-downs count; fires on the 3rd, then resets.
        if (role === 'aim') this.onAimTapDown();
      }
      this.recomputeGameplay();
      return;
    }
    // MENU: single-touch -> mouse synth
    if (e.touches.length > 0) this.setTouchPos(e.touches[0]);
    this.state.mouseDown = true;
    this.touchReleaseArmed = false;
    this.touchReleasePending = false;
  };

  private onTouchMove = (e: TouchEvent) => {
    e.preventDefault();
    if (this.gameplayTouch) {
      const tol = this.layout().stickRadius * TAP_DASH.moveTolFrac;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const at = this.touches.get(t.identifier);
        if (!at) continue;
        const p = this.toCanvas(t);
        at.curX = p.x; at.curY = p.y;
        // A drag on the aim pointer is aiming, not tapping — cancel the dash sequence.
        if (at.role === 'aim' && !at.moved && Math.hypot(p.x - at.startX, p.y - at.startY) > tol) {
          at.moved = true;
          this.tapCount = 0;
          this.tapPrevOk = false;
        }
      }
      this.recomputeGameplay();
      return;
    }
    if (e.touches.length > 0) this.setTouchPos(e.touches[0]);
  };

  private onTouchEnd = (e: TouchEvent) => {
    e.preventDefault();
    if (this.gameplayTouch || this.touches.size > 0) {
      const now = performance.now();
      const cancel = e.type === 'touchcancel';
      for (let i = 0; i < e.changedTouches.length; i++) {
        const id = e.changedTouches[i].identifier;
        const at = this.touches.get(id);
        if (at && at.role === 'aim') {
          // A tap only links into the sequence if it was short, undragged and not cancelled.
          if (cancel) this.resetTapSequence();
          else this.tapPrevOk = !at.moved && now - (at.downT ?? now) <= TAP_DASH.maxTapMs;
          if (!this.tapPrevOk) this.tapCount = 0;
        }
        this.touches.delete(id);
      }
      this.recomputeGameplay();
      if (this.gameplayTouch) return;
    }
    // MENU: defer the release by one frame so the tap registers.
    this.touchReleaseArmed = true;
  };

  /** Recompute all continuous gameplay input from the live touch map. */
  private recomputeGameplay() {
    const L = this.layout();
    let mvx = 0, mvy = 0;
    let hasAim = false, aimDX = 0, aimDY = 0;
    let chomp = false, power = false, ability = false, gadget = false, pause = false;
    this.moveStick.active = false;
    this.aimStick.active = false;
    this.pressedButtons.clear();

    this.touches.forEach((t) => {
      if (t.role === 'move') {
        const dx = t.curX - t.startX, dy = t.curY - t.startY;
        const mag = Math.hypot(dx, dy);
        const dz = L.stickRadius * L.deadzone;
        this.moveStick.active = true;
        this.moveStick.ox = t.startX; this.moveStick.oy = t.startY;
        if (mag > dz) {
          const clamped = Math.min(mag, L.stickRadius);
          const norm = clamped / L.stickRadius;
          mvx = (dx / mag) * norm;
          mvy = (dy / mag) * norm;
          this.lastMoveDX = dx / mag; this.lastMoveDY = dy / mag;
          this.moveStick.nx = t.startX + (dx / mag) * clamped;
          this.moveStick.ny = t.startY + (dy / mag) * clamped;
        } else {
          this.moveStick.nx = t.startX; this.moveStick.ny = t.startY;
        }
      } else if (t.role === 'aim') {
        hasAim = true;
        const dx = t.curX - t.startX, dy = t.curY - t.startY;
        const mag = Math.hypot(dx, dy);
        const dz = L.stickRadius * L.aimDeadzone;
        this.aimStick.active = true;
        this.aimStick.ox = t.startX; this.aimStick.oy = t.startY;
        if (mag > dz) {
          aimDX = dx / mag; aimDY = dy / mag;
          t.lastDX = aimDX; t.lastDY = aimDY;
          this.lastAimDX = aimDX; this.lastAimDY = aimDY;
          const clamped = Math.min(mag, L.stickRadius);
          this.aimStick.nx = t.startX + aimDX * clamped;
          this.aimStick.ny = t.startY + aimDY * clamped;
        } else {
          // Inside the deadzone (e.g. a dash tap): hold the last valid aim, never snap.
          aimDX = t.lastDX ?? this.lastAimDX; aimDY = t.lastDY ?? this.lastAimDY;
          this.aimStick.nx = t.startX; this.aimStick.ny = t.startY;
        }
      } else if (t.role === 'button' && t.buttonKey) {
        if (t.buttonKey === 'chomp') chomp = true;
        else if (t.buttonKey === 'power') power = true;
        else if (t.buttonKey === 'ability') ability = true;
        else if (t.buttonKey === 'gadget') gadget = true;
        else if (t.buttonKey === 'pause') pause = true;
        if (t.buttonKey !== 'zoom') this.pressedButtons.add(t.buttonKey);
      }
    });

    this.state.moveX = mvx;
    this.state.moveY = mvy;
    this.state.keys['e'] = chomp;
    this.state.rightMouseDown = power;
    this.state.keys['q'] = ability;
    this.state.keys['shift'] = gadget;
    this.state.keys['p'] = pause;

    if (hasAim) {
      // Auto-fire while the aim thumb is down; direction relative to the player,
      // who is always drawn at the canvas centre in backing space.
      this.state.mouseDown = true;
      const cx = this.canvas.width / 2, cy = this.canvas.height / 2;
      const rr = 200; // magnitude is irrelevant to atan2; any positive value works
      const dx = (aimDX === 0 && aimDY === 0) ? 0 : aimDX;
      const dy = (aimDX === 0 && aimDY === 0) ? -1 : aimDY; // default: fire upward
      this.state.mouseX = cx + dx * rr;
      this.state.mouseY = cy + dy * rr;
    } else {
      this.state.mouseDown = false;
    }
  }

  /** Aim-pointer touch-down: extend or restart the triple-tap sequence; 3rd tap queues ONE dash. */
  private onAimTapDown() {
    const now = performance.now();
    const linked = this.tapPrevOk && this.tapCount > 0 && now - this.tapLastDownT <= TAP_DASH.windowMs;
    this.tapCount = (linked ? this.tapCount : 0) + 1;
    this.tapLastDownT = now;
    this.tapPrevOk = false;
    if (this.tapCount >= 3) {
      this.dashQueued = true; // same one-shot queue the Space bar feeds — all dash logic reused
      this.tapDashNoAim = this.lastAimDX === 0 && this.lastAimDY === 0;
      this.tapCount = 0;
    }
  }

  /** Drop any partial triple-tap (pause, cancel, focus loss, orientation change, leaving play). */
  resetTapSequence() {
    this.tapCount = 0;
    this.tapPrevOk = false;
    this.tapLastDownT = 0;
  }

  /** True once (per dash) when a triple-tap dash fired before the aim stick ever had a direction:
   *  the engine then aims the dash along the hull facing. */
  consumeTapDashNoAim(): boolean {
    const v = this.tapDashNoAim;
    this.tapDashNoAim = false;
    return v;
  }
  /** Touch Final Stand lunge aim: points the shared mouse aim along the MOVE stick (else the last
   *  move direction, else the last aim-stick direction, else the hull facing) from the player's
   *  screen position, so the unchanged desktop lunge (dash input toward the cursor) fires there. */
  lungeAim(ox: number, oy: number, fallbackAngle: number) {
    let dx = this.state.moveX, dy = this.state.moveY;
    let m = Math.hypot(dx, dy);
    if (m < 0.01) { dx = this.lastMoveDX; dy = this.lastMoveDY; m = Math.hypot(dx, dy); }
    if (m < 0.01) { dx = this.lastAimDX; dy = this.lastAimDY; m = Math.hypot(dx, dy); }
    if (m < 0.01) { dx = Math.cos(fallbackAngle); dy = Math.sin(fallbackAngle); m = 1; }
    this.state.mouseX = ox + (dx / m) * 200;
    this.state.mouseY = oy + (dy / m) * 200;
  }

  update() {
    this.state.dashPressed = this.dashQueued;
    this.state.driftDown = !!this.state.keys['shift'];
    this.dashQueued = false;
    // Deferred touch release (MENU mode only).
    if (this.touchReleasePending) {
      this.state.mouseDown = false;
      this.touchReleasePending = false;
    } else if (this.touchReleaseArmed) {
      this.touchReleaseArmed = false;
      this.touchReleasePending = true;
    }
  }
}
