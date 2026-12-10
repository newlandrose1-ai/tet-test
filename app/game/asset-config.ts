import type { WeaponMod, SigilDef } from './types';
import { PowerWeaponType, GadgetType } from './types';

// =====================================================
// HELLSHOCK - Asset Configuration (MODULAR VISUAL SYSTEM)
// =====================================================
// ALL visual properties defined here. To change visuals,
// edit this file ONLY. Game logic never contains styling.
// =====================================================

export const THORN_DAMAGE_MULTIPLIER = 3;
export const THORN_Q_LOCK_ON_TIME_SEC = 0.5;

export interface EntityVisual {
  type: 'circle' | 'tank' | 'sprite';
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  glowColor: string;
  glowRadius: number;
  spritePath?: string;
  scale: number;
  pulseSpeed: number;
  pulseAmount: number;
}

export interface TankVisual {
  hullColor: string;
  hullStroke: string;
  hullWidth: number;
  hullHeight: number;
  hullHighlight: string;
  turretColor: string;
  turretStroke: string;
  turretRadius: number;
  turretHighlight: string;
  barrelColor: string;
  barrelStroke: string;
  barrelLength: number;
  barrelWidth: number;
  mawColor: string;
  mawTeethColor: string;
  mawInnerColor: string;
  hasMaw: boolean;
  treadColor: string;
  treadStroke: string;
  treadDetailColor: string;
  glowColor: string;
  glowRadius: number;
  exhaustColor: string;
  eyeColor: string;
  eyeGlow: string;
  /** Optional render variant. 'BREACHER' draws the heavy twin-cannon, saw-claw-jaw, plasma-core player rig. */
  variant?: 'BREACHER';
  /** Plasma core colour (BREACHER variant). */
  coreColor?: string;
  /** Plasma core glow (BREACHER variant). */
  coreGlow?: string;
  /** Steel plating fill for the heavy armour panels (BREACHER variant). */
  plateColor?: string;
  /** Chrome saw-claw fill (BREACHER variant). */
  clawColor?: string;
  /** Saw-claw cutting-edge highlight (BREACHER variant). */
  clawEdgeColor?: string;
}

export interface WeaponVisual {
  bulletColor: string;
  bulletGlowColor: string;
  bulletTrailColor: string;
  bulletSize: number;
  muzzleFlashColor: string;
  muzzleFlashSize: number;
  uiColor: string;
  uiIcon: string;
  name: string;
}

export interface ParticlePreset {
  colors: string[];
  sizeRange: [number, number];
  speedRange: [number, number];
  lifeRange: [number, number];
  count: number;
  gravity: number;
}

// =====================================================
// WALL VISUAL CONFIG
// =====================================================

export interface WallVisual {
  fillColor: string;
  strokeColor: string;
  strokeWidth: number;
  highlightColor: string;    // subtle top-edge highlight
  shadowColor: string;       // bottom-edge shadow
  crackColor: string;        // damage crack line color
  glowColor: string;         // ambient glow (explosive only)
  glowRadius: number;
  // Damage phase overlays (alpha multiplier)
  phase1Overlay: string;     // 75% HP — light cracks
  phase2Overlay: string;     // 50% HP — medium damage
  phase3Overlay: string;     // 25% HP — critical, flashing
}

export const WALL_VISUALS: Record<string, WallVisual> = {
  CONCRETE: {
    fillColor: '#3A3A3A',
    strokeColor: '#555555',
    strokeWidth: 2,
    highlightColor: 'rgba(255,255,255,0.08)',
    shadowColor: 'rgba(0,0,0,0.4)',
    crackColor: '#1A1A1A',
    glowColor: 'rgba(0,0,0,0)',
    glowRadius: 0,
    phase1Overlay: 'rgba(80,60,40,0.2)',
    phase2Overlay: 'rgba(120,70,30,0.35)',
    phase3Overlay: 'rgba(180,60,20,0.5)',
  },
  WOOD: {
    fillColor: '#5C3A1E',
    strokeColor: '#7A5230',
    strokeWidth: 2,
    highlightColor: 'rgba(255,200,120,0.1)',
    shadowColor: 'rgba(30,15,5,0.5)',
    crackColor: '#2E1A0A',
    glowColor: 'rgba(0,0,0,0)',
    glowRadius: 0,
    phase1Overlay: 'rgba(100,60,20,0.25)',
    phase2Overlay: 'rgba(140,70,10,0.4)',
    phase3Overlay: 'rgba(200,80,0,0.55)',
  },
  METAL: {
    fillColor: '#4A5568',
    strokeColor: '#718096',
    strokeWidth: 2,
    highlightColor: 'rgba(200,220,255,0.15)',
    shadowColor: 'rgba(0,0,20,0.4)',
    crackColor: '#2D3748',
    glowColor: 'rgba(0,0,0,0)',
    glowRadius: 0,
    phase1Overlay: 'rgba(100,120,150,0.2)',
    phase2Overlay: 'rgba(80,100,140,0.35)',
    phase3Overlay: 'rgba(60,80,130,0.5)',
  },
  GLASS: {
    fillColor: 'rgba(100,180,220,0.25)',
    strokeColor: 'rgba(150,220,255,0.5)',
    strokeWidth: 1,
    highlightColor: 'rgba(255,255,255,0.3)',
    shadowColor: 'rgba(0,50,80,0.2)',
    crackColor: 'rgba(200,240,255,0.6)',
    glowColor: 'rgba(100,180,220,0.15)',
    glowRadius: 6,
    phase1Overlay: 'rgba(200,230,255,0.15)',
    phase2Overlay: 'rgba(200,230,255,0.3)',
    phase3Overlay: 'rgba(255,255,255,0.45)',
  },
  EXPLOSIVE: {
    fillColor: '#8B2500',
    strokeColor: '#CC4400',
    strokeWidth: 2,
    highlightColor: 'rgba(255,150,50,0.15)',
    shadowColor: 'rgba(50,10,0,0.5)',
    crackColor: '#FF6600',
    glowColor: 'rgba(255,100,0,0.3)',
    glowRadius: 12,
    phase1Overlay: 'rgba(255,120,30,0.2)',
    phase2Overlay: 'rgba(255,80,0,0.4)',
    phase3Overlay: 'rgba(255,40,0,0.6)',
  },
};

// Damage type × material type multiplier matrix
export const DAMAGE_MODIFIERS: Record<string, Record<string, number>> = {
  ENERGY:    { CONCRETE: 1.0, WOOD: 1.0, METAL: 1.5, GLASS: 2.0, EXPLOSIVE: 1.0 },
  KINETIC:   { CONCRETE: 1.0, WOOD: 1.2, METAL: 0.5, GLASS: 1.5, EXPLOSIVE: 1.0 },
  EXPLOSIVE: { CONCRETE: 2.0, WOOD: 1.5, METAL: 1.0, GLASS: 3.0, EXPLOSIVE: 2.5 },
  MELEE:     { CONCRETE: 0.5, WOOD: 1.5, METAL: 0.3, GLASS: 2.0, EXPLOSIVE: 1.0 },
};

export interface UITheme {
  hpBarBg: string;
  hpBarFill: string;
  hpBarStroke: string;
  hpBarLowFill: string;
  hpBarCriticalFill: string;
  scoreColor: string;
  chainColor: string;
  bloodlustColor: string;
  weaponActiveColor: string;
  weaponInactiveColor: string;
  fontFamily: string;
  titleFont: string;
  headerFont: string;
  bodyFont: string;
  diaryFont: string;
  vignetteColor: string;
  bloodlustVignetteColor: string;
  crosshairColor: string;
  crosshairSize: number;
  crosshairThickness: number;
  damageNumberColor: string;
  damageNumberCritColor: string;
  healNumberColor: string;
  waveAnnounceBg: string;
  waveAnnounceColor: string;
  waveAnnounceAccent: string;
  killFeedColor: string;
  menuBgGradient1: string;
  menuBgGradient2: string;
  menuTitleColor: string;
  menuTitleGlow: string;
  menuSubtitleColor: string;
}

export interface ArenaVisual {
  backgroundColor: string;
  floorColor: string;
  /** Cooler tone the floor gradient fades toward at the arena's far corners. */
  floorColorEdge: string;
  /** Warm central pool colour blended over the floor for depth/variety (rgba string). */
  floorGlowColor: string;
  floorGridColor: string;
  floorGridSpacing: number;
  borderColor: string;
  borderWidth: number;
  borderGlowColor: string;
  ambientParticleColor: string;
  floorDetailColor: string;
  // ---- Skirmish per-zone floor texturing (Phase 28). All tunable; raise/lower to taste. ----
  /** Master multiplier on every zone floor effect below. 0 = flat tint (legacy look), 1 = full texture. */
  zoneTextureIntensity: number;
  /** Peak alpha of each zone's radial colour wash at its centre (eased to 0 at edges). */
  zoneWashAlpha: number;
  /** Alpha of the soft dark feather drawn around each zone instead of a hard divider line. */
  zoneEdgeFeatherAlpha: number;
  /** How far (fraction of cell size) the edge feather reaches inward. */
  zoneEdgeFeatherFrac: number;
  /** Alpha of the deterministic grime/speck/crack motif overlaid per zone. */
  zoneMotifAlpha: number;
  /** Number of deterministic motif marks generated per zone cell. */
  zoneMotifCount: number;
  /** Alpha of the warm/cool vignette pooled toward the world centre for depth. */
  zoneCenterPoolAlpha: number;
  /** Dark screen-edge falloff drawn onto the floor before entities, increasing claustrophobic depth. */
  floorVignetteAlpha: number;
  /** Strength of broad armoured-plate seams relative to the minor floor grid. */
  floorMajorSeamAlpha: number;
  /** Contact-shadow opacity beneath walls and destructible arena clutter. */
  propShadowAlpha: number;
}

// =====================================================
// TANK VISUALS — Detailed modular art
// =====================================================

export const PLAYER_TANK: TankVisual = {
  hullColor: '#2A1010',
  hullStroke: '#991111',
  hullHighlight: 'rgba(255, 80, 30, 0.15)',
  hullWidth: 40,
  hullHeight: 30,
  turretColor: '#331515',
  turretStroke: '#CC2222',
  turretRadius: 11,
  turretHighlight: 'rgba(255, 50, 50, 0.3)',
  barrelColor: '#4A4A4A',
  barrelStroke: '#CC2222',
  barrelLength: 24,
  barrelWidth: 7,
  mawColor: '#150505',
  mawTeethColor: '#DDDDDD',
  mawInnerColor: '#440000',
  hasMaw: true,
  treadColor: '#1A0A0A',
  treadStroke: '#553333',
  treadDetailColor: 'rgba(255,100,50,0.12)',
  glowColor: 'rgba(200, 30, 30, 0.6)',
  glowRadius: 28,
  exhaustColor: 'rgba(255, 80, 20, 0.7)',
  eyeColor: '#FF2200',
  eyeGlow: 'rgba(255, 34, 0, 0.8)',
  variant: 'BREACHER',
  coreColor: '#FF1A1A',
  coreGlow: 'rgba(255, 30, 30, 0.95)',
  plateColor: '#3A3138',
  clawColor: '#C7CBD2',
  clawEdgeColor: '#FFFFFF',
};

// BLACK RIG — SIR ROBOTKILLER. Forbidden hunter-killer chassis reskinned with
// enemy-industrial materials: near-black mismatched plates, exposed rivets,
// scorched steel, blood-dark accents and a hot red furnace core. No faction decals.
export const PLAYER_TANK_BLACK: TankVisual = {
  hullColor: '#0a0a0a',
  hullStroke: '#8b0000',
  hullHighlight: 'rgba(255, 34, 0, 0.12)',
  hullWidth: 41,
  hullHeight: 31,
  turretColor: '#1a1a1a',
  turretStroke: '#8b0000',
  turretRadius: 11,
  turretHighlight: 'rgba(255, 34, 0, 0.28)',
  barrelColor: '#2b2b2b',
  barrelStroke: '#8b0000',
  barrelLength: 25,
  barrelWidth: 7,
  mawColor: '#050505',
  mawTeethColor: '#C8C8C8',
  mawInnerColor: '#3a0000',
  hasMaw: true,
  treadColor: '#111111',
  treadStroke: '#2b2b2b',
  treadDetailColor: 'rgba(255,34,0,0.14)',
  glowColor: 'rgba(255, 34, 0, 0.7)',
  glowRadius: 30,
  exhaustColor: 'rgba(120, 0, 0, 0.8)',
  eyeColor: '#ff2200',
  eyeGlow: 'rgba(255, 34, 0, 0.95)',
  variant: 'BREACHER',
  coreColor: '#ff2200',
  coreGlow: 'rgba(255, 34, 0, 0.98)',
  plateColor: '#1a1a1a',
  clawColor: '#2b2b2b',
  clawEdgeColor: '#8b0000',
};

export const PLAYER_TANK_BLOODLUST: TankVisual = {
  hullColor: '#4A0000',
  hullStroke: '#FF1111',
  hullHighlight: 'rgba(255, 0, 0, 0.3)',
  hullWidth: 40,
  hullHeight: 30,
  turretColor: '#5A0000',
  turretStroke: '#FF3333',
  turretRadius: 11,
  turretHighlight: 'rgba(255, 0, 0, 0.5)',
  barrelColor: '#666666',
  barrelStroke: '#FF3333',
  barrelLength: 24,
  barrelWidth: 7,
  mawColor: '#2A0000',
  mawTeethColor: '#FF6666',
  mawInnerColor: '#880000',
  hasMaw: true,
  treadColor: '#2A0000',
  treadStroke: '#FF2222',
  treadDetailColor: 'rgba(255,0,0,0.2)',
  glowColor: 'rgba(255, 0, 0, 0.9)',
  glowRadius: 45,
  exhaustColor: 'rgba(255, 30, 0, 1.0)',
  eyeColor: '#FFFF00',
  eyeGlow: 'rgba(255, 255, 0, 0.9)',
  variant: 'BREACHER',
  coreColor: '#FF4D2E',
  coreGlow: 'rgba(255, 90, 40, 1.0)',
  plateColor: '#52323A',
  clawColor: '#FFD9C2',
  clawEdgeColor: '#FFFFFF',
};

// Fodder — charred ember husks. Dimmest signature on the field (weakest enemy),
// a dull smoldering orange so it never competes with the bright ranged/elite tells.
export const FODDER_TANK: TankVisual = {
  hullColor: '#16100A',
  hullStroke: '#6A4326',
  hullHighlight: 'rgba(255, 120, 40, 0.09)',
  hullWidth: 39,
  hullHeight: 31,
  turretColor: '#221710',
  turretStroke: '#9A6336',
  turretRadius: 10,
  turretHighlight: 'rgba(255, 140, 60, 0.18)',
  barrelColor: '#33291F',
  barrelStroke: '#7A5230',
  barrelLength: 21,
  barrelWidth: 6,
  mawColor: '#120A04',
  mawTeethColor: '#BB8855',
  mawInnerColor: '#3A1E08',
  hasMaw: false,
  treadColor: '#100B07',
  treadStroke: '#3A2A1C',
  treadDetailColor: 'rgba(255,120,40,0.07)',
  glowColor: 'rgba(200, 90, 30, 0.42)',
  glowRadius: 17,
  exhaustColor: 'rgba(220, 110, 40, 0.4)',
  eyeColor: '#FF9933',
  eyeGlow: 'rgba(255, 140, 50, 0.65)',
};

// Stinger — acid-green swarm-rusher. Small, fast, fragile. Bright toxic green reads
// unmistakably as "they're coming FAST"; the compact chassis telegraphs low HP.
export const STINGER_TANK: TankVisual = {
  hullColor: '#0C1706',
  hullStroke: '#5BCB2E',
  hullHighlight: 'rgba(124, 255, 77, 0.12)',
  hullWidth: 28,
  hullHeight: 22,
  turretColor: '#12210A',
  turretStroke: '#7CFF4D',
  turretRadius: 7,
  turretHighlight: 'rgba(124, 255, 77, 0.22)',
  barrelColor: '#1E3312',
  barrelStroke: '#66E03A',
  barrelLength: 15,
  barrelWidth: 4,
  mawColor: '#0A1404',
  mawTeethColor: '#9CFF6B',
  mawInnerColor: '#20390E',
  hasMaw: false,
  treadColor: '#0A1305',
  treadStroke: '#2E5A1C',
  treadDetailColor: 'rgba(124,255,77,0.10)',
  glowColor: 'rgba(90, 200, 45, 0.5)',
  glowRadius: 13,
  exhaustColor: 'rgba(124, 255, 77, 0.5)',
  eyeColor: '#B6FF7A',
  eyeGlow: 'rgba(124, 255, 77, 0.75)',
};

// Artillery — sulfur-gold ranged threat. Bright gold signal = "danger at distance",
// the brightest steady tell on the field so the player prioritizes it.
export const ARTILLERY_TANK: TankVisual = {
  hullColor: '#1C1708',
  hullStroke: '#B8901E',
  hullHighlight: 'rgba(255, 215, 0, 0.1)',
  hullWidth: 47,
  hullHeight: 37,
  turretColor: '#2A2108',
  turretStroke: '#FFD700',
  turretRadius: 13,
  turretHighlight: 'rgba(255, 215, 0, 0.22)',
  barrelColor: '#574B28',
  barrelStroke: '#FFCC33',
  barrelLength: 42,
  barrelWidth: 8,
  mawColor: '#181204',
  mawTeethColor: '#CCA94D',
  mawInnerColor: '#332600',
  hasMaw: false,
  treadColor: '#13100A',
  treadStroke: '#5A4A1E',
  treadDetailColor: 'rgba(255,215,0,0.08)',
  glowColor: 'rgba(200, 160, 20, 0.45)',
  glowRadius: 20,
  exhaustColor: 'rgba(255, 200, 40, 0.4)',
  eyeColor: '#FFD700',
  eyeGlow: 'rgba(255, 215, 0, 0.7)',
};

// Charging tell — the steady gold flares to white-hot molten as it winds up to fire,
// a clearly distinct "about to shoot" state against the calm gold base.
export const ARTILLERY_TANK_CHARGING: TankVisual = {
  ...ARTILLERY_TANK,
  hullStroke: '#FF4500',
  turretStroke: '#FFD9A0',
  barrelStroke: '#FF6A1A',
  glowColor: 'rgba(255, 69, 0, 0.85)',
  glowRadius: 36,
  exhaustColor: 'rgba(255, 90, 20, 0.75)',
  eyeColor: '#FFF0C0',
  eyeGlow: 'rgba(255, 120, 30, 0.95)',
};

// =====================================================
// BRUTE TANK — Heavy armored beast
// =====================================================

export const BRUTE_TANK: TankVisual = {
  hullColor: '#2A1A0A',
  hullStroke: '#8B4513',
  hullHighlight: 'rgba(180, 100, 30, 0.12)',
  hullWidth: 66,
  hullHeight: 50,
  turretColor: '#3A2510',
  turretStroke: '#AA6622',
  turretRadius: 18,
  turretHighlight: 'rgba(200, 120, 40, 0.2)',
  barrelColor: '#555544',
  barrelStroke: '#886633',
  barrelLength: 25,
  barrelWidth: 13,
  mawColor: '#1A0A00',
  mawTeethColor: '#CCAA66',
  mawInnerColor: '#442200',
  hasMaw: true,
  treadColor: '#1A0E04',
  treadStroke: '#5C3A1E',
  treadDetailColor: 'rgba(180,100,30,0.1)',
  glowColor: 'rgba(180, 100, 20, 0.5)',
  glowRadius: 26,
  exhaustColor: 'rgba(200, 120, 30, 0.6)',
  eyeColor: '#FF8800',
  eyeGlow: 'rgba(255, 136, 0, 0.7)',
};

export const BRUTE_TANK_CHARGING: TankVisual = {
  ...BRUTE_TANK,
  hullStroke: '#FF6600',
  turretStroke: '#FFAA33',
  glowColor: 'rgba(255, 100, 0, 0.9)',
  glowRadius: 40,
  eyeColor: '#FF2200',
  eyeGlow: 'rgba(255, 34, 0, 0.9)',
};

// =====================================================
// WRAITH TANK — Ghostly phaser
// =====================================================

export const WRAITH_TANK: TankVisual = {
  hullColor: '#0A1A1A',
  hullStroke: '#1A4A4A',
  hullHighlight: 'rgba(0, 255, 200, 0.08)',
  hullWidth: 38,
  hullHeight: 29,
  turretColor: '#0E2828',
  turretStroke: '#2A6666',
  turretRadius: 9,
  turretHighlight: 'rgba(0, 255, 200, 0.15)',
  barrelColor: '#2A3A3A',
  barrelStroke: '#1A4A4A',
  barrelLength: 19,
  barrelWidth: 5,
  mawColor: '#051515',
  mawTeethColor: '#44AAAA',
  mawInnerColor: '#003333',
  hasMaw: false,
  treadColor: '#060E0E',
  treadStroke: '#1A3333',
  treadDetailColor: 'rgba(0,255,200,0.06)',
  glowColor: 'rgba(0, 200, 180, 0.4)',
  glowRadius: 22,
  exhaustColor: 'rgba(0, 200, 180, 0.3)',
  eyeColor: '#00FFCC',
  eyeGlow: 'rgba(0, 255, 204, 0.8)',
};

// =====================================================
// SC-4 MAJOR ENEMIES — distinct silhouettes/palettes
// =====================================================

// FIRESTARTER — a massive smouldering furnace-tank. Deep charcoal iron plating
// with molten-orange seams; reads as "heavy, on fire, do not approach the front".
export const FIRESTARTER_TANK: TankVisual = {
  hullColor: '#241008',
  hullStroke: '#FF5A1E',
  hullHighlight: 'rgba(255, 130, 40, 0.16)',
  hullWidth: 74,
  hullHeight: 58,
  turretColor: '#331608',
  turretStroke: '#FF7A2A',
  turretRadius: 20,
  turretHighlight: 'rgba(255, 150, 60, 0.24)',
  barrelColor: '#4A2A16',
  barrelStroke: '#FF8A3A',
  barrelLength: 30,
  barrelWidth: 18,
  mawColor: '#1A0800',
  mawTeethColor: '#FFC062',
  mawInnerColor: '#5A1E00',
  hasMaw: true,
  treadColor: '#180B04',
  treadStroke: '#6A3418',
  treadDetailColor: 'rgba(255,110,30,0.14)',
  glowColor: 'rgba(255, 90, 20, 0.6)',
  glowRadius: 40,
  exhaustColor: 'rgba(255, 120, 30, 0.7)',
  eyeColor: '#FFD27A',
  eyeGlow: 'rgba(255, 120, 30, 0.95)',
};

// ARES — a lean crimson-and-steel duelist, near player scale. Sharp, menacing,
// deliberately reads like a rival player rig rather than a dumb enemy.
export const ARES_TANK: TankVisual = {
  hullColor: '#1C0A0C',
  hullStroke: '#E23B4E',
  hullHighlight: 'rgba(255, 90, 110, 0.14)',
  hullWidth: 40,
  hullHeight: 30,
  turretColor: '#2A0E12',
  turretStroke: '#FF4D63',
  turretRadius: 11,
  turretHighlight: 'rgba(255, 90, 110, 0.22)',
  barrelColor: '#4A2229',
  barrelStroke: '#FF5C72',
  barrelLength: 24,
  barrelWidth: 6,
  mawColor: '#12060A',
  mawTeethColor: '#FF9AA8',
  mawInnerColor: '#3A0C14',
  hasMaw: false,
  treadColor: '#100608',
  treadStroke: '#4A1E24',
  treadDetailColor: 'rgba(255,80,100,0.10)',
  glowColor: 'rgba(226, 59, 78, 0.5)',
  glowRadius: 20,
  exhaustColor: 'rgba(255, 80, 100, 0.55)',
  eyeColor: '#FF6E82',
  eyeGlow: 'rgba(255, 60, 80, 0.85)',
};

// DARK MATTER — obsidian gunmetal stealth hull, hairline violet seams, no maw, no
// eyes. The in-game body is drawn by Renderer.drawDarkMatterHull; this palette
// feeds the shared fallbacks (bestiary, signature tints, death FX).
export const DARK_MATTER_TANK: TankVisual = {
  hullColor: '#0A0910',
  hullStroke: 'rgba(155, 92, 255, 0.55)',
  hullHighlight: 'rgba(150, 140, 190, 0.08)',
  hullWidth: 56,
  hullHeight: 34,
  turretColor: '#100E18',
  turretStroke: 'rgba(180, 140, 255, 0.5)',
  turretRadius: 11,
  turretHighlight: 'rgba(160, 150, 200, 0.10)',
  barrelColor: '#16131F',
  barrelStroke: 'rgba(180, 140, 255, 0.45)',
  barrelLength: 40,
  barrelWidth: 4,
  mawColor: '#050408',
  mawTeethColor: '#2A2338',
  mawInnerColor: '#0A0910',
  hasMaw: false,
  treadColor: '#050408',
  treadStroke: '#1A1724',
  treadDetailColor: 'rgba(155,92,255,0.08)',
  glowColor: 'rgba(110, 60, 200, 0.35)',
  glowRadius: 10,
  exhaustColor: 'rgba(120, 70, 220, 0.35)',
  eyeColor: 'rgba(0,0,0,0)',
  eyeGlow: 'rgba(0,0,0,0)',
};

// VORTEX — a precise cyan gunner. Cool electric-blue chassis so its shield arc and
// rapid tracers read as a disciplined ranged threat, distinct from the warm enemies.
export const VORTEX_TANK: TankVisual = {
  hullColor: '#06141C',
  hullStroke: '#2AC4FF',
  hullHighlight: 'rgba(90, 210, 255, 0.14)',
  hullWidth: 42,
  hullHeight: 33,
  turretColor: '#0A1E2A',
  turretStroke: '#3ACFFF',
  turretRadius: 11,
  turretHighlight: 'rgba(90, 210, 255, 0.22)',
  barrelColor: '#153542',
  barrelStroke: '#4CD6FF',
  barrelLength: 30,
  barrelWidth: 6,
  mawColor: '#041016',
  mawTeethColor: '#8FE6FF',
  mawInnerColor: '#0A2A38',
  hasMaw: false,
  treadColor: '#040D12',
  treadStroke: '#123540',
  treadDetailColor: 'rgba(60,200,255,0.10)',
  glowColor: 'rgba(42, 196, 255, 0.5)',
  glowRadius: 22,
  exhaustColor: 'rgba(60, 200, 255, 0.45)',
  eyeColor: '#9CEBFF',
  eyeGlow: 'rgba(60, 200, 255, 0.85)',
};

// IGNI — a broad, heavy shotgunner. Amber-and-iron with a fat stubby barrel so the
// silhouette itself screams "close-range spread". Wider than it is deep.
export const IGNI_TANK: TankVisual = {
  hullColor: '#241A06',
  hullStroke: '#F2A81E',
  hullHighlight: 'rgba(255, 200, 70, 0.14)',
  hullWidth: 60,
  hullHeight: 48,
  turretColor: '#332506',
  turretStroke: '#FFB733',
  turretRadius: 16,
  turretHighlight: 'rgba(255, 200, 70, 0.22)',
  barrelColor: '#4A3714',
  barrelStroke: '#FFC24D',
  barrelLength: 20,
  barrelWidth: 20,
  mawColor: '#1A1200',
  mawTeethColor: '#FFD98A',
  mawInnerColor: '#4A3200',
  hasMaw: true,
  treadColor: '#161000',
  treadStroke: '#5A4212',
  treadDetailColor: 'rgba(255,180,40,0.12)',
  glowColor: 'rgba(242, 168, 30, 0.5)',
  glowRadius: 26,
  exhaustColor: 'rgba(255, 180, 40, 0.55)',
  eyeColor: '#FFD27A',
  eyeGlow: 'rgba(255, 170, 40, 0.85)',
};

// SASQUATCH (SC-5) — huge slow mini-boss, industrial olive-brown palette.
export const SASQUATCH_TANK: TankVisual = {
  hullColor: '#1A1D0C',
  hullStroke: '#5A6630',
  hullHighlight: 'rgba(140, 160, 60, 0.12)',
  hullWidth: 72,
  hullHeight: 56,
  turretColor: '#222810',
  turretStroke: '#7A8840',
  turretRadius: 22,
  turretHighlight: 'rgba(140, 170, 70, 0.18)',
  barrelColor: '#3A3F1A',
  barrelStroke: '#8A9950',
  barrelLength: 28,
  barrelWidth: 10,
  mawColor: '#101408',
  mawTeethColor: '#AAB870',
  mawInnerColor: '#2A3014',
  hasMaw: true,
  treadColor: '#0E1008',
  treadStroke: '#3C4420',
  treadDetailColor: 'rgba(130, 150, 55, 0.12)',
  glowColor: 'rgba(140, 165, 50, 0.45)',
  glowRadius: 32,
  exhaustColor: 'rgba(120, 140, 50, 0.55)',
  eyeColor: '#CCDD66',
  eyeGlow: 'rgba(180, 200, 60, 0.8)',
};

// APHID (SC-5) — small fast pack-swarmer, acid-yellow-green palette.
export const APHID_TANK: TankVisual = {
  hullColor: '#0C1A08',
  hullStroke: '#44AA22',
  hullHighlight: 'rgba(100, 220, 50, 0.14)',
  hullWidth: 22,
  hullHeight: 16,
  turretColor: '#102208',
  turretStroke: '#55CC30',
  turretRadius: 7,
  turretHighlight: 'rgba(120, 255, 60, 0.2)',
  barrelColor: '#1A2A10',
  barrelStroke: '#66DD44',
  barrelLength: 10,
  barrelWidth: 3,
  mawColor: '#081208',
  mawTeethColor: '#99FF55',
  mawInnerColor: '#1A2A10',
  hasMaw: false,
  treadColor: '#060A04',
  treadStroke: '#2A4418',
  treadDetailColor: 'rgba(80, 180, 40, 0.12)',
  glowColor: 'rgba(80, 220, 30, 0.5)',
  glowRadius: 10,
  exhaustColor: 'rgba(80, 200, 30, 0.45)',
  eyeColor: '#AAFF44',
  eyeGlow: 'rgba(130, 255, 50, 0.85)',
};

// Infiltrator (Sprint B) — a sleek violet duelist silhouette. Distinct color so it
// is instantly readable on the field versus every other enemy archetype.
export const INFILTRATOR_TANK: TankVisual = {
  hullColor: '#1A0E2A',
  hullStroke: '#7A3FCF',
  hullHighlight: 'rgba(200, 130, 255, 0.12)',
  hullWidth: 40,
  hullHeight: 24,                 // narrow, blade-like chassis
  turretColor: '#241040',
  turretStroke: '#A45CFF',
  turretRadius: 11,
  turretHighlight: 'rgba(210, 150, 255, 0.20)',
  barrelColor: '#3A2060',
  barrelStroke: '#A45CFF',
  barrelLength: 30,               // long, precise rifle
  barrelWidth: 4,
  mawColor: '#120822',
  mawTeethColor: '#C488FF',
  mawInnerColor: '#2A0F4A',
  hasMaw: false,
  treadColor: '#0E0820',
  treadStroke: '#5A2FA0',
  treadDetailColor: 'rgba(180,110,255,0.10)',
  glowColor: 'rgba(160, 80, 255, 0.45)',
  glowRadius: 21,
  exhaustColor: 'rgba(160, 80, 255, 0.3)',
  eyeColor: '#D8A0FF',
  eyeGlow: 'rgba(200, 130, 255, 0.9)',
};

// Telegraph variant — used briefly while the Infiltrator winds up a dash so the
// silhouette flares to a hot magenta, reinforcing the readable tell.
export const INFILTRATOR_TANK_TELEGRAPH: TankVisual = {
  ...INFILTRATOR_TANK,
  hullStroke: '#FF4FD8',
  turretStroke: '#FF6FE0',
  barrelStroke: '#FF6FE0',
  glowColor: 'rgba(255, 80, 216, 0.6)',
  glowRadius: 24,
  eyeColor: '#FFB0F0',
  eyeGlow: 'rgba(255, 120, 224, 1.0)',
};

// ===== Phase 26: Jennifer Boss Tank =====
// Blood crimson + black iron — the apex predator
export const JENNIFER_TANK: TankVisual = {
  hullColor: '#1A0808',
  hullStroke: '#CC2222',
  hullHighlight: 'rgba(255, 50, 50, 0.15)',
  hullWidth: 34,
  hullHeight: 22,
  turretColor: '#2A0A0A',
  turretStroke: '#FF3333',
  turretRadius: 10,
  turretHighlight: 'rgba(255, 80, 80, 0.25)',
  barrelColor: '#3A1010',
  barrelStroke: '#FF3333',
  barrelLength: 26,
  barrelWidth: 4,
  mawColor: '#180505',
  mawTeethColor: '#FF4444',
  mawInnerColor: '#400808',
  hasMaw: true,
  treadColor: '#120505',
  treadStroke: '#882222',
  treadDetailColor: 'rgba(255,50,50,0.12)',
  glowColor: 'rgba(255, 40, 40, 0.45)',
  glowRadius: 28,
  exhaustColor: 'rgba(255, 60, 20, 0.5)',
  eyeColor: '#FF2222',
  eyeGlow: 'rgba(255, 30, 30, 1.0)',
};

// Enraged variant: white-hot molten with pulsing glow
export const JENNIFER_TANK_ENRAGED: TankVisual = {
  ...JENNIFER_TANK,
  hullStroke: '#FF6600',
  turretStroke: '#FF8800',
  barrelStroke: '#FFAA00',
  mawTeethColor: '#FFCC00',
  glowColor: 'rgba(255, 100, 0, 0.7)',
  glowRadius: 36,
  eyeColor: '#FFDD00',
  eyeGlow: 'rgba(255, 200, 0, 1.0)',
};

// Phase-shift telegraph: ghostly shimmer
export const JENNIFER_TANK_PHASE: TankVisual = {
  ...JENNIFER_TANK,
  hullStroke: '#FF00FF',
  turretStroke: '#FF44FF',
  barrelStroke: '#FF44FF',
  glowColor: 'rgba(255, 0, 255, 0.6)',
  glowRadius: 32,
  eyeColor: '#FF88FF',
  eyeGlow: 'rgba(255, 100, 255, 1.0)',
};

// ===== THE TRIAD — Gank Squad boss trio =====
// VANGUARD — heavy cold-steel bruiser with a glowing frontal shield. Reads as
// "tank": big, blue-white, armoured. The shield arc is drawn in the class detail.
export const VANGUARD_TANK: TankVisual = {
  hullColor: '#0C1622',
  hullStroke: '#4FA8E0',
  hullHighlight: 'rgba(120, 200, 255, 0.14)',
  hullWidth: 62,
  hullHeight: 48,
  turretColor: '#12212F',
  turretStroke: '#6FC0F0',
  turretRadius: 16,
  turretHighlight: 'rgba(150, 215, 255, 0.22)',
  barrelColor: '#2A3A48',
  barrelStroke: '#6FC0F0',
  barrelLength: 30,
  barrelWidth: 9,
  mawColor: '#08111A',
  mawTeethColor: '#7FD1FF',
  mawInnerColor: '#0A2436',
  hasMaw: false,
  treadColor: '#08111A',
  treadStroke: '#22394A',
  treadDetailColor: 'rgba(120,200,255,0.09)',
  glowColor: 'rgba(60, 150, 230, 0.5)',
  glowRadius: 26,
  exhaustColor: 'rgba(90, 170, 240, 0.4)',
  eyeColor: '#8FD4FF',
  eyeGlow: 'rgba(120, 200, 255, 0.9)',
};

// STALKER — sleek shadow ambusher. Near-black chassis with a hot magenta core
// that flares when it uncloaks / dashes. Alpha is driven at draw time by cloak.
export const STALKER_TANK: TankVisual = {
  hullColor: '#120818',
  hullStroke: '#B84FE0',
  hullHighlight: 'rgba(210, 130, 255, 0.12)',
  hullWidth: 38,
  hullHeight: 22,
  turretColor: '#1A0A24',
  turretStroke: '#D86FF0',
  turretRadius: 10,
  turretHighlight: 'rgba(230, 150, 255, 0.20)',
  barrelColor: '#2A1440',
  barrelStroke: '#D86FF0',
  barrelLength: 26,
  barrelWidth: 4,
  mawColor: '#0C0614',
  mawTeethColor: '#E088FF',
  mawInnerColor: '#22083A',
  hasMaw: false,
  treadColor: '#0A0512',
  treadStroke: '#3A1C55',
  treadDetailColor: 'rgba(200,110,255,0.10)',
  glowColor: 'rgba(180, 70, 240, 0.5)',
  glowRadius: 20,
  exhaustColor: 'rgba(180, 70, 240, 0.3)',
  eyeColor: '#EEA0FF',
  eyeGlow: 'rgba(220, 120, 255, 0.95)',
};

// WEAVER — support chassis in emerald/teal. Rounded, techy silhouette; its three
// orbit drones + repair pulse are drawn in the class detail.
export const WEAVER_TANK: TankVisual = {
  hullColor: '#08160F',
  hullStroke: '#33D98A',
  hullHighlight: 'rgba(80, 255, 170, 0.12)',
  hullWidth: 42,
  hullHeight: 34,
  turretColor: '#0C2016',
  turretStroke: '#5FE0A8',
  turretRadius: 13,
  turretHighlight: 'rgba(120, 255, 190, 0.20)',
  barrelColor: '#1A3A2A',
  barrelStroke: '#5FE0A8',
  barrelLength: 20,
  barrelWidth: 6,
  mawColor: '#061209',
  mawTeethColor: '#7FF0C0',
  mawInnerColor: '#0A2A1A',
  hasMaw: false,
  treadColor: '#050F0A',
  treadStroke: '#1C3A2A',
  treadDetailColor: 'rgba(80,255,170,0.09)',
  glowColor: 'rgba(40, 210, 130, 0.5)',
  glowRadius: 24,
  exhaustColor: 'rgba(60, 220, 150, 0.35)',
  eyeColor: '#8FFFC8',
  eyeGlow: 'rgba(90, 240, 170, 0.9)',
};

// Legacy compat
export const PLAYER_VISUAL: EntityVisual = {
  type: 'tank', fillColor: '#DC2626', strokeColor: '#FCA5A5',
  strokeWidth: 2, glowColor: 'rgba(220, 38, 38, 0.5)',
  glowRadius: 20, scale: 1, pulseSpeed: 2, pulseAmount: 0.05,
};

export const PLAYER_DASH_VISUAL = {
  trailColor: 'rgba(255, 50, 0, 0.7)',
  trailFadeColor: 'rgba(255, 50, 0, 0)',
  afterimageCount: 7,
  afterimageAlpha: 0.5,
  impactRingColor: 'rgba(255, 100, 0, 0.6)',
  impactRingSize: 50,
  dashLineColor: 'rgba(255, 80, 20, 0.4)',
  dashLineWidth: 3,
  // State-driven dash trail presets (core = bright inner streak, glow = soft
  // outer halo, edge = transparent fade tail). Selected by combat state so the
  // dash reads as a spike in violence, not a flat effect.
  dashTrailPresets: {
    TOXIC_GREEN: { core: 'rgba(190,255,120,0.9)',  glow: 'rgba(90,220,60,0.35)',  edge: 'rgba(120,255,90,0)' },
    AXE_BLOOD:   { core: 'rgba(255,120,90,0.95)', glow: 'rgba(220,30,20,0.4)',   edge: 'rgba(255,40,20,0)' },
    EMBER_SHORT: { core: 'rgba(255,205,110,0.95)', glow: 'rgba(255,110,20,0.4)',  edge: 'rgba(255,120,0,0)' },
  },
};

export const PLAYER_BLOODLUST_VISUAL = {
  fillColor: '#FF0000',
  strokeColor: '#FF6666',
  glowColor: 'rgba(255, 0, 0, 0.8)',
  glowRadius: 35,
  speedLineColor: 'rgba(255, 0, 0, 0.35)',
  speedLineCount: 16,
};

export const ENEMY_VISUALS: Record<string, EntityVisual> = {
  FODDER: { type: 'tank', fillColor: '#6A4326', strokeColor: '#FF9933', strokeWidth: 2, glowColor: 'rgba(200, 90, 30, 0.4)', glowRadius: 12, scale: 1, pulseSpeed: 1.5, pulseAmount: 0.03 },
  FODDER_LOW_HP: { type: 'tank', fillColor: '#991B1B', strokeColor: '#EF4444', strokeWidth: 3, glowColor: 'rgba(239, 68, 68, 0.6)', glowRadius: 18, scale: 1, pulseSpeed: 4, pulseAmount: 0.08 },
  ARTILLERY: { type: 'tank', fillColor: '#B8901E', strokeColor: '#FFD700', strokeWidth: 2, glowColor: 'rgba(200, 160, 20, 0.4)', glowRadius: 15, scale: 1, pulseSpeed: 1, pulseAmount: 0.02 },
  ARTILLERY_CHARGING: { type: 'tank', fillColor: '#FF4500', strokeColor: '#FFD9A0', strokeWidth: 3, glowColor: 'rgba(255, 69, 0, 0.7)', glowRadius: 25, scale: 1.1, pulseSpeed: 8, pulseAmount: 0.1 },
  BRUTE: { type: 'tank', fillColor: '#8B4513', strokeColor: '#D2691E', strokeWidth: 3, glowColor: 'rgba(180, 100, 20, 0.5)', glowRadius: 20, scale: 1.2, pulseSpeed: 0.8, pulseAmount: 0.02 },
  BRUTE_CHARGING: { type: 'tank', fillColor: '#FF6600', strokeColor: '#FF8833', strokeWidth: 3, glowColor: 'rgba(255, 100, 0, 0.8)', glowRadius: 35, scale: 1.3, pulseSpeed: 6, pulseAmount: 0.08 },
  WRAITH: { type: 'tank', fillColor: '#0A2A2A', strokeColor: '#1A6A6A', strokeWidth: 1, glowColor: 'rgba(0, 200, 180, 0.5)', glowRadius: 15, scale: 0.9, pulseSpeed: 3, pulseAmount: 0.06 },
};

// ============================================================
// ENEMY ARCHETYPE IDENTITY MAP
// Player-facing identity for the enemy ecosystem. Internal EnemyType
// enum names are kept stable; this layer teaches the player WHAT each
// threat is and HOW to answer it — so the player can prioritize threats
// (engage the dangerous, not farm the trivial) and read the battlefield.
// label    = the threat's name in the codex / kill feed
// role     = the single "problem" this archetype poses the player
// tier     = relative threat weight (1 trivial fuel .. 4 elite)
// signatureColor = on-screen callout color (matches the tank palette)
// ============================================================
export interface EnemyArchetype {
  label: string;
  role: string;
  tier: number;
  signatureColor: string;
}

export const ENEMY_ARCHETYPES: Record<string, EnemyArchetype> = {
  FODDER: {
    label: 'SWARM',
    role: 'Fuel — devour them to heal and build momentum',
    tier: 1,
    signatureColor: '#FF9933',
  },
  ARTILLERY: {
    label: 'SNIPER',
    role: 'Danger at distance — close the gap or break line of sight',
    tier: 3,
    signatureColor: '#FFD700',
  },
  BRUTE: {
    label: 'HEAVY',
    role: 'Armored charger — bait the charge, then strike the opening',
    tier: 3,
    signatureColor: '#FF8833',
  },
  WRAITH: {
    label: 'HARASSER',
    role: 'Phasing skirmisher — it ignores walls, so you must read it',
    tier: 2,
    signatureColor: '#00FFCC',
  },
  STINGER: {
    label: 'STINGER',
    role: 'Fast swarm — they sprint the gap; break the pack before it closes',
    tier: 2,
    signatureColor: '#7CFF4D',
  },
  INFILTRATOR: {
    label: 'DUELIST',
    role: 'Elite mirror — out-dash it or be hunted',
    tier: 4,
    signatureColor: '#C488FF',
  },
  JENNIFER: {
    label: 'APEX',
    role: 'The hunter becomes the hunted — she reads your momentum and punishes hesitation',
    tier: 5,
    signatureColor: '#FF2222',
  },
  FIRESTARTER: {
    label: 'INFERNO',
    role: 'Heavy furnace — never stand in its flame cone; flank the slow chassis',
    tier: 4,
    signatureColor: '#FF5A1E',
  },
  ARES: {
    label: 'RIVAL',
    role: 'A rival rig — it dodges, mines and kites like a player; out-skill it',
    tier: 4,
    signatureColor: '#E23B4E',
  },
  VORTEX: {
    label: 'GUNNER',
    role: 'Rapid precise cannon behind a front shield — flank around the shield',
    tier: 4,
    signatureColor: '#2AC4FF',
  },
  IGNI: {
    label: 'SCATTERGUN',
    role: 'Heavy shotgunner — lethal up close, harmless at range; keep spacing',
    tier: 4,
    signatureColor: '#F2A81E',
  },
  // SC-5 new enemies
  SASQUATCH: {
    label: 'JUGGERNAUT',
    role: 'Huge slow mini-boss with a chaingun — relentless pressure for the whole match',
    tier: 5,
    signatureColor: '#8AA440',
  },
  APHID: {
    label: 'SWARM PEST',
    role: 'Pack swarmer — one alive will respawn its entire pack',
    tier: 2,
    signatureColor: '#55CC30',
  },
  DARK_MATTER: {
    label: 'DARK MATTER',
    role: 'Lone elite duelist — its death tears open a black hole that drags the whole map',
    tier: 5,
    signatureColor: '#9B5CFF',
  },
};

export const WEAPON_VISUALS: Record<string, WeaponVisual> = {
  MALICE: {
    bulletColor: '#F5A623', bulletGlowColor: 'rgba(245, 166, 35, 0.8)',
    bulletTrailColor: 'rgba(245, 166, 35, 0.5)', bulletSize: 7,
    muzzleFlashColor: '#FDE68A', muzzleFlashSize: 26,
    uiColor: '#F5A623', uiIcon: '⚡', name: 'MALICE',
  },
  HELLSTORM: {
    bulletColor: '#EF4444', bulletGlowColor: 'rgba(239, 68, 68, 0.8)',
    bulletTrailColor: 'rgba(239, 68, 68, 0.5)', bulletSize: 4,
    muzzleFlashColor: '#FCA5A5', muzzleFlashSize: 30,
    uiColor: '#EF4444', uiIcon: '🔥', name: 'HELLSTORM',
  },
  // Phase 33 — Heavy Ordnance: Micro Warhead. Heavy crimson round.
  MICRO_WARHEAD: {
    bulletColor: '#FF2A2A', bulletGlowColor: 'rgba(255, 42, 42, 0.85)',
    bulletTrailColor: 'rgba(255, 90, 40, 0.55)', bulletSize: 9,
    muzzleFlashColor: '#FFD0A0', muzzleFlashSize: 30,
    uiColor: '#FF4530', uiIcon: '💥', name: 'MICRO WARHEAD',
  },
  // Heavy Ordnance variants — shard storm + radiant sun.
  FLECHETTE: {
    bulletColor: '#E8EEF5', bulletGlowColor: 'rgba(210, 230, 255, 0.85)',
    bulletTrailColor: 'rgba(180, 210, 245, 0.5)', bulletSize: 4,
    muzzleFlashColor: '#FFFFFF', muzzleFlashSize: 32,
    uiColor: '#BFD4EC', uiIcon: '✦', name: 'FLECHETTE',
  },
  CALAMITY: {
    bulletColor: '#FFE066', bulletGlowColor: 'rgba(255, 220, 90, 0.9)',
    bulletTrailColor: 'rgba(255, 180, 60, 0.55)', bulletSize: 12,
    muzzleFlashColor: '#FFF6C0', muzzleFlashSize: 34,
    uiColor: '#FFCB2E', uiIcon: '☀', name: 'CALAMITY',
  },
  AMBER: {
    bulletColor: '#1A1024', bulletGlowColor: 'rgba(255, 176, 59, 0.9)',
    bulletTrailColor: 'rgba(200, 120, 255, 0.5)', bulletSize: 10,
    muzzleFlashColor: '#FFB03B', muzzleFlashSize: 30,
    uiColor: '#FFB03B', uiIcon: '◉', name: 'AMBER',
  },
  STORM_CORE: {
    bulletColor: '#CFefff', bulletGlowColor: 'rgba(90, 200, 255, 0.9)',
    bulletTrailColor: 'rgba(120, 220, 255, 0.5)', bulletSize: 9,
    muzzleFlashColor: '#E8FBFF', muzzleFlashSize: 30,
    uiColor: '#4FC8FF', uiIcon: '↯', name: 'STORM CORE',
  },
  CHAINGUN: {
    bulletColor: '#FFAA22', bulletGlowColor: 'rgba(255, 170, 34, 0.85)',
    bulletTrailColor: 'rgba(255, 170, 34, 0.5)', bulletSize: 4,
    muzzleFlashColor: '#FFD060', muzzleFlashSize: 18,
    uiColor: '#FFAA22', uiIcon: '⚙', name: 'CHAINGUN',
  },
  RAILSPIKE: {
    bulletColor: '#00FFD0', bulletGlowColor: 'rgba(0, 255, 208, 0.9)',
    bulletTrailColor: 'rgba(0, 255, 208, 0.55)', bulletSize: 7,
    muzzleFlashColor: '#AAFFF0', muzzleFlashSize: 26,
    uiColor: '#00FFD0', uiIcon: '⟐', name: 'RAILSPIKE',
  },
};

// ===== HEAVY ORDNANCE CATALOG — Ordnance Workbench (Phase 33 / Chunk 3) =====
// Crafting metadata for the 3 LIVE heavy variants. Golden Stars are the sink;
// MICRO_WARHEAD is the free starter. Costs are tuned to ~2-3 strong runs each so
// the choice is earned, not trivial. Aggression funds the arsenal.
export type OrdnanceRarity = 'STANDARD' | 'ELITE' | 'APEX';

/** Rarity presentation — tier label, accent, and pip count for the Forge cards. */
export const ORDNANCE_RARITY: Record<OrdnanceRarity, { label: string; color: string; pips: number }> = {
  STANDARD: { label: 'STANDARD', color: '#8A93A6', pips: 1 },
  ELITE:    { label: 'ELITE',    color: '#7FD1FF', pips: 2 },
  APEX:     { label: 'APEX',     color: '#FFCB2E', pips: 3 },
};

export interface OrdnanceEntry {
  type: PowerWeaponType;
  name: string;
  icon: string;
  /** One-line combat identity (how it converts aggression into domination). */
  tagline: string;
  starCost: number;
  color: string;
  /** Rarity tier — drives the card's pip markers + tier tab. */
  rarity: OrdnanceRarity;
  /** Endgame-only ordnance — shown in the Workshop but locked/unselectable
   *  (no functionality yet). The Black Hole Device is the sole entry. */
  endgameLocked?: boolean;
  /** Warbond price to permanently unlock this ordnance. 0 = free (starter). */
  warbondCost: number;
}

export const ORDNANCE_CATALOG: OrdnanceEntry[] = [
  {
    type: PowerWeaponType.MICRO_WARHEAD,
    name: 'MICRO WARHEAD',
    icon: '💥',
    tagline: 'Heavy crimson round. One committed shot, devastating point-blank AOE.',
    starCost: 0,
    color: '#FF4530',
    rarity: 'STANDARD',
    warbondCost: 0,
  },
  {
    type: PowerWeaponType.FLECHETTE,
    name: 'FLECHETTE',
    icon: '✦',
    tagline: 'Wide shard storm plus a concentrated core lance. Shreds packs on approach.',
    starCost: 0,
    color: '#BFD4EC',
    rarity: 'ELITE',
    warbondCost: 80,
  },
  {
    type: PowerWeaponType.CALAMITY,
    name: 'CALAMITY',
    icon: '☀',
    tagline: 'A slow radiant sun that blooms into an enormous burning nova. Total area denial.',
    starCost: 0,
    color: '#FFCB2E',
    rarity: 'APEX',
    warbondCost: 150,
  },
  {
    type: PowerWeaponType.AMBER,
    name: 'BLACK HOLE DEVICE',
    icon: '◉',
    tagline: 'A collapsing singularity that drags everything into the void. Apex ordnance.',
    starCost: 0,
    color: '#FFB03B',
    rarity: 'APEX',
    warbondCost: 250,
  },
  {
    type: PowerWeaponType.STORM_CORE,
    name: 'STORM CORE',
    icon: '↯',
    tagline: 'A storm node that chains lightning between packs, then blows an EMP nova. Shatters crowds.',
    starCost: 0,
    color: '#4FC8FF',
    rarity: 'APEX',
    warbondCost: 200,
  },
  // CHAINGUN + RAILSPIKE removed from the player catalog (director call, menu rework).
];

// ===== ORDNANCE MODIFIERS (Phase 5) — each ordnance carries a STANDARD default
// and one selectable ALT variant that re-shapes its payload. Re-clicking the
// already-equipped ordnance card in the Arsenal cycles STANDARD <-> ALT. The
// fire behaviour branches on the player's per-ordnance modifier at the push
// site (see game-engine fire* methods); STANDARD stays byte-identical.
export interface OrdnanceModifierDef {
  /** Short ALT name shown on the card + toast (e.g. 'SPLIT WARHEAD'). */
  altName: string;
  /** One-line ALT combat identity, swapped onto the card tagline when active. */
  altTagline: string;
}

export const ORDNANCE_MODIFIERS: Record<PowerWeaponType, OrdnanceModifierDef> = {
  [PowerWeaponType.MICRO_WARHEAD]: {
    altName: 'SPLIT WARHEAD',
    altTagline: 'Three smaller warheads in a tight fan — wider saturation, softer each.',
  },
  [PowerWeaponType.FLECHETTE]: {
    altName: 'SIEGE LANCE',
    altTagline: 'Drop the wide storm — one dense armour-piercing lance that skewers a whole line.',
  },
  [PowerWeaponType.CALAMITY]: {
    altName: 'AIRBURST',
    altTagline: 'Fast round that blooms almost on contact — tighter, instant nova instead of a slow sun.',
  },
  [PowerWeaponType.AMBER]: {
    altName: 'IMPLOSION',
    altTagline: 'Skip the long drag — a brief, violent collapse that hits far harder, right now.',
  },
  [PowerWeaponType.STORM_CORE]: {
    altName: 'OVERLOAD',
    altTagline: 'A short-fused node that strikes twice as fast and far harder — burns out quickly.',
  },
  [PowerWeaponType.CHAINGUN]: {
    altName: 'SIEGE ROTARY',
    altTagline: 'Slower rate, heavier rounds — each hit staggers and pierces. Trades volume for lethality.',
  },
  [PowerWeaponType.RAILSPIKE]: {
    altName: 'TRIPLE SPIKE',
    altTagline: 'Three smaller homing spikes fan outward — wider tracking coverage, lighter per-spike.',
  },
};

// ===== FIELD GADGETS — SHIFT-key abilities (exactly one equipped) =====
export interface GadgetEntry {
  type: GadgetType;
  name: string;
  icon: string;
  /** One-line identity of what the gadget does in the field. */
  tagline: string;
  /** Accent colour used on the Workshop card + wireframe module readout. */
  color: string;
  /** Short control hint shown on the card. */
  keyHint: string;
}

// BULWARK / SKIFF / WIRE-TRACK gadgets removed from the player catalog (director call).
export const GADGET_CATALOG: GadgetEntry[] = [
  {
    type: GadgetType.DRIFT,
    name: 'DRIFT CORE',
    icon: '➰',
    tagline: 'Handbrake slide into a release-boost surge. Momentum is a weapon.',
    color: '#7FD1FF',
    keyHint: 'HOLD SHIFT',
  },
  {
    type: GadgetType.SONAR,
    name: 'SONAR',
    icon: '◎',
    tagline: 'Tap to fire a ping that paints every hostile on the field for a few seconds.',
    color: '#00E5D0',
    keyHint: 'TAP SHIFT',
  },
  {
    type: GadgetType.GRAPPLE,
    name: 'GRAPPLE',
    icon: '⌗',
    tagline: 'Harpoon-yank the chassis toward your aim — a long gap-closer on demand.',
    color: '#C58BFF',
    keyHint: 'TAP SHIFT',
  },
  {
    type: GadgetType.MAGLOCK,
    name: 'MAGLOCK',
    icon: '⚫',
    tagline: 'Hold a magnet field: vacuums scrap in and shoves incoming fire away.',
    color: '#FF8A3D',
    keyHint: 'HOLD SHIFT',
  },
  {
    type: GadgetType.FLASHFRAG,
    name: 'FLASHFRAG',
    icon: '✹',
    tagline: 'Tap a concussion flash — stuns and reveals everything caught in the blast.',
    color: '#FFE24A',
    keyHint: 'TAP SHIFT',
  },
];

/** Tuning for the tap/hold field gadgets (SONAR/GRAPPLE/MAGLOCK/FLASHFRAG). */
export const GADGET_TUNING = {
  SONAR_COOLDOWN: 8,          // seconds between pings
  SONAR_REVEAL_SEC: 4.5,      // how long enemies stay painted
  SONAR_PING_DURATION: 0.9,   // ring animation length
  SONAR_PING_MAX_R: 900,      // ring reach (visual)

  GRAPPLE_COOLDOWN: 5,        // seconds between lunges
  GRAPPLE_DURATION: 0.26,     // seconds of surge
  GRAPPLE_SPEED: 1650,        // lunge velocity (px/s)

  MAGLOCK_RADIUS: 260,        // field radius
  MAGLOCK_SCRAP_PULL: 900,    // px/s^2 pull accel on scrap
  MAGLOCK_BULLET_PUSH: 1400,  // px/s^2 shove on enemy fire inside the field

  FLASHFRAG_COOLDOWN: 7,      // seconds between flashes
  FLASHFRAG_RADIUS: 300,      // stun + reveal radius
  FLASHFRAG_STUN: 2.2,        // seconds of stun on caught enemies
  FLASHFRAG_PING_DURATION: 0.55,

  SKIFF_COOLDOWN: 12,           // seconds between deployments
  SKIFF_LIFE: 8,                // seconds the skiff drone lasts
  SKIFF_FIRE_RATE: 8,           // rounds per second
  SKIFF_DAMAGE: 8,              // per-round damage (low — suppressive)
  SKIFF_RANGE: 350,             // max targeting distance (px)
  SKIFF_BULLET_SPEED: 800,      // round travel speed

  WIRE_TRACK_COOLDOWN: 10,      // seconds between deployments
  WIRE_TRACK_LIFE: 15,          // seconds the trap persists
  WIRE_TRACK_ARM_TIME: 0.6,     // seconds before the trap is armed
  WIRE_TRACK_RADIUS: 120,       // activation + root radius
  WIRE_TRACK_ROOT_DURATION: 2.0,// seconds enemies are rooted
  WIRE_TRACK_BUFF_DURATION: 3.0,// seconds the player speed buff lasts
  WIRE_TRACK_BUFF_SPEED: 1.2,   // speed multiplier granted to the player
};

export const ARTILLERY_LASER_VISUAL = {
  chargeLineColor: 'rgba(251, 191, 36, 0.5)',
  chargeLineWidth: 2,
  chargeLineDashPattern: [5, 5] as number[],
  fireLineColor: '#FBBF24',
  fireLineWidth: 4,
  impactColor: '#FDE68A',
  impactSize: 30,
  projectileColor: '#FBBF24',
  projectileGlowColor: 'rgba(251, 191, 36, 0.9)',
  projectileSize: 8,
};

export const PARTICLE_PRESETS: Record<string, ParticlePreset> = {
  DEVOUR: {
    colors: ['#CC0000', '#EE2222', '#FF4444', '#FF6666', '#FF0000'],
    sizeRange: [3, 8], speedRange: [120, 350], lifeRange: [0.2, 0.7], count: 25, gravity: 0,
  },
  DEVOUR_CHAIN: {
    colors: ['#FF0000', '#FF2200', '#FF5500', '#FF8800', '#FFCC00', '#FFFFFF'],
    sizeRange: [3, 10], speedRange: [180, 500], lifeRange: [0.3, 1.0], count: 45, gravity: 0,
  },
  DEVOUR_CRUNCH: {
    colors: ['#FFFFFF', '#FFCCCC', '#FF8888', '#FF4444'],
    sizeRange: [1, 4], speedRange: [200, 600], lifeRange: [0.1, 0.3], count: 15, gravity: 200,
  },
  ENEMY_HIT: {
    colors: ['#FF9933', '#FFB45A', '#CC6620'],
    sizeRange: [1, 4], speedRange: [80, 200], lifeRange: [0.1, 0.3], count: 8, gravity: 0,
  },
  ENEMY_DEATH: {
    colors: ['#8A4A1E', '#FF9933', '#FFB45A', '#FFE0B0'],
    sizeRange: [2, 7], speedRange: [100, 300], lifeRange: [0.3, 0.8], count: 18, gravity: 200,
  },
  ARTILLERY_DEATH: {
    colors: ['#B8901E', '#FFD700', '#FFCC33', '#FFF0B0'],
    sizeRange: [2, 8], speedRange: [100, 350], lifeRange: [0.3, 0.9], count: 22, gravity: 150,
  },
  MUZZLE_FLASH: {
    colors: ['#FDE68A', '#F59E0B', '#FBBF24', '#FFFFFF'],
    sizeRange: [1, 4], speedRange: [60, 180], lifeRange: [0.04, 0.12], count: 8, gravity: 0,
  },
  // Malice cannon — HEAVY energy burst (exaggerated)
  MALICE_MUZZLE: {
    colors: ['#F5A623', '#FFD700', '#FFFFFF', '#FFA500', '#FFCC44', '#FFE066'],
    sizeRange: [3, 9], speedRange: [150, 420], lifeRange: [0.08, 0.24], count: 22, gravity: 0,
  },
  // Malice smoke wisps — thicker, denser
  MALICE_SMOKE: {
    colors: ['#665533', '#887744', '#AA9955', '#554422', '#443322'],
    sizeRange: [4, 12], speedRange: [20, 70], lifeRange: [0.35, 0.85], count: 7, gravity: -40,
  },
  // Hellstorm shotgun — VIOLENT blast cone (exaggerated)
  HELLSTORM_BLAST: {
    colors: ['#FF2200', '#FF4400', '#FF6600', '#FFAA00', '#FFFFFF', '#FF0000', '#FF3300'],
    sizeRange: [4, 14], speedRange: [250, 700], lifeRange: [0.1, 0.3], count: 35, gravity: 0,
  },
  // Hellstorm smoke cloud — thick and angry
  HELLSTORM_SMOKE: {
    colors: ['#333333', '#444444', '#555555', '#222222', '#666666'],
    sizeRange: [6, 18], speedRange: [40, 130], lifeRange: [0.5, 1.2], count: 14, gravity: -30,
  },
  // BLACK rig — poison smoke cloud (sickly green-black roil)
  POISON_SMOKE: {
    colors: ['#2f5a1f', '#3d7a26', '#1a2e12', '#4a8a2e', '#22331a', '#0d1a08'],
    sizeRange: [8, 22], speedRange: [10, 45], lifeRange: [0.8, 1.8], count: 6, gravity: -12,
  },
  // BLACK rig — poison grenade wet-pop burst
  POISON_BURST: {
    colors: ['#5aa832', '#3d7a26', '#7dff4a', '#2f5a1f', '#1a2e12'],
    sizeRange: [4, 12], speedRange: [60, 200], lifeRange: [0.3, 0.7], count: 20, gravity: 20,
  },
  // Shell casing ejection
  SHELL_CASING: {
    colors: ['#DAA520', '#B8860B', '#FFD700', '#CD853F'],
    sizeRange: [1, 3], speedRange: [80, 200], lifeRange: [0.3, 0.6], count: 2, gravity: 400,
  },
  // Gore spray on enemy hit
  GORE_HIT: {
    colors: ['#8B0000', '#CC0000', '#990000', '#660000', '#FF1111'],
    sizeRange: [1, 4], speedRange: [100, 280], lifeRange: [0.1, 0.35], count: 10, gravity: 200,
  },
  // Gore explosion on enemy death
  GORE_DEATH: {
    colors: ['#8B0000', '#CC0000', '#990000', '#660000', '#440000', '#FF2222', '#BB1111'],
    sizeRange: [2, 8], speedRange: [80, 350], lifeRange: [0.3, 0.9], count: 22, gravity: 250,
  },
  // Gore chunks — rotating bone/metal shards on death
  GORE_CHUNKS: {
    colors: ['#CCCCCC', '#999999', '#DDDDDD', '#888888', '#FF4444'],
    sizeRange: [2, 5], speedRange: [150, 450], lifeRange: [0.2, 0.5], count: 8, gravity: 350,
  },
  // Devour gore burst — visceral
  DEVOUR_GORE: {
    colors: ['#8B0000', '#CC0000', '#FF0000', '#990000', '#FFAA00', '#FF4400'],
    sizeRange: [3, 10], speedRange: [150, 500], lifeRange: [0.15, 0.5], count: 30, gravity: 180,
  },
  // Devour teeth snap sparks
  DEVOUR_SPARKS: {
    colors: ['#FFFFFF', '#FFDDAA', '#FFCC66', '#FFE4B5'],
    sizeRange: [1, 3], speedRange: [200, 600], lifeRange: [0.05, 0.15], count: 12, gravity: 0,
  },
  // Devour bone/enamel shards — pale rotating splinters flung from the crushed hull
  DEVOUR_BONE: {
    colors: ['#F5EFE0', '#E8DEC8', '#D8CBAE', '#FFF8EC', '#CBBE9E'],
    sizeRange: [2, 6], speedRange: [180, 520], lifeRange: [0.25, 0.7], count: 10, gravity: 320,
  },
  // Dash multikill shockwave particles
  DASH_MULTIKILL: {
    colors: ['#FF0000', '#FF3300', '#FF6600', '#FFFFFF', '#FFCC00'],
    sizeRange: [3, 8], speedRange: [200, 500], lifeRange: [0.3, 0.8], count: 35, gravity: 0,
  },
  BLOODLUST_AMBIENT: {
    colors: ['#FF0000', '#DD0000', '#990000'],
    sizeRange: [1, 3], speedRange: [20, 60], lifeRange: [0.5, 1.5], count: 2, gravity: -50,
  },
  // Overdrive ambient — molten orange heat rising off the tank
  OVERDRIVE_AMBIENT: {
    colors: ['#FF8800', '#FF6600', '#FFAA00', '#FFCC33'],
    sizeRange: [1, 4], speedRange: [25, 75], lifeRange: [0.3, 0.9], count: 2, gravity: -70,
  },
  DASH_TRAIL: {
    colors: ['#FF3300', '#FF5500', '#FF8800', '#FFAA00'],
    sizeRange: [3, 7], speedRange: [15, 50], lifeRange: [0.15, 0.4], count: 5, gravity: 0,
  },
  DASH_IMPACT: {
    colors: ['#FF6600', '#FF4400', '#FFFFFF', '#FFCC00'],
    sizeRange: [2, 6], speedRange: [100, 300], lifeRange: [0.1, 0.3], count: 12, gravity: 0,
  },
  // Phase 37 — RAMPAGE trail (hot orange streaks)
  RAMPAGE_TRAIL: {
    colors: ['#FF6600', '#FF8800', '#FFAA00', '#FF4400'],
    sizeRange: [3, 8], speedRange: [20, 70], lifeRange: [0.12, 0.35], count: 7, gravity: 0,
  },
  // Build 4 — Drift sparks (orange/amber tread sparks)
  DRIFT_SPARKS: {
    colors: ['#FFAA00', '#FF8800', '#FFD700', '#FF6600'],
    sizeRange: [2, 5], speedRange: [60, 180], lifeRange: [0.15, 0.4], count: 4, gravity: 200,
  },
  // YELLOW RIG grenade EMP burst — electric arc sparks (cyan/white over amber).
  EMP_SPARKS: {
    colors: ['#7FE7FF', '#BFF4FF', '#FFFFFF', '#FFD23F'],
    sizeRange: [2, 5], speedRange: [140, 420], lifeRange: [0.2, 0.55], count: 30, gravity: 0,
  },
  // Phase 37 — METEOR trail (intense red/white fire)
  METEOR_TRAIL: {
    colors: ['#FF2200', '#FF4400', '#FF6600', '#FFFFFF', '#FFCC00'],
    sizeRange: [4, 10], speedRange: [30, 100], lifeRange: [0.15, 0.45], count: 10, gravity: 0,
  },
  // Phase 37 — METEOR impact explosion
  METEOR_IMPACT: {
    colors: ['#FF2200', '#FF4400', '#FFFFFF', '#FFCC00', '#FF0000'],
    sizeRange: [4, 12], speedRange: [150, 500], lifeRange: [0.15, 0.5], count: 30, gravity: 0,
  },
  // Clutter destruction debris
  CLUTTER_DESTROY: {
    colors: ['#886644', '#AA8866', '#664422', '#CCAA88'],
    sizeRange: [2, 5], speedRange: [60, 180], lifeRange: [0.2, 0.5], count: 6, gravity: 100,
  },

  // ===== Entrance VFX =====
  // Rising embers trailing the falling tank (negative gravity = float upward)
  ENTRANCE_EMBER: {
    colors: ['#FF6600', '#FF3300', '#FFAA00', '#FFCC44', '#FF8800'],
    sizeRange: [2, 6], speedRange: [20, 110], lifeRange: [0.35, 0.85], count: 4, gravity: -70,
  },
  // Massive fiery burst on impact
  ENTRANCE_IMPACT: {
    colors: ['#FFFFFF', '#FFDD66', '#FF8800', '#FF4400', '#FF2200'],
    sizeRange: [3, 11], speedRange: [200, 560], lifeRange: [0.3, 0.75], count: 52, gravity: 80,
  },
  // Dust / debris kicked up radially on landing
  ENTRANCE_DUST: {
    colors: ['#3A2A22', '#5A3A2A', '#2A1A14', '#4A2E20'],
    sizeRange: [6, 16], speedRange: [70, 240], lifeRange: [0.4, 1.0], count: 28, gravity: -20,
  },
  // Flame licks rising off the tank during the settle phase
  ENTRANCE_FLAME: {
    colors: ['#FF6600', '#FF3300', '#FFAA00', '#FFDD66'],
    sizeRange: [3, 8], speedRange: [30, 130], lifeRange: [0.25, 0.6], count: 5, gravity: -150,
  },
  WAVE_CLEAR: {
    colors: ['#FFD700', '#FBBF24', '#F59E0B', '#FFFFFF'],
    sizeRange: [2, 6], speedRange: [50, 200], lifeRange: [0.5, 1.5], count: 30, gravity: -30,
  },
  EXHAUST: {
    colors: ['#FF6600', '#FF4400', '#CC3300', '#993300'],
    sizeRange: [1, 3], speedRange: [20, 60], lifeRange: [0.1, 0.4], count: 2, gravity: -20,
  },
  // Top-speed chassis stream — hotter, faster jet emitted when cruising at max velocity
  TOPSPEED_STREAM: {
    colors: ['#66CCFF', '#99DDFF', '#FFFFFF', '#FFAA33', '#FF6600'],
    sizeRange: [2, 5], speedRange: [120, 280], lifeRange: [0.15, 0.45], count: 4, gravity: 0,
  },
  // Wall debris presets
  CONCRETE_DEBRIS: {
    colors: ['#555555', '#777777', '#999999', '#3A3A3A', '#AAAAAA'],
    sizeRange: [2, 7], speedRange: [80, 280], lifeRange: [0.3, 0.9], count: 18, gravity: 300,
  },
  WOOD_SPLINTER: {
    colors: ['#8B6914', '#A07828', '#C49A3C', '#5C3A1E', '#D4AA50'],
    sizeRange: [1, 5], speedRange: [120, 350], lifeRange: [0.2, 0.7], count: 22, gravity: 250,
  },
  METAL_DEBRIS: {
    colors: ['#8899AA', '#667788', '#AABBCC', '#4A5568', '#CCDDEE'],
    sizeRange: [2, 6], speedRange: [100, 320], lifeRange: [0.3, 0.8], count: 15, gravity: 350,
  },
  GLASS_SHATTER: {
    colors: ['#CCEEFF', '#AADDFF', '#FFFFFF', '#88CCEE', '#DDEEFF'],
    sizeRange: [1, 4], speedRange: [150, 450], lifeRange: [0.15, 0.5], count: 30, gravity: 200,
  },
  WALL_EXPLOSION: {
    colors: ['#FF4400', '#FF6600', '#FF8800', '#FFAA00', '#FFFFFF', '#FF2200'],
    sizeRange: [3, 10], speedRange: [150, 500], lifeRange: [0.3, 1.0], count: 40, gravity: 100,
  },
  WALL_HIT: {
    colors: ['#888888', '#AAAAAA', '#666666'],
    sizeRange: [1, 3], speedRange: [40, 120], lifeRange: [0.1, 0.3], count: 5, gravity: 150,
  },
  // Surface-based impact bursts — chosen by the struck material for tactile feedback.
  METAL_HIT: {
    colors: ['#FFF4C2', '#FFD34D', '#FF9A2E', '#FFFFFF'],
    sizeRange: [1, 2.5], speedRange: [120, 320], lifeRange: [0.08, 0.26], count: 7, gravity: 260,
  },
  CONCRETE_HIT: {
    colors: ['#C7BFB2', '#9A9186', '#7A7168', '#B0A89A'],
    sizeRange: [1.5, 4], speedRange: [30, 110], lifeRange: [0.18, 0.5], count: 7, gravity: 90,
  },
  WOOD_HIT: {
    colors: ['#C98A4B', '#8B5A2B', '#6B4423', '#E0A85E'],
    sizeRange: [1.5, 4], speedRange: [50, 150], lifeRange: [0.2, 0.5], count: 6, gravity: 170,
  },
  GLASS_HIT: {
    colors: ['#CFF3FF', '#9FE0F2', '#FFFFFF', '#7FC9E0'],
    sizeRange: [1, 3], speedRange: [90, 260], lifeRange: [0.15, 0.4], count: 8, gravity: 200,
  },
  DIRT_HIT: {
    colors: ['#6A4A2A', '#4A331E', '#7A5A38', '#3A281A'],
    sizeRange: [2, 5], speedRange: [30, 120], lifeRange: [0.2, 0.55], count: 6, gravity: 120,
  },
  // Wounded-hull smoke trail — world-space puffs left BEHIND a limping enemy so
  // you can read its escape route on the floor, not just a plume stuck to it.
  WOUND_SMOKE: {
    colors: ['#3A3634', '#4A4542', '#2C2927', '#555049'],
    sizeRange: [4, 9], speedRange: [4, 18], lifeRange: [0.9, 1.7], count: 1, gravity: -6,
  },
  // Critically wounded — oil-black smoke shot through with dying embers.
  WOUND_SMOKE_CRIT: {
    colors: ['#241F1C', '#3A322C', '#FF7A28', '#C23A10', '#4A403A'],
    sizeRange: [4, 11], speedRange: [8, 34], lifeRange: [0.8, 1.6], count: 2, gravity: -10,
  },
  BRUTE_DEATH: {
    colors: ['#8B4513', '#D2691E', '#FF8800', '#FFAA33', '#FFFFFF'],
    sizeRange: [3, 10], speedRange: [80, 300], lifeRange: [0.4, 1.2], count: 30, gravity: 250,
  },
  BRUTE_CHARGE_TRAIL: {
    colors: ['#FF6600', '#FF4400', '#CC3300', '#FF8800'],
    sizeRange: [3, 8], speedRange: [20, 80], lifeRange: [0.15, 0.4], count: 4, gravity: 0,
  },
  WRAITH_DEATH: {
    colors: ['#00FFCC', '#00DDAA', '#008877', '#00FFEE', '#FFFFFF'],
    sizeRange: [2, 6], speedRange: [100, 400], lifeRange: [0.2, 0.6], count: 25, gravity: -100,
  },
  WRAITH_PHASE: {
    colors: ['#00DDAA', '#00FFCC', '#005544'],
    sizeRange: [1, 3], speedRange: [10, 40], lifeRange: [0.3, 0.8], count: 2, gravity: -30,
  },
  SCRAP_SPAWN: {
    colors: ['#FFD700', '#FFA500', '#FF8C00', '#CCAA00'],
    sizeRange: [2, 4], speedRange: [80, 200], lifeRange: [0.15, 0.3], count: 6, gravity: 0,
  },
  SCRAP_COLLECT: {
    colors: ['#FFD700', '#FFFFFF', '#FFA500'],
    sizeRange: [1, 3], speedRange: [30, 80], lifeRange: [0.1, 0.25], count: 4, gravity: 0,
  },
  // ── Phase 33 — Power Weapon / Heavy Ordnance ─────────────────────
  WARHEAD_BLAST: {
    colors: ['#FFFFFF', '#FFE0A0', '#FF8C00', '#FF4400', '#FF2200', '#AA1100'],
    sizeRange: [4, 16], speedRange: [200, 720], lifeRange: [0.3, 1.1], count: 70, gravity: 60,
  },
  WARHEAD_BLAST_SMOKE: {
    colors: ['#3A2018', '#55392A', '#1A1410', '#776655'],
    sizeRange: [8, 22], speedRange: [40, 180], lifeRange: [0.6, 1.6], count: 26, gravity: -40,
  },
  WARHEAD_TRAIL: {
    colors: ['#FF6622', '#FF3311', '#FFAA55', '#CC2200'],
    sizeRange: [2, 6], speedRange: [10, 50], lifeRange: [0.15, 0.4], count: 3, gravity: 0,
  },
  POWER_PICKUP_SPAWN: {
    colors: ['#FF5530', '#FF8844', '#FFCC66', '#FFFFFF'],
    sizeRange: [2, 5], speedRange: [90, 230], lifeRange: [0.15, 0.35], count: 8, gravity: 0,
  },
  POWER_PICKUP_COLLECT: {
    colors: ['#FF7744', '#FFFFFF', '#FFAA55'],
    sizeRange: [2, 4], speedRange: [40, 110], lifeRange: [0.12, 0.3], count: 6, gravity: 0,
  },
  // ── Infiltrator (Sprint B) ───────────────────────────────────────
  INFILTRATOR_DASH_TRAIL: {
    colors: ['#A45CFF', '#C488FF', '#7A3FCF', '#E0B0FF'],
    sizeRange: [2, 6], speedRange: [15, 60], lifeRange: [0.15, 0.45], count: 5, gravity: 0,
  },
  INFILTRATOR_SPAWN: {
    colors: ['#A45CFF', '#FF4FD8', '#C488FF', '#FFFFFF'],
    sizeRange: [2, 7], speedRange: [60, 260], lifeRange: [0.3, 0.8], count: 24, gravity: 0,
  },
  INFILTRATOR_DEATH: {
    colors: ['#A45CFF', '#C488FF', '#7A3FCF', '#E0B0FF', '#FFFFFF'],
    sizeRange: [3, 9], speedRange: [100, 400], lifeRange: [0.3, 1.0], count: 32, gravity: -40,
  },
  INFILTRATOR_BACKUP_PULSE: {
    colors: ['#FF4FD8', '#FF6FE0', '#C488FF'],
    sizeRange: [2, 5], speedRange: [40, 140], lifeRange: [0.4, 1.0], count: 6, gravity: 0,
  },
  INFILTRATOR_STEAL: {
    colors: ['#FF4FD8', '#FFFFFF', '#A45CFF'],
    sizeRange: [2, 6], speedRange: [80, 280], lifeRange: [0.2, 0.6], count: 16, gravity: 0,
  },
  JENNIFER_PHASE_SHIFT: {
    colors: ['#FF00FF', '#FF44FF', '#CC00CC', '#FFFFFF'],
    sizeRange: [3, 8], speedRange: [80, 300], lifeRange: [0.3, 0.8], count: 28, gravity: 0,
  },
  JENNIFER_EXECUTE: {
    colors: ['#FF2222', '#FF0000', '#CC0000', '#FF4444'],
    sizeRange: [2, 7], speedRange: [60, 250], lifeRange: [0.2, 0.6], count: 18, gravity: 0,
  },
  JENNIFER_SPAWN: {
    colors: ['#FF2222', '#CC0000', '#FF4444', '#1A0808', '#FFFFFF'],
    sizeRange: [3, 9], speedRange: [80, 320], lifeRange: [0.4, 1.0], count: 30, gravity: 0,
  },
  JENNIFER_DEATH: {
    colors: ['#FF2222', '#FF0000', '#FF6600', '#FFAA00', '#FFFFFF'],
    sizeRange: [4, 12], speedRange: [120, 500], lifeRange: [0.4, 1.2], count: 40, gravity: -50,
  },
  SMOKE_CLOUD: {
    colors: ['#2A2440', '#3A3458', '#1E1A30', '#46406A'],
    sizeRange: [10, 26], speedRange: [4, 18], lifeRange: [1.5, 3.5], count: 3, gravity: -6,
  },
  DECOY_POP: {
    colors: ['#C488FF', '#A45CFF', '#FFFFFF'],
    sizeRange: [2, 5], speedRange: [60, 200], lifeRange: [0.15, 0.4], count: 14, gravity: 0,
  },
};

export const UI_THEME: UITheme = {
  hpBarBg: 'rgba(0, 0, 0, 0.7)',
  hpBarFill: '#CC1111',
  hpBarStroke: '#FF4444',
  hpBarLowFill: '#DD8800',
  hpBarCriticalFill: '#FF2222',
  scoreColor: '#FFFFFF',
  chainColor: '#FFAA00',
  bloodlustColor: '#FF0000',
  weaponActiveColor: '#FFFFFF',
  weaponInactiveColor: 'rgba(255, 255, 255, 0.25)',
  fontFamily: '"JetBrains Mono", "Courier New", monospace',
  titleFont: '"Teko", "Impact", sans-serif',
  headerFont: '"Teko", "Impact", sans-serif',
  bodyFont: '"Rajdhani", "JetBrains Mono", sans-serif',
  diaryFont: '"Caveat", cursive',
  vignetteColor: 'rgba(0, 0, 0, 0.7)',
  bloodlustVignetteColor: 'rgba(255, 0, 0, 0.3)',
  crosshairColor: '#FFFFFF',
  crosshairSize: 14,
  crosshairThickness: 2,
  damageNumberColor: '#FFFFFF',
  damageNumberCritColor: '#FF4444',
  healNumberColor: '#22DD55',
  waveAnnounceBg: 'rgba(0, 0, 0, 0.9)',
  waveAnnounceColor: '#FFFFFF',
  waveAnnounceAccent: '#CC1111',
  killFeedColor: 'rgba(255, 255, 255, 0.7)',
  menuBgGradient1: '#0D0D0D',
  menuBgGradient2: '#1A0E00',
  menuTitleColor: '#FF4500',
  menuTitleGlow: 'rgba(255, 69, 0, 0.85)',
  menuSubtitleColor: 'rgba(255, 215, 0, 0.6)',
};

// =====================================================
// FORGE THEME (Pre-Battle Staging — premium UI)
// =====================================================
// All visual properties for THE FORGE screen. Edit here only.

export const FORGE_THEME = {
  // Background radial gradient (ellipse at 50% 30%)
  bgInner: '#1A1A2E',
  bgMid: '#0A0A12',
  bgOuter: '#050508',
  // Rising ember particles
  particleColor: 'rgba(230, 57, 70, 0.55)',
  particleGlow: 'rgba(230, 57, 70, 0.9)',
  vignetteColor: 'rgba(0, 0, 0, 0.55)',

  // Panels & cards
  panelBg: 'rgba(16, 16, 28, 0.82)',
  panelBorder: 'rgba(255, 255, 255, 0.07)',
  panelInsetHighlight: 'rgba(255, 255, 255, 0.05)',
  cardBg: 'rgba(22, 22, 36, 0.9)',
  cardBgHover: 'rgba(30, 30, 48, 0.95)',
  cardBorder: 'rgba(255, 255, 255, 0.06)',

  // Accents
  accentRed: '#E63946',
  accentRedBright: '#FF5A67',
  accentGold: '#FFB703',
  accentCyan: '#00B4D8',
  sigilPurple: '#C084FC',
  sigilPurpleDeep: '#A855F7',

  // Text
  textPrimary: '#E8E8F0',
  textSecondary: '#A0A0B0',
  textDim: '#6C6C7A',
  textEffect: '#FF7A85',

  // Selection / accent bar
  selectedBg: 'rgba(230, 57, 70, 0.08)',
  selectedBorder: '#E63946',
  accentBarColor: '#E63946',
  accentBarDim: 'rgba(255, 255, 255, 0.12)',

  // Title
  titleColor: '#E63946',
  titleGlow: 'rgba(230, 57, 70, 0.85)',
  subtitleColor: '#A0A0B0',
  subtitleBullet: '#FFB703',

  // Launch / Back buttons
  launchGradTop: '#E63946',
  launchGradBottom: '#C1121F',
  launchGlow: 'rgba(230, 57, 70, 0.7)',
  launchText: '#FFFFFF',
  backText: '#A0A0B0',
  backTextHover: '#E8E8F0',
  backBorder: 'rgba(255, 255, 255, 0.14)',

  // Progress bar gradient (red -> gold)
  progressTrack: 'rgba(255, 255, 255, 0.07)',
  progressGradStart: '#E63946',
  progressGradEnd: '#FFB703',

  // Fonts (loaded via Google Fonts in layout)
  serifFont: '"Cinzel", "Times New Roman", serif',
  displayFont: '"Rajdhani", "JetBrains Mono", sans-serif',
  bodyFont: '"Rajdhani", "JetBrains Mono", sans-serif',
  diaryFont: '"Caveat", cursive',
};

/**
 * BLUEPRINT_THEME — the WORKSHOP's green-neon wireframe schematic language.
 * Cold survey-plate black, phosphor-green grid + contour lines, amber as the
 * live/selected action accent. Replaces the old furnace look for the Workshop.
 */
export const BLUEPRINT_THEME = {
  // Phosphor green (primary line colour) as an "r,g,b" string for rgba().
  green: '57,255,138',
  greenHex: '#39FF8A',
  greenDim: 'rgba(57,255,138,0.32)',
  greenFaint: 'rgba(57,255,138,0.12)',
  greenGlow: 'rgba(57,255,138,0.85)',
  // Amber — the action / selected / equipped accent on the green field.
  amber: '#FFB703',
  amberRGB: '255,183,3',
  amberGlow: 'rgba(255,183,3,0.8)',
  // Cyan — secondary readout accent (drift core, data ticks).
  cyan: '#7FD1FF',
  // Plate / panel fills.
  plate: '#040605',
  panelFill: 'rgba(6,14,11,0.72)',
  panelFillHover: 'rgba(10,22,17,0.86)',
  panelStroke: 'rgba(57,255,138,0.22)',
  panelStrokeBright: 'rgba(57,255,138,0.5)',
  // Text.
  textPrimary: '#DFFFE9', // phosphor white-green
  textSecondary: 'rgba(180,230,200,0.72)',
  textDim: 'rgba(140,180,158,0.5)',
  sealed: '#6C7A72',
  danger: '#FF5A67',
  // Fonts — monospaced technical display for the schematic feel.
  monoFont: '"JetBrains Mono", "Rajdhani", monospace',
  displayFont: '"Rajdhani", "JetBrains Mono", sans-serif',
};

export const ARENA_VISUAL: ArenaVisual = {
  backgroundColor: '#171320',
  floorColor: '#2A2333',
  floorColorEdge: '#161320',
  floorGlowColor: 'rgba(120, 92, 70, 0.30)',
  floorGridColor: 'rgba(200, 120, 90, 0.045)',
  floorGridSpacing: 60,
  borderColor: '#B0442A',
  borderWidth: 4,
  borderGlowColor: 'rgba(255, 110, 60, 0.55)',
  ambientParticleColor: 'rgba(220, 150, 110, 0.10)',
  floorDetailColor: 'rgba(220, 160, 120, 0.03)',
  // Skirmish per-zone floor texturing (Phase 28)
  zoneTextureIntensity: 1.2,
  zoneWashAlpha: 0.36,
  zoneEdgeFeatherAlpha: 0.26,
  zoneEdgeFeatherFrac: 0.14,
  zoneMotifAlpha: 0.55,
  zoneMotifCount: 28,
  zoneCenterPoolAlpha: 0.20,
  floorVignetteAlpha: 0.24,
  floorMajorSeamAlpha: 0.16,
  propShadowAlpha: 0.42,
};

// =====================================================
// ARENA ENVIRONMENT PALETTES — battleground variety
// =====================================================
// Each battleground reskins the floor/border/ambient palette without touching
// layout or geometry. Landscape rendering path is identical — only colours
// change. The base ARENA_VISUAL (rust industrial) stays the CROSSROADS look.
export const ARENA_VISUAL_VARIANTS: Record<string, ArenaVisual> = {
  // CROSSROADS — the reference rust-industrial look (base palette).
  CROSSROADS: { ...ARENA_VISUAL },

  // PIT — volcanic ember. Molten reds, ash-dark floor, hot orange rim.
  PIT: {
    ...ARENA_VISUAL,
    backgroundColor: '#1B0E0A',
    floorColor: '#301813',
    floorColorEdge: '#160A08',
    floorGlowColor: 'rgba(200, 70, 30, 0.34)',
    floorGridColor: 'rgba(255, 110, 60, 0.05)',
    borderColor: '#E0521F',
    borderGlowColor: 'rgba(255, 130, 50, 0.6)',
    ambientParticleColor: 'rgba(255, 150, 80, 0.14)',
    floorDetailColor: 'rgba(255, 140, 80, 0.035)',
  },

  // FOUNDRY — molten steel foundry. Amber-gold heat over cold gunmetal.
  FOUNDRY: {
    ...ARENA_VISUAL,
    backgroundColor: '#14130F',
    floorColor: '#2C2A20',
    floorColorEdge: '#131109',
    floorGlowColor: 'rgba(220, 170, 60, 0.30)',
    floorGridColor: 'rgba(255, 200, 90, 0.05)',
    borderColor: '#C79A2E',
    borderGlowColor: 'rgba(255, 200, 80, 0.55)',
    ambientParticleColor: 'rgba(255, 210, 120, 0.12)',
    floorDetailColor: 'rgba(255, 210, 130, 0.035)',
  },

  // WARREN — toxic acid warren. Sickly green wash, corrosion.
  WARREN: {
    ...ARENA_VISUAL,
    backgroundColor: '#0E1710',
    floorColor: '#1B2A1E',
    floorColorEdge: '#0A140D',
    floorGlowColor: 'rgba(90, 200, 90, 0.26)',
    floorGridColor: 'rgba(120, 255, 120, 0.05)',
    borderColor: '#4FB23A',
    borderGlowColor: 'rgba(120, 255, 100, 0.5)',
    ambientParticleColor: 'rgba(150, 255, 130, 0.12)',
    floorDetailColor: 'rgba(160, 255, 140, 0.035)',
  },

  // GAUNTLET — frozen void gauntlet. Cold blue-violet, cryo haze.
  GAUNTLET: {
    ...ARENA_VISUAL,
    backgroundColor: '#0C1020',
    floorColor: '#1A2036',
    floorColorEdge: '#0A0E1C',
    floorGlowColor: 'rgba(80, 120, 220, 0.26)',
    floorGridColor: 'rgba(120, 160, 255, 0.05)',
    borderColor: '#3A6ED0',
    borderGlowColor: 'rgba(90, 150, 255, 0.55)',
    ambientParticleColor: 'rgba(140, 180, 255, 0.12)',
    floorDetailColor: 'rgba(150, 190, 255, 0.035)',
  },

  // MAW — visceral blood pit. Deep crimson, wet dark floor.
  MAW: {
    ...ARENA_VISUAL,
    backgroundColor: '#170A0C',
    floorColor: '#2A1015',
    floorColorEdge: '#12070A',
    floorGlowColor: 'rgba(180, 30, 50, 0.30)',
    floorGridColor: 'rgba(255, 60, 90, 0.05)',
    borderColor: '#C21D3A',
    borderGlowColor: 'rgba(255, 50, 80, 0.55)',
    ambientParticleColor: 'rgba(255, 90, 110, 0.12)',
    floorDetailColor: 'rgba(255, 100, 120, 0.035)',
  },

  // SPIRE — pale bone cathedral. Cold violet-grey, spectral.
  SPIRE: {
    ...ARENA_VISUAL,
    backgroundColor: '#141020',
    floorColor: '#282438',
    floorColorEdge: '#100C1C',
    floorGlowColor: 'rgba(150, 120, 200, 0.26)',
    floorGridColor: 'rgba(200, 170, 255, 0.05)',
    borderColor: '#8A6FC0',
    borderGlowColor: 'rgba(190, 150, 255, 0.5)',
    ambientParticleColor: 'rgba(210, 180, 255, 0.12)',
    floorDetailColor: 'rgba(215, 190, 255, 0.035)',
  },

  // KENNEL — feral swamp den. Murky olive-brown, rot.
  KENNEL: {
    ...ARENA_VISUAL,
    backgroundColor: '#12130C',
    floorColor: '#25281A',
    floorColorEdge: '#0E0F09',
    floorGlowColor: 'rgba(150, 140, 50, 0.24)',
    floorGridColor: 'rgba(190, 190, 90, 0.05)',
    borderColor: '#8C8A34',
    borderGlowColor: 'rgba(200, 195, 90, 0.5)',
    ambientParticleColor: 'rgba(200, 200, 120, 0.12)',
    floorDetailColor: 'rgba(205, 205, 130, 0.035)',
  },

  // CHOKE_YARD — rusted junkyard throat. Oxidised amber-brown scrap, warm rust
  // haze, corroded copper rim. Feels like a canyon carved out of dead machines.
  CHOKE_YARD: {
    ...ARENA_VISUAL,
    backgroundColor: '#1A120B',
    floorColor: '#2E2114',
    floorColorEdge: '#150E08',
    floorGlowColor: 'rgba(190, 120, 50, 0.30)',
    floorGridColor: 'rgba(230, 150, 70, 0.05)',
    borderColor: '#B5702A',
    borderGlowColor: 'rgba(255, 160, 70, 0.55)',
    ambientParticleColor: 'rgba(230, 170, 100, 0.13)',
    floorDetailColor: 'rgba(235, 175, 110, 0.035)',
  },

  // GARAGE — oil-slick workshop ruin. Cold teal-grey concrete, grease sheen,
  // sickly sodium-lamp cyan glow bleeding through the collapsed roof.
  GARAGE: {
    ...ARENA_VISUAL,
    backgroundColor: '#0C1414',
    floorColor: '#1C2828',
    floorColorEdge: '#0A1010',
    floorGlowColor: 'rgba(60, 170, 170, 0.24)',
    floorGridColor: 'rgba(110, 220, 220, 0.05)',
    borderColor: '#3B9A9A',
    borderGlowColor: 'rgba(90, 220, 220, 0.5)',
    ambientParticleColor: 'rgba(150, 220, 220, 0.11)',
    floorDetailColor: 'rgba(160, 225, 225, 0.03)',
  },

  // SCRAPFIELD — sun-bleached dust flat. Pale ochre desert grit, hazy dun sky,
  // washed-out sand rim. Wide, exposed, and dead quiet.
  SCRAPFIELD: {
    ...ARENA_VISUAL,
    backgroundColor: '#1C160D',
    floorColor: '#342B1B',
    floorColorEdge: '#181207',
    floorGlowColor: 'rgba(200, 165, 90, 0.26)',
    floorGridColor: 'rgba(230, 200, 120, 0.045)',
    borderColor: '#B39147',
    borderGlowColor: 'rgba(235, 195, 110, 0.5)',
    ambientParticleColor: 'rgba(230, 205, 150, 0.13)',
    floorDetailColor: 'rgba(235, 210, 160, 0.035)',
  },

  // COMBAT_ARENA — the handover's industrial-metal yard. Cold gunmetal plate,
  // hazard-amber rim, faint steel-blue grid so the mirrored layout reads clean.
  COMBAT_ARENA: {
    ...ARENA_VISUAL,
    backgroundColor: '#0E1116',
    floorColor: '#20262E',
    floorColorEdge: '#0B0E12',
    floorGlowColor: 'rgba(120, 150, 185, 0.22)',
    floorGridColor: 'rgba(160, 190, 225, 0.06)',
    borderColor: '#D9A23A',
    borderGlowColor: 'rgba(240, 180, 70, 0.5)',
    ambientParticleColor: 'rgba(190, 205, 225, 0.11)',
    floorDetailColor: 'rgba(190, 210, 235, 0.035)',
  },

  // JAWLINE — inside the mouth. Wet gum-crimson floor, bone-ivory rim,
  // a sickly flesh glow pooling in the throat between the fangs.
  JAWLINE: {
    ...ARENA_VISUAL,
    backgroundColor: '#14080A',
    floorColor: '#2C1216',
    floorColorEdge: '#100507',
    floorGlowColor: 'rgba(200, 70, 80, 0.26)',
    floorGridColor: 'rgba(240, 150, 150, 0.04)',
    borderColor: '#E3D6BC',
    borderGlowColor: 'rgba(240, 225, 195, 0.45)',
    ambientParticleColor: 'rgba(240, 200, 190, 0.12)',
    floorDetailColor: 'rgba(245, 205, 195, 0.035)',
  },

  // MOLOCH_SEAL — the furnace altar. Molten black-iron floor bleeding ember
  // light; a searing gold-orange border like a forge on the verge of breaching.
  MOLOCH_SEAL: {
    ...ARENA_VISUAL,
    backgroundColor: '#160A05',
    floorColor: '#2A1409',
    floorColorEdge: '#0F0603',
    floorGlowColor: 'rgba(255, 110, 30, 0.32)',
    floorGridColor: 'rgba(255, 150, 60, 0.06)',
    borderColor: '#E8641A',
    borderGlowColor: 'rgba(255, 130, 40, 0.6)',
    ambientParticleColor: 'rgba(255, 170, 80, 0.14)',
    floorDetailColor: 'rgba(255, 180, 90, 0.04)',
  },
};

/** Resolve the visual palette for an arena id, falling back to the base rust look. */
export function pickArenaVisual(arenaId?: string): ArenaVisual {
  if (arenaId && ARENA_VISUAL_VARIANTS[arenaId]) return ARENA_VISUAL_VARIANTS[arenaId];
  return ARENA_VISUAL;
}

// =====================================================
// COMMANDER CALL-SIGNS
// =====================================================
// The only selectable commander names on the first-launch profile screen.
// The player picks one spelling variant — no free text entry.
export const BAILEY_NAME_VARIANTS: string[] = [
  'Bailey', 'Bayley', 'Bailee', 'Baylee', 'Baileigh', 'Bayleigh', 'Baylie', 'Bailie',
];

// =====================================================
// DIFFICULTY PROFILES
// =====================================================

export interface DifficultyProfile {
  label: string;
  subtitle: string;
  color: string;
  glowColor: string;
  // Multipliers applied on top of base GAME_CONSTANTS
  enemyHpMult: number;
  enemyDamageMult: number;
  enemySpeedMult: number;
  spawnCountMult: number;         // multiplied against wave enemy counts
  fodderDensityMult: number;      // reduces healing availability
  // Player adjustments
  playerHpMult: number;           // applied to PLAYER_HP
  overdriveDrainMult: number;     // faster HP drain in Overdrive
  heatBuildMult: number;          // faster Heat buildup
  aggArmorDurationMult: number;   // shorter armor windows
  // Infiltrator tuning
  infiltratorReactionMult: number;  // <1 = faster reactions
  infiltratorStealFreqMult: number; // >1 = steals more often
  infiltratorAbilityCdMult: number; // <1 = shorter cooldowns
  // Score
  scoreMult: number;
}

export const DIFFICULTY_PROFILES: Record<string, DifficultyProfile> = {
  NORMAL: {
    label: 'NORMAL',
    subtitle: 'Learn the aggression loop',
    color: '#38BDF8',
    glowColor: 'rgba(56, 189, 248, 0.6)',
    enemyHpMult: 1.0,
    enemyDamageMult: 1.0,
    enemySpeedMult: 1.0,
    spawnCountMult: 1.0,
    fodderDensityMult: 1.0,
    playerHpMult: 1.0,
    overdriveDrainMult: 1.0,
    heatBuildMult: 1.0,
    aggArmorDurationMult: 1.0,
    infiltratorReactionMult: 1.0,
    infiltratorStealFreqMult: 1.0,
    infiltratorAbilityCdMult: 1.0,
    scoreMult: 1.0,
  },
  HARD: {
    label: 'HARD',
    subtitle: 'Hell remembers your name',
    color: '#F59E0B',
    glowColor: 'rgba(245, 158, 11, 0.6)',
    enemyHpMult: 1.3,
    enemyDamageMult: 1.25,
    enemySpeedMult: 1.1,
    spawnCountMult: 1.2,
    fodderDensityMult: 0.85,       // 15% fewer fodder → less healing
    playerHpMult: 0.9,
    overdriveDrainMult: 1.3,
    heatBuildMult: 1.25,
    aggArmorDurationMult: 0.8,     // 20% shorter armor
    infiltratorReactionMult: 0.85, // 15% faster reactions
    infiltratorStealFreqMult: 1.3, // steals 30% more often
    infiltratorAbilityCdMult: 0.85,
    scoreMult: 1.5,
  },
  HELL: {
    label: 'HELL',
    subtitle: 'Consume or be consumed',
    color: '#DC2626',
    glowColor: 'rgba(220, 38, 38, 0.8)',
    enemyHpMult: 1.6,
    enemyDamageMult: 1.5,
    enemySpeedMult: 1.2,
    spawnCountMult: 1.4,
    fodderDensityMult: 0.7,        // 30% fewer fodder → scarce healing
    playerHpMult: 0.8,
    overdriveDrainMult: 1.6,
    heatBuildMult: 1.5,
    aggArmorDurationMult: 0.65,    // 35% shorter armor
    infiltratorReactionMult: 0.7,  // 30% faster reactions
    infiltratorStealFreqMult: 1.6, // steals 60% more
    infiltratorAbilityCdMult: 0.7, // 30% shorter ability cooldowns
    scoreMult: 2.5,
  },
};

// =====================================================
// OVERDRIVE TANK VISUAL — player power-state readable
// =====================================================

export const PLAYER_TANK_OVERDRIVE: TankVisual = {
  hullColor: '#3A1500',
  hullStroke: '#FF6600',
  hullHighlight: 'rgba(255, 120, 0, 0.25)',
  hullWidth: 40,
  hullHeight: 30,
  turretColor: '#4A1A00',
  turretStroke: '#FF8800',
  turretRadius: 11,
  turretHighlight: 'rgba(255, 150, 0, 0.4)',
  barrelColor: '#666655',
  barrelStroke: '#FFAA00',
  barrelLength: 24,
  barrelWidth: 7,
  mawColor: '#1A0A00',
  mawTeethColor: '#FFCC66',
  mawInnerColor: '#662200',
  hasMaw: true,
  treadColor: '#1A0E04',
  treadStroke: '#AA5500',
  treadDetailColor: 'rgba(255,120,0,0.18)',
  glowColor: 'rgba(255, 100, 0, 0.85)',
  glowRadius: 40,
  exhaustColor: 'rgba(255, 80, 0, 0.9)',
  eyeColor: '#FFCC00',
  eyeGlow: 'rgba(255, 200, 0, 0.9)',
  variant: 'BREACHER',
  coreColor: '#FFB020',
  coreGlow: 'rgba(255, 160, 20, 1.0)',
  plateColor: '#4A2A1A',
  clawColor: '#FFE0B0',
  clawEdgeColor: '#FFFFFF',
};

// Overdrive + Bloodlust combined — maximum violence
export const PLAYER_TANK_OVERDRIVE_BLOODLUST: TankVisual = {
  hullColor: '#5A0000',
  hullStroke: '#FF3300',
  hullHighlight: 'rgba(255, 50, 0, 0.35)',
  hullWidth: 40,
  hullHeight: 30,
  turretColor: '#660000',
  turretStroke: '#FF5500',
  turretRadius: 11,
  turretHighlight: 'rgba(255, 50, 0, 0.5)',
  barrelColor: '#777766',
  barrelStroke: '#FF6600',
  barrelLength: 24,
  barrelWidth: 7,
  mawColor: '#330000',
  mawTeethColor: '#FF8844',
  mawInnerColor: '#880000',
  hasMaw: true,
  treadColor: '#2A0000',
  treadStroke: '#FF3300',
  treadDetailColor: 'rgba(255,50,0,0.25)',
  glowColor: 'rgba(255, 40, 0, 1.0)',
  glowRadius: 55,
  exhaustColor: 'rgba(255, 50, 0, 1.0)',
  eyeColor: '#FFFF00',
  eyeGlow: 'rgba(255, 255, 0, 1.0)',
  variant: 'BREACHER',
  coreColor: '#FFD060',
  coreGlow: 'rgba(255, 210, 90, 1.0)',
  plateColor: '#5A2A20',
  clawColor: '#FFE8D0',
  clawEdgeColor: '#FFFFFF',
};

// =====================================================
// SLICE G — SKIRMISH CORE LOOP: THREAT TIER LADDER
// One object owns every tier / XP / map number. No magic numbers elsewhere.
// Tier N multipliers are linear from T1: mult = 1 + per * (N - 1).
// =====================================================
export const SKIRMISH_TIERS = {
  MIN_TIER: 1,
  MAX_TIER: 25,               // long ladder — T25 is a multi-session climb
  WAVES_PER_TIER: 2,          // F20 — clear this many waves → tier up (SESSION 75: 3 → 2, PROPOSED)
  HP_PER_TIER: 0.15,          // +15% enemy HP per tier
  DMG_PER_TIER: 0.10,         // +10% enemy damage per tier
  XP_PER_TIER: 0.20,          // +20% Veteran XP multiplier per tier
  BREATHER_SEC: 3,            // gap between a wave clear and the next assault
  BEAST_TIER: 3,              // T3+ opens the beast spawn window (SESSION 75: 5 → 3, PROPOSED)
  // SESSION 75 — EARLY THREAT (all PROPOSED): wave FODDER singles upgrade to a
  // higher-level archetype. Pool level starts at EARLY_LEVEL_BASE and climbs one
  // step per EARLY_LEVEL_TIERS tiers + per EARLY_LEVEL_WAVES waves survived (max 6).
  EARLY_UPGRADE_CHANCE: 0.4,
  EARLY_UPGRADE_PER_TIER: 0.04,
  EARLY_UPGRADE_MAX: 0.75,
  EARLY_LEVEL_BASE: 2,
  EARLY_LEVEL_TIERS: 2,
  EARLY_LEVEL_WAVES: 3,
  // T5+ BEAST — THE GNASHER: an overgrown brute that stalks a wave. It counts
  // toward the wave (the wave can't clear while it lives).
  BEAST_NAME: 'THE GNASHER',
  BEAST_HUE: '#FF2A6D',
  BEAST_CHANCE: 0.4,          // per-wave roll once the window is open
  BEAST_SPAWN_DELAY: 7,       // seconds into the wave before it arrives
  BEAST_HP_MULT: 7,           // × brute HP (then × tier/difficulty scaling)
  BEAST_ARMOR_FRAC: 0.35,     // armour plate = this × max HP, soaked before hull
  BEAST_RADIUS_MULT: 1.9,     // × brute radius
  BEAST_DMG_MULT: 1.8,        // contact/charge damage multiplier
  BEAST_DEVOUR_AT: 0.07,      // boss execution opens in the final 7% of hull HP
  BEAST_SPAWN_MIN_DIST: 750,  // arrives at a map-edge point at least this far away
  BEAST_SCRAP: 10,            // scrap burst on death
  XP_BEAST_KILL: 250,         // Veteran XP (× tier XP multiplier)
  // Veteran XP sources (multiplied by the tier XP multiplier at award time)
  XP_KILL: 4,
  XP_KILL_ELITE_BONUS: 8,
  XP_KILL_HEAVY_BONUS: 6,     // brute / artillery / majors
  XP_WAVE_CLEAR: 40,
  XP_TIER_MILESTONE: 150,     // flat × tier number reached
  XP_DEVOUR_BONUS: 3,         // extra XP when the kill was a devour (predation pays)
  XP_STREAK_TIER: 12,         // × streak tier index (BLOODED=1 … EXTINCTION=6)
  BEAST_FEAST_HEAL: 0.15,     // hull fraction restored when THE GNASHER dies
  WAVE_MILESTONE_EVERY: 10,   // "N WAVES DEEP" callout cadence
  FIRST_WAVE_CALM: true,      // no tornado on a run's first wave
  BEAST_DEBUT_NO_STORM: true, // no tornado on the wave a beast debuts
  SCRAP_VACUUM_SEC: 2.5,      // loose scrap homes in from anywhere after a clear
  RESULTS_INPUT_DELAY: 0.8,   // seconds before the results screen accepts input
  TIER_UP_HEAL: 0.08,         // hull fraction patched on every THREAT TIER climb
  XP_WAVE_MILESTONE: 60,      // bonus XP (× tier mult × waves/10) at each WAVE_MILESTONE_EVERY
  XP_MAX_TIER_BOUNTY: 200,    // at MAX tier, each would-be tier-up pays this × tier mult instead
  // Finite map (F19): the Combat Arena 24×16 seed stamped CELLS_X × CELLS_Y
  TILE_PX: 46,                // F10 — 1 tile = 46px, not 1 unit
  SEED_COLS: 24,
  SEED_ROWS: 16,
  CELLS_X: 3,                 // SESSION 75: 4×4 → 3×3 = 3552×2448 ≈ 1.5× the standard 2400×1600 arena
  CELLS_Y: 3,
  BORDER_PX: 120,             // solid margin outside the stamped grid
  PLAZA_CLEAR_RADIUS: 460,    // centre kept open for the deploy plaza
  EDGE_SPAWN_INSET: 150,      // map-edge spawn ring inset from the border
  EDGE_SPAWN_POINTS: 24,      // points sampled around the edge ring
} as const;

// =====================================================
// STAGE 2 — ENCOUNTER PACING (one block; every value PROPOSED)
// Calmer, more personal fights: fewer bodies at once, staggered arrivals,
// patrols you can stalk, hunters that come for you, small occasional swarms.
// =====================================================
export const ENCOUNTER_PACING = {
  maxConcurrent: 8,         // live non-boss enemies before wave/ambient spawns hold
  spawnInterval: 1.4,       // s minimum gap between arrivals (a swarm arrives as one)
  detectionRange: 420,      // px sight range down the view cone (feeds AWARE_VIEW_DISTANCE)
  patrolShare: 0.6,         // 0..1 share of arrivals that patrol; the rest (0.4) hunt the player
  maxHeavyConcurrent: 1,    // heavy hitters (brute/artillery/majors/elites) alive at once
  swarmChance: 0.15,        // chance a FODDER/STINGER arrival is a small swarm instead of a single
  swarmSize: 3,             // members in that swarm
  telegraphSec: 0.45,       // s windup flash before ranged enemies fire
  patrolRingNear: 700,      // px — patrollers spawn this far from the player…
  patrolRingFar: 1100,      // …up to this far, unaware, on a lazy route
} as const;

// =====================================================
// GAME BALANCE CONSTANTS
// =====================================================

export const GAME_CONSTANTS = {
  ARENA_WIDTH: 2400,
  ARENA_HEIGHT: 1600,

  // ===== AWARENESS SYSTEM (Intimate Predator) =====
  // Enemies start UNAWARE. Combat AI only runs once they reach ALERT.
  // Sneaking up to devour/kill an UNAWARE/SUSPICIOUS enemy = AMBUSH reward.
  AWARE_VIEW_DISTANCE: ENCOUNTER_PACING.detectionRange, // STAGE 2 — was 360
  AWARE_VIEW_HALF_ANGLE: Math.PI / 3.2, // ~56° to each side of facing
  AWARE_HEARING_RADIUS: 200,         // passive proximity hearing (footsteps/engine)
  AWARE_SUSPICION_SIGHT_RATE: 150,   // suspicion/sec when player is in sight cone
  AWARE_SUSPICION_HEAR_RATE: 70,     // suspicion/sec when player is within hearing
  AWARE_SUSPICION_DECAY: 42,         // suspicion/sec lost when nothing sensed
  AWARE_SUSPICIOUS_THRESHOLD: 30,    // suspicion to enter SUSPICIOUS
  AWARE_ALERT_THRESHOLD: 100,        // suspicion to enter ALERT (full detection)
  AWARE_ALERT_MEMORY: 3.2,           // sec to stay ALERT after losing the player
  AWARE_PATROL_SPEED_MULT: 0.4,      // patrol drift speed vs combat speed
  AWARE_INVESTIGATE_SPEED_MULT: 0.65,// investigate speed (SUSPICIOUS)
  AWARE_PATROL_TURN_RATE: 1.1,       // rad/sec facing slew while patrolling
  // Per-type view-distance multiplier — elites are harder to sneak up on
  AWARE_VIEW_MULT_FODDER: 0.9,
  AWARE_VIEW_MULT_ARTILLERY: 1.4,
  AWARE_VIEW_MULT_BRUTE: 1.35,
  AWARE_VIEW_MULT_WRAITH: 1.15,
  AWARE_VIEW_MULT_INFILTRATOR: 1.5,
  // Noise emitted by player actions (added to suspicion of enemies in range)
  NOISE_MALICE: 110,
  NOISE_HELLSTORM: 220,
  NOISE_WARHEAD: 320,
  NOISE_DASH: 95,
  NOISE_DEVOUR: 115,
  NOISE_RADIUS_BASE: 520,            // reference radius for full noise transfer
  // Ambush rewards (predation, not stealth-avoidance)
  AMBUSH_SCORE_MULT: 2.0,            // score multiplier for ambush kills
  AMBUSH_HEAL_BONUS: 8,              // bonus HP on ambush devour
  AMBUSH_CHAIN_BONUS: 1,             // extra chain credit on ambush devour
  AMBUSH_ELITE_SCORE_MULT: 3.0,     // bigger flex: ambushing an elite

  // ===== SKIRMISH MODE — endless open-world =====
  // 3x the arena footprint, carved into a 4-col x 3-row zone grid.
  SKIRMISH_WORLD_WIDTH: 7200,
  SKIRMISH_WORLD_HEIGHT: 4800,
  SKIRMISH_ZONE_COLS: 4,
  SKIRMISH_ZONE_ROWS: 3,

  // ===== SKIRMISH DIRECTOR — Phase 2: Threat Escalation =====
  // Threat accumulates from time + kills + zone bias. Thresholds gate archetypes.
  SKIRM_THREAT_TIME_RATE: 10,      // base threat per second
  SKIRM_THREAT_ZONE_MULT: 15,      // bonus per second × zone.threatBias
  SKIRM_THREAT_KILL_FODDER: 8,
  SKIRM_THREAT_KILL_ARTILLERY: 25,
  SKIRM_THREAT_KILL_BRUTE: 35,
  SKIRM_THREAT_KILL_WRAITH: 30,
  SKIRM_THREAT_KILL_INFILTRATOR: 50,
  SKIRM_THREAT_KILL_JENNIFER: 120,
  // Thresholds (cumulative threat score) gating new archetypes into ambient pool.
  // T0=Fodder only, T1=+Artillery, T2=+Brute, T3=+Wraith, T4=+Infiltrator, T5=+Jennifer
  SKIRM_THRESHOLD_1: 500,   // Artillery unlocked
  SKIRM_THRESHOLD_2: 1200,  // Brute unlocked
  SKIRM_THRESHOLD_3: 2500,  // Wraith unlocked
  SKIRM_THRESHOLD_4: 5000,  // Infiltrator unlocked
  SKIRM_THRESHOLD_5: 9000,  // Jennifer unlocked
  SKIRM_THRESHOLD_MAX: 15000, // everything maxed — cap scaling
  // Spawn scaling
  SKIRM_SOFT_CAP_BASE: 16,        // minimum ambient enemy soft cap (near the player)
  SKIRM_SOFT_CAP_PER_THRESHOLD: 4, // +4 cap per threshold crossed
  SKIRM_SOFT_CAP_MAX: 42,
  SKIRM_SPAWN_INTERVAL_BASE: 1.6,  // seconds between ambient spawns at threat 0
  SKIRM_SPAWN_INTERVAL_MIN: 0.35,  // fastest spawn rate at max threat
  SKIRM_SPAWN_RING_NEAR: 450,      // min spawn distance from player
  SKIRM_SPAWN_RING_FAR: 750,       // max spawn distance from player

  // ===== SKIRMISH COUNCILS — Phase 3: Elite Clusters =====
  // Dormant clusters that wake when the player enters detection range.
  SKIRM_COUNCIL_DETECT_RADIUS: 650,  // px — player enters this range to activate
  SKIRM_COUNCIL_SPAWN_RADIUS: 200,   // px — enemies spawn within this of council center
  SKIRM_COUNCIL_REINFORCE_INTERVAL: 4.5, // seconds between reinforcement waves
  SKIRM_COUNCIL_REINFORCE_COUNT: 2,  // enemies per reinforcement
  SKIRM_COUNCIL_MAX_ALIVE: 8,       // cap on live enemies belonging to one council
  SKIRM_COUNCIL_CLEAR_BONUS_THREAT: 200, // threat bonus for clearing a council
  SKIRM_COUNCIL_CLEAR_BONUS_SCORE: 500,  // score bonus for clearing a council

  // ===== TREAD MARKS (ground tread decals behind the tank) =====
  TREAD_MAX_MARKS: 260,          // pool cap; oldest recycled when full
  TREAD_LIFETIME: 6,             // seconds at full alpha before fading
  TREAD_FADE_DURATION: 3,        // seconds to fully fade out
  TREAD_MIN_DISTANCE: 13,        // px a track must travel before laying the next mark
  TREAD_TRACK_OFFSET: 11,        // px perpendicular offset of each track from center
  TREAD_WIDTH: 11,               // px tread-cleat width (across the track)
  TREAD_LENGTH: 5,               // px tread-cleat length (along travel)
  TREAD_MIN_SPEED: 30,           // px/s below which no marks are laid
  TREAD_SKID_SPEED: 180,         // px/s above which sharp turns count as skids
  TREAD_BASE_INTENSITY: 0.5,     // darkness while cruising
  TREAD_SKID_INTENSITY: 0.95,    // darkness on a hard skidding turn
  TREAD_DASH_INTENSITY: 1.0,     // darkness of a dash gouge
  TREAD_COLOR: '#0E0A07',        // scorched-earth tread color

  // ===== SCAN ABILITY — Phase 4 =====
  SKIRM_SCAN_COOLDOWN: 10,       // seconds between scans
  SKIRM_SCAN_PULSE_DURATION: 2.5, // seconds the pulse/reveal lasts
  SKIRM_SCAN_RADIUS: 800,         // px reveal radius
  SKIRM_SCAN_KEY: 'r',            // keybind (NOT q=weapon swap)

  // Jennifer roaming
  SKIRM_JENNIFER_ROAM_THREAT: 700,  // threat threshold for Jennifer to appear
  SKIRM_JENNIFER_ROAM_SPEED: 90,    // px/s patrol speed
  SKIRM_JENNIFER_RESPAWN_DELAY: 30, // seconds after death before she re-roams

  // ===== SECOND COURSE — SC-1 SKIRMISH ECONOMY (tunable, NOT final) =====
  // COMBAT SCALE: a single index into discrete, readable MODIFIER SETS. The run
  // STARTS tipped in the player's favour (enemies weakened, salvage rich) then
  // swings toward buffing the enemy the longer the run wears on. Applied as
  // discrete step changes announced by chassis/world tells + a brief callout —
  // never a persistent HUD bar. enemyMult drives difficultyMult (HP/speed/
  // damage); spawnMult scales ambient density; salvageMult scales drops.
  SKIRM_SCALE_STEP_TIME: 150,   // seconds of run-time per advance to the next set
  SKIRM_SCALE_SETS: [
    { id: 'FEEDING_GROUND', label: 'FEEDING GROUND', sub: 'THEY ARE WEAK — GORGE',     enemyMult: 0.72, spawnMult: 0.85, salvageMult: 1.5,  tone: '#39ff8a' },
    { id: 'FAIR_HUNT',      label: 'FAIR HUNT',      sub: 'EVEN GROUND',              enemyMult: 1.0,  spawnMult: 1.0,  salvageMult: 1.15, tone: '#8CE6B0' },
    { id: 'THEY_ADAPT',     label: 'THEY ADAPT',     sub: 'THE HORDE HARDENS',        enemyMult: 1.28, spawnMult: 1.18, salvageMult: 1.0,  tone: '#FFB703' },
    { id: 'OUTNUMBERED',    label: 'OUTNUMBERED',    sub: 'PRESSURE MOUNTS',          enemyMult: 1.55, spawnMult: 1.35, salvageMult: 0.92, tone: '#FF8A3D' },
    { id: 'APEX_HELL',      label: 'APEX HELL',      sub: 'CONSUME OR BE CONSUMED',    enemyMult: 1.9,  spawnMult: 1.6,  salvageMult: 0.85, tone: '#FF2D2D' },
  ] as { id: string; label: string; sub: string; enemyMult: number; spawnMult: number; salvageMult: number; tone: string }[],

  // SALVAGE BANKING: kills drop salvage motes -> CARRIED (at-risk). Bank points
  // across the world convert CARRIED -> BANKED (safe). Death loses carried
  // unless spent on a pre-purchase; banked pays out as Warbonds at run end.
  SKIRM_SALVAGE_PER_KILL: 3,        // base salvage per ambient kill
  SKIRM_SALVAGE_ELITE_BONUS: 8,     // extra for elites
  SKIRM_SALVAGE_COUNCIL_BONUS: 14,  // extra for council members
  SKIRM_SALVAGE_MOTE_MAGNET: 260,   // px magnet range for salvage motes
  SKIRM_SALVAGE_MOTE_SPEED: 660,    // px/s pull toward player
  SKIRM_SALVAGE_MOTE_LIFETIME: 16,  // s before a mote despawns
  SKIRM_SALVAGE_MOTE_COLLECT: 34,   // px collect radius
  SKIRM_BANK_RADIUS: 200,           // px proximity to a bank point to deposit
  SKIRM_BANK_RATE: 60,              // salvage/second deposited while parked
  SKIRM_BANK_WARBOND_DIV: 10,       // banked salvage / this = warbonds at run end
  SKIRM_BANK_POINTS: [              // fixed world drop points (7200x4800 world)
    { x: 3600, y: 2400, tier: 'SAFE'  },  // central Ash Flats — low risk
    { x: 1200, y: 1150, tier: 'DEEP'  },  // trench corner
    { x: 6000, y: 1150, tier: 'DEEP'  },  // furnace/citadel corner
    { x: 3600, y: 4050, tier: 'FRONT' },  // south approach
  ] as { x: number; y: number; tier: string }[],

  // DEATH PRE-PURCHASE: on death, spend CARRIED salvage to pre-buy a modifier
  // that applies to the NEXT skirmish run. A gambler who never banks converts
  // their whole carried stack into a head start, so risk stays symmetric with a
  // banker (who converts banked salvage to Warbonds instead).
  SKIRM_PREPURCHASE_OPTIONS: [
    { id: 'IRON_HIDE',      label: 'IRON HIDE',      desc: '+25% MAX HULL',         cost: 120, kind: 'hp',          value: 0.25 },
    { id: 'HOT_LOADS',      label: 'HOT LOADS',      desc: '+20% DAMAGE',           cost: 160, kind: 'damage',      value: 0.20 },
    { id: 'FEEDING_FRENZY', label: 'FEEDING FRENZY', desc: 'STAY WEAK-PREY LONGER',  cost: 200, kind: 'scale_delay', value: 120 },
  ] as { id: string; label: string; desc: string; cost: number; kind: string; value: number }[],

  // ===== GOLDEN STARS ECONOMY (Phase 1 foundation — cap-ready, NO values locked) =====
  // Finite campaign currency (school-approval motif). Cap is intentionally null
  // (uncapped) in Phase 1 per the deferral list; the award path already clamps
  // to this value so a real cap can be dropped in later with zero refactor.
  GOLDEN_STAR_CAP: null as number | null,
  // Flat baseline star granted just for completing a mission/run (participation).
  STAR_MISSION_BASELINE: 1,
  // Performance stars = round(computeStarAward / this divisor) so run stats add a
  // modest, tunable bonus on top of the baseline (value NOT final).
  STAR_PERFORMANCE_DIVISOR: 40,

  // ===== DEPLOY MAP ECONOMY — Warbonds & Boss Meter (values NOT final) =====
  // Boss Meter capacity: fills across completed missions, then unlocks the boss.
  BOSS_METER_MAX: 100,
  // Bosses can be executed by devour only in their final 7% of hull health.
  BOSS_EXECUTION_HP_FRAC: 0.07,
  // Base Warbonds paid for finishing a mission (before the TEETH.REWARD_MULT multiplier).
  WARBOND_MISSION_BASE: 40,
  // Base Boss-Meter points a mission contributes (before the TEETH.REWARD_MULT multiplier).
  BOSS_METER_MISSION_BASE: 30,
  // The boss node itself pays a big Warbond bounty on defeat.
  BOSS_WARBOND_BOUNTY: 300,

  // Player
  PLAYER_RADIUS: 20,
  PLAYER_HP: 175,   // Stage 1: base 100 × 1.75
  PLAYER_SPEED: 250,
  PLAYER_DASH_SPEED: 860,   // Dash-Chain pass — brisker strike (was 780)
  PLAYER_DASH_DURATION: 0.19,  // Dash-Chain pass — snappier, less float (was 0.22)
  PLAYER_DASH_COOLDOWN: 0.78,  // Dash-Chain pass — dash>dash combos are the core loop (was 1.4)
  MUNITIONS_HOLD_THRESHOLD: 0.35,  // seconds holding RMB before munitions fires (below = shotgun)
  PLAYER_RECOIL_DECAY: 8,

  // Movement physics — anti-drift tuning
  PLAYER_ACCELERATION: 1800,    // px/s² — peak accel once fully spooled up
  PLAYER_FRICTION: 9,           // deceleration multiplier when no input (lower = heavier glide carry)
  PLAYER_TURN_TRACTION: 0.92,   // velocity retention when changing direction (1=no loss, 0=instant stop)

  // Momentum / mass feel — progressive acceleration curve (heavier launch, builds momentum)
  // Momentum v2: "7-second rule" — throttle (steam) ramps 0->1 over MOMENTUM_RAMP_SEC of continuous movement.
  PLAYER_THROTTLE_RAMP: 0.112,      // Dash-Chain pass — slower passive spool-up; speed is EARNED via dash chains (was 0.157)
  PLAYER_THROTTLE_DECAY: 3.5,       // throttle decay/s once input released (gated by chain-link buffer)
  PLAYER_ACCEL_MIN_FACTOR: 0.4,     // accel multiplier at zero throttle (sluggish from stationary)
  PLAYER_TOP_SPEED_THRESHOLD: 0.9,  // throttle fraction that counts as "max momentum" / top speed
  MOMENTUM_RAMP_SEC: 9.5,           // Dash-Chain pass — reference seconds of continuous movement to full combat speed (was 7.0)
  MOMENTUM_SPEED_FLOOR: 0.5,        // fraction of max speed available at zero momentum (cold launch)
  CHAIN_LINK_BUFFER: 0.75,          // seconds a kill/dash preserves momentum without decay (link window)

  // ===== DRIFT-BOOST (Build 4) =====
  // Shift + turning at speed = handbrake drift that charges boost. Release = burst forward.
  // Replaces dash as the primary repositioning tool — dash becomes a precise strike commitment.
  DRIFT_MIN_SPEED: 80,              // minimum speed to initiate drift (must be moving)
  DRIFT_TURN_RATE: 6.5,             // rad/s — how fast the tank can rotate during drift
  DRIFT_FRICTION: 0.45,             // velocity retention during drift (sliding, not gripping)
  DRIFT_BOOST_CHARGE_RATE: 1.8,     // boost charge per second of drifting (0..1)
  DRIFT_BOOST_MAX: 1.0,             // max boost charge
  DRIFT_BOOST_SPEED_MULT: 2.2,      // speed multiplier on boost release (surge forward)
  DRIFT_BOOST_DURATION: 0.35,       // seconds the boost surge lasts
  DRIFT_BOOST_DECAY: 4.0,           // boost speed decays per second during surge
  DRIFT_SPARK_INTERVAL: 0.04,       // seconds between drift spark particles
  DRIFT_SLIDE_TRACTION: 0.7,        // lateral velocity retention (sideways slide amount)
  // ===== BULWARK gadget — braced deflector cell =====
  BULWARK_DRAIN_RATE: 0.5,          // charge spent per second while braced (0..1) → ~2s full brace
  BULWARK_RECHARGE_RATE: 0.32,      // charge regained per second when not bracing → ~3s full refill
  BULWARK_MIN_ACTIVATE: 0.12,       // must have at least this charge to (re)raise the brace
  BULWARK_MOVE_FRICTION: 0.14,      // velocity retained per frame while braced (near-total stop)
  FIRE_CHARGE_MULTIPLIER: 3.0,      // impact/score multiplier for a max-momentum + overdrive fire-charge dash
  FIRE_CHARGE_CHAIN_GATE: 1.6,      // chain multiplier required for fire-charge dash (raised — must earn it)
  // ===== Chain Multiplier (Momentum Pivot) =====
  CHAIN_MULT_PER_DASH: 0.025,       // Phase 38 — 4x slower chain build (was 0.10)
  CHAIN_MULT_PER_KILL: 0.045,       // Phase 38 — 4x slower chain build (was 0.18)
  CHAIN_MULT_CAP: 3.0,              // maximum chain multiplier (raised from 1.6 — METEOR ceiling)
  CHAIN_MULT_DECAY_DELAY: 1.0,      // seconds of inactivity before chain mult starts decaying (tighter from 1.25)
  CHAIN_MULT_DECAY_RATE: 0.80,      // Phase 38 — aggressive decay punishes hesitation (was 0.65)

  // ===== RAMPAGE & METEOR STATES (Phase 37) =====
  RAMPAGE_CHAIN_GATE: 2.1,          // Phase 39 — RAMPAGE earned deeper into chain (was 1.8)
  RAMPAGE_DASH_CD_MULT: 0.60,       // Phase 39 — less CD reduction (was 0.5)
  RAMPAGE_SPEED_MULT: 1.15,         // Phase 39 — incremental, not instant power (was 1.25)
  RAMPAGE_DASH_SPEED_MULT: 1.20,    // Phase 39 — subtle edge, not a cheat code (was 1.35)
  METEOR_CHAIN_GATE: 2.8,           // chain mult threshold to CHARGE pinball strike (near cap)
  PINBALL_STRIKE_DURATION: 1.2,     // Phase 38 — duration of the pinball strike dash (seconds)
  METEOR_DASH_CD_MULT: 0.2,         // dash cooldown nearly eliminated in METEOR
  METEOR_SPEED_MULT: 1.5,           // extreme movement speed during METEOR
  METEOR_DASH_SPEED_MULT: 1.8,      // extreme dash speed during METEOR
  METEOR_HOMING_RANGE: 500,         // px range for auto-homing toward nearest enemy during dash
  METEOR_HOMING_STRENGTH: 8.0,      // angular correction rate (rad/s) for homing
  METEOR_IMPACT_DAMAGE: 400,        // AOE damage on meteor dash impact
  METEOR_IMPACT_RADIUS: 280,        // AOE radius of meteor impact
  METEOR_BOSS_DAMAGE_CAP: 0.15,     // max fraction of boss HP dealt per meteor impact (non-lethal)
  METEOR_IMPACT_SHAKE: 18,          // screen shake intensity on meteor impact
  METEOR_IMPACT_HITSTOP: 0.12,      // hitstop duration on meteor impact
  // ===== HELLFALL — dynamic skirmish meteor storm (world-space event) =====
  HELLFALL_FIRST_DELAY: 45,         // seconds into a skirmish before the first storm can trigger
  HELLFALL_COOLDOWN: 70,            // seconds of calm between storms
  HELLFALL_DURATION: 9,             // how long a storm rains meteors
  HELLFALL_SPAWN_INTERVAL: 0.55,    // seconds between meteor spawn ticks during a storm
  HELLFALL_SPAWN_BURST: 2,          // meteors dropped per spawn tick
  HELLFALL_TELEGRAPH: 1.15,         // seconds a shadow/ring warns before impact
  HELLFALL_IMPACT_RADIUS: 150,      // world-space blast radius per meteor
  HELLFALL_DAMAGE_ENEMY: 190,       // damage to a normal enemy caught in the blast
  HELLFALL_BOSS_FRACTION: 0.05,     // fraction of maxHp dealt to Jennifer / bosses per hit
  HELLFALL_DAMAGE_PLAYER: 26,       // damage to the player if caught (dodgeable)
  HELLFALL_SHAKE: 12,               // screen shake per impact
  HELLFALL_SPREAD: 620,             // fallback scatter radius around the player when no enemies
  HELLFALL_CLUSTER_BIAS: 0.6,       // chance a meteor targets near a live enemy vs. open scatter
  // ===== STORM CHARGE — beneficial lightning crash (world-space event) =====
  // Looks like a meteor crash but crackles with lightning. The player WANTS to
  // stand in the ring: catching the strike OVERCHARGES the rig — instant free Q
  // charge plus a 5s crackling aura that chains lightning to nearby enemies.
  // Runs in the same arenas as HELLFALL (skirmish + base missions, not bosses).
  STORM_CHARGE_FIRST_DELAY: 32,     // seconds before the first storm charge can drop
  STORM_CHARGE_COOLDOWN: 58,        // seconds of calm between storm charges
  STORM_CHARGE_TELEGRAPH: 1.35,     // seconds the lightning ring warns before the strike lands
  STORM_CHARGE_IMPACT_RADIUS: 135,  // catch-zone radius — stand inside to overcharge
  STORM_CHARGE_ENEMY_DAMAGE: 120,   // damage to enemies caught in the crash
  STORM_CHARGE_BOSS_FRACTION: 0.04, // fraction of maxHp dealt to Jennifer / bosses
  STORM_CHARGE_SHAKE: 11,           // screen shake on strike
  STORM_CHARGE_SPREAD_MIN: 240,     // nearest a charge lands from the player
  STORM_CHARGE_SPREAD_MAX: 560,     // farthest a charge lands from the player
  STORM_CHARGE_BURST: 1,            // charges dropped per event
  STORM_OVERCHARGE_DUR: 5,          // seconds the overcharge aura lasts on catch
  STORM_AURA_TICK: 0.32,            // seconds between aura chain-lightning zaps
  STORM_AURA_DMG_MULT: 1.1,         // aura zap damage relative to STORM_STRIKE_DAMAGE
  // ===== TORNADO — wandering per-wave arena hazard (world-space) =====
  // Rolls once per wave; wanders the arena, grinds + pulls anything in its
  // funnel, and dissipates when the wave is cleared. Hurts everyone.
  TORNADO_SPAWN_CHANCE: 0.25,       // 0..1 chance a tornado spawns when a wave starts
  TORNADO_SPEED: 130,               // px/s drift speed across the arena
  TORNADO_WANDER_INTERVAL: 3,       // s before it picks a new wander target
  TORNADO_RADIUS: 150,              // px radius of the deadly wind
  TORNADO_TICK: 0.1,                // s between damage/pull ticks
  TORNADO_DPS_ENEMY: 100,           // damage/s to regular enemies inside the funnel
  TORNADO_DPS_PLAYER: 18,           // damage/s to the player (player HP is ~100)
  TORNADO_BOSS_DPS_FRACTION: 0.01,  // fraction of boss/Jennifer maxHp per second
  TORNADO_PULL_ENEMY: 700,          // px/s² pull toward the eye on enemies
  TORNADO_PULL_PLAYER: 380,         // px/s² pull toward the eye on the player
  TORNADO_SPINUP: 1.6,              // s telegraph while it forms (harmless)
  TORNADO_FADE: 0.5,                // s dissipate after the wave ends (harmless)
  TORNADO_SPIN: 720,                // deg/s visual spin
  TORNADO_SPAWN_MIN_DIST: 520,      // px minimum spawn distance from the player
  TORNADO_WALL_DPS: 60,             // raw dmg/s to walls (MELEE matrix: wood x1.5, concrete x0.5, metal x0.3)
  TORNADO_FEED_GROW: 7,             // px radius gained per prop/wall it destroys
  TORNADO_MAX_RADIUS: 230,          // cap on how big a well-fed funnel gets
  TORNADO_FEED_ANNOUNCE: 4,         // props eaten before the "FEEDING" callout
  TORNADO_SKIRMISH_FIRST_DELAY: 75, // s into a skirmish before the first tornado
  TORNADO_SKIRMISH_COOLDOWN: 95,    // s between skirmish tornadoes (counted while none active)
  TORNADO_SKIRMISH_LIFETIME: 32,    // s a skirmish tornado lives before burning out
  OUTPOST_SCRAP: 2,                 // loose scrap seeded at each open outer-field outpost
  // ===== ACTION DENSITY (no hide-and-seek: enemies come in clusters, and they come to YOU) =====
  WAVE_DENSITY_MULT: 1.45,          // × count for swarm archetypes (FODDER / STINGER / WRAITH) in every wave table
  PACK_INTERVAL: 0.55,              // s between packs of the same group (was 0.9) — the arena fills fast
  PACK_ANCHOR_NEAR: 560,            // px — packs arrive in a ring around the player, just off-screen…
  PACK_ANCHOR_FAR: 820,             // …instead of at a random far edge of the map
  ACTION_NEAR_RADIUS: 760,          // px — "in the fight" radius around the player
  ACTION_MIN_NEARBY: 6,             // fewer than this many foes in the fight → the rest converge on you
  ACTION_CONVERGE_INTERVAL: 1.2,    // s between convergence checks
  SKIRM_PACK_MIN: 3,                // skirmish ambient spawns arrive as packs, never singles
  SKIRM_PACK_MAX: 5,
  SKIRM_PACK_INTERVAL_MULT: 2.2,    // ambient interval stretch to compensate for pack size
  SKIRM_CAP_RADIUS: 1700,           // px — soft cap counts only enemies near the player (stragglers don't starve the fight)
  SKIRM_HARD_CAP: 70,               // absolute live-enemy ceiling in skirmish
  // ── Handover win sweep (session 26) ──
  TORNADO_TALLY_MIN_KILLS: 2,       // kills needed before the storm brags on exit
  TORNADO_FEED_LINGER: 2,           // s of life a skirmish storm gains per prop eaten
  TORNADO_DEBRIS_PER_PROP: 2,       // chunks hurled out per prop eaten
  TORNADO_DEBRIS_SPEED: 520,        // px/s launch speed of hurled debris
  TORNADO_DEBRIS_LIFE: 1.4,         // s debris stays lethal
  TORNADO_DEBRIS_DAMAGE: 35,        // dmg per debris hit on an enemy
  TORNADO_DEBRIS_BOSS_FRACTION: 0.005, // fraction of boss maxHp per debris hit
  TORNADO_DEBRIS_PLAYER_DAMAGE: 8,  // dmg per debris hit on the player
  TORNADO_DEBRIS_WALL_DAMAGE: 30,   // dmg when debris shatters on cover
  CHAIN_WINDOW: 1.2,                // s between blasts to keep a chain alive
  CHAIN_REACTION_SCORE: 40,         // score × chain length at milestones
  CHAIN_FUSE_MIN: 0.12,             // s staggered fuse for chained explosives
  CHAIN_FUSE_MAX: 0.32,
  BARREL_WALL_DAMAGE: 90,           // barrel blast damage to cover
  CLUTTER_SCRAP_CHANCE: 0.5,        // chance a smashed prop drops scrap
  METEOR_WALL_DAMAGE: 120,          // meteor impact damage to cover
  CRUSHER_WALL_DPS: 80,             // grind crusher damage to cover per second
  // ===== THE GRIND — dynamic skirmish rolling-crusher event (world-space) =====
  // Second dynamic arena event (sibling to HELLFALL). Instead of point-AoE from
  // the sky, spiked scrap-drums roll across the arena in telegraphed lanes:
  // sidestep the lane or get flattened. Crushes the horde & clutter it rolls
  // over, chip-caps bosses, shoves everything out of the lane. Skirmish-only,
  // pauses for full bosses, mutually exclusive with an active HELLFALL storm.
  GRIND_FIRST_DELAY: 60,            // seconds into a skirmish before the first grind can trigger
  GRIND_COOLDOWN: 78,              // seconds of calm between grinds
  GRIND_DURATION: 8.5,            // how long a grind keeps sending drums
  GRIND_SPAWN_INTERVAL: 1.9,      // seconds between drum launches during a grind
  GRIND_SPAWN_BURST: 1,           // drums launched per spawn tick
  GRIND_TELEGRAPH: 1.35,          // seconds the lane warns before the drum rolls
  GRIND_SPEED: 540,               // px/s the drum rolls across the arena
  GRIND_HALF_WIDTH: 92,           // half-height of the crushed lane band (px)
  GRIND_DRUM_THICKNESS: 58,       // half-length of the drum's crushing zone along travel (px)
  GRIND_DAMAGE_INTERVAL: 0.1,     // seconds between damage pulses to things in the drum
  GRIND_DAMAGE_ENEMY: 70,         // per-pulse damage to a normal enemy under the drum
  GRIND_BOSS_FRACTION: 0.012,     // fraction of maxHp per pulse to Jennifer / bosses (chip cap)
  GRIND_DAMAGE_PLAYER: 15,        // per-pulse damage to the player if caught (dodgeable)
  GRIND_KNOCKBACK: 300,           // impulse shoving tanks out of the lane
  GRIND_SHAKE: 6,                 // ambient screen shake while a drum rolls near
  // ===== Dash impulse split (Momentum Pivot) =====
  DASH_STOP_IMPULSE_FACTOR: 0.88,   // Dash-Chain pass — dash is CONSISTENT regardless of throttle (was 0.615)
  // Momentum-driven dash — distance/impact scales with current velocity
  DASH_MOMENTUM_BONUS: 0.12,        // Dash-Chain pass — momentum barely changes dash length (was 0.3)
  DASH_MOMENTUM_DURATION_BONUS: 0.08,// Dash-Chain pass — near-fixed dash duration (was 0.2)
  DASH_TOPSPEED_BONUS: 0.15,        // additional dash speed bonus when launched at top speed (was 0.3)
  // ===== Dash-Kill Rewards (Momentum Pivot) =====
  DASH_KILL_SPEED_BOOST: 0.10,      // +10% speed bonus on dash kill (was 0.08)
  DASH_KILL_SPEED_BOOST_DUR: 2.0,   // seconds the speed boost lasts — also the chain window (was 1.5)
  DASH_KILL_CD_REFUND: 0.85,        // Dash-Chain pass — a dash kill nearly resets the dash (was 0.50)
  DASH_KILL_HEAT_ADD: 6,            // heat added per dash kill (feeds overdrive loop)
  DASH_KILL_CHAIN_BONUS: 0.05,      // Phase 38 — 4x slower chain build (was 0.20)
  DASH_KILL_STREAK_MAX: 6,          // Dash-Chain pass — longer chain ladder (was 3)
  DASH_KILL_DIMINISH: 0.82,         // Dash-Chain pass — gentler falloff so deep chains still pay (was 0.65)
  DASH_KILL_FOV_KICK_DUR: 0.1,      // seconds of FOV kick on dash kill
  // Dash Duel v1 — mutual-dash clash vs the Infiltrator (duelist)
  DASH_DUEL_RADIUS: 110,            // px clash range when both player & infiltrator are dashing
  DASH_DUEL_AIM_WEIGHT: 0.4,        // weight of aim alignment in duel scoring
  DASH_DUEL_OVERDRIVE_BONUS: 0.5,   // duel score bonus while overdrive is active
  DASH_DUEL_INF_MOMENTUM: 0.7,      // assumed infiltrator momentum component
  DASH_DUEL_STAGGER: 0.9,           // seconds the duel loser is staggered
  DASH_DUEL_COOLDOWN: 1.2,          // seconds between duel resolutions
  DASH_DUEL_WIN_DAMAGE: 180,        // damage dealt to the infiltrator when the player wins

  // === DASH DUEL v2 — precise blade-clash resolution ===
  DASH_DUEL_RADIUS_V2: 90,             // px (~3m) tighter clash window — blades must truly meet
  DASH_DUEL_DELTA_T: 0.25,             // s commitment window; dashes launched within this are "simultaneous"
  DASH_DUEL_AIM_WEIGHT_V2: 0.4,        // weight of aim alignment in v2 scoring
  DASH_DUEL_MARGIN_THRESHOLD: 0.08,    // |score margin| below this = DRAW (blades lock, both bounce)
  DASH_DUEL_VULNERABILITY: 0.6,        // s devour/punish window opened on the duel loser
  DASH_DUEL_STAGGER_V2: 0.9,           // s the duel loser is frozen / staggered
  DASH_DUEL_FIRE_CHARGE_BONUS: 1.6,    // score MULTIPLIER when player wields a fire-charge dash
  DASH_DUEL_OVERDRIVE_BONUS_V2: 1.35,  // score MULTIPLIER while overdrive is active
  DASH_DUEL_REACTION_PENALTY: 0.85,    // score MULTIPLIER for the later (reactive) committer beyond delta_t
  DASH_DUEL_DRAW_KNOCKBACK: 360,       // px/s mutual bounce velocity on a draw
  DASH_DUEL_DRAW_STAGGER: 0.3,         // s light recovery stagger on a draw
  // Tonal palette pivot — infernal (charcoal / sulfur gold / molten orange)
  PALETTE_PRIMARY: '#0D0D0D',
  PALETTE_SIGNAL: '#FFD700',
  PALETTE_ENERGY: '#FF4500',

  // Maw animation
  MAW_OPEN_SPEED: 12,   // how fast jaw opens
  MAW_CLOSE_SPEED: 6,   // how fast jaw closes
  MAW_DASH_OPEN: 0.8,   // how open during dash
  MAW_DEVOUR_OPEN: 1.0,  // fully open on devour

  // Devour
  DEVOUR_RADIUS: 35,
  DEVOUR_CHAIN_WINDOW: 0.65,
  DEVOUR_HEAL_1: 12,               // Phase 39 — healing is a lifeline, not a reset button
  DEVOUR_HEAL_2: 20,
  DEVOUR_HEAL_3: 32,
  DEVOUR_HITSTOP: 0.12,  // stronger hitstop on devour — more visceral
  DEVOUR_SHAKE: 10,      // bigger shake on devour

  // Dash multikill slow-time
  DASH_MULTIKILL_THRESHOLD: 2,   // kills in one dash to trigger slow-mo
  DASH_SLOWMO_TIMESCALE: 0.25,   // 25% speed during slow-mo
  DASH_SLOWMO_DURATION: 0.6,     // real-time seconds of slow-mo
  DASH_SLOWMO_LERP_IN: 0.05,     // seconds to ramp into slow-mo
  DASH_SLOWMO_LERP_OUT: 0.2,     // seconds to ramp out of slow-mo

  // PHASE 18 — CHOMP execution. The apex predation: lock a structurally-weakened or
  // stunned foe and tear it apart over several heavy beats. Risk (movement-locked
  // commitment) is bought back by full invulnerability + a guaranteed devour payoff.
  CHOMP_WEAKENED_HP_FRAC: 0.32,  // target must be at/below this HP fraction to be "structurally weakened"
  CHOMP_TRIGGER_RADIUS: 18,      // how close (surface gap) the maw must be to lock on
  CHOMP_BEATS: 3,                // rhythmic "chomp, chomp, chomp" tearing beats before destruction
  CHOMP_BEAT_INTERVAL: 0.26,     // REAL-TIME seconds between beats (deliberate, heavy pacing)
  CHOMP_LEAD_IN: 0.12,           // brief wind-up before the first beat lands
  CHOMP_FOLLOW_THROUGH: 0.18,    // settle time after the final beat before control returns
  CHOMP_TIMESCALE: 0.4,          // world slowed to 40% — deliberate, weighty (not as extreme as a freeze)
  CHOMP_ZOOM: 1.32,              // cinematic push-in framing the kill (baseline / fodder)
  CHOMP_ZOOM_ELITE: 1.46,        // bigger push-in for elite prey (Brute / Artillery / Infiltrator)
  CHOMP_ZOOM_APEX: 1.62,         // maximum push-in when devouring the apex (Jennifer)
  CHOMP_ZOOM_LERP_IN: 10,        // zoom ramp-in rate (per real second)
  CHOMP_ZOOM_LERP_OUT: 7,        // zoom ramp-out rate
  // Dash-kill cinematic punch — a brief zoom-snap reserved for ELITE/APEX dash devours
  // (fodder chains stay punch-free so the camera never strobes during a feeding frenzy).
  DASH_KILL_ZOOM_ELITE: 0.10,    // extra zoom on an elite dash-devour (Brute/Artillery/Infiltrator)
  DASH_KILL_ZOOM_APEX: 0.18,     // extra zoom on an apex dash-devour (Jennifer)
  DASH_KILL_ZOOM_DECAY: 4.2,     // how fast the punch eases back out (per real second)
  // Dash-duel clash cinematic — a hard freeze-frame + zoom-snap when blades collide.
  DUEL_CLASH_ZOOM: 0.22,         // extra zoom snapped on at the moment of the clash
  DUEL_CLASH_ZOOM_APEX: 0.30,    // bigger snap for the apex (Jennifer) clash
  DUEL_CLASH_DECAY: 2.6,         // how fast the clash zoom eases back out (per real second)
  DUEL_CLASH_HITSTOP: 0.13,      // freeze-frame at the instant of the clash
  // Emotion Frame — Build 2 comic-panel cinematic overlay on elite/apex fatalities
  EMOTION_FRAME_DURATION: 1.0,   // total overlay duration (seconds, real-time)
  EMOTION_FRAME_RAMP_IN: 0.08,   // seconds to reach full intensity
  EMOTION_FRAME_RAMP_OUT: 0.25,  // seconds to fade out at the end
  EMOTION_FRAME_HITSTOP: 0.12,   // freeze-frame at trigger (stacks with existing hitstop)
  // Build 3 — Latched Bite "Dog & Car" constants
  LATCH_DURATION: 3.5,            // max latch time (seconds, real-time)
  LATCH_FLEE_SPEED: 480,          // elite panic flee speed (px/s) — fast but steerable
  LATCH_STEER_RATE: 3.2,          // radians/s the player can steer the fleeing elite
  LATCH_COLLISION_RADIUS: 40,     // radius for latch-collision checking vs other enemies
  LATCH_COLLISION_DAMAGE: 9999,   // lethal to anything hit by the panicking elite
  LATCH_COLLISION_SCORE: 150,     // base score per roadkill
  LATCH_REAR_ANGLE: 2.0,         // radians — angular window for "rear" approach (~115° half-cone)
  LATCH_SHAKE_PER_KILL: 10,       // screen kick per collision kill
  LATCH_END_STUN: 0.6,           // elite stun duration after latch ends
  LATCH_PLAYER_OFFSET: 0.85,      // how far behind the elite the player sits (fraction of combined radii)
  LATCH_WALL_DAMAGE: 800,         // wall damage when latched elite smashes into a wall
  LATCH_COOLDOWN: 2.0,           // cooldown before another latch can trigger
  LATCH_HITSTOP_ON_KILL: 0.06,   // brief hitstop per roadkill for crunch feel
  LATCH_BITE_HITSTOP: 0.22,      // Build 4 — meatier hitstop on initial latch bite
  LATCH_BITE_SHAKE: 20,          // Build 4 — heavier screen kick on latch bite
  LATCH_BITE_ZOOM: 1.55,         // Build 4 — camera zoom punch on latch
  LATCH_BITE_ZOOM_DECAY: 2.8,    // Build 4 — zoom decay speed
  CHOMP_BEAT_SHAKE: 12,          // screen kick per tearing beat
  CHOMP_COOLDOWN: 0.35,          // gate after an execution before another can auto-trigger
  CHOMP_PULL_RATE: 16,           // how fast the pinned prey is dragged into the maw
  // Per-archetype chomp variants (shake intensity multiplier)
  CHOMP_VARIANT_BRUTE_SHAKE: 1.6,   // heavy metal crunch
  CHOMP_VARIANT_ARTILLERY_SHAKE: 1.2, // armored shell crack
  CHOMP_VARIANT_INFILTRATOR_SHAKE: 1.4, // elite devour
  CHOMP_VARIANT_FODDER_SHAKE: 0.8,   // quick snack

  // SWEEP phase constants
  DASH_KILL_HITSTOP: 0.035,          // C11 — micro-freeze on dash-kill contact
  SCANLINE_OPACITY: 0.03,            // U15 — unified scanline overlay alpha
  CORNER_ACCENT_LENGTH: 8,           // U17 — consistent corner-accent length

  // PHASE 19A — Expanded Zoom System
  LAST_ENEMY_ZOOM: 1.18,           // subtle push-in when one foe remains
  LAST_ENEMY_ZOOM_LERP: 5,         // ramp rate toward last-enemy zoom
  WAVE_CLEAR_ZOOM: 1.25,           // zoom punch on wave completion
  WAVE_CLEAR_ZOOM_LERP: 8,         // ramp rate toward wave-clear zoom
  WAVE_CLEAR_ZOOM_HOLD: 0.6,       // how long the wave-clear zoom holds (seconds)
  WAVE_CLEAR_ZOOM_DECAY: 4,        // rate the wave-clear zoom eases back

  // ===== DYNAMIC CAMERA (Phase 35) =====
  CAM_DEFAULT_ZOOM: 2.5,             // Phase 39 — claustrophobic intimacy, you're IN the jaws
  // TANK-FEEL SWEEP — weighted camera follow. The camera eases toward the hull
  // (instead of hard-snapping every frame) and leads slightly into the drive
  // direction so the tank feels like it has mass. Snaps instantly on spawn/teleport.
  CAM_FOLLOW_LERP: 11,               // per-second ease rate toward the target (higher = tighter)
  CAM_LOOKAHEAD_SEC: 0.11,           // seconds of hull velocity projected ahead of the tank
  CAM_LOOKAHEAD_MAX: 64,             // world-px clamp on the look-ahead offset
  CAM_SNAP_DIST: 360,                // world-px gap that forces an instant snap (spawn / teleport)
  CAM_RECOIL_NUDGE: 0.35,            // fraction of hull recoil fed into the camera (weapon kick)
  // TANK-FEEL SWEEP — tread dust kicked up while cruising (decorative, particle-scaled)
  TREAD_DUST_INTERVAL: 0.055,        // seconds between dust puffs per tread at full speed
  TREAD_DUST_MIN_SPEED_FRAC: 0.45,   // fraction of PLAYER_SPEED below which no dust is kicked
  CAM_CHOMP_CHAIN_ZOOM_BONUS: 0.04,  // extra zoom-in per chain count during chomp
  CAM_CHOMP_CHAIN_MAX: 5,            // max chain count for bonus zoom

  // ===== ELITE MELEE DEFLECTION (Phase 35) =====
  DEFLECT_CHIP_DAMAGE_FRAC: 0.03,     // % of elite maxHp dealt as chip damage on deflection
  DEFLECT_DASH_LOCKOUT: 1.0,          // seconds the player's dash is locked out after deflection
  DEFLECT_BOUNCE_FORCE: 320,          // velocity applied to push player away from elite
  DEFLECT_STUN_DURATION: 0.15,        // brief visual stun on the deflected player (hitstop-like)
  DEFLECT_SHAKE: 10,                  // screen shake intensity on deflection
  DEFLECT_HITSTOP: 0.06,              // brief freeze-frame on deflection impact

  // ===== ELITE MELEE BRACE (Slice A) — readable guard reaction to an incoming dash =====
  ELITE_BRACE_RANGE: 200,             // detect a player dash heading at the elite within this range
  ELITE_BRACE_AIM_DOT: 0.6,           // how head-on the dash must be (dir·toElite) to trigger a brace
  ELITE_BRACE_DURATION: 0.5,          // seconds the guard telegraph holds
  ELITE_BRACE_CD: 2.2,                // per-elite cooldown between braces
  ELITE_BRACE_DEFLECT_LOCKOUT_MULT: 1.6, // a braced deflect extends the player's dash lockout
  ELITE_BRACE_DEFLECT_BOUNCE_MULT: 1.35, // … and kicks the player back harder

  // ===== ENVIRONMENTAL CLUTTER (Phase 35) =====
  CLUTTER_COUNT_MIN: 12,              // minimum clutter objects per arena
  CLUTTER_COUNT_MAX: 25,              // maximum clutter objects per arena
  CLUTTER_HP_LIGHT: 30,               // HP of light props (crates, barrels)
  CLUTTER_HP_HEAVY: 80,               // HP of heavy props (pillars, machines)
  CLUTTER_MIN_SIZE: 18,               // min pixel size of clutter piece
  CLUTTER_MAX_SIZE: 42,               // max pixel size of clutter piece
  CLUTTER_SPAWN_MARGIN: 120,          // px margin from arena edges
  CLUTTER_CENTER_EXCLUSION: 200,      // px exclusion zone around spawn point
  CLUTTER_SCORE_BONUS: 25,            // score awarded for destroying clutter
  // Explosive barrels — a destroyed BARREL prop detonates in an area blast.
  BARREL_BLAST_RADIUS: 118,           // px radius of the barrel detonation
  BARREL_BLAST_DAMAGE: 70,            // damage dealt to enemies caught in the blast
  BARREL_BLAST_BOSS_FRACTION: 0.045,  // fraction of maxHp dealt to bosses (capped)
  BARREL_BLAST_PLAYER_DAMAGE: 14,     // modest self-damage if the player is inside the blast
  BARREL_BLAST_SHAKE: 11,             // screen shake intensity on detonation
  BARREL_BLAST_KNOCKBACK: 90,         // radial shove (px) applied to enemies at blast centre, falls off with distance
  BARREL_BLAST_PLAYER_KNOCKBACK: 70,  // radial shove (px) applied to the player if caught in the blast

  // ===== PERFORMANCE CAPS =====
  PARTICLE_POOL_MAX: 500,              // hard cap on live particles — oldest evicted when exceeded
  BULLET_SMOKE_SKIP: 3,               // only emit bullet trail smoke every Nth frame per bullet

  // ===== MENU LAYOUT (shared between engine + renderer) =====
  MENU_TITLE_Y: 0.22,              // title baseline as fraction of h
  MENU_SUBTITLE_Y_OFF: 38,         // offset below title
  MENU_DIFF_Y: 0.38,               // difficulty row Y as fraction of h
  MENU_DIFF_BTN_W: 100,
  MENU_DIFF_BTN_H: 36,
  MENU_DIFF_GAP: 14,
  MENU_BTN_Y: 0.50,                // first main button Y as fraction of h
  MENU_BTN_W: 240,
  MENU_BTN_H: 48,
  MENU_BTN_GAP: 12,
  MENU_CTRL_Y: 0.84,               // controls hint Y

  // ===== MAP / LEVEL SELECTOR LAYOUT =====
  MAP_TITLE_Y: 0.055,
  MAP_STRIP_Y: 0.15,               // top of the node strip
  MAP_STRIP_H: 0.58,               // height of the node strip area
  MAP_NODE_SIZE: 64,               // node circle diameter
  MAP_NODE_GAP: 16,                // gap between node cards
  MAP_ENGAGE_Y: 0.85,              // ENGAGE button center Y
  MAP_ENGAGE_W: 280,
  MAP_ENGAGE_H: 60,
  MAP_BACK_Y: 0.04,                // back button Y
  MAP_BACK_W: 100,
  MAP_BACK_H: 36,

  // ===== NODE MAP =====
  NODE_MAP_LAYERS: 6,
  NODE_RADIUS: 26,
  NODE_LINE_WIDTH: 2.5,
  NODE_GLOW_RADIUS: 40,
  NODE_LABELS: {
    COMBAT: 'COMBAT',
    ELITE: 'ELITE',
    BREACH: 'BREACH',
    REST: 'REST',
    BOSS: 'HELL SHOCK',
  } as Record<string, string>,
  NODE_SUBTITLES: {
    COMBAT: 'Standard engagement',
    ELITE: 'Greater threat, greater spoils',
    BREACH: 'Sealed room — break in',
    REST: 'Recover your strength',
    BOSS: 'Consume Hell before Hell consumes you',
  } as Record<string, string>,
  NODE_COLORS: {
    COMBAT: '#FF4500',
    ELITE: '#FFD700',
    BREACH: '#FF8833',
    REST: '#00FF88',
    BOSS: '#FF0033',
  } as Record<string, string>,
  NODE_ICONS: {
    COMBAT: '⚔',
    ELITE: '💀',
    BREACH: '💥',
    REST: '♨',
    BOSS: '👑',
  } as Record<string, string>,

  // ===== MISSION TYPES (deploy map short-run archetypes) =====
  MISSION_LABELS: {
    SORTIE: 'SORTIE',
    HUNT: 'HUNT',
    SWARM: 'SWARM',
    SIEGE: 'SIEGE',
  } as Record<string, string>,
  MISSION_SUBTITLES: {
    SORTIE: 'Standard engagement — balanced threat',
    HUNT: 'Elite prey — fewer, deadlier targets',
    SWARM: 'Overwhelming numbers — eat fast or be buried',
    SIEGE: 'Heavy ordnance — break the siege line',
  } as Record<string, string>,
  MISSION_COLORS: {
    SORTIE: '#FF6B35',
    HUNT: '#FFD700',
    SWARM: '#39FF8A',
    SIEGE: '#FF3355',
  } as Record<string, string>,
  MISSION_ICONS: {
    SORTIE: '◎',
    HUNT: '🔬',
    SWARM: '🔥',
    SIEGE: '🛡',
  } as Record<string, string>,

  // Bloodlust / WRATH
  BLOODLUST_CHAIN_THRESHOLD: 5,    // Phase 38 — bloodlust requires deeper commitment (was 4)
  BLOODLUST_DURATION: 3.5,          // Phase 39 — a window, not godhood (was 4.5)
  BLOODLUST_SPEED_MULT: 1.25,       // Phase 39 — subtle boost, not transformation (was 1.4)
  BLOODLUST_FIRE_RATE_MULT: 0.5,  // cooldown multiplier (0.5 = double fire rate)
  BLOODLUST_DAMAGE_MULT: 1.4,     // 40% more damage during WRATH

  // ===== SPRINT A: PLAYER-TANK PROTOTYPE =====
  // Conditional, temporary, aggression-linked durability. Power comes from risk.

  // Aggressive Armor — reward spike, NOT permanent durability
  AGG_ARMOR_DR: 0.30,             // 30% damage reduction while active
  AGG_ARMOR_DURATION: 4.0,        // seconds active
  AGG_ARMOR_COOLDOWN: 6.0,        // seconds before it can re-trigger
  AGG_ARMOR_TRIGGER_WINDOW: 1.0,  // must kill/devour within 1s of a dash to trigger
  AGG_ARMOR_ELITE_REFRESH: 1.0,   // elite devour refreshes +1s of duration

  // Overdrive — violent commitment: more power, bleeds HP, builds Heat
  OVERDRIVE_MAX_DURATION: 6.0,    // max seconds per activation
  OVERDRIVE_DAMAGE_MULT: 1.35,    // +35% weapon damage (universal Overdrive buff, Fine Line spec §3)
  OVERDRIVE_SPEED_MULT: 1.2,      // +20% move speed
  OVERDRIVE_HP_DRAIN_PCT: 0.03,   // drains 3% max HP per second
  OVERDRIVE_COOLDOWN: 45.0,       // seconds before it can re-activate (flat cooldown model)
  OVERDRIVE_KILL_RESTORE_PCT: 0.40, // kills restore up to 40% of HP drained this activation
  OVERDRIVE_KILL_RESTORE_PER: 0.05, // each kill restores up to 5% max HP (capped by total)
  OVERDRIVE_HP_FLOOR: 1,          // drain can't self-kill; enemies must finish you

  // WRATH — the activation cinematic + offensive overdrive modifiers (rides on isOverdriveActive)
  WRATH_BLAST_RADIUS: 200,            // force-blast radius on activation
  WRATH_BLAST_KNOCKBACK: 64,          // max position shove (px) at the epicentre, scaled by proximity
  WRATH_BLAST_STUN: 0.7,              // seconds enemies are stunned/flung by the blast
  WRATH_ZOOM_PUNCH: 0.28,             // blast-cam zoom snap on activation
  WRATH_RICOCHET_RANGE: 300,          // Malice rounds ricochet to nearest enemy within this range
  WRATH_RICOCHET_DAMAGE_MULT: 0.4,    // ricochet round deals 40% of parent damage
  WRATH_HELLSTORM_SPREAD_MULT: 0.5,   // tighter, focused cone in wrath
  WRATH_HELLSTORM_DAMAGE_MULT: 1.2,   // +20% pellet damage in wrath
  WRATH_HELLSTORM_PELLETS_ADD: 3,     // extra pellets in wrath (a denser wall of shrapnel)

  // WRATH Phase 2 — Incendiary Burn DOT (Hellstorm wrath pellets set targets alight)
  BURN_DPS: 8,                        // damage per second while burning
  BURN_DURATION: 3.0,                 // seconds of burn
  BURN_SPREAD_RADIUS: 80,             // fire jumps to nearby enemies within this range
  BURN_SPREAD_DPS_MULT: 0.6,          // spread fire deals 60% of parent strength
  BURN_SPREAD_DURATION_MULT: 0.5,     // spread fire lasts 50% of parent duration
  BURN_PARTICLE_INTERVAL: 0.15,       // seconds between fire VFX particles on a burning enemy

  // WRATH Phase 3 — EARNED METER (replaces cooldown-toggle)
  // Tuned for ~1 activation per mission. Meter fills from combat aggression.
  WRATH_METER_MAX: 100,               // meter capacity
  WRATH_GAIN_KILL: 1.0,               // per fodder kill
  WRATH_GAIN_ELITE_KILL: 3.0,         // per elite/apex kill
  WRATH_GAIN_DEVOUR: 4.0,             // per devour
  WRATH_GAIN_CHAIN: 2.0,              // per chain-count on devour (chain3 devour = +6)
  WRATH_GAIN_DAMAGE: 0.25,            // per 1 HP of damage taken
  WRATH_GAIN_BLOODLUST_KILL: 2.0,     // bonus per kill during bloodlust (stacks with base)
  WRATH_BITE_RADIUS_MULT: 1.4,        // +40% devour reach during wrath

  // Heat — the tension valve on Overdrive
  HEAT_CRITICAL: 100,             // overheats at this value
  HEAT_BUILD_OVERDRIVE: 12,       // per second while Overdrive active
  HEAT_DECAY: 8,                  // per second while Overdrive inactive
  HEAT_STAGGER_DURATION: 0.6,     // immobilized on overheat (if not saved)
  HEAT_DEVOUR_SAVE_WINDOW: 2.0,   // devour within this window cancels the stagger
  HEAT_SAVE_RELIEF: 55,           // heat dropped to this value on a successful save
  HEAT_STAGGER_RESET: 60,         // heat after an overheat stagger

  // Malice (Primary Cannon — more deliberate pacing)
  MALICE_DAMAGE: 68,               // +30% deliberate punch (was 52)
  MALICE_COOLDOWN: 0.75,           // each shot counts
  MALICE_SPEED: 950,
  MALICE_PIERCE: 3,

  // ── RED RIG — Auto-MG (activatable suppressive stream, bound to Q) ──
  // Burst/cooldown durations live on RIG_IDENTITIES.RED.autoMg. These are the
  // per-shot tuning knobs for the stream itself.
  AUTOMG_FIRE_INTERVAL: 0.07,      // seconds between MG rounds while the burst runs
  AUTOMG_DAMAGE: 26,               // per-round punch (rapid, so lower than MALICE)
  AUTOMG_SPEED: 1150,              // fast tracer rounds
  AUTOMG_SPREAD: 0.09,             // radians of random cone jitter
  AUTOMG_PIERCE: 1,                // light pierce
  // ── Burst MG feel model (Red Rig) ──
  // The Q window no longer sprays a flat continuous stream: it fires tight
  // 3-round BURSTS with a short wind-up, a recoil climb, one visible tracer
  // per burst, and a heat gauge that force-cools when it redlines.
  MG_BURST_SIZE: 3,                // rounds per burst
  MG_BURST_INTERVAL: 0.05,         // seconds between rounds inside a burst
  MG_BURST_GAP: 0.14,              // seconds between bursts while window is open
  MG_WINDUP_TIME: 0.06,            // spin-up before the very first burst
  // recoil climb per round inside a burst: [pitch/forward deg, yaw/side deg]
  MG_RECOIL_PATTERN: [[0, 0], [0, 2], [1.5, 4]] as [number, number][],
  MG_MAX_HEAT: 100,
  MG_HEAT_PER_BURST: 20,
  MG_HEAT_DECAY: 15,               // heat bled off per second
  MG_OVERHEAT_THRESHOLD: 80,       // >= this forces a cooldown lock
  MG_COOLDOWN_FORCE_TIME: 1.5,     // forced lock-out after an overheat
  MG_STEAM_HEAT: 60,               // barrel starts steaming at/above this heat
  MG_COOL_SPREAD_BONUS: 0.7,       // first-shot accuracy mult if barrel is cold
  MG_TRACER_COLOR: [255, 200, 100] as [number, number, number],
  MG_TRACER_GLOW: 8,
  MG_TRACER_LENGTH: 40,
  MG_TRACER_EVERY: 5,              // every 5th round leaves a bright tracer streak
  MG_TRACER_STREAK: 70,            // streak length for the 5th-round bright tracer

  // ── PACKHUNTER — holo-drone fire fx + dash-consume strike ──
  PACK_HOLO_STREAK: 34,            // tracer streak length on holo-drone rounds
  PACK_DASH_BOOST_MULT: 1.5,       // dash speed multiplier when drones are consumed on dash
  PACK_DASH_DUR_MULT: 1.2,         // dash duration multiplier when drones are consumed on dash
  PACK_DASH_DRONE_DMG: 46,         // damage per consumed drone in the dash sweep
  PACK_DASH_RADIUS: 180,           // reach (px) of the dash-strike forward sweep
  PACK_DASH_SHAKE: 9,              // screen shake on dash-strike

  // ── JACKAL — HUNTER VISION Q ability (night-vision + IR) ──
  JACKAL_HUNT_SHOTS: 3,            // boosted rail shots before HUNTER VISION wears off
  JACKAL_HUNT_FIRE_MULT: 0.5,      // rail cadence multiplier while hunting (0.5 = 2x fire rate)
  JACKAL_HUNT_DMG_MULT: 2,         // rail damage multiplier while hunting (double power)
  JACKAL_HUNT_MAX_DURATION: 8,     // safety auto-expire (sec) if the shots are never spent

  // ── YELLOW RIG — TACTICAL GRENADE LAUNCHER (EMP/stun support, bound to Q) ──
  // A support weapon first: modest damage, but a big electromagnetic stun field.
  GRENADE_COOLDOWN: 6.5,           // seconds between launches
  GRENADE_SPEED: 640,              // launch velocity of the arcing shell
  GRENADE_LIFE: 0.62,             // seconds of flight before it auto-bursts (range)
  GRENADE_ARM_TIME: 0.08,         // brief arming delay before contact burst
  GRENADE_RADIUS: 9,               // projectile size
  GRENADE_DAMAGE: 34,              // modest burst damage (support, not a nuke)
  GRENADE_BLAST_RADIUS: 175,       // AoE damage radius (widened so the salvo blankets the area)
  GRENADE_STUN_RADIUS: 240,        // (larger) EMP stun radius (widened so the salvo blankets the area)
  GRENADE_STUN_DURATION: 2.4,      // seconds of stun on caught enemies
  GRENADE_SPREAD_COUNT: 3,         // grenades launched per Q (centre + flanks) — blankets the area in EMP
  GRENADE_SPREAD_ANGLE: 0.20,      // rad between each grenade in the fan

  MALICE_RANGE: 1200,
  MALICE_RECOIL: 14,               // heavier kick — feel the cannon

  // Auto-cannon proximity assist (Phase 2 mobile combat assist; opt-in via profile toggle)
  ASSIST_AUTOFIRE_RANGE: 520,      // world-units: nearest enemy within this range is auto-engaged
  ASSIST_AIM_TURN_RATE: 7.5,       // rad/s the turret slews toward the assist target

  // Hellstorm (Shrapnel Shotgun — ammo-limited, high damage)
  HELLSTORM_DAMAGE: 26,         // per-pellet (denser wall → lower per-pellet, ~same total)
  HELLSTORM_COOLDOWN: 0.45,     // slower deliberate shots
  HELLSTORM_SPEED: 800,         // slightly faster pellets
  HELLSTORM_PELLETS: 10,        // tsunami-of-lead: denser curtain of shrapnel
  HELLSTORM_SPREAD: 30,         // slightly wider cone
  HELLSTORM_RANGE: 700,         // extended effective range
  HELLSTORM_RECOIL: 18,         // heavier shotgun kick
  HELLSTORM_MAX_AMMO: 4,        // strict cap
  HELLSTORM_START_AMMO: 4,      // start full
  // ── Tsunami-of-Lead feel model ──
  // Denser visible wall of shrapnel rendered as motion-trail streaks. We keep
  // total damage sane by scaling per-pellet damage down as pellet count rises.
  HELLSTORM_PELLET_STREAK_MIN: 16,  // px, min motion-trail length for a pellet streak
  HELLSTORM_PELLET_STREAK_MAX: 34,  // px, max motion-trail length
  HELLSTORM_JITTER_DEG: 2,          // per-pellet random angular jitter (deg)
  HELLSTORM_CLUSTER: 0.65,          // <1 biases pellets toward cone centre (gaussian-ish)
  HELLSTORM_SHELLS_PER_SHOT: 2,     // ejected casings per shot
  HELLSTORM_MUZZLE_LIGHT_RADIUS: 80,
  HELLSTORM_MUZZLE_LIGHT_TIME: 0.05,  // ~3 frames at 60fps
  MG_MUZZLE_LIGHT_RADIUS: 40,
  MG_MUZZLE_LIGHT_TIME: 0.033,        // ~2 frames

  // Scrap pickup system
  SCRAP_MAGNET_SPEED: 600,      // px/s pull speed toward player
  SCRAP_MAGNET_RANGE: 250,      // start magnetizing within this range
  SCRAP_LIFETIME: 8,            // seconds before scrap despawns
  SCRAP_COLLECT_RADIUS: 30,     // distance to collect scrap
  SCRAP_SPAWN_OFFSET: 20,       // scatter radius from death position
  SCRAP_DROP_CHANCE: 1.0,       // 100% drop from devour kills
  SCRAP_SIZE: 5,                // visual radius

  // ===== Phase 33 — POWER WEAPONS / HEAVY ORDNANCE =====
  // Scarce by design: power comes from aggression. A loaded shot is a momentary
  // domination spike, NOT a thing to hoard. Default regen is deliberately slow;
  // elite/apex kills are the real ammo economy.
  POWER_START_AMMO: 2,             // default charges carried into a run (LETHAL VELOCITY tuning)
  POWER_REGEN_SECONDS: 120,        // seconds of passive regen to refill one shot
  POWER_SOFT_CAP: 1,               // passive regen / charge pickups only refill up to here
  POWER_HARD_CAP: 3,               // rare AMMO drops can overflow up to here
  POWER_CHARGE_DROP: 0.30,         // a CHARGE pickup advances reload by this fraction (~36s saved)
  // Direct reload nudge granted on an elite/apex kill when no physical pickup
  // dropped — every elite kill resupplies ordnance (aggression -> resupply).
  POWER_ELITE_KILL_CHARGE: 0.14,
  POWER_APEX_KILL_CHARGE: 0.5,
  // Drop chances on a kill (elite = ARTILLERY/BRUTE/INFILTRATOR, apex = JENNIFER).
  // AMMO (extra loaded shot) is the rare prize; CHARGE (reload boost) is common.
  POWER_AMMO_DROP_CHANCE_ELITE: 0.06,
  POWER_AMMO_DROP_CHANCE_APEX: 0.30,
  POWER_CHARGE_DROP_CHANCE_ELITE: 0.40,
  POWER_CHARGE_DROP_CHANCE_APEX: 0.85,
  // Power pickup physics (mirrors scrap magnetization)
  POWER_PICKUP_MAGNET_SPEED: 620,
  POWER_PICKUP_MAGNET_RANGE: 300,
  POWER_PICKUP_LIFETIME: 16,       // generous — rare drops shouldn't be missed
  POWER_PICKUP_COLLECT_RADIUS: 34,
  POWER_PICKUP_SPAWN_OFFSET: 26,

  // Micro Warhead projectile + detonation
  WARHEAD_SPEED: 470,              // slow, heavy — you commit the shot
  WARHEAD_RADIUS: 9,               // projectile body radius
  WARHEAD_DAMAGE: 240,             // blast damage to every enemy in radius (devastating)
  WARHEAD_BLAST_RADIUS: 210,       // AOE radius
  WARHEAD_ARM_TIME: 0.04,          // arming delay so it doesn't self-trigger at the muzzle
  WARHEAD_LIFE: 2.4,               // seconds before auto-detonation (range-out)
  WARHEAD_WALL_DAMAGE: 600,        // damage dealt to destructible walls in blast
  WARHEAD_SHAKE: 20,
  WARHEAD_HITSTOP: 0.07,
  WARHEAD_RECOIL: 18,

  // Fodder — SWARM: trivial alone, lethal as chip-damage pressure in numbers
  FODDER_HP: 55,                     // Phase 39 — survives 1 Malice shot, forces dash-devour commitment (was 40)
  FODDER_SPEED: 95,            // Phase 38 — aggressive fodder (was 78)
  FODDER_RADIUS: 23,             // ENEMY PHASE — bulkier scrap-buggy chassis (was 18)
  FODDER_DAMAGE: 18,           // Phase 39 — punishing if you let them close (was 15)
  FODDER_ATTACK_COOLDOWN: 0.9, // (was 1.0)
  FODDER_FLANK_CHANCE: 0.3,
  FODDER_FLANK_SPEED: 50,

  // STINGER — fast, fragile swarm-rusher. Variety fodder that sprints the gap and
  // dies to a breath of fire, but overwhelms if ignored. Reuses the fodder AI.
  STINGER_HP: 26,               // dies to a single Malice shot — pure pressure, never a tank
  STINGER_RADIUS: 16,           // small, nimble silhouette
  STINGER_DAMAGE: 12,           // light bite, but relentless in numbers
  STINGER_SPEED_MULT: 1.7,      // multiplies fodder base speed — reads unmistakably faster
  STINGER_ATTACK_COOLDOWN: 0.7,

  // ===== ELITE MODIFIER (variety promotion) =====
  // Non-fodder, non-boss enemies can spawn as buffed "elite" variants: tougher,
  // harder-hitting, larger, and far more rewarding to crack open. Chance scales
  // with difficulty so late runs field more elites.
  ELITE_BASE_CHANCE: 0.10,      // baseline promotion chance at difficultyMult 1
  ELITE_CHANCE_PER_DIFF: 0.11,  // + this * (difficultyMult - 1), capped below
  ELITE_CHANCE_MAX: 0.42,       // hard ceiling so elites stay special
  ELITE_HP_MULT: 2.35,          // much beefier hull
  ELITE_DMG_MULT: 1.5,          // hits noticeably harder
  ELITE_RADIUS_MULT: 1.22,      // bigger, meaner profile
  ELITE_SCORE_MULT: 2.5,        // premium score on the kill
  ELITE_SCRAP_BONUS: 2,         // extra scrap drops on top of the base roll
  ELITE_DEVOUR_THRESHOLD_BONUS: 0.12, // BRUTE elites must be worn down further before devour

  // Artillery — SNIPER: punishes standing in the open at range. Answer = break LOS or close the gap.
  ARTILLERY_HP: 115,            // not trivially bursted from afar (was 90)
  ARTILLERY_SPEED: 25,
  ARTILLERY_RADIUS: 30,          // ENEMY PHASE — deployed siege platform (was 23)
  ARTILLERY_DAMAGE: 65,         // Phase 38 — artillery shots are devastating (was 55)
  ARTILLERY_CHARGE_TIME: 0.70,  // Phase 38 — faster telegraph (was 0.85)
  ARTILLERY_FIRE_COOLDOWN: 2.0, // Phase 38 — relentless barrage (was 2.5)
  ARTILLERY_PROJECTILE_SPEED: 540, // Phase 38 — must actively dodge (was 470)
  ARTILLERY_RANGE: 800,
  ARTILLERY_RETREAT_SPEED: 45,

  // Scoring
  SCORE_BASE_KILL: 100,
  SCORE_DEVOUR_MULTIPLIER: 100,
  SCORE_BLOODLUST_KILL: 250,

  // Hitstop
  HITSTOP_BASE: 0.05,
  HITSTOP_MAX_CHAIN: 3,

  // Screen shake
  SHAKE_DEVOUR_BASE: 6,
  SHAKE_DEVOUR_CHAIN_MULT: 4,
  SHAKE_DURATION: 0.18,
  SHAKE_DASH_START: 4,
  SHAKE_DASH_END: 3,
  // ===== DASH-BREACH (Phase 15) — a POWERED dash smashes THROUGH breakable walls =====
  // Top-speed dash breaches soft walls (concrete/wood/glass); only a FIRE-CHARGE
  // dash punches through METAL. The breach is the apex of the momentum loop:
  // build speed -> commit -> shatter cover -> spill into the enemy meeting.
  DASH_BREACH_SHAKE: 11,   // heavy impact kick on the first wall breached in a dash
  SHAKE_WEAPON_FIRE: 4,            // HEAVY screen kick on every shot — feel the power

  // Spawning
  INITIAL_FODDER_COUNT: 0,
  MAX_FODDER: 25,
  MAX_ARTILLERY: 6,
  FODDER_SPAWN_INTERVAL: 3.0,
  ARTILLERY_SPAWN_INTERVAL: 12.0,
  AGGRESSION_STARVATION_FODDER: 2,
  AGGRESSION_STARVATION_TIME: 6.0,
  EMERGENCY_FODDER_COUNT: 5,

  // ===== LAST SUPPER (death system) =====
  // Hull hits zero → you are not dead, you are STARVING. Time crawls, you get a
  // small budget of lunges, and you must feed to come back. Every comeback carves
  // a permanent scar into the hull for the rest of the run.
  LAST_SUPPER_MAX_USES: 3,          // comebacks allowed per run (was: exactly 1)
  LAST_SUPPER_WINDOW: 3.4,          // window length on the FIRST use (real seconds)
  LAST_SUPPER_WINDOW_STEP: 0.7,     // window shrinks by this much per previous use
  LAST_SUPPER_WINDOW_MIN: 1.6,
  LAST_SUPPER_TIMESCALE: 0.18,      // world timescale while starving
  LAST_SUPPER_LUNGES: 4,            // dash lunges granted on the FIRST use (was 3)
  LAST_SUPPER_LUNGE_SPEED_MULT: 0.75, // lunge travel = dashSpeed × this (was 0.5 → +50% distance)
  LAST_SUPPER_LUNGE_STEP: 1,        // lunges lost per previous use (floor 1)
  LAST_SUPPER_EXTEND_PER_FEED: 0.55,// each feed buys back this much window
  LAST_SUPPER_PREY_MARKS: 3,        // how many nearest targets get a prey beacon
  // Revive value by what you managed to get your teeth into (fraction of max hull)
  LAST_SUPPER_REVIVE_SCRAP: 0.20,   // ate wreckage/clutter — scraping by
  LAST_SUPPER_REVIVE_FODDER: 0.35,  // ate chaff
  LAST_SUPPER_REVIVE_HULL: 0.50,    // ate a real tank
  LAST_SUPPER_CHAIN_BONUS: 0.15,    // each EXTRA feed inside the window
  LAST_SUPPER_REVIVE_CAP: 1.0,
  LAST_SUPPER_BOSS_GRAZE_FRAC: 0.04,// biting a boss can't feed you — it just tears a chunk
  LAST_SUPPER_BOSS_GRAZE_TIME: 0.5, // …and buys a sliver of window
  // The scar: permanent max-hull loss per comeback
  LAST_SUPPER_SCAR: 0.15,
  LAST_SUPPER_SCAR_FLOOR: 0.45,     // hull can never be scarred below this fraction
  LAST_SUPPER_FERAL_TIME: 6.0,      // post-revive all-stat surge (seconds)
  LAST_SUPPER_IFRAME_TIME: 1.1,     // grace period after clawing back

  // Wave system
  WAVE_INTRO_DURATION: 1.5,

  // ===== Game-start entrance (Satan's tank crashes into the arena) =====
  ENTRANCE_DURATION: 2.0,      // total entrance length (s)
  ENTRANCE_IMPACT_AT: 0.46,    // fraction of duration when the tank slams down
  ENTRANCE_DROP_HEIGHT: 480,   // pixels the tank falls from (above the arena)
  ENTRANCE_SHAKE: 18,          // impact screen shake intensity
  ENTRANCE_RING_DURATION: 0.7, // shockwave ring lifetime after impact (s)
  WAVE_CLEAR_DURATION: 1.3,
  WAVE_CLEAR_HEAL_PERCENT: 0.3,

  // Damage numbers
  DAMAGE_NUMBER_LIFE: 0.9,
  DAMAGE_NUMBER_RISE_SPEED: 90,

  // Kill feed
  KILL_FEED_LIFE: 2.5,
  KILL_FEED_MAX: 5,

  // Hit flash
  HIT_FLASH_DURATION: 0.12,

  // Brute — HEAVY: an armored wall that charges. Answer = bait the charge, strike the stun window.
  BRUTE_HP: 320,                 // feels like a wall you must work to crack (was 250)
  BRUTE_SPEED: 40,
  BRUTE_RADIUS: 42,              // ENEMY PHASE — genuine rolling wall (was 31)
  BRUTE_DAMAGE: 50,              // Phase 38 — brute charge is near-lethal (was 42)
  BRUTE_CHARGE_SPEED: 540,       // committed, hard to outrun head-on (was 450)
  BRUTE_CHARGE_DURATION: 0.6,
  BRUTE_CHARGE_COOLDOWN: 4.0,
  BRUTE_CHARGE_RANGE: 330,       // commits from further — harder to casually sidestep (was 250)
  BRUTE_CHARGE_WALL_DAMAGE: 150, // damage to walls on charge impact
  BRUTE_DEVOUR_THRESHOLD: 0.5,   // can only devour below 50% HP
  BRUTE_STUN_AFTER_CHARGE: 1.0,  // stunned for 1s after charge
  BRUTE_ATTACK_COOLDOWN: 1.5,
  BRUTE_CHAIN_CHARGE_CHANCE: 0.55,  // chance to chain-charge after wall/player impact
  BRUTE_CHAIN_CHARGE_DELAY: 0.25,   // brief telegraph before chain-charge
  BRUTE_CHAIN_CHARGE_MAX: 2,        // max chain charges before forced stun

  // Wraith — HARASSER: ignores walls, so you can't hide. Answer = read its erratic approach and commit aim.
  WRAITH_HP: 60,               // Phase 39 — requires real firepower commitment (was 48)
  WRAITH_SPEED: 190,           // Phase 38 — menacing speed (was 168)
  WRAITH_RADIUS: 19,             // ENEMY PHASE — readable phase-hull (was 14)
  WRAITH_DAMAGE: 24,           // Phase 39 — wraith harassment is lethal (was 20)
  WRAITH_ATTACK_COOLDOWN: 0.50,// Phase 38 — relentless (was 0.65)
  WRAITH_PHASE_BLINK_DURATION: 0.35, // shimmer telegraph before wall phase
  WRAITH_PHASE_BLINK_COOLDOWN: 2.0,  // min time between phase blinks

  // ===== AI Behavior States (Phase 25) =====
  // Fodder/Swarm
  FODDER_IDLE_DRIFT_SPEED: 0.3,       // fraction of normal speed when idle (spawn drift)
  FODDER_IDLE_DURATION: 1.2,          // seconds in idle before engaging
  FODDER_SWARM_RADIUS: 140,           // px: nearby ally detection for swarm clustering
  FODDER_SWARM_MIN_ALLIES: 2,         // minimum allies nearby to trigger swarm
  FODDER_SWARM_SPEED_MULT: 1.25,      // speed multiplier during swarm
  FODDER_RUSH_SPEED_MULT: 1.6,        // burst sprint multiplier
  FODDER_RUSH_DURATION: 1.8,          // seconds of rush
  FODDER_RUSH_HP_TRIGGER: 0.35,       // player HP fraction below which rush triggers
  FODDER_STATE_EVAL_INTERVAL: 0.8,    // seconds between state evaluations
  // ENEMY PHASE — real encirclement: swarming fodder claim angular slots on a ring
  // around the player and close it, instead of clumping into one conga line.
  FODDER_ENCIRCLE_SLOTS: 8,           // number of ring positions the pack divides between
  FODDER_ENCIRCLE_RADIUS: 105,        // px: ring standoff before the slot collapses inward
  FODDER_ENCIRCLE_CLOSE_RATE: 42,     // px/s the ring tightens once formed
  // ===== PACK / SWARM SPAWNING (Pack pass) =====
  // Enemies arrive as formations sharing one entry anchor, so the player always
  // has a readable CLUMP to dash-chain through instead of scattered singles.
  PACK_SPREAD: 78,                    // px: half-width of the pack wedge along the map edge
  PACK_DEPTH: 54,                     // px: how far flankers trail behind the pack leader
  PACK_ARRIVAL_FLASH: 0.55,           // seconds of arrival telegraph flash on a fresh spawn
  PACK_COHESION_RADIUS: 260,          // px: beyond this from the pack centroid, members are pulled back
  PACK_COHESION_PULL: 0.22,           // fraction of steering blended toward the pack centroid
  PACK_TETHER_RANGE: 190,             // px: max distance a pack tether line is drawn between siblings
  // ===== GRAPPLE VFX (Gadget pass) =====
  GRAPPLE_DETACH_FADE: 0.22,          // seconds the chain reels back / fades after the pull ends
  GRAPPLE_CHAIN_LINKS: 16,            // segments drawn along the chain
  GRAPPLE_CHAIN_SAG: 26,              // px of slack bow in the chain before it snaps taut
  // Artillery/Sniper
  ART_PEEK_APPROACH_DIST: 60,         // how close to get to cover wall before peeking
  ART_PEEK_EXPOSE_TIME: 1.2,          // seconds exposed while firing from cover
  ART_PEEK_RETREAT_TIME: 1.0,         // seconds retreating behind cover
  ART_FLANK_DURATION: 2.5,            // seconds spent repositioning
  ART_HOLD_STRAFE_SPEED: 0.4,         // fraction of base speed while holding position
  ART_STATE_EVAL_INTERVAL: 1.5,       // seconds between state evaluations
  ART_COVER_SEARCH_RANGE: 400,        // px: range to search for cover walls
  // ENEMY PHASE — the siege gun now leads a moving target, so strafing in a straight
  // line no longer beats it for free. Counterplay is breaking the line, not walking.
  ART_AIM_LEAD_FRAC: 0.55,            // how much of the predicted player travel it leads
  ART_AIM_LEAD_MAX: 260,              // px cap on the lead offset
  // Brute/Heavy
  BRUTE_IDLE_DURATION: 1.5,           // seconds of idle patrol before engaging
  BRUTE_HOLD_DURATION: 1.2,           // seconds holding ground after charge stun
  BRUTE_HOLD_SPEED: 0.2,              // fraction of base speed while holding
  BRUTE_STATE_EVAL_INTERVAL: 1.0,
  // ENEMY PHASE — the charge is now telegraphed: it brakes, roars and flares its
  // plow before committing, so a charge is always dodgeable on read, not reflex.
  BRUTE_CHARGE_WINDUP: 0.45,          // seconds of brake-and-roar tell before the charge fires
  BRUTE_WINDUP_BRAKE: 0.15,           // fraction of base speed retained while winding up
  // Wraith/Harasser
  WRAITH_CIRCLE_RADIUS: 200,          // preferred orbit distance
  WRAITH_CIRCLE_SPEED: 0.8,           // fraction of base speed while circling
  WRAITH_CIRCLE_DURATION: 3.0,        // seconds before re-evaluating from circle
  WRAITH_SCOUT_SPEED: 0.6,            // fraction of base speed while scouting
  WRAITH_SCOUT_DURATION: 2.5,         // seconds of wider patrol
  WRAITH_AMBUSH_RANGE: 250,           // trigger range for ambush burst
  WRAITH_AMBUSH_SPEED_MULT: 1.8,      // speed multiplier during ambush burst
  WRAITH_AMBUSH_DURATION: 1.2,        // seconds of ambush burst sprint
  WRAITH_STATE_EVAL_INTERVAL: 1.2,
  // ENEMY PHASE — hit-and-run: after landing a hit the wraith peels off instead of
  // grinding into the player, making it a harasser rather than a suicide chaser.
  WRAITH_STRIKE_RECOVER: 0.9,         // seconds spent peeling away after a connected hit
  WRAITH_PEEL_SPEED_MULT: 1.35,       // speed multiplier while disengaging

  // ============================================================
  // SECOND COURSE — SC-4 MAJOR ENEMIES (rare, mini-boss tier)
  // All values are co-lead placeholders, tuned for arcade pace and overridable.
  // ============================================================
  // FIRESTARTER — heavy tank at x6 fodder-brute hull, wide front flame cone.
  // Answer: never stand in the cone; flank the slow chassis and strike its side.
  FIRESTARTER_HP: 1920,               // 320 (BRUTE) x6
  FIRESTARTER_RADIUS: 50,             // largest non-boss silhouette
  FIRESTARTER_SPEED: 34,              // ponderous — outrunnable, must be kited
  FIRESTARTER_DAMAGE_CONTACT: 40,     // heavy ram
  FIRESTARTER_CONTACT_COOLDOWN: 1.0,
  FIRESTARTER_FLAME_RANGE: 240,       // px reach of the cone
  FIRESTARTER_FLAME_HALF_ANGLE: 0.52, // radians each side of aim (~60° total cone)
  FIRESTARTER_FLAME_DPS: 58,          // damage/sec while standing in the cone
  FIRESTARTER_FLAME_DURATION: 2.2,    // seconds the cone spews per burst
  FIRESTARTER_FLAME_WINDUP: 0.6,      // telegraph before ignition
  FIRESTARTER_FLAME_CD: 3.2,          // cooldown between bursts
  FIRESTARTER_FLAME_ENGAGE_RANGE: 300,// starts a burst when player within this
  FIRESTARTER_FLAME_BURN_SECS: 3.0,   // burn DOT applied on cone contact
  FIRESTARTER_FLAME_BURN_DPS: 14,
  FIRESTARTER_DEVOUR_THRESHOLD: 0.4,
  FIRESTARTER_SCORE: 2200,
  FIRESTARTER_SPAWN_MIN_WAVE: 5,

  // ARES — player-size duelist: advanced movement, dodge-dashes incoming fire,
  // deploys a proximity mine, strafes and kites. High skill ceiling to fight.
  ARES_HP: 320,
  ARES_RADIUS: 26,                    // ~player scale
  ARES_SPEED: 150,                    // matches a fast rig
  ARES_DAMAGE_SHOT: 16,
  ARES_DAMAGE_DASH: 26,
  ARES_DAMAGE_CONTACT: 12,
  ARES_CONTACT_COOLDOWN: 0.7,
  ARES_FIRE_CD: 0.45,
  ARES_PROJECTILE_SPEED: 560,
  ARES_AIM_ACCURACY: 0.9,             // near-perfect lead, small jitter
  ARES_AIM_JITTER: 0.06,
  ARES_DODGE_CD: 2.2,                 // cooldown between reactive dodges
  ARES_DODGE_TRIGGER_DIST: 260,       // dodges bullets/threats inside this range
  ARES_DASH_SPEED: 900,
  ARES_DASH_DURATION: 0.22,
  ARES_GADGET_CD: 7.0,                // deploys a proximity mine
  ARES_MINE_DAMAGE: 45,
  ARES_MINE_RADIUS: 95,
  ARES_MINE_ARM_TIME: 0.6,
  ARES_MINE_LIFETIME: 12,
  ARES_STRAFE_RADIUS: 235,            // preferred orbit standoff
  ARES_DEVOUR_THRESHOLD: 0.35,        // only devourable when nearly dead
  ARES_SCORE: 2000,
  ARES_SPAWN_MIN_WAVE: 6,

  // DARK MATTER — the hardest regular enemy. Player-like duelist AI (dodge-dash,
  // strafe, burst fire). Always arrives as a pack of THREE on staggered random
  // timers; every one must die, and each death tears open a Void Well.
  DARK_MATTER_HP: 600,
  DARK_MATTER_RADIUS: 32,
  DARK_MATTER_SPEED: 165,
  DARK_MATTER_DAMAGE_SHOT: 18,
  DARK_MATTER_DAMAGE_CONTACT: 14,
  DARK_MATTER_CONTACT_COOLDOWN: 0.7,
  DARK_MATTER_FIRE_CD: 0.55,          // per burst
  DARK_MATTER_BURST: 2,               // rounds per burst
  DARK_MATTER_BURST_GAP: 0.09,
  DARK_MATTER_PROJECTILE_SPEED: 600,
  DARK_MATTER_AIM_ACCURACY: 0.92,
  DARK_MATTER_AIM_JITTER: 0.05,
  DARK_MATTER_DODGE_CD: 1.8,
  DARK_MATTER_DODGE_TRIGGER_DIST: 280,
  DARK_MATTER_DASH_SPEED: 950,
  DARK_MATTER_DASH_DURATION: 0.22,
  DARK_MATTER_STRAFE_RADIUS: 260,
  DARK_MATTER_DEVOUR_THRESHOLD: 0.3,
  DARK_MATTER_SCORE: 3000,
  DARK_MATTER_SPAWN_CHANCE: 0.22,     // per wave, once the min wave is reached (every mode except boss missions)
  DARK_MATTER_DUAL_CHANCE: 0.05,      // of those spawns, this share arrives as a PAIR — very rare
  DARK_MATTER_MIN_WAVE: 2,            // campaign / arena missions (per-mission wave count)
  DARK_MATTER_MIN_WAVE_SKIRMISH: 4,   // skirmish endless run
  DARK_MATTER_DUAL_STAGGER_MIN: 3,    // seconds between the pair's arrivals
  DARK_MATTER_DUAL_STAGGER_MAX: 6,

  // VORTEX — rapid precise cannon in tight bursts + a deployable front shield
  // that eats bullets from its facing arc. Answer: flank around the shield.
  VORTEX_HP: 260,
  VORTEX_RADIUS: 30,
  VORTEX_SPEED: 62,
  VORTEX_DAMAGE_SHOT: 13,
  VORTEX_CONTACT_DAMAGE: 12,
  VORTEX_CONTACT_COOLDOWN: 0.8,
  VORTEX_FIRE_CD: 1.5,                // between bursts
  VORTEX_BURST_COUNT: 5,              // rounds per rapid burst
  VORTEX_BURST_GAP: 0.09,             // seconds between rounds in a burst
  VORTEX_PROJECTILE_SPEED: 650,       // fast, precise
  VORTEX_ENGAGE_RANGE: 520,
  VORTEX_SHIELD_HP: 200,              // absorbs this much before breaking
  VORTEX_SHIELD_ARC: 1.05,            // radians each side of facing that the shield covers
  VORTEX_SHIELD_RADIUS: 46,           // px standoff the shield arc is drawn at
  VORTEX_SHIELD_REGEN_CD: 5.0,        // seconds after a break before redeploy
  VORTEX_DEVOUR_THRESHOLD: 0.4,
  VORTEX_SCORE: 1800,
  VORTEX_SPAWN_MIN_WAVE: 4,

  // IGNI — large shotgunner: fires a wide fan of heavy pellets at close-mid range.
  // Devastating up close, harmless at distance. Answer: keep your spacing.
  IGNI_HP: 440,
  IGNI_RADIUS: 40,
  IGNI_SPEED: 58,
  IGNI_DAMAGE_CONTACT: 30,
  IGNI_CONTACT_COOLDOWN: 1.0,
  IGNI_PELLET_COUNT: 9,
  IGNI_PELLET_SPREAD: 0.62,           // radians half-spread of the fan
  IGNI_PELLET_DAMAGE: 15,
  IGNI_FIRE_CD: 2.0,
  IGNI_FIRE_WINDUP: 0.5,              // rack-and-brace telegraph
  IGNI_PROJECTILE_SPEED: 470,
  IGNI_PELLET_RANGE: 430,             // pellets cull past this (close-range threat)
  IGNI_ENGAGE_RANGE: 380,            // won't fire until player within range
  IGNI_DEVOUR_THRESHOLD: 0.4,
  IGNI_SCORE: 1600,
  IGNI_SPAWN_MIN_WAVE: 4,

  // ── Infiltrator (Sprint B — late-game duelist AI) ────────────────────────
  // A skilled human-feeling adversary. Dangerous but learnable: every special
  // action is telegraphed, and it is ONLY devourable in its dash-recovery window.
  INFILTRATOR_HP: 290,               // elite mirror — a real duel, not a quick burst (was 260)
  INFILTRATOR_RADIUS: 27,        // ENEMY PHASE — elite mirror reads at player scale+ (was 21)
  INFILTRATOR_SPEED: 120,            // mobile, circles and kites
  INFILTRATOR_DAMAGE_SHOT: 14,       // per ranged hit (0.9x player-scaled)
  INFILTRATOR_DAMAGE_DASH: 24,       // contact damage during an active dash
  INFILTRATOR_DAMAGE_CONTACT: 10,    // light bump damage when adjacent
  INFILTRATOR_CONTACT_COOLDOWN: 0.8,
  // aim model — imperfect, human-like
  INFILTRATOR_AIM_ACCURACY: 0.85,    // 1 = perfect; lead/aim correctness
  INFILTRATOR_AIM_JITTER: 0.10,      // radians of random spread per shot
  INFILTRATOR_REACTION_MIN: 0.12,    // s latency before reacting to new info
  INFILTRATOR_REACTION_MAX: 0.18,
  INFILTRATOR_DECISION_BASE: 0.25,   // s between utility re-evaluations
  INFILTRATOR_DECISION_JITTER: 0.06,
  INFILTRATOR_FIRE_CD: 0.5,          // s between aimed shots — tighter duel pressure (was 0.55)
  INFILTRATOR_PROJECTILE_SPEED: 520,
  // dash — telegraphed reposition / gap-close, then a vulnerable recovery
  INFILTRATOR_DASH_CD: 6.0,
  INFILTRATOR_DASH_RANGE_MIN: 170,
  INFILTRATOR_DASH_RANGE_MAX: 260,
  INFILTRATOR_DASH_TELEGRAPH: 0.35,  // wind-up tell before dashing
  INFILTRATOR_DASH_SPEED: 1100,
  INFILTRATOR_DASH_RECOVERY: 0.4,    // THE counterplay window — devourable here
  INFILTRATOR_RECOVERY_DAMAGE_MULT: 1.6, // amplified incoming damage in recovery
  // decoy — a shimmering clone that draws fire while it flanks
  INFILTRATOR_DECOY_CD: 18.0,
  INFILTRATOR_DECOY_DURATION: 4.0,
  // smoke — concealment field it can vanish into
  INFILTRATOR_SMOKE_CD: 10.0,
  INFILTRATOR_SMOKE_DURATION: 4.0,
  INFILTRATOR_SMOKE_RADIUS: 160,
  // call backup — telegraphed reinforcement summon (cancellable by damage)
  INFILTRATOR_BACKUP_CD: 37.5,
  INFILTRATOR_BACKUP_TELEGRAPH: 1.5,
  INFILTRATOR_BACKUP_COUNT: 3,
  // steal — contest the player's recovery by denying nearby fodder, then convert
  // that stolen resource into renewed duel pressure (delay makes the mirror stronger).
  INFILTRATOR_STEAL_RANGE: 260,      // looks for fodder this close to the player
  INFILTRATOR_STEAL_HEAL_FRAC: 0.10, // stolen meal restores 10% max HP
  INFILTRATOR_STEAL_DASH_REFUND: 1.5,// stolen meal accelerates the next challenge dash
  INFILTRATOR_STEAL_BAIT_LOCK: 1.0,  // seconds it holds a post-steal challenge stance
  INFILTRATOR_RETREAT_HP: 0.35,      // low HP triggers a smoke-flank, never passive escape
  // BAIT-DUEL (Slice A) — provoke the player into a dash, then counter-dash to force a clash
  INFILTRATOR_BAIT_CD: 8.0,          // cooldown between bait attempts
  INFILTRATOR_BAIT_DURATION: 2.4,    // how long it holds the inviting stance before giving up
  INFILTRATOR_BAIT_RANGE: 230,       // preferred standoff distance to bait from
  INFILTRATOR_BAIT_TRIGGER_DIST: 300,// player-dash proximity that triggers the counter-dash
  INFILTRATOR_BAIT_TRIGGER_DOT: 0.35,// how much the player's dash must point at the Infiltrator to trigger
  INFILTRATOR_SPAWN_MIN_WAVE: 8,     // earliest wave it can appear
  INFILTRATOR_SCORE: 1500,           // high-value elite kill

  // ── INTERCEPTOR PRIME — first Deploy-Map boss (placeholder art) ───
  // A super-sized Interceptor: same duelist AI, but a wall of health behind
  // an armour meter that must be broken before its hull can be cracked.
  INTERCEPTOR_PRIME_HP_MULT: 5,      // ~5x standard Infiltrator hull (290 -> 1450)
  INTERCEPTOR_PRIME_RADIUS_MULT: 1.6,// noticeably larger silhouette
  INTERCEPTOR_PRIME_ARMOR: 600,      // armour meter — absorbs ALL damage first
  INTERCEPTOR_PRIME_SCORE: 8000,     // apex payout for the kill
  INTERCEPTOR_PRIME_NAME: 'INTERCEPTOR PRIME',

  // ── MOLOCH — THE FOURFOLD MAW (SC-6 expansion boss; 4 kit-themed phases) ──
  MOLOCH_NAME: 'MOLOCH',
  MOLOCH_TITLE: 'THE FOURFOLD MAW',
  MOLOCH_HP: 26000,                  // colossal — a four-act endurance duel
  MOLOCH_RADIUS_MULT: 4.4,           // 4.4x player radius — a furnace idol
  MOLOCH_SCORE: 60000,               // expansion-apex payout
  MOLOCH_WARBONDS: 900,              // meta-currency bounty for breaking the SEAL
  MOLOCH_TRANSITION_TIME: 1.8,       // phase-shift lockout (invulnerable roar beat)
  // Phase HP thresholds (fractions of max HP) — 1→2→3→4
  MOLOCH_PHASE2_THRESH: 0.75,        // PYRE  -> WAR   at 75%
  MOLOCH_PHASE3_THRESH: 0.50,        // WAR   -> STORM at 50%
  MOLOCH_PHASE4_THRESH: 0.25,        // STORM -> EMBER at 25%
  MOLOCH_CONTACT_DMG: 34,            // body-contact damage (dodgeable — it's slow)
  MOLOCH_SPEED: 34,                  // baseline drift toward player (very slow)
  // Phase 1 — PYRE (FIRESTARTER kit): rotating flame cones + radial fire novas
  MOLOCH_P1_CONE_CD: 1.5,            // spacing between cone sweeps
  MOLOCH_P1_CONE_TELEGRAPH: 0.85,    // cone bloom warn time
  MOLOCH_P1_CONE_DMG: 22,
  MOLOCH_P1_NOVA_CD: 3.4,            // radial fire-nova cadence
  MOLOCH_P1_NOVA_COUNT: 26,          // bullets per nova ring
  MOLOCH_P1_NOVA_DMG: 18,
  MOLOCH_P1_NOVA_SPEED: 210,
  // Phase 2 — WAR (ARES kit): adds + telegraphed ram charge + aimed volleys
  MOLOCH_P2_VOLLEY_CD: 1.15,
  MOLOCH_P2_VOLLEY_DMG: 20,
  MOLOCH_P2_VOLLEY_SPEED: 340,
  MOLOCH_P2_VOLLEY_SPREAD: 0.20,     // rad half-spread of the 3-round aimed volley
  MOLOCH_P2_RAM_WINDUP: 1.0,
  MOLOCH_P2_RAM_SPEED: 560,
  MOLOCH_P2_RAM_CD: 4.2,
  MOLOCH_P2_ADD_CD: 6.5,             // add-summon cadence
  MOLOCH_P2_ADD_COUNT: 2,
  // Phase 3 — STORM (VORTEX kit): rapid precise bursts + bullet-hell spiral
  MOLOCH_P3_BURST_CD: 0.5,           // fast aimed 2-round burst
  MOLOCH_P3_BURST_DMG: 15,
  MOLOCH_P3_BURST_SPEED: 460,
  MOLOCH_P3_SPIRAL_CD: 0.12,         // spiral emit interval (bullet hell)
  MOLOCH_P3_SPIRAL_ARMS: 3,          // simultaneous spiral arms
  MOLOCH_P3_SPIRAL_DMG: 13,
  MOLOCH_P3_SPIRAL_SPEED: 190,
  // Phase 4 — EMBER (IGNI kit): shotgun pellet storms + ember/meteor rain
  MOLOCH_P4_SHOTGUN_CD: 1.35,
  MOLOCH_P4_SHOTGUN_PELLETS: 9,
  MOLOCH_P4_SHOTGUN_SPREAD: 0.5,
  MOLOCH_P4_SHOTGUN_DMG: 14,
  MOLOCH_P4_SHOTGUN_SPEED: 300,
  MOLOCH_P4_METEOR_CD: 1.6,          // ember/meteor rain cadence
  MOLOCH_P4_METEOR_COUNT: 3,         // meteors per drop
  MOLOCH_P4_METEOR_TELEGRAPH: 1.05,  // ground-ring warn before impact
  MOLOCH_P4_METEOR_RADIUS: 96,
  MOLOCH_P4_METEOR_DMG: 30,

  // ── THE BASTION — Stronghold boss (octagonal fortress, 3 phases) ──
  BASTION_HP: 8000,                  // massive hull — a siege, not a skirmish
  BASTION_RADIUS_MULT: 3.5,          // 3.5x player radius — a rolling fortress
  BASTION_NAME: 'THE BASTION',
  BASTION_SCORE: 15000,              // stronghold payout
  BASTION_SPEED: 66,                 // ~60% of player base speed (used in ASSAULT)
  // Phase HP thresholds (fractions of max HP)
  BASTION_PHASE2_THRESH: 0.70,       // ARTILLERY -> ASSAULT at 70%
  BASTION_PHASE3_THRESH: 0.30,       // ASSAULT -> MELTDOWN at 30%
  BASTION_TRANSITION_TIME: 1.4,      // phase-transition cinematic lockout (roar/armour)
  // Weakpoint damage multipliers
  BASTION_TRACK_WEAK: 2.0,           // tracks / backside (ram recovery window)
  BASTION_CORE_WEAK: 3.0,            // exposed core in MELTDOWN
  BASTION_CANNON_WEAK: 1.5,          // cannon base (folded into general in this pass)
  // Close-range air-aura counterattack (shared across all phases)
  BASTION_AIR_AURA_TRIGGER_RADIUS: 180,
  BASTION_AIR_AURA_RADIUS: 195,
  BASTION_AIR_AURA_TELEGRAPH: 0.55,
  BASTION_AIR_AURA_DURATION: 0.45,
  BASTION_AIR_AURA_COOLDOWN: 5.8,
  BASTION_AIR_AURA_DAMAGE: 28,
  BASTION_AIR_AURA_PUSH: 440,
  // Phase 1 ARTILLERY
  BASTION_P1_CANNON_CHARGE: 2.0,     // charge time before the shell lands
  BASTION_P1_MARKER_LEAD: 1.2,       // marker appears 1.2s into charge (0.8s to clear)
  BASTION_P1_AOE_RADIUS: 120,        // shell splash radius
  BASTION_P1_AOE_DMG: 45,            // shell direct damage
  BASTION_P1_CANNON_CD: 3.2,         // spacing between volleys
  BASTION_P1_SUPPRESS_CD: 1.1,       // suppression turret spray interval
  // Phase 2 ASSAULT
  BASTION_P2_MOVE_FRAC: 0.6,         // 60% player speed
  BASTION_P2_RAM_WINDUP: 1.0,        // telegraph before dash
  BASTION_P2_RAM_DIST: 300,          // dash distance
  BASTION_P2_RAM_SPEED: 520,         // px/s dash speed
  BASTION_P2_RAM_DMG: 60,            // contact damage
  BASTION_P2_RAM_STUN: 1.0,          // player stun on hit
  BASTION_P2_RAM_RECOVERY: 1.5,      // exposed punish window after dash
  BASTION_P2_RAM_CD: 4.5,            // spacing between rams
  BASTION_P2_DRONE_INTERVAL: 8.0,    // drone deploy interval
  BASTION_P2_DRONE_COUNT: 2,         // scrappers per deploy
  BASTION_P2_DRONE_HP: 200,          // scrapper hull
  // Phase 3 MELTDOWN
  BASTION_P3_CANNON_CHARGE: 0.6,     // fast charge, NO marker
  BASTION_P3_BARRAGE: 3,             // shots per barrage
  BASTION_P3_BARRAGE_SPACING: 0.25,  // seconds between barrage shots
  BASTION_P3_CANNON_CD: 2.0,
  BASTION_P3_RAM_WINDUP: 0.5,        // faster telegraph
  BASTION_P3_RAM_SPEED: 450,         // px/s (doc value)
  BASTION_P3_RAM_CD: 3.0,
  BASTION_P3_SPEED_BONUS: 1.2,       // +20% movement
  BASTION_P3_OIL_DPS: 15,            // burning oil trail damage per second
  BASTION_P3_OIL_CD: 0.55,           // interval between oil drops
  BASTION_P3_OIL_RADIUS: 55,         // puddle radius
  BASTION_P3_OIL_LIFE: 4.5,          // puddle lifetime (s)
  BASTION_FORTRESS_BUSTER_TIME: 180, // sub-3:00 kill earns the title

  // ── THE TRIAD — Gank Squad boss (3 coordinated members, 7000 HP total) ──
  TRIAD_NAME: 'THE TRIAD',
  TRIAD_SCORE: 12000,                // squad payout for wiping all three
  TRIAD_ARENA_MARGIN: 90,            // keep the fight in the open 'Ambush Pit'
  TRIAD_ORBIT_SPEED: 0.16,           // slow shared rotation keeps the three attack sectors moving
  TRIAD_SEPARATION_RADIUS: 220,      // soft personal space: repel rather than hard-separate
  TRIAD_SEPARATION_STEER: 1.1,
  TRIAD_VANGUARD_ORBIT_DIST: 42,     // close enough to retain its existing contact attack
  TRIAD_AGGRO_SPEED_PER_LOSS: 0.15,
  TRIAD_AGGRO_FIRE_RATE_PER_LOSS: 0.20,
  TRIAD_AGGRO_GLOW: 0.32,
  TRIAD_LAST_STAND_GLOW: 0.48,
  // VANGUARD — frontal-shield bruiser
  TRIAD_VANGUARD_HP: 3500,
  TRIAD_VANGUARD_RADIUS: 34,
  TRIAD_VANGUARD_SPEED: 74,          // slow, relentless advance
  TRIAD_VANGUARD_TURN: 1.5,          // rad/s — slow turn so the player can flank the shield
  TRIAD_VANGUARD_DR: 0.5,            // 50% damage reduction from the frontal arc
  TRIAD_VANGUARD_SHIELD_ARC: 1.2,    // half-angle (rad) of the frontal shield cone (~68°)
  TRIAD_VANGUARD_DAMAGE: 30,         // contact ram damage
  TRIAD_VANGUARD_CONTACT_CD: 0.8,
  // STALKER — cloak + 500px/s dash ambusher
  TRIAD_STALKER_HP: 2000,
  TRIAD_STALKER_RADIUS: 20,
  TRIAD_STALKER_SPEED: 150,          // circles / repositions between dashes
  TRIAD_STALKER_DASH_SPEED: 500,     // spec: 500px/s dash
  TRIAD_STALKER_DASH_CD: 3.8,
  TRIAD_STALKER_DASH_TELEGRAPH: 0.45,
  TRIAD_STALKER_DASH_DURATION: 0.34,
  TRIAD_STALKER_DASH_RECOVERY: 0.7,  // exposed punish window
  TRIAD_STALKER_DASH_DAMAGE: 42,
  TRIAD_STALKER_CONTACT_DAMAGE: 16,
  TRIAD_STALKER_CONTACT_CD: 0.6,
  TRIAD_STALKER_CLOAK_TIME: 3.0,     // seconds hidden
  TRIAD_STALKER_UNCLOAK_TIME: 2.6,   // seconds visible between cloaks
  TRIAD_STALKER_CLOAK_ALPHA: 0.16,   // render alpha while cloaked
  // WEAVER — orbit drones + squad repair
  TRIAD_WEAVER_HP: 1500,
  TRIAD_WEAVER_RADIUS: 24,
  TRIAD_WEAVER_SPEED: 100,           // kites away from the player
  TRIAD_WEAVER_KITE_DIST: 340,       // preferred standoff distance
  TRIAD_WEAVER_DRONES: 3,            // spec: 3 orbit drones
  TRIAD_WEAVER_DRONE_ORBIT: 46,      // orbit radius around the weaver
  TRIAD_WEAVER_DRONE_SPIN: 1.6,      // rad/s orbit speed
  TRIAD_WEAVER_REPAIR_CD: 6.5,       // seconds between repair pulses
  TRIAD_WEAVER_REPAIR_AMOUNT: 160,   // HP restored to each living member per pulse
  TRIAD_WEAVER_REPAIR_RANGE: 520,    // members within this range get healed
  TRIAD_WEAVER_CONTACT_DAMAGE: 12,
  TRIAD_WEAVER_CONTACT_CD: 0.7,

  // ══ UMBRA — final boss (predator-mask: head-detach → bullet-hell → chomp finisher) ══
  // Ported from the design handover. 2D top-down enemy-entity port (not the C# 3D draft).
  UMBRA_NAME: 'UMBRA',
  UMBRA_SCORE: 18000,                // apex final-boss payout
  UMBRA_RADIUS_MULT: 3.2,            // large angular predator-head silhouette
  // Phase 1 — DASH DUEL (armored chassis, head still seated)
  UMBRA_CHASSIS_HP: 6000,            // chassis hull for the duel phase
  UMBRA_HEADDETACH_THRESH: 0.55,     // DashDuel -> HeadDetached when chassis HP <= 55%
  UMBRA_P1_FIRE_CD: 1.15,            // base seconds between chassis pellet fans
  UMBRA_P1_FAN: 5,                   // pellets in the wider, dodgeable chassis fan
  UMBRA_P1_FAN_SPREAD: 0.82,         // radians across the fan
  UMBRA_P1_BULLET_SPEED: 260,        // px/s chassis projectile
  UMBRA_P1_BULLET_DMG: 5,            // deliberately light damage per pellet
  UMBRA_CHASSIS_SPEED: 70,           // slow menacing advance/reposition
  UMBRA_TELEPORT_FIRST_DELAY: 2.8,   // first tell follows the opening duel
  UMBRA_TELEPORT_COOLDOWN: 5.4,      // seconds between safe repositioning teleports
  UMBRA_TELEPORT_TELEGRAPH: 0.55,    // destination warning duration
  UMBRA_TELEPORT_DISTANCE: 320,      // desired distance from the player on arrival
  // Phase 1b — HEAD DETACHED (orbits chassis, buffs it, destructible)
  UMBRA_HEAD_HP: 1500,               // head hull (scaled up from the 300 draft for this game)
  UMBRA_HEAD_RADIUS_MULT: 1.3,       // head is smaller than the chassis
  UMBRA_HEAD_ORBIT_RADIUS: 260,      // orbit radius around the chassis
  UMBRA_HEAD_ORBIT_SPEED: 2.2,       // rad/s orbit angular speed
  UMBRA_HEAD_ANCHOR_LERP: 0.05,      // damped follow of the orbit center (fixes jitter)
  UMBRA_HEAD_BUFF_INTERVAL: 4.0,     // seconds between chassis buff ticks
  UMBRA_HEAD_FIRE_CD: 0.95,          // head adds more frequent, low-damage harassment
  UMBRA_BUFF_FIRE_BONUS: 0.25,       // +25% fire-rate per tick (as a multiplier step)
  UMBRA_BUFF_RESIST_BONUS: 0.10,     // +10% resist per tick
  UMBRA_BUFF_FIRE_MAX: 2.0,          // fire-rate multiplier cap
  UMBRA_BUFF_RESIST_MAX: 1.5,        // resist multiplier cap
  // Phase 2 — CHASSIS REVEAL (explode cutscene) + BULLET HELL
  UMBRA_REVEAL_TIME: 1.6,            // chassis explode cinematic lockout
  UMBRA_ALIEN_HP: 4000,             // revealed alien-form hull (chomp is the true kill)
  UMBRA_ALIEN_RADIUS_MULT: 2.2,
  UMBRA_DAMAGE_PHASES_TO_GLOW: 3,    // completed damage windows before ChompReady
  UMBRA_STRAFE_DURATION: 6.0,        // strafe wave length (s)
  UMBRA_DAMAGE_WINDOW_DURATION: 4.5, // damage-window wave length (s)
  UMBRA_BH_FIRE_INTERVAL: 0.4,       // burst spacing in a strafe wave
  UMBRA_BH_BULLETS_PER_BURST: 20,   // dense radial rings; a deliberate gap stays open
  UMBRA_BH_BULLET_SPEED: 190,        // slower projectiles leave time to dodge
  UMBRA_BH_BULLET_DMG: 4,            // light per-hit damage for the denser patterns
  UMBRA_BH_GAP_HALF_ANGLE: 0.3,      // protected corridor aimed toward the player
  UMBRA_PATTERN_FIRST_DELAY: 0.8,    // initial grace before the first aimed pattern
  UMBRA_PATTERN_INTERVAL: 1.65,      // time between warned fan/lane patterns
  UMBRA_PATTERN_TELEGRAPH: 0.55,     // visible aiming tell before each pattern
  UMBRA_PATTERN_FAN_COUNT: 9,        // broad fan leaves lateral dodge gaps
  UMBRA_PATTERN_FAN_SPREAD: 1.12,    // radians across the broad fan
  UMBRA_PATTERN_LANE_COUNT: 5,       // pellets in each of three separated lanes
  UMBRA_PATTERN_LANE_SPREAD: 0.16,   // radians within each lane
  UMBRA_PATTERN_LANE_ANGLE: 0.58,    // radians between the center and side lanes
  UMBRA_PATTERN_BULLET_SPEED: 185,   // px/s for warned aimed patterns
  UMBRA_PATTERN_BULLET_DMG: 4,
  // Phase 3 — CHOMP READY (dash into the open maw)
  UMBRA_CHOMP_RADIUS: 150,           // dash-in trigger radius around the alien core
  UMBRA_CHOMP_TIMEOUT: 6.0,          // uncommitted window drops back to a strafe wave

  // ═════ BLUE RIG — BULWARK (dash / defense / crowd control) ═════
  // Loop: DASH IN → THROW SWORD → PULL → DASH INTO PILE → SHRED → STEAL ARMOR.
  // Defense is EARNED from carnage, never handed over.

  // ── Passive: ANCHOR STANCE ──
  BULWARK_STANCE_DELAY: 0.3,         // s stationary before the stance engages
  BULWARK_STANCE_DR: 0.10,           // +10% damage reduction while planted

  // ── Ability 1: BRACER DASH (replaces the stock dash profile for BLUE) ──
  BRACER_DASH_DISTANCE: 320,         // px of travel (balance pass: was 380)
  BRACER_DASH_DURATION: 0.155,       // s (→ ~2065 px/s; was ~2533)
  BRACER_DASH_IFRAME: 0.10,          // s invulnerable from dash start
  BRACER_DASH_STAGGER_RADIUS: 40,    // px exit shockwave
  BRACER_DASH_STAGGER_DMG: 15,
  BRACER_DASH_STAGGER_TIME: 0.2,     // s enemy stun on exit — kills infinite-dash abuse
  BRACER_DASH_COOLDOWN: 1.6,

  // ── UNIVERSAL OVERCLOCK [F] — every rig (session 46). Not the OVERCLOCKED mega-buff. ──
  OVERCLOCK_SPEED_BONUS: 0.33,       // +33% base move speed while active
  OVERCLOCK_DURATION: 10,            // s active
  OVERCLOCK_COOLDOWN: 30,            // s recharge after it ends — PLACEHOLDER, awaiting director approval

  // ── Food weapon: RAIL-SWORD "CROWBAR" ([Q]) ──
  RAIL_SWORD_SPEED: 700,             // px/s, straight, no arc
  RAIL_SWORD_RANGE: 600,
  RAIL_SWORD_CHARGE_PER_ENEMY: 0.10, // 10% super charge per unique tethered enemy
  RAIL_SWORD_MAX_TETHERS: 8,         // caps charge gain per throw
  RAIL_SWORD_COOLDOWN: 6.0,

  // ── Super: MAELSTROM SHRED ──
  MAELSTROM_BASE_DAMAGE: 600,        // total across the 3-hit path
  MAELSTROM_HITS: 3,                 // 200 per hit, penetrating
  MAELSTROM_DMG_PER_EXTRA: 0.12,     // +12% per tethered enemy (up to the tether cap)
  MAELSTROM_ARMOR_CONVERT: 0.20,     // 20% of damage dealt → temporary armour
  MAELSTROM_ARMOR_DURATION: 8.0,
  MAELSTROM_ARMOR_CAP: 0.60,         // hard ceiling on stolen DR
  MAELSTROM_ARMOR_PER_DMG: 0.0012,   // damage → DR conversion slope (600 dmg ≈ +43% DR)
  MAELSTROM_DASH_SPEED: 1000,
  MAELSTROM_RECOVERY: 1.0,
  MAELSTROM_CHARGE_REQUIRED: 1.0,           // s vulnerable window after the pass
  MAELSTROM_FORWARD_RANGE: 320,      // narrow forward shred when no sword is embedded

  // ===== BEHEMOTH Q — homing rocket salvo =====
  BEHEMOTH_ROCKET_DAMAGE: 990,                // 3x the current 330 direct damage
  BEHEMOTH_ROCKET_SIZE: 4,                    // px; used by both missile art and collision margin
  BEHEMOTH_ROCKET_SPEED: 760,                 // px/s
  BEHEMOTH_ROCKET_SPLASH_RADIUS: 58,          // px; enemy-only impact splash
  BEHEMOTH_ROCKET_SPLASH_DAMAGE: 120,         // HP at the blast centre, below direct damage

  // ===== RED RIG — HELLFORGE Q: incendiary Auto-MG =====
  // Duration is 50% longer than the previous 5.5 s window; burn is direct-hit only.
  HELLFORGE_Q_DURATION: 8.25,                // seconds
  HELLFORGE_Q_HEAT_PER_BURST: 7.0,            // preserves the full window before heat lockout
  HELLFORGE_Q_BURN_DAMAGE_PER_TICK: 5,        // HP per burn tick
  HELLFORGE_Q_BURN_DURATION: 3.0,             // seconds
  HELLFORGE_Q_BURN_TICK_RATE: 0.5,             // seconds between burn ticks

  // ===== RED RIG — "HELLFORGE" (FIREPOWER) =====
  // Twin-linked auto cannons and a charge-fed execution volley. Everything about
  // RED is throughput.
  // ── Twin cannon: every MG round now leaves BOTH barrels ──
  MG_TWIN_BARREL_OFFSET: 13,         // px lateral spacing of the two muzzles
  MG_TWIN_CONVERGE: 0.028,           // rad each barrel toes inward (rounds cross downrange)
  MG_TWIN_DAMAGE_MULT: 0.64,         // per-barrel damage scale (2 x 0.64 = 1.28 total)
  // ── V: EXECUTION VOLLEY — the super. Charge on hits/kills, then salvo. ──
  VOLLEY_CHARGE_PER_HIT: 0.010,
  VOLLEY_CHARGE_PER_KILL: 0.07,
  VOLLEY_CHARGE_REQUIRED: 1.0,
  VOLLEY_SHELLS: 9,
  VOLLEY_INTERVAL: 0.1,              // s between shells in the salvo
  VOLLEY_DAMAGE: 130,
  VOLLEY_SPEED: 980,
  VOLLEY_RANGE: 950,                 // acquisition range for salvo targets
  VOLLEY_BLAST: 78,                  // splash radius on impact

  // ===== YELLOW RIG — "ARCLIGHT" (GADGETS / SUPPORT) =====
  // ── ROCKET POD: every EMP launch also kicks a crit rocket at the nearest foe ──
  ROCKET_POD_DAMAGE: 72,
  ROCKET_POD_SPEED: 540,
  ROCKET_POD_TURN: 5.0,              // rad/s homing authority
  ROCKET_POD_LIFE: 2.6,
  ROCKET_POD_ACQUIRE_RANGE: 780,
  ROCKET_POD_BLAST: 92,
  ROCKET_POD_BLAST_DAMAGE: 40,
  ROCKET_POD_STUN: 1.3,
  ROCKET_POD_CRIT_MARK: 6,           // s a struck enemy stays crit-marked
  ROCKET_POD_MARK_CRIT_BONUS: 0.35,  // extra crit chance vs a marked enemy
  ROCKET_POD_CRIT_BONUS: 0.22,       // player-wide crit chance granted on hit
  ROCKET_POD_CRIT_DURATION: 5,
  ROCKET_POD_CRIT_MULT: 1.7,         // crit multiplier floor while the buff runs
  // ── F: NANOFORGE FIELD — a support bubble: regen + accelerated gadget cycling ──
  NANOFORGE_RADIUS: 150,
  NANOFORGE_DURATION: 6,
  NANOFORGE_HPS: 10,                 // HP per second while inside
  NANOFORGE_CD_RELIEF: 1.8,          // extra gadget-cooldown drain multiplier inside
  NANOFORGE_COOLDOWN: 14,
  // ── C: TESLA PYLON — a planted mast that arcs stunning lightning ──
  PYLON_RADIUS: 270,
  PYLON_LIFETIME: 12,
  PYLON_ARC_INTERVAL: 0.8,
  PYLON_ARC_TARGETS: 3,
  PYLON_DAMAGE: 36,
  PYLON_STUN: 0.55,
  PYLON_COOLDOWN: 18,
  // ── V: OVERCHARGE UPLINK — the super: crit surge + continuous rocket fire ──
  UPLINK_CHARGE_PER_STUN: 0.025,
  UPLINK_CHARGE_PER_GADGET: 0.12,
  UPLINK_CHARGE_PER_ROCKET: 0.05,
  UPLINK_CHARGE_REQUIRED: 1.0,
  UPLINK_DURATION: 6,
  UPLINK_CRIT_BONUS: 0.5,
  UPLINK_ROCKET_INTERVAL: 0.5,

  // ── Slice C: Duel Spawn Composer ─────────────────────────────────
  // Stages a clean 1v1 Infiltrator duel — the purest test of intelligent
  // aggression: out-dash the mirror or be hunted.
  DUEL_MIN_WAVE: 6,                  // no duels until the player has weight behind them
  DUEL_COOLDOWN: 45,                 // seconds between composed duels
  DUEL_RECHECK_DELAY: 3,             // wait between eligibility rolls once earned
  DUEL_TRIGGER_CHAIN: 4,             // a chain this deep earns a challenge duel...
  DUEL_CALM_ENEMY_MAX: 3,            // ...OR a quiet arena (few live foes) for a clean 1v1 read
  DUEL_TRIGGER_CHANCE: 0.5,          // per-eligible roll so it feels earned, not scripted
  DUEL_WINDOW: 6.0,                  // seconds of fodder suppression after a duel is composed
  DUEL_SPAWN_DIST_MIN: 420,          // the mirror enters at a dramatic standoff
  DUEL_SPAWN_DIST_MAX: 560,
  DUEL_TIMEOUT: 40,                  // if neither side resolves, the duel is called (escaped)
  DUEL_OPENING_BAIT_LOCK: 1.4,       // authored duel opens with a readable challenge stance

  // ── Heavy Ordnance variants — FLECHETTE + CALAMITY ───────────────
  // Every ordnance reload rolls a variant: Hell decides which monstrous
  // tool you get. Scarce ammo forces a decisive domination spike.
  // FLECHETTE — a wall of armour-shredding shards: a huge wide spray for
  // crowd deletion wrapped around a tight core lance that punches through
  // anything.
  FLECHETTE_SHARD_COUNT: 24,         // wide spray shards
  FLECHETTE_SPREAD_DEG: 64,          // wide cone
  FLECHETTE_CORE_COUNT: 9,           // concentrated central burst
  FLECHETTE_CORE_SPREAD_DEG: 7,      // tight lance
  FLECHETTE_SPEED: 1500,
  FLECHETTE_DAMAGE: 52,              // per spray shard
  FLECHETTE_CORE_DAMAGE: 95,         // per core shard — the "destroys anything" lance
  FLECHETTE_PIERCE: 4,
  FLECHETTE_SHARD_RADIUS: 3,
  FLECHETTE_RECOIL: 26,
  // CALAMITY — a slow, sinking little sun. Detonates into an enormous radiant
  // nova that scorches everything in a huge radius and leaves it burning.
  CALAMITY_SPEED: 360,
  CALAMITY_RADIUS: 15,
  CALAMITY_LIFE: 1.7,
  CALAMITY_ARM_TIME: 0.05,
  CALAMITY_DAMAGE: 300,
  CALAMITY_BLAST_RADIUS: 340,
  CALAMITY_RECOIL: 22,
  CALAMITY_SHAKE: 26,
  CALAMITY_HITSTOP: 0.06,

  // ── AMBER — collapsing black-hole singularity ──
  AMBER_SPEED: 640,               // dark orb travels fast
  AMBER_PROJECTILE_RADIUS: 9,
  AMBER_ARM_TIME: 0.05,
  AMBER_TRAVEL_LIFE: 0.5,         // flight time before it auto-anchors
  AMBER_PULL_DURATION: 1.9,       // how long the well drags before collapse
  AMBER_PULL_RADIUS: 380,         // gravitational reach
  AMBER_PULL_FORCE: 900,          // peak inward accel at the core (falls off with distance)
  AMBER_CORE_RADIUS: 30,          // inner event horizon (max DoT band)
  AMBER_DOT_DPS: 70,              // damage/sec at the core while dragged (scales with closeness)
  AMBER_COLLAPSE_DAMAGE: 380,     // implosion nova damage
  AMBER_COLLAPSE_RADIUS: 300,
  AMBER_COLLAPSE_SHAKE: 30,
  AMBER_COLLAPSE_HITSTOP: 0.07,
  AMBER_RECOIL: 20,

  // STORM CORE — hurled storm node that chains lightning between enemies, then
  // discharges a final EMP nova. Lightning counterpart to AMBER's gravity well.
  STORM_SPEED: 720,               // electric orb flies fast
  STORM_PROJECTILE_RADIUS: 8,
  STORM_ARM_TIME: 0.05,
  STORM_TRAVEL_LIFE: 0.45,        // flight time before it auto-anchors
  STORM_DURATION: 1.6,            // how long the anchored node keeps striking
  STORM_RADIUS: 340,              // reach from the node to the first target
  STORM_STRIKE_INTERVAL: 0.16,    // seconds between chain discharges
  STORM_STRIKE_DAMAGE: 62,        // damage to the primary struck enemy
  STORM_CHAIN_RANGE: 200,         // jump distance between chained enemies
  STORM_CHAIN_MAX: 4,             // enemies a single strike leaps through
  STORM_CHAIN_FALLOFF: 0.82,      // damage multiplier applied each jump
  STORM_STUN: 0.35,               // brief stun per lightning hit
  STORM_FINAL_DAMAGE: 240,        // EMP nova damage on expiry
  STORM_FINAL_RADIUS: 300,
  STORM_FINAL_STUN: 0.85,         // stun applied by the final nova
  STORM_SHAKE: 22,
  STORM_HITSTOP: 0.05,
  STORM_RECOIL: 16,
  STORM_ARC_LIFE: 0.13,           // lightning-bolt VFX lifetime

  // ══ CHAINGUN — rotary-fire burst ordnance (sustained bullet hose) ══
  CHAINGUN_DURATION: 1.8,            // burst length in seconds
  CHAINGUN_FIRE_RATE: 20,            // rounds per second
  CHAINGUN_DAMAGE: 28,               // per-round damage
  CHAINGUN_SPREAD: 0.12,             // half-cone radians
  CHAINGUN_BULLET_SPEED: 1100,       // round travel speed
  CHAINGUN_RECOIL: 4,
  CHAINGUN_SHAKE: 3,
  CHAINGUN_HITSTOP: 0.01,
  // ALT — SIEGE ROTARY: slower, heavier, piercing
  CHAINGUN_ALT_FIRE_RATE: 8,         // rounds per second (slower)
  CHAINGUN_ALT_DAMAGE: 72,           // heavier per-round
  CHAINGUN_ALT_SPREAD: 0.06,         // tighter cone
  CHAINGUN_ALT_PIERCE: 3,            // enemies each round pierces

  // ══ RAILSPIKE — homing armour-piercing spike ordnance ══
  RAILSPIKE_SPEED: 650,              // initial spike velocity
  RAILSPIKE_DAMAGE: 220,             // impact damage
  RAILSPIKE_LIFE: 2.0,               // seconds before expiry
  RAILSPIKE_RADIUS: 8,               // collision radius
  RAILSPIKE_TURN_RATE: 4.5,          // radians/sec homing steer
  RAILSPIKE_PIERCE: 2,               // enemies it can punch through
  RAILSPIKE_RECOIL: 14,
  RAILSPIKE_SHAKE: 12,
  RAILSPIKE_HITSTOP: 0.04,
  // ALT — TRIPLE SPIKE: 3 smaller fan spikes
  RAILSPIKE_ALT_COUNT: 3,
  RAILSPIKE_ALT_SPREAD: 0.3,         // radians between spikes
  RAILSPIKE_ALT_DAMAGE_MULT: 0.45,   // per-spike damage multiplier
  RAILSPIKE_ALT_PIERCE: 1,

  // ══ SASQUATCH — huge slow mini-boss, persistent pressure ══
  SASQUATCH_HP: 2800,                // enormous health pool
  SASQUATCH_RADIUS: 36,              // very large chassis
  SASQUATCH_SPEED: 45,               // slow but relentless
  SASQUATCH_DAMAGE_CONTACT: 45,      // heavy slam
  SASQUATCH_CONTACT_CD: 1.2,
  SASQUATCH_FIRE_CD: 3.0,            // seconds between chaingun bursts
  SASQUATCH_BURST_DURATION: 1.5,     // length of each burst
  SASQUATCH_FIRE_RATE: 10,           // rounds per second during burst
  SASQUATCH_BULLET_DAMAGE: 14,       // per-round (low individually, adds up)
  SASQUATCH_BULLET_SPEED: 600,
  SASQUATCH_BULLET_SPREAD: 0.2,      // half-cone radians
  SASQUATCH_DEVOUR_THRESHOLD: 0.35,
  SASQUATCH_SCORE: 3500,

  // ══ APHID — pack swarmers, respawn mechanic ══
  APHID_HP: 35,                      // fragile individually
  APHID_RADIUS: 18,                  // beefier mini-tank (was 11) — reads as a real chassis, not a dot
  APHID_SPEED: 160,                  // fast swarmers
  APHID_DAMAGE_CONTACT: 8,
  APHID_CONTACT_CD: 0.5,
  APHID_PACK_SIZE: 5,                // how many spawn per pack
  APHID_RESPAWN_CD: 4.0,             // seconds before a survivor respawns its pack
  APHID_DEVOUR_THRESHOLD: 0.5,
  APHID_SCORE: 120,                  // per kill (pack wipe = pack_size × this)

  // ══ SKIFF gadget (mirrored from GADGET_TUNING for engine use) ══
  SKIFF_COOLDOWN: 12,
  SKIFF_LIFE: 8,
  SKIFF_FIRE_RATE: 8,
  SKIFF_DAMAGE: 8,
  SKIFF_RANGE: 350,
  SKIFF_BULLET_SPEED: 800,
  // ══ WIRE-TRACK gadget (mirrored from GADGET_TUNING for engine use) ══
  WIRE_TRACK_COOLDOWN: 10,
  WIRE_TRACK_LIFE: 15,
  WIRE_TRACK_ARM_TIME: 0.6,
  WIRE_TRACK_RADIUS: 120,
  WIRE_TRACK_ROOT_DURATION: 2.0,
  WIRE_TRACK_BUFF_DURATION: 3.0,
  WIRE_TRACK_BUFF_SPEED: 1.2,

  WRAITH_PHASE_ALPHA: 0.5,       // transparency when phasing through walls

  // ── Phase 26: Jennifer Boss ──────────────────────────────────────
  JENNIFER_HP: 950,                // apex boss — a real fight
  JENNIFER_RADIUS: 30,             // bumped (was 20) — a mini-boss should read big on screen
  JENNIFER_SPEED: 110,             // fast but not fastest
  JENNIFER_DAMAGE_CONTACT: 18,     // heavy melee contact
  JENNIFER_DAMAGE_DASH: 35,        // devastating dash strike
  JENNIFER_DAMAGE_EXECUTE: 65,     // execution spike on staggered player
  JENNIFER_CONTACT_COOLDOWN: 0.6,
  JENNIFER_SCORE: 5000,            // apex-tier kill reward
  // Dash
  JENNIFER_DASH_CD: 4.5,           // base dash cooldown
  JENNIFER_DASH_CD_ENRAGED: 1.2,   // enraged: nearly no cooldown
  JENNIFER_DASH_TELEGRAPH: 0.3,    // visible wind-up
  JENNIFER_DASH_SPEED: 1200,       // slightly faster than Infiltrator
  JENNIFER_DASH_RANGE_MIN: 180,
  JENNIFER_DASH_RANGE_MAX: 320,
  JENNIFER_DASH_RECOVERY: 0.35,    // vulnerable window after dash
  // Phase-Shift (gap closer)
  JENNIFER_PHASE_SHIFT_RANGE: 700, // if player is this far for FAR_TIME, she shifts
  JENNIFER_PHASE_SHIFT_FAR_TIME: 3.5, // seconds at range before shift triggers
  JENNIFER_PHASE_SHIFT_CD: 12.0,   // long cooldown
  JENNIFER_PHASE_SHIFT_TELEGRAPH: 0.6, // visible pre-shift shimmer
  // Execution Spike
  JENNIFER_EXECUTE_RANGE: 350,     // detection range for staggered player
  JENNIFER_EXECUTE_CD: 8.0,
  JENNIFER_EXECUTE_TELEGRAPH: 0.4, // visible charge-up
  JENNIFER_EXECUTE_SPEED: 900,     // fast charge
  // Feint Dash
  JENNIFER_FEINT_CD: 3.0,
  JENNIFER_FEINT_DURATION: 0.25,   // quick sidestep
  JENNIFER_FEINT_SPEED: 600,       // burst lateral movement
  JENNIFER_FEINT_AIM_CONE: 0.4,    // radians — how precisely player must aim to trigger
  // Stalk orbit
  JENNIFER_STALK_RADIUS: 280,      // circle distance
  JENNIFER_STALK_SPEED: 90,
  JENNIFER_STALK_DURATION: 3.0,    // how long she circles before acting
  // Enraged mode
  JENNIFER_ENRAGED_HP_FRAC: 0.30,  // below 30% HP
  JENNIFER_ENRAGED_SPEED_MULT: 1.4,
  // Decision timing
  JENNIFER_DECISION_BASE: 0.6,
  JENNIFER_DECISION_JITTER: 0.15,
  // Duel siphon on win
  JENNIFER_SIPHON_CHAIN: 0.5,      // steals this much chain multiplier on duel win

  // Destructible Walls
  WALL_HP_CONCRETE: 200,
  WALL_HP_WOOD: 80,
  WALL_HP_METAL: 300,
  WALL_HP_GLASS: 40,
  WALL_HP_EXPLOSIVE: 60,
  WALL_ENERGY_PENETRATE_THICKNESS: 25,   // Malice passes through walls thinner than this
  WALL_EXPLOSION_RADIUS: 150,
  WALL_EXPLOSION_DAMAGE: 80,
  WALL_EXPLOSION_ENEMY_DAMAGE: 60,
  WALL_EXPLOSION_PLAYER_DAMAGE: 30,
  WALL_EXPLOSION_WALL_DAMAGE: 120,
  WALL_PHASE_1_THRESHOLD: 0.75,   // 75% HP
  WALL_PHASE_2_THRESHOLD: 0.50,   // 50% HP
  WALL_PHASE_3_THRESHOLD: 0.25,   // 25% HP
  WALL_CRITICAL_PULSE_SPEED: 6,   // pulse speed when critical (phase 3)

  // PHASE 22 — Selective Bloom
  BLOOM_ENABLED: true,
  BLOOM_SCALE: 0.5,              // half-res offscreen canvas (0.5 = 50% resolution)
  BLOOM_BLUR_RADIUS: 12,         // CSS filter blur px (applied at half-res so effective = 2x)
  BLOOM_INTENSITY: 0.45,         // global alpha of the glow layer when composited
  BLOOM_PARTICLE_MIN_ALPHA: 0.3, // only bloom particles with alpha above this
  BLOOM_PARTICLE_SCALE: 1.6,     // scale up particle draw in glow pass for softer spread

  // PHASE 22 — Segmented HP Bar
  HP_BAR_SEGMENTS: 10,           // number of battery-style segments
  HP_BAR_SEGMENT_GAP: 2,        // px gap between segments
} as const;

// =====================================================
// WEAPON MODS — Forge tuning options
// =====================================================

export const WEAPON_MODS: WeaponMod[] = [
  // ---- MALICE (Cannon) ----
  {
    id: 'MALICE_STANDARD',
    name: 'Standard Issue',
    description: 'Balanced fire rate and velocity.',
    slot: 'MALICE',
    statChanges: {},
    requiredRuns: 0,
    starCost: 0,
    tier: 'STANDARD',
  },
  {
    id: 'MALICE_ACCELERATOR',
    name: 'Accelerator Core',
    description: '+20% projectile speed, −10% damage.',
    slot: 'MALICE',
    statChanges: { MALICE_SPEED_MULT: 1.20, MALICE_DAMAGE_MULT: 0.90 },
    requiredRuns: 0,
    starCost: 0,
    tier: 'STANDARD',
  },
  {
    id: 'MALICE_HEAVY_BORE',
    name: 'Heavy Bore',
    description: '+25% damage, −15% fire rate.',
    slot: 'MALICE',
    statChanges: { MALICE_DAMAGE_MULT: 1.25, MALICE_COOLDOWN_MULT: 1.15 },
    requiredRuns: 3,
    starCost: 150,
    tier: 'ADVANCED',
  },
  {
    id: 'MALICE_RAPID_FEED',
    name: 'Rapid Feed',
    description: '+20% fire rate, −15% damage.',
    slot: 'MALICE',
    statChanges: { MALICE_COOLDOWN_MULT: 0.80, MALICE_DAMAGE_MULT: 0.85 },
    requiredRuns: 5,
    starCost: 200,
    tier: 'ADVANCED',
  },
  {
    id: 'MALICE_OVERCHARGE',
    name: 'Overcharge Coils',
    description: '+45% damage, −20% fire rate. Brutal, deliberate strikes.',
    slot: 'MALICE',
    statChanges: { MALICE_DAMAGE_MULT: 1.45, MALICE_COOLDOWN_MULT: 1.20 },
    requiredRuns: 0,
    starCost: 350,
    tier: 'ELITE',
  },
  {
    id: 'MALICE_HAIRTRIGGER',
    name: 'Hair Trigger',
    description: '+35% fire rate, +15% projectile speed, −20% damage. Relentless pressure.',
    slot: 'MALICE',
    statChanges: { MALICE_COOLDOWN_MULT: 0.65, MALICE_SPEED_MULT: 1.15, MALICE_DAMAGE_MULT: 0.80 },
    requiredRuns: 0,
    starCost: 400,
    tier: 'ELITE',
  },
  // ---- HELLSTORM (Shotgun) ----
  {
    id: 'HELLSTORM_STANDARD',
    name: 'Standard Load',
    description: 'Balanced spread and payload.',
    slot: 'HELLSTORM',
    statChanges: {},
    requiredRuns: 0,
    starCost: 0,
    tier: 'STANDARD',
  },
  {
    id: 'HELLSTORM_SLUG',
    name: 'Slug Rounds',
    description: '−40% spread, +30% damage per pellet.',
    slot: 'HELLSTORM',
    statChanges: { HELLSTORM_SPREAD_MULT: 0.60, HELLSTORM_DAMAGE_MULT: 1.30 },
    requiredRuns: 0,
    starCost: 0,
    tier: 'STANDARD',
  },
  {
    id: 'HELLSTORM_WIDEBORE',
    name: 'Widebore Choke',
    description: '+35% spread, +2 pellets, −20% damage.',
    slot: 'HELLSTORM',
    statChanges: { HELLSTORM_SPREAD_MULT: 1.35, HELLSTORM_PELLETS_ADD: 2, HELLSTORM_DAMAGE_MULT: 0.80 },
    requiredRuns: 3,
    starCost: 150,
    tier: 'ADVANCED',
  },
  {
    id: 'HELLSTORM_INCENDIARY',
    name: 'Incendiary Pack',
    description: '+40% damage, −1 max ammo.',
    slot: 'HELLSTORM',
    statChanges: { HELLSTORM_DAMAGE_MULT: 1.40, HELLSTORM_AMMO_ADD: -1 },
    requiredRuns: 5,
    starCost: 200,
    tier: 'ADVANCED',
  },
  {
    id: 'HELLSTORM_DRAGONSBREATH',
    name: "Dragon's Breath",
    description: '+3 pellets, +25% spread, +10% damage, −2 max ammo. A wall of fire.',
    slot: 'HELLSTORM',
    statChanges: { HELLSTORM_PELLETS_ADD: 3, HELLSTORM_SPREAD_MULT: 1.25, HELLSTORM_DAMAGE_MULT: 1.10, HELLSTORM_AMMO_ADD: -2 },
    requiredRuns: 0,
    starCost: 350,
    tier: 'ELITE',
  },
  {
    id: 'HELLSTORM_EXECUTIONER',
    name: 'Executioner Choke',
    description: '−55% spread, +55% damage, −1 max ammo. Point-blank execution.',
    slot: 'HELLSTORM',
    statChanges: { HELLSTORM_SPREAD_MULT: 0.45, HELLSTORM_DAMAGE_MULT: 1.55, HELLSTORM_AMMO_ADD: -1 },
    requiredRuns: 0,
    starCost: 400,
    tier: 'ELITE',
  },
];

// =====================================================
// SIGIL DEFINITIONS — Persistent challenge modifiers
// =====================================================

// Each sigil is a leveled risk→power engine. Progress accrues ONLY while equipped
// (you must endure the penalty to grow it). Every level escalates the penalty AND
// grants a small permanent boon — master the weakness, keep the power forever.
export const SIGIL_DEFS: SigilDef[] = [
  {
    id: 'SIGIL_SWIFTBORNE',
    name: 'Sigil of the Swiftborne',
    description: 'Endure faster Hell. Outrun it forever.',
    icon: '⚡',
    color: '#00E5FF',
    metric: 'dashKills',
    baseTarget: 25,
    targetGrowth: 1.55,
    penalty: { key: 'enemySpeedMult', base: 0.30, perLevel: 0.05, dir: 'up' },
    penaltyLabel: 'Enemy Speed',
    boon: { key: 'speedMult', perLevel: 0.03, dir: 'up' },
    boonLabel: 'Tank & Dash Speed',
    milestones: [
      { level: 3, reward: { id: 'TITLE_DEMONRUSH', name: 'Demonrush', type: 'TITLE' } },
      { level: 10, reward: { id: 'TITLE_STORMBORN', name: 'Stormborn', type: 'TITLE' } },
    ],
  },
  {
    id: 'SIGIL_IRONHIDE',
    name: 'Sigil of Ironhide',
    description: 'Endure tougher Hell. Hit harder forever.',
    icon: '🛡',
    color: '#FF6D00',
    metric: 'enemiesKilled',
    baseTarget: 60,
    targetGrowth: 1.5,
    penalty: { key: 'enemyHpMult', base: 0.50, perLevel: 0.08, dir: 'up' },
    penaltyLabel: 'Enemy HP',
    boon: { key: 'damageMult', perLevel: 0.04, dir: 'up' },
    boonLabel: 'Weapon Damage',
    milestones: [
      { level: 3, reward: { id: 'TITLE_HELLBREAKER', name: 'Hellbreaker', type: 'TITLE' } },
      { level: 10, reward: { id: 'TITLE_WORLDENDER', name: 'Worldender', type: 'TITLE' } },
    ],
  },
  {
    id: 'SIGIL_FAMINE',
    name: 'Sigil of Famine',
    description: 'Endure starved healing. Grow vaster forever.',
    icon: '💀',
    color: '#B388FF',
    metric: 'totalDevours',
    baseTarget: 20,
    targetGrowth: 1.55,
    penalty: { key: 'devourHealMult', base: 0.50, perLevel: 0.05, dir: 'down' },
    penaltyLabel: 'Devour Healing',
    boon: { key: 'maxHpMult', perLevel: 0.04, dir: 'up' },
    boonLabel: 'Max HP',
    milestones: [
      { level: 3, reward: { id: 'BADGE_GLUTTON', name: 'Glutton', type: 'BADGE' } },
      { level: 10, reward: { id: 'BADGE_DEVOURER', name: 'The Devourer', type: 'BADGE' } },
    ],
  },
  {
    id: 'SIGIL_CRUCIBLE',
    name: 'Sigil of the Crucible',
    description: 'Endure rising heat. Run cooler forever.',
    icon: '🔥',
    color: '#FF1744',
    metric: 'timeSurvived',
    baseTarget: 120,
    targetGrowth: 1.5,
    penalty: { key: 'heatBuildMult', base: 0.40, perLevel: 0.06, dir: 'up' },
    penaltyLabel: 'Heat Buildup',
    boon: { key: 'heatVentMult', perLevel: 0.03, dir: 'down' },
    boonLabel: 'Heat Buildup',
    milestones: [
      { level: 3, reward: { id: 'TITLE_FORGEBORN', name: 'Forgeborn', type: 'TITLE' } },
      { level: 10, reward: { id: 'TITLE_UNBURNT', name: 'The Unburnt', type: 'TITLE' } },
    ],
  },
  {
    id: 'SIGIL_AVARICE',
    name: 'Sigil of Avarice',
    description: 'Endure scarce spoils. Earn richer forever.',
    icon: '👑',
    color: '#FFD600',
    metric: 'score',
    baseTarget: 8000,
    targetGrowth: 1.6,
    penalty: { key: 'scoreMult', base: 0.40, perLevel: 0.05, dir: 'down' },
    penaltyLabel: 'Run Score',
    boon: { key: 'scoreMult', perLevel: 0.05, dir: 'up' },
    boonLabel: 'Permanent Score',
    milestones: [
      { level: 3, reward: { id: 'BADGE_GOLDKING', name: 'Gold King', type: 'BADGE' } },
      { level: 10, reward: { id: 'BADGE_HOARDLORD', name: 'Hoard Lord', type: 'BADGE' } },
    ],
  },
];

// ---- Sigil math helpers (single source of truth for penalty/boon/target curves) ----

/** Metric required to climb FROM (level) TO (level+1). */
export function sigilTargetForLevel(def: SigilDef, level: number): number {
  return Math.round(def.baseTarget * Math.pow(def.targetGrowth, Math.max(0, level)));
}

/** Penalty multiplier the player suffers while equipped at the given attempt level (>=1). */
export function sigilPenaltyMult(def: SigilDef, attemptLevel: number): number {
  const mag = def.penalty.base + def.penalty.perLevel * Math.max(0, attemptLevel - 1);
  return def.penalty.dir === 'up' ? 1 + mag : Math.max(0.05, 1 - mag);
}

/** Permanent boon multiplier from owning the sigil at the given level (0 => neutral 1). */
export function sigilBoonMult(def: SigilDef, level: number): number {
  if (level <= 0) return 1;
  const mag = def.boon.perLevel * level;
  return def.boon.dir === 'up' ? 1 + mag : Math.max(0.05, 1 - mag);
}
// ===== Build 4 — "My Bad Days" Campaign Definitions =====
import type { PinDef, CampaignDay } from './types';

export const PIN_DEFS: PinDef[] = [
  // DENSITY pins — alter spawn composition
  { id: 'PIN_SWARM', name: 'Swarm Tide', desc: 'Double fodder spawns. More to eat.', category: 'DENSITY',
    icon: '🐜', color: '#FF6B35', fodderMult: 2.0, scoreMult: 1.3 },
  { id: 'PIN_DROUGHT', name: 'Famine', desc: 'Halve fodder. Healing is scarce.', category: 'DENSITY',
    icon: '💀', color: '#8B0000', fodderMult: 0.5, scoreMult: 1.5 },
  { id: 'PIN_ELITE_SURGE', name: 'Officer\'s Call', desc: '+50% elites. More ordnance drops.', category: 'DENSITY',
    icon: '⭐', color: '#FFD700', eliteMult: 1.5, scoreMult: 1.4 },

  // HAZARD pins — environmental modifiers
  { id: 'PIN_FAST', name: 'Adrenaline Haze', desc: 'All enemies 30% faster.', category: 'HAZARD',
    icon: '⚡', color: '#00BFFF', speedMult: 1.3, scoreMult: 1.3 },
  { id: 'PIN_BRUTAL', name: 'Iron Teeth', desc: 'Enemies deal 40% more damage.', category: 'HAZARD',
    icon: '🔥', color: '#FF4500', damageMult: 1.4, scoreMult: 1.4 },
  { id: 'PIN_BLITZ', name: 'Blitz Timer', desc: '90 seconds. Kill or be killed.', category: 'HAZARD',
    icon: '⏱️', color: '#FF1493', timerSec: 90, scoreMult: 1.6 },

  // BUFF pins — player advantages (lower score multiplier)
  { id: 'PIN_TANK', name: 'Thick Skin', desc: '+30% max HP.', category: 'BUFF',
    icon: '🛡️', color: '#4CAF50', hpMult: 1.3, scoreMult: 0.9 },
  { id: 'PIN_GLASS', name: 'Glass Cannon', desc: '-40% HP but x2 score.', category: 'BUFF',
    icon: '💎', color: '#E040FB', hpMult: 0.6, scoreMult: 2.0 },
];

export const CAMPAIGN_DAYS: CampaignDay[] = [
  { id: 'DAY_1', dayNumber: 1, title: 'First Light',
    entry: 'Woke up in the wreckage. Something is very wrong with this place. Everything wants to eat me.',
    waveStart: 1, waveEnd: 2, arenaId: 'CROSSROADS', unlocked: true, completed: false, pinnedIds: [] },
  { id: 'DAY_2', dayNumber: 2, title: 'The Feeding Ground',
    entry: 'The little ones are everywhere. But the big ones... they watch first. Then they charge.',
    waveStart: 3, waveEnd: 4, arenaId: 'PIT', unlocked: false, completed: false, pinnedIds: [] },
  { id: 'DAY_3', dayNumber: 3, title: 'Iron Rain',
    entry: 'Artillery from across the field. I can hear the shells whistling. Time to close the distance.',
    waveStart: 5, waveEnd: 6, arenaId: 'FOUNDRY', unlocked: false, completed: false, pinnedIds: [] },
  { id: 'DAY_4', dayNumber: 4, title: 'Shadows Move',
    entry: 'Something fast. Faster than me. It dashes through walls. I need to learn its pattern.',
    waveStart: 7, waveEnd: 8, arenaId: 'WARREN', unlocked: false, completed: false, pinnedIds: [] },
  { id: 'DAY_5', dayNumber: 5, title: 'Bad Day',
    entry: 'She\'s here. Jennifer. My mum told me about her. This is what dad meant.',
    waveStart: 9, waveEnd: 10, arenaId: 'GAUNTLET', unlocked: false, completed: false, pinnedIds: [] },
];

// =====================================================
// BUILD 5 — HANGAR DOOR → BEDROOM → JOURNAL CINEMATIC
// =====================================================

/** Hangar door animation constants */
export const HANGAR = {
  DOOR_GROAN_DURATION: 1.8,   // seconds the door groans before opening
  DOOR_OPEN_DURATION: 1.2,    // seconds the door slides/scales open
  SILENCE_BEAT: 0.5,          // hold silence after door opens before bedroom reveals
  BEDROOM_FADE_IN: 1.0,      // seconds bedroom fades in
  JOURNAL_HINT_DELAY: 1.5,   // seconds before "open journal" hint appears
  // Colors
  DOOR_METAL: '#2a2a2a',
  DOOR_HANDLE: '#6a6a6a',
  DOOR_DARK: '#1a1a1a',
  DOOR_RIVET: '#4a4a4a',
  // Bedroom palette (warm contrast to cold combat HUD)
  ROOM_WALL: '#3a3028',
  ROOM_FLOOR: '#1a1510',
  ROOM_WARM: 'rgba(255, 180, 80, 0.08)',
  DESK_COLOR: '#3a3028',
  DESK_TOP: '#4a4038',
  BED_COLOR: '#4a4038',
  BED_PILLOW: '#5a5048',
  JOURNAL_LEATHER: '#8b4513',
  JOURNAL_SPINE: '#654321',
  // Journal two-page spread
  JOURNAL_CREAM: '#f4f1ea',
  JOURNAL_AGED: '#e8e0d0',
  JOURNAL_INK: '#2c2416',
  JOURNAL_FADED: '#8b7355',
  JOURNAL_RUST: '#a0522d',
};

/** Journal narrative entries — the tank's voice. Each corresponds to a campaign day. */
export const JOURNAL_ENTRIES: { header: string; date: string; story: string }[] = [
  {
    header: 'Entry One',
    date: 'Before the first day',
    story: `They don't tell you about the waiting. The manual covers everything else — recoil coefficients, hydraulic pressure, optimal engagement ranges — but nothing about the hours between orders, when the silence drums against my hull and I can feel every rivet cooling, contracting, sighing.

Tomorrow is supposed to be routine. A push through the eastern corridor. But the ground has other ideas. I can feel it through my treads — this place is wrong. The soil moves when nothing walks on it. The air smells like copper and teeth.

I am forty-two tons of bad decisions and welded steel. I am built for certainty. For the absolute math of force and resistance. But this place is not math. This place is chaos wearing dirt's clothing.

The crew is asleep now. I will sit here, tracks caked in whatever passes for mud in this place, and wait for morning. I am good at waiting. It is the one thing they did teach me.`,
  },
  {
    header: 'Entry Two',
    date: 'After the wreckage',
    story: `The little ones came in waves. That is what they do — they come in waves because individually they are nothing, and together they are still almost nothing, but almost-nothing repeated forty times starts to feel like something.

I ate three of them. That is not a metaphor. My mandibles opened and I drove through them and what came out the other side was not what went in. The crew said nothing. They have stopped saying things about the eating. I think they are afraid of me now. Good. I am afraid of me too.

The blood — if it is blood — does something to my systems. It feeds me. I felt my reactor spike when the first one crunched. Like drinking voltage. Like remembering what hunger means after years of not knowing the word.

I should be disturbed by this. I am not. And that is what disturbs me.`,
  },
  {
    header: 'Entry Three',
    date: 'When the sky fell',
    story: `Artillery today. Not ours. Not anything I recognise from the manuals. The shells came from something that breathes, I am certain of it. No mechanical trajectory. No predictable arc. Each round came with intent, like a thrown fist.

I closed the distance. That is all I know how to do when something shoots at me — get closer until it cannot miss, and then get closer until missing is all it can do. The math changes at point-blank. Everything changes at point-blank. At point-blank, I am the equation.

The big one fell eventually. It took my left tread with it. The crew repaired me in the dark, cursing and hammering, and I felt every wrench like a handshake from someone who does not like me but needs me alive.

I am starting to understand this place. It does not want me dead. It wants me to earn the right to keep breathing.`,
  },
  {
    header: 'Entry Four',
    date: 'The thing in the walls',
    story: `Something fast. Faster than me, which is an insult I take personally. It moves through solid matter like I move through air. I saw it phase through a wall and for a half-second I felt something I have not felt since the factory floor: envy.

I cannot go through walls. I go through walls by making them not walls anymore. There is a difference. The wraith — that is what the crew calls it — does not destroy. It ignores. It treats matter as a suggestion. I treat matter as a problem to be solved with velocity.

We danced. That is the wrong word but there is no right word for what happens when two things that should not exist try to figure out which one is less possible. It was faster. I was angrier. Anger won. Anger always wins if you are willing to pay what it costs.

I paid. But I am still here. The wraith is not.`,
  },
  {
    header: 'Entry Five',
    date: 'The last page',
    story: `Her name is Jennifer. My mum told me about her once, in the way you tell a child about the dark — not to explain it, but to prepare them for the moment when explaining stops working.

Jennifer is not fast. Jennifer is not strong. Jennifer is inevitable. She moves like a decision that has already been made. She hits like the word "no" spoken by something that has never heard the word "please."

This is what dad meant. When he said some fights are not about winning, they are about finding out what you are made of when winning stops being possible. I am made of welded steel and bad decisions. I am forty-two tons of borrowed time.

I will not write another entry after this. Not because I expect to die. Because after Jennifer, there is nothing left to say. You either become what this place needs you to become, or you stop. There is no middle ground. There never was.

I am not a horse. I am not a soldier. I am not a survivor.

I am the thing that eats the dark.`,
  },
];

// ============================================================
// BITE DOCTRINES — God-aligned predatory tooth archetypes
// ------------------------------------------------------------
// The player chooses ONE doctrine (their "favourite bite"). Each is
// aligned to a God that grants a distinct passive, plus stat-derived
// combat modifiers. Selection persists in the player profile and is
// changeable later. Stats are 1-9 UI bars; `mods` are the live gameplay
// multipliers derived to roughly match those bars.
// ============================================================

export type BiteDoctrineId = 'SABRE' | 'TIGER' | 'SHARK' | 'CROC';

export interface BiteDoctrineStats {
  reach: number;   // dash reach / bite range (1-9)
  damage: number;  // raw weapon damage (1-9)
  crit: number;    // critical strike propensity (1-9)
  bleed: number;   // bleed / laceration depth (1-9)
}

export interface BiteDoctrineMods {
  /** Multiplies ALL player weapon damage. */
  damageMult: number;
  /** 0..1 chance a bullet hit lands a critical strike. */
  critChance: number;
  /** Critical strike damage multiplier. */
  critMult: number;
  /** 0..1 chance a hit applies the bleed damage-over-time. */
  bleedChance: number;
  /** Scales the bleed DoT intensity (relative to BURN_DPS). */
  bleedDpsMult: number;
  /** Scales dash speed — the "reach" of the predator. */
  dashReachMult: number;
  /** Fraction of damage dealt that heals the player (Bloodtide). */
  lifeLeech: number;
  /** Bonus damage vs heavy/elite enemies (Deathroll crush). 1 = none. */
  crushMult: number;
}

export interface BiteDoctrine {
  id: BiteDoctrineId;
  animal: string;
  god: string;
  passive: string;   // God-granted passive name
  tagline: string;
  blurb: string;
  stats: BiteDoctrineStats;
  mods: BiteDoctrineMods;
  accent: string;    // UI accent color
}

/** Neutral modifiers used when the player has not chosen a doctrine. */
export const NEUTRAL_BITE_MODS: BiteDoctrineMods = {
  damageMult: 1,
  critChance: 0,
  critMult: 1,
  bleedChance: 0,
  bleedDpsMult: 1,
  dashReachMult: 1,
  lifeLeech: 0,
  crushMult: 1,
};

export const BITE_DOCTRINES: Record<BiteDoctrineId, BiteDoctrine> = {
  SABRE: {
    id: 'SABRE',
    animal: 'SERRATED SABRES',
    god: 'BLEED DOCTRINE',
    passive: 'LACERATION',
    tagline: 'Ripsaw edge that never stops bleeding',
    blurb: 'Hardened ripsaw teeth that tear ragged wounds. Every strike opens a cut that keeps taking.',
    stats: { reach: 6, damage: 8, crit: 7, bleed: 9 },
    mods: {
      damageMult: 1.10,
      critChance: 0.21,
      critMult: 1.6,
      bleedChance: 1.0,   // Lacerus: every strike bleeds
      bleedDpsMult: 1.6,
      dashReachMult: 1.0,
      lifeLeech: 0,
      crushMult: 1.0,
    },
    accent: '#FF4444',
  },
  TIGER: {
    id: 'TIGER',
    animal: 'TUNGSTEN FANGS',
    god: 'CRIT DOCTRINE',
    passive: 'AMBUSH',
    tagline: 'Precision points that punch clean through',
    blurb: 'Needle-sharp tungsten points machined for the weak seam. Savage, oversized critical strikes.',
    stats: { reach: 5, damage: 8, crit: 8, bleed: 5 },
    mods: {
      damageMult: 1.10,
      critChance: 0.32,
      critMult: 1.9,      // Prowlus: brutal crits
      bleedChance: 0.35,
      bleedDpsMult: 0.85,
      dashReachMult: 0.96,
      lifeLeech: 0,
      crushMult: 1.0,
    },
    accent: '#FFB020',
  },
  SHARK: {
    id: 'SHARK',
    animal: 'CARBIDE GRINDERS',
    god: 'LEECH DOCTRINE',
    passive: 'SALVAGE FEED',
    tagline: 'Grind their armor to feed your own',
    blurb: 'Relentless carbide rows that chew through plating. The more you wound, the more you repair.',
    stats: { reach: 5, damage: 7, crit: 6, bleed: 6 },
    mods: {
      damageMult: 1.05,
      critChance: 0.18,
      critMult: 1.6,
      bleedChance: 0.5,
      bleedDpsMult: 1.0,
      dashReachMult: 0.96,
      lifeLeech: 0.15,    // Tidalus: heal from damage dealt
      crushMult: 1.0,
    },
    accent: '#33C4FF',
  },
  CROC: {
    id: 'CROC',
    animal: 'TITANIUM MAULERS',
    god: 'CRUSH DOCTRINE',
    passive: 'CRUSH-ROLL',
    tagline: 'Longest reach, crushing bite for the heavies',
    blurb: 'Massive titanium molars with the longest reach. Hold-and-crush jaws punish the big ones hardest.',
    stats: { reach: 7, damage: 9, crit: 5, bleed: 7 },
    mods: {
      damageMult: 1.15,
      critChance: 0.15,
      critMult: 1.6,
      bleedChance: 0.6,
      bleedDpsMult: 1.2,
      dashReachMult: 1.08,  // Gnasher: longest reach
      lifeLeech: 0,
      crushMult: 1.3,       // Deathroll: crush the heavies
    },
    accent: '#7ED957',
  },
};

/** Order used for the selection screen layout. */
export const BITE_DOCTRINE_ORDER: BiteDoctrineId[] = ['SABRE', 'TIGER', 'SHARK', 'CROC'];

/** Enemy types that count as "heavy / elite" for Deathroll crush bonus. */
export const CRUSH_TARGET_TYPES: string[] = ['BRUTE', 'INFILTRATOR', 'JENNIFER', 'ARTILLERY'];

// ============================================================
// RIG IDENTITIES — Phase 2 Sandbox chassis axis
// ------------------------------------------------------------
// A SECOND, orthogonal build axis layered on top of the Bite
// Doctrine (which stays the God-aligned "how you bite"). The Rig
// is the CHASSIS — "what the tank is built for". Three rigs, each
// a sharp tradeoff. Numbers below are the absolute SSOT from the
// Sandbox Action Block; do not soften them.
//
//   BLUE   (Teeth/Armour) : chain x1.5 vs higher-tier kills, -10% speed
//   YELLOW (Gadgets)      : dual gadgets, CD x0.8, power x1.2, -15% HP
//   RED    (Firepower)    : +12% speed, +15% dmg, Auto-MG (3s/8s), -20% HP
//
// LIVE now (all rig powers wired): hpMult, speedMult, damageMult, plus
// chainVsHigherTierMult (BLUE, in creditEnemyKill), gadgetCooldownMult /
// gadgetPowerMult / dualGadget (YELLOW, in the movement/gadget block), and
// autoMg (RED Auto-MG on Q, updateAutoMg + fireAutoMgRound), and
// grenadeLauncher (YELLOW EMP/stun grenade on Q, updateGrenadeLauncher +
// fireGrenade).
// ============================================================

export type RigId = 'BLUE' | 'YELLOW' | 'RED' | 'BLACK' | 'PACKHUNTER' | 'REVENANT' | 'BEHEMOTH' | 'DEATHBLOSSOM' | 'THORN' | 'TEMPEST' | 'JACKAL' | 'HYDRA' | 'MONSOON' | 'TYPHON' | 'WULF' | 'FROST' | 'BASELINE' | 'SCRAPHEAP' | 'BRUISER' | 'SARGE' | 'MASTODON';

/** BLACK rig "SIR ROBOTKILLER" — secret unlockable chassis. Mega-buff pool ids. */
export type MegaBuffId =
  | 'GLASS_CANNON' | 'JUGGERNAUT' | 'HOT_BLOODED' | 'PHANTOM' | 'VAMPIRE_CORE'
  | 'OVERCLOCKED' | 'FORTRESS' | 'CHAOS_ROUNDS' | 'LAST_STAND' | 'UNSTABLE_CORE';

export interface MegaBuff {
  id: MegaBuffId;
  name: string;
  effect: string;   // short HUD/reveal description
  color: string;    // accent for the reveal + HUD tag
}

/** One buff is rolled uniformly at random on every BLACK-rig deploy and locked for the run. */
export const BLACK_MEGA_BUFFS: MegaBuff[] = [
  { id: 'GLASS_CANNON',  name: 'GLASS CANNON',  effect: '+150% DAMAGE / -50% HULL',      color: '#ff3344' },
  { id: 'JUGGERNAUT',    name: 'JUGGERNAUT',    effect: '+200% HULL / -30% SPEED',        color: '#66d0ff' },
  { id: 'HOT_BLOODED',   name: 'HOT-BLOODED',   effect: 'UNLIMITED AMMO / +40% HEAT',     color: '#ff8c2a' },
  { id: 'PHANTOM',       name: 'PHANTOM',       effect: '+60% SPEED / +25% DMG TAKEN',    color: '#c9a8ff' },
  { id: 'VAMPIRE_CORE',  name: 'VAMPIRE CORE',  effect: '20% LIFESTEAL',                  color: '#ff2266' },
  { id: 'OVERCLOCKED',   name: 'OVERCLOCKED',   effect: '-70% COOLDOWNS / -40% HULL',     color: '#4dffe0' },
  { id: 'FORTRESS',      name: 'FORTRESS',      effect: '+80% ARMOR / -60% DAMAGE',       color: '#9db4c0' },
  { id: 'CHAOS_ROUNDS',  name: 'CHAOS ROUNDS',  effect: 'RANDOM SPREAD / +100% DAMAGE',   color: '#ffd23f' },
  { id: 'LAST_STAND',    name: 'LAST STAND',    effect: 'DMG UP TO +300% AS HULL FALLS',  color: '#ff5a00' },
  { id: 'UNSTABLE_CORE', name: 'UNSTABLE CORE', effect: 'HULL-PULSE EVERY 10s',           color: '#ff2200' },
];

export interface RigMods {
  /** Multiplies player max HP. */
  hpMult: number;
  /** Multiplies player move + dash speed. */
  speedMult: number;
  /** Multiplies ALL player weapon damage (stacks with doctrine damageMult). */
  damageMult: number;
  /** BLUE — extra chain-multiplier gain when devouring higher-tier enemies. */
  chainVsHigherTierMult: number;
  /** YELLOW — scales field-gadget cooldown (lower = faster). */
  gadgetCooldownMult: number;
  /** YELLOW — scales field-gadget potency. */
  gadgetPowerMult: number;
  /** YELLOW — allows carrying two gadgets at once. */
  dualGadget: boolean;
  /** RED — activatable auto machine-gun burst spec (null = none). */
  autoMg: { burstSec: number; cooldownSec: number } | null;
  /** YELLOW — tactical EMP/stun grenade launcher spec (null = none). */
  grenadeLauncher: { cooldownSec: number } | null;
  /** BLUE (BULWARK) — the full dash/defense/CC kit: Rail-Sword food weapon,
   *  Bracer Dash profile and the Maelstrom Shred super. Null on every other chassis. */
  bulwark: {
    railSwordCooldownSec: number;
    dashCooldownSec: number;
    stanceDr: number;
  } | null;
  /** RED (HELLFORGE) — twin auto cannons plus the Execution Volley super.
   *  Null on every other chassis. */
  hellforge: {
    twinCannon: boolean;
  } | null;
  /** YELLOW (ARCLIGHT) — crit rocket pod plus the Nanoforge Field, Tesla Pylon
   *  and Overcharge Uplink super. Null on every other chassis. */
  arclight: {
    rocketPod: boolean;
    fieldCooldownSec: number;
    pylonCooldownSec: number;
  } | null;
  /** BLACK (SIR ROBOTKILLER) — secret hunter-killer chassis. Tandem heat-seeking
   *  turret, homing poison-smoke gadget and the Laser Prospo shotgun replacement.
   *  Null on every other chassis. */
  black: {
    // Tandem secondary turret (auto heat-seeking mini-cannon)
    turretLockRange: number;
    turretLockTime: number;
    turretDamage: number;
    turretCooldownSec: number;
    turretTurnRateDeg: number;
    // Homing poison-smoke grenade gadget
    poisonCooldownSec: number;
    poisonRadius: number;
    poisonDurationSec: number;
    poisonDps: number;
    // Laser Prospo (replaces the HELLSTORM shotgun slot) — hitscan cone, no falloff
    laserBolts: number;
    laserSpreadDeg: number;
    laserDamage: number;
    laserRechargeSec: number;
    // [Q] BULLET HELL BURN — 7s laser storm window + heat-scaled burn aura
    qDurationSec: number;       // active window
    qCooldownSec: number;       // starts when the window opens
    qFireInterval: number;      // sec between lasers while LMB held
    qLaserDamage: number;       // base damage per laser (× weaponDamage chain)
    qLaserJitterDeg: number;    // ± random spread around aim
    qLaserRange: number;        // px
    qHeatBuildSec: number;      // seconds of holding to reach full heat
    qHeatBleedPerSec: number;   // heat lost per second while not holding
    qAuraRadiusMin: number;     // px at 0 heat
    qAuraRadiusMax: number;     // px at full heat
    qAuraDpsMin: number;        // burn dps at 0 heat
    qAuraDpsMax: number;        // burn dps at full heat
    qAuraLingerSec: number;     // aura persists this long after the window closes
  } | null;
  /** PACKHUNTER — companion-drone + incendiary shotgun chassis.
   *  No main cannon. x8 shotgun shells refuelled by dash kills.
   *  Companion drone alternates Crit-Dart / Support-Beam modes on a timer.
   *  Q = Holo Drone Swarm, C = Overdrive (free Q + speed + unlimited ammo). */
  packhunter: {
    // Shotgun overrides
    shotgunCapacity: number;
    ammoPerDashKill: number;
    // Companion drone
    droneModeTimerSec: number;    // seconds each mode lasts before switching
    droneOrbitRadius: number;
    droneOrbitSpeed: number;      // radians/sec
    // Crit Dart mode
    critDartRange: number;        // radius of dart-fire zone around drone
    critDartCooldownSec: number;
    critDartMarkDurationSec: number;
    critDartDamageMult: number;   // how much extra damage marked enemies take from shotgun
    // Support Beam mode
    beamSpeedMult: number;        // +speed while active
    beamDashCdMult: number;       // scales dash cooldown (lower = faster)
    beamGadgetCdMult: number;     // scales gadget cooldown
    // Holo Drone Swarm (Q)
    holoCount: number;
    holoDurationSec: number;
    holoFireRate: number;         // shots/sec per holo drone
    holoDamage: number;
    holoCooldownSec: number;
    // Overdrive on C (free Q + speed + unlimited ammo)
    overdriveSpeedMult: number;
    overdriveDurationSec: number;
  } | null;
  /** REVENANT (NG+ reward chassis) — "you ate the apex, now you are one."
   *  Innate lifesteal on every kill + Overdrive extends on kills. Reuses the
   *  universal [Q] Overdrive. Null on every other chassis. */
  revenant: {
    lifestealFrac: number;        // fraction of max HP healed per kill
    devourHealBonus: number;      // extra multiplier on devour heals
    overdriveKillExtendSec: number; // seconds Overdrive is extended per kill
    burstCount: number; burstInterval: number; burstDamageFrac: number; cannonCooldownMult: number;
    auraRadius: number; markDurationSec: number;
    spectralDurationSec: number; spectralCooldownSec: number; spectralInterval: number;
    spectralPellets: number; spectralSpreadDeg: number; spectralDamageMult: number; spectralOffset: number;
    harvestMaxStacks: number; harvestDecayDelaySec: number; harvestDecayStepSec: number;
  } | null;
  /** BEHEMOTH (final heavy chassis) — a slow, monstrously durable siege tank.
   *  LMB spins up a HEAVY MINIGUN (charge fire — fire rate ramps while held).
   *  Dealing damage builds a HEAT meter; a full meter charges the HEAVY SHOTGUN
   *  (RMB) — a massive, wide, devastating blast far stronger than any other rig's
   *  shotgun, consuming the whole meter. [Q] launches a homing MISSILE SALVO.
   *  Null on every other chassis. */
  behemoth: {
    // Heavy minigun (LMB — spin-up charge fire)
    minigunSpinUpSec: number;     // seconds of held fire to reach max rate
    minigunMinFireRate: number;   // shots/sec at spin start
    minigunMaxFireRate: number;   // shots/sec at full spin
    minigunDamage: number;        // per-round damage
    minigunSpreadDeg: number;     // cone jitter
    minigunSpinDownSec: number;   // seconds to fully spin down when released
    // Heat resource (built by damage DEALT, decays slowly)
    heatPerDamage: number;        // heat units gained per point of damage dealt
    heatMax: number;              // meter capacity
    heatDecayPerSec: number;      // passive bleed when not dealing damage
    // Heavy shotgun (RMB — fires only at full heat, consumes the meter)
    heavyShotgunThreshold: number;// heat required to fire
    heavyShotgunPellets: number;
    heavyShotgunSpreadDeg: number;
    heavyShotgunDamage: number;   // per-pellet — massive
    heavyShotgunKnockback: number;
    // Homing missile salvo (Q)
    missileCount: number;
    missileDamage: number;        // direct-hit damage
    missileBlastRadius: number;
    missileSpeed: number;         // px/sec
    missileTurnRateDeg: number;   // homing turn rate deg/sec
    missileLifeSec: number;
    missileCooldownSec: number;
  } | null;
  /** DEATHBLOSSOM (secret UFO chassis) — NO main cannon, NO shock gun. A hovering
   *  flying saucer. [Q] toggles DRONE MODE: a magnetize field that drags incoming
   *  enemy projectiles into the hull and eats them, filling an energy meter (one
   *  charge per absorbed hit). At full charge the saucer AUTO-fires a devastating
   *  front-cone discharge beam — a continuous, extreme-DPS red energy lance.
   *  Null on every other chassis. */
  deathblossom: {
    // Saucer geometry (cosmetic orbiting drones + rim)
    droneOrbitRadius: number;     // px each cosmetic drone sits from the hull
    droneOrbitSpeed: number;      // rad/sec gentle rotation of the pair
    // DRONE MODE — projectile magnetize + absorption
    magnetizeRadius: number;      // px — enemy projectiles within this get pulled in
    magnetizePull: number;        // px/sec^2 acceleration bent toward the saucer
    absorbRadius: number;         // px — contact radius that eats a pulled projectile
    hitsToCharge: number;         // absorbed hits needed to full-charge the meter
    // Front-cone discharge beam (auto-fires at full charge)
    beamRange: number;            // px — cone length
    beamHalfAngle: number;        // rad — half-angle of the cone
    beamDPS: number;              // damage/sec to each enemy inside the cone
    beamDuration: number;         // sec the beam discharges once triggered
    // LMB — auto-targeting energy cannon
    primaryRange: number;         // px — auto-target acquisition + bolt reach
    primaryInterval: number;      // sec between bolts while LMB held
    primaryDamage: number;        // base damage per bolt (× weaponDamage chain)
    // RMB — support boost (costs 1 shotgun charge per activation)
    boostDurationSec: number;     // max seconds while held
    boostSpeedMult: number;       // movement multiplier while active
    boostDamageTakenMult: number; // incoming damage multiplier while active (armour)
  } | null;
  /** THORN (secret bullet-hell assault chassis) — a weaponised thorn bush. The
   *  main cannon and shotgun are FUSED into ONE combined primary: a rapid, wide,
   *  low-damage bullet-hell spray with an integrated shotgun pattern concentrated
   *  toward the centre (no separate secondary shotgun). [Q] RAIL ROSE SALVO paints
   *  up to 10 enemies over a ~3s lock then fires near-instant extreme-velocity rail
   *  rockets with a controlled blast each. [F] THORN BURST (short primary overdrive),
   *  [C] POD FLARE (defensive close-range explosive), [V] THORN MARK (paint pulse).
   *  Null on every other chassis. */
  thorn: {
    // Combined primary — bullet-hell spray (rapid, wide, low per-round)
    primaryFireRateHz: number;    // firing cycles per second
    primaryBullets: number;       // wide low-damage rounds per cycle
    primarySpreadDeg: number;     // full width of the bullet-hell spread
    primaryDamage: number;        // per-round damage (low)
    primaryBulletSpeed: number;   // px/sec
    primaryRange: number;         // px lifetime distance
    // Integrated shotgun pattern — SAME cycle, concentrated toward centre
    shotgunPellets: number;       // pellets per cycle
    shotgunSpreadDeg: number;     // narrow central cone
    shotgunDamage: number;        // per-pellet damage
    // RAIL ROSE SALVO (Q)
    railTargetsMax: number;       // hard cap on painted marks (10)
    railPaintRange: number;       // px acquisition radius for marks
    railLockSec: number;          // ~3s rising lock before launch
    railRocketSpeed: number;      // px/sec — extreme velocity, direct not arcing
    railRocketDamage: number;     // per-rocket direct hit (high burst)
    railSplashRadius: number;     // px controlled explosive blast
    railCooldownSec: number;      // THORN-specific cooldown (not global Q)
    // THORN BURST (F) — short primary overdrive
    burstDurationSec: number;
    burstFireRateMult: number;    // faster cadence while active
    burstSpreadBonusDeg: number;  // slightly wider spread while active
    burstDamageMult: number;      // restrained per-projectile damage while active
    burstCooldownSec: number;
    // POD FLARE (C) — defensive close-range explosive flare from the pods
    flareCooldownSec: number;
    flareRadius: number;          // px blast radius
    flareDamage: number;          // damage to surrounders
    flareKnockback: number;       // px push applied to caught enemies
    // THORN MARK (V) — focused targeting pulse (improves next Rail Rose)
    markCooldownSec: number;
    markRange: number;            // px pulse radius
    markDurationSec: number;      // seconds marks persist for salvo priority
  } | null;
  /** TEMPEST (SECOND COURSE arc-lightning chassis) — a fragile conductor that is
   *  weak alone and devastating in a crowd. Every primary hit has arcChance to
   *  chain lightning to a nearby enemy. Q = MONSOON storm shell: a protective
   *  envelope whose uptime DRAINS continuously and is REFUNDED by each arc proc,
   *  so the storm only lives while you keep the arcs flowing through a pack.
   *  While the shell is up, dash kills call down thunder that arcs onward.
   *  Null on every other chassis. All state = chassis tells (no HUD). */
  arc: {
    arcChance: number;            // per-hit chance to chain (0.30-0.40 band)
    arcRadius: number;            // px search radius for the next target
    arcDamageFrac: number;        // arc damage as a fraction of the triggering hit
    arcCrowdBonusHops: number;    // extra hops permitted while MONSOON is up
    monsoonStart: number;         // shell uptime granted on activation (s)
    monsoonMax: number;           // uptime cap (s)
    monsoonDrainRate: number;     // uptime lost per second (aggressive)
    monsoonArcRefund: number;     // uptime refunded per arc proc (s)
    monsoonDR: number;            // damage reduction while the shell is up (0..1)
    monsoonCooldownSec: number;   // lockout after the shell collapses
    thunderRadius: number;        // px reach of a dash-kill thunder strike
    thunderDamageFrac: number;    // thunder damage as a fraction of base primary
  } | null;
  /** JACKAL (SECOND COURSE precision chassis) — a rhythm rig with two beats.
   *  PRIMARY = a slow, high-damage, piercing RAIL GUN (no shotgun on this hull).
   *  A PERMANENT DRONE hovers with the rig and fires ONLY while the rail gun is
   *  idle (on_rail_idle gate) — hold fire and let the drone chew, then punch a
   *  rail shot through. Q = SIDE-GUARD LOCK-ON: auto-locks nearby enemies and
   *  fires a high-velocity round at each from the side guards. Null on every
   *  other chassis. All state = chassis tells (rail charge glow + drone gate). */
  jackal: {
    // Rail gun primary — deliberately slow, high per-shot, piercing
    railFireRateHz: number;       // firing cadence (low = slow)
    railChargeSec: number;        // wind-up telegraph before the shot releases
    railDamage: number;           // high per-shot damage
    railProjectileSpeed: number;  // px/sec — near-hitscan
    railPierce: number;           // enemies a rail shot passes through (0 = none)
    railRange: number;            // px lifetime distance
    // Permanent drone — replaces the shotgun, fires ONLY while rail idle
    droneFireRateHz: number;      // shots/sec while gated open
    droneDamage: number;          // per-round
    droneRange: number;           // px acquisition radius
    droneOrbitRadius: number;     // px the drone sits from the hull
    droneOrbitSpeed: number;      // rad/sec gentle orbit
    droneIdleGraceSec: number;    // seconds after a rail shot before the drone resumes
    droneProjectileSpeed: number; // px/sec
    // Q — SIDE-GUARD LOCK-ON volley (co-lead tuning; spec left these TBD)
    lockCount: number;            // simultaneous locks acquired
    lockRange: number;            // px acquisition radius
    lockTimeSec: number;          // acquisition sweep before the volley fires
    volleyRoundDamage: number;    // per-round (fraction of the rail)
    volleyRoundSpeed: number;     // px/sec — high velocity
    qCooldownSec: number;         // JACKAL-specific Q cooldown
  } | null;
  /** HYDRA (ULTRA chassis — final rig 1/2, gated behind the MOLOCH expansion boss).
   *  MAIN CANNON = a rapid, click-to-fire, lower-damage cannon (no charge/delay).
   *  RMB = TRIPLE HEAVY CANNONS: three fast, heavy rounds that PIERCE armour AND
   *  walls. The teeth are replaced by a laser GLAIVE plow — same devour damage and
   *  threshold as the bite, but a HYDRA-only laser-slice screen fx + sabre SFX.
   *  Q = SPLITSCAPE: the hull turns opaque inside a smoke shroud, full-screen night
   *  vision engages, enemy line-of-sight is wiped, and the dash plow hits far harder
   *  while it holds. Null on every other chassis. */
  hydra: {
    // Main cannon — rapid, no-charge, lower per-round
    cannonCooldownMult: number;   // <1 = faster than base MALICE cooldown
    cannonDamageMult: number;     // <1 = less than base MALICE damage
    // TRIPLE HEAVY CANNONS (RMB) — fast, heavy, armour+wall piercing
    heavyCount: number;           // rounds per volley (3)
    heavyDamage: number;          // per-round direct damage (heavy)
    heavySpeed: number;           // px/sec — fast
    heavySpreadDeg: number;       // total fan width across the 3 rounds
    heavyPierceCount: number;     // enemies each round passes through
    heavyCooldownSec: number;     // volley cadence
    // SPLITSCAPE (Q)
    splitDurationSec: number;     // seconds the shroud/night-vision holds
    splitCooldownSec: number;     // lockout after it ends
    splitDashDmgMult: number;     // dash-plow damage multiplier while active
  } | null;
  /** MONSOON (ULTRA chassis — final rig 2/2) "CHAIN AND PAIN".
   *  LMB = the standard cannon on a longer cooldown, with slight homing.
   *  RMB = SONIC WAVE DISCHARGER: a compressed sonic blast across a wide cone —
   *  high damage + knockback, uses the shotgun ammo model.
   *  Q = CHAIN TETHER: a tether line tethers everything along its path, settles,
   *  then a large AoE tether pulse grabs every enemy in its radius and drags the
   *  whole catch in toward the hull. Null on every other chassis. */
  monsoon: {
    cannonCooldownMult: number;   // >1 = slower than base MALICE cooldown
    homingTurnRate: number;       // rad/sec the round can bend toward prey
    homingRange: number;          // px — acquisition radius around the round
    homingConeDeg: number;        // half-angle ahead of the round it will seek within
    sonicDamage: number;          // per-enemy damage at point blank
    sonicEdgeFalloff: number;     // damage multiplier at max range (0..1)
    sonicRange: number;           // px — cone reach
    sonicConeDeg: number;         // full cone width
    sonicKnockback: number;       // px shove at point blank
    sonicCooldownMult: number;    // × HELLSTORM_COOLDOWN
    tetherSpeed: number;          // px/sec — tether head travel
    tetherRange: number;          // px — max tether length
    tetherWidth: number;          // px — catch half-width along the path
    tetherSettleSec: number;      // hold before the AoE pulse fires
    tetherPulseRadius: number;    // px — AoE tether radius around the anchor
    tetherPulseDamage: number;    // damage dealt to each enemy the pulse grabs
    tetherPullSec: number;        // seconds the reel-in lasts
    tetherPullSpeed: number;      // px/sec reel-in speed toward the hull
    tetherStopDist: number;       // px gap in front of the hull where reeled prey stop
    qCooldownSec: number;         // CHAIN TETHER cooldown
  } | null;
  /** TYPHON — final legendary rig, earned only through the Rite.
   *  LMB = slow wide-arc thorn spray (same per-pull damage as THORN).
   *  RMB (hold) = violet AoE aura around the hull — shreds swarmers.
   *  Q = PERSONAL WORMHOLE: a much larger aura (slow + DoT). Stacks with RMB.
   *  While either aura is up the hull is anchored against Void Wells. */
  typhon: {
    primaryFireRateHz: number;
    primaryBullets: number;
    primaryArcDeg: number;
    primaryDamage: number;
    primaryBulletSpeed: number;
    primaryRange: number;
    auraRadius: number;
    auraDps: number;
    auraSlow: number;            // 0..1 fraction of enemy stride clawed back
    wormholeRadius: number;
    wormholeDps: number;
    wormholeSlow: number;
    wormholeDurationSec: number;
    qCooldownSec: number;
    tickSec: number;
  } | null;
  /** WULF — PIT EXPANSION rig. Main cannon rides a detachable SIDECAR.
   *  Hold LMB = detach (sidecar parks, projects speed + fire-rate aura);
   *  hold LMB inside the aura = magnetic reattach. Attached: scoped, suppressed
   *  cannon on LMB. RMB = silenced shotgun (hellstormAmmo, dash-kill refill only).
   *  Suppressed fire never emits noise. Q = THE PING: rotating damage sweep;
   *  only enemies the sweep touches take damage. All numbers PROPOSED. */
  wulf: {
    cannonFireRateHz: number;
    cannonDamage: number;
    cannonBulletSpeed: number;
    cannonRange: number;
    detachHoldSec: number;
    reattachHoldSec: number;
    auraRadius: number;
    auraSpeedMult: number;
    auraFireRateMult: number;
    shotgunDamageMult: number;   // × HELLSTORM pellet damage
    shotgunPelletAdd: number;    // extra pellets on top of the HELLSTORM count
    shotgunSpreadMult: number;   // × HELLSTORM spread (<1 = tighter)
    rocketIntervalSec: number;   // passive mini kinetic rocket cadence
    rocketRange: number;         // lock-on radius (wall LOS required)
    rocketDamage: number;
    rocketSpeed: number;
    rocketTurnRate: number;      // rad/s homing turn
    rocketLifeSec: number;
    witnessRadius: number;       // corpse-in-LOS aggro radius
    pingRadiusVoidMult: number;  // × VOID_WELL.outerRadius (locked 1.5)
    pingArcDeg: number;
    pingRevPerSec: number;
    pingDurationSec: number;
    pingDamage: number;          // per touch
    pingHitCdSec: number;        // per-enemy / per-wall re-touch lockout
    pingWallDamage: number;      // ENERGY damage per touch to cover (cover shields foes until it falls)
    qCooldownSec: number;
    scopeLength: number;
  } | null;
  /** FROST — PIT EXPANSION rig. SNARE > FLARE > ELIMINATE.
   *  LMB = SMG (accurate close-mid, damage falls off long). RMB = flare
   *  launcher (ammo, 10s aura; painted enemies take crits + feed lifesteal).
   *  Q = WHITEOUT: snow field covering half the map, heavy slow; bosses immune
   *  to slow but take a stacking crit debuff. All numbers PROPOSED. */
  frost: {
    smgFireRateHz: number;
    smgDamage: number;
    smgSpreadDeg: number;
    smgBulletSpeed: number;
    smgRange: number;
    falloffStart: number;
    falloffEnd: number;
    falloffMin: number;          // damage fraction at/after falloffEnd
    flareAmmo: number;
    flareRechargeSec: number;
    flareRange: number;          // fixed lob landing distance (predictable)
    flareFlightSec: number;      // fixed time to land (constant ground speed)
    flareArcHeight: number;      // visual apex of the lob
    sideRange: number;           // auto side shotguns: only painted foes this close
    sideIntervalSec: number;
    sidePellets: number;         // per gun per volley
    sidePelletDamage: number;
    sideSpreadDeg: number;
    sideDeploySec: number;       // extend / retract time
    flareAuraRadius: number;
    flareAuraSec: number;
    paintCritChance: number;
    critMult: number;
    paintLifesteal: number;      // fraction of damage dealt to painted foes
    whiteoutAreaFrac: number;    // fraction of world area
    whiteoutSlow: number;
    whiteoutDurationSec: number;
    whiteoutBossCritBonus: number;
    qCooldownSec: number;
  } | null;
  /** BASELINE — premium. Aimed burst with aim-lean + red paint, Light Spear (gold marks), Q Unleash the Beast. */
  baseline: {
    burstRounds: number; burstGapSec: number; burstCycleSec: number; cannonDamage: number; cannonSpeed: number;
    leanConeDeg: number; leanRange: number; leanStrength: number;
    lockRange: number; paintCount: number; paintDmgPer: number;
    spearDamage: number; spearSpeed: number; spearRange: number; spearCooldownSec: number;
    goldMarkRadius: number; goldMarkCount: number; goldMarkSec: number; goldRatePer: number; goldRateCap: number;
    qDurationSec: number; qCooldownSec: number; afterglowSec: number;
    sideIntervalSec: number; sidePellets: number; sidePelletDamage: number; sideSpreadDeg: number; sideRange: number;
    grenadeIntervalSec: number; grenadeCount: number; grenadeDamage: number; grenadeRadius: number; grenadeSpeed: number; grenadeTurnRate: number; grenadeLifeSec: number;
    flareRange: number; flareFlightSec: number; flareRadius: number; yellowMarkSec: number; yellowSpeedPer: number; yellowSpeedCap: number;
  } | null;
  /** SCRAPHEAP — Pit boss unlock. Glitching hose cannon, 3 ricochet saw blades, Q Furnace. */
  scrapheap: {
    sputterDamage: number; sputterSpeed: number; sputterRange: number;
    hoseRateHz: number; hoseSpreadDeg: number;
    glitchEveryMin: number; glitchEveryMax: number; glitchSecMin: number; glitchSecMax: number; glitchSprayDeg: number;
    bladeCount: number; bladeFanDeg: number; bladeDamage: number; bladeSpeed: number; bladeBounces: number; bladeBounceRange: number; bladeLifeSec: number; bladeCooldownSec: number;
    flameDurationSec: number; flameCooldownSec: number; flameRange: number; flameArcDeg: number; flameDps: number; flameSpeedMult: number; heatSec: number;
  } | null;
  /** BRUISER — hidden (passcode). Melee only: plow dash ram (no chomp/hit-stop), RMB side saws, Q Overcharge. */
  bruiser: {
    ramDamage: number;          // base dash ram per enemy per dash (2× the standard ram value)
    plowBonusDamage: number;    // added by the front shielded plow
    plowRadius: number;         // px reach of the plow in front of the hull
    deployDurationSec: number;  // RMB hold to full saw extension
    retractDurationSec: number; // release to full retract
    sawReach: number;           // px the saws travel out from the hull flank at full extension
    sawRadius: number;          // px blade radius
    sawDps: number;             // contact dps at any extension
    extensionArcMult: number;   // dps multiplier while the saws are still opening
    sawSpeedMult: number;       // drive speed at full extension (lerps from 1)
    overchargeDurationSec: number; overchargeCooldownSec: number;
    overchargeSpeedMult: number; overchargePlowScale: number; overchargePlowDamageMult: number;
    overchargeSawDamageMult: number; overchargeSawRadiusMult: number;
  } | null;
  /** SARGE — Slug-Buck primary, pump-action secondary, incendiary turret barrage. */
  sarge: {
    primaryFireRateHz: number; primaryDamage: number; primaryPellets: number; primarySpreadDeg: number; primaryRange: number; primarySpeed: number;
    secondaryCooldownSec: number; secondaryDamage: number; secondaryPellets: number; secondarySpreadDeg: number; secondaryRange: number;
    barrageDurationSec: number; barrageCooldownSec: number; turretFireRateHz: number; turretShellDamage: number; turretShellSpeed: number;
    turretShellRange: number; turretSpreadDeg: number; firePatchRadius: number; firePatchDurationSec: number; firePatchDps: number; firePatchTickSec: number;
  } | null;
  /** MASTODON — alternating twin cannon, point-blank shotgun, War Drums/Stampede. */
  mastodon: {
    primaryFireRateHz: number; primaryDamage: number; primaryRange: number; primarySpeed: number;
    secondaryCooldownSec: number; secondaryDamage: number; secondaryRange: number; secondarySpreadDeg: number; secondaryFalloffMin: number;
    warDrumsDurationSec: number; warDrumsCooldownSec: number; warDrumsPrimaryFireRateHz: number; warDrumsShotgunRangeMult: number;
    stampedeSpeedMult: number; stampedeDistanceMult: number; stampedeDamage: number;
  } | null;
}

/** Neutral rig mods — applied when no rig is equipped (existing balance intact). */
export const NEUTRAL_RIG_MODS: RigMods = {
  hpMult: 1,
  speedMult: 1,
  damageMult: 1,
  chainVsHigherTierMult: 1,
  gadgetCooldownMult: 1,
  gadgetPowerMult: 1,
  dualGadget: false,
  autoMg: null,
  grenadeLauncher: null,
  bulwark: null,
  hellforge: null,
  arclight: null,
  black: null,
  packhunter: null,
  revenant: null,
  behemoth: null,
  deathblossom: null,
  thorn: null,
  arc: null,
  jackal: null,
  hydra: null,
  monsoon: null,
  typhon: null,
  wulf: null,
  frost: null,
  baseline: null,
  scrapheap: null,
  bruiser: null,
  sarge: null,
  mastodon: null,
};

/** Phase 3 — rig-class clarity: 0..5 ratings drive the stat bars on rig cards. */
export interface RigStatRatings {
  hull: number;      // survivability (HP / DR)
  speed: number;     // mobility
  firepower: number; // raw offense
  utility: number;   // gadgets / CC / support tricks
}

export interface RigIdentity {
  id: RigId;
  name: string;
  role: string;      // one-line chassis identity
  classTag: string;  // Phase 3 — single-word archetype badge (INITIATOR / SUPPORT / …)
  specialty: string; // Phase 3 — concise "specializes in …" line
  stats: RigStatRatings; // Phase 3 — 0..5 ratings for the stat bars
  blurb: string;
  accent: string;    // UI accent (distinct from the #FFB703 action accent)
  mods: RigMods;
}

export const RIG_IDENTITIES: Record<RigId, RigIdentity> = {
  BLUE: {
    id: 'BLUE',
    name: 'BULWARK',
    role: 'DASH / DEFENSE / CROWD CONTROL',
    classTag: 'INITIATOR',
    specialty: 'Yanking a whole pack into one pile, then dashing through it',
    stats: { hull: 4, speed: 3, firepower: 3, utility: 4 },
    blurb: 'Tactical initiator. Throw the Rail-Sword [Q] to embed and drag a pack into one pile, then dash the embed point and shred — every point of damage converts into stolen armour. +20% HP, +10% DR while planted.',
    accent: '#0088FF',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.20,
      speedMult: 1.0,
      chainVsHigherTierMult: 1.5,
      bulwark: {
        railSwordCooldownSec: 6.0,
        dashCooldownSec: 1.6,
        stanceDr: 0.10,
      },
    },
  },
  YELLOW: {
    id: 'YELLOW',
    name: 'ARCLIGHT',
    role: 'GADGETS / SUPPORT / CRIT',
    classTag: 'SUPPORT',
    specialty: 'Gadget zoning — fields, pylons and homing crit rockets',
    stats: { hull: 2, speed: 3, firepower: 3, utility: 5 },
    blurb: 'Support platform. The EMP launcher [Q] also kicks a homing crit rocket at the nearest target — it stuns and crit-marks. Plant a Tesla Pylon [C] to arc stunning lightning, then burn the Overcharge Uplink [V] for a crit surge and continuous rockets. Dual gadgets, 25% faster cooldowns, 30% stronger — 12% less HP.',
    accent: '#FFD23F',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 0.88,
      gadgetCooldownMult: 0.75,
      gadgetPowerMult: 1.3,
      dualGadget: true,
      grenadeLauncher: { cooldownSec: 6.5 },
      arclight: {
        rocketPod: true,
        fieldCooldownSec: 14.0,
        pylonCooldownSec: 18.0,
      },
    },
  },
  RED: {
    id: 'RED',
    name: 'HELLFORGE',
    role: 'FIREPOWER / SUSTAINED BURN',
    classTag: 'GUNNER',
    specialty: 'Sustained twin-cannon damage and lingering burn',
    stats: { hull: 2, speed: 4, firepower: 5, utility: 3 },
    blurb: 'Twin-linked auto cannons [Q] pour out of both barrels at once, building charge for the Execution Volley [V]. +12% speed, +18% damage — glass jaw, 20% less HP.',
    accent: '#FF5A5A',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 0.80,
      speedMult: 1.12,
      damageMult: 1.18,
      autoMg: { burstSec: GAME_CONSTANTS.HELLFORGE_Q_DURATION, cooldownSec: 8 },
      hellforge: {
        twinCannon: true,
      },
    },
  },

  BLACK: {
    id: 'BLACK',
    name: 'SIR ROBOTKILLER',
    role: 'FORBIDDEN CHASSIS / HUNTER-KILLER',
    classTag: 'HUNTER-KILLER',
    specialty: 'Autonomous kill-tech and a random mega-buff each deploy',
    stats: { hull: 3, speed: 3, firepower: 4, utility: 5 },
    blurb: 'The rig that hunts its own kind. Wears enemy plating — scorched, riveted, faction-less. Deploy rolls ONE random Mega-Buff, locked for the run. Every weapon hits brutally hard. A tandem heat-seeking turret fires on its own; the Laser Prospo [RMB] replaces the shotgun with a hitscan bolt-cone. [Q] BULLET HELL BURN opens a 7s window: hold fire to spit lasers in extreme rapid succession while a burn aura builds heat around the hull and lingers after. You become indistinguishable from what you hunt.',
    accent: '#ff2200',
    mods: {
      ...NEUTRAL_RIG_MODS,
      damageMult: 2.2,   // OVERPOWERED by design — multiplies cannon, turret, lasers and Q
      black: {
        turretLockRange: 350,
        turretLockTime: 0.6,
        turretDamage: 90,
        turretCooldownSec: 2.5,
        turretTurnRateDeg: 220,
        poisonCooldownSec: 14,
        poisonRadius: 150,
        poisonDurationSec: 6,
        poisonDps: 12,
        laserBolts: 10,
        laserSpreadDeg: 45,
        laserDamage: 34,
        laserRechargeSec: 1.4,
        qDurationSec: 7,
        qCooldownSec: 16,
        qFireInterval: 0.035,
        qLaserDamage: 24,
        qLaserJitterDeg: 7,
        qLaserRange: 620,
        qHeatBuildSec: 3,
        qHeatBleedPerSec: 0.5,
        qAuraRadiusMin: 110,
        qAuraRadiusMax: 240,
        qAuraDpsMin: 40,
        qAuraDpsMax: 220,
        qAuraLingerSec: 2.5,
      },
    },
  },

  PACKHUNTER: {
    id: 'PACKHUNTER',
    name: 'PACKHUNTER',
    role: 'AGGRESSION / SHOTGUN / DRONE SYNERGY',
    classTag: 'SKIRMISHER',
    specialty: 'Point-blank shotgun aggression fed by dash kills',
    stats: { hull: 3, speed: 4, firepower: 4, utility: 4 },
    blurb: 'No main cannon — just an incendiary x8 shotgun fed by dash kills and a companion drone that alternates between crit-dart marking and support-beam buffs. Spawn a Holo Drone Swarm [Q] to cover the mid-range gap; trigger Overdrive [C] for a free swarm, unlimited ammo and massive speed.',
    accent: '#FF6A00',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 0.90,
      speedMult: 1.08,
      damageMult: 1.10,
      packhunter: {
        // Shotgun overrides
        shotgunCapacity: 8,
        ammoPerDashKill: 2,
        // Companion drone
        droneModeTimerSec: 7,
        droneOrbitRadius: 80,
        droneOrbitSpeed: 1.8,
        // Crit Dart mode
        critDartRange: 260,
        critDartCooldownSec: 1.2,
        critDartMarkDurationSec: 4.5,
        critDartDamageMult: 1.85,
        // Support Beam mode
        beamSpeedMult: 1.12,
        beamDashCdMult: 0.80,
        beamGadgetCdMult: 0.85,
        // Holo Drone Swarm (Q)
        holoCount: 4,
        holoDurationSec: 7,       // longer swarm uptime
        holoFireRate: 6,          // faster drone fire
        holoDamage: 30,           // harder-hitting drone rounds
        holoCooldownSec: 14,
        // Overdrive on C
        overdriveSpeedMult: 1.50,
        overdriveDurationSec: 7,
      },
    },
  },

  REVENANT: {
    id: 'REVENANT',
    name: 'REVENANT',
    role: 'NG+ APEX / LIFESTEAL / PREDATION',
    classTag: 'APEX',
    specialty: 'Lifesteal predation — kills heal and extend Overdrive',
    stats: { hull: 3, speed: 4, firepower: 5, utility: 4 },
    blurb: 'You beat the Tank Eater — now you are one. Every kill heals a slice of hull and devours heal far harder; kills extend Overdrive so a rampage never ends. Glassy and fast: +5% speed, +15% damage, -5% hull. The reward for breaking UMBRA twice.',
    accent: '#B26CFF',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 0.95,
      speedMult: 1.05,
      damageMult: 1.15,
      revenant: {
        lifestealFrac: 0.035,
        devourHealBonus: 1.7,
        overdriveKillExtendSec: 0.5,
        // KILL > HARVEST > SUMMON (session 48)
        burstCount: 3, burstInterval: 0.07, burstDamageFrac: 0.4167, cannonCooldownMult: 1.15,
        auraRadius: 260, markDurationSec: 6,
        spectralDurationSec: 7, spectralCooldownSec: 14, spectralInterval: 0.2,
        spectralPellets: 6, spectralSpreadDeg: 28, spectralDamageMult: 0.7, spectralOffset: 30,
        harvestMaxStacks: 15, harvestDecayDelaySec: 4, harvestDecayStepSec: 0.6,
      },
    },
  },

  BEHEMOTH: {
    id: 'BEHEMOTH',
    name: 'BEHEMOTH',
    role: 'HEAVY / MINIGUN / HEAT SIEGE',
    classTag: 'HEAVY',
    specialty: 'Minigun siege and a wall-wide heat-charged shotgun',
    stats: { hull: 5, speed: 1, firepower: 5, utility: 3 },
    blurb: 'The final chassis — a monstrous siege hull that trades speed for raw dominance. Hold [LMB] to spin up the HEAVY MINIGUN (fire rate ramps as it winds up); every point of damage you deal stokes the HEAT meter. Fill it and [RMB] unleashes the HEAVY SHOTGUN — a colossal, wall-wide blast that eclipses any other rig. [Q] rains a homing MISSILE SALVO. +40% hull, -18% speed.',
    accent: '#F0A020',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.40,
      speedMult: 0.82,
      damageMult: 1.0,
      behemoth: {
        // Heavy minigun
        minigunSpinUpSec: 0.6,
        minigunMinFireRate: 8,
        minigunMaxFireRate: 22,
        minigunDamage: 13,
        minigunSpreadDeg: 7,
        minigunSpinDownSec: 0.6,
        // Heat resource
        heatPerDamage: 0.18,
        heatMax: 100,
        heatDecayPerSec: 3.5,
        // Heavy shotgun
        heavyShotgunThreshold: 100,
        heavyShotgunPellets: 18,
        heavyShotgunSpreadDeg: 62,
        heavyShotgunDamage: 44,
        heavyShotgunKnockback: 26,
        // Homing missile salvo (Q)
        missileCount: 6,
        missileDamage: GAME_CONSTANTS.BEHEMOTH_ROCKET_DAMAGE,
        missileBlastRadius: GAME_CONSTANTS.BEHEMOTH_ROCKET_SPLASH_RADIUS,
        missileSpeed: GAME_CONSTANTS.BEHEMOTH_ROCKET_SPEED,
        missileTurnRateDeg: 190,
        missileLifeSec: 4,
        missileCooldownSec: 12,
      },
    },
  },

  DEATHBLOSSOM: {
    id: 'DEATHBLOSSOM',
    name: 'DEATH BLOSSOM',
    role: 'AUTONOMOUS / UFO / MAGNETIZE-BEAM',
    classTag: 'AUTONOMOUS',
    specialty: 'Eat incoming fire, then melt everything with the discharge beam',
    stats: { hull: 3, speed: 4, firepower: 5, utility: 5 },
    blurb: 'A hovering flying saucer — no tank, no treads. [LMB] auto-targeting energy cannon locks the nearest enemy. Hold [RMB] for a 4s support surge (big speed + armour) that spends one shotgun charge. [Q] toggles DRONE MODE — a magnetize field that drags incoming enemy projectiles into the hull and devours them, filling an energy meter one hit at a time. Fill it (16 hits) and the saucer AUTO-fires a devastating front-cone discharge: a continuous, flesh-melting red energy beam. You still bite to heal.',
    accent: '#28E0C8',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.0,
      speedMult: 1.05,
      damageMult: 1.0,
      deathblossom: {
        droneOrbitRadius: 68,
        droneOrbitSpeed: 0.45,
        magnetizeRadius: 300,
        magnetizePull: 1500,
        absorbRadius: 46,
        hitsToCharge: 16,
        beamRange: 460,
        beamHalfAngle: 0.34,
        beamDPS: 210,
        beamDuration: 1.9,
        primaryRange: 560,
        primaryInterval: 0.28,
        primaryDamage: 60,
        boostDurationSec: 4,
        boostSpeedMult: 1.6,
        boostDamageTakenMult: 0.4,
      },
    },
  },

  THORN: {
    id: 'THORN',
    name: 'THORN',
    role: 'BULLET HELL / SATURATION / RAIL SALVO',
    classTag: 'STORMBRINGER',
    specialty: 'Drowning whole packs in a wide bullet-hell storm',
    stats: { hull: 3, speed: 4, firepower: 5, utility: 4 },
    blurb: 'A weaponised thorn bush. The cannon and shotgun are FUSED into one combined primary — a rapid, wide, low-damage bullet-hell spray with a shotgun pattern packed into the centre. Devastating against dense waves, weak at long-range precision and single armoured targets. [Q] RAIL ROSE SALVO paints up to 10 enemies over a snap 1.5s lock then fires near-instant heavy rail rockets. [C] POD FLARE blows back point-blank swarms; [V] THORN MARK sharpens the next salvo.',
    accent: '#FF2D9B',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.0,
      speedMult: 1.06,
      damageMult: THORN_DAMAGE_MULTIPLIER,
      thorn: {
        // Combined primary — bullet-hell spray
        primaryFireRateHz: 9.0,
        primaryBullets: 7,
        primarySpreadDeg: 60,
        primaryDamage: 4,
        primaryBulletSpeed: 720,
        primaryRange: 620,
        // Integrated shotgun pattern (centre-concentrated, same cycle)
        shotgunPellets: 4,
        shotgunSpreadDeg: 16,
        shotgunDamage: 5,
        // Rail Rose Salvo (Q)
        railTargetsMax: 10,
        railPaintRange: 560,
        railLockSec: THORN_Q_LOCK_ON_TIME_SEC,
        railRocketSpeed: 2200,
        railRocketDamage: 300,       // balance pass ×2 (was 150)
        railSplashRadius: 95,
        railCooldownSec: 9.0,
        // Thorn Burst (F)
        burstDurationSec: 4.0,
        burstFireRateMult: 1.5,
        burstSpreadBonusDeg: 12,
        burstDamageMult: 0.85,
        burstCooldownSec: 14.0,
        // Pod Flare (C)
        flareCooldownSec: 9.0,
        flareRadius: 165,
        flareDamage: 40,
        flareKnockback: 240,
        // Thorn Mark (V)
        markCooldownSec: 8.0,
        markRange: 320,
        markDurationSec: 5.0,
      },
    },
  },

  TEMPEST: {
    id: 'TEMPEST',
    name: 'TEMPEST',
    role: 'CHAIN LIGHTNING / CROWD CHAOS / STORM SHELL',
    classTag: 'CONDUCTOR',
    specialty: 'Chain-lightning that feeds a storm shell in a crowd',
    stats: { hull: 2, speed: 4, firepower: 3, utility: 4 },
    blurb: 'A live-wire chassis built to fight OUTNUMBERED. Every primary hit has a chance to ARC to a nearby enemy, and each arc is stronger the denser the pack. Fragile and unremarkable one-on-one — lethal in a mob. [Q] raises the MONSOON storm shell: a protective envelope that DRAINS constantly and is only kept alive by landing arcs, so the storm lives while you stay in the swarm and collapses the moment you fight alone. While it holds, dash kills call down THUNDER that leaps onward. Watch the teeth and hull plating charge up — that is your storm.',
    accent: '#3AC8FF',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 0.82,
      speedMult: 1.06,
      damageMult: 0.80,
      arc: {
        arcChance: 0.42,
        arcRadius: 320,
        arcDamageFrac: 0.66,
        arcCrowdBonusHops: 1,
        monsoonStart: 4.0,
        monsoonMax: 9.0,
        monsoonDrainRate: 1.20,
        monsoonArcRefund: 0.32,
        monsoonDR: 0.45,
        monsoonCooldownSec: 6.0,
        thunderRadius: 300,
        thunderDamageFrac: 1.4,
      },
    },
  },

  JACKAL: {
    id: 'JACKAL',
    name: 'JACKAL',
    role: 'RAIL GUN / DRONE RHYTHM / PRIORITY KILLS',
    classTag: 'MARKSMAN',
    specialty: 'A two-beat loop — let the drone chew, then punch a rail shot through',
    stats: { hull: 3, speed: 3, firepower: 5, utility: 3 },
    blurb: 'A precision predator that plays in two beats. The RAIL GUN hits like a truck but fires slow and PIERCES a whole line of prey — there is no shotgun on this hull. A PERMANENT DRONE hovers at your flank and only opens up while the rail is quiet, so you hold fire to let it chew, then punch a rail shot through the pack and let it chew again. [Q] SIDE-GUARD LOCK-ON snaps onto the nearest threats and spits a high-velocity round at each from the side guards. Read the beat off the chassis: the rail housing glows as it charges, the drone goes dark the instant you fire.',
    accent: '#9D6BFF',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.0,
      speedMult: 0.98,
      damageMult: 1.0,
      jackal: {
        railFireRateHz: 0.85,
        railChargeSec: 0.28,
        railDamage: 255,
        railProjectileSpeed: 1500,
        railPierce: 4,
        railRange: 1500,
        droneFireRateHz: 4.5,
        droneDamage: 20,
        droneRange: 540,
        droneOrbitRadius: 74,
        droneOrbitSpeed: 1.15,
        droneIdleGraceSec: 0.4,
        droneProjectileSpeed: 900,
        lockCount: 4,
        lockRange: 470,
        lockTimeSec: 0.5,
        volleyRoundDamage: 115,
        volleyRoundSpeed: 1650,
        qCooldownSec: 9.0,
      },
    },
  },

  HYDRA: {
    id: 'HYDRA',
    name: 'HYDRA',
    role: 'ULTRA / RAPID CANNON / TRIPLE HEAVY / GLAIVE',
    classTag: 'ULTRA',
    specialty: 'A rapid-fire ultra hull with an armour-shredding heavy salvo and a laser glaive',
    stats: { hull: 4, speed: 4, firepower: 5, utility: 5 },
    blurb: 'The first of the ULTRA chassis — unlocked only after the MOLOCH expansion boss falls. The MAIN CANNON fires the instant you click: rapid, no charge, lighter per-round. [RMB] replaces the shotgun with TRIPLE HEAVY CANNONS — three fast, heavy rounds that punch clean through armour AND walls. There are no teeth on this hull: a laser GLAIVE plow rides the prow and devours weakened prey with a screen-wide laser slice (same reach and threshold as the bite). [Q] SPLITSCAPE cloaks the hull in a smoke shroud, floods your vision with night-optics, wipes every enemy\'s line of sight, and turns the dash plow into a devastating ram while it holds.',
    accent: '#00E5FF',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.12,
      speedMult: 1.02,
      damageMult: 1.0,
      hydra: {
        // Rapid main cannon — fires on click with no charge, lighter per-round
        cannonCooldownMult: 0.45,
        cannonDamageMult: 0.62,
        // Triple heavy cannons (RMB) — fast, heavy, pierce armour + walls
        heavyCount: 3,
        heavyDamage: 78,
        heavySpeed: 1750,
        heavySpreadDeg: 9,
        heavyPierceCount: 6,
        heavyCooldownSec: 0.9,
        // Splitscape (Q)
        splitDurationSec: 6.0,
        splitCooldownSec: 14.0,
        splitDashDmgMult: 2.6,
      },
    },
  },

  MONSOON: {
    id: 'MONSOON',
    name: 'MONSOON',
    role: 'ULTRA / CHAIN AND PAIN / SONIC CONE / TETHER',
    classTag: 'ULTRA',
    specialty: 'Chain and pain — reel the crowd in, then blow it apart at point blank',
    stats: { hull: 4, speed: 3, firepower: 5, utility: 5 },
    blurb: 'The final ULTRA chassis. CHAIN AND PAIN. The MAIN CANNON is the standard round on a slower trigger, but every shot bends gently toward prey. [RMB] swaps the shotgun for a SONIC WAVE DISCHARGER — a compressed sonic blast across a wide cone that hits everything in it hard and shoves it back (same shells as the shotgun). [Q] CHAIN TETHER fires a tether line that hooks every enemy along its path, settles, then detonates a huge tether pulse that grabs everything around it and drags the whole catch into your face. Fire it into a crowd, close in, and discharge.',
    accent: '#4FD1C5',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.1,
      speedMult: 0.98,
      damageMult: 1.0,
      monsoon: {
        cannonCooldownMult: 1.6,
        homingTurnRate: 2.6,
        homingRange: 520,
        homingConeDeg: 55,
        sonicDamage: 120,
        sonicEdgeFalloff: 0.55,
        sonicRange: 330,
        sonicConeDeg: 72,
        sonicKnockback: 90,
        sonicCooldownMult: 1.5,
        tetherSpeed: 1500,
        tetherRange: 640,
        tetherWidth: 26,
        tetherSettleSec: 0.6,
        tetherPulseRadius: 320,
        tetherPulseDamage: 40,
        tetherPullSec: 0.75,
        tetherPullSpeed: 950,
        tetherStopDist: 70,
        qCooldownSec: 11.0,
      },
    },
  },

  TYPHON: {
    id: 'TYPHON',
    name: 'TYPHON',
    role: 'LEGENDARY / WORMHOLE / THORN ARC / AURA',
    classTag: 'ULTRA',
    specialty: 'Carry the void with you — everything near the hull drowns',
    stats: { hull: 4, speed: 4, firepower: 4, utility: 5 },
    blurb: 'Born from the well. The MAIN CANNON throws a slow, wide arc of thorns. [RMB] hold to wrap the hull in a violet aura that eats anything small. [Q] opens a PERSONAL WORMHOLE — a huge field that slows and devours. Both stack. While either burns, no well can drag you.',
    accent: '#9B5CFF',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.1,
      speedMult: 1.04,
      damageMult: 1.0,
      typhon: {
        primaryFireRateHz: 7,
        primaryBullets: 8,
        primaryArcDeg: 120,
        primaryDamage: 6,           // 8×6 = 48/pull — matches THORN's per-pull total (F52)
        primaryBulletSpeed: 430,
        primaryRange: 640,
        auraRadius: 150,
        auraDps: 45,
        auraSlow: 0.25,
        wormholeRadius: 340,
        wormholeDps: 30,
        wormholeSlow: 0.55,
        wormholeDurationSec: 6,
        qCooldownSec: 14,
        tickSec: 0.25,
      },
    },
  },

  // ===== THE PIT EXPANSION RIGS — all values PROPOSED =====
  WULF: {
    id: 'WULF',
    name: 'WULF',
    role: 'EXPANSION / SIDECAR / SUPPRESSED / PING',
    classTag: 'STALKER',
    specialty: 'Park the gun, kill quiet, sweep the room',
    stats: { hull: 3, speed: 4, firepower: 4, utility: 4 },
    blurb: 'The cannon rides a sidecar. Every shot is suppressed — nothing hears you. [Hold LMB] drops the sidecar: it plants a speed + fire-rate aura. Hold again inside it to snap the gun back. Silent mini-rockets peel off the deck every 2s and bite the nearest foe in sight. [RMB] silenced shotgun — two extra shells, tight choke. [Q] THE PING — a sweeping blade of sound that cuts whatever it touches.',
    accent: '#C9D3DD',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.05,
      speedMult: 1.06,
      damageMult: 1.0,
      wulf: {
        cannonFireRateHz: 2.4,   // PROPOSED (was 1.6)
        cannonDamage: 140,       // PROPOSED (was 95)
        cannonBulletSpeed: 1500,
        cannonRange: 950,
        detachHoldSec: 0.45,
        reattachHoldSec: 0.45,
        auraRadius: 240,
        auraSpeedMult: 1.25,
        auraFireRateMult: 1.35,
        shotgunDamageMult: 0.85,
        shotgunPelletAdd: 2,     // PROPOSED
        shotgunSpreadMult: 0.7,  // PROPOSED — tighter default pattern
        rocketIntervalSec: 2,    // passive, silent (no noise, no SFX)
        rocketRange: 520,        // PROPOSED
        rocketDamage: 55,        // PROPOSED — low-medium (cannon 140)
        rocketSpeed: 560,
        rocketTurnRate: 7,
        rocketLifeSec: 1.6,
        witnessRadius: 420,
        pingRadiusVoidMult: 1.5,
        pingArcDeg: 30,
        pingRevPerSec: 0.9,
        pingDurationSec: 4,
        pingDamage: 60,
        pingHitCdSec: 0.5,
        pingWallDamage: 110,
        qCooldownSec: 16,
        scopeLength: 900,
      },
    },
  },

  FROST: {
    id: 'FROST',
    name: 'FROST',
    role: 'EXPANSION / SMG / FLARE / WHITEOUT',
    classTag: 'HUNTER',
    specialty: 'Snare, flare, eliminate',
    stats: { hull: 2, speed: 4, firepower: 3, utility: 5 },
    blurb: 'The cannon is gone — an SMG chews anything close, but bleeds damage at range. [RMB] flare launcher: every flare lobs to the same mid-range mark, burns 10s and PAINTS what it lights — painted foes take crits and feed your hull. Painted prey that gets close draws the flank shotguns out; they only bite what the flare marked. [Q] WHITEOUT — snow buries half the map and everything in it crawls. Bosses shrug the cold but crack under it.',
    accent: '#9FE3FF',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 0.95,
      speedMult: 1.08,
      damageMult: 1.0,
      frost: {
        smgFireRateHz: 12,
        smgDamage: 18.62,        // +33% (was 14) — PROPOSED
        smgSpreadDeg: 4,
        smgBulletSpeed: 1300,
        smgRange: 760,
        falloffStart: 320,
        falloffEnd: 700,
        falloffMin: 0.35,
        flareAmmo: 4,
        flareRechargeSec: 6,
        flareRange: 480,         // PROPOSED — mid range, always lands here unless a wall is in the way
        flareFlightSec: 0.6,
        flareArcHeight: 70,
        sideRange: 300,          // PROPOSED
        sideIntervalSec: 0.5,
        sidePellets: 4,
        sidePelletDamage: 9,
        sideSpreadDeg: 14,
        sideDeploySec: 0.25,
        flareAuraRadius: 170,
        flareAuraSec: 10,
        paintCritChance: 0.25,
        critMult: 2,
        paintLifesteal: 0.04,
        whiteoutAreaFrac: 0.5,
        whiteoutSlow: 0.75,
        whiteoutDurationSec: 15,
        whiteoutBossCritBonus: 0.15,
        qCooldownSec: 40,
      },
    },
  },
  // All BASELINE / SCRAPHEAP numbers are PROPOSED defaults — director tunes after play-test.
  BASELINE: {
    id: 'BASELINE',
    name: 'BASELINE',
    role: 'PREMIUM / LIGHT SPEAR / UNLEASH',
    classTag: 'ARTILLERY',
    specialty: 'You drive, it deletes',
    stats: { hull: 4, speed: 3, firepower: 5, utility: 3 },
    blurb: 'White and gold. Hold fire for rapid bursts that lean into whatever you aim near; up to five foes get painted red, +5% damage each. [RMB] LIGHT SPEAR — a heavy kinetic lance; the flash gold-marks up to five foes nearby, +5% fire rate each, stacking to +50%. [Q] UNLEASH THE BEAST — seven seconds where every weapon fires itself: burst cannon, side scatterguns, homing smart grenades, and two flares that yellow-mark foes for +5% speed each. Then a white-gold afterglow.',
    accent: '#E8C468',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.05,
      speedMult: 1.0,
      damageMult: 1.0,
      baseline: {
        burstRounds: 3, burstGapSec: 0.06, burstCycleSec: 0.48, cannonDamage: 26, cannonSpeed: 1500,
        leanConeDeg: 14, leanRange: 720, leanStrength: 0.75,
        lockRange: 620, paintCount: 5, paintDmgPer: 0.05,
        spearDamage: 220, spearSpeed: 1400, spearRange: 900, spearCooldownSec: 2.4,
        goldMarkRadius: 200, goldMarkCount: 5, goldMarkSec: 6, goldRatePer: 0.05, goldRateCap: 0.5,
        qDurationSec: 7, qCooldownSec: 30, afterglowSec: 5,
        sideIntervalSec: 0.55, sidePellets: 5, sidePelletDamage: 10, sideSpreadDeg: 16, sideRange: 360,
        grenadeIntervalSec: 1.2, grenadeCount: 2, grenadeDamage: 70, grenadeRadius: 90, grenadeSpeed: 520, grenadeTurnRate: 6, grenadeLifeSec: 2.2,
        flareRange: 380, flareFlightSec: 0.6, flareRadius: 200, yellowMarkSec: 8, yellowSpeedPer: 0.05, yellowSpeedCap: 0.5,
      },
    },
  },
  SCRAPHEAP: {
    id: 'SCRAPHEAP',
    name: 'SCRAPHEAP',
    role: 'BOSS TROPHY / HOSE / SAWS / FURNACE',
    classTag: 'BRAWLER',
    specialty: 'Junk that bites back',
    stats: { hull: 4, speed: 3, firepower: 4, utility: 2 },
    blurb: 'A junkyard abomination welded out of what the Pit spat up. Hold fire: a steady hose of scrap rounds that glitches every few seconds — a double-rate spurt or a wide spray. [RMB] three saw blades in a fan, each ricocheting foe to foe. [Q] FURNACE — seven seconds of long, heavy fire and burning tracks that stack on Overdrive; your rounds run hot for five seconds after.',
    accent: '#C8742A',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.1,
      speedMult: 0.98,
      damageMult: 1.0,
      scrapheap: {
        sputterDamage: 16, sputterSpeed: 1050, sputterRange: 680,
        hoseRateHz: 11, hoseSpreadDeg: 5,
        glitchEveryMin: 4, glitchEveryMax: 8, glitchSecMin: 0.6, glitchSecMax: 1.0, glitchSprayDeg: 38,
        bladeCount: 3, bladeFanDeg: 12, bladeDamage: 40, bladeSpeed: 760, bladeBounces: 3, bladeBounceRange: 280, bladeLifeSec: 2, bladeCooldownSec: 1.8,
        flameDurationSec: 7, flameCooldownSec: 28, flameRange: 460, flameArcDeg: 70, flameDps: 286, flameSpeedMult: 1.3, heatSec: 5,
      },
    },
  },
  // BRUISER numbers are PROPOSED defaults — director tunes after play-test.
  BRUISER: {
    id: 'BRUISER',
    name: 'BRUISER',
    role: 'HIDDEN / PLOW / SAWS / OVERCHARGE',
    classTag: 'BRAWLER',
    specialty: 'The dash is the gun',
    stats: { hull: 5, speed: 3, firepower: 4, utility: 1 },
    blurb: 'A Frankenstein heap of welded scrap with no guns at all. The dash is your weapon: double ram damage through a shielded plow, no chomp and no pause — kills heal on impact and you keep rolling into the next one. [RMB] hold to swing out the side saws (about two seconds to full reach); they bite hardest while opening, and the weight slows you a little. [Q] OVERCHARGE — the engine screams, speed jumps, the plow grows to triple size and the saws spin harder and wider.',
    accent: '#9AA36B',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.2,
      speedMult: 1.0,
      damageMult: 1.0,
      bruiser: {
        ramDamage: 120, plowBonusDamage: 40, plowRadius: 18,
        deployDurationSec: 2.0, retractDurationSec: 0.35,
        sawReach: 26, sawRadius: 16, sawDps: 140, extensionArcMult: 2.4, sawSpeedMult: 0.85,
        overchargeDurationSec: 8, overchargeCooldownSec: 30,
        overchargeSpeedMult: 1.35, overchargePlowScale: 3, overchargePlowDamageMult: 2,
        overchargeSawDamageMult: 1.5, overchargeSawRadiusMult: 1.4,
      },
    },
  },
  SARGE: {
    id: 'SARGE',
    name: 'SARGE',
    role: 'SHOTGUN / INCENDIARY ZONING',
    classTag: 'BREACHER',
    specialty: 'Heavy close-to-mid-range blasts and fireline control',
    stats: { hull: 2, speed: 2, firepower: 5, utility: 3 },
    blurb: 'Orange armour, yellow trim, and burnt-orange barrels. The Slug-Buck Shotgun reaches beyond ordinary buckshot without matching a slug; the Heavy Pump-Action hits hard on a long cooldown. Turret Barrage lays damaging fire, but Sarge has no close-range escape from a devour.',
    accent: '#FF8A24',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 0.92,
      speedMult: 0.94,
      sarge: {
        primaryFireRateHz: 1.8, primaryDamage: 18, primaryPellets: 5, primarySpreadDeg: 7, primaryRange: 640, primarySpeed: 1320,
        secondaryCooldownSec: 4.6, secondaryDamage: 34, secondaryPellets: 7, secondarySpreadDeg: 18, secondaryRange: 340,
        barrageDurationSec: 6, barrageCooldownSec: 34, turretFireRateHz: 3.1, turretShellDamage: 34, turretShellSpeed: 920,
        turretShellRange: 640, turretSpreadDeg: 14, firePatchRadius: 58, firePatchDurationSec: 3.8, firePatchDps: 34, firePatchTickSec: 0.4,
      },
    },
  },
  MASTODON: {
    id: 'MASTODON',
    name: 'MASTODON',
    role: 'TWIN CANNON / POINT-BLANK / STAMPEDE',
    classTag: 'BRAWLER',
    specialty: 'Steady ranged pressure, brutal point-blank blasts, and rhythmic charges',
    stats: { hull: 4, speed: 2, firepower: 4, utility: 4 },
    blurb: 'Earth-brown armour, weathered grey plates, and tusks. Alternating twin cannons maintain steady pressure; the wide-cone shotgun punishes at point blank and falls off sharply. War Drums accelerates the cannon rhythm, extends shotgun reach, and turns the dash into a slower, longer, high-damage Stampede.',
    accent: '#B39A72',
    mods: {
      ...NEUTRAL_RIG_MODS,
      hpMult: 1.12,
      speedMult: 0.9,
      mastodon: {
        primaryFireRateHz: 2.7, primaryDamage: 66, primaryRange: 980, primarySpeed: 1480,
        secondaryCooldownSec: 4.5, secondaryDamage: 190, secondaryRange: 150, secondarySpreadDeg: 82, secondaryFalloffMin: 0.08,
        warDrumsDurationSec: 7, warDrumsCooldownSec: 38, warDrumsPrimaryFireRateHz: 5.1, warDrumsShotgunRangeMult: 2,
        stampedeSpeedMult: 0.78, stampedeDistanceMult: 1.45, stampedeDamage: 220,
      },
    },
  },
};

/** Order used for any rig selection layout. Hidden rigs (RIG_UNLOCKS hiddenRig) are
 *  appended only when unlocked. */
export const RIG_ORDER: RigId[] = ['BLUE', 'YELLOW', 'RED', 'PACKHUNTER', 'BEHEMOTH', 'TEMPEST', 'JACKAL', 'SARGE', 'MASTODON'];

// ===== RIG UNLOCKS — SINGLE SOURCE OF TRUTH (Stage 1 rewrite) =====
// Base rigs are owned on first play. Every other rig unlocks the moment its profile stat
// (PlayerProfile.rigStats) reaches `target`. Logic lives in app/game/rig-unlocks.ts.
//  hiddenReq: requirement text stays hidden until unlocked (rig is still listed).
//  hiddenRig: rig is not listed at all until unlocked.
//  progress: show "current / target" on rig select.
export type RigStatKey =
  | 'totalKills' | 'primaryKills' | 'secondaryKills' | 'dashKills' | 'combatDeaths'
  | 'pitBestScore' | 'pitBossDefeated' | 'skirmishBestTier' | 'playerLevel' | 'blackHoleDeaths'
  | 'maxTeethWin' | 'molochDefeated' | 'basilCode';
export interface RigUnlockRule {
  stat: RigStatKey;
  target: number;
  label: string;
  progress?: boolean;
  hiddenReq?: boolean;
  hiddenRig?: boolean;
}
export const BASE_RIGS: RigId[] = ['BLUE', 'YELLOW', 'RED', 'SCRAPHEAP'];
/** These two identities are jointly gated by the single Google Play bundle. */
export const PAID_BUNDLE_RIG_IDS: RigId[] = ['SARGE', 'MASTODON'];
export const RIG_UNLOCKS: Partial<Record<RigId, RigUnlockRule>> = {
  PACKHUNTER:   { stat: 'totalKills',       target: 2000,   label: 'KILL 2000 ENEMIES', progress: true },
  BEHEMOTH:     { stat: 'secondaryKills',   target: 500,    label: '500 SECONDARY-WEAPON KILLS', progress: true },
  TEMPEST:      { stat: 'dashKills',        target: 500,    label: '500 DASH KILLS', progress: true },
  JACKAL:       { stat: 'primaryKills',     target: 500,    label: '500 PRIMARY-WEAPON KILLS', progress: true },
  DEATHBLOSSOM: { stat: 'combatDeaths',     target: 15,     label: 'FALL IN COMBAT 15 TIMES', progress: true },
  THORN:        { stat: 'maxTeethWin',      target: 4,      label: 'BEAT A MAX TEETH (x4) MISSION' },
  HYDRA:        { stat: 'molochDefeated',   target: 1,      label: 'DEFEAT MOLOCH' },
  MONSOON:      { stat: 'playerLevel',      target: 20,     label: 'REACH LEVEL 20', progress: true },
  WULF:         { stat: 'pitBestScore',     target: 250000, label: 'SCORE 250,000 IN THE PIT', progress: true },
  FROST:        { stat: 'pitBestScore',     target: 500000, label: 'SCORE 500,000 IN THE PIT', progress: true },
  BASELINE:     { stat: 'pitBossDefeated',  target: 1,      label: 'DEFEAT THE PIT BOSS' },
  REVENANT:     { stat: 'skirmishBestTier', target: 15,     label: 'REACH SKIRMISH WORLD TIER 15', hiddenRig: true },
  TYPHON:       { stat: 'blackHoleDeaths',  target: 1,      label: 'DIE TO A BLACK HOLE', hiddenRig: true },
  BLACK:        { stat: 'basilCode',        target: 1,      label: 'HIDDEN TOOLBAR CODE', hiddenRig: true },
  BRUISER:      { stat: 'basilCode',        target: 1,      label: 'HIDDEN TOOLBAR CODE', hiddenRig: true },
};

// ===== TEETH — MISSION DIFFICULTY (Stage 2; replaces the old threat labels). All values PROPOSED. =====
// x1 = baseline mission waves. Each level doubles the enemy count of the one below.
// RARE_ENEMIES: rarer/harder enemies (Infiltrator, Jennifer, extra Brutes) can spawn.
// DM_PER_MISSION: x4 = x3 mix with more bodies plus exactly ONE Dark Matter per mission (0 = keep the normal random DM roll).
export const TEETH = {
  LEVELS: [1, 2, 3, 4] as const,
  MAX: 4,
  COUNT_MULT: { 1: 1, 2: 2, 3: 4, 4: 8 } as Record<number, number>,
  RARE_ENEMIES: { 1: false, 2: false, 3: true, 4: true } as Record<number, boolean>,
  DM_PER_MISSION: { 1: 0, 2: 0, 3: 0, 4: 1 } as Record<number, number>,
  // Reward multiplier on mission payouts (replaces THREAT_REWARD_MULT).
  REWARD_MULT: { 1: 1, 2: 1.6, 3: 2.4, 4: 3.2 } as Record<number, number>,
};

// ===== TEETH INTENSITY — spawn population + director per Teeth level (Stage 3). ONE block, all PROPOSED. =====
// Counts follow the doubling rule (x2 = 2× x1, x3 = 2× x2, x4 = 2× x3); edit any value to override it.
// startCount   enemies placed at mission start (patrollers + hunters + clusters)
// minAlive     director tops up whenever fewer than this are alive
// maxAlive     hard ceiling on live non-boss enemies (wave + director)
// respawnSec   s between director top-up groups while below minAlive
// hunterShare  0..1 share of singles that hunt the player; the rest patrol (unaware)
// swarmChance  chance a light arrival comes as a swarm; swarmSize [min,max]
// clusterCount clusters placed at start; clusterSize [min,max] (idle packs around the map)
// maxHeavy     heavy hitters alive at once; heavyChance = odds a director single is a heavy (x3+ adds Vortex); spawnIntervalSec = stagger between arrivals
// idleSec      no enemy within engageRange for this long → a group is redirected/spawned at the player
export interface TeethIntensity {
  startCount: number; minAlive: number; maxAlive: number; respawnSec: number;
  hunterShare: number; swarmChance: number; swarmSize: [number, number];
  clusterCount: number; clusterSize: [number, number];
  maxHeavy: number; heavyChance: number; spawnIntervalSec: number; idleSec: number; engageRange: number;
}
// Session 77 — retuned smaller so standard deployments land in the 45–75 s window (DEPLOY_MISSION_PACING).
// Only standard deploy missions read this block (teethProfile requires deployMissionActive); Pit/Skirmish never do.
export const TEETH_INTENSITY: Record<number, TeethIntensity> = {
  1: { startCount: 4,  minAlive: 3, maxAlive: 10, respawnSec: 4.0, hunterShare: 0.35, swarmChance: 0.10, swarmSize: [2, 3], clusterCount: 1, clusterSize: [2, 2], maxHeavy: 1, heavyChance: 0.10, spawnIntervalSec: 1.0,  idleSec: 6,   engageRange: 700 },
  2: { startCount: 6,  minAlive: 4, maxAlive: 14, respawnSec: 3.0, hunterShare: 0.5,  swarmChance: 0.25, swarmSize: [3, 4], clusterCount: 1, clusterSize: [2, 3], maxHeavy: 2, heavyChance: 0.15, spawnIntervalSec: 0.75, idleSec: 4.5, engageRange: 700 },
  3: { startCount: 8,  minAlive: 5, maxAlive: 18, respawnSec: 2.5, hunterShare: 0.65, swarmChance: 0.40, swarmSize: [3, 5], clusterCount: 2, clusterSize: [2, 3], maxHeavy: 3, heavyChance: 0.25, spawnIntervalSec: 0.55, idleSec: 3.5, engageRange: 700 },
  4: { startCount: 10, minAlive: 6, maxAlive: 22, respawnSec: 2.0, hunterShare: 0.75, swarmChance: 0.45, swarmSize: [4, 5], clusterCount: 2, clusterSize: [3, 3], maxHeavy: 4, heavyChance: 0.30, spawnIntervalSec: 0.45, idleSec: 3,   engageRange: 700 },
};

// ===== DEPLOY MISSION PACING (Session 77) — standard deployments only (NOT The Pit, NOT Skirmish, NOT boss nodes). All PROPOSED. =====
// Every archetype (SORTIE/HUNT/SWARM/SIEGE) is two short waves. Teeth raises the count (countMult, capped by waveCap),
// the enemy stats (statMult on wave difficultyMult: hp/speed/damage/elite odds) and the mix (TEETH.RARE_ENEMIES, x4 Dark Matter).
// Mission clock (wave intros included):
//   pushSec  — remaining wave enemies are released at once and everything alive hunts the player; director stops topping up.
//   maxSec   — the mission auto-extracts as a victory (EXTRACTION) so no deployment runs long.
//   minSec   — if both waves die before this, one small STRAGGLERS wave is added (stragglerPerSec × time left, clamped).
export const DEPLOY_MISSION_PACING = {
  minSec: 45,
  pushSec: 58,
  maxSec: 75,
  countMult: { 1: 1, 2: 1.35, 3: 1.7, 4: 2.0 } as Record<number, number>,
  waveCap: { 1: 10, 2: 13, 3: 16, 4: 18 } as Record<number, number>,
  statMult: { 1: 1, 2: 1.08, 3: 1.16, 4: 1.25 } as Record<number, number>,
  waveIntroSec: 0.9,
  waveClearSec: 0.8,
  pushSpawnIntervalSec: 0.25,
  stragglerPerSec: 0.35,
  stragglerMin: 3,
  stragglerMax: 8,
};
// x4 = x3 enemy mix with higher counts; Dark Matter is capped by TEETH.DM_PER_MISSION (one per x4 mission).
// ===== PROFILE SKILLS — persistent, rig-agnostic progression (Phase 4) =====
// Skill Points are earned by PLAYING (run completion, scaled by waves + boss
// kills) and spent here on permanent, account-wide combat upgrades that stack
// on top of every rig. Deliberately rig-agnostic so they never distort a rig's
// identity — they lift the whole roster uniformly. Values are per-rank; ranks
// are additive (rank R → perRank*R bonus). Total to max all = sum(maxRank)=25.
export interface ProfileSkillDef {
  id: string;        // stable key stored in profile.skills
  name: string;      // display name
  desc: string;      // per-rank effect, human readable
  icon: string;      // glyph for the card
  accent: string;    // card accent colour
  maxRank: number;   // ranks available
  perRank: number;   // effect magnitude per rank (fraction)
}

export const PROFILE_SKILLS: ProfileSkillDef[] = [
  { id: 'ARMOR',    name: 'REINFORCED HULL',    desc: '+6% max hull per rank',      icon: '❈', accent: '#5AD1FF', maxRank: 5, perRank: 0.06 },
  { id: 'FANGS',    name: 'SERRATED FANGS',     desc: '+8% devour heal per rank',   icon: '⩗', accent: '#FF5A5A', maxRank: 5, perRank: 0.08 },
  { id: 'THRUST',   name: 'OVERCHARGED TREADS', desc: '+4% move speed per rank',    icon: '➤', accent: '#5AFF9E', maxRank: 5, perRank: 0.04 },
  { id: 'ORDNANCE', name: 'HEAVY MUNITIONS',    desc: '+6% weapon damage per rank', icon: '✸', accent: '#FFB020', maxRank: 5, perRank: 0.06 },
  { id: 'PLATING',  name: 'ABLATIVE PLATING',   desc: '+4% damage resist per rank', icon: '⬢', accent: '#B26CFF', maxRank: 5, perRank: 0.04 },
];

// ===== APEX SPEC — Slice H. Veteran XP sink (earned only in Skirmish). =====
// Every effect applies ONLY inside a skirmish run so campaign balance is
// untouched. Rank R costs apexSpecCost(R) Veteran XP (escalating curve below).
export const APEX_SPECS: ProfileSkillDef[] = [
  { id: 'BLOOD_MONEY',     name: 'BLOOD MONEY',     desc: '+10% Veteran XP per rank',                icon: '◆', accent: '#FFD700', maxRank: 10, perRank: 0.10 },
  { id: 'SECOND_WIND',     name: 'SECOND WIND',     desc: 'Heal 6% hull per rank on every wave clear', icon: '✚', accent: '#39FF8A', maxRank: 8, perRank: 0.06 },
  { id: 'KILLER_INSTINCT', name: 'KILLER INSTINCT', desc: '+5% weapon damage per rank (skirmish)',   icon: '✸', accent: '#FF3B3B', maxRank: 10, perRank: 0.05 },
  { id: 'THICK_HIDE',      name: 'THICK HIDE',      desc: '-4% damage taken per rank (skirmish)',    icon: '⬢', accent: '#5AD1FF', maxRank: 10, perRank: 0.04 },
  { id: 'STORM_EATER',     name: 'STORM EATER',     desc: '-15% tornado damage to you per rank',     icon: '◎', accent: '#B26CFF', maxRank: 4, perRank: 0.15 },
];
export const APEX_SPEC_BASE_COST = 150;
// Escalating curve: 150, 400, 700, 1040, 1430 … rank 10 ≈ 3,770 XP.
export function apexSpecCost(nextRank: number): number {
  const r = Math.max(1, nextRank);
  return Math.round((APEX_SPEC_BASE_COST * Math.pow(r, 1.4)) / 10) * 10;
}

/** Total skill points required to fully max every skill. */
export const PROFILE_SKILLS_TOTAL_RANKS = PROFILE_SKILLS.reduce((s, d) => s + d.maxRank, 0);

// ===== BOSS SIGILS — artifact catalog (see types.ts BossSigilDef) =====
import type { BossSigilDef, ShotgunAmmoDef, CannonAttachmentDef } from './types';

export const BOSS_SIGILS: BossSigilDef[] = [
  {
    id: 'RESOLVE', name: 'RESOLVE', source: 'BASTION', icon: '❖', color: '#FF8A3D',
    tierDesc: [
      '+25% max hull.',
      '+35% max hull.',
      '+50% max hull + 10% damage resistance.',
    ],
  },
  {
    id: 'INTEGRITY', name: 'INTEGRITY', source: 'TRIAD', icon: '◆', color: '#7FD1FF',
    tierDesc: [
      'Absorb a burst of damage; detonate an AoE shock on your dash attack.',
      'Larger absorb + bigger dash detonation.',
      'Max absorb + massive dash detonation that also stuns.',
    ],
  },
  {
    id: 'CONVICTION', name: 'CONVICTION', source: 'UMBRA', icon: '✹', color: '#E8B23A',
    tierDesc: [
      'At ≤25% hull: gain an overshield + all-stat buff for 15s (once per run).',
      'Stronger overshield + buff; triggers twice per run.',
      'Max overshield + buff; triggers three times per run.',
    ],
  },
];

// ===== SHOTGUN BUFF — pick one (all free; values PROPOSED) =====
export const SHOTGUN_AMMO_CATALOG: ShotgunAmmoDef[] = [
  { id: 'BUCK', name: 'BUCKSHOT', desc: 'Wider cone, extra pellets. Built for swarms.', warbondCost: 0 },
  { id: 'SLUG', name: 'SLUG', desc: 'Tight spread, far more reach. A focused long punch.', warbondCost: 0 },
  { id: 'INCENDIARY', name: 'INCENDIARY', desc: 'Every pellet sets targets burning. Slightly lighter hits.', warbondCost: 0 },
];

// ===== CANNON BUFF — pick one (all free; values PROPOSED) =====
export const CANNON_ATTACHMENTS: CannonAttachmentDef[] = [
  { id: 'RATE', name: 'FIRE RATE', desc: '+10% cannon fire rate.', warbondCost: 0 },
  { id: 'VELOCITY', name: 'PROJECTILE SPEED', desc: '+15% shell velocity.', warbondCost: 0 },
  { id: 'DAMAGE', name: 'DAMAGE', desc: '+10% cannon damage.', warbondCost: 0 },
];

/** Cannon tuning tier warbond cost to raise from the current tier. */
export const CANNON_TIER_COST = [0, 60, 100]; // index by current tier-1 (T1→T2 = 60, T2→T3 = 100)
