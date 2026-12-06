// ============================================================
// SLICE L1.13 — FEEDBACK EVENT BUS
// Gameplay emits; juice / audio / UI listen. Pass 2 subscribes here without
// touching gameplay code: `engine.juiceBus.on('kill', e => ...)`.
// Payload objects are reused per event type (no per-emit allocation).
// ============================================================

export type JuiceEventType =
  | 'fire' | 'hit' | 'crit' | 'deflect' | 'kill'
  | 'devour' | 'dashKill' | 'playerHit';

export interface JuiceEvent {
  type: JuiceEventType;
  x: number;
  y: number;
  /** Aim / travel angle in radians (0 when not meaningful). */
  angle: number;
  /** Damage dealt (0 when not meaningful). */
  dmg: number;
  /** Enemy type string, weapon id, or '' — context for listeners. */
  tag: string;
  /** Enemy radius for size-scaled feedback (0 when not meaningful). */
  size: number;
}

export type JuiceListener = (e: JuiceEvent) => void;

export class JuiceBus {
  private listeners: Record<JuiceEventType, JuiceListener[]> = {
    fire: [], hit: [], crit: [], deflect: [], kill: [], devour: [], dashKill: [], playerHit: [],
  };
  private scratch: Record<JuiceEventType, JuiceEvent>;

  constructor() {
    const mk = (type: JuiceEventType): JuiceEvent => ({ type, x: 0, y: 0, angle: 0, dmg: 0, tag: '', size: 0 });
    this.scratch = {
      fire: mk('fire'), hit: mk('hit'), crit: mk('crit'), deflect: mk('deflect'), kill: mk('kill'),
      devour: mk('devour'), dashKill: mk('dashKill'), playerHit: mk('playerHit'),
    };
  }

  on(type: JuiceEventType, fn: JuiceListener): () => void {
    this.listeners[type].push(fn);
    return () => this.off(type, fn);
  }

  off(type: JuiceEventType, fn: JuiceListener) {
    const arr = this.listeners[type];
    const i = arr.indexOf(fn);
    if (i >= 0) arr.splice(i, 1);
  }

  /** Listeners must copy fields they keep — the payload object is reused. */
  emit(type: JuiceEventType, x: number, y: number, angle = 0, dmg = 0, tag = '', size = 0) {
    const arr = this.listeners[type];
    if (arr.length === 0) return;
    const ev = this.scratch[type];
    ev.x = x; ev.y = y; ev.angle = angle; ev.dmg = dmg; ev.tag = tag; ev.size = size;
    for (let i = 0; i < arr.length; i++) {
      try { arr[i](ev); } catch (err) { console.error('[JuiceBus] listener failed', type, err); }
    }
  }

  clear() {
    (Object.keys(this.listeners) as JuiceEventType[]).forEach(k => { this.listeners[k].length = 0; });
  }
}
