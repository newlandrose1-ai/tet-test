// =====================================================
// HELLSHOCK - Core Types
// All game entity types, state interfaces, enums
// =====================================================

export interface Vec2 {
  x: number;
  y: number;
}

export enum DifficultyLevel {
  NORMAL = 'NORMAL',
  HARD = 'HARD',
  HELL = 'HELL',
}

export enum GameState {
  BOOT = 'BOOT',
  INTRO = 'INTRO',
  TAKE_A_BITE = 'TAKE_A_BITE',
  PROFILE = 'PROFILE',
  BITE_SELECT = 'BITE_SELECT',
  MENU = 'MENU',
  RIG_SELECT = 'RIG_SELECT',
  SKILLS = 'SKILLS',
  SETTINGS = 'SETTINGS',
  TOPOGRAPHY = 'TOPOGRAPHY',
  HANGAR_DOOR = 'HANGAR_DOOR',
  BEDROOM = 'BEDROOM',
  CAMPAIGN = 'CAMPAIGN',
  FORGE = 'FORGE',
  MAP = 'MAP',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  WAVE_INTRO = 'WAVE_INTRO',
  WAVE_CLEAR = 'WAVE_CLEAR',
  SPOILS = 'SPOILS',
  THRONE_RECLAIMED = 'THRONE_RECLAIMED',
  DEAD = 'DEAD',
  GAME_OVER = 'GAME_OVER',
}

// ========================
// NODE MAP
// ========================

export enum NodeType {
  COMBAT = 'COMBAT',
  ELITE = 'ELITE',
  BREACH = 'BREACH',
  REST = 'REST',
  BOSS = 'BOSS',
}

export interface MapNode {
  id: number;
  layer: number;
  index: number;
  type: NodeType;
  label: string;
  subtitle: string;
  enemies: WaveEnemy[];
  difficultyMult: number;
  bonusScore: number;
  healReward: number;  // HP healed on clearing this node
  ammoReward: number;  // Hellstorm ammo granted
  connections: number[];  // IDs of nodes in the NEXT layer this connects to
  completed: boolean;
}

export interface NodeMapState {
  nodes: MapNode[];
  currentLayer: number;
  totalLayers: number;
  selectedNodeId: number | null;
  hoveredNodeId: number | null;
  pathTaken: number[];  // ordered list of completed node IDs
  runComplete: boolean;
}

export enum WeaponType {
  MALICE = 'MALICE',
  HELLSTORM = 'HELLSTORM',
}

// ===== Streamlined nav — DEPLOY / TOPOGRAPHY scan =====
// A sparse green topographic grid the player scans to surface a randomized
// mission signal. Find signal -> reveal mission -> deploy.

// Mission archetypes — each drives a distinct wave composition & feel.
export enum MissionType {
  SORTIE  = 'SORTIE',   // balanced combat, 3 waves
  HUNT    = 'HUNT',     // elite-heavy, 2 dense waves
  SWARM   = 'SWARM',    // chaff flood, 3 waves of high-count fodder/wraith
  SIEGE   = 'SIEGE',    // artillery/brute pressure, 3 escalating waves
}

export interface TopoSignal {
  x: number;        // normalized 0-1 position within the scan grid
  y: number;        // normalized 0-1 position within the scan grid
  revealed: boolean;
  name: string;     // mission callsign
  teeth?: number;   // TEETH difficulty x1..x4 (deploy missions + apex nodes)
  tag?: string;     // mode tag for special nodes (LIVE / ONSLAUGHT / SEALED / CATACLYSM)
  sector: string;   // grid coordinate label (e.g. 'K-7')
  missionType?: MissionType; // archetype that shapes wave composition
  isBoss?: boolean; // true = the persistent, replayable boss node
  bossType?: BossId; // which boss this node spawns (defaults to 'BASTION' if omitted)
  isSkirmish?: boolean; // true = the persistent open-front skirmish node (its own zone + colour)
  isExpansionBoss?: boolean; // true = the MOLOCH expansion-boss node (locked-but-visible until the SEAL breaks)
  isOnslaught?: boolean; // true = THE PIT: ONSLAUGHT expansion mode node
}

export interface TopographyState {
  timer: number;          // screen clock (entrance + grid animation)
  scanX: number;          // scanner reticle X, normalized 0-1
  scanY: number;          // scanner reticle Y, normalized 0-1
  scanning: boolean;      // hold-to-scan active this frame
  scanCharge: number;     // 0-1 charge while holding over an unrevealed signal
  signals: TopoSignal[];
  lockedSignal: TopoSignal | null; // the revealed signal ready to deploy
  hover: number;          // -1 none, 0 = DEPLOY button, 99 = BACK
  initialized: boolean;
}

// ===== Phase 33 — POWER WEAPONS / HEAVY ORDNANCE =====
// A third weapon tier above MALICE + HELLSTORM. Limited uses, rare ammo,
// slow default regen, devastating impact. Fired independently (RMB / Ctrl),
// NOT part of the MALICE<->HELLSTORM swap. Phase 33A implements MICRO_WARHEAD;
// the other slots are reserved for upcoming variants.
export enum PowerWeaponType {
  MICRO_WARHEAD = 'MICRO_WARHEAD', // heavy red projectile, devastating AOE
  FLECHETTE = 'FLECHETTE',         // wide shard spray + concentrated core lance
  CALAMITY = 'CALAMITY',           // slow sun -> enormous radiant burning nova
  CHAINGUN = 'CHAINGUN',           // sustained rotary fire — bullet hose ordnance
  RAILSPIKE = 'RAILSPIKE',         // homing armour-piercing spike that veers toward enemies
  AMBER = 'AMBER',                 // collapsing black-hole singularity (LIVE)
  STORM_CORE = 'STORM_CORE',       // anchored storm node — chaining lightning + EMP
}

/** Per-ordnance firing MODIFIER — each heavy ordnance carries a STANDARD default
 *  and one ALT variant that re-shapes its payload (fan/lance/airburst/implosion/
 *  overload). Chosen in the Arsenal by re-clicking the already-equipped ordnance
 *  card; persisted per ordnance type. */
export type OrdnanceModifier = 'STANDARD' | 'ALT';

/** Selectable field gadget bound to the SHIFT key. Exactly one is equipped at a
 *  time. DRIFT is opt-in (no longer forced on); BULWARK is the default brace. */
export enum GadgetType {
  BULWARK = 'BULWARK',     // hold SHIFT — plant + raise a deflector brace (invulnerable while charge lasts)
  DRIFT = 'DRIFT',         // hold SHIFT — handbrake drift + release boost (legacy movement tech)
  SONAR = 'SONAR',         // tap SHIFT — expanding ping that reveals every enemy on the field for a window
  GRAPPLE = 'GRAPPLE',     // tap SHIFT — harpoon lunge that yanks the chassis toward the aim point (gap-closer)
  MAGLOCK = 'MAGLOCK',     // hold SHIFT — magnetic field: vacuums scrap in + shoves enemy fire away
  FLASHFRAG = 'FLASHFRAG', // tap SHIFT — concussion flash that stuns + reveals everything in a radius
  SKIFF = 'SKIFF',         // deployable bullet-hose drone — low damage, sustained suppressive fire
  WIRE_TRACK = 'WIRE_TRACK', // deployed behind — stops attackers in their tracks + provides a small buff
}

export enum EnemyType {
  FODDER = 'FODDER',
  ARTILLERY = 'ARTILLERY',
  BRUTE = 'BRUTE',
  WRAITH = 'WRAITH',
  STINGER = 'STINGER',         // fast, fragile swarm-rusher — variety fodder that closes distance in packs
  INFILTRATOR = 'INFILTRATOR', // Sprint B — late-game duelist AI
  JENNIFER = 'JENNIFER',       // Phase 26 — roaming apex boss
  BASTION = 'BASTION',         // Stronghold boss — octagonal fortress, 3 phases
  // THE TRIAD — Gank Squad boss encounter (3 coordinated members, shared victory)
  VANGUARD = 'VANGUARD',       // 3500 HP — frontal shield bruiser (50% DR from the front arc)
  STALKER = 'STALKER',         // 2000 HP — cloak + high-speed dash ambusher
  WEAVER = 'WEAVER',           // 1500 HP — orbit-drone support that repairs the squad
  UMBRA = 'UMBRA',             // final boss — predator-mask: head-detach → bullet-hell → chomp
  UMBRA_HEAD = 'UMBRA_HEAD',   // Umbra's detached head (orbits + buffs the chassis; destructible)
  // ===== SECOND COURSE — SC-4 major enemies (rare, mini-boss tier) =====
  FIRESTARTER = 'FIRESTARTER', // heavy tank (x6 HP) — wide front flame-thrower cone
  ARES = 'ARES',               // player-size duelist — advanced movement, dodging, gadget use
  VORTEX = 'VORTEX',           // rapid precise cannon + deployable front shield
  IGNI = 'IGNI',               // large shotgunner — wide pellet spread
  // ===== SECOND COURSE — SC-5 new enemies =====
  SASQUATCH = 'SASQUATCH',     // huge slow mini-boss — persistent pressure for the whole match
  APHID = 'APHID',             // pack swarmers — one alive can respawn the rest
  // ===== SECOND COURSE — SC-6 expansion boss =====
  DARK_MATTER = 'DARK_MATTER', // Dark Matter fuel tank — elite duelist, packs of three, death tears a Void Well
  MOLOCH = 'MOLOCH',           // THE FOURFOLD MAW — colossal furnace-idol; cycles 4 kit-themed phases
}

// ===== THE TRIAD — Gank Squad boss =====
export enum TriadRole {
  VANGUARD = 'VANGUARD',
  STALKER = 'STALKER',
  WEAVER = 'WEAVER',
}

/** A single orbit drone maintained by the WEAVER (visual + light flavour). */
export interface TriadDrone {
  angle: number;   // current orbit angle (radians)
  dist: number;    // orbit radius from the weaver
  bob: number;     // bob phase for subtle vertical wobble
}

export interface TriadState {
  role: TriadRole;
  decisionTimer: number;
  orbitAngle: number | null; // assigned from spawn position on first update
  aggroStacks: number;       // 0 = intact squad, 1 = two alive, 2 = last member
  aggroGlow: number;         // smoothed subtle red-orange survivor aura, 0..1
  // STALKER — cloak + dash
  cloaked: boolean;       // true while hidden (low alpha, harder to read)
  cloakAlpha: number;     // 0..1 render alpha, eased toward target
  cloakTimer: number;     // time left in current cloak/uncloak phase
  dashCd: number;         // time until next dash strike
  dashTelegraph: number;  // >0 = winding up a dash (brief tell)
  dashActive: number;     // >0 = mid-dash
  dashRecovery: number;   // >0 = exposed recovery after a dash
  dashDirX: number;
  dashDirY: number;
  // WEAVER — drones + repair
  drones: TriadDrone[];
  repairCd: number;       // time until next squad repair pulse
  repairPulse: number;    // >0 = repair VFX active (seconds)
  // VANGUARD — slow-turn frontal shield (handled via enemy.angle + arc test)
  shieldFlash: number;    // >0 = frontal shield just absorbed a hit (VFX)
}

// ===== THE BASTION — Stronghold boss =====
export enum BastionPhase {
  ARTILLERY = 'ARTILLERY', // 100-70%: stationary, cannon + suppression turrets
  ASSAULT = 'ASSAULT',     // 70-30%: mobile, charge ram + drone deploy
  MELTDOWN = 'MELTDOWN',   // 30-0%: erratic, no-marker artillery, oil trail, exposed core
}

export interface BastionState {
  phase: BastionPhase;
  phaseTransitioning: boolean;   // true during a brief phase-transition lockout (roar/armour retract)
  transitionTimer: number;       // counts down the transition cinematic
  // Main cannon
  cannonCd: number;              // time until next cannon volley
  cannonCharge: number;          // >0 = charging (counts down to fire)
  cannonChargeMax: number;       // full charge duration for this shot (phase-dependent)
  cannonMarkerShown: boolean;    // ground marker has appeared for the current charge
  aoeX: number; aoeY: number;    // locked impact point of the charging shell
  aoeRadius: number;
  barrageLeft: number;           // remaining shots in a multi-shot barrage (phase 3)
  barrageTimer: number;          // spacing between barrage shots
  // Suppression turrets
  suppressCd: number;
  // Charge ram (phase 2/3)
  ramCd: number;
  ramWindup: number;             // >0 = telegraphing the ram (counts down to launch)
  ramActive: number;             // >0 = mid-dash
  ramRecovery: number;           // >0 = exposed punish window after the dash
  ramDirX: number; ramDirY: number;
  exposed: boolean;              // true during ram recovery — tracks/back take 2x
  // Drone deploy (phase 2/3)
  droneCd: number;
  // Oil trail (phase 3)
  oilCd: number;
  // Close-range air-aura attack (shared across phases)
  airAuraCooldown: number;
  airAuraTelegraph: number;
  airAuraActive: number;
  airAuraHitPlayer: boolean;
  // Cosmetic
  coreGlow: number;              // 0-1 animated core heat (rises with phase)
  bodyAngle: number;             // slow fortress rotation
  roarFlash: number;             // brief white flash on phase transition
  spawnTime: number;             // gameTime at spawn (for Fortress Buster sub-3:00 title)
}

export interface OilPuddle {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  igniteAnim: number;   // 0->1 spread-in animation
  /** Sarge's orange ground-fire zones; boss oil leaves these fields unset. */
  ownerRig?: 'SARGE';
  damagePerTick?: number;
  tickSec?: number;
  tickTimer?: number;
}

// ===== UMBRA — final boss (predator-mask, 5-phase) =====
// ===== BOSS HIERARCHY (Bastion → Triad → Umbra) =====
/** The three main bosses in unlock-chain order. INTERCEPTOR is a separate
 *  tutorial boss and not part of the hierarchy gating. */
export type BossId = 'BASTION' | 'TRIAD' | 'UMBRA';
export const BOSS_UNLOCK_ORDER: BossId[] = ['BASTION', 'TRIAD', 'UMBRA'];

/** Persistent per-boss progress tracked on PlayerProfile. */
export interface BossProgress {
  /** Gates hierarchy — once true, never resets. */
  everDefeated: Partial<Record<BossId, boolean>>;
  /** Resets on Meter reset — gates the per-cycle farm loop. */
  clearedThisCycle: Partial<Record<BossId, boolean>>;
  /** Lifetime defeats per boss — drives Sigil tiers (2nd kill = T2, 3rd = T3). */
  killCount?: Partial<Record<BossId, number>>;
}

// ===== BOSS SIGILS — powerful artifacts dropped by the 3 bosses =====
// Distinct from the metric-grind SigilDef system below. Each boss drops one
// artifact; a 2nd lifetime kill upgrades it (T2), and a 3rd unlocks T3.
export type BossSigilId = 'RESOLVE' | 'INTEGRITY' | 'CONVICTION';

/** Which boss drops which sigil (BASTION→RESOLVE, TRIAD→INTEGRITY, UMBRA→CONVICTION). */
export const SIGIL_SOURCE: Record<BossSigilId, BossId> = {
  RESOLVE: 'BASTION',
  INTEGRITY: 'TRIAD',
  CONVICTION: 'UMBRA',
};

export interface BossSigilDef {
  id: BossSigilId;
  name: string;
  source: BossId;
  icon: string;
  color: string;
  /** One line per tier (T1/T2/T3) describing the effect at that tier. */
  tierDesc: [string, string, string];
}

/** Sigil tier a player currently owns: 0 = locked, 1..3 = unlocked tier. */
export function sigilTier(id: BossSigilId, prog: BossProgress): number {
  const src = SIGIL_SOURCE[id];
  const kills = prog.killCount?.[src] ?? 0;
  if (kills >= 3) return 3;
  if (kills >= 2) return 2;
  // Menu rework: every sigil is available from the start at T1; boss kills still raise the tier.
  return 1;
}

// ===== CANNON TUNING — 3 tiers altering arc / velocity / impact =====
/** Cannon tuning profile. Each field 0..1 slider position; higher tiers
 *  (unlocked with warbonds) raise the ceiling of what a slider can reach. */
export interface CannonTuning {
  /** Unlocked tuning tier: 1 (base), 2, or 3. Higher tiers widen slider range. */
  tier: number;
  /** 0..1 — projectile arc / spread curve (0 = flat/straight, 1 = high arc). */
  arc: number;
  /** 0..1 — projectile velocity (0 = slow/heavy, 1 = fast/flat). */
  velocity: number;
  /** 0..1 — impact force / damage weighting (0 = light, 1 = heavy). */
  impact: number;
  /** Chosen attachment id from the basic attachment set (or null). */
  attachment: string | null;
}

/** Shotgun ammo variants — no slider, unlocked with warbonds. */
export type ShotgunAmmoId = 'STANDARD' | 'BUCK' | 'SLUG' | 'AP' | 'INCENDIARY';

export interface ShotgunAmmoDef {
  id: ShotgunAmmoId;
  name: string;
  desc: string;
  warbondCost: number;
}

/** Basic cannon attachment set. */
export interface CannonAttachmentDef {
  id: string;
  name: string;
  desc: string;
  warbondCost: number;
}

/** Single source of truth: can the given boss be initiated?
 *  First boss in the chain always returns true; subsequent bosses require
 *  the previous boss to have been defeated at least once (everDefeated). */
export function canInitiateBoss(bossId: BossId, progress: BossProgress): boolean {
  const idx = BOSS_UNLOCK_ORDER.indexOf(bossId);
  if (idx <= 0) return true; // first boss (or unknown) always available
  const prereq = BOSS_UNLOCK_ORDER[idx - 1];
  return progress.everDefeated[prereq] === true;
}

export enum UmbraPhase {
  DASH_DUEL = 'DASH_DUEL',           // Phase 1: armored chassis, head seated, momentum+fire duel
  HEAD_DETACHED = 'HEAD_DETACHED',   // Phase 1b: head orbits + buffs chassis, must be destroyed
  CHASSIS_REVEAL = 'CHASSIS_REVEAL', // brief cinematic: chassis explodes, alien revealed
  BULLET_HELL = 'BULLET_HELL',       // Phase 2: alternating strafe / damage-window waves
  CHOMP_READY = 'CHOMP_READY',       // glowing, waiting for the player to dash into the maw
  DEFEATED = 'DEFEATED',             // chomp death sequence playing
}

export enum UmbraWaveType {
  STRAFE = 'STRAFE',                 // pure pressure — alien is NOT vulnerable
  DAMAGE_WINDOW = 'DAMAGE_WINDOW',   // alien is vulnerable; completing it counts toward the glow
}

/** Runtime state for the UMBRA boss (kept off the base Enemy fields). Drives the
 *  whole encounter from a single Enemy entity, mirroring the Bastion pattern. */
export interface UmbraState {
  phase: UmbraPhase;
  // cinematic lockout (chassis reveal explode beat)
  revealTimer: number;               // >0 = mid chassis-explode cutscene
  teleportCooldown: number;           // time until the next reposition
  teleportTelegraph: number;          // >0 = destination marker before a safe teleport
  teleportFlash: number;              // brief emergence flash after teleporting
  teleportTargetX: number;
  teleportTargetY: number;
  teleportCount: number;               // alternates the destination around the player
  // ---- Phase 1 chassis ----
  fireCd: number;                    // chassis cannon cadence
  bodyAngle: number;                 // slow menacing hull rotation (cosmetic)
  seamGlow: number;                  // 0..1 sulfur-yellow seam bleed (rises with phase)
  // head-buff multipliers applied to the chassis
  fireRateMult: number;              // 1..UMBRA_BUFF_FIRE_MAX
  resistMult: number;                // 1..UMBRA_BUFF_RESIST_MAX
  headBuffActive: boolean;           // true while the detached head is alive and buffing
  // ---- Phase 1b head ----
  headId: number | null;             // entity id of the detached head, if any
  headSpawned: boolean;              // guard so the head is spawned exactly once
  orbitAngle: number;                // head orbit angle (rad)
  orbitCenterX: number;              // lerp-damped anchor (fixes hard-snap jitter)
  orbitCenterY: number;
  buffTimer: number;                 // counts up to UMBRA_HEAD_BUFF_INTERVAL
  // ---- Phase 2 bullet hell ----
  waveType: UmbraWaveType;
  waveTimer: number;                 // time left in the current wave
  burstTimer: number;                // spacing between radial bursts
  spinPhase: number;                 // rotates burst origin angle for readable spirals
  patternTimer: number;               // time until the next aimed pattern tell
  patternTelegraph: number;           // >0 = fan/lane pattern warning
  patternIndex: number;               // alternates broad fan and separated firing lanes
  patternAngle: number;               // locked direction for the warned pattern
  completedDamagePhases: number;     // damage windows survived so far
  vulnerable: boolean;               // true only during a DAMAGE_WINDOW wave
  // ---- Phase 3 chomp ----
  chompTimer: number;                // counts up to UMBRA_CHOMP_TIMEOUT
  jawOpen: number;                   // 0..1 animated maw opening
  // cosmetic
  hitFlash: number;                  // brief white flash on taking damage
}

/** MOLOCH — THE FOURFOLD MAW (SC-6 expansion boss). One Enemy entity cycling 4
 *  HP-threshold phases, each themed on one of the SC-4 majors' kits. Kept compact:
 *  a single controller with a few per-phase timers rather than the full Bastion/
 *  Umbra state machines. */
export type MolochPhase = 1 | 2 | 3 | 4;
export interface MolochState {
  phase: MolochPhase;                // 1=PYRE 2=WAR 3=STORM 4=EMBER
  phaseTransition: number;           // >0 = mid phase-shift lockout (invulnerable, roar beat)
  bodyAngle: number;                 // slow idol rotation (cosmetic + drives cone/spoke origins)
  coreGlow: number;                  // 0..1 furnace-core bleed, rises with phase
  hitFlash: number;                  // brief white flash on damage
  atkTimer: number;                  // primary attack cadence
  atkTimer2: number;                 // secondary attack cadence
  novaTimer: number;                 // radial nova / meteor-rain cadence
  spin: number;                      // rotating burst origin for readable spirals
  chargeTimer: number;               // WAR-phase ram wind-up / recovery
  charging: boolean;                 // WAR-phase ram in progress
  chargeVX: number;
  chargeVY: number;
  addTimer: number;                  // WAR-phase add-summon cadence
  telegraph: number;                 // 0..1 attack telegraph bloom (cones / ram / meteors)
  telegraphAngle: number;            // aimed telegraph direction
}

// =====================================================
// BLUE RIG — BULWARK
// Dash + defense + crowd control. The Rail-Sword pulls enemies along its flight,
// holds them around its planted point, then detonates when Bulwark dashes.
// =====================================================

/** Live Rail-Sword "CROWBAR" projectile / embed. Only one exists at a time. */
export interface RailSword {
  active: boolean;
  x: number; y: number;
  vx: number; vy: number;
  angle: number;            // flight/embed orientation (visual)
  spin: number;             // in-flight tumble accumulator
  travelled: number;        // px flown (against RAIL_SWORD_RANGE)
  embedded: boolean;        // has it stuck yet?
  pullRadius: number;       // flight path capture radius
  tetherRadius: number;     // planted tether footprint
  pathHitIds: number[];     // enemies damaged once by this throw
  tetheredIds: number[];    // unique enemy ids caught by this throw (caps at RAIL_SWORD_MAX_TETHERS)
  tetherOffsets: Array<{ id: number; x: number; y: number }>; // fixed positions around the planted point
  embedFlash: number;       // 0..1 impact flash decay (visual)
}

/** Maelstrom Shred super + the temporary armour it steals. */
export interface BulwarkState {
  charge: number;           // 0..1 super charge
  chargeFlash: number;      // threshold-crossing blink
  shredActive: boolean;     // mid-super pass
  shredTimer: number;
  shredDirX: number; shredDirY: number;
  shredHitsLeft: number;
  shredDamage: number;      // per-hit damage for this pass
  shredDamageDealt: number; // accumulator for the armour conversion
  shredHitIds: number[];    // enemies already struck by this pass
  shredFull: boolean;       // true when the pass was paid for with a full charge (armour conversion)
  recovery: number;         // s of post-super vulnerability
  armor: number;            // 0..MAELSTROM_ARMOR_CAP current stolen DR
  armorTimer: number;       // s remaining on the stolen armour
  stanceTimer: number;      // s held stationary (Anchor Stance)
  stanceActive: boolean;
  swordCd: number;
  dashIFrame: number;       // s of BRACER DASH invulnerability remaining
  dashActive: boolean;      // a BRACER DASH is in flight (for the exit stagger)
}

// ===== RED RIG — "HELLFORGE" kit =====

/** One shell of the EXECUTION VOLLEY salvo (homing, splash on impact). */
export interface VolleyShell {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  targetId: number | null;
  life: number;
  alive: boolean;
  trail: number;            // spin/trail accumulator (visual)
}

/** RED rig runtime state — super charge, volley bookkeeping. */
export interface HellforgeState {
  charge: number;           // 0..1 Execution Volley charge
  chargeFlash: number;      // threshold-crossing blink
  volleyActive: boolean;
  volleyTimer: number;      // s until the next shell leaves the rack
  volleyShellsLeft: number;
}

// ===== YELLOW RIG — "ARCLIGHT" kit =====

/** A homing crit rocket kicked from the shoulder pod. */
export interface PodRocket {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  angle: number;
  targetId: number | null;
  life: number;
  alive: boolean;
}

/** Deployed Nanoforge Field — regen + faster gadget cycling inside. */
export interface NanoforgeField {
  active: boolean;
  x: number; y: number;
  timer: number;            // s remaining
  maxTimer: number;
  pulse: number;
}

/** Planted Tesla Pylon — arcs stunning lightning at nearby enemies. */
export interface TeslaPylon {
  active: boolean;
  x: number; y: number;
  life: number;
  arcTimer: number;         // s until the next discharge
  pulse: number;
  arcs: { x: number; y: number; timer: number }[];   // live arc visuals
}

/** YELLOW rig runtime state — cooldowns, crit buff, uplink super. */
export interface ArclightState {
  charge: number;           // 0..1 Overcharge Uplink charge
  chargeFlash: number;
  fieldCd: number;
  pylonCd: number;
  critBonus: number;        // additive crit chance currently granted
  critTimer: number;        // s remaining on the crit buff
  uplinkActive: boolean;
  uplinkTimer: number;
  rocketTimer: number;      // s until the next auto-rocket while uplinked
}

// ===== Universal AI Behavior State (Phase 25 — all archetypes) =====
export enum AiState {
  IDLE = 'IDLE',           // passive drift / patrol before engagement
  ENGAGE = 'ENGAGE',       // active combat, primary pursuit
  SWARM = 'SWARM',         // coordinated cluster attack (Fodder)
  RUSH = 'RUSH',           // burst sprint / charge toward player
  HOLD = 'HOLD',           // hold position, guard ground
  PEEK = 'PEEK',           // use cover, peek to attack then retreat
  FLANK = 'FLANK',         // reposition to better angle
  HARASS = 'HARASS',       // skirmish approach with evasion
  CIRCLE = 'CIRCLE',       // orbit at medium distance
  SCOUT = 'SCOUT',         // wider patrol, not direct chase
  AMBUSH = 'AMBUSH',       // lurk near cover, burst on proximity
}

// ===== Awareness System (Intimate Predator) =====
// Drives whether an enemy even knows the player exists. Combat AI (AiState)
// only runs once an enemy reaches ALERT+. Sneaking up = ambush predation reward.
export enum Awareness {
  UNAWARE = 0,      // no idea — passive patrol, no icon
  SUSPICIOUS = 1,   // heard/half-saw something — amber '?', investigates
  ALERT = 2,        // spotted the player — red '!', combat AI engages
  ENGAGED = 3,      // active sustained combat — throbbing vein symbol
}

// Sprint B: Infiltrator finite-state behavior
export enum InfState {
  ENGAGE = 'ENGAGE',          // duel the player with imperfect aim
  STEAL = 'STEAL',            // contest the player's recovery/devour
  FLANK = 'FLANK',            // reposition around broken line of sight
  BAIT = 'BAIT',              // hold an inviting stance, provoke a player dash, then counter-dash into a duel
  RETREAT = 'RETREAT',        // low-health smoke-flank: reposition across the player's approach lane
  CALL_BACKUP = 'CALL_BACKUP',// summon reinforcements (telegraphed)
  STUNNED = 'STUNNED',        // post-dash vulnerability / interrupted
}

// ===== Phase 26: Jennifer Boss State =====
export enum JenState {
  HUNT = 'HUNT',           // default — approach + read player behavior
  STALK = 'STALK',         // circle at medium range, building threat
  PHASE_SHIFT = 'PHASE_SHIFT', // telegraphed gap-close teleport
  INTERCEPT = 'INTERCEPT', // dash toward player for a duel
  EXECUTE = 'EXECUTE',     // charge at staggered/overheated player
  FEINT = 'FEINT',         // sidestep when player aims at her
}

export interface JenniferState {
  state: JenState;
  decisionTimer: number;
  // distance tracking for Phase-Shift
  farTimer: number;          // time player has been >PHASE_SHIFT_RANGE away
  // dash ability (mirrors Infiltrator pattern)
  dashCd: number;
  dashTelegraph: number;
  dashActive: number;
  dashRecovery: number;
  dashDirX: number;
  dashDirY: number;
  dashStartTime: number;     // Dash Duel v2 — gameTime the active dash launched (commitment timing)
  // enraged mode
  enraged: boolean;
  // execution spike
  executeCd: number;
  executeTelegraph: number;
  // feint
  feintCd: number;
  feintTimer: number;
  feintDirX: number;
  feintDirY: number;
  // phase-shift
  phaseShiftCd: number;
  phaseShiftTelegraph: number;
  // stalk orbit
  stalkAngle: number;
  // debug
  currentAction: string;
}

// Sprint B: Infiltrator runtime state (kept off the base Enemy fields)
export interface InfiltratorState {
  state: InfState;
  decisionTimer: number;     // until next utility re-evaluation
  reactionTimer: number;     // human-like latency before executing a move
  // cooldowns
  dashCd: number;
  decoyCd: number;
  smokeCd: number;
  backupCd: number;
  // dash ability
  dashTelegraph: number;     // >0 = winding up (visible tell)
  dashActive: number;        // >0 = mid-dash
  dashRecovery: number;      // >0 = vulnerable recovery window
  dashDirX: number;
  dashDirY: number;
  dashStartTime: number;     // Dash Duel v2 — gameTime the active dash launched (commitment timing)
  // call backup
  backupTelegraph: number;   // >0 = radio pulse, cancellable
  // smoke concealment
  smokeActive: number;       // >0 = currently concealed by own smoke
  // aim model
  aimError: number;          // current per-shot angular error
  // flank
  flankTarget: Vec2 | null;
  // steal book-keeping + live intent marker for readable resource denial
  stealTargetId: number | null;
  stealTargetX: number | null;
  stealTargetY: number | null;
  // BAIT-DUEL (Slice A) — proactively provoke the player into a dash, then clash blades
  baitCd: number;            // cooldown between bait attempts
  baitTimer: number;         // >0 = currently holding the invite stance
  baitCommitted: boolean;    // true once the counter-dash has been launched this bait
  // debug / telemetry
  currentAction: string;
  scores: Record<string, number>;
}

// Sprint B: Infiltrator decoy — a one-hit shimmering clone
export interface InfiltratorDecoy {
  id: number;
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  alive: boolean;
}

// Sprint B: smoke field deployed by the Infiltrator
export interface SmokeField {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  alive: boolean;
}

export enum DamageType {
  ENERGY = 'ENERGY',       // Malice — penetrates thin walls
  KINETIC = 'KINETIC',     // Hellstorm — stops on all walls
  EXPLOSIVE = 'EXPLOSIVE', // Artillery / explosive barrels
  MELEE = 'MELEE',         // Dash contact damage to walls
}

export enum MaterialType {
  CONCRETE = 'CONCRETE',
  WOOD = 'WOOD',
  METAL = 'METAL',
  GLASS = 'GLASS',
  EXPLOSIVE = 'EXPLOSIVE',
}

export enum DestructionPattern {
  CRUMBLE = 'CRUMBLE',     // Concrete — chunks fall
  SPLINTER = 'SPLINTER',   // Wood — shards fly
  SHATTER = 'SHATTER',     // Glass — shards spray wide
  WARP = 'WARP',           // Metal — dents then breaks
  EXPLODE = 'EXPLODE',     // Explosive — boom radius
}

export interface Entity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  angle: number;
}

export interface Player extends Entity {
  speed: number;
  dashSpeed: number;
  dashDuration: number;
  dashCooldown: number;
  dashTimer: number;
  dashCooldownTimer: number;
  isDashing: boolean;
  /** Runtime-only visual cues driven by the selected paid rig's active ability. */
  sargeTurretsActive?: boolean;
  sargeTurretSide?: -1 | 1;
  mastodonWarDrumsActive?: boolean;
  mastodonStampedeActive?: boolean;
  dashDirX: number;
  dashDirY: number;
  iFrames: boolean;
  activeWeapon: WeaponType;
  maliceCooldownTimer: number;
  hellstormCooldownTimer: number;
  bloodlustActive: boolean;
  bloodlustTimer: number;
  chainCount: number;
  chainTimer: number;
  maxChainReached: number;
  totalDevours: number;
  score: number;
  throneReclaimUsed: boolean;
  // Visual feedback
  hitFlashTimer: number;
  recoilX: number;
  recoilY: number;
  // Maw animation
  mawOpenAmount: number; // 0 = closed, 1 = fully open
  mawTargetOpen: number;
  // Shrapnel Shotgun ammo
  hellstormAmmo: number;
  hellstormMaxAmmo: number;
  // ===== Phase 33 — Power Weapon / Heavy Ordnance state =====
  equippedPowerWeapon: PowerWeaponType;
  powerAmmo: number;        // loaded ordnance shots (soft cap 1, drops can overflow to hard cap)
  powerCharge: number;      // 0..1 regen progress toward the next shot (only accrues below soft cap)
  powerModifier: OrdnanceModifier; // STANDARD | ALT firing variant of the equipped ordnance (locked at spawn)
  // ===== Sprint A: Player-Tank state =====
  // Overdrive
  isOverdriveActive: boolean;
  overdriveTimer: number;           // remaining duration
  overdriveCooldownTimer: number;
  // STORM CHARGE overcharge — set when the player catches a beneficial lightning strike.
  overchargeTimer: number;          // remaining seconds of the crackling chain-lightning aura
  overchargeAuraTick: number;       // countdown to the next aura zap
  overdriveHPDrained: number;       // HP drained during current activation (legacy — kept for compat)
  overdriveHPRestored: number;      // HP restored during current activation (legacy — kept for compat)
  wrathMeter: number;               // 0..WRATH_METER_MAX — earned through aggression, spend to activate
  // Heat
  heat: number;                     // 0..HEAT_CRITICAL
  heatCriticalPending: boolean;     // overheated, in devour-save window
  heatSaveTimer: number;            // countdown of devour-save window
  isStaggered: boolean;             // immobilized after failed save
  staggerTimer: number;
  // Aggressive Armor
  isAggArmorActive: boolean;
  aggArmorTimer: number;
  aggArmorCooldownTimer: number;
  lastDashTime: number;             // gameTime at last dash start (trigger window)
  // ===== Momentum / Top-speed (Sprint: Tank Physics) =====
  throttle: number;                 // 0..1 engine throttle ramp (progressive acceleration / "steam")
  atTopSpeed: boolean;              // true when cruising at/near max forward velocity (max momentum)
  topSpeedTimer: number;            // seconds sustained at top speed (for cue ramp-in)
  chainLinkTimer: number;           // Momentum v2: buffer that preserves momentum after a kill/dash
  fireChargeDash: boolean;          // current dash is a max-momentum + overdrive fire-charge strike
  // ===== Chain Multiplier (Momentum Pivot) =====
  chainMultiplier: number;          // 1.0 base, boosted by kills/dashes, caps at CHAIN_MULT_CAP
  chainMultDecayTimer: number;      // countdown; chain mult decays when this reaches 0
  // ===== RAMPAGE / METEOR escalation (Phase 37) =====
  isRampage: boolean;               // true when chainMultiplier >= RAMPAGE_CHAIN_GATE
  pinballCharged: boolean;          // Phase 38 — true when chain reaches METEOR gate (ability ready to use)
  isPinballStrike: boolean;         // Phase 38 — true during the active pinball strike dash
  meteorKills: number;              // kills scored during current pinball strike
  // ===== Dash-Kill Rewards =====
  dashKillSpeedBoost: number;       // remaining seconds of +8% speed from dash kill
  dashKillStreak: number;           // current streak count for diminishing CD refund
  dashKillStreakTimer: number;      // streak window timer (resets on expire)
  // ===== Build 4 — Drift-Boost =====
  isDrifting: boolean;              // true while shift is held + moving
  driftBoostCharge: number;         // 0..1 boost charge built during drift
  driftBoostActive: boolean;        // true during the boost surge after drift release
  driftBoostTimer: number;          // remaining boost surge duration
  driftBoostSpeed: number;          // current boost speed multiplier (decays)
  driftAngle: number;               // facing angle during drift (mouse-aimed)
  driftSparkTimer: number;          // timer for spark VFX emission
  // ===== BULWARK gadget — braced deflector cell =====
  bulwarkCharge: number;            // 0..1 remaining brace energy
  bulwarkActive: boolean;           // true while the brace is up (grants iFrames)
  bulwarkPulse: number;             // 0..1 animated ring pulse for VFX
  // ===== New field gadgets (share the SHIFT slot; one equipped at a time) =====
  gadgetCooldown: number;           // shared cooldown timer for tap gadgets (SONAR/GRAPPLE/FLASHFRAG)
  sonarPing: number;                // >0 = SONAR ping ring animation time remaining
  sonarPingX: number;               // world origin of the last SONAR/FLASHFRAG ping
  sonarPingY: number;
  grappleTimer: number;             // >0 = GRAPPLE lunge surge in progress
  grappleDirX: number;              // unit direction of the current grapple lunge
  grappleDirY: number;
  // ===== GRAPPLE VFX (Gadget pass) — the chain is now a real, drawn object =====
  grappleAnchorX?: number;          // world point the harpoon bit into
  grappleAnchorY?: number;
  grappleFlight?: number;           // 0..1 harpoon travel progress (0 = at muzzle, 1 = anchored)
  grappleFlightDur?: number;        // seconds the harpoon takes to reach the anchor
  grappleHitKind?: 'WALL' | 'ENEMY' | 'AIR';  // what the harpoon bit — drives impact VFX
  grappleRecoil?: number;           // >0 = chain reel-in / detach fade time remaining
  grappleTotal?: number;            // full duration of the current grapple (for taut easing)
  maglockActive: boolean;           // true while the MAGLOCK field is held up
  maglockPulse: number;             // 0..1 animated pulse for the MAGLOCK field VFX
  flashPing: number;                // >0 = FLASHFRAG shock ring animation time remaining
  flashPingX: number;               // world origin of the last FLASHFRAG detonation
  flashPingY: number;
  // ===== Movement feel (visual only) =====
  hullLean: number;                 // smoothed bank into lateral velocity (-1..1)
  hullStretch: number;              // smoothed speed stretch factor (0..1)
}

// Phase 33 — Power-weapon resource pickup dropped by elite/apex kills.
// 'CHARGE' advances the ordnance reload; 'AMMO' is a rare extra loaded shot.
export interface PowerPickup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  lifetime: number;
  magnetized: boolean;
  kind: 'CHARGE' | 'AMMO';
}

// Phase 33 — Micro Warhead projectile: a heavy, slow round that detonates on
// contact / range-out for a devastating area blast.
export interface Warhead {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  life: number;          // seconds before auto-detonation (range-out)
  armTimer: number;      // brief arming delay before it can collide
  damage: number;        // blast damage
  blastRadius: number;
  variant?: 'MICRO' | 'CALAMITY' | 'AMBER'; // ordnance flavour — drives blast VFX + burn
  powerWeaponType?: PowerWeaponType;
}

// AMBER — a collapsing black-hole singularity. Launches as a dark orb that
// anchors on impact/range-out, then spends its life dragging enemies inward
// (light DoT near the core) before violently imploding into a heavy nova.
export interface Singularity {
  id: number;
  x: number;
  y: number;
  vx: number;            // travel velocity (zeroed once anchored)
  vy: number;
  radius: number;
  alive: boolean;
  anchored: boolean;     // false while travelling, true once the well forms
  armTimer: number;      // brief arming delay before it can anchor on contact
  travelLife: number;    // seconds of flight before it auto-anchors
  life: number;          // pull-phase countdown once anchored
  maxLife: number;
  damage: number;        // collapse (implosion) damage
  blastRadius: number;   // collapse radius
  pullRadius: number;    // gravitational reach while anchored
  spin: number;          // accretion-disk rotation accumulator (visual)
  powerWeaponType?: PowerWeaponType;
}

// STORM CORE — a hurled electric core that anchors into a crackling STORM NODE.
// While anchored it emits rapid chain-lightning strikes that leap between
// nearby enemies (heavy damage + brief stun), then discharges a final EMP nova
// on expiry. The lightning counterpart to AMBER's gravity well: AMBER gathers,
// STORM shatters. Launched as ordnance on RMB-hold.
export interface StormBolt {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  anchored: boolean;
  armTimer: number;      // brief arming delay before it can anchor on contact
  travelLife: number;    // seconds of flight before it auto-anchors
  life: number;          // storm-node countdown once anchored
  maxLife: number;
  strikeTimer: number;   // time until the next chain-lightning discharge
  spin: number;          // core crackle accumulator (visual)
  strikeInterval?: number; // ALT (OVERLOAD) — override strike cadence (default GC.STORM_STRIKE_INTERVAL)
  strikeDmgMult?: number;  // ALT (OVERLOAD) — per-strike damage multiplier (default 1)
  powerWeaponType?: PowerWeaponType;
}

// A single rendered lightning bolt — a poly-chain of world points the arc
// leaps through. The renderer jitters jagged sub-segments between consecutive
// points using `seed`, fading over its short lifetime.
export interface LightningArc {
  points: { x: number; y: number }[];
  timer: number;
  maxTimer: number;
  seed: number;
  width: number;
}

// CHAINGUN — sustained rotary-fire ordnance. Spawns a burst of rapid bullets
// from the player's position in a tight cone toward the aim direction.
// Fires a stream of rounds over a brief window, shredding anything in the cone.
// ALT: tighter cone, slower fire, heavier damage per round.
export interface ChaingunBurst {
  id: number;
  active: boolean;         // true while the burst is running
  elapsed: number;         // seconds since burst started
  duration: number;        // total burst length
  fireAccum: number;       // accumulator for next round fire
  roundsFired: number;     // total rounds fired so far
}

// RAILSPIKE — homing armour-piercing spike ordnance. Fires a fast spike
// projectile that tracks the nearest enemy and veers toward them.
// ALT: fires 3 smaller spikes in a fan, each tracking independently.
export interface RailspikeProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  life: number;            // seconds before expiry
  maxLife: number;
  damage: number;          // impact damage
  targetId: number;        // enemy id being tracked (-1 = none)
  turnRate: number;        // radians/sec the spike can steer
  pierceCount: number;     // how many enemies it can pierce through
  hitIds: Set<number>;     // enemies already hit
  powerWeaponType?: PowerWeaponType;
}

// SKIFF — deployable bullet-hose drone gadget. Hovers near where deployed,
// spraying low-damage suppressive fire at the nearest enemy. Short lifespan.
export interface SkiffDrone {
  id: number;
  x: number;
  y: number;
  alive: boolean;
  life: number;            // seconds remaining
  maxLife: number;
  fireCd: number;          // time until next round
  angle: number;           // current aim facing
  targetId: number;        // enemy being fired at (-1 = searching)
}

// WIRE-TRACK — deployable trap gadget. Placed behind the player; activates when
// an enemy enters its radius, rooting them and granting the player a brief buff.
export interface WireTrack {
  id: number;
  x: number;
  y: number;
  alive: boolean;
  armed: boolean;          // true once the arm delay passes
  armTimer: number;        // seconds until armed
  life: number;            // seconds remaining after deployment
  maxLife: number;
  triggered: boolean;      // true once an enemy has triggered it
  triggerTimer: number;    // duration of the root/buff effect remaining
  radius: number;          // activation/effect radius
}

// YELLOW RIG — TACTICAL GRENADE LAUNCHER. A support-oriented EMP/stun grenade:
// arcs out to the aim point, then bursts into an electromagnetic shock that
// stuns every enemy in radius and deals modest AoE damage. Low lethality, high
// crowd-control. Launched on Q while the YELLOW rig is equipped.
export interface Grenade {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  life: number;          // seconds of flight before it auto-bursts (range-out)
  armTimer: number;      // brief arming delay before it can burst on contact
  spin: number;          // tumble accumulator (visual)
  damage: number;        // burst AoE damage (modest)
  blastRadius: number;   // damage radius
  stunRadius: number;    // (larger) EMP stun radius
  stunDuration: number;  // seconds of stun applied to caught enemies
}

// EMP shock ring left by a grenade burst — expanding electromagnetic wave (VFX).
export interface GrenadeBurst {
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  radius: number;        // final (stun) radius the ring expands to
}

// Scrap pickup dropped by devour kills
export interface ScrapPickup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  lifetime: number;
  magnetized: boolean;
}

export interface Enemy extends Entity {
  type: EnemyType;
  chargeTimer: number;
  isCharging: boolean;
  chargeTarget: Vec2 | null;
  fireCooldown: number;
  aiTimer: number;
  stunTimer: number;
  isStunned: boolean;
  hitFlashTimer: number;
  flankAngle: number;
  flankDir: number;
  sonarMark?: number;    // >0 = painted by SONAR/FLASHFRAG (seconds); draws a tracked highlight + off-screen ping
  critMark?: number;     // >0 = crit-marked by an ARCLIGHT pod rocket (seconds): raised crit chance against it
  // Brute: can't be devoured until below this HP ratio
  devourThreshold?: number;
  // ===== ELITE MODIFIER (variety promotion) =====
  beast?: boolean;               // SLICE G — skirmish T5+ beast (THE GNASHER)
  voidVx?: number;               // SLICE N — accumulated Void Well drift velocity (decays)
  voidVy?: number;
  elite?: boolean;               // true = an elite-promoted variant (buffed HP/damage/size + distinct render + bigger payout)
  eliteDmgMult?: number;         // outgoing-damage multiplier applied to this elite's contact/projectile hits
  eliteHue?: string;             // accent colour for the elite ring/crown overlay
  // ===== BOSS (Interceptor Prime) =====
  isBoss?: boolean;              // true = a boss-tier enemy (dedicated HUD bar, no devour until low HP)
  bossName?: string;            // display name for the boss HUD bar
  bossArmor?: number;           // current armour meter — absorbs all damage before HP
  bossArmorMax?: number;        // armour meter capacity
  armorFlashTimer?: number;     // visual flash when armour takes a hit
  // Brute: chain-charge counter (how many charges this sequence)
  chargeChainCount?: number;
  // Wraith: phases through walls
  phasesThroughWalls?: boolean;
  // Wraith: phase blink telegraph timer
  phaseBlinkTimer?: number;
  // Artillery: laser sight active (always-on targeting line)
  laserSightTarget?: Vec2 | null;
  // Elite melee brace (Slice A) — readable guard reaction when the player dashes at an armored elite
  braceTimer?: number;           // >0 = braced/guarding (deflect lands harder)
  braceCd?: number;              // cooldown so an elite can't brace every frame
  // Infiltrator: full duelist AI state
  inf?: InfiltratorState;
  jennifer?: JenniferState;      // Phase 26 — Jennifer boss state
  bastion?: BastionState;        // Stronghold boss — Bastion fortress state
  triad?: TriadState;            // THE TRIAD — gank-squad member state
  umbra?: UmbraState;            // UMBRA — final-boss controller state (on the chassis entity)
  umbraHeadOwnerId?: number;     // on the UMBRA_HEAD entity: id of its parent chassis
  moloch?: MolochState;          // MOLOCH — THE FOURFOLD MAW expansion-boss controller
  // ===== Universal AI Behavior State (Phase 25) =====
  aiState: AiState;
  aiStateTimer: number;          // time in current state (for transitions)
  nearbyAllyCount?: number;      // cached count of nearby same-type allies (updated periodically)
  patrolAngle?: number;          // for SCOUT/IDLE patrol direction
  coverWallId?: number;          // wall id this enemy is using for cover (PEEK/AMBUSH)
  ambushReady?: boolean;         // true when in position and waiting to burst
  // ===== ENEMY PHASE — per-class role hardware =====
  chargeWindupTimer?: number;    // BRUTE: readable brake-and-roar tell before it commits
  encircleSlot?: number;         // FODDER: assigned angular slot so the pack truly surrounds
  strikeRecoverTimer?: number;   // WRAITH: hit-and-run disengage window after landing a hit
  // ===== Awareness System (Intimate Predator) =====
  awareness: Awareness;          // current awareness state (gates combat AI)
  suspicion: number;             // 0..ALERT_THRESHOLD accumulator driving state
  awarenessHoldTimer: number;    // memory timer — keeps ALERT after losing sight
  lastKnownPlayerX: number;      // last position the player was sensed at
  lastKnownPlayerY: number;
  awarenessFacing: number;       // where the enemy is 'looking' while patrolling
  iconScale: number;             // animated pop-in scale for awareness icon
  iconPulse: number;             // animated pulse phase for awareness icon
  // WRATH Phase 2 — Incendiary Burn DOT
  burning: boolean;              // currently on fire
  burnDps: number;               // damage per second while burning
  burnTimer: number;             // seconds of burn remaining
  burnSpreadUsed: boolean;       // true once fire has spread to neighbours (no recursive spread)
  burnOrdnanceType?: PowerWeaponType | null; // source for ordnance-applied burning
  hellforgeBurnTickTimer?: number; // Hellforge Q: seconds until its next discrete burn tick
  // ===== PACK / SWARM (Pack pass) =====
  packId?: number;               // >0 = member of a spawn pack (shared with siblings); 0/undefined = loner
  packIndex?: number;            // slot within the pack formation
  packSize?: number;             // members the pack spawned with
  spawnFlashTimer?: number;      // seconds of arrival-telegraph flash remaining
  // ===== STAGE 2 — encounter pacing =====
  patroller?: boolean;           // spawned as a patroller (unaware, lazy route) rather than a hunter
  tgStart?: number;              // gameTime the current fire telegraph began
  tgSeen?: number;               // gameTime the telegraph was last held (stale = cancelled)
  // ===== SC-4 major-enemy state =====
  fsFlameTimer?: number;         // FIRESTARTER: >0 = flame cone actively spewing (seconds remaining)
  fsFlameCd?: number;            // FIRESTARTER: cooldown between flame bursts
  fsFlameWindup?: number;        // FIRESTARTER: telegraph windup before the cone ignites
  vxShieldHp?: number;           // VORTEX: current deployable-shield HP (0 = shield down)
  vxShieldMax?: number;          // VORTEX: shield capacity
  vxShieldActive?: boolean;      // VORTEX: shield currently raised (front arc)
  vxShieldRegenCd?: number;      // VORTEX: cooldown before a downed shield redeploys
  vxBurstCount?: number;         // VORTEX: rounds left in the current rapid burst
  vxBurstGapTimer?: number;      // VORTEX: intra-burst round spacing timer
  igniFireWindup?: number;       // IGNI: shotgun charge/telegraph before the spread fires
  aresDodgeCd?: number;          // ARES: cooldown before it can dodge-dash again
  aresDashTimer?: number;        // ARES: >0 = mid dash (seconds remaining)
  aresDashVx?: number;           // ARES: dash velocity x while dashing
  aresDashVy?: number;           // ARES: dash velocity y while dashing
  aresGadgetCd?: number;         // ARES: cooldown for its gadget (deployable mine)
  aresStrafeDir?: number;        // ARES: current strafe orbit direction (+1/-1)
  // ===== SC-5 new enemies =====
  sqFireCd?: number;             // SASQUATCH: cooldown before next chaingun burst
  sqFireTimer?: number;          // SASQUATCH: >0 = currently firing burst
  sqSpinAngle?: number;          // SASQUATCH: barrel spin visual accumulator
  aphidPackId?: number;          // APHID: shared pack identifier (one alive respawns the pack)
  aphidRespawnCd?: number;       // APHID: cooldown timer before the respawn check fires
  // ===== Wounded-hull trail + retreat thruster flare (cosmetic, generic to every archetype) =====
  woundSmokeCd?: number;         // throttle for the world-space smoke trail bled by a crippled hull
  thrusterFlare?: number;        // 0..1 ramp — how hot the rear thrusters are burning (running away)
  thrusterAngle?: number;        // heading of travel used to place the flare cones
  prevX?: number;                // last-frame position, used to measure real movement
  prevY?: number;
  lastSupperPrey?: boolean;      // marked as a feed beacon during the LAST SUPPER window
  lastDamageOrdnance?: PowerWeaponType | null; // ordnance that most recently damaged hull HP
}

/** DEATHBLOSSOM (secret UFO chassis) runtime state — magnetize "Drone Mode",
 *  a hit-count energy meter, and the auto front-cone discharge beam. */
export interface DeathBlossomState {
  spin: number;          // saucer rim-light + cosmetic drone spin phase
  droneMode: boolean;    // magnetize field active (toggled by [Q])
  hitsAbsorbed: number;  // 0..hitsToCharge — enemy projectiles pulled in and eaten
  absorbFlash: number;   // absorb VFX pulse
  beamActive: boolean;   // front-cone discharge currently firing
  beamTimer: number;     // remaining beam duration (sec)
  beamAngle: number;     // aim heading of the beam (follows the hull)
  beamFlash: number;     // beam ignition VFX pulse
}

export interface Bullet {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  pierceCount: number;
  maxPierce: number;
  alive: boolean;
  fromPlayer: boolean;
  isArtilleryShot: boolean;
  hitEnemies: Set<number>;
  damageType: DamageType;
  hitWallIds: Set<number>;
  powerWeaponType?: PowerWeaponType; // set only by heavy-ordnance projectiles
  ricochet?: boolean;            // WRATH — true on a secondary round spawned by a Malice ricochet (won't chain again)
  incendiary?: boolean;          // WRATH — Hellstorm pellets in overdrive set targets alight
  hellforgeIncendiary?: boolean; // Hellforge Q — applies its direct-hit-only burn
  isPellet?: boolean;            // Hellstorm shrapnel — render as a bright motion-trail streak
  streakLen?: number;            // per-pellet motion-trail length (px) for streak rendering
  isMgTracer?: boolean;          // Red Rig MG — the one visible bright tracer of a 3-round burst
  mgInvisible?: boolean;         // Red Rig MG — a damage round that is NOT drawn (only the tracer is)
  maxRange?: number;             // THORN bullet-hell — cull the round after travelling this far (weak at long range)
  travelled?: number;            // accumulated travel distance (px), paired with maxRange
  smokeT?: number;               // PERF SWEEP — inline smoke-trail emission timer (replaces a per-bullet Map)
  isRail?: boolean;              // JACKAL — the rail-gun lance: thick violet piercing beam
  isJackalDrone?: boolean;       // JACKAL — a small drone round (rendered as a light violet dart)
  isJackalVolley?: boolean;      // JACKAL — a side-guard lock-on round (bright violet, high velocity)
  isVortexRound?: boolean;       // VORTEX — rapid cannon round (bright cyan tracer)
  isIgniPellet?: boolean;        // IGNI — heavy shotgun pellet (hot orange)
  isChaingunRound?: boolean;     // CHAINGUN ordnance — fast rotary bullet
  isRailspike?: boolean;         // RAILSPIKE ordnance — homing armour-piercing spike
  isSasquatchRound?: boolean;    // SASQUATCH enemy — chaingun bullet
  isSkiffRound?: boolean;        // SKIFF gadget — suppressive fire bullet
  piercesWalls?: boolean;        // HYDRA heavy cannon — passes through ALL walls regardless of material/thickness
  isHydraHeavy?: boolean;        // HYDRA — a triple-heavy-cannon round (bright cyan armour+wall piercer)
  isSargeShell?: boolean;        // SARGE — incendiary turret shell that leaves a damaging fire patch
  isMastodonCannon?: boolean;    // MASTODON — alternating twin-cannon round
  isMastodonShotgun?: boolean;   // MASTODON — secondary pellet eligible for one-hop ricochet
  mastodonBarrelSide?: -1 | 1;   // MASTODON — which cannon fired (distinct pitch/visual)
  falloffOriginX?: number;       // MASTODON — point-blank shotgun falloff origin
  falloffOriginY?: number;
  falloffRange?: number;
  falloffMin?: number;
  homingStrength?: number;       // MONSOON — max turn rate (rad/s) toward nearby prey; 0/undefined = straight
  homingRange?: number;          // MONSOON — acquisition radius (px) for homing
  homingCone?: number;           // MONSOON — half-angle (rad) ahead of the round it will seek within
  isMonsoon?: boolean;           // MONSOON — homing cannon round (storm-teal tracer)
  frostBase?: number;            // FROST SMG — undecayed damage; engine scales b.damage by travelled (falloff)
}

// ===== Phase 35 — Environmental Clutter =====
export type ClutterType = 'CRATE' | 'BARREL' | 'PILLAR' | 'PIPE' | 'DEBRIS' | 'TIRE_STACK' | 'CONTAINER';
export interface ClutterProp {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  clutterType: ClutterType;
  alive: boolean;
  damagePhase: number; // 0=pristine, 1=cracked, 2=destroyed
  angle: number;       // slight rotation for visual variety
  lastHitTime?: number; // gameTime of last damage (hit-flash)
}

export interface DestructibleWall {
  id: number;
  x: number;           // top-left corner
  y: number;           // top-left corner
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  material: MaterialType;
  destructionPattern: DestructionPattern;
  alive: boolean;
  damagePhase: number; // 0=pristine, 1=cracked, 2=damaged, 3=critical
  // Structural dependency: if supportId is set, this wall collapses when the support is destroyed
  supportId?: number;
  // Explosive chain reaction radius (only for EXPLOSIVE material)
  explosionRadius?: number;
  explosionDamage?: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  type: string;
  color: string;
  alpha: number;
  rotation?: number;
  rotationSpeed?: number;
}

export interface DamageNumber {
  x: number;
  y: number;
  value: number;
  life: number;
  maxLife: number;
  color: string;
  isCrit: boolean;
  isHeal: boolean;
  scale: number;
}

export interface KillNotification {
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

export interface ScreenShake {
  intensity: number;
  duration: number;
  timer: number;
}

export interface HitstopState {
  active: boolean;
  duration: number;
  timer: number;
}

export interface InputState {
  keys: Record<string, boolean>;
  mouseX: number;
  mouseY: number;
  mouseDown: boolean;
  rightMouseDown: boolean;
  dashPressed: boolean;
  driftDown: boolean;       // Build 4 — Shift key held for drift
  /** Analog movement vector from the mobile left thumb-stick (-1..1 each axis).
   *  0/0 on desktop; when non-zero it overrides WASD and preserves magnitude
   *  (half-tilt = half speed). Desktop keyboard path is unaffected. */
  moveX: number;
  moveY: number;
  /** Rolling buffer of the last few typed single characters (lowercased).
   *  Used only for konami-style secret key sequences (e.g. BLACK rig unlock). */
  recentChars: string;
}

/** BLACK rig — homing poison-smoke grenade. Travels (homing) toward the cursor,
 *  then blooms into a lingering toxic cloud that damages + blinds enemies. */
export interface PoisonCloud {
  x: number; y: number;
  vx: number; vy: number;
  targetX: number; targetY: number;
  traveling: boolean;   // true = flying to target, false = deployed cloud
  radius: number;       // current cloud radius (grows in on deploy)
  maxRadius: number;
  timer: number;        // remaining cloud lifetime (deployed phase)
  maxTimer: number;
  dps: number;
  seed: number;         // for procedural roil VFX
}

/** BLACK rig — tandem turret heat-seeking shell (homing projectile). */
export interface TurretShell {
  x: number; y: number;
  vx: number; vy: number;
  angle: number;
  targetId: number | null;
  damage: number;
  life: number;         // seconds before self-detonate
  trailSeed: number;
}

export interface GameStats {
  score: number;
  maxChain: number;
  totalDevours: number;
  timeSurvived: number;
  enemiesKilled: number;
  wavesCleared: number;
  dashKills?: number;
  /** Longest unbroken killstreak held during the run (killstreak announcer). */
  bestStreak?: number;
  /** Player's chosen profile callsign. */
  commanderName?: string | null;
}

// ========================
// FORGE & SIGIL SYSTEM
// ========================

/** Weapon mod slot identifiers */
export type WeaponSlot = 'MALICE' | 'HELLSTORM';

/** A single weapon tuning option */
export interface WeaponMod {
  id: string;
  name: string;
  description: string;
  slot: WeaponSlot;
  /** Stat deltas applied additively/multiplicatively to base constants */
  statChanges: Record<string, number>;
  /** Minimum completed runs to unlock (0 = always available) — LEGACY, no longer gates */
  requiredRuns: number;
  /** Tier label for display */
  tier: 'STANDARD' | 'ADVANCED' | 'ELITE';
}

/** Penalty channels — applied ONLY while a sigil is equipped. Map to engine sigilMults. */
export type SigilPenaltyKey = 'enemySpeedMult' | 'enemyHpMult' | 'devourHealMult' | 'heatBuildMult' | 'scoreMult';

/** Boon channels — PERMANENT power granted by sigil levels. Map to engine sigilBoons. */
export type SigilBoonKey = 'speedMult' | 'damageMult' | 'maxHpMult' | 'heatVentMult' | 'scoreMult';

/**
 * Sigil challenge definition — a leveled risk→power engine.
 * Endure the penalty (only while equipped) to grow the sigil; each level grants a
 * permanent stacking boon and escalates the penalty for the next tier.
 */
export interface SigilDef {
  id: string;
  name: string;
  description: string;
  /** Icon glyph for display */
  icon: string;
  /** Color theme */
  color: string;
  /** Metric whose run-gain advances this sigil (only counts while equipped) */
  metric: SigilMetric;
  /** Metric required to reach level 1; each level multiplies by targetGrowth (geometric => endless) */
  baseTarget: number;
  targetGrowth: number;
  /** Penalty applied while equipped. Magnitude = base + perLevel*(attemptLevel-1). */
  penalty: { key: SigilPenaltyKey; base: number; perLevel: number; dir: 'up' | 'down' };
  /** Short penalty channel label e.g. "Enemy Speed" */
  penaltyLabel: string;
  /** Permanent boon per level. Magnitude = perLevel * level. */
  boon: { key: SigilBoonKey; perLevel: number; dir: 'up' | 'down' };
  /** Short boon channel label e.g. "Tank & Dash Speed" */
  boonLabel: string;
  /** Milestone flair unlocked when a level threshold is crossed */
  milestones: { level: number; reward: { id: string; name: string; type: 'TITLE' | 'BADGE' } }[];
}

/** Metrics that accumulate across runs for sigil objectives */
export type SigilMetric = 'dashKills' | 'totalDevours' | 'enemiesKilled' | 'wavesCleared' | 'pitScore' | 'timeSurvived' | 'shotgunKills';

/** Per-sigil mastery state, persisted in the profile */
export interface SigilLevelProgress {
  /** Current mastery level (0 = not yet leveled) */
  level: number;
  /** Metric accumulated toward the NEXT level (grows only while equipped) */
  progress: number;
}

/** Active sigil tracking during a run */
export interface ActiveSigil {
  sigilId: string;
  /** Accumulated metric value THIS run */
  runProgress: number;
}

/** Persistent player profile saved to localStorage */
// ===== PACKHUNTER RIG — companion drone + holo drone swarm =====

/** Which mode the companion drone is currently in. */
export enum PackDroneMode {
  CRIT_DART = 'CRIT_DART',
  SUPPORT_BEAM = 'SUPPORT_BEAM',
}

/** Runtime state for the PackHunter companion drone. */
export interface PackDroneState {
  mode: PackDroneMode;
  modeTimer: number;          // seconds remaining in current mode
  orbitAngle: number;         // radians around the player
  dartCooldown: number;       // crit-dart fire cooldown
  switchFlash: number;        // 0..1 visual flash on mode switch
}

/** A crit-dart mark applied to an enemy. */
export interface CritMark {
  enemyId: number;
  timer: number;              // remaining mark duration in seconds
}

/** A holo drone spawned by the Q ability. */
export interface HoloDrone {
  id: number;
  x: number; y: number;
  angle: number;              // facing (toward reticle)
  orbitAngle: number;         // offset orbit around player for spread
  life: number;               // remaining seconds
  fireCd: number;             // fire cooldown
  flash: number;              // muzzle flash timer
}

/** A homing missile fired by the BEHEMOTH rig's [Q] salvo. */
export interface BehemothMissile {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  angle: number;              // current heading (radians)
  targetId: number | null;    // currently-tracked enemy id
  life: number;               // remaining seconds before self-detonation
  trail: { x: number; y: number; a: number }[]; // recent positions for the smoke trail
}

// ===== THORN RIG (secret pink bullet-hell assault tank) =====
/** A single RAIL ROSE rocket: near-instant, direct (non-arcing) extreme-velocity rail. */
export interface ThornRocket {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  angle: number;              // heading (radians)
  targetId: number | null;    // painted enemy id this rocket is assigned to (null = convert to point impact)
  tx: number; ty: number;     // last-known target point (used if target dies mid-flight)
  life: number;               // safety self-detonate timer (sec)
  trail: { x: number; y: number; a: number }[];
}

/** One paint mark placed on an enemy during the RAIL ROSE painting/lock phase. */
export interface ThornMark {
  enemyId: number;
  x: number; y: number;       // last-known position (for bracket VFX + fallback impact)
}

export type ThornPhase = 'IDLE' | 'PAINTING' | 'LOCK' | 'FIRING';

export interface ThornState {
  phase: ThornPhase;
  primaryTimer: number;   // primary bullet-hell cadence gate (sec)
  paintTimer: number;     // remaining time in PAINTING (marks are acquired progressively)
  lockTimer: number;      // remaining LOCK time before rockets launch (sec)
  cooldownTimer: number;  // RAIL ROSE cooldown (sec)
  marks: ThornMark[];     // currently painted targets (<= railTargetsMax)
  // F — THORN BURST (short primary overdrive)
  burstTimer: number;
  burstCd: number;
  // C — POD FLARE (defensive close AoE)
  flareCd: number;
  flareFlash: number;     // flare VFX pulse
  // V — THORN MARK (focused targeting pulse)
  markCd: number;
  markPulse: number;      // mark VFX pulse
  // VFX
  fireFlash: number;      // rail-rose launch ignition pulse
}

export interface PlayerProfile {
  /** Save schema version; legacy saves are backed up before migration. */
  schemaVersion: number;
  /** COMMANDER NAME — chosen once on first launch from a fixed selection of
   *  spelling variants (no free text entry). null until the player picks one. */
  commanderName: string | null;
  /** Total completed runs (wave 10+ cleared OR death after wave 1) */
  completedRuns: number;
  /** Uncapped Level, derived from lifetime active gameplay time. */
  operatorLevel: number;
  /** Lifetime active gameplay time in seconds; source of operatorLevel. */
  lifetimePlaytimeSeconds: number;
  /** Actual deployed/activated equipment use, accumulated for profile favourites. */
  equipmentUsage: ProfileEquipmentUsage;
  /** Per-ordnance enemy kills, used only to derive the favorite ordnance. */
  ordnanceKills: Partial<Record<PowerWeaponType, number>>;
  /** Lifetime accumulated metrics for cross-run sigil objectives */
  lifetimeMetrics: Record<SigilMetric, number>;
  /** Per-sigil mastery levels & progress toward next level (keyed by sigil id) */
  sigilProgress: Record<string, SigilLevelProgress>;
  /** Sigil IDs that have reached at least level 1 (legacy/back-compat — milestone bookkeeping) */
  completedSigils: string[];
  /** Earned reward IDs (milestone titles/badges) */
  rewards: string[];
  /** Currently selected weapon mod IDs per slot */
  selectedMods: Record<WeaponSlot, string | null>;
  /** Active title (reward id) */
  activeTitle: string | null;
  /** Previously unlocked weapon mods; retained for save compatibility. */
  unlockedMods: string[];
  /** HEAVY ORDNANCE variants permanently unlocked.
   *  MICRO_WARHEAD is the free starter (always present). Others are crafted
   *  in the Ordnance Workbench (Forge). */
  unlockedPowerWeapons: PowerWeaponType[];
  /** The heavy-ordnance loadout the player carries into battle. Reloads load
   *  THIS variant (Option C) instead of a random roll. */
  equippedPowerWeapon: PowerWeaponType;
  /** Per-ordnance firing MODIFIER (STANDARD | ALT), keyed by PowerWeaponType.
   *  Re-clicking the already-equipped ordnance in the Arsenal cycles its
   *  modifier. Missing keys default to STANDARD. */
  ordnanceModifiers: Record<string, OrdnanceModifier>;
  /** BITE DOCTRINE — the God-aligned tooth archetype the player has chosen.
   *  null until the player picks one on first launch. Changeable later from
   *  the notebook menu. Value is a BiteDoctrineId ('SABRE'|'TIGER'|'SHARK'|'CROC'). */
  equippedBiteDoctrine: string | null;
  /** FIELD GADGET — the SHIFT-key ability carried into battle. Exactly one of
   *  the two selectable gadgets. Defaults to BULWARK (drift is now opt-in). */
  equippedGadget: GadgetType;
  /** RIG IDENTITY — Phase 2 Sandbox chassis axis ('BLUE'|'YELLOW'|'RED').
   *  Orthogonal to the bite doctrine. null = no rig (neutral balance). */
  equippedRig: string | null;
  /** Live Google Play purchase state. Always reset false on profile load; reconciled from Play. */
  paidRigBundleOwned: boolean;
  /** Rigs unlocked through RIG_UNLOCKS (asset-config). Base rigs are implicit, never listed. */
  unlockedRigs: string[];
  /** Persistent rig-unlock counters keyed by RigStatKey (totalKills, primaryKills, secondaryKills,
   *  dashKills, combatDeaths, pitBestScore, pitBossDefeated, skirmishBestTier,
   *  blackHoleDeaths, maxTeethWin, molochDefeated, basilCode). */
  rigStats: Record<string, number>;
  /** WARBONDS — the operational mission currency (Deploy Map economy). Earned
   *  from completing missions; the payout scales with mission difficulty. */
  warbonds: number;
  /** Lifetime Warbonds ever earned (never spent-down) — economy tracking. */
  warbondsEarnedTotal: number;
  /** BOSS METER — progress (0..BOSS_METER_MAX) toward unlocking the boss. Each
   *  completed mission fills it by an amount scaled to mission difficulty. */
  bossMeter: number;
  /** True once the boss meter has filled — the boss is permanently unlocked and
   *  appears as a persistent, replayable node on the Deploy Map. */
  bossUnlocked: boolean;
  /** True once the player has defeated the boss at least once (replayable). */
  bossDefeated: boolean;
  /** Per-boss progress for the 3-boss hierarchy (Bastion→Triad→Umbra). */
  bossProgress: BossProgress;
  /** BOSS SIGIL equipped into the single sigil slot (null = none). */
  equippedSigil: BossSigilId | null;
  /** Cannon tuning profile (arc/velocity/impact sliders + attachment + tier). */
  cannonTuning: CannonTuning;
  /** Shotgun ammo variants permanently unlocked with warbonds (STANDARD always owned). */
  unlockedShotgunAmmo: ShotgunAmmoId[];
  /** The shotgun ammo variant currently loaded. */
  equippedShotgunAmmo: ShotgunAmmoId;
  /** Cannon attachments permanently unlocked with warbonds. */
  unlockedAttachments: string[];
  /** COMBAT ASSIST — auto-cannon proximity fire. When effective, the main
   *  cannon auto-aims at and fires on the nearest enemy in range while the
   *  player is not manually aiming. Tri-state: true/false = the player
   *  explicitly chose in Settings and that choice always wins; null = never
   *  chosen, so the device default applies (ON for touch-first mobile/
   *  tablet, OFF for desktop). Resolve via resolveAutoAssist(). */
  assistAutoFire: boolean | null;
  /** True once the player has flipped the AUTO-CANNON ASSIST toggle.
   *  Distinguishes an explicit choice from legacy saves, where
   *  assistAutoFire was a plain boolean defaulting false everywhere while
   *  mobile auto-fire silently overrode the toggle. Legacy values without
   *  this marker are ignored on load and reset to the device default. */
  assistAutoFireChosen: boolean;
  /** SKILL POINTS — persistent progression currency earned by playing (Phase 4).
   *  Spendable balance on the SKILLS screen. */
  skillPoints: number;
  /** Lifetime skill points ever earned (never spent-down) — progression readout. */
  skillPointsEarnedTotal: number;
  /** Invested ranks per skill id (see asset-config PROFILE_SKILLS). Missing key = 0. */
  skills: Record<string, number>;
  /** KEY BINDINGS — custom keyboard remapping. Keys are action ids
   *  (MOVE_UP, DASH, etc.), values are the physical key strings. Missing
   *  entries fall back to DEFAULT_KEY_BINDINGS. */
  keyBindings: Record<string, string>;
  /** FIRST-DEPLOYMENT COMBAT PRIMER — true once the player has seen the
   *  one-time combat doctrine overlay (teaches MOVE/AIM-FIRE/DASH-DEVOUR/
   *  OVERDRIVE on the very first live run). Never shown again once true. */
  combatPrimerSeen: boolean;
  /** SECOND COURSE / SC-1 DEATH PRE-PURCHASE — a modifier bought on the death
   *  screen with carried salvage, applied ONCE at the start of the next skirmish
   *  run then cleared. null = none pending. */
  skirmishNextRunBoon: { kind: string; value: number; label: string } | null;
  /** SECOND COURSE / SC-4 KEY FRAGMENTS — the SEAL. Collected by first-killing
   *  each of the four major enemies (FIRESTARTER/ARES/VORTEX/IGNI). Stored as the
   *  collected major-enemy ids. Four fragments break the seal on the expansion
   *  apex, MOLOCH. */
  keyFragments: string[];
  /** True once all four key fragments have been collected — MOLOCH's Deploy Map
   *  node becomes deployable (it is visible-but-locked, showing 0/4..4/4, before). */
  expansionBossUnlocked: boolean;
  /** True once MOLOCH has been defeated at least once (replayable). */
  expansionBossDefeated: boolean;
  /** SLICE G — VETERAN XP: spendable balance banked at the end of every
   *  skirmish run (kills / wave clears / tier milestones). Consumed later by
   *  the Apex Spec (Slice H) — nothing here spends it. */
  veteranXp: number;
  /** Lifetime Veteran XP ever earned (never spent-down). */
  veteranXpEarnedTotal: number;
  /** Highest skirmish THREAT TIER ever reached (1..10). Next run starts here. */
  skirmishHighestTier: number;
  /** Most waves survived in a single skirmish run. */
  skirmishBestWaves: number;
  /** Lifetime T5+ beasts slain in skirmish. */
  skirmishBeastKills: number;
  /** Skirmish runs finished (death-banked). */
  skirmishRuns: number;
  /** Lifetime kills across all skirmish runs. */
  skirmishKillsTotal: number;
  /** SLICE H — APEX SPEC ranks per spec id (asset-config APEX_SPECS), bought
   *  with Veteran XP. Skirmish-only effects. Missing key = 0. */
  apexSpecs: Record<string, number>;
}

/** Usage counters for derived operator favourites; equipped loadout alone is not usage. */
export interface ProfileEquipmentUsage {
  rigs: Record<string, number>;
  gadgets: Record<string, number>;
}

// ===== SECOND COURSE — KEY FRAGMENTS (the SEAL) =====
/**
 * Guaranteed campaign route (kill each carrier by any player-caused method):
 * Wave 5 VORTEX → STORM, Wave 7 IGNI → EMBER, Wave 8 FIRESTARTER → PYRE,
 * Wave 9 ARES → WAR. Skirmish is an alternate random source from threat levels
 * 2 (VORTEX/IGNI), 3 (FIRESTARTER), and 4 (ARES). The key grant is first-kill only.
 */
export const KEY_FRAGMENT_ORDER = ['FIRESTARTER', 'ARES', 'VORTEX', 'IGNI'] as const;
export type KeyFragmentId = typeof KEY_FRAGMENT_ORDER[number];
/** Presentation for each fragment — the icon, short label, and accent used in the
 *  HUD seal readout and the kill-feed award banner. */
export const KEY_FRAGMENT_META: Record<KeyFragmentId, { label: string; icon: string; color: string }> = {
  FIRESTARTER: { label: 'PYRE SHARD',    icon: '◈', color: '#FF6A1A' },
  ARES:        { label: 'WAR SHARD',     icon: '◈', color: '#FF3B63' },
  VORTEX:      { label: 'STORM SHARD',   icon: '◈', color: '#5AD2FF' },
  IGNI:        { label: 'EMBER SHARD',   icon: '◈', color: '#FFAE2E' },
};

// ---- SC-1 SKIRMISH SALVAGE ----
/** A dropped salvage mote in Skirmish Mode — magnetizes to the player and adds
 *  to the CARRIED (at-risk) salvage pool on pickup. */
export interface SalvageMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  born: number;   // spawn time (for lifetime + spawn-pop animation)
}

/** A fixed world bank point — parking within radius converts CARRIED -> BANKED. */
export interface SkirmishBankPoint {
  x: number;
  y: number;
  tier: string;
  pulse: number;  // animation accumulator for the deposit ring
}

// ---- KEY-REMAP CONSTANTS ----
export const DEFAULT_KEY_BINDINGS: Record<string, string> = {
  MOVE_UP: 'w', MOVE_DOWN: 's', MOVE_LEFT: 'a', MOVE_RIGHT: 'd',
  DASH: ' ', CHOMP: 'e',
  ABILITY_Q: 'q', ABILITY_F: 'f', ABILITY_C: 'c', ABILITY_V: 'v',
};
export const REMAPPABLE_ACTIONS: { id: string; label: string; default: string }[] = [
  { id: 'MOVE_UP',    label: 'MOVE UP',        default: 'w' },
  { id: 'MOVE_DOWN',  label: 'MOVE DOWN',      default: 's' },
  { id: 'MOVE_LEFT',  label: 'MOVE LEFT',      default: 'a' },
  { id: 'MOVE_RIGHT', label: 'MOVE RIGHT',     default: 'd' },
  { id: 'DASH',       label: 'DASH',           default: ' ' },
  { id: 'CHOMP',      label: 'DEVOUR',         default: 'e' },
  { id: 'ABILITY_Q',  label: 'ABILITY [Q]',    default: 'q' },
  { id: 'ABILITY_F',  label: 'OVERCLOCK [F]',  default: 'f' },
  { id: 'ABILITY_C',  label: 'ABILITY [C]',    default: 'c' },
  { id: 'ABILITY_V',  label: 'ABILITY [V]',    default: 'v' },
];
/** Display label for a physical key string. */
export function keyDisplayLabel(key: string): string {
  if (key === ' ') return 'SPACE';
  if (key === 'arrowup') return '↑';
  if (key === 'arrowdown') return '↓';
  if (key === 'arrowleft') return '←';
  if (key === 'arrowright') return '→';
  return key.toUpperCase();
}

/** Forge UI state tracked in the engine */
export interface ForgeState {
  /** Currently hovered element index */
  hoverIndex: number;
  /** Which panel is focused: 'weapons' | 'sigils' | 'none' */
  activePanel: 'weapons' | 'sigils' | 'none';
  /** Active workshop tab: 'loadout' (ordnance) | 'gadgets' (field gadgets) | 'teeth' (bite doctrine). */
  activeTab: 'loadout' | 'gadgets' | 'teeth';
  /** Scroll offset for sigil list */
  sigilScroll: number;
  /** Selected sigil ID for this run (null = no sigil) */
  selectedSigilId: string | null;
  /** Animation timer for tank preview rotation */
  tankRotation: number;
  /** Confirmation flash timer */
  confirmTimer: number;
  /** Workshop wizard step: 0 RIG, 1 WEAPONS, 2 ARSENAL, 3 SIGIL, 4 DEPLOY. */
  wizardStep: number;
  /** Which cannon slider (0 arc,1 velocity,2 impact) is currently grabbed, or -1. */
  sliderGrab: number;
  /** Tentative rig pick within the wizard RIG step (committed on step-leave / deploy). */
  rigPick: string | null;
}

export interface WaveEnemy {
  type: EnemyType;
  count: number;
  delay: number;
}

export interface Wave {
  number: number;
  name: string;
  subtitle: string;
  enemies: WaveEnemy[];
  difficultyMult: number;
  bonusScore: number;
}

// ===== Build 4 — "My Bad Days" Campaign + Pin System =====

export type PinCategory = 'DENSITY' | 'HAZARD' | 'BUFF';

export interface PinDef {
  id: string;
  name: string;
  desc: string;
  category: PinCategory;
  icon: string;           // emoji/character for the pin
  color: string;          // accent color
  // Modifier effects
  fodderMult?: number;    // multiplier on fodder spawn count
  eliteMult?: number;     // multiplier on elite spawn count
  speedMult?: number;     // enemy speed multiplier
  hpMult?: number;        // player HP multiplier
  damageMult?: number;    // enemy damage multiplier
  scoreMult?: number;     // score multiplier
  timerSec?: number;      // blitz timer in seconds (0 = no timer)
}

export interface CampaignDay {
  id: string;
  dayNumber: number;
  title: string;          // diary entry title
  entry: string;          // diary text
  waveStart: number;      // starting wave index
  waveEnd: number;        // ending wave index (inclusive)
  arenaId?: string;       // handcrafted arena template played for this day
  unlocked: boolean;
  completed: boolean;
  pinnedIds: string[];    // IDs of attached pins (max 2)
}
/** Per-rig in-game HUD weapon readout. The engine (which owns rig mods) computes
 *  this so the renderer paints each rig's TRUE kit — no rig shows a weapon it does
 *  not actually have. */
export interface HudWeaponInfo {
  primaryLabel: string;        // e.g. "⚡ MALICE [LMB]"
  primaryColor: string;
  secondaryLabel: string | null; // e.g. "🔥 HELLSTORM [4/4]" or null
  secondaryColor: string;
  subline: string | null;      // small descriptive line under the weapons
  sublineColor: string;
  showPowerRow: boolean;       // ordnance / munitions pip row
  showShellRow: boolean;       // bottom-centre HELLSTORM shell row
  hint: string;                // controls hint line
}
