// =====================================================
// HELLSHOCK - Renderer
// ALL rendering logic. Reads visuals from asset-config.
// Game logic modules NEVER draw directly.
// =====================================================

import { propRadius } from './collision';
import { ENV_THEME, propPalette } from './env-theme';
import {
  PLAYER_VISUAL,
  PLAYER_DASH_VISUAL,
  PLAYER_BLOODLUST_VISUAL,
  PLAYER_TANK,
  PLAYER_TANK_BLACK,
  PLAYER_TANK_BLOODLUST,
  PLAYER_TANK_OVERDRIVE,
  PLAYER_TANK_OVERDRIVE_BLOODLUST,
  FODDER_TANK,
  STINGER_TANK,
  ARTILLERY_TANK,
  ARTILLERY_TANK_CHARGING,
  BRUTE_TANK,
  BRUTE_TANK_CHARGING,
  WRAITH_TANK,
  INFILTRATOR_TANK,
  INFILTRATOR_TANK_TELEGRAPH,
  JENNIFER_TANK,
  JENNIFER_TANK_ENRAGED,
  JENNIFER_TANK_PHASE,
  VANGUARD_TANK,
  STALKER_TANK,
  WEAVER_TANK,
  FIRESTARTER_TANK,
  ARES_TANK,
  DARK_MATTER_TANK,
  VORTEX_TANK,
  IGNI_TANK,
  SASQUATCH_TANK,
  APHID_TANK,
  ENEMY_VISUALS,
  WEAPON_VISUALS,
  ARTILLERY_LASER_VISUAL,
  UI_THEME,
  ARENA_VISUAL,
  ArenaVisual,
  GAME_CONSTANTS,
  TankVisual,
  WALL_VISUALS,
  DIFFICULTY_PROFILES,
  DifficultyProfile,
  WEAPON_MODS,
  SIGIL_DEFS,
  sigilTargetForLevel,
  sigilPenaltyMult,
  sigilBoonMult,
  FORGE_THEME,
  BLUEPRINT_THEME,
  GADGET_CATALOG,
  GADGET_TUNING,
  PIN_DEFS,
  HANGAR,
  JOURNAL_ENTRIES,
  ORDNANCE_CATALOG,
  ORDNANCE_MODIFIERS,
  ORDNANCE_RARITY,
  BITE_DOCTRINES,
  BITE_DOCTRINE_ORDER,
  BiteDoctrineId,
  RIG_IDENTITIES,
  RigIdentity,
  RIG_ORDER,
  RigId,
  BAILEY_NAME_VARIANTS,
  MegaBuff,
  BOSS_SIGILS,
  CANNON_ATTACHMENTS,
  SHOTGUN_AMMO_CATALOG,
  CANNON_TIER_COST,
  PROFILE_SKILLS,
  APEX_SPECS,
  SKIRMISH_TIERS,
  apexSpecCost,
  RigMods,
} from './asset-config';
import { getFavoriteEquipment, isPowerWeaponUnlocked } from './player-profile';
import { operatorProgressFromPlaytime } from './profile-progression';
import { isRigUnlocked, isRigListed, rigRequirementText } from './rig-unlocks';
/** Menu rework: warbond + skill-point payouts are hidden (economy removed from the UI). */
const SHOW_LEGACY_ECON = false as boolean;
import { computeForgeLayout, ForgeLayout, Rect } from './forge-layout';
import {
  computeWizardShell, computeRigCards, computeRigDetail, computeWeaponsLayout, computeArsenalLayout,
  computeSigilLayout, computeDeployLayout, WIZARD_STEPS,
} from './wizard-layout';
import { Pact, RunBoons, computeSpoilsLayout, pactAccent, SPOILS_POOL } from './spoils';
import { computeMobileLayout } from './mobile-layout';
import { ORDNANCE_INFO, GADGET_INFO, ORDNANCE_ALT_HINT, KitInfo } from './ordnance-info';
import { computeMenuLayout, isPortrait, uiScale, computeSidebarLayout, computeRigSelectLayout, RigSelectLayout, RigCardRect, UIRect, computeTopoLayout, computeBackButton, viewportMetrics } from './ui-layout';
import { installFontRemap, preloadGameFont } from './font-remap';
import { SUPPORT_MENU_PLATE, SUPPORT_PLATE_ENABLED, SUPPORT_ACCENT } from './support-config';
import { ApexTier, apexEnvelope, computeApexStampLayout } from './apex-stamps';
import type { StickVisual } from './input-manager';
import {
  Player, Enemy, Bullet, Particle, ScreenShake, WeaponType,
  EnemyType, DamageNumber, KillNotification, Wave,
  DestructibleWall, MaterialType, ScrapPickup, ForgeState, PlayerProfile,
  DifficultyLevel, NodeMapState, NodeType, AiState, Awareness, ClutterProp,
  CampaignDay, PinDef,
  TopographyState, TopoSignal,
  PowerWeaponType, GadgetType,
  OilPuddle, BastionPhase,
  RailSword, BulwarkState,
  VolleyShell, HellforgeState,
  PodRocket, NanoforgeField, TeslaPylon, ArclightState,
  PoisonCloud, TurretShell,
  PackDroneMode, PackDroneState, CritMark, HoloDrone, BehemothMissile, DeathBlossomState,
  ThornRocket, ThornMark,
  sigilTier, HudWeaponInfo,
  REMAPPABLE_ACTIONS, DEFAULT_KEY_BINDINGS, keyDisplayLabel,
  KEY_FRAGMENT_ORDER, KEY_FRAGMENT_META, KeyFragmentId,
} from './types';
import type { FirePatch } from './fire-barrel';
import { WorldTopology, ZoneDef } from './skirmish';
import { QualityLevel, QUALITY_PRESETS, QUALITY_ORDER } from './quality-settings';
import { PlayerExhaust, ObjectDestructionFX } from './juice-fx';

// Live state fed to the sprite player model each frame (treads, glow, damage).
export interface PlayerModelLive {
  treadL: number;  // left track scroll phase (image px)
  treadR: number;  // right track scroll phase (image px)
  feed: number;    // 0..1 hunt intensity (combat -> bloodlust -> wrath)
  maw: number;     // 0..1 jaw open amount (chomp)
  hpRatio: number; // 0..1 hull integrity
}

// Drives the Devourer's Malice Feed visuals (core escalation, jaw lock, damage).
export interface TankFeedState {
  hpRatio: number;    // 0..1 hull integrity -> damage staging
  combat: number;     // 0..1 recent combat intensity -> core spin/bloom
  bloodlust: boolean; // mid escalation tier
  overdrive: boolean; // Wrath tier (white-hot, jaws locked open)
}

// ARENA LIFE — a single floor decal. Positions/params are world-space and stable
// (generated once per arena from a seed); rendered viewport-culled beneath the vignette.
type ArenaDecal = { t: string; x: number; y: number; r: number; a: number; col: string; p: number[]; s?: string };

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  /** Active battleground palette (swapped per-arena for environment variety). */
  public arenaVisual: ArenaVisual = ARENA_VISUAL;
  // HELLFALL — ambient sky-glow intensity (0..1), driven by the engine's storm state.
  public hellfallIntensity: number = 0;
  // THE GRIND — ambient grit-wash intensity (0..1), driven by the engine's rolling-crusher event.
  public grindIntensity: number = 0;
  // JACKAL HUNTER VISION (Q) — when true, every enemy hull is painted with an infra-red
  // heat-signature glow. Set each frame by the engine before the enemy draw loop.
  public jackalHuntActive: boolean = false;
  // ARENA LIFE — per-arena floor decals & landmarks (additive, non-colliding, seed-stable).
  // Gives each battleground a sense of place; built once into a cache, culled each frame.
  private arenaLifeId: string = 'CROSSROADS';
  private arenaLifeCache: { id: string; w: number; h: number; items: ArenaDecal[] } | null = null;
  private time: number = 0;
  private cameraX: number = 0;
  private cameraY: number = 0;
  private shakeOffsetX: number = 0;
  private shakeOffsetY: number = 0;
  // PHASE 18 (Chomp) — cinematic zoom. 1.0 = neutral. Scales world-space draws around screen center.
  private zoom: number = 1;

  // Skirmish Mode — configurable world dimensions. Default to the arena so
  // normal mode is unchanged; startSkirmish hands over the big-world size +
  // topology so the floor can be tinted per zone.
  private worldW: number = GAME_CONSTANTS.ARENA_WIDTH;
  private worldH: number = GAME_CONSTANTS.ARENA_HEIGHT;
  private worldTopology: WorldTopology | null = null;

  // Menu animation state (seeded from time, deterministic)
  private menuEmbers: Array<{x: number; y: number; speed: number; size: number; phase: number}> = [];
  private menuInitialized = false;

  // SWEEP U1 — eased hover progress per button so hover states "snap" smoothly instead of popping.
  private hoverProgress: Record<string, number> = {};
  // U16 — button press "depress" feedback. Tracks live mouse-button state + eased per-button press.
  private mouseDown: boolean = false;
  private pressProgress: Record<string, number> = {};
  private lastTime: number = 0;
  private frameDelta: number = 0;

  // JUICE PASS (2026-09-17) — universal menu UIFX layer + physical toggle switches.
  // drawMenuAmbient() computes its OWN dt via performance.now() because updateTime()
  // is NOT ticked on most menu screens (this.time is frozen there).
  private _uiEmbers: { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; warm: boolean }[] = [];
  private _uiSparks: { x: number; y: number; vx: number; vy: number; life: number; max: number; col: string }[] = [];
  private _uiRings: { x: number; y: number; life: number; max: number; col: string }[] = [];
  private _uiMouseX = -999;
  private _uiMouseY = -999;
  private _uiPrevDown = false;
  private _uiSeeded = false;
  private _uiLastT = 0;
  private switchAnim: Record<string, number> = {};
  // Eased carriage position for the physical difficulty selector (slides between segments).
  private _diffCx = -1;
  private _diffCy = -1;

  // QUALITY — driven from Settings. blurScale multiplies every shadowBlur write
  // (installed once via a property interceptor); afterimageMult trims dash ghosts.
  private quality: QualityLevel = 'HIGH';
  private blurScale = 1;
  private afterimageMult = 1;
  private _blurScalerInstalled = false;
  // PERF SWEEP — bloom is preset-driven (off at LOW, half-res at MED, full preset scale at HIGH).
  private bloomOn: boolean = GAME_CONSTANTS.BLOOM_ENABLED;
  private bloomScale: number = GAME_CONSTANTS.BLOOM_SCALE;
  // PERF SWEEP — hexToRgb memo (called per-frame per-rig/enemy tint; avoids repeated parseInt+template alloc).
  private _rgbCache = new Map<string, string>();
  // PERF SWEEP — cached arena floor/vignette gradients (rebuilt only when key changes).
  private _floorGradKey = '';
  private _floorGrad: CanvasGradient | null = null;
  private _floorRadial: CanvasGradient | null = null;
  private _vignetteKey = '';
  private _vignetteGrad: CanvasGradient | null = null;
  // Arena shading pass — key light + edge shade + centre lift (cached by canvas size).
  private _arenaShadeKey = '';
  private _arenaKeyLightGrad: CanvasGradient | null = null;
  private _arenaShadeGrad: CanvasGradient | null = null;
  private _arenaLiftGrad: CanvasGradient | null = null;
  private _scratchKey = '';
  private _scratches: number[] = [];
  // PERF SWEEP — last font string written by drawDamageNumber (reset each frame in clear()).
  private _dnLastFont = '';

  // PHASE 22 — Selective Bloom: half-res offscreen canvas for additive glow compositing
  private glowCanvas: HTMLCanvasElement;
  private glowCtx: CanvasRenderingContext2D;
  private glowW: number = 0;
  private glowH: number = 0;

  // Menu / shell background art (loaded once, drawn behind the abyss gradient)
  private menuBgImage: HTMLImageElement | null = null;
  private menuBgLoaded = false;

  // Player model sprite (uploaded predator-tank art). Drawn in place of the
  // procedural body once loaded; falls back to drawTank until ready.
  private playerSprite: HTMLImageElement | null = null;
  // Matte-cleaned copy of the sprite (near-transparent fringe zeroed at load).
  // Drawn instead of the raw image so no dark halo/box can ride the alpha edge.
  private playerSpriteClean: HTMLCanvasElement | null = null;
  private playerSpriteLoaded = false;
  private playerSpriteW = 1;
  private playerSpriteH = 1;
  // Live-model layers derived once from the sprite art (see buildPlayerSpriteLayers).
  private playerGlowLayer: HTMLCanvasElement | null = null;      // cyan seams/teeth/eye, bloomed
  private playerSilhouette: HTMLCanvasElement | null = null;     // half-res alpha mask (white)
  private playerDamageLayers: HTMLCanvasElement[] = [];          // battle scarring, stages 1..3
  private playerSparkPts: { x: number; y: number }[] = [];       // image-space hull points for sparks
  private playerLightScratch: HTMLCanvasElement | null = null;   // per-frame world-light composite
  // Player exhaust plume (juice-fx PlayerExhaust) — fed + drawn in drawPlayer,
  // behind the hull. Quality particleMult trims emission on weaker machines.
  private playerExhaust = new PlayerExhaust();
  // Object destruction FX — renderer watches alive→dead on walls/clutter it
  // already draws, so breaking props needs no engine/gameplay change.
  private destructionFx = new ObjectDestructionFX();
  private _seenProps = new Map<string, { cx: number; cy: number; w: number; h: number; kind: string }>();
  private trackProp(key: string, alive: boolean, cx: number, cy: number, w: number, h: number, kind: string) {
    if (alive) { this._seenProps.set(key, { cx, cy, w, h, kind }); return; }
    const prev = this._seenProps.get(key);
    if (prev) {
      this._seenProps.delete(key);
      this.destructionFx.spawn(prev.cx, prev.cy, prev.w, prev.h, prev.kind, QUALITY_PRESETS[this.quality].particleMult);
    }
  }
  // Validated transparent enemy skins. Procedural class details remain the
  // fallback for types whose art has not passed the alpha/halo review yet.
  private enemySprites = new Map<EnemyType, HTMLImageElement>();
  private enemySpriteLoaded = new Set<EnemyType>();
  private _treadPhaseL = 0;
  private _treadPhaseR = 0;
  private _treadLastT = -1;
  private _treadLastAngle = 0;

  constructor(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
    this.canvas = canvas;
    this.ctx = ctx;
    // GAME FONT — every font write renders in the TAKE A BITE face (Teko).
    installFontRemap(ctx);
    preloadGameFont();
    // Create offscreen glow canvas at half resolution
    this.glowCanvas = document.createElement('canvas');
    this.glowCtx = this.glowCanvas.getContext('2d')!;
    this.resizeGlowCanvas();
    // Load the menu background art (non-blocking; falls back to procedural abyss until ready)
    if (typeof window !== 'undefined') {
      const img = new Image();
      img.onload = () => { this.menuBgLoaded = true; };
      img.src = 'menu-background-malice.png';
      this.menuBgImage = img;

      // Player model sprite. The clean derivative removes only near-transparent
      // matte/fringe pixels from the supplied art; keeping the source untouched
      // prevents dark halos when the model is rotated and scaled on the canvas.
      const psprite = new Image();
      psprite.onload = () => {
        this.playerSpriteLoaded = true;
        this.playerSpriteW = psprite.naturalWidth || 1;
        this.playerSpriteH = psprite.naturalHeight || 1;
        try { this.buildPlayerSpriteLayers(psprite); } catch (err) { console.error('[renderer] player model layers failed', err); }
      };
      psprite.src = 'player-model-malice-clean.png';
      this.playerSprite = psprite;

      const enemySpritePaths: Partial<Record<EnemyType, string>> = {
        [EnemyType.FODDER]: 'enemies/fodder.png',
        [EnemyType.STINGER]: 'enemies/stinger.png',
        [EnemyType.ARTILLERY]: 'enemies/artillery.png',
        [EnemyType.WRAITH]: 'enemies/wraith.png',
      };
      for (const [typeKey, path] of Object.entries(enemySpritePaths)) {
        const type = typeKey as EnemyType;
        const sprite = new Image();
        sprite.onload = () => this.enemySpriteLoaded.add(type);
        sprite.src = path!;
        this.enemySprites.set(type, sprite);
      }
    }
  }

  // ===== QUALITY CONTROL =====
  // Applies a quality tier. Installs (once) a shadowBlur interceptor on the live
  // context so every glow write is scaled by the active preset's blurScale — a
  // single choke point that turns all glow blur off at LOW for a big FPS win.
  setQuality(q: QualityLevel) {
    const preset = QUALITY_PRESETS[q];
    if (!preset) return;
    this.quality = q;
    this.blurScale = preset.blurScale;
    this.afterimageMult = preset.afterimageMult;
    // PERF SWEEP — bloom buffer follows the preset (LOW: off; MED: 0.35; HIGH: 0.5).
    this.bloomOn = GAME_CONSTANTS.BLOOM_ENABLED && preset.bloomEnabled;
    this.bloomScale = preset.bloomScale;
    this.resizeGlowCanvas();
    // PERF SWEEP — cheaper image resampling at LOW (sprites/glow upscale).
    if ('imageSmoothingQuality' in this.ctx) {
      const isq: ImageSmoothingQuality = q === 'LOW' ? 'low' : 'high';
      this.ctx.imageSmoothingQuality = isq;
      this.glowCtx.imageSmoothingQuality = isq;
    }
    this.installBlurScaler();
  }

  /** PERF SWEEP — engine reads this to skip the whole glow pass when bloom is off. */
  isBloomOn(): boolean { return this.bloomOn; }

  getQuality(): QualityLevel { return this.quality; }

  private installBlurScaler() {
    if (this._blurScalerInstalled) return;
    const proto = Object.getPrototypeOf(this.ctx);
    const desc = proto && Object.getOwnPropertyDescriptor(proto, 'shadowBlur');
    if (!desc || !desc.get || !desc.set) return;
    const nativeGet = desc.get;
    const nativeSet = desc.set;
    const self = this;
    try {
      Object.defineProperty(this.ctx, 'shadowBlur', {
        configurable: true,
        get(this: CanvasRenderingContext2D) { return nativeGet.call(this); },
        set(this: CanvasRenderingContext2D, v: number) { nativeSet.call(this, v * self.blurScale); },
      });
      this._blurScalerInstalled = true;
    } catch {
      /* interceptor unsupported — fall back to full blur */
    }
  }

  // ===== PLAYER SPRITE TUNING (easily adjustable) =====
  // TANK EAT TANK: the MAW (glowing teeth) is the tank's FRONT — it eats enemies
  // face-first. In the art the teeth point straight DOWN (+90 deg) and the cannon
  // points UP in image space. Rotate by -PI/2 so the TEETH lead along the game's
  // +X axis (player.angle = 0). Adjust to rotate the sprite clockwise on screen.
  private static readonly PLAYER_SPRITE_ANGLE_OFFSET = -Math.PI / 2; // teeth forward
  // On-screen size: the sprite's LONGER dimension is drawn at radius * this.
  private static readonly PLAYER_SPRITE_SCALE = 4.6;
  // Pivot: fraction of the image where the turret core sits, so rotation spins
  // around the body core rather than the raw image center.
  private static readonly PLAYER_SPRITE_PIVOT_X = 0.5;
  private static readonly PLAYER_SPRITE_PIVOT_Y = 0.43;

  /**
   * Draws the uploaded player model sprite centered on the body core at (sx,sy),
   * rotated to face `angle`. Layers a white hit-flash and optional bloodlust /
   * overdrive red glow on top. Returns false if the sprite is not yet loaded so
   * callers can fall back to the procedural drawTank.
   */
  private drawPlayerSprite(
    sx: number,
    sy: number,
    angle: number,
    radius: number,
    opts: { flash?: number; recoilX?: number; recoilY?: number; alpha?: number; bloodlust?: boolean; overdrive?: boolean; lean?: number; stretch?: number; live?: PlayerModelLive } = {}
  ): boolean {
    if (!this.playerSpriteLoaded || !this.playerSprite) return false;
    const c = this.ctx;
    const iw = this.playerSpriteW;
    const ih = this.playerSpriteH;
    const longSide = Math.max(iw, ih);
    const scale = (radius * Renderer.PLAYER_SPRITE_SCALE) / longSide;
    const dw = iw * scale;
    const dh = ih * scale;
    // Offset so the core-pivot sits at the origin after rotation.
    const pivotX = dw * Renderer.PLAYER_SPRITE_PIVOT_X;
    const pivotY = dh * Renderer.PLAYER_SPRITE_PIVOT_Y;

    c.save();
    c.translate(sx + (opts.recoilX ?? 0), sy + (opts.recoilY ?? 0));
    c.rotate(angle + Renderer.PLAYER_SPRITE_ANGLE_OFFSET);
    // Movement feel: stretch along the travel line + bank into lateral drift.
    // Local +x is forward after the angle offset, so scale x to stretch and
    // shear y->x to lean. Subtle by design — sells weight without wobble.
    const _lean = opts.lean ?? 0;
    const _st = opts.stretch ?? 0;
    if (_lean !== 0 || _st > 0.001) {
      c.transform(1 + 0.12 * _st, 0, _lean * 0.16, 1 - 0.06 * _st, 0, 0);
    }
    if (opts.alpha !== undefined) c.globalAlpha = c.globalAlpha * opts.alpha;

    // Bloodlust / overdrive aura under the sprite (keeps the red identity even
    // though the base art glows green).
    if (opts.bloodlust || opts.overdrive) {
      const pulse = 0.5 + Math.sin(this.time * 9) * 0.3;
      const auraR = longSide * scale * 0.42;
      const grad = c.createRadialGradient(0, 0, auraR * 0.3, 0, 0, auraR);
      const a = (opts.overdrive ? 0.5 : 0.32) * pulse;
      grad.addColorStop(0, `rgba(255, 60, 30, ${a})`);
      grad.addColorStop(1, 'rgba(255, 40, 0, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(0, 0, auraR, 0, Math.PI * 2);
      c.fill();
    }

    // Clean-model guarantee: never let leaked canvas state paint a box/halo
    // around the sprite. A leftover shadowBlur renders the (near-rectangular)
    // hull silhouette as a dark square; a leftover filter/composite can do
    // the same. Reset all of it — the PNG alpha edge is the only outer edge.
    c.shadowBlur = 0;
    c.shadowColor = 'rgba(0,0,0,0)';
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 0;
    c.filter = 'none';
    c.globalCompositeOperation = 'source-over';
    c.drawImage(this.playerSpriteClean ?? this.playerSprite, -pivotX, -pivotY, dw, dh);

    if (opts.live) this.drawPlayerModelLive(c, opts.live, angle, scale, pivotX, pivotY, dw, dh);

    // White hit-flash overlay — redraw the sprite as a white silhouette (the
    // filter keeps the art's alpha, so only the model lights up, not the box).
    const flash = opts.flash ?? 0;
    const flashing = flash > 0 && Math.floor(this.time * 30) % 2 === 0;
    if (flashing) {
      const prevAlpha = c.globalAlpha;
      c.globalAlpha = prevAlpha * 0.85;
      c.filter = 'brightness(0) invert(1)';
      c.drawImage(this.playerSpriteClean ?? this.playerSprite, -pivotX, -pivotY, dw, dh);
      c.filter = 'none';
      c.globalAlpha = prevAlpha;
    }
    c.restore();
    return true;
  }

  // ---- PLAYER MODEL: live layers --------------------------------------------
  // Image-space geometry of the active player-model-malice-clean.png
  // (580×964, teeth at +y). NOTE: these must match the actual sprite size —
  // the previous 973×1617 values put the right tread slice entirely outside
  // the image and painted an offset hull chunk over the left tread.
  private static readonly PM_TREADS = [{ x0: 8, x1: 60 }, { x0: 436, x1: 488 }]; // outer track runs (hull-free)
  private static readonly PM_TREAD_Y0 = 200;
  private static readonly PM_TREAD_H = 725;
  private static readonly PM_TREAD_PITCH = 32; // measured link pitch

  /** Derive glow / silhouette / battle-damage layers from the sprite once on load. */
  private buildPlayerSpriteLayers(img: HTMLImageElement) {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return;
    const mk = (w: number, h: number) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
    const src = mk(iw, ih);
    const sctx = src.getContext('2d', { willReadFrequently: true });
    if (!sctx) return;
    sctx.drawImage(img, 0, 0);
    const data = sctx.getImageData(0, 0, iw, ih);
    const px = data.data;

    // Matte cleanup: zero near-transparent fringe pixels (the dark matte that
    // shows as a halo/box when the sprite is rotated/scaled over the floor).
    // Only swap in the cleaned copy if fringe was actually present, so a
    // clean asset keeps drawing the original image untouched.
    let fringe = 0;
    for (let i = 3; i < px.length; i += 4) {
      if (px[i] > 0 && px[i] <= 16) { px[i] = 0; fringe++; }
    }
    if (fringe > 0) {
      sctx.putImageData(data, 0, 0);
      this.playerSpriteClean = src;
    }

    // Glow mask: only the cyan seams / teeth / eye.
    const mask = sctx.createImageData(iw, ih);
    const mp = mask.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
      if (a > 80 && b > 130 && g > 120 && b - r > 50) {
        mp[i] = r; mp[i + 1] = g; mp[i + 2] = b;
        mp[i + 3] = Math.min(255, a * Math.min(1, (b - r) / 120));
      }
    }
    const maskCv = mk(iw, ih);
    maskCv.getContext('2d')!.putImageData(mask, 0, 0);
    const glow = mk(iw, ih);
    const gctx = glow.getContext('2d')!;
    gctx.filter = 'blur(10px)';
    gctx.drawImage(maskCv, 0, 0);
    gctx.drawImage(maskCv, 0, 0);
    gctx.filter = 'none';
    gctx.drawImage(maskCv, 0, 0);
    this.playerGlowLayer = glow;

    // Half-res silhouette.
    const w2 = Math.ceil(iw / 2), h2 = Math.ceil(ih / 2);
    const sil = mk(w2, h2);
    const silCtx = sil.getContext('2d')!;
    silCtx.drawImage(img, 0, 0, w2, h2);
    silCtx.globalCompositeOperation = 'source-in';
    silCtx.fillStyle = '#FFFFFF';
    silCtx.fillRect(0, 0, w2, h2);
    this.playerSilhouette = sil;
    this.playerLightScratch = mk(w2, h2);

    // Battle damage stages — same seed each stage so scars accumulate.
    this.playerDamageLayers = [];
    const counts = [{ scorch: 3, crack: 3, hot: 0 }, { scorch: 6, crack: 6, hot: 2 }, { scorch: 10, crack: 10, hot: 5 }];
    for (const cnt of counts) {
      let seed = 1337;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const layer = mk(w2, h2);
      const l = layer.getContext('2d')!;
      const hx = () => 40 + rnd() * (w2 - 80);
      const hy = () => 100 + rnd() * (h2 - 140);
      for (let i = 0; i < 10; i++) {
        const x = hx(), y = hy(), r = 10 + rnd() * 20;
        if (i >= cnt.scorch) continue;
        const sg = l.createRadialGradient(x, y, 0, x, y, r);
        sg.addColorStop(0, 'rgba(8,6,5,0.62)');
        sg.addColorStop(0.6, 'rgba(20,14,10,0.3)');
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        l.fillStyle = sg;
        l.beginPath(); l.arc(x, y, r, 0, Math.PI * 2); l.fill();
      }
      for (let i = 0; i < 10; i++) {
        const pts: [number, number][] = [];
        let x = hx(), y = hy(), a = rnd() * Math.PI * 2;
        const segs = 3 + Math.floor(rnd() * 3);
        for (let k = 0; k <= segs; k++) {
          pts.push([x, y]);
          a += (rnd() - 0.5) * 1.3;
          const len = 6 + rnd() * 9;
          x += Math.cos(a) * len; y += Math.sin(a) * len;
        }
        if (i >= cnt.crack) continue;
        const hot = i < cnt.hot;
        const stroke = (style: string, w: number, ox: number, oy: number) => {
          l.strokeStyle = style; l.lineWidth = w;
          l.beginPath();
          pts.forEach(([px2, py2], k) => (k ? l.lineTo(px2 + ox, py2 + oy) : l.moveTo(px2 + ox, py2 + oy)));
          l.stroke();
        };
        stroke('rgba(255,255,255,0.14)', 1, 0.8, 0.8);
        stroke('rgba(0,0,0,0.75)', 1.4, 0, 0);
        if (hot) stroke('rgba(255,120,40,0.55)', 0.8, 0, 0);
      }
      l.globalCompositeOperation = 'destination-in';
      l.drawImage(sil, 0, 0);
      this.playerDamageLayers.push(layer);
    }

    // Spark emitters: opaque hull points (image space).
    this.playerSparkPts = [];
    let seed = 4242;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let tries = 0; tries < 200 && this.playerSparkPts.length < 8; tries++) {
      const x = Math.floor(130 + rnd() * 240), y = Math.floor(260 + rnd() * 600);
      if (x < iw && y < ih && px[(y * iw + x) * 4 + 3] > 200) this.playerSparkPts.push({ x, y });
    }
  }

  /**
   * Living layers over the sprite (context is already in sprite-local space):
   * scrolling tracks, world-fixed key light, battle scarring, reactive seam
   * glow and damage sparks. Paint-only — no hit-box or gameplay effect.
   */
  private drawPlayerModelLive(
    c: CanvasRenderingContext2D, live: PlayerModelLive, angle: number,
    scale: number, pivotX: number, pivotY: number, dw: number, dh: number,
  ) {
    const img = this.playerSpriteClean ?? this.playerSprite;
    if (!img) return;
    // Same clean-model guarantee as drawPlayerSprite for the live layers.
    c.shadowBlur = 0;
    c.shadowColor = 'rgba(0,0,0,0)';
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 0;
    const lx = (ix: number) => -pivotX + ix * scale;
    const ly = (iy: number) => -pivotY + iy * scale;
    const baseAlpha = c.globalAlpha;

    // 1. Tracks roll with ground speed (differential when turning).
    const P = Renderer.PM_TREAD_PITCH, Y0 = Renderer.PM_TREAD_Y0, H = Renderer.PM_TREAD_H;
    Renderer.PM_TREADS.forEach((t, i) => {
      const ph = i === 0 ? live.treadL : live.treadR;
      const p = ((ph % P) + P) % P;
      if (p < 0.01) return;
      const w = t.x1 - t.x0;
      c.save();
      c.beginPath();
      c.rect(lx(t.x0), ly(Y0), w * scale, H * scale);
      c.clip();
      c.drawImage(img, t.x0, Y0 - p, w, H, lx(t.x0), ly(Y0), w * scale, H * scale);
      c.restore();
    });

    // 2. World-fixed key light (upper-left) so the model shades as it turns.
    const sil = this.playerSilhouette, scratch = this.playerLightScratch;
    if (sil && scratch) {
      const s = scratch.getContext('2d');
      if (s) {
        const w2 = scratch.width, h2 = scratch.height;
        s.globalCompositeOperation = 'source-over';
        s.clearRect(0, 0, w2, h2);
        s.drawImage(sil, 0, 0);
        s.globalCompositeOperation = 'source-in';
        const rot = -(angle + Renderer.PLAYER_SPRITE_ANGLE_OFFSET);
        const wx = -0.55, wy = -0.83; // light comes from screen up-left
        const dx = wx * Math.cos(rot) - wy * Math.sin(rot);
        const dy = wx * Math.sin(rot) + wy * Math.cos(rot);
        const R = Math.hypot(w2, h2) * 0.36;
        const cx = w2 / 2, cy = h2 / 2;
        const lg = s.createLinearGradient(cx + dx * R, cy + dy * R, cx - dx * R, cy - dy * R);
        lg.addColorStop(0, 'rgba(255,244,228,0.22)');
        lg.addColorStop(0.45, 'rgba(255,255,255,0)');
        lg.addColorStop(0.6, 'rgba(0,0,0,0)');
        lg.addColorStop(1, 'rgba(0,0,0,0.34)');
        s.fillStyle = lg;
        s.fillRect(0, 0, w2, h2);
        c.drawImage(scratch, -pivotX, -pivotY, dw, dh);
      }
    }

    // 3. Battle scarring by hull integrity.
    const hp = live.hpRatio;
    const stage = hp > 0.66 ? 0 : hp > 0.33 ? 1 : hp > 0.15 ? 2 : 3;
    if (stage > 0 && this.playerDamageLayers[stage - 1]) {
      c.globalAlpha = baseAlpha * 0.9;
      c.drawImage(this.playerDamageLayers[stage - 1], -pivotX, -pivotY, dw, dh);
      c.globalAlpha = baseAlpha;
    }

    // 4. Reactive seam glow — breathes faster and hotter as the hunt escalates,
    // flares when the jaws open, browns out when the hull is nearly gone.
    if (this.playerGlowLayer) {
      const feed = Math.max(0, Math.min(1, live.feed));
      let g = 0.2 + feed * 0.5 + Math.max(0, Math.min(1, live.maw)) * 0.35
        + Math.sin(this.time * (3 + feed * 6)) * (0.08 + feed * 0.06);
      if (stage >= 3) {
        const flick = Math.sin(this.time * 27) + Math.sin(this.time * 13.3);
        g *= flick < -1.3 ? 0.15 : 0.8;
      }
      g = Math.max(0, Math.min(1, g));
      if (g > 0.01) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.globalAlpha = baseAlpha * g;
        c.drawImage(this.playerGlowLayer, -pivotX, -pivotY, dw, dh);
        c.restore();
      }
    }

    // 5. Damage sparks from the hull seams.
    if (stage >= 2 && this.playerSparkPts.length) {
      const n = stage >= 3 ? this.playerSparkPts.length : 3;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const sp = this.playerSparkPts[i];
        const ph = Math.sin(this.time * (5.3 + i * 1.7) + i * 2.1);
        if (ph < 0.82) continue;
        const k = (ph - 0.82) / 0.18;
        const ox = lx(sp.x), oy = ly(sp.y);
        c.globalAlpha = baseAlpha * k;
        c.strokeStyle = i % 2 ? '#FFD27A' : '#FFFFFF';
        c.lineWidth = 1;
        for (let j = 0; j < 3; j++) {
          const a = i * 1.9 + j * 2.1 + this.time * 3;
          const len = 3 + k * 5;
          c.beginPath();
          c.moveTo(ox, oy);
          c.lineTo(ox + Math.cos(a) * len, oy + Math.sin(a) * len);
          c.stroke();
        }
      }
      c.restore();
    }
    c.globalAlpha = baseAlpha;
  }

  /**
   * Shared shell backdrop used by every menu/codex screen so the whole UI feels
   * cohesive. Draws the cinematic background art (cover-fit) under a deep abyss
   * wash + drifting grid + vignette so overlaid text stays readable.
   */
  // ========================================================================
  // SIDEBAR NAV SYSTEM (Phase 40 — HTML reference menu overhaul)
  // Left "tread" sidebar + right "breech" content panel.
  // Layout constants shared with game-engine hit-testing.
  // ========================================================================

  /** Sidebar width — shared constant. */
  private sidebarW() { return Math.min(280, this.canvas.width * 0.22); }

  /** Draw full-height dark backdrop. Content area carries a faint topographic
   *  survey field so the menu shells share the DEPLOY/HANGAR design language. */
  private drawShellBackdrop(_dimCenter: number = 0.62) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const sw = this.sidebarW();
    // Sidebar strip stays flat near-black; content area gets the topo field.
    c.fillStyle = '#050706';
    c.fillRect(0, 0, sw, h);
    this.drawTopoBackdrop(sw, 0, w - sw, h, 0.6);
  }

  /** Draw left sidebar tread with navigation buttons. activeTab = highlighted tab name. */
  drawSidebar(hoverIndex: number, activeTab: string, selectedDifficulty: string = 'NORMAL') {
    const c = this.ctx;
    const t = UI_THEME;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const L = computeSidebarLayout(w, h);
    const sw = L.sw;

    // Sidebar background — near-black tread with a faint cold-green tint so it
    // reads as part of the topographic survey field.
    const sbGrad = c.createLinearGradient(0, 0, sw, 0);
    sbGrad.addColorStop(0, '#050706');
    sbGrad.addColorStop(0.5, '#0b120e');
    sbGrad.addColorStop(1, '#050706');
    c.fillStyle = sbGrad;
    c.fillRect(0, 0, sw, h);

    // Right border + rivet strip — green edge glow
    c.fillStyle = 'rgba(57,255,138,0.22)';
    c.fillRect(sw - 3, 0, 3, h);
    // Rivets
    for (let ry = 20; ry < h - 20; ry += 24) {
      c.fillStyle = 'rgba(57,255,138,0.25)';
      c.fillRect(sw - 6, ry, 8, 4);
      c.fillStyle = 'rgba(6,20,12,0.8)';
      c.fillRect(sw - 5, ry + 1, 6, 2);
    }

    // HELLSHOCK branding at top of sidebar
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `bold ${Math.round(L.brandPx)}px ${t.titleFont}`;
    (c as any).letterSpacing = `${Math.max(1, Math.round(L.brandPx * 0.14))}px`;
    c.fillStyle = '#FF3333';
    c.fillText('HELL', sw / 2 - 2, L.brandY1);
    c.fillStyle = '#FF4500';
    c.fillText('SHOCK', sw / 2 + 2, L.brandY2);
    (c as any).letterSpacing = '0px';
    // Separator line
    c.fillStyle = 'rgba(57,255,138,0.18)';
    c.fillRect(20, L.sepY, sw - 40, 1);
    c.fillStyle = 'rgba(57,255,138,0.32)';
    c.fillRect(20, L.sepY + 1, sw - 40, 1);

    // Navigation tabs — DECK (home) / DEPLOY (fast drop) / SYSTEMS. Labels
    // mirror each screen's own heading for a 1:1 mental map.
    const tabs = L.tabs;
    const btnX = 16;
    const btnW = sw - 32;

    for (let i = 0; i < tabs.length; i++) {
      const tab = tabs[i];
      const by = tab.y;
      const btnH = tab.h;
      const isActive = activeTab === tab.id;
      const isHovered = hoverIndex === tab.idx;

      // Angled clip (right side cut) via trapezoid path
      c.beginPath();
      c.moveTo(btnX, by);
      c.lineTo(btnX + btnW, by);
      c.lineTo(btnX + btnW - 12, by + btnH);
      c.lineTo(btnX, by + btnH);
      c.closePath();

      // Fill — active/hover warm to amber (action), idle sits on the green field.
      // Active tab gets a stronger wash so the current screen is unmistakable.
      if (isActive) {
        c.fillStyle = 'rgba(255,183,3,0.22)';
      } else if (isHovered) {
        c.fillStyle = 'rgba(57,255,138,0.09)';
      } else {
        c.fillStyle = 'rgba(57,255,138,0.03)';
      }
      c.fill();

      // Border
      c.strokeStyle = isActive ? '#FFB703' : isHovered ? '#FFB703' : 'rgba(57,255,138,0.22)';
      c.lineWidth = isActive ? 2 : 1;
      c.stroke();

      // Active indicator bar (left edge) — thicker + softly glowing so the eye
      // locks onto the selected tab at a glance.
      if (isActive) {
        c.save();
        c.shadowColor = '#FFB703';
        c.shadowBlur = 8;
        c.fillStyle = '#FFB703';
        c.fillRect(btnX, by + 4, 4, btnH - 8);
        // JUICE — energy node travelling down the active indicator bar.
        const barTop = by + 4, barH = btnH - 8;
        const ny = barTop + ((performance.now() / 900) % 1) * barH;
        c.shadowBlur = 12;
        c.fillStyle = '#FFF3C0';
        c.fillRect(btnX - 1, ny - 3, 6, 6);
        c.restore();
      }

      // Hover arrow
      if (isHovered && !isActive) {
        c.fillStyle = '#FFB703';
        c.font = `10px ${t.fontFamily}`;
        c.textAlign = 'left';
        c.fillText('▶', btnX + 10, by + btnH / 2 + 4);
      }

      // JUICE PASS — diagonal amber glint sweeping across the hovered tab.
      // Uses performance.now() so it animates even where this.time is frozen.
      if (isHovered && !isActive) {
        const gt = (performance.now() / 700) % 1;
        c.save();
        c.beginPath();
        c.moveTo(btnX, by);
        c.lineTo(btnX + btnW, by);
        c.lineTo(btnX + btnW - 12, by + btnH);
        c.lineTo(btnX, by + btnH);
        c.closePath();
        c.clip();
        const gx = btnX + gt * (btnW + 60) - 30;
        const grad = c.createLinearGradient(gx - 30, 0, gx + 30, 0);
        grad.addColorStop(0, 'rgba(255,183,3,0)');
        grad.addColorStop(0.5, 'rgba(255,183,3,0.18)');
        grad.addColorStop(1, 'rgba(255,183,3,0)');
        c.fillStyle = grad;
        c.fillRect(btnX, by, btnW, btnH);
        c.restore();
      }

      // Label — idle sits brighter on the green field for readability; active
      // gets a faint glow to reinforce the selected state.
      c.textAlign = 'left';
      c.font = `bold ${isActive ? 16 : 14}px ${t.titleFont}`;
      (c as any).letterSpacing = '3px';
      if (isActive) { c.save(); c.shadowColor = 'rgba(255,183,3,0.55)'; c.shadowBlur = 6; }
      c.fillStyle = isActive ? '#FFE8A8' : isHovered ? '#FFB703' : 'rgba(57,255,138,0.82)';
      c.fillText(tab.label, btnX + (isHovered && !isActive ? 26 : 16), by + btnH / 2 + 5);
      if (isActive) c.restore();
      (c as any).letterSpacing = '0px';

      // Number — brighter on the active tab, dim elsewhere.
      c.textAlign = 'right';
      c.font = `10px ${t.fontFamily}`;
      c.fillStyle = isActive ? 'rgba(255,232,168,0.5)' : 'rgba(255,255,255,0.22)';
      c.fillText(tab.num, btnX + btnW - 20, by + btnH / 2 + 4);
      c.textAlign = 'center';
    }

    // Difficulty selector at bottom of sidebar
    c.textAlign = 'center';
    c.font = `9px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.fillText('DIFFICULTY', sw / 2, L.diffLabelY);
    // JUICE PASS — physical difficulty selector: segment shells, a sliding carriage
    // that eases to the selected segment, then labels on top. Hitboxes untouched.
    const diffColorOf = (k: string) => (k === 'NORMAL' ? '#FFAA00' : k === 'HARD' ? '#FF4500' : '#FF3333');
    for (const d of L.diff) {
      const isDiffHover = hoverIndex === d.index;
      c.fillStyle = isDiffHover ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.3)';
      c.fillRect(d.x, d.y, d.w, d.h);
      c.strokeStyle = 'rgba(255,255,255,0.12)';
      c.lineWidth = 1;
      c.strokeRect(d.x, d.y, d.w, d.h);
    }
    const selIdx = L.diff.findIndex(d => d.key === selectedDifficulty);
    const sel = L.diff[selIdx >= 0 ? selIdx : 0];
    const selColor = diffColorOf(sel.key);
    if (this._diffCx < 0) { this._diffCx = sel.x; this._diffCy = sel.y; }
    const dstep = Math.min(1, this.frameDelta * 14 || 0.25);
    this._diffCx += (sel.x - this._diffCx) * dstep;
    this._diffCy += (sel.y - this._diffCy) * dstep;
    c.save();
    c.shadowColor = selColor;
    c.shadowBlur = 10;
    c.fillStyle = 'rgba(255,69,0,0.18)';
    this.roundRect(c, this._diffCx, this._diffCy, sel.w, sel.h, 4);
    c.fill();
    c.restore();
    c.strokeStyle = selColor;
    c.lineWidth = 2;
    this.roundRect(c, this._diffCx, this._diffCy, sel.w, sel.h, 4);
    c.stroke();
    for (const d of L.diff) {
      const isSelected = selectedDifficulty === d.key;
      const isDiffHover = hoverIndex === d.index;
      c.font = `bold 10px ${t.fontFamily}`;
      c.fillStyle = isSelected ? diffColorOf(d.key) : isDiffHover ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.3)';
      c.fillText(d.key, d.x + d.w / 2, d.y + d.h / 2 + 4);
    }

    // Status bar at very bottom of sidebar
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.fillRect(0, h - 36, sw, 36);
    c.fillStyle = '#3a3a3a';
    c.fillRect(0, h - 36, sw, 1);
    // Status dot — JUICE: live breathing pulse (performance.now, frozen-time-safe)
    const sPulse = 0.55 + 0.45 * Math.sin(performance.now() / 380);
    c.save();
    c.shadowColor = '#39ff8a';
    c.shadowBlur = 6 * sPulse;
    c.fillStyle = `rgba(57,255,138,${(0.5 + 0.5 * sPulse).toFixed(3)})`;
    c.beginPath();
    c.arc(20, h - 18, 3 + sPulse * 0.8, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.textAlign = 'left';
    c.font = `9px ${t.fontFamily}`;
    c.fillStyle = 'rgba(57,255,138,0.4)';
    c.fillText('SYSTEMS ONLINE', 30, h - 14);
    c.textAlign = 'center';
  }

  /** Draw HUD corner brackets in the content area. */
  private drawHudCorners() {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const sw = this.sidebarW();
    const cornerSize = 40;
    const margin = 16;
    c.strokeStyle = 'rgba(57,255,138,0.15)';
    c.lineWidth = 2;
    // Top-left
    c.beginPath(); c.moveTo(sw + margin, margin + cornerSize); c.lineTo(sw + margin, margin); c.lineTo(sw + margin + cornerSize, margin); c.stroke();
    // Top-right
    c.beginPath(); c.moveTo(w - margin - cornerSize, margin); c.lineTo(w - margin, margin); c.lineTo(w - margin, margin + cornerSize); c.stroke();
    // Bottom-left
    c.beginPath(); c.moveTo(sw + margin, h - margin - cornerSize); c.lineTo(sw + margin, h - margin); c.lineTo(sw + margin + cornerSize, h - margin); c.stroke();
    // Bottom-right
    c.beginPath(); c.moveTo(w - margin - cornerSize, h - margin); c.lineTo(w - margin, h - margin); c.lineTo(w - margin, h - margin - cornerSize); c.stroke();
  }

  /** Draw status bar across bottom of content area. */
  private drawStatusBar() {
    const c = this.ctx;
    const t = UI_THEME;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const sw = this.sidebarW();
    const barH = 32;
    c.fillStyle = 'rgba(0,0,0,0.7)';
    c.fillRect(sw, h - barH, w - sw, barH);
    c.fillStyle = '#2a2a2a';
    c.fillRect(sw, h - barH, w - sw, 1);
    // Status items
    c.textAlign = 'left';
    c.font = `9px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.25)';
    const items = ['AGGRESSION ENGINE', 'DEVOUR · HUNT · SURVIVE', 'EAT. HUNT. SURVIVE.'];
    let ix = sw + 24;
    for (const item of items) {
      c.fillText(item, ix, h - 12);
      ix += c.measureText(item).width + 30;
    }
    c.textAlign = 'center';
  }



  /** Shared screen heading for shell sub-screens — positioned in content area (right of sidebar). */
  private drawShellHeading(title: string, subtitle: string) {
    const c = this.ctx;
    const w = this.canvas.width;
    const t = UI_THEME;
    const sw = this.sidebarW();
    const cx = sw + (w - sw) / 2;
    const titleY = 60;
    c.textAlign = 'center';
    // Title
    c.font = `bold 36px ${t.titleFont}`;
    (c as any).letterSpacing = '6px';
    c.fillStyle = '#39ff8a';
    c.fillText(title, cx, titleY);
    (c as any).letterSpacing = '0px';
    // Underline accent
    const tw = c.measureText(title).width;
    c.fillStyle = '#FFB703';
    c.fillRect(cx - tw / 2, titleY + 6, Math.min(tw, 100), 3);
    if (subtitle) {
      c.font = `9px ${t.fontFamily}`;
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.fillText(subtitle, cx, titleY + 24);
    }
  }

  /** PHASE 22 — Resize the glow buffer to match the main canvas (at BLOOM_SCALE). */
  resizeGlowCanvas() {
    const scale = this.bloomScale;
    const gw = Math.max(1, Math.floor(this.canvas.width * scale));
    const gh = Math.max(1, Math.floor(this.canvas.height * scale));
    if (gw === this.glowW && gh === this.glowH) return; // PERF: avoid needless buffer realloc
    this.glowW = gw;
    this.glowH = gh;
    this.glowCanvas.width = gw;
    this.glowCanvas.height = gh;
  }

  setCamera(x: number, y: number) {
    this.cameraX = x;
    this.cameraY = y;
  }

  // PHASE 18 (Chomp) — set the cinematic zoom factor (engine lerps this during executions).
  setZoom(z: number) {
    this.zoom = Math.max(0.15, Math.min(3, z));
  }

  getZoom(): number {
    return this.zoom;
  }

  /** Set the playable world size. Pass a WorldTopology in Skirmish Mode to
   *  enable per-zone floor tinting; pass null to revert to the plain arena. */
  setWorldSize(w: number, h: number, topology: WorldTopology | null = null) {
    this.worldW = w;
    this.worldH = h;
    this.worldTopology = topology;
  }

  setShake(shake: ScreenShake, dropY: number = 0, kickX: number = 0, kickY: number = 0) {
    // SLICE L1.7 — dropY = devour camera drop (scene sinks, springs back).
    // Session 71 — kickX/kickY = directional gore kick (GORE_FX), springs back in GoreFX.
    const drop = Math.round(dropY);
    const kx = Math.round(kickX);
    const ky = Math.round(kickY);
    if (shake.timer > 0) {
      // FEEL SWEEP — integer shake offsets: a whole-pixel scene shift reads as a punchy
      // camera jolt; sub-pixel offsets just make every edge shimmer/resample.
      this.shakeOffsetX = Math.round((Math.random() - 0.5) * shake.intensity * 2) + kx;
      this.shakeOffsetY = Math.round((Math.random() - 0.5) * shake.intensity * 2) + drop + ky;
    } else {
      this.shakeOffsetX = kx;
      this.shakeOffsetY = drop + ky;
    }
  }

  // SLICE L1 — narrow access for the pooled juice layer (juice-fx.ts JuiceView).
  juiceCtx(): CanvasRenderingContext2D { return this.ctx; }
  juiceZoom(): number { return this.zoom; }
  juiceToScreen(wx: number, wy: number): [number, number] { return this.worldToScreen(wx, wy); }

  updateTime(t: number) {
    this.frameDelta = Math.max(0, Math.min(0.1, t - this.lastTime)); // clamp to avoid easing jumps
    this.lastTime = t;
    this.time = t;
  }

  // SWEEP U1 — smooth hover snap: eases a 0..1 value toward the hover target each frame.
  private easeHover(key: string, active: boolean): number {
    const cur = this.hoverProgress[key] ?? 0;
    const target = active ? 1 : 0;
    const rate = 14; // higher = snappier
    const next = cur + (target - cur) * Math.min(1, this.frameDelta * rate);
    this.hoverProgress[key] = Math.abs(next - target) < 0.012 ? target : next;
    return this.hoverProgress[key];
  }

  // U16 — live mouse-down state, pushed from the engine each frame.
  setMousePressed(down: boolean, x?: number, y?: number) {
    this.mouseDown = down;
    if (x !== undefined) this._uiMouseX = x;
    if (y !== undefined) this._uiMouseY = y;
  }

  // U16 — eased 0..1 "depress" amount for a button. 1 = currently held while hovered.
  // Used to inset the button a couple pixels and dampen its glow for tactile click feedback.
  private easePress(key: string, hovered: boolean): number {
    const active = hovered && this.mouseDown;
    const cur = this.pressProgress[key] ?? 0;
    const target = active ? 1 : 0;
    const rate = 26; // snappy — a press should feel immediate
    const next = cur + (target - cur) * Math.min(1, this.frameDelta * rate);
    this.pressProgress[key] = Math.abs(next - target) < 0.02 ? target : next;
    return this.pressProgress[key];
  }

  // PERF: reusable vec2 to eliminate per-call tuple allocation from worldToScreen.
  // This is safe because draw calls are synchronous — result is consumed before next call.
  private _sv: [number, number] = [0, 0];
  private _gv: [number, number] = [0, 0];

  private worldToScreen(wx: number, wy: number): [number, number] {
    // PHASE 18 — scale world position around the screen center so cinematic zoom
    // frames the action. zoom===1 collapses to the original pure-translation transform.
    const z = this.zoom;
    this._sv[0] = (wx - this.cameraX) * z + this.canvas.width / 2 + this.shakeOffsetX;
    this._sv[1] = (wy - this.cameraY) * z + this.canvas.height / 2 + this.shakeOffsetY;
    return this._sv;
  }

  /** PERF: fast viewport test — is a world-space circle potentially visible? */
  isOnScreen(wx: number, wy: number, radius: number = 40): boolean {
    const z = this.zoom;
    const sx = (wx - this.cameraX) * z + this.canvas.width / 2;
    const sy = (wy - this.cameraY) * z + this.canvas.height / 2;
    const sr = radius * z + 20; // generous padding
    return sx + sr > 0 && sx - sr < this.canvas.width && sy + sr > 0 && sy - sr < this.canvas.height;
  }

  clear() {
    this.ctx.fillStyle = this.arenaVisual.backgroundColor;
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this._dnLastFont = ''; // font cache is only valid within a frame's damage-number run
  }

  drawArena() {
    const c = this.ctx;
    const w = this.worldW;
    const h = this.worldH;
    const [fx, fy] = this.worldToScreen(0, 0);
    const z = this.zoom;

    const cw = this.canvas.width, ch = this.canvas.height;
    // PERF SWEEP — visible world window (world units). Everything below that is
    // decorative floor work is clipped to this window instead of the whole arena.
    const vx0 = Math.max(0, (0 - fx) / z), vx1 = Math.min(w, (cw - fx) / z);
    const vy0 = Math.max(0, (0 - fy) / z), vy1 = Math.min(h, (ch - fy) / z);
    // (When vx1<=vx0 or vy1<=vy0 the arena is entirely offscreen — only the border is painted.)

    // Base floor as a diagonal gradient (lit near-centre, cooler at the far corners)
    // plus a warm radial pool — gives the field depth and variety instead of a flat slab.
    // PERF SWEEP — gradients are built in WORLD space under a translate/scale transform and
    // cached: previously two CanvasGradient objects (5 colour stops) were allocated every frame
    // because the camera-dependent screen coords were baked into them.
    const av = this.arenaVisual;
    const fgKey = `${av.floorColor}|${av.floorColorEdge}|${av.floorGlowColor}|${w}|${h}`;
    if (fgKey !== this._floorGradKey || !this._floorGrad || !this._floorRadial) {
      const fg = c.createLinearGradient(0, 0, w, h);
      fg.addColorStop(0, av.floorColorEdge);
      fg.addColorStop(0.5, av.floorColor);
      fg.addColorStop(1, av.floorColorEdge);
      const pool = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.55);
      pool.addColorStop(0, av.floorGlowColor);
      pool.addColorStop(1, 'rgba(0,0,0,0)');
      this._floorGrad = fg;
      this._floorRadial = pool;
      this._floorGradKey = fgKey;
    }
    if (vx1 > vx0 && vy1 > vy0) {
      c.save();
      c.translate(fx, fy);
      c.scale(z, z);
      // Fill only the visible slice of the floor (offscreen arena area is never rasterised).
      c.fillStyle = this._floorGrad;
      c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      c.fillStyle = this._floorRadial;
      c.fillRect(vx0, vy0, vx1 - vx0, vy1 - vy0);
      c.restore();
    }

    // Skirmish Mode — paint each zone cell as a distinct, textured region with a soft
    // colour wash, feathered edges and a deterministic motif (Phase 28). Offscreen cells
    // are culled so this scales with the open world.
    if (this.worldTopology) {
      for (const cell of this.worldTopology.allCells()) {
        const [csx, csy] = this.worldToScreen(cell.x, cell.y);
        const sw = cell.w * z, sh = cell.h * z;
        if (csx + sw < -60 || csy + sh < -60 || csx > cw + 60 || csy > ch + 60) continue;
        this.drawZoneFloor(cell.def, csx, csy, sw, sh, z, cell.x, cell.y);
      }
    }

    // Armoured floor lattice: hairline service grid with a broader structural seam
    // every fourth bay. This adds scale and material depth without obscuring combat tells.
    // PERF SWEEP — (a) only grid lines inside the visible window are emitted, (b) line
    // endpoints are clamped to the screen, (c) all lines of one style share ONE path so the
    // whole lattice costs 3 stroke() calls instead of one per line (~150+ before).
    const gs = av.floorGridSpacing;
    if (vx1 > vx0 && vy1 > vy0 && gs > 0) {
      const lineY0 = Math.max(fy, -2), lineY1 = Math.min(fy + h * z, ch + 2);
      const lineX0 = Math.max(fx, -2), lineX1 = Math.min(fx + w * z, cw + 2);
      const colMax = Math.floor(w / gs), rowMax = Math.floor(h / gs);
      const col0 = Math.max(0, Math.floor(vx0 / gs)), col1 = Math.min(colMax, Math.ceil(vx1 / gs));
      const row0 = Math.max(0, Math.floor(vy0 / gs)), row1 = Math.min(rowMax, Math.ceil(vy1 / gs));
      // Pass 1 — minor hairlines
      c.strokeStyle = av.floorGridColor;
      c.lineWidth = 1;
      c.beginPath();
      for (let col = col0; col <= col1; col++) {
        if (col % 4 === 0) continue;
        const sx = fx + col * gs * z;
        c.moveTo(sx, lineY0); c.lineTo(sx, lineY1);
      }
      for (let row = row0; row <= row1; row++) {
        if (row % 4 === 0) continue;
        const sy = fy + row * gs * z;
        c.moveTo(lineX0, sy); c.lineTo(lineX1, sy);
      }
      c.stroke();
      // Pass 2 — major structural seams
      c.strokeStyle = `rgba(120, 42, 32, ${av.floorMajorSeamAlpha})`;
      c.lineWidth = 2;
      c.beginPath();
      for (let col = col0; col <= col1; col++) {
        if (col % 4 !== 0) continue;
        const sx = fx + col * gs * z;
        c.moveTo(sx, lineY0); c.lineTo(sx, lineY1);
      }
      for (let row = row0; row <= row1; row++) {
        if (row % 4 !== 0) continue;
        const sy = fy + row * gs * z;
        c.moveTo(lineX0, sy); c.lineTo(lineX1, sy);
      }
      c.stroke();
      // Pass 3 — seam highlight (offset +3px)
      c.strokeStyle = 'rgba(255, 118, 72, 0.025)';
      c.lineWidth = 1;
      c.beginPath();
      for (let col = col0; col <= col1; col++) {
        if (col % 4 !== 0) continue;
        const sx = fx + col * gs * z + 3;
        c.moveTo(sx, lineY0); c.lineTo(sx, lineY1);
      }
      for (let row = row0; row <= row1; row++) {
        if (row % 4 !== 0) continue;
        const sy = fy + row * gs * z + 3;
        c.moveTo(lineX0, sy); c.lineTo(lineX1, sy);
      }
      c.stroke();
    }

    // Floor detail scratches
    // PERF SWEEP — world-space scratch geometry is precomputed once per arena size (was 40×
    // modulo/trig per frame) and drawn as a single culled path (was 40 stroke() calls).
    const scKey = `${w}|${h}`;
    if (scKey !== this._scratchKey) {
      const scratchSeed = 42;
      const arr: number[] = [];
      for (let i = 0; i < 40; i++) {
        const sx2 = ((scratchSeed * (i + 1) * 7) % w);
        const sy2 = ((scratchSeed * (i + 1) * 13) % h);
        const slen = 15 + ((i * 17) % 30);
        const sangle = (i * 2.3) % (Math.PI * 2);
        arr.push(sx2, sy2, Math.cos(sangle) * slen, Math.sin(sangle) * slen);
      }
      this._scratches = arr;
      this._scratchKey = scKey;
    }
    if (vx1 > vx0 && vy1 > vy0) {
      const sc = this._scratches;
      c.strokeStyle = av.floorDetailColor;
      c.lineWidth = 0.5;
      c.beginPath();
      for (let i = 0; i < sc.length; i += 4) {
        const wx = sc[i], wy = sc[i + 1];
        if (wx < vx0 - 60 || wx > vx1 + 60 || wy < vy0 - 60 || wy > vy1 + 60) continue;
        const ssx = fx + wx * z, ssy = fy + wy * z;
        c.moveTo(ssx, ssy);
        c.lineTo(ssx + sc[i + 2], ssy + sc[i + 3]);
      }
      c.stroke();
    }

    // ARENA LIFE — thematic floor decals & landmarks, painted over the grid but beneath
    // the vignette so the arena edges still collapse into pressure.
    this.drawArenaLife();

    // Floor-only vignette: keeps the combat centre readable while the arena edges
    // collapse into pressure. Entities render afterward and remain crisply separated.
    // PERF SWEEP — screen-space gradient cached by canvas size + alpha (was rebuilt per frame).
    const vgKey = `${cw}|${ch}|${av.floorVignetteAlpha}`;
    if (vgKey !== this._vignetteKey || !this._vignetteGrad) {
      const floorVignette = c.createRadialGradient(
        cw / 2, ch / 2, Math.min(cw, ch) * 0.2,
        cw / 2, ch / 2, Math.max(cw, ch) * 0.72,
      );
      floorVignette.addColorStop(0, 'rgba(0,0,0,0)');
      floorVignette.addColorStop(0.68, 'rgba(16,3,2,0.06)');
      floorVignette.addColorStop(1, `rgba(0,0,0,${av.floorVignetteAlpha})`);
      this._vignetteGrad = floorVignette;
      this._vignetteKey = vgKey;
    }
    c.fillStyle = this._vignetteGrad;
    c.fillRect(0, 0, cw, ch);

    // ARENA SHADING — warm top-left key light falling to a cool shaded far corner, a
    // deeper edge shade, and a soft centre lift so the combat floor separates from the
    // rim and entities pop. Clipped to the arena floor; gradients cached by canvas size.
    const shKey = `${cw}|${ch}`;
    if (shKey !== this._arenaShadeKey || !this._arenaKeyLightGrad || !this._arenaShadeGrad || !this._arenaLiftGrad) {
      const kl = c.createLinearGradient(0, 0, cw, ch);
      kl.addColorStop(0, 'rgba(255,236,210,0.07)');
      kl.addColorStop(0.45, 'rgba(0,0,0,0)');
      kl.addColorStop(1, 'rgba(0,0,8,0.2)');
      const es = c.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
      es.addColorStop(0, 'rgba(0,0,0,0)');
      es.addColorStop(0.55, 'rgba(0,0,0,0)');
      es.addColorStop(1, 'rgba(0,0,0,0.22)');
      const lift = c.createRadialGradient(cw / 2, ch / 2, 0, cw / 2, ch / 2, Math.min(cw, ch) * 0.45);
      lift.addColorStop(0, 'rgba(255,255,255,0.035)');
      lift.addColorStop(1, 'rgba(255,255,255,0)');
      this._arenaKeyLightGrad = kl;
      this._arenaShadeGrad = es;
      this._arenaLiftGrad = lift;
      this._arenaShadeKey = shKey;
    }
    c.save();
    c.beginPath();
    c.rect(fx, fy, w * z, h * z);
    c.clip();
    c.fillStyle = this._arenaKeyLightGrad;
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = this._arenaShadeGrad;
    c.fillRect(0, 0, cw, ch);
    c.globalCompositeOperation = 'screen';
    c.fillStyle = this._arenaLiftGrad;
    c.fillRect(0, 0, cw, ch);
    c.restore();

    // Border with stronger glow
    c.strokeStyle = av.borderColor;
    c.lineWidth = av.borderWidth;
    c.shadowColor = av.borderGlowColor;
    c.shadowBlur = 25;
    c.strokeRect(fx, fy, w * z, h * z);
    // PERF SWEEP — the second (inner-glow) stroke is purely decorative; at LOW the blur
    // interceptor zeroes shadowBlur anyway, so the pass would just redraw the same rect.
    if (this.blurScale > 0) {
      c.shadowBlur = 12;
      c.strokeRect(fx, fy, w * z, h * z);
    }
    c.shadowBlur = 0;
  }

  setArenaLife(id: string) {
    if (this.arenaLifeId !== id) this.arenaLifeCache = null;
    this.arenaLifeId = id;
  }

  private drawArenaLife() {
    if (this.worldTopology) return; // skirmish paints its own zone floors
    const w = this.worldW, h = this.worldH;
    const cache = this.arenaLifeCache;
    let items: ArenaDecal[];
    if (cache && cache.id === this.arenaLifeId && cache.w === w && cache.h === h) items = cache.items;
    else { items = this.buildArenaLife(this.arenaLifeId, w, h); this.arenaLifeCache = { id: this.arenaLifeId, w, h, items }; }
    const c = this.ctx; c.save();
    for (const d of items) { if (!this.isOnScreen(d.x, d.y, d.r)) continue; this.drawDecal(d); }
    c.restore();
  }

  private buildArenaLife(id: string, w: number, h: number): ArenaDecal[] {
    const items: ArenaDecal[] = [];
    let seed = 0; for (let i = 0; i < id.length; i++) seed = (seed * 31 + id.charCodeAt(i)) >>> 0; seed = (seed || 1) >>> 0;
    const rng = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const rr = (a: number, b: number) => a + rng() * (b - a);
    const cx = w / 2, cy = h / 2;
    const push = (d: ArenaDecal) => items.push(d);
    // shared grime base (all arenas)
    for (let i = 0; i < 7; i++) push({ t: 'pool', x: rr(140, w-140), y: rr(140, h-140), r: 90, a: rr(0.05,0.10), col: '20,14,12', p: [rr(40,85)] });
    for (let i = 0; i < 7; i++) push({ t: 'crack', x: rr(120,w-120), y: rr(120,h-120), r: 160, a: rr(0.05,0.09), col: '0,0,0', p: [rr(70,150), rr(0,Math.PI*2), 2+Math.floor(rng()*2)] });
    for (let i = 0; i < 5; i++) push({ t: 'marks', x: rr(160,w-160), y: rr(160,h-160), r: 80, a: rr(0.06,0.11), col: '210,180,150', p: [rr(30,60), 4+Math.floor(rng()*4), Math.floor(rng()*1e6)] });
    switch (id) {
      case 'CROSSROADS': { const paint='210,180,120';
        push({t:'ring',x:cx,y:cy,r:230,a:0.15,col:paint,p:[190,3,0]}); push({t:'ring',x:cx,y:cy,r:160,a:0.11,col:paint,p:[120,2,0]});
        const dash=(dx:number,dy:number,ang:number)=>{ for(let k=1;k<=4;k++) push({t:'stripe',x:cx+dx*k*120,y:cy+dy*k*120,r:70,a:0.13,col:paint,p:[54,11,ang]}); };
        dash(0,-1,Math.PI/2); dash(0,1,Math.PI/2); dash(1,0,0); dash(-1,0,0);
        push({t:'chev',x:cx,y:cy-520,r:80,a:0.16,col:paint,p:[46,Math.PI/2]}); push({t:'chev',x:cx,y:cy+520,r:80,a:0.16,col:paint,p:[46,-Math.PI/2]});
        push({t:'chev',x:cx+880,y:cy,r:80,a:0.16,col:paint,p:[46,Math.PI]}); push({t:'chev',x:cx-880,y:cy,r:80,a:0.16,col:paint,p:[46,0]});
        push({t:'grate',x:cx-360,y:cy+220,r:70,a:0.16,col:'70,64,58',p:[70,70,0,6]}); push({t:'grate',x:cx+340,y:cy-180,r:70,a:0.16,col:'70,64,58',p:[70,70,0,6]}); break; }
      case 'PIT': { const lava='255,120,40';
        for(let i=0;i<9;i++){ const ang=rr(0,Math.PI*2), d=rr(120,760), x=cx+Math.cos(ang)*d, y=cy+Math.sin(ang)*d; push({t:'crack',x,y,r:220,a:rr(0.16,0.30),col:lava,p:[rr(120,240),ang,3],s:'255,200,120'}); }
        for(let i=0;i<6;i++) push({t:'pool',x:rr(200,w-200),y:rr(200,h-200),r:90,a:rr(0.10,0.18),col:'200,60,20',p:[rr(45,80)]});
        push({t:'ring',x:cx,y:cy,r:130,a:0.14,col:lava,p:[95,3,0]}); break; }
      case 'FOUNDRY': { const amber='255,190,70';
        for(let i=0;i<5;i++) push({t:'crack',x:rr(220,w-220),y:rr(220,h-220),r:240,a:rr(0.12,0.22),col:'255,150,40',p:[rr(140,260),rr(0,Math.PI*2),2],s:amber});
        for(let i=0;i<4;i++) push({t:'grate',x:rr(220,w-220),y:rr(220,h-220),r:100,a:0.14,col:'90,80,55',p:[rr(90,150),rr(60,90),rr(0,Math.PI),6]});
        push({t:'stripe',x:cx-300,y:cy+260,r:130,a:0.12,col:amber,p:[180,40,0.5]}); push({t:'stripe',x:cx+320,y:cy-240,r:130,a:0.12,col:amber,p:[180,40,-0.5]}); break; }
      case 'WARREN': { const acid='120,220,90';
        for(let i=0;i<7;i++) push({t:'pool',x:rr(180,w-180),y:rr(180,h-180),r:120,a:rr(0.10,0.20),col:acid,p:[rr(50,100)]});
        for(let i=0;i<4;i++) push({t:'ring',x:rr(220,w-220),y:rr(220,h-220),r:90,a:0.12,col:acid,p:[rr(45,80),3,18]});
        push({t:'stripe',x:cx-200,y:cy,r:420,a:0.10,col:'30,45,30',p:[520,26,Math.PI/2]}); push({t:'stripe',x:cx+260,y:cy-60,r:420,a:0.10,col:'30,45,30',p:[420,22,0.2]}); break; }
      case 'GAUNTLET': { const ice='170,205,255';
        for(let i=0;i<6;i++) push({t:'pool',x:rr(180,w-180),y:rr(180,h-180),r:140,a:rr(0.08,0.16),col:ice,p:[rr(70,130)]});
        for(let i=0;i<6;i++) push({t:'crack',x:rr(160,w-160),y:rr(160,h-160),r:200,a:rr(0.10,0.18),col:ice,p:[rr(100,220),rr(0,Math.PI*2),3],s:'220,235,255'});
        push({t:'grate',x:cx-360,y:cy-200,r:90,a:0.13,col:'80,110,150',p:[120,80,0,7]}); push({t:'grate',x:cx+360,y:cy+200,r:90,a:0.13,col:'80,110,150',p:[120,80,0,7]}); break; }
      case 'MAW': { const steel='105,110,120';
        for(let i=0;i<8;i++) push({t:'pool',x:rr(180,w-180),y:rr(180,h-180),r:130,a:rr(0.08,0.14),col:'70,76,84',p:[rr(55,110)]});
        for(let i=0;i<5;i++){ const ang=rr(0,Math.PI*2), d=rr(200,700), x=cx+Math.cos(ang)*d, y=cy+Math.sin(ang)*d; push({t:'stripe',x,y,r:180,a:rr(0.08,0.13),col:steel,p:[rr(120,220),rr(14,26),Math.atan2(cy-y,cx-x)]}); }
        push({t:'marks',x:cx,y:cy,r:240,a:0.14,col:'220,210,190',p:[200,10,777]}); break; }
      case 'SPIRE': { const rune='200,175,255';
        push({t:'ring',x:cx,y:cy,r:300,a:0.12,col:rune,p:[260,3,0]}); push({t:'ring',x:cx,y:cy,r:210,a:0.10,col:rune,p:[170,2,0]}); push({t:'ring',x:cx,y:cy,r:120,a:0.14,col:rune,p:[90,3,0]});
        for(let k=0;k<8;k++){ const ang=k*Math.PI/4, x=cx+Math.cos(ang)*250, y=cy+Math.sin(ang)*250; push({t:'stripe',x,y,r:180,a:0.08,col:rune,p:[220,10,ang]}); const rx=cx+Math.cos(ang)*300, ry=cy+Math.sin(ang)*300; push({t:'ring',x:rx,y:ry,r:45,a:0.12,col:rune,p:[26,2,0]}); } break; }
      case 'KENNEL': { const mud='90,80,40';
        for(let i=0;i<7;i++) push({t:'pool',x:rr(180,w-180),y:rr(180,h-180),r:140,a:rr(0.12,0.22),col:mud,p:[rr(70,130)]});
        for(let i=0;i<6;i++) push({t:'claw',x:rr(200,w-200),y:rr(200,h-200),r:80,a:rr(0.12,0.20),col:'40,32,20',p:[rr(40,70),rr(0,Math.PI*2)]});
        push({t:'marks',x:cx-300,y:cy+180,r:130,a:0.16,col:'210,205,185',p:[90,7,111]}); push({t:'marks',x:cx+320,y:cy-160,r:130,a:0.16,col:'210,205,185',p:[90,7,222]}); break; }
      case 'MOLOCH_SEAL': { const molten='255,120,30', gold='255,190,90';
        // Concentric sigil-rings around the altar (the seal itself).
        push({t:'ring',x:cx,y:cy,r:150,a:0.22,col:gold,p:[130,3,0]}); push({t:'ring',x:cx,y:cy,r:210,a:0.16,col:molten,p:[170,2,26]}); push({t:'ring',x:cx,y:cy,r:270,a:0.12,col:molten,p:[220,2,0]});
        // Molten fissures radiating out on the four diagonals (4-fold symmetry).
        for(let q=0;q<4;q++){ const ang=Math.PI/4+q*Math.PI/2; const x=cx+Math.cos(ang)*300, y=cy+Math.sin(ang)*300; push({t:'crack',x,y,r:260,a:0.28,col:molten,p:[240,ang,3],s:gold}); }
        // Ember pools at the four brazier columns.
        push({t:'pool',x:cx-320,y:cy-232,r:110,a:0.20,col:molten,p:[90]}); push({t:'pool',x:cx+296,y:cy-232,r:110,a:0.20,col:molten,p:[90]}); push({t:'pool',x:cx-320,y:cy+232,r:110,a:0.20,col:molten,p:[90]}); push({t:'pool',x:cx+296,y:cy+232,r:110,a:0.20,col:molten,p:[90]});
        // Scorched forge chevrons pointing at the altar from the cardinal edges.
        push({t:'chev',x:cx,y:cy-360,r:70,a:0.18,col:gold,p:[46,Math.PI/2]}); push({t:'chev',x:cx,y:cy+360,r:70,a:0.18,col:gold,p:[46,-Math.PI/2]}); break; }
      case 'CHOKE_YARD': { const rust='200,130,55', oil='30,22,14';
        // Oil/rust seepage pools scattered through the two junk bays.
        for(let i=0;i<8;i++) push({t:'pool',x:rr(160,w-160),y:rr(160,h-160),r:120,a:rr(0.10,0.18),col:oil,p:[rr(55,105)]});
        // The throat: a vertical channel of scuffed stripes funnelling through the centre gap.
        for(let k=-2;k<=2;k++) push({t:'stripe',x:cx,y:cy+k*130,r:90,a:0.12,col:rust,p:[70,26,0]});
        // Drag-marks and rust chevrons at the two throat mouths (top & bottom).
        push({t:'chev',x:cx,y:cy-300,r:70,a:0.16,col:rust,p:[44,Math.PI/2]}); push({t:'chev',x:cx,y:cy+300,r:70,a:0.16,col:rust,p:[44,-Math.PI/2]});
        push({t:'grate',x:cx-380,y:cy+180,r:80,a:0.14,col:'80,60,40',p:[90,70,0,6]}); push({t:'grate',x:cx+360,y:cy-180,r:80,a:0.14,col:'80,60,40',p:[90,70,0,6]});
        for(let i=0;i<4;i++) push({t:'crack',x:rr(220,w-220),y:rr(220,h-220),r:180,a:rr(0.08,0.14),col:'120,80,40',p:[rr(90,180),rr(0,Math.PI*2),2],s:rust}); break; }
      case 'GARAGE': { const grease='20,40,40', paint='90,210,210';
        // Grease slicks pooled under the collapsed workshop.
        for(let i=0;i<9;i++) push({t:'pool',x:rr(160,w-160),y:rr(160,h-160),r:130,a:rr(0.12,0.22),col:grease,p:[rr(60,115)]});
        // Painted bay lines running down the two pillar rows.
        push({t:'stripe',x:cx-300,y:cy,r:420,a:0.11,col:paint,p:[560,14,Math.PI/2]}); push({t:'stripe',x:cx+300,y:cy,r:420,a:0.11,col:paint,p:[560,14,Math.PI/2]});
        // Tyre / tread scuffs and drain grates on the shop floor.
        for(let i=0;i<6;i++) push({t:'marks',x:rr(200,w-200),y:rr(200,h-200),r:90,a:rr(0.08,0.14),col:'150,220,220',p:[rr(40,75),4+Math.floor(rng()*4),Math.floor(rng()*1e6)]});
        push({t:'grate',x:cx,y:cy+240,r:90,a:0.15,col:'60,110,110',p:[130,90,0,8]}); push({t:'grate',x:cx,y:cy-240,r:90,a:0.15,col:'60,110,110',p:[130,90,0,8]}); break; }
      case 'SCRAPFIELD': { const dust='210,180,120', track='150,120,80';
        // Sparse wind-blown dust drifts across the open flat.
        for(let i=0;i<8;i++) push({t:'pool',x:rr(140,w-140),y:rr(140,h-140),r:170,a:rr(0.07,0.13),col:dust,p:[rr(80,150)]});
        // Long tank-tread stripes cutting across the field on shallow angles.
        for(let i=0;i<4;i++){ const y=rr(220,h-220), ang=rr(-0.25,0.25); push({t:'stripe',x:cx,y,r:600,a:rr(0.07,0.12),col:track,p:[rr(500,760),rr(16,26),ang]}); }
        // Scattered debris scuffs, no cover — just grit.
        for(let i=0;i<6;i++) push({t:'marks',x:rr(180,w-180),y:rr(180,h-180),r:100,a:rr(0.07,0.12),col:'225,200,150',p:[rr(45,90),5+Math.floor(rng()*4),Math.floor(rng()*1e6)]}); break; }
      case 'COMBAT_ARENA': { const hazard='235,175,60', steel='150,175,205';
        // The N–S sniper lane (tile columns 11–13) painted as hazard edge-lines so it reads at a glance.
        push({t:'stripe',x:cx-46,y:cy,r:400,a:0.16,col:hazard,p:[740,6,Math.PI/2]}); push({t:'stripe',x:cx+92,y:cy,r:400,a:0.16,col:hazard,p:[740,6,Math.PI/2]});
        push({t:'chev',x:cx+23,y:cy-330,r:70,a:0.18,col:hazard,p:[40,Math.PI/2]}); push({t:'chev',x:cx+23,y:cy+330,r:70,a:0.18,col:hazard,p:[40,-Math.PI/2]});
        // Deck-plate grates on the mirrored flanks + oil under the bait crates.
        push({t:'grate',x:cx-345,y:cy,r:90,a:0.13,col:steel,p:[110,80,0,7]}); push({t:'grate',x:cx+345,y:cy,r:90,a:0.13,col:steel,p:[110,80,0,7]});
        push({t:'pool',x:cx-299,y:cy-161,r:90,a:0.16,col:'25,20,15',p:[70]}); push({t:'pool',x:cx+299,y:cy+161,r:90,a:0.16,col:'25,20,15',p:[70]});
        for(let i=0;i<5;i++) push({t:'marks',x:rr(200,w-200),y:rr(200,h-200),r:90,a:rr(0.07,0.12),col:steel,p:[rr(40,80),4+Math.floor(rng()*4),Math.floor(rng()*1e6)]}); break; }
      case 'JAWLINE': { const gum='170,40,55', bone='235,220,195';
        // Gum lines along the north and south walls where the fangs root.
        push({t:'stripe',x:cx,y:cy-338,r:600,a:0.18,col:gum,p:[1100,26,0]}); push({t:'stripe',x:cx,y:cy+338,r:600,a:0.18,col:gum,p:[1100,26,0]});
        // Saliva pools in the throat, and a tongue-groove down to the plaza.
        for(let i=0;i<6;i++) push({t:'pool',x:cx+rr(-480,480),y:cy+rr(-60,60),r:110,a:rr(0.10,0.17),col:gum,p:[rr(50,95)]});
        push({t:'stripe',x:cx,y:cy+200,r:200,a:0.12,col:gum,p:[260,60,Math.PI/2]});
        push({t:'ring',x:cx,y:cy+260,r:120,a:0.14,col:bone,p:[100,3,10]});
        for(let i=0;i<4;i++) push({t:'crack',x:rr(260,w-260),y:rr(260,h-260),r:160,a:rr(0.07,0.12),col:bone,p:[rr(80,150),rr(0,Math.PI*2),2]}); break; }
    }
    return items;
  }

  private drawDecal(d: ArenaDecal) {
    const c = this.ctx, z = this.zoom;
    const [sx, sy] = this.worldToScreen(d.x, d.y);
    const col = d.col, a = d.a;
    switch (d.t) {
      case 'pool': { const rad=d.p[0]*z; const g=c.createRadialGradient(sx,sy,0,sx,sy,rad); g.addColorStop(0,`rgba(${col},${a})`); g.addColorStop(0.7,`rgba(${col},${a*0.6})`); g.addColorStop(1,`rgba(${col},0)`); c.fillStyle=g; c.beginPath(); c.arc(sx,sy,rad,0,Math.PI*2); c.fill(); break; }
      case 'crack': { const len=d.p[0]*z, ang=d.p[1], br=d.p[2]|0; c.lineCap='round'; if(d.s){ c.strokeStyle=`rgba(${d.s},${a*0.5})`; c.lineWidth=Math.max(1,2.4*z); this._crackPath(sx,sy,len,ang,br); } c.strokeStyle=`rgba(${col},${a})`; c.lineWidth=Math.max(1,1.3*z); this._crackPath(sx,sy,len,ang,br); break; }
      case 'stripe': { const ww=d.p[0]*z, hh=d.p[1]*z, ang=d.p[2]; c.save(); c.translate(sx,sy); c.rotate(ang); c.fillStyle=`rgba(${col},${a})`; c.fillRect(-ww/2,-hh/2,ww,hh); c.restore(); break; }
      case 'ring': { const rad=d.p[0]*z, lw=d.p[1], dash=d.p[2]||0; c.strokeStyle=`rgba(${col},${a})`; c.lineWidth=Math.max(1,lw*z*0.6); if(dash>0)c.setLineDash([dash*z,dash*z]); c.beginPath(); c.arc(sx,sy,rad,0,Math.PI*2); c.stroke(); if(dash>0)c.setLineDash([]); break; }
      case 'chev': { const s=d.p[0]*z, ang=d.p[1]; c.save(); c.translate(sx,sy); c.rotate(ang); c.strokeStyle=`rgba(${col},${a})`; c.lineWidth=Math.max(2,4*z); c.lineCap='round'; c.lineJoin='round'; c.beginPath(); c.moveTo(-s*0.5,-s*0.6); c.lineTo(s*0.5,0); c.lineTo(-s*0.5,s*0.6); c.stroke(); c.restore(); break; }
      case 'grate': { const ww=d.p[0]*z, hh=d.p[1]*z, ang=d.p[2]||0, bars=d.p[3]|0; c.save(); c.translate(sx,sy); c.rotate(ang); c.strokeStyle=`rgba(${col},${a})`; c.lineWidth=Math.max(1,1.2*z); c.strokeRect(-ww/2,-hh/2,ww,hh); for(let i=1;i<bars;i++){ const gx=-ww/2+(ww/bars)*i; c.beginPath(); c.moveTo(gx,-hh/2); c.lineTo(gx,hh/2); c.stroke(); } c.restore(); break; }
      case 'marks': { const rad=d.p[0]*z, n=d.p[1]|0; let s2=(d.p[2]|0)||1; const rng=()=>{ s2=(s2+0x6D2B79F5)>>>0; let t=Math.imul(s2^(s2>>>15),1|s2); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; c.strokeStyle=`rgba(${col},${a})`; c.lineWidth=Math.max(1,1*z); c.lineCap='round'; for(let i=0;i<n;i++){ const ang=rng()*Math.PI*2, dd=rng()*rad, mx=sx+Math.cos(ang)*dd, my=sy+Math.sin(ang)*dd, ml=(6+rng()*14)*z, ma=rng()*Math.PI*2; c.beginPath(); c.moveTo(mx,my); c.lineTo(mx+Math.cos(ma)*ml,my+Math.sin(ma)*ml); c.stroke(); } break; }
      case 'claw': { const len=d.p[0]*z, ang=d.p[1]; c.save(); c.translate(sx,sy); c.rotate(ang); c.strokeStyle=`rgba(${col},${a})`; c.lineWidth=Math.max(1,2*z); c.lineCap='round'; for(let i=-1;i<=1;i++){ c.beginPath(); c.moveTo(i*10*z,-len/2); c.quadraticCurveTo(i*14*z,0,i*10*z,len/2); c.stroke(); } c.restore(); break; }
    }
  }

  private _crackPath(sx: number, sy: number, len: number, ang: number, branches: number) {
    const c = this.ctx; const segs = 5; let x = sx, y = sy, a = ang;
    c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < segs; i++) { a += (((i * 97) % 7) - 3) * 0.12; const step = len / segs; x += Math.cos(a) * step; y += Math.sin(a) * step; c.lineTo(x, y); }
    c.stroke();
    for (let b = 0; b < branches; b++) { const t = (b + 1) / (branches + 1); const bx = sx + Math.cos(ang) * len * t, by = sy + Math.sin(ang) * len * t; const ba = ang + (b % 2 ? 1 : -1) * (0.6 + 0.3 * b); const bl = len * 0.4; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl); c.stroke(); }
  }

  // Phase 28 — Per-zone textured floor. Soft radial colour wash + feathered edges +
  // a deterministic, position-seeded motif so each region of the open world reads as a
  // distinct place. Fully tunable via this.arenaVisual.zone* constants (no random/time use).
  private drawZoneFloor(
    def: ZoneDef,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    z: number,
    worldX: number,
    worldY: number,
  ) {
    const c = this.ctx;
    const A = this.arenaVisual;
    const ti = A.zoneTextureIntensity;
    if (ti <= 0) {
      // Legacy flat tint fallback.
      c.save(); c.globalAlpha = 0.16; c.fillStyle = def.floorTint;
      c.fillRect(sx, sy, sw, sh); c.restore();
      return;
    }
    const cx = sx + sw / 2, cy = sy + sh / 2;

    c.save();
    c.beginPath(); c.rect(sx, sy, sw, sh); c.clip();

    // 1) Base flat wash so the cell never reads as bare floor.
    c.globalAlpha = 0.16 * ti;
    c.fillStyle = def.floorTint;
    c.fillRect(sx, sy, sw, sh);
    c.globalAlpha = 1;

    // 2) Radial colour pool — strongest at the zone centre, eased to nothing at the edges.
    const wash = c.createRadialGradient(cx, cy, Math.min(sw, sh) * 0.05, cx, cy, Math.max(sw, sh) * 0.62);
    wash.addColorStop(0, `rgba(${def.washColor},${A.zoneWashAlpha * ti})`);
    wash.addColorStop(1, `rgba(${def.washColor},0)`);
    c.fillStyle = wash;
    c.fillRect(sx, sy, sw, sh);

    // 3) Feathered dark edges — replaces the hard divider; zones bleed into one another.
    const fw = Math.min(sw, sh) * A.zoneEdgeFeatherFrac;
    const ea = A.zoneEdgeFeatherAlpha * ti;
    const strips: [number, number, number, number, number, number, number, number][] = [
      [sx, sy, sx, sy + fw, 0, 1, sw, fw],           // top
      [sx, sy + sh, sx, sy + sh - fw, 0, 1, sw, fw], // bottom (drawn from edge inward)
      [sx, sy, sx + fw, sy, 1, 0, fw, sh],           // left
      [sx + sw, sy, sx + sw - fw, sy, 1, 0, fw, sh], // right
    ];
    for (const [gx0, gy0, gx1, gy1, , , rw, rh] of strips) {
      const g = c.createLinearGradient(gx0, gy0, gx1, gy1);
      g.addColorStop(0, `rgba(6,3,3,${ea})`);
      g.addColorStop(1, 'rgba(6,3,3,0)');
      c.fillStyle = g;
      // The rect always starts at the true edge corner.
      const rx = gx0 === sx + sw ? sx + sw - rw : gx0;
      const ry = gy0 === sy + sh ? sy + sh - rh : gy0;
      c.fillRect(rx, ry, rw, rh);
    }

    // 4) Deterministic motif marks — seeded from this cell's screen origin rounded to the
    //    world grid so they stay put as the camera pans (stable, never random).
    let seed = ((Math.round(worldX) & 65535) * 374761393 + (Math.round(worldY) & 65535) * 668265263 + def.motif.length * 2654435761) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const count = Math.round(A.zoneMotifCount * ti);
    const s = Math.max(0.5, z); // mark scale tracks zoom
    c.globalAlpha = A.zoneMotifAlpha * ti;

    for (let i = 0; i < count; i++) {
      const px = sx + rnd() * sw;
      const py = sy + rnd() * sh;
      const r = rnd();
      switch (def.motif) {
        case 'ASH': {
          // Soft ash specks + the odd warm drift streak.
          c.fillStyle = def.motifColor;
          const rad = (1.5 + r * 3) * s;
          c.beginPath(); c.arc(px, py, rad, 0, Math.PI * 2); c.fill();
          if (r > 0.82) {
            c.strokeStyle = def.glowColor; c.lineWidth = 1 * s;
            c.beginPath(); c.moveTo(px, py); c.lineTo(px + (10 + r * 24) * s, py + (r - 0.5) * 8 * s); c.stroke();
          }
          break;
        }
        case 'INDUSTRIAL': {
          // Riveted plate seams — short orthogonal dark lines + ember flecks.
          c.strokeStyle = def.motifColor; c.lineWidth = (1 + r) * s;
          const len = (16 + r * 40) * s;
          c.beginPath();
          if (r > 0.5) { c.moveTo(px, py); c.lineTo(px + len, py); }
          else { c.moveTo(px, py); c.lineTo(px, py + len); }
          c.stroke();
          if (r > 0.7) { c.fillStyle = def.glowColor; c.beginPath(); c.arc(px, py, 1.5 * s, 0, Math.PI * 2); c.fill(); }
          break;
        }
        case 'BONE': {
          // Pale bone slivers at varied angles + the occasional dark stain.
          const ang = r * Math.PI;
          const len = (10 + r * 30) * s;
          c.strokeStyle = def.motifColor; c.lineWidth = (1.5 + r * 2) * s; c.lineCap = 'round';
          c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); c.stroke();
          c.lineCap = 'butt';
          break;
        }
        case 'MOLTEN': {
          // Glowing fissures (with bloom) + dark scorch blotches.
          if (r > 0.55) {
            c.save();
            c.strokeStyle = def.glowColor; c.lineWidth = (1.5 + r * 2) * s;
            c.shadowColor = def.glowColor; c.shadowBlur = 8 * s;
            c.beginPath();
            let jx = px, jy = py;
            c.moveTo(jx, jy);
            const segs = 3 + Math.floor(r * 3);
            for (let k = 0; k < segs; k++) {
              jx += (rnd() - 0.4) * 26 * s; jy += (rnd() - 0.3) * 20 * s;
              c.lineTo(jx, jy);
            }
            c.stroke();
            c.restore();
          } else {
            c.fillStyle = def.motifColor;
            c.beginPath(); c.arc(px, py, (3 + r * 8) * s, 0, Math.PI * 2); c.fill();
          }
          break;
        }
        case 'RUNE': {
          // Angular glyph marks (glowing) over dark veining.
          if (r > 0.5) {
            c.save();
            c.strokeStyle = def.glowColor; c.lineWidth = 1.5 * s;
            c.shadowColor = def.glowColor; c.shadowBlur = 6 * s;
            const gl = (8 + r * 14) * s;
            c.beginPath();
            c.moveTo(px - gl, py); c.lineTo(px, py - gl); c.lineTo(px + gl, py); c.lineTo(px, py + gl * 0.6);
            c.stroke();
            c.restore();
          } else {
            c.strokeStyle = def.motifColor; c.lineWidth = (1 + r * 2) * s;
            const len = (14 + r * 30) * s; const ang = r * Math.PI * 2;
            c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); c.stroke();
          }
          break;
        }
      }
    }
    c.globalAlpha = 1;

    c.restore();
  }

  // ========================
  // TANK DRAWING SYSTEM
  // ========================

  private drawTank(
    sx: number, sy: number, angle: number, radius: number,
    tank: TankVisual, flashTimer: number = 0, recoilX: number = 0, recoilY: number = 0,
    mawOpenAmount: number = 0,
    feedState?: TankFeedState,
    lean: number = 0, stretch: number = 0
  ) {
    const c = this.ctx;
    const hw = tank.hullWidth / 2;
    const hh = tank.hullHeight / 2;
    const isFlashing = flashTimer > 0 && Math.floor(this.time * 30) % 2 === 0;
    const isBreacher = tank.variant === 'BREACHER';

    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    c.translate(recoilX, recoilY);
    // Movement feel: stretch along travel + bank into lateral drift (subtle).
    if (lean !== 0 || stretch > 0.001) {
      c.transform(1 + 0.12 * stretch, 0, lean * 0.16, 1 - 0.06 * stretch, 0, 0);
    }

    // Glow
    c.shadowColor = tank.glowColor;
    c.shadowBlur = tank.glowRadius;

    // Treads (left and right tracks)
    const treadW = hw + 5;
    const treadH = 5;
    c.fillStyle = isFlashing ? '#FFFFFF' : tank.treadColor;
    c.strokeStyle = tank.treadStroke;
    c.lineWidth = 1;
    // Top tread
    c.fillRect(-hw, -hh - treadH, treadW * 2, treadH);
    c.strokeRect(-hw, -hh - treadH, treadW * 2, treadH);
    // Bottom tread
    c.fillRect(-hw, hh, treadW * 2, treadH);
    c.strokeRect(-hw, hh, treadW * 2, treadH);

    // Tread groove details
    c.strokeStyle = tank.treadDetailColor;
    c.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const tx = -hw + 3 + i * 5 + ((this.time * 50) % 5);
      if (tx < hw + 5) {
        // Top tread grooves
        c.beginPath();
        c.moveTo(tx, -hh - treadH + 1);
        c.lineTo(tx, -hh - 1);
        c.stroke();
        // Bottom tread grooves
        c.beginPath();
        c.moveTo(tx, hh + 1);
        c.lineTo(tx, hh + treadH - 1);
        c.stroke();
      }
    }

    // Tread highlight edge
    c.strokeStyle = 'rgba(255,255,255,0.06)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(-hw, -hh - treadH); c.lineTo(hw + 5, -hh - treadH);
    c.stroke();
    c.beginPath();
    c.moveTo(-hw, hh + treadH); c.lineTo(hw + 5, hh + treadH);
    c.stroke();

    // Main hull body
    c.fillStyle = isFlashing ? '#FFFFFF' : tank.hullColor;
    c.strokeStyle = tank.hullStroke;
    c.lineWidth = 2;

    // Hull shape (slightly trapezoidal, more defined)
    c.beginPath();
    c.moveTo(-hw + 3, -hh);
    c.lineTo(hw - 1, -hh + 2);
    c.lineTo(hw + 2, 0);
    c.lineTo(hw - 1, hh - 2);
    c.lineTo(-hw + 3, hh);
    c.lineTo(-hw, hh - 3);
    c.lineTo(-hw, -hh + 3);
    c.closePath();
    c.fill();
    c.stroke();

    // Hull highlight gradient overlay
    if (!isFlashing) {
      c.fillStyle = tank.hullHighlight;
      c.beginPath();
      c.moveTo(-hw + 3, -hh);
      c.lineTo(hw - 1, -hh + 2);
      c.lineTo(hw + 2, 0);
      c.lineTo(-hw, -hh + 3);
      c.closePath();
      c.fill();
    }

    // Armor plating detail lines
    c.strokeStyle = 'rgba(255,255,255,0.07)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(-hw * 0.3, -hh); c.lineTo(-hw * 0.3, hh);
    c.moveTo(hw * 0.3, -hh + 2); c.lineTo(hw * 0.3, hh - 2);
    c.stroke();

    // Armor rivets
    c.fillStyle = 'rgba(255,255,255,0.12)';
    const rivetPositions = [
      [-hw * 0.5, -hh * 0.5], [-hw * 0.5, hh * 0.5],
      [hw * 0.2, -hh * 0.6], [hw * 0.2, hh * 0.6],
      [-hw * 0.7, 0], [hw * 0.5, 0],
    ];
    for (const [rx, ry] of rivetPositions) {
      c.beginPath();
      c.arc(rx, ry, 1.2, 0, Math.PI * 2);
      c.fill();
    }

    // Maw (front jaw mechanism) — with opening animation
    if (tank.hasMaw && !isBreacher) {
      const mawOpen = mawOpenAmount * hh * 0.7;
      const mawDepth = 10 + mawOpenAmount * 4;

      // Inner maw cavity (visible when open)
      if (mawOpenAmount > 0.05) {
        c.fillStyle = tank.mawInnerColor;
        c.beginPath();
        c.moveTo(hw - 2, -mawOpen * 0.5);
        c.lineTo(hw + mawDepth * 0.6, 0);
        c.lineTo(hw - 2, mawOpen * 0.5);
        c.closePath();
        c.fill();
      }

      // Upper jaw
      c.fillStyle = tank.mawColor;
      c.beginPath();
      c.moveTo(hw, -hh * 0.7);
      c.lineTo(hw + mawDepth, -hh * 0.2 - mawOpen);
      c.lineTo(hw + mawDepth * 0.7, -mawOpen * 0.3);
      c.lineTo(hw, -mawOpen * 0.1);
      c.closePath();
      c.fill();
      c.strokeStyle = tank.hullStroke;
      c.lineWidth = 1;
      c.stroke();

      // Lower jaw
      c.fillStyle = tank.mawColor;
      c.beginPath();
      c.moveTo(hw, hh * 0.7);
      c.lineTo(hw + mawDepth, hh * 0.2 + mawOpen);
      c.lineTo(hw + mawDepth * 0.7, mawOpen * 0.3);
      c.lineTo(hw, mawOpen * 0.1);
      c.closePath();
      c.fill();
      c.strokeStyle = tank.hullStroke;
      c.lineWidth = 1;
      c.stroke();

      // Teeth — move with jaws
      c.fillStyle = tank.mawTeethColor;
      const teethCount = 4;
      for (let i = 0; i < teethCount; i++) {
        const t = (i + 0.5) / teethCount;
        const toothX = hw + 2 + t * (mawDepth - 4);

        // Upper teeth (point downward)
        const upperY = -hh * 0.2 * (1 - t) - mawOpen * (0.3 + t * 0.5);
        c.beginPath();
        c.moveTo(toothX - 1.5, upperY);
        c.lineTo(toothX, upperY + 4 + mawOpenAmount * 2);
        c.lineTo(toothX + 1.5, upperY);
        c.closePath();
        c.fill();

        // Lower teeth (point upward)
        const lowerY = hh * 0.2 * (1 - t) + mawOpen * (0.3 + t * 0.5);
        c.beginPath();
        c.moveTo(toothX - 1.5, lowerY);
        c.lineTo(toothX, lowerY - 4 - mawOpenAmount * 2);
        c.lineTo(toothX + 1.5, lowerY);
        c.closePath();
        c.fill();
      }
    }

    if (!isBreacher) {
    // Turret (circle on top)
    c.fillStyle = isFlashing ? '#FFFFFF' : tank.turretColor;
    c.strokeStyle = tank.turretStroke;
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, tank.turretRadius, 0, Math.PI * 2);
    c.fill();
    c.stroke();

    // Turret highlight
    if (!isFlashing) {
      c.fillStyle = tank.turretHighlight;
      c.beginPath();
      c.arc(-1, -1, tank.turretRadius * 0.6, 0, Math.PI * 2);
      c.fill();
    }

    // Core power conduit (inner ring on turret)
    c.strokeStyle = 'rgba(255, 100, 0, 0.3)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0, 0, tank.turretRadius * 0.45, 0, Math.PI * 2);
    c.stroke();

    // Eye / sensor on turret
    const eyePulse = 0.7 + Math.sin(this.time * 4) * 0.3;
    c.fillStyle = tank.eyeColor;
    c.shadowColor = tank.eyeGlow;
    c.shadowBlur = 6 * eyePulse;
    c.beginPath();
    c.arc(tank.turretRadius * 0.3, 0, 2, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = tank.glowRadius;
    c.shadowColor = tank.glowColor;

    // Barrel
    c.fillStyle = isFlashing ? '#FFFFFF' : tank.barrelColor;
    c.strokeStyle = tank.barrelStroke;
    c.lineWidth = 1;
    c.fillRect(
      tank.turretRadius - 2,
      -tank.barrelWidth / 2,
      tank.barrelLength,
      tank.barrelWidth
    );
    c.strokeRect(
      tank.turretRadius - 2,
      -tank.barrelWidth / 2,
      tank.barrelLength,
      tank.barrelWidth
    );

    // Muzzle brake (end of barrel detail)
    c.fillStyle = tank.barrelStroke;
    c.fillRect(
      tank.turretRadius + tank.barrelLength - 5,
      -tank.barrelWidth / 2 - 1.5,
      4,
      tank.barrelWidth + 3
    );

    // Barrel highlight line
    c.strokeStyle = 'rgba(255,255,255,0.08)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(tank.turretRadius, -tank.barrelWidth / 2);
    c.lineTo(tank.turretRadius + tank.barrelLength - 5, -tank.barrelWidth / 2);
    c.stroke();
    }

    if (isBreacher) {
      this.drawBreacherRig(c, hw, hh, tank, isFlashing, mawOpenAmount, feedState);
    }

    // Heat exhaust grate (rear) with glow
    c.fillStyle = tank.exhaustColor;
    c.fillRect(-hw - 4, -hh * 0.4, 4, hh * 0.8);
    // Exhaust glow pulse
    const exPulse = 0.3 + Math.sin(this.time * 6) * 0.2;
    c.fillStyle = `rgba(255, 80, 20, ${exPulse})`;
    c.fillRect(-hw - 3, -hh * 0.3, 2, hh * 0.6);

    c.shadowBlur = 0;
    c.restore();
  }

  // BREACHER-RIPPER rig: heavy side skirts, twin core-linked cannons,
  // articulated saw-claw mandibles, and a central plasma core.
  private drawBreacherRig(
    c: CanvasRenderingContext2D,
    hw: number, hh: number,
    tank: TankVisual,
    isFlashing: boolean,
    mawOpenAmount: number,
    feedState?: TankFeedState
  ) {
    const plate = tank.plateColor || '#3A3138';
    const clawCol = tank.clawColor || '#C7CBD2';
    const clawEdge = tank.clawEdgeColor || '#FFFFFF';
    const coreCol = tank.coreColor || '#FF1A1A';
    const coreGlow = tank.coreGlow || 'rgba(255,30,30,0.95)';

    // ---- MALICE FEED STATE: drives core escalation, jaw lock & damage ----
    const fs: TankFeedState = feedState ?? { hpRatio: 1, combat: 0, bloodlust: false, overdrive: false };
    // Feed intensity tier: idle(0) -> combat(0..1) -> bloodlust -> wrath/overdrive(1)
    let feedTier = fs.combat * 0.45;
    if (fs.bloodlust) feedTier = Math.max(feedTier, 0.7);
    if (fs.overdrive) feedTier = 1;
    // In Wrath (overdrive) the feeding jaws lock open, ravenous.
    const effMaw = fs.overdrive ? Math.max(mawOpenAmount, 0.5) : mawOpenAmount;
    // Damage stage from hull integrity: 0 factory, 1 scratched, 2 buckled, 3 broken.
    const dmgStage = fs.hpRatio > 0.66 ? 0 : fs.hpRatio > 0.33 ? 1 : fs.hpRatio > 0.15 ? 2 : 3;

    // ---- Forward armored prow wedge — angular ram nose for aggressive silhouette & facing readability ----
    c.shadowBlur = 0;
    {
      const noseX = hw + 2;              // hull front vertex
      const tip = noseX + hw * 0.42;     // wedge apex forward of hull
      const cheek = hh * 0.62;           // vertical spread at the hull face
      c.fillStyle = isFlashing ? '#FFFFFF' : plate;
      c.strokeStyle = tank.hullStroke;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(noseX - hw * 0.16, -cheek);
      c.lineTo(tip, -cheek * 0.16);
      c.lineTo(tip, cheek * 0.16);
      c.lineTo(noseX - hw * 0.16, cheek);
      c.closePath();
      c.fill();
      c.stroke();
      // central splitter ridge catching the light
      c.strokeStyle = 'rgba(255,255,255,0.16)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(noseX - hw * 0.1, 0);
      c.lineTo(tip - 1, 0);
      c.stroke();
      // shadowed lower chamfer for machined depth
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(noseX - hw * 0.16, cheek);
      c.lineTo(tip, cheek * 0.16);
      c.stroke();
    }

    // ---- Heavy side-skirt armor over the flanks ----
    for (const s of [-1, 1]) {
      const yTop = s < 0 ? -hh - 1 : hh * 0.45;
      const ph = hh * 0.55 + 1;
      c.fillStyle = isFlashing ? '#FFFFFF' : plate;
      c.strokeStyle = 'rgba(0,0,0,0.5)';
      c.lineWidth = 1;
      c.fillRect(-hw * 0.6, yTop, hw * 1.35, ph);
      c.strokeRect(-hw * 0.6, yTop, hw * 1.35, ph);
      // machined bevel highlight along the outward top edge
      c.strokeStyle = 'rgba(255,255,255,0.22)';
      c.lineWidth = 0.75;
      c.beginPath();
      c.moveTo(-hw * 0.6 + 1, yTop + 0.6);
      c.lineTo(-hw * 0.6 + hw * 1.35 - 1, yTop + 0.6);
      c.stroke();
      // bolts
      c.fillStyle = 'rgba(255,255,255,0.18)';
      for (let i = 0; i < 4; i++) {
        const bx = -hw * 0.5 + i * (hw * 1.1 / 3);
        c.beginPath();
        c.arc(bx, yTop + ph / 2, 1, 0, Math.PI * 2);
        c.fill();
      }
    }

    // ---- Twin rear exhaust vents — louvered heat stacks at the hull tail. Their
    // glow tracks the feed tier, so the harder Malice hunts the hotter it runs. ----
    {
      const ventX = -hw * 0.62;          // just behind the hull tail
      const heatCol = tank.glowColor || coreGlow;
      for (const s of [-1, 1]) {
        const vy = s * hh * 0.34;
        // stack housing
        c.fillStyle = isFlashing ? '#FFFFFF' : plate;
        c.strokeStyle = 'rgba(0,0,0,0.5)';
        c.lineWidth = 1;
        c.fillRect(ventX - 5, vy - 4, 6, 8);
        c.strokeRect(ventX - 5, vy - 4, 6, 8);
        // louver slats
        c.strokeStyle = 'rgba(0,0,0,0.4)';
        c.lineWidth = 0.75;
        for (let l = -1; l <= 1; l++) {
          c.beginPath();
          c.moveTo(ventX - 5, vy + l * 2.4);
          c.lineTo(ventX + 1, vy + l * 2.4);
          c.stroke();
        }
        // heat bloom breathing out the back
        const glowA = 0.18 + feedTier * 0.55 + Math.sin(this.time * (4 + feedTier * 6) + s) * 0.08;
        const hg = c.createRadialGradient(ventX - 4, vy, 0, ventX - 4, vy, 7 + feedTier * 6);
        hg.addColorStop(0, heatCol);
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        c.save();
        c.globalAlpha = Math.max(0, Math.min(1, glowA));
        c.fillStyle = hg;
        c.beginPath();
        c.arc(ventX - 4, vy, 7 + feedTier * 6, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    // ---- Hull-mounted shotgun (HELLSTORM) on right flank ----
    {
      const sgX = hw * 0.05;           // slightly forward of center
      const sgY = hh + 1;              // right side, flush with skirt
      const sgLen = tank.barrelLength * 0.52;
      const sgW = 5;                   // wider stubby barrel
      const shroudW = 9;
      const shroudLen = 8;

      // mounting bracket
      c.fillStyle = isFlashing ? '#FFFFFF' : plate;
      c.strokeStyle = 'rgba(0,0,0,0.5)';
      c.lineWidth = 1;
      c.fillRect(sgX - 3, sgY - 3, 6, 5);
      c.strokeRect(sgX - 3, sgY - 3, 6, 5);

      // barrel shroud / housing
      c.fillStyle = isFlashing ? '#FFFFFF' : (tank.barrelColor || '#555');
      c.strokeStyle = tank.barrelStroke || '#222';
      c.lineWidth = 1;
      c.fillRect(sgX - shroudLen * 0.3, sgY, shroudLen, shroudW);
      c.strokeRect(sgX - shroudLen * 0.3, sgY, shroudLen, shroudW);

      // barrel
      c.fillStyle = isFlashing ? '#FFFFFF' : (tank.barrelColor || '#555');
      c.fillRect(sgX + shroudLen * 0.5, sgY + (shroudW - sgW) / 2, sgLen, sgW);
      c.strokeRect(sgX + shroudLen * 0.5, sgY + (shroudW - sgW) / 2, sgLen, sgW);

      // muzzle brake (wide flared end)
      c.fillStyle = tank.barrelStroke || '#222';
      c.fillRect(sgX + shroudLen * 0.5 + sgLen - 3, sgY + (shroudW - sgW) / 2 - 2, 3, sgW + 4);

      // barrel highlight
      c.strokeStyle = 'rgba(255,255,255,0.12)';
      c.lineWidth = 0.5;
      c.beginPath();
      c.moveTo(sgX + shroudLen * 0.5, sgY + (shroudW - sgW) / 2 + 0.5);
      c.lineTo(sgX + shroudLen * 0.5 + sgLen - 4, sgY + (shroudW - sgW) / 2 + 0.5);
      c.stroke();

      // glow dot at muzzle
      c.fillStyle = coreGlow;
      c.shadowColor = coreGlow;
      c.shadowBlur = 4;
      c.beginPath();
      c.arc(sgX + shroudLen * 0.5 + sgLen, sgY + shroudW / 2, 1.2, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    }

    // ---- Twin core-linked cannons ----
    const barrelLen = tank.barrelLength;
    const bw = Math.max(4, tank.barrelWidth * 0.85);
    const off = bw * 0.7 + 1.5;
    for (const s of [-1, 1]) {
      const by = s * off;
      // energy conduit linking core to barrel
      c.strokeStyle = coreGlow;
      c.shadowColor = coreGlow;
      c.shadowBlur = 6;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(6, by);
      c.stroke();
      c.shadowBlur = 0;
      // barrel
      c.fillStyle = isFlashing ? '#FFFFFF' : tank.barrelColor;
      c.strokeStyle = tank.barrelStroke;
      c.lineWidth = 1;
      c.fillRect(5, by - bw / 2, barrelLen, bw);
      c.strokeRect(5, by - bw / 2, barrelLen, bw);
      // heat sheen bleeding down the breech from the core-linked conduit
      {
        const heat = 0.25 + feedTier * 0.7;
        const heatLen = barrelLen * (0.32 + feedTier * 0.18);
        const hg = c.createLinearGradient(5, 0, 5 + heatLen, 0);
        hg.addColorStop(0, coreGlow);
        hg.addColorStop(1, 'rgba(0,0,0,0)');
        c.save();
        c.globalAlpha = heat;
        c.fillStyle = hg;
        c.fillRect(5, by - bw / 2 + 0.5, heatLen, bw - 1);
        c.restore();
      }
      // muzzle brake
      c.fillStyle = tank.barrelStroke;
      c.fillRect(5 + barrelLen - 5, by - bw / 2 - 1.5, 4, bw + 3);
      // barrel highlight
      c.strokeStyle = 'rgba(255,255,255,0.1)';
      c.lineWidth = 0.5;
      c.beginPath();
      c.moveTo(6, by - bw / 2 + 0.5);
      c.lineTo(5 + barrelLen - 5, by - bw / 2 + 0.5);
      c.stroke();
      // muzzle glow tip
      c.fillStyle = coreGlow;
      c.shadowColor = coreGlow;
      c.shadowBlur = 5;
      c.beginPath();
      c.arc(5 + barrelLen, by, 1.5, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    }

    // ---- Articulated saw-claw mandibles ----
    const clawLen = hh * 1.7;
    const idle = Math.sin(this.time * 3) * 0.05;
    const spread = 0.95;
    for (const s of [-1, 1]) {
      const px = hw * 0.5;
      const py = s * hh * 0.5;
      const theta = s * (0.24 + idle + effMaw * spread);
      const innerSign = -s; // inner edge faces center
      c.save();
      c.translate(px, py);
      c.rotate(theta);

      // blade body
      c.fillStyle = isFlashing ? '#FFFFFF' : clawCol;
      c.strokeStyle = 'rgba(20,20,24,0.85)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, -innerSign * 5.5);
      c.quadraticCurveTo(clawLen * 0.6, -innerSign * 5, clawLen, -innerSign * 1.2);
      c.lineTo(clawLen + 4, 0);
      c.quadraticCurveTo(clawLen * 0.55, innerSign * 4.5, 0, innerSign * 4.5);
      c.closePath();
      c.fill();
      c.stroke();

      // chrome highlight along outer edge
      c.strokeStyle = clawEdge;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(2, -innerSign * 4.5);
      c.quadraticCurveTo(clawLen * 0.6, -innerSign * 4, clawLen - 1, -innerSign * 1);
      c.stroke();

      // serrated teeth along the inner edge (poking toward center)
      c.fillStyle = isFlashing ? '#FFFFFF' : clawEdge;
      const teeth = 5;
      for (let i = 0; i < teeth; i++) {
        const t = (i + 0.5) / teeth;
        const tx = 3 + t * (clawLen - 4);
        const baseY = innerSign * (4.2 - t * 2.5);
        const tipY = innerSign * (4.2 - t * 2.5 + 3.2);
        c.beginPath();
        c.moveTo(tx - 1.4, baseY);
        c.lineTo(tx, tipY);
        c.lineTo(tx + 1.4, baseY);
        c.closePath();
        c.fill();
      }

      // pivot hub
      c.fillStyle = plate;
      c.strokeStyle = 'rgba(0,0,0,0.5)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(0, 0, 3, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.restore();
    }

    // ---- MALICE FEED CORE — escalates with feed intensity ----
    // The hotter the hunt, the faster the core spins and the brighter it bleeds.
    const coreR = tank.turretRadius * 1.05;
    const spinSpeed = 1.4 + feedTier * 5.0;            // idle slow -> wrath frantic
    const pulseSpeed = 5 + feedTier * 7;
    let corePulse = (0.72 + feedTier * 0.12) + Math.sin(this.time * pulseSpeed) * (0.18 + feedTier * 0.14);
    // Stage-3 damage: the core stutters and browns out intermittently.
    let coreDim = 1;
    if (dmgStage >= 3) {
      const flick = Math.sin(this.time * 27) + Math.sin(this.time * 13.3);
      coreDim = flick < -1.4 ? 0.35 : 1;
    } else if (dmgStage >= 2) {
      coreDim = 0.82 + Math.sin(this.time * 9) * 0.08;
    }
    corePulse *= coreDim;
    // As feed intensity rises the core bleeds toward white-hot.
    const innerHot = feedTier > 0.66 ? '#FFFFFF' : (feedTier > 0.4 ? '#FFF3E0' : '#FFFFFF');

    // housing
    c.fillStyle = isFlashing ? '#FFFFFF' : plate;
    c.strokeStyle = 'rgba(0,0,0,0.55)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, coreR + 2.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // rotating swirl rings — spin scales with the hunt
    c.save();
    c.rotate(this.time * spinSpeed);
    c.strokeStyle = coreGlow;
    c.lineWidth = 1.5 + feedTier * 1.2;
    for (let i = 0; i < 3; i++) {
      const a0 = (i / 3) * Math.PI * 2;
      c.beginPath();
      c.arc(0, 0, coreR * 0.7, a0, a0 + Math.PI * 0.6);
      c.stroke();
    }
    c.restore();
    // glowing core
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, coreR * corePulse);
    grad.addColorStop(0, innerHot);
    grad.addColorStop(0.35, coreCol);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    c.shadowColor = coreGlow;
    c.shadowBlur = (16 + feedTier * 30) * corePulse;
    c.fillStyle = grad;
    c.beginPath();
    c.arc(0, 0, coreR * corePulse, 0, Math.PI * 2);
    c.fill();
    // aperture: dark iris ring focusing the reactor eye, with a white-hot pupil
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(0,0,0,0.55)';
    c.lineWidth = 1;
    c.beginPath();
    c.arc(0, 0, coreR * 0.5, 0, Math.PI * 2);
    c.stroke();
    c.shadowColor = coreGlow;
    c.shadowBlur = (6 + feedTier * 14) * corePulse;
    c.fillStyle = innerHot;
    c.beginPath();
    c.arc(0, 0, coreR * (0.18 + feedTier * 0.1) * corePulse, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;

    // ---- WRATH plasma arcs — jagged lightning lashing off a white-hot core ----
    if (feedTier > 0.72) {
      const arcAlpha = Math.min(1, (feedTier - 0.72) / 0.28);
      const arcCount = 4;
      c.save();
      c.strokeStyle = `rgba(255,255,255,${0.5 * arcAlpha})`;
      c.shadowColor = coreGlow;
      c.shadowBlur = 8;
      c.lineWidth = 1.1;
      for (let i = 0; i < arcCount; i++) {
        // pseudo-random but animated seed per arc
        const seed = i * 2.39 + Math.floor(this.time * 22) * 1.7;
        const baseA = (i / arcCount) * Math.PI * 2 + seed;
        const r0 = coreR * 0.5;
        const r1 = coreR * (1.5 + (Math.sin(seed * 3.1) * 0.5 + 0.5) * 0.9);
        const midA = baseA + (Math.sin(seed) * 0.5);
        const rMid = (r0 + r1) * 0.5;
        c.beginPath();
        c.moveTo(Math.cos(baseA) * r0, Math.sin(baseA) * r0);
        c.lineTo(Math.cos(midA) * rMid + Math.sin(seed * 5) * 2, Math.sin(midA) * rMid);
        c.lineTo(Math.cos(baseA) * r1, Math.sin(baseA) * r1);
        c.stroke();
      }
      c.restore();
    }

    // ---- DAMAGE STATE OVERLAY (0 factory -> 3 broken) ----
    if (dmgStage >= 1) {
      this.drawBreacherDamage(c, hw, hh, dmgStage, coreGlow);
    }

    // restore glow for subsequent exhaust draw
    c.shadowBlur = tank.glowRadius;
    c.shadowColor = tank.glowColor;
  }

  // Battle scarring applied over the Breacher rig as hull integrity falls.
  // Stage 1: scratches. Stage 2: buckled plate + intermittent sparks.
  // Stage 3: hydraulic leaks (smoke wisps) + heavier sparks.
  private drawBreacherDamage(
    c: CanvasRenderingContext2D,
    hw: number, hh: number,
    stage: number,
    coreGlow: string
  ) {
    c.save();
    c.shadowBlur = 0;
    // Scratch gouges across the armor (deterministic positions, more at higher stages)
    const scratches: Array<[number, number, number, number]> = [
      [-hw * 0.4, -hh * 0.5, -hw * 0.05, -hh * 0.2],
      [hw * 0.1, hh * 0.3, hw * 0.5, hh * 0.55],
      [-hw * 0.2, hh * 0.1, hw * 0.15, hh * 0.4],
      [hw * 0.2, -hh * 0.5, hw * 0.45, -hh * 0.15],
    ];
    const scratchN = stage >= 2 ? scratches.length : 2;
    c.strokeStyle = 'rgba(10,8,8,0.7)';
    c.lineWidth = 1.2;
    for (let i = 0; i < scratchN; i++) {
      const [x0, y0, x1, y1] = scratches[i];
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
    // bright burnt edge along the first scratch
    c.strokeStyle = 'rgba(255,120,40,0.35)';
    c.lineWidth = 0.6;
    c.beginPath();
    c.moveTo(scratches[0][0], scratches[0][1] + 1);
    c.lineTo(scratches[0][2], scratches[0][3] + 1);
    c.stroke();

    // Stage 2+: buckled / blackened plate patch
    if (stage >= 2) {
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.moveTo(-hw * 0.5, hh * 0.1);
      c.lineTo(-hw * 0.2, hh * 0.0);
      c.lineTo(-hw * 0.15, hh * 0.45);
      c.lineTo(-hw * 0.55, hh * 0.4);
      c.closePath();
      c.fill();
    }

    // Intermittent electrical sparks (stage 2 occasional, stage 3 frequent)
    const sparkGate = stage >= 3 ? 0.45 : 0.82;
    const sparkPhase = Math.sin(this.time * 17) * 0.5 + 0.5;
    if (sparkPhase > sparkGate) {
      const sx = stage >= 3 ? hw * 0.35 : -hw * 0.3;
      const sy = stage >= 3 ? -hh * 0.45 : hh * 0.3;
      c.strokeStyle = 'rgba(255,230,150,0.9)';
      c.shadowColor = coreGlow;
      c.shadowBlur = 6;
      c.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const a = (this.time * 30 + k * 2.1) % (Math.PI * 2);
        const len = 3 + (k % 2) * 2;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx + Math.cos(a) * len, sy + Math.sin(a) * len);
        c.stroke();
      }
      c.shadowBlur = 0;
    }

    // Stage 3: hydraulic leak — dark smoke wisp drifting off the rear flank
    if (stage >= 3) {
      const wisp = (this.time * 0.6) % 1;
      for (let k = 0; k < 3; k++) {
        const t = (wisp + k / 3) % 1;
        const wx = -hw * 0.7 - t * 8;
        const wy = hh * 0.5 + Math.sin(this.time * 2 + k) * 2 - t * 4;
        c.fillStyle = `rgba(40,30,30,${0.35 * (1 - t)})`;
        c.beginPath();
        c.arc(wx, wy, 2 + t * 3, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }

  // ========================
  // PLAYER DRAWING
  // ========================

  drawPlayer(player: Player, entrance?: { yOffset: number; scale: number; glow: number }, rigAccent?: string | null, rigId?: RigId | null, arclightOverclock = false) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(player.x, player.y);

    // Entrance descent: visually offset the tank upward (yOffset is negative when high)
    // and apply a scale punch on landing. Screen space maps 1:1 to world (no zoom).
    const drawSy = sy + (entrance ? entrance.yOffset : 0);
    const drawScale = entrance ? entrance.scale : 1;

    // Destruction debris (shards/dust/rubble) under the hull, over the floor.
    this.destructionFx.update(this.frameDelta);
    this.destructionFx.draw(this);
    // Exhaust plume out the twin rear vents — simulated + drawn first so it
    // trails behind the hull. frameDelta is the renderer's clamped dt.
    this.playerExhaust.update(this.frameDelta, {
      x: player.x, y: player.y, vx: player.vx, vy: player.vy,
      angle: player.angle, radius: player.radius,
      throttle: player.throttle,
      heat: GAME_CONSTANTS.HEAT_CRITICAL > 0 ? player.heat / GAME_CONSTANTS.HEAT_CRITICAL : 0,
      isDashing: player.isDashing, alive: player.alive,
    }, QUALITY_PRESETS[this.quality].particleMult);
    this.playerExhaust.draw(c, this.zoom, (wx, wy) => this.worldToScreen(wx, wy), entrance ? entrance.yOffset : 0);

    // ===== RIG AURA — soft pulsing ground AOE tinted by equipped rig accent =====
    // Drawn first so it sits beneath the tank hull like a floor decal. NEUTRAL rig
    // (no accent) skips this entirely. Kept cheap: two radial gradients + one ring.
    if (rigAccent) {
      const rgb = this.hexToRgb(rigAccent);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.4);
      const auraR = player.radius * (2.15 + pulse * 0.18);
      // Broad floor glow
      const ag = c.createRadialGradient(sx, drawSy, auraR * 0.35, sx, drawSy, auraR);
      ag.addColorStop(0, `rgba(${rgb},${0.16 + pulse * 0.06})`);
      ag.addColorStop(0.6, `rgba(${rgb},${0.07 + pulse * 0.04})`);
      ag.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = ag;
      c.beginPath();
      c.arc(sx, drawSy, auraR, 0, Math.PI * 2);
      c.fill();
      // Crisp perimeter ring
      c.strokeStyle = `rgba(${rgb},${0.28 + pulse * 0.22})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(sx, drawSy, auraR * 0.9, 0, Math.PI * 2);
      c.stroke();
    }

    if (player.mastodonWarDrumsActive) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 7);
      const auraR = player.radius * (2.2 + pulse * 0.22);
      const aura = c.createRadialGradient(sx, drawSy, auraR * 0.24, sx, drawSy, auraR);
      aura.addColorStop(0, 'rgba(197,159,102,0.03)');
      aura.addColorStop(0.72, `rgba(178,151,110,${0.12 + pulse * 0.06})`);
      aura.addColorStop(1, 'rgba(100,81,59,0)');
      c.fillStyle = aura; c.beginPath(); c.arc(sx, drawSy, auraR, 0, Math.PI * 2); c.fill();
      c.strokeStyle = `rgba(221,207,173,${0.42 + pulse * 0.35})`; c.lineWidth = 2;
      c.setLineDash([7, 9]); c.lineDashOffset = -this.time * 45;
      c.beginPath(); c.arc(sx, drawSy, auraR * 0.88, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);

      // War Drums energy climbs around the hull, not just under it.
      c.save();
      c.translate(sx, drawSy);
      c.rotate(this.time * 2.4);
      c.strokeStyle = `rgba(255,226,166,${0.48 + pulse * 0.28})`;
      c.shadowColor = 'rgba(255,180,72,0.8)'; c.shadowBlur = 10;
      c.lineWidth = Math.max(1.5, player.radius * 0.07);
      for (const tilt of [-0.46, 0.46]) {
        c.beginPath(); c.ellipse(0, 0, player.radius * 1.08, player.radius * 0.58, tilt, 0, Math.PI * 2); c.stroke();
      }
      c.shadowBlur = 0;
      c.fillStyle = `rgba(255,205,110,${0.16 + pulse * 0.12})`;
      c.beginPath(); c.arc(0, 0, player.radius * 0.72, 0, Math.PI * 2); c.fill();
      c.restore();

      if (player.mastodonStampedeActive) {
        const dashPulse = 0.5 + 0.5 * Math.sin(this.time * 18);
        c.save();
        c.translate(sx, drawSy);
        c.rotate(player.angle);
        c.strokeStyle = `rgba(255,236,188,${0.7 + dashPulse * 0.25})`;
        c.shadowColor = 'rgba(255,153,40,0.95)'; c.shadowBlur = 18;
        c.lineWidth = Math.max(2, player.radius * 0.11);
        c.beginPath(); c.moveTo(player.radius * 0.35, -player.radius * 0.78); c.lineTo(player.radius * 1.8, 0); c.lineTo(player.radius * 0.35, player.radius * 0.78); c.stroke();
        c.restore();
      }
    }

    // ===== MAGLOCK field — yellow containment ring held around the tank =====
    if (player.maglockActive) {
      const fieldR = GADGET_TUNING.MAGLOCK_RADIUS;
      const pulse = 0.5 + 0.5 * Math.sin((player.maglockPulse ?? 0) * Math.PI * 2);
      const grad = c.createRadialGradient(sx, drawSy, fieldR * 0.2, sx, drawSy, fieldR);
      grad.addColorStop(0, 'rgba(242,213,0,0)');
      grad.addColorStop(0.75, `rgba(242,213,0,${0.05 + pulse * 0.04})`);
      grad.addColorStop(1, `rgba(242,213,0,${0.14 + pulse * 0.08})`);
      c.fillStyle = grad;
      c.beginPath();
      c.arc(sx, drawSy, fieldR, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = `rgba(242,213,0,${0.4 + pulse * 0.25})`;
      c.lineWidth = 2;
      c.setLineDash([10, 8]);
      c.lineDashOffset = -this.time * 40;
      c.beginPath();
      c.arc(sx, drawSy, fieldR, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      // inward-drawn field arrows
      const spokes = 10;
      c.strokeStyle = `rgba(255,232,90,${0.35 + pulse * 0.2})`;
      c.lineWidth = 1.5;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + this.time * 0.6;
        const rOut = fieldR * (0.62 + pulse * 0.05);
        const rIn = fieldR * 0.42;
        c.beginPath();
        c.moveTo(sx + Math.cos(a) * rOut, drawSy + Math.sin(a) * rOut);
        c.lineTo(sx + Math.cos(a) * rIn, drawSy + Math.sin(a) * rIn);
        c.stroke();
      }
      // Gadget pass — counter-rotating inner containment band
      c.strokeStyle = `rgba(255,240,150,${0.22 + pulse * 0.16})`;
      c.lineWidth = 1;
      c.setLineDash([5, 12]);
      c.lineDashOffset = this.time * 62;
      c.beginPath();
      c.arc(sx, drawSy, fieldR * 0.74, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      // Magnetic arc crackle skipping around the perimeter
      const arcs = 5;
      c.lineWidth = 1.4;
      for (let i = 0; i < arcs; i++) {
        const seed = Math.sin(this.time * 7 + i * 2.3);
        if (seed < 0.35) continue; // intermittent — crackles, not a solid ring
        const a0 = (i / arcs) * Math.PI * 2 + this.time * 1.7;
        const span = 0.16 + seed * 0.2;
        const rr = fieldR * (0.96 + seed * 0.05);
        c.strokeStyle = `rgba(255,248,190,${0.3 + seed * 0.45})`;
        c.shadowColor = 'rgba(242,213,0,0.8)';
        c.shadowBlur = 8;
        c.beginPath();
        c.arc(sx, drawSy, rr, a0, a0 + span);
        c.stroke();
        c.shadowBlur = 0;
      }
      // Yellow magnetic particles streaming inward toward the hull.
      c.fillStyle = 'rgba(242,213,0,0.9)';
      c.shadowColor = 'rgba(242,213,0,0.9)'; c.shadowBlur = 6;
      for (let i = 0; i < 26; i++) {
        const ph = (this.time * 0.55 + i / 26) % 1;
        const a = i * 2.39996 + this.time * 0.9;
        const rr = fieldR * (1 - ph * 0.78);
        c.globalAlpha = Math.sin(ph * Math.PI) * 0.85;
        c.beginPath();
        c.arc(sx + Math.cos(a) * rr, drawSy + Math.sin(a) * rr, 1.6 + ph * 1.6, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1; c.shadowBlur = 0;

    }

    // ===== GRAPPLE — harpoon + physical chain (Gadget pass) =====
    // Three stages, all driven off grappleFlight / grappleTimer / grappleRecoil:
    //   1. FLIGHT   — harpoon head streaks out, chain pays out behind it with slack sag
    //   2. TAUT     — chain snaps straight, vibrates, hull is hauled in; anchor sparks
    //   3. DETACH   — chain whips back to the muzzle and fades out
    if ((player.grappleTimer > 0 || (player.grappleRecoil ?? 0) > 0)
        && player.grappleAnchorX !== undefined && player.grappleAnchorY !== undefined) {
      const [gax, gay] = this.worldToScreen(player.grappleAnchorX, player.grappleAnchorY);
      const muzzleR = player.radius * 0.9;
      const mx = sx + (player.grappleDirX ?? 0) * muzzleR;
      const my = drawSy + (player.grappleDirY ?? 0) * muzzleR;
      const flight = Math.min(1, player.grappleFlight ?? 1);
      const detach = (player.grappleRecoil ?? 0) > 0
        ? 1 - (player.grappleRecoil ?? 0) / GAME_CONSTANTS.GRAPPLE_DETACH_FADE
        : 0;
      // Head position: travels out during flight, reels back during detach.
      const reach = player.grappleTimer > 0 ? flight : 1 - detach;
      const hx = mx + (gax - mx) * reach;
      const hy = my + (gay - my) * reach;
      const taut = player.grappleTimer > 0 && flight >= 1;
      const alpha = player.grappleTimer > 0 ? 1 : Math.max(0, 1 - detach);

      const segLen = Math.hypot(hx - mx, hy - my);
      if (segLen > 2) {
        const ux = (hx - mx) / segLen, uy = (hy - my) / segLen;
        const px = -uy, py = ux;                       // perpendicular for sag / vibration
        const links = GAME_CONSTANTS.GRAPPLE_CHAIN_LINKS;
        // Slack bows the chain while the harpoon is still flying; taut chain only shivers.
        const sag = taut ? 0 : GAME_CONSTANTS.GRAPPLE_CHAIN_SAG * (1 - flight) * 0.9;
        const shiver = taut ? 2.4 : 0;

        // Chain body — drawn twice: dark backing bar, then bright steel highlight.
        const pts: [number, number][] = [];
        for (let i = 0; i <= links; i++) {
          const t = i / links;
          const bow = Math.sin(t * Math.PI) * sag
            + (shiver ? Math.sin(t * 22 + this.time * 46) * shiver * Math.sin(t * Math.PI) : 0);
          pts.push([mx + ux * segLen * t + px * bow, my + uy * segLen * t + py * bow]);
        }
        c.lineCap = 'round';
        c.strokeStyle = `rgba(18,20,18,${0.85 * alpha})`;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i <= links; i++) c.lineTo(pts[i][0], pts[i][1]);
        c.stroke();
        c.strokeStyle = `rgba(190,200,196,${0.9 * alpha})`;
        c.lineWidth = 2;
        c.stroke();
        // Individual links — short cross-ticks so the cable reads as CHAIN, not rope.
        c.strokeStyle = `rgba(232,240,236,${0.55 * alpha})`;
        c.lineWidth = 1;
        for (let i = 1; i < links; i += 2) {
          const [lx, ly] = pts[i];
          c.beginPath();
          c.moveTo(lx + px * 3, ly + py * 3);
          c.lineTo(lx - px * 3, ly - py * 3);
          c.stroke();
        }
        // Taut chain glows hot along its length while it hauls the hull in.
        if (taut) {
          c.strokeStyle = `rgba(255,183,3,${0.45 + 0.25 * Math.sin(this.time * 34)})`;
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(mx, my);
          c.lineTo(hx, hy);
          c.stroke();
        }
        c.lineCap = 'butt';
      }

      // Harpoon head — a stubby amber wedge pointing down-range.
      const headAng = Math.atan2(gay - my, gax - mx);
      c.save();
      c.translate(hx, hy);
      c.rotate(headAng);
      c.fillStyle = `rgba(255,183,3,${alpha})`;
      c.shadowColor = 'rgba(255,183,3,0.9)';
      c.shadowBlur = 10;
      c.beginPath();
      c.moveTo(9, 0);
      c.lineTo(-4, 5);
      c.lineTo(-2, 0);
      c.lineTo(-4, -5);
      c.closePath();
      c.fill();
      c.shadowBlur = 0;
      c.restore();

      // Anchor bite flare — brief burst at the moment the head lands.
      if (taut) {
        const bite = Math.max(0, 1 - (1 - (player.grappleTimer / Math.max(0.001, player.grappleTotal ?? 1))) * 3);
        if (bite > 0) {
          const fr = 10 + (1 - bite) * 26;
          const fg = c.createRadialGradient(gax, gay, 0, gax, gay, fr);
          fg.addColorStop(0, `rgba(255,240,200,${0.55 * bite})`);
          fg.addColorStop(1, 'rgba(255,183,3,0)');
          c.fillStyle = fg;
          c.beginPath();
          c.arc(gax, gay, fr, 0, Math.PI * 2);
          c.fill();
        }
        // Persistent anchor pin so the player can read where they're being pulled.
        c.strokeStyle = `rgba(255,183,3,${0.7 * alpha})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(gax, gay, 7, 0, Math.PI * 2);
        c.stroke();
      }

      // Muzzle spark while the chain is paying out.
      if (player.grappleTimer > 0 && flight < 1) {
        const mg = c.createRadialGradient(mx, my, 0, mx, my, 16);
        mg.addColorStop(0, 'rgba(255,240,200,0.6)');
        mg.addColorStop(1, 'rgba(255,183,3,0)');
        c.fillStyle = mg;
        c.beginPath();
        c.arc(mx, my, 16, 0, Math.PI * 2);
        c.fill();
      }
    }

    // ===== SONAR ping — expanding cyan sweep from the ping origin =====
    if (player.sonarPing > 0) {
      const [psx, psy] = this.worldToScreen(player.sonarPingX, player.sonarPingY);
      const prog = 1 - player.sonarPing / GADGET_TUNING.SONAR_PING_DURATION;
      const r = prog * GADGET_TUNING.SONAR_PING_MAX_R;
      const a = (1 - prog) * 0.6;
      c.strokeStyle = `rgba(0,229,208,${a})`;
      c.lineWidth = 3;
      c.shadowColor = 'rgba(0,229,208,0.8)';
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(psx, psy, r, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = `rgba(0,229,208,${a * 0.5})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(psx, psy, r * 0.6, 0, Math.PI * 2);
      c.stroke();
      c.shadowBlur = 0;

      // Gadget pass — lagging chase ring so the ping reads as a wavefront, not a line
      if (prog > 0.18) {
        c.strokeStyle = `rgba(0,229,208,${a * 0.28})`;
        c.lineWidth = 1;
        c.beginPath();
        c.arc(psx, psy, (prog - 0.18) * GADGET_TUNING.SONAR_PING_MAX_R, 0, Math.PI * 2);
        c.stroke();
      }
      // Radar sweep arm — rotating wedge that paints the swept quadrant
      const sweep = prog * Math.PI * 3.2;
      const wedge = c.createLinearGradient(psx, psy, psx + Math.cos(sweep) * r, psy + Math.sin(sweep) * r);
      wedge.addColorStop(0, `rgba(0,229,208,${a * 0.22})`);
      wedge.addColorStop(1, 'rgba(0,229,208,0)');
      c.fillStyle = wedge;
      c.beginPath();
      c.moveTo(psx, psy);
      c.arc(psx, psy, r, sweep - 0.42, sweep);
      c.closePath();
      c.fill();
      c.strokeStyle = `rgba(140,255,245,${a * 0.6})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(psx, psy);
      c.lineTo(psx + Math.cos(sweep) * r, psy + Math.sin(sweep) * r);
      c.stroke();
      // Cardinal range ticks on the leading edge
      c.strokeStyle = `rgba(0,229,208,${a * 0.7})`;
      c.lineWidth = 2;
      for (let q = 0; q < 4; q++) {
        const ang = q * (Math.PI / 2);
        c.beginPath();
        c.moveTo(psx + Math.cos(ang) * (r - 5), psy + Math.sin(ang) * (r - 5));
        c.lineTo(psx + Math.cos(ang) * (r + 5), psy + Math.sin(ang) * (r + 5));
        c.stroke();
      }
    }

    // ===== FLASHFRAG — fast bright shock ring from the detonation origin =====
    if (player.flashPing > 0) {
      const [fsx, fsy] = this.worldToScreen(player.flashPingX, player.flashPingY);
      const prog = 1 - player.flashPing / GADGET_TUNING.FLASHFRAG_PING_DURATION;
      const r = prog * GADGET_TUNING.FLASHFRAG_RADIUS;
      const a = (1 - prog);
      const grad = c.createRadialGradient(fsx, fsy, 0, fsx, fsy, r + 1);
      grad.addColorStop(0, `rgba(255,255,255,${a * 0.5})`);
      grad.addColorStop(0.7, `rgba(255,226,74,${a * 0.35})`);
      grad.addColorStop(1, 'rgba(255,226,74,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(fsx, fsy, r + 1, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = `rgba(255,240,180,${a})`;
      c.lineWidth = 3;
      c.shadowColor = 'rgba(255,226,74,0.9)';
      c.shadowBlur = 16;
      c.beginPath();
      c.arc(fsx, fsy, r, 0, Math.PI * 2);
      c.stroke();
      c.shadowBlur = 0;

      // Gadget pass — blown-out white core on the first instants of detonation
      if (prog < 0.35) {
        const core = (1 - prog / 0.35);
        const cg = c.createRadialGradient(fsx, fsy, 0, fsx, fsy, r * 0.55 + 10);
        cg.addColorStop(0, `rgba(255,255,255,${core * 0.9})`);
        cg.addColorStop(0.5, `rgba(255,250,220,${core * 0.45})`);
        cg.addColorStop(1, 'rgba(255,226,74,0)');
        c.fillStyle = cg;
        c.beginPath();
        c.arc(fsx, fsy, r * 0.55 + 10, 0, Math.PI * 2);
        c.fill();
      }
      // Shrapnel lances thrown out past the shock front
      c.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + 0.26;
        const jitter = 0.72 + ((i * 37) % 11) / 22;
        const r0 = r * 0.7;
        const r1 = r * (1.04 + 0.22 * jitter);
        c.strokeStyle = `rgba(255,236,150,${a * 0.75 * jitter})`;
        c.lineWidth = 2 * a + 0.4;
        c.beginPath();
        c.moveTo(fsx + Math.cos(ang) * r0, fsy + Math.sin(ang) * r0);
        c.lineTo(fsx + Math.cos(ang) * r1, fsy + Math.sin(ang) * r1);
        c.stroke();
      }
      c.lineCap = 'butt';
    }

    // ===== BULWARK brace ring — green deflector shell while charge cell holds =====
    if (player.bulwarkActive) {
      const pulse = 0.5 + 0.5 * Math.sin((player.bulwarkPulse ?? 0) * Math.PI * 2);
      const ringR = player.radius * (1.55 + pulse * 0.12);
      const grad = c.createRadialGradient(sx, drawSy, ringR * 0.55, sx, drawSy, ringR);
      grad.addColorStop(0, 'rgba(57,255,138,0)');
      grad.addColorStop(0.7, `rgba(57,255,138,${0.10 + pulse * 0.08})`);
      grad.addColorStop(1, `rgba(57,255,138,${0.32 + pulse * 0.2})`);
      c.fillStyle = grad;
      c.beginPath();
      c.arc(sx, drawSy, ringR, 0, Math.PI * 2);
      c.fill();
      // hex-plate deflector arc
      c.strokeStyle = `rgba(57,255,138,${0.6 + pulse * 0.3})`;
      c.lineWidth = 2;
      c.shadowColor = 'rgba(57,255,138,0.8)';
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(sx, drawSy, ringR, 0, Math.PI * 2);
      c.stroke();
      // rotating registration ticks
      const ticks = 8;
      for (let i = 0; i < ticks; i++) {
        const a = (i / ticks) * Math.PI * 2 + player.bulwarkPulse * Math.PI * 2;
        const x1 = sx + Math.cos(a) * (ringR - 3);
        const y1 = drawSy + Math.sin(a) * (ringR - 3);
        const x2 = sx + Math.cos(a) * (ringR + 3);
        const y2 = drawSy + Math.sin(a) * (ringR + 3);
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }
      c.shadowBlur = 0;
    }

    // Fiery descent glow — radial aura beneath the falling tank
    if (entrance && entrance.glow > 0.01) {
      const g = entrance.glow;
      const glowR = player.radius * (2.4 + g * 1.6);
      const grad = c.createRadialGradient(sx, drawSy, 0, sx, drawSy, glowR);
      grad.addColorStop(0, `rgba(255, 210, 120, ${0.55 * g})`);
      grad.addColorStop(0.4, `rgba(255, 110, 30, ${0.4 * g})`);
      grad.addColorStop(1, 'rgba(255, 60, 0, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(sx, drawSy, glowR, 0, Math.PI * 2);
      c.fill();
    }

    // Select tank visual: Overdrive×Bloodlust matrix
    // BLACK rig (SIR ROBOTKILLER) uses its own enemy-industrial procedural chassis
    // and never the malice sprite, so the forbidden reskin always reads through.
    const isBlackRig = rigId === 'BLACK';
    let tank: TankVisual;
    if (isBlackRig) {
      tank = PLAYER_TANK_BLACK;
    } else if (player.isOverdriveActive && player.bloodlustActive) {
      tank = PLAYER_TANK_OVERDRIVE_BLOODLUST;
    } else if (player.isOverdriveActive) {
      tank = PLAYER_TANK_OVERDRIVE;
    } else if (player.bloodlustActive) {
      tank = PLAYER_TANK_BLOODLUST;
    } else {
      tank = PLAYER_TANK;
    }

    // Overdrive barrel glow — pulsing energy ring at barrel tip
    if (player.isOverdriveActive) {
      const barrelTipX = player.x + Math.cos(player.angle) * (tank.barrelLength + 4);
      const barrelTipY = player.y + Math.sin(player.angle) * (tank.barrelLength + 4);
      const [btsx, btsy] = this.worldToScreen(barrelTipX, barrelTipY);
      const pulse = 0.5 + Math.sin(this.time * 12) * 0.35;
      const glowR = 8 + pulse * 4;
      const grad = c.createRadialGradient(btsx, btsy, 0, btsx, btsy, glowR);
      grad.addColorStop(0, `rgba(255, 150, 0, ${0.6 * pulse})`);
      grad.addColorStop(0.5, `rgba(255, 80, 0, ${0.3 * pulse})`);
      grad.addColorStop(1, 'rgba(255, 60, 0, 0)');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(btsx, btsy, glowR, 0, Math.PI * 2);
      c.fill();

      // Hull energy pulse ring
      const hullPulse = 0.4 + Math.sin(this.time * 8) * 0.3;
      c.strokeStyle = `rgba(255, 120, 0, ${hullPulse * 0.4})`;
      c.lineWidth = 2;
      const ringR = player.radius + 6 + Math.sin(this.time * 6) * 3;
      c.beginPath();
      c.arc(sx, sy, ringR, 0, Math.PI * 2);
      c.stroke();
    }

    // I-frame flash
    if (player.iFrames && Math.floor(this.time * 20) % 2 === 0) {
      c.globalAlpha = 0.4;
    }

    // Dash afterimages — wider, more dramatic (layer count scales with quality)
    if (player.isDashing) {
      // DEATH BLOSSOM is UFO-only — no hull ghosts (the saucer is drawn by drawDeathBlossom).
      const ghostCount = rigId === 'DEATHBLOSSOM' ? 0 : Math.max(1, Math.round(PLAYER_DASH_VISUAL.afterimageCount * this.afterimageMult));
      for (let i = 1; i <= ghostCount; i++) {
        const t = i / ghostCount;
        const ax = player.x - player.dashDirX * player.dashSpeed * 0.025 * i;
        const ay = player.y - player.dashDirY * player.dashSpeed * 0.025 * i;
        const [asx, asy] = this.worldToScreen(ax, ay);
        c.globalAlpha = PLAYER_DASH_VISUAL.afterimageAlpha * (1 - t) * 0.7;
        if (isBlackRig || !this.drawPlayerSprite(asx, asy, player.angle, player.radius, { bloodlust: player.bloodlustActive, overdrive: player.isOverdriveActive })) {
          this.drawTank(asx, asy, player.angle, player.radius, tank, 0, 0, 0, player.mawOpenAmount ?? 0);
        }
      }
      c.globalAlpha = 1;

      // Dash trail — state-driven preset ribbon + sparks.
      // Overdrive = Ember Short, Bloodlust = Axe Blood, default = Toxic Green.
      const preset = player.isOverdriveActive
        ? PLAYER_DASH_VISUAL.dashTrailPresets.EMBER_SHORT
        : player.bloodlustActive
          ? PLAYER_DASH_VISUAL.dashTrailPresets.AXE_BLOOD
          : PLAYER_DASH_VISUAL.dashTrailPresets.TOXIC_GREEN;
      const trailLen = 92;
      const bx = player.x - player.dashDirX * trailLen;
      const by = player.y - player.dashDirY * trailLen;
      const [tsx, tsy] = this.worldToScreen(player.x, player.y);
      const [tex, tey] = this.worldToScreen(bx, by);
      // Soft outer halo
      const glowGrad = c.createLinearGradient(tsx, tsy, tex, tey);
      glowGrad.addColorStop(0, preset.glow);
      glowGrad.addColorStop(1, preset.edge);
      c.strokeStyle = glowGrad;
      c.lineWidth = PLAYER_DASH_VISUAL.dashLineWidth + 9;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(tsx, tsy);
      c.lineTo(tex, tey);
      c.stroke();
      // Bright inner core
      const coreGrad = c.createLinearGradient(tsx, tsy, tex, tey);
      coreGrad.addColorStop(0, preset.core);
      coreGrad.addColorStop(1, preset.edge);
      c.strokeStyle = coreGrad;
      c.lineWidth = PLAYER_DASH_VISUAL.dashLineWidth;
      c.beginPath();
      c.moveTo(tsx, tsy);
      c.lineTo(tex, tey);
      c.stroke();
      c.lineCap = 'butt';
      // Trail sparks — a few flecks kicked perpendicular to the dash axis
      const dirLen = Math.hypot(tex - tsx, tey - tsy) || 1;
      const ndx = (tex - tsx) / dirLen, ndy = (tey - tsy) / dirLen;
      const perpX = -player.dashDirY, perpY = player.dashDirX;
      const sparkN = 5;
      for (let s = 0; s < sparkN; s++) {
        const along = (s + 0.5) / sparkN;
        const jit = Math.sin(this.time * 30 + s * 12.9898) * 0.5 + 0.5;
        const spread = (jit - 0.5) * 22;
        const px = player.x - player.dashDirX * trailLen * along + perpX * spread;
        const py = player.y - player.dashDirY * trailLen * along + perpY * spread;
        const [spx, spy] = this.worldToScreen(px, py);
        const len = 4 + jit * 6;
        c.strokeStyle = preset.core;
        c.globalAlpha = (1 - along) * 0.8;
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(spx, spy);
        c.lineTo(spx + ndx * len, spy + ndy * len);
        c.stroke();
      }
      c.globalAlpha = 1;
    }

    // ===== GROUND CONTACT SHADOW — grounds the chassis so it reads as a heavy
    // object sitting on the arena floor, not a sprite floating over it. Soft dark
    // ellipse offset slightly down-forward of the hull, sized to the radius and
    // faded in as the tank lands (drawScale) during the entrance descent. =====
    if (player.alive) {
      const shR = player.radius * drawScale;
      const shGround = 0.28 + 0.72 * Math.min(1, drawScale); // tightens as it lands
      const shY = drawSy + shR * 0.30;
      c.save();
      c.translate(sx, shY);
      c.scale(1.06, 0.52);
      const sg = c.createRadialGradient(0, 0, shR * 0.15, 0, 0, shR * 1.15);
      sg.addColorStop(0, `rgba(0,0,0,${0.42 * shGround})`);
      sg.addColorStop(0.62, `rgba(0,0,0,${0.24 * shGround})`);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(0, 0, shR * 1.15, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // ===== ENGINE RUMBLE — a heavy tracked chassis never sits perfectly still.
    // A tiny high-frequency jitter (sub-pixel at idle, ~1px under load) applied
    // to the hull draw only (never the auras/shadow) so the tank feels like it is
    // idling a big engine and shuddering under throttle. Purely cosmetic; does not
    // touch movement physics, so speed/dash/wind-up are unaffected. =====
    const _rumbleAmp = 0.22 + (player.throttle ?? 0) * 0.85 + (player.isDashing ? 0.6 : 0);
    const _hullX = sx + Math.sin(this.time * 47.3) * _rumbleAmp * 0.5;
    const _hullY = drawSy + Math.sin(this.time * 41.7 + 1.7) * _rumbleAmp;

    // Malice Feed state: hull integrity drives damage staging; heat + active
    // kill-chain drive the core's combat intensity (idle -> ravenous).
    const feedState: TankFeedState = {
      hpRatio: player.maxHp > 0 ? player.hp / player.maxHp : 1,
      combat: Math.min(1, Math.max(
        player.heat / GAME_CONSTANTS.HEAT_CRITICAL,
        Math.min((player.chainCount ?? 0) / 5, 1)
      )),
      bloodlust: player.bloodlustActive,
      overdrive: player.isOverdriveActive,
    };
    // Tread surface speed: forward speed ± turn rate × track gauge (differential steer).
    {
      const tdt = this._treadLastT < 0 ? 0 : Math.min(0.1, Math.max(0, this.time - this._treadLastT));
      let dA = player.angle - this._treadLastAngle;
      while (dA > Math.PI) dA -= Math.PI * 2;
      while (dA < -Math.PI) dA += Math.PI * 2;
      this._treadLastT = this.time;
      this._treadLastAngle = player.angle;
      if (tdt > 0 && player.alive) {
        const fwd = (player.vx ?? 0) * Math.cos(player.angle) + (player.vy ?? 0) * Math.sin(player.angle);
        const omega = dA / tdt;
        const gauge = player.radius * 0.9;
        const imgPerWorld = Math.max(this.playerSpriteW, this.playerSpriteH) / Math.max(1, player.radius * Renderer.PLAYER_SPRITE_SCALE);
        const cap = 900;
        const vL = Math.max(-cap, Math.min(cap, fwd + omega * gauge));
        const vR = Math.max(-cap, Math.min(cap, fwd - omega * gauge));
        this._treadPhaseL = (this._treadPhaseL + vL * tdt * imgPerWorld) % 3200;
        this._treadPhaseR = (this._treadPhaseR + vR * tdt * imgPerWorld) % 3200;
      }
    }
    let _glowFeed = feedState.combat * 0.45;
    if (feedState.bloodlust) _glowFeed = Math.max(_glowFeed, 0.7);
    if (feedState.overdrive) _glowFeed = 1;
    const modelLive: PlayerModelLive = {
      treadL: this._treadPhaseL,
      treadR: this._treadPhaseR,
      feed: _glowFeed,
      maw: player.mawOpenAmount ?? 0,
      hpRatio: feedState.hpRatio,
    };
    // DEATH BLOSSOM — UFO only: the tank hull is not drawn at all.
    if (rigId !== 'DEATHBLOSSOM' && (isBlackRig || !this.drawPlayerSprite(_hullX, _hullY, player.angle, player.radius * drawScale, {
      flash: player.hitFlashTimer,
      recoilX: player.recoilX,
      recoilY: player.recoilY,
      bloodlust: player.bloodlustActive,
      overdrive: player.isOverdriveActive,
      lean: player.hullLean ?? 0,
      stretch: player.hullStretch ?? 0,
      live: player.alive ? modelLive : undefined,
    }))) {
      this.drawTank(_hullX, _hullY, player.angle, player.radius * drawScale, tank, player.hitFlashTimer, player.recoilX, player.recoilY, player.mawOpenAmount ?? 0, feedState, player.hullLean ?? 0, player.hullStretch ?? 0);
    }

    // ===== PER-RIG HULL ATTACHMENTS — distinct hardware silhouette per rig =====
    // Additive overlay drawn on top of the shared hull sprite so every rig reads
    // apart at a glance without replacing the base chassis. BLACK is skipped
    // (its procedural chassis is already unique). Rotated with the hull angle.
    if (rigId && rigId !== 'BLACK' && rigId !== 'DEATHBLOSSOM' && player.alive) {
      this.drawRigAttachments(rigId, _hullX, _hullY, player.angle, player.radius * drawScale, player);
    }
    if (arclightOverclock) {
      c.save();
      c.translate(_hullX, _hullY);
      c.rotate(player.angle);
      const rr = player.radius * drawScale;
      const pulse = 0.62 + Math.sin(this.time * 11) * 0.16;
      c.strokeStyle = `rgba(255,232,52,${pulse})`;
      c.lineWidth = 2;
      c.shadowColor = 'rgba(255,218,32,0.85)';
      c.shadowBlur = 8;
      c.beginPath();
      c.moveTo(-rr * 0.88, -rr * 0.46);
      c.lineTo(-rr * 0.58, -rr * 0.76);
      c.lineTo(rr * 0.58, -rr * 0.76);
      c.lineTo(rr * 0.9, -rr * 0.42);
      c.lineTo(rr * 0.9, rr * 0.42);
      c.lineTo(rr * 0.58, rr * 0.76);
      c.lineTo(-rr * 0.58, rr * 0.76);
      c.lineTo(-rr * 0.88, rr * 0.46);
      c.closePath();
      c.stroke();
      c.shadowBlur = 0;
      c.strokeStyle = `rgba(255,250,194,${0.35 + pulse * 0.25})`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-rr * 0.42, -rr * 0.18);
      c.lineTo(rr * 0.42, -rr * 0.18);
      c.moveTo(-rr * 0.42, rr * 0.18);
      c.lineTo(rr * 0.42, rr * 0.18);
      c.stroke();
      c.restore();
    }
    c.globalAlpha = 1;
  }

  // ========================
  // TREAD TRAIL (floor decal)
  // ========================
  // Twin parallel track marks stamped onto the arena floor as the tank drives, so
  // a heavy tracked vehicle leaves a physical wake instead of gliding. Each stamp
  // is a short dark bar under each tread; they fade over their life. Drawn beneath
  // all entities (floor decal layer). Cheap: two rounded bars per stamp, culled.
  drawTreadTrail(stamps: { x: number; y: number; dx: number; dy: number; life: number; maxLife: number; w: number }[]) {
    if (!stamps.length) return;
    const c = this.ctx;
    c.save();
    c.lineCap = 'round';
    for (const s of stamps) {
      if (!this.isOnScreen(s.x, s.y, 40)) continue;
      const t = Math.max(0, s.life / s.maxLife);
      const perpX = -s.dy, perpY = s.dx;               // across the travel line
      const half = s.w * 0.5;                            // track gauge (half-spacing)
      const segLen = 5.2;
      const ax = s.dx * segLen, ay = s.dy * segLen;     // stamp elongated along travel
      c.lineWidth = 3.1;
      c.strokeStyle = `rgba(12,10,9,${0.34 * t})`;
      for (const sd of [-1, 1]) {
        const cx = s.x + perpX * half * sd;
        const cy = s.y + perpY * half * sd;
        const [x1, y1] = this.worldToScreen(cx - ax * 0.5, cy - ay * 0.5);
        const [x2, y2] = this.worldToScreen(cx + ax * 0.5, cy + ay * 0.5);
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      }
    }
    c.lineCap = 'butt';
    c.restore();
  }

  // ============================================================
  // JUICE PASS (2026-09-17) — UNIVERSAL MENU AMBIENT UIFX
  // ============================================================
  // Drawn on every NAV screen (injected from renderFrame). Ambient rising embers
  // give the static menus life; a click anywhere throws a spark burst + shock ring.
  // Computes its OWN dt because updateTime() is not ticked on most menu pages.
  private _makeEmber(w: number, y: number) {
    return {
      x: Math.random() * w,
      y,
      vx: (Math.random() - 0.5) * 10,
      vy: -(10 + Math.random() * 26),
      life: 0,
      max: 3 + Math.random() * 4,
      size: 0.8 + Math.random() * 1.8,
      warm: Math.random() < 0.72,
    };
  }

  private _spawnClickBurst(x: number, y: number) {
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.5;
      const spd = 120 + Math.random() * 160;
      this._uiSparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.34 + Math.random() * 0.16,
        max: 0.5,
        col: Math.random() < 0.6 ? 'rgba(255,183,3,A)' : 'rgba(57,255,138,A)',
      });
    }
    this._uiRings.push({ x, y, life: 0.42, max: 0.42, col: 'rgba(255,183,3,A)' });
  }

  drawMenuAmbient() {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const now = performance.now() / 1000;
    let dt = now - this._uiLastT;
    if (!(dt > 0) || dt > 0.05) dt = 0.016;
    this._uiLastT = now;

    const targetEmbers = this.bloomOn ? 30 : 16;
    if (!this._uiSeeded) {
      for (let i = 0; i < targetEmbers; i++) {
        const e = this._makeEmber(w, Math.random() * h);
        e.life = Math.random() * e.max;
        this._uiEmbers.push(e);
      }
      this._uiSeeded = true;
    }
    while (this._uiEmbers.length < targetEmbers) this._uiEmbers.push(this._makeEmber(w, h + 10));

    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const e of this._uiEmbers) {
      e.life += dt;
      e.x += (e.vx + Math.sin((now + e.max) * 1.3) * 6) * dt;
      e.y += e.vy * dt;
      if (e.life >= e.max || e.y < -12) {
        const ne = this._makeEmber(w, h + 8);
        Object.assign(e, ne);
        continue;
      }
      const prog = Math.min(1, e.life / e.max);
      const alpha = Math.sin(prog * Math.PI) * 0.5;
      if (alpha <= 0.01) continue;
      const col = e.warm ? '255,183,3' : '57,255,138';
      c.beginPath();
      c.fillStyle = `rgba(${col},${alpha.toFixed(3)})`;
      c.shadowColor = `rgba(${col},${(alpha * 0.8).toFixed(3)})`;
      c.shadowBlur = 6;
      c.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      c.fill();
    }
    c.shadowBlur = 0;

    // click burst on rising edge of mouse-down
    if (this.mouseDown && !this._uiPrevDown && this._uiMouseX > -900) {
      this._spawnClickBurst(this._uiMouseX, this._uiMouseY);
    }
    this._uiPrevDown = this.mouseDown;

    // sparks
    for (let i = this._uiSparks.length - 1; i >= 0; i--) {
      const s = this._uiSparks[i];
      s.life -= dt;
      if (s.life <= 0) { this._uiSparks.splice(i, 1); continue; }
      s.vx *= 0.90;
      s.vy = s.vy * 0.90 + 220 * dt;
      const px = s.x, py = s.y;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const a = Math.min(1, s.life / s.max);
      c.strokeStyle = s.col.replace('A', (a * 0.9).toFixed(3));
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(s.x, s.y);
      c.stroke();
    }
    // rings
    for (let i = this._uiRings.length - 1; i >= 0; i--) {
      const rg = this._uiRings[i];
      rg.life -= dt;
      if (rg.life <= 0) { this._uiRings.splice(i, 1); continue; }
      const lf = rg.life / rg.max;
      const rad = (1 - lf) * 34 + 6;
      c.strokeStyle = rg.col.replace('A', (lf * 0.5).toFixed(3));
      c.lineWidth = 2;
      c.beginPath();
      c.arc(rg.x, rg.y, rad, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  // Physical ON/OFF toggle switch (replaces the old status dots in Settings).
  // Eases switchAnim[key] toward the target so the knob slides + the track colour
  // crossfades. frameDelta works here as a constant step even on frozen-time menus.
  drawToggleSwitch(cx: number, cy: number, on: boolean, key: string) {
    const c = this.ctx;
    const tw = 46, th = 22, r = 11;
    const x = cx - tw / 2, y = cy - th / 2;
    const target = on ? 1 : 0;
    const cur = this.switchAnim[key] ?? target;
    const p = cur + (target - cur) * Math.min(1, this.frameDelta * 16 || 0.2);
    this.switchAnim[key] = p;

    c.save();
    // track
    const on_r = 57, on_g = 255, on_b = 138;
    const off_r = 150, off_g = 60, off_b = 60;
    const tr = Math.round(off_r + (on_r - off_r) * p);
    const tg = Math.round(off_g + (on_g - off_g) * p);
    const tb = Math.round(off_b + (on_b - off_b) * p);
    this.roundRect(c, x, y, tw, th, r);
    c.fillStyle = `rgba(${tr},${tg},${tb},0.28)`;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = `rgba(${tr},${tg},${tb},0.9)`;
    c.stroke();
    // knob
    const kx = x + r + (tw - th) * p;
    c.beginPath();
    c.shadowColor = `rgba(${on_r},${on_g},${on_b},${(0.7 * p).toFixed(3)})`;
    c.shadowBlur = 9 * p;
    c.fillStyle = p > 0.5 ? '#DFFFEA' : '#d8d8d8';
    c.arc(kx, cy, r - 3.5, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    // micro-label
    c.font = `bold 8px ${UI_THEME.fontFamily}`;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.fillStyle = p > 0.5 ? 'rgba(57,255,138,0.95)' : 'rgba(255,120,120,0.85)';
    c.fillText(p > 0.5 ? 'ON' : 'OFF', cx, y - 7);
    c.restore();
  }

  // ========================
  // PER-RIG HULL ATTACHMENTS
  // ========================
  // Draws a distinct piece of hull-mounted hardware for each rig, in the rig's
  // accent colour, rotated to the hull facing. Purely additive silhouette layer
  // over the shared sprite so rigs read apart instantly. Cheap: a handful of
  // paths per rig, no gradients on the hot path except tiny glow nodes.
  private drawRigAttachments(rigId: RigId, sx: number, sy: number, angle: number, r: number, player: Player) {
    const c = this.ctx;
    const accent = RIG_IDENTITIES[rigId]?.accent ?? '#ffffff';
    const rgb = this.hexToRgb(accent);
    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    // Local frame: +x = forward (barrel dir), +y = right flank.
    switch (rigId) {
      case 'SARGE': {
        c.fillStyle = 'rgba(207,78,17,0.82)'; c.strokeStyle = '#FFB52E'; c.lineWidth = Math.max(1.4, r * 0.055);
        c.beginPath(); c.moveTo(-r * 0.48, -r * 0.38); c.lineTo(r * 0.23, -r * 0.49); c.lineTo(r * 0.48, 0); c.lineTo(r * 0.23, r * 0.49); c.lineTo(-r * 0.48, r * 0.38); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = '#FFD34A'; c.lineWidth = Math.max(1.5, r * 0.075);
        c.beginPath(); c.moveTo(-r * 0.22, -r * 0.31); c.lineTo(r * 0.32, -r * 0.25); c.moveTo(-r * 0.22, r * 0.31); c.lineTo(r * 0.32, r * 0.25); c.stroke();
        c.fillStyle = '#71300F';
        for (const side of [-1, 1]) {
          const turretX = player.sargeTurretsActive ? r * 0.02 : r * 0.17;
          const turretY = side * (player.sargeTurretsActive ? r * 0.82 : r * 0.62);
          c.fillRect(turretX, turretY - r * 0.095, r * 0.72, r * 0.19);
          c.fillStyle = '#FFCA3A'; c.fillRect(turretX + r * 0.43, turretY - r * 0.035, r * 0.20, r * 0.07); c.fillStyle = '#71300F';
          if (player.sargeTurretsActive) {
            c.strokeStyle = 'rgba(255,209,64,0.8)'; c.lineWidth = 2;
            c.beginPath(); c.arc(turretX + r * 0.48, turretY, r * 0.23, 0, Math.PI * 2); c.stroke();
          }
        }
        break;
      }
      case 'MASTODON': {
        c.fillStyle = 'rgba(102,75,45,0.88)'; c.strokeStyle = '#A99B80'; c.lineWidth = Math.max(1.6, r * 0.07);
        for (const side of [-1, 1]) {
          c.beginPath(); c.moveTo(-r * 0.34, side * r * 0.34); c.lineTo(-r * 0.02, side * r * 0.60); c.lineTo(r * 0.43, side * r * 0.46); c.lineTo(r * 0.27, side * r * 0.22); c.closePath(); c.fill(); c.stroke();
          c.strokeStyle = '#D4C7A8'; c.lineWidth = Math.max(2, r * 0.11);
          c.beginPath(); c.moveTo(r * 0.22, side * r * 0.29); c.quadraticCurveTo(r * 0.75, side * r * 0.40, r * 0.83, side * r * 0.04); c.stroke();
          c.strokeStyle = '#A99B80'; c.lineWidth = Math.max(1.6, r * 0.07);
        }
        c.fillStyle = '#3E3428';
        c.fillRect(r * 0.28, -r * 0.34, r * 0.76, r * 0.16);
        c.fillRect(r * 0.28, r * 0.18, r * 0.76, r * 0.16);
        c.fillStyle = '#B9AC91';
        c.fillRect(r * 0.77, -r * 0.30, r * 0.20, r * 0.08);
        c.fillRect(r * 0.77, r * 0.22, r * 0.20, r * 0.08);
        break;
      }
      case 'BLUE': {
        // BULWARK — angular deflector bracket armour on both flanks.
        c.lineJoin = 'miter';
        c.strokeStyle = `rgba(${rgb},0.9)`;
        c.fillStyle = `rgba(${rgb},0.22)`;
        c.lineWidth = Math.max(1.5, r * 0.09);
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(-r * 0.15, s * r * 0.62);
          c.lineTo(r * 0.42, s * r * 0.72);
          c.lineTo(r * 0.52, s * r * 0.50);
          c.lineTo(-r * 0.05, s * r * 0.42);
          c.closePath();
          c.fill();
          c.stroke();
        }
        // Front chevron ram plate
        c.beginPath();
        c.moveTo(r * 0.55, -r * 0.30);
        c.lineTo(r * 0.86, 0);
        c.lineTo(r * 0.55, r * 0.30);
        c.stroke();
        break;
      }
      case 'YELLOW': {
        // ARCLIGHT — shoulder rocket-pod box + sparking tesla node at the rear.
        c.fillStyle = `rgba(${rgb},0.30)`;
        c.strokeStyle = `rgba(${rgb},0.95)`;
        c.lineWidth = Math.max(1.2, r * 0.06);
        // Rocket pod box on the right shoulder
        const bx = -r * 0.05, by = -r * 0.66, bw = r * 0.5, bh = r * 0.34;
        c.beginPath();
        c.rect(bx, by, bw, bh);
        c.fill();
        c.stroke();
        // Tube muzzles
        c.fillStyle = `rgba(${rgb},0.9)`;
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.arc(bx + bw - r * 0.06, by + bh * (0.25 + i * 0.25), r * 0.05, 0, Math.PI * 2);
          c.fill();
        }
        // Sparking tesla node at rear-left
        const spark = 0.5 + 0.5 * Math.sin(this.time * 14 + 1.3);
        const nx = -r * 0.5, ny = r * 0.5;
        const g = c.createRadialGradient(nx, ny, 0, nx, ny, r * (0.28 + spark * 0.12));
        g.addColorStop(0, `rgba(${rgb},${0.5 + spark * 0.4})`);
        g.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = g;
        c.beginPath();
        c.arc(nx, ny, r * (0.28 + spark * 0.12), 0, Math.PI * 2);
        c.fill();
        if (spark > 0.7) {
          c.strokeStyle = `rgba(${rgb},0.9)`;
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(nx, ny);
          c.lineTo(nx + Math.cos(this.time * 40) * r * 0.3, ny + Math.sin(this.time * 40) * r * 0.3);
          c.stroke();
        }
        break;
      }
      case 'RED': {
        // HELLFORGE — twin exhaust stacks at the rear + side ammo drum + heat shimmer.
        c.fillStyle = `rgba(${rgb},0.35)`;
        c.strokeStyle = `rgba(${rgb},0.95)`;
        c.lineWidth = Math.max(1.2, r * 0.06);
        // Twin exhaust stacks (rear)
        for (const s of [-1, 1]) {
          c.beginPath();
          c.rect(-r * 0.78, s * r * 0.18 - r * 0.1, r * 0.22, r * 0.2);
          c.fill();
          c.stroke();
          // Heat shimmer plume
          const heat = 0.5 + 0.5 * Math.sin(this.time * 9 + s);
          const hx = -r * 0.9, hy = s * r * 0.18;
          const hg = c.createRadialGradient(hx, hy, 0, hx, hy, r * (0.22 + heat * 0.12));
          hg.addColorStop(0, `rgba(255,${120 + heat * 60},40,${0.4 + heat * 0.3})`);
          hg.addColorStop(1, 'rgba(255,60,0,0)');
          c.fillStyle = hg;
          c.beginPath();
          c.arc(hx, hy, r * (0.22 + heat * 0.12), 0, Math.PI * 2);
          c.fill();
          c.fillStyle = `rgba(${rgb},0.35)`;
        }
        // Side ammo drum on right flank
        c.beginPath();
        c.arc(r * 0.05, r * 0.62, r * 0.2, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        break;
      }
      case 'PACKHUNTER': {
        // Dorsal sensor mast + blinking beacon tip (companion drone drawn elsewhere).
        c.strokeStyle = `rgba(${rgb},0.9)`;
        c.lineWidth = Math.max(1.4, r * 0.07);
        c.beginPath();
        c.moveTo(-r * 0.3, 0);
        c.lineTo(-r * 0.62, -r * 0.5);
        c.stroke();
        // Cross-bar dish
        c.beginPath();
        c.moveTo(-r * 0.72, -r * 0.42);
        c.lineTo(-r * 0.52, -r * 0.58);
        c.stroke();
        // Blinking beacon
        const blink = 0.5 + 0.5 * Math.sin(this.time * 8);
        c.fillStyle = `rgba(${rgb},${0.4 + blink * 0.6})`;
        c.beginPath();
        c.arc(-r * 0.62, -r * 0.5, r * (0.08 + blink * 0.05), 0, Math.PI * 2);
        c.fill();
        break;
      }
      case 'REVENANT': {
        // Spectral fins — two flickering translucent blades sweeping back from the hull.
        const flick = 0.35 + 0.35 * Math.sin(this.time * 6.5);
        c.fillStyle = `rgba(${rgb},${0.18 + flick * 0.22})`;
        c.strokeStyle = `rgba(${rgb},${0.5 + flick * 0.4})`;
        c.lineWidth = Math.max(1, r * 0.05);
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(-r * 0.1, s * r * 0.35);
          c.lineTo(-r * 0.7, s * r * 0.9);
          c.lineTo(-r * 0.55, s * r * 0.45);
          c.closePath();
          c.fill();
          c.stroke();
        }
        break;
      }
      case 'BEHEMOTH': {
        // Heavy minigun barrel cluster (front) + armoured cowl shoulders.
        // Barrel cluster reads the spin ramp via the player's live spin field.
        const spin = (player as any).__behemothSpin ?? 0;
        // Armoured cowl shoulders
        c.fillStyle = `rgba(${rgb},0.3)`;
        c.strokeStyle = `rgba(${rgb},0.95)`;
        c.lineWidth = Math.max(1.6, r * 0.08);
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(-r * 0.2, s * r * 0.55);
          c.lineTo(r * 0.35, s * r * 0.78);
          c.lineTo(r * 0.45, s * r * 0.5);
          c.lineTo(-r * 0.1, s * r * 0.38);
          c.closePath();
          c.fill();
          c.stroke();
        }
        // Minigun barrel cluster projecting forward
        c.fillStyle = `rgba(${rgb},0.85)`;
        const barrelSpread = r * 0.16;
        const spinOff = Math.sin(this.time * (6 + spin * 30)) * barrelSpread * 0.4;
        for (let i = -1; i <= 1; i++) {
          const off = i * barrelSpread + (i === 0 ? 0 : spinOff * i);
          c.beginPath();
          c.rect(r * 0.5, off - r * 0.05, r * 0.55, r * 0.1);
          c.fill();
        }
        // Barrel shroud ring
        c.strokeStyle = `rgba(${rgb},0.95)`;
        c.lineWidth = Math.max(1.4, r * 0.07);
        c.beginPath();
        c.arc(r * 0.5, 0, r * 0.26, -Math.PI / 2, Math.PI / 2);
        c.stroke();
        // Heat charge glow when spun up
        if (spin > 0.05) {
          const gg = c.createRadialGradient(r * 1.0, 0, 0, r * 1.0, 0, r * (0.2 + spin * 0.3));
          gg.addColorStop(0, `rgba(255,180,60,${0.3 + spin * 0.4})`);
          gg.addColorStop(1, 'rgba(255,120,0,0)');
          c.fillStyle = gg;
          c.beginPath();
          c.arc(r * 1.0, 0, r * (0.2 + spin * 0.3), 0, Math.PI * 2);
          c.fill();
        }
        break;
      }
      case 'THORN': {
        // THORN "STORMBRINGER" — a weaponised thorn bush: barbed spikes bristling
        // from both flanks, twin forward rocket pods, and a broad central bullet-hell
        // emitter with a hot-pink core. Matches the design sketch silhouette.
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 7);
        // --- Barbed thorn spikes along both flanks (the signature silhouette) ---
        c.fillStyle = `rgba(${rgb},0.85)`;
        c.lineJoin = 'miter';
        for (const s of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const bx = r * (0.34 - i * 0.28);      // front -> rear along the flank
            const by = s * r * 0.5;
            const len = r * (0.28 - i * 0.035);
            c.beginPath();
            c.moveTo(bx - r * 0.09, by);
            c.lineTo(bx + r * 0.09, by);
            c.lineTo(bx, by + s * len);            // spike tip pointing outward
            c.closePath();
            c.fill();
          }
        }
        // --- Twin forward rocket pods on both shoulders ---
        c.strokeStyle = `rgba(${rgb},0.95)`;
        c.lineWidth = Math.max(1.2, r * 0.06);
        for (const s of [-1, 1]) {
          const px = r * 0.1, py = s * r * 0.42, pw = r * 0.46, ph = r * 0.3;
          c.fillStyle = `rgba(${rgb},0.32)`;
          c.beginPath();
          c.rect(px, py - ph / 2, pw, ph);
          c.fill();
          c.stroke();
          // two tube muzzles facing forward
          c.fillStyle = `rgba(${rgb},0.95)`;
          for (let i = 0; i < 2; i++) {
            c.beginPath();
            c.arc(px + pw - r * 0.05, py - ph * 0.22 + i * ph * 0.44, r * 0.05, 0, Math.PI * 2);
            c.fill();
          }
        }
        // --- Central forward bullet-hell emitter housing ---
        c.fillStyle = `rgba(${rgb},0.4)`;
        c.strokeStyle = `rgba(${rgb},1)`;
        c.lineWidth = Math.max(1.4, r * 0.07);
        c.beginPath();
        c.moveTo(r * 0.2, -r * 0.26);
        c.lineTo(r * 0.78, -r * 0.16);
        c.lineTo(r * 0.92, 0);
        c.lineTo(r * 0.78, r * 0.16);
        c.lineTo(r * 0.2, r * 0.26);
        c.closePath();
        c.fill();
        c.stroke();
        // hot-pink core glow at the emitter mouth
        const cxg = r * 0.88, cyg = 0;
        const cg = c.createRadialGradient(cxg, cyg, 0, cxg, cyg, r * (0.22 + pulse * 0.14));
        cg.addColorStop(0, `rgba(255,120,210,${0.55 + pulse * 0.35})`);
        cg.addColorStop(1, 'rgba(255,45,155,0)');
        c.fillStyle = cg;
        c.beginPath();
        c.arc(cxg, cyg, r * (0.22 + pulse * 0.14), 0, Math.PI * 2);
        c.fill();
        break;
      }
      case 'TEMPEST': {
        // CONDUCTOR — twin tesla coils on the shoulders, a forward emitter prong,
        // and a charged crackle across the fangs. Recent-arc energy (__arcCharge)
        // heats the coils; MONSOON (__arcMonsoon) wraps the hull in a storm shell.
        const charge = (player as any).__arcCharge ?? 0;
        const monsoon = (player as any).__arcMonsoon ?? 0;
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 9);
        // Shoulder tesla coils
        c.strokeStyle = `rgba(${rgb},0.95)`;
        c.lineWidth = Math.max(1.4, r * 0.07);
        for (const s of [-1, 1]) {
          const cx = -r * 0.05, cy = s * r * 0.5;
          c.fillStyle = `rgba(${rgb},0.3)`;
          c.beginPath();
          c.rect(cx - r * 0.12, cy - r * 0.12, r * 0.24, r * 0.24);
          c.fill();
          c.stroke();
          // coil rings
          for (let i = 0; i < 3; i++) {
            c.beginPath();
            c.arc(cx, cy, r * (0.05 + i * 0.045), 0, Math.PI * 2);
            c.stroke();
          }
          // charged orb on top
          const orbA = 0.35 + charge * 0.55 + pulse * 0.1;
          const og = c.createRadialGradient(cx, cy, 0, cx, cy, r * 0.2);
          og.addColorStop(0, `rgba(200,240,255,${orbA})`);
          og.addColorStop(1, 'rgba(58,200,255,0)');
          c.fillStyle = og;
          c.beginPath(); c.arc(cx, cy, r * 0.2, 0, Math.PI * 2); c.fill();
        }
        // Forward emitter prong
        c.fillStyle = `rgba(${rgb},0.85)`;
        c.beginPath();
        c.moveTo(r * 0.45, -r * 0.1);
        c.lineTo(r * 1.05, 0);
        c.lineTo(r * 0.45, r * 0.1);
        c.closePath();
        c.fill();
        // Charged crackle at the emitter mouth (scales with recent arcs)
        if (charge > 0.02) {
          const ex = r * 1.05, ey = 0;
          const eg = c.createRadialGradient(ex, ey, 0, ex, ey, r * (0.18 + charge * 0.3));
          eg.addColorStop(0, `rgba(220,246,255,${0.4 + charge * 0.5})`);
          eg.addColorStop(1, 'rgba(58,200,255,0)');
          c.fillStyle = eg;
          c.beginPath(); c.arc(ex, ey, r * (0.18 + charge * 0.3), 0, Math.PI * 2); c.fill();
        }
        // MONSOON storm-shell — a crackling charged envelope around the whole hull.
        if (monsoon > 0) {
          const shellR = r * (1.25 + 0.12 * pulse);
          c.globalAlpha = 0.5 * monsoon + 0.15 * pulse;
          c.strokeStyle = '#3AC8FF';
          c.lineWidth = Math.max(2, r * 0.1);
          c.beginPath(); c.arc(0, 0, shellR, 0, Math.PI * 2); c.stroke();
          // orbiting arc nodes
          c.globalAlpha = 0.8 * monsoon;
          c.fillStyle = '#e8fbff';
          for (let i = 0; i < 5; i++) {
            const na = this.time * 2.2 + (i / 5) * Math.PI * 2;
            c.beginPath();
            c.arc(Math.cos(na) * shellR, Math.sin(na) * shellR, r * 0.07, 0, Math.PI * 2);
            c.fill();
          }
          c.globalAlpha = 1;
        }
        break;
      }
      case 'JACKAL': {
        // MARKSMAN — a long rail housing on top that GLOWS as it charges toward
        // ready (__jackalRailCharge), a permanent flank DRONE that goes dark the
        // instant the rail fires (__jackalDroneGate 0), and twin side-guard pods.
        const railCharge = (player as any).__jackalRailCharge ?? 0;
        const gate = (player as any).__jackalDroneGate ?? 1;
        const droneAngle = (player as any).__jackalDroneAngle ?? 0;
        // Side-guard pods (the lock-on launchers)
        c.fillStyle = `rgba(${rgb},0.7)`;
        for (const s of [-1, 1]) {
          c.beginPath();
          c.rect(-r * 0.15, s * r * 0.55 - r * 0.09, r * 0.5, r * 0.18);
          c.fill();
        }
        // Long rail housing along the barrel
        c.fillStyle = `rgba(${rgb},0.9)`;
        c.beginPath();
        c.rect(r * 0.1, -r * 0.11, r * 1.15, r * 0.22);
        c.fill();
        // Charge rails on the housing — heat up violet as the shot approaches ready
        const cg = c.createLinearGradient(r * 0.1, 0, r * 1.25, 0);
        cg.addColorStop(0, `rgba(220,200,255,${0.25 + railCharge * 0.7})`);
        cg.addColorStop(1, `rgba(157,107,255,${0.1 + railCharge * 0.6})`);
        c.strokeStyle = cg;
        c.lineWidth = Math.max(1.4, r * 0.05);
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(r * 0.12, s * r * 0.06);
          c.lineTo(r * 1.22, s * r * 0.06);
          c.stroke();
        }
        // Muzzle glow builds with charge
        if (railCharge > 0.02) {
          const mx = r * 1.28, my = 0;
          const mg = c.createRadialGradient(mx, my, 0, mx, my, r * (0.12 + railCharge * 0.3));
          mg.addColorStop(0, `rgba(230,215,255,${0.35 + railCharge * 0.5})`);
          mg.addColorStop(1, 'rgba(157,107,255,0)');
          c.fillStyle = mg;
          c.beginPath(); c.arc(mx, my, r * (0.12 + railCharge * 0.3), 0, Math.PI * 2); c.fill();
        }
        // Permanent flank drone — orbits the hull; bright when the gate is open,
        // goes dark the instant a rail shot fires (the core rhythm tell).
        // Drawn in hull-local space: undo the barrel rotation so it orbits true.
        c.save();
        c.rotate(-angle);
        const dr = r * 0.9;
        const dxp = Math.cos(droneAngle) * dr;
        const dyp = Math.sin(droneAngle) * dr;
        const droneA = gate ? 1 : 0.28;
        c.globalAlpha = droneA;
        c.fillStyle = '#C9B6FF';
        c.beginPath();
        c.arc(dxp, dyp, r * 0.16, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = `rgba(${rgb},0.9)`;
        c.beginPath();
        c.arc(dxp, dyp, r * 0.1, 0, Math.PI * 2);
        c.fill();
        if (gate) {
          const dg = c.createRadialGradient(dxp, dyp, 0, dxp, dyp, r * 0.34);
          dg.addColorStop(0, 'rgba(157,107,255,0.5)');
          dg.addColorStop(1, 'rgba(157,107,255,0)');
          c.fillStyle = dg;
          c.beginPath(); c.arc(dxp, dyp, r * 0.34, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        c.restore();
        break;
      }
      case 'MONSOON': {
        // CHAIN AND PAIN — twin sonic horns on the flanks (pulse with time), a
        // flared emitter dish at the bow and a spooled tether winch at the rear.
        const tPulse = 0.55 + 0.45 * Math.sin(performance.now() / 160);
        c.lineWidth = Math.max(1.2, r * 0.07);
        for (const s of [-1, 1]) {
          // Horn body: narrow at rear, flared toward the front.
          c.fillStyle = `rgba(${rgb},0.75)`;
          c.beginPath();
          c.moveTo(-r * 0.25, s * r * 0.5);
          c.lineTo(r * 0.45, s * r * 0.42);
          c.lineTo(r * 0.62, s * r * 0.78);
          c.lineTo(-r * 0.25, s * r * 0.66);
          c.closePath();
          c.fill();
          // Resonator rings
          c.strokeStyle = `rgba(${rgb},${0.35 + 0.5 * tPulse})`;
          for (let k = 0; k < 3; k++) {
            const hx = -r * 0.1 + k * r * 0.22;
            c.beginPath();
            c.moveTo(hx, s * r * 0.48);
            c.lineTo(hx, s * r * 0.7);
            c.stroke();
          }
        }
        // Bow emitter dish
        c.strokeStyle = `rgba(${rgb},0.95)`;
        c.lineWidth = Math.max(1.5, r * 0.1);
        c.beginPath();
        c.arc(r * 0.55, 0, r * 0.32, -0.9, 0.9);
        c.stroke();
        const dg = c.createRadialGradient(r * 0.75, 0, 0, r * 0.75, 0, r * 0.3);
        dg.addColorStop(0, `rgba(${rgb},${0.45 * tPulse})`);
        dg.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = dg;
        c.beginPath(); c.arc(r * 0.75, 0, r * 0.3, 0, Math.PI * 2); c.fill();
        // Rear tether winch drum + chain links
        c.fillStyle = 'rgba(30,40,44,0.9)';
        c.strokeStyle = `rgba(${rgb},0.9)`;
        c.lineWidth = Math.max(1, r * 0.06);
        c.beginPath(); c.arc(-r * 0.62, 0, r * 0.2, 0, Math.PI * 2); c.fill(); c.stroke();
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + performance.now() / 600;
          c.beginPath();
          c.arc(-r * 0.62 + Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, r * 0.04, 0, Math.PI * 2);
          c.stroke();
        }
        break;
      }
      case 'TYPHON': {
        // BORN FROM THE WELL — a caged singularity core at the rear (accretion arc
        // spins), swept thorn fins at the shoulders and a violet bow lens.
        const now = performance.now() / 1000;
        const live = (player as any).__typhonField ?? 0;
        const pulse = 0.6 + 0.4 * Math.sin(now * 4);
        // Shoulder thorn fins
        c.fillStyle = `rgba(${rgb},${0.35 + 0.3 * live})`;
        c.strokeStyle = `rgba(${rgb},0.9)`;
        c.lineWidth = Math.max(1, r * 0.05);
        for (const s of [-1, 1]) {
          c.beginPath();
          c.moveTo(r * 0.25, s * r * 0.62);
          c.lineTo(-r * 0.35, s * r * 1.02);
          c.lineTo(-r * 0.1, s * r * 0.6);
          c.closePath(); c.fill(); c.stroke();
        }
        // Rear singularity core
        c.fillStyle = 'rgba(6,2,12,0.95)';
        c.beginPath(); c.arc(-r * 0.6, 0, r * 0.24, 0, Math.PI * 2); c.fill();
        c.strokeStyle = `rgba(${rgb},${0.6 + 0.4 * pulse})`;
        c.lineWidth = Math.max(1.2, r * 0.07);
        c.beginPath(); c.arc(-r * 0.6, 0, r * 0.24, now * 3, now * 3 + Math.PI * 1.3); c.stroke();
        c.strokeStyle = `rgba(230,210,255,${0.4 + 0.5 * live})`;
        c.lineWidth = Math.max(1, r * 0.04);
        c.beginPath(); c.arc(-r * 0.6, 0, r * 0.14, -now * 5, -now * 5 + Math.PI); c.stroke();
        // Bow lens
        const lg = c.createRadialGradient(r * 0.7, 0, 0, r * 0.7, 0, r * 0.28);
        lg.addColorStop(0, `rgba(${rgb},${0.5 * pulse})`);
        lg.addColorStop(1, `rgba(${rgb},0)`);
        c.fillStyle = lg;
        c.beginPath(); c.arc(r * 0.7, 0, r * 0.28, 0, Math.PI * 2); c.fill();
        break;
      }
      case 'WULF': {
        // STALKER — cannon pod on a right-flank sidecar clamp; empty clamp when parked.
        const attached = (player as any).__wulfAttached !== false;
        c.strokeStyle = `rgba(${rgb},0.85)`;
        c.lineWidth = Math.max(1, r * 0.05);
        // Clamp arms
        c.beginPath();
        c.moveTo(-r * 0.2, r * 0.62); c.lineTo(-r * 0.2, r * 0.86);
        c.moveTo(r * 0.25, r * 0.62); c.lineTo(r * 0.25, r * 0.86);
        c.stroke();
        if (attached) {
          c.fillStyle = 'rgba(26,30,36,0.95)';
          c.fillRect(-r * 0.45, r * 0.8, r * 0.95, r * 0.34);
          c.strokeRect(-r * 0.45, r * 0.8, r * 0.95, r * 0.34);
          c.fillStyle = `rgba(${rgb},0.9)`;
          c.fillRect(r * 0.5, r * 0.92, r * 0.62, r * 0.1);
          // Scope emitter
          c.fillStyle = 'rgba(255,60,60,0.95)';
          c.beginPath(); c.arc(r * 1.12, r * 0.97, r * 0.05, 0, Math.PI * 2); c.fill();
        }
        // Suppressor can on the hull gun
        c.fillStyle = 'rgba(20,22,26,0.95)';
        c.fillRect(r * 0.75, -r * 0.09, r * 0.4, r * 0.18);
        break;
      }
      case 'FROST': {
        // HUNTER — twin SMG feed + a shoulder flare tube with frost vents.
        const now = performance.now() / 1000;
        c.fillStyle = 'rgba(18,28,36,0.95)';
        c.strokeStyle = `rgba(${rgb},0.9)`;
        c.lineWidth = Math.max(1, r * 0.05);
        // SMG feed drum
        c.beginPath(); c.arc(r * 0.15, 0, r * 0.2, 0, Math.PI * 2); c.fill(); c.stroke();
        // Flare tube (left shoulder)
        c.fillRect(-r * 0.3, -r * 0.92, r * 0.7, r * 0.22);
        c.strokeRect(-r * 0.3, -r * 0.92, r * 0.7, r * 0.22);
        c.fillStyle = `rgba(255,150,60,${0.6 + 0.3 * Math.sin(now * 5)})`;
        c.beginPath(); c.arc(r * 0.4, -r * 0.81, r * 0.07, 0, Math.PI * 2); c.fill();
        // Auto side shotguns — slide out of the flanks while a painted foe is close.
        const ext = Math.max(0, Math.min(1, (player as any).__frostSide || 0));
        if (ext > 0) {
          c.fillStyle = 'rgba(18,28,36,0.95)';
          c.strokeStyle = `rgba(${rgb},0.9)`;
          for (const s of [-1, 1]) {
            const yy = s * r * (0.55 + 0.35 * ext);
            c.fillRect(-r * 0.2, yy - r * 0.08, r * (0.35 + 0.45 * ext), r * 0.16);
            c.strokeRect(-r * 0.2, yy - r * 0.08, r * (0.35 + 0.45 * ext), r * 0.16);
          }
        }
        // Rear frost vents
        c.strokeStyle = `rgba(${rgb},${0.45 + 0.25 * Math.sin(now * 3)})`;
        for (const s of [-1, 1]) {
          c.beginPath(); c.moveTo(-r * 0.7, s * r * 0.3); c.lineTo(-r * 0.95, s * r * 0.42); c.stroke();
        }
        break;
      }
      case 'BASELINE': {
        // White-and-gold artillery: gilded hull trim, twin breech, scattershot pods during Overdrive.
        c.fillStyle = 'rgba(244,240,230,0.95)';
        c.strokeStyle = 'rgba(232,196,104,0.95)';
        c.lineWidth = Math.max(1, r * 0.06);
        c.beginPath(); c.arc(0, 0, r * 0.32, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = 'rgba(232,196,104,0.95)';
        c.fillRect(r * 0.2, -r * 0.16, r * 0.75, r * 0.1);
        c.fillRect(r * 0.2, r * 0.06, r * 0.75, r * 0.1);
        c.strokeRect(-r * 0.8, -r * 0.62, r * 1.5, r * 1.24);
        const glow = (player as any).__blGlow || 0;
        if ((player as any).__blSide || glow > 0) {
          // UNLEASH THE BEAST / afterglow: white-gold vibrating halo.
          const now = performance.now() / 1000;
          const jit = Math.sin(now * 60) * r * 0.03;
          c.save();
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = `rgba(255,236,170,${((player as any).__blSide ? 0.75 : Math.min(0.6, glow * 0.15)).toFixed(3)})`;
          c.lineWidth = Math.max(1, r * 0.08);
          c.beginPath(); c.arc(jit, -jit, r * 1.05, 0, Math.PI * 2); c.stroke();
          c.restore();
        }
        if ((player as any).__blSide) {
          for (const s of [-1, 1]) {
            const yy = s * r * 0.85;
            c.fillStyle = 'rgba(244,240,230,0.95)';
            c.fillRect(-r * 0.25, yy - r * 0.1, r * 0.8, r * 0.2);
            c.strokeRect(-r * 0.25, yy - r * 0.1, r * 0.8, r * 0.2);
          }
        }
        break;
      }
      case 'SCRAPHEAP': {
        // Junkyard abomination: bolted scrap plates, crooked barrels, smoking exhaust.
        const now = performance.now() / 1000;
        c.fillStyle = 'rgba(70,52,36,0.95)';
        c.strokeStyle = `rgba(${rgb},0.9)`;
        c.lineWidth = Math.max(1, r * 0.05);
        c.fillRect(-r * 0.6, -r * 0.7, r * 0.55, r * 0.35);
        c.strokeRect(-r * 0.6, -r * 0.7, r * 0.55, r * 0.35);
        c.fillRect(-r * 0.4, r * 0.35, r * 0.7, r * 0.3);
        c.strokeRect(-r * 0.4, r * 0.35, r * 0.7, r * 0.3);
        c.fillStyle = 'rgba(40,36,32,0.95)';
        c.fillRect(r * 0.3, -r * 0.5, r * 0.6, r * 0.14);
        c.save(); c.rotate(0.12); c.fillRect(r * 0.3, r * 0.2, r * 0.7, r * 0.12); c.restore();
        const hot = (player as any).__shFlame || (player as any).__shHeat ? 1 : 0;
        c.fillStyle = hot ? `rgba(255,140,40,${0.6 + 0.3 * Math.sin(now * 14)})` : `rgba(120,110,100,${0.35 + 0.2 * Math.sin(now * 4)})`;
        for (const s of [-1, 1]) { c.beginPath(); c.arc(-r * 0.85, s * r * 0.35, r * 0.1, 0, Math.PI * 2); c.fill(); }
        break;
      }
      case 'BRUISER': {
        // Frankenstein scrap brawler: mismatched plates, off-axis welds, front plow, saw arms, sputtering stack.
        const now = performance.now() / 1000;
        const oc = (player as any).__brOc ? 1 : 0;
        const saw = Math.max(0, Math.min(1, (player as any).__brSaw || 0));
        c.lineWidth = Math.max(1, r * 0.05);
        // Mismatched patch plates (each a different scrap tone, slightly rotated)
        const plates: [number, number, number, number, number, string][] = [
          [-0.55, -0.62, 0.5, 0.42, -0.08, 'rgba(92,98,70,0.95)'],
          [-0.05, -0.55, 0.42, 0.3, 0.1, 'rgba(110,88,66,0.95)'],
          [-0.6, 0.2, 0.62, 0.38, 0.06, 'rgba(74,78,84,0.95)'],
          [0.05, 0.18, 0.38, 0.4, -0.12, 'rgba(120,112,90,0.95)'],
        ];
        for (const [px, py, pw, ph, rot, col] of plates) {
          c.save(); c.rotate(rot);
          c.fillStyle = col; c.fillRect(px * r, py * r, pw * r, ph * r);
          c.strokeStyle = 'rgba(30,28,24,0.9)'; c.strokeRect(px * r, py * r, pw * r, ph * r);
          c.restore();
        }
        // Off-axis weld seams (bright stitched beads)
        c.strokeStyle = `rgba(${rgb},0.85)`;
        c.setLineDash([r * 0.06, r * 0.05]);
        c.beginPath();
        c.moveTo(-r * 0.6, -r * 0.12); c.lineTo(r * 0.45, -r * 0.02);
        c.moveTo(-r * 0.08, -r * 0.6); c.lineTo(-r * 0.15, r * 0.58);
        c.stroke();
        c.setLineDash([]);
        // Saw arms (extend with __brSaw)
        c.strokeStyle = 'rgba(46,42,38,0.95)';
        c.lineWidth = Math.max(1.5, r * 0.12);
        c.beginPath();
        for (const s of [-1, 1]) { c.moveTo(0, s * r * 0.6); c.lineTo(0, s * r * (0.7 + saw * 0.9)); }
        c.stroke();
        // Front shielded plow — grows 3× and glows under Overcharge
        const pw = r * (oc ? 1.6 : 0.9), pd = r * (oc ? 0.75 : 0.32);
        c.fillStyle = oc ? `rgba(255,150,40,${0.75 + 0.2 * Math.sin(now * 20)})` : 'rgba(84,88,92,0.97)';
        c.strokeStyle = oc ? 'rgba(255,220,150,0.95)' : `rgba(${rgb},0.9)`;
        c.lineWidth = Math.max(1, r * 0.06);
        c.beginPath();
        c.moveTo(r * 0.75, -pw); c.lineTo(r * 0.75 + pd, 0); c.lineTo(r * 0.75, pw);
        c.lineTo(r * 0.62, pw * 0.8); c.lineTo(r * 0.62, -pw * 0.8); c.closePath();
        c.fill(); c.stroke();
        // Rattling exhaust stack — sputters grey, burns orange when overcharged
        const jit = Math.sin(now * 31) * r * 0.03;
        c.fillStyle = 'rgba(30,28,26,0.95)';
        c.fillRect(-r * 0.95 + jit, -r * 0.42, r * 0.22, r * 0.2);
        c.fillStyle = oc ? `rgba(255,140,0,${0.6 + 0.35 * Math.sin(now * 25)})` : `rgba(110,106,100,${0.3 + 0.25 * Math.abs(Math.sin(now * 7))})`;
        c.beginPath(); c.arc(-r * 0.98 + jit, -r * 0.32, r * 0.09, 0, Math.PI * 2); c.fill();
        break;
      }
    }
    c.restore();
  }

  // ========================
  // ENTRANCE FX (game-start transition)
  // ========================

  // Renders the fiery arrival sequence. While `descending`, a hellish portal beam
  // and a pulsing target ring telegraph the impact zone. On impact, an expanding
  // double shockwave + scorch decal sells the slam. ringProgress: -1 = pre-impact.
  drawEntranceFX(
    player: Player,
    opts: { descending: boolean; yOffset: number; ringProgress: number; glow: number }
  ) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(player.x, player.y);

    // --- Ground target ring (telegraph while falling) ---
    if (opts.descending) {
      const pulse = 0.45 + Math.sin(this.time * 10) * 0.3;
      const ringR = player.radius * (1.4 + pulse * 0.5);
      c.save();
      c.strokeStyle = `rgba(255, 140, 40, ${0.35 + pulse * 0.35})`;
      c.lineWidth = 3;
      c.setLineDash([10, 8]);
      c.beginPath();
      c.arc(sx, sy, ringR, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      // inner hot dot
      c.fillStyle = `rgba(255, 90, 30, ${0.25 + pulse * 0.2})`;
      c.beginPath();
      c.arc(sx, sy, player.radius * 0.5, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // --- Portal beam from above the tank down to the ground ---
      const tankScreenY = sy + opts.yOffset;
      const beamW = player.radius * 1.6;
      const grad = c.createLinearGradient(sx, tankScreenY, sx, sy);
      grad.addColorStop(0, 'rgba(255, 200, 110, 0.0)');
      grad.addColorStop(0.35, `rgba(255, 150, 50, ${0.18 * opts.glow})`);
      grad.addColorStop(1, `rgba(255, 90, 25, ${0.32 * opts.glow})`);
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(sx - beamW * 0.35, tankScreenY);
      c.lineTo(sx + beamW * 0.35, tankScreenY);
      c.lineTo(sx + beamW, sy);
      c.lineTo(sx - beamW, sy);
      c.closePath();
      c.fill();
    }

    // --- Impact aftermath: scorch decal + expanding shockwave rings ---
    if (opts.ringProgress >= 0) {
      const p = Math.min(1, opts.ringProgress);
      const ease = 1 - Math.pow(1 - p, 2.2);
      const fade = 1 - p;

      // Scorch decal (stays dark, fades in fast then lingers)
      const scorchR = player.radius * 2.2;
      const sg = c.createRadialGradient(sx, sy, 0, sx, sy, scorchR);
      sg.addColorStop(0, `rgba(20, 8, 4, ${0.55 * (0.4 + fade * 0.6)})`);
      sg.addColorStop(0.6, `rgba(40, 14, 6, ${0.35 * (0.4 + fade * 0.6)})`);
      sg.addColorStop(1, 'rgba(40, 14, 6, 0)');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(sx, sy, scorchR, 0, Math.PI * 2);
      c.fill();

      // Outer shockwave ring (orange)
      const r1 = player.radius * (1.2 + ease * 4.5);
      c.strokeStyle = `rgba(255, 90, 31, ${0.7 * fade})`;
      c.lineWidth = 6 * fade + 1;
      c.beginPath();
      c.arc(sx, sy, r1, 0, Math.PI * 2);
      c.stroke();

      // Inner shockwave ring (gold, slightly behind)
      const r2 = player.radius * (0.8 + ease * 3.2);
      c.strokeStyle = `rgba(255, 204, 102, ${0.8 * fade})`;
      c.lineWidth = 4 * fade + 1;
      c.beginPath();
      c.arc(sx, sy, r2, 0, Math.PI * 2);
      c.stroke();
    }
  }

  // ========================
  // ENEMY DRAWING
  // ========================

  /** LAST SUPPER prey marker — a snapping red reticle around something you can still eat. */
  private drawPreyBeacon(sx: number, sy: number, radius: number) {
    const c = this.ctx;
    const r = radius * this.zoom;
    const t = this.time;
    const pulse = 0.55 + Math.sin(t * 11) * 0.35;
    const ring = r * (1.55 + Math.sin(t * 7) * 0.12);
    const prev = c.globalAlpha;

    c.save();
    c.globalAlpha = prev * pulse;
    c.strokeStyle = '#FF2A1A';
    c.lineWidth = 2;
    // four corner brackets — jaws closing on the target
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI / 2) + Math.PI / 4 - 0.38;
      c.beginPath();
      c.arc(sx, sy, ring, a0, a0 + 0.76);
      c.stroke();
    }
    c.globalAlpha = prev * pulse * 0.5;
    c.fillStyle = '#FF2A1A';
    c.beginPath();
    c.arc(sx, sy, r * 0.22, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.globalAlpha = prev;
  }

  /** Twin thruster cones that light up when a hull is actually driving AWAY from the player.
   *  The engine ramps enemy.thrusterFlare (0..1) and stores the heading of travel; all this does
   *  is paint white-hot exhaust out the back of a fleeing tank. Cosmetic only. */
  private drawRetreatFlare(sx: number, sy: number, enemy: Enemy) {
    const heat = enemy.thrusterFlare ?? 0;
    if (heat <= 0.02) return;
    const c = this.ctx;
    const travel = enemy.thrusterAngle ?? enemy.angle;
    const back = travel + Math.PI;            // cones fire backwards out of the hull
    const r = enemy.radius * this.zoom;
    const baseAlpha = c.globalAlpha;

    // Per-enemy flicker seed so two adjacent tanks never pulse in lockstep.
    const flick = 0.78 + Math.sin(this.time * 34 + enemy.id * 2.7) * 0.14 + Math.sin(this.time * 61 + enemy.id) * 0.08;
    const len = r * (0.85 + heat * 1.25) * flick;
    const halfW = r * 0.24;

    const cosB = Math.cos(back);
    const sinB = Math.sin(back);
    const perpX = -sinB;
    const perpY = cosB;

    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const ox = sx + perpX * r * 0.38 * side;
      const oy = sy + perpY * r * 0.38 * side;
      const tx = ox + cosB * len;
      const ty = oy + sinB * len;

      const grad = c.createLinearGradient(ox, oy, tx, ty);
      grad.addColorStop(0, `rgba(255,255,255,${(0.85 * heat * baseAlpha).toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(255,196,96,${(0.55 * heat * baseAlpha).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255,90,20,0)');

      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(ox + perpX * halfW, oy + perpY * halfW);
      c.lineTo(ox - perpX * halfW, oy - perpY * halfW);
      c.lineTo(tx, ty);
      c.closePath();
      c.fill();

      // hot nozzle core
      c.globalAlpha = baseAlpha * heat * 0.9;
      c.fillStyle = '#FFF4DC';
      c.beginPath();
      c.arc(ox + cosB * r * 0.08, oy + sinB * r * 0.08, Math.max(0.8, r * 0.1 * flick), 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = baseAlpha;
    }
    c.restore();
    c.globalAlpha = baseAlpha;
  }

  /**
   * ENEMY PHASE — per-class silhouette hardware.
   * The shared `drawTank` body gives every enemy the same rectangle; this pass bolts
   * on the class-defining geometry (plow, outriggers, antenna, phase fins, blades)
   * plus a universal battle-damage state, so archetypes are readable by shape alone
   * even in a crowded field. All geometry is derived from `enemy.radius` so it scales
   * automatically with the size constants.
   */
  private drawEnemyClassDetail(sx: number, sy: number, enemy: Enemy, tank: TankVisual, hpRatio: number) {
    const c = this.ctx;
    const R = enemy.radius;
    const t = this.time;
    const seed = enemy.id * 0.618;

    c.save();
    c.translate(sx, sy);
    c.rotate(enemy.angle);

    switch (enemy.type) {
      // ── FODDER: welded scrap buggy. Roll cage, push bar, swarm antenna. ──
      case EnemyType.FODDER: {
        const swarming = enemy.aiState === AiState.SWARM || enemy.aiState === AiState.RUSH;
        // Front push bar — bent scrap rail
        c.strokeStyle = '#6A4326';
        c.lineWidth = Math.max(2, R * 0.11);
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(R * 0.52, -R * 0.5);
        c.lineTo(R * 0.86, -R * 0.24);
        c.lineTo(R * 0.86, R * 0.24);
        c.lineTo(R * 0.52, R * 0.5);
        c.stroke();
        // Roll cage bars across the hull
        c.strokeStyle = 'rgba(150,110,70,0.55)';
        c.lineWidth = Math.max(1, R * 0.06);
        for (let i = -1; i <= 1; i++) {
          c.beginPath();
          c.moveTo(R * 0.1 + i * R * 0.26, -R * 0.44);
          c.lineTo(R * 0.1 + i * R * 0.26, R * 0.44);
          c.stroke();
        }
        // Swarm antenna — rear whip with a signal bulb. Blinks hot when packing up.
        const whipBend = Math.sin(t * 7 + seed) * R * 0.13;
        c.strokeStyle = '#8A6540';
        c.lineWidth = Math.max(1, R * 0.05);
        c.beginPath();
        c.moveTo(-R * 0.42, 0);
        c.quadraticCurveTo(-R * 0.85, whipBend, -R * 1.05, whipBend * 1.8);
        c.stroke();
        const blink = swarming ? 0.45 + Math.abs(Math.sin(t * 9 + seed)) * 0.55 : 0.15 + Math.abs(Math.sin(t * 2 + seed)) * 0.15;
        c.fillStyle = `rgba(255,150,60,${blink})`;
        c.shadowColor = 'rgba(255,140,50,0.9)';
        c.shadowBlur = swarming ? 9 : 3;
        c.beginPath();
        c.arc(-R * 1.05, whipBend * 1.8, Math.max(1.6, R * 0.1), 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
        break;
      }

      // ── STINGER: skeletal acid-green dart. Swept blade fins + twin exhaust jets. ──
      case EnemyType.STINGER: {
        const rushing = enemy.aiState === AiState.SWARM || enemy.aiState === AiState.RUSH || enemy.aiState === AiState.ENGAGE;
        // Forward stinger spike — sharp nose blade
        c.strokeStyle = '#7CFF4D';
        c.lineWidth = Math.max(1.5, R * 0.12);
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(R * 0.5, -R * 0.2);
        c.lineTo(R * 1.15, 0);
        c.lineTo(R * 0.5, R * 0.2);
        c.stroke();
        // Swept-back blade fins
        c.strokeStyle = 'rgba(124,255,77,0.6)';
        c.lineWidth = Math.max(1, R * 0.08);
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(R * 0.1, side * R * 0.35);
          c.lineTo(-R * 0.6, side * R * 0.75);
          c.lineTo(-R * 0.35, side * R * 0.3);
          c.stroke();
        }
        // Twin exhaust jets — flare hard while rushing (reads as speed)
        const jet = rushing ? 0.5 + Math.abs(Math.sin(t * 14 + seed)) * 0.5 : 0.18 + Math.abs(Math.sin(t * 4 + seed)) * 0.12;
        c.fillStyle = `rgba(140,255,90,${jet})`;
        c.shadowColor = 'rgba(124,255,77,0.9)';
        c.shadowBlur = rushing ? 10 : 3;
        for (const side of [-1, 1]) {
          c.beginPath();
          c.arc(-R * (0.9 + jet * 0.5), side * R * 0.28, Math.max(1.4, R * 0.11), 0, Math.PI * 2);
          c.fill();
        }
        c.shadowBlur = 0;
        break;
      }

      // ── ARTILLERY: siege platform. Outriggers, muzzle brake, ammo hopper, mast. ──
      case EnemyType.ARTILLERY: {
        const deployed = enemy.isCharging ? 1 : (enemy.aiState === AiState.HOLD ? 0.7 : 0.25);
        // Four hydraulic outriggers — extend as it settles to fire
        c.strokeStyle = enemy.isCharging ? '#FFB347' : '#7A6528';
        c.lineWidth = Math.max(2, R * 0.11);
        c.lineCap = 'round';
        for (const ox of [-1, 1]) {
          for (const oy of [-1, 1]) {
            const legLen = R * (0.55 + 0.55 * deployed);
            c.beginPath();
            c.moveTo(ox * R * 0.4, oy * R * 0.4);
            c.lineTo(ox * legLen, oy * legLen);
            c.stroke();
            // Ground pad
            c.fillStyle = enemy.isCharging ? 'rgba(255,180,70,0.7)' : 'rgba(120,100,45,0.7)';
            c.beginPath();
            c.arc(ox * legLen, oy * legLen, Math.max(1.5, R * 0.1), 0, Math.PI * 2);
            c.fill();
          }
        }
        c.lineCap = 'butt';
        // Muzzle brake — heavy vented ring at the barrel tip
        const bl = tank.barrelLength;
        c.strokeStyle = enemy.isCharging ? '#FFD9A0' : '#FFCC33';
        c.lineWidth = Math.max(2, R * 0.09);
        c.strokeRect(bl * 0.82, -tank.barrelWidth * 0.95, bl * 0.2, tank.barrelWidth * 1.9);
        // Rear ammo hopper
        c.fillStyle = '#241C09';
        c.strokeStyle = '#B8901E';
        c.lineWidth = 1.5;
        c.fillRect(-R * 0.86, -R * 0.3, R * 0.34, R * 0.6);
        c.strokeRect(-R * 0.86, -R * 0.3, R * 0.34, R * 0.6);
        // Rangefinder mast with a sweeping gold eye
        const sweep = Math.sin(t * 2.2 + seed) * 0.5;
        c.save();
        c.translate(-R * 0.1, -R * 0.5);
        c.rotate(sweep);
        c.fillStyle = `rgba(255,215,0,${0.5 + Math.sin(t * 4) * 0.2})`;
        c.fillRect(0, -1.2, R * 0.44, 2.4);
        c.restore();
        break;
      }

      // ── BRUTE: rolling wall. Ram plow, armour skirts, exhaust stacks. ──
      case EnemyType.BRUTE: {
        const windup = enemy.chargeWindupTimer ?? 0;
        const hot = enemy.isCharging ? 1 : (windup > 0 ? 1 - windup / Math.max(0.001, GAME_CONSTANTS.BRUTE_CHARGE_WINDUP) : 0);
        // Angled ram plow — the signature. Toothed leading edge.
        const plowX = R * 0.62;
        const plowH = R * 0.86;
        c.fillStyle = hot > 0 ? `rgba(${Math.round(90 + 165 * hot)},${Math.round(60 + 40 * hot)},20,0.95)` : '#3A2510';
        c.strokeStyle = hot > 0 ? `rgba(255,${Math.round(110 + 90 * hot)},40,${0.6 + 0.4 * hot})` : '#AA6622';
        c.lineWidth = Math.max(2, R * 0.08);
        c.shadowColor = 'rgba(255,110,0,0.8)';
        c.shadowBlur = hot * 16;
        c.beginPath();
        c.moveTo(plowX, -plowH);
        c.lineTo(plowX + R * 0.42, -plowH * 0.5);
        c.lineTo(plowX + R * 0.42, plowH * 0.5);
        c.lineTo(plowX, plowH);
        c.closePath();
        c.fill();
        c.stroke();
        c.shadowBlur = 0;
        // Plow teeth
        c.fillStyle = hot > 0 ? '#FFCC88' : '#CCAA66';
        for (let i = -2; i <= 2; i++) {
          const ty = i * plowH * 0.34;
          c.beginPath();
          c.moveTo(plowX + R * 0.42, ty - R * 0.07);
          c.lineTo(plowX + R * 0.62, ty);
          c.lineTo(plowX + R * 0.42, ty + R * 0.07);
          c.closePath();
          c.fill();
        }
        // Layered armour skirt plates along both flanks
        c.fillStyle = 'rgba(58,37,16,0.9)';
        c.strokeStyle = 'rgba(170,102,34,0.5)';
        c.lineWidth = 1;
        for (const side of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const px = -R * 0.72 + i * R * 0.36;
            c.fillRect(px, side * R * 0.62, R * 0.3, side * R * 0.2);
            c.strokeRect(px, side * R * 0.62, R * 0.3, side * R * 0.2);
          }
        }
        // Twin exhaust stacks at the rear, glowing with heat
        for (const side of [-1, 1]) {
          const ex = -R * 0.78;
          const ey = side * R * 0.3;
          c.fillStyle = '#1A0E04';
          c.strokeStyle = '#5C3A1E';
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(ex, ey, R * 0.13, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          const emberA = 0.25 + Math.abs(Math.sin(t * 5 + seed + side)) * (0.25 + 0.5 * hot);
          c.fillStyle = `rgba(255,${Math.round(110 + 60 * hot)},20,${emberA})`;
          c.beginPath();
          c.arc(ex, ey, R * 0.07, 0, Math.PI * 2);
          c.fill();
        }
        break;
      }

      // ── WRAITH: no solid hull. Faceted phase shell, coil rings, after-image. ──
      case EnemyType.WRAITH: {
        // Trailing after-image of the hull, offset opposite to travel
        const sp = Math.hypot(enemy.vx ?? 0, enemy.vy ?? 0);
        if (sp > 20) {
          const back = -Math.min(R * 1.1, R * 0.5 + sp * 0.05);
          c.globalAlpha = 0.16;
          c.strokeStyle = '#00FFCC';
          c.lineWidth = 1.5;
          c.strokeRect(back - R * 0.55, -R * 0.42, R * 1.1, R * 0.84);
          c.globalAlpha = 1;
        }
        // Faceted chevron shell — angular, aggressive, hollow
        c.strokeStyle = `rgba(0,255,204,${0.45 + Math.sin(t * 6 + seed) * 0.2})`;
        c.lineWidth = Math.max(1.5, R * 0.09);
        c.lineJoin = 'miter';
        for (const k of [0.55, 0.95]) {
          c.beginPath();
          c.moveTo(-R * 0.35 * k, -R * 0.7 * k);
          c.lineTo(R * 0.9 * k, 0);
          c.lineTo(-R * 0.35 * k, R * 0.7 * k);
          c.stroke();
        }
        // Phase coil rings on the flanks — the wall-phasing hardware
        const coil = 0.3 + Math.abs(Math.sin(t * 8 + seed)) * 0.45;
        c.strokeStyle = `rgba(120,255,230,${coil})`;
        c.lineWidth = Math.max(1, R * 0.06);
        for (const side of [-1, 1]) {
          c.beginPath();
          c.ellipse(-R * 0.2, side * R * 0.5, R * 0.28, R * 0.12, 0, 0, Math.PI * 2);
          c.stroke();
        }
        // Ambush spike — extends when it commits to the lunge
        if (enemy.aiState === AiState.AMBUSH) {
          c.fillStyle = `rgba(0,255,204,${0.5 + Math.sin(t * 20) * 0.3})`;
          c.beginPath();
          c.moveTo(R * 0.85, -R * 0.14);
          c.lineTo(R * 1.5, 0);
          c.lineTo(R * 0.85, R * 0.14);
          c.closePath();
          c.fill();
        }
        break;
      }

      // ── INFILTRATOR: elite duelist. Shoulder blades + scope glint. ──
      case EnemyType.INFILTRATOR: {
        // Swept shoulder blade fins
        c.fillStyle = 'rgba(122,63,207,0.75)';
        c.strokeStyle = 'rgba(200,130,255,0.6)';
        c.lineWidth = 1.2;
        for (const side of [-1, 1]) {
          c.beginPath();
          c.moveTo(-R * 0.1, side * R * 0.42);
          c.lineTo(R * 0.42, side * R * 0.34);
          c.lineTo(-R * 0.34, side * R * 0.78);
          c.closePath();
          c.fill();
          c.stroke();
        }
        // Scope glint riding the long rifle
        const glint = 0.4 + Math.abs(Math.sin(t * 3 + seed)) * 0.6;
        c.fillStyle = `rgba(255,210,255,${glint})`;
        c.shadowColor = 'rgba(220,150,255,0.9)';
        c.shadowBlur = 8 * glint;
        c.beginPath();
        c.arc(tank.barrelLength * 0.55, -R * 0.2, Math.max(1.4, R * 0.07), 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;
        break;
      }

      // ── VANGUARD: frontal shield bruiser. Heavy bar plough + glowing shield arc. ──
      case EnemyType.VANGUARD: {
        const tri = enemy.triad;
        if (tri && tri.aggroGlow > 0.01) {
          const pulse = 0.85 + 0.15 * Math.sin(t * 6 + seed);
          const glow = tri.aggroGlow * pulse;
          c.save();
          c.strokeStyle = `rgba(255,85,64,${0.10 + glow * 0.18})`;
          c.lineWidth = Math.max(2, R * 0.06);
          c.shadowColor = `rgba(255,65,50,${0.35 + glow * 0.5})`;
          c.shadowBlur = 6 + glow * 10;
          c.beginPath(); c.arc(0, 0, R * 1.2, 0, Math.PI * 2); c.stroke();
          c.restore();
        }
        // Reinforced hull plating
        c.fillStyle = 'rgba(90,110,130,0.55)';
        c.strokeStyle = 'rgba(150,180,210,0.6)';
        c.lineWidth = Math.max(1.5, R * 0.07);
        c.beginPath();
        c.rect(-R * 0.4, -R * 0.5, R * 0.7, R);
        c.fill();
        c.stroke();
        // Frontal shield arc — brighter when it just absorbed a hit
        const flash = tri && tri.shieldFlash > 0 ? Math.min(1, tri.shieldFlash * 3) : 0;
        const arc = GAME_CONSTANTS.TRIAD_VANGUARD_SHIELD_ARC ?? 1.2;
        const shR = R * 1.18;
        c.save();
        c.lineCap = 'round';
        c.strokeStyle = `rgba(120,200,255,${0.45 + flash * 0.5})`;
        c.lineWidth = Math.max(3, R * (0.16 + flash * 0.1));
        c.shadowColor = 'rgba(120,200,255,0.9)';
        c.shadowBlur = 10 + flash * 18;
        c.beginPath();
        c.arc(0, 0, shR, -arc, arc);
        c.stroke();
        // Inner shimmer band
        c.strokeStyle = `rgba(200,235,255,${0.25 + flash * 0.4})`;
        c.lineWidth = Math.max(1, R * 0.05);
        c.shadowBlur = 0;
        c.beginPath();
        c.arc(0, 0, shR - R * 0.12, -arc * 0.92, arc * 0.92);
        c.stroke();
        c.restore();
        break;
      }

      // ── STALKER: cloak + dash ambusher. Blade prow + phase shimmer / dash streak. ──
      case EnemyType.STALKER: {
        const tri = enemy.triad;
        if (tri && tri.aggroGlow > 0.01) {
          const pulse = 0.85 + 0.15 * Math.sin(t * 6 + seed);
          const glow = tri.aggroGlow * pulse;
          c.save();
          c.strokeStyle = `rgba(255,85,64,${0.10 + glow * 0.18})`;
          c.lineWidth = Math.max(2, R * 0.06);
          c.shadowColor = `rgba(255,65,50,${0.35 + glow * 0.5})`;
          c.shadowBlur = 6 + glow * 10;
          c.beginPath(); c.arc(0, 0, R * 1.2, 0, Math.PI * 2); c.stroke();
          c.restore();
        }
        // Swept blade prow
        c.fillStyle = 'rgba(40,60,55,0.8)';
        c.strokeStyle = 'rgba(80,255,200,0.7)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(R * 0.9, 0);
        c.lineTo(-R * 0.2, -R * 0.5);
        c.lineTo(-R * 0.2, R * 0.5);
        c.closePath();
        c.fill();
        c.stroke();
        // Dash streak — bright motion trail while mid-dash
        if (tri && tri.dashActive > 0) {
          c.strokeStyle = 'rgba(120,255,220,0.8)';
          c.lineWidth = Math.max(2, R * 0.3);
          c.shadowColor = 'rgba(120,255,220,0.9)';
          c.shadowBlur = 16;
          c.beginPath();
          c.moveTo(-R * 1.4, 0);
          c.lineTo(R * 0.4, 0);
          c.stroke();
          c.shadowBlur = 0;
        } else if (tri && tri.dashTelegraph > 0) {
          // Telegraph — pulsing warning glint on the prow
          const p = 0.4 + Math.abs(Math.sin(t * 22)) * 0.6;
          c.fillStyle = `rgba(120,255,220,${p})`;
          c.beginPath();
          c.arc(R * 0.85, 0, Math.max(1.6, R * 0.12), 0, Math.PI * 2);
          c.fill();
        }
        // Cloak shimmer overlay
        if (tri && tri.cloaked) {
          c.strokeStyle = `rgba(120,255,220,${0.15 + Math.sin(t * 5 + seed) * 0.1})`;
          c.lineWidth = 1;
          c.beginPath();
          c.arc(0, 0, R * 1.05, 0, Math.PI * 2);
          c.stroke();
        }
        break;
      }

      // ── WEAVER: orbit-drone support. Dish spine + 3 drones + repair pulse ring. ──
      case EnemyType.WEAVER: {
        const tri = enemy.triad;
        if (tri && tri.aggroGlow > 0.01) {
          const pulse = 0.85 + 0.15 * Math.sin(t * 6 + seed);
          const glow = tri.aggroGlow * pulse;
          c.save();
          c.strokeStyle = `rgba(255,85,64,${0.10 + glow * 0.18})`;
          c.lineWidth = Math.max(2, R * 0.06);
          c.shadowColor = `rgba(255,65,50,${0.35 + glow * 0.5})`;
          c.shadowBlur = 6 + glow * 10;
          c.beginPath(); c.arc(0, 0, R * 1.2, 0, Math.PI * 2); c.stroke();
          c.restore();
        }
        // Support dish spine
        c.strokeStyle = 'rgba(255,180,80,0.7)';
        c.lineWidth = Math.max(1.5, R * 0.08);
        c.beginPath();
        c.arc(0, 0, R * 0.55, -1.2, 1.2);
        c.stroke();
        c.fillStyle = 'rgba(255,200,110,0.6)';
        c.beginPath();
        c.arc(0, 0, R * 0.2, 0, Math.PI * 2);
        c.fill();
        // Orbit drones (drawn in local space; undo rotation so they orbit in world)
        if (tri && tri.drones && tri.drones.length) {
          c.save();
          c.rotate(-enemy.angle);
          for (const d of tri.drones) {
            const dx = Math.cos(d.angle) * d.dist;
            const dy = Math.sin(d.angle) * d.dist + Math.sin(t * 4 + d.bob) * 2;
            c.fillStyle = 'rgba(255,190,90,0.9)';
            c.shadowColor = 'rgba(255,170,60,0.9)';
            c.shadowBlur = 6;
            c.beginPath();
            c.arc(dx, dy, Math.max(2, R * 0.14), 0, Math.PI * 2);
            c.fill();
            c.shadowBlur = 0;
            // tether line
            c.strokeStyle = 'rgba(255,180,80,0.2)';
            c.lineWidth = 1;
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(dx, dy);
            c.stroke();
          }
          c.restore();
        }
        // Repair pulse ring — expanding amber ring while healing the squad
        if (tri && tri.repairPulse > 0) {
          const pr = R * (1 + (1 - Math.min(1, tri.repairPulse / 0.6)) * 2.2);
          c.strokeStyle = `rgba(120,255,150,${Math.min(0.8, tri.repairPulse)})`;
          c.lineWidth = Math.max(2, R * 0.1);
          c.beginPath();
          c.arc(0, 0, pr, 0, Math.PI * 2);
          c.stroke();
        }
        break;
      }

      // ── FIRESTARTER: armored flame heavy. Blast plating + twin nozzles + cone. ──
      case EnemyType.FIRESTARTER: {
        const wind = enemy.fsFlameWindup ?? 0;
        const flame = enemy.fsFlameTimer ?? 0;
        // Flame cone telegraph / active spew (drawn first, under the chassis detail)
        if (wind > 0 || flame > 0) {
          const range = GAME_CONSTANTS.FIRESTARTER_FLAME_RANGE;
          const half = GAME_CONSTANTS.FIRESTARTER_FLAME_HALF_ANGLE;
          if (flame > 0) {
            // Active flame cone — layered orange→white gradient wedge
            const flick = 0.85 + Math.sin(t * 40 + seed) * 0.15;
            const g = c.createRadialGradient(R * 0.6, 0, R * 0.3, R * 0.6, 0, range);
            g.addColorStop(0, `rgba(255,240,180,${0.8 * flick})`);
            g.addColorStop(0.35, `rgba(255,150,40,${0.55 * flick})`);
            g.addColorStop(0.75, `rgba(220,60,20,${0.3 * flick})`);
            g.addColorStop(1, 'rgba(120,20,10,0)');
            c.fillStyle = g;
            c.beginPath();
            c.moveTo(R * 0.5, 0);
            c.arc(R * 0.5, 0, range, -half, half);
            c.closePath();
            c.fill();
          } else {
            // Windup warning — dashed outline wedge that intensifies as it primes
            const prog = 1 - Math.min(1, wind / GAME_CONSTANTS.FIRESTARTER_FLAME_WINDUP);
            c.strokeStyle = `rgba(255,120,40,${0.25 + prog * 0.55})`;
            c.lineWidth = 2 + prog * 2;
            c.setLineDash([10, 8]);
            c.beginPath();
            c.moveTo(R * 0.5, 0);
            c.lineTo(R * 0.5 + Math.cos(-half) * range, Math.sin(-half) * range);
            c.moveTo(R * 0.5, 0);
            c.lineTo(R * 0.5 + Math.cos(half) * range, Math.sin(half) * range);
            c.stroke();
            c.setLineDash([]);
          }
        }
        // Heavy blast plating — dark angular front armor
        c.fillStyle = '#4a2410';
        c.beginPath();
        c.moveTo(R * 0.35, -R * 0.78);
        c.lineTo(R * 0.95, -R * 0.42);
        c.lineTo(R * 0.95, R * 0.42);
        c.lineTo(R * 0.35, R * 0.78);
        c.closePath();
        c.fill();
        c.strokeStyle = '#ff8a3c';
        c.lineWidth = Math.max(1.5, R * 0.05);
        c.stroke();
        // Twin flame nozzles at the front
        c.fillStyle = '#2a1608';
        for (const off of [-R * 0.28, R * 0.28]) {
          c.beginPath();
          c.arc(R * 0.78, off, R * 0.15, 0, Math.PI * 2);
          c.fill();
          // ember glow at the nozzle mouth
          const heat = flame > 0 ? 1 : wind > 0 ? 0.6 : 0.25;
          c.fillStyle = `rgba(255,${120 + Math.floor(80 * heat)},40,${0.5 + heat * 0.5})`;
          c.beginPath();
          c.arc(R * 0.82, off, R * 0.08 * (0.7 + Math.sin(t * 12 + off) * 0.3), 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#2a1608';
        }
        // Fuel tanks on the flanks
        c.fillStyle = '#5a3a1a';
        c.beginPath(); c.ellipse(-R * 0.3, -R * 0.55, R * 0.22, R * 0.32, 0, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.ellipse(-R * 0.3, R * 0.55, R * 0.22, R * 0.32, 0, 0, Math.PI * 2); c.fill();
        break;
      }

      // ── ARES: player-grade duelist. Sleek crimson chassis + fins + cannon. ──
      case EnemyType.ARES: {
        const dashing = (enemy.aresDashTimer ?? 0) > 0;
        // Speed afterimage while dashing
        if (dashing) {
          c.fillStyle = 'rgba(255,80,120,0.22)';
          c.beginPath();
          c.ellipse(-R * 0.6, 0, R * 0.7, R * 0.5, 0, 0, Math.PI * 2);
          c.fill();
        }
        // Angular duelist hull
        c.fillStyle = '#7a1030';
        c.beginPath();
        c.moveTo(R * 0.9, 0);
        c.lineTo(R * 0.4, -R * 0.7);
        c.lineTo(-R * 0.7, -R * 0.5);
        c.lineTo(-R * 0.7, R * 0.5);
        c.lineTo(R * 0.4, R * 0.7);
        c.closePath();
        c.fill();
        c.strokeStyle = '#ff5078';
        c.lineWidth = Math.max(1.5, R * 0.06);
        c.stroke();
        // Swept rear fins
        c.fillStyle = '#ff4a78';
        c.beginPath();
        c.moveTo(-R * 0.5, -R * 0.5); c.lineTo(-R * 0.95, -R * 0.85); c.lineTo(-R * 0.6, -R * 0.3); c.closePath(); c.fill();
        c.beginPath();
        c.moveTo(-R * 0.5, R * 0.5); c.lineTo(-R * 0.95, R * 0.85); c.lineTo(-R * 0.6, R * 0.3); c.closePath(); c.fill();
        // Long precision cannon
        c.fillStyle = '#3a0818';
        c.fillRect(R * 0.3, -R * 0.1, R * 0.85, R * 0.2);
        c.fillStyle = '#ff5078';
        c.fillRect(R * 1.05, -R * 0.06, R * 0.12, R * 0.12);
        // Glowing cockpit eye
        c.fillStyle = `rgba(255,${120 + Math.floor(Math.sin(t * 6 + seed) * 40)},150,0.9)`;
        c.beginPath();
        c.arc(R * 0.05, 0, R * 0.16, 0, Math.PI * 2);
        c.fill();
        break;
      }

      // ── VORTEX: rapid-cannon + deployable front shield arc. ──
      case EnemyType.VORTEX: {
        // Rotating hexagonal core
        c.fillStyle = '#0a3a4a';
        c.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + t * 0.6;
          const px = Math.cos(a) * R * 0.62;
          const py = Math.sin(a) * R * 0.62;
          if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath();
        c.fill();
        c.strokeStyle = '#50d2ff';
        c.lineWidth = Math.max(1.5, R * 0.05);
        c.stroke();
        // Rapid twin cannon barrels
        c.fillStyle = '#08222c';
        c.fillRect(R * 0.4, -R * 0.26, R * 0.7, R * 0.16);
        c.fillRect(R * 0.4, R * 0.1, R * 0.7, R * 0.16);
        // Core glow
        const cg = c.createRadialGradient(0, 0, R * 0.1, 0, 0, R * 0.4);
        cg.addColorStop(0, 'rgba(120,230,255,0.9)');
        cg.addColorStop(1, 'rgba(80,210,255,0)');
        c.fillStyle = cg;
        c.beginPath(); c.arc(0, 0, R * 0.4, 0, Math.PI * 2); c.fill();
        // Deployable shield arc — front-facing energy barrier
        if (enemy.vxShieldActive && (enemy.vxShieldHp ?? 0) > 0) {
          const sr = GAME_CONSTANTS.VORTEX_SHIELD_RADIUS;
          const arc = GAME_CONSTANTS.VORTEX_SHIELD_ARC;
          const frac = (enemy.vxShieldHp ?? 0) / (enemy.vxShieldMax ?? 1);
          const flick = 0.7 + Math.sin(t * 20) * 0.1;
          c.strokeStyle = `rgba(120,230,255,${(0.35 + frac * 0.5) * flick})`;
          c.lineWidth = Math.max(3, R * 0.14);
          c.beginPath();
          c.arc(0, 0, sr, -arc, arc);
          c.stroke();
          // inner faint fill band
          c.strokeStyle = `rgba(200,245,255,${0.25 * frac})`;
          c.lineWidth = Math.max(1.5, R * 0.06);
          c.beginPath();
          c.arc(0, 0, sr - R * 0.12, -arc, arc);
          c.stroke();
        }
        break;
      }

      // ── IGNI: hulking shotgunner. Wide double-barrel + brace charge glow. ──
      case EnemyType.IGNI: {
        const wind = enemy.igniFireWindup ?? 0;
        // Bulky armored body
        c.fillStyle = '#5a3410';
        c.beginPath();
        c.moveTo(R * 0.5, -R * 0.85);
        c.lineTo(R * 0.9, -R * 0.5);
        c.lineTo(R * 0.9, R * 0.5);
        c.lineTo(R * 0.5, R * 0.85);
        c.lineTo(-R * 0.7, R * 0.6);
        c.lineTo(-R * 0.7, -R * 0.6);
        c.closePath();
        c.fill();
        c.strokeStyle = '#ffb020';
        c.lineWidth = Math.max(1.5, R * 0.05);
        c.stroke();
        // Wide double-barrel shotgun
        c.fillStyle = '#2a1808';
        c.fillRect(R * 0.55, -R * 0.42, R * 0.55, R * 0.3);
        c.fillRect(R * 0.55, R * 0.12, R * 0.55, R * 0.3);
        // Barrel muzzle brace charge glow
        if (wind > 0) {
          const prog = 1 - Math.min(1, wind / GAME_CONSTANTS.IGNI_FIRE_WINDUP);
          const gr = c.createRadialGradient(R * 1.05, 0, R * 0.05, R * 1.05, 0, R * 0.6);
          gr.addColorStop(0, `rgba(255,220,140,${0.5 + prog * 0.45})`);
          gr.addColorStop(0.5, `rgba(255,150,40,${0.3 + prog * 0.3})`);
          gr.addColorStop(1, 'rgba(255,120,30,0)');
          c.fillStyle = gr;
          c.beginPath(); c.arc(R * 1.05, -R * 0.27, R * 0.32, 0, Math.PI * 2); c.fill();
          c.beginPath(); c.arc(R * 1.05, R * 0.27, R * 0.32, 0, Math.PI * 2); c.fill();
        }
        // Ammo drum on the back
        c.fillStyle = '#6e4418';
        c.beginPath(); c.arc(-R * 0.4, 0, R * 0.3, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#ffb020';
        c.lineWidth = Math.max(1, R * 0.03);
        c.stroke();
        break;
      }

      case EnemyType.SASQUATCH: {
        // Huge olive-brown juggernaut — heavy plated body + rotating barrel cluster
        const sqSpin = enemy.sqSpinAngle ?? 0;
        c.fillStyle = '#6B7030';
        c.beginPath();
        c.moveTo(R * 0.8, -R * 0.9);
        c.lineTo(R, -R * 0.4);
        c.lineTo(R, R * 0.4);
        c.lineTo(R * 0.8, R * 0.9);
        c.lineTo(-R * 0.8, R * 0.85);
        c.lineTo(-R * 0.9, 0);
        c.lineTo(-R * 0.8, -R * 0.85);
        c.closePath();
        c.fill();
        c.strokeStyle = '#8AA440';
        c.lineWidth = Math.max(2, R * 0.06);
        c.stroke();
        // Turret ring
        c.beginPath();
        c.arc(0, 0, R * 0.4, 0, Math.PI * 2);
        c.fillStyle = '#555B28';
        c.fill();
        c.strokeStyle = '#8AA440';
        c.lineWidth = 1.5;
        c.stroke();
        // Rotating barrel cluster (4 barrels)
        for (let i = 0; i < 4; i++) {
          const ba = sqSpin + (Math.PI / 2) * i;
          const bx = Math.cos(ba) * R * 0.25;
          const by = Math.sin(ba) * R * 0.25;
          c.fillStyle = '#444820';
          c.fillRect(bx - 2, by - R * 0.5, 4, R * 0.5);
        }
        // Cockpit eye
        c.beginPath();
        c.arc(0, 0, R * 0.12, 0, Math.PI * 2);
        c.fillStyle = hpRatio > 0.5 ? '#CCDD44' : '#FF6633';
        c.fill();
        break;
      }
      case EnemyType.APHID: {
        // Small acid-green swarmer — teardrop shape
        c.fillStyle = '#3DA828';
        c.beginPath();
        c.moveTo(R * 0.9, 0);
        c.quadraticCurveTo(R * 0.3, -R * 0.7, -R * 0.6, 0);
        c.quadraticCurveTo(R * 0.3, R * 0.7, R * 0.9, 0);
        c.closePath();
        c.fill();
        c.strokeStyle = '#55CC30';
        c.lineWidth = 1;
        c.stroke();
        // Eye dot
        c.beginPath();
        c.arc(R * 0.2, 0, R * 0.18, 0, Math.PI * 2);
        c.fillStyle = '#EEFFAA';
        c.fill();
        break;
      }
      default:
        break;
    }

    // ── Universal battle damage: scorching, then venting sparks near death ──
    if (hpRatio < 0.62 && enemy.type !== EnemyType.BASTION) {
      const dmg = 1 - hpRatio / 0.62;
      c.fillStyle = `rgba(12,8,6,${0.3 + dmg * 0.4})`;
      for (let i = 0; i < 3; i++) {
        const a = seed * (i + 3) * 2.4;
        const bx = Math.cos(a) * R * 0.42;
        const by = Math.sin(a * 1.7) * R * 0.36;
        c.beginPath();
        c.arc(bx, by, R * (0.1 + 0.07 * ((i + seed) % 1)), 0, Math.PI * 2);
        c.fill();
      }
      if (hpRatio < 0.3) {
        // Ruptured plate — a bright torn gash venting sparks
        const flick = Math.abs(Math.sin(t * 22 + seed * 9));
        c.strokeStyle = `rgba(255,${Math.round(90 + 120 * flick)},40,${0.5 + flick * 0.5})`;
        c.lineWidth = Math.max(1.5, R * 0.08);
        c.beginPath();
        c.moveTo(-R * 0.3, -R * 0.2);
        c.lineTo(R * 0.05, R * 0.12);
        c.stroke();
        if (flick > 0.75) {
          c.fillStyle = 'rgba(255,220,150,0.9)';
          c.beginPath();
          c.arc(R * 0.05, R * 0.12, R * 0.07, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    c.restore();
  }

  /**
   * PACK TETHERS — dim formation lines binding same-pack siblings to their
   * shared centroid, so a swarm reads as ONE coordinated unit rather than N
   * unrelated dots. Drawn UNDER the enemies (call before the enemy loop).
   */
  drawPackTethers(enemies: Enemy[]) {
    const c = this.ctx;
    // Group alive pack members by packId
    const packs = new Map<number, Enemy[]>();
    for (const e of enemies) {
      if (!e.alive || !e.packId) continue;
      let arr = packs.get(e.packId);
      if (!arr) { arr = []; packs.set(e.packId, arr); }
      arr.push(e);
    }
    if (packs.size === 0) return;

    const range = GAME_CONSTANTS.PACK_TETHER_RANGE;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2);

    c.save();
    c.lineCap = 'round';
    for (const members of packs.values()) {
      if (members.length < 2) continue;
      // Centroid
      let cx = 0, cy = 0;
      for (const m of members) { cx += m.x; cy += m.y; }
      cx /= members.length; cy /= members.length;
      if (!this.isOnScreen(cx, cy, range + 120)) continue;
      const [hx, hy] = this.worldToScreen(cx, cy);

      // Spokes to the pack hub
      for (const m of members) {
        const d = Math.hypot(m.x - cx, m.y - cy);
        if (d > range) continue;
        const fade = (1 - d / range) * 0.3;
        if (fade <= 0.01) continue;
        const [mx, my] = this.worldToScreen(m.x, m.y);
        c.strokeStyle = `rgba(255,90,70,${fade * (0.55 + pulse * 0.45)})`;
        c.lineWidth = 1;
        c.setLineDash([4, 7]);
        c.lineDashOffset = -this.time * 26;
        c.beginPath();
        c.moveTo(hx, hy);
        c.lineTo(mx, my);
        c.stroke();
      }

      // Hub node — a small breathing diamond marking the pack's shared anchor
      c.setLineDash([]);
      const r = 3 + pulse * 1.6;
      c.strokeStyle = `rgba(255,120,90,${0.18 + pulse * 0.18})`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(hx, hy - r); c.lineTo(hx + r, hy); c.lineTo(hx, hy + r); c.lineTo(hx - r, hy);
      c.closePath();
      c.stroke();
    }
    c.setLineDash([]);
    c.restore();
  }

  /**
   * Draw one of the reviewed transparent enemy models. The source art faces
   * upward; the game convention faces right at angle 0, hence the quarter-turn.
   * Returning false keeps the procedural renderer available while an image is
   * still loading (or if a future asset fails to load).
   */
  private drawEnemySprite(sx: number, sy: number, enemy: Enemy): boolean {
    const sprite = this.enemySprites.get(enemy.type);
    if (!sprite || !this.enemySpriteLoaded.has(enemy.type)) return false;

    const iw = sprite.naturalWidth || sprite.width;
    const ih = sprite.naturalHeight || sprite.height;
    if (!iw || !ih) return false;

    const c = this.ctx;
    // Keep the long axis close to the established procedural silhouette. This
    // deliberately uses no shadow, matte, or compositing glow: the PNG alpha
    // edge is the only outer edge so transparent art cannot acquire a halo.
    const scale = (enemy.radius * 2.8) / Math.max(iw, ih);
    const dw = iw * scale;
    const dh = ih * scale;
    c.save();
    c.translate(sx, sy);
    c.rotate(enemy.angle + Math.PI / 2);
    c.globalCompositeOperation = 'source-over';
    c.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in c) c.imageSmoothingQuality = 'high';
    c.filter = enemy.hitFlashTimer > 0 ? 'brightness(2.5)' : 'none';
    c.drawImage(sprite, -dw / 2, -dh / 2, dw, dh);
    c.restore();
    return true;
  }

  drawEnemy(enemy: Enemy) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(enemy.x, enemy.y);

    // JACKAL HUNTER VISION — infra-red heat signature painted UNDER the hull so hostiles
    // blaze red-hot through the night-vision optic. Hotter core for wounded/elite units.
    if (this.jackalHuntActive) {
      const pulse = 0.72 + Math.sin(this.time * 4 + enemy.x * 0.01) * 0.14;
      const hr = enemy.radius * 2.3;
      c.save();
      c.globalCompositeOperation = 'screen';
      const ir = c.createRadialGradient(sx, sy, 0, sx, sy, hr);
      ir.addColorStop(0, `rgba(255,240,180,${0.85 * pulse})`);
      ir.addColorStop(0.35, `rgba(255,110,40,${0.62 * pulse})`);
      ir.addColorStop(0.7, `rgba(210,30,20,${0.34 * pulse})`);
      ir.addColorStop(1, 'rgba(120,0,0,0)');
      c.fillStyle = ir;
      c.beginPath();
      c.arc(sx, sy, hr, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // ARRIVAL TELEGRAPH — a hard breach flash as a freshly-spawned unit lands.
    // Expanding shock ring + inner glare, fading over PACK_ARRIVAL_FLASH.
    if (enemy.spawnFlashTimer && enemy.spawnFlashTimer > 0) {
      const t = 1 - enemy.spawnFlashTimer / GAME_CONSTANTS.PACK_ARRIVAL_FLASH; // 0 -> 1
      const ease = 1 - Math.pow(1 - t, 3);
      const a = 1 - t;
      c.save();
      // Shock ring punching outward
      c.strokeStyle = `rgba(255,120,80,${a * 0.75})`;
      c.lineWidth = 2.5 * a + 0.5;
      c.shadowColor = 'rgba(255,90,50,0.8)';
      c.shadowBlur = 14 * a;
      c.beginPath();
      c.arc(sx, sy, enemy.radius + ease * 46, 0, Math.PI * 2);
      c.stroke();
      // Second, faster ghost ring
      c.strokeStyle = `rgba(255,200,150,${a * a * 0.5})`;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(sx, sy, enemy.radius + ease * 74, 0, Math.PI * 2);
      c.stroke();
      // Inner glare that collapses onto the hull
      c.shadowBlur = 0;
      const g = c.createRadialGradient(sx, sy, 0, sx, sy, enemy.radius * (1.6 - ease * 0.5));
      g.addColorStop(0, `rgba(255,220,190,${a * 0.5})`);
      g.addColorStop(1, 'rgba(255,90,50,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(sx, sy, enemy.radius * (1.6 - ease * 0.5), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    // SWEEP O18 — hoist hp ratio (used in threshold check + HP bar)
    const eHpRatio = enemy.maxHp > 0 ? enemy.hp / enemy.maxHp : 0;
    if ((enemy.isBoss || enemy.type === EnemyType.JENNIFER)
        && eHpRatio <= GAME_CONSTANTS.BOSS_EXECUTION_HP_FRAC) {
      this.drawBossExecutionAura(sx, sy, enemy.radius);
    }

    // THE BASTION — stronghold boss has its own bespoke fortress renderer
    if (enemy.type === EnemyType.BASTION) { this.drawBastion(enemy); return; }
    // UMBRA — apex final boss has its own bespoke predator-mask renderer
    if (enemy.type === EnemyType.UMBRA) { this.drawUmbra(enemy); return; }
    if (enemy.type === EnemyType.UMBRA_HEAD) { this.drawUmbraHead(enemy); return; }
    // MOLOCH — THE FOURFOLD MAW — expansion apex furnace-idol renderer
    if (enemy.type === EnemyType.MOLOCH) { this.drawMoloch(enemy); return; }

    // SONAR/FLASHFRAG paint — a tracked cyan reticle ring around the marked target
    if (enemy.sonarMark && enemy.sonarMark > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
      const rr = enemy.radius + 6 + pulse * 2;
      c.save();
      c.strokeStyle = `rgba(0,229,208,${0.5 + pulse * 0.3})`;
      c.lineWidth = 2;
      c.shadowColor = 'rgba(0,229,208,0.7)';
      c.shadowBlur = 10;
      c.beginPath();
      c.arc(sx, sy, rr, 0, Math.PI * 2);
      c.stroke();
      // tracked-target corner brackets
      c.shadowBlur = 0;
      c.lineWidth = 2;
      for (let q = 0; q < 4; q++) {
        const base = q * (Math.PI / 2) + Math.PI / 4;
        c.beginPath();
        c.arc(sx, sy, rr + 3, base - 0.28, base + 0.28);
        c.stroke();
      }
      c.restore();
    }

    let tank: TankVisual;
    switch (enemy.type) {
      case EnemyType.ARTILLERY:
        tank = enemy.isCharging ? ARTILLERY_TANK_CHARGING : ARTILLERY_TANK;
        break;
      case EnemyType.BRUTE:
        tank = enemy.isCharging ? BRUTE_TANK_CHARGING : BRUTE_TANK;
        break;
      case EnemyType.WRAITH:
        tank = WRAITH_TANK;
        break;
      case EnemyType.INFILTRATOR:
        tank = (enemy.inf && enemy.inf.dashTelegraph > 0) ? INFILTRATOR_TANK_TELEGRAPH : INFILTRATOR_TANK;
        break;
      case EnemyType.JENNIFER: {
        const jen = enemy.jennifer;
        if (jen && jen.phaseShiftTelegraph > 0) tank = JENNIFER_TANK_PHASE;
        else if (jen && jen.enraged) tank = JENNIFER_TANK_ENRAGED;
        else tank = JENNIFER_TANK;
        break;
      }
      case EnemyType.VANGUARD:
        tank = VANGUARD_TANK;
        break;
      case EnemyType.STALKER:
        tank = STALKER_TANK;
        break;
      case EnemyType.WEAVER:
        tank = WEAVER_TANK;
        break;
      case EnemyType.STINGER:
        tank = STINGER_TANK;
        break;
      case EnemyType.FIRESTARTER:
        tank = FIRESTARTER_TANK;
        break;
      case EnemyType.ARES:
        tank = ARES_TANK;
        break;
      case EnemyType.DARK_MATTER:
        tank = DARK_MATTER_TANK;
        break;
      case EnemyType.VORTEX:
        tank = VORTEX_TANK;
        break;
      case EnemyType.IGNI:
        tank = IGNI_TANK;
        break;
      case EnemyType.SASQUATCH:
        tank = SASQUATCH_TANK;
        break;
      case EnemyType.APHID:
        tank = APHID_TANK;
        break;
      default:
        tank = FODDER_TANK;
        break;
    }

    // Wraith ghostly transparency — pulsing alpha + phase-blink shimmer
    if (enemy.type === EnemyType.WRAITH) {
      let pulse = 0.4 + Math.sin(this.time * 6) * 0.15;
      // Phase-blink shimmer: rapid flicker when about to phase through a wall
      if (enemy.phaseBlinkTimer !== undefined && enemy.phaseBlinkTimer > (GAME_CONSTANTS.WRAITH_PHASE_BLINK_COOLDOWN - GAME_CONSTANTS.WRAITH_PHASE_BLINK_DURATION)) {
        pulse *= 0.3 + Math.sin(this.time * 30) * 0.4; // rapid flicker
      }
      c.globalAlpha = Math.max(0.05, pulse);
    }

    // STALKER cloak — fade toward the eased cloak alpha while hidden
    if (enemy.type === EnemyType.STALKER && enemy.triad) {
      c.globalAlpha = Math.min(c.globalAlpha, Math.max(0.05, enemy.triad.cloakAlpha));
    }

    // Stunned visual
    if (enemy.isStunned && Math.floor(this.time * 15) % 2 === 0) {
      c.globalAlpha = Math.min(c.globalAlpha, 0.3);
    }

    // LAST SUPPER — prey beacon on the nearest edible hulls, readable through the slow-mo murk.
    if (enemy.lastSupperPrey) this.drawPreyBeacon(sx, sy, enemy.radius);

    // Retreat burn — drawn UNDER the chassis so the cones appear to erupt from the back plate.
    this.drawRetreatFlare(sx, sy, enemy);

    if (enemy.type === EnemyType.DARK_MATTER) {
      // DARK MATTER owns a bespoke stealth-hull draw path (no shared chassis, no maw).
      this.drawDarkMatterHull(sx, sy, enemy, eHpRatio);
    } else if (this.drawEnemySprite(sx, sy, enemy)) {
      // The reviewed sprite already contains the complete enemy silhouette;
      // keep the external telegraphs and post-body damage overlays below.
    } else {
      this.drawTank(sx, sy, enemy.angle, enemy.radius, tank, enemy.hitFlashTimer);

      // ENEMY PHASE — per-class silhouette hardware + battle-damage state. Drawn on
      // top of the shared chassis so each archetype reads instantly by shape alone.
      this.drawEnemyClassDetail(sx, sy, enemy, tank, eHpRatio);
    }

    // METAL SHEEN — a restrained moving specular sweep keeps enemy hulls from
    // reading as flat fills. Paint-only: it does not affect hitboxes or state.
    if (enemy.type !== EnemyType.WRAITH && enemy.type !== EnemyType.DARK_MATTER) {
      const phase = (this.time * 0.75 + enemy.id * 0.37) % 1;
      const shine = Math.sin(phase * Math.PI * 2);
      if (shine > 0.05) {
        c.save();
        c.translate(sx, sy);
        c.rotate(enemy.angle);
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = 0.08 + shine * 0.1;
        c.strokeStyle = '#FFFFFF';
        c.lineWidth = Math.max(1, enemy.radius * 0.06);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-enemy.radius * 0.78, -enemy.radius * 0.5);
        c.lineTo(enemy.radius * 0.05, -enemy.radius * 0.72);
        c.stroke();
        c.fillStyle = '#D9FBFF';
        c.beginPath();
        c.arc(enemy.radius * 0.35, -enemy.radius * 0.42, Math.max(0.8, enemy.radius * 0.07), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    // WRATH Phase 2 — burning enemies get a flickering orange-red fire overlay
    if (enemy.burning) {
      const flicker = 0.25 + Math.sin(this.time * 18 + enemy.id) * 0.15 + Math.sin(this.time * 31) * 0.1;
      c.globalAlpha = flicker;
      c.fillStyle = '#FF5500';
      c.beginPath();
      c.arc(sx, sy, enemy.radius + 2, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    // BATTLE DAMAGE — wounded (non-boss) hulls trail smoke and throw sparks the
    // closer they are to death. Purely cosmetic feedback that a target is nearly
    // finished; deterministic per-enemy so it never flickers randomly frame to frame.
    if (!enemy.isBoss && !enemy.burning && eHpRatio > 0 && eHpRatio < 0.45) {
      const wound = 1 - eHpRatio / 0.45; // 0 at 45% hp → 1 at death's door
      const seed = enemy.id * 0.618;
      // Rising smoke plume off the hull rear.
      const plumes = eHpRatio < 0.22 ? 2 : 1;
      for (let sI = 0; sI < plumes; sI++) {
        const ph = (this.time * 0.8 + seed + sI * 0.5) % 1;
        const rise = ph * (enemy.radius + 14);
        const drift = Math.sin(this.time * 1.6 + seed + sI) * 4;
        const puffR = (3 + ph * 7 + wound * 3) * this.zoom;
        const puffA = (0.28 * (1 - ph)) * (0.5 + wound * 0.5);
        const px = sx + drift * this.zoom;
        const py = sy - rise * this.zoom - enemy.radius * 0.3 * this.zoom;
        const g = c.createRadialGradient(px, py, 0, px, py, puffR);
        g.addColorStop(0, `rgba(40,36,34,${puffA})`);
        g.addColorStop(1, 'rgba(40,36,34,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(px, py, puffR, 0, Math.PI * 2);
        c.fill();
      }
      // Sputtering sparks when critically wounded.
      if (eHpRatio < 0.28) {
        const spark = Math.sin(this.time * 22 + seed * 13) * 0.5 + Math.sin(this.time * 37 + seed) * 0.5;
        if (spark > 0.55) {
          const sa = (spark - 0.55) / 0.45;
          const ang = seed * 6.28 + this.time * 3;
          const spx = sx + Math.cos(ang) * enemy.radius * 0.6;
          const spy = sy + Math.sin(ang) * enemy.radius * 0.6;
          c.fillStyle = `rgba(255,${180 + Math.floor(sa * 60)},80,${0.6 * sa})`;
          c.beginPath();
          c.arc(spx, spy, (1.4 + sa * 1.6) * this.zoom, 0, Math.PI * 2);
          c.fill();
        }
      }
    }
    c.globalAlpha = 1;

    // Infiltrator silhouette clarity — distinct outer ring + antenna fin
    if (enemy.type === EnemyType.INFILTRATOR) {
      // Persistent violet identification ring — always visible, even under smoke/VFX
      const idPulse = 0.35 + Math.sin(this.time * 4) * 0.15;
      c.strokeStyle = `rgba(164, 92, 255, ${idPulse})`;
      c.lineWidth = 1.5;
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(sx, sy, enemy.radius + 5, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      // Antenna fin — a small triangular spire extending from hull rear
      // Makes the silhouette distinct from every other enemy type
      c.save();
      c.translate(sx, sy);
      c.rotate(enemy.angle + Math.PI); // rear of tank
      const finBase = enemy.radius * 0.6;
      const finTip = enemy.radius + 8;
      c.fillStyle = `rgba(164, 92, 255, ${0.5 + Math.sin(this.time * 5) * 0.2})`;
      c.beginPath();
      c.moveTo(finBase, -2);
      c.lineTo(finTip, 0);
      c.lineTo(finBase, 2);
      c.closePath();
      c.fill();
      // Fin glow
      c.strokeStyle = `rgba(200, 130, 255, ${0.3 + Math.sin(this.time * 6) * 0.2})`;
      c.lineWidth = 1;
      c.stroke();
      c.restore();

      // Enhanced glow envelope — stronger ambient glow so it reads through VFX chaos
      const envGlow = c.createRadialGradient(sx, sy, enemy.radius * 0.5, sx, sy, enemy.radius * 2);
      envGlow.addColorStop(0, `rgba(164, 92, 255, ${0.12 + Math.sin(this.time * 3) * 0.06})`);
      envGlow.addColorStop(1, 'rgba(164, 92, 255, 0)');
      c.fillStyle = envGlow;
      c.beginPath();
      c.arc(sx, sy, enemy.radius * 2, 0, Math.PI * 2);
      c.fill();
    }

        // BOSS accent — INTERCEPTOR PRIME: heavy red hazard ring + armour shimmer
    if (enemy.isBoss) {
      const idPulse = 0.4 + Math.sin(this.time * 3) * 0.2;
      c.strokeStyle = `rgba(255, 51, 85, ${idPulse})`;
      c.lineWidth = 3;
      c.setLineDash([8, 5]);
      c.beginPath();
      c.arc(sx, sy, enemy.radius + 10, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      // Armour shimmer while armour still holds
      if ((enemy.bossArmor ?? 0) > 0) {
        const flash = enemy.armorFlashTimer && enemy.armorFlashTimer > 0 ? 0.6 : 0.25 + Math.sin(this.time * 5) * 0.12;
        c.strokeStyle = `rgba(120, 200, 255, ${flash})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sx, sy, enemy.radius + 4, 0, Math.PI * 2);
        c.stroke();
      }
      // Menacing red glow envelope
      const bossGlow = c.createRadialGradient(sx, sy, enemy.radius * 0.5, sx, sy, enemy.radius * 2.4);
      bossGlow.addColorStop(0, `rgba(255, 51, 85, ${0.16 + Math.sin(this.time * 3) * 0.08})`);
      bossGlow.addColorStop(1, 'rgba(255, 51, 85, 0)');
      c.fillStyle = bossGlow;
      c.beginPath();
      c.arc(sx, sy, enemy.radius * 2.4, 0, Math.PI * 2);
      c.fill();
    }

    // Jennifer identification — blood crimson ring + enraged pulsing aura
    if (enemy.type === EnemyType.JENNIFER) {
      const jen = enemy.jennifer;
      // Persistent crimson identification ring
      const idPulse = 0.4 + Math.sin(this.time * 3.5) * 0.2;
      c.strokeStyle = `rgba(255, 34, 34, ${idPulse})`;
      c.lineWidth = 2;
      c.setLineDash([5, 3]);
      c.beginPath();
      c.arc(sx, sy, enemy.radius + 6, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      // Horns — twin spires on top (Jennifer's silhouette signature)
      c.save();
      c.translate(sx, sy);
      c.rotate(enemy.angle);
      const hornLen = enemy.radius + 10;
      for (const side of [-1, 1]) {
        c.fillStyle = `rgba(255, 34, 34, ${0.6 + Math.sin(this.time * 5) * 0.2})`;
        c.beginPath();
        c.moveTo(enemy.radius * 0.3, side * 4);
        c.lineTo(hornLen, side * 2);
        c.lineTo(enemy.radius * 0.5, side * 1);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Glow envelope
      const glowColor = (jen && jen.enraged) ? '255, 102, 0' : '255, 34, 34';
      const envGlow = c.createRadialGradient(sx, sy, enemy.radius * 0.5, sx, sy, enemy.radius * 2.2);
      envGlow.addColorStop(0, `rgba(${glowColor}, ${0.15 + Math.sin(this.time * 3) * 0.08})`);
      envGlow.addColorStop(1, `rgba(${glowColor}, 0)`);
      c.fillStyle = envGlow;
      c.beginPath();
      c.arc(sx, sy, enemy.radius * 2.2, 0, Math.PI * 2);
      c.fill();

      // Phase-shift telegraph expanding ring
      if (jen && jen.phaseShiftTelegraph > 0) {
        const progress = 1 - jen.phaseShiftTelegraph / GAME_CONSTANTS.JENNIFER_PHASE_SHIFT_TELEGRAPH;
        const ringR = enemy.radius + 20 + progress * 60;
        c.strokeStyle = `rgba(255, 0, 255, ${0.6 - progress * 0.4})`;
        c.lineWidth = 2 + progress * 3;
        c.beginPath();
        c.arc(sx, sy, ringR, 0, Math.PI * 2);
        c.stroke();
      }

      // Enraged pulsing aura (visible fire-like ring)
      if (jen && jen.enraged) {
        const pulse = 0.4 + Math.sin(this.time * 8) * 0.3;
        c.strokeStyle = `rgba(255, 102, 0, ${pulse})`;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(sx, sy, enemy.radius + 12 + Math.sin(this.time * 6) * 3, 0, Math.PI * 2);
        c.stroke();
      }
    }

    // Brute devour threshold indicator — SWEEP C9: eased pulsing glow (no hard on/off strobe)
    if (enemy.type === EnemyType.BRUTE && enemy.devourThreshold && eHpRatio <= enemy.devourThreshold) {
      const ePulse = 0.5 + Math.sin(this.time * 4) * 0.3;
      c.shadowColor = '#FF6600';
      c.shadowBlur = 8 + ePulse * 8;
      c.beginPath();
      c.arc(sx, sy, enemy.radius * 0.5, 0, Math.PI * 2);
      c.fillStyle = `rgba(255, 102, 0, ${0.08 + ePulse * 0.12})`;
      c.fill();
      c.shadowBlur = 0;
    }

    // HP bar above enemy — SWEEP C8: dark backing + border for contrast
    if (enemy.hp < enemy.maxHp) {
      const barW = enemy.radius * 2.5;
      const barH = enemy.type === EnemyType.BRUTE ? 5 : 3;
      const barX = sx - barW / 2;
      const barY = sy - enemy.radius - 14;
      // Dark outer border (1px padding)
      c.fillStyle = 'rgba(0,0,0,0.75)';
      c.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
      // Inner background
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(barX, barY, barW, barH);
      const hpRatio = Math.max(0, eHpRatio);
      let barColor = '#A855F7'; // fodder purple
      if (enemy.type === EnemyType.ARTILLERY) barColor = '#3B82F6'; // blue
      else if (enemy.type === EnemyType.BRUTE) barColor = '#D97706'; // amber/orange
      else if (enemy.type === EnemyType.WRAITH) barColor = '#2DD4BF'; // teal
      else if (enemy.type === EnemyType.INFILTRATOR) barColor = '#C488FF'; // violet
      else if (enemy.type === EnemyType.STINGER) barColor = '#7CFF4D'; // acid green
      if (hpRatio < 0.3) barColor = '#EF4444'; // red when low
      // Brute devour threshold marker
      if (enemy.type === EnemyType.BRUTE && enemy.devourThreshold) {
        const threshX = barX + barW * enemy.devourThreshold;
        c.fillStyle = 'rgba(255, 102, 0, 0.6)';
        c.fillRect(threshX - 1, barY - 1, 2, barH + 2);
      }
      c.fillStyle = barColor;
      c.fillRect(barX, barY, barW * hpRatio, barH);
    }

    // Artillery laser sight (passive targeting line when NOT charging)
    if (enemy.type === EnemyType.ARTILLERY && !enemy.isCharging && enemy.laserSightTarget) {
      const [lx, ly] = this.worldToScreen(enemy.laserSightTarget.x, enemy.laserSightTarget.y);
      c.save();
      c.setLineDash([3, 6]);
      c.lineDashOffset = -this.time * 20;
      c.strokeStyle = 'rgba(255, 215, 0, 0.12)';
      c.lineWidth = 1;
      c.globalAlpha = 0.35;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(lx, ly);
      c.stroke();
      c.setLineDash([]);
      // Tiny aim dot at player position
      c.fillStyle = 'rgba(255, 215, 0, 0.2)';
      c.beginPath();
      c.arc(lx, ly, 3, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // Artillery charge line (escalating telegraph)
    if (enemy.type === EnemyType.ARTILLERY && enemy.isCharging && enemy.chargeTarget) {
      const [tx, ty] = this.worldToScreen(enemy.chargeTarget.x, enemy.chargeTarget.y);
      const chargeProgress = 1 - (enemy.chargeTimer / GAME_CONSTANTS.ARTILLERY_CHARGE_TIME);

      // Pulsing warning line
      c.setLineDash(ARTILLERY_LASER_VISUAL.chargeLineDashPattern);
      c.strokeStyle = ARTILLERY_LASER_VISUAL.chargeLineColor;
      c.lineWidth = ARTILLERY_LASER_VISUAL.chargeLineWidth + chargeProgress * 3;
      c.globalAlpha = 0.3 + chargeProgress * 0.5;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(tx, ty);
      c.stroke();
      c.setLineDash([]);

      // Target reticle
      c.strokeStyle = `rgba(251, 191, 36, ${0.2 + chargeProgress * 0.6})`;
      c.lineWidth = 1.5;
      const retSize = 12 - chargeProgress * 6;
      c.beginPath();
      c.arc(tx, ty, retSize, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(tx - retSize - 4, ty); c.lineTo(tx + retSize + 4, ty);
      c.moveTo(tx, ty - retSize - 4); c.lineTo(tx, ty + retSize + 4);
      c.stroke();

      // C13 — colorblind-safe inner diamond shape (shape-based, not hue-only)
      const dSize = retSize * 0.6;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(tx, ty - dSize); c.lineTo(tx + dSize, ty);
      c.lineTo(tx, ty + dSize); c.lineTo(tx - dSize, ty);
      c.closePath();
      c.stroke();

      c.globalAlpha = 1;
    }

    // Infiltrator readable tells (all telegraphed, never hidden)
    if (enemy.type === EnemyType.INFILTRATOR && enemy.inf) {
      const inf = enemy.inf;

      // Dash telegraph — a charging lunge line + ring along the locked direction
      if (inf.dashTelegraph > 0) {
        const prog = 1 - inf.dashTelegraph / GAME_CONSTANTS.INFILTRATOR_DASH_TELEGRAPH;
        const len = GAME_CONSTANTS.INFILTRATOR_DASH_RANGE_MAX * 0.6;
        const ex = sx + inf.dashDirX * len;
        const ey = sy + inf.dashDirY * len;
        c.save();
        c.setLineDash([10, 8]);
        c.lineDashOffset = -this.time * 40;
        c.strokeStyle = `rgba(255, 79, 216, ${0.35 + prog * 0.5})`;
        c.lineWidth = 2 + prog * 3;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(ex, ey);
        c.stroke();
        c.setLineDash([]);
        // Charging ring tightening around the Infiltrator
        c.strokeStyle = `rgba(255, 79, 216, ${0.3 + prog * 0.6})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sx, sy, enemy.radius * (2.2 - prog * 1.2), 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Backup-call telegraph — expanding radio pulse rings
      if (inf.backupTelegraph > 0) {
        const total = GAME_CONSTANTS.INFILTRATOR_BACKUP_TELEGRAPH;
        const prog = 1 - inf.backupTelegraph / total;
        c.save();
        for (let i = 0; i < 3; i++) {
          const ringProg = (prog + i * 0.33) % 1;
          c.strokeStyle = `rgba(196, 136, 255, ${0.5 * (1 - ringProg)})`;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(sx, sy, enemy.radius + ringProg * 70, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      }

      // Resource-theft intent — visible tether to the player's threatened meal.
      // The Infiltrator can steal, but it never steals invisibly.
      if (inf.currentAction === 'STEAL' && inf.stealTargetX != null && inf.stealTargetY != null) {
        const [tx, ty] = this.worldToScreen(inf.stealTargetX, inf.stealTargetY);
        c.save();
        c.setLineDash([5, 7]);
        c.lineDashOffset = -this.time * 24;
        c.strokeStyle = 'rgba(255, 79, 216, 0.75)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(tx, ty);
        c.stroke();
        c.setLineDash([]);
        c.fillStyle = '#FF4FD8';
        c.font = `bold 10px ${UI_THEME.fontFamily}`;
        c.textAlign = 'center';
        c.fillText('MEAL MARKED', tx, ty - 18);
        c.restore();
      }

      // Recovery vulnerability countdown — a stable, readable punish window.
      if (inf.dashRecovery > 0) {
        const recoveryRatio = Math.max(0, Math.min(1, inf.dashRecovery / GAME_CONSTANTS.INFILTRATOR_DASH_RECOVERY));
        c.save();
        c.shadowColor = '#FF4FD8';
        c.shadowBlur = 12;
        c.strokeStyle = 'rgba(255, 79, 216, 0.95)';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(sx, sy, enemy.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * recoveryRatio);
        c.stroke();
        c.shadowBlur = 0;
        c.fillStyle = '#FFFFFF';
        c.font = `bold 10px ${UI_THEME.fontFamily}`;
        c.textAlign = 'center';
        c.fillText('DEVOUR', sx, sy - enemy.radius - 12);
        c.restore();
      }

      // Interrupt labels make high-value aggression windows explicit.
      if (inf.backupTelegraph > 0) {
        c.save();
        c.fillStyle = '#FF8AE8';
        c.font = `bold 10px ${UI_THEME.fontFamily}`;
        c.textAlign = 'center';
        c.fillText('SHOOT TO INTERRUPT', sx, sy - enemy.radius - 16);
        c.restore();
      }

      // BAIT invite tell — a taunting, beckoning stance daring the player to commit a dash.
      // Slow breathing ring + a forward blade glint along the facing so the dare is readable.
      if (inf.state === 'BAIT') {
        c.save();
        const breathe = 0.5 + 0.5 * Math.sin(this.time * 4);
        // Beckoning ring — pulses outward, hollow and inviting
        c.strokeStyle = `rgba(255, 79, 168, ${0.35 + breathe * 0.4})`;
        c.lineWidth = 2 + breathe * 1.5;
        c.shadowColor = '#FF4FA0';
        c.shadowBlur = 10 + breathe * 8;
        c.beginPath();
        c.arc(sx, sy, enemy.radius + 8 + breathe * 6, 0, Math.PI * 2);
        c.stroke();
        // Forward blade glint along the facing — the counter waiting to spring
        const gx = sx + Math.cos(enemy.angle) * (enemy.radius + 14);
        const gy = sy + Math.sin(enemy.angle) * (enemy.radius + 14);
        c.strokeStyle = `rgba(255, 120, 200, ${0.5 + breathe * 0.5})`;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(sx + Math.cos(enemy.angle) * enemy.radius, sy + Math.sin(enemy.angle) * enemy.radius);
        c.lineTo(gx, gy);
        c.stroke();
        c.restore();
      }
    }

    // Elite BRACE guard cue — armored elites hardening against a sensed incoming dash.
    // Amber hardening arc facing the player: readable warning that a deflect is primed.
    if ((enemy.braceTimer ?? 0) > 0 &&
        (enemy.type === EnemyType.BRUTE || enemy.type === EnemyType.ARTILLERY)) {
      c.save();
      const bt = enemy.braceTimer ?? 0;
      const flare = 0.4 + 0.6 * Math.abs(Math.sin(this.time * 16));
      c.strokeStyle = `rgba(255, 176, 0, ${0.55 + flare * 0.4})`;
      c.lineWidth = 3.5;
      c.shadowColor = '#FFB000';
      c.shadowBlur = 14;
      // Hardening arc across the front (facing) — a raised guard
      c.beginPath();
      c.arc(sx, sy, enemy.radius + 5, enemy.angle - Math.PI * 0.55, enemy.angle + Math.PI * 0.55);
      c.stroke();
      // Inner tightening glint scales with remaining brace
      c.globalAlpha = 0.4 + 0.4 * bt;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(sx, sy, enemy.radius + 1, enemy.angle - Math.PI * 0.45, enemy.angle + Math.PI * 0.45);
      c.stroke();
      c.restore();
    }

    // ELITE overlay — a menacing accent ring, glow envelope, and a crown of chevron
    // spikes so a promoted variant reads instantly as a heavier threat. Uses the
    // per-elite hue tagged at spawn (falls back to gold).
    if (enemy.elite) {
      const hue = enemy.eliteHue ?? '#FFD700';
      const pulse = 0.45 + Math.sin(this.time * 4 + enemy.id) * 0.25;
      c.save();
      // Rotating hazard ring
      c.strokeStyle = hue;
      c.globalAlpha = 0.5 + pulse * 0.4;
      c.lineWidth = 2.5;
      c.setLineDash([7, 5]);
      c.lineDashOffset = -this.time * 26;
      c.beginPath();
      c.arc(sx, sy, enemy.radius + 8, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;
      // Glow envelope
      const rgb = this.hexToRgb(hue);
      const glow = c.createRadialGradient(sx, sy, enemy.radius * 0.5, sx, sy, enemy.radius * 2.3);
      glow.addColorStop(0, `rgba(${rgb}, ${0.14 + pulse * 0.08})`);
      glow.addColorStop(1, `rgba(${rgb}, 0)`);
      c.fillStyle = glow;
      c.beginPath();
      c.arc(sx, sy, enemy.radius * 2.3, 0, Math.PI * 2);
      c.fill();
      // Crown of chevron spikes ringing the hull
      c.strokeStyle = hue;
      c.lineWidth = 2;
      c.globalAlpha = 0.7 + pulse * 0.3;
      const spikes = 8;
      const inner = enemy.radius + 4;
      const outer = enemy.radius + 11 + pulse * 2;
      for (let i = 0; i < spikes; i++) {
        const a = (i / spikes) * Math.PI * 2 + this.time * 0.6;
        c.beginPath();
        c.moveTo(sx + Math.cos(a - 0.12) * inner, sy + Math.sin(a - 0.12) * inner);
        c.lineTo(sx + Math.cos(a) * outer, sy + Math.sin(a) * outer);
        c.lineTo(sx + Math.cos(a + 0.12) * inner, sy + Math.sin(a + 0.12) * inner);
        c.stroke();
      }
      c.restore();
    }

    // Awareness icon (Intimate Predator) — drawn last so it sits above the tank.
    this.drawAwarenessIcon(enemy, sx, sy);
  }
  // Floating awareness indicator above an enemy.
  //  SUSPICIOUS -> amber '?'   ALERT -> red '!'   ENGAGED -> throbbing vein glyph
  private drawAwarenessIcon(enemy: Enemy, sx: number, sy: number) {
    const aw = enemy.awareness;
    if (aw === undefined || aw === Awareness.UNAWARE) return;
    if (enemy.type === EnemyType.JENNIFER) return; // apex has its own presence
    const scale = enemy.iconScale ?? 1;
    if (scale <= 0.02) return;

    const c = this.ctx;
    const pulse = enemy.iconPulse ?? 0;
    const bob = Math.sin(pulse) * 3;
    const iy = sy - enemy.radius - 20 + bob;

    c.save();
    c.translate(sx, iy);
    c.scale(scale, scale);
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    if (aw === Awareness.SUSPICIOUS) {
      c.shadowColor = '#FFB020';
      c.shadowBlur = 10;
      c.fillStyle = '#FFC44D';
      c.font = '700 26px "Teko", "Impact", sans-serif';
      c.fillText('?', 0, 0);
    } else if (aw === Awareness.ALERT) {
      c.shadowColor = '#FF2A2A';
      c.shadowBlur = 12;
      c.fillStyle = '#FF4040';
      c.font = '700 28px "Teko", "Impact", sans-serif';
      c.fillText('!', 0, 0);
    } else {
      // ENGAGED — throbbing vein/sigil glyph that pulses with combat tension.
      const throb = 1 + Math.sin(pulse * 1.6) * 0.18;
      c.scale(throb, throb);
      c.shadowColor = '#FF0000';
      c.shadowBlur = 16;
      // Radiating stress lines
      c.strokeStyle = 'rgba(255,40,40,0.7)';
      c.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + pulse * 0.5;
        c.beginPath();
        c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        c.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
        c.stroke();
      }
      // Core zigzag vein symbol
      c.fillStyle = '#FF1A1A';
      c.font = 'bold 22px serif';
      c.fillText('۞', 0, 1);
    }
    c.restore();
  }

  drawArcLightHardLightDissolve(x: number, y: number, radius: number, angle: number, progress: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(x, y);
    const r = Math.max(4, radius);
    const t = Math.max(0, Math.min(1, progress));
    const cutoff = r * (0.82 - t * 1.64);
    const alpha = 1 - t * 0.35;
    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(-r * 1.02, -r * 0.48);
    c.lineTo(-r * 0.72, -r * 0.82);
    c.lineTo(r * 0.72, -r * 0.82);
    c.lineTo(r * 1.02, -r * 0.48);
    c.lineTo(r * 1.02, r * 0.48);
    c.lineTo(r * 0.72, r * 0.82);
    c.lineTo(-r * 0.72, r * 0.82);
    c.lineTo(-r * 1.02, r * 0.48);
    c.closePath();
    c.clip();

    const fill = c.createLinearGradient(0, -r, 0, r);
    fill.addColorStop(0, `rgba(255,255,192,${0.92 * alpha})`);
    fill.addColorStop(0.45, `rgba(255,224,56,${0.86 * alpha})`);
    fill.addColorStop(1, `rgba(255,174,20,${0.78 * alpha})`);
    c.fillStyle = fill;
    c.fillRect(-r * 1.1, -r, r * 2.2, Math.max(0, cutoff + r));

    if (cutoff > -r && cutoff < r) {
      c.strokeStyle = `rgba(255,255,220,${0.95 * alpha})`;
      c.lineWidth = 2.5;
      c.shadowColor = 'rgba(255,220,64,0.95)';
      c.shadowBlur = 10;
      c.beginPath();
      c.moveTo(-r * 1.05, cutoff);
      c.lineTo(r * 1.05, cutoff);
      c.stroke();
      c.shadowBlur = 0;
    }
    c.strokeStyle = `rgba(255,248,174,${0.5 * alpha})`;
    c.lineWidth = 1;
    for (let band = -r * 0.65; band < cutoff; band += 7) {
      c.beginPath();
      c.moveTo(-r, band);
      c.lineTo(r, band);
      c.stroke();
    }
    c.restore();
  }

  // Shimmering violet clone the Infiltrator leaves behind to bait fire
  drawInfiltratorDecoy(decoy: { x: number; y: number; life: number; maxLife: number }) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(decoy.x, decoy.y);
    const r = GAME_CONSTANTS.INFILTRATOR_RADIUS;
    const lifeRatio = Math.max(0, decoy.life / decoy.maxLife);
    const flicker = 0.35 + Math.sin(this.time * 14) * 0.15 + lifeRatio * 0.2;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, flicker));
    c.shadowColor = '#A45CFF';
    c.shadowBlur = 14;
    c.fillStyle = 'rgba(164, 92, 255, 0.5)';
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255, 79, 216, 0.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // Drifting smoke field that blocks line-of-sight
  drawSmokeField(field: { x: number; y: number; radius: number; life: number; maxLife: number }) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(field.x, field.y);
    const r = field.radius;
    const lifeRatio = Math.max(0, field.life / field.maxLife);
    c.save();
    const grad = c.createRadialGradient(sx, sy, r * 0.2, sx, sy, r);
    const a = 0.55 * lifeRatio;
    grad.addColorStop(0, `rgba(60, 40, 80, ${a})`);
    grad.addColorStop(0.7, `rgba(40, 28, 56, ${a * 0.8})`);
    grad.addColorStop(1, 'rgba(30, 20, 44, 0)');
    c.fillStyle = grad;
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // ========================
  // BULLETS
  // ========================

  drawBullet(bullet: Bullet) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(bullet.x, bullet.y);

    if (bullet.isArtilleryShot) {
      const vis = ARTILLERY_LASER_VISUAL;
      c.shadowColor = vis.projectileGlowColor;
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(sx, sy, vis.projectileSize, 0, Math.PI * 2);
      c.fillStyle = vis.projectileColor;
      c.fill();
      c.beginPath();
      c.arc(sx, sy, vis.projectileSize * 0.4, 0, Math.PI * 2);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.shadowBlur = 0;
      return;
    }

    const speedRaw = Math.sqrt(bullet.vx * bullet.vx + bullet.vy * bullet.vy);

    if (bullet.isSargeShell && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw, ny = -bullet.vy / speedRaw;
      c.shadowColor = 'rgba(255,78,12,0.98)'; c.shadowBlur = 16;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + nx * 30, sy + ny * 30);
      c.strokeStyle = 'rgba(255,104,18,0.95)'; c.lineWidth = 7; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.moveTo(sx + nx * 4, sy + ny * 4); c.lineTo(sx + nx * 22, sy + ny * 22);
      c.strokeStyle = 'rgba(255,218,86,0.9)'; c.lineWidth = 2.5; c.stroke();
      c.beginPath(); c.arc(sx, sy, 5.5, 0, Math.PI * 2); c.fillStyle = '#FFF4B0'; c.fill();
      c.beginPath(); c.arc(sx + nx * 9, sy + ny * 9, 2.2, 0, Math.PI * 2); c.fillStyle = '#FF6A1A'; c.fill();
      c.shadowBlur = 0; c.lineCap = 'butt'; return;
    }
    if (bullet.isMastodonCannon && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw, ny = -bullet.vy / speedRaw;
      const tint = bullet.mastodonBarrelSide === 1 ? '183,166,130' : '220,213,193';
      c.shadowColor = `rgba(${tint},0.95)`; c.shadowBlur = 10;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + nx * 26, sy + ny * 26);
      c.strokeStyle = `rgba(${tint},0.95)`; c.lineWidth = 4; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.arc(sx, sy, 3, 0, Math.PI * 2); c.fillStyle = '#fff2d3'; c.fill();
      c.shadowBlur = 0; c.lineCap = 'butt'; return;
    }

    // Red Rig MG damage rounds are invisible — only the middle tracer is drawn.
    if (bullet.mgInvisible) return;

    // Red Rig MG tracer — one bright streak per 3-round burst.
    if (bullet.isMgTracer && speedRaw > 0) {
      // Every 5th round is a SIGNATURE tracer: longer, hotter, fatter streak.
      const bright = (bullet.streakLen ?? 0) > GAME_CONSTANTS.MG_TRACER_LENGTH;
      const [tr, tg, tb] = bright ? [255, 245, 120] : GAME_CONSTANTS.MG_TRACER_COLOR;
      const len = bullet.streakLen ?? GAME_CONSTANTS.MG_TRACER_LENGTH;
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const grad = c.createLinearGradient(sx, sy, sx + nx * len, sy + ny * len);
      grad.addColorStop(0, `rgba(${tr},${tg},${tb},0.95)`);
      grad.addColorStop(0.4, `rgba(${tr},${tg},${tb},0.5)`);
      grad.addColorStop(1, 'transparent');
      c.shadowColor = `rgba(${tr},${tg},${tb},0.9)`;
      c.shadowBlur = bright ? GAME_CONSTANTS.MG_TRACER_GLOW * 2 : GAME_CONSTANTS.MG_TRACER_GLOW;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = grad;
      c.lineWidth = bright ? 4 : 2.6;
      c.lineCap = 'round';
      c.stroke();
      // hot head
      c.beginPath();
      c.arc(sx, sy, bright ? 3.4 : 2.4, 0, Math.PI * 2);
      c.fillStyle = '#FFF6E0';
      c.fill();
      c.lineCap = 'butt';
      c.shadowBlur = 0;
      return;
    }

    // Hellstorm pellet — a bright-headed motion-trail STREAK (tsunami of lead).
    if (bullet.isPellet && speedRaw > 0) {
      const len = bullet.streakLen ?? 22;
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const hot = bullet.incendiary ? '255,150,60' : '255,220,140';
      const mid = bullet.incendiary ? '255,90,40' : '255,90,60';
      // PERF SWEEP — at LOW the per-pellet gradient (3 stops × up to ~40 pellets/frame) is
      // swapped for a flat streak colour. Streak length/head (the combat read) are unchanged.
      let streakStyle: string | CanvasGradient;
      if (this.blurScale <= 0) {
        streakStyle = `rgba(${mid},0.6)`;
      } else {
        const grad = c.createLinearGradient(sx, sy, sx + nx * len, sy + ny * len);
        grad.addColorStop(0, `rgba(${hot},0.95)`);
        grad.addColorStop(0.35, `rgba(${mid},0.55)`);
        grad.addColorStop(1, 'transparent');
        streakStyle = grad;
      }
      c.shadowColor = 'rgba(255,120,50,0.8)';
      c.shadowBlur = 6;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = streakStyle;
      c.lineWidth = 2.2;
      c.lineCap = 'round';
      c.stroke();
      // bright head
      c.beginPath();
      c.arc(sx, sy, 1.8, 0, Math.PI * 2);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.lineCap = 'butt';
      c.shadowBlur = 0;
      return;
    }

    // JACKAL rail lance — a thick violet piercing beam with a white-hot core.
    if (bullet.isRail && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const len = 60;
      const grad = c.createLinearGradient(sx, sy, sx + nx * len, sy + ny * len);
      grad.addColorStop(0, 'rgba(220,200,255,0.95)');
      grad.addColorStop(0.4, 'rgba(157,107,255,0.6)');
      grad.addColorStop(1, 'transparent');
      c.shadowColor = 'rgba(157,107,255,0.9)';
      c.shadowBlur = 16;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = grad;
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.stroke();
      // bright core streak
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len * 0.5, sy + ny * len * 0.5);
      c.strokeStyle = 'rgba(255,255,255,0.95)';
      c.lineWidth = 2.4;
      c.stroke();
      // head
      c.beginPath();
      c.arc(sx, sy, 4.5, 0, Math.PI * 2);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.lineCap = 'butt';
      c.shadowBlur = 0;
      return;
    }

    // JACKAL side-guard lock-on round — a bright violet high-velocity dart.
    if (bullet.isJackalVolley && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const len = 26;
      const grad = c.createLinearGradient(sx, sy, sx + nx * len, sy + ny * len);
      grad.addColorStop(0, 'rgba(210,190,255,0.95)');
      grad.addColorStop(0.5, 'rgba(157,107,255,0.45)');
      grad.addColorStop(1, 'transparent');
      c.shadowColor = 'rgba(157,107,255,0.85)';
      c.shadowBlur = 10;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = grad;
      c.lineWidth = 3;
      c.lineCap = 'round';
      c.stroke();
      c.beginPath();
      c.arc(sx, sy, 2.6, 0, Math.PI * 2);
      c.fillStyle = '#F2ECFF';
      c.fill();
      c.lineCap = 'butt';
      c.shadowBlur = 0;
      return;
    }

    // JACKAL drone round — a small light-violet pip.
    if (bullet.isJackalDrone) {
      c.shadowColor = 'rgba(157,107,255,0.8)';
      c.shadowBlur = 7;
      c.beginPath();
      c.arc(sx, sy, 2.6, 0, Math.PI * 2);
      c.fillStyle = '#C9B6FF';
      c.fill();
      c.beginPath();
      c.arc(sx, sy, 1.2, 0, Math.PI * 2);
      c.fillStyle = '#FFFFFF';
      c.fill();
      c.shadowBlur = 0;
      return;
    }

    // VORTEX rapid-cannon round — a bright cyan tracer dart with a hot core.
    if (bullet.isVortexRound && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const len = 20;
      const grad = c.createLinearGradient(sx, sy, sx + nx * len, sy + ny * len);
      grad.addColorStop(0, 'rgba(180,240,255,0.95)');
      grad.addColorStop(0.45, 'rgba(80,210,255,0.5)');
      grad.addColorStop(1, 'transparent');
      c.shadowColor = 'rgba(80,210,255,0.9)';
      c.shadowBlur = 9;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = grad;
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.stroke();
      c.beginPath();
      c.arc(sx, sy, 2.2, 0, Math.PI * 2);
      c.fillStyle = '#EAFBFF';
      c.fill();
      c.lineCap = 'butt';
      c.shadowBlur = 0;
      return;
    }

    // IGNI shotgun pellet — a hot-orange ember streak.
    if (bullet.isIgniPellet && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const len = 14;
      const grad = c.createLinearGradient(sx, sy, sx + nx * len, sy + ny * len);
      grad.addColorStop(0, 'rgba(255,210,140,0.95)');
      grad.addColorStop(0.4, 'rgba(255,140,40,0.5)');
      grad.addColorStop(1, 'transparent');
      c.shadowColor = 'rgba(255,140,40,0.85)';
      c.shadowBlur = 7;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = grad;
      c.lineWidth = 2.0;
      c.lineCap = 'round';
      c.stroke();
      c.beginPath();
      c.arc(sx, sy, 1.8, 0, Math.PI * 2);
      c.fillStyle = '#FFEBC8';
      c.fill();
      c.lineCap = 'butt';
      c.shadowBlur = 0;
      return;
    }

    // CHAINGUN round — bright orange tracer.
    if (bullet.isChaingunRound && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const len = 10;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = 'rgba(255,170,34,0.9)';
      c.lineWidth = 2;
      c.lineCap = 'round';
      c.stroke();
      c.beginPath();
      c.arc(sx, sy, 1.5, 0, Math.PI * 2);
      c.fillStyle = '#FFE080';
      c.fill();
      c.lineCap = 'butt';
      return;
    }
    // RAILSPIKE bullet (should not normally appear as bullets, but safety)
    if (bullet.isRailspike) {
      c.beginPath();
      c.arc(sx, sy, 3, 0, Math.PI * 2);
      c.fillStyle = '#00FFD0';
      c.fill();
      return;
    }
    // SASQUATCH round — olive-brown tracer.
    if (bullet.isSasquatchRound && speedRaw > 0) {
      const nx = -bullet.vx / speedRaw;
      const ny = -bullet.vy / speedRaw;
      const len = 8;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * len, sy + ny * len);
      c.strokeStyle = 'rgba(138,164,64,0.85)';
      c.lineWidth = 2.5;
      c.lineCap = 'round';
      c.stroke();
      c.beginPath();
      c.arc(sx, sy, 2, 0, Math.PI * 2);
      c.fillStyle = '#CCDD88';
      c.fill();
      c.lineCap = 'butt';
      return;
    }
    // SKIFF round — small orange dot.
    if (bullet.isSkiffRound) {
      c.beginPath();
      c.arc(sx, sy, 1.5, 0, Math.PI * 2);
      c.fillStyle = '#FF9955';
      c.fill();
      return;
    }
    const weaponKey = bullet.maxPierce > 1 ? 'MALICE' : 'HELLSTORM';
    const visual = WEAPON_VISUALS[weaponKey];
    const speed = Math.sqrt(bullet.vx * bullet.vx + bullet.vy * bullet.vy);

    if (speed > 0) {
      const nx = -bullet.vx / speed;
      const ny = -bullet.vy / speed;

      if (weaponKey === 'MALICE') {
        // Malice: long, deliberate hot energy trail (heavy cannon round)
        const trailLen = 46;
        // Wide soft outer glow trail
        const glowGrad = c.createLinearGradient(sx, sy, sx + nx * trailLen, sy + ny * trailLen);
        glowGrad.addColorStop(0, 'rgba(255, 180, 60, 0.55)');
        glowGrad.addColorStop(0.45, 'rgba(255, 140, 30, 0.28)');
        glowGrad.addColorStop(1, 'transparent');
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx + nx * trailLen, sy + ny * trailLen);
        c.strokeStyle = glowGrad;
        c.lineWidth = visual.bulletSize * 4.2;
        c.lineCap = 'round';
        c.stroke();
        // Bright white-hot core trail
        const coreGrad = c.createLinearGradient(sx, sy, sx + nx * trailLen * 0.65, sy + ny * trailLen * 0.65);
        coreGrad.addColorStop(0, '#FFFFFF');
        coreGrad.addColorStop(0.35, '#FFE9A0');
        coreGrad.addColorStop(0.75, visual.bulletColor);
        coreGrad.addColorStop(1, 'transparent');
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx + nx * trailLen * 0.65, sy + ny * trailLen * 0.65);
        c.strokeStyle = coreGrad;
        c.lineWidth = visual.bulletSize * 1.7;
        c.stroke();
        c.lineCap = 'butt';
      } else {
        // Hellstorm: short angry red trail with sparks
        const trailLen = 12;
        const gradient = c.createLinearGradient(sx, sy, sx + nx * trailLen, sy + ny * trailLen);
        gradient.addColorStop(0, '#FF4444');
        gradient.addColorStop(0.5, 'rgba(255, 68, 68, 0.4)');
        gradient.addColorStop(1, 'transparent');
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx + nx * trailLen, sy + ny * trailLen);
        c.strokeStyle = gradient;
        c.lineWidth = visual.bulletSize * 2;
        c.stroke();
      }
    }

    // Bullet body — bigger glow
    c.shadowColor = visual.bulletGlowColor;
    c.shadowBlur = weaponKey === 'MALICE' ? 20 : 10;
    const bodyR = weaponKey === 'MALICE' ? visual.bulletSize * 1.25 : visual.bulletSize;
    c.beginPath();
    c.arc(sx, sy, bodyR, 0, Math.PI * 2);
    c.fillStyle = visual.bulletColor;
    c.fill();
    // Hot core
    c.beginPath();
    c.arc(sx, sy, bodyR * 0.55, 0, Math.PI * 2);
    c.fillStyle = '#FFFFFF';
    c.fill();
    c.shadowBlur = 0;
  }

  // Hellstorm "cone of death" — a dense white→red blast wedge erupting from the
  // barrel at close range. t goes 1 (just fired) → 0 (gone).
  drawShotgunCone(wx: number, wy: number, angle: number, spread: number, t: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const p = 1 - t;                       // 0 at spawn -> 1 at end
    const expand = 1.0 + p * 0.2;          // punch outward 1.0 -> 1.2 as it fades
    const baseLen = 150 * expand;          // close-range cone that punches forward
    const half = spread / 2;
    const alpha = Math.pow(t, 0.7);

    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    // ADDITIVE blend — layered fire stacks into a blown-out white-hot core.
    c.globalCompositeOperation = 'lighter';

    // 5 stacked wedges: widest/dimmest outside -> tightest/brightest core.
    // [colour, opacity, lengthFrac, halfWidthFrac]
    const layers: [string, number, number, number][] = [
      ['255,107,53',  0.20, 1.00, 1.00],   // outer  #ff6b35
      ['255,69,0',    0.40, 0.88, 0.82],   // mid    #ff4500
      ['255,34,0',    0.60, 0.74, 0.64],   // inner  #ff2200
      ['255,204,136', 0.80, 0.58, 0.44],   // core   #ffcc88
      ['255,255,255', 1.00, 0.42, 0.26],   // hot-center #ffffff
    ];
    for (const [rgb, op, lenF, halfF] of layers) {
      const len = baseLen * lenF;
      const hw = half * halfF;
      const grad = c.createLinearGradient(0, 0, len, 0);
      grad.addColorStop(0, `rgba(${rgb},${op})`);
      grad.addColorStop(0.55, `rgba(${rgb},${op * 0.5})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      c.globalAlpha = alpha;
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, len, -hw, hw);
      c.closePath();
      c.fill();
    }

    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.restore();
  }

  // Short-lived additive muzzle light: a soft radial glow lighting the scene on
  // weapon fire. t: 1 (just fired) -> 0 (gone). Kept cheap (one radial gradient).
  drawMuzzleLight(wx: number, wy: number, radius: number, t: number, r: number, g: number, b: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const rad = radius * (0.85 + (1 - t) * 0.25);
    const grad = c.createRadialGradient(sx, sy, 0, sx, sy, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${0.6 * t})`);
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${0.25 * t})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = grad;
    c.beginPath();
    c.arc(sx, sy, rad, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    c.restore();
  }

  // Surface impact decals — small bullet pock-marks and larger scorch burns
  // stamped on the floor by weapon/explosive hits, fading over their lifetime.
  drawImpactMark(wx: number, wy: number, rot: number, size: number, kind: 'POCK' | 'SCORCH', t: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    // Hold most of life then dissolve out over the last third.
    const fade = Math.min(1, t * 1.6);
    if (fade <= 0.01) return;
    c.save();
    c.translate(sx, sy);
    c.rotate(rot);
    if (kind === 'SCORCH') {
      const alpha = fade * 0.55;
      const g = c.createRadialGradient(0, 0, size * 0.12, 0, 0, size);
      g.addColorStop(0, `rgba(18, 14, 12, ${alpha})`);
      g.addColorStop(0.55, `rgba(30, 22, 18, ${alpha * 0.55})`);
      g.addColorStop(1, 'rgba(20, 12, 8, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, size, 0, Math.PI * 2);
      c.fill();
      // charred ring hint
      c.globalAlpha = alpha * 0.5;
      c.strokeStyle = 'rgba(10, 8, 6, 1)';
      c.lineWidth = Math.max(1, size * 0.06);
      c.beginPath();
      c.arc(0, 0, size * 0.7, 0, Math.PI * 2);
      c.stroke();
    } else {
      // Small dark pock with a subtle bright rim.
      const alpha = fade * 0.6;
      c.globalAlpha = alpha;
      c.fillStyle = 'rgba(15, 13, 12, 1)';
      c.beginPath();
      c.arc(0, 0, size, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = alpha * 0.5;
      c.strokeStyle = 'rgba(80, 78, 74, 1)';
      c.lineWidth = 1;
      c.beginPath();
      c.arc(0, 0, size * 1.15, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.restore();
  }

  // Saw-claw bite slash — twin serrated arcs raked across the prey when the
  // BREACHER mandibles clamp shut. t goes 1 (fresh) → 0 (gone).
  drawBiteSlash(wx: number, wy: number, angle: number, chain: number, t: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const p = 1 - t;
    const scale = 1 + Math.min(chain, 5) * 0.12;
    const reach = (26 + p * 16) * scale;
    const alpha = Math.pow(t, 0.6);

    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    c.globalAlpha = alpha;
    c.shadowColor = 'rgba(255, 190, 90, 0.9)';
    c.shadowBlur = 16;
    c.lineCap = 'round';

    // Two crossing serrated rake arcs (an X gouged by the mandible blades)
    for (const s of [-1, 1]) {
      // bright core stroke
      c.strokeStyle = chain >= 3 ? '#FFE9A0' : '#FFFFFF';
      c.lineWidth = 3 * scale;
      c.beginPath();
      c.moveTo(-reach * 0.35, s * reach * 0.7);
      c.quadraticCurveTo(reach * 0.5, s * reach * 0.1, reach, -s * reach * 0.5);
      c.stroke();
      // warm energy edge
      c.strokeStyle = 'rgba(255,190,90,0.7)';
      c.lineWidth = 6 * scale;
      c.globalAlpha = alpha * 0.5;
      c.beginPath();
      c.moveTo(-reach * 0.35, s * reach * 0.7);
      c.quadraticCurveTo(reach * 0.5, s * reach * 0.1, reach, -s * reach * 0.5);
      c.stroke();
      c.globalAlpha = alpha;
    }

    // Bright impact spark at the convergence point
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.arc(reach * 0.55, 0, 2.5 * scale * t + 1, 0, Math.PI * 2);
    c.fill();

    c.lineCap = 'butt';
    c.globalAlpha = 1;
    c.shadowBlur = 0;
    c.restore();

    // Expanding concussive shock RING punched out from the bite point — grows as
    // the slash decays so the kill reads as a burst, not just a scratch.
    const ringP = 1 - t;                    // 0 fresh → 1 gone
    const ringR = (10 + ringP * (34 + Math.min(chain, 5) * 8)) * scale;
    const ringA = Math.pow(t, 1.3) * 0.85;
    if (ringA > 0.02) {
      c.save();
      c.translate(sx, sy);
      c.globalAlpha = ringA;
      c.strokeStyle = 'rgba(255, 200, 110, 0.9)';
      c.lineWidth = (3 + t * 3) * scale;
      c.beginPath();
      c.arc(0, 0, ringR, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
      c.restore();
    }
  }

  // ========================
  // PARTICLES
  // ========================

  drawParticle(p: Particle) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(p.x, p.y);
    const lifeRatio = Math.max(0, p.life / p.maxLife);
    c.globalAlpha = lifeRatio * p.alpha;

    // SWEEP O1 — hoist size*lifeRatio (was recomputed per branch) into one cached value.
    const pSize = p.size * lifeRatio;
    if (p.type === 'DEATH_SCRAP') {
      const speed = Math.hypot(p.vx, p.vy) || 1;
      const nx = p.vx / speed, ny = p.vy / speed;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.shadowColor = p.color;
      c.shadowBlur = 7 * lifeRatio;
      c.strokeStyle = `rgba(210,242,255,${0.65 * lifeRatio})`;
      c.lineWidth = Math.max(1, pSize * 0.45);
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx - nx * pSize * 4, sy - ny * pSize * 4);
      c.lineTo(sx, sy);
      c.stroke();
      c.translate(sx, sy);
      c.rotate(p.rotation ?? Math.atan2(p.vy, p.vx));
      c.fillStyle = p.color;
      c.beginPath();
      c.moveTo(pSize * 1.9, 0);
      c.lineTo(-pSize * 0.7, -pSize * 0.55);
      c.lineTo(-pSize * 1.4, 0);
      c.lineTo(-pSize * 0.7, pSize * 0.55);
      c.closePath();
      c.fill();
      c.restore();
    } else if (p.rotation !== undefined) {
      // Rotated shard/chunk particle
      // PERF SWEEP — setTransform instead of save/translate/rotate/restore: the renderer's
      // base transform is identity (world→screen is done in JS), so a direct matrix set +
      // reset avoids pushing/popping the full canvas state per shard.
      const cs = Math.cos(p.rotation), sn = Math.sin(p.rotation);
      // ground shadow offset, then jagged shard with a lit top edge
      c.globalAlpha = lifeRatio * p.alpha * 0.35;
      c.fillStyle = 'rgb(0,0,0)';
      c.beginPath(); c.arc(sx + pSize * 0.4, sy + pSize * 0.5, Math.max(1, pSize * 0.8), 0, Math.PI * 2); c.fill();
      c.globalAlpha = lifeRatio * p.alpha;
      c.setTransform(cs, sn, -sn, cs, sx, sy);
      c.fillStyle = p.color;
      c.beginPath();
      c.moveTo(-pSize, 0); c.lineTo(-pSize * 0.2, -pSize * 0.45); c.lineTo(pSize, -pSize * 0.15);
      c.lineTo(pSize * 0.3, pSize * 0.45); c.lineTo(-pSize * 0.4, pSize * 0.35); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-pSize, 0); c.lineTo(-pSize * 0.2, -pSize * 0.45); c.lineTo(pSize, -pSize * 0.15); c.stroke();
      c.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      // Fast particles streak along velocity; slow ones get a soft halo + hot core.
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > 180) {
        c.strokeStyle = p.color; c.lineCap = 'round';
        c.lineWidth = Math.max(1, pSize * 0.9);
        c.beginPath(); c.moveTo(sx - p.vx * 0.025, sy - p.vy * 0.025); c.lineTo(sx, sy); c.stroke();
        c.lineCap = 'butt';
      }
      c.globalAlpha = lifeRatio * p.alpha * 0.3;
      c.fillStyle = p.color;
      c.beginPath(); c.arc(sx, sy, pSize * 1.9, 0, Math.PI * 2); c.fill();
      c.globalAlpha = lifeRatio * p.alpha;
      c.beginPath(); c.arc(sx, sy, pSize, 0, Math.PI * 2); c.fill();
      c.globalAlpha = lifeRatio * p.alpha * 0.8;
      c.fillStyle = 'rgba(255,252,240,0.9)';
      c.beginPath(); c.arc(sx - pSize * 0.25, sy - pSize * 0.25, Math.max(0.6, pSize * 0.4), 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
  }

  // ========================
  // DAMAGE NUMBERS
  // ========================

  drawDamageNumber(_dn: DamageNumber) {
    // Floating damage/heal numbers are intentionally not displayed.
  }

  // ========================
  // KILL FEED
  // ========================

  // SWEEP C15 — dark outline on kill-feed text for readability over bright arena
  drawKillFeed(notifications: KillNotification[]) {
    const c = this.ctx;
    const startX = this.canvas.width - 20;
    const startY = 80;

    c.textAlign = 'right';
    c.font = `bold 11px ${UI_THEME.fontFamily}`;
    c.lineJoin = 'round';

    let shown = 0;
    for (const n of notifications) {
      if (/\b(?:NEW BEST|BEST:?|HIGH SCORE|RUN #\d|STREAK BROKEN)\b/i.test(n.text)) continue;
      let displayText = n.text
        .replace(/\s*[·|—–-]?\s*(?:FEED THE SCORE|SCORE)\b/ig, '')
        .replace(/\s*\+\s*[\d,]+(?:\s*(?:PTS?|POINTS?|SCORE|XP|BONUS))?\s*$/i, '')
        .trim();
      if (!displayText) continue;
      const lifeRatio = n.life / n.maxLife;
      c.globalAlpha = lifeRatio * 0.8;
      const tx = startX;
      const ty = startY + shown * 18;
      shown++;
      // Dark outline
      c.lineWidth = 2.5;
      c.strokeStyle = 'rgba(0,0,0,0.7)';
      c.strokeText(displayText, tx, ty);
      c.fillStyle = n.color;
      c.fillText(displayText, tx, ty);
    }
    c.globalAlpha = 1;
  }

  /**
   * Reticle Island — compact combat HUD nested around the crosshair (Doom-Eternal
   * "reduce eye travel" philosophy). Three concentric layers painted at the mouse:
   *   • Core   — center dot + N/E/S/W spread lines (length grows with spreadFactor)
   *   • Inner  — ammo/shell count (bottom-left) + dash recharge arc (bottom-right)
   *   • Outer  — corner brackets + weapon label centred above
   * Every element is driven from live player state; nothing decorative-only.
   */
  drawReticleIsland(
    mx: number,
    my: number,
    spreadFactor: number,
    currentShells: number,
    maxShells: number,
    dashCooldownRatio: number,
    weaponName: string,
    showWeaponLabel: boolean,
    showShells: boolean,
    ordnance: { ammo: number; cap: number; charge: number; color: string } | null = null,
  ) {
    const c = this.ctx;
    const t = this.time;

    // --- Palette (spec exact hex) ---
    const BASE = '#F0F0F0';
    const BASE_DIM = '#C8C8C8';
    const AMMO_NORMAL = '#FFB13D';
    const AMMO_LOW = '#FF9500';
    const AMMO_EMPTY = '#FF5252';
    const DASH_RECHARGING = '#29B6F6';
    const DASH_READY = '#00E5FF';
    const FF = "'Rajdhani', 'Segoe UI', sans-serif";

    const sf = Math.max(0, Math.min(1, spreadFactor));
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

    c.save();
    c.lineCap = 'butt';    // square caps — no rounded terminals per spec
    c.lineJoin = 'miter';

    // Faint dark halo so the island stays legible over bright scenes.
    const halo = c.createRadialGradient(mx, my, 6, mx, my, 46);
    halo.addColorStop(0, 'rgba(0,0,0,0.14)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(mx, my, 46, 0, Math.PI * 2); c.fill();

    // ================= CORE — center dot + N/E/S/W spread lines =================
    const crossLen = lerp(10, 18, sf);
    const crossOpacity = lerp(1.0, 0.6, sf * 0.5);
    const gap = 6; // clearance between center dot and each spread line
    const drawTick = (dx: number, dy: number) => {
      c.beginPath();
      c.moveTo(mx + dx * gap, my + dy * gap);
      c.lineTo(mx + dx * (gap + crossLen), my + dy * (gap + crossLen));
      c.stroke();
    };
    // dark backing
    c.globalAlpha = 0.5; c.strokeStyle = '#000'; c.lineWidth = 3.5;
    drawTick(0, -1); drawTick(0, 1); drawTick(-1, 0); drawTick(1, 0);
    // foreground
    c.globalAlpha = crossOpacity; c.strokeStyle = BASE; c.lineWidth = 2;
    drawTick(0, -1); drawTick(0, 1); drawTick(-1, 0); drawTick(1, 0);
    // center dot (always on)
    c.globalAlpha = 0.55; c.fillStyle = '#000';
    c.beginPath(); c.arc(mx, my, 2.6, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1; c.fillStyle = BASE;
    c.beginPath(); c.arc(mx, my, 1.4, 0, Math.PI * 2); c.fill();

    // ================= INNER RING — framing arcs + dash + ammo =================
    const innerR = 24;
    // two short framing arcs top-left & top-right (bottom left for shells/dash)
    c.globalAlpha = 0.30; c.strokeStyle = BASE_DIM; c.lineWidth = 1.5;
    c.beginPath(); c.arc(mx, my, innerR, Math.PI * 1.12, Math.PI * 1.38); c.stroke();
    c.beginPath(); c.arc(mx, my, innerR, Math.PI * 1.62, Math.PI * 1.88); c.stroke();
    c.globalAlpha = 1;

    // --- Dash recharge arc (bottom-RIGHT, ~70 deg span) ---
    const dashRatio = Math.max(0, Math.min(1, dashCooldownRatio));
    const dashFill = 1 - dashRatio;
    const dashReady = dashFill >= 0.99;
    const arcStart = Math.PI * 0.08;   // ~14 deg
    const arcEnd = Math.PI * 0.47;     // ~85 deg (span ~71 deg)
    c.globalAlpha = 0.28; c.strokeStyle = BASE_DIM; c.lineWidth = 2;
    c.beginPath(); c.arc(mx, my, innerR, arcStart, arcEnd); c.stroke();
    if (dashReady) {
      const pulse = 0.75 + 0.25 * Math.sin(t * 24); // ~250ms ready pulse
      c.globalAlpha = pulse; c.strokeStyle = DASH_READY; c.lineWidth = 2.4;
      c.beginPath(); c.arc(mx, my, innerR, arcStart, arcEnd); c.stroke();
    } else {
      c.globalAlpha = 0.95; c.strokeStyle = DASH_RECHARGING; c.lineWidth = 2.4;
      c.beginPath();
      c.arc(mx, my, innerR, arcStart, arcStart + (arcEnd - arcStart) * dashFill);
      c.stroke();
    }
    c.globalAlpha = 1;

    // --- Ammo / shell count (bottom-LEFT) ---
    if (showShells && maxShells > 0) {
      const shells = Math.max(0, currentShells);
      let ammoColor = AMMO_NORMAL;
      let ammoAlpha = 1;
      if (shells <= 0) {
        ammoColor = AMMO_EMPTY;
        ammoAlpha = Math.floor(t * 7) % 2 === 0 ? 1 : 0.35; // flicker ~3.5Hz at empty
      } else if (shells === 1) {
        ammoColor = AMMO_LOW;
      }
      const ax = mx - 19, ay = my + 24;
      c.textAlign = 'right'; c.textBaseline = 'alphabetic';
      c.font = `700 16px ${FF}`;
      c.globalAlpha = 0.55 * ammoAlpha; c.fillStyle = '#000';
      c.fillText(String(shells), ax + 1, ay + 1);
      c.globalAlpha = ammoAlpha; c.fillStyle = ammoColor;
      c.fillText(String(shells), ax, ay);
      c.globalAlpha = 1;
    }

    // ================= OUTER FRAME — corner brackets =================
    const outerR = 40;
    const brLen = 11;
    const d = outerR * 0.707; // corner offset at +/-45 deg
    c.strokeStyle = BASE_DIM; c.globalAlpha = 0.55; c.lineWidth = 1.6;
    const bracket = (cx: number, cy: number, sx: number, sy: number) => {
      c.beginPath();
      c.moveTo(cx, cy - sy * brLen);
      c.lineTo(cx, cy);
      c.lineTo(cx - sx * brLen, cy);
      c.stroke();
    };
    bracket(mx - d, my - d, -1, -1);
    bracket(mx + d, my - d, 1, -1);
    bracket(mx - d, my + d, -1, 1);
    bracket(mx + d, my + d, 1, 1);
    c.globalAlpha = 1;

    // ================= WEAPON LABEL — centred above, inside top brackets =======
    if (showWeaponLabel && weaponName) {
      const label = weaponName.toUpperCase();
      const ly = my - 33;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `600 12px ${FF}`;
      const anyCtx = c as any;
      const prevLS = anyCtx.letterSpacing;
      if ('letterSpacing' in anyCtx) anyCtx.letterSpacing = '1px';
      c.globalAlpha = 0.55; c.fillStyle = '#000';
      c.fillText(label, mx + 0.6, ly + 0.6);
      c.globalAlpha = 0.85; c.fillStyle = BASE;
      c.fillText(label, mx, ly);
      if ('letterSpacing' in anyCtx) anyCtx.letterSpacing = prevLS ?? '0px';
      c.globalAlpha = 1;
    }

    // ================= ORDNANCE [E] — pips above (loaded) or charge bar ========
    if (ordnance && ordnance.cap > 0) {
      const pw = 8, ph = 3, pg = 3, oy = my - 34;
      const rowW = ordnance.cap * pw + (ordnance.cap - 1) * pg;
      const ox = mx - rowW / 2;
      c.globalAlpha = 0.5; c.fillStyle = '#000';
      c.fillRect(ox - 1, oy - 1, rowW + 2, ph + 2);
      if (ordnance.ammo > 0) {
        for (let i = 0; i < ordnance.cap; i++) {
          c.globalAlpha = i < ordnance.ammo ? 0.95 : 0.25;
          c.fillStyle = i < ordnance.ammo ? ordnance.color : BASE_DIM;
          c.fillRect(ox + i * (pw + pg), oy, pw, ph);
        }
      } else {
        c.globalAlpha = 0.25; c.fillStyle = BASE_DIM; c.fillRect(ox, oy, rowW, ph);
        c.globalAlpha = 0.9; c.fillStyle = ordnance.color;
        c.fillRect(ox, oy, rowW * Math.max(0, Math.min(1, ordnance.charge)), ph);
      }
      c.globalAlpha = 1;
    }

    c.restore();
  }

  /** Attack windup telegraph: tightening ring + muzzle glow, red → amber as progress → 1. */
  drawFireTelegraph(x: number, y: number, radius: number, progress: number, angle: number) {
    const c = this.ctx;
    const p = Math.max(0, Math.min(1, progress));
    const g = Math.round(0x3B + (0xD2 - 0x3B) * p);
    const b = Math.round(0x3B + (0x3F - 0x3B) * p);
    const col = `rgb(255,${g},${b})`;
    c.save();
    c.globalAlpha = 0.35 + 0.55 * p;
    c.strokeStyle = col;
    c.lineWidth = 2 + p * 1.5;
    c.beginPath();
    c.arc(x, y, radius + 6 - 4 * p, 0, Math.PI * 2);
    c.stroke();
    const len = radius * (0.6 + 0.8 * p);
    const sx = x + Math.cos(angle) * radius, sy = y + Math.sin(angle) * radius;
    c.lineWidth = 3 + 3 * p;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + Math.cos(angle) * len, sy + Math.sin(angle) * len);
    c.stroke();
    c.restore();
  }

  /**
   * HEALTH CREST — large segmented crescent nested beneath the reticle, curving
   * up to both sides. One segment per HP point up to 40 HP; above that each
   * segment is an even share (175 HP → 35 × 5 HP). Intact = white, lost = red,
   * drawn at ~65% alpha straight from live HP every frame.
   */
  drawHealthCrest(mx: number, my: number, hp: number, maxHp: number) {
    if (maxHp <= 0) return;
    const c = this.ctx;
    const R = 60, W = 7;
    const a0 = Math.PI * 0.08, a1 = Math.PI * 0.92; // through the bottom (π/2)
    let segs = Math.round(maxHp);
    if (segs > 40) { segs = 35; while (segs > 20 && Math.round(maxHp) % segs !== 0) segs--; if (Math.round(maxHp) % segs !== 0) segs = 35; }
    const per = maxHp / segs;
    const gap = Math.min(0.02, ((a1 - a0) / segs) * 0.3);
    const span = (a1 - a0) / segs;
    const intact = Math.max(0, Math.min(maxHp, hp)) / per; // segments of HP left, fractional
    c.save();
    c.lineCap = 'butt';
    // dark backing so the crest reads on any floor
    c.globalAlpha = 0.35; c.strokeStyle = '#000'; c.lineWidth = W + 3;
    c.beginPath(); c.arc(mx, my, R, a0 - 0.01, a1 + 0.01); c.stroke();
    c.lineWidth = W;
    // Segments fill left → right in screen space: arc runs clockwise from the
    // RIGHT end (a0) to the LEFT end (a1), so index i counts from the left.
    for (let i = 0; i < segs; i++) {
      const sEnd = a1 - i * span - gap / 2;
      const sStart = a1 - (i + 1) * span + gap / 2;
      const keep = Math.max(0, Math.min(1, intact - i));
      if (keep >= 1) {
        c.globalAlpha = 0.65; c.strokeStyle = '#F0F0F0';
        c.beginPath(); c.arc(mx, my, R, sStart, sEnd); c.stroke();
      } else if (keep <= 0) {
        c.globalAlpha = 0.65; c.strokeStyle = '#FF3B3B';
        c.beginPath(); c.arc(mx, my, R, sStart, sEnd); c.stroke();
      } else {
        const split = sEnd - (sEnd - sStart) * keep;
        c.globalAlpha = 0.65; c.strokeStyle = '#F0F0F0';
        c.beginPath(); c.arc(mx, my, R, split, sEnd); c.stroke();
        c.strokeStyle = '#FF3B3B';
        c.beginPath(); c.arc(mx, my, R, sStart, split); c.stroke();
      }
    }
    c.restore();
  }

  // ========================
  // MOBILE VIRTUAL CONTROLS
  // Painted only while a touch device is in live gameplay (gated by the engine).
  // Geometry for the buttons comes from computeMobileLayout() — the SAME module
  // the InputManager hit-tests against, so taps and paint can never drift apart.
  // The two thumb-sticks are dynamic (drawn wherever the finger landed), fed by
  // the live StickVisual snapshots from the InputManager.
  // ========================
  // ========================================================================
  // FIRST-DEPLOYMENT COMBAT PRIMER
  // A one-time control-doctrine overlay shown on the player's very first live
  // run. Four predatory doctrine cards teach the core verbs (MOVE / AIM-FIRE /
  // DASH-DEVOUR / OVERDRIVE), stagger in from the bottom, hold, then fade. It
  // never pauses combat and never appears again once the profile flag is set.
  //   t     — seconds since the primer appeared (engine-driven)
  //   hold  — seconds at full opacity before the fade begins
  //   fade  — fade-out duration
  //   touch — true on touch devices (swaps key caps for stick/button labels)
  // ========================================================================
  drawCombatPrimer(t: number, hold: number, fade: number, touch: boolean) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const GREEN = '#39ff8a';
    const AMBER = '#FFB703';
    const easeOut = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

    // Master opacity: quick ramp-in, full hold, then linear fade-out.
    const introA = easeOut(t / 0.5);
    const fadeA = t <= hold ? 1 : Math.max(0, 1 - (t - hold) / fade);
    const master = Math.max(0, Math.min(1, Math.min(introA, fadeA)));
    if (master <= 0.001) return;

    c.save();
    c.globalAlpha = master;
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    // ---- HEADER SLAB (top-anchored, out of the way of the player) ----
    const headY = Math.max(64, h * 0.11);
    const slideIn = (1 - easeOut(t / 0.6)) * -24; // slab drops in from above
    c.save();
    c.translate(0, slideIn);
    c.font = '800 13px Rajdhani, sans-serif';
    c.fillStyle = AMBER;
    c.shadowColor = AMBER; c.shadowBlur = 12;
    c.fillText('F I R S T   D E P L O Y M E N T', w / 2, headY - 16);
    c.shadowBlur = 0;
    c.font = '900 30px Rajdhani, sans-serif';
    c.fillStyle = '#eafff2';
    c.shadowColor = GREEN; c.shadowBlur = 18;
    c.fillText('COMBAT DOCTRINE', w / 2, headY + 12);
    c.shadowBlur = 0;
    c.font = '600 12px Rajdhani, sans-serif';
    c.fillStyle = 'rgba(57,255,138,0.7)';
    c.fillText('LEARN THE HUNT — THIS BRIEFING SHOWS ONCE', w / 2, headY + 34);
    c.restore();

    // ---- DOCTRINE CARDS (bottom band, staggered rise + fade-in) ----
    const cards = touch
      ? [
          { keys: ['L-STICK'], verb: 'PROWL', hint: 'Left stick to move. Never stop moving.' },
          { keys: ['R-STICK'], verb: 'AIM · FIRE', hint: 'Right stick aims & unloads the cannon.' },
          { keys: ['2× TAP'],  verb: 'DEVOUR', hint: 'Double-tap the aim zone to dash through weakened prey.' },
          { keys: ['ULT'],     verb: 'OVERDRIVE', hint: 'Unleash the beast when the meter is full.' },
        ]
      : [
          { keys: ['W', 'A', 'S', 'D'], verb: 'PROWL', hint: 'Prowl the arena. Never stop moving.' },
          { keys: ['MOUSE', 'LMB'],     verb: 'AIM · FIRE', hint: 'Track prey with the cursor. Hold to unload.' },
          { keys: ['SPACE'],            verb: 'DEVOUR', hint: 'Dash through weakened prey to rip & heal.' },
          { keys: ['Q'],                verb: 'OVERDRIVE', hint: 'Unleash the beast when the meter is full.' },
        ];

    const n = cards.length;
    const gap = 14;
    const maxRow = Math.min(w * 0.94, 940);
    const cardW = (maxRow - gap * (n - 1)) / n;
    const cardH = 104;
    const rowW = cardW * n + gap * (n - 1);
    const startX = (w - rowW) / 2;
    const cardY = h - cardH - Math.max(70, h * 0.1);

    for (let i = 0; i < n; i++) {
      const cd = cards[i];
      // Per-card stagger: rise up + fade in, delayed left-to-right.
      const delay = 0.35 + i * 0.2;
      const p = easeOut((t - delay) / 0.45);
      if (p <= 0.001) continue;
      const x = startX + i * (cardW + gap);
      const rise = (1 - p) * 26;
      c.save();
      c.globalAlpha = master * p;
      c.translate(0, rise);

      // Card body — dark scrim, green edge, amber top accent bar.
      this.roundRect(c, x, cardY, cardW, cardH, 8);
      c.fillStyle = 'rgba(7,12,11,0.9)';
      c.fill();
      c.lineWidth = 1.5;
      c.strokeStyle = 'rgba(57,255,138,0.55)';
      c.stroke();
      // amber index accent bar on the left edge
      c.fillStyle = AMBER;
      c.fillRect(x, cardY + 8, 3, cardH - 16);

      // Key caps row (top of card).
      const capH = 22;
      const capGap = 5;
      c.font = '800 12px Rajdhani, sans-serif';
      const capWidths = cd.keys.map(k => Math.max(24, c.measureText(k).width + 16));
      const capsW = capWidths.reduce((a, b) => a + b, 0) + capGap * (cd.keys.length - 1);
      let kx = x + (cardW - capsW) / 2;
      const capY = cardY + 16;
      for (let j = 0; j < cd.keys.length; j++) {
        const cw = capWidths[j];
        this.roundRect(c, kx, capY, cw, capH, 4);
        c.fillStyle = 'rgba(57,255,138,0.14)';
        c.fill();
        c.lineWidth = 1;
        c.strokeStyle = GREEN;
        c.stroke();
        c.fillStyle = '#eafff2';
        c.fillText(cd.keys[j], kx + cw / 2, capY + capH / 2 + 1);
        kx += cw + capGap;
      }

      // Verb title.
      c.font = '900 17px Rajdhani, sans-serif';
      c.fillStyle = AMBER;
      c.fillText(cd.verb, x + cardW / 2, cardY + 58);

      // Hint line (wrapped to two lines if needed).
      c.font = '600 11px Rajdhani, sans-serif';
      c.fillStyle = 'rgba(210,240,224,0.82)';
      this._primerWrapText(c, cd.hint, x + cardW / 2, cardY + 78, cardW - 16, 13);
      c.restore();
    }

    c.restore();
  }

  /** Small word-wrap helper for the primer hint lines (centered, max 2 lines). */
  private _primerWrapText(
    c: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lh: number
  ) {
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const word of words) {
      const test = cur ? cur + ' ' + word : word;
      if (c.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = word;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    const shown = lines.slice(0, 2);
    for (let i = 0; i < shown.length; i++) {
      c.fillText(shown[i], cx, y + i * lh);
    }
  }

  drawMobileControls(
    moveStick: StickVisual, aimStick: StickVisual, pressed: Set<string>,
    opts: { lungeMode?: boolean; lunges?: number; dashRatio?: number } = {},
  ) {
    const lungeMode = !!opts.lungeMode;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const L = computeMobileLayout(w, h);
    c.save();

    const drawStick = (s: StickVisual, ringColor: string, nubColor: string) => {
      if (!s.active) return;
      // Base ring at the origin
      c.globalAlpha = 0.28;
      c.strokeStyle = ringColor;
      c.lineWidth = 3;
      c.beginPath(); c.arc(s.ox, s.oy, L.stickRadius, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 0.12;
      c.fillStyle = ringColor;
      c.beginPath(); c.arc(s.ox, s.oy, L.stickRadius, 0, Math.PI * 2); c.fill();
      // Nub
      c.globalAlpha = 0.75;
      c.fillStyle = nubColor;
      c.beginPath(); c.arc(s.nx, s.ny, L.stickRadius * 0.42, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    };

    // Left = movement (cold green), right = aim/fire (amber)
    drawStick(moveStick, '#39ff8a', 'rgba(57,255,138,0.9)');
    drawStick(aimStick, '#FFB703', 'rgba(255,183,3,0.95)');

    // Right-thumb aim home (former DASH slot): idle ring + double-tap hint, dash cooldown arc,
    // and the FINAL STAND lunge plate (same double-tap gesture).
    const az = L.aimZone;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (lungeMode) {
      const n = opts.lunges ?? 0;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
      const lr = az.r * (1.25 + 0.06 * pulse);
      c.globalAlpha = n > 0 ? 0.9 : 0.4;
      c.fillStyle = n > 0 ? 'rgba(255,59,59,0.38)' : 'rgba(40,20,20,0.6)';
      c.beginPath(); c.arc(az.cx, az.cy, lr, 0, Math.PI * 2); c.fill();
      c.save();
      c.shadowColor = '#FF3B3B'; c.shadowBlur = n > 0 ? 10 + 14 * pulse : 0;
      c.strokeStyle = '#FF3B3B'; c.lineWidth = 4;
      c.beginPath(); c.arc(az.cx, az.cy, lr, 0, Math.PI * 2); c.stroke();
      c.restore();
      c.globalAlpha = 1;
      c.fillStyle = '#FFFFFF';
      c.font = `700 ${Math.max(14, lr * 0.5)}px 'Teko', 'Rajdhani', sans-serif`;
      c.fillText('LUNGE', az.cx, az.cy - lr * 0.2);
      c.font = `600 ${Math.max(11, lr * 0.28)}px 'Teko', 'Rajdhani', sans-serif`;
      c.fillText(`2× TAP · ×${n}`, az.cx, az.cy + lr * 0.32);
    } else if (!aimStick.active) {
      c.globalAlpha = 0.32;
      c.strokeStyle = '#FFB703';
      c.lineWidth = 2.5;
      c.setLineDash([6, 5]);
      c.beginPath(); c.arc(az.cx, az.cy, az.r, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 0.6;
      c.fillStyle = '#FFE8B0';
      c.font = `700 ${Math.max(11, az.r * 0.42)}px 'Teko', 'Rajdhani', sans-serif`;
      c.fillText('AIM', az.cx, az.cy - az.r * 0.16);
      c.font = `600 ${Math.max(10, az.r * 0.26)}px 'Teko', 'Rajdhani', sans-serif`;
      c.fillText('2× TAP DASH', az.cx, az.cy + az.r * 0.3);
    }
    const dr = lungeMode ? 0 : (opts.dashRatio ?? 0);
    if (dr > 0) {
      // Dash cooldown arc (same dashRatio the reticle uses; 1 = just used).
      c.globalAlpha = 0.9;
      c.strokeStyle = '#FF3B3B';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(az.cx, az.cy, az.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - dr));
      c.stroke();
    }
    c.globalAlpha = 1;

    // Action buttons
    for (const b of L.buttons) {
      const isDown = pressed.has(b.key);
      if (lungeMode) {
        // FINAL STAND — only the lunge gesture matters; the buttons dim out.
        c.globalAlpha = 0.14;
        c.strokeStyle = '#8A8580';
        c.lineWidth = 2;
        c.beginPath(); c.arc(b.cx, b.cy, b.r, 0, Math.PI * 2); c.stroke();
        continue;
      }
      c.globalAlpha = isDown ? 0.85 : 0.4;
      c.fillStyle = isDown ? 'rgba(255,183,3,0.35)' : 'rgba(10,14,12,0.55)';
      c.beginPath(); c.arc(b.cx, b.cy, b.r, 0, Math.PI * 2); c.fill();
      c.globalAlpha = isDown ? 1 : 0.7;
      c.strokeStyle = isDown ? '#FFB703' : '#39ff8a';
      c.lineWidth = 2.5;
      c.beginPath(); c.arc(b.cx, b.cy, b.r, 0, Math.PI * 2); c.stroke();
      c.fillStyle = isDown ? '#FFF3D0' : '#CFF7E2';
      // Fit long labels (GADGET) inside the ring by shrinking the text only — never the button.
      let fs = Math.max(11, b.r * 0.46);
      c.font = `700 ${fs}px 'Teko', 'Rajdhani', sans-serif`;
      const tw = c.measureText(b.label).width;
      const maxW = b.r * 1.7;
      if (tw > maxW) {
        fs = Math.max(10, fs * maxW / tw);
        c.font = `700 ${fs}px 'Teko', 'Rajdhani', sans-serif`;
      }
      c.fillText(b.label, b.cx, b.cy);
    }

    // Pause button (top-right)
    const p = L.pause;
    c.globalAlpha = 0.5;
    c.fillStyle = 'rgba(10,14,12,0.6)';
    c.fillRect(p.x, p.y, p.w, p.h);
    c.globalAlpha = 0.8;
    c.strokeStyle = '#39ff8a';
    c.lineWidth = 2;
    c.strokeRect(p.x, p.y, p.w, p.h);
    // Two pause bars
    const barW = p.w * 0.09;
    const barH = p.h * 0.42;
    const gap = p.w * 0.08;
    const bcx = p.x + p.w / 2;
    const bcy = p.y + p.h / 2;
    c.fillStyle = '#CFF7E2';
    c.fillRect(bcx - gap - barW, bcy - barH / 2, barW, barH);
    c.fillRect(bcx + gap, bcy - barH / 2, barW, barH);

    c.restore();
  }

  // ========================
  // BLACK RIG — SIR ROBOTKILLER visuals
  // ========================

  /** Lingering toxic smoke — sickly green-black roiling cloud (world-space). */
  drawPoisonCloud(cloud: PoisonCloud, gameTime: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(cloud.x, cloud.y);
    const r = cloud.radius * z;
    c.save();
    if (cloud.traveling) {
      // In-flight canister — small green ember with a wispy tail.
      const g = c.createRadialGradient(sx, sy, 1, sx, sy, 10 * z);
      g.addColorStop(0, 'rgba(190,255,120,0.95)');
      g.addColorStop(0.5, 'rgba(90,200,60,0.6)');
      g.addColorStop(1, 'rgba(40,90,30,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, 10 * z, 0, Math.PI * 2); c.fill();
      c.restore();
      return;
    }
    // Deployed cloud — layered roiling blobs.
    const lifeFade = Math.min(1, cloud.timer / 1.0); // fade out in the last second
    const blobs = 7;
    for (let i = 0; i < blobs; i++) {
      const a = (i / blobs) * Math.PI * 2 + cloud.seed;
      const roil = 0.55 + 0.35 * Math.sin(gameTime * 1.8 + cloud.seed + i * 1.3);
      const bx = sx + Math.cos(a) * r * 0.5 * roil;
      const by = sy + Math.sin(a) * r * 0.5 * roil;
      const br = r * (0.55 + 0.25 * Math.sin(gameTime * 2.2 + i));
      const g = c.createRadialGradient(bx, by, 1, bx, by, br);
      g.addColorStop(0, `rgba(120,200,70,${0.28 * lifeFade})`);
      g.addColorStop(0.6, `rgba(50,110,40,${0.20 * lifeFade})`);
      g.addColorStop(1, 'rgba(10,25,10,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.fill();
    }
    // Core haze
    const core = c.createRadialGradient(sx, sy, 1, sx, sy, r);
    core.addColorStop(0, `rgba(160,230,90,${0.22 * lifeFade})`);
    core.addColorStop(0.7, `rgba(40,80,30,${0.16 * lifeFade})`);
    core.addColorStop(1, 'rgba(5,15,5,0)');
    c.fillStyle = core;
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
    // Faint toxic rim
    c.globalAlpha = 0.25 * lifeFade;
    c.strokeStyle = '#8bd34a';
    c.lineWidth = 1.5;
    c.setLineDash([5 * z, 7 * z]);
    c.beginPath(); c.arc(sx, sy, r * 0.95, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  /** Heat-seeking tandem-turret shell — red-hot slug with a thin ember trail (world-space). */
  drawTurretShell(s: TurretShell) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(s.x, s.y);
    c.save();
    // Trail behind the shell
    const tx = sx - Math.cos(s.angle) * 22 * z;
    const ty = sy - Math.sin(s.angle) * 22 * z;
    const grad = c.createLinearGradient(tx, ty, sx, sy);
    grad.addColorStop(0, 'rgba(255,60,0,0)');
    grad.addColorStop(1, 'rgba(255,120,40,0.55)');
    c.strokeStyle = grad;
    c.lineWidth = 3 * z;
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(sx, sy); c.stroke();
    // Glowing core
    const g = c.createRadialGradient(sx, sy, 1, sx, sy, 7 * z);
    g.addColorStop(0, 'rgba(255,240,200,0.95)');
    g.addColorStop(0.4, 'rgba(255,60,20,0.9)');
    g.addColorStop(1, 'rgba(139,0,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, sy, 7 * z, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** DARK MATTER — obsidian stealth wedge. Faceted gunmetal plates, hairline violet
   *  seams, a breathing singularity slit at the rear, twin-rail accelerator barrel.
   *  Restrained light: the threat reads from silhouette + a cold core, not cartoon glow. */
  private drawDarkMatterHull(sx: number, sy: number, enemy: Enemy, hpRatio: number) {
    const c = this.ctx;
    const R = enemy.radius;
    const t = this.time;
    const seed = enemy.id * 0.618;
    const flash = enemy.hitFlashTimer > 0 && Math.floor(t * 30) % 2 === 0;
    // Seams brown out and stutter as the hull fails.
    const fail = hpRatio < 0.35 ? (Math.sin(t * 41 + seed * 9) > 0.2 ? 0.35 : 1) : 1;
    const core = (0.55 + 0.45 * Math.sin(t * 3.2 + seed)) * fail;
    c.save();
    c.translate(sx, sy);
    // Gravitic under-shadow — the floor darkens beneath it.
    const ug = c.createRadialGradient(0, 0, R * 0.3, 0, 0, R * 1.55);
    ug.addColorStop(0, 'rgba(0,0,0,0.55)');
    ug.addColorStop(0.7, 'rgba(40,10,80,0.16)');
    ug.addColorStop(1, 'rgba(40,10,80,0)');
    c.fillStyle = ug;
    c.beginPath(); c.arc(0, 0, R * 1.55, 0, Math.PI * 2); c.fill();
    c.rotate(enemy.angle);
    // Tracks — low slabs with slow violet tick marks.
    c.fillStyle = flash ? '#FFFFFF' : '#050408';
    c.strokeStyle = '#1C1828';
    c.lineWidth = 1;
    for (const s of [-1, 1]) {
      c.fillRect(-R * 0.92, s > 0 ? R * 0.5 : -R * 0.74, R * 1.7, R * 0.24);
      c.strokeRect(-R * 0.92, s > 0 ? R * 0.5 : -R * 0.74, R * 1.7, R * 0.24);
    }
    c.strokeStyle = 'rgba(155,92,255,0.22)';
    const scroll = (t * 40) % (R * 0.2);
    for (let x = -R * 0.9 + scroll; x < R * 0.76; x += R * 0.2) {
      c.beginPath(); c.moveTo(x, -R * 0.72); c.lineTo(x, -R * 0.52); c.stroke();
      c.beginPath(); c.moveTo(x, R * 0.52); c.lineTo(x, R * 0.72); c.stroke();
    }
    // Hull — faceted wedge (sharp nose, swept shoulders, cut rear).
    const hull = (): void => {
      c.beginPath();
      c.moveTo(R * 1.08, 0);
      c.lineTo(R * 0.5, -R * 0.46);
      c.lineTo(-R * 0.3, -R * 0.6);
      c.lineTo(-R * 0.86, -R * 0.42);
      c.lineTo(-R * 0.96, -R * 0.14);
      c.lineTo(-R * 0.96, R * 0.14);
      c.lineTo(-R * 0.86, R * 0.42);
      c.lineTo(-R * 0.3, R * 0.6);
      c.lineTo(R * 0.5, R * 0.46);
      c.closePath();
    };
    const hg = c.createLinearGradient(-R, -R * 0.6, R * 0.6, R * 0.6);
    hg.addColorStop(0, flash ? '#FFFFFF' : '#23202E');
    hg.addColorStop(0.45, flash ? '#E8DDFF' : '#0E0C15');
    hg.addColorStop(1, flash ? '#FFFFFF' : '#060509');
    c.fillStyle = hg;
    hull(); c.fill();
    c.strokeStyle = `rgba(155,92,255,${0.5 * fail})`;
    c.lineWidth = 1;
    hull(); c.stroke();
    // Panel lines — cold gunmetal facets.
    c.strokeStyle = 'rgba(150,140,185,0.16)';
    c.beginPath();
    c.moveTo(R * 1.08, 0); c.lineTo(-R * 0.96, 0);
    c.moveTo(R * 0.5, -R * 0.46); c.lineTo(R * 0.1, 0); c.lineTo(R * 0.5, R * 0.46);
    c.moveTo(-R * 0.3, -R * 0.6); c.lineTo(-R * 0.45, 0); c.lineTo(-R * 0.3, R * 0.6);
    c.stroke();
    // Violet seams — swept chevrons, additive, faint bloom.
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.shadowColor = 'rgba(155,92,255,0.9)';
    c.shadowBlur = 6;
    c.strokeStyle = `rgba(170,120,255,${0.55 * core + 0.2})`;
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(R * 0.72, -R * 0.2); c.lineTo(R * 0.2, -R * 0.44); c.lineTo(-R * 0.55, -R * 0.44);
    c.moveTo(R * 0.72, R * 0.2); c.lineTo(R * 0.2, R * 0.44); c.lineTo(-R * 0.55, R * 0.44);
    c.stroke();
    // Singularity slit at the rear — a cold white-violet line that breathes.
    c.shadowBlur = 10;
    c.strokeStyle = `rgba(225,205,255,${0.35 + 0.6 * core})`;
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(-R * 0.8, -R * 0.2); c.lineTo(-R * 0.8, R * 0.2); c.stroke();
    c.restore();
    // Turret — low faceted hex, offset forward.
    c.fillStyle = flash ? '#FFFFFF' : '#12101B';
    c.strokeStyle = 'rgba(180,140,255,0.45)';
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const px = R * 0.12 + Math.cos(a) * R * 0.34, py = Math.sin(a) * R * 0.3;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.closePath(); c.fill(); c.stroke();
    // Twin-rail accelerator barrel with an energy channel between the rails.
    const bx0 = R * 0.4, bx1 = R * 1.55;
    c.fillStyle = '#16131F';
    c.fillRect(bx0, -R * 0.11, bx1 - bx0, R * 0.06);
    c.fillRect(bx0, R * 0.05, bx1 - bx0, R * 0.06);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const chg = 0.25 + 0.75 * Math.max(0, Math.sin(t * 5 + seed * 3));
    c.strokeStyle = `rgba(155,92,255,${0.35 * chg * fail})`;
    c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(bx0, 0); c.lineTo(bx1, 0); c.stroke();
    c.fillStyle = `rgba(210,180,255,${0.5 * chg * fail})`;
    c.beginPath(); c.arc(bx1, 0, R * 0.07, 0, Math.PI * 2); c.fill();
    c.restore();
    c.restore();
  }

  /** TYPHON — hull aura (RMB hold) + personal wormhole (Q) field around the hull. */
  drawTyphonField(x: number, y: number, auraR: number, auraA: number, wormR: number, wormA: number) {
    if (auraA <= 0.01 && wormA <= 0.01) return;
    const c = this.ctx;
    const z = this.zoom;
    const t = this.time;
    const [sx, sy] = this.worldToScreen(x, y);
    c.save();
    if (wormA > 0.01) {
      const R = wormR * z * (0.7 + 0.3 * wormA);
      const g = c.createRadialGradient(sx, sy, R * 0.15, sx, sy, R);
      g.addColorStop(0, `rgba(10,4,20,${0.35 * wormA})`);
      g.addColorStop(0.55, `rgba(96,40,168,${0.16 * wormA})`);
      g.addColorStop(1, 'rgba(96,40,168,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgb(170,110,255)';
      c.lineCap = 'round';
      c.lineWidth = Math.max(1, 2.2 * z);
      for (let i = 0; i < 5; i++) {
        const a0 = -t * 1.8 + (i / 5) * Math.PI * 2;
        c.globalAlpha = 0.45 * wormA;
        c.beginPath();
        for (let k = 0; k <= 10; k++) {
          const f = k / 10;
          const rr = R * (0.95 - f * 0.75);
          const a = a0 + f * 2.4;
          if (k === 0) c.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
          else c.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
        }
        c.stroke();
      }
      c.globalAlpha = (0.35 + 0.2 * Math.sin(t * 6)) * wormA;
      c.lineWidth = Math.max(1, 2 * z);
      c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1;
    }
    if (auraA > 0.01) {
      const R = auraR * z * (0.85 + 0.15 * auraA);
      const g = c.createRadialGradient(sx, sy, R * 0.4, sx, sy, R);
      g.addColorStop(0, 'rgba(155,92,255,0)');
      g.addColorStop(0.8, `rgba(155,92,255,${0.14 * auraA})`);
      g.addColorStop(1, 'rgba(155,92,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = `rgba(190,150,255,${0.55 * auraA})`;
      c.lineWidth = Math.max(1, 1.5 * z);
      c.setLineDash([8 * z, 10 * z]);
      c.lineDashOffset = -t * 60 * z;
      c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
    }
    c.restore();
  }

  /** WULF — parked sidecar cannon pod + its speed / fire-rate aura ring. */
  drawWulfSidecar(x: number, y: number, auraR: number, inAura: boolean, snapFx: number) {
    const c = this.ctx;
    const z = this.zoom;
    const t = this.time;
    const [sx, sy] = this.worldToScreen(x, y);
    const R = auraR * z;
    c.save();
    const g = c.createRadialGradient(sx, sy, R * 0.3, sx, sy, R);
    g.addColorStop(0, 'rgba(201,211,221,0)');
    g.addColorStop(0.85, `rgba(201,211,221,${inAura ? 0.12 : 0.05})`);
    g.addColorStop(1, 'rgba(201,211,221,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
    c.strokeStyle = `rgba(220,230,240,${inAura ? 0.75 : 0.35})`;
    c.lineWidth = Math.max(1, (inAura ? 2 : 1.3) * z);
    c.setLineDash([10 * z, 8 * z]);
    c.lineDashOffset = -t * 40 * z;
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    // Pod
    const p = 16 * z;
    c.fillStyle = 'rgba(26,30,36,0.98)';
    c.strokeStyle = 'rgba(201,211,221,0.95)';
    c.lineWidth = Math.max(1, 1.6 * z);
    c.fillRect(sx - p, sy - p * 0.55, p * 2, p * 1.1);
    c.strokeRect(sx - p, sy - p * 0.55, p * 2, p * 1.1);
    c.fillStyle = 'rgba(201,211,221,0.9)';
    c.fillRect(sx + p, sy - p * 0.16, p * 1.1, p * 0.32);
    // Status lamp
    c.fillStyle = inAura ? 'rgba(120,255,160,0.95)' : `rgba(255,70,70,${0.6 + 0.4 * Math.sin(t * 6)})`;
    c.beginPath(); c.arc(sx - p * 0.5, sy, 3 * z, 0, Math.PI * 2); c.fill();
    if (snapFx > 0.01) {
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = `rgba(230,240,255,${0.8 * snapFx})`;
      c.lineWidth = Math.max(1, 3 * z * snapFx);
      c.beginPath(); c.arc(sx, sy, p * (1.2 + 2.5 * (1 - snapFx)), 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  }

  /** WULF Q — THE PING: a rotating sweep wedge. Only what the wedge touches is hit. */
  drawWulfPing(x: number, y: number, radius: number, leadAngle: number, arcRad: number, alpha: number) {
    if (alpha <= 0.01) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const R = radius * z;
    c.save();
    c.globalCompositeOperation = 'lighter';
    // Faint full-radius ring
    c.strokeStyle = `rgba(201,211,221,${0.22 * alpha})`;
    c.lineWidth = Math.max(1, 1.2 * z);
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
    // Trailing wedge, fading behind the lead edge
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const a1 = leadAngle - (arcRad * i) / steps;
      const a0 = leadAngle - (arcRad * (i + 1)) / steps;
      c.fillStyle = `rgba(190,215,240,${0.16 * alpha * (1 - i / steps)})`;
      c.beginPath(); c.moveTo(sx, sy); c.arc(sx, sy, R, a0, a1); c.closePath(); c.fill();
    }
    // Lead edge
    c.strokeStyle = `rgba(240,248,255,${0.85 * alpha})`;
    c.lineWidth = Math.max(1, 2.4 * z);
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(leadAngle) * R, sy + Math.sin(leadAngle) * R); c.stroke();
    c.restore();
  }

  /** WULF — permanent laser scope while the cannon is mounted. hold01 = detach charge. */
  drawWulfScope(x1: number, y1: number, x2: number, y2: number, hold01: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [ax, ay] = this.worldToScreen(x1, y1);
    const [bx, by] = this.worldToScreen(x2, y2);
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, `rgba(255,60,60,${0.55 + 0.35 * hold01})`);
    g.addColorStop(1, 'rgba(255,60,60,0)');
    c.strokeStyle = g;
    c.lineWidth = Math.max(1, (1 + 2 * hold01) * z);
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
    if (hold01 > 0.01) {
      c.strokeStyle = `rgba(255,230,230,${0.7 * hold01})`;
      c.lineWidth = Math.max(1, 1.5 * z);
      c.beginPath(); c.arc(ax, ay, 8 * z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hold01); c.stroke();
    }
    c.restore();
  }

  /** FROST Q — WHITEOUT snow field. */
  drawFrostSnow(x: number, y: number, radius: number, alpha: number) {
    if (alpha <= 0.01) return;
    const c = this.ctx;
    const z = this.zoom;
    const t = this.time;
    const [sx, sy] = this.worldToScreen(x, y);
    const R = radius * z;
    c.save();
    const g = c.createRadialGradient(sx, sy, R * 0.2, sx, sy, R);
    g.addColorStop(0, `rgba(225,240,255,${0.16 * alpha})`);
    g.addColorStop(0.85, `rgba(200,230,255,${0.12 * alpha})`);
    g.addColorStop(1, 'rgba(200,230,255,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
    // Drifting flecks (deterministic per index, no per-frame alloc)
    c.fillStyle = `rgba(245,250,255,${0.55 * alpha})`;
    for (let i = 0; i < 90; i++) {
      const h1 = Math.sin(i * 12.9898) * 43758.5453;
      const h2 = Math.sin(i * 78.233) * 12345.6789;
      const fa = (h1 - Math.floor(h1)) * Math.PI * 2 + t * 0.15;
      const fr = Math.sqrt(h2 - Math.floor(h2)) * R;
      const px = sx + Math.cos(fa) * fr + Math.sin(t * 0.8 + i) * 6 * z;
      const py = sy + Math.sin(fa) * fr + ((t * 22 + i * 7) % 40) * z * 0.3;
      c.fillRect(px, py, 2 * z, 2 * z);
    }
    c.strokeStyle = `rgba(190,230,255,${0.4 * alpha})`;
    c.lineWidth = Math.max(1, 1.5 * z);
    c.setLineDash([4 * z, 9 * z]);
    c.lineDashOffset = t * 20 * z;
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  /** FROST — flare aura (paint zone). */
  drawFrostFlareAura(x: number, y: number, radius: number, alpha: number) {
    if (alpha <= 0.01) return;
    const c = this.ctx;
    const z = this.zoom;
    const t = this.time;
    const [sx, sy] = this.worldToScreen(x, y);
    const flick = 0.85 + 0.15 * Math.sin(t * 17 + x * 0.01) * Math.sin(t * 7.3 + y * 0.01);
    const R = radius * z;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, R);
    g.addColorStop(0, `rgba(255,170,80,${0.32 * alpha * flick})`);
    g.addColorStop(0.6, `rgba(255,110,40,${0.12 * alpha * flick})`);
    g.addColorStop(1, 'rgba(255,90,30,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
    c.strokeStyle = `rgba(255,160,80,${0.45 * alpha})`;
    c.lineWidth = Math.max(1, 1.2 * z);
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
    c.fillStyle = `rgba(255,240,200,${0.9 * alpha})`;
    c.beginPath(); c.arc(sx, sy, 4 * z, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** FROST — flare lob: landing ring at (tx, ty), ground shadow at (x, y), glow lifted by arc height h. */
  drawFrostFlare(x: number, y: number, h: number, tx: number, ty: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const [lx, ly] = this.worldToScreen(tx, ty);
    c.save();
    // Landing marker — the lob always ends here.
    c.strokeStyle = 'rgba(255,150,70,0.55)';
    c.lineWidth = Math.max(1, 1.5 * z);
    c.setLineDash([4 * z, 4 * z]);
    c.beginPath(); c.arc(lx, ly, 16 * z, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    // Ground shadow
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath(); c.ellipse(sx, sy, 7 * z, 3.5 * z, 0, 0, Math.PI * 2); c.fill();
    // Flare body, lifted
    const gy = sy - h * z;
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(sx, gy, 0, sx, gy, 14 * z);
    g.addColorStop(0, 'rgba(255,230,180,0.95)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, gy, 14 * z, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** BASELINE — red corner-bracket lock square over a targeted foe. */
  drawBaselineReticle(x: number, y: number, radius: number, t: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const h = (radius + 8 + 2 * Math.sin(t * 8)) * z;
    const k = h * 0.45;
    c.save();
    c.strokeStyle = 'rgba(255,40,40,0.9)';
    c.lineWidth = Math.max(1, 2 * z);
    c.beginPath();
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const cx = sx + dx * h, cy = sy + dy * h;
      c.moveTo(cx - dx * k, cy); c.lineTo(cx, cy); c.lineTo(cx, cy - dy * k);
    }
    c.stroke();
    c.restore();
  }

  /** BASELINE — spinning ricochet disc saw. */
  drawBaselineDisc(x: number, y: number, spin: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const R = 11 * z;
    c.save();
    c.translate(sx, sy);
    c.rotate(spin);
    c.fillStyle = 'rgba(232,196,104,0.95)';
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rr = i % 2 ? R * 0.72 : R;
      if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(244,240,230,0.95)';
    c.beginPath(); c.arc(0, 0, R * 0.3, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** BRUISER — crude side saw blade (world radius), hotter when overcharged. */
  drawBruiserSaw(x: number, y: number, radius: number, spin: number, overcharged: boolean) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const R = Math.max(2, radius * z);
    c.save();
    c.translate(sx, sy);
    c.rotate(spin);
    c.fillStyle = overcharged ? 'rgba(255,170,80,0.95)' : 'rgba(150,150,140,0.95)';
    c.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const rr = i % 2 ? R * 0.74 : R;
      if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(40,36,32,0.9)';
    c.lineWidth = Math.max(1, R * 0.08);
    c.beginPath(); c.moveTo(-R * 0.6, 0); c.lineTo(R * 0.6, 0); c.stroke(); // welded crossbar
    c.fillStyle = 'rgba(46,42,38,0.95)';
    c.beginPath(); c.arc(0, 0, R * 0.28, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** BASELINE — mark / flare-burst ring in world space. rgb as 'r,g,b'. */
  drawRigRing(x: number, y: number, radius: number, rgb: string, alpha: number, width = 2) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    c.save();
    c.strokeStyle = `rgba(${rgb},${Math.max(0, Math.min(1, alpha))})`;
    c.lineWidth = Math.max(1, width * z);
    c.beginPath(); c.arc(sx, sy, radius * z, 0, Math.PI * 2); c.stroke();
    c.restore();
  }

  /** BASELINE — glowing orb (grenade / flare) lifted by `lift` px over a ground shadow. */
  drawRigOrb(x: number, y: number, radius: number, rgb: string, lift: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    c.save();
    if (lift > 0) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(sx, sy, radius * z, radius * 0.4 * z, 0, 0, Math.PI * 2); c.fill(); }
    c.globalCompositeOperation = 'lighter';
    const cy = sy - lift * z;
    const g = c.createRadialGradient(sx, cy, 0, sx, cy, radius * 2.2 * z);
    g.addColorStop(0, 'rgba(255,255,240,0.95)');
    g.addColorStop(0.35, `rgba(${rgb},0.8)`);
    g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, cy, radius * 2.2 * z, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** SCRAPHEAP — javelin spear lifted by `lift` px over its ground shadow. */
  drawScrapJavelin(x: number, y: number, angle: number, lift: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.3)';
    c.beginPath(); c.ellipse(sx, sy, 14 * z, 3 * z, angle, 0, Math.PI * 2); c.fill();
    c.translate(sx, sy - lift * z);
    c.rotate(angle);
    c.strokeStyle = 'rgba(150,120,90,0.95)';
    c.lineWidth = Math.max(1, 3 * z);
    c.beginPath(); c.moveTo(-18 * z, 0); c.lineTo(12 * z, 0); c.stroke();
    c.fillStyle = 'rgba(210,210,215,0.95)';
    c.beginPath(); c.moveTo(20 * z, 0); c.lineTo(10 * z, -4 * z); c.lineTo(10 * z, 4 * z); c.closePath(); c.fill();
    c.restore();
  }

  /** SCRAPHEAP — flamethrower cone from the hull. */
  drawScrapFlame(x: number, y: number, angle: number, range: number, arc: number, t: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const R = range * z * (0.94 + 0.06 * Math.sin(t * 23));
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, R);
    g.addColorStop(0, 'rgba(255,240,170,0.55)');
    g.addColorStop(0.45, 'rgba(255,130,30,0.4)');
    g.addColorStop(1, 'rgba(200,40,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(sx, sy); c.arc(sx, sy, R, angle - arc / 2, angle + arc / 2); c.closePath(); c.fill();
    c.restore();
  }

  /** WULF — silent kinetic mini-rocket: grey dart with a faint exhaust trail. */
  drawWulfRocket(x: number, y: number, angle: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    const tg = c.createLinearGradient(-22 * z, 0, 0, 0);
    tg.addColorStop(0, 'rgba(200,210,220,0)');
    tg.addColorStop(1, 'rgba(200,210,220,0.45)');
    c.strokeStyle = tg;
    c.lineWidth = Math.max(1, 2 * z);
    c.beginPath(); c.moveTo(-22 * z, 0); c.lineTo(-4 * z, 0); c.stroke();
    c.fillStyle = 'rgba(150,160,172,0.95)';
    c.beginPath();
    c.moveTo(6 * z, 0); c.lineTo(-4 * z, -2.2 * z); c.lineTo(-4 * z, 2.2 * z); c.closePath();
    c.fill();
    c.restore();
  }

  /** MONSOON sonic discharge — expanding compressed shock arcs filling a wide cone.
   *  t runs 1 → 0 over the wave's life. spread = full cone angle (radians). */
  drawMonsoonSonicWave(x: number, y: number, angle: number, spread: number, range: number, t: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const a = Math.max(0, Math.min(1, t));
    const prog = 1 - a;
    const half = spread / 2;
    const R = range * z;
    c.save();
    // Pressure wedge — faint teal fill that fades.
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, R);
    g.addColorStop(0, `rgba(180,255,245,${0.35 * a})`);
    g.addColorStop(0.6, `rgba(79,209,197,${0.18 * a})`);
    g.addColorStop(1, 'rgba(79,209,197,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(sx, sy);
    c.arc(sx, sy, R, angle - half, angle + half);
    c.closePath();
    c.fill();
    // Compressed shock fronts travelling outward.
    c.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      const f = Math.min(1, prog * 1.25 + k * 0.16);
      if (f <= 0.02) continue;
      const rr = R * f;
      const al = a * (1 - k * 0.2);
      c.strokeStyle = `rgba(79,209,197,${0.55 * al})`;
      c.lineWidth = (7 - k) * z;
      c.beginPath(); c.arc(sx, sy, rr, angle - half, angle + half); c.stroke();
      c.strokeStyle = `rgba(230,255,252,${0.85 * al})`;
      c.lineWidth = Math.max(1, (2.4 - k * 0.4) * z);
      c.beginPath(); c.arc(sx, sy, rr, angle - half * 0.95, angle + half * 0.95); c.stroke();
    }
    c.restore();
  }

  /** MONSOON CHAIN TETHER — chain line player→head, per-target tethers, settle
   *  charge ring and the AoE pulse ring. phase: 1 flight, 2 settle, 3 reel-in. */
  drawMonsoonTether(o: {
    px: number; py: number; hx: number; hy: number; phase: number;
    settle: number; pulse: number; pulseRadius: number;
    targets: { x: number; y: number }[]; time: number;
  }) {
    const c = this.ctx;
    const z = this.zoom;
    const [psx, psy] = this.worldToScreen(o.px, o.py);
    const [hsx, hsy] = this.worldToScreen(o.hx, o.hy);
    const chain = (x1: number, y1: number, x2: number, y2: number, alpha: number, sag: number) => {
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const links = Math.max(3, Math.min(40, Math.round(len / (10 * z))));
      c.strokeStyle = `rgba(79,209,197,${0.35 * alpha})`;
      c.lineWidth = 5 * z;
      c.beginPath();
      for (let i = 0; i <= links; i++) {
        const u = i / links;
        const off = Math.sin(u * Math.PI) * sag * z + Math.sin(u * 20 + o.time * 18) * 1.2 * z;
        const x = x1 + dx * u + nx * off, y = y1 + dy * u + ny * off;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
      c.fillStyle = `rgba(210,255,250,${0.9 * alpha})`;
      for (let i = 0; i <= links; i++) {
        const u = i / links;
        const off = Math.sin(u * Math.PI) * sag * z;
        const x = x1 + dx * u + nx * off, y = y1 + dy * u + ny * off;
        c.beginPath(); c.arc(x, y, (i % 2 ? 1.4 : 2.2) * z, 0, Math.PI * 2); c.fill();
      }
    };
    c.save();
    c.lineCap = 'round';
    if (o.phase === 1 || o.phase === 2) {
      chain(psx, psy, hsx, hsy, 1, o.phase === 2 ? 6 : 0);
      // Hook head
      c.fillStyle = '#e6fffb';
      c.beginPath(); c.arc(hsx, hsy, 5 * z, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(79,209,197,0.9)';
      c.lineWidth = 2 * z;
      c.beginPath(); c.arc(hsx, hsy, 8 * z, 0, Math.PI * 2); c.stroke();
    }
    if (o.phase === 2) {
      // Settle charge — ring closing in on the head, then the radius preview.
      const R = o.pulseRadius * z;
      c.strokeStyle = `rgba(79,209,197,${0.25 + 0.5 * o.settle})`;
      c.lineWidth = 2 * z;
      c.setLineDash([8 * z, 6 * z]);
      c.beginPath(); c.arc(hsx, hsy, R, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      c.strokeStyle = `rgba(230,255,252,${0.4 + 0.5 * o.settle})`;
      c.lineWidth = 3 * z;
      c.beginPath(); c.arc(hsx, hsy, R * (1 - o.settle * 0.85), 0, Math.PI * 2); c.stroke();
    }
    // Per-target tethers (line hits during flight/settle; pulled targets during reel-in).
    const anchorX = o.phase === 3 ? psx : hsx;
    const anchorY = o.phase === 3 ? psy : hsy;
    for (const t of o.targets) {
      const [tx, ty] = this.worldToScreen(t.x, t.y);
      chain(anchorX, anchorY, tx, ty, o.phase === 3 ? 1 : 0.7, 0);
      c.strokeStyle = 'rgba(79,209,197,0.85)';
      c.lineWidth = 2 * z;
      c.beginPath(); c.arc(tx, ty, 10 * z, 0, Math.PI * 2); c.stroke();
    }
    if (o.pulse > 0) {
      const p = 1 - o.pulse;
      const R = o.pulseRadius * z * (0.3 + 0.7 * p);
      const g = c.createRadialGradient(hsx, hsy, R * 0.6, hsx, hsy, R);
      g.addColorStop(0, 'rgba(79,209,197,0)');
      g.addColorStop(1, `rgba(180,255,245,${0.45 * o.pulse})`);
      c.fillStyle = g;
      c.beginPath(); c.arc(hsx, hsy, R, 0, Math.PI * 2); c.fill();
      c.strokeStyle = `rgba(230,255,252,${o.pulse})`;
      c.lineWidth = 4 * z;
      c.beginPath(); c.arc(hsx, hsy, R, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  }

  /** Laser Prospo bolt — thin bright red-white energy lance, fades over its short life (world-space). */
  drawLaserBolt(x1: number, y1: number, x2: number, y2: number, t: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx1, sy1] = this.worldToScreen(x1, y1);
    const [sx2, sy2] = this.worldToScreen(x2, y2);
    const a = Math.max(0, Math.min(1, t));
    c.save();
    // Outer glow
    c.globalAlpha = 0.4 * a;
    c.strokeStyle = '#8b0000';
    c.lineWidth = 5 * z;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(sx1, sy1); c.lineTo(sx2, sy2); c.stroke();
    // Mid red
    c.globalAlpha = 0.8 * a;
    c.strokeStyle = '#ff2200';
    c.lineWidth = 2.5 * z;
    c.beginPath(); c.moveTo(sx1, sy1); c.lineTo(sx2, sy2); c.stroke();
    // Hot white core
    c.globalAlpha = a;
    c.strokeStyle = '#ffe6d6';
    c.lineWidth = 1 * z;
    c.beginPath(); c.moveTo(sx1, sy1); c.lineTo(sx2, sy2); c.stroke();
    // Impact spark
    c.globalAlpha = a;
    c.fillStyle = '#ffd0b0';
    c.beginPath(); c.arc(sx2, sy2, 3 * z, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** TEMPEST arc-lightning bolt — jagged multi-segment discharge (world-space).
   *  thunder = a heavier vertical strike in brighter white-blue. */
  drawArcBolt(x1: number, y1: number, x2: number, y2: number, t: number, thunder: boolean) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx1, sy1] = this.worldToScreen(x1, y1);
    const [sx2, sy2] = this.worldToScreen(x2, y2);
    const a = Math.max(0, Math.min(1, t));
    // Build a jagged path from start to end with lateral jitter.
    const dx = sx2 - sx1, dy = sy2 - sy1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const segs = Math.max(3, Math.min(14, Math.round(len / (thunder ? 26 : 18))));
    const jitter = (thunder ? 16 : 9) * z;
    const pts: [number, number][] = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const off = i === 0 || i === segs ? 0 : (Math.random() * 2 - 1) * jitter;
      pts.push([sx1 + dx * f + nx * off, sy1 + dy * f + ny * off]);
    }
    const stroke = (col: string, w: number, alpha: number) => {
      c.globalAlpha = alpha * a;
      c.strokeStyle = col;
      c.lineWidth = w * z;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.stroke();
    };
    c.save();
    stroke(thunder ? '#0a4a7a' : '#0b3a5a', thunder ? 11 : 6, 0.35); // outer glow
    stroke('#3AC8FF', thunder ? 5 : 2.6, 0.85);                       // mid arc
    stroke('#e8fbff', thunder ? 2.2 : 1, 1);                          // hot core
    // Impact flash at the terminus
    c.globalAlpha = a;
    c.fillStyle = '#dff6ff';
    c.beginPath(); c.arc(sx2, sy2, (thunder ? 6 : 3.2) * z, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** Tandem-turret targeting reticle — red lock ring that fills as the turret acquires (world-space). */
  drawTurretReticle(player: Player, turret: { targetId: number | null; lockTimer: number; cooldown: number; angle: number; hasFired: boolean }, lockTime: number) {
    if (turret.targetId == null) return;
    const c = this.ctx;
    const z = this.zoom;
    const [px, py] = this.worldToScreen(player.x, player.y);
    const reach = 46 * z;
    const tx = px + Math.cos(turret.angle) * reach;
    const ty = py + Math.sin(turret.angle) * reach;
    const frac = Math.max(0, Math.min(1, lockTime > 0 ? turret.lockTimer / lockTime : 1));
    const locked = frac >= 1;
    c.save();
    // Aim laser
    c.globalAlpha = 0.35 + 0.25 * frac;
    c.strokeStyle = locked ? '#ff2200' : '#8b0000';
    c.lineWidth = 1.2 * z;
    c.setLineDash([4 * z, 5 * z]);
    c.beginPath(); c.moveTo(px, py); c.lineTo(tx, ty); c.stroke();
    c.setLineDash([]);
    // Lock ring at reticle tip
    const rr = 8 * z;
    c.globalAlpha = 0.3;
    c.strokeStyle = '#8b0000';
    c.lineWidth = 1.5 * z;
    c.beginPath(); c.arc(tx, ty, rr, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 0.9;
    c.strokeStyle = locked ? '#ff2200' : '#ff6a3a';
    c.lineWidth = 2 * z;
    c.beginPath(); c.arc(tx, ty, rr, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); c.stroke();
    if (locked) {
      c.globalAlpha = 0.9;
      c.fillStyle = '#ff2200';
      c.beginPath(); c.arc(tx, ty, 2 * z, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  /** UNSTABLE CORE hull-pulse — expanding red shockwave ring (world-space). progress 0->1. */
  drawUnstableCorePulse(x: number, y: number, progress: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const p = Math.max(0, Math.min(1, progress));
    const r = 165 * p * z;
    c.save();
    c.globalAlpha = (1 - p) * 0.7;
    c.strokeStyle = '#ff2200';
    c.lineWidth = 5 * z * (1 - p * 0.6);
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.stroke();
    // Inner hot ring
    c.globalAlpha = (1 - p) * 0.5;
    c.strokeStyle = '#ffb090';
    c.lineWidth = 2 * z;
    c.beginPath(); c.arc(sx, sy, r * 0.8, 0, Math.PI * 2); c.stroke();
    c.restore();
  }

  /** Persistent HUD tag for the rolled mega-buff (screen-space, top-right below score). */
  drawMegaBuffTag(mb: MegaBuff) {
    const c = this.ctx;
    const t = UI_THEME;
    const cw = this.canvas.width;
    const x = cw - 20;
    const y = 66;
    c.save();
    c.textAlign = 'right';
    c.font = `bold 8px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillText('RIG BUFF', x, y - 12);
    c.font = `bold 13px ${t.fontFamily}`;
    c.shadowColor = mb.color;
    c.shadowBlur = 8;
    c.fillStyle = mb.color;
    c.fillText(mb.name, x, y);
    c.shadowBlur = 0;
    c.font = `8px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillText(mb.effect, x, y + 12);
    c.restore();
  }

  /** On-deploy reveal card for the rolled mega-buff (screen-space, center). t fades 1->0. */
  drawMegaBuffReveal(mb: MegaBuff, t: number) {
    const c = this.ctx;
    const th = UI_THEME;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const a = Math.max(0, Math.min(1, t));
    // Ease: pop in fast, hold, fade out
    const alpha = a > 0.85 ? (1 - a) / 0.15 : a < 0.25 ? a / 0.25 : 1;
    const scale = 0.9 + 0.1 * (a > 0.85 ? (1 - a) / 0.15 : 1);
    const cx = cw / 2;
    const cy = ch * 0.38;
    c.save();
    c.globalAlpha = alpha;
    c.translate(cx, cy);
    c.scale(scale, scale);
    // Backing plate
    const w = 340, h = 96;
    c.fillStyle = 'rgba(8,8,8,0.82)';
    c.fillRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = mb.color;
    c.lineWidth = 2;
    c.shadowColor = mb.color;
    c.shadowBlur = 16;
    c.strokeRect(-w / 2, -h / 2, w, h);
    c.shadowBlur = 0;
    // Eyebrow
    c.textAlign = 'center';
    c.font = `bold 10px ${th.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillText('CORE ROLL', 0, -h / 2 + 22);
    // Name
    c.font = `bold 28px ${th.fontFamily}`;
    c.shadowColor = mb.color;
    c.shadowBlur = 12;
    c.fillStyle = mb.color;
    c.fillText(mb.name, 0, 6);
    c.shadowBlur = 0;
    // Effect
    c.font = `bold 12px ${th.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.8)';
    c.fillText(mb.effect, 0, h / 2 - 16);
    c.restore();
  }

  // ========================
  // HUD
  // ========================

  drawHUD(player: Player, gameTime: number, waveNumber: number, waveName: string, muted: boolean = false, skirmishZone?: { name: string; subtitle: string } | null, skirmishThreat?: { score: number; level: number; maxThreshold: number } | null, skirmishCouncils?: { total: number; cleared: number; active: number } | null, scanInfo?: { cooldown: number; maxCooldown: number } | null, equippedGadget?: GadgetType, rigAbility?: { label: string; cooldown: number; maxCooldown: number; accent: string; meter?: number } | null, packHunter: boolean = false, hudRigId: string = '', hasBulwark: boolean = false, hasOverdrive: boolean = true, weaponInfo?: HudWeaponInfo) {
    // PackHunter remaps Overdrive to [C] and has no main cannon; Q fires the Holo Swarm.
    const odKey = packHunter ? '[C]' : '[Q]';
    const c = this.ctx;
    const t = UI_THEME;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    c.save();

    // === READABILITY SCALE ===
    // Base HUD text was 8-12px which is unreadable on large + high-DPI screens.
    // HS scales every glyph/size/offset up. Clamped so it never shrinks below 1.3x
    // and grows to 1.5x-derived on big canvases. fpx() rounds scaled pixel values.
    const HS = 1.3 * Math.max(1, Math.min(1.5, cw / 1280));
    const fpx = (px: number) => Math.round(px * HS);
    const FF = t.fontFamily;

    // === HP BAR — REMOVED ===
    // Health is now conveyed purely by screen VFX (claw marks + screen tear +
    // border blur), never a HUD bar. Geometry consts are kept only as the
    // left-column text anchor for the wave/zone/status stack below.
    const hpBarX = 20;
    const hpBarY = 20;
    const hpBarW = fpx(200);
    const hpBarH = fpx(15);
    void hpBarW; void hpBarH; void odKey;

    // Running vertical cursor for the left-column stack.
    let infoY = hpBarY;

    // === OVERDRIVE COOLDOWN BAR — REMOVED ===
    // Ability / overdrive readiness is now shown by the pulsing on-tank aura
    // (drawReadyAura), not a HUD bar.

    // === WAVE / ZONE INDICATOR ===
    const line = fpx(15);
    c.font = `bold ${fpx(11)}px ${FF}`;
    c.fillStyle = 'rgba(220,38,38,0.8)';
    c.textAlign = 'left';
    if (skirmishZone) {
      c.fillText(`SKIRMISH — ${skirmishZone.name}`, hpBarX, infoY);
      infoY += line;
      // Threat tier is intentionally hidden.
      // Council tracker
      if (skirmishCouncils && skirmishCouncils.total > 0) {
        c.font = `bold ${fpx(10)}px ${FF}`;
        const remaining = skirmishCouncils.total - skirmishCouncils.cleared;
        if (skirmishCouncils.active > 0) {
          c.fillStyle = '#FF4500';
          c.fillText('COUNCIL ENGAGED', hpBarX, infoY);
        } else if (remaining <= 0) {
          c.fillStyle = '#FFD700';
          c.fillText('ALL COUNCILS SHATTERED', hpBarX, infoY);
        }
        infoY += line;
      }
      // Scan cooldown
      if (scanInfo) {
        const ready = scanInfo.cooldown <= 0;
        c.font = `bold ${fpx(10)}px ${FF}`;
        c.fillStyle = ready ? '#2DD4BF' : '#1A6E5F';
        c.fillText(ready ? '[R] SCAN READY' : `[R] SCAN ${Math.ceil(scanInfo.cooldown)}s`, hpBarX, infoY);
        infoY += line;
      }
    } else {
      c.fillText(`WAVE ${waveNumber}  ${waveName}`, hpBarX, infoY);
      infoY += line;
      // Threat escalation readout is intentionally hidden.
    }

    // === STATUS PILLS — simple text, no boxes ===
    // NOTE: the duplicate OVERDRIVE readout that used to live here has been removed;
    // overdrive state is already shown by the bar above (for rigs that have it).
    c.font = `bold ${fpx(10)}px ${FF}`;
    if (player.isStaggered) {
      c.fillStyle = '#FF3300';
      c.fillText('STAGGERED', hpBarX, infoY);
      infoY += line;
    }
    if (player.isAggArmorActive) {
      c.fillStyle = '#38BDF8';
      c.fillText(`ARMOR ${player.aggArmorTimer.toFixed(1)}s`, hpBarX, infoY);
      infoY += line;
    }

    // === TIME (top-center) ===
    c.font = `${fpx(12)}px ${FF}`;
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.textAlign = 'center';
    const mins = Math.floor(gameTime / 60);
    const secs = Math.floor(gameTime % 60);
    c.fillText(`${mins}:${secs.toString().padStart(2, '0')}`, cw / 2, fpx(24));

    // Mute
    if (muted) {
      c.font = `bold ${fpx(10)}px ${FF}`;
      c.fillStyle = 'rgba(239,68,68,0.85)';
      c.fillText('MUTED [M]', cw / 2, fpx(40));
    }

    // === WEAPONS (bottom-left) — simple text readout ===
    const weaponY = ch - fpx(88);
    c.textAlign = 'left';

    if (weaponInfo && weaponInfo.showPowerRow) {
      // Weapon name + shell ammo now live in the reticle island (SSOT). The old
      // duplicate MALICE / HELLSTORM corner lines, their [LMB] hints and sublines
      // were fluff and have been removed. Only the ordnance loadout row remains
      // here (the island does not carry it), tightened to a single clean row.
      const pw = WEAPON_VISUALS[player.equippedPowerWeapon] ?? WEAPON_VISUALS['MICRO_WARHEAD'];
      const loaded = player.powerAmmo > 0;
      const ordColor = pw?.uiColor ?? '#FF4530';
      const ordY = weaponY + fpx(10);
      c.font = `${fpx(18)}px ${FF}`;
      c.fillStyle = loaded ? ordColor : 'rgba(255,255,255,0.35)';
      c.fillText(`${pw?.uiIcon ?? ''}`, 20, ordY);
      c.font = `bold ${fpx(12)}px ${FF}`;
      c.fillStyle = loaded ? ordColor : 'rgba(255,255,255,0.4)';
      c.fillText(`${pw?.name ?? 'ORDNANCE'}`, 44, ordY - 2);
      const pipX = 44, pipY = ordY + fpx(6), pipW = fpx(12), pipH = fpx(5), pipGap = fpx(3);
      if (loaded) {
        const cap = GAME_CONSTANTS.POWER_HARD_CAP;
        for (let i = 0; i < cap; i++) {
          const x = pipX + i * (pipW + pipGap);
          c.fillStyle = i < player.powerAmmo ? ordColor : 'rgba(255,255,255,0.12)';
          c.fillRect(x, pipY, pipW, pipH);
        }
      } else {
        const barW = fpx(78);
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fillRect(pipX, pipY, barW, pipH);
        c.fillStyle = ordColor;
        c.fillRect(pipX, pipY, barW * Math.min(1, Math.max(0, player.powerCharge)), pipH);
        c.font = `${fpx(9)}px ${FF}`;
        c.fillStyle = 'rgba(255,255,255,0.4)';
        c.fillText(`${Math.floor(player.powerCharge * 100)}%`, pipX + barW + 6, pipY + pipH);
      }
    }

    // === BLOODLUST ===
    if (player.bloodlustActive) {
      c.textAlign = 'center';
      c.font = `bold ${fpx(16)}px ${FF}`;
      c.fillStyle = '#FF0000';
      c.globalAlpha = 0.6 + Math.sin(this.time * 8) * 0.4;
      c.fillText('BLOODLUST', cw / 2, fpx(86));
      c.globalAlpha = 1;
      const blRatio = player.bloodlustTimer / GAME_CONSTANTS.BLOODLUST_DURATION;
      c.fillStyle = 'rgba(255,0,0,0.3)';
      c.fillRect(cw / 2 - fpx(40), fpx(91), fpx(80), 3);
      c.fillStyle = '#FF0000';
      c.fillRect(cw / 2 - fpx(40), fpx(91), fpx(80) * blRatio, 3);
    }

    // === DRIFT / BULWARK gadget state (bottom-right) ===
    // Dash recharge + "DASH" control prompt relocated into the reticle island; the
    // corner now only carries stateful gadget readouts.
    c.textAlign = 'right';
    c.font = `${fpx(11)}px ${FF}`;
    // Gadget hint. DRIFT is opt-in; the BULWARK charge cell only shows for the
    // BULWARK rig — other rigs get NO hardcoded BULWARK label.
    if (equippedGadget === GadgetType.DRIFT) {
      if (player.isDrifting) {
        c.fillStyle = 'rgba(127,209,255,0.9)';
        const chargeBar = player.driftBoostCharge / GAME_CONSTANTS.DRIFT_BOOST_MAX;
        c.fillText(`DRIFTING [${'█'.repeat(Math.round(chargeBar * 5))}${'░'.repeat(5 - Math.round(chargeBar * 5))}]`, cw - 20, ch - fpx(36));
      } else {
        c.fillStyle = 'rgba(255,255,255,0.25)';
        c.fillText('DRIFT CORE [SHIFT]', cw - 20, ch - fpx(36));
      }
    } else if (hasBulwark) {
      const cellPct = Math.max(0, Math.min(1, player.bulwarkCharge));
      const filled = Math.round(cellPct * 5);
      if (player.bulwarkActive) {
        c.fillStyle = 'rgba(57,255,138,0.95)';
        c.fillText(`◈ BRACED [${'█'.repeat(filled)}${'░'.repeat(5 - filled)}]`, cw - 20, ch - fpx(36));
      } else {
        c.fillStyle = cellPct >= 1 ? 'rgba(57,255,138,0.7)' : 'rgba(255,255,255,0.3)';
        c.fillText(`BULWARK [${'█'.repeat(filled)}${'░'.repeat(5 - filled)}] SHIFT`, cw - 20, ch - fpx(36));
      }
    }

    // Rig-signature ability readout — REMOVED. Q/ability readiness is now shown
    // by the pulsing on-tank aura (drawReadyAura) instead of a HUD cell pill.
    void rigAbility;

    // Bottom-centre shell row retired — shell/ammo count now lives in the reticle
    // island (bottom-left of the crosshair) to kill the duplicate ammo readout.

    c.restore();
  }

  /** YELLOW RIG — tactical EMP grenade in flight: a tumbling amber shell wrapped
   *  in a crackling electric-blue field. */
  drawGrenade(x: number, y: number, spin: number) {
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    // Electric-blue halo
    c.globalAlpha = 0.5;
    c.fillStyle = '#7FE7FF';
    c.beginPath();
    c.arc(0, 0, 11, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    // Amber shell body
    c.rotate(spin);
    c.fillStyle = '#FFD23F';
    c.strokeStyle = '#7a5a00';
    c.lineWidth = 1.5;
    c.beginPath();
    c.rect(-6, -6, 12, 12);
    c.fill();
    c.stroke();
    // Cross arc detail
    c.strokeStyle = '#BFF4FF';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-6, 0); c.lineTo(6, 0);
    c.moveTo(0, -6); c.lineTo(0, 6);
    c.stroke();
    c.restore();
  }

  /** YELLOW RIG — EMP burst shockwave: an expanding electric ring with a soft
   *  inner flash. `progress` 0→1 over the burst life; `radius` is the final reach. */
  drawGrenadeBurst(x: number, y: number, progress: number, radius: number) {
    const c = this.ctx;
    const p = Math.max(0, Math.min(1, progress));
    const r = radius * (0.25 + 0.75 * p);
    const alpha = (1 - p) * 0.8;
    c.save();
    c.translate(x, y);
    // Inner flash
    c.globalAlpha = alpha * 0.5;
    c.fillStyle = '#BFF4FF';
    c.beginPath();
    c.arc(0, 0, r * 0.5, 0, Math.PI * 2);
    c.fill();
    // Expanding shock ring
    c.globalAlpha = alpha;
    c.strokeStyle = '#7FE7FF';
    c.lineWidth = 4 * (1 - p) + 1;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
    // A second, thinner amber ring for the rig identity
    c.globalAlpha = alpha * 0.7;
    c.strokeStyle = '#FFD23F';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    c.stroke();
    // Radial electric spokes
    c.globalAlpha = alpha * 0.6;
    c.strokeStyle = '#FFFFFF';
    c.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + p * 1.5;
      c.beginPath();
      c.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      c.stroke();
    }
    c.restore();
  }

  // =====================================================
  // THE BASTION — stronghold boss renderer (octagonal fortress)
  // =====================================================
  private drawBossExecutionAura(sx: number, sy: number, radius: number) {
    const c = this.ctx;
    const pulse = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(this.time * 8));
    const auraR = radius * 1.72;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const glow = c.createRadialGradient(sx, sy, radius * 0.55, sx, sy, auraR);
    glow.addColorStop(0, `rgba(255,24,52,${0.08 * pulse})`);
    glow.addColorStop(0.68, `rgba(255,24,52,${0.20 * pulse})`);
    glow.addColorStop(1, 'rgba(255,24,52,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(sx, sy, auraR, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = `rgba(255,45,66,${0.72 + 0.25 * pulse})`;
    c.lineWidth = 3;
    c.shadowColor = '#FF183C';
    c.shadowBlur = 20 + 10 * pulse;
    c.setLineDash([10, 5]);
    c.beginPath();
    c.arc(sx, sy, radius + 9 + 3 * pulse, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    c.shadowBlur = 0;
    c.font = 'bold 11px monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(70,0,10,0.95)';
    c.strokeText('EXECUTABLE', sx, sy - radius - 21);
    c.fillStyle = `rgba(255,235,238,${0.82 + 0.18 * pulse})`;
    c.fillText('EXECUTABLE', sx, sy - radius - 21);
    c.restore();
  }

  drawBastion(e: Enemy) {
    const c = this.ctx;
    const b = e.bastion;
    if (!b) return;
    const [sx, sy] = this.worldToScreen(e.x, e.y);
    const R = e.radius;
    const t = this.time;

    // Phase-driven palette
    let plate = '#5a5f66', plateDark = '#34383d', trim = '#7a828c', glow = '#ff8a3c';
    if (b.phase === BastionPhase.ASSAULT) { plate = '#6b5340'; plateDark = '#3a2c20'; trim = '#c47a3a'; glow = '#ff7a2a'; }
    else if (b.phase === BastionPhase.MELTDOWN) { plate = '#6e3230'; plateDark = '#3a1818'; trim = '#ff5a3c'; glow = '#ff3020'; }

    c.save();
    c.translate(sx, sy);

    // Ground shadow
    c.save();
    c.globalAlpha = 0.45;
    c.fillStyle = '#000';
    c.beginPath();
    c.ellipse(0, R * 0.28, R * 1.06, R * 0.62, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Air-aura windup: pressure rings expand from the hull with a cold-white edge.
    if (b.airAuraTelegraph > 0) {
      const progress = 1 - Math.max(0, Math.min(1,
        b.airAuraTelegraph / GAME_CONSTANTS.BASTION_AIR_AURA_TELEGRAPH));
      const pulse = 0.55 + 0.45 * Math.sin(t * 25);
      const ringR = R + 12 + progress * (GAME_CONSTANTS.BASTION_AIR_AURA_RADIUS - R - 12);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.35 + 0.55 * pulse;
      c.strokeStyle = '#d8fbff';
      c.shadowColor = '#8cecff';
      c.shadowBlur = 16;
      c.lineWidth = 2.5 + progress * 1.5;
      c.beginPath();
      c.arc(0, 0, ringR, 0, Math.PI * 2);
      c.stroke();
      c.shadowBlur = 0;
      c.globalAlpha *= 0.75;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t * 0.8;
        c.beginPath();
        c.moveTo(Math.cos(a) * R * 0.82, Math.sin(a) * R * 0.82);
        c.lineTo(Math.cos(a) * ringR, Math.sin(a) * ringR);
        c.stroke();
      }
      c.restore();
    }

    // Active pressure field: a brief icy shock ring that sweeps around the fortress.
    if (b.airAuraActive > 0) {
      const life = Math.max(0, Math.min(1,
        b.airAuraActive / GAME_CONSTANTS.BASTION_AIR_AURA_DURATION));
      const pulse = 0.65 + 0.35 * Math.sin(t * 30);
      const auraR = GAME_CONSTANTS.BASTION_AIR_AURA_RADIUS;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.45 + 0.45 * life;
      const field = c.createRadialGradient(0, 0, R * 0.82, 0, 0, auraR);
      field.addColorStop(0, 'rgba(210,250,255,0)');
      field.addColorStop(0.78, `rgba(145,230,255,${0.13 * pulse})`);
      field.addColorStop(1, 'rgba(145,230,255,0)');
      c.fillStyle = field;
      c.beginPath();
      c.arc(0, 0, auraR, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = `rgba(225,252,255,${0.58 + pulse * 0.35})`;
      c.lineWidth = 3;
      c.shadowColor = '#8cecff';
      c.shadowBlur = 18;
      c.beginPath();
      c.arc(0, 0, auraR - 3 * (1 - life), 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Ram telegraph — a growing directional arrow/beam while winding up
    if (b.ramWindup > 0) {
      const wr = 1 - Math.max(0, Math.min(1, b.ramWindup / 1.0));
      const ang = Math.atan2(b.ramDirY, b.ramDirX);
      c.save();
      c.rotate(ang);
      const flick = 0.5 + 0.5 * Math.sin(t * 30);
      c.globalAlpha = 0.35 + 0.45 * flick;
      c.fillStyle = '#ff3b30';
      c.beginPath();
      c.moveTo(R * 0.9, -R * 0.5);
      c.lineTo(R * 0.9 + R * 2.4 * wr, 0);
      c.lineTo(R * 0.9, R * 0.5);
      c.closePath();
      c.fill();
      c.restore();
    }

    // Rotate whole fortress slowly
    c.rotate(b.bodyAngle || 0);

    // Octagon plate helper
    const octPath = (rad: number) => {
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
    };

    // Outer hull
    const grd = c.createRadialGradient(0, -R * 0.2, R * 0.2, 0, 0, R);
    grd.addColorStop(0, plate);
    grd.addColorStop(1, plateDark);
    c.fillStyle = grd;
    c.strokeStyle = '#1c1f22';
    c.lineWidth = 4;
    octPath(R);
    c.fill();
    c.stroke();

    // Armour segment lines (8 spokes)
    c.strokeStyle = 'rgba(0,0,0,0.35)';
    c.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      c.beginPath();
      c.moveTo(Math.cos(a) * R * 0.42, Math.sin(a) * R * 0.42);
      c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
      c.stroke();
    }

    // Track/back weakpoints — dark tread bands on the rear octagon faces
    c.fillStyle = b.exposed ? '#ffcf3c' : '#22262b';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      // only rear-facing plates (relative to body) get tread hint
      const px = Math.cos(a) * R * 0.82, py = Math.sin(a) * R * 0.82;
      c.save();
      c.translate(px, py);
      c.rotate(a);
      c.globalAlpha = b.exposed ? (0.5 + 0.4 * Math.sin(t * 12)) : 0.8;
      c.fillRect(-R * 0.16, -R * 0.06, R * 0.32, R * 0.12);
      c.restore();
    }
    c.globalAlpha = 1;

    // Inner ring
    c.fillStyle = plateDark;
    c.strokeStyle = trim;
    c.lineWidth = 3;
    octPath(R * 0.52);
    c.fill();
    c.stroke();

    // CORE weakpoint — glowing reactor, hottest in MELTDOWN & when exposed
    const coreBase = 0.35 + 0.4 * (b.coreGlow || 0);
    const corePulse = coreBase + 0.25 * (0.5 + 0.5 * Math.sin(t * (b.phase === BastionPhase.MELTDOWN ? 9 : 4)));
    const coreR = R * 0.3;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const cg = c.createRadialGradient(0, 0, coreR * 0.1, 0, 0, coreR * 1.8);
    cg.addColorStop(0, `rgba(255,240,200,${corePulse})`);
    cg.addColorStop(0.4, `rgba(255,140,60,${corePulse * 0.7})`);
    cg.addColorStop(1, 'rgba(255,60,20,0)');
    c.fillStyle = cg;
    c.beginPath();
    c.arc(0, 0, coreR * 1.8, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.fillStyle = glow;
    c.beginPath();
    c.arc(0, 0, coreR * (0.7 + 0.1 * Math.sin(t * 6)), 0, Math.PI * 2);
    c.fill();

    // Main cannon barrel — points toward locked aoe / forward
    let caim = b.bodyAngle || 0;
    if (b.cannonCharge > 0) caim = Math.atan2(b.aoeY - e.y, b.aoeX - e.x) - (b.bodyAngle || 0);
    c.save();
    c.rotate(caim);
    c.fillStyle = '#2a2d31';
    c.strokeStyle = '#15181b';
    c.lineWidth = 2;
    c.fillRect(0, -R * 0.14, R * 1.05, R * 0.28);
    c.strokeRect(0, -R * 0.14, R * 1.05, R * 0.28);
    // muzzle charge glow
    if (b.cannonCharge > 0 && b.cannonChargeMax > 0) {
      const chg = 1 - Math.max(0, Math.min(1, b.cannonCharge / b.cannonChargeMax));
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(255,${120 - chg * 80},40,${0.4 + 0.5 * chg})`;
      c.beginPath();
      c.arc(R * 1.05, 0, R * 0.12 + R * 0.14 * chg, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.restore();

    c.restore(); // end body rotation

    // Roar flash on phase transition — full white overlay burst
    if (b.roarFlash > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.max(0, Math.min(1, b.roarFlash)) * 0.8;
      const fg = c.createRadialGradient(0, 0, 0, 0, 0, R * 2.4);
      fg.addColorStop(0, 'rgba(255,255,255,0.9)');
      fg.addColorStop(1, 'rgba(255,200,120,0)');
      c.fillStyle = fg;
      c.beginPath();
      c.arc(0, 0, R * 2.4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    c.restore(); // end translate
  }

  // =====================================================
  // MOLOCH — THE FOURFOLD MAW (SC-6 expansion apex boss)
  // A colossal furnace-idol: heavy heptagonal iron hull, four glowing maw-slits
  // around a central furnace core. The palette shifts with the four HP phases
  // (PYRE orange / WAR crimson / STORM ice / EMBER deep-ember) and the core
  // brightens with m.coreGlow. Ram windups paint a directional telegraph beam;
  // phase steps flash a roar burst.
  // =====================================================
  drawMoloch(e: Enemy) {
    const c = this.ctx;
    const m = e.moloch;
    if (!m) return;
    const [sx, sy] = this.worldToScreen(e.x, e.y);
    const R = e.radius;
    const t = this.time;

    // Phase-driven palette (hull, dark, trim, core-glow).
    let plate = '#3a2418', plateDark = '#1a0f08', trim = '#ff8a3c', core = '#ffb347';
    if (m.phase === 2) { plate = '#3a1620'; plateDark = '#1a0810'; trim = '#ff4b6a'; core = '#ff5a70'; }
    else if (m.phase === 3) { plate = '#182838'; plateDark = '#0a1420'; trim = '#7ec8ff'; core = '#b9e6ff'; }
    else if (m.phase === 4) { plate = '#3a2010'; plateDark = '#160a04'; trim = '#ff7a2a'; core = '#ffd07a'; }

    const glow = 0.35 + 0.65 * Math.max(0, Math.min(1, m.coreGlow));
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);

    c.save();
    c.translate(sx, sy);

    // Ground shadow.
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = '#000';
    c.beginPath();
    c.ellipse(0, R * 0.3, R * 1.08, R * 0.6, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Ram telegraph — directional molten beam during WAR windup.
    if (m.telegraph > 0) {
      const wr = 1 - Math.max(0, Math.min(1, m.telegraph / Math.max(0.001, GAME_CONSTANTS.MOLOCH_P2_RAM_WINDUP)));
      const flick = 0.5 + 0.5 * Math.sin(t * 28);
      c.save();
      c.rotate(m.telegraphAngle);
      c.globalAlpha = 0.3 + 0.5 * flick;
      const bg = c.createLinearGradient(R * 0.8, 0, R * 0.8 + R * 3.0 * wr, 0);
      bg.addColorStop(0, 'rgba(255,120,40,0.85)');
      bg.addColorStop(1, 'rgba(255,60,20,0)');
      c.fillStyle = bg;
      c.beginPath();
      c.moveTo(R * 0.8, -R * 0.55);
      c.lineTo(R * 0.8 + R * 3.0 * wr, 0);
      c.lineTo(R * 0.8, R * 0.55);
      c.closePath();
      c.fill();
      c.restore();
    }

    // Outer ambient furnace aura (breathing halo).
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.18 * glow;
    const aura = c.createRadialGradient(0, 0, R * 0.4, 0, 0, R * 1.7);
    aura.addColorStop(0, trim);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aura;
    c.beginPath();
    c.arc(0, 0, R * 1.7, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Rotate the whole idol slowly.
    c.rotate(m.bodyAngle || 0);

    // Heptagon plate helper.
    const N = 7;
    const heptPath = (rad: number, rot: number) => {
      c.beginPath();
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 + rot;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
    };

    // Outer iron hull.
    const hull = c.createRadialGradient(0, -R * 0.25, R * 0.2, 0, 0, R);
    hull.addColorStop(0, plate);
    hull.addColorStop(1, plateDark);
    c.fillStyle = hull;
    c.strokeStyle = '#0c0704';
    c.lineWidth = 5;
    heptPath(R, -Math.PI / 2);
    c.fill();
    c.stroke();

    // Molten seams glowing between the plates (7 spokes).
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = trim;
    c.globalAlpha = 0.35 + 0.4 * glow * pulse;
    c.lineWidth = 2.5;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 - Math.PI / 2 + Math.PI / N;
      c.beginPath();
      c.moveTo(Math.cos(a) * R * 0.34, Math.sin(a) * R * 0.34);
      c.lineTo(Math.cos(a) * R * 0.98, Math.sin(a) * R * 0.98);
      c.stroke();
    }
    c.restore();

    // Inner ring plate.
    c.fillStyle = plateDark;
    c.strokeStyle = trim;
    c.lineWidth = 3;
    heptPath(R * 0.6, -Math.PI / 2);
    c.fill();
    c.stroke();

    // Four maw-slits — the FOURFOLD faces — evenly around the core.
    for (let f = 0; f < 4; f++) {
      const a = (f / 4) * Math.PI * 2 + Math.PI / 4;
      const mx = Math.cos(a) * R * 0.62, my = Math.sin(a) * R * 0.62;
      c.save();
      c.translate(mx, my);
      c.rotate(a + Math.PI / 2);
      // Slit throat.
      c.fillStyle = '#050302';
      c.beginPath();
      c.ellipse(0, 0, R * 0.1, R * 0.24, 0, 0, Math.PI * 2);
      c.fill();
      // Glowing maw fire (scales with active phase count).
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = (f < m.phase ? 0.85 : 0.3) * (0.6 + 0.4 * pulse);
      const mg = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.22);
      mg.addColorStop(0, core);
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = mg;
      c.beginPath();
      c.ellipse(0, 0, R * 0.1, R * 0.24, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // Central furnace core.
    c.save();
    const coreR = R * 0.32 * (0.9 + 0.15 * pulse);
    const cg = c.createRadialGradient(0, 0, 0, 0, 0, coreR);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.35, core);
    cg.addColorStop(1, plateDark);
    c.globalAlpha = 0.6 + 0.4 * glow;
    c.fillStyle = cg;
    c.beginPath();
    c.arc(0, 0, coreR, 0, Math.PI * 2);
    c.fill();
    // White-hot pupil.
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = glow;
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(0, 0, coreR * 0.34 * (0.8 + 0.4 * pulse), 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.restore(); // end body rotation

    // Hit flash — brief white overlay on damage.
    if (m.hitFlash > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.max(0, Math.min(1, m.hitFlash)) * 0.6;
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(0, 0, R, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // Roar flash on phase transition — expanding orange/white burst.
    if (m.phaseTransition > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const rf = Math.max(0, Math.min(1, m.phaseTransition / Math.max(0.001, GAME_CONSTANTS.MOLOCH_TRANSITION_TIME)));
      c.globalAlpha = rf * 0.8;
      const fg = c.createRadialGradient(0, 0, 0, 0, 0, R * 2.6);
      fg.addColorStop(0, 'rgba(255,255,255,0.9)');
      fg.addColorStop(0.5, 'rgba(255,150,60,0.5)');
      fg.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = fg;
      c.beginPath();
      c.arc(0, 0, R * 2.6, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    c.restore(); // end translate
  }

  // ===================== UMBRA — apex final boss (predator-mask) =====================
  // Angular skeletal predator-mask: matte gunmetal base, thin cold-white technical
  // edge lines, dirty sulfur-yellow light bleeding through the seams (never clean
  // neon). Reads as a floating angular predator-head. The side cheek/ear plates are
  // pre-segmented so they can peel apart at head-detach (Stage 2); the central
  // vertical jaw seam is the strongest bite read (becomes the alien core later).
  drawUmbra(e: Enemy) {
    const c = this.ctx;
    const u = e.umbra;
    if (!u) return;
    this.drawUmbraTells(e);

    // Phase-conditional rendering: alien form in later phases.
    if (u.phase === 'CHASSIS_REVEAL') { this.drawUmbraReveal(e); return; }
    if (u.phase === 'BULLET_HELL' || u.phase === 'CHOMP_READY' || u.phase === 'DEFEATED') {
      this.drawUmbraAlien(e); return;
    }

    const [sx, sy] = this.worldToScreen(e.x, e.y);
    const R = e.radius;
    const t = this.time;

    const base = '#15171a';
    const baseDark = '#0b0c0e';
    const edge = '#dfe8ef';
    const seam = '#E8B23A';
    const glow = u.seamGlow || 0.15;

    // Mask silhouette path (reused for fill + hit flash)
    const maskPath = () => {
      c.beginPath();
      c.moveTo(0, -R * 0.92);            // crown
      c.lineTo(R * 0.62, -R * 0.55);     // right brow
      c.lineTo(R * 0.5, R * 0.1);        // right cheekbone
      c.lineTo(R * 0.22, R * 0.62);      // right jaw
      c.lineTo(0, R * 0.98);             // chin point
      c.lineTo(-R * 0.22, R * 0.62);
      c.lineTo(-R * 0.5, R * 0.1);
      c.lineTo(-R * 0.62, -R * 0.55);
      c.closePath();
    };

    c.save();
    c.translate(sx, sy);

    // Ground shadow
    c.save();
    c.globalAlpha = 0.5;
    c.fillStyle = '#000';
    c.beginPath();
    c.ellipse(0, R * 0.34, R * 0.98, R * 0.5, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // subtle menace sway
    c.rotate(Math.sin(t * 1.3) * 0.03);

    // ---- Cheek / ear side plates (pre-segmented — peel in Stage 2) ----
    const drawCheek = (dir: number) => {
      c.save();
      c.beginPath();
      c.moveTo(dir * R * 0.5, -R * 0.5);
      c.lineTo(dir * R * 1.02, -R * 0.2);
      c.lineTo(dir * R * 0.94, R * 0.34);
      c.lineTo(dir * R * 0.44, R * 0.16);
      c.closePath();
      c.fillStyle = baseDark;
      c.fill();
      c.strokeStyle = this.hexA(edge, 0.5);
      c.lineWidth = 1.5;
      c.stroke();
      c.strokeStyle = this.hexA(seam, 0.4 + glow * 0.5);
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(dir * R * 0.5, -R * 0.46);
      c.lineTo(dir * R * 0.46, R * 0.14);
      c.stroke();
      c.restore();
    };
    drawCheek(-1);
    drawCheek(1);

    // ---- Main mask plate ----
    maskPath();
    const g = c.createLinearGradient(0, -R, 0, R);
    g.addColorStop(0, base);
    g.addColorStop(1, baseDark);
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = this.hexA(edge, 0.85);
    c.lineWidth = 2;
    c.stroke();

    // ---- Eye glare (sulfur-yellow) ----
    c.save();
    c.globalCompositeOperation = 'lighter';
    const eyePulse = 0.6 + 0.4 * Math.sin(t * 3);
    const drawEye = (dir: number) => {
      c.save();
      c.translate(dir * R * 0.3, -R * 0.35);
      c.rotate(dir * 0.5);
      const eg = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.3);
      eg.addColorStop(0, this.hexA('#FFF3C0', 0.9 * eyePulse));
      eg.addColorStop(0.4, this.hexA(seam, 0.7 * eyePulse));
      eg.addColorStop(1, this.hexA(seam, 0));
      c.fillStyle = eg;
      c.beginPath();
      c.ellipse(0, 0, R * 0.26, R * 0.1, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };
    drawEye(-1);
    drawEye(1);
    c.restore();

    // eye slit cores
    c.fillStyle = this.hexA(seam, 0.9);
    const eyeCore = (dir: number) => {
      c.save();
      c.translate(dir * R * 0.3, -R * 0.35);
      c.rotate(dir * 0.5);
      c.beginPath();
      c.ellipse(0, 0, R * 0.16, R * 0.035, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };
    eyeCore(-1); eyeCore(1);

    // ---- Technical wireframe edge lines across the brow ----
    c.strokeStyle = this.hexA(edge, 0.35);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(-R * 0.5, -R * 0.55); c.lineTo(R * 0.5, -R * 0.55);
    c.moveTo(-R * 0.42, -R * 0.7); c.lineTo(R * 0.42, -R * 0.7);
    c.stroke();

    // ---- Central vertical JAW seam (bite read) ----
    c.save();
    c.globalCompositeOperation = 'lighter';
    const jawGlow = 0.4 + glow * 0.6 + 0.15 * Math.sin(t * 2.2);
    const jg = c.createLinearGradient(0, -R * 0.1, 0, R * 0.95);
    jg.addColorStop(0, this.hexA(seam, 0));
    jg.addColorStop(0.5, this.hexA(seam, jawGlow));
    jg.addColorStop(1, this.hexA('#FFE08A', jawGlow));
    c.strokeStyle = jg;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, -R * 0.1);
    c.lineTo(0, R * 0.95);
    c.stroke();
    c.strokeStyle = this.hexA(seam, jawGlow * 0.6);
    c.lineWidth = 1.5;
    for (let i = 1; i <= 3; i++) {
      const yy = R * (0.15 * i);
      const w = R * (0.18 - i * 0.03);
      c.beginPath();
      c.moveTo(-w, yy); c.lineTo(w, yy);
      c.stroke();
    }
    c.restore();

    // ---- Hit flash overlay ----
    if (u.hitFlash > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = Math.min(1, u.hitFlash) * 0.6;
      c.fillStyle = '#fff';
      maskPath();
      c.fill();
      c.restore();
    }

    c.restore(); // end translate
  }

  /** Shared ground/aim tells are drawn before the chassis or alien body. */
  private drawUmbraTells(e: Enemy) {
    const u = e.umbra;
    if (!u) return;
    const c = this.ctx;
    c.save();

    if (u.teleportTelegraph > 0) {
      const [tx, ty] = this.worldToScreen(u.teleportTargetX, u.teleportTargetY);
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 18);
      c.globalAlpha = Math.min(1, u.teleportTelegraph * 2) * pulse;
      c.strokeStyle = '#FF62E8';
      c.lineWidth = 3;
      c.setLineDash([9, 6]);
      c.beginPath();
      c.arc(tx, ty, Math.max(32, e.radius * 0.72), 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.moveTo(tx - 13, ty); c.lineTo(tx + 13, ty);
      c.moveTo(tx, ty - 13); c.lineTo(tx, ty + 13);
      c.stroke();
    }

    if (u.teleportFlash > 0) {
      const [sx, sy] = this.worldToScreen(e.x, e.y);
      const progress = 1 - u.teleportFlash / 0.42;
      c.globalAlpha = Math.max(0, u.teleportFlash / 0.42);
      c.strokeStyle = '#FF62E8';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(sx, sy, e.radius * 0.55 + progress * 55, 0, Math.PI * 2);
      c.stroke();
    }

    if (u.patternTelegraph > 0) {
      const alpha = Math.min(1, u.patternTelegraph * 2);
      const offsets = u.patternIndex === 0
        ? [-GAME_CONSTANTS.UMBRA_PATTERN_FAN_SPREAD / 2, 0, GAME_CONSTANTS.UMBRA_PATTERN_FAN_SPREAD / 2]
        : [-GAME_CONSTANTS.UMBRA_PATTERN_LANE_ANGLE, 0, GAME_CONSTANTS.UMBRA_PATTERN_LANE_ANGLE];
      c.globalAlpha = alpha * 0.85;
      c.strokeStyle = '#FF795F';
      c.lineWidth = 2;
      c.setLineDash([12, 8]);
      for (const offset of offsets) {
        const angle = u.patternAngle + offset;
        const [sx, sy] = this.worldToScreen(e.x, e.y);
        const [ex, ey] = this.worldToScreen(e.x + Math.cos(angle) * 1200, e.y + Math.sin(angle) * 1200);
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(ex, ey);
        c.stroke();
      }
      c.setLineDash([]);
    }

    c.restore();
  }

  // ===================== UMBRA CHASSIS REVEAL — explode flash =====================
  drawUmbraReveal(e: Enemy) {
    const c = this.ctx;
    const u = e.umbra;
    if (!u) return;
    const [sx, sy] = this.worldToScreen(e.x, e.y);
    const t = this.time;
    const progress = u.revealTimer > 0 ? 1 - (u.revealTimer / 1.6) : 1; // 0→1 over the reveal

    c.save();
    c.translate(sx, sy);

    // Expanding explosion ring
    const ringR = 40 + progress * 200;
    const ringA = Math.max(0, 1 - progress * 1.3);
    c.strokeStyle = this.hexA('#FF5533', ringA);
    c.lineWidth = 4 + (1 - progress) * 8;
    c.beginPath();
    c.arc(0, 0, ringR, 0, Math.PI * 2);
    c.stroke();

    // Inner sulfur flash
    const flashR = 30 + progress * 80;
    const flashA = Math.max(0, 0.8 - progress * 0.9);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, flashR);
    g.addColorStop(0, this.hexA('#E8B23A', flashA));
    g.addColorStop(0.5, this.hexA('#FF5533', flashA * 0.5));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(-flashR, -flashR, flashR * 2, flashR * 2);

    // Debris chunks (angular shards flying outward)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + t * 0.3;
      const d = 20 + progress * 120 + Math.sin(a * 3) * 20;
      const sz = 6 * (1 - progress * 0.7);
      c.fillStyle = this.hexA('#1a1c1f', 1 - progress);
      c.fillRect(Math.cos(a) * d - sz/2, Math.sin(a) * d - sz/2, sz, sz);
    }

    c.restore();
  }

  // ===================== UMBRA ALIEN FORM — revealed core =====================
  // Wireframe-hard exposed geometry: black silhouette, razor-white edge lines,
  // yellow reactor wounds. The central vertical jaw shape from the predator-mask
  // becomes the alien's core silhouette. NOT smooth/organic.
  drawUmbraAlien(e: Enemy) {
    const c = this.ctx;
    const u = e.umbra;
    if (!u) return;
    const [sx, sy] = this.worldToScreen(e.x, e.y);
    const R = e.radius;
    const t = this.time;

    const base = '#0d0e10';
    const edge = '#dfe8ef';
    const seam = '#E8B23A';
    const glow = u.seamGlow || 0.8;
    const vuln = u.vulnerable;

    c.save();
    c.translate(sx, sy);
    const sway = Math.sin(t * 1.2) * 0.03;
    c.rotate(e.angle + sway);

    // Ground shadow
    c.fillStyle = 'rgba(0,0,0,0.4)';
    c.beginPath();
    c.ellipse(5, 8, R * 0.8, R * 0.4, 0, 0, Math.PI * 2);
    c.fill();

    // Core alien silhouette: angular vertical jaw shape
    const alienPath = () => {
      c.beginPath();
      c.moveTo(0, -R * 0.85);              // crown
      c.lineTo(R * 0.45, -R * 0.5);        // right upper jaw
      c.lineTo(R * 0.55, -R * 0.1);        // right mid
      c.lineTo(R * 0.4, R * 0.4);          // right lower jaw
      c.lineTo(R * 0.15, R * 0.85);        // right jaw tip
      c.lineTo(0, R * 0.7);                // chin notch
      c.lineTo(-R * 0.15, R * 0.85);       // left jaw tip
      c.lineTo(-R * 0.4, R * 0.4);         // left lower jaw
      c.lineTo(-R * 0.55, -R * 0.1);       // left mid
      c.lineTo(-R * 0.45, -R * 0.5);       // left upper jaw
      c.closePath();
    };

    // Fill — dark core
    alienPath();
    c.fillStyle = base;
    c.fill();

    // Razor-white wireframe edges
    alienPath();
    c.strokeStyle = this.hexA(edge, 0.7);
    c.lineWidth = 1.5;
    c.stroke();

    // Internal wireframe cross-lines
    c.strokeStyle = this.hexA(edge, 0.3);
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-R * 0.3, -R * 0.3); c.lineTo(R * 0.3, -R * 0.3);
    c.moveTo(-R * 0.35, R * 0.1); c.lineTo(R * 0.35, R * 0.1);
    c.moveTo(0, -R * 0.85); c.lineTo(0, R * 0.7); // vertical spine
    c.stroke();

    // Reactor wounds (sulfur-yellow bleeding seams)
    const gPulse = glow * (0.7 + 0.3 * Math.sin(t * 3.5));
    c.strokeStyle = this.hexA(seam, gPulse);
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-R * 0.15, -R * 0.4); c.lineTo(R * 0.15, -R * 0.35);
    c.stroke();
    c.beginPath();
    c.moveTo(-R * 0.2, R * 0.15); c.lineTo(R * 0.2, R * 0.2);
    c.stroke();
    c.beginPath();
    c.moveTo(-R * 0.1, R * 0.45); c.lineTo(R * 0.1, R * 0.5);
    c.stroke();

    // Reactor core eye (center upper)
    const eyeGlow = glow * (0.8 + 0.2 * Math.sin(t * 5));
    c.shadowColor = seam;
    c.shadowBlur = 12;
    c.fillStyle = this.hexA(seam, eyeGlow);
    c.beginPath();
    c.ellipse(0, -R * 0.2, R * 0.12, R * 0.06, 0, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;

    // Vulnerability glow (damage window — bright pulsing outline)
    if (vuln) {
      const vPulse = 0.4 + 0.4 * Math.sin(t * 6);
      alienPath();
      c.strokeStyle = this.hexA('#7FD1FF', vPulse);
      c.lineWidth = 3;
      c.stroke();
      // Inner glow
      c.shadowColor = '#7FD1FF';
      c.shadowBlur = 15;
      alienPath();
      c.strokeStyle = this.hexA('#7FD1FF', vPulse * 0.5);
      c.lineWidth = 1;
      c.stroke();
      c.shadowBlur = 0;
    }

    // Glow progression toward CHOMP_READY (3 completed phases → full glow)
    if (u.completedDamagePhases > 0 && u.phase !== 'CHOMP_READY') {
      const glowFrac = u.completedDamagePhases / 3;
      alienPath();
      c.fillStyle = this.hexA(seam, glowFrac * 0.2 * (0.7 + 0.3 * Math.sin(t * 2)));
      c.fill();
    }

    // CHOMP_READY — jaw opens, core flares
    if (u.phase === 'CHOMP_READY') {
      const jawPulse = 0.5 + 0.5 * Math.sin(t * 3);
      // Jaw gap
      c.fillStyle = this.hexA(seam, 0.6 + 0.3 * jawPulse);
      c.beginPath();
      c.moveTo(-R * 0.12, R * 0.3);
      c.lineTo(R * 0.12, R * 0.3);
      c.lineTo(R * 0.08, R * 0.75);
      c.lineTo(-R * 0.08, R * 0.75);
      c.closePath();
      c.fill();
      // Core flare glow
      c.shadowColor = seam;
      c.shadowBlur = 25;
      c.fillStyle = this.hexA(seam, 0.4 + 0.3 * jawPulse);
      c.beginPath();
      c.arc(0, R * 0.1, R * 0.18, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
    }

    // Hit flash overlay
    if (u.hitFlash > 0) {
      alienPath();
      c.fillStyle = this.hexA('#ffffff', u.hitFlash * 0.5);
      c.fill();
    }

    c.restore();
  }

  // ===================== UMBRA HEAD — detached orbiting mask piece =====================
  // When the predator-mask head peels off the chassis, it becomes a floating
  // angular side-plate / cheek piece that orbits the chassis. Sulfur-yellow glow
  // is louder than on the chassis (vein-light goes loud, per art ref).
  drawUmbraHead(e: Enemy) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(e.x, e.y);
    const R = e.radius;
    const t = this.time;

    const base = '#1a1c1f';
    const edge = '#dfe8ef';
    const seam = '#E8B23A';

    c.save();
    c.translate(sx, sy);
    const sway = Math.sin(t * 1.8) * 0.04;
    c.rotate(e.angle + sway);

    // Shadow
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath();
    c.ellipse(4, 6, R * 0.7, R * 0.35, 0, 0, Math.PI * 2);
    c.fill();

    // Body: angular cheek/ear plate shape
    const plateShape = () => {
      c.beginPath();
      c.moveTo(-R * 0.7, -R * 0.4);
      c.lineTo(-R * 0.1, -R * 0.75);
      c.lineTo(R * 0.55, -R * 0.5);
      c.lineTo(R * 0.7, R * 0.1);
      c.lineTo(R * 0.3, R * 0.65);
      c.lineTo(-R * 0.5, R * 0.55);
      c.lineTo(-R * 0.75, R * 0.1);
      c.closePath();
    };

    // Fill
    plateShape();
    c.fillStyle = base;
    c.fill();

    // Edge lines (cold-white technical wireframe)
    plateShape();
    c.strokeStyle = this.hexA(edge, 0.55);
    c.lineWidth = 1.2;
    c.stroke();

    // Sulfur seam glow (loud on the detached head)
    const gPulse = 0.6 + 0.3 * Math.sin(t * 3);
    c.strokeStyle = this.hexA(seam, gPulse);
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-R * 0.3, -R * 0.15);
    c.lineTo(R * 0.35, -R * 0.1);
    c.stroke();
    c.beginPath();
    c.moveTo(-R * 0.2, R * 0.2);
    c.lineTo(R * 0.3, R * 0.25);
    c.stroke();

    // Eye glare (single sulfur slit)
    const eyeGlow = 0.7 + 0.25 * Math.sin(t * 4);
    c.shadowColor = seam;
    c.shadowBlur = 8;
    c.fillStyle = this.hexA(seam, eyeGlow);
    c.beginPath();
    c.ellipse(R * 0.1, -R * 0.15, R * 0.15, R * 0.05, 0, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;

    // Damage flash overlay
    const hpRatio = e.maxHp > 0 ? e.hp / e.maxHp : 1;
    if (hpRatio < 0.5) {
      const flicker = 0.15 + 0.1 * Math.sin(t * 10);
      plateShape();
      c.fillStyle = this.hexA('#ff3030', flicker);
      c.fill();
    }

    c.restore();
  }

  // ===================== UMBRA HEAD HP BAR =====================
  // Secondary bar drawn below the main boss bar when the head is detached.
  drawUmbraHeadBar(head: Enemy, buffActive: boolean) {
    const c = this.ctx;
    const w = this.canvas.width;
    const barW = Math.min(400, w * 0.3);
    const barX = (w - barW) / 2;
    const barY = 66;
    const barH = 10;
    const SEAM = '#E8B23A';

    // Label
    c.textAlign = 'center';
    c.fillStyle = SEAM;
    c.font = `700 ${Math.max(10, w * 0.009)}px "Bebas Neue", sans-serif`;
    c.fillText(buffActive ? 'HEAD — DESTROY TO CLEAR BUFFS' : 'HEAD', w / 2, barY - 2);

    // Track
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    c.fillStyle = 'rgba(40,30,0,0.5)';
    c.fillRect(barX, barY, barW, barH);

    // Fill
    const hpRatio = head.maxHp > 0 ? Math.max(0, head.hp / head.maxHp) : 0;
    c.fillStyle = SEAM;
    c.fillRect(barX, barY, barW * hpRatio, barH);

    // Border
    c.strokeStyle = SEAM;
    c.lineWidth = 1.5;
    c.strokeRect(barX, barY, barW, barH);
    c.textAlign = 'left';
  }

  /** Oil puddles laid down in MELTDOWN — slick ground hazard beneath entities. */
  drawOilPuddles(puddles: OilPuddle[]) {
    if (!puddles || puddles.length === 0) return;
    const c = this.ctx;
    c.save();
    for (const p of puddles) {
      const [sx, sy] = this.worldToScreen(p.x, p.y);
      const spread = Math.max(0, Math.min(1, p.igniteAnim));
      const fade = p.maxLife > 0 ? Math.max(0, Math.min(1, p.life / p.maxLife)) : 1;
      const r = p.radius * (0.4 + 0.6 * spread);
      if (p.ownerRig === 'SARGE') {
        const pulse = 0.76 + 0.24 * Math.sin(this.time * 12 + p.id);
        const fire = c.createRadialGradient(sx, sy, r * 0.08, sx, sy, r);
        fire.addColorStop(0, `rgba(255,231,99,${0.78 * fade * pulse})`);
        fire.addColorStop(0.42, `rgba(255,119,23,${0.58 * fade})`);
        fire.addColorStop(0.82, `rgba(191,51,10,${0.32 * fade})`);
        fire.addColorStop(1, 'rgba(120,20,0,0)');
        c.fillStyle = fire;
        c.beginPath(); c.ellipse(sx, sy, r, r * 0.62, 0, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 0.7 * fade;
        c.strokeStyle = 'rgba(255,222,92,0.9)'; c.lineWidth = 2;
        c.beginPath(); c.ellipse(sx, sy, r * 0.7, r * 0.42, 0, 0, Math.PI * 2); c.stroke();
        c.globalAlpha = 0.28 * fade;
        c.fillStyle = '#ffe26a';
      } else {
        const g = c.createRadialGradient(sx, sy, r * 0.1, sx, sy, r);
        g.addColorStop(0, `rgba(30,22,18,${0.55 * fade})`);
        g.addColorStop(0.7, `rgba(18,14,12,${0.4 * fade})`);
        g.addColorStop(1, 'rgba(10,8,8,0)');
        c.fillStyle = g;
        c.beginPath(); c.ellipse(sx, sy, r, r * 0.62, 0, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 0.18 * fade;
        c.fillStyle = '#5a4a7a';
      }
      c.beginPath();
      c.ellipse(sx - r * 0.2, sy - r * 0.12, r * 0.4, r * 0.22, 0, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
    }
    c.restore();
  }


  // =====================================================
  // BLUE RIG — "BULWARK" visuals
  // Everything procedural: no sprites, no atlases. Ionic blue, hard edges.
  // =====================================================

  /** Floor layer — ARES deployable proximity mines: red pulsing disc + arm/trigger hints. */
  drawAresMines(mines: { x: number; y: number; armTimer: number; life: number; triggered: boolean; pulse: number }[]) {
    const c = this.ctx;
    const z = this.zoom;
    for (const m of mines) {
      const [sx, sy] = this.worldToScreen(m.x, m.y);
      const armed = m.armTimer <= 0;
      const r = 13 * z;
      const pulse = (m.pulse % 1);
      c.save();
      // disc body
      const g = c.createRadialGradient(sx, sy, 1, sx, sy, r);
      g.addColorStop(0, armed ? 'rgba(255,140,150,0.9)' : 'rgba(255,180,90,0.7)');
      g.addColorStop(0.6, armed ? 'rgba(255,60,70,0.45)' : 'rgba(200,120,40,0.35)');
      g.addColorStop(1, 'rgba(120,0,10,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
      // rim
      c.strokeStyle = armed ? '#ff5060' : '#ffa030';
      c.lineWidth = 2;
      c.globalAlpha = 0.9;
      c.beginPath(); c.arc(sx, sy, r * 0.7, 0, Math.PI * 2); c.stroke();
      if (armed) {
        // blinking core once armed
        const blink = 0.4 + Math.abs(Math.sin(m.pulse * Math.PI * 3)) * 0.6;
        c.globalAlpha = blink;
        c.fillStyle = '#ffdede';
        c.beginPath(); c.arc(sx, sy, r * 0.28, 0, Math.PI * 2); c.fill();
        // expanding trigger pulse ring
        const ringR = GAME_CONSTANTS.ARES_MINE_RADIUS * z * (0.25 + 0.75 * pulse);
        c.globalAlpha = (1 - pulse) * 0.5;
        c.strokeStyle = '#ff6070';
        c.lineWidth = 2;
        c.beginPath(); c.arc(sx, sy, ringR, 0, Math.PI * 2); c.stroke();
        // trigger radius footprint
        c.globalAlpha = 0.12;
        c.setLineDash([6 * z, 8 * z]);
        c.lineWidth = 1;
        c.beginPath(); c.arc(sx, sy, GAME_CONSTANTS.ARES_MINE_RADIUS * z, 0, Math.PI * 2); c.stroke();
        c.setLineDash([]);
      } else {
        // arming sweep — arc fills as it primes
        const frac = 1 - Math.max(0, Math.min(1, m.armTimer / GAME_CONSTANTS.ARES_MINE_ARM_TIME));
        c.globalAlpha = 0.8;
        c.strokeStyle = '#ffc060';
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(sx, sy, r * 0.95, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); c.stroke();
      }
      c.restore();
    }
  }

  /** HELLFALL — telegraphed impact rings + falling meteor streaks + molten heads,
   *  plus an ambient blood-orange sky wash while a storm is active. Pure world-space. */
  drawMeteors(meteors: { x: number; y: number; fallT: number; fallDur: number; radius: number; seed: number }[]) {
    const c = this.ctx;
    const z = this.zoom;
    // Ambient sky wash — the whole arena reddens as the storm rages.
    const inten = this.hellfallIntensity;
    if (inten > 0.01) {
      c.save();
      c.globalAlpha = 0.10 * inten;
      c.fillStyle = '#7a1200';
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
      c.restore();
    }
    for (const m of meteors) {
      const [sx, sy] = this.worldToScreen(m.x, m.y);
      const prog = Math.max(0, Math.min(1, m.fallT / m.fallDur));
      const r = m.radius * z;
      c.save();
      // Ground shadow disc — grows as impact nears.
      const discR = r * (0.35 + 0.65 * prog);
      const g = c.createRadialGradient(sx, sy, 1, sx, sy, discR);
      g.addColorStop(0, `rgba(30,6,0,${0.12 + 0.35 * prog})`);
      g.addColorStop(1, 'rgba(30,6,0,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, discR, 0, Math.PI * 2); c.fill();
      // Fixed outer footprint ring — the safe/danger boundary.
      c.globalAlpha = 0.5 + 0.4 * prog;
      c.strokeStyle = '#ff5a1e';
      c.lineWidth = 2 * z;
      c.setLineDash([10 * z, 8 * z]);
      c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      // Tightening inner ring — closes in on the impact point as a countdown.
      c.globalAlpha = 0.6 + 0.4 * prog;
      c.strokeStyle = '#ffd060';
      c.lineWidth = 2.5 * z;
      c.beginPath(); c.arc(sx, sy, Math.max(2, r * (1 - prog * 0.92)), 0, Math.PI * 2); c.stroke();
      // Falling streak — bright meteor head plunging toward the mark.
      const headY = sy - (1 - prog) * 260 * z;
      const streakGrad = c.createLinearGradient(sx, headY - 90 * z, sx, headY);
      streakGrad.addColorStop(0, 'rgba(255,255,255,0)');
      streakGrad.addColorStop(0.6, `rgba(255,210,140,${0.5 * (0.4 + prog)})`);
      streakGrad.addColorStop(1, `rgba(255,120,40,${0.9})`);
      c.strokeStyle = streakGrad;
      c.lineWidth = 4 * z;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(sx, headY - 90 * z); c.lineTo(sx, headY); c.stroke();
      // Molten head — glowing rock, brighter as it nears the ground.
      const headR = (5 + 4 * prog) * z;
      const hg = c.createRadialGradient(sx, headY, 1, sx, headY, headR * 2.2);
      hg.addColorStop(0, 'rgba(255,245,210,0.95)');
      hg.addColorStop(0.5, 'rgba(255,150,50,0.8)');
      hg.addColorStop(1, 'rgba(255,80,20,0)');
      c.fillStyle = hg;
      c.beginPath(); c.arc(sx, headY, headR * 2.2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#fff4d0';
      c.beginPath(); c.arc(sx, headY, headR, 0, Math.PI * 2); c.fill();
      c.restore();
    }
  }

  /**
   * STORM CHARGE — telegraphed beneficial lightning crash (floor layer, world-space).
   * Reads like a meteor crash but crackles blue/violet: the player is meant to
   * stand inside the ring to catch the strike and overcharge. No player HUD.
   */
  drawStormCharges(charges: { x: number; y: number; fallT: number; fallDur: number; radius: number; seed: number }[]) {
    if (charges.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    for (const m of charges) {
      const [sx, sy] = this.worldToScreen(m.x, m.y);
      const prog = Math.max(0, Math.min(1, m.fallT / m.fallDur));
      const r = m.radius * z;
      c.save();
      // Ground glow disc — an inviting blue pool (this ring is SAFE to stand in).
      const discR = r * (0.4 + 0.6 * prog);
      const g = c.createRadialGradient(sx, sy, 1, sx, sy, discR);
      g.addColorStop(0, `rgba(70,150,255,${0.10 + 0.30 * prog})`);
      g.addColorStop(1, 'rgba(70,150,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, discR, 0, Math.PI * 2); c.fill();
      // Fixed outer footprint ring — the catch boundary.
      c.globalAlpha = 0.55 + 0.4 * prog;
      c.strokeStyle = '#5cc8ff';
      c.lineWidth = 2.5 * z;
      c.setLineDash([10 * z, 8 * z]);
      c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
      // Tightening inner ring — violet countdown.
      c.globalAlpha = 0.6 + 0.4 * prog;
      c.strokeStyle = '#b98cff';
      c.lineWidth = 2.5 * z;
      c.beginPath(); c.arc(sx, sy, Math.max(2, r * (1 - prog * 0.9)), 0, Math.PI * 2); c.stroke();
      // Jagged lightning bolt plunging toward the mark.
      const headY = sy - (1 - prog) * 300 * z;
      const segs = 7;
      c.globalAlpha = 0.5 + 0.5 * prog;
      c.strokeStyle = '#dff2ff';
      c.lineWidth = 3 * z;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx, headY - 120 * z);
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const yy = headY - 120 * z + t * 120 * z;
        const jitter = (Math.sin(m.seed + i * 3.1 + this.time * 40) * (1 - t)) * 14 * z;
        c.lineTo(sx + jitter, yy);
      }
      c.stroke();
      // Electric head glow.
      const headR = (5 + 4 * prog) * z;
      const hg = c.createRadialGradient(sx, headY, 1, sx, headY, headR * 2.4);
      hg.addColorStop(0, 'rgba(230,245,255,0.95)');
      hg.addColorStop(0.5, 'rgba(110,180,255,0.8)');
      hg.addColorStop(1, 'rgba(90,120,255,0)');
      c.fillStyle = hg;
      c.beginPath(); c.arc(sx, headY, headR * 2.4, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#eef6ff';
      c.beginPath(); c.arc(sx, headY, headR, 0, Math.PI * 2); c.fill();
      c.restore();
    }
  }
  /**
   * TORNADO — wandering funnel seen from above. Dust ground-disc, rotating
   * spiral wind arms, orbiting debris, a stacked funnel leaning toward camera
   * and a dark eye. Forms over `spinup` s (dashed danger ring telegraph) and
   * dissipates over `fadeDur` s once the wave is cleared.
   */
  drawTornado(
    t: { x: number; y: number; radius: number; age: number; fadeT: number; fading: boolean; angle: number; seed: number; eaten?: number },
    spinup: number,
    fadeDur: number,
  ) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(t.x, t.y);
    // A well-fed storm darkens and grows a hungry red core (0..1 over 12 props).
    const fed = Math.min(1, (t.eaten ?? 0) / 12);
    const form = Math.max(0, Math.min(1, t.age / Math.max(0.01, spinup)));
    const fade = t.fading ? Math.max(0, t.fadeT / Math.max(0.01, fadeDur)) : 1;
    const a = form * fade;
    const r = t.radius * z * (0.55 + 0.45 * form) * (t.fading ? 0.6 + 0.4 * fade : 1);
    if (a <= 0.01) return;
    c.save();

    // Dust ground-disc
    const g = c.createRadialGradient(sx, sy, r * 0.1, sx, sy, r * 1.15);
    g.addColorStop(0, `rgba(${Math.round(70 - 35 * fed)},${Math.round(62 - 34 * fed)},${Math.round(54 - 30 * fed)},${(0.55 + 0.25 * fed) * a})`);
    g.addColorStop(0.6, `rgba(${Math.round(120 - 50 * fed)},${Math.round(108 - 50 * fed)},${Math.round(92 - 40 * fed)},${(0.28 + 0.15 * fed) * a})`);
    g.addColorStop(1, 'rgba(120,108,92,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, sy, r * 1.15, 0, Math.PI * 2); c.fill();

    // Telegraph ring while forming
    if (form < 1 && !t.fading) {
      c.globalAlpha = 0.5 + 0.5 * Math.sin(this.time * 14);
      c.strokeStyle = '#ff5a3c';
      c.lineWidth = 2 * z;
      c.setLineDash([12 * z, 8 * z]);
      c.beginPath(); c.arc(sx, sy, t.radius * z, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
    }

    // Rotating spiral wind arms
    c.lineCap = 'round';
    const arms = 5;
    for (let i = 0; i < arms; i++) {
      const base = t.angle + (i / arms) * Math.PI * 2;
      c.globalAlpha = (0.35 + 0.2 * Math.sin(this.time * 3 + i)) * a;
      c.strokeStyle = i % 2 ? '#d8cfc2' : '#9c9082';
      c.lineWidth = (3 + (i % 3)) * z;
      c.beginPath();
      for (let s = 0; s <= 16; s++) {
        const k = s / 16;
        const rr = r * (0.12 + 0.95 * k);
        const ang = base + k * 2.6;
        const px = sx + Math.cos(ang) * rr;
        const py = sy + Math.sin(ang) * rr;
        if (s === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.stroke();
    }

    // Orbiting debris specks — more junk in the wind the more it has eaten
    c.fillStyle = '#3a322b';
    const specks = 18 + Math.round(fed * 18);
    for (let i = 0; i < specks; i++) {
      const orbit = r * (0.3 + ((i * 37 + t.seed) % 70) / 100);
      const speed = 1.6 + (i % 5) * 0.35;
      const ang = t.angle * speed * 0.5 + i * 2.39;
      const px = sx + Math.cos(ang) * orbit;
      const py = sy + Math.sin(ang) * orbit;
      c.globalAlpha = 0.8 * a;
      const sz = (2 + (i % 3) * 1.5) * z;
      c.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    }

    // Stacked funnel rising toward camera (slight lean + sway)
    const layers = 7;
    for (let i = 0; i < layers; i++) {
      const k = i / (layers - 1);
      const sway = Math.sin(this.time * 2.2 + k * 2.5 + t.seed) * 10 * z * k;
      const lx = sx + sway;
      const ly = sy - k * r * 0.7;
      const lr = r * (0.2 + 0.5 * k);
      c.globalAlpha = (0.22 - 0.02 * i) * a + 0.05 * a;
      c.strokeStyle = '#e6ddd0';
      c.lineWidth = (2.5 + k * 2) * z;
      c.beginPath();
      c.ellipse(lx, ly, lr, lr * 0.45, 0, t.angle * (1 + k) , t.angle * (1 + k) + Math.PI * 1.5);
      c.stroke();
    }

    // Dark eye
    const eg = c.createRadialGradient(sx, sy, 0, sx, sy, r * 0.22);
    eg.addColorStop(0, `rgba(20,16,14,${0.85 * a})`);
    eg.addColorStop(1, 'rgba(20,16,14,0)');
    c.globalAlpha = 1;
    c.fillStyle = eg;
    c.beginPath(); c.arc(sx, sy, r * 0.22, 0, Math.PI * 2); c.fill();

    // Hungry core glow once it has fed
    if (fed > 0.15) {
      const pulse = 0.6 + 0.4 * Math.sin(this.time * 7 + t.seed);
      const hg = c.createRadialGradient(sx, sy, 0, sx, sy, r * 0.32);
      hg.addColorStop(0, `rgba(255,70,40,${0.45 * fed * pulse * a})`);
      hg.addColorStop(1, 'rgba(255,70,40,0)');
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = hg;
      c.beginPath(); c.arc(sx, sy, r * 0.32, 0, Math.PI * 2); c.fill();
      c.globalCompositeOperation = 'source-over';
    }

    c.restore();
  }

  /** Hurled storm debris — tumbling material-coloured chunks with a dark rim. */
  drawStormDebris(list: { x: number; y: number; life: number; ang: number; size: number; color: string }[]) {
    if (list.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    c.lineWidth = Math.max(1, 1.5 * z);
    c.strokeStyle = 'rgba(15,12,10,0.85)';
    for (const d of list) {
      const [sx, sy] = this.worldToScreen(d.x, d.y);
      const s = d.size * z;
      c.globalAlpha = Math.min(1, d.life * 2.5);
      c.save();
      c.translate(sx, sy);
      c.rotate(d.ang);
      c.fillStyle = d.color;
      c.beginPath();
      c.moveTo(-s, -s * 0.6); c.lineTo(s * 0.8, -s * 0.8); c.lineTo(s, s * 0.5); c.lineTo(-s * 0.5, s * 0.9);
      c.closePath();
      c.fill(); c.stroke();
      c.restore();
    }
    c.restore();
  }

  /** Lit fuses on chained explosives — a tightening ring that snaps on detonation. */
  drawPendingBlasts(list: { x: number; y: number; t: number; fuse: number }[]) {
    if (list.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const b of list) {
      const [sx, sy] = this.worldToScreen(b.x, b.y);
      const k = 1 - Math.max(0, b.t / Math.max(0.01, b.fuse)); // 0 → 1 as it burns down
      const flick = 0.7 + 0.3 * Math.sin(this.time * 40 + b.x);
      const glow = c.createRadialGradient(sx, sy, 0, sx, sy, (14 + 22 * k) * z);
      glow.addColorStop(0, `rgba(255,220,120,${0.75 * flick})`);
      glow.addColorStop(1, 'rgba(255,90,30,0)');
      c.fillStyle = glow;
      c.beginPath(); c.arc(sx, sy, (14 + 22 * k) * z, 0, Math.PI * 2); c.fill();
      c.strokeStyle = `rgba(255,120,40,${0.4 + 0.6 * k})`;
      c.lineWidth = 2 * z;
      c.beginPath(); c.arc(sx, sy, (46 - 30 * k) * z, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  }

  /** Edge arrow pointing at an off-screen tornado so it never ambushes you blind. */
  drawTornadoEdgeArrow(t: { x: number; y: number; fading: boolean } | null) {
    if (!t || t.fading) return;
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const [sx, sy] = this.worldToScreen(t.x, t.y);
    const pad = 40;
    if (sx > pad && sx < cw - pad && sy > pad && sy < ch - pad) return;
    const cx = cw / 2, cy = ch / 2, edge = 52;
    let dx = sx - cx, dy = sy - cy;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const scale = Math.min((cw / 2 - edge) / Math.max(1e-3, Math.abs(dx)), (ch / 2 - edge) / Math.max(1e-3, Math.abs(dy)));
    const ax = cx + dx * scale, ay = cy + dy * scale;
    const pulse = 0.6 + 0.4 * Math.sin(this.time * 5);
    c.save();
    c.translate(ax, ay);
    c.globalAlpha = 0.85 * pulse;
    c.strokeStyle = '#d8cfc2';
    c.lineWidth = 2;
    // little swirl glyph
    c.beginPath();
    for (let s = 0; s <= 20; s++) {
      const k = s / 20;
      const ang = this.time * 6 + k * Math.PI * 3;
      const rr = 2 + 9 * k;
      const px = Math.cos(ang) * rr, py = Math.sin(ang) * rr;
      if (s === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    c.stroke();
    c.rotate(Math.atan2(dy, dx));
    c.fillStyle = '#ff5a3c';
    c.beginPath(); c.moveTo(22, 0); c.lineTo(13, -6); c.lineTo(13, 6); c.closePath(); c.fill();
    c.restore();
  }


  /**
   * READY AURA — replaces the old Q-charge HUD pill. Drawn beneath the hull.
   *  - overcharge > 0: an intense crackling electric-blue/violet storm ring with
   *    jagged arcs (STORM CHARGE overcharge buff, scaled by remaining fraction).
   *  - ready (and not overcharged): a soft pulsing rig-accent halo = ability up.
   *  - neither: nothing.
   */
  drawReadyAura(
    x: number,
    y: number,
    radius: number,
    accent: string | null,
    ready: boolean,
    overcharge: number,
    time: number
  ) {
    if (overcharge <= 0 && !ready) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const rr = radius * z;
    c.save();
    if (overcharge > 0) {
      // OVERCHARGED — angry electric storm shell around the tank.
      const oc = Math.max(0, Math.min(1, overcharge));
      const pulse = 0.5 + 0.5 * Math.sin(time * 14);
      const ringR = rr * (1.7 + 0.25 * pulse) + 6 * z;
      // Additive electric bloom.
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(sx, sy, rr * 0.4, sx, sy, ringR * 1.4);
      g.addColorStop(0, `rgba(120,180,255,${0.20 * oc})`);
      g.addColorStop(0.6, `rgba(90,130,255,${0.28 * oc})`);
      g.addColorStop(1, 'rgba(120,90,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, ringR * 1.4, 0, Math.PI * 2); c.fill();
      // Twin crackling rings.
      c.lineWidth = 2.4 * z;
      c.strokeStyle = `rgba(180,215,255,${0.75 * oc})`;
      c.beginPath(); c.arc(sx, sy, ringR, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = `rgba(185,140,255,${0.55 * oc})`;
      c.beginPath(); c.arc(sx, sy, ringR * (0.78 + 0.05 * pulse), 0, Math.PI * 2); c.stroke();
      // Jagged lightning arcs radiating outward.
      const arcs = 7;
      c.lineCap = 'round';
      for (let a = 0; a < arcs; a++) {
        const base = (a / arcs) * Math.PI * 2 + time * 2.2;
        const segs = 4;
        c.globalAlpha = (0.45 + 0.4 * pulse) * oc;
        c.strokeStyle = a % 2 === 0 ? '#dff2ff' : '#c6a8ff';
        c.lineWidth = (1.6 + 0.8 * pulse) * z;
        c.beginPath();
        let pr = ringR * 0.9;
        c.moveTo(sx + Math.cos(base) * pr, sy + Math.sin(base) * pr);
        for (let s = 1; s <= segs; s++) {
          pr = ringR * (0.9 + s * 0.28);
          const wob = Math.sin(time * 30 + a * 5.3 + s * 2.1) * 0.18;
          const ang = base + wob;
          c.lineTo(sx + Math.cos(ang) * pr, sy + Math.sin(ang) * pr);
        }
        c.stroke();
      }
      c.globalAlpha = 1;
    } else if (ready) {
      // ABILITY READY — calm breathing halo in the rig accent.
      const col = accent || '#ffffff';
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
      const ringR = rr * (1.4 + 0.12 * pulse) + 4 * z;
      c.globalCompositeOperation = 'lighter';
      const g = c.createRadialGradient(sx, sy, rr * 0.5, sx, sy, ringR);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.72, `rgba(${this.hexToRgb(col)}, ${0.05 + 0.12 * pulse})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, ringR, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 0.35 + 0.35 * pulse;
      c.lineWidth = 2 * z;
      c.strokeStyle = col;
      c.beginPath(); c.arc(sx, sy, ringR * 0.92, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = 1;
    }
    c.restore();
  }

  /**
   * THE GRIND — telegraphed rolling crusher-drums (floor/entity layer, world-space).
   * Telegraph: a hazard-striped warning band lights the whole lane; then a spiked
   * scrap-drum rolls across it. Pure world-space drama — no player HUD.
   */
  drawCrushers(crushers: { axis: 'h' | 'v'; lane: number; travel: number; dir: 1 | -1; speed: number; halfW: number; thick: number; teleT: number; teleDur: number; rolling: boolean; dmgTimer: number; seed: number }[]) {
    const c = this.ctx;
    const z = this.zoom;
    // Ambient grit wash while the drums grind.
    const inten = this.grindIntensity;
    if (inten > 0.01) {
      c.save();
      c.globalAlpha = 0.06 * inten;
      c.fillStyle = '#4a3826';
      c.fillRect(0, 0, this.canvas.width, this.canvas.height);
      c.restore();
    }
    for (const m of crushers) {
      const horiz = m.axis === 'h';
      const cx = horiz ? m.travel : m.lane;
      const cy = horiz ? m.lane : m.travel;

      if (!m.rolling) {
        // ---- TELEGRAPH: hazard-striped warning band along the whole lane ----
        const tp = Math.max(0, Math.min(1, m.teleT / m.teleDur));
        const pulse = 0.4 + 0.35 * Math.abs(Math.sin(this.time * 9 + m.seed));
        let x0: number, y0: number, x1: number, y1: number;
        if (horiz) { x0 = 0; x1 = this.worldW; y0 = m.lane - m.halfW; y1 = m.lane + m.halfW; }
        else { y0 = 0; y1 = this.worldH; x0 = m.lane - m.halfW; x1 = m.lane + m.halfW; }
        const [sx0, sy0] = this.worldToScreen(x0, y0);
        const [sx1, sy1] = this.worldToScreen(x1, y1);
        const bw = sx1 - sx0, bh = sy1 - sy0;
        c.save();
        // base fill
        c.globalAlpha = (0.09 + 0.20 * tp) * pulse;
        c.fillStyle = '#ff8a24';
        c.fillRect(sx0, sy0, bw, bh);
        // diagonal caution stripes, clipped to the band
        c.beginPath(); c.rect(sx0, sy0, bw, bh); c.clip();
        c.globalAlpha = 0.14 + 0.18 * tp;
        c.strokeStyle = '#180d03';
        c.lineWidth = 11 * z;
        const step = 38 * z;
        for (let o = 0; o < bw + bh; o += step) {
          c.beginPath();
          c.moveTo(sx0 + o, sy0);
          c.lineTo(sx0 + o - bh, sy0 + bh);
          c.stroke();
        }
        c.restore();
        // band edges
        c.save();
        c.globalAlpha = 0.55 + 0.4 * tp;
        c.strokeStyle = '#ffd363';
        c.lineWidth = 2.5 * z;
        c.strokeRect(sx0, sy0, bw, bh);
        c.restore();
        continue;
      }

      // ---- ROLLING: scorched trail + the spiked drum ----
      const [dcx, dcy] = this.worldToScreen(cx, cy);
      const haAlong = m.thick * z;              // half-length along travel
      const haAcross = m.halfW * z;             // half-width across the lane
      const haX = horiz ? haAlong : haAcross;
      const haY = horiz ? haAcross : haAlong;
      c.save();

      // scorched crush trail behind the drum (fixed-length fade)
      const trailLen = m.thick * 7 * z;
      c.save();
      const tg = horiz
        ? c.createLinearGradient(dcx - m.dir * trailLen, dcy, dcx, dcy)
        : c.createLinearGradient(dcx, dcy - m.dir * trailLen, dcx, dcy);
      tg.addColorStop(0, 'rgba(20,12,6,0)');
      tg.addColorStop(1, 'rgba(20,12,6,0.5)');
      c.fillStyle = tg;
      if (horiz) c.fillRect(Math.min(dcx, dcx - m.dir * trailLen), dcy - haAcross, trailLen, haAcross * 2);
      else c.fillRect(dcx - haAcross, Math.min(dcy, dcy - m.dir * trailLen), haAcross * 2, trailLen);
      c.restore();

      // motion streaks trailing the drum
      c.globalAlpha = 0.5;
      c.strokeStyle = 'rgba(255,170,80,0.5)';
      c.lineWidth = 2 * z;
      for (let i = 0; i < 5; i++) {
        const t = ((this.time * 2.2 + m.seed + i * 0.37) % 1);
        const back = t * trailLen;
        if (horiz) {
          const lx = dcx - m.dir * back;
          const ly = dcy - haAcross + (i / 4) * haAcross * 2;
          c.globalAlpha = 0.4 * (1 - t);
          c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx - m.dir * 16 * z, ly); c.stroke();
        } else {
          const ly = dcy - m.dir * back;
          const lx = dcx - haAcross + (i / 4) * haAcross * 2;
          c.globalAlpha = 0.4 * (1 - t);
          c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx, ly - m.dir * 16 * z); c.stroke();
        }
      }

      // drum body — heavy metal cylinder
      c.globalAlpha = 1;
      const bg = c.createLinearGradient(dcx - haX, dcy - haY, dcx + haX, dcy + haY);
      bg.addColorStop(0, '#3a3138');
      bg.addColorStop(0.5, '#6b5a4a');
      bg.addColorStop(1, '#2a2228');
      c.fillStyle = bg;
      c.beginPath();
      this.roundRect(c, dcx - haX, dcy - haY, haX * 2, haY * 2, 6 * z);
      c.fill();
      // rim highlight
      c.globalAlpha = 0.8;
      c.strokeStyle = '#8a7a66';
      c.lineWidth = 2 * z;
      c.stroke();

      // spike ridges around the drum edges (on the two long sides facing across the lane)
      c.globalAlpha = 1;
      c.fillStyle = '#c7cbd2';
      const spikes = 7;
      for (let i = 0; i < spikes; i++) {
        const f = (i + 0.5) / spikes;
        if (horiz) {
          const px = dcx - haX + f * haX * 2;
          // top spikes
          c.beginPath();
          c.moveTo(px - 5 * z, dcy - haY); c.lineTo(px + 5 * z, dcy - haY); c.lineTo(px, dcy - haY - 9 * z); c.closePath(); c.fill();
          // bottom spikes
          c.beginPath();
          c.moveTo(px - 5 * z, dcy + haY); c.lineTo(px + 5 * z, dcy + haY); c.lineTo(px, dcy + haY + 9 * z); c.closePath(); c.fill();
        } else {
          const py = dcy - haY + f * haY * 2;
          c.beginPath();
          c.moveTo(dcx - haX, py - 5 * z); c.lineTo(dcx - haX, py + 5 * z); c.lineTo(dcx - haX - 9 * z, py); c.closePath(); c.fill();
          c.beginPath();
          c.moveTo(dcx + haX, py - 5 * z); c.lineTo(dcx + haX, py + 5 * z); c.lineTo(dcx + haX + 9 * z, py); c.closePath(); c.fill();
        }
      }

      // hot leading edge + sparks
      const leadX = horiz ? dcx + m.dir * haX : dcx;
      const leadY = horiz ? dcy : dcy + m.dir * haY;
      const glowR = haAcross * 0.9;
      const hg = c.createRadialGradient(leadX, leadY, 1, leadX, leadY, glowR);
      hg.addColorStop(0, 'rgba(255,190,90,0.55)');
      hg.addColorStop(1, 'rgba(255,120,40,0)');
      c.fillStyle = hg;
      c.beginPath(); c.arc(leadX, leadY, glowR, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,220,150,0.9)';
      c.lineWidth = 1.5 * z;
      for (let i = 0; i < 6; i++) {
        const a = (m.seed + i * 1.7 + this.time * 11) % (Math.PI * 2);
        const len = (6 + (i % 3) * 5) * z;
        c.globalAlpha = 0.6 + 0.3 * Math.sin(this.time * 20 + i);
        c.beginPath();
        c.moveTo(leadX, leadY);
        c.lineTo(leadX + Math.cos(a) * len, leadY + Math.sin(a) * len);
        c.stroke();
      }
      c.restore();
    }
  }

  /** Floor layer — the embed-point marker: blue crosshair + tether-count badge. */
  drawRailSwordMarker(s: RailSword) {
    if (!s || !s.active || !s.embedded) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(s.x, s.y);
    const r = 22 * z;
    c.save();
    c.globalAlpha = 0.95;
    c.strokeStyle = '#00ccff';
    c.lineWidth = 2;
    // crosshair
    c.beginPath();
    c.moveTo(sx - r, sy); c.lineTo(sx - r * 0.45, sy);
    c.moveTo(sx + r * 0.45, sy); c.lineTo(sx + r, sy);
    c.moveTo(sx, sy - r); c.lineTo(sx, sy - r * 0.45);
    c.moveTo(sx, sy + r * 0.45); c.lineTo(sx, sy + r);
    c.stroke();
    // Persistent footprint of the planted tether.
    c.globalAlpha = 0.12;
    c.lineWidth = 1;
    c.setLineDash([5 * z, 7 * z]);
    c.beginPath(); c.arc(sx, sy, s.tetherRadius * z, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    // tether-count badge
    if (s.tetheredIds.length > 0) {
      c.globalAlpha = 1;
      const bx = sx + r * 1.1, by = sy - r * 1.1;
      c.fillStyle = 'rgba(0,20,40,0.85)';
      c.beginPath(); c.arc(bx, by, 9 * z, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#00ccff'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(bx, by, 9 * z, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#bfefff';
      c.font = `bold ${Math.round(10 * z)}px "Courier New", monospace`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(`${s.tetheredIds.length}`, bx, by + 0.5);
    }
    c.restore();
  }

  /** Entity layer — the RAIL-SWORD itself (in flight or embedded). */
  drawRailSword(s: RailSword) {
    if (!s || !s.active) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(s.x, s.y);
    const ang = s.embedded ? s.angle : Math.atan2(s.vy, s.vx);
    const L = 30 * z, W = 4.5 * z;
    c.save();
    c.translate(sx, sy);
    c.rotate(ang);
    // ionic trail while flying
    if (!s.embedded) {
      const tg = c.createLinearGradient(-L * 3.2, 0, 0, 0);
      tg.addColorStop(0, 'rgba(0,136,255,0)');
      tg.addColorStop(1, 'rgba(120,230,255,0.55)');
      c.fillStyle = tg;
      c.beginPath();
      c.moveTo(-L * 3.2, 0);
      c.lineTo(-L * 0.4, -W * 0.9);
      c.lineTo(-L * 0.4, W * 0.9);
      c.closePath();
      c.fill();
    }
    // embed flash
    if (s.embedFlash > 0) {
      c.globalAlpha = Math.max(0, Math.min(1, s.embedFlash));
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(0, 0, 18 * z * s.embedFlash, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    // blade
    c.shadowColor = '#00ccff';
    c.shadowBlur = 12;
    c.fillStyle = '#cfefff';
    c.beginPath();
    c.moveTo(L, 0);
    c.lineTo(L * 0.25, -W);
    c.lineTo(-L * 0.5, -W * 0.7);
    c.lineTo(-L * 0.5, W * 0.7);
    c.lineTo(L * 0.25, W);
    c.closePath();
    c.fill();
    // fuller / energy seam
    c.shadowBlur = 0;
    c.strokeStyle = '#0088ff';
    c.lineWidth = 1.4 * z;
    c.beginPath(); c.moveTo(L * 0.85, 0); c.lineTo(-L * 0.45, 0); c.stroke();
    // crossguard + haft
    c.fillStyle = '#2c4a66';
    c.fillRect(-L * 0.62, -W * 1.8, W * 1.2, W * 3.6);
    c.fillStyle = '#16232f';
    c.fillRect(-L * 0.95, -W * 0.55, L * 0.34, W * 1.1);
    c.restore();
  }

  /** Entity layer — luminous tether chains from the embed to each caught body. */
  drawRailSwordTethers(s: RailSword, enemies: Enemy[], time: number) {
    if (!s || !s.active || !s.embedded || s.tetheredIds.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    const [ax, ay] = this.worldToScreen(s.x, s.y);
    c.save();
    c.lineCap = 'round';
    for (const e of enemies) {
      if (!e.alive || !s.tetheredIds.includes(e.id)) continue;
      const [bx, by] = this.worldToScreen(e.x, e.y);
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const nx = -dy / len, ny = dx / len;
      // jittered polyline — an arcing electric chain, not a rope
      const segs = Math.max(4, Math.min(14, Math.round(len / (16 * z))));
      const wob = 7 * z;
      c.beginPath();
      c.moveTo(ax, ay);
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const j = Math.sin(time * 22 + i * 1.7 + e.id) * wob * Math.sin(Math.PI * t);
        c.lineTo(ax + dx * t + nx * j, ay + dy * t + ny * j);
      }
      c.lineTo(bx, by);
      c.strokeStyle = 'rgba(0,136,255,0.35)';
      c.lineWidth = 4.5 * z;
      c.stroke();
      c.strokeStyle = 'rgba(190,240,255,0.9)';
      c.lineWidth = 1.6 * z;
      c.stroke();
      // contact spark at the body end
      c.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(time * 14 + e.id));
      c.fillStyle = '#bfefff';
      c.beginPath(); c.arc(bx, by, 3 * z, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1;
    }
    c.restore();
  }

  /** Full-screen — MAELSTROM SHRED edge vignette + speed streaks. */
  drawShredOverlay(intensity: number, time: number) {
    const i = Math.max(0, Math.min(1, intensity));
    if (i <= 0) return;
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    c.save();
    const g = c.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.22, cw / 2, ch / 2, Math.max(cw, ch) * 0.62);
    g.addColorStop(0, 'rgba(0,120,255,0)');
    g.addColorStop(1, `rgba(0,110,220,${0.42 * i})`);
    c.fillStyle = g;
    c.fillRect(0, 0, cw, ch);
    // radial speed streaks
    c.globalAlpha = 0.35 * i;
    c.strokeStyle = '#9fe8ff';
    c.lineWidth = 2;
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2 + time * 3;
      const r0 = Math.min(cw, ch) * (0.34 + 0.10 * ((k * 7919) % 10) / 10);
      const r1 = r0 + Math.min(cw, ch) * 0.20;
      c.beginPath();
      c.moveTo(cw / 2 + Math.cos(a) * r0, ch / 2 + Math.sin(a) * r0);
      c.lineTo(cw / 2 + Math.cos(a) * r1, ch / 2 + Math.sin(a) * r1);
      c.stroke();
    }
    c.restore();
  }

  /** World layer — the stolen-plating shimmer welded over the rig. */
  drawBulwarkArmorShimmer(px: number, py: number, radius: number, armor: number, time: number) {
    if (armor <= 0) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(px, py);
    const frac = Math.max(0, Math.min(1, armor / GAME_CONSTANTS.MAELSTROM_ARMOR_CAP));
    const r = (radius + 7) * z;
    c.save();
    c.globalAlpha = 0.25 + 0.35 * frac;
    c.strokeStyle = '#00ccff';
    c.lineWidth = 2 + 2 * frac;
    c.setLineDash([7 * z, 5 * z]);
    c.lineDashOffset = -time * 26;
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    // plate ticks
    c.globalAlpha = 0.5 * frac;
    c.fillStyle = '#bfefff';
    const plates = 8;
    for (let i = 0; i < plates; i++) {
      const a = (i / plates) * Math.PI * 2 + time * 0.8;
      c.beginPath();
      c.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 2.2 * z, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** HUD — charge orb (spikes at 25/50/75/100, blinks when full), stolen-armour
   *  bar. Bottom-right stack. */
  drawBulwarkHud(st: BulwarkState, time: number) {
    if (!st) return;
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const ox = cw - 46, oy = ch - 132;
    const R = 24;
    const full = st.charge >= GAME_CONSTANTS.MAELSTROM_CHARGE_REQUIRED;
    const blink = full ? 0.55 + 0.45 * Math.abs(Math.sin(time * 6)) : 1;
    c.save();
    c.textAlign = 'right';
    c.textBaseline = 'alphabetic';

    // orb body
    c.globalAlpha = 0.9;
    c.fillStyle = 'rgba(4,14,26,0.8)';
    c.beginPath(); c.arc(ox, oy, R, 0, Math.PI * 2); c.fill();
    // fill arc
    c.globalAlpha = blink;
    c.strokeStyle = full ? '#7fe6ff' : '#0088ff';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(ox, oy, R - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, st.charge)));
    c.stroke();
    // threshold spikes
    c.globalAlpha = 1;
    c.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const frac = i / 4;
      const a = -Math.PI / 2 + Math.PI * 2 * frac;
      const lit = st.charge >= frac - 0.001;
      c.strokeStyle = lit ? '#bfefff' : 'rgba(120,170,200,0.35)';
      c.beginPath();
      c.moveTo(ox + Math.cos(a) * (R - 1), oy + Math.sin(a) * (R - 1));
      c.lineTo(ox + Math.cos(a) * (R + 6), oy + Math.sin(a) * (R + 6));
      c.stroke();
    }
    // centre readout
    c.textAlign = 'center';
    c.fillStyle = full ? '#dff6ff' : 'rgba(190,235,255,0.8)';
    c.font = 'bold 11px "Courier New", monospace';
    c.fillText(full ? 'V' : `${Math.round(st.charge * 100)}`, ox, oy + 4);
    c.font = '8px "Courier New", monospace';
    c.fillStyle = 'rgba(150,200,230,0.65)';
    c.fillText('SHRED', ox, oy + R + 15);

    c.textAlign = 'right';
    c.font = 'bold 10px "Courier New", monospace';
    // stolen plating
    if (st.armor > 0) {
      const frac = Math.max(0, Math.min(1, st.armor / GAME_CONSTANTS.MAELSTROM_ARMOR_CAP));
      c.fillStyle = '#00ccff';
      c.fillText(`STOLEN PLATING +${Math.round(st.armor * 100)}%  ${st.armorTimer.toFixed(1)}s`, cw - 86, ch - 112);
      c.fillStyle = 'rgba(0,204,255,0.25)';
      c.fillRect(cw - 250, ch - 108, 164, 4);
      c.fillStyle = '#7fe6ff';
      c.fillRect(cw - 250, ch - 108, 164 * frac, 4);
    } else if (st.stanceActive) {
      c.fillStyle = 'rgba(0,136,255,0.75)';
      c.fillText('ANCHOR STANCE +10% DR', cw - 86, ch - 112);
    }
    c.restore();
  }

  // =====================================================
  // RED RIG — "HELLFORGE" visuals
  // Execution-volley shells and the charge HUD. All procedural — no sprites.
  // =====================================================

  /** Entity layer — execution-volley shells in flight. */
  drawVolleyShells(shells: VolleyShell[]) {
    if (!shells || shells.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    for (const s of shells) {
      if (!s.alive) continue;
      const [sx, sy] = this.worldToScreen(s.x, s.y);
      const a = Math.atan2(s.vy, s.vx);
      // exhaust
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.55;
      const tg = c.createLinearGradient(sx, sy, sx - Math.cos(a) * 30 * z, sy - Math.sin(a) * 30 * z);
      tg.addColorStop(0, 'rgba(255,190,110,0.9)');
      tg.addColorStop(1, 'rgba(255,80,20,0)');
      c.strokeStyle = tg;
      c.lineWidth = 5 * z;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx - Math.cos(a) * 30 * z, sy - Math.sin(a) * 30 * z);
      c.stroke();
      // body
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.translate(sx, sy); c.rotate(a);
      c.fillStyle = '#3a2018';
      c.fillRect(-7 * z, -2.6 * z, 14 * z, 5.2 * z);
      c.fillStyle = '#FF5A5A';
      c.fillRect(4 * z, -2.6 * z, 3.5 * z, 5.2 * z);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.restore();
  }

  /** Screen layer — HELLFORGE charge orb. */
  drawHellforgeHud(st: HellforgeState, time: number) {
    if (!st) return;
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const ox = cw - 46, oy = ch - 132;
    const R = 24;
    const full = st.charge >= GAME_CONSTANTS.VOLLEY_CHARGE_REQUIRED;
    const blink = full ? 0.55 + 0.45 * Math.abs(Math.sin(time * 6)) : 1;
    c.save();
    c.textBaseline = 'alphabetic';
    // orb body
    c.globalAlpha = 0.9;
    c.fillStyle = 'rgba(26,8,6,0.82)';
    c.beginPath(); c.arc(ox, oy, R, 0, Math.PI * 2); c.fill();
    // fill arc
    c.globalAlpha = blink;
    c.strokeStyle = full ? '#FFC04A' : '#FF5A5A';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(ox, oy, R - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, st.charge)));
    c.stroke();
    // shell pips around the rim (9 shells)
    c.globalAlpha = 1;
    c.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const frac = i / 4;
      const a = -Math.PI / 2 + Math.PI * 2 * frac;
      const lit = st.charge >= frac - 0.001;
      c.strokeStyle = lit ? '#FFD9A0' : 'rgba(200,140,120,0.35)';
      c.beginPath();
      c.moveTo(ox + Math.cos(a) * (R - 1), oy + Math.sin(a) * (R - 1));
      c.lineTo(ox + Math.cos(a) * (R + 6), oy + Math.sin(a) * (R + 6));
      c.stroke();
    }
    // centre readout
    c.textAlign = 'center';
    c.fillStyle = full ? '#FFE7C8' : 'rgba(255,190,175,0.8)';
    c.font = 'bold 11px "Courier New", monospace';
    c.fillText(st.volleyActive ? `${st.volleyShellsLeft}` : (full ? 'V' : `${Math.round(st.charge * 100)}`), ox, oy + 4);
    c.font = '8px "Courier New", monospace';
    c.fillStyle = 'rgba(230,160,140,0.65)';
    c.fillText('VOLLEY', ox, oy + R + 15);

    c.textAlign = 'right';
    c.font = 'bold 10px "Courier New", monospace';
    if (st.volleyActive) {
      c.fillStyle = '#FFC04A';
      c.fillText(`EXECUTION VOLLEY — ${st.volleyShellsLeft} SHELLS`, cw - 86, ch - 112);
    }
    c.restore();
  }

  // =====================================================
  // YELLOW RIG — "ARCLIGHT" visuals
  // Pod rockets, the nanoforge support bubble, the tesla pylon + arcs, HUD.
  // =====================================================

  /** Entity layer — homing crit rockets from the shoulder pod. */
  drawPodRockets(rockets: PodRocket[]) {
    if (!rockets || rockets.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    for (const r of rockets) {
      if (!r.alive) continue;
      const [sx, sy] = this.worldToScreen(r.x, r.y);
      const a = r.angle;
      // exhaust plume
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.6;
      const tg = c.createLinearGradient(sx, sy, sx - Math.cos(a) * 26 * z, sy - Math.sin(a) * 26 * z);
      tg.addColorStop(0, 'rgba(255,225,120,0.95)');
      tg.addColorStop(1, 'rgba(255,150,0,0)');
      c.strokeStyle = tg;
      c.lineWidth = 4 * z;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx - Math.cos(a) * 26 * z, sy - Math.sin(a) * 26 * z);
      c.stroke();
      // body
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.translate(sx, sy); c.rotate(a);
      c.fillStyle = '#2b2410';
      c.fillRect(-6 * z, -2.2 * z, 12 * z, 4.4 * z);
      c.fillStyle = '#FFD23F';
      c.beginPath();
      c.moveTo(6 * z, -2.2 * z); c.lineTo(10 * z, 0); c.lineTo(6 * z, 2.2 * z); c.closePath(); c.fill();
      // fins
      c.fillStyle = '#6b5a1e';
      c.fillRect(-6 * z, -4 * z, 3 * z, 1.6 * z);
      c.fillRect(-6 * z, 2.4 * z, 3 * z, 1.6 * z);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.restore();
  }

  /** Floor layer — the nanoforge support bubble. */
  drawNanoforgeField(f: NanoforgeField) {
    if (!f || !f.active) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(f.x, f.y);
    const R = GAME_CONSTANTS.NANOFORGE_RADIUS * z;
    const frac = f.maxTimer > 0 ? Math.max(0, Math.min(1, f.timer / f.maxTimer)) : 0;
    const pulse = f.pulse % 1;
    c.save();
    const g = c.createRadialGradient(sx, sy, R * 0.15, sx, sy, R);
    g.addColorStop(0, 'rgba(255,230,140,0.20)');
    g.addColorStop(0.7, 'rgba(255,200,60,0.10)');
    g.addColorStop(1, 'rgba(180,140,0,0)');
    c.fillStyle = g;
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.fill();
    // rim + drain arc
    c.globalAlpha = 0.5;
    c.strokeStyle = '#FFD23F';
    c.lineWidth = 1.5;
    c.setLineDash([7 * z, 6 * z]);
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 0.85;
    c.lineWidth = 3;
    c.strokeStyle = '#FFF0A8';
    c.beginPath();
    c.arc(sx, sy, R - 4 * z, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    c.stroke();
    // repair motes drifting inward
    c.globalAlpha = 0.7;
    c.fillStyle = '#FFF2B0';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + f.pulse * 0.8;
      const rr = R * (1 - ((pulse + i / 8) % 1)) * 0.9;
      c.beginPath(); c.arc(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr, 2 * z, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  /** Floor + entity layer — the tesla pylon mast and its live arcs. */
  drawTeslaPylon(t: TeslaPylon) {
    if (!t || !t.active) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(t.x, t.y);
    const R = GAME_CONSTANTS.PYLON_RADIUS * z;
    const fade = Math.min(1, t.life / 1.5);
    const pulse = t.pulse % 1;
    c.save();
    // reach ring
    c.globalAlpha = 0.14 * fade;
    c.setLineDash([8 * z, 10 * z]);
    c.strokeStyle = '#9BE8FF';
    c.lineWidth = 1;
    c.beginPath(); c.arc(sx, sy, R, 0, Math.PI * 2); c.stroke();
    c.setLineDash([]);
    // charge ring
    c.globalAlpha = (1 - pulse) * 0.35 * fade;
    c.strokeStyle = '#CFF6FF';
    c.lineWidth = 2;
    c.beginPath(); c.arc(sx, sy, 18 * z + 26 * z * pulse, 0, Math.PI * 2); c.stroke();
    // mast: tripod + coil head
    c.globalAlpha = fade;
    c.strokeStyle = '#4a4420';
    c.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.4;
      c.beginPath();
      c.moveTo(sx, sy - 2 * z);
      c.lineTo(sx + Math.cos(a) * 13 * z, sy + Math.sin(a) * 13 * z);
      c.stroke();
    }
    c.fillStyle = '#FFD23F';
    c.beginPath(); c.arc(sx, sy - 6 * z, 5 * z, 0, Math.PI * 2); c.fill();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.7 * fade;
    const cg = c.createRadialGradient(sx, sy - 6 * z, 1, sx, sy - 6 * z, 16 * z);
    cg.addColorStop(0, 'rgba(230,250,255,0.9)');
    cg.addColorStop(1, 'rgba(120,220,255,0)');
    c.fillStyle = cg;
    c.beginPath(); c.arc(sx, sy - 6 * z, 16 * z, 0, Math.PI * 2); c.fill();

    // live arcs — jagged polylines out to each struck target
    c.lineCap = 'round';
    for (const arc of t.arcs) {
      const a01 = Math.max(0, Math.min(1, arc.timer / 0.18));
      if (a01 <= 0) continue;
      const [ex, ey] = this.worldToScreen(arc.x, arc.y);
      c.globalAlpha = a01;
      c.strokeStyle = '#DFF6FF';
      c.lineWidth = 2.5 * z;
      c.beginPath();
      c.moveTo(sx, sy - 6 * z);
      const segs = 6;
      for (let i = 1; i <= segs; i++) {
        const f = i / segs;
        const jx = (Math.random() - 0.5) * 16 * z * (1 - Math.abs(f - 0.5) * 2 + 0.3);
        const jy = (Math.random() - 0.5) * 16 * z * (1 - Math.abs(f - 0.5) * 2 + 0.3);
        c.lineTo(sx + (ex - sx) * f + jx, sy - 6 * z + (ey - (sy - 6 * z)) * f + jy);
      }
      c.stroke();
      c.globalAlpha = a01 * 0.4;
      c.strokeStyle = '#8FE3FF';
      c.lineWidth = 6 * z;
      c.beginPath();
      c.moveTo(sx, sy - 6 * z); c.lineTo(ex, ey);
      c.stroke();
    }
    c.restore();
  }

  /** Screen layer — universal OVERCLOCK [F] readout (every rig). Bottom-right, above the rig orb. */
  drawOverclockHud(oc: { timer: number; cd: number; duration: number; cooldown: number }, time: number) {
    if (!oc) return;
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const x = cw - 86, y = ch - 176;
    c.save();
    c.textAlign = 'right';
    c.textBaseline = 'alphabetic';
    let label: string, frac: number, col: string;
    if (oc.timer > 0) {
      label = `OVERCLOCK ${oc.timer.toFixed(1)}s`;
      frac = oc.timer / oc.duration;
      col = `rgba(255,210,74,${(0.8 + 0.2 * Math.abs(Math.sin(time * 10))).toFixed(3)})`;
    } else if (oc.cd > 0) {
      label = `OVERCLOCK ${oc.cd.toFixed(1)}s`;
      frac = 1 - oc.cd / oc.cooldown;
      col = 'rgba(255,255,255,0.35)';
    } else {
      label = 'OVERCLOCK [F] READY';
      frac = 1;
      col = '#FFD24A';
    }
    c.font = '600 17px "Teko", "Impact", sans-serif';
    c.fillStyle = col;
    c.fillText(label, x, y);
    const bw = 96;
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(x - bw, y + 4, bw, 3);
    c.fillStyle = oc.timer > 0 ? '#FFD24A' : (oc.cd > 0 ? 'rgba(255,210,74,0.45)' : '#FFD24A');
    c.fillRect(x - bw, y + 4, bw * Math.max(0, Math.min(1, frac)), 3);
    c.restore();
  }

  /** Screen layer — ARCLIGHT uplink orb + C cooldown + crit buff readout. */
  drawArclightHud(st: ArclightState, time: number) {
    if (!st) return;
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const ox = cw - 46, oy = ch - 132;
    const R = 24;
    const full = st.charge >= GAME_CONSTANTS.UPLINK_CHARGE_REQUIRED;
    const blink = full ? 0.55 + 0.45 * Math.abs(Math.sin(time * 6)) : 1;
    c.save();
    c.textBaseline = 'alphabetic';
    c.globalAlpha = 0.9;
    c.fillStyle = 'rgba(26,20,4,0.82)';
    c.beginPath(); c.arc(ox, oy, R, 0, Math.PI * 2); c.fill();
    c.globalAlpha = blink;
    c.strokeStyle = full ? '#FFF0A8' : '#FFD23F';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(ox, oy, R - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, Math.min(1, st.charge)));
    c.stroke();
    c.globalAlpha = 1;
    c.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const frac = i / 4;
      const a = -Math.PI / 2 + Math.PI * 2 * frac;
      const lit = st.charge >= frac - 0.001;
      c.strokeStyle = lit ? '#FFF6CC' : 'rgba(210,190,120,0.35)';
      c.beginPath();
      c.moveTo(ox + Math.cos(a) * (R - 1), oy + Math.sin(a) * (R - 1));
      c.lineTo(ox + Math.cos(a) * (R + 6), oy + Math.sin(a) * (R + 6));
      c.stroke();
    }
    c.textAlign = 'center';
    c.fillStyle = full ? '#FFF8DC' : 'rgba(255,235,170,0.8)';
    c.font = 'bold 11px "Courier New", monospace';
    c.fillText(st.uplinkActive ? `${st.uplinkTimer.toFixed(1)}` : (full ? 'V' : `${Math.round(st.charge * 100)}`), ox, oy + 4);
    c.font = '8px "Courier New", monospace';
    c.fillStyle = 'rgba(230,210,140,0.65)';
    c.fillText('UPLINK', ox, oy + R + 15);

    c.textAlign = 'right';
    c.font = 'bold 10px "Courier New", monospace';
    const line = (label: string, cd: number, y: number) => {
      c.fillStyle = cd <= 0 ? '#FFD23F' : 'rgba(255,255,255,0.3)';
      c.fillText(cd <= 0 ? `${label} READY` : `${label} ${cd.toFixed(1)}s`, cw - 86, y);
    };
    line('PYLON [C]', st.pylonCd, ch - 126);
    if (st.uplinkActive) {
      c.fillStyle = '#FFF0A8';
      c.fillText(`OVERCHARGE UPLINK ${st.uplinkTimer.toFixed(1)}s`, cw - 86, ch - 112);
    } else if (st.critBonus > 0) {
      c.fillStyle = 'rgba(255,210,63,0.85)';
      c.fillText(`CRIT +${Math.round(st.critBonus * 100)}%  ${st.critTimer.toFixed(1)}s`, cw - 86, ch - 112);
    }
    c.restore();
  }

  /** Bastion cannon ground marker — red AOE ring that fills as the shell charges. */
  drawBastionCannonMarker(marker: { x: number; y: number; radius: number; progress: number }) {
    if (!marker) return;
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(marker.x, marker.y);
    const r = marker.radius;
    const prog = Math.max(0, Math.min(1, marker.progress));
    c.save();
    // danger fill
    c.globalAlpha = 0.18 + 0.22 * prog;
    c.fillStyle = '#ff2a1a';
    c.beginPath();
    c.arc(sx, sy, r * (0.3 + 0.7 * prog), 0, Math.PI * 2);
    c.fill();
    // outer ring
    c.globalAlpha = 0.9;
    c.strokeStyle = '#ff3b30';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.stroke();
    // sweeping fill arc
    c.globalAlpha = 0.5;
    c.strokeStyle = '#ffd23f';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(sx, sy, r - 4, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
    c.stroke();
    // crosshair
    c.globalAlpha = 0.7;
    c.strokeStyle = '#ff6b5a';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(sx - r, sy); c.lineTo(sx + r, sy);
    c.moveTo(sx, sy - r); c.lineTo(sx, sy + r);
    c.stroke();
    c.restore();
  }


  /** BOSS BAR — top-of-screen APEX target readout: name, HP bar, and (while it
   *  holds) the armour meter. Armour is drawn as a steel-blue overlay that flashes
   *  on hit; once broken the HP bar is exposed. Render-only. */
  drawBossBar(boss: Enemy) {
    const c = this.ctx;
    const F = FORGE_THEME;
    const w = this.canvas.width;
    const BOSS_RED = '#ff3355';
    const STEEL = '#7ec8ff';
    const barW = Math.min(680, w * 0.5);
    const barX = (w - barW) / 2;
    const barY = 42;
    const barH = 16;

    // Name + APEX tag
    c.textAlign = 'center';
    c.fillStyle = BOSS_RED;
    c.font = `800 ${Math.max(15, w * 0.014)}px ${F.displayFont}`;
    c.fillText(boss.bossName || 'INTERCEPTOR PRIME', w / 2, barY - 8);

    // HP track backing
    c.fillStyle = 'rgba(0,0,0,0.7)';
    c.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    c.fillStyle = 'rgba(40,0,10,0.6)';
    c.fillRect(barX, barY, barW, barH);

    // HP fill
    const hpRatio = boss.maxHp > 0 ? Math.max(0, boss.hp / boss.maxHp) : 0;
    c.fillStyle = BOSS_RED;
    c.fillRect(barX, barY, barW * hpRatio, barH);

    // Armour overlay (drawn on top while armour holds)
    const armor = boss.bossArmor ?? 0;
    const armorMax = boss.bossArmorMax ?? 0;
    if (armor > 0 && armorMax > 0) {
      const aRatio = Math.max(0, Math.min(1, armor / armorMax));
      const flash = (boss.armorFlashTimer ?? 0) > 0;
      c.fillStyle = flash ? '#dff0ff' : STEEL;
      c.fillRect(barX, barY, barW * aRatio, barH);
      // Hatch marks for an armoured look
      c.strokeStyle = 'rgba(0,0,0,0.25)';
      c.lineWidth = 1;
      for (let hx = barX; hx < barX + barW * aRatio; hx += 10) {
        c.beginPath(); c.moveTo(hx, barY); c.lineTo(hx, barY + barH); c.stroke();
      }
      c.textAlign = 'right';
      c.fillStyle = STEEL;
      c.font = `700 ${Math.max(9, w * 0.008)}px ${F.displayFont}`;
      c.fillText(`ARMOUR ${Math.ceil(armor)}`, barX + barW, barY + barH + 12);
    }

    // Border
    c.strokeStyle = armor > 0 ? STEEL : BOSS_RED;
    c.lineWidth = 2;
    c.strokeRect(barX, barY, barW, barH);
    c.textAlign = 'left';
  }

  /** THE TRIAD — three-member squad HP readout. Three compact segmented bars stacked
   *  under a shared title. Dead members dim and strike through. Colour per role so the
   *  player can read who is still alive at a glance. */
  drawTriadBar(members: Enemy[]) {
    const c = this.ctx;
    const F = FORGE_THEME;
    const w = this.canvas.width;
    const barW = Math.min(560, w * 0.42);
    const barX = (w - barW) / 2;
    const titleY = 34;
    const rowH = 13;
    const rowGap = 6;
    const startY = titleY + 8;

    // Shared title
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#ff3355';
    c.font = `800 ${Math.max(14, w * 0.013)}px ${F.displayFont}`;
    c.fillText(GAME_CONSTANTS.TRIAD_NAME ?? 'THE TRIAD', w / 2, titleY - 4);

    const roleColor: Record<string, string> = {
      VANGUARD: '#7ec8ff',
      STALKER: '#5effc4',
      WEAVER: '#ffb84d',
    };

    // Keep a stable role order regardless of spawn order
    const order = ['VANGUARD', 'STALKER', 'WEAVER'];
    const sorted = [...members].sort(
      (a, b) => order.indexOf(a.bossName || a.type) - order.indexOf(b.bossName || b.type)
    );

    for (let i = 0; i < sorted.length; i++) {
      const m = sorted[i];
      const y = startY + i * (rowH + rowGap);
      const dead = !m.alive || m.hp <= 0;
      const col = roleColor[m.type] ?? '#ff3355';
      const ratio = m.maxHp > 0 ? Math.max(0, m.hp / m.maxHp) : 0;

      // Track backing
      c.fillStyle = 'rgba(0,0,0,0.7)';
      c.fillRect(barX - 2, y - 2, barW + 4, rowH + 4);
      c.fillStyle = 'rgba(30,10,14,0.6)';
      c.fillRect(barX, y, barW, rowH);

      // HP fill
      if (!dead) {
        c.fillStyle = col;
        c.fillRect(barX, y, barW * ratio, rowH);
      }

      // Border
      c.strokeStyle = dead ? 'rgba(120,120,120,0.5)' : col;
      c.lineWidth = 1.5;
      c.strokeRect(barX, y, barW, rowH);

      // Label
      c.textAlign = 'left';
      c.font = `700 ${Math.max(9, w * 0.0085)}px ${F.displayFont}`;
      c.fillStyle = dead ? 'rgba(150,150,150,0.7)' : '#fff';
      const label = (m.bossName || m.type) + (dead ? '  ✕ DOWN' : '');
      c.fillText(label, barX + 6, y + rowH - 3);

      // Strike-through on dead members
      if (dead) {
        c.strokeStyle = 'rgba(180,180,180,0.6)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(barX, y + rowH / 2);
        c.lineTo(barX + barW, y + rowH / 2);
        c.stroke();
      }
    }
    c.textAlign = 'left';
    c.restore();
  }

  /** Phase 17 — the breach-campaign objective tracker. A compact top-right ledger of
   *  the war councils (SEALED / BREACHED / SHATTERED + reward), plus screen-edge
   *  chevrons pointing toward any room still standing. Makes the otherwise-hidden
   *  breach payoff a visible pull — the player can SEE where the spoils are and chase
   *  them. Render-only; reads engine state, mutates nothing. */
  drawBreachTracker(
    pockets: Array<{ label: string; cx: number; cy: number; breached: boolean; cleared: boolean; rewardScore: number; remaining: number; total: number; metal: boolean }>,
    player: Player
  ) {
    if (!pockets || pockets.length === 0) return;
    const c = this.ctx;
    const t = UI_THEME;
    const allCleared = pockets.every(p => p.cleared);
    c.save();

    // ---- Top-right ledger panel (sits below the SCORE readout at y~50) ----
    const rowH = 22;
    const padX = 10, padTop = 22, padBot = 8;
    const panelW = 208;
    const panelH = padTop + pockets.length * rowH + padBot;
    const panelX = this.canvas.width - panelW - 16;
    const panelY = 64;

    c.globalAlpha = allCleared ? 0.45 : 0.9;
    c.fillStyle = 'rgba(8,4,4,0.72)';
    this.roundRect(c, panelX, panelY, panelW, panelH, 7);
    c.fill();
    c.strokeStyle = 'rgba(255,215,0,0.25)';
    c.lineWidth = 1;
    this.roundRect(c, panelX, panelY, panelW, panelH, 7);
    c.stroke();

    c.textAlign = 'left';
    c.font = `bold 10px ${t.fontFamily}`;
    (c as any).letterSpacing = '1px';
    c.fillStyle = allCleared ? 'rgba(120,220,140,0.9)' : '#FFD700';
    c.fillText(allCleared ? '☠ WAR COUNCILS — ALL SHATTERED' : '☠ WAR COUNCILS', panelX + padX, panelY + 14);
    (c as any).letterSpacing = '0px';

    for (let i = 0; i < pockets.length; i++) {
      const p = pockets[i];
      const ry = panelY + padTop + i * rowH + rowH / 2;
      // Status pip
      const pipColor = p.cleared ? 'rgba(120,220,140,0.85)' : p.breached ? '#FF4500' : '#FFD700';
      c.beginPath();
      c.arc(panelX + padX + 4, ry, 4, 0, Math.PI * 2);
      c.fillStyle = pipColor;
      if (!p.cleared) { c.shadowColor = pipColor; c.shadowBlur = 6; }
      c.fill();
      c.shadowBlur = 0;

      // Label (+ metal lock marker)
      c.font = `bold 11px ${t.fontFamily}`;
      c.fillStyle = p.cleared ? 'rgba(255,255,255,0.32)' : 'rgba(255,255,255,0.92)';
      const label = (p.metal ? '🔥 ' : '') + p.label;
      c.fillText(label, panelX + padX + 14, ry + 4);

      // Right-aligned status / reward
      c.textAlign = 'right';
      c.font = `10px ${t.fontFamily}`;
      let statusTxt: string;
      let statusCol: string;
      if (p.cleared) { statusTxt = 'SHATTERED'; statusCol = 'rgba(120,220,140,0.7)'; }
      else if (p.breached) { statusTxt = `${p.remaining}/${p.total} LEFT`; statusCol = '#FF7A3C'; }
      else { statusTxt = `+${p.rewardScore}`; statusCol = 'rgba(255,215,0,0.85)'; }
      c.fillStyle = statusCol;
      c.fillText(statusTxt, panelX + panelW - padX, ry + 4);
      c.textAlign = 'left';
    }

    // ---- Screen-edge chevrons toward any room still standing ----
    const cxMid = this.canvas.width / 2;
    const cyMid = this.canvas.height / 2;
    const margin = 54;
    for (const p of pockets) {
      if (p.cleared) continue;
      const [sx, sy] = this.worldToScreen(p.cx, p.cy);
      const onScreen = sx > 0 && sx < this.canvas.width && sy > 0 && sy < this.canvas.height;
      if (onScreen) continue; // visible already — no arrow needed
      const ang = Math.atan2(sy - cyMid, sx - cxMid);
      const ex = cxMid + Math.cos(ang) * (cxMid - margin);
      const ey = cyMid + Math.sin(ang) * (cyMid - margin);
      const col = p.breached ? '#FF4500' : '#FFD700';
      const pulse = 0.6 + 0.4 * Math.sin(this.time * 5 + p.cx);
      c.save();
      c.translate(ex, ey);
      c.rotate(ang);
      c.globalAlpha = pulse;
      c.fillStyle = col;
      c.shadowColor = col;
      c.shadowBlur = 10;
      c.beginPath();
      c.moveTo(13, 0);
      c.lineTo(-7, -8);
      c.lineTo(-7, 8);
      c.closePath();
      c.fill();
      c.restore();
    }

    c.restore();
  }

  // ========================
  // WAVE OVERLAYS
  // ========================

  /** WAVE INTRO — fast cinematic strike card. `elapsed` = seconds since the card
   *  became visible, `remaining` = seconds until the wave goes live. */
  drawWaveIntro(
    wave: Wave, elapsed: number, remaining: number,
    info: { tier: number; beastWindow?: boolean },
  ) {
    const chips: string[] = [];
    if (info.tier > 1) chips.push(`+${Math.round(SKIRMISH_TIERS.XP_PER_TIER * (info.tier - 1) * 100)}% VETERAN XP`);
    if (info.beastWindow) chips.push('☠ BEAST HUNTING GROUND');
    this.drawIntroCard({
      elapsed, remaining,
      kicker: info.tier > 0 ? `WORLD TIER ${info.tier}` : 'INCOMING ASSAULT',
      big: `WAVE ${wave.number}`,
      title: wave.name,
      sub: wave.subtitle,
      accent: info.tier >= SKIRMISH_TIERS.BEAST_TIER ? '#FF2A6D' : '#E8231B',
      chips,
      countdown: true,
    });
  }

  /** BOSS INTRO — the same strike card in its blood-red APEX TARGET variant. */
  drawBossIntro(bossName: string, elapsed: number, remaining: number) {
    this.drawIntroCard({
      elapsed, remaining,
      kicker: '☠ APEX TARGET',
      big: bossName,
      title: '',
      sub: 'BREAK THE ARMOUR. DEVOUR THE CORE.',
      accent: '#FF3355',
      chips: [],
      countdown: true,
      danger: true,
    });
  }

  drawWaveClear(wave: Wave, progress: number, bonusScore: number) {
    const dur = GAME_CONSTANTS.WAVE_CLEAR_DURATION;
    const p = Math.max(0, Math.min(1, progress));
    this.drawIntroCard({
      elapsed: p * dur,
      remaining: (1 - p) * dur,
      kicker: `WAVE ${wave.number}`,
      big: 'CLEARED',
      title: '',
      sub: '', // Score bonus hidden; preserve the wave-clear cue.
      accent: '#FFC21A',
      chips: [],
      compact: true,
    });
  }

  /** Shared strike-card renderer for wave intro / boss intro / wave clear.
   *  Slanted dark band snaps open (0.16s), the headline SLAMS in with a
   *  chromatic split, the name line slides in, then the whole card snaps shut
   *  over the last 0.22s. Only the band is opaque — the arena stays visible. */
  private drawIntroCard(o: {
    elapsed: number; remaining: number;
    kicker: string; big: string; title: string; sub: string;
    accent: string; chips: string[];
    countdown?: boolean; danger?: boolean; compact?: boolean;
  }) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const s = uiScale(w, h);
    const e = Math.max(0, o.elapsed);
    const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
    const OPEN = 0.16;
    const SHUT = 0.22;
    const pin = clamp01(e / OPEN);
    const easeIn = 1 - Math.pow(1 - pin, 3);
    const pout = o.remaining < SHUT ? 1 - o.remaining / SHUT : 0;
    const easeOut = pout * pout;
    const alpha = 1 - easeOut;
    if (alpha <= 0.01) return;

    const cx = w / 2;
    const cy = h * (o.compact ? 0.36 : 0.40);
    const bandFull = (o.compact ? 108 : 150) * s;
    const bandH = bandFull * easeIn * (1 - easeOut * 0.85);
    const tilt = 14 * s;
    const top = cy - bandH / 2;
    const bot = cy + bandH / 2;

    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';

    // 1. Soft scene dim (never a black-out — the arena keeps reading underneath).
    c.fillStyle = `rgba(0,0,0,${(o.danger ? 0.42 : 0.26) * alpha * easeIn})`;
    c.fillRect(0, 0, w, h);

    // 2. The band — a slightly tilted slab.
    c.beginPath();
    c.moveTo(0, top + tilt);
    c.lineTo(w, top - tilt);
    c.lineTo(w, bot - tilt);
    c.lineTo(0, bot + tilt);
    c.closePath();
    const bg = c.createLinearGradient(0, top, 0, bot);
    bg.addColorStop(0, o.danger ? 'rgba(28,2,6,0.94)' : 'rgba(10,6,8,0.92)');
    bg.addColorStop(0.5, o.danger ? 'rgba(48,4,10,0.95)' : 'rgba(24,10,12,0.94)');
    bg.addColorStop(1, o.danger ? 'rgba(28,2,6,0.94)' : 'rgba(10,6,8,0.92)');
    c.fillStyle = bg;
    c.fill();
    // Impact flash inside the band on the slam.
    if (e < 0.12) {
      c.fillStyle = `rgba(255,240,230,${(1 - e / 0.12) * 0.45 * alpha})`;
      c.fill();
    }

    // 3. Accent rules — sweep out from centre along the band edges.
    const sweep = clamp01((e - 0.04) / 0.22);
    const half = (w / 2 + tilt) * (1 - Math.pow(1 - sweep, 3));
    const edgeY = (x: number, yLeft: number, yRight: number) => yLeft + (yRight - yLeft) * (x / w);
    c.strokeStyle = this.hexA(o.accent, 0.95 * alpha);
    c.lineWidth = Math.max(2, 3 * s);
    c.beginPath();
    c.moveTo(cx - half, edgeY(cx - half, top + tilt, top - tilt));
    c.lineTo(cx + half, edgeY(cx + half, top + tilt, top - tilt));
    c.moveTo(cx - half, edgeY(cx - half, bot + tilt, bot - tilt));
    c.lineTo(cx + half, edgeY(cx + half, bot + tilt, bot - tilt));
    c.stroke();

    // Content slides out left as the card shuts.
    const exitX = -easeOut * 140 * s;
    const fitSize = (text: string, weight: string, size: number, spacing: number, maxW: number) => {
      c.font = `${weight} ${size}px "Teko", "Impact", sans-serif`;
      (c as any).letterSpacing = `${spacing}px`;
      const mw = c.measureText(text).width;
      return mw > maxW && mw > 0 ? size * (maxW / mw) : size;
    };

    // 4. Kicker — small accent label riding the top edge of the band.
    if (o.kicker && bandH > 20 * s) {
      const ks = fitSize(o.kicker, '600', 20 * s, 5 * s, w * 0.8);
      c.font = `600 ${ks}px "Teko", "Impact", sans-serif`;
      (c as any).letterSpacing = `${5 * s}px`;
      const kw = c.measureText(o.kicker).width + 26 * s;
      const ky = top - 2 * s;
      c.globalAlpha = alpha * clamp01((e - 0.05) / 0.12);
      c.fillStyle = o.accent;
      c.fillRect(cx - kw / 2 + exitX, ky - ks * 0.62, kw, ks * 0.98);
      c.fillStyle = '#0B0607';
      c.fillText(o.kicker, cx + exitX + 2.5 * s, ky + ks * 0.2);
      c.globalAlpha = 1;
    }

    // 5. Headline — SLAMS from 1.7× with an overshoot and a chromatic split.
    const slamP = clamp01(e / 0.2);
    // 1.7× → 0.94× (overshoot) on the slam, then settles back to 1× over 0.1s.
    const settle = slamP < 1
      ? 1.7 - 0.76 * (1 - Math.pow(1 - slamP, 3))
      : 0.94 + 0.06 * clamp01((e - 0.2) / 0.1);
    const bigBase = (o.compact ? 78 : (o.title ? 96 : 104)) * s;
    const bigSize = fitSize(o.big, '700', bigBase, 4 * s, w * 0.88);
    const bigY = o.title ? cy + bigSize * 0.18 : cy + bigSize * 0.3;
    c.save();
    c.translate(cx + exitX, bigY - bigSize * 0.3);
    c.scale(settle, settle);
    c.font = `700 ${bigSize}px "Teko", "Impact", sans-serif`;
    (c as any).letterSpacing = `${4 * s}px`;
    const split = (1 - slamP) * 16 * s + 1.5 * s;
    c.globalAlpha = alpha * Math.min(1, slamP * 3) * 0.55;
    c.fillStyle = o.accent;
    c.fillText(o.big, -split, bigSize * 0.3);
    c.fillStyle = '#4FD8FF';
    c.globalAlpha *= 0.55;
    c.fillText(o.big, split, bigSize * 0.3);
    c.globalAlpha = alpha * Math.min(1, slamP * 3);
    c.shadowColor = o.accent;
    c.shadowBlur = 22 * s;
    c.fillStyle = '#F6EFEA';
    c.fillText(o.big, 0, bigSize * 0.3);
    c.shadowBlur = 0;
    c.restore();

    // 6. Name line — slides in from the right just after the slam.
    if (o.title) {
      const tp = clamp01((e - 0.1) / 0.18);
      const tEase = 1 - Math.pow(1 - tp, 3);
      const ts = fitSize(o.title.toUpperCase(), '500', 30 * s, 7 * s, w * 0.86);
      c.font = `500 ${ts}px "Teko", "Impact", sans-serif`;
      (c as any).letterSpacing = `${7 * s}px`;
      c.globalAlpha = alpha * tp;
      c.fillStyle = this.hexA(o.accent, 1);
      c.fillText(o.title.toUpperCase(), cx + exitX + (1 - tEase) * 90 * s, bigY + ts * 0.95);
      c.globalAlpha = 1;
    }

    // 7. Subtitle under the band.
    if (o.sub) {
      const sp = clamp01((e - 0.16) / 0.2);
      const ss = fitSize(o.sub.toUpperCase(), '400', 21 * s, 3 * s, w * 0.9);
      c.font = `400 ${ss}px "Teko", "Impact", sans-serif`;
      (c as any).letterSpacing = `${3 * s}px`;
      c.globalAlpha = alpha * sp;
      c.fillStyle = o.compact ? '#FFF4D6' : 'rgba(236,226,222,0.78)';
      c.fillText(o.sub.toUpperCase(), cx + exitX, bandFull / 2 + cy + tilt + ss * 1.25);
      c.globalAlpha = 1;
    }

    // 8. Info chips.
    if (o.chips.length) {
      const cp = clamp01((e - 0.22) / 0.18);
      const fs = 17 * s;
      c.font = `600 ${fs}px "Teko", "Impact", sans-serif`;
      (c as any).letterSpacing = `${2 * s}px`;
      const padX = 12 * s;
      const gap = 10 * s;
      const widths = o.chips.map(t => c.measureText(t).width + padX * 2);
      const total = widths.reduce((a, b) => a + b, 0) + gap * (o.chips.length - 1);
      let x = cx - total / 2 + exitX;
      const y = cy + bandFull / 2 + tilt + 21 * s * 1.25 + 18 * s;
      c.globalAlpha = alpha * cp;
      for (let i = 0; i < o.chips.length; i++) {
        const cw = widths[i];
        c.fillStyle = 'rgba(10,6,8,0.82)';
        c.fillRect(x, y - fs * 0.78, cw, fs * 1.12);
        c.strokeStyle = this.hexA(o.accent, 0.8);
        c.lineWidth = Math.max(1, 1.5 * s);
        c.strokeRect(x, y - fs * 0.78, cw, fs * 1.12);
        c.fillStyle = '#F2E6E0';
        c.fillText(o.chips[i], x + cw / 2 + s, y + fs * 0.12);
        x += cw + gap;
      }
      c.globalAlpha = 1;
    }

    // 9. Countdown fuse — burns down along the band's bottom edge until the wave goes live.
    if (o.countdown && bandH > 30 * s) {
      const total = Math.max(0.001, o.remaining + e);
      const frac = clamp01(o.remaining / total);
      const fw = w * 0.32;
      const fy = bot - 9 * s;
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(cx - fw / 2 + exitX, fy, fw, 3 * s);
      c.fillStyle = this.hexA(o.accent, 0.95 * alpha);
      c.fillRect(cx - (fw * frac) / 2 + exitX, fy, fw * frac, 3 * s);
    }

    (c as any).letterSpacing = '0px';
    c.restore();
  }

  // ========================
  // EFFECTS
  // ========================

  drawBloodlustVignette(intensity: number) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const gradient = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.7);
    gradient.addColorStop(0, 'transparent');
    gradient.addColorStop(1, `rgba(255, 0, 0, ${0.18 * intensity})`);
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  }

  drawSpeedLines(player: Player) {
    if (!player.bloodlustActive && !player.isRampage && !player.isPinballStrike && !player.pinballCharged) return;
    const c = this.ctx;
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    const count = PLAYER_BLOODLUST_VISUAL.speedLineCount;

    // Phase 37 — speed line color shifts with momentum state
    c.strokeStyle = player.isPinballStrike ? '#FF2200' : (player.pinballCharged ? '#FF4400' : (player.isRampage ? '#FF6600' : PLAYER_BLOODLUST_VISUAL.speedLineColor));
    c.lineWidth = player.isPinballStrike ? 2.5 : (player.pinballCharged ? 2.2 : (player.isRampage ? 2 : 1.5));

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + this.time * 0.5;
      const innerR = Math.min(this.canvas.width, this.canvas.height) * 0.35;
      const outerR = innerR + 60 + Math.sin(this.time * 3 + i) * 25;
      c.globalAlpha = 0.1 + Math.sin(this.time * 4 + i * 0.5) * 0.1;
      c.beginPath();
      c.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      c.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  // Top-speed cruise cue — distinct cool-toned FOV/speed-line effect at max forward velocity.
  // Ramps in over ~0.25s so brief top-speed taps don't strobe.
  drawTopSpeedCue(player: Player) {
    if (!player.atTopSpeed) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const ramp = Math.min(1, player.topSpeedTimer / 0.25); // ease-in

    // Velocity-aligned forward streaks converging toward travel direction
    const speed = Math.sqrt(player.vx * player.vx + player.vy * player.vy);
    const dir = speed > 0.001 ? Math.atan2(player.vy, player.vx) : 0;
    const count = 14;
    c.strokeStyle = '#9FE8FF';
    c.lineWidth = 1.5;
    const innerR = Math.min(w, h) * 0.32;
    for (let i = 0; i < count; i++) {
      // Bias streaks toward the direction of travel for a sense of rushing speed
      const spread = (i / count) * Math.PI * 2;
      const angle = spread + this.time * 0.8;
      const dirBias = Math.cos(angle - dir); // 1 ahead, -1 behind
      const len = 40 + Math.max(0, dirBias) * 70 + Math.sin(this.time * 6 + i) * 14;
      const outerR = innerR + len;
      c.globalAlpha = ramp * (0.06 + Math.max(0, dirBias) * 0.16);
      c.beginPath();
      c.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      c.lineTo(cx + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
      c.stroke();
    }

    // Cool edge vignette pulse (FOV-widening feel) — hugs screen edges, leaves center clear
    const vigAlpha = ramp * (0.16 + Math.sin(this.time * 5) * 0.04);
    const vig = c.createRadialGradient(cx, cy, Math.min(w, h) * 0.34, cx, cy, Math.max(w, h) * 0.62);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.75, `rgba(80, 190, 255, ${vigAlpha * 0.35})`);
    vig.addColorStop(1, `rgba(120, 220, 255, ${vigAlpha})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
  }

  /**
   * KILLSTREAK CALLOUT — a hard-hitting centred announcement.
   * Three-stage envelope: an overshooting punch-in, a held beat, then a fast
   * fade-and-drift out. A chromatic split on the headline and a pair of
   * sweeping rules keep it reading as brutal machinery rather than a UI toast.
   */
  drawKillstreakCallout(text: string, sub: string, color: string, timer: number, duration: number) {
    if (timer <= 0 || !text) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const elapsed = duration - timer;
    const t = Math.max(0, Math.min(1, elapsed / Math.max(0.001, duration)));

    // --- Envelope ---
    const punchT = Math.min(1, elapsed / 0.22);
    // Overshoot then settle (back-out easing)
    const back = 1 + 2.2 * Math.pow(1 - punchT, 3) - 1.4 * Math.pow(1 - punchT, 2);
    const scale = 0.55 + 0.45 * back;
    const outT = Math.max(0, (t - 0.72) / 0.28);
    const alpha = Math.min(1, punchT * 1.4) * (1 - outT * outT);
    if (alpha <= 0.001) return;

    const cx = w / 2;
    const cy = h * 0.34 - outT * 26; // drifts up as it leaves

    c.save();
    c.globalAlpha = alpha;
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    // --- Backing scrim: a soft horizontal band so the text never fights the arena ---
    const bandH = 132 * scale;
    const grad = c.createLinearGradient(0, cy - bandH / 2, 0, cy + bandH / 2);
    grad.addColorStop(0, 'rgba(8,4,10,0)');
    grad.addColorStop(0.5, 'rgba(8,4,10,0.62)');
    grad.addColorStop(1, 'rgba(8,4,10,0)');
    c.fillStyle = grad;
    c.fillRect(0, cy - bandH / 2, w, bandH);

    c.translate(cx, cy);
    c.scale(scale, scale);

    // --- Sweeping rules that snap outward with the punch ---
    const ruleW = 210 * Math.min(1, punchT * 1.15);
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.globalAlpha = alpha * 0.85;
    c.beginPath();
    c.moveTo(-ruleW, -34); c.lineTo(ruleW, -34);
    c.moveTo(-ruleW, 34);  c.lineTo(ruleW, 34);
    c.stroke();

    // --- Headline with a chromatic split that tightens as it settles ---
    const split = 5 * (1 - punchT) + 1.1;
    c.font = `bold ${52}px ${UI_THEME.fontFamily}`;
    c.globalAlpha = alpha * 0.55;
    c.fillStyle = '#00E5FF';
    c.fillText(text, -split, 0);
    c.fillStyle = '#FF2E63';
    c.fillText(text, split, 0);

    c.globalAlpha = alpha;
    c.shadowColor = color;
    c.shadowBlur = 26;
    c.fillStyle = '#FFFFFF';
    c.fillText(text, 0, 0);
    c.shadowBlur = 0;

    // --- Subtitle ---
    if (sub) {
      c.font = `bold 14px ${UI_THEME.fontFamily}`;
      c.fillStyle = color;
      c.globalAlpha = alpha * 0.9;
      c.fillText(sub, 0, 52);
    }

    c.restore();
  }

  /**
   * STREAK METER — a slim countdown pip near the top edge showing the live
   * streak and how long you have left to extend it. Only shown once a streak
   * is genuinely running, so it stays out of the way the rest of the time.
   */
  drawStreakMeter(count: number, remaining: number, window: number, color: string) {
    if (count < 3 || remaining <= 0) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const frac = Math.max(0, Math.min(1, remaining / Math.max(0.001, window)));
    const barW = 132;
    const x = w / 2 - barW / 2;
    const y = 18;

    c.save();
    // Urgency: the pip flashes as the window runs out.
    const urgent = frac < 0.3;
    const pulse = urgent ? 0.55 + 0.45 * Math.abs(Math.sin(performance.now() / 90)) : 1;
    c.globalAlpha = 0.9 * pulse;

    c.fillStyle = 'rgba(6,4,9,0.7)';
    c.fillRect(x - 1, y - 1, barW + 2, 6);
    c.fillStyle = urgent ? '#FF3355' : color;
    c.fillRect(x, y, barW * frac, 4);

    c.textAlign = 'center';
    c.textBaseline = 'top';
    c.font = `bold 13px ${UI_THEME.fontFamily}`;
    c.fillStyle = urgent ? '#FF3355' : color;
    c.shadowColor = color;
    c.shadowBlur = 8;
    c.fillText(`${count} STREAK`, w / 2, y + 9);
    c.shadowBlur = 0;
    c.restore();
  }

  drawSlowmoOverlay(timeScale: number) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const intensity = 1 - timeScale; // 0 at normal speed, ~0.75 at max slow

    // Desaturation/dark vignette
    const vigAlpha = intensity * 0.25;
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w * 0.6);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.7, `rgba(0, 0, 30, ${vigAlpha * 0.5})`);
    vig.addColorStop(1, `rgba(0, 0, 20, ${vigAlpha})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // Chromatic aberration-style edge tint
    const edgeAlpha = intensity * 0.15;
    c.fillStyle = `rgba(100, 0, 0, ${edgeAlpha})`;
    c.fillRect(0, 0, 3, h);
    c.fillRect(w - 3, 0, 3, h);
    c.fillStyle = `rgba(0, 0, 100, ${edgeAlpha})`;
    c.fillRect(0, 0, w, 3);
    c.fillRect(0, h - 3, w, 3);

    // "TIME FRACTURE" text flash
    if (intensity > 0.5) {
      const pulse = 0.3 + Math.sin(this.time * 8) * 0.2;
      c.globalAlpha = pulse * intensity;
      c.textAlign = 'center';
      c.font = `bold 14px ${UI_THEME.fontFamily}`;
      c.fillStyle = '#FF4444';
      c.fillText('◈ TIME FRACTURE ◈', w / 2, h * 0.08);
      c.globalAlpha = 1;
    }
  }

  // C12 — Off-screen threat indicators. Dangerous enemies (Wraith, Infiltrator, Jennifer) that
  // slip off the screen edge get a directional arrow pinned to the viewport border pointing at them.
  // A Wraith mid-AMBUSH gets a high-contrast, fast-pulsing marker so the off-screen lunge is readable.
  drawOffscreenThreats(enemies: Enemy[]) {
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const cx = cw / 2, cy = ch / 2;
    const edge = 46;             // px inset from the viewport border where arrows ride
    const offPad = 36;           // treat as off-screen once within this band of the edge
    const halfW = cw / 2 - edge, halfH = ch / 2 - edge;

    for (const e of enemies) {
      if (!e.alive) continue;
      const isWraith = e.type === EnemyType.WRAITH;
      const isJen = e.type === EnemyType.JENNIFER;
      const isInf = e.type === EnemyType.INFILTRATOR;
      const isPainted = !!(e.sonarMark && e.sonarMark > 0);
      if (!isWraith && !isJen && !isInf && !isPainted) continue;

      const [sx, sy] = this.worldToScreen(e.x, e.y);
      const onScreen = sx > offPad && sx < cw - offPad && sy > offPad && sy < ch - offPad;
      if (onScreen) continue;

      let dx = sx - cx, dy = sy - cy;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      // Project onto the inset rectangle border.
      const scale = Math.min(
        halfW / Math.max(1e-3, Math.abs(dx)),
        halfH / Math.max(1e-3, Math.abs(dy)),
      );
      const ax = cx + dx * scale;
      const ay = cy + dy * scale;

      const ambush = isWraith && e.aiState === AiState.AMBUSH;
      const color = isJen ? '#FF2222' : isInf ? '#C488FF' : isWraith ? '#2DD4BF' : '#00E5D0';
      const pulse = 0.55 + 0.45 * Math.sin(this.time * (ambush || isJen ? 13 : 6));
      const ang = Math.atan2(dy, dx);
      const size = (ambush ? 15 : isJen ? 14 : 11) * (ambush ? (0.9 + pulse * 0.25) : 1);

      c.save();
      c.translate(ax, ay);
      // soft halo so it reads over busy backgrounds
      const halo = c.createRadialGradient(0, 0, 0, 0, 0, size * 2.4);
      halo.addColorStop(0, this.hexA(color, (ambush ? 0.5 : 0.32) * pulse));
      halo.addColorStop(1, this.hexA(color, 0));
      c.fillStyle = halo;
      c.beginPath(); c.arc(0, 0, size * 2.4, 0, Math.PI * 2); c.fill();

      c.rotate(ang);
      // arrowhead pointing outward toward the threat
      c.beginPath();
      c.moveTo(size, 0);
      c.lineTo(-size * 0.7, size * 0.72);
      c.lineTo(-size * 0.7, -size * 0.72);
      c.closePath();
      c.fillStyle = this.hexA(color, 0.55 + 0.45 * pulse);
      c.fill();
      c.lineWidth = ambush ? 2.4 : 1.4;
      c.strokeStyle = ambush ? '#FFFFFF' : this.hexA(color, 0.9);
      c.stroke();
      c.restore();
    }
  }

  // small helper — hex (#RRGGBB) + alpha → rgba()
  private hexA(hex: string, a: number): string {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a))})`;
  }

  /** Phase 3 — Draw council location markers on the world floor.
   *  DORMANT councils get a subtle pulsing ring; ACTIVE get a brighter one.
   *  CLEARED councils get a faded skull. */
  drawCouncilMarkers(councils: { x: number; y: number; state: string; name: string }[]) {
    const c = this.ctx;
    const z = this.zoom;
    for (const council of councils) {
      const [sx, sy] = this.worldToScreen(council.x, council.y);
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 4);
      const radius = 40 * z;

      if (council.state === 'CLEARED') {
        c.globalAlpha = 0.15;
        c.font = `bold ${Math.round(24 * z)}px ${UI_THEME.fontFamily}`;
        c.fillStyle = '#FFD700';
        c.textAlign = 'center';
        c.fillText('☠', sx, sy + 8 * z);
        c.globalAlpha = 1;
        continue;
      }

      const isDormant = council.state === 'DORMANT';
      const color = isDormant ? 'rgba(255, 100, 0, 0.2)' : 'rgba(255, 69, 0, 0.45)';
      const glowA = isDormant ? 0.08 + pulse * 0.06 : 0.2 + pulse * 0.15;

      // Glow ring
      c.beginPath();
      c.arc(sx, sy, radius * (1 + pulse * 0.1), 0, Math.PI * 2);
      c.strokeStyle = color;
      c.lineWidth = isDormant ? 1.5 : 2.5;
      c.stroke();

      // Inner glow
      const glow = c.createRadialGradient(sx, sy, 0, sx, sy, radius * 1.8);
      glow.addColorStop(0, `rgba(255, 69, 0, ${glowA})`);
      glow.addColorStop(1, 'rgba(255, 69, 0, 0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(sx, sy, radius * 1.8, 0, Math.PI * 2);
      c.fill();

      // Label (only when close enough to see)
      if (radius > 15) {
        c.font = `bold ${Math.round(8 * z)}px ${UI_THEME.fontFamily}`;
        c.fillStyle = isDormant ? 'rgba(255,255,255,0.2)' : 'rgba(255, 69, 0, 0.7)';
        c.textAlign = 'center';
        c.fillText(council.name, sx, sy - radius - 4 * z);
      }
    }
  }

  // ===== SECOND COURSE / SC-1 — SALVAGE BANKING (world-space, diegetic) =====

  /** Salvage BANK POINTS: fixed world pads where carried salvage is made safe.
   *  Drawn on the floor beneath entities. A hexagonal deposit pad with a tier
   *  ring; the one the player is parked on lights up and pulses a deposit ring. */
  drawSkirmishBankPoints(points: { x: number; y: number; tier: string; pulse: number }[], nearIndex: number, bankPulse: number) {
    const c = this.ctx;
    const z = this.zoom;
    for (let i = 0; i < points.length; i++) {
      const bp = points[i];
      const [sx, sy] = this.worldToScreen(bp.x, bp.y);
      const active = i === nearIndex;
      const rad = 200 * z; // matches GC.SKIRM_BANK_RADIUS
      const pulse = 0.5 + 0.5 * Math.sin(bp.pulse * 2.2);
      const tierCol = bp.tier === 'FRONT' ? '#FF3355' : bp.tier === 'DEEP' ? '#FFB703' : '#39ff8a';

      // Proximity field — faint radial so the player can see the safe radius.
      const field = c.createRadialGradient(sx, sy, 0, sx, sy, rad);
      field.addColorStop(0, active ? 'rgba(57,255,138,0.12)' : 'rgba(57,255,138,0.04)');
      field.addColorStop(1, 'rgba(57,255,138,0)');
      c.fillStyle = field;
      c.beginPath();
      c.arc(sx, sy, rad, 0, Math.PI * 2);
      c.fill();

      // Hexagonal pad.
      const pr = (active ? 30 : 24) * z * (1 + (active ? pulse * 0.06 : 0));
      c.save();
      c.translate(sx, sy);
      c.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (Math.PI / 3) * k - Math.PI / 2;
        const px = Math.cos(a) * pr, py = Math.sin(a) * pr;
        if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = active ? 'rgba(57,255,138,0.22)' : 'rgba(20,30,26,0.55)';
      c.fill();
      c.strokeStyle = tierCol;
      c.lineWidth = (active ? 2.6 : 1.6) * z;
      c.globalAlpha = active ? 0.9 : 0.5;
      c.stroke();
      c.globalAlpha = 1;

      // Tier glyph in the middle.
      c.fillStyle = tierCol;
      c.font = `bold ${Math.round(14 * z)}px ${UI_THEME.fontFamily}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = active ? 1 : 0.6;
      c.fillText('▼', 0, 0);
      c.globalAlpha = 1;
      c.restore();

      // Deposit ring — expands while actively banking on this pad.
      if (active && bankPulse > 0.02) {
        const rr = pr + (18 + bankPulse * 40) * z;
        c.beginPath();
        c.arc(sx, sy, rr, 0, Math.PI * 2);
        c.strokeStyle = `rgba(57,255,138,${0.5 * bankPulse})`;
        c.lineWidth = 3 * z;
        c.stroke();
      }

      // Label when close enough to read.
      if (pr > 14) {
        c.font = `bold ${Math.round(8 * z)}px ${UI_THEME.fontFamily}`;
        c.fillStyle = active ? tierCol : 'rgba(255,255,255,0.28)';
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        c.fillText('SALVAGE BANK', sx, sy - pr - 6 * z);
      }
    }
  }

  /** SALVAGE MOTES: glowing collectible bits scattered from skirmish kills. */
  drawSalvageMotes(motes: { x: number; y: number; vx?: number; vy?: number; value: number; born: number }[], now: number, _attractor?: { x: number; y: number }) {
    if (!motes.length) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    for (const m of motes) {
      const [sx, sy] = this.worldToScreen(m.x, m.y);
      const age = now - m.born;
      // Fade out over the final 3s of the 16s lifetime.
      const fade = age > 13 ? Math.max(0, 1 - (age - 13) / 3) : 1;
      const tw = 0.7 + 0.3 * Math.sin(now * 8 + m.x * 0.05);
      const r = (3 + Math.min(3, m.value * 0.3)) * z;
      const speed = Math.hypot(m.vx ?? 0, m.vy ?? 0);
      if (speed > 80) {
        const nx = (m.vx ?? 0) / speed, ny = (m.vy ?? 0) / speed;
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.strokeStyle = `rgba(255,238,176,${0.34 * fade * tw})`;
        c.lineWidth = Math.max(1, r * 0.45);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx - nx * r * 4, sy - ny * r * 4);
        c.lineTo(sx, sy);
        c.stroke();
        c.restore();
      }
      const glow = c.createRadialGradient(sx, sy, 0, sx, sy, r * 3);
      glow.addColorStop(0, `rgba(255,183,3,${0.55 * fade * tw})`);
      glow.addColorStop(1, 'rgba(255,183,3,0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(sx, sy, r * 3, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(255,224,130,${fade})`;
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.fill();
      const glint = 0.5 + 0.5 * Math.sin(now * 12 + m.x * 0.03 + m.y * 0.02);
      c.fillStyle = `rgba(255,255,240,${0.35 * fade * glint})`;
      c.beginPath();
      c.arc(sx - r * 0.28, sy - r * 0.28, Math.max(0.8, r * 0.28), 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** CARRIED-SALVAGE TELL: a diegetic halo of orbiting motes around the player
   *  whose density scales with the at-risk carried pool. NO screen HUD — the
   *  player reads their stake straight off the chassis. Pops brighter on pickup. */
  drawCarriedSalvageAura(px: number, py: number, carried: number, pop: number) {
    if (carried < 1) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(px, py);
    const count = Math.max(1, Math.min(12, Math.round(carried / 12)));
    const baseR = 34 * z;
    const t = this.time;
    c.save();
    for (let i = 0; i < count; i++) {
      const a = t * 1.6 + (i / count) * Math.PI * 2;
      const wob = Math.sin(t * 3 + i) * 3 * z;
      const ox = sx + Math.cos(a) * (baseR + wob);
      const oy = sy + Math.sin(a) * (baseR + wob);
      const r = (1.6 + pop * 1.4) * z;
      const glow = c.createRadialGradient(ox, oy, 0, ox, oy, r * 3);
      glow.addColorStop(0, `rgba(255,183,3,${0.5 + pop * 0.4})`);
      glow.addColorStop(1, 'rgba(255,183,3,0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(ox, oy, r * 3, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(255,230,150,${0.85})`;
      c.beginPath();
      c.arc(ox, oy, r, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  /** COMBAT-SCALE WORLD TINT: a brief full-screen wash in the incoming set's tone
   *  when the fight tips. Transient TELL (not a persistent HUD), decays fast. */
  drawSkirmishScaleTint(flash: number, tone: string) {
    if (flash <= 0.01) return;
    const c = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    const [rr, gg, bb] = this.hexToRgb(tone);
    // Vignette-weighted wash so the centre stays readable.
    const grad = c.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 0.75);
    grad.addColorStop(0, `rgba(${rr},${gg},${bb},0)`);
    grad.addColorStop(1, `rgba(${rr},${gg},${bb},${0.28 * flash})`);
    c.save();
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    c.restore();
  }

  /** SC-1 DEATH PRE-PURCHASE panel (GAME_OVER menu UI — screen HUD is allowed on
   *  a menu). Shows the at-risk carried salvage and three boon cards to spend it
   *  on before the next run. Geometry MUST match GameEngine.prepurchaseButtonRects(). */
  drawSkirmishPrepurchase(
    rects: { x: number; y: number; w: number; h: number; opt: { id: string; label: string; desc: string; cost: number; kind: string; value: number } }[],
    carried: number, boughtId: string | null, bankPayout: number, mx: number, my: number,
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const first = rects[0];
    if (!first) return;
    const headY = first.y - 58;

    // Banked payout confirmation (safe salvage -> warbonds).
    c.textAlign = 'center';
    if (bankPayout > 0) {
      c.font = `bold 15px ${UI_THEME.fontFamily}`;
      c.fillStyle = '#39ff8a';
      c.fillText('BANKED SALVAGE SECURED', w / 2, headY - 26);
    }

    // Header — the at-risk carried pool.
    c.font = `bold 20px ${UI_THEME.fontFamily}`;
    c.fillStyle = '#FFB703';
    c.fillText(`UNBANKED SALVAGE: ${Math.round(carried)}`, w / 2, headY);
    c.font = `600 12px ${UI_THEME.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillText(boughtId ? 'BOON LOCKED IN FOR YOUR NEXT DEPLOYMENT' : 'SPEND IT NOW OR LOSE IT — PRE-BUY A NEXT-RUN EDGE', w / 2, headY + 20);

    for (const r of rects) {
      const opt = r.opt;
      const bought = boughtId === opt.id;
      const affordable = carried >= opt.cost && !boughtId;
      const hover = mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
      const dim = boughtId && !bought;

      c.save();
      c.globalAlpha = dim ? 0.35 : 1;
      // Card body.
      this.roundRect(c, r.x, r.y, r.w, r.h, 10);
      c.fillStyle = bought ? 'rgba(57,255,138,0.16)' : (affordable && hover) ? 'rgba(255,183,3,0.14)' : 'rgba(18,20,24,0.9)';
      c.fill();
      c.strokeStyle = bought ? '#39ff8a' : affordable ? '#FFB703' : 'rgba(255,255,255,0.18)';
      c.lineWidth = bought || (affordable && hover) ? 2.5 : 1.5;
      c.stroke();

      c.textAlign = 'left';
      c.font = `bold 15px ${UI_THEME.fontFamily}`;
      c.fillStyle = bought ? '#39ff8a' : affordable ? '#FFB703' : 'rgba(255,255,255,0.55)';
      c.fillText(opt.label, r.x + 16, r.y + 28);

      c.font = `600 12px ${UI_THEME.fontFamily}`;
      c.fillStyle = 'rgba(255,255,255,0.72)';
      c.fillText(opt.desc, r.x + 16, r.y + 50);

      c.font = `bold 13px ${UI_THEME.fontFamily}`;
      if (bought) {
        c.fillStyle = '#39ff8a';
        c.fillText('✓ LOCKED IN', r.x + 16, r.y + 76);
      } else {
        c.fillStyle = affordable ? '#FFB703' : 'rgba(255,90,90,0.85)';
        c.fillText(`COST ${opt.cost}`, r.x + 16, r.y + 76);
      }
      c.restore();
    }
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
  }

  /** SLICE G — end-of-run tally on GAME_OVER (menu UI). Waves, tier ladder,
   *  kills/devours, Veteran XP by source, tier unlock and lifetime XP. */

  // MISSION BLOCKOUT — Duel anchors. Subtle authored floor scars that mark where
  // Infiltrator duels are baited. Never UI clutter: low alpha, reads as ground geometry.
  drawDuelAnchors(anchors: { x: number; y: number; r: number; kind: 'OPEN' | 'CHOKE' }[]) {
    const c = this.ctx;
    const z = this.zoom;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2);
    c.save();
    for (const a of anchors) {
      const [sx, sy] = this.worldToScreen(a.x, a.y);
      const rr = a.r * z;

      // Faint dark stain beneath the scar so it beds into the floor
      const stain = c.createRadialGradient(sx, sy, 0, sx, sy, rr * 1.15);
      stain.addColorStop(0, 'rgba(20, 14, 12, 0.28)');
      stain.addColorStop(1, 'rgba(20, 14, 12, 0)');
      c.fillStyle = stain;
      c.beginPath();
      c.arc(sx, sy, rr * 1.15, 0, Math.PI * 2);
      c.fill();

      if (a.kind === 'OPEN') {
        // Open circular scar — a scratched ring, gently breathing
        c.strokeStyle = `rgba(200, 60, 30, ${0.10 + pulse * 0.06})`;
        c.lineWidth = 1.4 * z;
        c.setLineDash([6 * z, 5 * z]);
        c.beginPath();
        c.arc(sx, sy, rr * (0.9 + pulse * 0.04), 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
        // Inner crosshatch tick marks
        c.strokeStyle = 'rgba(160, 50, 25, 0.12)';
        c.lineWidth = 1 * z;
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI / 2) * i + Math.PI / 4;
          const ix = sx + Math.cos(ang) * rr * 0.35;
          const iy = sy + Math.sin(ang) * rr * 0.35;
          const ox = sx + Math.cos(ang) * rr * 0.62;
          const oy = sy + Math.sin(ang) * rr * 0.62;
          c.beginPath();
          c.moveTo(ix, iy);
          c.lineTo(ox, oy);
          c.stroke();
        }
      } else {
        // CHOKE — tighter bracketed mark, more claustrophobic framing
        c.strokeStyle = `rgba(210, 70, 35, ${0.12 + pulse * 0.07})`;
        c.lineWidth = 1.6 * z;
        const br = rr * 0.7;
        for (let i = 0; i < 4; i++) {
          const ang = (Math.PI / 2) * i + Math.PI / 4;
          const bx = sx + Math.cos(ang) * br;
          const by = sy + Math.sin(ang) * br;
          const t = 5 * z;
          // corner bracket
          c.beginPath();
          c.moveTo(bx - Math.cos(ang) * t, by - Math.sin(ang) * t);
          c.lineTo(bx, by);
          c.lineTo(bx - Math.sin(ang) * t, by + Math.cos(ang) * t);
          c.stroke();
        }
        c.strokeStyle = 'rgba(160, 50, 25, 0.10)';
        c.lineWidth = 1 * z;
        c.beginPath();
        c.arc(sx, sy, br, 0, Math.PI * 2);
        c.stroke();
      }
    }
    c.restore();
  }

  // MISSION BLOCKOUT — Story props. Non-colliding floor decals that carry the
  // distressed-notebook narrative (Bailey / Pa motif). Grimy, desaturated, hand-authored feel.
  drawMissionProps(props: { x: number; y: number; kind: string; rot: number; scale: number }[]) {
    const c = this.ctx;
    const z = this.zoom;
    for (const p of props) {
      const [sx, sy] = this.worldToScreen(p.x, p.y);
      const s = (p.scale || 1) * z;
      c.save();
      c.translate(sx, sy);
      c.rotate(p.rot || 0);

      switch (p.kind) {
        case 'WRECK': {
          // Burnt tank hulk silhouette lying in the floor
          c.fillStyle = 'rgba(18, 16, 15, 0.55)';
          c.beginPath();
          c.ellipse(0, 0, 30 * s, 20 * s, 0, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(38, 34, 30, 0.9)';
          c.beginPath();
          c.roundRect(-22 * s, -14 * s, 44 * s, 28 * s, 4 * s);
          c.fill();
          // turret ring
          c.fillStyle = 'rgba(24, 22, 20, 0.95)';
          c.beginPath();
          c.arc(0, 0, 9 * s, 0, Math.PI * 2);
          c.fill();
          // snapped barrel
          c.strokeStyle = 'rgba(28, 25, 22, 0.95)';
          c.lineWidth = 5 * s;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(26 * s, -6 * s);
          c.stroke();
          // rust/scorch highlights
          c.fillStyle = 'rgba(120, 55, 25, 0.20)';
          c.beginPath();
          c.arc(-8 * s, 4 * s, 6 * s, 0, Math.PI * 2);
          c.fill();
          break;
        }
        case 'BONES': {
          // Scattered bone pile — pale scratches
          c.strokeStyle = 'rgba(190, 180, 165, 0.5)';
          c.lineWidth = 2.4 * s;
          c.lineCap = 'round';
          const bones = [
            [-10, -6, 8, -10], [-4, 4, 10, 2], [2, -8, 6, 8], [-12, 6, -2, 10],
          ];
          for (const [x1, y1, x2, y2] of bones) {
            c.beginPath();
            c.moveTo(x1 * s, y1 * s);
            c.lineTo(x2 * s, y2 * s);
            c.stroke();
          }
          // a couple skull dots
          c.fillStyle = 'rgba(200, 190, 175, 0.45)';
          c.beginPath();
          c.arc(-6 * s, -2 * s, 3.5 * s, 0, Math.PI * 2);
          c.fill();
          break;
        }
        case 'SHRINE': {
          // Small marker/totem — a leaning slab with a scratched mark
          c.fillStyle = 'rgba(30, 28, 26, 0.85)';
          c.beginPath();
          c.moveTo(-8 * s, 12 * s);
          c.lineTo(-6 * s, -14 * s);
          c.lineTo(7 * s, -12 * s);
          c.lineTo(9 * s, 12 * s);
          c.closePath();
          c.fill();
          c.strokeStyle = 'rgba(200, 60, 30, 0.4)';
          c.lineWidth = 1.6 * s;
          c.beginPath();
          c.moveTo(-2 * s, -8 * s);
          c.lineTo(2 * s, 6 * s);
          c.moveTo(-4 * s, -1 * s);
          c.lineTo(5 * s, -1 * s);
          c.stroke();
          break;
        }
        case 'PA_MARKER': {
          // Distressed narrative mark — chalk/scratch note to "Pa". Notebook-era motif.
          c.strokeStyle = 'rgba(220, 210, 195, 0.42)';
          c.lineWidth = 1.4 * s;
          c.strokeRect(-16 * s, -12 * s, 32 * s, 24 * s);
          c.font = `italic ${Math.round(13 * s)}px ${UI_THEME.fontFamily}`;
          c.fillStyle = 'rgba(220, 210, 195, 0.5)';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('PA', 0, -1 * s);
          // scratched underline
          c.strokeStyle = 'rgba(200, 60, 30, 0.35)';
          c.beginPath();
          c.moveTo(-10 * s, 6 * s);
          c.lineTo(11 * s, 7 * s);
          c.stroke();
          break;
        }
        case 'SCORCH':
        default: {
          // Dark radial burn scar
          const g = c.createRadialGradient(0, 0, 0, 0, 0, 26 * s);
          g.addColorStop(0, 'rgba(10, 8, 7, 0.6)');
          g.addColorStop(0.6, 'rgba(20, 15, 12, 0.35)');
          g.addColorStop(1, 'rgba(20, 15, 12, 0)');
          c.fillStyle = g;
          c.beginPath();
          c.arc(0, 0, 26 * s, 0, Math.PI * 2);
          c.fill();
          // charred flecks
          c.fillStyle = 'rgba(60, 30, 15, 0.3)';
          for (let i = 0; i < 5; i++) {
            const ang = (Math.PI * 2 / 5) * i;
            c.beginPath();
            c.arc(Math.cos(ang) * 14 * s, Math.sin(ang) * 14 * s, 2.5 * s, 0, Math.PI * 2);
            c.fill();
          }
          break;
        }
      }
      c.restore();
    }
  }

  // HEALTH VFX — the HP bar is gone; health now reads entirely as on-screen damage:
  //   - claw-mark gouges raking across the view (fade in from ~60% HP)
  //   - glitchy horizontal screen-tear slices (from ~50% HP down)
  //   - a soft blurred/darkened border frame + red danger vignette (intensifies to 0%)
  // Everything scales continuously with HP so the player always feels their state.
  drawLowHpVignette(hpFraction: number) {
    if (hpFraction >= 0.6) return; // health VFX engages from mid-health downward
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = this.time;
    // dmg: 0 at 60% HP, 1 at 0% HP.  crit: 0 at 30% HP, 1 at 0% HP (frantic band).
    const dmg = Math.max(0, Math.min(1, 1 - hpFraction / 0.6));
    const crit = Math.max(0, Math.min(1, 1 - hpFraction / 0.3));

    c.save();

    // ---- 1. Soft "blurred" border frame (explicit edge gradients, no shadowBlur) ----
    const bw = Math.min(w, h) * (0.10 + 0.12 * dmg);
    const bA = 0.16 + 0.40 * dmg;
    let gg = c.createLinearGradient(0, 0, 0, bw);
    gg.addColorStop(0, `rgba(14,0,0,${bA})`); gg.addColorStop(1, 'rgba(14,0,0,0)');
    c.fillStyle = gg; c.fillRect(0, 0, w, bw);
    gg = c.createLinearGradient(0, h, 0, h - bw);
    gg.addColorStop(0, `rgba(14,0,0,${bA})`); gg.addColorStop(1, 'rgba(14,0,0,0)');
    c.fillStyle = gg; c.fillRect(0, h - bw, w, bw);
    gg = c.createLinearGradient(0, 0, bw, 0);
    gg.addColorStop(0, `rgba(14,0,0,${bA})`); gg.addColorStop(1, 'rgba(14,0,0,0)');
    c.fillStyle = gg; c.fillRect(0, 0, bw, h);
    gg = c.createLinearGradient(w, 0, w - bw, 0);
    gg.addColorStop(0, `rgba(14,0,0,${bA})`); gg.addColorStop(1, 'rgba(14,0,0,0)');
    c.fillStyle = gg; c.fillRect(w - bw, 0, bw, h);

    // ---- 2. Red danger vignette (pulse accelerates as HP drops) ----
    const pulseRate = 3 + crit * 8;
    const pulse = 0.5 + Math.sin(t * pulseRate) * 0.5;
    const vA = (0.12 + 0.30 * dmg) * (0.6 + 0.4 * pulse);
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.24, w / 2, h / 2, w * 0.66);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.6, `rgba(120,0,0,${vA * 0.4})`);
    vig.addColorStop(1, `rgba(80,0,0,${vA})`);
    c.fillStyle = vig; c.fillRect(0, 0, w, h);

    // ---- 3. Claw-mark gouges (seeded positions; more sets appear as HP falls) ----
    const clawA = 0.10 + 0.55 * dmg;
    const claws = [
      { x: w * 0.12, y: h * 0.16, ang: 1.05, len: h * 0.30, n: 3 },
      { x: w * 0.82, y: h * 0.10, ang: 1.25, len: h * 0.34, n: 4 },
      { x: w * 0.70, y: h * 0.66, ang: 0.92, len: h * 0.30, n: 3 },
      { x: w * 0.20, y: h * 0.62, ang: 1.35, len: h * 0.26, n: 3 },
    ];
    const clawSets = dmg > 0.5 ? claws.length : (dmg > 0.25 ? 3 : 2);
    c.lineCap = 'round';
    for (let ci = 0; ci < clawSets; ci++) {
      const cl = claws[ci];
      const dx = Math.cos(cl.ang), dy = Math.sin(cl.ang);
      const px = -dy, py = dx;
      const spacing = 10 + 6 * (ci % 2);
      for (let s = 0; s < cl.n; s++) {
        const off = (s - (cl.n - 1) / 2) * spacing;
        const bx = cl.x + px * off, by = cl.y + py * off;
        const shimmer = 0.85 + 0.15 * Math.sin(t * 4 + ci * 2 + s);
        c.strokeStyle = `rgba(18,0,0,${clawA * 0.9})`;
        c.lineWidth = 6;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + dx * cl.len, by + dy * cl.len); c.stroke();
        c.strokeStyle = `rgba(255,60,50,${clawA * 0.7 * shimmer})`;
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + dx * cl.len, by + dy * cl.len); c.stroke();
      }
    }

    // ---- 4. Screen-tear slices (chromatic glitch; mid-to-low HP) ----
    if (dmg > 0.18) {
      const ti = Math.max(0, Math.min(1, (dmg - 0.18) / 0.82));
      const tears = 2 + Math.floor(ti * 4);
      for (let i = 0; i < tears; i++) {
        const seed = i * 91.7;
        if (Math.sin(t * (10 + i * 3) + seed) < 0.35) continue; // flicker in/out
        const yy = (((Math.sin(seed * 1.7) * 0.5 + 0.5) * h) + t * (40 + i * 25)) % h;
        const sh = 2 + (Math.sin(seed) * 0.5 + 0.5) * 5 * ti;
        const shift = (Math.sin(t * 20 + seed) * 8 + 6) * ti;
        c.fillStyle = `rgba(0,0,0,${0.25 * ti})`;
        c.fillRect(0, yy, w, sh);
        c.fillStyle = `rgba(255,40,40,${0.16 * ti})`;
        c.fillRect(shift, yy - 1, w, 1.5);
        c.fillStyle = `rgba(40,220,255,${0.14 * ti})`;
        c.fillRect(-shift, yy + sh, w, 1.5);
      }
    }

    c.restore();
  }

  // PHASE 19A — Last-enemy-of-wave subtle intensity overlay. Slight darkened edge + pulsing
  // gold border tells the player "one left — close the kill."
  drawLastEnemyOverlay(intensity: number) {
    if (intensity <= 0.01) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const k = Math.min(1, intensity);

    // Subtle edge vignette
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.3, w / 2, h / 2, w * 0.65);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.7, `rgba(40, 30, 0, ${0.08 * k})`);
    vig.addColorStop(1, `rgba(20, 10, 0, ${0.2 * k})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // Pulsing gold border lines at top and bottom
    const pulse = 0.3 + Math.sin(this.time * 6) * 0.2;
    c.strokeStyle = `rgba(255, 215, 0, ${pulse * k})`;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, 2); c.lineTo(w, 2);
    c.moveTo(0, h - 2); c.lineTo(w, h - 2);
    c.stroke();
  }

  // PHASE 19A — Wave-clear zoom pulse overlay. Brief triumphant gold flash + expanding ring.
  drawWaveClearZoomOverlay(intensity: number) {
    if (intensity <= 0.01) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const k = Math.min(1, intensity);
    const cx = w / 2;
    const cy = h / 2;

    // Gold flash wash
    c.globalAlpha = 0.12 * k;
    c.fillStyle = '#FFD700';
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;

    // Expanding triumph ring
    const ringR = Math.min(w, h) * (0.2 + (1 - k) * 0.5);
    c.strokeStyle = `rgba(255, 215, 0, ${0.4 * k})`;
    c.lineWidth = 3 * k;
    c.beginPath();
    c.arc(cx, cy, ringR, 0, Math.PI * 2);
    c.stroke();
  }

  // PHASE 18 — clean cinematic framing for the CHOMP execution. A neutral vignette
  // and amber focus ring cue the kill without blood-colored framing.
  // `intensity` 0..1 ramps with the push-in so the framing eases in and out cleanly.
  drawChompOverlay(intensity: number) {
    if (intensity <= 0.001) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const k = Math.max(0, Math.min(1, intensity));

    // Tight, heavy vignette — darker and closer than the slow-mo one.
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.55);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.55, `rgba(12, 14, 18, ${0.28 * k})`);
    vig.addColorStop(1, `rgba(5, 7, 10, ${0.7 * k})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // Thin amber edge glint.
    c.fillStyle = `rgba(255, 185, 65, ${0.16 * k})`;
    c.fillRect(0, 0, 4, h);
    c.fillRect(w - 4, 0, 4, h);
    c.fillRect(0, 0, w, 4);
    c.fillRect(0, h - 4, w, 4);

    // Pulsing focus ring centered on the prey (camera keeps player—and the pinned prey—centered).
    const pulse = 0.5 + Math.sin(this.time * 18) * 0.5;
    const ringR = w * 0.12 * (1 + pulse * 0.06);
    c.save();
    c.globalAlpha = (0.25 + pulse * 0.25) * k;
    c.strokeStyle = '#FFC45C';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(w / 2, h / 2, ringR, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // "EXECUTION" cue.
    c.save();
    c.globalAlpha = (0.55 + pulse * 0.25) * k;
    c.textAlign = 'center';
    c.font = `bold 15px ${UI_THEME.fontFamily}`;
    (c as any).letterSpacing = '4px';
    c.fillStyle = '#FFC45C';
    c.fillText('◉ EXECUTION ◉', w / 2, h * 0.085);
    (c as any).letterSpacing = '0px';
    c.globalAlpha = 1;
    c.restore();
  }

  /**
   * Up-close predator JAW FRAME — chrome shark-teeth bite inward from the top and
   * bottom screen edges during a CHOMP execution, framing the kill like the HELL
   * SHOCK maw key art. The teeth snap deeper + brighter on each tearing beat
   * (driven by `snap`). At full intensity on an apex kill the jaws nearly meet.
   *
   *  intensity — overall chomp ramp (0..1), drives how far the teeth intrude.
   *  snap      — transient 0..1 spiked on each beat for the jaw-slam flash.
   *  apex      — true for the apex (Jennifer) execution: bigger, redder, sharper.
   */
  drawJawFrame(intensity: number, snap: number, apex: boolean) {
    const k = Math.max(0, Math.min(1, intensity));
    if (k <= 0.001) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const s = Math.max(0, Math.min(1, snap));

    // How far the teeth intrude from each edge. Snap adds a momentary deeper bite.
    const baseFrac = apex ? 0.205 : 0.165;
    const depth = h * (baseFrac * k + 0.055 * s);
    const gumThick = depth * 0.34;            // solid metal gum band at the very edge
    const teethSpan = depth - gumThick;       // triangular teeth length
    const toothCount = apex ? 11 : 13;        // apex = fewer, larger fangs
    const toothW = w / toothCount;

    // Throat gloom — a dark gradient bleeding in from top & bottom for depth.
    const throat = c.createLinearGradient(0, 0, 0, h);
    const ga = (0.5 * k + 0.18 * s);
    throat.addColorStop(0, `rgba(10,2,2,${ga})`);
    throat.addColorStop(depth / h, 'rgba(10,2,2,0)');
    throat.addColorStop(1 - depth / h, 'rgba(10,2,2,0)');
    throat.addColorStop(1, `rgba(10,2,2,${ga})`);
    c.fillStyle = throat;
    c.fillRect(0, 0, w, h);

    // Steel tooth gradient (top set): bright chrome at the gum → cool grey at the tip.
    const sheen = 0.85 + s * 0.15;
    const topGrad = c.createLinearGradient(0, 0, 0, depth);
    topGrad.addColorStop(0, `rgba(${Math.round(232 * sheen)},${Math.round(236 * sheen)},244,${0.92 * k + 0.08})`);
    topGrad.addColorStop(0.55, `rgba(190,196,208,${0.9 * k + 0.06})`);
    topGrad.addColorStop(1, `rgba(120,126,140,${0.88 * k})`);

    const rimRed = apex ? `rgba(255,40,30,${0.5 * k + 0.4 * s})` : `rgba(210,60,40,${0.32 * k + 0.3 * s})`;

    // --- TOP JAW ---
    c.save();
    // Gum band
    c.fillStyle = topGrad;
    c.fillRect(0, 0, w, gumThick);
    // Red gum glow line
    c.fillStyle = rimRed;
    c.fillRect(0, gumThick - 2, w, 3);
    // Teeth
    c.fillStyle = topGrad;
    c.strokeStyle = `rgba(60,64,74,${0.7 * k})`;
    c.lineWidth = 1;
    for (let i = 0; i < toothCount; i++) {
      const x0 = i * toothW;
      // Deterministic per-tooth length variety + subtle gnashing jitter.
      const vary = 0.78 + ((i * 37) % 13) / 13 * 0.34;
      const jitter = Math.sin(this.time * 11 + i * 1.7) * teethSpan * 0.04 * (0.4 + s);
      const tipY = gumThick + teethSpan * vary + jitter;
      const peakX = x0 + toothW / 2;
      c.beginPath();
      c.moveTo(x0 - 1, gumThick - 1);
      c.lineTo(x0 + toothW + 1, gumThick - 1);
      c.lineTo(peakX, tipY);
      c.closePath();
      c.fill();
      c.stroke();
      // Specular glint down the center of each fang.
      c.strokeStyle = `rgba(255,255,255,${0.28 * k + 0.25 * s})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(peakX, gumThick + 2);
      c.lineTo(peakX, tipY - teethSpan * 0.18);
      c.stroke();
      c.strokeStyle = `rgba(60,64,74,${0.7 * k})`;
      c.lineWidth = 1;
    }
    c.restore();

    // --- BOTTOM JAW (mirror) ---
    const botGrad = c.createLinearGradient(0, h - depth, 0, h);
    botGrad.addColorStop(0, `rgba(120,126,140,${0.88 * k})`);
    botGrad.addColorStop(0.45, `rgba(190,196,208,${0.9 * k + 0.06})`);
    botGrad.addColorStop(1, `rgba(${Math.round(232 * sheen)},${Math.round(236 * sheen)},244,${0.92 * k + 0.08})`);
    c.save();
    c.fillStyle = botGrad;
    c.fillRect(0, h - gumThick, w, gumThick);
    c.fillStyle = rimRed;
    c.fillRect(0, h - gumThick - 1, w, 3);
    c.fillStyle = botGrad;
    c.strokeStyle = `rgba(60,64,74,${0.7 * k})`;
    c.lineWidth = 1;
    for (let i = 0; i < toothCount; i++) {
      const x0 = i * toothW + toothW / 2; // offset so bottom fangs interlock with top
      const vary = 0.78 + ((i * 29 + 5) % 13) / 13 * 0.34;
      const jitter = Math.sin(this.time * 11 + i * 2.3 + 1) * teethSpan * 0.04 * (0.4 + s);
      const tipY = h - gumThick - teethSpan * vary - jitter;
      const peakX = x0 + toothW / 2;
      c.beginPath();
      c.moveTo(x0 - 1, h - gumThick + 1);
      c.lineTo(x0 + toothW + 1, h - gumThick + 1);
      c.lineTo(peakX, tipY);
      c.closePath();
      c.fill();
      c.stroke();
      c.strokeStyle = `rgba(255,255,255,${0.28 * k + 0.25 * s})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(peakX, h - gumThick - 2);
      c.lineTo(peakX, tipY + teethSpan * 0.18);
      c.stroke();
      c.strokeStyle = `rgba(60,64,74,${0.7 * k})`;
      c.lineWidth = 1;
    }
    c.restore();

    // Jaw-slam white flash across the whole frame on each beat.
    if (s > 0.01) {
      c.fillStyle = `rgba(255,${apex ? 220 : 240},230,${0.1 * s})`;
      c.fillRect(0, 0, w, h);
    }
  }

  /**
   * HYDRA GLAIVE SLICE FRAME — replaces the chrome jaw frame during a HYDRA
   * execution. There are no teeth on this hull: a screen-wide HOT LASER slash
   * cleaves diagonally across the viewport, flaring brighter on each cleave beat
   * (driven by `snap`). Cyan-white energy, bloom, and a searing core line.
   *
   *  intensity — execution ramp (0..1).
   *  snap      — transient 0..1 spiked on each cleave beat for the flare.
   *  apex      — true for apex prey: a second cross-slice + hotter core.
   */
  drawHydraSliceFrame(intensity: number, snap: number, apex: boolean) {
    const k = Math.max(0, Math.min(1, intensity));
    if (k <= 0.001) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const s = Math.max(0, Math.min(1, snap));

    // Cyan vignette pulling the eye to the centre cleave.
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.06, w / 2, h / 2, w * 0.6);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.6, `rgba(0, 20, 30, ${0.24 * k})`);
    vig.addColorStop(1, `rgba(0, 8, 14, ${0.66 * k})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // The slash geometry — a diagonal band across the whole screen. The core line
    // is razor-thin; a wide bloom glows around it. Snap widens + brightens it.
    const drawSlash = (angle: number, hotter: number) => {
      c.save();
      c.translate(w / 2, h / 2);
      c.rotate(angle);
      const span = Math.hypot(w, h);
      const bloom = (18 + 60 * k + 90 * s) * hotter;
      const g = c.createLinearGradient(0, -bloom, 0, bloom);
      g.addColorStop(0, 'rgba(0,229,255,0)');
      g.addColorStop(0.5, `rgba(90,240,255,${(0.30 + 0.5 * s) * k})`);
      g.addColorStop(1, 'rgba(0,229,255,0)');
      c.fillStyle = g;
      c.fillRect(-span, -bloom, span * 2, bloom * 2);
      // Searing white-cyan core line.
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = `rgba(220,255,255,${(0.7 + 0.3 * s) * k})`;
      c.lineWidth = (2 + 3 * s) * hotter;
      c.beginPath();
      c.moveTo(-span, 0);
      c.lineTo(span, 0);
      c.stroke();
      c.restore();
    };
    drawSlash(-0.62, 1);
    if (apex) drawSlash(0.62, 0.8);

    // Full-frame cyan bloom flash on each cleave beat.
    if (s > 0.01) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = `rgba(0,229,255,${0.12 * s * k})`;
      c.fillRect(0, 0, w, h);
      c.restore();
    }

    // "CLEAVE" cue.
    const pulse = 0.5 + Math.sin(this.time * 18) * 0.5;
    c.save();
    c.globalAlpha = (0.55 + pulse * 0.25) * k;
    c.textAlign = 'center';
    c.font = `bold 15px ${UI_THEME.fontFamily}`;
    (c as any).letterSpacing = '4px';
    c.fillStyle = '#66F0FF';
    c.fillText('◈ CLEAVE ◈', w / 2, h * 0.085);
    (c as any).letterSpacing = '0px';
    c.globalAlpha = 1;
    c.restore();
  }

  /**
   * HYDRA SPLITSCAPE (Q) full-screen overlay — night-vision optics wash + drifting
   * smoke shroud + scanlines while the ability holds. `frac` is remaining time
   * (1 at engage → 0 at expiry) so the wash fades out as it lapses.
   */
  drawHydraSplitOverlay(frac: number) {
    const k = Math.max(0, Math.min(1, frac));
    if (k <= 0.001) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Night-vision green wash (screen blend to lift shadows into optic green).
    c.save();
    c.globalCompositeOperation = 'screen';
    c.fillStyle = `rgba(20, 120, 60, ${0.20 * k})`;
    c.fillRect(0, 0, w, h);
    c.restore();

    // Dark green edge vignette — the optic tube.
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.62);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.7, `rgba(0, 24, 10, ${0.35 * k})`);
    vig.addColorStop(1, `rgba(0, 14, 6, ${0.78 * k})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // Faint horizontal scanlines for the optic feel.
    c.save();
    c.globalAlpha = 0.10 * k;
    c.fillStyle = '#000000';
    for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    c.restore();

    // Cyan corner readout so the pilot reads the shroud is live.
    const pulse = 0.5 + Math.sin(this.time * 6) * 0.5;
    c.save();
    c.globalAlpha = (0.45 + pulse * 0.3) * k;
    c.textAlign = 'left';
    c.font = `bold 12px ${UI_THEME.fontFamily}`;
    (c as any).letterSpacing = '2px';
    c.fillStyle = '#7CFFB0';
    c.fillText('◈ SPLITSCAPE — SHROUD ACTIVE', 18, h - 20);
    (c as any).letterSpacing = '0px';
    c.globalAlpha = 1;
    c.restore();
  }

  /**
   * JACKAL HUNTER VISION (Q) overlay — night-vision optic wash + scanline vignette,
   * with a shots-remaining readout. Accent violet (#9D6BFF) to match the MARKSMAN rig.
   * `frac` = time remaining (1..0); `shotsLeft` = charged rail rounds remaining.
   */
  drawJackalHuntOverlay(frac: number, shotsLeft: number) {
    const k = Math.max(0, Math.min(1, frac));
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Cool night-vision wash (screen blend lifts shadows into optic teal/violet).
    c.save();
    c.globalCompositeOperation = 'screen';
    c.fillStyle = 'rgba(40, 70, 120, 0.20)';
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(90, 50, 150, 0.12)';
    c.fillRect(0, 0, w, h);
    c.restore();

    // Deep violet edge vignette — the scope tube.
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.16, w / 2, h / 2, w * 0.64);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.7, 'rgba(8, 4, 26, 0.40)');
    vig.addColorStop(1, 'rgba(4, 2, 16, 0.86)');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // Horizontal scanlines for the optic feed.
    c.save();
    c.globalAlpha = 0.12;
    c.fillStyle = '#000000';
    for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);
    c.restore();

    // Reticle crosshair through screen centre.
    c.save();
    c.strokeStyle = 'rgba(157, 107, 255, 0.5)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(w / 2, h * 0.28); c.lineTo(w / 2, h * 0.72);
    c.moveTo(w * 0.36, h / 2); c.lineTo(w * 0.64, h / 2);
    c.stroke();
    c.strokeStyle = 'rgba(157, 107, 255, 0.35)';
    c.beginPath();
    c.arc(w / 2, h / 2, Math.min(w, h) * 0.14, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // Violet readout — HUNTER VISION status + shots remaining + depletion bar.
    const pulse = 0.5 + Math.sin(this.time * 6) * 0.5;
    c.save();
    c.globalAlpha = 0.5 + pulse * 0.3;
    c.textAlign = 'left';
    c.font = `bold 12px ${UI_THEME.fontFamily}`;
    (c as any).letterSpacing = '2px';
    c.fillStyle = '#C9B0FF';
    c.fillText(`◈ HUNTER VISION — ${Math.max(0, shotsLeft)} SHOTS`, 18, h - 20);
    (c as any).letterSpacing = '0px';
    c.globalAlpha = 1;
    // Depletion bar under the readout.
    c.fillStyle = 'rgba(157,107,255,0.25)';
    c.fillRect(18, h - 14, 180, 3);
    c.fillStyle = '#9D6BFF';
    c.fillRect(18, h - 14, 180 * k, 3);
    c.restore();
  }

  /**
   * CHUNK C — JAW-SLAM scene transition. A colossal metal maw bites the whole
   * viewport shut (CLOSING), clamps black (HELD), then tears back open with
   * shard debris (OPENING) to reveal the swapped-in scene. Self-contained
   * overlay drawn on top of whatever render() produced.
   */
  drawJawTransition(phase: 'CLOSING' | 'HELD' | 'OPENING', progress: number) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const p = Math.max(0, Math.min(1, progress));

    // `close` = 0 (jaws off-screen) -> 1 (fully clamped at centre).
    let close: number;
    if (phase === 'CLOSING') {
      close = 1 - Math.pow(1 - p, 2.6);       // accelerating slam
    } else if (phase === 'HELD') {
      close = 1;
    } else {                                   // OPENING
      close = 1 - Math.pow(p, 1.7);            // snappy retract
    }

    // Tremble while clamped / slamming - violent, brief.
    const tremble = (phase === 'HELD') ? h * 0.012
      : (phase === 'CLOSING' ? h * 0.006 * close : 0);
    const tx = (Math.random() - 0.5) * tremble;
    const ty = (Math.random() - 0.5) * tremble;

    const teethLen = h * 0.15;
    const topTipY = close * (h * 0.53) + ty;   // tips cross centre slightly at full close
    const botTipY = h - close * (h * 0.53) + ty;
    const gumBottom = topTipY - teethLen;
    const gumTop = botTipY + teethLen;
    const toothCount = 16;
    const toothW = w / toothCount;

    // --- TOP JAW ---
    if (topTipY > 0) {
      c.save();
      c.translate(tx, 0);
      // Throat interior (solid - fully occludes the scene behind the jaw block).
      const throat = c.createLinearGradient(0, 0, 0, Math.max(1, topTipY));
      throat.addColorStop(0, 'rgba(8,3,3,1)');
      throat.addColorStop(1, 'rgba(22,6,5,1)');
      c.fillStyle = throat;
      c.fillRect(-tx - 4, 0, w + 8, topTipY);
      // Gum band (chrome).
      const gg = c.createLinearGradient(0, 0, 0, Math.max(1, gumBottom));
      gg.addColorStop(0, 'rgba(226,232,242,1)');
      gg.addColorStop(0.6, 'rgba(176,184,198,1)');
      gg.addColorStop(1, 'rgba(112,118,132,1)');
      c.fillStyle = gg;
      if (gumBottom > 0) c.fillRect(-tx - 4, 0, w + 8, gumBottom);
      // Red-hot gum line.
      c.fillStyle = `rgba(255,54,36,${0.5 + 0.4 * close})`;
      c.fillRect(-tx - 4, Math.max(0, gumBottom) - 2, w + 8, 4);
      // Teeth.
      const tGrad = c.createLinearGradient(0, Math.max(0, gumBottom), 0, Math.max(1, topTipY));
      tGrad.addColorStop(0, 'rgba(214,220,232,1)');
      tGrad.addColorStop(0.55, 'rgba(170,176,190,1)');
      tGrad.addColorStop(1, 'rgba(118,124,138,1)');
      c.fillStyle = tGrad;
      c.strokeStyle = 'rgba(50,54,64,0.8)';
      c.lineWidth = 1.5;
      for (let i = 0; i < toothCount; i++) {
        const x0 = i * toothW;
        const vary = 0.8 + ((i * 37) % 13) / 13 * 0.28;
        const tipY = gumBottom + teethLen * vary;
        const peakX = x0 + toothW / 2;
        c.beginPath();
        c.moveTo(x0 - 1, gumBottom);
        c.lineTo(x0 + toothW + 1, gumBottom);
        c.lineTo(peakX, tipY);
        c.closePath();
        c.fill();
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.3)';
        c.beginPath();
        c.moveTo(peakX, gumBottom + 2);
        c.lineTo(peakX, tipY - teethLen * 0.2);
        c.stroke();
        c.strokeStyle = 'rgba(50,54,64,0.8)';
      }
      c.restore();
    }

    // --- BOTTOM JAW (mirror, teeth offset to interlock) ---
    if (botTipY < h) {
      c.save();
      c.translate(tx, 0);
      const throat = c.createLinearGradient(0, botTipY, 0, h);
      throat.addColorStop(0, 'rgba(22,6,5,1)');
      throat.addColorStop(1, 'rgba(8,3,3,1)');
      c.fillStyle = throat;
      c.fillRect(-tx - 4, botTipY, w + 8, h - botTipY + 4);
      const gg = c.createLinearGradient(0, Math.min(h, gumTop), 0, h);
      gg.addColorStop(0, 'rgba(112,118,132,1)');
      gg.addColorStop(0.4, 'rgba(176,184,198,1)');
      gg.addColorStop(1, 'rgba(226,232,242,1)');
      c.fillStyle = gg;
      if (gumTop < h) c.fillRect(-tx - 4, gumTop, w + 8, h - gumTop + 4);
      c.fillStyle = `rgba(255,54,36,${0.5 + 0.4 * close})`;
      c.fillRect(-tx - 4, Math.min(h, gumTop) - 2, w + 8, 4);
      const tGrad = c.createLinearGradient(0, botTipY, 0, Math.min(h, gumTop));
      tGrad.addColorStop(0, 'rgba(118,124,138,1)');
      tGrad.addColorStop(0.45, 'rgba(170,176,190,1)');
      tGrad.addColorStop(1, 'rgba(214,220,232,1)');
      c.fillStyle = tGrad;
      c.strokeStyle = 'rgba(50,54,64,0.8)';
      c.lineWidth = 1.5;
      for (let i = 0; i < toothCount; i++) {
        const x0 = i * toothW + toothW / 2; // offset to interlock with top set
        const vary = 0.8 + ((i * 29 + 5) % 13) / 13 * 0.28;
        const tipY = gumTop - teethLen * vary;
        const peakX = x0 + toothW / 2;
        c.beginPath();
        c.moveTo(x0 - 1, gumTop);
        c.lineTo(x0 + toothW + 1, gumTop);
        c.lineTo(peakX, tipY);
        c.closePath();
        c.fill();
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.3)';
        c.beginPath();
        c.moveTo(peakX, gumTop - 2);
        c.lineTo(peakX, tipY + teethLen * 0.2);
        c.stroke();
        c.strokeStyle = 'rgba(50,54,64,0.8)';
      }
      c.restore();
    }

    // --- Bite seam glow + impact flash near/at full clamp ---
    if (close > 0.86) {
      const bite = (close - 0.86) / 0.14;
      const seamY = h * 0.5 + ty;
      const seam = c.createLinearGradient(0, seamY - h * 0.08, 0, seamY + h * 0.08);
      seam.addColorStop(0, 'rgba(255,90,40,0)');
      seam.addColorStop(0.5, `rgba(255,${Math.round(120 - 40 * bite)},50,${0.35 * bite})`);
      seam.addColorStop(1, 'rgba(255,90,40,0)');
      c.fillStyle = seam;
      c.fillRect(0, seamY - h * 0.08, w, h * 0.16);
    }
    if (phase === 'HELD' && p < 0.4) {
      c.fillStyle = `rgba(255,235,225,${0.16 * (1 - p / 0.4)})`;
      c.fillRect(0, 0, w, h);
    }

    // --- OPENING: shard debris raining off the parting teeth ---
    if (phase === 'OPENING') {
      const seamY = h * 0.5;
      c.save();
      for (let i = 0; i < 22; i++) {
        const rx = ((i * 73) % 100) / 100;
        const dir = (i % 2 === 0) ? -1 : 1;
        const sx = rx * w;
        const spread = (0.25 + ((i * 41) % 7) / 7 * 0.9);
        const fall = p * h * 0.6 * (0.5 + spread) * dir;
        const sy = seamY + fall * (i % 3 === 0 ? -0.4 : 1);
        const size = h * (0.010 + ((i * 17) % 5) / 5 * 0.016);
        const rot = i * 1.3 + p * 6 * dir;
        const alpha = Math.max(0, 1 - p * 1.3);
        c.save();
        c.translate(sx, sy);
        c.rotate(rot);
        c.fillStyle = `rgba(198,206,220,${0.75 * alpha})`;
        c.strokeStyle = `rgba(40,44,54,${0.6 * alpha})`;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(0, -size);
        c.lineTo(size * 0.7, size * 0.6);
        c.lineTo(-size * 0.6, size * 0.5);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
      c.restore();
    }
  }

  /**
   * Faint persistent "digital scar / bitemark" decals left on menu pages as the
   * player navigates. Purely cosmetic overlay drawn on top of the menu scene but
   * beneath the jaw transition — kept very low-alpha so it never harms text
   * legibility. Each mark is an interlocking twin-arc tooth imprint etched dark
   * with a subtle red-hot rim and a thin cyan digital glitch slash.
   */
  drawNavScars(scars: { x: number; y: number; angle: number; scale: number; seed: number }[]) {
    if (!scars || scars.length === 0) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const base = Math.min(w, h);
    const n = scars.length;
    for (let s = 0; s < n; s++) {
      const m = scars[s];
      // Older scars (front of the array) fade further; newest stays strongest.
      const fresh = (s + 1) / n;                 // ~1/n oldest .. 1 newest
      const alpha = Math.max(0.035, 0.12 * (0.4 + 0.6 * fresh));
      const r = base * 0.05 * m.scale;
      c.save();
      c.translate(m.x * w, m.y * h);
      c.rotate(m.angle);
      const rows = [-1, 1];
      for (let rI = 0; rI < 2; rI++) {
        const dir = rows[rI];
        const arcY = dir * r * 0.42;
        const teeth = 5;
        for (let t = 0; t < teeth; t++) {
          const u = t / (teeth - 1) - 0.5;
          const px = u * r * 1.7 + (rI === 1 ? r * 0.17 : 0);
          const jitter = (((m.seed + t * 53 + rI * 17) % 11) / 11 - 0.5) * r * 0.12;
          const py = arcY + dir * (r * 0.10) * Math.cos(u * Math.PI) + jitter;
          const tw = r * 0.13;
          const tl = r * 0.30;
          c.fillStyle = `rgba(6,8,10,${alpha})`;
          c.beginPath();
          c.moveTo(px - tw, py);
          c.lineTo(px + tw, py);
          c.lineTo(px, py + dir * tl);
          c.closePath();
          c.fill();
          c.strokeStyle = `rgba(255,60,40,${alpha * 0.7})`;
          c.lineWidth = 1;
          c.stroke();
        }
      }
      // Thin digital glitch slash across the bite.
      c.strokeStyle = `rgba(120,200,220,${alpha * 0.5})`;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-r * 0.9, 0);
      const steps = 6;
      for (let g = 1; g <= steps; g++) {
        const gx = -r * 0.9 + (r * 1.8) * (g / steps);
        const gy = (((m.seed + g * 91) % 9) / 9 - 0.5) * r * 0.22;
        c.lineTo(gx, gy);
      }
      c.stroke();
      c.restore();
    }
  }

  /**
   * Dash-kill bite flash — a quick predatory vignette pulse that frames an
   * elite/apex dash-devour. Brief amber energy edge + a couple of fang
   * silhouettes snapping in at the top & bottom center. Subtle and fast so it
   * reads as a punch, not a takeover.
   */
  drawDashKillFlash(intensity: number, apex: boolean) {
    const k = Math.max(0, Math.min(1, intensity));
    if (k <= 0.01) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    // Amber radial energy pulse.
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.6);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(1, apex ? `rgba(190,125,35,${0.25 * k})` : `rgba(150,100,30,${0.18 * k})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // A few chrome fangs snap in at top & bottom center — a fleeting bite.
    const fangs = 4;
    const span = w * 0.34;
    const fw = span / fangs;
    const startX = w / 2 - span / 2;
    const depth = h * 0.07 * k;
    c.fillStyle = `rgba(220,224,232,${0.5 * k})`;
    for (let i = 0; i < fangs; i++) {
      const x0 = startX + i * fw;
      // top
      c.beginPath();
      c.moveTo(x0, 0); c.lineTo(x0 + fw, 0); c.lineTo(x0 + fw / 2, depth); c.closePath(); c.fill();
      // bottom (interlock offset)
      const bx = x0 + fw / 2;
      c.beginPath();
      c.moveTo(bx, h); c.lineTo(bx + fw, h); c.lineTo(bx + fw / 2, h - depth); c.closePath(); c.fill();
    }
  }

  // Dash-duel clash flash — a blade-on-blade spark burst at the screen centre. The colour
  // is keyed to the outcome: gold/white for a win, hellfire red for a loss, cold steel for a
  // locked-blades draw. Built to read instantly on marketing footage of a clash.
  drawDuelClashFlash(intensity: number, apex: boolean, result: 'win' | 'loss' | 'draw') {
    const k = Math.max(0, Math.min(1, intensity));
    if (k <= 0.01) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2, cy = h / 2;

    // Outcome palette.
    const core =
      result === 'win' ? '255,236,170' :
      result === 'loss' ? '255,70,40' :
      '210,235,255';
    const edge =
      result === 'win' ? '255,170,40' :
      result === 'loss' ? '150,0,0' :
      '120,180,255';

    // Radial vignette in the outcome colour — pushes attention to the clash.
    const vig = c.createRadialGradient(cx, cy, w * 0.05, cx, cy, w * 0.62);
    vig.addColorStop(0, `rgba(${core},${0.30 * k})`);
    vig.addColorStop(0.4, `rgba(${edge},${0.16 * k})`);
    vig.addColorStop(1, 'transparent');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // White-hot clash core.
    const flick = 0.75 + Math.sin(this.time * 55) * 0.25;
    const coreR = (apex ? 64 : 46) * k * flick;
    const cg = c.createRadialGradient(cx, cy, 0, cx, cy, coreR);
    cg.addColorStop(0, `rgba(255,255,255,${0.9 * k})`);
    cg.addColorStop(0.5, `rgba(${core},${0.7 * k})`);
    cg.addColorStop(1, 'transparent');
    c.fillStyle = cg;
    c.beginPath(); c.arc(cx, cy, coreR, 0, Math.PI * 2); c.fill();

    // Spark spokes radiating out — an X/star clash burst. Deterministic angular spread.
    const spokes = apex ? 14 : 10;
    const maxLen = w * (apex ? 0.5 : 0.4) * k;
    c.save();
    c.lineCap = 'round';
    for (let i = 0; i < spokes; i++) {
      const base = (i / spokes) * Math.PI * 2;
      const jitter = Math.sin(this.time * 30 + i * 1.7) * 0.10;
      const ang = base + jitter;
      const len = maxLen * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.3 + this.time * 12)));
      const ex = cx + Math.cos(ang) * len;
      const ey = cy + Math.sin(ang) * len;
      const grad = c.createLinearGradient(cx, cy, ex, ey);
      grad.addColorStop(0, `rgba(255,255,255,${0.85 * k})`);
      grad.addColorStop(0.3, `rgba(${core},${0.6 * k})`);
      grad.addColorStop(1, 'transparent');
      c.strokeStyle = grad;
      c.lineWidth = (apex ? 3.5 : 2.4) * k;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(ex, ey); c.stroke();
    }
    c.restore();
  }

  // =====================================================================================
  // EMOTION FRAME — Build 2 comic-book "impact panel" cinematic overlay.
  // Fires on elite/apex fatality bites (chomp finishers + dash devours).
  // 1-second freeze-frame with heavy ink borders, radiating speed/impact lines,
  // dramatic red/black colour grade, and bold onomatopoeia text.
  // =====================================================================================

  /**
   * @param intensity  0..1 envelope (ramp in fast, sustain, ramp out)
   * @param apex       true = Jennifer-tier kill (bigger, redder, sharper)
   * @param text       onomatopoeia label — "CRUNCH", "ANNIHILATED", etc.
   * @param hitAngle   world-space angle of the kill (radians) — speed lines radiate FROM here
   * @param elapsed    seconds since trigger (used for speed-line animation)
   */
  drawEmotionFrame(intensity: number, apex: boolean, text: string, hitAngle: number, elapsed: number) {
    const k = Math.max(0, Math.min(1, intensity));
    if (k <= 0.005) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2, cy = h / 2;
    const diag = Math.sqrt(w * w + h * h);

    c.save();

    // === 1. COLOUR GRADE — deep red/black vignette that desaturates the world ===
    // Inner clear zone so the action stays visible, heavy darkening at edges.
    const grade = c.createRadialGradient(cx, cy, w * 0.12, cx, cy, diag * 0.52);
    grade.addColorStop(0, `rgba(0,0,0,${0.05 * k})`);
    grade.addColorStop(0.4, `rgba(40,0,0,${0.25 * k})`);
    grade.addColorStop(0.7, `rgba(20,0,0,${(apex ? 0.55 : 0.42) * k})`);
    grade.addColorStop(1, `rgba(0,0,0,${(apex ? 0.78 : 0.65) * k})`);
    c.fillStyle = grade;
    c.fillRect(0, 0, w, h);

    // === 2. IMPACT/SPEED LINES — radiating outward from centre ===
    // Manga-style converging lines that focus the eye on the kill.
    const lineCount = apex ? 48 : 36;
    const innerR = w * (apex ? 0.14 : 0.16);
    const outerR = diag * 0.54;
    c.save();
    c.lineCap = 'butt';
    for (let i = 0; i < lineCount; i++) {
      const baseAng = (i / lineCount) * Math.PI * 2;
      // Slight angular jitter for organic feel
      const jitter = Math.sin(i * 7.3 + elapsed * 4) * 0.03;
      const ang = baseAng + jitter;
      // Alternating thick/thin lines
      const thick = i % 3 === 0;
      const lineW = thick ? (apex ? 4.5 : 3.5) : (apex ? 2 : 1.5);
      // Line start/end with slight variation
      const rStart = innerR + Math.sin(i * 3.7) * w * 0.03;
      const rEnd = outerR + Math.sin(i * 5.1 + 1) * w * 0.04;
      const sx = cx + Math.cos(ang) * rStart;
      const sy = cy + Math.sin(ang) * rStart;
      const ex = cx + Math.cos(ang) * rEnd;
      const ey = cy + Math.sin(ang) * rEnd;
      // Gradient: opaque near centre → transparent at edges
      const lg = c.createLinearGradient(sx, sy, ex, ey);
      const alpha = thick ? 0.7 * k : 0.4 * k;
      lg.addColorStop(0, `rgba(0,0,0,${alpha})`);
      lg.addColorStop(0.6, `rgba(0,0,0,${alpha * 0.5})`);
      lg.addColorStop(1, 'transparent');
      c.strokeStyle = lg;
      c.lineWidth = lineW * k;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(ex, ey);
      c.stroke();
    }
    c.restore();

    // === 3. HEAVY INK PANEL BORDER — thick black frame edges with rough "brushstroke" ===
    const borderW = (apex ? 18 : 13) * k;
    c.save();
    c.strokeStyle = `rgba(0,0,0,${0.9 * k})`;
    c.lineWidth = borderW;
    c.lineJoin = 'miter';
    // Slightly inset so it looks like a panel border, not screen edge
    const inset = borderW * 0.5;
    c.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    // Inner accent line — a thinner red/dark-red rule inside the black
    c.strokeStyle = apex ? `rgba(200,20,10,${0.6 * k})` : `rgba(140,15,8,${0.45 * k})`;
    c.lineWidth = (apex ? 4 : 3) * k;
    const inset2 = borderW + 3;
    c.strokeRect(inset2, inset2, w - inset2 * 2, h - inset2 * 2);
    c.restore();

    // === 4. CORNER HATCHING — comic-book cross-hatch in the four corners ===
    const hatchSize = w * (apex ? 0.14 : 0.11) * k;
    c.save();
    c.strokeStyle = `rgba(0,0,0,${0.35 * k})`;
    c.lineWidth = 1.5;
    const hatchCount = apex ? 10 : 7;
    const corners = [
      [0, 0, 1, 1], [w, 0, -1, 1], [0, h, 1, -1], [w, h, -1, -1]
    ];
    for (const [ox, oy, dx, dy] of corners) {
      for (let j = 0; j < hatchCount; j++) {
        const offset = (j / hatchCount) * hatchSize;
        c.beginPath();
        c.moveTo(ox + dx * offset, oy);
        c.lineTo(ox, oy + dy * offset);
        c.stroke();
      }
    }
    c.restore();

    // === 5. ONOMATOPOEIA TEXT — bold comic lettering ===
    if (text && k > 0.15) {
      const fontSize = Math.round((apex ? 96 : 72) * k);
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `900 ${fontSize}px "Teko", "Impact", sans-serif`;

      // Position — slightly above centre for visual balance
      const textY = cy - h * 0.08;

      // Slight rotation for dynamic energy
      const rot = Math.sin(elapsed * 3) * 0.04 * k;
      c.translate(cx, textY);
      c.rotate(rot);

      // Heavy black outline (drawn multiple offsets for thick "ink" stroke)
      c.fillStyle = `rgba(0,0,0,${0.9 * k})`;
      const outW = apex ? 5 : 4;
      for (let ox = -outW; ox <= outW; ox += 1) {
        for (let oy = -outW; oy <= outW; oy += 1) {
          if (ox * ox + oy * oy > outW * outW + 1) continue;
          c.fillText(text, ox, oy);
        }
      }

      // Main fill — hot white/yellow core with red edge
      const tg = c.createLinearGradient(0, -fontSize * 0.5, 0, fontSize * 0.5);
      if (apex) {
        tg.addColorStop(0, `rgba(255,240,200,${k})`);
        tg.addColorStop(0.5, `rgba(255,60,20,${k})`);
        tg.addColorStop(1, `rgba(180,10,0,${k})`);
      } else {
        tg.addColorStop(0, `rgba(255,255,240,${k})`);
        tg.addColorStop(0.5, `rgba(255,100,40,${k})`);
        tg.addColorStop(1, `rgba(200,30,10,${k})`);
      }
      c.fillStyle = tg;
      c.fillText(text, 0, 0);

      // Specular highlight across the top half
      c.fillStyle = `rgba(255,255,255,${0.25 * k})`;
      c.fillText(text, 0, -1);

      c.restore();
    }

    // === 6. BRIEF WHITE FLASH at the very start (first 0.08s) ===
    if (elapsed < 0.08) {
      const flashK = (1 - elapsed / 0.08) * k;
      c.fillStyle = `rgba(255,${apex ? 220 : 240},230,${0.3 * flashK})`;
      c.fillRect(0, 0, w, h);
    }

    c.restore();
  }

  // =====================================================================================
  // APEX STAMPS — cinematic devour-chain finisher flourish
  // A branded word SLAMS onto the upper-centre band when a devour CHAIN crosses an
  // escalating milestone (x3 FRENZY -> x5 CARNAGE -> x8 APEX PREDATOR -> x12 UNCHAINED).
  // Purely additive screen-space overlay; anchored high so the tank is never buried.
  // Geometry + animation come from apex-stamps.ts (SSOT); this only paints them.
  // =====================================================================================
  drawApexStamp(tier: ApexTier, elapsed: number) {
    const env = apexEnvelope(elapsed, tier.life);
    if (env.done || env.k <= 0.001) return;

    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const { cx, cy, wordF, subF, ringR } = computeApexStampLayout(w, h);
    const k = env.k;

    c.save();

    // === 1. SOFT SPOTLIGHT — a gentle radial glow behind the word so it pops
    //        without darkening the play area (keep gameplay readable). ===
    const glowR = ringR * 2.4;
    const spot = c.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    spot.addColorStop(0, this.hexA(tier.accent, 0.22 * k * (0.6 + tier.power * 0.4)));
    spot.addColorStop(0.5, this.hexA(tier.color, 0.10 * k));
    spot.addColorStop(1, 'transparent');
    c.fillStyle = spot;
    c.fillRect(0, 0, w, h);

    // === 2. SHOCKWAVE RING — expands and fades on the punch of the slam ===
    if (env.punch > 0.001) {
      const p = env.punch;
      const r = ringR * (1 + (1 - p) * 1.4);
      c.save();
      c.globalAlpha = p * 0.7 * k;
      c.strokeStyle = tier.accent;
      c.lineWidth = Math.max(2, 8 * p);
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // === 3. THE STAMPED WORD — scaled by the slam envelope, with chromatic
    //        offset + glow for a heavy, branded impact. ===
    c.translate(cx, cy);
    c.scale(env.scale, env.scale);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 ${Math.round(wordF)}px "Arial Black", Impact, sans-serif`;

    // Chromatic ghost (accent, offset) behind the main fill
    const off = 3 + env.punch * 6;
    c.globalAlpha = 0.5 * k;
    c.fillStyle = tier.accent;
    c.fillText(tier.word, -off, 0);
    c.fillStyle = tier.color;
    c.fillText(tier.word, off, 0);

    // Main fill with glow
    c.globalAlpha = k;
    c.shadowColor = tier.accent;
    c.shadowBlur = 24 * k * (0.5 + tier.power * 0.5);
    c.fillStyle = '#FFFFFF';
    c.fillText(tier.word, 0, 0);
    // Coloured core over the white for a hot-metal read
    c.globalAlpha = 0.55 * k;
    c.fillStyle = tier.color;
    c.fillText(tier.word, 0, 0);
    c.shadowBlur = 0;

    // === 4. SUBTITLE — the chain count, letter-spaced under the word ===
    c.globalAlpha = 0.9 * k;
    c.font = `700 ${Math.round(subF)}px "Arial", sans-serif`;
    c.fillStyle = tier.accent;
    const sub = tier.sub.split('').join(' ');
    c.fillText(sub, 0, wordF * 0.72);

    c.restore();
  }

  // =====================================================================================
  // LATCHED BITE VISUAL — Build 3
  // Shows the connection between player and latched elite: a crackling energy tether,
  // warning halo around the elite, and a "STEER!" HUD hint.
  // =====================================================================================
  drawLatchVisual(
    px: number, py: number, ex: number, ey: number,
    enemyRadius: number, elapsed: number, killCount: number
  ) {
    const c = this.ctx;
    const [spx, spy] = this.worldToScreen(px, py);
    const [sex, sey] = this.worldToScreen(ex, ey);

    // === 1. Energy tether between player and elite ===
    c.save();
    const pulsePhase = elapsed * 12;
    // Main tether line
    c.strokeStyle = `rgba(255,80,20,${0.6 + Math.sin(pulsePhase) * 0.2})`;
    c.lineWidth = 3;
    c.setLineDash([8, 4]);
    c.lineDashOffset = -elapsed * 120; // animated dash scroll
    c.beginPath();
    c.moveTo(spx, spy);
    c.lineTo(sex, sey);
    c.stroke();
    c.setLineDash([]);

    // Hot core line
    c.strokeStyle = `rgba(255,200,60,${0.4 + Math.sin(pulsePhase * 1.5) * 0.15})`;
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(spx, spy);
    c.lineTo(sex, sey);
    c.stroke();
    c.restore();

    // === 2. Warning halo around latched elite ===
    c.save();
    const haloR = enemyRadius * this.zoom + 10 + Math.sin(elapsed * 8) * 4;
    c.strokeStyle = `rgba(255,60,20,${0.35 + Math.sin(elapsed * 6) * 0.15})`;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(sex, sey, haloR, 0, Math.PI * 2);
    c.stroke();

    // Spinning danger marks around elite
    const markCount = 4;
    for (let i = 0; i < markCount; i++) {
      const a = (i / markCount) * Math.PI * 2 + elapsed * 3;
      const mx = sex + Math.cos(a) * (haloR + 6);
      const my = sey + Math.sin(a) * (haloR + 6);
      c.fillStyle = `rgba(255,40,10,${0.7 + Math.sin(elapsed * 10 + i) * 0.2})`;
      c.beginPath();
      c.arc(mx, my, 3, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();

    // === 3. Kill count badge (if any kills) ===
    if (killCount > 0) {
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold 18px "Teko", "Impact", sans-serif`;
      c.fillStyle = `rgba(255,200,40,${0.9})`;
      c.strokeStyle = `rgba(0,0,0,0.8)`;
      c.lineWidth = 3;
      const badgeY = sey - haloR - 14;
      c.strokeText(`×${killCount}`, sex, badgeY);
      c.fillText(`×${killCount}`, sex, badgeY);
      c.restore();
    }

    // === 4. "STEER!" HUD hint at bottom ===
    const w = this.canvas.width;
    const h = this.canvas.height;
    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'bottom';
    const hintAlpha = 0.5 + Math.sin(elapsed * 4) * 0.2;
    c.font = `bold 20px "Teko", "Impact", sans-serif`;
    c.fillStyle = `rgba(255,160,40,${hintAlpha})`;
    c.fillText('WASD TO STEER • RAM ENEMIES', w / 2, h - 50);
    c.restore();
  }

  drawDashImpactRing(x: number, y: number, progress: number) {
    if (progress <= 0 || progress > 1) return;
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(x, y);
    const maxSize = PLAYER_DASH_VISUAL.impactRingSize;
    const size = maxSize * progress;
    const alpha = (1 - progress) * 0.6;

    c.globalAlpha = alpha;
    c.strokeStyle = PLAYER_DASH_VISUAL.impactRingColor;
    c.lineWidth = 3 * (1 - progress) + 0.5;
    c.beginPath();
    c.arc(sx, sy, size, 0, Math.PI * 2);
    c.stroke();
    c.globalAlpha = 1;
  }

  // ========================
  // DESTRUCTIBLE WALLS
  // ========================

  drawWall(wall: DestructibleWall) {
    this.trackProp(`w${wall.id}`, wall.alive, wall.x + wall.width / 2, wall.y + wall.height / 2, wall.width, wall.height, wall.material);
    if (!wall.alive) return;
    const c = this.ctx;
    const vis = WALL_VISUALS[wall.material] || WALL_VISUALS.CONCRETE;
    const [sx, sy] = this.worldToScreen(wall.x, wall.y);
    const w = wall.width;
    const h = wall.height;
    // Facelift only: same rect, logic and damage values. Detail is drawn
    // inside the collider so cover reads exactly where it blocks.
    const horiz = w >= h;
    const long = horiz ? w : h;
    const short = horiz ? h : w;
    const hash = (n: number) => {
      const x = Math.sin((wall.id * 127.1 + n * 311.7) * 43758.5453) * 43758.5453;
      return x - Math.floor(x);
    };
    // Point along the wall: u = along long axis, v = across short axis.
    const px = (u: number, v: number) => horiz ? sx + u : sx + v;
    const py = (u: number, v: number) => horiz ? sy + v : sy + u;

    // Ambient glow (explosive barrels)
    if (vis.glowRadius > 0) {
      const pulse = 0.7 + Math.sin(this.time * 3) * 0.3;
      c.shadowColor = vis.glowColor;
      c.shadowBlur = vis.glowRadius * pulse;
    }

    // Cast/contact shadow anchors the barrier to the arena instead of reading as a flat tile.
    c.save();
    c.shadowColor = `rgba(0,0,0,${this.arenaVisual.propShadowAlpha})`;
    c.shadowBlur = 10;
    c.fillStyle = `rgba(0,0,0,${this.arenaVisual.propShadowAlpha})`;
    c.fillRect(sx + 6, sy + 7, w, h);
    c.restore();

    // Main material fill with a cold top lip and dirty lower face.
    const wallFace = c.createLinearGradient(sx, sy, sx, sy + h);
    wallFace.addColorStop(0, vis.highlightColor);
    wallFace.addColorStop(0.14, vis.fillColor);
    wallFace.addColorStop(0.76, vis.fillColor);
    wallFace.addColorStop(1, vis.shadowColor);
    c.fillStyle = wallFace;
    c.fillRect(sx, sy, w, h);

    // ── Material construction detail (clipped to the collider) ──
    c.save();
    c.beginPath();
    c.rect(sx, sy, w, h);
    c.clip();

    if (wall.material === MaterialType.CONCRETE && wall.id % 3 === 0 && long >= 44) {
      // Sandbag cover: offset rows of sagging bags, seam arc on each.
      c.fillStyle = 'rgb(52,48,34)';
      c.fillRect(sx, sy, w, h);
      const rowH = Math.max(12, Math.min(20, short / 2));
      const bagL = Math.max(26, Math.min(38, long / 3.5));
      const rows = Math.ceil(short / rowH);
      for (let r = 0; r < rows; r++) {
        const v = r * rowH;
        const off = (r % 2) * bagL * 0.5;
        for (let u = -bagL + off, i = 0; u < long; u += bagL, i++) {
          const t = hash(r * 31 + i * 7);
          const tone = 0.82 + t * 0.3;
          c.fillStyle = `rgb(${Math.round(104 * tone)},${Math.round(96 * tone)},${Math.round(70 * tone)})`;
          c.strokeStyle = 'rgba(28,24,14,0.55)';
          c.lineWidth = 1;
          c.beginPath();
          // Rounded bag, slightly squashed where the row above rests on it.
          c.ellipse(px(u + bagL / 2, v + rowH / 2), py(u + bagL / 2, v + rowH / 2),
            horiz ? bagL / 2 - 0.5 : rowH / 2 - 0.5,
            horiz ? rowH / 2 - 0.5 : bagL / 2 - 0.5, 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          // Top highlight + stitched seam.
          c.strokeStyle = 'rgba(232,220,180,0.28)';
          c.beginPath();
          c.ellipse(px(u + bagL / 2, v + rowH / 2), py(u + bagL / 2, v + rowH / 2),
            horiz ? bagL / 2 - 3 : rowH / 2 - 3,
            horiz ? rowH / 2 - 3 : bagL / 2 - 3, 0, Math.PI * 1.05, Math.PI * 1.75);
          c.stroke();
        }
        // Shadow line under each course.
        c.fillStyle = 'rgba(0,0,0,0.22)';
        if (horiz) c.fillRect(sx, sy + v + rowH - 2, w, 2);
        else c.fillRect(sx + v + rowH - 2, sy, 2, h);
      }
    } else if (wall.material === MaterialType.WOOD) {
      // Plank barricade: boards along the long axis, diagonal braces, nails.
      const planks = Math.max(2, Math.round(short / 11));
      const pw = short / planks;
      for (let i = 0; i < planks; i++) {
        const t = hash(i * 13);
        c.fillStyle = t > 0.5 ? 'rgba(255,214,160,0.10)' : 'rgba(40,18,4,0.14)';
        if (horiz) c.fillRect(sx, sy + i * pw, w, pw);
        else c.fillRect(sx + i * pw, sy, pw, h);
        // Grain: two wavy seeded lines per board.
        c.strokeStyle = 'rgba(74,40,12,0.35)';
        c.lineWidth = 1;
        for (let g = 0; g < 2; g++) {
          const gv = i * pw + pw * (0.3 + g * 0.4);
          c.beginPath();
          for (let u = 0; u <= long; u += 14) {
            const wob = Math.sin(u * 0.09 + hash(i * 7 + g) * 9) * 1.2;
            const X = px(u, gv + wob), Y = py(u, gv + wob);
            if (u === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
          }
          c.stroke();
        }
        // Board seam.
        c.fillStyle = 'rgba(24,10,2,0.65)';
        if (horiz) c.fillRect(sx, sy + (i + 1) * pw - 1, w, 1.5);
        else c.fillRect(sx + (i + 1) * pw - 1, sy, 1.5, h);
      }
      // Cross braces every ~56px, nailed at both ends.
      const braces = Math.max(1, Math.round(long / 56));
      for (let b = 0; b < braces; b++) {
        const u0 = (b + 0.12) * (long / braces);
        const u1 = (b + 0.88) * (long / braces);
        c.strokeStyle = 'rgba(58,30,10,0.85)';
        c.lineWidth = Math.max(4, Math.min(7, short * 0.2));
        c.beginPath();
        c.moveTo(px(u0, 2), py(u0, 2));
        c.lineTo(px(u1, short - 2), py(u1, short - 2));
        c.stroke();
        c.strokeStyle = 'rgba(255,214,160,0.18)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(px(u0, 1), py(u0, 1));
        c.lineTo(px(u1, short - 3), py(u1, short - 3));
        c.stroke();
        c.fillStyle = 'rgba(210,210,215,0.8)';
        for (const [nu, nv] of [[u0, 4], [u1, short - 4]] as const) {
          c.beginPath();
          c.arc(px(nu, nv), py(nu, nv), 1.4, 0, Math.PI * 2);
          c.fill();
        }
      }
    } else if (wall.material === MaterialType.METAL) {
      // Corrugated plate barricade: ribs, weld seam, rivets, rust weep.
      for (let u = 4; u < long; u += 10) {
        c.fillStyle = 'rgba(255,255,255,0.10)';
        if (horiz) c.fillRect(sx + u, sy, 2, h); else c.fillRect(sx, sy + u, w, 2);
        c.fillStyle = 'rgba(0,0,0,0.20)';
        if (horiz) c.fillRect(sx + u + 3, sy, 2, h); else c.fillRect(sx, sy + u + 3, w, 2);
      }
      // Weld seam across the middle.
      c.fillStyle = 'rgba(0,0,0,0.35)';
      if (horiz) c.fillRect(sx, sy + h / 2 - 0.75, w, 1.5);
      else c.fillRect(sx + w / 2 - 0.75, sy, 1.5, h);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      if (horiz) c.fillRect(sx, sy + h / 2 + 0.75, w, 1);
      else c.fillRect(sx + w / 2 + 0.75, sy, 1, h);
      // Rivet rows along both long edges.
      c.fillStyle = 'rgba(205,220,235,0.55)';
      for (let u = 6; u < long - 3; u += 22) {
        for (const v of [4, short - 4]) {
          c.beginPath();
          c.arc(px(u, v), py(u, v), 1.6, 0, Math.PI * 2);
          c.fill();
        }
      }
      // Rust streaks bleeding from a few rivets.
      for (let i = 0; i < 4; i++) {
        const u = 8 + hash(i * 17) * Math.max(1, long - 16);
        const len = short * (0.35 + hash(i * 23) * 0.5);
        c.fillStyle = 'rgba(146,78,36,0.20)';
        if (horiz) c.fillRect(sx + u, sy + 4, 2.5, len);
        else c.fillRect(sx + 4, sy + u, len, 2.5);
      }
    } else if (wall.material === MaterialType.GLASS) {
      // Framed panes with a double shine.
      const panes = Math.max(1, Math.round(long / 30));
      c.fillStyle = 'rgba(10,18,24,0.55)';
      for (let i = 1; i < panes; i++) {
        const u = (i * long) / panes;
        if (horiz) c.fillRect(sx + u - 1, sy, 2, h);
        else c.fillRect(sx, sy + u - 1, w, 2);
      }
      if (horiz) c.fillRect(sx, sy + h / 2 - 1, w, 2);
      else c.fillRect(sx + w / 2 - 1, sy, 2, h);
      c.strokeStyle = 'rgba(255,255,255,0.16)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(px(long * 0.12, short * 0.95), py(long * 0.12, short * 0.95));
      c.lineTo(px(long * 0.45, short * 0.05), py(long * 0.45, short * 0.05));
      c.stroke();
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(px(long * 0.52, short * 0.95), py(long * 0.52, short * 0.95));
      c.lineTo(px(long * 0.78, short * 0.05), py(long * 0.78, short * 0.05));
      c.stroke();
    } else if (wall.material === MaterialType.EXPLOSIVE) {
      // Hazard band along the base, warning triangle centred.
      const band = Math.min(9, short * 0.3);
      c.save();
      c.beginPath();
      if (horiz) c.rect(sx, sy + h - band, w, band);
      else c.rect(sx + w - band, sy, band, h);
      c.clip();
      c.fillStyle = 'rgba(20,16,4,0.75)';
      c.fillRect(sx, sy, w, h);
      c.strokeStyle = 'rgba(255,200,0,0.55)';
      c.lineWidth = 4;
      for (let u = -short; u < long + short; u += 12) {
        c.beginPath();
        c.moveTo(px(u, short), py(u, short));
        c.lineTo(px(u + band, short - band), py(u + band, short - band));
        c.stroke();
      }
      c.restore();
      const cx = sx + w / 2;
      const cy = sy + h / 2;
      c.fillStyle = 'rgba(255,200,0,0.5)';
      c.beginPath();
      c.moveTo(cx, cy - 6);
      c.lineTo(cx - 5, cy + 4);
      c.lineTo(cx + 5, cy + 4);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(20,16,4,0.9)';
      c.fillRect(cx - 0.75, cy - 2.5, 1.5, 4);
      c.fillRect(cx - 0.75, cy + 2, 1.5, 1.5);
    } else {
      // Ruined building wall: offset block courses, spalls, chipped crown.
      const rowH = Math.max(10, Math.min(17, short / 2));
      const blockL = Math.max(22, Math.min(36, long / 3.5));
      const rows = Math.ceil(short / rowH);
      for (let r = 0; r < rows; r++) {
        const v = r * rowH;
        const off = (r % 2) * blockL * 0.5;
        for (let u = -blockL + off, i = 0; u < long; u += blockL, i++) {
          const t = hash(r * 41 + i * 11);
          c.fillStyle = t > 0.55 ? `rgba(255,255,255,${0.03 + t * 0.05})` : `rgba(0,0,0,${0.04 + t * 0.07})`;
          if (horiz) c.fillRect(sx + u, sy + v, blockL, rowH);
          else c.fillRect(sx + v, sy + u, rowH, blockL);
          // Mortar joint.
          c.fillStyle = 'rgba(12,12,14,0.5)';
          if (horiz) c.fillRect(sx + u + blockL - 1, sy + v, 1.5, rowH);
          else c.fillRect(sx + v, sy + u + blockL - 1, rowH, 1.5);
        }
        c.fillStyle = 'rgba(12,12,14,0.55)';
        if (horiz) c.fillRect(sx, sy + v + rowH - 1, w, 1.5);
        else c.fillRect(sx + v + rowH - 1, sy, 1.5, h);
        c.fillStyle = 'rgba(255,255,255,0.07)';
        if (horiz) c.fillRect(sx, sy + v, w, 1);
        else c.fillRect(sx + v, sy, 1, h);
      }
      // Spalled patches where the face has blown off.
      for (let i = 0; i < 3; i++) {
        const u = hash(i * 19) * long;
        const v = hash(i * 29) * short;
        const rad = 3 + hash(i * 37) * Math.min(7, short * 0.22);
        c.fillStyle = 'rgba(18,17,16,0.35)';
        c.beginPath();
        c.ellipse(px(u, v), py(u, v), horiz ? rad * 1.5 : rad, horiz ? rad : rad * 1.5, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.10)';
        c.lineWidth = 1;
        c.stroke();
      }
      // Chipped crown: dark notches bitten out of the top edge (inside rect).
      c.fillStyle = 'rgba(10,10,12,0.45)';
      for (let u = 6; u < long - 4; u += 13) {
        if (hash(u) < 0.45) continue;
        const nw = 4 + hash(u * 3) * 6;
        const nd = 2 + hash(u * 5) * 3.5;
        c.beginPath();
        c.moveTo(px(u, 0), py(u, 0));
        c.lineTo(px(u + nw / 2, nd), py(u + nw / 2, nd));
        c.lineTo(px(u + nw, 0), py(u + nw, 0));
        c.closePath();
        c.fill();
      }
      // One bent rebar whisker near a spall on longer walls.
      if (long >= 70) {
        const u = long * (0.25 + hash(3) * 0.5);
        c.strokeStyle = 'rgba(150,84,40,0.75)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(px(u, short * 0.45), py(u, short * 0.45));
        c.lineTo(px(u + 7, short * 0.45 - 4), py(u + 7, short * 0.45 - 4));
        c.lineTo(px(u + 11, short * 0.45 - 2), py(u + 11, short * 0.45 - 2));
        c.stroke();
      }
    }
    // Grime settling at the base, whichever the material.
    const grime = c.createLinearGradient(sx, sy + h * 0.72, sx, sy + h);
    grime.addColorStop(0, 'rgba(0,0,0,0)');
    grime.addColorStop(1, 'rgba(0,0,0,0.28)');
    c.fillStyle = grime;
    c.fillRect(sx, sy + h * 0.72, w, h * 0.28);
    c.restore();

    // Damage phase overlay
    if (wall.damagePhase >= 1) {
      let overlay = vis.phase1Overlay;
      if (wall.damagePhase >= 3) {
        // Critical — pulse the overlay
        const critPulse = 0.5 + Math.sin(this.time * GAME_CONSTANTS.WALL_CRITICAL_PULSE_SPEED) * 0.5;
        c.globalAlpha = critPulse;
        overlay = vis.phase3Overlay;
      } else if (wall.damagePhase >= 2) {
        overlay = vis.phase2Overlay;
      }
      c.fillStyle = overlay;
      c.fillRect(sx, sy, w, h);
      c.globalAlpha = 1;
    }

    // Crack lines based on damage phase
    if (wall.damagePhase >= 1) {
      c.strokeStyle = vis.crackColor;
      c.lineWidth = 1;
      // Use wall id as seed for deterministic cracks
      const seed = wall.id * 1337;
      const numCracks = wall.damagePhase * 2 + 1;
      for (let i = 0; i < numCracks; i++) {
        const s = seed + i * 7919;
        const x1 = sx + (((s * 13) % 100) / 100) * w;
        const y1 = sy + (((s * 17) % 100) / 100) * h;
        const x2 = x1 + (((s * 23) % 60) - 30);
        const y2 = y1 + (((s * 29) % 60) - 30);
        const xm = (x1 + x2) / 2 + (((s * 37) % 20) - 10);
        const ym = (y1 + y2) / 2 + (((s * 41) % 20) - 10);
        c.beginPath();
        c.moveTo(x1, y1);
        c.quadraticCurveTo(xm, ym, x2, y2);
        c.stroke();
      }
    }

    // PHASE 22B — 3D bevels: top + left = highlight, bottom + right = shadow
    // Top highlight edge
    c.fillStyle = vis.highlightColor;
    c.fillRect(sx, sy, w, 2);
    // Left highlight edge (lighter bevel)
    c.globalAlpha = 0.35;
    c.fillStyle = '#ffffff';
    c.fillRect(sx, sy, 1, h);
    c.globalAlpha = 1;

    // Bottom shadow edge
    c.fillStyle = vis.shadowColor;
    c.fillRect(sx, sy + h - 2, w, 2);
    // Right shadow edge (darker bevel)
    c.globalAlpha = 0.3;
    c.fillStyle = '#000000';
    c.fillRect(sx + w - 1, sy, 1, h);
    c.globalAlpha = 1;

    // Inner bevel gradient (subtle top-to-bottom depth)
    const bevelGrad = c.createLinearGradient(sx, sy, sx, sy + h);
    bevelGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
    bevelGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
    bevelGrad.addColorStop(1, 'rgba(0,0,0,0.1)');
    c.fillStyle = bevelGrad;
    c.fillRect(sx + 1, sy + 2, w - 2, h - 4);

    // Stroke border
    c.strokeStyle = vis.strokeColor;
    c.lineWidth = vis.strokeWidth;
    c.strokeRect(sx, sy, w, h);

    // Clear shadow
    c.shadowColor = 'transparent';
    c.shadowBlur = 0;
  }

  // ===== Phase 35 — Environmental Clutter =====
  /** Brief white impact flash over a prop that just took damage (k: 1 → 0). */
  drawClutterFlash(cl: ClutterProp, k: number) {
    if (!cl.alive || k <= 0) return;
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(cl.x + cl.width / 2, cl.y + cl.height / 2);
    const z = this.zoom;
    c.save();
    c.translate(sx, sy);
    c.rotate(cl.angle);
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.55 * k;
    c.fillStyle = '#FFF2D8';
    // Session 78 — flash matches the collider circle (the prop's silhouette)
    c.beginPath();
    c.arc(0, 0, propRadius(cl) * z, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  drawClutter(cl: ClutterProp) {
    this.trackProp(`c${cl.id}`, cl.alive, cl.x + cl.width / 2, cl.y + cl.height / 2, cl.width, cl.height, cl.clutterType);
    if (!cl.alive) return;
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(cl.x + cl.width / 2, cl.y + cl.height / 2);
    const z = this.zoom;
    const w = cl.width * z;
    const h = cl.height * z;

    // Session 78 — the prop is drawn INSIDE its collider circle, so what the tank bumps
    // into is exactly what the player sees (no invisible box edges).
    const pr = propRadius(cl) * z;
    c.save();
    c.shadowColor = `rgba(0,0,0,${this.arenaVisual.propShadowAlpha})`;
    c.shadowBlur = 8;
    c.fillStyle = `rgba(0,0,0,${this.arenaVisual.propShadowAlpha})`;
    c.beginPath();
    c.arc(sx + 5, sy + 6, pr, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.save();
    c.translate(sx, sy);
    c.beginPath();
    c.arc(0, 0, pr, 0, Math.PI * 2);
    c.clip();
    c.rotate(cl.angle);

    // Type-based colour palette — Session 78: from the env-theme module (no per-call object)
    const p = propPalette(cl.clutterType);

    // Damage tint
    const dmgAlpha = cl.damagePhase >= 1 ? 0.3 : 0;

    // Directional metal/wood face gives the small prop volume (contact shadow drawn above,
    // outside the silhouette clip).
    const propFace = c.createLinearGradient(0, -h / 2, 0, h / 2);
    propFace.addColorStop(0, p.accent);
    propFace.addColorStop(0.2, p.fill);
    propFace.addColorStop(0.75, p.fill);
    propFace.addColorStop(1, p.stroke);
    c.fillStyle = propFace;
    c.fillRect(-w / 2, -h / 2, w, h);

    // Damage overlay
    if (dmgAlpha > 0) {
      c.fillStyle = `rgba(255,80,20,${dmgAlpha})`;
      c.fillRect(-w / 2, -h / 2, w, h);
    }

    // Border + thin specular lip.
    c.strokeStyle = p.stroke;
    c.lineWidth = 1;
    c.strokeRect(-w / 2, -h / 2, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.13)';
    c.beginPath();
    c.moveTo(-w / 2 + 2, -h / 2 + 2);
    c.lineTo(w / 2 - 2, -h / 2 + 2);
    c.stroke();

    // Accent detail (type-specific)
    if (cl.clutterType === 'BARREL') {
      // Horizontal bands
      c.strokeStyle = p.accent;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-w / 2, -h / 6); c.lineTo(w / 2, -h / 6);
      c.moveTo(-w / 2, h / 6); c.lineTo(w / 2, h / 6);
      c.stroke();
      // Hazard chevron stripes across the belly — reads instantly as "explosive".
      c.save();
      c.beginPath();
      c.rect(-w / 2, -h / 6, w, h / 3);
      c.clip();
      c.strokeStyle = 'rgba(255,200,40,0.85)';
      c.lineWidth = 2;
      for (let sxo = -w; sxo < w; sxo += 6) {
        c.beginPath();
        c.moveTo(sxo, h / 6);
        c.lineTo(sxo + h / 3, -h / 6);
        c.stroke();
      }
      c.restore();
      // Pulsing warning glow so the player registers the detonation risk/opportunity.
      const warn = 0.4 + Math.sin(this.time * 5 + cl.id) * 0.3;
      c.strokeStyle = `rgba(255,120,30,${warn})`;
      c.shadowColor = '#FF6A00';
      c.shadowBlur = 8 + warn * 6;
      c.lineWidth = 1.5;
      c.strokeRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
      c.shadowBlur = 0;
    } else if (cl.clutterType === 'FIRE_BARREL') {
      // Red/orange hazard banding and a bright, slow pulse distinguish this
      // NGX-only object from the standard explosive BARREL.
      c.strokeStyle = p.accent;
      c.lineWidth = Math.max(1, 1.5 * z);
      c.beginPath();
      c.moveTo(-w / 2, -h / 5); c.lineTo(w / 2, -h / 5);
      c.moveTo(-w / 2, h / 5); c.lineTo(w / 2, h / 5);
      c.stroke();
      c.save();
      c.beginPath();
      c.rect(-w / 2, -h / 6, w, h / 3);
      c.clip();
      c.strokeStyle = 'rgba(255,210,75,0.95)';
      c.lineWidth = Math.max(2, 2.5 * z);
      for (let sxo = -w; sxo < w; sxo += Math.max(6, 7 * z)) {
        c.beginPath();
        c.moveTo(sxo, h / 6);
        c.lineTo(sxo + h / 3, -h / 6);
        c.stroke();
      }
      c.restore();
      const warn = 0.58 + Math.sin(this.time * 4 + cl.id) * 0.28;
      c.strokeStyle = `rgba(255,75,24,${warn})`;
      c.shadowColor = '#FF3B16';
      c.shadowBlur = (10 + warn * 8) * z;
      c.lineWidth = Math.max(1.5, 2 * z);
      c.strokeRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
      c.shadowBlur = 0;
    } else if (cl.clutterType === 'CRATE') {
      // Cross boards
      c.strokeStyle = p.accent;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, h / 2);
      c.moveTo(w / 2, -h / 2); c.lineTo(-w / 2, h / 2);
      c.stroke();
    } else if (cl.clutterType === 'PILLAR') {
      // Top highlight
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(-w / 2, -h / 2, w, 2);
    } else if (cl.clutterType === 'TIRE_STACK') {
      // Concentric rubber rings — reads as a stack of tyres from the top camera.
      c.strokeStyle = p.accent;
      c.lineWidth = Math.max(1, 1.4 * z);
      const rings = 3;
      for (let ri = 1; ri <= rings; ri++) {
        const rr2 = (Math.min(w, h) / 2) * (ri / (rings + 0.4));
        c.beginPath();
        c.arc(0, 0, rr2, 0, Math.PI * 2);
        c.stroke();
      }
      // Dark hub hole in the middle.
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.arc(0, 0, Math.min(w, h) * 0.12, 0, Math.PI * 2);
      c.fill();
    } else if (cl.clutterType === 'CONTAINER') {
      // Vertical corrugation ribs — the signature shipping-container profile.
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.lineWidth = Math.max(1, 1 * z);
      for (let rx = -w / 2 + w / 8; rx < w / 2; rx += w / 8) {
        c.beginPath();
        c.moveTo(rx, -h / 2 + 2);
        c.lineTo(rx, h / 2 - 2);
        c.stroke();
      }
      // Weld-line lip top & bottom + a corner-casting accent.
      c.strokeStyle = p.accent;
      c.lineWidth = Math.max(1, 1.2 * z);
      c.beginPath();
      c.moveTo(-w / 2, -h / 2 + 3); c.lineTo(w / 2, -h / 2 + 3);
      c.moveTo(-w / 2, h / 2 - 3); c.lineTo(w / 2, h / 2 - 3);
      c.stroke();
    }

    c.restore();

    // Session 78 — hard silhouette rim + top-left rim light (ENV_THEME.propRim)
    const rim = ENV_THEME.propRim;
    c.beginPath();
    c.arc(sx, sy, pr, 0, Math.PI * 2);
    c.strokeStyle = rim.color;
    c.lineWidth = rim.width * z;
    c.stroke();
    c.beginPath();
    c.arc(sx, sy, Math.max(1, pr - rim.width * z), Math.PI * 1.05, Math.PI * 1.7);
    c.strokeStyle = rim.lightColor;
    c.lineWidth = rim.lightWidth * z;
    c.stroke();
  }

  /** NGX Fire Barrel lingering ground fire: low, pulsing, and zone-readable. */
  drawFirePatch(patch: FirePatch, time: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(patch.x, patch.y);
    const z = this.zoom;
    const radius = patch.radius * z;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2 + patch.x * 0.01);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.38 + pulse * 0.12;
    c.fillStyle = 'rgba(255,54,12,0.24)';
    c.shadowColor = '#FF3D12';
    c.shadowBlur = 12 * z;
    c.beginPath();
    c.ellipse(sx, sy, radius, radius * 0.72, 0, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    c.globalAlpha = 0.55 + pulse * 0.18;
    c.strokeStyle = 'rgba(255,154,44,0.72)';
    c.lineWidth = Math.max(1.5, 2 * z);
    c.setLineDash([7 * z, 5 * z]);
    c.lineDashOffset = -time * 18 * z;
    c.beginPath();
    c.ellipse(sx, sy, radius * 0.94, radius * 0.67, 0, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  /** THE RITE (D24) — zero-text violet implosion. t: 0 → 1 over the Rite.
   *  0–0.35 the world is swallowed into a shrinking violet iris; 0.35–0.8 pure void
   *  with a breathing singularity; 0.8–1 a white-violet flash hands over to the new run. */
  drawTyphonRite(t: number) {
    const c = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    const cx = w / 2, cy = h / 2;
    const diag = Math.hypot(w, h);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    const swallow = Math.min(1, t / 0.35);
    // Iris: everything outside a closing circle goes to void.
    const iris = diag * 0.6 * (1 - swallow * swallow);
    c.fillStyle = '#05010B';
    c.beginPath();
    c.rect(0, 0, w, h);
    if (iris > 1) c.arc(cx, cy, iris, 0, Math.PI * 2, true);
    c.fill('evenodd');
    // Violet bleed on the iris edge.
    if (iris > 1) {
      const g = c.createRadialGradient(cx, cy, iris * 0.7, cx, cy, iris);
      g.addColorStop(0, 'rgba(155,92,255,0)');
      g.addColorStop(1, `rgba(155,92,255,${(0.55 * swallow).toFixed(3)})`);
      c.fillStyle = g;
      c.beginPath(); c.arc(cx, cy, iris, 0, Math.PI * 2); c.fill();
    }
    // Singularity: spiralling arms around a black core.
    const core = Math.min(w, h) * (0.05 + 0.03 * Math.sin(t * 18));
    const arms = 5;
    c.globalCompositeOperation = 'lighter';
    for (let a = 0; a < arms; a++) {
      const base = t * 9 + (a / arms) * Math.PI * 2;
      c.strokeStyle = `rgba(${a % 2 ? 255 : 155},${a % 2 ? 60 : 92},${a % 2 ? 210 : 255},${(0.5 * swallow).toFixed(3)})`;
      c.lineWidth = 3;
      c.beginPath();
      for (let i = 0; i <= 24; i++) {
        const k = i / 24;
        const rr = core + k * Math.min(w, h) * 0.45 * (1 - t * 0.5);
        const ang = base + k * 3.2;
        const x = cx + Math.cos(ang) * rr, y = cy + Math.sin(ang) * rr;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
    const halo = c.createRadialGradient(cx, cy, core * 0.6, cx, cy, core * 3);
    halo.addColorStop(0, 'rgba(0,0,0,1)');
    halo.addColorStop(0.35, 'rgba(155,92,255,0.6)');
    halo.addColorStop(1, 'rgba(155,92,255,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(cx, cy, core * 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#000';
    c.beginPath(); c.arc(cx, cy, core, 0, Math.PI * 2); c.fill();
    // Hand-off flash.
    if (t > 0.8) {
      const f = (t - 0.8) / 0.2;
      c.fillStyle = `rgba(226,208,255,${Math.min(1, f * 1.2).toFixed(3)})`;
      c.fillRect(0, 0, w, h);
    }
    c.restore();
  }

  /** THE LAST SUPPER overlay — the hull is gone and the only currency left is meat.
   *  Reads out: the starving clock, how much hull the feeds have already bought back,
   *  how many lunges are left, and the scar this comeback will cost. */
  drawThroneReclaimedOverlay(
    timeLeft: number,
    totalTime: number,
    lunges: number,
    feeds: number,
    revive: number,
    flash: number,
    supperNumber: number,
    scarPct: number,
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    // Starving vignette — tightens as the clock runs out.
    const ratio = Math.max(0, Math.min(1, totalTime > 0 ? timeLeft / totalTime : 0));
    const panic = 1 - ratio;
    c.fillStyle = `rgba(28, 0, 0, ${(0.3 + panic * 0.3).toFixed(3)})`;
    c.fillRect(0, 0, w, h);
    const vig = c.createRadialGradient(cx, cy, h * (0.22 - panic * 0.1), cx, cy, h * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(60,0,0,${(0.45 + panic * 0.35).toFixed(3)})`);
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // Feed confirm — a hot red slam across the frame each time the jaws land.
    if (flash > 0) {
      c.globalAlpha = Math.min(0.5, flash);
      c.fillStyle = '#FF3B2F';
      c.fillRect(0, 0, w, h);
      c.globalAlpha = 1;
    }

    c.textAlign = 'center';

    // Title
    const pulse = 0.72 + Math.sin(this.time * 9) * 0.28;
    c.globalAlpha = pulse;
    c.font = `bold 42px ${UI_THEME.fontFamily}`;
    c.fillStyle = '#FF2A1A';
    c.shadowColor = '#FF2A1A';
    c.shadowBlur = 24;
    c.fillText('THE LAST SUPPER', cx, cy - 74);
    c.shadowBlur = 0;
    c.globalAlpha = 1;

    c.font = `13px ${UI_THEME.fontFamily}`;
    c.fillStyle = '#E8DED2';
    c.fillText('LUNGE [SHIFT] · EAT ANYTHING · HULLS, CHAFF, SCRAP', cx, cy - 48);

    // --- hull reclaimed meter -------------------------------------------------
    const barW = 320;
    const barX = cx - barW / 2;
    const barY = cy - 26;
    c.fillStyle = 'rgba(0,0,0,0.65)';
    c.fillRect(barX, barY, barW, 16);
    const rv = Math.max(0, Math.min(1, revive));
    if (rv > 0) {
      const g = c.createLinearGradient(barX, 0, barX + barW * rv, 0);
      g.addColorStop(0, '#8A1B1B');
      g.addColorStop(1, '#FF3B2F');
      c.fillStyle = g;
      c.fillRect(barX, barY, barW * rv, 16);
    }
    c.strokeStyle = 'rgba(255,90,60,0.7)';
    c.lineWidth = 1;
    c.strokeRect(barX + 0.5, barY + 0.5, barW - 1, 15);
    c.font = `bold 11px ${UI_THEME.fontFamily}`;
    c.fillStyle = rv > 0 ? '#FFFFFF' : '#8A8580';
    c.textAlign = 'left';
    c.fillText(`HULL RECLAIMED  ${Math.round(rv * 100)}%`, barX + 6, barY + 12);
    c.textAlign = 'right';
    c.fillText(feeds > 0 ? `FED ×${feeds}` : 'STARVING', barX + barW - 6, barY + 12);
    c.textAlign = 'center';

    // --- starving clock -------------------------------------------------------
    const tY = barY + 24;
    c.fillStyle = 'rgba(0,0,0,0.6)';
    c.fillRect(barX, tY, barW, 5);
    c.fillStyle = ratio > 0.35 ? '#C7802A' : '#FF2A1A';
    c.fillRect(barX, tY, barW * ratio, 5);

    // --- lunge pips -----------------------------------------------------------
    const pipY = tY + 22;
    const pipR = 6;
    const shown = Math.max(lunges, 0);
    const totalPips = Math.max(shown, 1);
    const gap = 22;
    const startX = cx - ((totalPips - 1) * gap) / 2;
    for (let i = 0; i < totalPips; i++) {
      const px = startX + i * gap;
      c.beginPath();
      c.arc(px, pipY, pipR, 0, Math.PI * 2);
      if (i < shown) {
        c.fillStyle = '#FF3B2F';
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.7)';
      } else {
        c.fillStyle = 'rgba(0,0,0,0.5)';
        c.fill();
        c.strokeStyle = 'rgba(255,90,60,0.35)';
      }
      c.lineWidth = 1.5;
      c.stroke();
    }
    c.font = `10px ${UI_THEME.fontFamily}`;
    c.fillStyle = '#8A8580';
    c.fillText(shown > 0 ? 'LUNGES' : 'NO LUNGES LEFT', cx, pipY + 20);

    // --- the cost -------------------------------------------------------------
    c.font = `bold 12px ${UI_THEME.fontFamily}`;
    c.fillStyle = '#C7802A';
    c.fillText(`SUPPER ${supperNumber}  ·  SURVIVING COSTS −${scarPct}% MAX HULL`, cx, pipY + 42);

    c.textAlign = 'left';
    c.globalAlpha = 1;
  }

  // ========================
  // MENU & GAME OVER
  // ========================

  drawScrap(scrap: ScrapPickup) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(scrap.x, scrap.y);
    const size = GAME_CONSTANTS.SCRAP_SIZE;

    // Pulsing glow
    const pulse = 0.6 + Math.sin(this.time * 8 + scrap.id * 2) * 0.4;
    c.shadowColor = '#FFD700';
    c.shadowBlur = 8 * pulse;

    // Golden diamond shape
    c.save();
    c.translate(sx, sy);
    c.rotate(this.time * 3 + scrap.id); // spinning
    c.fillStyle = `rgba(255, 215, 0, ${pulse})`;
    c.beginPath();
    c.moveTo(0, -size);
    c.lineTo(size, 0);
    c.lineTo(0, size);
    c.lineTo(-size, 0);
    c.closePath();
    c.fill();

    // Inner bright core
    c.fillStyle = `rgba(255, 255, 200, ${pulse * 0.8})`;
    c.beginPath();
    c.moveTo(0, -size * 0.5);
    c.lineTo(size * 0.5, 0);
    c.lineTo(0, size * 0.5);
    c.lineTo(-size * 0.5, 0);
    c.closePath();
    c.fill();

    c.restore();
    c.shadowBlur = 0;
  }

  // ===== Phase 33 — Power Weapon / Heavy Ordnance visuals =====

  /** A heavy red Micro Warhead projectile — fat hot core, blinking arming light,
   *  and a smoky directional fuel trail. */
  drawWarhead(wx: number, wy: number, vx: number, vy: number, variant: 'MICRO' | 'CALAMITY' | 'AMBER' = 'MICRO') {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const speed = Math.sqrt(vx * vx + vy * vy) || 1;
    const nx = -vx / speed;
    const ny = -vy / speed;

    // === CALAMITY — a captive miniature sun. Radiant golden orb, pulsing corona,
    //     fiery molten trail. Destroys everything it touches. ===
    if (variant === 'CALAMITY') {
      const R = GAME_CONSTANTS.CALAMITY_RADIUS;
      const pulse = 0.85 + Math.sin(this.time * 14) * 0.15;
      // Molten trail
      const tLen = 40;
      const tg = c.createLinearGradient(sx, sy, sx + nx * tLen, sy + ny * tLen);
      tg.addColorStop(0, 'rgba(255, 210, 90, 0.8)');
      tg.addColorStop(0.5, 'rgba(255, 140, 30, 0.35)');
      tg.addColorStop(1, 'transparent');
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx + nx * tLen, sy + ny * tLen);
      c.strokeStyle = tg;
      c.lineWidth = 15;
      c.lineCap = 'round';
      c.stroke();
      c.lineCap = 'butt';
      // Outer corona glow
      c.shadowColor = '#FFC84D';
      c.shadowBlur = 34 * pulse;
      const cg = c.createRadialGradient(sx, sy, 0, sx, sy, R * 2.2 * pulse);
      cg.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
      cg.addColorStop(0.4, 'rgba(255, 190, 70, 0.7)');
      cg.addColorStop(1, 'transparent');
      c.beginPath();
      c.arc(sx, sy, R * 2.2 * pulse, 0, Math.PI * 2);
      c.fillStyle = cg;
      c.fill();
      // Radiant flare spikes
      c.strokeStyle = 'rgba(255, 235, 160, 0.55)';
      c.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = this.time * 1.5 + (i * Math.PI) / 4;
        const inner = R * 1.1;
        const outer = R * (2.0 + Math.sin(this.time * 8 + i) * 0.5);
        c.beginPath();
        c.moveTo(sx + Math.cos(a) * inner, sy + Math.sin(a) * inner);
        c.lineTo(sx + Math.cos(a) * outer, sy + Math.sin(a) * outer);
        c.stroke();
      }
      // Solid sun body
      c.beginPath();
      c.arc(sx, sy, R, 0, Math.PI * 2);
      c.fillStyle = '#FFB020';
      c.fill();
      c.beginPath();
      c.arc(sx, sy, R * 0.55, 0, Math.PI * 2);
      c.fillStyle = '#FFF6D8';
      c.fill();
      c.shadowBlur = 0;
      return;
    }

    // Smoky fuel trail behind the round
    const trailLen = 26;
    const grad = c.createLinearGradient(sx, sy, sx + nx * trailLen, sy + ny * trailLen);
    grad.addColorStop(0, 'rgba(255, 120, 40, 0.7)');
    grad.addColorStop(0.5, 'rgba(200, 50, 20, 0.35)');
    grad.addColorStop(1, 'transparent');
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + nx * trailLen, sy + ny * trailLen);
    c.strokeStyle = grad;
    c.lineWidth = 11;
    c.lineCap = 'round';
    c.stroke();
    c.lineCap = 'butt';

    // Outer glow body
    c.shadowColor = '#FF2A1A';
    c.shadowBlur = 16;
    c.beginPath();
    c.arc(sx, sy, GAME_CONSTANTS.WARHEAD_RADIUS, 0, Math.PI * 2);
    c.fillStyle = '#CC1A0A';
    c.fill();
    // Hot inner core
    c.beginPath();
    c.arc(sx, sy, GAME_CONSTANTS.WARHEAD_RADIUS * 0.55, 0, Math.PI * 2);
    c.fillStyle = '#FFD0A0';
    c.fill();
    c.shadowBlur = 0;

    // Blinking arming light
    const blink = (Math.sin(this.time * 30) + 1) * 0.5;
    c.globalAlpha = 0.4 + blink * 0.6;
    c.beginPath();
    c.arc(sx, sy, 2.2, 0, Math.PI * 2);
    c.fillStyle = '#FFFFFF';
    c.fill();
    c.globalAlpha = 1;
  }

  /** Expanding shockwave ring on warhead detonation. progress 0..1. */
  drawWarheadBlast(wx: number, wy: number, progress: number, radius: number, variant: 'MICRO' | 'CALAMITY' | 'AMBER' = 'MICRO') {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const eased = 1 - Math.pow(1 - progress, 2);
    const r = radius * eased;
    const alpha = (1 - progress) * 0.9;
    const isSun = variant === 'CALAMITY';
    const isAmber = variant === 'AMBER';

    if (isAmber) {
      // AMBER collapse: a violent IMPLODING ring — starts wide and contracts to
      // the core, with a violet-amber colour shift. Feels like spacetime snapping.
      const implodeR = radius * (1 - eased) + 4; // contracts inward
      const outerA = alpha * 0.8;
      // Outer contraction ring — violet
      c.beginPath();
      c.arc(sx, sy, implodeR, 0, Math.PI * 2);
      c.strokeStyle = `rgba(160, 90, 255, ${outerA})`;
      c.lineWidth = 8 * (1 - progress) + 2;
      c.stroke();
      // Inner hot ring — amber
      c.beginPath();
      c.arc(sx, sy, implodeR * 0.6, 0, Math.PI * 2);
      c.strokeStyle = `rgba(255, 176, 59, ${outerA * 0.7})`;
      c.lineWidth = 4 * (1 - progress) + 1;
      c.stroke();
      // Core flash — white-violet that lingers
      if (progress < 0.5) {
        const coreA = (0.5 - progress) * 1.6;
        const g = c.createRadialGradient(sx, sy, 0, sx, sy, implodeR * 0.5);
        g.addColorStop(0, `rgba(240, 220, 255, ${coreA})`);
        g.addColorStop(0.5, `rgba(140, 80, 220, ${coreA * 0.6})`);
        g.addColorStop(1, 'transparent');
        c.beginPath();
        c.arc(sx, sy, implodeR * 0.5, 0, Math.PI * 2);
        c.fillStyle = g;
        c.fill();
      }
      // Distortion tendrils — 8 faint radial streaks collapsing inward
      c.save();
      c.strokeStyle = `rgba(160, 90, 255, ${alpha * 0.35})`;
      c.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8 + progress * 1.5;
        const fromR = implodeR * 1.1;
        const toR = implodeR * 0.3;
        c.beginPath();
        c.moveTo(sx + Math.cos(a) * fromR, sy + Math.sin(a) * fromR);
        c.lineTo(sx + Math.cos(a) * toR, sy + Math.sin(a) * toR);
        c.stroke();
      }
      c.restore();
      return;
    }

    // MICRO / CALAMITY — expanding shock ring.
    // Bright shock ring — golden solar flare for CALAMITY, hot orange for MICRO.
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.strokeStyle = isSun
      ? `rgba(255, 220, 120, ${alpha})`
      : `rgba(255, 170, 90, ${alpha})`;
    c.lineWidth = (isSun ? 10 : 6) * (1 - progress) + 1;
    c.stroke();
    if (isSun) {
      // Secondary trailing ring for a fuller solar detonation
      c.beginPath();
      c.arc(sx, sy, r * 0.82, 0, Math.PI * 2);
      c.strokeStyle = `rgba(255, 160, 40, ${alpha * 0.6})`;
      c.lineWidth = 5 * (1 - progress) + 1;
      c.stroke();
    }
    // Inner hot fill, fading fast (lingers longer + brighter for the sun)
    const fillThreshold = isSun ? 0.55 : 0.4;
    if (progress < fillThreshold) {
      const fillA = (fillThreshold - progress) * (isSun ? 1.0 : 0.8);
      const g = c.createRadialGradient(sx, sy, 0, sx, sy, r);
      if (isSun) {
        g.addColorStop(0, `rgba(255, 250, 225, ${fillA})`);
        g.addColorStop(0.45, `rgba(255, 190, 70, ${fillA * 0.7})`);
        g.addColorStop(1, 'transparent');
      } else {
        g.addColorStop(0, `rgba(255, 240, 200, ${fillA})`);
        g.addColorStop(0.5, `rgba(255, 120, 40, ${fillA * 0.6})`);
        g.addColorStop(1, 'transparent');
      }
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.fillStyle = g;
      c.fill();
    }
  }

  /** AMBER singularity. A dark event-horizon core wrapped in a rotating amber /
   *  violet accretion disk. While travelling it reads as a compact dark orb;
   *  once anchored it opens a faint pull-radius ring and drags glowing wisps
   *  inward, brightening and trembling as collapse nears (lifeFrac -> 0). */
  drawSingularity(
    wx: number,
    wy: number,
    spin: number,
    lifeFrac: number,
    pullRadius: number,
    anchored: boolean,
    coreRadius: number,
  ) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);

    // Imminent-collapse intensity ramps up as the well's life drains.
    const imminence = anchored ? Math.pow(1 - Math.max(0, Math.min(1, lifeFrac)), 2) : 0;
    const tremor = anchored ? (Math.sin(this.time * 40) * imminence * 2.5) : 0;
    const cx = sx + tremor;
    const cy = sy - tremor;

    if (anchored) {
      // Faint pull-radius boundary — shows the danger zone.
      c.beginPath();
      c.arc(sx, sy, pullRadius, 0, Math.PI * 2);
      c.strokeStyle = `rgba(255, 176, 59, ${0.06 + imminence * 0.10})`;
      c.lineWidth = 2;
      c.stroke();

      // Inward-spiralling accretion wisps.
      const wisps = 14;
      for (let i = 0; i < wisps; i++) {
        const base = (i / wisps) * Math.PI * 2;
        const a = base + spin * (1.4 + (i % 3) * 0.2);
        const rr = pullRadius * (0.30 + ((i * 0.11 + this.time * 0.6) % 0.7));
        const wx2 = cx + Math.cos(a) * rr;
        const wy2 = cy + Math.sin(a) * rr;
        const wx1 = cx + Math.cos(a + 0.4) * rr * 0.6;
        const wy1 = cy + Math.sin(a + 0.4) * rr * 0.6;
        c.beginPath();
        c.moveTo(wx2, wy2);
        c.quadraticCurveTo(cx, cy, wx1, wy1);
        c.strokeStyle = `rgba(${i % 2 ? '200,120,255' : '255,176,59'}, ${0.10 + imminence * 0.25})`;
        c.lineWidth = 1.5;
        c.stroke();
      }
    }

    // Rotating accretion disk around the core.
    const diskR = coreRadius * (anchored ? 2.4 : 1.4) * (1 + imminence * 0.5);
    c.save();
    c.translate(cx, cy);
    c.rotate(spin);
    const dg = c.createRadialGradient(0, 0, coreRadius * 0.5, 0, 0, diskR);
    dg.addColorStop(0, 'rgba(26, 16, 36, 0)');
    dg.addColorStop(0.55, `rgba(255, 176, 59, ${0.5 + imminence * 0.4})`);
    dg.addColorStop(0.8, `rgba(200, 120, 255, ${0.35 + imminence * 0.3})`);
    dg.addColorStop(1, 'transparent');
    c.beginPath();
    c.ellipse(0, 0, diskR, diskR * 0.62, 0, 0, Math.PI * 2);
    c.fillStyle = dg;
    c.fill();
    c.restore();

    // Outer lensing glow.
    c.shadowColor = '#C878FF';
    c.shadowBlur = 20 + imminence * 30;
    const glowR = coreRadius * (anchored ? 1.6 : 1.2);
    const gg = c.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    gg.addColorStop(0, 'rgba(255, 176, 59, 0.9)');
    gg.addColorStop(0.5, 'rgba(160, 90, 220, 0.5)');
    gg.addColorStop(1, 'transparent');
    c.beginPath();
    c.arc(cx, cy, glowR, 0, Math.PI * 2);
    c.fillStyle = gg;
    c.fill();
    c.shadowBlur = 0;

    // Event-horizon core — pure darkness with a thin amber rim.
    c.beginPath();
    c.arc(cx, cy, coreRadius, 0, Math.PI * 2);
    c.fillStyle = '#0A0610';
    c.fill();
    c.beginPath();
    c.arc(cx, cy, coreRadius, 0, Math.PI * 2);
    c.strokeStyle = `rgba(255, 200, 120, ${0.7 + imminence * 0.3})`;
    c.lineWidth = 1.5 + imminence * 1.5;
    c.stroke();
  }


  /** STORM CORE — the in-flight electric core and, once anchored, a crackling
   *  STORM NODE with a faint reach ring. Electric-blue palette; the lightning
   *  counterpart to AMBER's warm gravity well. */
  drawStormBolt(
    wx: number,
    wy: number,
    spin: number,
    lifeFrac: number,
    anchored: boolean,
    coreRadius: number,
    reachRadius: number,
  ) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const imminence = anchored ? Math.pow(1 - Math.max(0, Math.min(1, lifeFrac)), 2) : 0;
    const tremor = anchored ? Math.sin(this.time * 55) * (1 + imminence * 2) : 0;
    const cx = sx + tremor;
    const cy = sy - tremor;
    const coreR = coreRadius * (anchored ? 1.8 : 1.2);

    if (anchored) {
      // Faint reach ring — shows how far the node can strike.
      c.beginPath();
      c.arc(sx, sy, reachRadius, 0, Math.PI * 2);
      c.strokeStyle = `rgba(79, 200, 255, ${0.05 + imminence * 0.08})`;
      c.lineWidth = 2;
      c.stroke();

      // Crackling filaments radiating from the node.
      const sparks = 9;
      for (let i = 0; i < sparks; i++) {
        const a = (i / sparks) * Math.PI * 2 + spin * 0.8 + Math.sin(this.time * 20 + i) * 0.3;
        const len = coreR * (2.2 + ((i * 1.7 + this.time * 6) % 2.5));
        let px = cx, py = cy;
        c.beginPath();
        c.moveTo(px, py);
        const segs = 3;
        for (let s = 1; s <= segs; s++) {
          const t = s / segs;
          const jitter = (Math.sin(this.time * 30 + i * 7 + s * 13) ) * coreR * 0.5;
          px = cx + Math.cos(a) * len * t - Math.sin(a) * jitter;
          py = cy + Math.sin(a) * len * t + Math.cos(a) * jitter;
          c.lineTo(px, py);
        }
        c.strokeStyle = `rgba(150, 225, 255, ${0.25 + imminence * 0.35})`;
        c.lineWidth = 1.2;
        c.stroke();
      }
    }

    // Outer electric glow.
    c.shadowColor = '#4FC8FF';
    c.shadowBlur = 18 + imminence * 28;
    const glowR = coreR * 2.0;
    const gg = c.createRadialGradient(cx, cy, 0, cx, cy, glowR);
    gg.addColorStop(0, 'rgba(200, 245, 255, 0.95)');
    gg.addColorStop(0.45, 'rgba(79, 200, 255, 0.55)');
    gg.addColorStop(1, 'transparent');
    c.beginPath();
    c.arc(cx, cy, glowR, 0, Math.PI * 2);
    c.fillStyle = gg;
    c.fill();
    c.shadowBlur = 0;

    // White-hot core.
    c.beginPath();
    c.arc(cx, cy, coreR, 0, Math.PI * 2);
    c.fillStyle = '#EAFBFF';
    c.fill();
    c.beginPath();
    c.arc(cx, cy, coreR, 0, Math.PI * 2);
    c.strokeStyle = `rgba(79, 200, 255, ${0.8 + imminence * 0.2})`;
    c.lineWidth = 1.5 + imminence * 1.5;
    c.stroke();
  }

  /** A jagged chain-lightning bolt through a set of world points. Each segment
   *  is subdivided with seeded midpoint displacement for a crackling look, drawn
   *  as a cyan glow pass under a white-hot core. `frac` (1→0) fades it out. */
  drawLightningArc(
    points: { x: number; y: number }[],
    frac: number,
    seed: number,
    width: number,
  ) {
    if (points.length < 2) return;
    const c = this.ctx;
    const alpha = Math.max(0, Math.min(1, frac));

    // Build a jittered screen-space poly-line once, reuse for both passes.
    const pts: [number, number][] = [];
    const rand = (n: number) => {
      const v = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
      return v - Math.floor(v); // 0..1
    };
    let k = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, ay] = this.worldToScreen(points[i].x, points[i].y);
      const [bx, by] = this.worldToScreen(points[i + 1].x, points[i + 1].y);
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len; // perpendicular
      const subs = Math.max(3, Math.floor(len / 26));
      if (i === 0) pts.push([ax, ay]);
      for (let s = 1; s < subs; s++) {
        const t = s / subs;
        const amp = (rand(k++) - 0.5) * Math.min(26, len * 0.22);
        pts.push([ax + dx * t + nx * amp, ay + dy * t + ny * amp]);
      }
      pts.push([bx, by]);
    }

    const stroke = () => {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.stroke();
    };

    c.lineJoin = 'round';
    c.lineCap = 'round';
    // Glow pass.
    c.shadowColor = '#4FC8FF';
    c.shadowBlur = 14;
    c.strokeStyle = `rgba(79, 200, 255, ${0.55 * alpha})`;
    c.lineWidth = width + 3;
    stroke();
    c.shadowBlur = 0;
    // White-hot core pass.
    c.strokeStyle = `rgba(235, 251, 255, ${0.95 * alpha})`;
    c.lineWidth = width;
    stroke();
  }
  /** An ordnance reload canister dropped by an elite/apex. AMMO = red (a whole
   *  shot), CHARGE = amber (reload progress). */
  drawPowerPickup(wx: number, wy: number, kind: 'CHARGE' | 'AMMO', id: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const isAmmo = kind === 'AMMO';
    const main = isAmmo ? '#FF3A2A' : '#FFAA44';
    const core = isAmmo ? '#FFE0C0' : '#FFE8B0';
    const pulse = 0.6 + Math.sin(this.time * 7 + id * 2) * 0.4;
    const bob = Math.sin(this.time * 4 + id) * 2;

    c.save();
    c.translate(sx, sy + bob);
    c.shadowColor = main;
    c.shadowBlur = 10 * pulse;

    // Canister body (rounded rect)
    const w = 13, h = 17, rr = 3;
    c.beginPath();
    c.moveTo(-w / 2 + rr, -h / 2);
    c.lineTo(w / 2 - rr, -h / 2);
    c.arcTo(w / 2, -h / 2, w / 2, -h / 2 + rr, rr);
    c.lineTo(w / 2, h / 2 - rr);
    c.arcTo(w / 2, h / 2, w / 2 - rr, h / 2, rr);
    c.lineTo(-w / 2 + rr, h / 2);
    c.arcTo(-w / 2, h / 2, -w / 2, h / 2 - rr, rr);
    c.lineTo(-w / 2, -h / 2 + rr);
    c.arcTo(-w / 2, -h / 2, -w / 2 + rr, -h / 2, rr);
    c.closePath();
    c.fillStyle = main;
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(0,0,0,0.4)';
    c.stroke();

    // Bright core band
    c.fillStyle = `rgba(255,255,255,${0.5 + pulse * 0.4})`;
    c.fillRect(-w / 2 + 2, -2, w - 4, 4);

    // Symbol: ammo = '+', charge = a small bolt/tick
    c.shadowBlur = 0;
    c.fillStyle = core;
    if (isAmmo) {
      c.fillRect(-1.5, -7, 3, 6);
      c.fillRect(-4, -5.5, 8, 3);
    } else {
      c.font = `bold 9px sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('⚡', 0, -4);
    }
    c.restore();
    c.shadowBlur = 0;
  }
  /* ───── RAILSPIKE — homing teal spike ───── */
  drawRailspike(wx: number, wy: number, angle: number, lifeFrac: number, radius: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const r = radius * this.zoom;
    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    // Spike body — elongated diamond
    const len = r * 3.5;
    c.beginPath();
    c.moveTo(len, 0);
    c.lineTo(0, r);
    c.lineTo(-len * 0.4, 0);
    c.lineTo(0, -r);
    c.closePath();
    c.fillStyle = `rgba(0, 255, 208, ${0.5 + lifeFrac * 0.5})`;
    c.fill();
    c.strokeStyle = '#00FFD0';
    c.lineWidth = 1.5;
    c.stroke();
    // Hot core
    c.beginPath();
    c.arc(0, 0, r * 0.5, 0, Math.PI * 2);
    c.fillStyle = '#FFFFFF';
    c.fill();
    c.restore();
  }

  /* ───── SKIFF — bullet-hose drone ───── */
  drawSkiffDrone(wx: number, wy: number, angle: number, lifeFrac: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const r = 10 * this.zoom;
    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    // Body — angular wedge
    c.beginPath();
    c.moveTo(r * 1.2, 0);
    c.lineTo(-r * 0.8, r * 0.7);
    c.lineTo(-r * 0.4, 0);
    c.lineTo(-r * 0.8, -r * 0.7);
    c.closePath();
    c.fillStyle = `rgba(255, 119, 68, ${0.4 + lifeFrac * 0.6})`;
    c.fill();
    c.strokeStyle = '#FF7744';
    c.lineWidth = 1.2;
    c.stroke();
    // Barrel
    c.fillStyle = '#FFAA66';
    c.fillRect(r * 0.4, -1.5, r * 0.8, 3);
    c.restore();
  }

  /* ───── WIRE-TRACK — deployable trap ───── */
  drawWireTrack(wx: number, wy: number, radius: number, armed: boolean, triggered: boolean, lifeFrac: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const r = radius * this.zoom;
    const pulse = 0.5 + Math.sin(this.time * 8) * 0.5;
    if (!armed) {
      // Arming — dim pulsing ring
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.strokeStyle = `rgba(102, 204, 255, ${0.2 + pulse * 0.15})`;
      c.lineWidth = 1;
      c.setLineDash([4, 6]);
      c.stroke();
      c.setLineDash([]);
    } else if (triggered) {
      // Triggered — bright electric field
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      const g = c.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `rgba(102, 204, 255, ${0.25 * lifeFrac})`);
      g.addColorStop(1, 'rgba(102, 204, 255, 0)');
      c.fillStyle = g;
      c.fill();
      c.strokeStyle = `rgba(150, 230, 255, ${0.6 + pulse * 0.3})`;
      c.lineWidth = 2;
      c.stroke();
      // Center X mark
      const cx = 6 * this.zoom;
      c.beginPath();
      c.moveTo(sx - cx, sy - cx); c.lineTo(sx + cx, sy + cx);
      c.moveTo(sx + cx, sy - cx); c.lineTo(sx - cx, sy + cx);
      c.strokeStyle = '#FFFFFF';
      c.lineWidth = 2;
      c.stroke();
    } else {
      // Armed — ready ring
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.strokeStyle = `rgba(102, 204, 255, ${0.35 + pulse * 0.2})`;
      c.lineWidth = 1.5;
      c.stroke();
      // Center dot
      c.beginPath();
      c.arc(sx, sy, 3 * this.zoom, 0, Math.PI * 2);
      c.fillStyle = '#66CCFF';
      c.fill();
    }
  }

  /* ───── CHAINGUN — muzzle flash while burst is active ───── */
  drawChaingunMuzzle(wx: number, wy: number, angle: number, progress: number) {
    const c = this.ctx;
    const [sx, sy] = this.worldToScreen(wx, wy);
    const r = (8 + Math.random() * 6) * this.zoom;
    const flicker = 0.5 + Math.random() * 0.5;
    c.save();
    c.translate(sx, sy);
    c.rotate(angle);
    // Flash glow
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(255, 200, 80, ${flicker * 0.7})`);
    g.addColorStop(0.5, `rgba(255, 140, 30, ${flicker * 0.3})`);
    g.addColorStop(1, 'rgba(255, 100, 20, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  /** Phase 41 — Intro video with branding overlay + grey grain filter. */
  drawIntro(video: HTMLVideoElement | null, videoReady: boolean) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;

    // Black fill
    c.fillStyle = '#000000';
    c.fillRect(0, 0, w, h);

    // Draw video frame if ready and playing
    if (video && videoReady && video.readyState >= 2) {
      // Scale video to cover canvas (center-crop)
      const vw = video.videoWidth || 1;
      const vh = video.videoHeight || 1;
      const canvasAspect = w / h;
      const videoAspect = vw / vh;
      let sx = 0, sy = 0, sw = vw, sh = vh;
      if (videoAspect > canvasAspect) {
        // Video is wider — crop sides
        sw = vh * canvasAspect;
        sx = (vw - sw) / 2;
      } else {
        // Video is taller — crop top/bottom
        sh = vw / canvasAspect;
        sy = (vh - sh) / 2;
      }
      c.drawImage(video, sx, sy, sw, sh, 0, 0, w, h);

      // Grey dot grain filter overlay — sparse pass for performance
      c.fillStyle = 'rgba(128, 128, 128, 0.06)';
      const grainSize = 6;
      const stride = grainSize * 4; // sparse sampling
      const phase = Math.floor(this.time * 6);
      for (let gx = 0; gx < w; gx += stride) {
        for (let gy = 0; gy < h; gy += stride) {
          const hash = ((gx * 2654435761 + gy * 40503 + phase * 73) >>> 0) % 100;
          if (hash < 25) {
            c.fillRect(gx, gy, grainSize, grainSize);
          }
        }
      }

      // Slight vignette
      const vig = c.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.7);
      vig.addColorStop(0, 'transparent');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.6)');
      c.fillStyle = vig;
      c.fillRect(0, 0, w, h);
    }

    // Branding text overlay — "TANK EAT TANK" in muted grey typography
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';

    // Main title
    c.font = `bold 42px ${t.titleFont}`;
    (c as any).letterSpacing = '12px';
    c.fillStyle = 'rgba(180, 180, 180, 0.35)';
    c.fillText('TANK EAT TANK', w / 2, h * 0.88);
    (c as any).letterSpacing = '0px';

    // Subtitle
    c.font = `9px ${t.fontFamily}`;
    c.fillStyle = 'rgba(140, 140, 140, 0.25)';
    c.fillText('A HELLSHOCK PRODUCTION', w / 2, h * 0.88 + 24);

    // "Click to skip" hint (subtle, bottom)
    if (videoReady && video && !video.paused) {
      const pulse = 0.15 + Math.sin(this.time * 2) * 0.08;
      c.font = `9px ${t.fontFamily}`;
      c.fillStyle = `rgba(255, 255, 255, ${pulse})`;
      c.fillText('CLICK TO SKIP', w / 2, h - 20);
    } else if (!videoReady) {
      // Loading state
      c.font = `12px ${t.fontFamily}`;
      c.fillStyle = 'rgba(255, 255, 255, 0.2)';
      c.fillText('LOADING...', w / 2, h / 2);
    }
  }

  /** Opening page after the intro video: minimal, near-black, wet-mechanical idle.
   *  Only the title + an input prompt show until the player bites in (jaw-slam). */
  /** APP LAUNCH boot sequence — the game aggressively seizing the device.
   *  Near-black boot, an unstable pulse that quickens, digital distortion bands,
   *  frame-tearing slices, corrupted UI fragments, engine vibration, high-
   *  contrast flashes, and a forceful identity reveal near the end. Driven by
   *  `progress` (0..1) from the engine's boot timer; glitch flicker uses random
   *  (canvas draw loop — no SSR / hydration concern). */
  /** Fit a centered wordmark to a max width by shrinking font + letter-spacing
   *  together, so wide titles never clip off the edges of a narrow phone. */
  private fitTitleScale(text: string, fontFamily: string, sizePx: number, spacingPx: number, maxW: number): { size: number; spacing: number } {
    const c = this.ctx;
    const prevFont = c.font;
    const prevLs = (c as any).letterSpacing;
    c.font = `bold ${sizePx}px ${fontFamily}`;
    (c as any).letterSpacing = `${spacingPx}px`;
    const measured = c.measureText(text).width;
    c.font = prevFont;
    (c as any).letterSpacing = prevLs;
    if (measured > maxW && measured > 0) {
      const f = maxW / measured;
      return { size: sizePx * f, spacing: Math.max(0, spacingPx * f) };
    }
    return { size: sizePx, spacing: spacingPx };
  }

  drawBoot(progress: number) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;
    const time = this.time;
    const p = Math.max(0, Math.min(1, progress));
    const intensity = p; // escalates across the sequence
    const reveal = Math.max(0, (p - 0.8) / 0.2); // 0..1 over the final 20%

    // Near-black base
    c.fillStyle = '#020202';
    c.fillRect(0, 0, w, h);

    // Engine vibration — whole-frame jitter that grows with intensity
    const jitterAmt = 1.2 + intensity * 6;
    const jx = (Math.random() - 0.5) * jitterAmt;
    const jy = (Math.random() - 0.5) * jitterAmt;
    c.save();
    c.translate(jx, jy);

    // Unstable red pulse pooled at centre — a heartbeat that quickens
    const pulseRate = 2 + intensity * 9;
    const pulse = 0.5 + Math.sin(time * pulseRate) * 0.5;
    const glow = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7);
    glow.addColorStop(0, `rgba(150, 14, 10, ${0.04 + pulse * 0.10 + intensity * 0.10})`);
    glow.addColorStop(0.5, `rgba(60, 6, 6, ${0.03 + pulse * 0.05})`);
    glow.addColorStop(1, 'transparent');
    c.fillStyle = glow;
    c.fillRect(-jx - 4, -jy - 4, w + 8, h + 8);

    // Flesh + metal intrusion bleeding in from the edges (rust/blood)
    const bleed = 0.12 + intensity * 0.4;
    const top = c.createLinearGradient(0, 0, 0, h * 0.28);
    top.addColorStop(0, `rgba(90, 20, 14, ${bleed})`);
    top.addColorStop(1, 'transparent');
    c.fillStyle = top;
    c.fillRect(-jx - 4, -jy - 4, w + 8, h * 0.28);
    const bot = c.createLinearGradient(0, h, 0, h * 0.72);
    bot.addColorStop(0, `rgba(40, 30, 26, ${bleed})`);
    bot.addColorStop(1, 'transparent');
    c.fillStyle = bot;
    c.fillRect(-jx - 4, h * 0.72, w + 8, h * 0.28 + 8);

    // Digital distortion bands — horizontal slabs that flicker and shift
    const bandCount = Math.floor(3 + intensity * 7);
    for (let i = 0; i < bandCount; i++) {
      if (Math.random() > 0.55 + intensity * 0.3) continue;
      const by = Math.random() * h;
      const bh = 2 + Math.random() * (6 + intensity * 22);
      const shift = (Math.random() - 0.5) * (10 + intensity * 40);
      const red = Math.random() < 0.4;
      c.fillStyle = red
        ? `rgba(200, 26, 20, ${0.06 + Math.random() * 0.18})`
        : `rgba(180, 185, 190, ${0.04 + Math.random() * 0.12})`;
      c.fillRect(shift, by, w, bh);
    }

    // Frame-tearing slices — bright torn seams
    const tears = Math.floor(intensity * 4);
    for (let i = 0; i < tears; i++) {
      if (Math.random() > 0.6) continue;
      const ty = Math.random() * h;
      c.fillStyle = `rgba(255, 255, 255, ${0.05 + Math.random() * 0.12})`;
      c.fillRect(0, ty, w, 1 + Math.random() * 2);
      c.fillStyle = `rgba(220, 30, 24, ${0.08 + Math.random() * 0.12})`;
      c.fillRect(0, ty + 2, w * (0.3 + Math.random() * 0.7), 1);
    }

    // Corrupted UI fragments — fleeting boot/system text
    const frags = ['SYS://SEIZE', '0xHELLSHOCK', 'INIT_MAW', 'BAILEY.exe', 'HYDRAULICS//OK', 'FLESH+METAL', 'NO SIGNAL', '■■■■', 'DEVOUR.SYS', 'TANK//ONLINE'];
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const fragCount = Math.floor(2 + intensity * 6);
    for (let i = 0; i < fragCount; i++) {
      if (Math.random() > 0.5) continue;
      const fx = Math.random() * w;
      const fy = 40 + Math.random() * (h - 80);
      const s = 10 + Math.random() * 8;
      c.font = `${s}px ${t.fontFamily}`;
      const glitchRed = Math.random() < 0.35;
      c.fillStyle = glitchRed
        ? `rgba(220, 40, 32, ${0.15 + Math.random() * 0.35})`
        : `rgba(150, 200, 170, ${0.12 + Math.random() * 0.3})`;
      c.fillText(frags[Math.floor(Math.random() * frags.length)], fx, fy);
    }

    // High-contrast flashes — rare early, hammering near the reveal
    const flashChance = intensity * 0.12 + reveal * 0.5;
    if (Math.random() < flashChance) {
      const white = Math.random() < 0.5;
      c.fillStyle = white
        ? `rgba(255, 255, 255, ${0.06 + Math.random() * 0.14 + reveal * 0.2})`
        : `rgba(200, 24, 18, ${0.08 + Math.random() * 0.16 + reveal * 0.2})`;
      c.fillRect(-jx - 4, -jy - 4, w + 8, h + 8);
    }

    // Forceful identity reveal — HELLSHOCK slams in over the final stretch
    if (reveal > 0) {
      const baseSize = Math.min(120, Math.max(56, w / 10));
      const baseSpacing = 6 + (1 - reveal) * 24; // wide -> tight as it locks
      const fit = this.fitTitleScale('HELLSHOCK', t.titleFont, baseSize, baseSpacing, w * 0.9);
      const titleSize = fit.size;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold ${titleSize}px ${t.titleFont}`;
      (c as any).letterSpacing = `${fit.spacing}px`;
      const cx = w / 2;
      const cy = h / 2;
      const ab = (1 - reveal) * 12 + Math.random() * 3; // chromatic aberration, settling
      // colour-split ghosts
      c.globalAlpha = 0.5 * reveal;
      c.fillStyle = '#1BE0E0';
      c.fillText('HELLSHOCK', cx - ab, cy);
      c.fillStyle = '#E01B1B';
      c.fillText('HELLSHOCK', cx + ab, cy);
      c.globalAlpha = 1;
      // main stamp with heavy red underglow
      c.save();
      c.shadowColor = `rgba(220, 30, 24, ${0.5 + Math.sin(time * 12) * 0.2})`;
      c.shadowBlur = 30 + reveal * 30;
      c.fillStyle = '#F4EEEC';
      c.fillText('HELLSHOCK', cx, cy);
      c.restore();
      (c as any).letterSpacing = '0px';
      // hard white kick right at the lock
      if (reveal > 0.9) {
        c.fillStyle = `rgba(255, 255, 255, ${(reveal - 0.9) / 0.1 * 0.35})`;
        c.fillRect(-jx - 4, -jy - 4, w + 8, h + 8);
      }
    }

    c.restore(); // undo jitter translate

    // Scanline overlay for CRT/boot texture
    c.fillStyle = 'rgba(0, 0, 0, 0.10)';
    for (let y = 0; y < h; y += 3) c.fillRect(0, y, w, 1);

    // Heavy vignette clamps the frame
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w * 0.78);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.88)');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);
  }

  drawTakeABite(revealT: number = 999) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;
    const time = this.time;
    // JUICE — entrance easing: the title slams in the first time the landing shows.
    const easeOutCubic = (p: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, p)), 3);
    const easeOutBack = (p: number) => {
      const x = Math.min(1, Math.max(0, p));
      const s = 1.9;
      return 1 + (s + 1) * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2);
    };
    const enterP = easeOutBack(revealT / 0.6);      // title scale/settle
    const enterA = easeOutCubic(revealT / 0.4);     // title fade
    const promptA = easeOutCubic((revealT - 0.55) / 0.5); // prompt fades in after

    // Near-black base
    c.fillStyle = '#040303';
    c.fillRect(0, 0, w, h);

    // Slow engine-idle breath — a dim red heartbeat pooled at centre
    const breath = 0.5 + Math.sin(time * 1.3) * 0.5; // 0..1
    const idle = c.createRadialGradient(w / 2, h * 0.52, 0, w / 2, h * 0.52, w * 0.6);
    idle.addColorStop(0, `rgba(120, 12, 10, ${0.05 + breath * 0.06})`);
    idle.addColorStop(0.5, `rgba(50, 6, 6, ${0.03 + breath * 0.03})`);
    idle.addColorStop(1, 'transparent');
    c.fillStyle = idle;
    c.fillRect(0, 0, w, h);

    // Distant wet-mechanical movement — two faint tooth ridges creeping at the
    // top and bottom edges, breathing in a little as if the jaws are waiting.
    const creep = (Math.sin(time * 0.9) * 0.5 + 0.5) * 10;
    const toothW = Math.max(38, w / 22);
    c.fillStyle = 'rgba(30, 30, 33, 0.55)';
    // Periodic jaw-SNAP: every few seconds the top & bottom tooth ridges lunge
    // inward a beat, flashing hot red at the fangs, as if the maw almost bit. A
    // sharp attack + slower ease-out gives it a predatory tick.
    const SNAP_PERIOD = 4.2;
    const snapPhase = (time % SNAP_PERIOD) / SNAP_PERIOD; // 0..1
    // fast attack in the first 12%, ease back over the next 28%, still after.
    let snap = 0;
    if (snapPhase < 0.12) snap = snapPhase / 0.12;
    else if (snapPhase < 0.40) snap = 1 - (snapPhase - 0.12) / 0.28;
    snap = Math.max(0, snap);
    const snapReach = snap * Math.min(70, h * 0.09);
    const fangHeat = snap * 0.5;
    // top ridge
    c.fillStyle = `rgba(${30 + fangHeat * 190}, ${30 - fangHeat * 18}, ${33 - fangHeat * 20}, ${0.55 + fangHeat * 0.35})`;
    for (let x = -toothW; x < w + toothW; x += toothW) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + toothW / 2, 30 + creep + snapReach);
      c.lineTo(x + toothW, 0);
      c.closePath();
      c.fill();
    }
    // bottom ridge
    for (let x = -toothW; x < w + toothW; x += toothW) {
      c.beginPath();
      c.moveTo(x, h);
      c.lineTo(x + toothW / 2, h - 30 - creep - snapReach);
      c.lineTo(x + toothW, h);
      c.closePath();
      c.fill();
    }
    // brief red bloom across the frame at the peak of the snap
    if (snap > 0.6) {
      c.fillStyle = `rgba(150, 14, 10, ${(snap - 0.6) / 0.4 * 0.10})`;
      c.fillRect(0, 0, w, h);
    }

    // Sparse grey grain (deterministic hash — no flicker)
    c.fillStyle = 'rgba(120, 120, 120, 0.05)';
    const grainSize = 6;
    const stride = grainSize * 5;
    const phase = Math.floor(time * 5);
    for (let gx = 0; gx < w; gx += stride) {
      for (let gy = 0; gy < h; gy += stride) {
        const hash = ((gx * 2654435761 + gy * 40503 + phase * 73) >>> 0) % 100;
        if (hash < 20) c.fillRect(gx, gy, grainSize, grainSize);
      }
    }

    // Title — TAKE A BITE, high-contrast with a red underglow that pulses w/ breath
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const baseTitle = Math.min(96, Math.max(48, w / 12));
    const fitB = this.fitTitleScale('TAKE A BITE', t.titleFont, baseTitle, 10, w * 0.9);
    const titleSize = fitB.size;
    c.font = `bold ${titleSize}px ${t.titleFont}`;
    (c as any).letterSpacing = `${fitB.spacing}px`;
    // JUICE — slam-in entrance: scale down→settle with a slight overshoot + fade,
    // then hold the breathing underglow. Anchored on the title baseline.
    const titleScale = 0.6 + 0.4 * Math.min(1.06, enterP);
    c.save();
    c.globalAlpha *= Math.min(1, enterA);
    c.translate(w / 2, h * 0.5);
    c.scale(titleScale, titleScale);
    c.translate(-(w / 2), -(h * 0.5));
    c.shadowColor = `rgba(220, 30, 24, ${0.35 + breath * 0.4})`;
    c.shadowBlur = 24 + breath * 26;
    c.fillStyle = '#F2ECEA';
    c.fillText('TAKE A BITE', w / 2, h * 0.5);
    c.restore();
    (c as any).letterSpacing = '0px';

    // Input prompt — breathing, restrained; fades in after the title lands.
    const promptPulse = 0.25 + (Math.sin(time * 2.2) * 0.5 + 0.5) * 0.5;
    c.save();
    c.globalAlpha *= Math.min(1, promptA);
    c.font = `12px ${t.fontFamily}`;
    (c as any).letterSpacing = '4px';
    c.fillStyle = `rgba(230, 220, 218, ${promptPulse})`;
    c.fillText('CLICK · TAP · PRESS ANY KEY', w / 2, h * 0.5 + titleSize * 0.75);
    (c as any).letterSpacing = '0px';
    c.restore();

    // Heavy edge vignette for claustrophobia
    const vig = c.createRadialGradient(w / 2, h / 2, w * 0.15, w / 2, h / 2, w * 0.75);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.82)');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);
  }


  /** BITE DOCTRINE selection — pick a God-aligned tooth archetype.
   *  Geometry MUST mirror game-engine.biteSelectLayout() exactly. */
  drawBiteSelect(
    hoverIndex: number = -1,
    selectedId: BiteDoctrineId | null = null,
    profile?: PlayerProfile,
    confirmFlash: number = 0,
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;

    // === Dark forge backdrop ===
    c.fillStyle = '#0a0a0a';
    c.fillRect(0, 0, w, h);
    const grad = c.createRadialGradient(w * 0.5, h * 0.42, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    grad.addColorStop(0, 'rgba(120, 20, 20, 0.10)');
    grad.addColorStop(1, 'transparent');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);

    // === Heading ===
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `bold 40px ${t.titleFont}`;
    (c as any).letterSpacing = '7px';
    c.fillStyle = '#FF3333';
    c.fillText('CHOOSE YOUR BITE', w / 2, 62);
    (c as any).letterSpacing = '0px';
    c.font = `12px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillText('EVERY PREDATOR ANSWERS TO A GOD. PICK THE ONE THAT ANSWERS TO YOU.', w / 2, 86);

    // === Layout (mirror of engine) ===
    const cols = 2, rows = 2;
    const gap = Math.max(16, w * 0.018);
    const marginX = Math.max(48, w * 0.09);
    const topY = Math.max(118, h * 0.17);
    const bottomReserve = 104;
    const gridW = w - marginX * 2;
    const cardW = (gridW - gap * (cols - 1)) / cols;
    const gridH = h - topY - bottomReserve;
    const cardH = (gridH - gap * (rows - 1)) / rows;
    const statNames: Array<[string, keyof typeof BITE_DOCTRINES.SABRE.stats]> = [
      ['REACH', 'reach'], ['DAMAGE', 'damage'], ['CRIT', 'crit'], ['BLEED', 'bleed'],
    ];

    for (let i = 0; i < BITE_DOCTRINE_ORDER.length; i++) {
      const id = BITE_DOCTRINE_ORDER[i];
      const doc = BITE_DOCTRINES[id];
      const cx = i % cols, cy = Math.floor(i / cols);
      const x = marginX + cx * (cardW + gap);
      const y = topY + cy * (cardH + gap);
      const hovered = hoverIndex === i;
      const selected = selectedId === id;
      const accent = doc.accent;

      // Card panel
      c.fillStyle = selected ? 'rgba(28,22,18,0.96)' : hovered ? 'rgba(22,20,20,0.95)' : 'rgba(16,16,16,0.9)';
      c.fillRect(x, y, cardW, cardH);
      // Accent glow when selected
      if (selected) {
        c.save();
        c.shadowColor = accent;
        c.shadowBlur = 24;
        c.strokeStyle = accent;
        c.lineWidth = 3;
        c.strokeRect(x + 1.5, y + 1.5, cardW - 3, cardH - 3);
        c.restore();
      } else {
        c.strokeStyle = hovered ? accent : 'rgba(255,255,255,0.14)';
        c.lineWidth = hovered ? 2 : 1;
        c.strokeRect(x + 0.5, y + 0.5, cardW - 1, cardH - 1);
      }

      // Accent header band
      const pad = Math.max(16, cardW * 0.05);
      const bandH = 6;
      c.fillStyle = accent;
      c.fillRect(x, y, cardW, bandH);

      // Animal name
      c.textAlign = 'left';
      c.font = `bold 30px ${t.titleFont}`;
      (c as any).letterSpacing = '2px';
      c.fillStyle = selected || hovered ? '#FFFFFF' : 'rgba(240,240,240,0.9)';
      c.fillText(doc.animal, x + pad, y + bandH + 38);
      (c as any).letterSpacing = '0px';

      // God + tagline
      c.font = `13px ${t.fontFamily}`;
      c.fillStyle = accent;
      c.fillText(`GOD OF ${doc.god}`, x + pad, y + bandH + 58);
      c.font = `11px ${t.fontFamily}`;
      c.fillStyle = 'rgba(255,255,255,0.4)';
      c.fillText(doc.tagline, x + pad, y + bandH + 74);

      // Stat bars
      const barX = x + pad;
      const barLabelW = 62;
      const barW = Math.min(150, cardW - pad * 2 - barLabelW);
      const barStartY = y + bandH + 96;
      const barGap = 20;
      for (let s = 0; s < statNames.length; s++) {
        const [label, key] = statNames[s];
        const val = doc.stats[key];
        const by = barStartY + s * barGap;
        c.font = `10px ${t.fontFamily}`;
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.textAlign = 'left';
        c.fillText(label, barX, by + 8);
        // track
        const tx = barX + barLabelW;
        c.fillStyle = 'rgba(255,255,255,0.10)';
        c.fillRect(tx, by, barW, 7);
        // fill (val out of 9)
        c.fillStyle = accent;
        c.fillRect(tx, by, barW * (val / 9), 7);
        // value
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.textAlign = 'right';
        c.fillText(String(val), tx + barW + 18, by + 8);
      }

      // Passive chip
      const passY = barStartY + statNames.length * barGap + 8;
      c.textAlign = 'left';
      c.font = `bold 11px ${t.fontFamily}`;
      const chipLabel = `✦ ${doc.passive}`;
      const chipW = c.measureText(chipLabel).width + 16;
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(barX, passY, chipW, 18);
      c.strokeStyle = accent;
      c.lineWidth = 1;
      c.strokeRect(barX + 0.5, passY + 0.5, chipW - 1, 17);
      c.fillStyle = accent;
      c.fillText(chipLabel, barX + 8, passY + 13);

      // Blurb (wrapped)
      c.font = `11px ${t.fontFamily}`;
      c.fillStyle = 'rgba(255,255,255,0.42)';
      this.wrapTextLines(doc.blurb, `11px ${t.fontFamily}`, cardW - pad * 2).slice(0, 3).forEach((ln, li) => {
        c.fillText(ln, barX, passY + 34 + li * 14);
      });

      // CHOSEN tag
      if (selected) {
        c.textAlign = 'right';
        c.font = `bold 12px ${t.fontFamily}`;
        c.fillStyle = accent;
        c.fillText('✓ CHOSEN', x + cardW - pad, y + bandH + 34);
      }
    }

    // === Buttons ===
    const btnH = 46;
    const btnY = h - bottomReserve + 30;
    const confirmW = Math.min(220, w * 0.2);
    const randomW = Math.min(160, w * 0.15);
    const gapB = 18;
    const totalB = confirmW + randomW + gapB;
    const bx = w / 2 - totalB / 2;
    const canConfirm = !!selectedId;

    // Confirm
    const flashPulse = confirmFlash > 0 ? 0.4 + 0.6 * confirmFlash : 0;
    c.fillStyle = canConfirm ? `rgba(255,69,0,${0.22 + flashPulse * 0.4})` : 'rgba(40,40,40,0.5)';
    c.fillRect(bx, btnY, confirmW, btnH);
    c.strokeStyle = canConfirm ? '#FF4500' : 'rgba(255,255,255,0.15)';
    c.lineWidth = 2;
    c.strokeRect(bx + 0.5, btnY + 0.5, confirmW - 1, btnH - 1);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `bold 16px ${t.titleFont}`;
    (c as any).letterSpacing = '3px';
    c.fillStyle = canConfirm ? '#FFFFFF' : 'rgba(255,255,255,0.35)';
    c.fillText('LOCK IN BITE', bx + confirmW / 2, btnY + btnH / 2 + 1);
    (c as any).letterSpacing = '0px';

    // Randomise
    const rx = bx + confirmW + gapB;
    c.fillStyle = 'rgba(30,30,30,0.7)';
    c.fillRect(rx, btnY, randomW, btnH);
    c.strokeStyle = 'rgba(255,255,255,0.25)';
    c.lineWidth = 1;
    c.strokeRect(rx + 0.5, btnY + 0.5, randomW - 1, btnH - 1);
    c.font = `bold 13px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillText('⚄ RANDOMISE', rx + randomW / 2, btnY + btnH / 2 + 1);
    c.textBaseline = 'alphabetic';

    // Back button (only meaningful once a doctrine already exists)
    if (profile && profile.equippedBiteDoctrine) {
      this.drawBackButton(false);
    }
  }

  /** COMMANDER PROFILE — first-launch call-sign selection. The player picks one
   *  spelling variant of the name from a fixed chip grid (no free text entry).
   *  Geometry MUST mirror game-engine.profileLayout() exactly. */
  drawProfile(
    layout: { chips: { id: string; index: number; x: number; y: number; w: number; h: number }[]; confirm: { x: number; y: number; w: number; h: number } },
    hoverIndex: number = -1,
    selectedName: string | null = null,
    confirmFlash: number = 0,
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;
    const accent = '#FF7A3C';

    // === Backdrop ===
    c.fillStyle = '#120e14';
    c.fillRect(0, 0, w, h);
    const grad = c.createRadialGradient(w * 0.5, h * 0.40, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    grad.addColorStop(0, 'rgba(150, 70, 30, 0.16)');
    grad.addColorStop(1, 'transparent');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);

    // === Heading ===
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const fitP = this.fitTitleScale('COMMANDER PROFILE', t.titleFont, 42, 7, w * 0.9);
    c.font = `bold ${fitP.size}px ${t.titleFont}`;
    (c as any).letterSpacing = `${fitP.spacing}px`;
    c.fillStyle = accent;
    c.fillText('COMMANDER PROFILE', w / 2, Math.max(96, h * 0.15));
    (c as any).letterSpacing = '0px';
    c.font = `13px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.fillText('SELECT YOUR CALL-SIGN', w / 2, Math.max(122, h * 0.15) + 26);

    // Selected preview
    c.font = `bold 20px ${t.titleFont}`;
    (c as any).letterSpacing = '3px';
    c.fillStyle = selectedName ? '#FFFFFF' : 'rgba(255,255,255,0.28)';
    c.fillText(selectedName ? `CMDR. ${selectedName.toUpperCase()}` : 'CHOOSE A NAME BELOW', w / 2, Math.max(122, h * 0.15) + 58);
    (c as any).letterSpacing = '0px';

    // === Name chips ===
    for (const chip of layout.chips) {
      const hovered = hoverIndex === chip.index;
      const selected = selectedName === chip.id;
      c.fillStyle = selected ? 'rgba(40,28,20,0.96)' : hovered ? 'rgba(26,22,22,0.95)' : 'rgba(16,16,18,0.9)';
      c.fillRect(chip.x, chip.y, chip.w, chip.h);
      if (selected) {
        c.save();
        c.shadowColor = accent;
        c.shadowBlur = 22;
        c.strokeStyle = accent;
        c.lineWidth = 3;
        c.strokeRect(chip.x + 1.5, chip.y + 1.5, chip.w - 3, chip.h - 3);
        c.restore();
      } else {
        c.strokeStyle = hovered ? accent : 'rgba(255,255,255,0.14)';
        c.lineWidth = hovered ? 2 : 1;
        c.strokeRect(chip.x + 0.5, chip.y + 0.5, chip.w - 1, chip.h - 1);
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold 24px ${t.titleFont}`;
      (c as any).letterSpacing = '1px';
      c.fillStyle = selected || hovered ? '#FFFFFF' : 'rgba(235,235,235,0.85)';
      c.fillText(chip.id, chip.x + chip.w / 2, chip.y + chip.h / 2 + 1);
      (c as any).letterSpacing = '0px';
    }
    c.textBaseline = 'alphabetic';

    // === Confirm button ===
    const cf = layout.confirm;
    const enabled = !!selectedName;
    const flash = Math.max(0, Math.min(1, confirmFlash));
    c.save();
    if (enabled) {
      c.shadowColor = accent;
      c.shadowBlur = 18 + flash * 26;
    }
    c.fillStyle = enabled ? (flash > 0 ? '#FFFFFF' : accent) : 'rgba(60,55,55,0.7)';
    c.fillRect(cf.x, cf.y, cf.w, cf.h);
    c.restore();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `bold 20px ${t.titleFont}`;
    (c as any).letterSpacing = '4px';
    c.fillStyle = enabled ? '#120e14' : 'rgba(255,255,255,0.35)';
    c.fillText('CONFIRM', cf.x + cf.w / 2, cf.y + cf.h / 2 + 1);
    (c as any).letterSpacing = '0px';
    c.textBaseline = 'alphabetic';
  }

  drawRigSelect(
    hoverIndex: number = -1,
    selectedId: RigId | null = null,
    profile?: PlayerProfile,
    confirmFlash: number = 0,
    unlockFlash: number = 0,
    focusIndex: number = 0,
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;
    const F = FORGE_THEME;
    const GREEN = '#39ff8a';
    const AMBER = '#FFB703';

    // === Dark industrial survey backdrop (matches shell screens) ===
    this.drawTopoBackdrop();

    // === Compact carousel (portrait / short landscape) ===
    {
      const _order: RigId[] = this.rigRosterOrder(profile);
      const _layout = computeRigSelectLayout(w, h, _order as string[], focusIndex);
      if (_layout.compact) {
        this.drawRigSelectCompact(_layout, _order, selectedId, confirmFlash, profile);
        this.drawBundleRestoreButton();
        this.drawBackButton(false);
        this.drawRigUnlockFlash(unlockFlash);
        return;
      }
    }

    // === Heading ===
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `800 34px ${F.displayFont}`;
    (c as any).letterSpacing = '6px';
    c.fillStyle = GREEN;
    c.fillText('SELECT YOUR RIG', w / 2, 50);
    (c as any).letterSpacing = '0px';
    const tw = c.measureText('SELECT YOUR RIG').width;
    c.fillStyle = AMBER;
    c.fillRect(w / 2 - Math.min(tw, 120) / 2, 60, Math.min(tw, 120), 3);
    c.font = `600 11px ${F.displayFont}`;
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillText('CHASSIS ROSTER — ORTHOGONAL TO YOUR BITE. OPTIONAL. CHANGE IT ANY TIME.', w / 2, 78);

    // === Roster layout (SSOT — mirrors GameEngine.rigSelectLayout) ===
    const order: RigId[] = this.rigRosterOrder(profile);
    const layout = computeRigSelectLayout(w, h, order as string[], focusIndex);

    // The detail panel shows the hovered box, else the focused (last-clicked) one.
    const detailIndex = hoverIndex >= 0 ? hoverIndex
      : Math.max(0, Math.min(order.length - 1, focusIndex));

    // ---- LEFT: roster box grid ----
    for (let i = 0; i < layout.cards.length; i++) {
      const box = layout.cards[i];
      const id = box.id as RigId;
      const rig = RIG_IDENTITIES[id];
      const locked = this.isRigLocked(id, profile);
      const accent = locked ? 'rgba(255,255,255,0.25)' : rig.accent;
      const hovered = hoverIndex === i;
      const selected = !locked && selectedId === id;
      const focused = detailIndex === i;

      // Box panel
      c.fillStyle = selected ? 'rgba(22,26,32,0.97)' : (hovered || focused) ? 'rgba(16,20,24,0.95)' : 'rgba(10,13,16,0.9)';
      this.roundRect(c, box.x, box.y, box.w, box.h, 8); c.fill();
      if (selected) {
        c.save();
        c.shadowColor = accent; c.shadowBlur = 20;
        c.strokeStyle = accent; c.lineWidth = 2.5;
        this.roundRect(c, box.x + 1.25, box.y + 1.25, box.w - 2.5, box.h - 2.5, 8); c.stroke();
        c.restore();
      } else {
        c.strokeStyle = locked ? 'rgba(255,255,255,0.08)' : (hovered || focused) ? rig.accent : 'rgba(255,255,255,0.14)';
        c.lineWidth = (hovered || focused) ? 2 : 1;
        this.roundRect(c, box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, 8); c.stroke();
      }
      // Left accent spine
      c.fillStyle = locked ? 'rgba(255,255,255,0.12)' : rig.accent;
      this.roundRect(c, box.x, box.y, 5, box.h, 2.5); c.fill();

      if (locked) {
        // --- LOCKED CARD: lock icon + name + unlock hint ---
        const pad = 14;
        c.textAlign = 'left';
        // Lock glyph
        c.font = `800 16px ${F.displayFont}`;
        c.fillStyle = 'rgba(255,255,255,0.3)';
        c.fillText('🔒', box.x + pad, box.y + 27);
        // Name (dimmed)
        c.font = `800 ${box.h > 96 ? 16 : 14}px ${F.displayFont}`;
        c.fillStyle = 'rgba(255,255,255,0.35)';
        c.fillText(rig.name, box.x + pad + 24, box.y + 27);
        // Unlock hint
        if (box.h > 56) {
          c.font = `600 9px ${F.displayFont}`;
          c.fillStyle = 'rgba(255,183,3,0.55)';
          const hint = this.rigUnlockHint(id, profile);
          c.fillText(hint, box.x + pad, box.y + 46);
        }
      } else {
        // --- UNLOCKED CARD (original) ---
        // Name + colour chip
        const pad = 14;
        c.textAlign = 'left';
        c.fillStyle = rig.accent;
        c.beginPath(); c.arc(box.x + pad + 6, box.y + 22, 6, 0, Math.PI * 2); c.fill();
        c.font = `800 ${box.h > 96 ? 18 : 16}px ${F.displayFont}`;
        (c as any).letterSpacing = '0.5px';
        c.fillStyle = (selected || hovered || focused) ? '#fff' : 'rgba(235,235,235,0.9)';
        c.fillText(rig.name, box.x + pad + 20, box.y + 27);
        (c as any).letterSpacing = '0px';

        // Class tag
        c.font = `700 10px ${F.displayFont}`;
        (c as any).letterSpacing = '1.5px';
        c.fillStyle = rig.accent;
        c.fillText(rig.classTag, box.x + pad, box.y + 46);
        (c as any).letterSpacing = '0px';

        // Equipped check mark
        if (selected) {
          c.textAlign = 'right';
          c.font = `800 12px ${F.displayFont}`;
          c.fillStyle = rig.accent;
          c.fillText('✓', box.x + box.w - 8, box.y + 22);
          c.textAlign = 'left';
        }
      }
    }

    // ---- RIGHT: rich detail panel ----
    const dp = layout.detail!;
    const did = order[detailIndex];
    const drig = RIG_IDENTITIES[did];
    const dlocked = this.isRigLocked(did, profile);
    const dac = dlocked ? 'rgba(255,255,255,0.25)' : drig.accent;
    const dselected = !dlocked && selectedId === did;

    c.fillStyle = 'rgba(10,13,16,0.92)';
    this.roundRect(c, dp.x, dp.y, dp.w, dp.h, 12); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1;
    this.roundRect(c, dp.x + 0.5, dp.y + 0.5, dp.w - 1, dp.h - 1, 12); c.stroke();
    // Accent top band
    c.fillStyle = dlocked ? 'rgba(255,255,255,0.08)' : dac;
    this.roundRect(c, dp.x, dp.y, dp.w, 6, 3); c.fill();
    // Accent wash from the left edge
    c.save();
    const grd = c.createLinearGradient(dp.x, dp.y, dp.x + dp.w * 0.6, dp.y);
    grd.addColorStop(0, dlocked ? 'rgba(255,255,255,0.04)' : `rgba(${this.hexToRgb(drig.accent)}, 0.13)`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = grd;
    this.roundRect(c, dp.x, dp.y, dp.w, dp.h, 12); c.fill();
    c.restore();

    const dpad = Math.max(22, dp.w * 0.045);
    let dy = dp.y + 46;
    c.textAlign = 'left';
    // Name + chip
    c.fillStyle = dac;
    c.beginPath(); c.arc(dp.x + dpad + 10, dy - 11, 11, 0, Math.PI * 2); c.fill();
    c.font = `800 34px ${F.displayFont}`;
    (c as any).letterSpacing = '1px';
    c.fillStyle = '#fff';
    c.fillText(drig.name, dp.x + dpad + 30, dy);
    (c as any).letterSpacing = '0px';
    // EQUIPPED tag top-right
    if (dselected) {
      c.textAlign = 'right';
      c.font = `800 13px ${F.displayFont}`;
      c.fillStyle = dac;
      c.fillText('✓ EQUIPPED', dp.x + dp.w - dpad, dp.y + 42);
      c.textAlign = 'left';
    }
    // Role
    dy += 26;
    c.font = `700 13px ${F.displayFont}`;
    (c as any).letterSpacing = '2px';
    c.fillStyle = dac;
    c.fillText(drig.role, dp.x + dpad, dy);
    (c as any).letterSpacing = '0px';
    // Class tag badge
    dy += 22;
    {
      c.font = `800 11px ${F.displayFont}`;
      (c as any).letterSpacing = '1.5px';
      const badge = drig.classTag;
      const bw = c.measureText(badge).width + 20;
      const bh = 22;
      c.fillStyle = 'rgba(0,0,0,0.35)';
      this.roundRect(c, dp.x + dpad, dy - bh + 6, bw, bh, 4); c.fill();
      c.strokeStyle = dac; c.lineWidth = 1.5;
      this.roundRect(c, dp.x + dpad, dy - bh + 6, bw, bh, 4); c.stroke();
      c.fillStyle = dac;
      c.fillText(badge, dp.x + dpad + 10, dy);
      (c as any).letterSpacing = '0px';
    }
    // Chassis stat bars are intentionally hidden.
    // Specializes in
    dy += 12;
    c.font = `800 11px ${F.displayFont}`;
    (c as any).letterSpacing = '1.5px';
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.fillText('SPECIALIZES IN', dp.x + dpad, dy);
    (c as any).letterSpacing = '0px';
    dy += 18;
    c.font = `500 12px ${F.displayFont}`;
    c.fillStyle = 'rgba(255,255,255,0.6)';
    this.wrapTextLines(drig.specialty, `500 12px ${F.displayFont}`, dp.w - dpad * 2).slice(0, 2).forEach((ln, li) => {
      c.fillText(ln, dp.x + dpad, dy + li * 15);
    });
    dy += 42;
    // Signature power line
    const special = this.rigSpecialLine(did);
    if (special) {
      c.font = `bold 12px ${F.displayFont}`;
      c.fillStyle = dac;
      this.wrapTextLines(special, `bold 12px ${F.displayFont}`, dp.w - dpad * 2).slice(0, 3).forEach((ln, li) => {
        c.fillText(ln, dp.x + dpad, dy + li * 16);
      });
      dy += 56;
    }
    // Blurb (fills remaining space, clipped to panel)
    if (!dlocked) {
      c.font = `13px ${F.displayFont}`;
      c.fillStyle = 'rgba(255,255,255,0.48)';
      const blurbMaxY = dp.y + dp.h - 14;
      const blurbLines = this.wrapTextLines(drig.blurb, `13px ${F.displayFont}`, dp.w - dpad * 2);
      for (let li = 0; li < blurbLines.length; li++) {
        const ly = dy + li * 17;
        if (ly > blurbMaxY) break;
        c.fillText(blurbLines[li], dp.x + dpad, ly);
      }
    } else {
      // --- LOCKED DETAIL: prominent unlock requirement ---
      c.save();
      // Dim overlay on the panel content
      c.fillStyle = 'rgba(6,8,12,0.55)';
      this.roundRect(c, dp.x, dp.y + 6, dp.w, dp.h - 6, 12); c.fill();
      // Centered lock badge
      const badgeCY = dp.y + dp.h * 0.42;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 38px ${F.displayFont}`;
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillText('🔒', dp.x + dp.w / 2, badgeCY - 14);
      c.font = `800 22px ${F.displayFont}`;
      (c as any).letterSpacing = '4px';
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillText('LOCKED', dp.x + dp.w / 2, badgeCY + 28);
      (c as any).letterSpacing = '0px';
      // Unlock hint
      c.font = `700 13px ${F.displayFont}`;
      c.fillStyle = '#FFB703';
      c.fillText(this.rigUnlockHint(did, profile), dp.x + dp.w / 2, badgeCY + 56);
      // Rig name at the bottom so players know WHAT they're earning
      c.font = `800 16px ${F.displayFont}`;
      (c as any).letterSpacing = '2px';
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillText(drig.name, dp.x + dp.w / 2, badgeCY + 86);
      (c as any).letterSpacing = '0px';
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      c.restore();
    }

    // === Buttons (mirror engine layout) ===
    const flashPulse = confirmFlash > 0 ? 0.4 + 0.6 * confirmFlash : 0;
    c.fillStyle = `rgba(255,183,3,${0.18 + flashPulse * 0.4})`;
    this.roundRect(c, layout.confirm.x, layout.confirm.y, layout.confirm.w, layout.confirm.h, 6); c.fill();
    c.strokeStyle = AMBER; c.lineWidth = 2;
    this.roundRect(c, layout.confirm.x, layout.confirm.y, layout.confirm.w, layout.confirm.h, 6); c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const focusedId = order[Math.max(0, Math.min(order.length - 1, focusIndex))];
    const paidLocked = (focusedId === 'SARGE' || focusedId === 'MASTODON') && this.isRigLocked(focusedId, profile);
    c.font = `800 ${paidLocked ? 10.5 : 16}px ${F.displayFont}`;
    (c as any).letterSpacing = paidLocked ? '0.5px' : '2px';
    c.fillStyle = '#FFE8A8';
    const confirmText = paidLocked ? 'BUY SARGE + MASTODON BUNDLE'
      : ((focusedId === 'SARGE' || focusedId === 'MASTODON') && !selectedId ? `EQUIP ${focusedId}`
        : (selectedId ? 'EQUIP RIG' : 'CONFIRM (NO RIG)'));
    c.fillText(confirmText, layout.confirm.x + layout.confirm.w / 2, layout.confirm.y + layout.confirm.h / 2 + 1);
    (c as any).letterSpacing = '0px';

    c.fillStyle = 'rgba(20,20,20,0.7)';
    this.roundRect(c, layout.remove.x, layout.remove.y, layout.remove.w, layout.remove.h, 6); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1;
    this.roundRect(c, layout.remove.x, layout.remove.y, layout.remove.w, layout.remove.h, 6); c.stroke();
    c.font = `700 13px ${F.displayFont}`;
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillText('RUN BARE', layout.remove.x + layout.remove.w / 2, layout.remove.y + layout.remove.h / 2 + 1);
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';

    // Back button
    this.drawBackButton(false);

    this.drawBundleRestoreButton();

    // === Secret-unlock flicker: black-to-red strobe over the whole screen ===
    if (unlockFlash > 0) {
      const ph = unlockFlash * 22; // fast strobe
      const strobe = Math.abs(Math.sin(ph));
      const red = strobe > 0.5;
      c.save();
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = red ? `rgba(139,0,0,${0.28 * unlockFlash})` : `rgba(0,0,0,${0.5 * unlockFlash})`;
      c.fillRect(0, 0, w, h);
      // Scanline tear bands
      c.fillStyle = `rgba(255,34,0,${0.15 * unlockFlash})`;
      for (let sy = (ph * 30) % 14; sy < h; sy += 14) c.fillRect(0, sy, w, 2);
      // Center glyph flash
      if (unlockFlash > 0.15) {
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `900 ${44 + strobe * 8}px ${FORGE_THEME.displayFont}`;
        (c as any).letterSpacing = '4px';
        c.fillStyle = `rgba(255,34,0,${0.85 * unlockFlash})`;
        c.shadowColor = '#ff2200'; c.shadowBlur = 30;
        c.fillText('SIR ROBOTKILLER', w / 2, h / 2 - 10);
        c.shadowBlur = 0;
        c.font = `700 15px ${FORGE_THEME.displayFont}`;
        c.fillStyle = `rgba(255,255,255,${0.7 * unlockFlash})`;
        c.fillText('FORBIDDEN CHASSIS UNSEALED', w / 2, h / 2 + 28);
        (c as any).letterSpacing = '0px';
      }
      c.restore();
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
    }
  }

  /** Rig-select secret-unlock strobe, extracted so the compact carousel can
   *  reuse it. Mirrors the inline landscape block. */
  private drawRigUnlockFlash(unlockFlash: number) {
    if (unlockFlash <= 0) return;
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const ph = unlockFlash * 22;
    const strobe = Math.abs(Math.sin(ph));
    const red = strobe > 0.5;
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = red ? `rgba(139,0,0,${0.28 * unlockFlash})` : `rgba(0,0,0,${0.5 * unlockFlash})`;
    c.fillRect(0, 0, w, h);
    c.fillStyle = `rgba(255,34,0,${0.15 * unlockFlash})`;
    for (let sy = (ph * 30) % 14; sy < h; sy += 14) c.fillRect(0, sy, w, 2);
    if (unlockFlash > 0.15) {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `900 ${34 + strobe * 6}px ${FORGE_THEME.displayFont}`;
      (c as any).letterSpacing = '3px';
      c.fillStyle = `rgba(255,34,0,${0.85 * unlockFlash})`;
      c.shadowColor = '#ff2200'; c.shadowBlur = 30;
      c.fillText('SIR ROBOTKILLER', w / 2, h / 2 - 10);
      c.shadowBlur = 0;
      c.font = `700 13px ${FORGE_THEME.displayFont}`;
      c.fillStyle = `rgba(255,255,255,${0.7 * unlockFlash})`;
      c.fillText('FORBIDDEN CHASSIS UNSEALED', w / 2, h / 2 + 24);
      (c as any).letterSpacing = '0px';
    }
    c.restore();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
  }

  /** A single carousel prev/next arrow button. */
  private drawCarouselArrow(rect: UIRect, glyph: string, enabled: boolean) {
    const c = this.ctx;
    const F = FORGE_THEME;
    c.fillStyle = 'rgba(16,20,24,0.92)';
    this.roundRect(c, rect.x, rect.y, rect.w, rect.h, 8); c.fill();
    c.strokeStyle = enabled ? 'rgba(57,255,138,0.55)' : 'rgba(255,255,255,0.12)';
    c.lineWidth = 1.5;
    this.roundRect(c, rect.x, rect.y, rect.w, rect.h, 8); c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 26px ${F.displayFont}`;
    c.fillStyle = enabled ? '#39ff8a' : 'rgba(255,255,255,0.2)';
    c.fillText(glyph, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
  }

  /** Whether a rig is listed but locked (RIG_UNLOCKS condition not yet met). */
  private isRigLocked(id: RigId, profile?: PlayerProfile): boolean {
    return !isRigUnlocked(profile, id);
  }

  /** Requirement + progress text for a locked rig (rig-unlocks.ts). */
  private rigUnlockHint(id: RigId, profile?: PlayerProfile): string {
    return rigRequirementText(profile, id) ?? '';
  }

  /** Roster order — MUST match GameEngine.rigOrder (hidden rigs only once unlocked). */
  private rigRosterOrder(profile?: PlayerProfile | null): RigId[] {
    const all: RigId[] = [...RIG_ORDER, 'DEATHBLOSSOM', 'THORN', 'HYDRA', 'MONSOON', 'WULF', 'FROST', 'BASELINE', 'SCRAPHEAP', 'REVENANT', 'BLACK', 'BRUISER', 'TYPHON'];
    return all.filter((id) => isRigListed(profile, id));
  }

  /** Teeth rating: 4 tooth glyphs, first n filled. */
  private drawTeethIcons(c: CanvasRenderingContext2D, x: number, y: number, n: number, size: number, color: string, align: 'center' | 'left' = 'center'): void {
    const count = 4;
    const gap = Math.max(2, size * 0.35);
    const total = count * size + (count - 1) * gap;
    const x0 = align === 'left' ? x : x - total / 2;
    c.save();
    c.lineWidth = 1.2;
    for (let i = 0; i < count; i++) {
      const tx = x0 + i * (size + gap);
      c.beginPath();
      c.moveTo(tx, y - size * 0.5);
      c.lineTo(tx + size, y - size * 0.5);
      c.lineTo(tx + size / 2, y + size * 0.6);
      c.closePath();
      if (i < n) {
        c.globalAlpha = 1;
        c.fillStyle = color;
        c.fill();
      } else {
        c.globalAlpha = 0.35;
        c.strokeStyle = color;
        c.stroke();
      }
    }
    c.restore();
  }

  /** Brief top-centre rig unlock notice. */
  public drawRigUnlockNotice(text: string, color: string, alpha: number): void {
    const c = this.ctx;
    const w = this.canvas.width;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.font = `700 22px ${FORGE_THEME.displayFont}`;
    const tw = c.measureText(text).width;
    const pw = tw + 48, ph = 40, px = w / 2 - pw / 2, py = 70;
    c.fillStyle = 'rgba(8,8,12,0.88)';
    c.fillRect(px, py, pw, ph);
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.strokeRect(px, py, pw, ph);
    c.fillStyle = color;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, py + ph / 2 + 1);
    c.restore();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
  }

  private rigSpecialLine(id: RigId): string {
    if (id === 'TYPHON') return '✦ Wide THORN ARC cannon · [RMB] hold VIOLET AURA · [Q] PERSONAL WORMHOLE · either one anchors you against black holes';
    if (id === 'WULF') return '✦ Scoped SIDECAR cannon · hold [LMB] drop / reattach → speed + fire-rate aura · [RMB] SILENCED shotgun · [Q] THE PING sweep';
    if (id === 'FROST') return '✦ Close-mid SMG · [RMB] FLARE paints prey → crits + lifesteal (4 flares) · [Q] WHITEOUT snow, 75% slow';
    if (id === 'MONSOON') return '✦ Slow HOMING cannon · [RMB] SONIC DISCHARGER wide-cone blast · [Q] CHAIN TETHER hook → pulse → reel-in';
    if (id === 'BLUE') return '✦ Chain surges ×1.5 devouring higher tiers';
    if (id === 'YELLOW') return '✦ Dual gadgets — cooldown & power boosted';
    if (id === 'RED') return '✦ Activatable Auto-MG (3s burst / 8s cd)';
    if (id === 'PACKHUNTER') return '✦ Companion drone · [Q] Holo Swarm · [C] Overdrive';
    if (id === 'REVENANT') return '✦ KILL > HARVEST > SUMMON · burst cannon · [RMB] possession aura · possessed kills speed the cannon (≤×2) · [Q] spectral shotguns';
    if (id === 'BEHEMOTH') return '✦ Spin-up minigun · HEAT → [RMB] Heavy Shotgun · [Q] Missile Salvo';
    if (id === 'BLACK') return '✦ Random mega-buff each deploy · tandem heat-seeker · Laser Prospo';
    if (id === 'DEATHBLOSSOM') return '✦ UFO · [Q] DEATH BLOSSOM 5s AOE field → IMPLOSION + laser shrapnel · eat fire → DISCHARGE BEAM';
    if (id === 'THORN') return '✦ Combined bullet-hell primary · [Q] RAIL ROSE paints ≤10 → 1.5s lock → heavy rail rockets';
    if (id === 'TEMPEST') return '✦ Primary hits ARC to nearby prey (stronger in crowds) · [Q] MONSOON storm shell — arcs refuel it, dash-kills call THUNDER';
    if (id === 'JACKAL') return '✦ Slow piercing RAIL GUN · flank DRONE chews only while the rail is quiet · [Q] SIDE-GUARD LOCK-ON volley';
    if (id === 'HYDRA') return '✦ Rapid no-charge cannon · [RMB] TRIPLE HEAVY armour+wall piercers · laser GLAIVE devour · [Q] SPLITSCAPE night-vision plow';
    return '';
  }

  /** Visible restore affordance; hit rectangle is mirrored in GameEngine.updateRigSelect. */
  private drawBundleRestoreButton() {
    const c = this.ctx;
    const rect = { x: Math.max(8, this.canvas.width - 176), y: 12, w: 164, h: 30 };
    c.save();
    c.fillStyle = 'rgba(16,20,24,0.9)';
    this.roundRect(c, rect.x, rect.y, rect.w, rect.h, 5); c.fill();
    c.strokeStyle = 'rgba(255,183,3,0.75)'; c.lineWidth = 1.2;
    this.roundRect(c, rect.x, rect.y, rect.w, rect.h, 5); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 10px ${FORGE_THEME.displayFont}`;
    c.fillStyle = '#FFE8A8';
    c.fillText('RESTORE PURCHASES', rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
    c.restore();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  /** COMPACT rig-select carousel — one focused card, arrows, dots, buttons.
   *  Used for portrait + short-landscape; desktop keeps the row grid. */
  private drawRigSelectCompact(
    layout: RigSelectLayout, order: RigId[], selectedId: RigId | null, confirmFlash: number, profile?: PlayerProfile,
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const F = FORGE_THEME;
    const GREEN = '#39ff8a';
    const AMBER = '#FFB703';

    // Heading
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `800 ${layout.portrait ? 24 : 20}px ${F.displayFont}`;
    (c as any).letterSpacing = '4px';
    c.fillStyle = GREEN;
    c.fillText('SELECT YOUR RIG', w / 2, layout.headingY);
    (c as any).letterSpacing = '0px';
    c.font = `600 10px ${F.displayFont}`;
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillText('CHASSIS IDENTITY — OPTIONAL. CHANGE ANY TIME.', w / 2, layout.subY);

    // Focused card
    const card = layout.cards[0];
    const id = card.id as RigId;
    const rig = RIG_IDENTITIES[id];
    const cardLocked = this.isRigLocked(id, profile);
    const selected = !cardLocked && selectedId === id;
    this.drawRigCardCompact(card, id, rig, selected, layout.portrait, cardLocked, profile);

    // Prev / next arrows
    const multi = order.length > 1;
    if (layout.prevArrow) this.drawCarouselArrow(layout.prevArrow, '‹', multi);
    if (layout.nextArrow) this.drawCarouselArrow(layout.nextArrow, '›', multi);

    // Counter + page dots
    c.textAlign = 'center';
    c.font = `700 10px ${F.displayFont}`;
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.fillText(`${layout.focusIndex + 1} / ${order.length}`, w / 2, layout.dotsY - 11);
    const dotN = order.length;
    const dotGap = 14;
    const dotsW = (dotN - 1) * dotGap;
    let dx = w / 2 - dotsW / 2;
    for (let i = 0; i < dotN; i++) {
      c.beginPath();
      c.arc(dx + i * dotGap, layout.dotsY, i === layout.focusIndex ? 4 : 3, 0, Math.PI * 2);
      c.fillStyle = i === layout.focusIndex ? AMBER : 'rgba(255,255,255,0.25)';
      c.fill();
    }

    // Buttons
    const cf = layout.confirm, rm = layout.remove;
    const flashPulse = confirmFlash > 0 ? 0.4 + 0.6 * confirmFlash : 0;
    c.fillStyle = `rgba(255,183,3,${0.18 + flashPulse * 0.4})`;
    this.roundRect(c, cf.x, cf.y, cf.w, cf.h, 6); c.fill();
    c.strokeStyle = AMBER; c.lineWidth = 2;
    this.roundRect(c, cf.x, cf.y, cf.w, cf.h, 6); c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const paidLocked = (id === 'SARGE' || id === 'MASTODON') && this.isRigLocked(id, profile);
    c.font = `800 ${paidLocked ? 12 : 14}px ${F.displayFont}`;
    (c as any).letterSpacing = paidLocked ? '0.5px' : '1px';
    c.fillStyle = '#FFE8A8';
    const confirmText = paidLocked ? 'BUY BUNDLE'
      : ((id === 'SARGE' || id === 'MASTODON') && !selectedId ? `EQUIP ${id}`
        : (selectedId ? 'EQUIP RIG' : 'CONFIRM'));
    c.fillText(confirmText, cf.x + cf.w / 2, cf.y + cf.h / 2 + 1);
    (c as any).letterSpacing = '0px';
    c.fillStyle = 'rgba(20,20,20,0.7)';
    this.roundRect(c, rm.x, rm.y, rm.w, rm.h, 6); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1;
    this.roundRect(c, rm.x, rm.y, rm.w, rm.h, 6); c.stroke();
    c.font = `700 12px ${F.displayFont}`;
    c.fillStyle = 'rgba(255,255,255,0.75)';
    c.fillText('RUN BARE', rm.x + rm.w / 2, rm.y + rm.h / 2 + 1);
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
  }

  /** One focused rig card, adaptive: single-column (portrait tall) or
   *  two-column (short-landscape wide). */
  private drawRigCardCompact(
    card: RigCardRect, id: RigId, rig: RigIdentity, selected: boolean, portrait: boolean,
    locked: boolean = false, profile?: PlayerProfile,
  ) {
    const c = this.ctx;
    const F = FORGE_THEME;
    const accent = locked ? 'rgba(255,255,255,0.25)' : rig.accent;
    const x = card.x, y = card.y, cardW = card.w, cardH = card.h;
    const twoCol = cardW > cardH * 1.5;

    // Panel
    c.fillStyle = selected ? 'rgba(20,24,30,0.96)' : 'rgba(12,16,20,0.94)';
    this.roundRect(c, x, y, cardW, cardH, 10); c.fill();
    c.save();
    if (selected) { c.shadowColor = accent; c.shadowBlur = 22; }
    c.strokeStyle = selected ? accent : 'rgba(255,255,255,0.16)';
    c.lineWidth = selected ? 3 : 1;
    this.roundRect(c, x + 1, y + 1, cardW - 2, cardH - 2, 10); c.stroke();
    c.restore();
    // Accent top band
    c.fillStyle = accent;
    this.roundRect(c, x, y, cardW, 6, 3); c.fill();

    const pad = Math.max(16, cardW * 0.045);
    // Left column width (identity) when two-col; else full width
    const leftW = twoCol ? cardW * 0.42 : cardW;
    const colX = twoCol ? x + leftW + pad * 0.5 : x;
    const colW = twoCol ? cardW - leftW - pad * 1.5 : cardW;

    // --- Identity block (chip + name + role + tag) ---
    c.textAlign = 'left';
    let ly = y + 40;
    c.fillStyle = accent;
    c.beginPath(); c.arc(x + pad + 8, ly - 8, 9, 0, Math.PI * 2); c.fill();
    c.font = `800 ${portrait ? 24 : 22}px ${F.displayFont}`;
    (c as any).letterSpacing = '1px';
    c.fillStyle = '#FFFFFF';
    c.fillText(rig.name, x + pad + 26, ly);
    (c as any).letterSpacing = '0px';
    ly += 22;
    c.font = `700 12px ${F.displayFont}`;
    c.fillStyle = accent;
    (c as any).letterSpacing = '1.5px';
    this.wrapTextLines(rig.role, `700 12px ${F.displayFont}`, leftW - pad * 2).slice(0, 2).forEach((ln, li) => {
      c.fillText(ln, x + pad, ly + li * 15);
    });
    ly += 15 * Math.min(2, this.wrapTextLines(rig.role, `700 12px ${F.displayFont}`, leftW - pad * 2).length) + 8;
    (c as any).letterSpacing = '0px';
    // Class tag badge
    c.font = `800 11px ${F.displayFont}`;
    (c as any).letterSpacing = '1.5px';
    const tagText = rig.classTag;
    const tagW = c.measureText(tagText).width + 20;
    c.fillStyle = 'rgba(0,0,0,0.35)';
    this.roundRect(c, x + pad, ly - 15, tagW, 20, 4); c.fill();
    c.strokeStyle = accent; c.lineWidth = 1.5;
    this.roundRect(c, x + pad, ly - 15, tagW, 20, 4); c.stroke();
    c.fillStyle = accent;
    c.fillText(tagText, x + pad + 10, ly);
    (c as any).letterSpacing = '0px';
    ly += 26;

    // EQUIPPED tag (top-right of card)
    if (selected) {
      c.textAlign = 'right';
      c.font = `800 12px ${F.displayFont}`;
      c.fillStyle = accent;
      c.fillText('✓ EQUIPPED', x + cardW - pad, y + 30);
      c.textAlign = 'left';
    }

    // --- Detail column (stats + special + blurb) ---
    let ry = twoCol ? y + 40 : ly;
    // Chassis stat bars are intentionally hidden.

    // Special power line
    const special = this.rigSpecialLine(id);
    if (special) {
      c.font = `bold 11px ${F.displayFont}`;
      c.fillStyle = accent;
      this.wrapTextLines(special, `bold 11px ${F.displayFont}`, colW - (twoCol ? 0 : pad * 2)).slice(0, 3).forEach((ln, li) => {
        c.fillText(ln, colX + (twoCol ? 0 : pad), ry + li * 14);
      });
      ry += 14 * Math.min(3, this.wrapTextLines(special, `bold 11px ${F.displayFont}`, colW - (twoCol ? 0 : pad * 2)).length) + 6;
    }

    // Blurb (fills remaining height) — skip for locked cards
    if (!locked) {
      const blurbTop = ry;
      const maxBlurbLines = Math.max(0, Math.floor((y + cardH - pad - blurbTop) / 15));
      if (maxBlurbLines > 0) {
        c.font = `12px ${F.displayFont}`;
        c.fillStyle = 'rgba(255,255,255,0.5)';
        this.wrapTextLines(rig.blurb, `12px ${F.displayFont}`, colW - (twoCol ? 0 : pad * 2)).slice(0, maxBlurbLines).forEach((ln, li) => {
          c.fillText(ln, colX + (twoCol ? 0 : pad), blurbTop + li * 15);
        });
      }
    } else {
      // --- LOCKED compact card overlay ---
      c.save();
      c.fillStyle = 'rgba(6,8,12,0.5)';
      this.roundRect(c, x, y + 6, cardW, cardH - 6, 10); c.fill();
      const badgeCY = y + cardH * 0.48;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 32px ${F.displayFont}`;
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillText('🔒', x + cardW / 2, badgeCY - 10);
      c.font = `800 18px ${F.displayFont}`;
      (c as any).letterSpacing = '3px';
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillText('LOCKED', x + cardW / 2, badgeCY + 22);
      (c as any).letterSpacing = '0px';
      c.font = `700 12px ${F.displayFont}`;
      c.fillStyle = '#FFB703';
      c.fillText(this.rigUnlockHint(id, profile), x + cardW / 2, badgeCY + 46);
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
      c.restore();
    }
  }

  /** SKILL TREE — spend persistent profile skill points on rig-agnostic combat
   *  upgrades. Geometry MUST mirror GameEngine.skillsLayout EXACTLY. */
  drawSkills(hoverIndex: number = -1, profile?: PlayerProfile, flashId: string = '', flashT: number = 0, tab: 'SKILLS' | 'APEX' = 'SKILLS') {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const F = FORGE_THEME;
    const GREEN = '#39ff8a';
    const AMBER = '#FFB703';
    const GOLD = '#FFD700';
    const apex = tab === 'APEX';
    const points = profile?.skillPoints ?? 0;
    const vxp = profile?.veteranXp ?? 0;
    const lifetime = apex ? (profile?.veteranXpEarnedTotal ?? 0) : (profile?.skillPointsEarnedTotal ?? 0);
    const defs = apex ? APEX_SPECS : PROFILE_SKILLS;
    // Attractor pulse (0..1) — drives the affordable-button glow + balance banner breathing.
    const attract = 0.5 + Math.sin(this.time * 3.4) * 0.5;

    this.drawTopoBackdrop();

    // === Heading ===
    const title = apex ? 'APEX SPEC' : 'SKILL TREE';
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `800 40px ${F.displayFont}`;
    (c as any).letterSpacing = '6px';
    c.fillStyle = apex ? GOLD : GREEN;
    c.fillText(title, w / 2, 62);
    (c as any).letterSpacing = '0px';
    const tw = c.measureText(title).width;
    c.fillStyle = apex ? '#FF3B3B' : AMBER;
    c.fillRect(w / 2 - Math.min(tw, 120) / 2, 72, Math.min(tw, 120), 3);
    c.font = `600 12px ${F.displayFont}`;
    c.fillStyle = 'rgba(255,255,255,0.4)';
    (c as any).letterSpacing = '1px';
    c.fillText(apex ? 'VETERAN XP FROM SKIRMISH RUNS — PERKS ACTIVE IN SKIRMISH ONLY.' : 'PERSISTENT PROFILE UPGRADES — APPLY TO EVERY RIG YOU DEPLOY.', w / 2, 92);
    (c as any).letterSpacing = '0px';

    // === Balance tabs (mirror GameEngine.skillsLayout.tabs) ===
    const tabW = Math.min(560, w * 0.9);
    const tabX = w / 2 - tabW / 2;
    const tabDefs = [
      { on: !apex, x: tabX, label: 'SKILLS', col: AMBER, has: points > 0 },
      { on: apex, x: tabX + tabW / 2 + 4, label: 'APEX SPEC', col: GOLD, has: vxp >= apexSpecCost(1) },
    ];
    const tbw = tabW / 2 - 4, by = 106, bh = 34;
    for (const t of tabDefs) {
      c.fillStyle = t.on ? this.hexA(t.col, 0.12 + (t.has ? attract * 0.08 : 0)) : 'rgba(6,14,10,0.6)';
      this.roundRect(c, t.x, by, tbw, bh, 8); c.fill();
      c.save();
      if (t.on) { c.shadowColor = t.col; c.shadowBlur = 4 + (t.has ? attract * 10 : 0); }
      c.strokeStyle = t.on ? t.col : 'rgba(255,255,255,0.14)';
      c.lineWidth = t.on ? 2 : 1;
      this.roundRect(c, t.x, by, tbw, bh, 8); c.stroke();
      c.restore();
      c.textAlign = 'center';
      c.font = `800 ${tbw < 200 ? 12 : 15}px ${F.displayFont}`;
      c.fillStyle = t.on ? t.col : 'rgba(255,255,255,0.45)';
      c.fillText(t.label, t.x + tbw / 2, by + 22);
    }

    // === Layout (mirror of GameEngine.skillsLayout EXACTLY) ===
    const n = defs.length;
    const colW = Math.min(760, w * 0.72);
    const x = (w - colW) / 2;
    const topY = Math.max(150, h * 0.24);
    const rowGap = Math.max(12, h * 0.018);
    const bottomReserve = 84;
    const regionH = h - topY - bottomReserve;
    const rowH = Math.min(100, (regionH - rowGap * (n - 1)) / n);

    for (let i = 0; i < n; i++) {
      const d = defs[i];
      const ry = topY + i * (rowH + rowGap);
      const rank = (apex ? profile?.apexSpecs?.[d.id] : profile?.skills?.[d.id]) ?? 0;
      const nextCost = apexSpecCost(rank + 1);
      const maxed = rank >= d.maxRank;
      const hovered = hoverIndex === i;
      // Rank-up flash for the just-invested row (fe: 1→0, eased-in for a punchy fade).
      const flashing = flashId === d.id && flashT > 0;
      const fe = flashing ? flashT * flashT : 0;

      // Row card
      c.fillStyle = hovered ? 'rgba(20,28,20,0.94)' : 'rgba(8,18,13,0.82)';
      if (fe > 0) c.fillStyle = this.hexA(d.accent, 0.10 + fe * 0.22);
      this.roundRect(c, x, ry, colW, rowH, 10); c.fill();
      c.save();
      if (fe > 0) { c.shadowColor = d.accent; c.shadowBlur = 24 * fe; }
      c.strokeStyle = (hovered || fe > 0) ? d.accent : 'rgba(255,255,255,0.08)';
      c.lineWidth = fe > 0 ? 2 + fe * 2 : (hovered ? 2 : 1);
      this.roundRect(c, x, ry, colW, rowH, 10); c.stroke();
      c.restore();

      // Accent spine
      c.fillStyle = d.accent;
      c.fillRect(x, ry + 8, 4, rowH - 16);

      // Icon badge
      const iconCx = x + 46, iconCy = ry + rowH / 2;
      c.save();
      c.globalAlpha = 0.16;
      c.fillStyle = d.accent;
      c.beginPath(); c.arc(iconCx, iconCy, 26, 0, Math.PI * 2); c.fill();
      c.restore();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 26px ${F.displayFont}`;
      c.fillStyle = d.accent;
      c.fillText(d.icon, iconCx, iconCy + 1);

      // Name + description
      c.textAlign = 'left';
      c.textBaseline = 'alphabetic';
      c.font = `800 19px ${F.displayFont}`;
      (c as any).letterSpacing = '1px';
      c.fillStyle = '#fff';
      c.fillText(d.name, x + 86, ry + rowH / 2 - 8);
      (c as any).letterSpacing = '0px';
      c.font = `600 13px ${F.displayFont}`;
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillText(d.desc, x + 86, ry + rowH / 2 + 14);

      // Rank/progress numbers are hidden; keep the upgrade button in its original position.
      const btnSize = Math.min(58, rowH * 0.62);
      const plusX = x + colW - btnSize - 22;
      // [+] invest button
      const btnY = ry + rowH / 2 - btnSize / 2;
      const affordable = !maxed && (apex ? vxp >= nextCost : points > 0);
      c.fillStyle = maxed ? 'rgba(57,255,138,0.10)' : affordable ? d.accent : 'rgba(255,255,255,0.06)';
      this.roundRect(c, plusX, btnY, btnSize, btnSize, 10); c.fill();
      if (affordable) {
        c.save();
        // Affordable buttons breathe a glow to attract the eye when you have points to spend.
        c.shadowColor = d.accent; c.shadowBlur = (hovered ? 14 : 6) + attract * 8;
        c.strokeStyle = d.accent; c.lineWidth = 2;
        this.roundRect(c, plusX, btnY, btnSize, btnSize, 10); c.stroke();
        c.restore();
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (maxed) {
        c.font = `800 20px ${F.displayFont}`;
        c.fillStyle = GREEN;
        c.fillText('✓', plusX + btnSize / 2, btnY + btnSize / 2 + 1);
      } else {
        c.font = `800 30px ${F.displayFont}`;
        c.fillStyle = affordable ? '#0a0f0a' : 'rgba(255,255,255,0.25)';
        c.fillText('+', plusX + btnSize / 2, btnY + btnSize / 2 + 2);
      }
      c.textBaseline = 'alphabetic';
    }

    // Back button (top-left, mirrors skillsLayout.back)
    this.drawBackButton(hoverIndex === -99);
  }

  drawMenu(hoverIndex: number = -1, selectedDifficulty: string = 'NORMAL', _profile?: PlayerProfile) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;
    const F = FORGE_THEME;
    const GREEN = '#39ff8a';
    const AMBER = '#FFB703';

    // === Dark industrial survey backdrop (matches HANGAR / SYSTEMS) ===
    this.drawTopoBackdrop();

    // === Shared responsive layout (SSOT with GameEngine.menuDeckLayout) ===
    // MUST stay byte-identical (order + weight) to GameEngine.menuDeckLayout so
    // the shared computeMenuLayout() rects line up index-for-index for hit-test.
    const btnDefs = [
      { index: 0, label: 'DEPLOY', sub: 'Scan the map & pick a mission', icon: '◎', weight: 1.7 },
      { index: 7, label: 'REDEPLOY', sub: 'Instant drop — last rig & loadout', icon: '⚡', weight: 1.05 },
      { index: 1, label: 'WORKSHOP', sub: 'Rigs, weapons, arsenal & sigils', icon: '⚙', weight: 1 },
      { index: 4, label: 'SYSTEMS', sub: 'Controls, display & audio', icon: '☷', weight: 1 },
      ...(SUPPORT_PLATE_ENABLED ? [SUPPORT_MENU_PLATE] : []), // SUPPORT THE CREATOR (hidden in Android build)
    ];
    const L = computeMenuLayout(w, h, btnDefs.length, btnDefs.map((d) => d.weight));
    const portrait = L.portrait;
    if (_profile) {
      this.drawOperatorProfileCard(L.panel.x, L.panel.y, L.panel.w, L.panel.h, _profile, portrait);
    }
    // Plate index at which the OPERATIONS group begins (an engraved seam is drawn
    // above it, separating the launch pair from the utility plates).
    const opsGroupStart = 2;

    // === Title block ===
    c.textBaseline = 'alphabetic';
    if (portrait) {
      // Centered wordmark — a narrow column reads best down the middle.
      c.textAlign = 'center';
      const tcx = w / 2;
      // Cherry: slow breathing glow on the wordmark — alive, never flashy.
      const glowP = 0.5 + 0.5 * Math.sin(this.time * 1.5);
      c.save();
      c.fillStyle = GREEN;
      c.font = `800 ${L.titlePx}px ${F.displayFont}`;
      (c as any).letterSpacing = '3px';
      c.shadowColor = GREEN;
      c.shadowBlur = 8 + glowP * 14;
      c.fillText('HELLSHOCK', tcx, L.titleY);
      c.restore();
      (c as any).letterSpacing = '0px';
      const htw = Math.min(c.measureText('HELLSHOCK').width, w * 0.6);
      c.fillStyle = AMBER;
      c.fillRect(tcx - htw / 2, L.titleY + 8, htw, 3);
      // Ember pulse riding the underline
      c.save();
      c.globalAlpha = 0.35 + glowP * 0.5;
      c.fillStyle = AMBER;
      c.shadowColor = AMBER;
      c.shadowBlur = 6 + glowP * 10;
      c.fillRect(tcx - htw / 2 + (htw) * (0.5 + 0.5 * Math.sin(this.time * 1.5)) - 9, L.titleY + 8, 18, 3);
      c.restore();
      c.fillStyle = 'rgba(57,255,138,0.6)';
      c.font = `700 ${Math.max(11, w * 0.028)}px ${F.displayFont}`;
      (c as any).letterSpacing = '4px';
      c.fillText('COMMAND DECK', tcx, L.titleY + 26);
      (c as any).letterSpacing = '0px';
      c.textAlign = 'left';
    } else {
      c.textAlign = 'left';
      const titleX = L.titleX;
      // Cherry: slow breathing glow on the wordmark — alive, never flashy.
      const glowP = 0.5 + 0.5 * Math.sin(this.time * 1.5);
      c.save();
      c.fillStyle = GREEN;
      c.font = `800 ${L.titlePx}px ${F.displayFont}`;
      (c as any).letterSpacing = '4px';
      c.shadowColor = GREEN;
      c.shadowBlur = 8 + glowP * 16;
      c.fillText('HELLSHOCK', titleX, L.titleY);
      c.restore();
      (c as any).letterSpacing = '0px';
      const htw = c.measureText('HELLSHOCK').width;
      const ulW = Math.min(htw, 150);
      c.fillStyle = AMBER;
      c.fillRect(titleX, L.titleY + 10, ulW, 3);
      // Ember pulse sweeping along the underline
      c.save();
      c.globalAlpha = 0.35 + glowP * 0.5;
      c.fillStyle = AMBER;
      c.shadowColor = AMBER;
      c.shadowBlur = 6 + glowP * 10;
      c.fillRect(titleX + (ulW - 18) * glowP, L.titleY + 10, 18, 3);
      c.restore();
      c.fillStyle = 'rgba(57,255,138,0.6)';
      c.font = `700 ${Math.max(12, w * 0.012)}px ${F.displayFont}`;
      (c as any).letterSpacing = '3px';
      c.fillText('COMMAND DECK', titleX, L.titleY + 30);
      (c as any).letterSpacing = '0px';
      // Motto (right-aligned)
      c.textAlign = 'right';
      c.fillStyle = 'rgba(57,255,138,0.35)';
      c.font = `italic 600 ${Math.max(11, w * 0.0105)}px ${F.displayFont}`;
      c.fillText("IT'S A TANK EAT TANK WORLD.", w - titleX, L.titleY);
      c.textAlign = 'left';
    }

    // Lifetime stats, high-score, and loadout summary are intentionally hidden.

    // ============ ENGRAVED SEAM (splits LAUNCH pair from OPERATIONS) ============
    // A single incised metal seam above the ops group: a dark groove line with a
    // catch-light beneath it reads as a milled channel in the steel fascia.
    c.textBaseline = 'alphabetic';
    {
      const opR = L.buttons[opsGroupStart];
      const prevR = L.buttons[opsGroupStart - 1];
      if (opR && prevR) {
        const seamY = Math.round((prevR.y + prevR.h + opR.y) / 2);
        const sx0 = opR.x;
        const sx1 = opR.x + opR.w;
        // Dark groove
        c.save();
        c.strokeStyle = 'rgba(0,0,0,0.55)';
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(sx0, seamY); c.lineTo(sx1, seamY); c.stroke();
        // Catch-light emboss
        c.strokeStyle = 'rgba(150,170,160,0.14)';
        c.beginPath(); c.moveTo(sx0, seamY + 1); c.lineTo(sx1, seamY + 1); c.stroke();
        // Centered stencil tag over the seam
        const tag = 'OPERATIONS';
        c.font = `700 ${Math.max(9, L.btnSubPx * 0.82)}px ${F.displayFont}`;
        (c as any).letterSpacing = '4px';
        const tw = c.measureText(tag).width;
        const cxm = (sx0 + sx1) / 2;
        // knock out the seam behind the tag for a legible engraved plate
        c.fillStyle = 'rgba(6,10,8,0.92)';
        c.fillRect(cxm - tw / 2 - 10, seamY - 8, tw + 20 + 8, 15);
        c.textAlign = 'center';
        c.fillStyle = 'rgba(57,255,138,0.34)';
        c.fillText(tag, cxm + 2, seamY + 4);
        (c as any).letterSpacing = '0px';
        c.textAlign = 'left';
        c.restore();
      }
    }

    // ============ ACTION BUTTONS (steel fascia plates) ============
    for (let i = 0; i < btnDefs.length; i++) {
      const d = btnDefs[i];
      const r = L.buttons[i];
      const bx = r.x, by = r.y, bw2 = r.w, bh2 = r.h;
      const hovered = hoverIndex === d.index;
      if (d.index === SUPPORT_MENU_PLATE.index) {
        this.drawSupportPlate(c, r, L.buttons[i - 1], hovered, L.btnLabelPx, L.btnSubPx, AMBER);
        continue;
      }
      const primary = d.index === 0; // DEPLOY is the hero plate
      const accent = hovered ? AMBER : GREEN;

      // Milled steel plate: gradient body + bevel highlight + emboss shadow + bolts.
      this.drawSteelPlate(c, bx, by, bw2, bh2, { hovered, primary, accent });

      // Powered edge: amber on hover, green heartbeat on the hero, dim otherwise.
      if (hovered || primary) {
        c.save();
        const gp = 0.5 + Math.sin(this.time * (hovered ? 4.5 : 2.2)) * 0.5;
        c.shadowColor = accent;
        c.shadowBlur = hovered ? 14 + gp * 12 : 5 + gp * 5;
        c.lineWidth = hovered ? 2.5 : 1.6;
        c.strokeStyle = hovered ? AMBER : 'rgba(57,255,138,0.55)';
        this.roundRect(c, bx, by, bw2, bh2, 7); c.stroke();
        c.restore();
      }

      // Hero DEPLOY carries a hazard-stripe flash down its left channel.
      if (primary) {
        this.drawHazardStripe(c, bx + 3, by + 3, 9, bh2 - 6, hovered);
        // JUICE — an energized scan bar sweeps top-to-bottom across the hero plate,
        // reading as "armed & powered". Additive green, brighter under the cursor.
        c.save();
        this.roundRect(c, bx, by, bw2, bh2, 7); c.clip();
        const sweep = ((this.time * 0.42) % 1);
        const syb = by + sweep * bh2;
        const grd = c.createLinearGradient(bx, syb - 14, bx, syb + 14);
        grd.addColorStop(0, 'rgba(57,255,138,0)');
        grd.addColorStop(0.5, hovered ? 'rgba(255,183,3,0.22)' : 'rgba(57,255,138,0.16)');
        grd.addColorStop(1, 'rgba(57,255,138,0)');
        c.fillStyle = grd;
        c.fillRect(bx, syb - 14, bw2, 28);
        c.restore();
      }

      // Left accent bar — pulses on hover, idle throb on the hero plate.
      const barX = primary ? bx + 14 : bx + 5;
      const barPulse = hovered ? (0.7 + Math.sin(this.time * 6) * 0.3)
        : (primary ? 0.62 + Math.sin(this.time * 2.2) * 0.28 : 0.9);
      c.save();
      c.globalAlpha = barPulse;
      c.fillStyle = hovered ? AMBER : (primary ? GREEN : 'rgba(57,255,138,0.4)');
      this.roundRect(c, barX, by + 10, 3.5, bh2 - 20, 2); c.fill();
      c.restore();

      // Icon glyph
      const textX = primary ? bx + 34 : bx + 24;
      c.textAlign = 'left';
      c.fillStyle = hovered ? AMBER : (primary ? GREEN : F.textSecondary);
      c.font = `700 ${Math.max(22, bh2 * 0.4)}px ${F.displayFont}`;
      c.fillText(d.icon, textX, by + bh2 / 2 + bh2 * 0.14);

      // Stencil label (letter-spaced) + sub
      const labelX = textX + 52;
      c.fillStyle = hovered ? '#FFE8A8' : F.textPrimary;
      c.font = `800 ${primary ? L.btnLabelPx * 1.12 : L.btnLabelPx}px ${F.displayFont}`;
      (c as any).letterSpacing = primary ? '3px' : '2px';
      c.fillText(d.label, labelX, by + bh2 / 2 - 3);
      (c as any).letterSpacing = '0px';
      c.fillStyle = F.textDim;
      c.font = `600 ${L.btnSubPx}px ${F.displayFont}`;
      c.fillText(d.sub, labelX, by + bh2 / 2 + 16);

      // Chevron nudges rightward with a subtle bob while hovered.
      const chevDx = hovered ? 3 + Math.sin(this.time * 7) * 2.5 : 0;
      c.textAlign = 'right';
      c.fillStyle = hovered ? AMBER : (primary ? 'rgba(57,255,138,0.5)' : 'rgba(57,255,138,0.3)');
      c.font = `800 ${Math.max(20, bh2 * 0.34)}px ${F.displayFont}`;
      c.fillText('›', bx + bw2 - 20 + chevDx, by + bh2 / 2 + bh2 * 0.12);
      c.textAlign = 'left';
    }

    // ============ DIFFICULTY STRIP ============
    const diffLabels = ['NORMAL', 'HARD', 'HELL'];
    const diffColors = [GREEN, AMBER, '#FF5A5A'];
    c.textAlign = 'left';
    c.fillStyle = 'rgba(57,255,138,0.4)';
    c.font = `700 11px ${F.displayFont}`;
    (c as any).letterSpacing = '2px';
    c.fillText('DIFFICULTY', L.diff[0].x, L.diffLabelY);
    (c as any).letterSpacing = '0px';
    for (let i = 0; i < 3; i++) {
      const dr = L.diff[i];
      const isSel = selectedDifficulty === diffLabels[i];
      const isHov = hoverIndex === 10 + i;
      c.fillStyle = isSel ? 'rgba(40,30,10,0.9)' : 'rgba(8,20,14,0.8)';
      this.roundRect(c, dr.x, dr.y, dr.w, dr.h, 6); c.fill();
      // Selected threat pill breathes in its own colour so the current choice
      // reads at a glance (HELL glows an ominous red).
      if (isSel) {
        c.save();
        const dp = 0.5 + Math.sin(this.time * 3) * 0.5;
        c.shadowColor = diffColors[i];
        c.shadowBlur = 8 + dp * 12;
        c.lineWidth = 2.5;
        c.strokeStyle = diffColors[i];
        this.roundRect(c, dr.x, dr.y, dr.w, dr.h, 6); c.stroke();
        c.restore();
      }
      c.lineWidth = isSel ? 2.5 : (isHov ? 2 : 1.2);
      c.strokeStyle = isSel ? diffColors[i] : (isHov ? AMBER : 'rgba(57,255,138,0.2)');
      this.roundRect(c, dr.x, dr.y, dr.w, dr.h, 6); c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = isSel ? diffColors[i] : (isHov ? '#FFE8A8' : 'rgba(255,255,255,0.55)');
      c.font = `${isSel ? '800' : '700'} ${Math.max(14, dr.w * 0.16)}px ${F.displayFont}`;
      c.fillText(diffLabels[i], dr.x + dr.w / 2, dr.y + dr.h / 2 + 1);
      c.textBaseline = 'alphabetic';
      c.textAlign = 'left';
    }

    // Graceful-exit hint — Esc stands the operator down to the title page.
    c.save();
    c.textAlign = 'right';
    c.textBaseline = 'alphabetic';
    c.fillStyle = 'rgba(57,255,138,0.38)';
    c.font = `700 ${Math.max(11, Math.min(14, w * 0.012))}px ${F.displayFont}`;
    (c as any).letterSpacing = '2px';
    c.fillText('ESC · STAND DOWN', w - 18, h - 14);
    (c as any).letterSpacing = '0px';
    c.restore();
  }

  private favoriteEquipmentName(profile: PlayerProfile, category: 'rigs' | 'gadgets' | 'ordnance'): string {
    const favorite = getFavoriteEquipment(profile, category);
    if (!favorite) return 'NO DATA';
    if (category === 'rigs') {
      const rig = RIG_IDENTITIES[favorite.id as RigId];
      return (rig?.name.replace(/\s+RIG$/i, '') ?? favorite.id).toUpperCase();
    }
    if (category === 'gadgets') {
      return (GADGET_CATALOG.find((g) => String(g.type) === favorite.id)?.name ?? favorite.id).toUpperCase();
    }
    return (ORDNANCE_CATALOG.find((item) => String(item.type) === favorite.id)?.name ?? favorite.id).toUpperCase();
  }

  private drawOperatorProfileCard(px: number, py: number, pw: number, ph: number, profile: PlayerProfile, portrait: boolean) {
    const c = this.ctx;
    const F = FORGE_THEME;
    const GREEN = '#39ff8a';
    const AMBER = '#FFB703';
    const progress = operatorProgressFromPlaytime(profile.lifetimePlaytimeSeconds);
    const pad = Math.max(portrait ? 12 : 20, pw * (portrait ? 0.035 : 0.06));
    const ix = px + pad;
    const innerW = pw - pad * 2;
    const compact = portrait || ph < 220;
    const levelY = py + (compact ? 42 : 65);
    const barY = py + (compact ? 50 : 83);
    const timeY = py + (compact ? 63 : 101);
    const killsY = py + (compact ? 83 : 143);
    const favHeaderY = compact ? Math.max(py + 99, py + ph - 37) : py + ph - 56;
    const favValueY = Math.min(py + ph - 8, favHeaderY + (compact ? 16 : 25));

    c.fillStyle = 'rgba(6,16,12,0.92)';
    this.roundRect(c, px, py, pw, ph, 10); c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = 'rgba(57,255,138,0.28)';
    this.roundRect(c, px, py, pw, ph, 10); c.stroke();
    c.fillStyle = GREEN;
    this.roundRect(c, px + 5, py + 10, 4, Math.max(20, ph - 20), 2); c.fill();

    c.textAlign = 'left';
    c.fillStyle = 'rgba(57,255,138,0.58)';
    c.font = `700 ${compact ? 9 : 12}px ${F.displayFont}`;
    (c as any).letterSpacing = compact ? '1px' : '3px';
    c.fillText('OPERATOR', ix, py + (compact ? 18 : 28));
    (c as any).letterSpacing = '0px';
    if (profile.commanderName) {
      c.textAlign = 'right';
      c.fillStyle = '#FFFFFF';
      c.font = `800 ${compact ? 10 : 14}px ${F.displayFont}`;
      c.fillText(`CMDR. ${profile.commanderName.toUpperCase()}`, px + pw - pad, py + (compact ? 18 : 28));
      c.textAlign = 'left';
    }

    c.fillStyle = '#FFFFFF';
    c.font = `800 ${compact ? Math.max(20, pw * 0.062) : Math.max(29, pw * 0.105)}px ${F.displayFont}`;
    c.fillText(`LV ${progress.level}`, ix, levelY);

    c.fillStyle = 'rgba(255,255,255,0.08)';
    this.roundRect(c, ix, barY, innerW, compact ? 6 : 9, 4); c.fill();
    if (progress.progress > 0) {
      const gradient = c.createLinearGradient(ix, 0, ix + innerW, 0);
      gradient.addColorStop(0, GREEN);
      gradient.addColorStop(1, AMBER);
      c.fillStyle = gradient;
      this.roundRect(c, ix, barY, Math.max(compact ? 6 : 9, innerW * progress.progress), compact ? 6 : 9, 4); c.fill();
    }

    const totalSeconds = Math.max(0, Math.floor(profile.lifetimePlaytimeSeconds));
    const totalHours = Math.floor(totalSeconds / 3600);
    const totalMinutes = Math.floor((totalSeconds % 3600) / 60);
    const totalTime = totalHours > 0 ? `${totalHours}H ${totalMinutes}M` : `${totalMinutes}M`;
    const nextMinutes = Math.max(0, Math.ceil((progress.secondsToNextLevel - progress.secondsIntoLevel) / 60));
    c.fillStyle = 'rgba(255,255,255,0.52)';
    c.font = `600 ${compact ? 7.5 : 10}px ${F.displayFont}`;
    c.fillText(`ACTIVE ${totalTime}  ·  ${nextMinutes}M TO NEXT LEVEL`, ix, timeY);

    c.fillStyle = '#FFFFFF';
    c.font = `800 ${compact ? 13 : 21}px ${F.displayFont}`;
    c.fillText(String(profile.lifetimeMetrics?.enemiesKilled ?? 0), ix, killsY);
    c.fillStyle = 'rgba(57,255,138,0.55)';
    c.font = `600 ${compact ? 7 : 9}px ${F.displayFont}`;
    (c as any).letterSpacing = '1px';
    c.fillText('LIFETIME KILLS', ix, killsY + (compact ? 10 : 14));
    (c as any).letterSpacing = '0px';

    c.fillStyle = 'rgba(57,255,138,0.55)';
    c.font = `700 ${compact ? 7 : 9}px ${F.displayFont}`;
    (c as any).letterSpacing = '1px';
    c.fillText('FAVOURITES · DERIVED FROM USE', ix, favHeaderY);
    (c as any).letterSpacing = '0px';
    const favorites: Array<[string, 'rigs' | 'gadgets' | 'ordnance']> = [
      ['RIG', 'rigs'], ['ORDNANCE', 'ordnance'], ['GADGET', 'gadgets'],
    ];
    const cellW = innerW / favorites.length;
    for (let i = 0; i < favorites.length; i++) {
      const fx = ix + i * cellW;
      c.fillStyle = 'rgba(255,255,255,0.42)';
      c.font = `600 ${compact ? 6.5 : 8}px ${F.displayFont}`;
      c.fillText(favorites[i][0], fx, favHeaderY + (compact ? 9 : 12));
      c.fillStyle = '#FFFFFF';
      c.font = `700 ${compact ? 7.5 : 10}px ${F.displayFont}`;
      const name = this.favoriteEquipmentName(profile, favorites[i][1]);
      c.fillText(name.length > (compact ? 13 : 17) ? `${name.slice(0, compact ? 12 : 16)}…` : name, fx, favValueY);
    }
  }

  // ========================================================================
  // SHELL SUB-SCREENS — FEED / CODEX / STATS / LORE
  // Geometry here is mirrored by the engine update handlers for hit-testing.
  // ========================================================================

  /** Compact top-left back button. idx convention: hoverIndex === 99. */
  private drawBackButton(hovered: boolean) {
    const c = this.ctx;
    const t = UI_THEME;
    const { x, y, w: bw, h: bh } = computeBackButton();
    const bs = viewportMetrics().s;
    // Palette unified with the shell (green idle / amber hover) — no more orange.
    c.fillStyle = hovered ? 'rgba(255,183,3,0.14)' : 'rgba(6,20,12,0.55)';
    c.fillRect(x, y, bw, bh);
    c.strokeStyle = hovered ? '#FFB703' : 'rgba(57,255,138,0.35)';
    c.lineWidth = hovered ? 2 : 1;
    c.strokeRect(x, y, bw, bh);
    c.textAlign = 'center';
    c.font = `bold ${13 * bs}px ${t.fontFamily}`;
    (c as any).letterSpacing = '2px';
    c.fillStyle = hovered ? '#FFB703' : 'rgba(57,255,138,0.75)';
    c.fillText('‹ BACK', x + bw / 2, y + bh / 2 + 5 * bs);
    (c as any).letterSpacing = '0px';
  }
  // ========================================================================
  // STREAMLINED NAV — HANGAR HUB + DEPLOY / TOPOGRAPHY
  // Topographic survey field is the unifying menu language; amber = action/hover.
  // ========================================================================

  /**
   * Shared TOPOGRAPHIC backdrop — the unifying menu design language.
   * Near-black field + cold green wash + a survey grid + slow contour rings,
   * modelled on the DEPLOY/TOPOGRAPHY scan screen. Can be scoped to a region
   * (e.g. the content area right of the sidebar) and dimmed via `intensity`.
   */
  private drawTopoBackdrop(x = 0, y = 0, w = this.canvas.width, h = this.canvas.height, intensity = 1) {
    const c = this.ctx;
    const G = '57,255,138';
    // Base near-black plate
    c.fillStyle = '#040605';
    c.fillRect(x, y, w, h);
    // Cold green pool of light
    const wash = c.createRadialGradient(x + w / 2, y + h * 0.42, 0, x + w / 2, y + h * 0.42, Math.max(w, h) * 0.6);
    wash.addColorStop(0, `rgba(${G},${0.06 * intensity})`);
    wash.addColorStop(1, 'transparent');
    c.fillStyle = wash;
    c.fillRect(x, y, w, h);
    // Survey grid + contour flourish, clipped to the region
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.strokeStyle = `rgba(${G},${0.06 * intensity})`;
    c.lineWidth = 1;
    const cell = 44;
    for (let gx = x; gx <= x + w; gx += cell) { c.beginPath(); c.moveTo(gx, y); c.lineTo(gx, y + h); c.stroke(); }
    for (let gy = y; gy <= y + h; gy += cell) { c.beginPath(); c.moveTo(x, gy); c.lineTo(x + w, gy); c.stroke(); }
    // Concentric topographic contour rings
    c.strokeStyle = `rgba(${G},${0.05 * intensity})`;
    for (let r = 60; r < w; r += 90) {
      c.beginPath();
      c.ellipse(x + w * 0.7, y + h * 0.34, r, r * 0.62, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  /** DEPLOY / TOPOGRAPHY — green scan grid. Find a signal → reveal → deploy. */
  /** Shared SEAL readout — a labelled row of the four key-fragment shards. Owned
   *  shards glow in their fragment accent; missing ones are dim hollow diamonds.
   *  Returns the drawn width. Used on the Command Deck and the Deploy map so the
   *  player can always see progress toward breaking the SEAL. */
  drawSealReadout(x: number, y: number, profile: PlayerProfile | undefined, opts?: { align?: 'left' | 'center' | 'right'; scale?: number; label?: boolean }): number {
    const c = this.ctx;
    const F = FORGE_THEME;
    const owned = new Set(profile?.keyFragments ?? []);
    const total = KEY_FRAGMENT_ORDER.length;
    const have = KEY_FRAGMENT_ORDER.filter((id) => owned.has(id)).length;
    const scale = opts?.scale ?? 1;
    const align = opts?.align ?? 'left';
    const showLabel = opts?.label !== false;
    const r = 7 * scale;
    const gap = 6 * scale;
    const labelPx = Math.max(9, 11 * scale);
    const unlocked = have >= total || !!profile?.expansionBossUnlocked;
    const labelText = showLabel ? (unlocked ? 'SEAL BROKEN' : `SEAL ${have}/${total}`) : '';
    c.font = `800 ${labelPx}px ${F.displayFont}`;
    const labelW = showLabel ? c.measureText(labelText).width + 10 * scale : 0;
    const shardsW = total * (r * 2) + (total - 1) * gap;
    const totalW = labelW + shardsW;
    let sx = x;
    if (align === 'center') sx = x - totalW / 2;
    else if (align === 'right') sx = x - totalW;
    if (showLabel) {
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = unlocked ? '#FF3B63' : 'rgba(255,255,255,0.72)';
      if (unlocked) { c.shadowColor = '#FF3B63'; c.shadowBlur = 6 * scale; }
      c.fillText(labelText, sx, y);
      c.shadowBlur = 0;
    }
    let px = sx + labelW + r;
    for (const id of KEY_FRAGMENT_ORDER) {
      const meta = KEY_FRAGMENT_META[id as KeyFragmentId];
      const on = owned.has(id);
      c.save();
      c.translate(px, y);
      c.beginPath();
      c.moveTo(0, -r); c.lineTo(r * 0.78, 0); c.lineTo(0, r); c.lineTo(-r * 0.78, 0); c.closePath();
      if (on) {
        c.shadowColor = meta.color; c.shadowBlur = 9 * scale;
        c.fillStyle = meta.color; c.fill();
        c.shadowBlur = 0;
        c.fillStyle = 'rgba(255,255,255,0.55)';
        c.beginPath();
        c.moveTo(0, -r * 0.5); c.lineTo(r * 0.32, 0); c.lineTo(0, r * 0.2); c.lineTo(-r * 0.32, 0); c.closePath(); c.fill();
      } else {
        c.fillStyle = 'rgba(255,255,255,0.05)'; c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.30)'; c.lineWidth = 1.2 * scale; c.stroke();
      }
      c.restore();
      px += r * 2 + gap;
    }
    c.textBaseline = 'alphabetic';
    return totalW;
  }

  drawTopography(topo: TopographyState, profile?: PlayerProfile) {
    const c = this.ctx;
    const F = FORGE_THEME;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const GREEN = '#39ff8a';
    const AMBER = '#ffb300';
    const BOSS_RED = '#ff3355';
    const t = topo.timer;

    // Layout mirrors GameEngine.topoLayout EXACTLY
    const { compact, pad, gridX, gridTop, gridW, barH, gridH, dW, dH, dX, dY } = computeTopoLayout(w, h);
    const vmS = viewportMetrics().s;
    const vmT = viewportMetrics().safeT;

    // Backdrop — near-black with a cold green wash
    c.fillStyle = '#040605';
    c.fillRect(0, 0, w, h);
    const wash = c.createRadialGradient(gridX + gridW / 2, gridTop + gridH / 2, 0, gridX + gridW / 2, gridTop + gridH / 2, gridW * 0.6);
    wash.addColorStop(0, 'rgba(57,255,138,0.05)');
    wash.addColorStop(1, 'transparent');
    c.fillStyle = wash;
    c.fillRect(0, 0, w, h);

    // Shared subtitle text (scan progress)
    const _nonBoss = topo.signals.filter(s => !s.isBoss);
    const _remaining = _nonBoss.length - _nonBoss.filter(s => s.revealed).length;
    const subMsg = _remaining > 0
      ? (compact
          ? `HOLD TO SCAN — ${_remaining} SIGNAL${_remaining === 1 ? '' : 'S'} HIDDEN`
          : `HOLD LEFT MOUSE TO SCAN — ${_remaining} SIGNAL${_remaining === 1 ? '' : 'S'} STILL HIDDEN`)
      : 'ALL SIGNALS REVEALED — LOCK ONE AND DEPLOY';

    // Header rows sit below the notch / status-bar inset (0 on desktop).
    c.save();
    c.translate(0, vmT);
    if (!compact) {
      // Header — centered + amber underline, unified with RIG_SELECT / shell screens
      // (was left-aligned at gridX, which collided with the top-left BACK button).
      c.textAlign = 'center';
      c.textBaseline = 'alphabetic';
      c.fillStyle = GREEN;
      c.font = `800 ${Math.max(24, w * 0.019)}px ${F.displayFont}`;
      (c as any).letterSpacing = '5px';
      c.fillText('TOPOGRAPHY // SIGNAL SCAN', w / 2, 58);
      (c as any).letterSpacing = '0px';
      const ttw = c.measureText('TOPOGRAPHY // SIGNAL SCAN').width;
      c.fillStyle = AMBER;
      c.fillRect(w / 2 - Math.min(ttw, 120) / 2, 68, Math.min(ttw, 120), 3);
      c.fillStyle = 'rgba(255,255,255,0.4)';
      c.font = `600 ${Math.max(11, w * 0.0098)}px ${F.displayFont}`;
      c.fillText(subMsg, w / 2, 88);

      // Progression counters and boss-meter readouts are intentionally hidden.

    } else {
      // COMPACT header (portrait / narrow) — stacked; clears BACK button + fits width
      const cx = w / 2;
      c.textBaseline = 'alphabetic';
      // Title (shortened) — own row below BACK
      c.textAlign = 'center';
      c.fillStyle = GREEN;
      c.font = `800 ${Math.max(18, w * 0.052)}px ${F.displayFont}`;
      (c as any).letterSpacing = '3px';
      c.fillText('TOPOGRAPHY', cx, 88);
      (c as any).letterSpacing = '0px';
      const ttw = c.measureText('TOPOGRAPHY').width;
      c.fillStyle = AMBER;
      c.fillRect(cx - Math.min(ttw, 130) / 2, 96, Math.min(ttw, 130), 3);
      // Subtitle
      c.fillStyle = 'rgba(255,255,255,0.45)';
      c.font = `600 ${Math.max(9, w * 0.028)}px ${F.displayFont}`;
      c.fillText(subMsg, cx, 114);
      // Progression counters and boss-meter readouts are intentionally hidden.

    }
    c.restore();

    // Grid frame
    c.save();
    c.beginPath();
    this.roundRect(c, gridX, gridTop, gridW, gridH, 6);
    c.clip();
    c.fillStyle = 'rgba(6,20,12,0.6)';
    c.fillRect(gridX, gridTop, gridW, gridH);
    // Grid lines
    c.strokeStyle = 'rgba(57,255,138,0.10)';
    c.lineWidth = 1;
    const cell = 44;
    for (let x = gridX; x <= gridX + gridW; x += cell) {
      c.beginPath(); c.moveTo(x, gridTop); c.lineTo(x, gridTop + gridH); c.stroke();
    }
    for (let y = gridTop; y <= gridTop + gridH; y += cell) {
      c.beginPath(); c.moveTo(gridX, y); c.lineTo(gridX + gridW, y); c.stroke();
    }
    // Topographic contour flourish — a couple of slow concentric rings
    c.strokeStyle = 'rgba(57,255,138,0.06)';
    for (let r = 60; r < gridW; r += 90) {
      c.beginPath();
      c.ellipse(gridX + gridW * 0.66, gridTop + gridH * 0.32, r, r * 0.62, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // Signals
    for (const s of topo.signals) {
      const sx = gridX + s.x * gridW;
      const sy = gridTop + s.y * gridH;
      if (s.isBoss && s.revealed) {
        const locked = topo.lockedSignal === s;
        const cleared = s.sector === 'APEX · CLEARED';
        if (cleared) {
          // CONQUERED BOSS — muted steel ring + checkmark, no aggressive pulse
          const STEEL = '#7d8a99';
          c.strokeStyle = 'rgba(125,138,153,0.35)';
          c.lineWidth = locked ? 2.5 : 1.5;
          c.beginPath(); c.arc(sx, sy, 13, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = 'rgba(125,138,153,0.15)'; c.lineWidth = 1;
          c.beginPath(); c.arc(sx, sy, 20, 0, Math.PI * 2); c.stroke();
          c.fillStyle = 'rgba(125,138,153,0.55)';
          c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fill();
          // Checkmark glyph
          c.textAlign = 'center';
          c.fillStyle = '#0a0e12';
          c.font = `800 ${Math.max(11, w * 0.0095)}px ${F.displayFont}`;
          c.fillText('✓', sx, sy + 4);
          // Label (muted) — flips left if it would overrun the grid edge
          c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
          const bnW1 = c.measureText(s.name).width;
          c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
          const bsW1 = c.measureText('APEX · CONQUERED').width;
          const bFlip1 = (sx + 22 + Math.max(bnW1, bsW1)) > (gridX + gridW - 4);
          const bAx1 = bFlip1 ? sx - 22 : sx + 22;
          c.textAlign = bFlip1 ? 'right' : 'left';
          c.fillStyle = STEEL;
          c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
          c.fillText(s.name, bAx1, sy - 4);
          c.fillStyle = 'rgba(125,138,153,0.6)';
          c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
          c.fillText('APEX · CONQUERED', bAx1, sy + 12);
        } else {
          // ACTIVE BOSS NODE — pulsing red hazard ring + skull, NEXT-TARGET emphasis
          const pulse = 14 + Math.sin(t * 4) * 4;
          c.strokeStyle = `rgba(255,51,85,${(0.35 + 0.25 * (0.5 + 0.5 * Math.sin(t * 4))).toFixed(3)})`;
          c.lineWidth = locked ? 3 : 2;
          c.beginPath(); c.arc(sx, sy, pulse, 0, Math.PI * 2); c.stroke();
          c.beginPath(); c.arc(sx, sy, pulse + 8, 0, Math.PI * 2);
          c.strokeStyle = 'rgba(255,51,85,0.2)'; c.lineWidth = 1; c.stroke();
          c.fillStyle = BOSS_RED;
          c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fill();
          // Skull glyph
          c.textAlign = 'center';
          c.fillStyle = '#fff';
          c.font = `700 ${Math.max(12, w * 0.011)}px ${F.displayFont}`;
          c.fillText('☠', sx, sy + 5);
          // Label — flips left if it would overrun the grid edge
          const bLbl2 = `APEX TARGET · TEETH x${s.teeth ?? 3}`;
          this.drawTeethIcons(c, sx, sy - 26, s.teeth ?? 3, 7, BOSS_RED);
          c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
          const bnW2 = c.measureText(s.name).width;
          c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
          const bsW2 = c.measureText(bLbl2).width;
          const bFlip2 = (sx + 22 + Math.max(bnW2, bsW2)) > (gridX + gridW - 4);
          const bAx2 = bFlip2 ? sx - 22 : sx + 22;
          c.textAlign = bFlip2 ? 'right' : 'left';
          c.fillStyle = BOSS_RED;
          c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
          c.fillText(s.name, bAx2, sy - 4);
          c.fillStyle = 'rgba(255,51,85,0.6)';
          c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
          c.fillText(bLbl2, bAx2, sy + 12);
        }
      } else if (s.isSkirmish && s.revealed) {
        // PERSISTENT SKIRMISH NODE — its own zone accent (violet), hex marker, ⚔ glyph.
        const locked = topo.lockedSignal === s;
        const VIOLET = '#b451ff';
        const pulse = 12 + Math.sin(t * 3.2) * 3;
        // Hex halo
        c.strokeStyle = `rgba(180,81,255,${(0.38 + 0.22 * (0.5 + 0.5 * Math.sin(t * 3.2))).toFixed(3)})`;
        c.lineWidth = locked ? 3 : 2;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k - Math.PI / 2;
          const px = sx + Math.cos(a) * pulse, py = sy + Math.sin(a) * pulse;
          if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath(); c.stroke();
        c.strokeStyle = 'rgba(180,81,255,0.18)'; c.lineWidth = 1;
        c.beginPath(); c.arc(sx, sy, pulse + 8, 0, Math.PI * 2); c.stroke();
        c.fillStyle = VIOLET;
        c.beginPath(); c.arc(sx, sy, 5.5, 0, Math.PI * 2); c.fill();
        c.textAlign = 'center';
        c.fillStyle = '#fff';
        c.font = `700 ${Math.max(11, w * 0.0098)}px ${F.displayFont}`;
        c.fillText('⚔', sx, sy + 4);
        // Label (flips left near right edge)
        const skLbl = 'SKIRMISH · PERSISTENT';
        c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
        const skNW = c.measureText(s.name).width;
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        const skSW = c.measureText(skLbl).width;
        const skFlip = (sx + 22 + Math.max(skNW, skSW)) > (gridX + gridW - 4);
        const skAx = skFlip ? sx - 22 : sx + 22;
        c.textAlign = skFlip ? 'right' : 'left';
        c.fillStyle = VIOLET;
        c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
        c.fillText(s.name, skAx, sy - 4);
        c.fillStyle = 'rgba(180,81,255,0.7)';
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        c.fillText(skLbl, skAx, sy + 12);
      } else if (s.isOnslaught && s.revealed) {
        // THE PIT: ONSLAUGHT — expansion node: red octagon (the Mouth) + teeth ticks.
        const locked = topo.lockedSignal === s;
        const PIT = '#FF3B3B';
        const pulse = 13 + Math.sin(t * 2.6) * 3;
        c.strokeStyle = `rgba(255,59,59,${(0.4 + 0.25 * (0.5 + 0.5 * Math.sin(t * 2.6))).toFixed(3)})`;
        c.lineWidth = locked ? 3 : 2;
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI / 4) * k + Math.PI / 8;
          const px = sx + Math.cos(a) * pulse, py = sy + Math.sin(a) * pulse;
          if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
        }
        c.closePath(); c.stroke();
        c.strokeStyle = 'rgba(255,59,59,0.35)'; c.lineWidth = 1;
        for (let k = 0; k < 12; k++) {
          const a = (Math.PI / 6) * k - t * 0.4;
          c.beginPath();
          c.moveTo(sx + Math.cos(a) * (pulse + 5), sy + Math.sin(a) * (pulse + 5));
          c.lineTo(sx + Math.cos(a) * (pulse + 10), sy + Math.sin(a) * (pulse + 10));
          c.stroke();
        }
        c.fillStyle = '#120406';
        c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fill();
        c.strokeStyle = PIT; c.lineWidth = 1.5; c.stroke();
        const pLbl = 'ONSLAUGHT · GAME MODE';
        c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
        const pNW = c.measureText(s.name).width;
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        const pSW = c.measureText(pLbl).width;
        const pFlip = (sx + 22 + Math.max(pNW, pSW)) > (gridX + gridW - 4);
        const pAx = pFlip ? sx - 26 : sx + 26;
        c.textAlign = pFlip ? 'right' : 'left';
        c.fillStyle = PIT;
        c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
        c.fillText(s.name, pAx, sy - 4);
        c.fillStyle = 'rgba(255,59,59,0.7)';
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        c.fillText(pLbl, pAx, sy + 12);
      } else if (s.isExpansionBoss && s.revealed) {
        // MOLOCH APEX — locked-but-visible until the SEAL breaks (4 key fragments).
        const locked = topo.lockedSignal === s;
        const frags = profile && Array.isArray(profile.keyFragments) ? profile.keyFragments.length : 0;
        const unlocked = !!(profile && profile.expansionBossUnlocked);
        const slain = !!(profile && profile.expansionBossDefeated);
        const FURNACE = '#ff6a1a';
        if (!unlocked) {
          // SEALED — dim iron ring bound by chains + lock glyph + SEAL x/4 counter
          const DIM = 'rgba(150,120,96,';
          c.strokeStyle = DIM + '0.4)';
          c.lineWidth = locked ? 2.6 : 1.6;
          c.beginPath(); c.arc(sx, sy, 15, 0, Math.PI * 2); c.stroke();
          // chain-tick ring
          c.strokeStyle = DIM + '0.28)'; c.lineWidth = 1;
          for (let k = 0; k < 8; k++) {
            const a = (Math.PI / 4) * k + t * 0.3;
            c.beginPath();
            c.arc(sx + Math.cos(a) * 22, sy + Math.sin(a) * 22, 2.4, 0, Math.PI * 2);
            c.stroke();
          }
          c.fillStyle = DIM + '0.5)';
          c.beginPath(); c.arc(sx, sy, 6, 0, Math.PI * 2); c.fill();
          c.textAlign = 'center';
          c.fillStyle = 'rgba(20,14,10,0.95)';
          c.font = `700 ${Math.max(11, w * 0.0092)}px ${F.displayFont}`;
          c.fillText('⛓', sx, sy + 4);
        } else {
          // BROKEN SEAL — menacing furnace apex, molten pulse
          const pulse = 15 + Math.sin(t * 4.5) * 5;
          c.strokeStyle = `rgba(255,106,26,${(0.4 + 0.3 * (0.5 + 0.5 * Math.sin(t * 4.5))).toFixed(3)})`;
          c.lineWidth = locked ? 3.4 : 2.4;
          c.beginPath(); c.arc(sx, sy, pulse, 0, Math.PI * 2); c.stroke();
          c.strokeStyle = 'rgba(255,60,20,0.22)'; c.lineWidth = 1;
          c.beginPath(); c.arc(sx, sy, pulse + 10, 0, Math.PI * 2); c.stroke();
          // four maw spokes (the fourfold maw)
          c.strokeStyle = `rgba(255,150,40,0.6)`; c.lineWidth = 2;
          for (let k = 0; k < 4; k++) {
            const a = (Math.PI / 2) * k + t * 0.6;
            c.beginPath();
            c.moveTo(sx + Math.cos(a) * 7, sy + Math.sin(a) * 7);
            c.lineTo(sx + Math.cos(a) * (pulse - 2), sy + Math.sin(a) * (pulse - 2));
            c.stroke();
          }
          c.fillStyle = FURNACE;
          c.beginPath(); c.arc(sx, sy, 6.5, 0, Math.PI * 2); c.fill();
          c.textAlign = 'center';
          c.fillStyle = '#fff';
          c.font = `700 ${Math.max(12, w * 0.011)}px ${F.displayFont}`;
          c.fillText('☲', sx, sy + 5);
        }
        // Label — flips left near the right edge
        const mkSub = !unlocked
          ? ('SEALED · ' + frags + '/4 KEY FRAGMENTS')
          : (slain ? 'APEX · SEAL BROKEN' : 'APEX · CATACLYSM');
        const mkCol = unlocked ? FURNACE : 'rgba(184,150,120,0.95)';
        c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
        const mkNW = c.measureText(s.name).width;
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        const mkSW = c.measureText(mkSub).width;
        const mkFlip = (sx + 24 + Math.max(mkNW, mkSW)) > (gridX + gridW - 4);
        const mkAx = mkFlip ? sx - 24 : sx + 24;
        c.textAlign = mkFlip ? 'right' : 'left';
        c.fillStyle = mkCol;
        c.font = `800 ${Math.max(12, w * 0.0098)}px ${F.displayFont}`;
        c.fillText(s.name, mkAx, sy - 4);
        c.fillStyle = unlocked ? 'rgba(255,106,26,0.7)' : 'rgba(184,150,120,0.65)';
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        c.fillText(mkSub, mkAx, sy + 12);
      } else if (s.revealed) {
        const locked = topo.lockedSignal === s;
        // Marker
        c.fillStyle = locked ? GREEN : 'rgba(57,255,138,0.7)';
        c.beginPath(); c.arc(sx, sy, 5, 0, Math.PI * 2); c.fill();
        c.strokeStyle = GREEN;
        c.lineWidth = 1.5;
        const pr = 10 + Math.sin(t * 3) * 2;
        c.beginPath(); c.arc(sx, sy, pr, 0, Math.PI * 2); c.stroke();
        // Crosshair ticks
        c.beginPath();
        c.moveTo(sx - 14, sy); c.lineTo(sx - 8, sy);
        c.moveTo(sx + 8, sy); c.lineTo(sx + 14, sy);
        c.moveTo(sx, sy - 14); c.lineTo(sx, sy - 8);
        c.moveTo(sx, sy + 8); c.lineTo(sx, sy + 14);
        c.stroke();
        // Label — flips to the LEFT of the marker if it would overrun the grid's
        // right edge (self-activates only in narrow/portrait; landscape unchanged).
        const G2 = GAME_CONSTANTS;
        const mCol = (s.missionType && (G2.MISSION_COLORS as Record<string,string>)[s.missionType]) || GREEN;
        const mLbl = (s.missionType && (G2.MISSION_LABELS as Record<string,string>)[s.missionType]) || 'SORTIE';
        const subLbl = `${mLbl} · ${s.sector} · TEETH x${s.teeth ?? 1}`;
        c.font = `800 ${Math.max(11, w * 0.0092)}px ${F.displayFont}`;
        const nameW = c.measureText(s.name).width;
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        const subW = c.measureText(subLbl).width;
        const maxLblW = Math.max(nameW, subW);
        const flip = (sx + 18 + maxLblW) > (gridX + gridW - 4);
        const anchorX = flip ? sx - 18 : sx + 18;
        c.textAlign = flip ? 'right' : 'left';
        c.fillStyle = GREEN;
        c.font = `800 ${Math.max(11, w * 0.0092)}px ${F.displayFont}`;
        c.fillText(s.name, anchorX, sy - 4);
        // Mission type + Teeth sub-label, tooth icons above the marker
        c.fillStyle = `${mCol}99`;
        c.font = `600 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        c.fillText(subLbl, anchorX, sy + 12);
        this.drawTeethIcons(c, sx, sy - 22, s.teeth ?? 1, 7, mCol);
      } else {
        // Faint undiscovered blip
        const pulse = 0.25 + 0.2 * (0.5 + 0.5 * Math.sin(t * 2 + s.x * 9));
        c.fillStyle = `rgba(57,255,138,${pulse.toFixed(3)})`;
        c.beginPath(); c.arc(sx, sy, 3, 0, Math.PI * 2); c.fill();
      }
    }

    // Scanner reticle
    const rx = gridX + topo.scanX * gridW;
    const ry = gridTop + topo.scanY * gridH;
    const scanPx = gridW * 0.08; // matches engine scanRadius (0.08 of gridW)
    c.strokeStyle = topo.scanning ? GREEN : 'rgba(57,255,138,0.45)';
    c.lineWidth = topo.scanning ? 2 : 1.2;
    c.beginPath(); c.arc(rx, ry, scanPx, 0, Math.PI * 2); c.stroke();
    // Reticle cross
    c.beginPath();
    c.moveTo(rx - scanPx - 6, ry); c.lineTo(rx - scanPx + 4, ry);
    c.moveTo(rx + scanPx - 4, ry); c.lineTo(rx + scanPx + 6, ry);
    c.moveTo(rx, ry - scanPx - 6); c.lineTo(rx, ry - scanPx + 4);
    c.moveTo(rx, ry + scanPx - 4); c.lineTo(rx, ry + scanPx + 6);
    c.stroke();
    // Proximity CONTACT bracket — nearest unrevealed non-boss signal within scan radius
    {
      let near: TopoSignal | null = null;
      let nearD = Infinity;
      for (const s of topo.signals) {
        if (s.revealed || s.isBoss) continue;
        const ssx = gridX + s.x * gridW;
        const ssy = gridTop + s.y * gridH;
        const d = Math.hypot(ssx - rx, ssy - ry);
        if (d < nearD) { nearD = d; near = s; }
      }
      if (near && nearD <= scanPx * 1.15) {
        const amber = 'rgba(255,178,64,0.85)';
        const br = scanPx + 10;
        const bl = scanPx * 0.55;
        c.strokeStyle = amber;
        c.lineWidth = 2;
        // four corner brackets
        c.beginPath();
        c.moveTo(rx - br, ry - br + bl); c.lineTo(rx - br, ry - br); c.lineTo(rx - br + bl, ry - br);
        c.moveTo(rx + br - bl, ry - br); c.lineTo(rx + br, ry - br); c.lineTo(rx + br, ry - br + bl);
        c.moveTo(rx + br, ry + br - bl); c.lineTo(rx + br, ry + br); c.lineTo(rx + br - bl, ry + br);
        c.moveTo(rx - br + bl, ry + br); c.lineTo(rx - br, ry + br); c.lineTo(rx - br, ry + br - bl);
        c.stroke();
        c.fillStyle = amber;
        c.font = `800 ${Math.max(9, w * 0.0076)}px ${F.displayFont}`;
        c.textAlign = 'center';
        c.fillText('CONTACT', rx, ry - br - 6);
        c.textAlign = 'left';
      }
    }
    // Sweep + charge ring
    if (topo.scanning) {
      const sweep = (t * 3) % (Math.PI * 2);
      c.strokeStyle = 'rgba(57,255,138,0.5)';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + Math.cos(sweep) * scanPx, ry + Math.sin(sweep) * scanPx); c.stroke();
      // faint full charge-ring backdrop
      c.strokeStyle = 'rgba(57,255,138,0.18)';
      c.lineWidth = 3;
      c.beginPath(); c.arc(rx, ry, scanPx + 5, 0, Math.PI * 2); c.stroke();
      if (topo.scanCharge > 0) {
        c.strokeStyle = GREEN;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(rx, ry, scanPx + 5, -Math.PI / 2, -Math.PI / 2 + topo.scanCharge * Math.PI * 2);
        c.stroke();
        // centered charge percentage
        c.fillStyle = GREEN;
        c.font = `800 ${Math.max(10, w * 0.0084)}px ${F.displayFont}`;
        c.textAlign = 'center';
        c.fillText(`${Math.round(topo.scanCharge * 100)}%`, rx, ry + 4);
        c.textAlign = 'left';
      }
    }
    c.restore();

    // Grid border
    c.strokeStyle = 'rgba(57,255,138,0.35)';
    c.lineWidth = 1.5;
    this.roundRect(c, gridX, gridTop, gridW, gridH, 6);
    c.stroke();

    // Bottom bar
    c.fillStyle = 'rgba(6,14,10,0.85)';
    c.fillRect(0, h - barH, w, barH);
    c.strokeStyle = 'rgba(57,255,138,0.2)';
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, h - barH); c.lineTo(w, h - barH); c.stroke();

    // Locked-signal readout (left)
    c.textAlign = 'left';
    if (compact) {
      // Compact: two lines stacked in the upper part of the bar (DEPLOY is full-width below)
      const ly1 = h - barH + 26;
      const ly2 = h - barH + 48;
      if (topo.lockedSignal) {
        const isBossSignal = !!(topo.lockedSignal as any)?.isBoss;
        const mType2 = topo.lockedSignal.missionType || 'SORTIE';
        const mColor2 = ((GAME_CONSTANTS.MISSION_COLORS as Record<string,string>)[mType2]) || GREEN;
        const mLabel2 = ((GAME_CONSTANTS.MISSION_LABELS as Record<string,string>)[mType2]) || 'SORTIE';
        c.fillStyle = isBossSignal ? 'rgba(255,51,85,0.85)' : GREEN;
        c.font = `800 ${Math.max(13, w * 0.036)}px ${F.displayFont}`;
        c.fillText(isBossSignal ? `☠ ${topo.lockedSignal.name}` : `◎ ${topo.lockedSignal.name}`, pad, ly1);
        c.fillStyle = isBossSignal ? 'rgba(255,51,85,0.7)' : `${mColor2}cc`;
        c.font = `600 ${Math.max(9, w * 0.026)}px ${F.displayFont}`;
        const cTxt = isBossSignal
          ? `APEX TARGET · TEETH x${topo.lockedSignal.teeth ?? 3}`
          : `${mLabel2} · ${topo.lockedSignal.sector} · TEETH x${topo.lockedSignal.teeth ?? 1}`;
        c.fillText(cTxt, pad, ly2);
        this.drawTeethIcons(c, pad + c.measureText(cTxt).width + 8, ly2 - 5, topo.lockedSignal.teeth ?? (isBossSignal ? 3 : 1), 8, isBossSignal ? '#FF3355' : mColor2, 'left');
      } else {
        c.fillStyle = 'rgba(57,255,138,0.5)';
        c.font = `600 ${Math.max(10, w * 0.03)}px ${F.displayFont}`;
        c.fillText('NO SIGNAL LOCKED — SCAN THE GRID', pad, (ly1 + ly2) / 2);
      }
    } else if (topo.lockedSignal) {
      const isBossSignal = !!(topo.lockedSignal as any)?.isBoss;
      const mType2 = topo.lockedSignal.missionType || 'SORTIE';
      const mColor2 = ((GAME_CONSTANTS.MISSION_COLORS as Record<string,string>)[mType2]) || GREEN;
      const mLabel2 = ((GAME_CONSTANTS.MISSION_LABELS as Record<string,string>)[mType2]) || 'SORTIE';
      const mSub2 = ((GAME_CONSTANTS.MISSION_SUBTITLES as Record<string,string>)[mType2]) || '';
      c.fillStyle = isBossSignal ? 'rgba(255,51,85,0.8)' : GREEN;
      c.font = `800 ${Math.max(12, w * 0.0105)}px ${F.displayFont}`;
      c.fillText(isBossSignal ? `☠ TARGET LOCKED — ${topo.lockedSignal.name}` : `SIGNAL LOCKED — ${topo.lockedSignal.name}`, pad, h - barH / 2 - 10);
      if (!isBossSignal) {
        c.fillStyle = mColor2;
        c.font = `800 ${Math.max(11, w * 0.0095)}px ${F.displayFont}`;
        c.fillText(`${(GAME_CONSTANTS.MISSION_ICONS as Record<string,string>)[mType2] || '◎'} ${mLabel2}`, pad, h - barH / 2 + 8);
        c.fillStyle = 'rgba(57,255,138,0.5)';
        c.font = `600 ${Math.max(9, w * 0.0078)}px ${F.displayFont}`;
        const subTxt2 = `${mSub2} · SECTOR ${topo.lockedSignal.sector} · TEETH x${topo.lockedSignal.teeth ?? 1}`;
        c.fillText(subTxt2, pad, h - barH / 2 + 24);
        this.drawTeethIcons(c, pad + c.measureText(subTxt2).width + 10, h - barH / 2 + 19, topo.lockedSignal.teeth ?? 1, 9, mColor2, 'left');
      } else {
        c.fillStyle = 'rgba(255,51,85,0.7)';
        c.font = `600 ${Math.max(10, w * 0.0088)}px ${F.displayFont}`;
        const apexTxt = `APEX TARGET · TEETH x${topo.lockedSignal.teeth ?? 3}`;
        c.fillText(apexTxt, pad, h - barH / 2 + 8);
        this.drawTeethIcons(c, pad + c.measureText(apexTxt).width + 10, h - barH / 2 + 3, topo.lockedSignal.teeth ?? 3, 9, '#FF3355', 'left');
      }
    } else {
      c.fillStyle = 'rgba(57,255,138,0.5)';
      c.font = `600 ${Math.max(11, w * 0.0098)}px ${F.displayFont}`;
      c.fillText('NO SIGNAL LOCKED — SCAN THE GRID TO REVEAL A MISSION', pad, h - barH / 2 + 4);
    }

    // DEPLOY button (right) — red accent when boss signal locked
    const ready = !!topo.lockedSignal;
    const dHover = topo.hover === 0;
    const bossLocked = ready && !!(topo.lockedSignal as any)?.isBoss;
    const btnAccent = bossLocked ? '#ff3355' : GREEN;
    const btnHoverFill = bossLocked ? 'rgba(255,51,85,0.9)' : 'rgba(57,255,138,0.9)';
    const btnIdleFill = bossLocked ? 'rgba(255,51,85,0.18)' : 'rgba(57,255,138,0.16)';
    c.fillStyle = ready ? (dHover ? btnHoverFill : btnIdleFill) : 'rgba(40,40,40,0.4)';
    this.roundRect(c, dX, dY, dW, dH, 8);
    c.fill();
    c.lineWidth = 2;
    c.strokeStyle = ready ? btnAccent : 'rgba(120,120,120,0.35)';
    this.roundRect(c, dX, dY, dW, dH, 8);
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = ready ? (dHover ? '#040605' : btnAccent) : 'rgba(160,160,160,0.5)';
    c.font = `800 ${Math.max(16 * vmS, w * 0.015)}px ${F.displayFont}`;
    c.fillText(ready ? (bossLocked ? '☠ ENGAGE' : '▶ DEPLOY') : 'DEPLOY', dX + dW / 2, dY + dH / 2 + 6 * vmS);
    c.textAlign = 'left';

    this.drawBackButton(topo.hover === 99);
  }

  // ========================================================================
  // BUILD 5 — HANGAR DOOR → BEDROOM → JOURNAL cinematic flow
  // (replaces Build 4 drawCampaign with the 3-phase cinematic + journal spread)
  // ========================================================================

  /** Phase 1: Heavy metal door. Player triggers open animation. */
  drawHangarDoor(phase: 'IDLE' | 'GROANING' | 'OPENING' | 'REVEALING' | 'DONE', timer: number) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const H = HANGAR;

    // === Dark industrial background ===
    c.fillStyle = '#0a0a0a';
    c.fillRect(0, 0, w, h);
    // Gritty concrete texture (subtle noise lines)
    c.strokeStyle = 'rgba(255,255,255,0.015)';
    c.lineWidth = 1;
    for (let i = 0; i < 40; i++) {
      const y = (i * 37 + this.time * 0.3) % h;
      c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke();
    }

    // === The Door ===
    const doorW = w * 0.5;
    const doorH = h * 0.82;
    const doorX = (w - doorW) / 2;
    const doorY = h * 0.08;

    // Door open animation — splits vertically
    let leftOff = 0, rightOff = 0, doorAlpha = 1;
    if (phase === 'OPENING' || phase === 'REVEALING' || phase === 'DONE') {
      const openT = Math.min(1, (timer - H.DOOR_GROAN_DURATION) / H.DOOR_OPEN_DURATION);
      const ease = openT * openT * (3 - 2 * openT); // smoothstep
      leftOff = -ease * doorW * 0.55;
      rightOff = ease * doorW * 0.55;
    }
    if (phase === 'REVEALING' || phase === 'DONE') {
      const revT = Math.min(1, (timer - H.DOOR_GROAN_DURATION - H.DOOR_OPEN_DURATION) / H.SILENCE_BEAT);
      doorAlpha = 1 - revT * 0.4;
    }

    // Shudder during groaning
    let shudderX = 0, shudderY = 0;
    if (phase === 'GROANING') {
      shudderX = Math.sin(timer * 45) * 2 * Math.min(1, timer / 0.3);
      shudderY = Math.cos(timer * 38) * 1;
    }

    c.save();
    c.globalAlpha = doorAlpha;

    // Left door half
    const leftDX = doorX + leftOff + shudderX;
    c.fillStyle = H.DOOR_METAL;
    c.fillRect(leftDX, doorY + shudderY, doorW / 2, doorH);
    // Metal panel lines
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 2;
    for (let py = 0; py < doorH; py += doorH / 4) {
      c.beginPath(); c.moveTo(leftDX, doorY + py + shudderY); c.lineTo(leftDX + doorW / 2, doorY + py + shudderY); c.stroke();
    }
    // Rivets left half
    c.fillStyle = H.DOOR_RIVET;
    for (let ry = 0; ry < 5; ry++) {
      for (let rx = 0; rx < 3; rx++) {
        const rvx = leftDX + 12 + rx * (doorW / 6 - 8);
        const rvy = doorY + 12 + ry * (doorH / 5) + shudderY;
        c.beginPath(); c.arc(rvx, rvy, 3, 0, Math.PI * 2); c.fill();
      }
    }

    // Right door half
    const rightDX = doorX + doorW / 2 + rightOff + shudderX;
    c.fillStyle = H.DOOR_METAL;
    c.fillRect(rightDX, doorY + shudderY, doorW / 2, doorH);
    c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 2;
    for (let py = 0; py < doorH; py += doorH / 4) {
      c.beginPath(); c.moveTo(rightDX, doorY + py + shudderY); c.lineTo(rightDX + doorW / 2, doorY + py + shudderY); c.stroke();
    }
    c.fillStyle = H.DOOR_RIVET;
    for (let ry = 0; ry < 5; ry++) {
      for (let rx = 0; rx < 3; rx++) {
        const rvx = rightDX + 12 + rx * (doorW / 6 - 8);
        const rvy = doorY + 12 + ry * (doorH / 5) + shudderY;
        c.beginPath(); c.arc(rvx, rvy, 3, 0, Math.PI * 2); c.fill();
      }
    }

    // Center seam + handle
    if (phase === 'IDLE' || phase === 'GROANING') {
      const cx = doorX + doorW / 2 + shudderX;
      c.strokeStyle = H.DOOR_DARK; c.lineWidth = 3;
      c.beginPath(); c.moveTo(cx, doorY + shudderY); c.lineTo(cx, doorY + doorH + shudderY); c.stroke();

      // Handle (vertical bar, right of center)
      c.fillStyle = H.DOOR_HANDLE;
      const handleX = cx + 15;
      const handleY = doorY + doorH * 0.4 + shudderY;
      c.fillRect(handleX, handleY, 8, 60);
      c.strokeStyle = 'rgba(255,255,255,0.1)'; c.lineWidth = 1;
      c.strokeRect(handleX, handleY, 8, 60);
    }

    c.restore();

    // Door frame (always visible)
    c.strokeStyle = '#1a1a1a'; c.lineWidth = 6;
    c.strokeRect(doorX - 6, doorY - 6, doorW + 12, doorH + 12);

    // === "PULL" hint (IDLE state only) ===
    if (phase === 'IDLE') {
      const pulse = 0.5 + 0.3 * Math.sin(this.time * 2.5);
      c.save();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = 'bold 18px monospace';
      c.fillStyle = `rgba(255, 120, 40, ${pulse})`;
      c.fillText('[ CLICK / SPACE / ENTER ]', w / 2, doorY + doorH + 40);
      c.font = '13px monospace';
      c.fillStyle = `rgba(255, 120, 40, ${pulse * 0.6})`;
      c.fillText('PULL', w / 2, doorY + doorH + 60);
      c.restore();
    }

    // Warm light bleeding through gap when opening
    if (phase === 'OPENING' || phase === 'REVEALING' || phase === 'DONE') {
      const openT = Math.min(1, (timer - H.DOOR_GROAN_DURATION) / H.DOOR_OPEN_DURATION);
      const gapW = openT * doorW * 0.5;
      const gapGrad = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, gapW * 1.5);
      gapGrad.addColorStop(0, `rgba(255, 180, 80, ${0.25 * openT})`);
      gapGrad.addColorStop(0.6, `rgba(255, 140, 50, ${0.08 * openT})`);
      gapGrad.addColorStop(1, 'transparent');
      c.fillStyle = gapGrad;
      c.fillRect(w / 2 - gapW, doorY, gapW * 2, doorH);
    }
  }

  /** Phase 2: Warm bedroom. Player clicks journal or presses E. */
  drawBedroom(timer: number, journalHover: boolean) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const H = HANGAR;

    // Fade-in alpha
    const fadeAlpha = Math.min(1, timer / H.BEDROOM_FADE_IN);

    c.save();
    c.globalAlpha = fadeAlpha;

    // === Room background ===
    // Wall (upper 55%)
    c.fillStyle = H.ROOM_WALL;
    c.fillRect(0, 0, w, h * 0.55);
    // Floor (lower 45%)
    c.fillStyle = H.ROOM_FLOOR;
    c.fillRect(0, h * 0.55, w, h * 0.45);
    // Baseboard
    c.fillStyle = '#2a2018';
    c.fillRect(0, h * 0.55 - 3, w, 6);

    // Warm ambient light overlay — flickers slightly
    const flicker = 0.06 + 0.02 * Math.sin(this.time * 1.8) + 0.01 * Math.sin(this.time * 4.3);
    const warmGrad = c.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.4, Math.max(w, h) * 0.7);
    warmGrad.addColorStop(0, `rgba(255, 180, 80, ${flicker})`);
    warmGrad.addColorStop(0.5, `rgba(255, 140, 50, ${flicker * 0.4})`);
    warmGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = warmGrad;
    c.fillRect(0, 0, w, h);

    // === Bed (left side) ===
    const bedX = w * 0.08;
    const bedY = h * 0.38;
    const bedW = w * 0.28;
    const bedH = h * 0.32;
    // Bed frame
    c.fillStyle = H.BED_COLOR;
    c.fillRect(bedX, bedY, bedW, bedH);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2;
    c.strokeRect(bedX, bedY, bedW, bedH);
    // Mattress/blanket (lighter area)
    c.fillStyle = '#5a5040';
    c.fillRect(bedX + 8, bedY + 8, bedW - 16, bedH - 16);
    // Pillow
    c.fillStyle = H.BED_PILLOW;
    const pillowW = bedW * 0.35;
    c.fillRect(bedX + 12, bedY + 12, pillowW, bedH * 0.2);
    c.strokeStyle = 'rgba(0,0,0,0.15)'; c.lineWidth = 1;
    c.strokeRect(bedX + 12, bedY + 12, pillowW, bedH * 0.2);
    // Headboard
    c.fillStyle = '#3a2a1a';
    c.fillRect(bedX - 4, bedY - 12, bedW + 8, 14);

    // === Desk (right side) ===
    const deskX = w * 0.55;
    const deskY = h * 0.45;
    const deskW = w * 0.32;
    const deskH = h * 0.08;
    // Desktop surface
    c.fillStyle = H.DESK_TOP;
    c.fillRect(deskX, deskY, deskW, deskH);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2;
    c.strokeRect(deskX, deskY, deskW, deskH);
    // Desk legs
    c.fillStyle = H.DESK_COLOR;
    c.fillRect(deskX + 4, deskY + deskH, 8, h * 0.18);
    c.fillRect(deskX + deskW - 12, deskY + deskH, 8, h * 0.18);

    // === Journal on desk ===
    const journalX = deskX + 30;
    const journalY = deskY - 40;
    const jw = 80, jh = 100;

    // Hover glow
    if (journalHover) {
      c.shadowColor = 'rgba(255, 160, 40, 0.6)';
      c.shadowBlur = 18;
    }
    // Leather cover
    c.fillStyle = H.JOURNAL_LEATHER;
    c.fillRect(journalX, journalY, jw, jh);
    // Spine
    c.fillStyle = H.JOURNAL_SPINE;
    c.fillRect(journalX, journalY, 8, jh);
    // Title text on cover
    c.save();
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold 11px ${UI_THEME.diaryFont}`;
    c.fillStyle = 'rgba(255, 220, 160, 0.7)';
    c.translate(journalX + jw / 2, journalY + jh / 2);
    c.rotate(-0.05);
    c.fillText('My Bad', 0, -8);
    c.fillText('Days', 0, 8);
    c.restore();

    c.shadowColor = 'transparent'; c.shadowBlur = 0;
    c.strokeStyle = journalHover ? 'rgba(255, 180, 80, 0.8)' : 'rgba(0,0,0,0.3)';
    c.lineWidth = journalHover ? 2 : 1;
    c.strokeRect(journalX, journalY, jw, jh);

    // === Hint text ===
    if (timer > H.JOURNAL_HINT_DELAY) {
      const hintAlpha = Math.min(1, (timer - H.JOURNAL_HINT_DELAY) / 0.8);
      const pulse = 0.6 + 0.3 * Math.sin(this.time * 2.5);
      c.save();
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '14px monospace';
      c.fillStyle = `rgba(255, 180, 80, ${hintAlpha * pulse})`;
      c.fillText('Press E or click journal', journalX + jw / 2, journalY + jh + 24);
      c.restore();
    }

    // === Lamp on desk (decorative) ===
    const lampX = deskX + deskW - 50;
    const lampY = deskY - 25;
    c.fillStyle = '#555040';
    c.fillRect(lampX + 6, lampY + 10, 6, 15); // stem
    c.fillStyle = '#6a6050';
    c.beginPath(); // shade
    c.moveTo(lampX, lampY + 10);
    c.lineTo(lampX + 18, lampY + 10);
    c.lineTo(lampX + 14, lampY);
    c.lineTo(lampX + 4, lampY);
    c.closePath(); c.fill();
    // Lamp glow
    const lampGrad = c.createRadialGradient(lampX + 9, lampY + 5, 0, lampX + 9, lampY + 5, 60);
    lampGrad.addColorStop(0, 'rgba(255, 200, 100, 0.12)');
    lampGrad.addColorStop(1, 'transparent');
    c.fillStyle = lampGrad;
    c.fillRect(lampX - 50, lampY - 50, 120, 120);

    // === Escape hint (top-left) ===
    c.save();
    c.textAlign = 'left';
    c.font = '12px monospace';
    c.fillStyle = 'rgba(255,255,255,0.2)';
    c.fillText('ESC — back to menu', 16, 24);
    c.restore();

    c.restore(); // fadeAlpha
  }

  // ========================================================================
  // Journal two-page spread — replaces old drawCampaign.
  // Left page: narrative entry (scrollable). Right page: mission select.
  // Geometry must be mirrored EXACTLY in game-engine updateCampaign().
  // ========================================================================

  drawJournal(
    days: CampaignDay[], selectedDay: number, hoverIdx: number,
    pinMode: boolean, pinHover: number, pins: PinDef[],
    scrollY: number = 0
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;
    const H = HANGAR;

    // === Leather desk surface behind the book ===
    c.fillStyle = '#1a1510';
    c.fillRect(0, 0, w, h);
    // Subtle warm vignette
    const vig = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
    vig.addColorStop(0, 'rgba(80, 60, 30, 0.15)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
    c.fillStyle = vig; c.fillRect(0, 0, w, h);

    // === Book dimensions ===
    const bookPad = 30;
    const bookW = Math.min(w - bookPad * 2, 1100);
    const bookH = Math.min(h - bookPad * 2, 700);
    const bookX = (w - bookW) / 2;
    const bookY = (h - bookH) / 2;
    const spineW = 8;
    const pageW = (bookW - spineW) / 2;

    // Book shadow
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 30;
    c.shadowOffsetX = 4; c.shadowOffsetY = 6;
    c.fillStyle = H.JOURNAL_CREAM;
    c.fillRect(bookX, bookY, bookW, bookH);
    c.shadowColor = 'transparent'; c.shadowBlur = 0;
    c.shadowOffsetX = 0; c.shadowOffsetY = 0;

    // === LEFT PAGE — narrative journal entry ===
    const lpX = bookX;
    const lpY = bookY;
    c.fillStyle = H.JOURNAL_CREAM;
    c.fillRect(lpX, lpY, pageW, bookH);

    // Aged paper overlay
    const ageGrad = c.createRadialGradient(lpX + pageW * 0.3, lpY + bookH * 0.3, 0, lpX + pageW / 2, lpY + bookH / 2, pageW * 0.8);
    ageGrad.addColorStop(0, 'rgba(255, 248, 230, 0.2)');
    ageGrad.addColorStop(1, 'rgba(220, 200, 170, 0.1)');
    c.fillStyle = ageGrad;
    c.fillRect(lpX, lpY, pageW, bookH);

    // Ruled lines on left page
    const lineSpacing = 24;
    c.strokeStyle = 'rgba(120, 160, 210, 0.12)';
    c.lineWidth = 0.5;
    for (let ly = lpY + 50; ly < lpY + bookH - 20; ly += lineSpacing) {
      c.beginPath(); c.moveTo(lpX + 20, ly); c.lineTo(lpX + pageW - 15, ly); c.stroke();
    }

    // Journal entry content
    const entry = JOURNAL_ENTRIES[selectedDay] || JOURNAL_ENTRIES[0];
    const textX = lpX + 30;
    const textStartY = lpY + 45;
    const textMaxW = pageW - 55;

    // Entry header
    c.save();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = `bold 22px ${t.diaryFont}`;
    c.fillStyle = H.JOURNAL_RUST;
    c.fillText(entry.header, textX, textStartY);

    // Date
    c.font = `italic 14px ${t.diaryFont}`;
    c.fillStyle = H.JOURNAL_FADED;
    c.fillText(entry.date, textX + 4, textStartY + 22);
    c.restore();

    // Story text — word-wrap into lines, apply scroll
    c.save();
    c.beginPath();
    c.rect(lpX + 5, lpY + 65, pageW - 10, bookH - 85);
    c.clip();

    const storyLines = this.wrapTextLines(entry.story, `16px ${t.diaryFont}`, textMaxW);
    c.font = `16px ${t.diaryFont}`;
    c.fillStyle = H.JOURNAL_INK;
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const storyStartY = textStartY + 52 - scrollY;
    for (let i = 0; i < storyLines.length; i++) {
      const ly = storyStartY + i * 22;
      if (ly < lpY + 40 || ly > lpY + bookH - 10) continue;
      c.fillText(storyLines[i], textX, ly);
    }
    c.restore();

    // Scroll indicator if content overflows
    const visibleH = bookH - 120;
    const totalH = storyLines.length * 22;
    if (totalH > visibleH) {
      const scrollFrac = scrollY / Math.max(1, totalH - visibleH);
      const barH = Math.max(20, (visibleH / totalH) * (bookH - 100));
      const barY = lpY + 70 + scrollFrac * (bookH - 100 - barH);
      c.fillStyle = 'rgba(139, 115, 85, 0.3)';
      c.fillRect(lpX + pageW - 8, barY, 3, barH);
    }

    // === SPINE ===
    c.fillStyle = H.JOURNAL_SPINE;
    c.fillRect(bookX + pageW, bookY, spineW, bookH);
    // Spine stitching
    c.strokeStyle = 'rgba(255, 220, 160, 0.2)'; c.lineWidth = 1;
    for (let sy = bookY + 20; sy < bookY + bookH - 20; sy += 14) {
      c.beginPath(); c.moveTo(bookX + pageW + 2, sy); c.lineTo(bookX + pageW + spineW - 2, sy + 7); c.stroke();
    }

    // === RIGHT PAGE — mission select ===
    const rpX = bookX + pageW + spineW;
    const rpY = bookY;
    c.fillStyle = H.JOURNAL_AGED;
    c.fillRect(rpX, rpY, pageW, bookH);

    // Right page header
    const rContentX = rpX + 25;
    c.save();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    c.font = `bold 20px ${t.diaryFont}`;
    c.fillStyle = H.JOURNAL_RUST;
    c.fillText('My Bad Days', rContentX, rpY + 40);
    c.font = `14px ${t.diaryFont}`;
    c.fillStyle = H.JOURNAL_FADED;
    c.fillText('a campaign journal', rContentX + 4, rpY + 60);
    c.restore();

    // Separator line
    c.strokeStyle = 'rgba(139, 115, 85, 0.2)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(rContentX, rpY + 72); c.lineTo(rpX + pageW - 25, rpY + 72); c.stroke();

    // === Day entries on right page ===
    const headerH = rpY + 90;
    const dayEntryH = Math.min(65, (bookH - 200) / Math.max(days.length, 1));
    const dayW = pageW - 55;

    for (let i = 0; i < days.length; i++) {
      const day = days[i];
      const dy = headerH + i * dayEntryH;
      const isSelected = i === selectedDay;
      const isHovered = hoverIdx === i;
      const locked = !day.unlocked;

      c.save();
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';

      // Selection highlight
      if (isSelected) {
        c.fillStyle = 'rgba(255, 220, 140, 0.18)';
        c.fillRect(rContentX - 8, dy - 4, dayW + 16, dayEntryH - 4);
      }
      if (isHovered && !locked) {
        c.fillStyle = 'rgba(255, 220, 140, 0.12)';
        c.fillRect(rContentX - 8, dy - 4, dayW + 16, dayEntryH - 4);
      }

      // Day number + title
      const titleColor = locked ? 'rgba(139, 115, 85, 0.3)' :
        (isSelected ? H.JOURNAL_RUST :
        (isHovered ? 'rgba(160, 82, 45, 0.8)' : H.JOURNAL_INK));
      c.font = `bold 18px ${t.diaryFont}`;
      c.fillStyle = titleColor;
      const prefix = day.completed ? '✓ ' : locked ? '🔒 ' : '';
      c.fillText(`${prefix}Day ${day.dayNumber}: ${day.title}`, rContentX, dy + 16);

      // Entry subtitle
      if (!locked) {
        c.font = `14px ${t.diaryFont}`;
        c.fillStyle = isSelected ? 'rgba(44, 36, 22, 0.6)' : 'rgba(139, 115, 85, 0.5)';
        c.fillText(day.entry, rContentX + 6, dy + 34);
      } else {
        c.font = `italic 14px ${t.diaryFont}`;
        c.fillStyle = 'rgba(139, 115, 85, 0.25)';
        c.fillText('[ locked — complete previous day ]', rContentX + 6, dy + 34);
      }

      // Pinned modifiers
      if (day.pinnedIds.length > 0) {
        let pinOffX = 0;
        for (const pid of day.pinnedIds) {
          const pin = PIN_DEFS.find(p => p.id === pid);
          if (!pin) continue;
          c.font = `12px ${t.diaryFont}`;
          c.fillStyle = pin.color;
          c.fillText(`${pin.icon} ${pin.name}`, rContentX + dayW - 130 + pinOffX * 100, dy + 14);
          pinOffX++;
        }
      }

      // Dash marker
      c.strokeStyle = titleColor; c.lineWidth = locked ? 1 : 2;
      c.beginPath(); c.moveTo(rContentX - 16, dy + 14); c.lineTo(rContentX - 8, dy + 14); c.stroke();

      c.restore();
    }

    // === "Add Pin" button for selected day ===
    if (!pinMode) {
      const selDay = days[selectedDay];
      if (selDay && selDay.unlocked && selDay.pinnedIds.length < 2) {
        const pinBtnX = rContentX + dayW - 80;
        const pinBtnY = headerH + selectedDay * dayEntryH - 2;
        const pinHov = hoverIdx === 100;
        c.save();
        c.font = `13px ${t.diaryFont}`;
        c.fillStyle = pinHov ? H.JOURNAL_RUST : H.JOURNAL_FADED;
        c.textAlign = 'left';
        c.fillText('📌 + Pin', pinBtnX + 6, pinBtnY + 16);
        c.strokeStyle = pinHov ? 'rgba(160, 82, 45, 0.4)' : 'rgba(139, 115, 85, 0.2)';
        c.lineWidth = 1;
        c.strokeRect(pinBtnX, pinBtnY, 80, 24);
        c.restore();
      }

      // === Deploy + Skirmish buttons at bottom of right page ===
      const btnY = headerH + days.length * dayEntryH + 20;
      const selUnlocked = days[selectedDay]?.unlocked;

      // Deploy
      const deployX = rContentX + 10;
      c.save();
      const depHov = hoverIdx === 98;
      c.fillStyle = depHov ? 'rgba(160, 82, 45, 0.12)' : 'transparent';
      c.fillRect(deployX, btnY, 140, 42);
      c.strokeStyle = selUnlocked ? (depHov ? H.JOURNAL_RUST : 'rgba(44, 36, 22, 0.4)') : 'rgba(139, 115, 85, 0.2)';
      c.lineWidth = 2; c.strokeRect(deployX, btnY, 140, 42);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `bold 18px ${t.diaryFont}`;
      c.fillStyle = selUnlocked ? (depHov ? H.JOURNAL_RUST : H.JOURNAL_INK) : 'rgba(139, 115, 85, 0.25)';
      c.fillText('DEPLOY', deployX + 70, btnY + 21);
      c.restore();

      // Skirmish
      const skirmX = deployX + 160;
      c.save();
      const skHov = hoverIdx === 97;
      c.fillStyle = skHov ? 'rgba(44, 36, 22, 0.08)' : 'transparent';
      c.fillRect(skirmX, btnY, 160, 42);
      c.strokeStyle = skHov ? 'rgba(44, 36, 22, 0.5)' : 'rgba(139, 115, 85, 0.2)';
      c.lineWidth = 1; c.strokeRect(skirmX, btnY, 160, 42);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `16px ${t.diaryFont}`;
      c.fillStyle = skHov ? H.JOURNAL_INK : H.JOURNAL_FADED;
      c.fillText('Skirmish (endless)', skirmX + 80, btnY + 21);
      c.restore();
    }

    // === Pin tray overlay ===
    if (pinMode) {
      // Dim book
      c.fillStyle = 'rgba(26, 21, 16, 0.5)';
      c.fillRect(bookX, bookY, bookW, bookH);

      const pinTrayX = rpX + 20;
      const pinTrayY = rpY + 80;
      const pinW = Math.min(180, pageW - 40);
      const pinH = 44, pinGap = 6;

      // Tray background
      c.fillStyle = H.JOURNAL_CREAM;
      c.fillRect(pinTrayX - 10, pinTrayY - 30, pinW + 20, pins.length * (pinH + pinGap) + 80);
      c.strokeStyle = 'rgba(139, 115, 85, 0.3)'; c.lineWidth = 1;
      c.strokeRect(pinTrayX - 10, pinTrayY - 30, pinW + 20, pins.length * (pinH + pinGap) + 80);

      c.save();
      c.textAlign = 'left';
      c.font = `bold 17px ${t.diaryFont}`;
      c.fillStyle = H.JOURNAL_INK;
      c.fillText('📌 Choose a Pin', pinTrayX, pinTrayY - 10);

      for (let i = 0; i < pins.length; i++) {
        const pin = pins[i];
        const py = pinTrayY + i * (pinH + pinGap);
        const isHov = pinHover === 200 + i;

        c.fillStyle = isHov ? 'rgba(255, 220, 140, 0.2)' : 'rgba(0,0,0,0.02)';
        c.fillRect(pinTrayX, py, pinW, pinH);
        c.strokeStyle = isHov ? pin.color : 'rgba(139,115,85,0.15)';
        c.lineWidth = isHov ? 2 : 1;
        c.strokeRect(pinTrayX, py, pinW, pinH);

        c.font = `16px ${t.diaryFont}`;
        c.fillStyle = pin.color;
        c.fillText(`${pin.icon} ${pin.name}`, pinTrayX + 6, py + 18);
        c.font = `11px ${t.diaryFont}`;
        c.fillStyle = H.JOURNAL_FADED;
        c.fillText(pin.desc, pinTrayX + 6, py + 35);
      }

      // Close button
      const backY = pinTrayY + pins.length * (pinH + pinGap) + 8;
      const closeHov = pinHover === 199;
      c.font = `14px ${t.diaryFont}`;
      c.fillStyle = closeHov ? H.JOURNAL_RUST : H.JOURNAL_FADED;
      c.fillText('← back', pinTrayX + 6, backY + 18);

      c.restore();
    }

    // Book border
    c.strokeStyle = 'rgba(101, 67, 33, 0.4)'; c.lineWidth = 2;
    c.strokeRect(bookX, bookY, bookW, bookH);

    // === Back button (top-left) ===
    this.drawBackButton(hoverIdx === 99);
  }

  /** Word-wrap helper that RETURNS an array of lines (for journal story text). */
  private wrapTextLines(text: string, font: string, maxW: number): string[] {
    const c = this.ctx;
    c.font = font;
    const lines: string[] = [];
    // Split by paragraph (double newline or single newline)
    const paragraphs = text.split(/\n/);
    for (const para of paragraphs) {
      if (para.trim() === '') { lines.push(''); continue; }
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (c.measureText(test).width > maxW && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
    }
    return lines;
  }

  /** Simple word-wrap helper for codex body text. */
  private wrapText(text: string, x: number, y: number, maxW: number, lineH: number) {
    const c = this.ctx;
    const words = text.split(' ');
    let line = '';
    let cy = y;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (c.measureText(test).width > maxW && line) {
        c.fillText(line, x, cy);
        line = word;
        cy += lineH;
      } else {
        line = test;
      }
    }
    if (line) c.fillText(line, x, cy);
  }



  drawSettings(hoverIndex: number = -1, isFullscreen: boolean = false, selectedDifficulty: string = 'NORMAL', quality: QualityLevel = 'HIGH', assistAutoFire: boolean = false, keyBindings: Record<string, string> = {}, listeningAction: string | null = null) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;

    // Phase 40 — sidebar shell
    this.drawShellBackdrop(0.66);
    this.drawSidebar(hoverIndex, 'SETTINGS', selectedDifficulty);
    this.drawHudCorners();
    this.drawStatusBar();

    const sw = this.sidebarW();
    const cx = sw + (w - sw) / 2;
    this.drawShellHeading('SYSTEMS', 'CONFIGURATION');

    // === BUTTONS (must match engine updateSettings positions) ===
    const btnW = 260;
    const btnH = 48;
    const btnX = cx - btnW / 2;
    const optY = h * 0.42;

    // Fullscreen toggle button
    const fsLabel = 'FULLSCREEN';
    const isHovered = hoverIndex === 30;
    c.fillStyle = isHovered ? 'rgba(255,51,51,0.12)' : 'rgba(0,0,0,0.45)';
    c.fillRect(btnX, optY, btnW, btnH);
    c.strokeStyle = isHovered ? '#FF3333' : 'rgba(255,255,255,0.12)';
    c.lineWidth = isHovered ? 2 : 1;
    c.strokeRect(btnX, optY, btnW, btnH);
    c.fillStyle = isHovered ? '#FF3333' : '#3a3a3a';
    c.fillRect(btnX, optY, 3, btnH);
    c.textAlign = 'center';
    c.font = `bold 14px ${t.fontFamily}`;
    c.fillStyle = isHovered ? '#FF3333' : 'rgba(255,255,255,0.7)';
    c.fillText(fsLabel, cx, optY + btnH / 2 + 5);

    // Physical toggle switch (JUICE PASS) — hitbox idx 30 unchanged (engine-side).
    this.drawToggleSwitch(btnX + btnW - 30, optY + btnH / 2, isFullscreen, 'sw_fs');

    // === QUALITY SLIDER (3 segments: LOW / MEDIUM / HIGH) ===
    // Hover/hit indices 31,32,33 map to QUALITY_ORDER[0..2]. Must mirror engine.
    const qLabelY = optY + btnH + 34;
    c.textAlign = 'center';
    c.font = `bold 12px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.fillText('GRAPHICS QUALITY', cx, qLabelY);

    const segGap = 6;
    const segW = (btnW - segGap * 2) / 3;
    const segH = 42;
    const segY = qLabelY + 14;
    const activeIdx = QUALITY_ORDER.indexOf(quality);
    for (let i = 0; i < QUALITY_ORDER.length; i++) {
      const q = QUALITY_ORDER[i];
      const segX = btnX + i * (segW + segGap);
      const isActive = i === activeIdx;
      const isHov = hoverIndex === 31 + i;
      c.fillStyle = isActive ? 'rgba(255,51,51,0.22)' : (isHov ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.45)');
      c.fillRect(segX, segY, segW, segH);
      c.strokeStyle = isActive ? '#FF3333' : (isHov ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)');
      c.lineWidth = isActive ? 2 : 1;
      c.strokeRect(segX, segY, segW, segH);
      c.fillStyle = isActive ? '#FF6666' : (isHov ? '#FFFFFF' : 'rgba(255,255,255,0.6)');
      c.font = `bold 13px ${t.fontFamily}`;
      c.fillText(QUALITY_PRESETS[q].label, segX + segW / 2, segY + segH / 2 + 4);
    }

    // Active-tier description line
    c.font = `italic 11px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillText(QUALITY_PRESETS[quality].desc, cx, segY + segH + 20);

    // === AUTO-ASSIST TOGGLE (mobile combat assist — index 34, must mirror engine) ===
    const aaY = segY + segH + 40;
    const aaLabel = 'AUTO-CANNON ASSIST';
    const aaHov = hoverIndex === 34;
    c.fillStyle = aaHov ? 'rgba(255,51,51,0.12)' : 'rgba(0,0,0,0.45)';
    c.fillRect(btnX, aaY, btnW, btnH);
    c.strokeStyle = aaHov ? '#FF3333' : 'rgba(255,255,255,0.12)';
    c.lineWidth = aaHov ? 2 : 1;
    c.strokeRect(btnX, aaY, btnW, btnH);
    c.fillStyle = aaHov ? '#FF3333' : '#3a3a3a';
    c.fillRect(btnX, aaY, 3, btnH);
    c.textAlign = 'center';
    c.font = `bold 13px ${t.fontFamily}`;
    c.fillStyle = aaHov ? '#FF3333' : 'rgba(255,255,255,0.7)';
    c.fillText(aaLabel, cx, aaY + btnH / 2 + 5);
    // Physical toggle switch (JUICE PASS) — hitbox idx 34 unchanged (engine-side).
    this.drawToggleSwitch(btnX + btnW - 30, aaY + btnH / 2, assistAutoFire, 'sw_aa');
    // Helper line
    c.font = `italic 11px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillText('Tank auto-fires its main cannon at nearby foes', cx, aaY + btnH + 16);

    // === KEY BINDINGS SECTION ===
    const kbStartY = aaY + btnH + 50;
    c.textAlign = 'center';
    c.font = `bold 12px ${t.fontFamily}`;
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.fillText('KEY BINDINGS', cx, kbStartY - 8);

    const rowH2 = 36;
    const rowGap2 = 4;
    for (let i = 0; i < REMAPPABLE_ACTIONS.length; i++) {
      const act = REMAPPABLE_ACTIONS[i];
      const ry = kbStartY + i * (rowH2 + rowGap2);
      const isListening = listeningAction === act.id;
      const isHov2 = hoverIndex === 40 + i;
      const currentKey = keyBindings[act.id] ?? act.default;
      const isCustom = currentKey !== act.default;
      // Row bg
      c.fillStyle = isListening ? 'rgba(255,51,51,0.22)'
        : isHov2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.35)';
      c.fillRect(btnX, ry, btnW, rowH2);
      c.strokeStyle = isListening ? '#FF3333'
        : isHov2 ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.06)';
      c.lineWidth = isListening ? 2 : 1;
      c.strokeRect(btnX, ry, btnW, rowH2);
      // Action label (left)
      c.textAlign = 'left';
      c.font = `bold 12px ${t.fontFamily}`;
      c.fillStyle = isListening ? '#FF6666' : 'rgba(255,255,255,0.7)';
      c.fillText(act.label, btnX + 12, ry + rowH2 / 2 + 4);
      // Key badge (right)
      const badgeText = isListening ? '< PRESS KEY >' : keyDisplayLabel(currentKey);
      c.textAlign = 'right';
      c.font = isListening ? `italic 12px ${t.fontFamily}` : `bold 13px ${t.fontFamily}`;
      c.fillStyle = isListening ? '#FF3333'
        : isCustom ? '#FFD700' : 'rgba(255,255,255,0.55)';
      c.fillText(badgeText, btnX + btnW - 12, ry + rowH2 / 2 + 4);
    }

    // RESET DEFAULTS button
    const resetY2 = kbStartY + REMAPPABLE_ACTIONS.length * (rowH2 + rowGap2) + 10;
    const rstHov = hoverIndex === 51;
    c.fillStyle = rstHov ? 'rgba(255,51,51,0.12)' : 'rgba(0,0,0,0.35)';
    c.fillRect(btnX, resetY2, btnW, rowH2);
    c.strokeStyle = rstHov ? '#FF3333' : 'rgba(255,255,255,0.08)';
    c.lineWidth = rstHov ? 2 : 1;
    c.strokeRect(btnX, resetY2, btnW, rowH2);
    c.textAlign = 'center';
    c.font = `bold 12px ${t.fontFamily}`;
    c.fillStyle = rstHov ? '#FF3333' : 'rgba(255,255,255,0.5)';
    c.fillText('RESET DEFAULTS', cx, resetY2 + rowH2 / 2 + 4);

    c.textAlign = 'left';
  }

  /** Build 1 — Internal monologue text overlay. Handwritten Caveat font, bottom-center. */
  drawMonologue(text: string, alpha: number) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = UI_THEME;

    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = '500 24px "Teko", "Impact", sans-serif'; // in-battle text standard: Teko (was Caveat)
    c.fillStyle = `rgba(220, 210, 190, ${(alpha * 0.7).toFixed(3)})`;
    // Position: bottom third of screen, above HUD
    const y = h * 0.78;
    // Subtle text shadow for readability
    c.shadowColor = 'rgba(0, 0, 0, 0.6)';
    c.shadowBlur = 6;
    c.shadowOffsetX = 1;
    c.shadowOffsetY = 1;
    c.fillText(text, w / 2, y);
    c.shadowBlur = 0;
    c.shadowColor = 'transparent';
    c.restore();
  }

  // MISSION BLOCKOUT (Slice 2) — persistent objective note, pinned like a scrawl
  // in the top-left margin of Bailey's notebook. Quiet; it frames the whole run.
  drawMissionObjective(objective: string) {
    const c = this.ctx;
    const t = UI_THEME;
    c.save();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const x = 26;
    const y = 34;
    // faint pin dot
    c.fillStyle = 'rgba(200, 60, 30, 0.55)';
    c.beginPath();
    c.arc(x - 8, y - 6, 2.5, 0, Math.PI * 2);
    c.fill();
    c.font = '600 22px "Teko", "Impact", sans-serif'; // in-battle text standard: Teko (was Caveat)
    c.fillStyle = 'rgba(216, 206, 188, 0.7)';
    c.shadowColor = 'rgba(0,0,0,0.55)';
    c.shadowBlur = 4;
    c.shadowOffsetX = 1;
    c.shadowOffsetY = 1;
    c.fillText(objective, x, y);
    // scratched underline
    c.shadowBlur = 0;
    c.shadowOffsetX = 0;
    c.shadowOffsetY = 0;
    const uw = c.measureText(objective).width;
    c.strokeStyle = 'rgba(200, 60, 30, 0.35)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x, y + 5);
    c.lineTo(x + uw, y + 7);
    c.stroke();
    c.restore();
  }

  // MISSION BLOCKOUT (Slice 2) — transient intel callout. A torn notebook card
  // slides in top-center to reframe the moment (narrative whiplash). `frac` runs
  // 1 -> 0 over the callout's life; we fade in fast, hold, then fade out.
  drawMissionIntel(title: string, line: string, tone: 'CALM' | 'DREAD' | 'RAGE', frac: number) {
    const c = this.ctx;
    const t = UI_THEME;
    const w = this.canvas.width;

    // Envelope: 0..1 opacity. Fade in over first 12% of life, out over last 22%.
    const inA = Math.min(1, (1 - frac) / 0.12);
    const outA = Math.min(1, frac / 0.22);
    const a = Math.max(0, Math.min(inA, outA));
    if (a <= 0.01) return;

    const accent =
      tone === 'RAGE' ? '224, 100, 42' :
      tone === 'DREAD' ? '143, 168, 192' :
      '200, 190, 170';

    const cx = w / 2;
    const cardW = 460;
    const cardH = 76;
    const top = 84 + (1 - a) * -10;   // slight settle-down as it fades in
    const left = cx - cardW / 2;

    c.save();
    c.globalAlpha = a;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';

    // Torn paper card — dark distressed stock with a soft drop shadow
    c.shadowColor = 'rgba(0,0,0,0.5)';
    c.shadowBlur = 18;
    c.shadowOffsetY = 6;
    c.fillStyle = 'rgba(20, 17, 15, 0.9)';
    this.roundRect(c, left, top, cardW, cardH, 6);
    c.fill();
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;

    // accent spine on the left edge
    c.fillStyle = `rgba(${accent}, 0.85)`;
    c.fillRect(left, top + 8, 4, cardH - 16);

    // faint torn top edge ticks
    c.strokeStyle = `rgba(${accent}, 0.18)`;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(left + 14, top + 0.5);
    c.lineTo(left + cardW - 14, top + 0.5);
    c.stroke();

    // Title — small, spaced, uppercase intel tag
    c.font = `bold 12px ${t.fontFamily}`;
    (c as any).letterSpacing = '3px';
    c.fillStyle = `rgba(${accent}, 0.95)`;
    c.fillText(title, cx, top + 26);
    (c as any).letterSpacing = '0px';

    // Body — in-battle text standard: Teko (was Caveat handwriting)
    c.font = '500 24px "Teko", "Impact", sans-serif';
    c.fillStyle = 'rgba(222, 213, 196, 0.92)';
    c.shadowColor = 'rgba(0,0,0,0.5)';
    c.shadowBlur = 4;
    c.shadowOffsetY = 1;
    c.fillText(line, cx, top + 54);
    c.shadowBlur = 0;
    c.shadowOffsetY = 0;

    c.restore();
  }

  /** QoL — big 3-2-1 over the frozen frame after RESUME. frac = fractional part left in this second. */
  drawResumeCountdown(n: number, frac: number) {
    const c = this.ctx;
    const w = this.canvas.width, h = this.canvas.height;
    const base = Math.min(w, h);
    c.save();
    c.fillStyle = 'rgba(8, 4, 6, 0.35)';
    c.fillRect(0, 0, w, h);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const scale = 1 + 0.25 * Math.max(0, frac);
    c.font = `700 ${Math.round(base * 0.22 * scale)}px ${UI_THEME.titleFont}`;
    c.globalAlpha = 0.35 + 0.65 * Math.max(0, Math.min(1, frac + 0.2));
    c.fillStyle = '#FF3B3B';
    c.shadowColor = '#FF3B3B';
    c.shadowBlur = 24;
    c.fillText(String(n), w / 2, h / 2);
    c.restore();
  }

  drawPauseOverlay(
    hoverX: number = -1, hoverY: number = -1,
    lay?: {
      k: number;
      resume: { x: number; y: number; w: number; h: number };
      quit: { x: number; y: number; w: number; h: number };
      toggles: { id: string; label: string; x: number; y: number; w: number; h: number }[];
      hintY: number;
      confirm: boolean;
    },
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    // O20 — cache UI_THEME locally
    const t = UI_THEME;
    const k = lay?.k ?? 1;

    // Dim the frozen frame
    c.fillStyle = 'rgba(8, 4, 6, 0.72)';
    c.fillRect(0, 0, w, h);

    c.textAlign = 'center';
    c.font = `bold ${Math.round(56 * k)}px ${t.titleFont}`;
    (c as any).letterSpacing = '6px';
    c.fillStyle = '#DC2626';
    c.shadowColor = '#DC2626';
    c.shadowBlur = 20 + (0.5 + Math.sin(this.time * 2.4) * 0.5) * 16;  // slow ominous throb
    c.fillText(lay?.confirm ? 'EXIT RUN?' : 'PAUSED', w / 2, h / 2 - 30 * k);
    c.shadowBlur = 0;
    (c as any).letterSpacing = '0px';

    // On-screen buttons so a run can be resumed / abandoned by tap on mobile
    // (no keyboard). Geometry MUST match GameEngine.pauseButtonRects().
    const bw = 300, bh = 64, gap = 28;
    const by = h / 2 + 30;
    const resume = lay?.resume ?? { x: w / 2 - bw - gap / 2, y: by, w: bw, h: bh };
    const quit = lay?.quit ?? { x: w / 2 + gap / 2, y: by, w: bw, h: bh };
    const drawBtn = (
      r: { x: number; y: number; w: number; h: number },
      label: string,
      hovered: boolean,
      accent: string,
      fontPx: number = 26,
    ) => {
      c.fillStyle = hovered ? 'rgba(28,16,18,0.96)' : 'rgba(18,10,12,0.9)';
      c.fillRect(r.x, r.y, r.w, r.h);
      c.lineWidth = 2;
      c.strokeStyle = hovered ? accent : 'rgba(255,255,255,0.28)';
      if (hovered) { c.save(); c.shadowColor = accent; c.shadowBlur = 14; c.strokeRect(r.x, r.y, r.w, r.h); c.restore(); }
      c.strokeRect(r.x, r.y, r.w, r.h);
      c.textAlign = 'center';
      c.font = `600 ${Math.round(fontPx * k)}px ${t.titleFont}`;
      (c as any).letterSpacing = '3px';
      c.fillStyle = hovered ? '#FFFFFF' : 'rgba(255,255,255,0.82)';
      c.textBaseline = 'middle';
      c.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 2 * k);
      c.textBaseline = 'alphabetic';
      (c as any).letterSpacing = '0px';
    };
    const mx = hoverX;
    const my = hoverY;
    const inR = (r: { x: number; y: number; w: number; h: number }) =>
      mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
    if (lay?.confirm) {
      drawBtn(resume, 'CANCEL', inR(resume), '#39FF8A');
      drawBtn(quit, 'EXIT TO TITLE', inR(quit), '#DC2626');
      c.font = `${Math.round(20 * k)}px ${t.titleFont}`;
      c.fillStyle = 'rgba(255,255,255,0.7)';
      c.textAlign = 'center';
      c.fillText('This run ends here. Your profile is saved.', w / 2, resume.y + resume.h + 40 * k);
      return;
    }
    drawBtn(resume, 'RESUME', inR(resume), '#39FF8A');
    drawBtn(quit, 'EXIT', inR(quit), '#DC2626');
    for (const tg of lay?.toggles ?? []) drawBtn(tg, tg.label, inR(tg), '#FF3B3B', 19);

    c.font = `${Math.round(16 * k)}px ${t.titleFont}`;
    c.fillStyle = 'rgba(255,255,255,0.38)';
    c.textAlign = 'center';
    c.fillText('[P] or [ESC] to resume  ·  Power comes from risk. Survival comes from aggression.', w / 2, lay?.hintY ?? by + bh + 34);
  }

  drawGameOver(
    victory: boolean,
    bossVictory: boolean,
    actionHint: string,
    revealT: number = 999,
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const title = victory ? (bossVictory ? 'BOSS DEFEATED' : 'VICTORY') : 'DEFEAT';
    const alpha = Math.max(0, Math.min(1, revealT / 0.32));
    const fit = Math.min(1, w / 460, h / 300);

    c.fillStyle = victory ? 'rgba(0, 6, 2, 0.88)' : 'rgba(0, 0, 0, 0.85)';
    c.fillRect(0, 0, w, h);
    if (fit < 1) {
      c.save();
      c.translate(w / 2, h / 2);
      c.scale(fit, fit);
      c.translate(-w / 2, -h / 2);
    }

    c.save();
    c.globalAlpha *= alpha;
    c.textAlign = 'center';
    c.font = `bold 40px ${UI_THEME.titleFont}`;
    c.fillStyle = victory ? '#FFD700' : '#DC2626';
    c.shadowColor = c.fillStyle;
    c.shadowBlur = 18;
    c.fillText(title, w / 2, h / 2 - 24);
    c.restore();

    const pulse = 0.7 + Math.sin(this.time * 3) * 0.3;
    c.font = `bold 16px ${UI_THEME.fontFamily}`;
    c.textAlign = 'center';
    c.fillStyle = `rgba(255,255,255,${pulse})`;
    c.fillText(actionHint, w / 2, h / 2 + 42);
    if (fit < 1) c.restore();
  }

  private hexToRgb(hex: string): string {
    // PERF SWEEP — memoised: the palette is tiny (rig accents, enemy tints, wall colours)
    // but this ran hundreds of times a frame; a Map hit beats 3× parseInt + template alloc.
    const hit = this._rgbCache.get(hex);
    if (hit !== undefined) return hit;
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    const out = `${r}, ${g}, ${b}`;
    if (this._rgbCache.size < 512) this._rgbCache.set(hex, out);
    return out;
  }


  // ========================
  // PHASE 22 — SELECTIVE BLOOM
  // ========================

  /** Begin the glow accumulation pass. Call before drawing glow elements. */
  beginGlowPass() {
    if (!this.bloomOn) return;
    // Ensure glow canvas matches current main canvas size (resizeGlowCanvas early-outs when already matched)
    this.resizeGlowCanvas();
    const gc = this.glowCtx;
    gc.clearRect(0, 0, this.glowW, this.glowH);
  }

  /** Map a world coordinate to the glow canvas (half-res, same camera transform). */
  private worldToGlow(wx: number, wy: number): [number, number] {
    const s = this.bloomScale;
    const z = this.zoom;
    this._gv[0] = ((wx - this.cameraX) * z + this.canvas.width / 2 + this.shakeOffsetX) * s;
    this._gv[1] = ((wy - this.cameraY) * z + this.canvas.height / 2 + this.shakeOffsetY) * s;
    return this._gv;
  }

  /** Draw a soft, scaled-up version of a bright particle to the glow buffer. */
  drawGlowParticle(p: Particle) {
    if (!this.bloomOn) return;
    const lifeRatio = Math.max(0, p.life / p.maxLife);
    const alpha = lifeRatio * p.alpha;
    if (alpha < GAME_CONSTANTS.BLOOM_PARTICLE_MIN_ALPHA) return;
    const gc = this.glowCtx;
    const [gx, gy] = this.worldToGlow(p.x, p.y);
    const scale = this.bloomScale * GAME_CONSTANTS.BLOOM_PARTICLE_SCALE;
    const pSize = p.size * lifeRatio * scale;
    gc.globalAlpha = alpha * 0.7;
    gc.fillStyle = p.color;
    gc.beginPath();
    gc.arc(gx, gy, pSize, 0, Math.PI * 2);
    gc.fill();
    gc.globalAlpha = 1;
  }

  /** Draw a point-source glow (muzzle flash, barrel tip, scrap pickup, etc.) */
  drawGlowPoint(wx: number, wy: number, color: string, radius: number, alpha: number = 0.8) {
    if (!this.bloomOn) return;
    const gc = this.glowCtx;
    const [gx, gy] = this.worldToGlow(wx, wy);
    const sr = radius * this.bloomScale * 1.5;
    gc.globalAlpha = alpha;
    gc.fillStyle = color;
    gc.beginPath();
    gc.arc(gx, gy, sr, 0, Math.PI * 2);
    gc.fill();
    gc.globalAlpha = 1;
  }

  /** Draw wall glow emission to the glow buffer (explosive/glass glow edges). */
  drawGlowWall(wall: DestructibleWall) {
    if (!this.bloomOn) return;
    const vis = WALL_VISUALS[wall.material] || WALL_VISUALS.CONCRETE;
    if (vis.glowRadius <= 0) return; // Only explosive/energy walls glow
    const gc = this.glowCtx;
    const s = this.bloomScale;
    const [gx, gy] = this.worldToGlow(wall.x, wall.y);
    const gw = wall.width * s;
    const gh = wall.height * s;
    gc.globalAlpha = 0.5;
    gc.fillStyle = vis.glowColor;
    gc.fillRect(gx - 2 * s, gy - 2 * s, gw + 4 * s, gh + 4 * s);
    gc.globalAlpha = 1;
  }

  /** Composite the glow buffer onto the main canvas with additive blending. */
  compositeGlow() {
    if (!this.bloomOn) return;
    const c = this.ctx;
    // PERF SWEEP — single-pass bloom: the old path blurred the glow buffer onto ITSELF
    // (a full extra buffer read+write every frame) and then upscaled it. Now the blur
    // filter is applied during the one upscale composite. Blur radius is expressed at
    // glow-buffer resolution, so scale it up to main-canvas pixels to keep the same look.
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = GAME_CONSTANTS.BLOOM_INTENSITY;
    c.filter = `blur(${(GAME_CONSTANTS.BLOOM_BLUR_RADIUS / Math.max(0.1, this.bloomScale)).toFixed(1)}px)`;
    // Draw the low-res glow canvas scaled up to full resolution
    c.drawImage(this.glowCanvas, 0, 0, this.canvas.width, this.canvas.height);
    c.filter = 'none';
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.restore();
  }

  // ========================
  // FORGE (Pre-Battle Staging)
  // ========================

  // ============================================================================
  // WORKSHOP (Forge) — blueprint / green-neon wireframe recreation.
  // Geometry comes from computeForgeLayout() so the hit-tests in
  // GameEngine.updateForge() line up 1:1 with what is drawn here.
  // ============================================================================
  // ============================================================
  // THE BRAND — in-game HUD pact chips + death screen pact ledger
  // Shows which SPOILS pacts the operator has claimed this run.
  // During PLAYING: compact chips pinned below the HP bar.
  // On GAME_OVER: pact ledger + dynamic epitaph title.
  // ============================================================

  /** In-game HUD: compact branded chips below HP bar, one per claimed pact. */
  drawPactBrand(boons: RunBoons) {
    if (boons.takenPacts.length === 0) return;
    const c = this.ctx;
    const t = UI_THEME;
    const pacts = boons.takenPacts;
    const chipH = 16;
    const chipGap = 3;
    const chipW = 120;
    const baseX = 20;
    let baseY = 56; // below HP bar (which ends at ~34) + some breathing room
    c.save();
    c.textAlign = 'left';
    for (let i = 0; i < pacts.length; i++) {
      const y = baseY + i * (chipH + chipGap);
      const accent = pactAccent(pacts[i]);
      // Dark chip background
      c.fillStyle = 'rgba(4,6,5,0.72)';
      this.roundRect(c, baseX, y, chipW, chipH, 3);
      c.fill();
      // Accent left stripe
      c.fillStyle = accent;
      this.roundRect(c, baseX, y, 4, chipH, 2);
      c.fill();
      // Pact name
      c.font = `700 9px ${t.fontFamily}`;
      c.fillStyle = accent;
      c.fillText(pacts[i], baseX + 10, y + 11);
    }
    c.restore();
  }

  /** Game-over pact ledger: shows sealed pacts as accent chips + dynamic epitaph. */
  drawPactLedger(boons: RunBoons, baseY: number): number {
    if (boons.takenPacts.length === 0) return baseY;
    const c = this.ctx;
    const t = UI_THEME;
    const w = this.canvas.width;
    const pacts = boons.takenPacts;

    // Epitaph title — a dynamic name for this run based on pact profile
    const epitaph = this.computeEpitaph(boons);
    const ey = baseY + 10;
    c.save();
    c.textAlign = 'center';
    c.font = `800 14px ${t.fontFamily}`;
    (c as any).letterSpacing = '3px';
    const pulse = 0.6 + Math.sin(this.time * 3.5) * 0.4;
    c.fillStyle = `rgba(255,183,3,${0.68 + pulse * 0.32})`;
    c.shadowColor = '#FFB703';
    c.shadowBlur = 10;
    c.fillText(`✦ ${epitaph} ✦`, w / 2, ey);
    c.shadowBlur = 0;
    (c as any).letterSpacing = '0px';

    // Pact chips — horizontal row, centered
    const chipH = 20;
    const chipW = 110;
    const chipGap = 6;
    const totalW = pacts.length * chipW + (pacts.length - 1) * chipGap;
    let cx = w / 2 - totalW / 2;
    const cy = ey + 18;
    c.textAlign = 'left';
    for (let i = 0; i < pacts.length; i++) {
      const accent = pactAccent(pacts[i]);
      // Chip background
      c.fillStyle = 'rgba(4,6,5,0.80)';
      this.roundRect(c, cx, cy, chipW, chipH, 4);
      c.fill();
      // Accent frame
      c.strokeStyle = accent;
      c.lineWidth = 1.5;
      this.roundRect(c, cx, cy, chipW, chipH, 4);
      c.stroke();
      // Name
      c.font = `700 9px ${t.fontFamily}`;
      c.fillStyle = accent;
      c.fillText(pacts[i], cx + 8, cy + 13);
      cx += chipW + chipGap;
    }
    c.restore();
    return cy + chipH + 26;
  }

  /** Dynamic epitaph: a run title based on which pacts were claimed. */
  private computeEpitaph(boons: RunBoons): string {
    const ids = new Set<string>();
    for (const name of boons.takenPacts) {
      const p = SPOILS_POOL.find(s => s.name === name);
      if (p) ids.add(p.id);
    }
    const n = ids.size;
    if (n === 0) return 'THE PURIST';
    // Damage-heavy: took at least one pure-damage pact
    const hasFeral = ids.has('FERAL_EDGE');
    const hasGlutton = ids.has('GLUTTONS_GAMBIT');
    const hasIron = ids.has('IRONHIDE');
    const hasWar = ids.has('WARFOUNDRY');
    const hasGut = ids.has('BOTTOMLESS');
    const hasSiege = ids.has('SIEGE_RATIONS');
    if (n >= 5) return 'THE BRANDED';
    if (hasFeral && hasGlutton) return 'THE GLUTTON';
    if (hasIron && hasWar) return 'THE FORTRESS';
    if (hasGut && hasFeral) return 'THE FERAL MEND';
    if (hasSiege && hasGlutton) return 'THE HOARDER';
    if (hasGut && hasGlutton) return 'THE STARVING WOLF';
    if (hasIron && hasGut) return 'THE IRON GUT';
    if (hasGlutton) return 'THE GAMBLER';
    if (hasFeral) return 'THE EDGE WALKER';
    if (hasIron) return 'THE PLATED';
    if (hasWar) return 'THE WAR-BUILT';
    if (hasGut) return 'THE HUNGERING';
    if (hasSiege) return 'THE QUARTERMASTER';
    if (n >= 3) return 'THE PACT-SWORN';
    return 'THE MARKED';
  }

  // ============================================================
  // THE SPOILS — between-wave risk/reward draft screen
  // Geometry comes from computeSpoilsLayout (the SAME function the engine
  // hit-tests against), so painted cards and tap zones can never drift.
  // ============================================================
  drawSpoils(offer: Pact[], hover: number, boons: RunBoons, timer: number) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = this.time;
    const B = BLUEPRINT_THEME;
    const n = offer.length;
    const L = computeSpoilsLayout(w, h, n);
    const s = Math.min(w, h);

    // ---- Backdrop: cold plate + blueprint grid + heavy vignette ----
    c.fillStyle = B.plate;
    c.fillRect(0, 0, w, h);
    this.drawBlueprintGrid(0, 0, w, h, t);
    const vg = c.createRadialGradient(w / 2, h * 0.42, s * 0.08, w / 2, h * 0.5, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.8)');
    c.fillStyle = vg;
    c.fillRect(0, 0, w, h);

    // ---- Title + subtitle ----
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    const pulse = 0.55 + 0.45 * Math.sin(t * 3);
    c.font = `700 ${L.titlePx}px ${B.displayFont}`;
    c.fillStyle = B.amber;
    c.shadowColor = B.amberGlow;
    c.shadowBlur = 24 * pulse + 8;
    this.drawSpacedText(c, 'THE SPOILS', L.titleX, L.titleY, L.titlePx * 0.16, 'center');
    c.shadowBlur = 0;
    c.font = `600 ${L.subPx}px ${B.monoFont}`;
    c.fillStyle = B.textSecondary;
    this.drawSpacedText(c, 'CLAIM ONE PACT — POWER FOR A PRICE', L.subX, L.subY, L.subPx * 0.12, 'center');

    // ---- Active pacts already claimed this run (small ledger, top-left) ----
    if (boons.takenPacts.length > 0) {
      c.textAlign = 'left';
      c.font = `600 ${Math.max(10, s * 0.016)}px ${B.monoFont}`;
      c.fillStyle = B.textDim;
      const ledger = 'SEALED: ' + boons.takenPacts.join('  ·  ');
      c.fillText(ledger, Math.max(14, w * 0.02), Math.max(22, h * 0.03));
    }

    // ---- Cards ----
    for (let i = 0; i < n; i++) {
      this.drawSpoilsCard(c, L.cards[i], offer[i], hover === i, i, L, t);
    }

    // ---- Skip / decline affordance ----
    const sk = L.skip;
    const skHot = hover === 90;
    c.fillStyle = skHot ? 'rgba(30,14,14,0.9)' : 'rgba(10,14,12,0.7)';
    this.roundRect(c, sk.x, sk.y, sk.w, sk.h, 8);
    c.fill();
    c.lineWidth = 1.5;
    c.strokeStyle = skHot ? B.danger : B.panelStroke;
    this.roundRect(c, sk.x, sk.y, sk.w, sk.h, 8);
    c.stroke();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `700 ${L.skipPx}px ${B.monoFont}`;
    c.fillStyle = skHot ? B.danger : B.textSecondary;
    c.fillText('DECLINE — TAKE NOTHING  [ESC]', sk.x + sk.w / 2, sk.y + sk.h / 2);
    c.textBaseline = 'alphabetic';
  }

  /** One pact card: accent frame, name, boon(green), risk(red), flavor. */
  private drawSpoilsCard(
    c: CanvasRenderingContext2D, r: Rect, pact: Pact, hovered: boolean,
    index: number, L: ReturnType<typeof computeSpoilsLayout>, t: number
  ) {
    const B = BLUEPRINT_THEME;
    if (!pact) return;
    const pad = Math.max(12, r.w * 0.06);

    // Panel fill + accent frame (brighter + lifted glow on hover).
    c.save();
    if (hovered) {
      c.shadowColor = pact.accent;
      c.shadowBlur = 26;
    }
    c.fillStyle = hovered ? 'rgba(14,22,18,0.94)' : 'rgba(7,12,10,0.82)';
    this.roundRect(c, r.x, r.y, r.w, r.h, 12);
    c.fill();
    c.shadowBlur = 0;
    c.lineWidth = hovered ? 2.5 : 1.5;
    c.strokeStyle = pact.accent;
    c.globalAlpha = hovered ? 1 : 0.6;
    this.roundRect(c, r.x, r.y, r.w, r.h, 12);
    c.stroke();
    c.globalAlpha = 1;
    c.restore();

    // Accent header bar.
    const barH = Math.max(4, r.h * 0.018);
    c.fillStyle = pact.accent;
    c.globalAlpha = hovered ? 1 : 0.8;
    this.roundRect(c, r.x, r.y, r.w, barH, 3);
    c.fill();
    c.globalAlpha = 1;

    const cx = r.x + pad;
    const cw = r.w - pad * 2;
    let y = r.y + Math.max(20, r.h * 0.12);

    // Pick-key chip [1]/[2]/[3].
    c.textAlign = 'right';
    c.textBaseline = 'alphabetic';
    c.font = `700 ${Math.max(12, L.cardBodyPx * 0.95)}px ${B.monoFont}`;
    c.fillStyle = hovered ? pact.accent : B.textDim;
    c.fillText(`[${index + 1}]`, r.x + r.w - pad, y);

    // Name (accent), shrink-to-fit so it never clips the key chip.
    c.textAlign = 'left';
    let nameF = L.cardNamePx;
    const nameMaxW = cw - L.cardBodyPx * 2.4;
    c.font = `700 ${nameF}px ${B.displayFont}`;
    while (c.measureText(pact.name).width > nameMaxW && nameF > 11) {
      nameF -= 1;
      c.font = `700 ${nameF}px ${B.displayFont}`;
    }
    c.fillStyle = pact.accent;
    c.fillText(pact.name, cx, y);

    // Divider.
    y += Math.max(12, r.h * 0.05);
    c.strokeStyle = 'rgba(255,255,255,0.08)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(cx, y);
    c.lineTo(cx + cw, y);
    c.stroke();

    // Boon (green, with +).
    y += Math.max(20, r.h * 0.09);
    const bodyF = L.cardBodyPx;
    c.font = `700 ${bodyF}px ${B.monoFont}`;
    c.fillStyle = B.greenHex;
    this.wrapSpoilsText(c, '▲ ' + pact.boon, cx, y, cw, bodyF * 1.25);

    // Risk (danger red).
    y += Math.max(26, r.h * 0.13);
    c.fillStyle = B.danger;
    this.wrapSpoilsText(c, '▼ ' + pact.risk, cx, y, cw, bodyF * 1.25);

    // Flavor (dim italic-ish), anchored near the bottom.
    c.font = `500 ${Math.max(10, bodyF * 0.82)}px ${B.monoFont}`;
    c.fillStyle = B.textDim;
    this.wrapSpoilsText(c, pact.flavor, cx, r.y + r.h - Math.max(14, r.h * 0.08), cw, bodyF * 1.05);
  }

  /** Minimal word-wrap for pact card copy. Returns the next y after drawing. */
  private wrapSpoilsText(
    c: CanvasRenderingContext2D, text: string, x: number, y: number,
    maxW: number, lineH: number
  ): number {
    const words = text.split(' ');
    let line = '';
    let yy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line ? line + ' ' + words[i] : words[i];
      if (c.measureText(test).width > maxW && line) {
        c.fillText(line, x, yy);
        line = words[i];
        yy += lineH;
      } else {
        line = test;
      }
    }
    if (line) { c.fillText(line, x, yy); yy += lineH; }
    return yy;
  }

  drawForge(forge: ForgeState, profile: PlayerProfile, difficulty: DifficultyLevel) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = this.time;
    const B = BLUEPRINT_THEME;
    const s = Math.min(w, h);
    const shell = computeWizardShell(w, h);
    const content = shell.content;
    const portrait = shell.portrait;

    // ---- Backdrop: cold plate + blueprint grid + vignette ----
    c.fillStyle = B.plate;
    c.fillRect(0, 0, w, h);
    this.drawBlueprintGrid(0, 0, w, h, t);
    const vg = c.createRadialGradient(w / 2, h * 0.42, s * 0.1, w / 2, h * 0.5, Math.max(w, h) * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.72)');
    c.fillStyle = vg;
    c.fillRect(0, 0, w, h);

    // ============================ TOP BAR =================================
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
    const titleY = portrait ? shell.topH * 0.24 : shell.topH * 0.30;
    if (portrait) {
      const tf = Math.max(18, w * 0.055);
      c.font = `700 ${tf}px ${B.displayFont}`;
      c.fillStyle = B.greenHex;
      c.shadowColor = B.greenGlow; c.shadowBlur = 14;
      this.drawSpacedText(c, 'WORKSHOP', shell.pad + 2, titleY, tf * 0.1, 'left');
      c.shadowBlur = 0;
      const rf = Math.max(10, w * 0.03);
    } else {
      const topFont = Math.max(20, s * 0.034);
      c.font = `700 ${topFont}px ${B.displayFont}`;
      c.fillStyle = B.greenHex;
      c.shadowColor = B.greenGlow; c.shadowBlur = 18;
      this.drawSpacedText(c, 'WORKSHOP', shell.pad + 2, titleY, topFont * 0.14, 'left');
      c.shadowBlur = 0;
      c.font = `500 ${Math.max(10, s * 0.013)}px ${B.monoFont}`;
      c.fillStyle = B.textSecondary;
      c.fillText('CHASSIS BUILD WIZARD  //  ← → NAVIGATE STEPS  //  NO BARK. ALL BITE.', shell.pad + 2, titleY + topFont * 0.6);
    }

    // ---- Step pills (5-step wizard nav) ----
    this.drawWizardStepBar(c, shell, forge, t);

    // ---- Per-step body ----
    switch (forge.wizardStep) {
      case 0: this.drawWizardRig(c, content, portrait, profile, forge, t); break;
      case 1: this.drawWizardWeapons(c, content, portrait, profile, forge, t); break;
      case 2: this.drawWizardArsenal(c, content, portrait, profile, forge, t); break;
      case 3: this.drawWizardSigil(c, content, portrait, profile, forge, t); break;
      case 4: this.drawWizardDeploy(c, content, portrait, profile, forge, t); break;
      default: this.drawWizardRig(c, content, portrait, profile, forge, t); break;
    }

    // ============================ BOTTOM BAR ===============================
    this.blueprintRule(c, shell.pad, h - shell.bottomH + 1, w - shell.pad, h - shell.bottomH + 1);
    const last = forge.wizardStep === WIZARD_STEPS.length - 1;
    const prevLabel = forge.wizardStep === 0 ? '✕ EXIT' : '← BACK';
    const nextLabel = last ? '⚔ DEPLOY' : 'NEXT →';
    this.drawBlueprintButton(c, shell.prevBtn, prevLabel, false, forge.hoverIndex === 51, t);
    this.drawBlueprintButton(c, shell.nextBtn, nextLabel, last, forge.hoverIndex === 50, t);

    c.shadowBlur = 0;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
  }

  /** Step pill bar for the 5-step build wizard. */
  private drawWizardStepBar(c: CanvasRenderingContext2D, shell: ReturnType<typeof computeWizardShell>, forge: ForgeState, t: number) {
    const B = BLUEPRINT_THEME;
    for (let i = 0; i < shell.stepTabs.length; i++) {
      const r = shell.stepTabs[i];
      const active = forge.wizardStep === i;
      const done = i < forge.wizardStep;
      const hovered = forge.hoverIndex === 700 + i;
      c.save();
      c.fillStyle = active ? 'rgba(255,183,3,0.16)' : hovered ? 'rgba(57,255,138,0.09)' : 'rgba(4,8,6,0.6)';
      this.roundRect(c, r.x, r.y, r.w, r.h, 6); c.fill();
      c.lineWidth = active ? 2 : 1;
      c.strokeStyle = active ? B.amber : done ? 'rgba(57,255,138,0.55)' : hovered ? 'rgba(57,255,138,0.5)' : 'rgba(57,255,138,0.22)';
      // Active step pulses amber; hovered inactive steps get a faint green cue.
      if (active) { c.shadowColor = B.amberGlow; c.shadowBlur = 9 + (0.5 + Math.sin(t * 3.5) * 0.5) * 9; }
      else if (hovered) { c.shadowColor = 'rgba(57,255,138,0.55)'; c.shadowBlur = 7; }
      this.roundRect(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6); c.stroke();
      c.shadowBlur = 0;
      const numSz = Math.max(9, r.h * 0.30);
      c.textAlign = 'left'; c.textBaseline = 'middle';
      c.font = `700 ${numSz}px ${B.monoFont}`;
      c.fillStyle = active ? B.amber : done ? B.greenHex : B.textDim;
      const numX = r.x + Math.max(8, r.w * 0.06);
      c.fillText(`0${i + 1}`, numX, r.y + r.h * 0.5);
      const labelSz = Math.max(10, r.h * 0.34);
      c.font = `700 ${labelSz}px ${B.displayFont}`;
      c.fillStyle = active ? '#FFFFFF' : done ? 'rgba(230,255,240,0.85)' : hovered ? 'rgba(230,255,240,0.9)' : B.textSecondary;
      const lx = numX + numSz * 1.7;
      this.fillClamped(c, WIZARD_STEPS[i], lx, r.y + r.h * 0.5, r.x + r.w - 6 - lx);
      c.restore();
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  /** STEP 0 — RIG ROSTER: fighting-game select screen. Detail panel (hovered or
   *  equipped rig) + square portrait tiles. Order MUST match GameEngine.rigOrder. */
  private drawWizardRig(c: CanvasRenderingContext2D, content: Rect, portrait: boolean, profile: PlayerProfile, forge: ForgeState, t: number) {
    const B = BLUEPRINT_THEME;
    const order: RigId[] = this.rigRosterOrder(profile);
    const cards = computeRigCards(content, order.length, portrait);
    const detail = computeRigDetail(content, portrait);
    const GLYPH: Record<string, string> = { BLUE: '⬢', YELLOW: '⧫', RED: '⊕', PACKHUNTER: '⬡', REVENANT: '✦', BLACK: '☠', BEHEMOTH: '⚙', DEATHBLOSSOM: '❃', THORN: '✽', HYDRA: '◈', MONSOON: '≋', TYPHON: '◉', WULF: '⌖', FROST: '❄', BASELINE: '◆', SCRAPHEAP: '⚒', BRUISER: '⛭' };
    const hov = forge.hoverIndex - 600;
    const focusId: RigId = hov >= 0 && hov < order.length ? order[hov] : ((profile.equippedRig as RigId | null) ?? order[0]);

    // ---- Detail panel (the "versus" portrait) ----
    {
      const rid = RIG_IDENTITIES[focusId];
      const locked = this.isRigLocked(focusId, profile);
      const acc = locked ? '#5a6068' : (rid?.accent ?? B.greenHex);
      const rgb = this.hexToRgb(acc);
      const r = detail;
      c.save();
      const bg = c.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
      bg.addColorStop(0, `rgba(${rgb},0.22)`);
      bg.addColorStop(1, 'rgba(4,8,6,0.94)');
      c.fillStyle = bg;
      this.roundRect(c, r.x, r.y, r.w, r.h, 8); c.fill();
      c.strokeStyle = `rgba(${rgb},0.65)`; c.lineWidth = 2;
      this.roundRect(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 8); c.stroke();
      this.cornerTicks(c, r, 16, acc);
      const pad = Math.max(14, Math.min(r.w, r.h) * 0.06);
      // Big emblem
      const emH = portrait ? r.h * 0.62 : r.h * 0.36;
      const emCx = portrait ? r.x + r.h * 0.38 : r.x + r.w / 2;
      const emCy = portrait ? r.y + r.h / 2 : r.y + pad + emH / 2;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `${emH * 0.8}px ${B.displayFont}`;
      c.fillStyle = locked ? 'rgba(255,255,255,0.14)' : acc;
      if (!locked) { c.shadowColor = acc; c.shadowBlur = 24 + Math.sin(t * 2.4) * 8; }
      c.fillText(GLYPH[focusId] ?? '⬢', emCx, emCy);
      c.shadowBlur = 0;
      // Text block
      const tx = portrait ? r.x + r.h * 0.78 : r.x + pad;
      const tw = portrait ? r.x + r.w - pad - tx : r.w - pad * 2;
      let y = portrait ? r.y + pad : emCy + emH / 2 + pad * 0.6;
      const nameSz = Math.max(18, Math.min(tw * 0.13, portrait ? r.h * 0.17 : 46));
      c.textAlign = 'left'; c.textBaseline = 'top';
      c.font = `800 ${nameSz}px ${B.displayFont}`;
      c.fillStyle = '#FFFFFF';
      this.fillClamped(c, rid?.name ?? String(focusId), tx, y, tw);
      y += nameSz * 1.05;
      const roleSz = Math.max(11, nameSz * 0.4);
      c.font = `700 ${roleSz}px ${B.monoFont}`;
      c.fillStyle = acc;
      this.fillClamped(c, locked ? `LOCKED — ${this.rigUnlockHint(focusId, profile)}` : (rid?.role ?? ''), tx, y, tw);
      y += roleSz * 1.7;
      const bodySz = Math.max(11, Math.min(15, tw * 0.045));
      const lh = bodySz * 1.3;
      const font = `${bodySz}px ${B.displayFont}`;
      c.fillStyle = B.textSecondary;
      const body = `${rid?.blurb ?? ''}\n${this.rigSpecialLine(focusId)}`;
      for (const ln of this.wrapTextLines(body, font, tw)) {
        if (y + lh > r.y + r.h - pad) break;
        c.font = font;
        c.fillText(ln, tx, y);
        y += lh;
      }
      // Status chip
      const equipped = profile.equippedRig === focusId;
      const chip = locked ? 'LOCKED' : equipped ? 'SELECTED' : 'CLICK TO SELECT';
      c.font = `700 ${Math.max(10, bodySz * 0.85)}px ${B.monoFont}`;
      c.textAlign = 'right'; c.textBaseline = 'alphabetic';
      c.fillStyle = locked ? B.textDim : equipped ? B.amber : B.greenHex;
      c.fillText(chip, r.x + r.w - pad, r.y + r.h - pad * 0.6);
      c.restore();
    }

    // ---- Roster tiles ----
    for (let i = 0; i < cards.length && i < order.length; i++) {
      const id = order[i];
      const rid = RIG_IDENTITIES[id];
      if (!rid) continue;
      const r = cards[i];
      const locked = this.isRigLocked(id, profile);
      const equipped = !locked && profile.equippedRig === id;
      const hovered = forge.hoverIndex === 600 + i;
      const acc = locked ? '#4a4f55' : rid.accent;
      const rgb = this.hexToRgb(acc);
      c.save();
      const g = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      g.addColorStop(0, `rgba(${rgb},${locked ? 0.06 : hovered ? 0.32 : 0.18})`);
      g.addColorStop(1, 'rgba(4,8,6,0.94)');
      c.fillStyle = g;
      this.roundRect(c, r.x, r.y, r.w, r.h, 6); c.fill();
      // Glyph
      const gs = r.h * 0.44;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `${gs}px ${B.displayFont}`;
      c.fillStyle = locked ? 'rgba(255,255,255,0.16)' : acc;
      if (!locked && (hovered || equipped)) { c.shadowColor = acc; c.shadowBlur = 16; }
      c.fillText(GLYPH[id] ?? '⬢', r.x + r.w / 2, r.y + r.h * 0.4);
      c.shadowBlur = 0;
      // Name strip
      const sh = Math.max(14, r.h * 0.22);
      c.fillStyle = equipped ? `rgba(${rgb},0.85)` : 'rgba(0,0,0,0.66)';
      c.fillRect(r.x + 2, r.y + r.h - sh - 2, r.w - 4, sh);
      c.font = `700 ${Math.max(9, Math.min(sh * 0.62, r.w * 0.14))}px ${B.displayFont}`;
      c.fillStyle = equipped ? '#05080A' : locked ? B.textDim : '#FFFFFF';
      this.fillClamped(c, rid.name, r.x + r.w / 2, r.y + r.h - sh / 2 - 2, r.w - 8);
      // Lock overlay
      if (locked) {
        c.fillStyle = 'rgba(0,0,0,0.35)';
        this.roundRect(c, r.x, r.y, r.w, r.h, 6); c.fill();
        c.font = `700 ${Math.max(9, r.h * 0.12)}px ${B.monoFont}`;
        c.fillStyle = 'rgba(255,255,255,0.75)';
        this.fillClamped(c, 'LOCKED', r.x + r.w / 2, r.y + r.h * 0.4, r.w - 8);
      }
      // Border: selected = thick pulsing accent; hovered = bright
      if (equipped) {
        c.strokeStyle = acc; c.lineWidth = 3;
        c.shadowColor = acc; c.shadowBlur = 10 + (0.5 + Math.sin(t * 4) * 0.5) * 12;
      } else {
        c.strokeStyle = hovered ? 'rgba(255,255,255,0.85)' : `rgba(${rgb},0.4)`;
        c.lineWidth = hovered ? 2 : 1;
      }
      this.roundRect(c, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 6); c.stroke();
      c.restore();
    }
  }

  /** STEP 1 — WEAPONS: fixed cannon profile + attachments + shotgun ammo.
   *  Sliders removed — the cannon has a neutral base tuned only by attachments. */
  private drawWizardWeapons(c: CanvasRenderingContext2D, content: Rect, portrait: boolean, profile: PlayerProfile, forge: ForgeState, t: number) {
    const B = BLUEPRINT_THEME;
    const wl = computeWeaponsLayout(content, portrait);
    const ct = profile.cannonTuning;

    // ---- Cannon ----
    this.drawBlueprintPanel(c, wl.cannonPanel, 'CANNON BUFF', 'C', B.greenHex, undefined, t);

    // Weapon performance stats are intentionally hidden.

    // ATTACHMENTS label + cards.
    if (wl.attachCards.length) {
      const a0 = wl.attachCards[0];
      c.font = `700 ${Math.max(9, a0.h * 0.14)}px ${B.monoFont}`;
      c.fillStyle = B.textSecondary; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillText('PICK ONE CANNON BUFF', a0.x, a0.y - Math.max(6, a0.h * 0.1));
    }
    for (let i = 0; i < wl.attachCards.length && i < CANNON_ATTACHMENTS.length; i++) {
      const a = CANNON_ATTACHMENTS[i];
      const equipped = ct.attachment === a.id;
      const status = equipped ? 'EQUIPPED' : 'SELECT';
      this.drawBlueprintCard(c, wl.attachCards[i], {
        icon: '◈', name: a.name, tagline: a.desc, accent: '#7FE9C0',
        badge: 'BUFF', status, hovered: forge.hoverIndex === 820 + i,
        selected: equipped, locked: false,
      }, t);
    }

    // ---- Shotgun (NO slider — warbond-unlocked ammo variants) ----
    this.drawBlueprintPanel(c, wl.shotgunPanel, 'SHOTGUN BUFF', 'S', B.greenHex, undefined, t);
    const MGLYPH: Record<string, string> = { STANDARD: '◉', BUCK: '⁙', SLUG: '▮', AP: '➤', INCENDIARY: '✸' };
    for (let i = 0; i < wl.ammoCards.length && i < SHOTGUN_AMMO_CATALOG.length; i++) {
      const a = SHOTGUN_AMMO_CATALOG[i];
      const equipped = profile.equippedShotgunAmmo === a.id;
      const status = equipped ? 'EQUIPPED' : 'SELECT';
      this.drawBlueprintCard(c, wl.ammoCards[i], {
        icon: MGLYPH[a.id] ?? '◉', name: a.name, tagline: a.desc, accent: '#FFB03B',
        badge: 'BUFF', status, hovered: forge.hoverIndex === 830 + i,
        selected: equipped, locked: false,
      }, t);
    }
  }

  /** STEP 2 — ARSENAL: three dedicated pages (LOADOUT ordnance / GADGETS field
   *  gadgets / TEETH bite doctrine), each with its own card panel + schematic. */
  private drawWizardArsenal(c: CanvasRenderingContext2D, content: Rect, portrait: boolean, profile: PlayerProfile, forge: ForgeState, t: number) {
    const B = BLUEPRINT_THEME;
    const al = computeArsenalLayout(content, portrait);
    this.drawForgeTab(c, al.subLoadout, 'ORDNANCE', forge.activeTab === 'loadout', forge.hoverIndex === 70, t);
    this.drawForgeTab(c, al.subGadgets, 'GADGETS', forge.activeTab === 'gadgets', forge.hoverIndex === 72, t);
    // SWEEP W1 — equipped-status pip: a small glow dot marks a tab whose category
    // already has a pick, so an empty category (e.g. no teeth chosen) reads at a
    // glance. Additive only; no hit-test impact.
    const arsenalPip = (r: Rect, on: boolean) => {
      if (!on) return;
      c.save();
      c.beginPath(); c.arc(r.x + r.w - 12, r.y + 11, 3.2, 0, Math.PI * 2);
      c.fillStyle = B.greenHex; c.shadowColor = B.greenGlow; c.shadowBlur = 8; c.fill();
      c.restore();
    };
    arsenalPip(al.subLoadout, !!profile.equippedPowerWeapon);
    arsenalPip(al.subGadgets, !!profile.equippedGadget);
    if (forge.activeTab === 'gadgets') {
      // GADGETS — dedicated page: gadget cards on the left, schematic/help right.
      this.drawBlueprintPanel(c, al.gadgetPanel, 'FIELD GADGETS', 'B', B.greenHex, al.gadgetCards[0], t);
      for (let i = 0; i < al.gadgetCards.length && i < GADGET_CATALOG.length; i++) {
        const g = GADGET_CATALOG[i];
        const equipped = profile.equippedGadget === g.type;
        this.drawBlueprintCard(c, al.gadgetCards[i], {
          icon: g.icon, name: g.name, tagline: g.tagline, accent: g.color,
          badge: g.keyHint, status: equipped ? 'EQUIPPED' : '',
          hovered: forge.hoverIndex === 400 + i, selected: equipped, locked: false,
        }, t);
      }
      const hovGad = forge.hoverIndex >= 400 && forge.hoverIndex < 400 + GADGET_CATALOG.length;
      if (hovGad && !portrait) {
        const g = GADGET_CATALOG[forge.hoverIndex - 400];
        this.drawKitDetail(c, al.schematic, g.icon, g.name, g.color, g.keyHint, GADGET_INFO[g.type], undefined, t);
      } else {
        this.drawLoadoutWireframe(c, al.schematic, profile, forge, t);
      }
      return;
    }
    // LOADOUT — dedicated page: ordnance cards on the left, schematic/help right.
    this.drawBlueprintPanel(c, al.ordPanel, 'ORDNANCE', 'A', B.greenHex, al.ordCards[0], t);
    for (let i = 0; i < al.ordCards.length && i < ORDNANCE_CATALOG.length; i++) {
      const e = ORDNANCE_CATALOG[i];
      const equipped = profile.equippedPowerWeapon === e.type;
      const locked = false;
      const isAlt = equipped && profile.ordnanceModifiers?.[e.type] === 'ALT';
      const status = equipped ? (isAlt ? `▸ ${ORDNANCE_MODIFIERS[e.type].altName}` : 'EQUIPPED') : 'SELECT';
      const tagline = isAlt ? ORDNANCE_MODIFIERS[e.type].altTagline : e.tagline;
      this.drawBlueprintCard(c, al.ordCards[i], {
        icon: e.icon, name: e.name, tagline, accent: e.color,
        badge: e.rarity, status, hovered: forge.hoverIndex === 300 + i, selected: equipped, locked,
      }, t);
    }
    // Schematic: default = tank wireframe (landscape look preserved).
    // Hovering an ordnance card swaps it for a first-timer help panel.
    const hovOrd = forge.hoverIndex >= 300 && forge.hoverIndex < 300 + ORDNANCE_CATALOG.length;
    if (hovOrd && !portrait) {
      const e = ORDNANCE_CATALOG[forge.hoverIndex - 300];
      const altLine = `ALT MODE — ${ORDNANCE_MODIFIERS[e.type].altName}: ${ORDNANCE_MODIFIERS[e.type].altTagline} ${ORDNANCE_ALT_HINT}`;
      this.drawKitDetail(c, al.schematic, e.icon, e.name, e.color, e.rarity, ORDNANCE_INFO[e.type], altLine, t);
    } else {
      this.drawLoadoutWireframe(c, al.schematic, profile, forge, t);
    }
  }

  /** First-timer help panel shown in the Arsenal center on card hover. Reads all
   *  copy from ordnance-info.ts — nothing hardcoded here. Draws a titled blueprint
   *  panel with WHAT IT DOES / HOW TO FIRE / WHEN AVAILABLE / COOLDOWN sections. */
  private drawKitDetail(
    c: CanvasRenderingContext2D, r: Rect, icon: string, name: string,
    accentHex: string, badge: string, info: KitInfo, altLine: string | undefined, t: number
  ) {
    const B = BLUEPRINT_THEME;
    const panelAccent = this.blueprintAccent(accentHex, false, true);
    // panel body
    c.fillStyle = B.panelFill;
    this.roundRect(c, r.x, r.y, r.w, r.h, 6); c.fill();
    c.strokeStyle = B.panelStroke; c.lineWidth = 1;
    this.roundRect(c, r.x, r.y, r.w, r.h, 6); c.stroke();
    this.cornerTicks(c, r, 10, B.panelStrokeBright);

    const pad = Math.max(14, r.w * 0.055);
    let y = r.y + Math.max(24, r.h * 0.06);

    // header: icon + name + badge chip
    const nameSz = Math.max(15, Math.min(r.w * 0.06, 26));
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = `${nameSz * 1.15}px ${B.displayFont}`;
    c.fillStyle = panelAccent;
    c.fillText(icon, r.x + pad, y);
    const nameX = r.x + pad + nameSz * 1.7;
    c.font = `700 ${nameSz}px ${B.displayFont}`;
    c.fillStyle = B.textPrimary;
    this.drawSpacedText(c, name, nameX, y, nameSz * 0.06, 'left');
    // badge chip on the right
    if (badge) {
      c.font = `700 ${Math.max(9, nameSz * 0.42)}px ${B.monoFont}`;
      const bw = c.measureText(badge).width + 16;
      c.fillStyle = `rgba(${B.green},0.14)`;
      this.roundRect(c, r.x + r.w - pad - bw, y - nameSz * 0.42, bw, nameSz * 0.84, 3); c.fill();
      c.fillStyle = panelAccent; c.textAlign = 'center';
      c.fillText(badge, r.x + r.w - pad - bw / 2, y + 1);
      c.textAlign = 'left';
    }
    y += nameSz * 0.9;
    this.blueprintRule(c, r.x + pad, y, r.x + r.w - pad, y);
    y += Math.max(12, r.h * 0.03);

    const maxW = r.w - pad * 2;
    const labelSz = Math.max(10, Math.min(r.w * 0.032, 13));
    const bodySz = Math.max(11, Math.min(r.w * 0.036, 15));
    const lineH = bodySz * 1.32;
    const sections: Array<[string, string]> = [
      ['WHAT IT DOES', info.whatItDoes],
      ['HOW TO FIRE', info.input],
      ['WHEN AVAILABLE', info.availability],
      ['COOLDOWN', info.cooldown],
    ];
    if (altLine) sections.push(['ALT MODE', altLine]);

    c.textBaseline = 'alphabetic';
    for (const [label, textBody] of sections) {
      c.textAlign = 'left';
      c.font = `700 ${labelSz}px ${B.monoFont}`;
      c.fillStyle = panelAccent;
      this.drawSpacedText(c, label, r.x + pad, y + labelSz, labelSz * 0.12, 'left');
      y += labelSz * 1.5;
      c.font = `${bodySz}px ${B.displayFont}`;
      c.fillStyle = B.textSecondary;
      const lines = this.wrapTextLines(textBody, `${bodySz}px ${B.displayFont}`, maxW);
      for (const ln of lines) {
        c.fillText(ln, r.x + pad, y + bodySz);
        y += lineH;
      }
      y += Math.max(6, r.h * 0.014);
      if (y > r.y + r.h - pad) break; // clamp to panel
    }
    c.textBaseline = 'alphabetic';
  }

  /** STEP 3 — SIGIL: boss-sigil slots and build overview. */
  private drawWizardSigil(c: CanvasRenderingContext2D, content: Rect, portrait: boolean, profile: PlayerProfile, forge: ForgeState, t: number) {
    const sl = computeSigilLayout(content, portrait);
    for (let i = 0; i < sl.sigilCards.length && i < BOSS_SIGILS.length; i++) {
      const sig = BOSS_SIGILS[i];
      const tier = sigilTier(sig.id, profile.bossProgress);
      const locked = false;
      const equipped = profile.equippedSigil === sig.id;
      const status = equipped ? 'EQUIPPED' : `T${tier}`;
      const tagline = locked ? `DEFEAT ${sig.source} TO CLAIM` : sig.tierDesc[Math.min(tier - 1, 2)];
      this.drawBlueprintCard(c, sl.sigilCards[i], {
        icon: sig.icon, name: sig.name, tagline, accent: sig.color,
        badge: locked ? sig.source : `TIER ${tier}`, status,
        hovered: forge.hoverIndex === 900 + i, selected: equipped, locked,
      }, t);
    }
  }

  /** STEP 4 — DEPLOY: final review + launch. */
  private drawWizardDeploy(c: CanvasRenderingContext2D, content: Rect, portrait: boolean, profile: PlayerProfile, forge: ForgeState, t: number) {
    const dl = computeDeployLayout(content, portrait);
    this.drawBlueprintButton(c, dl.deployBtn, '⚔ DEPLOY', true, forge.hoverIndex === 950, t);
  }

  /** Build overview panel — lists the current loadout (shared by SIGIL + DEPLOY). */
  private drawBuildSummary(c: CanvasRenderingContext2D, r: Rect, profile: PlayerProfile, title: string, t: number) {
    const B = BLUEPRINT_THEME;
    this.drawBlueprintPanel(c, r, title, '≡', B.amber, undefined, t);
    const rigId = profile.equippedRig as RigId | null;
    const rigName = rigId ? (RIG_IDENTITIES[rigId]?.name ?? String(rigId)) : 'NONE';
    const rigAcc = rigId ? (RIG_IDENTITIES[rigId]?.accent ?? B.greenHex) : B.textDim;
    const ct = profile.cannonTuning;
    const att = ct.attachment ? (CANNON_ATTACHMENTS.find(a => a.id === ct.attachment)?.name ?? '') : '';
    const ord = ORDNANCE_CATALOG.find(o => o.type === profile.equippedPowerWeapon)?.name ?? 'NONE';
    const gad = GADGET_CATALOG.find(g => g.type === profile.equippedGadget)?.name ?? 'NONE';
    const teeth = profile.equippedBiteDoctrine ? (BITE_DOCTRINES[profile.equippedBiteDoctrine as BiteDoctrineId]?.animal ?? 'NONE') : 'NONE';
    let sig = 'NONE';
    if (profile.equippedSigil) {
      const sg = BOSS_SIGILS.find(x => x.id === profile.equippedSigil);
      const tr = sg ? sigilTier(sg.id, profile.bossProgress) : 0;
      sig = sg ? `${sg.name} T${tr}` : 'NONE';
    }
    const rows: Array<[string, string, string]> = [
      ['RIG', rigName, rigAcc],
      ['CANNON', `TIER ${ct.tier}${att ? ' + ' + att : ''}`, B.greenHex],
      ['SHOTGUN', `${profile.equippedShotgunAmmo} ROUNDS`, '#FFB03B'],
      ['ORDNANCE', ord, B.greenHex],
      ['GADGET', gad, B.greenHex],
      ['TEETH', teeth, B.greenHex],
      ['SIGIL', sig, profile.equippedSigil ? B.amber : B.textDim],
    ];
    const pad = Math.max(12, r.w * 0.05);
    const bodyY = r.y + Math.max(40, r.h * 0.14);
    const rowH = Math.min(Math.max(20, r.h * 0.09), (r.y + r.h - pad - bodyY) / rows.length);
    const lblSz = Math.max(10, rowH * 0.4);
    const valSz = Math.max(11, rowH * 0.44);
    c.textBaseline = 'middle';
    for (let i = 0; i < rows.length; i++) {
      const [k, v, col] = rows[i];
      const ry = bodyY + i * rowH + rowH / 2;
      c.textAlign = 'left';
      c.font = `700 ${lblSz}px ${B.monoFont}`;
      c.fillStyle = B.textDim;
      c.fillText(k, r.x + pad, ry);
      c.textAlign = 'right';
      c.font = `700 ${valSz}px ${B.displayFont}`;
      c.fillStyle = col;
      this.fillClamped(c, v, r.x + r.w - pad, ry, r.w * 0.6);
      if (i < rows.length - 1) {
        c.strokeStyle = 'rgba(57,255,138,0.08)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(r.x + pad, bodyY + (i + 1) * rowH); c.lineTo(r.x + r.w - pad, bodyY + (i + 1) * rowH); c.stroke();
      }
    }
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  /** A single Workshop tab button (LOADOUT / GADGETS / TEETH). */
  private drawForgeTab(c: CanvasRenderingContext2D, r: Rect, label: string, active: boolean, hovered: boolean, t: number) {
    const B = BLUEPRINT_THEME;
    c.save();
    c.fillStyle = active ? 'rgba(57,255,138,0.14)' : hovered ? 'rgba(57,255,138,0.07)' : 'rgba(4,6,5,0.6)';
    this.roundRect(c, r.x, r.y, r.w, r.h, 6); c.fill();
    c.lineWidth = active ? 2 : 1;
    c.strokeStyle = active ? B.greenHex : hovered ? 'rgba(57,255,138,0.5)' : 'rgba(57,255,138,0.22)';
    // Active tab breathes; an un-selected hovered tab gets a soft static glow.
    if (active) { c.shadowColor = B.greenGlow; c.shadowBlur = 10 + (0.5 + Math.sin(t * 3.5) * 0.5) * 8; }
    else if (hovered) { c.shadowColor = 'rgba(57,255,138,0.6)'; c.shadowBlur = 8; }
    this.roundRect(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6); c.stroke();
    c.shadowBlur = 0;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const fs = Math.max(12, r.h * 0.4);
    c.font = `700 ${fs}px ${B.displayFont}`;
    c.fillStyle = active ? B.greenHex : hovered ? 'rgba(230,255,240,0.9)' : B.textSecondary;
    this.drawSpacedText(c, label, r.x + r.w / 2, r.y + r.h / 2 + 1, fs * 0.16, 'center');
    c.restore();
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
  }


  /** Fine + coarse blueprint grid with a faint drifting parallax. */
  private drawBlueprintGrid(x: number, y: number, w: number, h: number, t: number) {
    const c = this.ctx;
    const B = BLUEPRINT_THEME;
    const fine = Math.max(22, Math.min(w, h) * 0.032);
    const off = (t * 6) % fine;
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    // fine grid
    c.lineWidth = 1;
    c.strokeStyle = B.greenFaint;
    c.beginPath();
    for (let gx = x - off; gx <= x + w; gx += fine) { c.moveTo(gx, y); c.lineTo(gx, y + h); }
    for (let gy = y - off; gy <= y + h; gy += fine) { c.moveTo(x, gy); c.lineTo(x + w, gy); }
    c.stroke();
    // coarse grid (every 4th)
    const coarse = fine * 4;
    const offC = (t * 6) % coarse;
    c.lineWidth = 1;
    c.strokeStyle = `rgba(${B.green},0.10)`;
    c.beginPath();
    for (let gx = x - offC; gx <= x + w; gx += coarse) { c.moveTo(gx, y); c.lineTo(gx, y + h); }
    for (let gy = y - offC; gy <= y + h; gy += coarse) { c.moveTo(x, gy); c.lineTo(x + w, gy); }
    c.stroke();
    c.restore();
  }

  private blueprintRule(c: CanvasRenderingContext2D, x1: number, y: number, x2: number, y2: number) {
    const B = BLUEPRINT_THEME;
    c.strokeStyle = B.panelStroke;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x1, y);
    c.lineTo(x2, y2);
    c.stroke();
  }

  /** Panel frame + technical header. `firstCard` is used to place the header rule. */
  private drawBlueprintPanel(
    c: CanvasRenderingContext2D, r: Rect, title: string, tag: string,
    accentHex: string, firstCard: Rect | undefined, t: number
  ) {
    const B = BLUEPRINT_THEME;
    // panel body
    c.fillStyle = B.panelFill;
    this.roundRect(c, r.x, r.y, r.w, r.h, 6);
    c.fill();
    c.strokeStyle = B.panelStroke;
    c.lineWidth = 1;
    this.roundRect(c, r.x, r.y, r.w, r.h, 6);
    c.stroke();
    // corner registration ticks
    this.cornerTicks(c, r, 10, B.panelStrokeBright);
    // header
    const pad = Math.max(9, r.w * 0.05);
    const hy = r.y + Math.max(20, r.h * 0.045);
    const fsz = Math.max(12, Math.min(r.w * 0.082, 40));
    // tag chip
    c.font = `700 ${Math.max(9, fsz * 0.7)}px ${B.monoFont}`;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = `rgba(${B.green},0.16)`;
    const chipW = Math.max(16, fsz * 1.3);
    this.roundRect(c, r.x + pad, hy - fsz * 0.55, chipW, fsz * 1.1, 3);
    c.fill();
    c.fillStyle = B.greenHex;
    c.fillText(tag, r.x + pad + chipW * 0.32, hy + 1);
    // title
    c.font = `700 ${fsz}px ${B.displayFont}`;
    c.fillStyle = B.textPrimary;
    this.drawSpacedText(c, title, r.x + pad + chipW + Math.max(6, pad * 0.5), hy, fsz * 0.08, 'left');
    // header rule just above first card
    if (firstCard) this.blueprintRule(c, r.x + pad, firstCard.y - 5, r.x + r.w - pad, firstCard.y - 5);
    c.textBaseline = 'alphabetic';
  }

  private cornerTicks(c: CanvasRenderingContext2D, r: Rect, len: number, color: string) {
    c.strokeStyle = color;
    c.lineWidth = 1.5;
    const L = Math.min(len, r.w * 0.12, r.h * 0.12);
    const corners: [number, number, number, number][] = [
      [r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1],
      [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1],
    ];
    c.beginPath();
    for (const [cx, cy, dx, dy] of corners) {
      c.moveTo(cx, cy + dy * L); c.lineTo(cx, cy); c.lineTo(cx + dx * L, cy);
    }
    c.stroke();
  }

  /** Collapse vivid catalog colours into the Workshop's restrained survey-plate palette. */
  private blueprintAccent(source: string, selected: boolean, hovered: boolean): string {
    if (selected) return BLUEPRINT_THEME.amber;
    if (hovered) return BLUEPRINT_THEME.greenHex;
    const rgb = source.replace('#', '').match(/.{2}/g)?.map(v => parseInt(v, 16)) ?? [57, 255, 138];
    const [red, green, blue] = rgb;
    // Ordnance danger remains legible, but is kept dim and dusty rather than neon.
    if (red > green * 1.15 && red > blue * 1.2) return '#B85A55';
    return '#79B894';
  }

  /** Blueprint spec card used for ordnance + gadgets. */
  private drawBlueprintCard(
    c: CanvasRenderingContext2D, r: Rect,
    o: { icon: string; name: string; tagline: string; accent: string; badge: string;
         status: string; hovered: boolean; selected: boolean; locked: boolean; blurb?: string },
    t: number
  ) {
    const B = BLUEPRINT_THEME;
    const accentRgb = this.hexToRgb(o.accent);
    // Catalog colours identify the item, but should not turn the Arsenal into
    // a rainbow. Keep the system language steel + phosphor; reserve amber for
    // selected/equipped states and a restrained red only for danger identity.
    const accent = this.blueprintAccent(o.accent, o.selected, o.hovered);
    const accentRgbMuted = this.hexToRgb(accent);

    // ---- Card body (matched to the TEETH doctrine-card tone) ----
    c.fillStyle = o.selected ? 'rgba(20,26,20,0.96)' : o.hovered ? 'rgba(14,20,16,0.95)' : 'rgba(6,10,8,0.9)';
    this.roundRect(c, r.x, r.y, r.w, r.h, 8); c.fill();
    // Border + selection glow
    c.save();
    if (o.selected) { c.shadowColor = accent; c.shadowBlur = 20; }
    else if (o.hovered) { c.shadowColor = `rgba(${accentRgbMuted},0.5)`; c.shadowBlur = 8; }
    c.lineWidth = o.selected ? 3 : o.hovered ? 2 : 1;
    c.strokeStyle = (o.selected || o.hovered)
      ? accent
      : (o.locked ? `rgba(${B.amberRGB},0.28)` : 'rgba(57,255,138,0.2)');
    this.roundRect(c, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 8); c.stroke();
    c.restore();

    // ---- Accent header band (signature TEETH element; dimmed when locked) ----
    c.globalAlpha = o.locked ? 0.4 : 1;
    c.fillStyle = accent;
    c.fillRect(r.x + 6, r.y, r.w - 12, 4);
    c.globalAlpha = 1;

    // ---- TALL card variant (landscape rig wizard) — top-anchored header, blurb
    // body, badge pinned to the bottom. Prevents the header/blurb overlap that
    // the fractional short-card layout produced on tall cards. Gated behind
    // the optional blurb field so every other caller is byte-identical. ----
    if (o.blurb && r.h > 190) {
      const tpad = Math.max(12, r.w * 0.05);
      const tIcon = Math.min(r.w * 0.14, 42);
      const tTop = r.y + 18;
      const tDisc = r.x + tpad + tIcon * 0.72;
      const tCy = tTop + tIcon * 0.72;
      // icon disc
      c.beginPath();
      c.arc(tDisc, tCy, tIcon * 0.72, 0, Math.PI * 2);
      c.fillStyle = `rgba(${accentRgbMuted},0.12)`; c.fill();
      c.strokeStyle = `rgba(${accentRgbMuted},${o.locked ? 0.35 : 0.6})`; c.lineWidth = 1; c.stroke();
      c.font = `${tIcon}px ${B.displayFont}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.globalAlpha = o.locked ? 0.5 : 1;
      c.fillText(o.icon, tDisc, tCy + 1);
      c.globalAlpha = 1;
      // name + tagline (top row, right of the icon)
      const ttx = tDisc + tIcon * 0.9 + tpad * 0.4;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      const tNameSz = Math.max(14, Math.min(r.w * 0.085, 24));
      c.font = `700 ${tNameSz}px ${B.displayFont}`;
      c.fillStyle = o.locked ? B.sealed : (o.selected || o.hovered ? '#FFFFFF' : 'rgba(235,245,238,0.92)');
      this.fillClamped(c, o.name, ttx, tCy - 1, r.x + r.w - tpad - ttx);
      c.font = `500 ${Math.max(9, Math.min(r.w * 0.05, 13))}px ${B.monoFont}`;
      c.fillStyle = B.textSecondary;
      this.fillClamped(c, o.tagline, ttx, tCy + 16, r.x + r.w - ttx - tpad);
      // badge + status pinned to the bottom
      const tBadgeY = r.y + r.h - Math.max(12, r.h * 0.045);
      // blurb body — between the header and the badge row
      const tbx = r.x + tpad;
      const tMaxW = r.w - tpad * 2;
      c.font = `500 ${Math.max(10, r.h * 0.03)}px ${B.monoFont}`;
      c.fillStyle = B.textDim;
      c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      const tlh = Math.max(13, r.h * 0.042);
      let tby = tTop + tIcon * 1.5 + 14;
      const tLimit = tBadgeY - tlh * 1.2;
      const twords = o.blurb.split(' ');
      let tline = '';
      for (const wd of twords) {
        const test = tline ? tline + ' ' + wd : wd;
        if (c.measureText(test).width > tMaxW && tline) {
          c.fillText(tline, tbx, tby); tby += tlh; tline = wd;
          if (tby > tLimit) { tline = ''; break; }
        } else tline = test;
      }
      if (tline && tby <= tLimit) c.fillText(tline, tbx, tby);
      // badge chip
      c.font = `700 ${Math.max(9, Math.min(r.h * 0.03, 13))}px ${B.monoFont}`;
      c.fillStyle = o.locked ? `rgba(${accentRgb},0.5)` : accent;
      c.fillText(o.badge, tbx, tBadgeY);
      if (o.status) {
        c.textAlign = 'right';
        let label = o.status; let col = accent;
        if (o.status === 'SEALED') { label = '⌾ SEALED'; col = B.amber; }
        else if (o.status === 'EQUIPPED') { label = '✓ FITTED'; col = accent; }
        else if (o.status === 'ARMED') { label = 'ARMED'; col = 'rgba(220,235,225,0.55)'; }
        else { col = B.amber; }
        c.fillStyle = col;
        c.fillText(label, r.x + r.w - tpad, tBadgeY);
        c.textAlign = 'left';
      }
      c.textBaseline = 'alphabetic';
      return;
    }

    const pad = Math.max(10, r.w * 0.04);
    const iconSz = Math.min(r.h * 0.42, r.w * 0.13);
    const cyIcon = r.y + r.h * 0.44;
    // icon disc
    const idisc = r.x + pad + iconSz * 0.7;
    c.beginPath();
    c.arc(idisc, cyIcon, iconSz * 0.72, 0, Math.PI * 2);
    c.fillStyle = `rgba(${accentRgbMuted},0.12)`;
    c.fill();
    c.strokeStyle = `rgba(${accentRgbMuted},${o.locked ? 0.35 : 0.6})`;
    c.lineWidth = 1;
    c.stroke();
    c.font = `${iconSz}px ${B.displayFont}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.globalAlpha = o.locked ? 0.5 : 1;
    c.fillText(o.icon, idisc, cyIcon + 1);
    c.globalAlpha = 1;

    // ---- Name + tagline ----
    const tx = idisc + iconSz * 0.9 + pad * 0.4;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    const nameSz = Math.max(12, Math.min(r.h * 0.2, 24));
    c.font = `700 ${nameSz}px ${B.displayFont}`;
    c.fillStyle = o.locked ? B.sealed : (o.selected || o.hovered ? '#FFFFFF' : 'rgba(235,245,238,0.92)');
    this.fillClamped(c, o.name, tx, r.y + r.h * 0.36, r.x + r.w - pad - tx);
    // tagline (clamped)
    c.font = `500 ${Math.max(9, Math.min(r.h * 0.135, 14))}px ${B.monoFont}`;
    c.fillStyle = B.textSecondary;
    this.fillClamped(c, o.tagline, tx, r.y + r.h * 0.57, r.x + r.w - tx - pad);
    // badge chip (accent) bottom-left
    c.font = `700 ${Math.max(9, Math.min(r.h * 0.12, 13))}px ${B.monoFont}`;
    c.fillStyle = o.locked ? `rgba(${accentRgb},0.5)` : accent;
    c.fillText(o.badge, tx, r.y + r.h * 0.83);
    // status tag bottom-right (renders the ACTUAL status; the old card wrongly
    // painted every non-SEALED status as "EQUIPPED").
    if (o.status) {
      c.textAlign = 'right';
      c.font = `700 ${Math.max(9, Math.min(r.h * 0.13, 13))}px ${B.monoFont}`;
      let label = o.status;
      let col = accent;
      if (o.status === 'SEALED') { label = '⌾ SEALED'; col = B.amber; }
      else if (o.status === 'EQUIPPED') { label = '✓ FITTED'; col = accent; }
      else if (o.status === 'ARMED') { label = 'ARMED'; col = 'rgba(220,235,225,0.55)'; }
      else { col = B.amber; } // warbond cost, e.g. "12◆"
      c.fillStyle = col;
      c.fillText(label, r.x + r.w - pad, r.y + r.h * 0.83);
      c.textAlign = 'left';
    }
    c.textBaseline = 'alphabetic';
  }



  private drawBlueprintButton(
    c: CanvasRenderingContext2D, r: Rect, label: string, primary: boolean, hovered: boolean, t: number
  ) {
    const B = BLUEPRINT_THEME;
    const accent = primary ? B.amber : B.greenHex;
    const rgb = this.hexToRgb(accent);
    c.fillStyle = hovered ? `rgba(${rgb},0.18)` : `rgba(${rgb},0.08)`;
    this.roundRect(c, r.x, r.y, r.w, r.h, 5); c.fill();
    c.strokeStyle = hovered ? accent : `rgba(${rgb},0.6)`;
    c.lineWidth = hovered ? 2 : 1.3;
    if (hovered) { c.shadowColor = `rgba(${rgb},0.6)`; c.shadowBlur = 12; }
    this.roundRect(c, r.x, r.y, r.w, r.h, 5); c.stroke();
    c.shadowBlur = 0;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${Math.max(12, Math.min(r.h * 0.34, r.w * 0.05, 22))}px ${B.displayFont}`;
    c.fillStyle = accent;
    this.drawSpacedText(c, label, r.x + r.w / 2, r.y + r.h / 2 + 1, Math.max(1, Math.min(r.h * 0.04, 2.5)), 'center');
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  private fillClamped(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number) {
    if (c.measureText(text).width <= maxW) { c.fillText(text, x, y); return; }
    let s = text;
    while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    c.fillText(s + '…', x, y);
  }

  // ============================================================================
  // LIVE LOADOUT WIREFRAME — the centrepiece. A green-neon orthographic tank
  // schematic whose modules + leader-line callouts update as the equipped
  // ordnance / gadget change.
  // ============================================================================
  private drawLoadoutWireframe(
    c: CanvasRenderingContext2D, r: Rect, profile: PlayerProfile, forge: ForgeState, t: number
  ) {
    const B = BLUEPRINT_THEME;
    const ord = ORDNANCE_CATALOG.find(o => o.type === profile.equippedPowerWeapon) ?? ORDNANCE_CATALOG[0];
    const gad = GADGET_CATALOG.find(g => g.type === profile.equippedGadget) ?? GADGET_CATALOG[0];
    const ordAccent = this.blueprintAccent(ord.color, false, false);
    const gadAccent = BLUEPRINT_THEME.cyan;
    const ordRgb = this.hexToRgb(ordAccent);
    const gadRgb = this.hexToRgb(gadAccent);
    const flash = forge.confirmTimer > 0 ? Math.max(0, forge.confirmTimer / 0.5) : 0;

    c.save();
    // frame
    c.fillStyle = 'rgba(4,10,8,0.55)';
    this.roundRect(c, r.x, r.y, r.w, r.h, 8); c.fill();
    c.strokeStyle = B.panelStroke; c.lineWidth = 1;
    this.roundRect(c, r.x, r.y, r.w, r.h, 8); c.stroke();
    this.cornerTicks(c, r, 16, B.panelStrokeBright);

    // header strip
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = `700 ${Math.max(11, r.w * 0.026)}px ${B.monoFont}`;
    c.fillStyle = B.greenHex;
    c.fillText('LIVE SCHEMATIC', r.x + r.w * 0.04, r.y + r.h * 0.05);
    c.textAlign = 'right';
    c.fillStyle = B.textDim;
    c.fillText("CHASSIS: SATAN'S CHARIOT", r.x + r.w * 0.96, r.y + r.h * 0.05);
    c.textAlign = 'left';

    // clip drawing area for scan sweep
    const innerY = r.y + r.h * 0.09;
    const innerH = r.h * 0.66;
    const cx = r.x + r.w * 0.5;
    const cyc = innerY + innerH * 0.5;
    const unit = Math.min(r.w, innerH) * 0.5;

    // ---- scan sweep ----
    c.save();
    c.beginPath(); c.rect(r.x + 2, innerY, r.w - 4, innerH); c.clip();
    const sweepY = innerY + ((t * 0.18) % 1) * innerH;
    const sg = c.createLinearGradient(0, sweepY - 26, 0, sweepY + 26);
    sg.addColorStop(0, 'rgba(57,255,138,0)');
    sg.addColorStop(0.5, `rgba(${B.green},0.18)`);
    sg.addColorStop(1, 'rgba(57,255,138,0)');
    c.fillStyle = sg;
    c.fillRect(r.x + 2, sweepY - 26, r.w - 4, 52);
    c.strokeStyle = `rgba(${B.green},0.5)`; c.lineWidth = 1;
    c.beginPath(); c.moveTo(r.x + 2, sweepY); c.lineTo(r.x + r.w - 2, sweepY); c.stroke();

    // ---- player tank wireframe (top-down) ----
    // The silhouette deliberately follows the live player model: broad twin
    // treads, a tapered central hull, rear engine deck, turret ring and a long
    // forward cannon. It reads as a tank first, not as an abstract blueprint.
    c.translate(cx, cyc);
    const hullW = unit * 0.68, hullH = unit * 0.84;
    const treadW = unit * 0.19;
    const treadGap = unit * 0.04;
    c.lineJoin = 'round';
    c.lineCap = 'round';
    // Soft ghost plate gives the laser lines a little depth without becoming a
    // filled cartoon model.
    c.fillStyle = 'rgba(22,52,35,0.2)';
    c.beginPath();
    c.moveTo(-hullW * 0.34, -hullH * 0.5); c.lineTo(hullW * 0.34, -hullH * 0.5);
    c.lineTo(hullW * 0.5, -hullH * 0.3); c.lineTo(hullW * 0.5, hullH * 0.37);
    c.lineTo(hullW * 0.3, hullH * 0.5); c.lineTo(-hullW * 0.3, hullH * 0.5);
    c.lineTo(-hullW * 0.5, hullH * 0.37); c.lineTo(-hullW * 0.5, -hullH * 0.3);
    c.closePath(); c.fill();
    // treads: long armored blocks with repeated cleats
    c.strokeStyle = `rgba(${B.green},0.78)`; c.lineWidth = 1.6;
    for (const sgn of [-1, 1]) {
      const tx = sgn * (hullW / 2 + treadW / 2 + treadGap);
      this.roundRect(c, tx - treadW / 2, -hullH / 2, treadW, hullH, 5);
      c.stroke();
      c.strokeStyle = `rgba(${B.green},0.4)`; c.lineWidth = 1;
      const rungs = 10;
      c.beginPath();
      for (let i = 1; i < rungs; i++) {
        const yy = -hullH / 2 + (hullH / rungs) * i;
        c.moveTo(tx - treadW / 2, yy); c.lineTo(tx + treadW / 2, yy);
      }
      c.stroke();
      c.strokeStyle = `rgba(${B.green},0.8)`; c.lineWidth = 1.5;
      c.beginPath();
      c.arc(tx, -hullH * 0.35, treadW * 0.23, 0, Math.PI * 2);
      c.arc(tx, hullH * 0.34, treadW * 0.23, 0, Math.PI * 2); c.stroke();
    }
    // tapered hull and sloped glacis
    c.strokeStyle = B.greenHex;
    c.shadowColor = B.greenGlow; c.shadowBlur = 8;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-hullW * 0.32, -hullH * 0.5);
    c.lineTo(hullW * 0.32, -hullH * 0.5);
    c.lineTo(hullW * 0.47, -hullH * 0.28);
    c.lineTo(hullW * 0.43, hullH * 0.28);
    c.lineTo(hullW * 0.27, hullH * 0.5);
    c.lineTo(-hullW * 0.27, hullH * 0.5);
    c.lineTo(-hullW * 0.43, hullH * 0.28);
    c.lineTo(-hullW * 0.47, -hullH * 0.28);
    c.closePath();
    c.stroke();
    c.shadowBlur = 0;
    // armor seams and rear engine deck
    c.strokeStyle = `rgba(${B.green},0.3)`; c.lineWidth = 1;
    c.beginPath(); c.moveTo(0, -hullH * 0.48); c.lineTo(0, hullH * 0.48);
    c.moveTo(-hullW * 0.38, hullH * 0.26); c.lineTo(hullW * 0.38, hullH * 0.26); c.stroke();
    c.strokeStyle = `rgba(${B.green},0.55)`;
    for (const ex of [-1, 1]) {
      this.roundRect(c, ex * hullW * 0.17 - unit * 0.045, hullH * 0.29, unit * 0.09, hullH * 0.13, 2); c.stroke();
    }
    // turret ring + angular turret cheeks
    const turR = unit * 0.27;
    c.strokeStyle = `rgba(${gadRgb},0.9)`; c.lineWidth = 1.8;
    c.shadowColor = `rgba(${gadRgb},0.5)`; c.shadowBlur = 10;
    c.beginPath(); c.arc(0, 0, turR, 0, Math.PI * 2); c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = `rgba(${gadRgb},0.45)`; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, turR * 0.62, 0, Math.PI * 2); c.stroke();
    c.beginPath();
    c.moveTo(-turR * 0.78, turR * 0.42); c.lineTo(-turR * 0.55, turR * 0.84);
    c.lineTo(turR * 0.55, turR * 0.84); c.lineTo(turR * 0.78, turR * 0.42); c.stroke();
    // long forward barrel and muzzle brake
    const barL = unit * 0.72, barW2 = unit * 0.095;
    c.fillStyle = `rgba(${ordRgb},0.16)`;
    c.strokeStyle = `rgba(${ordRgb},0.95)`; c.lineWidth = 2;
    c.shadowColor = `rgba(${ordRgb},0.55)`; c.shadowBlur = 10;
    this.roundRect(c, -barW2 / 2, -turR - barL, barW2, barL + turR * 0.45, 2);
    c.fill(); c.stroke();
    c.lineWidth = 1;
    c.beginPath(); c.moveTo(-barW2 * 0.85, -turR - barL * 0.82); c.lineTo(barW2 * 0.85, -turR - barL * 0.82); c.stroke();
    // muzzle glow (pulses; flares on confirm)
    const mpulse = 0.5 + 0.5 * Math.sin(t * 3);
    c.fillStyle = `rgba(${ordRgb},${0.4 + mpulse * 0.3 + flash * 0.3})`;
    c.beginPath(); c.arc(0, -turR - barL, barW2 * (0.9 + flash), 0, Math.PI * 2); c.fill();
    c.shadowBlur = 0;
    // ordnance icon on the turret
    c.font = `${turR * 0.9}px ${B.displayFont}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = ordAccent;
    c.fillText(ord.icon, 0, 1);
    c.restore(); // end clip + translate

    // ---- leader-line callouts (drawn in panel space) ----
    // ORDNANCE callout (upper-left)
    const ordAnchor = { x: cx - unit * 0.05, y: cyc - unit * 0.62 };
    this.drawCallout(c, r, ordAnchor, 'left', innerY, 'ORDNANCE', ord.name, ord.icon, ordAccent,
      ord.endgameLocked ? 'SEALED' : 'ARMED', flash);
    // GADGET callout (lower-right)
    this.drawCallout(c, r, { x: cx + unit * 0.28, y: cyc + unit * 0.05 }, 'right', innerY,
      'FIELD GADGET', gad.name, gad.icon, gadAccent, gad.keyHint, 0);

    // ---- module readout strip (bottom) ----
    const stripY = r.y + r.h * 0.82;
    const stripH = r.h * 0.14;
    this.drawReadoutStrip(c, r.x + r.w * 0.04, stripY, r.w * 0.92, stripH, ord, gad);

    c.restore();
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }

  private drawCallout(
    c: CanvasRenderingContext2D, r: Rect, anchor: { x: number; y: number },
    side: 'left' | 'right', topLimit: number,
    label: string, name: string, icon: string, colorHex: string, tag: string, flash: number
  ) {
    const B = BLUEPRINT_THEME;
    const rgb = this.hexToRgb(colorHex);
    const boxW = Math.min(r.w * 0.3, 210);
    const boxH = Math.max(38, r.h * 0.13);
    const gap = r.w * 0.06;
    const boxX = side === 'left' ? r.x + r.w * 0.03 : r.x + r.w * 0.97 - boxW;
    const boxY = side === 'left' ? topLimit + r.h * 0.02 : topLimit + r.h * 0.42;
    // leader line: anchor -> elbow -> box
    const bx = side === 'left' ? boxX + boxW : boxX;
    const by = boxY + boxH / 2;
    c.strokeStyle = `rgba(${rgb},0.7)`; c.lineWidth = 1.2;
    c.setLineDash([4, 3]);
    c.beginPath();
    c.moveTo(anchor.x, anchor.y);
    const elbowX = (anchor.x + bx) / 2;
    c.lineTo(elbowX, anchor.y);
    c.lineTo(elbowX, by);
    c.lineTo(bx, by);
    c.stroke();
    c.setLineDash([]);
    // anchor dot
    c.fillStyle = colorHex;
    c.beginPath(); c.arc(anchor.x, anchor.y, 3, 0, Math.PI * 2); c.fill();
    // box
    c.fillStyle = 'rgba(4,10,8,0.9)';
    this.roundRect(c, boxX, boxY, boxW, boxH, 5); c.fill();
    c.strokeStyle = flash > 0 ? B.amber : `rgba(${rgb},0.8)`;
    c.lineWidth = flash > 0 ? 2 : 1.2;
    if (flash > 0) { c.shadowColor = B.amberGlow; c.shadowBlur = 12 * flash; }
    this.roundRect(c, boxX, boxY, boxW, boxH, 5); c.stroke();
    c.shadowBlur = 0;
    // content
    const pad = boxW * 0.06;
    c.textAlign = 'left'; c.textBaseline = 'middle';
    c.font = `${boxH * 0.5}px ${B.displayFont}`;
    c.fillStyle = colorHex;
    c.fillText(icon, boxX + pad, boxY + boxH * 0.5);
    const tx = boxX + pad + boxH * 0.55;
    c.font = `600 ${Math.max(8, boxH * 0.22)}px ${B.monoFont}`;
    c.fillStyle = B.textDim;
    c.fillText(label, tx, boxY + boxH * 0.3);
    c.font = `700 ${Math.max(11, boxH * 0.33)}px ${B.displayFont}`;
    c.fillStyle = B.textPrimary;
    this.fillClamped(c, name, tx, boxY + boxH * 0.62, boxW - (tx - boxX) - pad);
    c.font = `600 ${Math.max(7, boxH * 0.2)}px ${B.monoFont}`;
    c.fillStyle = `rgba(${rgb},0.9)`;
    c.fillText(tag, tx, boxY + boxH * 0.86);
    c.textBaseline = 'alphabetic';
  }

  private drawReadoutStrip(
    c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, ord: any, gad: any
  ) {
    const B = BLUEPRINT_THEME;
    const cells = [
      { k: 'ORDNANCE', v: ord.name, col: this.blueprintAccent(ord.color, false, false) },
      { k: 'RARITY', v: ord.rarity, col: B.greenHex },
      { k: 'GADGET', v: gad.name, col: BLUEPRINT_THEME.cyan },
      { k: 'CONTROL', v: gad.keyHint, col: B.cyan },
    ];
    const cw = w / cells.length;
    for (let i = 0; i < cells.length; i++) {
      const cxs = x + i * cw;
      if (i > 0) {
        c.strokeStyle = B.panelStroke; c.lineWidth = 1;
        c.beginPath(); c.moveTo(cxs, y + h * 0.15); c.lineTo(cxs, y + h * 0.85); c.stroke();
      }
      c.textAlign = 'left';
      c.font = `600 ${Math.max(7, h * 0.22)}px ${B.monoFont}`;
      c.fillStyle = B.textDim;
      c.fillText(cells[i].k, cxs + cw * 0.06, y + h * 0.36);
      c.font = `700 ${Math.max(9, h * 0.3)}px ${B.displayFont}`;
      c.fillStyle = cells[i].col;
      this.fillClamped(c, cells[i].v, cxs + cw * 0.06, y + h * 0.74, cw * 0.9);
    }
  }

  /** Draw text with manual letter spacing. align: 'center' (default) or 'left' */
  private drawSpacedText(
    c: CanvasRenderingContext2D, text: string, x: number, y: number,
    spacing: number, align: 'center' | 'left' = 'center'
  ) {
    const chars = text.split('');
    const prevAlign = c.textAlign;
    c.textAlign = 'left';
    let total = 0;
    for (const ch of chars) total += c.measureText(ch).width + spacing;
    total -= spacing;
    let cx = align === 'center' ? x - total / 2 : x;
    for (const ch of chars) {
      c.fillText(ch, cx, y);
      cx += c.measureText(ch).width + spacing;
    }
    c.textAlign = prevAlign;
  }


  /** Rounded rectangle helper */
  private roundRect(
    c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number
  ) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.arcTo(x + w, y, x + w, y + r, r);
    c.lineTo(x + w, y + h - r);
    c.arcTo(x + w, y + h, x + w - r, y + h, r);
    c.lineTo(x + r, y + h);
    c.arcTo(x, y + h, x, y + h - r, r);
    c.lineTo(x, y + r);
    c.arcTo(x, y, x + r, y, r);
    c.closePath();
  }

  // SUPPORT THE CREATOR plate (Command Deck, link only). Same milled steel
  // fascia + amber hover edge as the ops plates, but compact, no hazard stripe
  // or scan sweep (DEPLOY stays the hero). Its accent is a small bite-red
  // heart-with-a-bite-taken emblem that warms + pulses only on hover.
  private drawSupportPlate(
    c: CanvasRenderingContext2D, r: UIRect, prev: UIRect | undefined,
    hovered: boolean, labelPx: number, subPx: number, amber: string,
  ) {
    const F = FORGE_THEME;
    const { x, y, w, h } = r;

    // Incised seam between SYSTEMS and this plate: it reads as its own bay.
    if (prev) {
      const seamY = Math.round((prev.y + prev.h + y) / 2);
      c.save();
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(0,0,0,0.55)';
      c.beginPath(); c.moveTo(x, seamY); c.lineTo(x + w, seamY); c.stroke();
      c.strokeStyle = 'rgba(150,170,160,0.14)';
      c.beginPath(); c.moveTo(x, seamY + 1); c.lineTo(x + w, seamY + 1); c.stroke();
      c.restore();
    }

    this.drawSteelPlate(c, x, y, w, h, { hovered, primary: false, accent: hovered ? amber : SUPPORT_ACCENT });

    // Powered edge on hover only (same amber stroke language as the ops plates),
    // plus a soft bite-red under-glow so the plate warms rather than flashes.
    if (hovered) {
      const gp = 0.5 + Math.sin(this.time * 4.5) * 0.5;
      c.save();
      c.shadowColor = SUPPORT_ACCENT;
      c.shadowBlur = 8 + gp * 8;
      c.lineWidth = 2.2;
      c.strokeStyle = amber;
      this.roundRect(c, x, y, w, h, 7); c.stroke();
      c.restore();
    }

    // Left accent bar: dim bite-red at rest, amber pulse on hover.
    c.save();
    c.globalAlpha = hovered ? 0.7 + Math.sin(this.time * 6) * 0.3 : 0.55;
    c.fillStyle = hovered ? amber : SUPPORT_ACCENT;
    this.roundRect(c, x + 5, y + 8, 3.5, Math.max(6, h - 16), 2); c.fill();
    c.restore();

    // Heart-bite emblem: a heart with a scalloped bite clipped out of its upper right.
    const hs = Math.max(9, Math.min(h * 0.26, 15));
    const hx = x + 34;
    const hy = y + h / 2;
    const beat = hovered ? 1 + Math.max(0, Math.sin(this.time * 7)) * 0.1 : 1;
    c.save();
    c.translate(hx, hy);
    c.scale(beat, beat);
    c.beginPath();
    c.rect(-hs * 2, -hs * 2, hs * 4, hs * 4);
    c.arc(hs * 0.95, -hs * 0.62, hs * 0.42, 0, Math.PI * 2);
    c.moveTo(hs * 0.62 + hs * 0.22, -hs * 0.18);
    c.arc(hs * 0.62, -hs * 0.18, hs * 0.22, 0, Math.PI * 2);
    c.clip('evenodd');
    c.beginPath();
    c.moveTo(0, hs * 0.85);
    c.bezierCurveTo(-hs * 1.1, hs * 0.05, -hs * 1.05, -hs * 0.95, 0, -hs * 0.38);
    c.bezierCurveTo(hs * 1.05, -hs * 0.95, hs * 1.1, hs * 0.05, 0, hs * 0.85);
    c.closePath();
    c.fillStyle = SUPPORT_ACCENT;
    c.globalAlpha = hovered ? 1 : 0.72;
    if (hovered) { c.shadowColor = SUPPORT_ACCENT; c.shadowBlur = 10; }
    c.fill();
    c.restore();

    // Stencil label + subtext (subtext drops on very short plates so it never clips).
    const labelX = x + 58;
    const showSub = h >= 40;
    const lp = labelPx * 0.86;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.fillStyle = hovered ? '#FFE8A8' : F.textSecondary;
    c.font = `800 ${lp}px ${F.displayFont}`;
    (c as any).letterSpacing = '2px';
    c.fillText(SUPPORT_MENU_PLATE.label, labelX, showSub ? y + h / 2 - 2 : y + h / 2 + lp * 0.32);
    (c as any).letterSpacing = '0px';
    if (showSub) {
      c.fillStyle = F.textDim;
      c.font = `600 ${subPx}px ${F.displayFont}`;
      c.fillText(SUPPORT_MENU_PLATE.sub, labelX, y + h / 2 + subPx + 3);
    }

    // External-link chevron (same chevron language, bite-red at rest).
    const chevDx = hovered ? 3 + Math.sin(this.time * 7) * 2.5 : 0;
    c.textAlign = 'right';
    c.fillStyle = hovered ? amber : 'rgba(255,59,59,0.4)';
    c.font = `800 ${Math.max(18, h * 0.34)}px ${F.displayFont}`;
    c.fillText('›', x + w - 20 + chevDx, y + h / 2 + h * 0.12);
    c.textAlign = 'left';
  }

  // A single milled steel fascia plate for the command deck buttons: a vertical
  // graphite gradient body, a bevel highlight along the top edge, an emboss
  // shadow along the bottom, and four corner bolts. Cold iron with a faint
  // green/amber powered tint when the plate is the hero or hovered.
  private drawSteelPlate(
    c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
    opts: { hovered?: boolean; primary?: boolean; accent?: string } = {}
  ) {
    const { hovered = false, primary = false } = opts;
    const rad = 7;
    c.save();
    // Body gradient — graphite, slightly warmer when hovered.
    const g = c.createLinearGradient(x, y, x, y + h);
    if (hovered) {
      g.addColorStop(0, '#2a2a24');
      g.addColorStop(0.5, '#201f1a');
      g.addColorStop(1, '#141310');
    } else if (primary) {
      g.addColorStop(0, '#242a26');
      g.addColorStop(0.5, '#191d1a');
      g.addColorStop(1, '#0f1210');
    } else {
      g.addColorStop(0, '#20211f');
      g.addColorStop(0.5, '#171816');
      g.addColorStop(1, '#0d0e0d');
    }
    this.roundRect(c, x, y, w, h, rad);
    c.fillStyle = g;
    c.fill();
    // Top bevel highlight
    c.beginPath();
    c.moveTo(x + rad, y + 1.2);
    c.lineTo(x + w - rad, y + 1.2);
    c.strokeStyle = 'rgba(190,205,195,0.10)';
    c.lineWidth = 1;
    c.stroke();
    // Bottom emboss shadow
    c.beginPath();
    c.moveTo(x + rad, y + h - 1.2);
    c.lineTo(x + w - rad, y + h - 1.2);
    c.strokeStyle = 'rgba(0,0,0,0.5)';
    c.stroke();
    // Base rim
    this.roundRect(c, x, y, w, h, rad);
    c.strokeStyle = 'rgba(0,0,0,0.55)';
    c.lineWidth = 1;
    c.stroke();
    // Corner bolts
    const inset = 9;
    const br = Math.max(2.2, h * 0.045);
    this.drawBolt(c, x + inset, y + inset, br);
    this.drawBolt(c, x + w - inset, y + inset, br);
    this.drawBolt(c, x + inset, y + h - inset, br);
    this.drawBolt(c, x + w - inset, y + h - inset, br);
    c.restore();
  }

  // A recessed hex/round bolt head with a top catch-light.
  private drawBolt(c: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fillStyle = '#2b2c29';
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = 'rgba(0,0,0,0.6)';
    c.stroke();
    // catch-light
    c.beginPath();
    c.arc(cx - r * 0.3, cy - r * 0.3, r * 0.35, 0, Math.PI * 2);
    c.fillStyle = 'rgba(200,210,200,0.22)';
    c.fill();
    c.restore();
  }

  // Diagonal hazard stripes clipped to a narrow channel — amber/black, brighter
  // when hovered. Marks the hero DEPLOY plate as the primary action.
  private drawHazardStripe(
    c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hovered = false
  ) {
    c.save();
    this.roundRect(c, x, y, w, h, 2);
    c.clip();
    c.fillStyle = 'rgba(10,10,8,0.9)';
    c.fillRect(x, y, w, h);
    const amber = hovered ? '#FFB703' : 'rgba(255,183,3,0.75)';
    const step = 10;
    c.strokeStyle = amber;
    c.lineWidth = 5;
    const phase = (this.time * 14) % (step * 2);
    for (let d = -h - step * 2; d < w + h; d += step * 2) {
      c.beginPath();
      c.moveTo(x + d + phase, y + h);
      c.lineTo(x + d + phase + h, y);
      c.stroke();
    }
    c.restore();
  }

  // ========================
  // NODE MAP
  // ========================

  drawLevelList(
    nm: NodeMapState,
    engageBox: { x: number; y: number; w: number; h: number } | null,
    backBox: { x: number; y: number; w: number; h: number } | null,
    player: Player,
    mapHoverIndex: number
  ) {
    const c = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const time = this.time;
    const G = GAME_CONSTANTS;
    const colors = G.NODE_COLORS as Record<string, string>;
    const icons = G.NODE_ICONS as Record<string, string>;
    const t = UI_THEME;

    // === BACKGROUND — deep descent atmosphere ===
    const bgGrad = c.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, w * 0.9);
    bgGrad.addColorStop(0, '#120800');
    bgGrad.addColorStop(0.5, '#0A0404');
    bgGrad.addColorStop(1, '#030101');
    c.fillStyle = bgGrad;
    c.fillRect(0, 0, w, h);

    // Grid overlay
    c.globalAlpha = 0.02;
    c.strokeStyle = '#FF4500';
    c.lineWidth = 1;
    const gridDrift = (time * 4) % 50;
    for (let gx = -50 + gridDrift; gx < w + 50; gx += 50) {
      c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, h); c.stroke();
    }
    for (let gy = -50 + gridDrift; gy < h + 50; gy += 50) {
      c.beginPath(); c.moveTo(0, gy); c.lineTo(w, gy); c.stroke();
    }
    c.globalAlpha = 1;

    // Vignette
    const vig = c.createRadialGradient(w / 2, h * 0.4, w * 0.15, w / 2, h * 0.4, w * 0.8);
    vig.addColorStop(0, 'transparent');
    vig.addColorStop(0.6, 'rgba(0,0,0,0.2)');
    vig.addColorStop(1, 'rgba(0,0,0,0.85)');
    c.fillStyle = vig;
    c.fillRect(0, 0, w, h);

    // === BACK BUTTON (top-left) ===
    if (backBox) {
      const bb = backBox;
      const bbHover = mapHoverIndex === 100;
      const bbHp = this.easeHover('mapBack', bbHover);
      const bbPress = this.easePress('mapBack', bbHover); // U16 — depress on hold
      const bbPdy = bbPress * 2;
      c.fillStyle = `rgba(60, 10, 10, ${0.3 + bbHp * 0.3})`;
      this.roundRect(c, bb.x, bb.y + bbPdy, bb.w, bb.h, 4);
      c.fill();
      c.strokeStyle = `rgba(200, 50, 40, ${0.3 + bbHp * 0.4})`;
      c.lineWidth = 1;
      this.roundRect(c, bb.x, bb.y + bbPdy, bb.w, bb.h, 4);
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold 12px ${t.fontFamily}`;
      c.fillStyle = `rgba(255,255,255,${0.4 + bbHp * 0.4})`;
      c.fillText('← FORGE', bb.x + bb.w / 2, bb.y + bb.h / 2 + bbPdy);
    }

    // === TITLE ===
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.font = `bold 36px ${t.titleFont}`;
    (c as any).letterSpacing = '4px';
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillText('DESCENT INTO HELL', w / 2 + 2, h * G.MAP_TITLE_Y + 2);
    c.fillStyle = '#FF4500';
    c.shadowColor = 'rgba(255,69,0,0.8)';
    c.shadowBlur = 25;
    c.fillText('DESCENT INTO HELL', w / 2, h * G.MAP_TITLE_Y);
    c.shadowBlur = 0;
    (c as any).letterSpacing = '0px';

    // Progress subtitle
    c.font = `600 13px ${t.bodyFont}`;
    c.fillStyle = 'rgba(255,215,0,0.5)';
    c.fillText(`LEVEL ${nm.currentLayer + 1} OF ${nm.totalLayers}`, w / 2, h * G.MAP_TITLE_Y + 22);

    // === PLAYER STATUS BAR (top-right) ===
    c.textAlign = 'right';
    c.textBaseline = 'top';
    c.font = `600 13px ${t.bodyFont}`;
    c.fillStyle = '#FF4444';
    c.fillText(`❤ ${player.hp}/${player.maxHp}`, w - 24, 16);
    c.fillStyle = '#FFA500';
    c.fillText(`💣 ${player.hellstormAmmo}/${player.hellstormMaxAmmo}`, w - 24, 34);

    // === NODE STRIP — vertical list with enhanced cards ===
    const stripTop = h * G.MAP_STRIP_Y;
    const stripH = h * G.MAP_STRIP_H;
    const cardH = Math.min(stripH / nm.totalLayers, 58);
    const cardW = Math.min(w * 0.75, 620);
    const cardX = (w - cardW) / 2;

    // Vertical connector rail
    const railX = cardX + 28;
    c.strokeStyle = 'rgba(255,69,0,0.12)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(railX, stripTop + cardH * 0.5);
    c.lineTo(railX, stripTop + (nm.totalLayers - 1) * cardH + cardH * 0.5);
    c.stroke();

    // Progress overlay on rail
    if (nm.currentLayer > 0) {
      const progGrad = c.createLinearGradient(railX, stripTop, railX, stripTop + (nm.currentLayer - 1) * cardH + cardH * 0.5);
      progGrad.addColorStop(0, 'rgba(255,215,0,0.6)');
      progGrad.addColorStop(1, 'rgba(255,140,0,0.3)');
      c.strokeStyle = progGrad;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(railX, stripTop + cardH * 0.5);
      c.lineTo(railX, stripTop + (nm.currentLayer - 1) * cardH + cardH * 0.5);
      c.stroke();
    }

    // Draw each level node
    for (let i = 0; i < nm.totalLayers; i++) {
      const node = nm.nodes[i];
      const cy = stripTop + i * cardH;
      const isCurrent = i === nm.currentLayer;
      const isCompleted = node.completed;
      const isFuture = i > nm.currentLayer;
      const nodeColor = colors[node.type] || '#FF4500';
      const icon = icons[node.type] || '⚔';

      const alpha = isCompleted ? 0.4 : isFuture ? 0.2 : 1.0;
      c.globalAlpha = alpha;

      // Card background for current level
      if (isCurrent) {
        c.globalAlpha = 1.0;
        // Glowing card
        const cardGlow = c.createLinearGradient(cardX, cy, cardX + cardW, cy);
        cardGlow.addColorStop(0, 'rgba(255,69,0,0.0)');
        cardGlow.addColorStop(0.05, `rgba(255,69,0,0.06)`);
        cardGlow.addColorStop(0.5, `rgba(255,69,0,0.1)`);
        cardGlow.addColorStop(0.95, `rgba(255,69,0,0.06)`);
        cardGlow.addColorStop(1, 'rgba(255,69,0,0.0)');
        c.fillStyle = cardGlow;
        this.roundRect(c, cardX + 6, cy + 2, cardW - 12, cardH - 4, 5);
        c.fill();

        // Active border with pulsing glow
        c.strokeStyle = nodeColor;
        c.lineWidth = 1.5;
        c.shadowColor = nodeColor;
        c.shadowBlur = 10 + Math.sin(time * 4) * 4;
        this.roundRect(c, cardX + 6, cy + 2, cardW - 12, cardH - 4, 5);
        c.stroke();
        c.shadowBlur = 0;
      }

      // Node marker circle
      const markerR = 11;
      c.beginPath();
      c.arc(railX, cy + cardH / 2, markerR, 0, Math.PI * 2);
      if (isCompleted) {
        c.fillStyle = '#222';
        c.fill();
        c.strokeStyle = '#444';
      } else if (isCurrent) {
        c.globalAlpha = 1.0;
        c.fillStyle = nodeColor;
        c.fill();
        c.strokeStyle = '#FFD700';
        // Pulse ring
        c.shadowColor = nodeColor;
        c.shadowBlur = 8;
      } else {
        c.fillStyle = '#111';
        c.fill();
        c.strokeStyle = 'rgba(255,69,0,0.15)';
      }
      c.lineWidth = 2;
      c.stroke();
      c.shadowBlur = 0;

      // Marker icon
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (isCompleted) {
        c.font = `bold 13px sans-serif`;
        c.fillStyle = '#00FF88';
        c.fillText('✓', railX, cy + cardH / 2 + 1);
      } else {
        c.font = `${markerR * 1.1}px serif`;
        c.fillStyle = isCurrent ? '#FFF' : 'rgba(255,255,255,0.3)';
        c.fillText(icon, railX, cy + cardH / 2 + 1);
      }

      // Level number
      const textX = cardX + 56;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.font = `bold 10px ${t.bodyFont}`;
      (c as any).letterSpacing = '2px';
      c.fillStyle = isCurrent ? 'rgba(255,215,0,0.7)' : 'rgba(255,255,255,0.25)';
      c.fillText(`LEVEL ${i + 1}`, textX, cy + cardH / 2 - 10);
      (c as any).letterSpacing = '0px';

      // Level label
      c.font = `bold 16px ${t.titleFont}`;
      c.fillStyle = isCompleted ? '#444' : isCurrent ? nodeColor : 'rgba(255,255,255,0.3)';
      c.fillText(node.label, textX, cy + cardH / 2 + 7);

      // Subtitle on current
      if (isCurrent && node.subtitle) {
        c.font = `italic 10px ${t.bodyFont}`;
        c.fillStyle = 'rgba(255,255,255,0.35)';
        c.fillText(node.subtitle, textX, cy + cardH / 2 + 22);
      }

      // Right-side info
      c.textAlign = 'right';
      const infoX = cardX + cardW - 20;
      if (node.type === NodeType.REST) {
        c.font = `500 12px ${t.bodyFont}`;
        c.fillStyle = isCompleted ? '#333' : '#00FF88';
        c.fillText('HEAL + AMMO', infoX, cy + cardH / 2);
      }

      c.globalAlpha = 1.0;
    }

    // Encounter composition summary hidden; retain the engage/rest action.
    const curNode = nm.currentLayer < nm.totalLayers ? nm.nodes[nm.currentLayer] : null;

    // === ENGAGE / REST BUTTON ===
    if (engageBox && curNode) {
      const eb = engageBox;
      const nodeColor = colors[curNode.type] || '#FF4500';
      const engHover = mapHoverIndex === 0;
      const ehp = this.easeHover('mapEngage', engHover);
      const press = this.easePress('mapEngage', engHover); // U16 — depress on hold
      const pdy = press * 2;

      // Button grow on hover (recoils inward while pressed)
      const grow = ehp * 4 - press * 1.5;
      const bx = eb.x - grow;
      const by = eb.y - grow * 0.5 + pdy;
      const bw = eb.w + grow * 2;
      const bh = eb.h + grow;

      // Glow (dampened while pressed)
      c.shadowColor = nodeColor;
      c.shadowBlur = (18 + Math.sin(time * 5) * 6 + ehp * 10) * (1 - press * 0.5);

      // Button fill gradient
      const btnGrad = c.createLinearGradient(bx, by, bx + bw, by);
      btnGrad.addColorStop(0, nodeColor);
      btnGrad.addColorStop(0.5, this.lightenColor(nodeColor, 0.15));
      btnGrad.addColorStop(1, nodeColor);
      c.fillStyle = btnGrad;
      this.roundRect(c, bx, by, bw, bh, 8);
      c.fill();
      c.shadowBlur = 0;

      // Border highlight
      c.strokeStyle = `rgba(255,255,255,${0.2 + ehp * 0.2})`;
      c.lineWidth = 1.5;
      this.roundRect(c, bx, by, bw, bh, 8);
      c.stroke();

      // Corner accents
      const cl = G.CORNER_ACCENT_LENGTH;
      c.strokeStyle = '#FFF';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(bx, by + cl); c.lineTo(bx, by); c.lineTo(bx + cl, by); c.stroke();
      c.beginPath(); c.moveTo(bx + bw - cl, by); c.lineTo(bx + bw, by); c.lineTo(bx + bw, by + cl); c.stroke();
      c.beginPath(); c.moveTo(bx, by + bh - cl); c.lineTo(bx, by + bh); c.lineTo(bx + cl, by + bh); c.stroke();
      c.beginPath(); c.moveTo(bx + bw - cl, by + bh); c.lineTo(bx + bw, by + bh); c.lineTo(bx + bw, by + bh - cl); c.stroke();

      // Label
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `bold ${22 + ehp * 2}px ${t.titleFont}`;
      (c as any).letterSpacing = `${2 + ehp * 2}px`;
      c.fillStyle = '#FFF';
      const btnLabel = curNode.type === NodeType.REST ? 'REST & RECOVER' : 'ENGAGE';
      c.fillText(btnLabel, bx + bw / 2, by + bh / 2 + 1);
      (c as any).letterSpacing = '0px';
    }

    // Scanlines stripped for performance

    // Reset
    c.textBaseline = 'alphabetic';
    c.textAlign = 'left';
  }

  /** Tread marks — fading scorched-earth decals beneath the tank. Drawn on the
   *  floor layer (after the arena, before entities). Each mark is a short cleat
   *  oriented along the tank's travel direction; alpha fades over its lifetime. */

  /** Phase 4 — Scan pulse: expanding sonar ring + enemy highlights within radius. */
  drawScanPulse(
    pulseTimer: number, pulseDuration: number,
    originX: number, originY: number, maxRadius: number,
    enemies: Enemy[],
  ) {
    if (pulseTimer <= 0) return;
    const c = this.ctx;
    const t = pulseTimer / pulseDuration; // 1→0 as pulse progresses
    const progress = 1 - t; // 0→1
    const currentRadius = maxRadius * Math.min(1, progress * 1.2); // reaches full radius at ~83% time
    const [sx, sy] = this.worldToScreen(originX, originY);
    const screenR = currentRadius * this.zoom;

    // Expanding ring
    const ringAlpha = t * 0.7;
    c.save();
    c.beginPath();
    c.arc(sx, sy, screenR, 0, Math.PI * 2);
    c.strokeStyle = this.hexA('#2DD4BF', ringAlpha);
    c.lineWidth = 2 + t * 2;
    c.stroke();

    // Inner fill (faint sonar wash)
    const wash = c.createRadialGradient(sx, sy, 0, sx, sy, screenR);
    wash.addColorStop(0, this.hexA('#2DD4BF', 0.02 * t));
    wash.addColorStop(0.7, this.hexA('#2DD4BF', 0.06 * t));
    wash.addColorStop(1, this.hexA('#2DD4BF', 0));
    c.fillStyle = wash;
    c.beginPath();
    c.arc(sx, sy, screenR, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Highlight enemies within current scan radius
    const rSq = currentRadius * currentRadius;
    const markerPulse = 0.6 + 0.4 * Math.sin(this.time * 12);
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.x - originX;
      const dy = e.y - originY;
      if (dx * dx + dy * dy > rSq) continue;

      const [ex, ey] = this.worldToScreen(e.x, e.y);
      const markSize = 8 * this.zoom;
      c.save();
      c.translate(ex, ey - 20 * this.zoom);
      // Diamond marker above enemy
      c.rotate(Math.PI / 4);
      c.fillStyle = this.hexA('#2DD4BF', 0.5 * markerPulse * t);
      c.fillRect(-markSize / 2, -markSize / 2, markSize, markSize);
      c.strokeStyle = this.hexA('#2DD4BF', 0.8 * t);
      c.lineWidth = 1.2;
      c.strokeRect(-markSize / 2, -markSize / 2, markSize, markSize);
      c.restore();
    }
  }

  /** Phase 4 — Off-screen council indicators: directional arrows for councils not on screen. */
  drawOffscreenCouncils(councils: { x: number; y: number; state: string }[]) {
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const cx = cw / 2, cy = ch / 2;
    const edge = 46;
    const offPad = 36;
    const halfW = cw / 2 - edge, halfH = ch / 2 - edge;

    for (const council of councils) {
      if (council.state === 'CLEARED') continue;
      const [sx, sy] = this.worldToScreen(council.x, council.y);
      const onScreen = sx > offPad && sx < cw - offPad && sy > offPad && sy < ch - offPad;
      if (onScreen) continue;

      let dx = sx - cx, dy = sy - cy;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      const scale = Math.min(
        halfW / Math.max(1e-3, Math.abs(dx)),
        halfH / Math.max(1e-3, Math.abs(dy)),
      );
      const ax = cx + dx * scale;
      const ay = cy + dy * scale;

      const isActive = council.state === 'ACTIVE';
      const color = isActive ? '#FF4500' : '#FF8C00';
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (isActive ? 10 : 4));
      const ang = Math.atan2(dy, dx);
      const size = isActive ? 13 : 10;

      c.save();
      c.translate(ax, ay);
      // Halo
      const halo = c.createRadialGradient(0, 0, 0, 0, 0, size * 2.4);
      halo.addColorStop(0, this.hexA(color, 0.3 * pulse));
      halo.addColorStop(1, this.hexA(color, 0));
      c.fillStyle = halo;
      c.beginPath(); c.arc(0, 0, size * 2.4, 0, Math.PI * 2); c.fill();

      c.rotate(ang);
      // Skull-tipped arrowhead
      c.beginPath();
      c.moveTo(size, 0);
      c.lineTo(-size * 0.7, size * 0.72);
      c.lineTo(-size * 0.7, -size * 0.72);
      c.closePath();
      c.fillStyle = this.hexA(color, 0.5 + 0.5 * pulse);
      c.fill();
      c.lineWidth = isActive ? 2 : 1.4;
      c.strokeStyle = this.hexA(color, 0.9);
      c.stroke();

      // Skull icon at arrow center
      c.rotate(-ang); // reset rotation for text
      c.font = `${size}px sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = this.hexA('#FFFFFF', 0.7 * pulse);
      c.fillText('☠', 0, 0);
      c.restore();
    }
  }

  // ===================== PACKHUNTER RIG — Companion Drone, Support Beam, Holo Swarm, Crit Marks =====================

  /** Draw the companion drone orbiting the player. */
  drawPackDrone(px: number, py: number, droneState: PackDroneState, time: number) {
    const c = this.ctx;
    const angle = droneState.orbitAngle;
    const radius = 55; // orbit radius (visual)
    const dx = px + Math.cos(angle) * radius;
    const dy = py + Math.sin(angle) * radius;
    const [sx, sy] = this.worldToScreen(dx, dy);
    const s = this.zoom;
    const size = 10 * s;

    c.save();
    c.translate(sx, sy);
    c.rotate(angle + Math.PI / 2);

    // Drone body — angular diamond
    const isCrit = droneState.mode === PackDroneMode.CRIT_DART;
    const baseColor = isCrit ? '#FF6A00' : '#39FF8A'; // orange crit / green beam
    c.beginPath();
    c.moveTo(0, -size);
    c.lineTo(size * 0.6, 0);
    c.lineTo(0, size * 0.5);
    c.lineTo(-size * 0.6, 0);
    c.closePath();
    c.fillStyle = '#1a1c20';
    c.fill();
    c.strokeStyle = baseColor;
    c.lineWidth = 1.5 * s;
    c.stroke();

    // Core glow
    c.beginPath();
    c.arc(0, 0, 3 * s, 0, Math.PI * 2);
    c.fillStyle = baseColor;
    c.globalAlpha = 0.6 + Math.sin(time * 6) * 0.3;
    c.fill();
    c.globalAlpha = 1;

    // Switch flash
    if (droneState.switchFlash > 0) {
      c.beginPath();
      c.arc(0, 0, 14 * s * droneState.switchFlash, 0, Math.PI * 2);
      c.fillStyle = `rgba(255,106,0,${droneState.switchFlash * 0.5})`;
      c.fill();
    }

    c.restore();
  }

  /** Draw the support beam from drone to player. */
  drawSupportBeam(px: number, py: number, droneState: PackDroneState, time: number) {
    if (droneState.mode !== PackDroneMode.SUPPORT_BEAM) return;
    const c = this.ctx;
    const angle = droneState.orbitAngle;
    const radius = 55;
    const dx = px + Math.cos(angle) * radius;
    const dy = py + Math.sin(angle) * radius;
    const [sx, sy] = this.worldToScreen(dx, dy);
    const [spx, spy] = this.worldToScreen(px, py);

    c.save();
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(spx, spy);
    c.strokeStyle = `rgba(57,255,138,${0.25 + Math.sin(time * 8) * 0.15})`;
    c.lineWidth = 3 * this.zoom;
    c.setLineDash([6, 4]);
    c.stroke();
    c.setLineDash([]);
    c.restore();
  }

  /** Draw crit mark indicators on marked enemies. */
  drawCritMarks(marks: CritMark[], enemies: Enemy[]) {
    const c = this.ctx;
    const s = this.zoom;
    for (const mark of marks) {
      const e = enemies.find(en => en.id === mark.enemyId && en.alive);
      if (!e) continue;
      const [sx, sy] = this.worldToScreen(e.x, e.y);
      const r = (e.radius + 8) * s;
      // Orange crosshair ring
      c.save();
      c.beginPath();
      c.arc(sx, sy, r, 0, Math.PI * 2);
      c.strokeStyle = `rgba(255,106,0,${0.5 + (mark.timer % 1) * 0.3})`;
      c.lineWidth = 2 * s;
      c.setLineDash([4, 4]);
      c.stroke();
      c.setLineDash([]);
      // Small diamond at top
      c.beginPath();
      c.moveTo(sx, sy - r - 4 * s);
      c.lineTo(sx + 3 * s, sy - r);
      c.lineTo(sx, sy - r + 4 * s);
      c.lineTo(sx - 3 * s, sy - r);
      c.closePath();
      c.fillStyle = '#FF6A00';
      c.fill();
      c.restore();
    }
  }

  /** Draw active holo drones. */
  drawHoloDrones(drones: HoloDrone[]) {
    const c = this.ctx;
    const s = this.zoom;
    for (const h of drones) {
      const [sx, sy] = this.worldToScreen(h.x, h.y);
      const sz = 7 * s;
      c.save();
      c.translate(sx, sy);
      c.rotate(h.angle);
      c.globalAlpha = Math.min(1, h.life * 2); // fade out in last 0.5s
      // Translucent ghost triangle
      c.beginPath();
      c.moveTo(sz, 0);
      c.lineTo(-sz * 0.7, sz * 0.5);
      c.lineTo(-sz * 0.7, -sz * 0.5);
      c.closePath();
      c.fillStyle = 'rgba(255,106,0,0.25)';
      c.fill();
      c.strokeStyle = 'rgba(255,106,0,0.6)';
      c.lineWidth = 1.2 * s;
      c.stroke();
      // Muzzle flash
      if (h.flash > 0) {
        c.beginPath();
        c.arc(sz, 0, 5 * s, 0, Math.PI * 2);
        c.fillStyle = `rgba(255,180,60,${h.flash * 10})`;
        c.fill();
      }
      c.globalAlpha = 1;
      c.restore();
    }
  }

  // =====================================================
  // BEHEMOTH RIG — heavy siege visuals (homing missiles + HEAT/heavy-shotgun HUD)
  // =====================================================

  /** Entity layer — the homing missile salvo, each with a hot exhaust trail. */
  drawBehemothMissiles(missiles: BehemothMissile[]) {
    if (!missiles || missiles.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    for (const m of missiles) {
      const [sx, sy] = this.worldToScreen(m.x, m.y);
      const a = m.angle;
      const size = GAME_CONSTANTS.BEHEMOTH_ROCKET_SIZE * z;
      // smoke/heat trail from stored history
      if (m.trail && m.trail.length > 1) {
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < m.trail.length - 1; i++) {
          const t0 = m.trail[i];
          const alpha = Math.max(0, t0.a) * 0.5;
          if (alpha <= 0) continue;
          const [tx, ty] = this.worldToScreen(t0.x, t0.y);
          c.globalAlpha = alpha;
          c.fillStyle = i > m.trail.length - 4 ? 'rgba(255,210,120,1)' : 'rgba(255,120,30,1)';
          c.beginPath(); c.arc(tx, ty, (0.45 + i * 0.07) * size, 0, Math.PI * 2); c.fill();
        }
      }
      // bright exhaust flare
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.8;
      const fg = c.createLinearGradient(sx, sy, sx - Math.cos(a) * 3.4 * size, sy - Math.sin(a) * 3.4 * size);
      fg.addColorStop(0, 'rgba(255,235,150,0.95)');
      fg.addColorStop(1, 'rgba(255,110,0,0)');
      c.strokeStyle = fg;
      c.lineWidth = 0.65 * size;
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(sx - Math.cos(a) * 3.4 * size, sy - Math.sin(a) * 3.4 * size);
      c.stroke();
      // missile body
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.translate(sx, sy); c.rotate(a);
      c.fillStyle = '#3a2c12';
      c.fillRect(-1.0 * size, -0.4 * size, 2.0 * size, 0.8 * size);
      c.fillStyle = '#F0A020';
      c.beginPath();
      c.moveTo(1.0 * size, -0.4 * size); c.lineTo(1.7 * size, 0); c.lineTo(1.0 * size, 0.4 * size); c.closePath(); c.fill();
      c.fillStyle = '#7a5a1e';
      c.fillRect(-0.9 * size, -0.85 * size, 0.55 * size, 0.45 * size);
      c.fillRect(-0.9 * size, 0.4 * size, 0.55 * size, 0.45 * size);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.restore();
  }

  /** THORN rig — extreme-velocity rail rockets from the RAIL ROSE SALVO. Hot-pink
   *  body + white-hot exhaust streak + fading pink trail. */
  drawThornRockets(rockets: ThornRocket[]) {
    if (!rockets || rockets.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    for (const r of rockets) {
      const [sx, sy] = this.worldToScreen(r.x, r.y);
      const a = r.angle;
      if (r.trail && r.trail.length > 1) {
        c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < r.trail.length; i++) {
          const t0 = r.trail[i];
          const alpha = Math.max(0, t0.a) * 0.6;
          if (alpha <= 0) continue;
          const [tx, ty] = this.worldToScreen(t0.x, t0.y);
          c.globalAlpha = alpha;
          c.fillStyle = i > r.trail.length - 3 ? 'rgba(255,230,245,1)' : 'rgba(255,45,155,1)';
          c.beginPath(); c.arc(tx, ty, (2 + i * 0.4) * z, 0, Math.PI * 2); c.fill();
        }
      }
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.85;
      const fg = c.createLinearGradient(sx, sy, sx - Math.cos(a) * 26 * z, sy - Math.sin(a) * 26 * z);
      fg.addColorStop(0, 'rgba(255,220,240,0.95)');
      fg.addColorStop(1, 'rgba(255,45,155,0)');
      c.strokeStyle = fg;
      c.lineWidth = 5 * z;
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - Math.cos(a) * 26 * z, sy - Math.sin(a) * 26 * z); c.stroke();
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.translate(sx, sy); c.rotate(a);
      c.fillStyle = '#5a1030';
      c.fillRect(-7 * z, -2.2 * z, 13 * z, 4.4 * z);
      c.fillStyle = '#FF2D9B';
      c.beginPath(); c.moveTo(6 * z, -2.2 * z); c.lineTo(12 * z, 0); c.lineTo(6 * z, 2.2 * z); c.closePath(); c.fill();
      c.fillStyle = '#ffd9ec';
      c.fillRect(-7 * z, -4 * z, 3 * z, 1.8 * z);
      c.fillRect(-7 * z, 2.2 * z, 3 * z, 1.8 * z);
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.restore();
  }

  /** THORN rig — RAIL ROSE target-lock brackets. Corner brackets tighten toward the
   *  target as the 3s lock completes (lockProgress 0→1) = "rising pressure". */
  drawThornMarks(marks: ThornMark[], lockProgress: number, time: number) {
    if (!marks || marks.length === 0) return;
    const c = this.ctx;
    const z = this.zoom;
    c.save();
    const pulse = 0.5 + 0.5 * Math.sin(time * 12);
    const lp = Math.max(0, Math.min(1, lockProgress));
    for (const mk of marks) {
      const [sx, sy] = this.worldToScreen(mk.x, mk.y);
      const rr = (34 - 20 * lp) * z;
      c.strokeStyle = `rgba(255,45,155,${0.5 + 0.4 * pulse})`;
      c.lineWidth = 2 * z;
      const seg = rr * 0.55;
      for (let q = 0; q < 4; q++) {
        const ox = (q === 0 || q === 3) ? -1 : 1;
        const oy = (q < 2) ? -1 : 1;
        const cx = sx + ox * rr, cy = sy + oy * rr;
        c.beginPath();
        c.moveTo(cx, cy - oy * seg); c.lineTo(cx, cy); c.lineTo(cx - ox * seg, cy);
        c.stroke();
      }
      c.fillStyle = `rgba(255,220,240,${0.6 + 0.4 * pulse})`;
      c.beginPath(); c.arc(sx, sy, 2.5 * z, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  /** BLACK [Q] BULLET HELL BURN — heat-scaled red-orange burn aura under the hull. */
  drawRevenantKit(px: number, py: number, angle: number, auraOn: boolean, auraRadius: number, marks: { x: number; y: number }[], spectral: boolean, offset: number, time: number) {
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(px, py);
    c.save();
    if (auraOn) {
      const rr = auraRadius * z;
      const pulse = 0.55 + 0.25 * Math.sin(time * 6);
      const g = c.createRadialGradient(sx, sy, rr * 0.2, sx, sy, rr);
      g.addColorStop(0, 'rgba(178,108,255,0)');
      g.addColorStop(0.85, `rgba(178,108,255,${0.10 * pulse})`);
      g.addColorStop(1, 'rgba(178,108,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(sx, sy, rr, 0, Math.PI * 2); c.fill();
      c.strokeStyle = `rgba(200,150,255,${0.55 * pulse})`;
      c.lineWidth = 2;
      c.setLineDash([10, 8]); c.lineDashOffset = -time * 40;
      c.beginPath(); c.arc(sx, sy, rr, 0, Math.PI * 2); c.stroke();
      c.setLineDash([]);
    }
    c.strokeStyle = 'rgba(200,150,255,0.85)';
    c.lineWidth = 2;
    for (const m of marks) {
      const [mx, my] = this.worldToScreen(m.x, m.y);
      const s = 9 * z;
      const bob = Math.sin(time * 5 + m.x * 0.01) * 3 * z;
      c.beginPath(); c.arc(mx, my - 34 * z + bob, s, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(mx - s * 0.6, my - 34 * z + bob); c.lineTo(mx + s * 0.6, my - 34 * z + bob);
      c.moveTo(mx, my - 34 * z + bob - s * 0.6); c.lineTo(mx, my - 34 * z + bob + s * 0.6); c.stroke();
    }
    if (spectral) {
      c.globalCompositeOperation = 'lighter';
      for (const side of [-1, 1]) {
        const gx = sx + Math.cos(angle + side * Math.PI / 2) * offset * z;
        const gy = sy + Math.sin(angle + side * Math.PI / 2) * offset * z;
        c.save();
        c.translate(gx, gy); c.rotate(angle);
        c.globalAlpha = 0.6 + 0.25 * Math.sin(time * 12 + side);
        c.fillStyle = 'rgba(178,108,255,0.85)';
        c.fillRect(-6 * z, -4 * z, 26 * z, 8 * z);
        c.fillStyle = 'rgba(235,210,255,0.9)';
        c.fillRect(14 * z, -2 * z, 8 * z, 4 * z);
        c.restore();
      }
    }
    c.restore();
  }

  drawBlackBurnAura(x: number, y: number, radius: number, heat: number, alpha: number, time: number) {
    if (alpha <= 0) return;
    const c = this.ctx;
    const z = this.zoom;
    const [sx, sy] = this.worldToScreen(x, y);
    const r = radius * z;
    c.save();
    c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(sx, sy, r * 0.08, sx, sy, r);
    g.addColorStop(0, `rgba(255,${Math.round(170 - heat * 90)},60,${(0.22 + heat * 0.2) * alpha})`);
    g.addColorStop(0.6, `rgba(255,60,20,${(0.1 + heat * 0.14) * alpha})`);
    g.addColorStop(1, 'rgba(120,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(sx, sy, r, 0, Math.PI * 2);
    c.fill();
    const pulse = 0.5 + Math.sin(time * (6 + heat * 8)) * 0.5;
    c.beginPath();
    c.arc(sx, sy, r * (0.94 + pulse * 0.05), 0, Math.PI * 2);
    c.strokeStyle = `rgba(255,${Math.round(110 - heat * 70)},40,${(0.25 + pulse * 0.3) * alpha})`;
    c.lineWidth = (2 + heat * 2) * z;
    c.stroke();
    c.restore();
  }

  /** DEATH BLOSSOM rig — hovering UFO saucer (UFO-only chassis), two cosmetic flanking
   *  drones with electric tethers, a magnetize field + energy meter that glows brighter
   *  red as it fills, and the auto front-cone discharge beam.
   *  Drone positions are computed inline below from the hull angle + spin. */
  drawDeathBlossom(player: Player, state: DeathBlossomState, mods: NonNullable<RigMods['deathblossom']>, time: number) {
    const c = this.ctx;
    const z = this.zoom;
    const rad = (mods.droneOrbitRadius ?? 68) + Math.sin(state.spin) * 6;
    const la = player.angle - Math.PI / 2;
    const ra = player.angle + Math.PI / 2;
    const lx = player.x + Math.cos(la) * rad, ly = player.y + Math.sin(la) * rad;
    const rx = player.x + Math.cos(ra) * rad, ry = player.y + Math.sin(ra) * rad;
    const [phx, phy] = this.worldToScreen(player.x, player.y);
    const [slx, sly] = this.worldToScreen(lx, ly);
    const [srx, sry] = this.worldToScreen(rx, ry);
    const teal = '#28E0C8';
    const hot = '#6CFFEA';
    // Energy meter fraction — enemy hits absorbed toward the discharge threshold.
    const meterFrac = Math.min(1, state.hitsAbsorbed / Math.max(1, mods.hitsToCharge ?? 20));

    // --- Magnetize field ring (only while DRONE MODE is engaged) ---
    if (state.droneMode) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      const magR = (mods.magnetizeRadius ?? 300) * z;
      const pulse = 0.5 + Math.sin(time * 4) * 0.5;
      c.beginPath();
      c.arc(phx, phy, magR, 0, Math.PI * 2);
      c.strokeStyle = `rgba(255,${Math.round(120 - meterFrac * 80)},${Math.round(90 - meterFrac * 50)},${0.1 + pulse * 0.12})`;
      c.lineWidth = 2 * z;
      c.setLineDash([10 * z, 10 * z]);
      c.lineDashOffset = -time * 40 * z;
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }

    // --- UFO / flying-saucer body (the whole chassis — no tank hull underneath) ---
    // Charge tint: the dome & underglow shift teal -> hot red as the energy meter fills.
    const ufoCharge = meterFrac;
    const bob = Math.sin(time * 2.2) * 2 * z;             // gentle hover bob
    const cx = phx, cy = phy + bob;
    const discRX = 34 * z, discRY = 14 * z; // sized up to cover the hitbox now the hull is gone
    c.save();
    // ground/underglow
    c.globalCompositeOperation = 'lighter';
    const ug = c.createRadialGradient(cx, cy + discRY * 0.5, 2 * z, cx, cy + discRY * 0.5, discRX * 1.3);
    const glowR = Math.round(40 + ufoCharge * 215), glowG = Math.round(224 - ufoCharge * 190), glowB = Math.round(200 - ufoCharge * 150);
    ug.addColorStop(0, `rgba(${glowR},${glowG},${glowB},${0.5 + ufoCharge * 0.4})`);
    ug.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = ug;
    c.beginPath();
    c.ellipse(cx, cy + discRY * 0.5, discRX * 1.3, discRY * 1.1, 0, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-over';
    // main saucer disc (metallic, teal rim)
    const disc = c.createLinearGradient(cx, cy - discRY, cx, cy + discRY);
    disc.addColorStop(0, '#1b3b3a');
    disc.addColorStop(0.5, '#0c1c1c');
    disc.addColorStop(1, '#04100f');
    c.beginPath();
    c.ellipse(cx, cy, discRX, discRY, 0, 0, Math.PI * 2);
    c.fillStyle = disc;
    c.fill();
    c.lineWidth = 1.6 * z;
    c.strokeStyle = teal;
    c.shadowBlur = 8 * z; c.shadowColor = teal;
    c.stroke();
    c.shadowBlur = 0;
    // rotating rim lights
    const rimN = 8;
    for (let i = 0; i < rimN; i++) {
      const a = (i / rimN) * Math.PI * 2 + state.spin * 1.4;
      const rlx = cx + Math.cos(a) * discRX * 0.9;
      const rly = cy + Math.sin(a) * discRY * 0.9;
      const on = 0.4 + 0.6 * (0.5 + Math.sin(time * 8 + i) * 0.5);
      c.beginPath();
      c.arc(rlx, rly, 1.7 * z, 0, Math.PI * 2);
      c.fillStyle = `rgba(${glowR},${glowG},${glowB},${on})`;
      c.fill();
    }
    // glass dome on top
    const domeRX = 13 * z, domeRY = 12 * z;
    const dome = c.createRadialGradient(cx - 3 * z, cy - domeRY * 0.6, 1 * z, cx, cy - domeRY * 0.2, domeRX);
    dome.addColorStop(0, `rgba(${180 + Math.round(ufoCharge * 60)},255,${240 - Math.round(ufoCharge * 160)},0.95)`);
    dome.addColorStop(0.5, `rgba(${glowR},${glowG},${glowB},0.55)`);
    dome.addColorStop(1, 'rgba(6,20,19,0.15)');
    c.beginPath();
    c.ellipse(cx, cy - discRY * 0.35, domeRX, domeRY, 0, Math.PI, Math.PI * 2);
    c.fillStyle = dome;
    c.fill();
    c.lineWidth = 1.2 * z;
    c.strokeStyle = `rgba(${glowR},${glowG},${glowB},0.8)`;
    c.beginPath();
    c.ellipse(cx, cy - discRY * 0.35, domeRX, domeRY, 0, Math.PI, Math.PI * 2);
    c.stroke();
    // pulsing core beacon inside the dome
    c.globalCompositeOperation = 'lighter';
    const beacon = 0.5 + Math.sin(time * 6) * 0.5;
    c.beginPath();
    c.arc(cx, cy - discRY * 0.7, (2.4 + beacon * 1.6) * z, 0, Math.PI * 2);
    c.fillStyle = `rgba(${180 + Math.round(ufoCharge * 60)},255,${240 - Math.round(ufoCharge * 170)},${0.6 + beacon * 0.3})`;
    c.fill();
    c.restore();

    // --- Front-cone DISCHARGE BEAM (auto-fires at full charge) ---
    if (state.beamActive) {
      const range = (mods.beamRange ?? 460) * z;
      const half = mods.beamHalfAngle ?? 0.34;
      const a0 = state.beamAngle - half, a1 = state.beamAngle + half;
      c.save();
      c.globalCompositeOperation = 'lighter';
      const flick = 0.75 + Math.sin(time * 40) * 0.25;
      const grad = c.createRadialGradient(phx, phy, 4 * z, phx, phy, range);
      grad.addColorStop(0, `rgba(255,240,220,${0.9 * flick})`);
      grad.addColorStop(0.25, `rgba(255,90,60,${0.75 * flick})`);
      grad.addColorStop(1, 'rgba(255,30,20,0)');
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(phx, phy);
      c.arc(phx, phy, range, a0, a1);
      c.closePath();
      c.fill();
      // bright hot core lance down the axis
      c.strokeStyle = `rgba(255,235,210,${0.9 * flick})`;
      c.lineWidth = 4 * z;
      c.shadowBlur = 18 * z; c.shadowColor = '#FF3A2A';
      c.beginPath();
      c.moveTo(phx, phy);
      c.lineTo(phx + Math.cos(state.beamAngle) * range, phy + Math.sin(state.beamAngle) * range);
      c.stroke();
      c.restore();
    }

    // --- Electric tether arcs from hull to each drone (jagged lightning) ---
    const drawArc = (ax: number, ay: number, bx: number, by: number, col: string, w: number, seed: number) => {
      const segs = 6;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = col;
      c.lineWidth = w * z;
      c.shadowBlur = 8 * z;
      c.shadowColor = col;
      c.beginPath();
      c.moveTo(ax, ay);
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const mx = ax + (bx - ax) * t;
        const my = ay + (by - ay) * t;
        const nx = -(by - ay), ny = (bx - ax);
        const nl = Math.hypot(nx, ny) || 1;
        const jitter = Math.sin(time * 22 + seed + i * 1.7) * 5 * z;
        c.lineTo(mx + (nx / nl) * jitter, my + (ny / nl) * jitter);
      }
      c.lineTo(bx, by);
      c.stroke();
      c.restore();
    };
    const active = state.droneMode || state.beamActive;
    const arcCol = active ? hot : teal;
    drawArc(phx, phy, slx, sly, arcCol, active ? 2.4 : 1.6, 0);
    drawArc(phx, phy, srx, sry, arcCol, active ? 2.4 : 1.6, 3.3);

    // --- Absorb flash pulse on the hull when a projectile is eaten ---
    if (state.absorbFlash > 0) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      c.arc(phx, phy, (18 + (0.2 - state.absorbFlash) * 140) * z, 0, Math.PI * 2);
      c.strokeStyle = `rgba(255,90,70,${state.absorbFlash * 3})`;
      c.lineWidth = 2.5 * z;
      c.stroke();
      c.restore();
    }

    // --- Drone bodies (angular diamonds) ---
    const drawDrone = (sx: number, sy: number, col: string, glow: number, isLeft: boolean) => {
      const size = 9 * z;
      c.save();
      c.translate(sx, sy);
      c.rotate(state.spin * (isLeft ? 1 : -1) + Math.PI / 4);
      c.beginPath();
      c.moveTo(0, -size);
      c.lineTo(size * 0.62, 0);
      c.lineTo(0, size * 0.62);
      c.lineTo(-size * 0.62, 0);
      c.closePath();
      c.fillStyle = '#0d1a1a';
      c.fill();
      c.strokeStyle = col;
      c.lineWidth = 1.6 * z;
      c.shadowBlur = glow * z; c.shadowColor = col;
      c.stroke();
      // core
      c.beginPath();
      c.arc(0, 0, 3 * z, 0, Math.PI * 2);
      c.fillStyle = col;
      c.globalAlpha = 0.6 + Math.sin(time * 6) * 0.3;
      c.fill();
      c.globalAlpha = 1;
      c.restore();
    };
    const droneCol = state.beamActive ? '#FF6A4A' : (state.droneMode ? hot : teal);
    const droneGlow = 6 + meterFrac * 12 + state.absorbFlash * 40;
    drawDrone(slx, sly, droneCol, droneGlow, true);
    drawDrone(srx, sry, droneCol, droneGlow, false);
  }

  /** HUD orb — the HEAT meter that charges the HEAVY SHOTGUN. */
  drawBehemothHud(heat: number, heatMax: number, charged: boolean, time: number, spin: number = 0) {
    const c = this.ctx;
    const cw = this.canvas.width, ch = this.canvas.height;
    const ox = cw - 46, oy = ch - 132;
    const R = 24;
    const frac = heatMax > 0 ? Math.max(0, Math.min(1, heat / heatMax)) : 0;
    const blink = charged ? 0.55 + 0.45 * Math.abs(Math.sin(time * 6)) : 1;
    c.save();
    c.textBaseline = 'alphabetic';
    // Charged-heat screen-edge vignette pulse (only when the heavy shotgun is ready).
    if (charged) {
      const pulse = 0.16 + 0.10 * Math.abs(Math.sin(time * 5));
      const vg = c.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.34, cw / 2, ch / 2, Math.max(cw, ch) * 0.62);
      vg.addColorStop(0, 'rgba(240,160,32,0)');
      vg.addColorStop(1, `rgba(240,160,32,${pulse})`);
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = vg;
      c.fillRect(0, 0, cw, ch);
      c.globalCompositeOperation = 'source-over';
    }
    // orb body
    c.globalAlpha = 0.9;
    c.fillStyle = 'rgba(28,18,4,0.82)';
    c.beginPath(); c.arc(ox, oy, R, 0, Math.PI * 2); c.fill();
    // fill arc
    c.globalAlpha = blink;
    c.strokeStyle = charged ? '#FFD27A' : '#F0A020';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(ox, oy, R - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    c.stroke();
    // rim pips (quarters)
    c.globalAlpha = 1;
    c.lineWidth = 2;
    for (let i = 1; i <= 4; i++) {
      const q = i / 4;
      const a = -Math.PI / 2 + Math.PI * 2 * q;
      const lit = frac >= q - 0.001;
      c.strokeStyle = lit ? '#FFE0A0' : 'rgba(200,150,90,0.35)';
      c.beginPath();
      c.moveTo(ox + Math.cos(a) * (R - 1), oy + Math.sin(a) * (R - 1));
      c.lineTo(ox + Math.cos(a) * (R + 6), oy + Math.sin(a) * (R + 6));
      c.stroke();
    }
    // centre readout
    c.textAlign = 'center';
    c.fillStyle = charged ? '#FFEBC8' : 'rgba(255,205,150,0.85)';
    c.font = 'bold 11px "Courier New", monospace';
    c.fillText(charged ? 'RMB' : `${Math.round(frac * 100)}`, ox, oy + 4);
    c.font = '8px "Courier New", monospace';
    c.fillStyle = 'rgba(235,180,120,0.65)';
    c.fillText('HEAT', ox, oy + R + 15);
    if (charged) {
      c.fillStyle = '#FFD27A';
      c.font = 'bold 9px "Courier New", monospace';
      c.textAlign = 'right';
      c.fillText('HEAVY SHOTGUN READY', cw - 78, ch - 150);
    }
    // SIEGE STANCE indicator — lit while the minigun is spun up (bracing DR active).
    if (spin > 0.5) {
      const sa = 0.5 + 0.5 * Math.abs(Math.sin(time * 8));
      c.textAlign = 'center';
      c.fillStyle = `rgba(120,200,255,${0.55 + sa * 0.4})`;
      c.font = 'bold 9px "Courier New", monospace';
      c.fillText('◆ SIEGE', ox, oy - R - 8);
    }
    c.restore();
  }

  /** Lighten a hex color by a fraction (0–1) */
  private lightenColor(hex: string, fraction: number): string {
    const rgb = this.hexToRgb(hex);
    const parts = rgb.split(',').map(s => parseInt(s.trim()));
    const r = Math.min(255, parts[0] + (255 - parts[0]) * fraction);
    const g = Math.min(255, parts[1] + (255 - parts[1]) * fraction);
    const b = Math.min(255, parts[2] + (255 - parts[2]) * fraction);
    return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
  }
}
