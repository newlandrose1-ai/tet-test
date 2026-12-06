// ============================================================================
// ORDNANCE-INFO  —  Chunk 3 single source of truth for Arsenal help text.
//
// EVERY player-facing explanation for the heavy ordnance and the field gadgets
// lives HERE, in one data file — nothing is hardcoded in the renderer. The
// Arsenal detail panel reads exclusively from these tables. Copy is plain,
// active-voice and written for a first-time player: it always says WHAT the
// item does and HOW to use it (input, when it's available, and its cooldown /
// reuse rule).
//
// If you add a new ordnance (PowerWeaponType) or gadget (GadgetType), add its
// matching entry here — the Record types below will flag any that are missing.
// ============================================================================

import { PowerWeaponType, GadgetType } from './types';

export interface KitInfo {
  /** Plain first-timer sentence: what this does on the battlefield. */
  whatItDoes: string;
  /** The exact input that fires / triggers it. */
  input: string;
  /** When it is available to use (ammo / charge / unlock gate). */
  availability: string;
  /** Reuse rule — a cooldown timer or the reload / charge model. */
  cooldown: string;
}

// ---------------------------------------------------------------------------
// HEAVY ORDNANCE
// All ordnance shares ONE firing rule, so the input / availability / cooldown
// lines are intentionally consistent across entries — only WHAT each one does
// changes. The shared rule is also exposed as ORDNANCE_HOWTO for a header line.
// ---------------------------------------------------------------------------

export const ORDNANCE_HOWTO =
  'Hold FIRE for a beat to launch ordnance — a quick tap fires your shotgun instead.';

const ORD_INPUT =
  'Hold FIRE (right mouse, or the SEC button on touch) for a short beat. A quick tap fires your shotgun instead.';
const ORD_AVAIL =
  'Costs one ordnance charge, so keep at least one loaded. The charge counter stays on-screen at all times.';
const ORD_COOLDOWN =
  'No fixed timer — you fire again as soon as a charge is ready. Charges refill slowly on their own, or fast when you grab CHARGE drops from wrecks.';

export const ORDNANCE_INFO: Record<PowerWeaponType, KitInfo> = {
  [PowerWeaponType.MICRO_WARHEAD]: {
    whatItDoes:
      'Launches one heavy crimson round that detonates on impact and hammers everything around the blast. Your reliable point-blank finisher.',
    input: ORD_INPUT,
    availability: ORD_AVAIL,
    cooldown: ORD_COOLDOWN,
  },
  [PowerWeaponType.FLECHETTE]: {
    whatItDoes:
      'Sprays a wide storm of shards with a concentrated lance down the middle — shreds packs that rush you head-on.',
    input: ORD_INPUT,
    availability: ORD_AVAIL,
    cooldown: ORD_COOLDOWN,
  },
  [PowerWeaponType.CALAMITY]: {
    whatItDoes:
      'Fires a slow radiant sun that swells and erupts into a huge burning nova. Locks down a whole area.',
    input: ORD_INPUT,
    availability: ORD_AVAIL,
    cooldown: ORD_COOLDOWN,
  },
  [PowerWeaponType.AMBER]: {
    whatItDoes:
      'Drops a collapsing singularity that drags enemies and their fire into the void before it crushes them. Apex-tier crowd control.',
    input: ORD_INPUT,
    availability: ORD_AVAIL,
    cooldown: ORD_COOLDOWN,
  },
  [PowerWeaponType.STORM_CORE]: {
    whatItDoes:
      'Plants a storm node that chains lightning between nearby enemies, then bursts an EMP nova. Melts tight crowds.',
    input: ORD_INPUT,
    availability: ORD_AVAIL,
    cooldown: ORD_COOLDOWN,
  },
  [PowerWeaponType.CHAINGUN]: {
    whatItDoes:
      'Unleashes a rotary-fire burst that hoses a tight cone with rapid rounds. Shreds anything caught in the sustained stream.',
    input: ORD_INPUT,
    availability: ORD_AVAIL,
    cooldown: ORD_COOLDOWN,
  },
  [PowerWeaponType.RAILSPIKE]: {
    whatItDoes:
      'Fires an armour-piercing spike that veers and homes toward enemies, punching through lines. Hard to dodge, hard to waste.',
    input: ORD_INPUT,
    availability: ORD_AVAIL,
    cooldown: ORD_COOLDOWN,
  },
};

/** Shared note on switching an ordnance's firing MODE (STANDARD vs ALT). */
export const ORDNANCE_ALT_HINT =
  'Re-click the equipped ordnance to switch its firing mode.';

// ---------------------------------------------------------------------------
// FIELD GADGETS
// Every gadget lives on the SHIFT key; tap or hold differs per gadget, and the
// cooldown line carries each one's real timing.
// ---------------------------------------------------------------------------

export const GADGET_HOWTO =
  'Every gadget lives on the SHIFT key — tap or hold as noted for each one.';

export const GADGET_INFO: Record<GadgetType, KitInfo> = {
  [GadgetType.BULWARK]: {
    whatItDoes:
      'Plants and raises a deflector brace that makes you untouchable while its cell holds. The default survival tool.',
    input: 'Hold SHIFT to raise the brace; release to lower it.',
    availability: 'Ready whenever its charge cell has power.',
    cooldown: 'Drains while raised and recharges once lowered — no fixed timer.',
  },
  [GadgetType.DRIFT]: {
    whatItDoes:
      'Breaks into a handbrake slide, then releases a burst of speed. Turns momentum into both a weapon and a dodge.',
    input: 'Hold SHIFT to drift, then release to boost.',
    availability: 'Always available.',
    cooldown: 'Short recovery between boosts.',
  },
  [GadgetType.SONAR]: {
    whatItDoes:
      'Fires a ping that paints every enemy on the field so you can read threats through the dark.',
    input: 'Tap SHIFT.',
    availability: 'Always available.',
    cooldown: 'About 8 seconds between pings; enemies stay lit for roughly 4.5 seconds.',
  },
  [GadgetType.GRAPPLE]: {
    whatItDoes:
      'Harpoons and yanks your chassis toward where you are aiming — a fast gap-closer or escape.',
    input: 'Aim, then tap SHIFT.',
    availability: 'Always available.',
    cooldown: 'About 5 seconds between lunges.',
  },
  [GadgetType.MAGLOCK]: {
    whatItDoes:
      'Holds a magnetic field that vacuums scrap toward you and shoves incoming enemy fire away.',
    input: 'Hold SHIFT to keep the field up.',
    availability: 'Always available.',
    cooldown: 'Works the whole time you hold it — no fixed timer.',
  },
  [GadgetType.FLASHFRAG]: {
    whatItDoes:
      'Sets off a concussion flash that stuns and reveals every enemy caught in the blast.',
    input: 'Tap SHIFT.',
    availability: 'Always available.',
    cooldown: 'About 7 seconds between flashes; stuns for roughly 2.2 seconds.',
  },
  [GadgetType.SKIFF]: {
    whatItDoes:
      'Deploys a bullet-hose drone that hovers and sprays sustained suppressive fire at the nearest enemy. Low damage, high annoyance.',
    input: 'Tap SHIFT to deploy at your position.',
    availability: 'Always available.',
    cooldown: 'About 12 seconds between deployments; the skiff lasts roughly 8 seconds.',
  },
  [GadgetType.WIRE_TRACK]: {
    whatItDoes:
      'Drops a trap behind you that roots any enemy that walks into it, freezing them in their tracks and granting you a brief speed buff.',
    input: 'Tap SHIFT to drop the trap behind you.',
    availability: 'Always available.',
    cooldown: 'About 10 seconds between traps; the root lasts roughly 2 seconds.',
  },
};
