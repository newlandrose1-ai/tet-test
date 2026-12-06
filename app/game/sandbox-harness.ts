// =====================================================
// TANK EAT TANK — Phase 2 Sandbox Test Harness
// -----------------------------------------------------
// window.TET_SANDBOX — a zero-weight, console-only telemetry rig for
// feeling the vibe of the three Rig Identities and the Stronghold/Boss
// loop. It logs every completed run into a 12-belt matrix:
//    3 runs per Rig (BLUE / YELLOW / RED) = 9  +  3 Stronghold belts = 12.
// No external deps, no network, no DOM — it prints to the console and
// holds the belts in memory. Drop-in and disposable, exactly the way
// the Sandbox phase wants it.
// =====================================================

export type RigTag = 'BLUE' | 'YELLOW' | 'RED' | 'BLACK' | 'PACKHUNTER' | 'BEHEMOTH' | 'UNSET';
export type BeltKind = 'RIG' | 'STRONGHOLD';

export interface BeltRecord {
  n: number;               // 1-based run index
  rig: RigTag;             // active rig at run start
  belt: BeltKind;          // which belt this run was logged under
  outcome: 'win' | 'death';
  score: number;
  kills: number;
  maxChain: number;
  wavesCleared: number;
  strongholdClears: number;
  timeSurvived: number;    // seconds
  doctrine: string | null;
  gadget: string;
  ordnance: string;
  at: string;              // ISO timestamp
}

export interface RunTelemetry {
  outcome: 'win' | 'death';
  score: number;
  kills: number;
  maxChain: number;
  wavesCleared: number;
  strongholdClears: number;
  timeSurvived: number;
  doctrine: string | null;
  gadget: string;
  ordnance: string;
}

interface HarnessHooks {
  /** Push a rig selection back into the live game profile. */
  onSetRig: (rig: RigTag) => void;
  /** Report the rig currently equipped in the live profile. */
  getRig: () => RigTag;
  /** Force the live ordnance loadout (e.g. 'AMBER'). Returns the resolved name. */
  onSetOrd: (name: string) => string;
  /** Top up ordnance ammo on the live run. Returns the new ammo count. */
  onGiveAmmo: (n: number) => number;
  /** Launch the boss mission immediately. Returns the boss name. */
  onSpawnBoss: () => string;
  /** Launch THE BASTION stronghold boss mission immediately. Returns the boss name. */
  onSpawnBastion: () => string;
  /** Launch THE TRIAD gank-squad boss mission immediately. Returns the boss name. */
  onSpawnTriad: () => string;
  /** Fill the Boss Meter so the boss node unlocks on the deploy map. */
  onUnlockBoss: () => boolean;
  /** Fire a killstreak callout at the given streak count (test hook). */
  onStreak: (count: number) => string;
  /** Force the adaptive music director to a fixed heat, or null to release it. */
  onMusicHeat: (heat: number | null) => string;
  /** BULWARK test hook: clear every rig cooldown and set super charge 0..1. */
  onBulwark: (charge: number) => string;
  onHellforge: (charge: number) => string;
  onArclight: (charge: number) => string;
}

export interface SandboxHarness {
  runs: BeltRecord[];
  belt: BeltKind;
  setRig: (rig: RigTag) => RigTag;
  setBelt: (belt: BeltKind) => BeltKind;
  setOrd: (name: string) => string;
  ammo: (n?: number) => number;
  spawnBoss: () => string;
  bastion: () => string;
  triad: () => string;
  unlockBoss: () => boolean;
  streak: (count?: number) => string;
  heat: (h?: number | null) => string;
  bulwark: (charge?: number) => string;
  hellforge: (charge?: number) => string;
  arclight: (charge?: number) => string;
  log: (t: RunTelemetry) => BeltRecord;
  report: () => BeltRecord[];
  matrix: () => void;
  reset: () => void;
  help: () => void;
}

const RIG_TARGET = 3;         // 3 runs per rig
const STRONGHOLD_TARGET = 3;  // 3 stronghold belts

const c = {
  head: 'color:#FFB703;font-weight:700;',
  blue: 'color:#33A0FF;font-weight:700;',
  yellow: 'color:#FFD23F;font-weight:700;',
  red: 'color:#FF5A5A;font-weight:700;',
  dim: 'color:#8a8f98;',
  ok: 'color:#7ED957;font-weight:700;',
};

function rigStyle(rig: RigTag): string {
  return rig === 'BLUE' ? c.blue : rig === 'YELLOW' ? c.yellow : rig === 'RED' ? c.red : rig === 'PACKHUNTER' ? 'color:#FF6A00;font-weight:bold' : rig === 'BEHEMOTH' ? 'color:#F0A020;font-weight:bold' : c.dim;
}

/**
 * Install the sandbox harness onto window.TET_SANDBOX and return the API.
 * Safe to call once at engine boot; no-op-safe if window is absent (SSR).
 */
export function installSandboxHarness(hooks: HarnessHooks): SandboxHarness | null {
  if (typeof window === 'undefined') return null;

  const existing = (window as any).TET_SANDBOX as SandboxHarness | undefined;
  if (existing) {
    // Re-installing (hot reload / new engine instance): keep the collected
    // belts, just refresh the live hooks by rebuilding the closure below.
  }

  const runs: BeltRecord[] = existing?.runs ?? [];
  let belt: BeltKind = existing?.belt ?? 'RIG';

  const api: SandboxHarness = {
    runs,
    get belt() { return belt; },
    set belt(v: BeltKind) { belt = v; },

    setRig(rig: RigTag) {
      hooks.onSetRig(rig);
      // eslint-disable-next-line no-console
      console.log('%c[TET] Rig armed -> %c' + rig, c.head, rigStyle(rig));
      return rig;
    },

    setBelt(b: BeltKind) {
      belt = b;
      // eslint-disable-next-line no-console
      console.log('%c[TET] Belt -> %c' + b, c.head, c.ok);
      return b;
    },

    setOrd(name: string) {
      const resolved = hooks.onSetOrd(name);
      // eslint-disable-next-line no-console
      console.log('%c[TET] Ordnance armed -> %c' + resolved, c.head, c.ok);
      return resolved;
    },

    ammo(n: number = 3) {
      const now = hooks.onGiveAmmo(n);
      // eslint-disable-next-line no-console
      console.log('%c[TET] Ordnance ammo -> %c' + now, c.head, c.ok);
      return now;
    },

    streak(count: number = 10) {
      const label = hooks.onStreak(count);
      // eslint-disable-next-line no-console
      console.log('%c[TET] Streak -> %c' + count + ' (' + label + ')', c.head, c.ok);
      return label;
    },

    heat(h: number | null = null) {
      const msg = hooks.onMusicHeat(h);
      // eslint-disable-next-line no-console
      console.log('%c[TET] Music heat -> %c' + msg, c.head, c.ok);
      return msg;
    },

    spawnBoss() {
      const name = hooks.onSpawnBoss();
      // eslint-disable-next-line no-console
      console.log('%c[TET] BOSS DEPLOYED -> %c' + name, c.head, c.red);
      return name;
    },

    bastion() {
      const name = hooks.onSpawnBastion();
      // eslint-disable-next-line no-console
      console.log('%c[TET] STRONGHOLD ENGAGED -> %c' + name, c.head, c.red);
      return name;
    },

    triad() {
      const name = hooks.onSpawnTriad();
      // eslint-disable-next-line no-console
      console.log('%c[TET] GANK SQUAD DEPLOYED -> %c' + name, c.head, c.red);
      return name;
    },

    unlockBoss() {
      const ok = hooks.onUnlockBoss();
      // eslint-disable-next-line no-console
      console.log('%c[TET] Boss Meter filled — boss node unlocked on deploy map', c.head, c.ok);
      return ok;
    },

    log(t: RunTelemetry) {
      const rec: BeltRecord = {
        n: runs.length + 1,
        rig: hooks.getRig(),
        belt,
        outcome: t.outcome,
        score: t.score,
        kills: t.kills,
        maxChain: t.maxChain,
        wavesCleared: t.wavesCleared,
        strongholdClears: t.strongholdClears,
        timeSurvived: Math.round(t.timeSurvived * 10) / 10,
        doctrine: t.doctrine,
        gadget: t.gadget,
        ordnance: t.ordnance,
        at: new Date().toISOString(),
      };
      runs.push(rec);
      const tag = rec.belt === 'STRONGHOLD' ? 'STRONGHOLD' : rec.rig;
      // eslint-disable-next-line no-console
      console.log(
        `%c[TET] Belt #${rec.n} logged %c${tag} %c${rec.outcome.toUpperCase()} ` +
        `%cscore ${rec.score} · kills ${rec.kills} · chain x${rec.maxChain} · ${rec.timeSurvived}s`,
        c.head, rigStyle(rec.rig), rec.outcome === 'win' ? c.ok : c.red, c.dim,
      );
      return rec;
    },

    report() {
      // eslint-disable-next-line no-console
      console.log('%c█ TANK EAT TANK — Sandbox Belt Report', c.head);
      if (runs.length) {
        // console.table gives a clean, sortable grid with zero weight.
        // eslint-disable-next-line no-console
        console.table(runs.map(r => ({
          '#': r.n, rig: r.rig, belt: r.belt, outcome: r.outcome,
          score: r.score, kills: r.kills, chain: r.maxChain,
          waves: r.wavesCleared, holds: r.strongholdClears, secs: r.timeSurvived,
          doctrine: r.doctrine ?? '—', gadget: r.gadget, ordnance: r.ordnance,
        })));
      } else {
        // eslint-disable-next-line no-console
        console.log('%c  (no belts logged yet — play a run)', c.dim);
      }
      return runs.slice();
    },

    matrix() {
      const count = (pred: (r: BeltRecord) => boolean) => runs.filter(pred).length;
      const bar = (have: number, want: number) =>
        '■'.repeat(Math.min(have, want)) + '□'.repeat(Math.max(0, want - have)) +
        (have > want ? ` (+${have - want})` : '');
      const line = (label: string, style: string, have: number, want: number) => {
        // eslint-disable-next-line no-console
        console.log(`%c${label.padEnd(12)} %c${bar(have, want)}  %c${have}/${want}`,
          style, have >= want ? c.ok : c.dim, c.dim);
      };
      // eslint-disable-next-line no-console
      console.log('%c█ 12-BELT MATRIX', c.head);
      line('BLUE rig', c.blue, count(r => r.belt === 'RIG' && r.rig === 'BLUE'), RIG_TARGET);
      line('YELLOW rig', c.yellow, count(r => r.belt === 'RIG' && r.rig === 'YELLOW'), RIG_TARGET);
      line('RED rig', c.red, count(r => r.belt === 'RIG' && r.rig === 'RED'), RIG_TARGET);
      line('STRONGHOLD', c.ok, count(r => r.belt === 'STRONGHOLD'), STRONGHOLD_TARGET);
      const total = runs.length;
      const target = RIG_TARGET * 3 + STRONGHOLD_TARGET;
      // eslint-disable-next-line no-console
      console.log(`%cTOTAL        %c${total}/${target} belts`, c.head, total >= target ? c.ok : c.dim);
    },

    reset() {
      runs.length = 0;
      belt = 'RIG';
      // eslint-disable-next-line no-console
      console.log('%c[TET] Belts cleared. Fresh sandbox.', c.head);
    },

    bulwark(charge?: number) {
      const v = Math.max(0, Math.min(1, charge === undefined ? 1 : charge));
      const res = hooks.onBulwark(v);
      // eslint-disable-next-line no-console
      console.log('%c[TET] BULWARK -> %c' + res, c.head, c.blue);
      return res;
    },

    hellforge(charge?: number) {
      const v = Math.max(0, Math.min(1, charge === undefined ? 1 : charge));
      const res = hooks.onHellforge(v);
      // eslint-disable-next-line no-console
      console.log('%c[TET] HELLFORGE -> %c' + res, c.head, c.dim);
      return res;
    },

    arclight(charge?: number) {
      const v = Math.max(0, Math.min(1, charge === undefined ? 1 : charge));
      const res = hooks.onArclight(v);
      // eslint-disable-next-line no-console
      console.log('%c[TET] ARCLIGHT -> %c' + res, c.head, c.dim);
      return res;
    },

    help() {
      // eslint-disable-next-line no-console
      console.log(
        '%cTANK EAT TANK — Sandbox Harness\n' +
        '%cTET_SANDBOX.setRig("BLUE"|"YELLOW"|"RED")  arm a rig (YELLOW = EMP grenade on Q)\n' +
        'TET_SANDBOX.setBelt("RIG"|"STRONGHOLD")     tag which belt runs count toward\n' +
        'TET_SANDBOX.setOrd("AMBER"|"CALAMITY"|...)   force the live ordnance (all unlocked)\n' +
        'TET_SANDBOX.ammo(3)                          top up ordnance ammo mid-run\n' +
        'TET_SANDBOX.spawnBoss()                      launch INTERCEPTOR PRIME boss now\n' +
        'TET_SANDBOX.bastion()                        launch THE BASTION stronghold boss now\n' +
        'TET_SANDBOX.triad()                          launch THE TRIAD gank squad now\n' +
        'TET_SANDBOX.unlockBoss()                     fill Boss Meter (unlock boss node)\n' +
        'TET_SANDBOX.streak(16)                       fire a killstreak callout at N kills\n' +
        'TET_SANDBOX.heat(0.9)                        lock adaptive music heat 0..1 (null=auto)\n' +
        'TET_SANDBOX.bulwark(1)                       BLUE rig: clear all cooldowns, set shred charge 0..1\n' +
        'TET_SANDBOX.hellforge(1)                     RED rig: clear F/C cooldowns + heat, set volley charge\n' +
        'TET_SANDBOX.arclight(1)                      YELLOW rig: clear F/C cooldowns, set uplink charge\n' +
        'TET_SANDBOX.matrix()                         12-belt completion grid\n' +
        'TET_SANDBOX.report()                         full belt table\n' +
        'TET_SANDBOX.reset()                          clear all belts',
        c.head, c.dim,
      );
    },
  };

  (window as any).TET_SANDBOX = api;
  // eslint-disable-next-line no-console
  console.log('%c█ TET_SANDBOX online — type TET_SANDBOX.help()', c.head);
  return api;
}
