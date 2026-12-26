// =====================================================
// HELLSHOCK - Audio Manager
// Procedural audio using Web Audio API
// =====================================================

import { SFX_SAMPLE_BASE64 } from './sfx-samples';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private muted: boolean = false;

  // ===== Sample-based SFX bus (external jaw assets) =====
  // Samples route through a dedicated gain → compressor → master so that
  // chaotic multi-kill bursts are tamed (limiter) and never clip the output.
  private sfxGain: GainNode | null = null;
  private sfxCompressor: DynamicsCompressorNode | null = null;
  private sampleBuffers: Map<string, AudioBuffer> = new Map();
  private sampleActive: Map<string, number> = new Map(); // polyphony counter per key
  private samplesRequested = false;
  // Per-sample throttle: avoid stacking identical one-shots within the same frame burst
  private sampleLastPlay: Map<string, number> = new Map();

  // ===== Action SFX bus / guitar / bass haptics =====
  private fxIn: GainNode | null = null;
  private verbIn: GainNode | null = null;
  private guitarIn: GainNode | null = null;
  private bassIn: GainNode | null = null;
  private noiseWhite: AudioBuffer | null = null;
  private noiseBrown: AudioBuffer | null = null;
  private pluckCache: Map<string, AudioBuffer> = new Map();
  private gateAt: Map<string, number> = new Map();
  private jitterAt = -1;
  private jitterCents = 0;
  private lastHaptic = 0;
  private riffIndex = 0;
  private riffLast = -10;
  private static readonly E2 = 82.41;
  // Menu riff (semitones above E2): E G A E | Bb A G D — a chugging phrygian metal line
  private static readonly RIFF = [0, 3, 5, 0, 6, 5, 3, -2];

  // ===== Background Music Bus (Phase 4 — Skirmish soundtrack) =====
  private musicGain: GainNode | null = null;
  private musicBuffers: AudioBuffer[] = [];
  private musicSource: AudioBufferSourceNode | null = null;
  private musicTrackGain: GainNode | null = null;   // per-track gain for equal-power crossfades
  private musicXfadeTimer: ReturnType<typeof setTimeout> | null = null;
  private static readonly MUSIC_XFADE = 2.0;         // seconds — track-to-track crossfade
  private musicIndex: number = 0;
  private musicWanted = false;
  private musicLoaded: boolean = false;
  private musicPlaying: boolean = false;
  private static readonly MUSIC_PATHS: string[] = [
    'audio/tank_eat_tank_gameplay_intro.mp3',
    'audio/tank_eat_tank_industrial_rock_no_dubstep.mp3',
    'audio/tank_eat_tank_boss_battle_theme.mp3',
    'audio/tank_eat_tank_level_up_stinger.mp3',
  ];
  private static readonly MUSIC_VOLUME = 0.18; // moderate — audible but doesn't drown SFX

  // ===== MENU / LAUNCH THEME =====
  // One looping track that owns every menu page + the deploy page. Its own gain
  // straight to master (bypasses the adaptive lowpass that muffles menu music),
  // so it plays clean. Battle states hand back to the playlist above.
  private static readonly MENU_THEME_PATH = 'audio/menu_theme_v1.mp3';
  private static readonly MENU_THEME_VOLUME = 0.24;
  private static readonly MENU_THEME_FADE = 0.6; // s
  private menuThemeBuffer: AudioBuffer | null = null;
  private menuThemeSource: AudioBufferSourceNode | null = null;
  private menuThemeGain: GainNode | null = null;
  private menuThemeWanted = false;
  private menuThemeLoading = false;
  private _unlockBound = false;

  // ===== ADAPTIVE MUSIC DIRECTOR =====
  // The soundtrack breathes with the fight. In menus and lulls the track sits
  // muffled and distant (heavy lowpass, low gain) — like music heard through a
  // bulkhead. As combat heat climbs the filter sweeps open and the bus swells,
  // so the moment a brawl kicks off the music "arrives" without a hard cut.
  private musicFilter: BiquadFilterNode | null = null;
  private musicIntensity = 0;        // smoothed 0..1
  private musicIntensityTarget = 0;  // set by the game engine each frame
  private musicDuckAmount = 0;       // 0..1 transient duck (death stings, boss intros)
  private musicDuckDecay = 0;        // per-second recovery rate for the duck
  private static readonly MUSIC_FILTER_MIN = 420;    // Hz — fully muffled (menus/lulls)
  private static readonly MUSIC_FILTER_MAX = 18000;  // Hz — wide open (peak combat)
  private static readonly MUSIC_GAIN_MIN = 0.11;     // distant
  private static readonly MUSIC_GAIN_MAX = 0.30;     // in your face

  // ===== Dynamic Audio System (Build 1) =====
  // Two procedural layers: ambient (low intensity) + aggression (high intensity)
  // Crossfade driven by real-time performance metrics
  private ambientGain: GainNode | null = null;
  private aggressionGain: GainNode | null = null;
  private dynamicActive = false;
  private ambientNodes: OscillatorNode[] = [];
  private aggressionNodes: OscillatorNode[] = [];
  private ambientNoiseNode: AudioBufferSourceNode | null = null;
  private intensitySmoothed = 0; // 0..1 smoothed intensity
  private ambientBeatTimer = 0;
  private aggressionBeatTimer = 0;
  private aggressionChordTimer = 0;
  // Monologue
  private monologueTimer = 0;
  private monologueCooldown = 0;
  private _currentMonologue: string | null = null;
  private _monologueFadeTime = 0;
  private static readonly MONOLOGUE_DISPLAY_TIME = 4.0;
  private static readonly MONOLOGUE_COOLDOWN_BASE = 12.0;
  private static readonly MONOLOGUE_LINES = [
    'I can still hear the treads grinding...',
    'The walls are closing in again.',
    'Mum never understood what he meant.',
    'Every time I stop moving, they find me.',
    'Is this what Dad was talking about?',
    'I\'m not scared. I\'m angry.',
    'They don\'t stop. They never stop.',
    'I used to dream about daylight.',
    'The metal tastes different down here.',
    'One more. Just one more.',
    'He said it like it was a warning. It wasn\'t.',
    'I can feel the engine in my teeth.',
    'When did I start liking the noise?',
    'Every kill feels like breathing out.',
    'Dad knew. He always knew.',
  ];
  private _monologueIndex = 0;

  // Asset map: logical key → public path. Trimmed/normalized at build time.
  private static readonly SAMPLE_PATHS: Record<string, string> = {
    jawsDash: 'audio/jaws-dash.mp3',
    jawsClamp: 'audio/jaws-clamp.mp3',
    jawsConsume: 'audio/jaws-consume.mp3',
    jawSlam: 'audio/jaw-slam.mp3',
    cannon1: 'embedded:cannon1',
    cannon2: 'embedded:cannon2',
    cannon3: 'embedded:cannon3',
    cannon4: 'embedded:cannon4',
    shotgun1: 'embedded:shotgun1',
    shotgun2: 'embedded:shotgun2',
    shotgun3: 'embedded:shotgun3',
    hitMarker1: 'embedded:hitMarker1',
    hitMarker2: 'embedded:hitMarker2',
    hitMarker3: 'embedded:hitMarker3',
  };
  private static readonly CANNON_SAMPLES = ['cannon1', 'cannon2', 'cannon3', 'cannon4'];
  private static readonly SHOTGUN_SAMPLES = ['shotgun1', 'shotgun2', 'shotgun3'];
  private _lastCannonSample = -1;
  private _lastShotgunSample = -1;
  private static readonly HIT_MARKER_SAMPLES = ['hitMarker1', 'hitMarker2', 'hitMarker3'];
  private _lastHitMarkerSample = -1;
  private _lastHitMarkerAt = 0;
  // Max simultaneous voices per sample — prevents runaway layering during multikills
  private static readonly SAMPLE_MAX_VOICES: Record<string, number> = {
    jawsDash: 3,
    jawsClamp: 4,
    jawsConsume: 4,
    jawSlam: 2,
    cannon1: 3, cannon2: 3, cannon3: 3, cannon4: 3,
    shotgun1: 3, shotgun2: 3, shotgun3: 3,
    hitMarker1: 2, hitMarker2: 2, hitMarker3: 2,
  };
  private static readonly SAMPLE_MIN_GAP = 0.04; // s — min spacing between identical one-shots

  init() {
    try {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.gain.value = 0.3;

      // SFX mixer: gain → compressor (limiter) → master
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxCompressor = this.ctx.createDynamicsCompressor();
      // Limiter-ish settings: catch peaks, fast attack, smooth release
      this.sfxCompressor.threshold.value = -14;
      this.sfxCompressor.knee.value = 6;
      this.sfxCompressor.ratio.value = 12;
      this.sfxCompressor.attack.value = 0.003;
      this.sfxCompressor.release.value = 0.18;
      this.sfxGain.connect(this.sfxCompressor);
      this.sfxCompressor.connect(this.masterGain);
      // Action bus (EQ/saturation/glue/reverb) + guitar amp + bass rig for procedural SFX
      this.buildActionBus();

      // Music bus: source → adaptive lowpass → gain → master (lower volume than SFX)
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = AudioManager.MUSIC_GAIN_MIN;
      this.musicGain.connect(this.masterGain);
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = AudioManager.MUSIC_FILTER_MIN;
      this.musicFilter.Q.value = 0.7;
      this.musicFilter.connect(this.musicGain);

      // Dynamic audio buses: ambient (atmospheric) + aggression (heavy metal)
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0;
      this.ambientGain.connect(this.masterGain);
      this.aggressionGain = this.ctx.createGain();
      this.aggressionGain.gain.value = 0;
      this.aggressionGain.connect(this.masterGain);

      // Kick off async sample decode (fire-and-forget; gameplay tones work meanwhile)
      this.loadSamples();
      this.loadMusic();
      this.loadMenuTheme();
      // Try to start audio immediately on launch; browsers that block autoplay
      // are unlocked on the very first pointer / key / touch anywhere on the page.
      try { void this.ctx.resume(); } catch (_) { /* autoplay policy */ }
      this.bindAudioUnlock();
    } catch (e) {
      console.warn('Audio not available');
    }
  }

  /** Fetch + decode the background music tracks. */
  private async loadMusic() {
    if (!this.ctx || this.musicLoaded) return;
    this.musicLoaded = true;
    const buffers: (AudioBuffer | null)[] = await Promise.all(
      AudioManager.MUSIC_PATHS.map(async (path) => {
        try {
          const res = await fetch(path);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const arr = await res.arrayBuffer();
          return await this.ctx!.decodeAudioData(arr);
        } catch (err) {
          console.warn(`[HELLSHOCK] Music load failed: ${path}`, err);
          return null;
        }
      })
    );
    this.musicBuffers = buffers.filter((b): b is AudioBuffer => b !== null);
    // A deployment may begin before all tracks finish decoding. Start only when
    // gameplay has requested music; never race the launch/menu theme at boot.
    if (this.musicWanted) this.startMusic();
  }

  /** Fetch + decode the menu/launch theme. Starts it if a menu already asked for it. */
  private async loadMenuTheme() {
    if (!this.ctx || this.menuThemeLoading) return;
    this.menuThemeLoading = true;
    try {
      const res = await fetch(AudioManager.MENU_THEME_PATH);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.menuThemeBuffer = await this.ctx.decodeAudioData(await res.arrayBuffer());
      if (this.menuThemeWanted) this.startMenuTheme();
    } catch (err) {
      console.warn(`[HELLSHOCK] Menu theme load failed: ${AudioManager.MENU_THEME_PATH}`, err);
    }
  }

  /** One-shot gesture unlock for browsers that refuse audio before user input. */
  private bindAudioUnlock() {
    if (this._unlockBound || typeof window === 'undefined') return;
    this._unlockBound = true;
    const unlock = () => {
      if (!this.ctx) return;
      if (this.ctx.state === 'running') { cleanup(); return; }
      this.ctx.resume().then(() => {
        if (this.ctx?.state === 'running') {
          cleanup();
          if (this.menuThemeWanted && !this.menuThemeSource) this.startMenuTheme();
        }
      }).catch(() => { /* still blocked — next gesture retries */ });
    };
    const cleanup = () => {
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
  }

  /** Engine calls this every frame: true in menu/deploy states, false in battle.
   *  Cheap when unchanged. Switching hands off to/from the battle playlist. */
  setMenuTheme(on: boolean) {
    if (on === this.menuThemeWanted) return;
    this.menuThemeWanted = on;
    this.musicWanted = !on;
    if (on) {
      this.stopMusic();
      this.musicIndex = 0;
      this.startMenuTheme();
    } else {
      this.stopMenuTheme();
      this.startMusic();
    }
  }

  private startMenuTheme() {
    if (!this.ctx || !this.masterGain || !this.menuThemeBuffer || this.menuThemeSource) return;
    const now = this.ctx.currentTime;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(AudioManager.MENU_THEME_VOLUME, now + AudioManager.MENU_THEME_FADE);
    g.connect(this.masterGain);
    const src = this.ctx.createBufferSource();
    src.buffer = this.menuThemeBuffer;
    src.loop = true;
    src.connect(g);
    src.start(now);
    this.menuThemeSource = src;
    this.menuThemeGain = g;
  }

  private stopMenuTheme() {
    const src = this.menuThemeSource, g = this.menuThemeGain;
    this.menuThemeSource = null;
    this.menuThemeGain = null;
    if (!src || !g || !this.ctx) return;
    const now = this.ctx.currentTime;
    const fade = AudioManager.MENU_THEME_FADE;
    try {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(0, now + fade);
      src.stop(now + fade + 0.05);
    } catch (_) { /* ignore */ }
    src.onended = () => { try { g.disconnect(); } catch (_) { /* ignore */ } };
  }

  /** Start background music. Tracks play sequentially, looping the playlist. */
  startMusic() {
    // Menu theme owns the menus — the battle playlist never stacks on top of it.
    if (this.menuThemeWanted) return;
    if (this.musicPlaying || this.musicBuffers.length === 0 || !this.ctx || !this.musicGain) return;
    this.musicPlaying = true;
    this.playNextTrack();
  }

  // ===================================================
  // ADAPTIVE MUSIC DIRECTOR — public API
  // ===================================================

  /**
   * Set how "hot" the current moment is, 0..1. The engine feeds this every
   * frame from live combat state (threats nearby, chain, bloodlust, boss).
   * The director smooths it, so callers can be twitchy without artefacts.
   */
  setMusicIntensity(target: number) {
    if (!isFinite(target)) return;
    this.musicIntensityTarget = Math.max(0, Math.min(1, target));
  }

  /** Current smoothed intensity — handy for driving visuals off the same value. */
  getMusicIntensity() { return this.musicIntensity; }

  /**
   * Punch the music down briefly so a dramatic beat can land in the clear
   * (death sting, boss reveal, wave clear). Recovers automatically.
   */
  duckMusic(amount: number = 0.8, recoverSeconds: number = 1.6) {
    this.musicDuckAmount = Math.max(this.musicDuckAmount, Math.max(0, Math.min(1, amount)));
    this.musicDuckDecay = 1 / Math.max(0.15, recoverSeconds);
  }

  /**
   * Per-frame director tick. Smooths intensity, then maps it onto the music
   * bus: filter cutoff sweeps exponentially (so it *sounds* linear) and gain
   * swells. Ramps are scheduled on the audio thread to stay zipper-free.
   */
  updateMusicDirector(dt: number) {
    if (!this.ctx || !this.musicGain) return;
    const d = Math.max(0, Math.min(0.1, dt));

    // Asymmetric smoothing: rush in fast when it kicks off, ease out slowly.
    const rising = this.musicIntensityTarget > this.musicIntensity;
    const rate = rising ? 2.6 : 0.55;
    this.musicIntensity += (this.musicIntensityTarget - this.musicIntensity) * Math.min(1, rate * d);

    // Transient duck recovery
    if (this.musicDuckAmount > 0) {
      this.musicDuckAmount = Math.max(0, this.musicDuckAmount - this.musicDuckDecay * d);
    }

    const i = this.musicIntensity;
    const duck = 1 - this.musicDuckAmount;
    const now = this.ctx.currentTime;
    const glide = 0.08;

    // Exponential cutoff sweep — perceptually even across the range.
    const fMin = AudioManager.MUSIC_FILTER_MIN;
    const fMax = AudioManager.MUSIC_FILTER_MAX;
    const cutoff = fMin * Math.pow(fMax / fMin, i);
    // Ducking also closes the filter a touch, which reads as "pulled underwater".
    const duckedCutoff = Math.max(200, cutoff * (0.35 + 0.65 * duck));

    const gMin = AudioManager.MUSIC_GAIN_MIN;
    const gMax = AudioManager.MUSIC_GAIN_MAX;
    const gain = (gMin + (gMax - gMin) * i) * duck * (this.muted ? 0 : 1);

    try {
      if (this.musicFilter) {
        this.musicFilter.frequency.cancelScheduledValues(now);
        this.musicFilter.frequency.setTargetAtTime(duckedCutoff, now, glide);
      }
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(gain, now, glide);
    } catch (_) { /* audio graph torn down — ignore */ }
  }

  /**
   * LAST BREATH heartbeat — a two-thump sub-bass pulse for critical health.
   * Deliberately felt more than heard: 55Hz body with a 38Hz tail.
   */
  playHeartbeat(strength: number = 1) {
    if (!this.ctx || this.muted || !this.sfxGain) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const s = Math.max(0.2, Math.min(1.6, strength));
    const thump = (offset: number, freq: number, vol: number, dur: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.6, t0 + offset);
      osc.frequency.exponentialRampToValueAtTime(freq, t0 + offset + dur * 0.7);
      g.gain.setValueAtTime(0.0001, t0 + offset);
      g.gain.exponentialRampToValueAtTime(vol * s, t0 + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + dur);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + dur + 0.02);
    };
    thump(0, 55, 0.42, 0.17);      // lub
    thump(0.19, 38, 0.28, 0.22);   // dub
  }

  /** Stop background music. */
  stopMusic() {
    this.musicPlaying = false;
    if (this.musicXfadeTimer) { clearTimeout(this.musicXfadeTimer); this.musicXfadeTimer = null; }
    if (this.musicSource) {
      try { this.musicSource.onended = null; } catch (_) { /* ignore */ }
      try { this.musicSource.stop(); } catch (_) { /* ignore */ }
      this.musicSource = null;
    }
    this.musicTrackGain = null;
  }

  /**
   * Advance to the next track with an equal-power crossfade instead of a hard
   * cut. Each track plays through its own gain node: the incoming track fades
   * up from silence while the outgoing one fades down, so transitions read as a
   * seamless swell rather than a jarring stop/start. The next crossfade is
   * scheduled to begin just before the current track ends (timer), with the
   * natural onended as a background-tab fallback.
   */
  private playNextTrack() {
    if (!this.musicPlaying || this.musicBuffers.length === 0 || !this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const XFADE = AudioManager.MUSIC_XFADE;
    // Retire the outgoing track — fade its dedicated gain to silence, then stop.
    const oldSrc = this.musicSource;
    const oldGain = this.musicTrackGain;
    if (oldGain) {
      try {
        oldGain.gain.cancelScheduledValues(now);
        oldGain.gain.setValueAtTime(Math.max(0.0001, oldGain.gain.value), now);
        oldGain.gain.linearRampToValueAtTime(0.0001, now + XFADE);
      } catch (_) { /* ignore */ }
    }
    if (oldSrc) {
      try { oldSrc.onended = null; } catch (_) { /* ignore */ }
      try { oldSrc.stop(now + XFADE + 0.05); } catch (_) { /* ignore */ }
    }
    // Bring in the next track through a fresh gain node, ramping up from silence.
    const buf = this.musicBuffers[this.musicIndex % this.musicBuffers.length];
    this.musicIndex++;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const tg = this.ctx.createGain();
    tg.gain.value = 0.0001;
    tg.connect(this.musicFilter ?? this.musicGain);
    src.connect(tg);
    tg.gain.setValueAtTime(0.0001, now);
    tg.gain.linearRampToValueAtTime(1, now + XFADE);
    src.start();
    this.musicSource = src;
    this.musicTrackGain = tg;
    // Schedule the next crossfade to begin shortly before this track ends.
    if (this.musicXfadeTimer) { clearTimeout(this.musicXfadeTimer); this.musicXfadeTimer = null; }
    const lead = Math.max(4, (buf.duration || 30) - XFADE);
    this.musicXfadeTimer = setTimeout(() => {
      if (this.musicPlaying && this.musicSource === src) this.playNextTrack();
    }, lead * 1000);
    // Fallback for throttled timers (backgrounded tab): chain on natural end.
    src.onended = () => {
      if (this.musicPlaying && this.musicSource === src) this.playNextTrack();
    };
  }

  /** Fetch + decode the external SFX assets into AudioBuffers. Safe to call once. */
  private async loadSamples() {
    if (!this.ctx || this.samplesRequested) return;
    this.samplesRequested = true;
    const entries = Object.entries(AudioManager.SAMPLE_PATHS);
    await Promise.all(entries.map(async ([key, path]) => {
      try {
        let arr: ArrayBuffer;
        if (path.startsWith('embedded:')) {
          const bin = atob(SFX_SAMPLE_BASE64[path.slice(9)]);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          arr = bytes.buffer;
        } else {
          const res = await fetch(path);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          arr = await res.arrayBuffer();
        }
        const buf = await this.ctx!.decodeAudioData(arr);
        this.sampleBuffers.set(key, buf);
      } catch (err) {
        // Non-fatal: procedural fallback layer still plays for these events
        console.warn(`[HELLSHOCK] SFX load failed: ${key}`, err);
      }
    }));
  }

  /**
   * Play a decoded sample one-shot through the SFX bus with polyphony limiting,
   * a min-gap guard (anti machine-gun stacking), volume control and pitch jitter.
   */
  private playSample(
    key: string,
    opts: { volume?: number; rateJitter?: number; rate?: number } = {}
  ) {
    if (!this.ctx || !this.sfxGain || this.muted) return false;
    const buf = this.sampleBuffers.get(key);
    if (!buf) return false; // not yet decoded / failed — caller falls back

    const now = this.ctx.currentTime;
    // Min-gap guard
    const last = this.sampleLastPlay.get(key) ?? -1;
    if (now - last < AudioManager.SAMPLE_MIN_GAP) return false;
    // Polyphony cap
    const active = this.sampleActive.get(key) ?? 0;
    const maxVoices = AudioManager.SAMPLE_MAX_VOICES[key] ?? 4;
    if (active >= maxVoices) return false;

    this.sampleLastPlay.set(key, now);
    this.sampleActive.set(key, active + 1);

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const jitter = opts.rateJitter ?? 0;
    src.playbackRate.value = (opts.rate ?? 1) + (Math.random() * 2 - 1) * jitter;

    const g = this.ctx.createGain();
    g.gain.value = opts.volume ?? 1;
    src.connect(g);
    g.connect(this.sfxGain);
    src.onended = () => {
      this.sampleActive.set(key, Math.max(0, (this.sampleActive.get(key) ?? 1) - 1));
      try { src.disconnect(); g.disconnect(); } catch { /* already gone */ }
    };
    src.start();
    return true;
  }

  // ===== External jaw SFX hooks (mapped to combat events) =====
  /** Audio Trigger A — high-velocity Jaws Dash initialization. */
  playJawsDash() {
    this.playSample('jawsDash', { volume: 0.85, rateJitter: 0.06 });
  }
  /** Audio Trigger B — jaws clamp shut on an enemy vehicle (bite contact). */
  playJawsClamp() {
    this.playSample('jawsClamp', { volume: 0.95, rateJitter: 0.08 });
  }
  /** Audio Trigger C — successful consume / recycle of the target into resources. */
  playJawsConsume(chainCount: number = 0) {
    // Pitch rises slightly with chain depth for escalating feedback, clamped.
    const rate = Math.min(1.25, 1 + chainCount * 0.02);
    this.playSample('jawsConsume', { volume: 0.9, rate, rateJitter: 0.05 });
  }
  /** Scene-change JAW-SLAM — massive metal maw bites the world shut during the
   *  deploy transition. Pitched down slightly for extra mass + weight. */
  playJawSlam() {
    this.resume();
    this.playSample('jawSlam', { volume: 1.0, rate: 0.92, rateJitter: 0.03 });
  }

  /** THE PIT — Mouth teeth clatter: a rattle of bone-on-bone clicks (vol 0..1 = proximity). */
  playMouthChatter(vol: number = 1) {
    if (!this.ctx || vol <= 0.02 || !this.gate('mouthChatter', 0.4)) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 9; i++) {
      const ti = t + i * 0.075 + Math.random() * 0.015;
      this.noiseVoice(ti, 0.035, 0.22 * vol, 'bandpass', 2600 + Math.random() * 900, 1800, 6);
      this.oscVoice(ti, 'square', 420 + Math.random() * 120, 160, 0.03, 0.05 * vol);
    }
  }
  /** THE PIT — Mouth shriek: a rising, tearing scream with a throat rumble underneath. */
  playMouthShriek(vol: number = 1) {
    if (!this.ctx || vol <= 0.02 || !this.gate('mouthShriek', 1.5)) return;
    const t = this.ctx.currentTime;
    this.oscVoice(t, 'sawtooth', 380, 1450, 0.55, 0.16 * vol);
    this.oscVoice(t + 0.03, 'sawtooth', 395, 1380, 0.6, 0.12 * vol);
    this.oscVoice(t + 0.5, 'sawtooth', 1400, 520, 0.5, 0.12 * vol);
    this.oscVoice(t, 'triangle', 70, 42, 1.0, 0.22 * vol);
    this.noiseVoice(t, 1.0, 0.18 * vol, 'bandpass', 900, 3200, 2.5);
  }
  /** THE PIT — pinball bumper kick. */
  playBumperKick() {
    if (!this.ctx || !this.gate('bumperKick', 0.06)) return;
    const t = this.ctx.currentTime;
    this.oscVoice(t, 'square', 880, 1320, 0.08, 0.12);
    this.oscVoice(t, 'triangle', 160, 90, 0.14, 0.2);
    this.noiseVoice(t, 0.05, 0.12, 'highpass', 3000, 3000, 0.7);
  }

  /** APP LAUNCH — industrial heavy metal riff. A distorted drop-D power-chord
   *  chug with double-kick drums, industrial noise, and a final impact slam
   *  timed to the HELLSHOCK identity reveal. Fully synthesised — no samples.
   *  NOTE: Web Audio needs a prior user gesture to un-suspend; we resume()
   *  eagerly to grab audio the moment it's allowed. */
  playAppLaunchBoot(duration: number = 2.6) {
    this.resume();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const master = this.masterGain;
    const t0 = ctx.currentTime;

    // --- Waveshaper distortion curve (hard clip) ---
    const makeDistortion = (amount: number) => {
      const ws = ctx.createWaveShaper();
      const n = 44100;
      const curve = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
      }
      ws.curve = curve;
      ws.oversample = '4x';
      return ws;
    };

    // --- Noise helper ---
    const noiseBurst = (at: number, dur: number, vol: number, cut: number) => {
      const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = cut;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + at + dur);
      src.connect(filt); filt.connect(g); g.connect(master);
      src.start(t0 + at);
    };

    // --- Distorted power-chord chug (Drop-D ~73Hz root + 5th ~110Hz) ---
    // Palm-muted staccato hits in a gallop rhythm: hit-hit-hit, hit-hit-hit...
    const chugHit = (at: number, dur: number, vol: number, rootHz: number) => {
      // Root sawtooth
      const root = ctx.createOscillator();
      root.type = 'sawtooth';
      root.frequency.setValueAtTime(rootHz, t0 + at);
      // Fifth
      const fifth = ctx.createOscillator();
      fifth.type = 'sawtooth';
      fifth.frequency.setValueAtTime(rootHz * 1.5, t0 + at);
      // Mix
      const mix = ctx.createGain();
      mix.gain.value = 0.5;
      root.connect(mix);
      const fifthGain = ctx.createGain();
      fifthGain.gain.value = 0.35;
      fifth.connect(fifthGain);
      fifthGain.connect(mix);
      // Distortion
      const dist = makeDistortion(80);
      mix.connect(dist);
      // Tight lowpass — palm mute character
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1200, t0 + at);
      lp.Q.value = 1.5;
      dist.connect(lp);
      // Envelope — sharp attack, quick decay for staccato chug
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, t0 + at);
      env.gain.linearRampToValueAtTime(vol, t0 + at + 0.008);
      env.gain.setValueAtTime(vol, t0 + at + dur * 0.4);
      env.gain.exponentialRampToValueAtTime(0.001, t0 + at + dur);
      lp.connect(env);
      env.connect(master);
      root.start(t0 + at); root.stop(t0 + at + dur + 0.02);
      fifth.start(t0 + at); fifth.stop(t0 + at + dur + 0.02);
    };

    // Gallop pattern: eighth-note chugs at ~170BPM = 0.088s per eighth
    // Pattern: chug chug chug REST chug chug chug REST (2 bars worth)
    const bpm = 170;
    const eighth = 60 / bpm / 2;
    const rootD = 73.4;   // Drop D
    const rootE = 82.4;   // E power chord variant
    const chugs: [number, number, number][] = [
      // Bar 1: D-D-D-rest-D-D-D-rest (gallop feel)
      [0.0, rootD, 0.30], [eighth, rootD, 0.26], [eighth * 2, rootD, 0.28],
      [eighth * 4, rootD, 0.30], [eighth * 5, rootD, 0.26], [eighth * 6, rootD, 0.28],
      // Bar 2: E-E-E-rest-D-D-D (build)
      [eighth * 8, rootE, 0.32], [eighth * 9, rootE, 0.28], [eighth * 10, rootE, 0.30],
      [eighth * 12, rootD, 0.34], [eighth * 13, rootD, 0.30], [eighth * 14, rootD, 0.32],
      // Bar 3: double-time chugs to climax
      [eighth * 16, rootD, 0.36], [eighth * 16.5, rootD, 0.30],
      [eighth * 17, rootE, 0.36], [eighth * 17.5, rootE, 0.30],
      [eighth * 18, rootD, 0.38], [eighth * 18.5, rootD, 0.32],
      [eighth * 19, rootE, 0.38], [eighth * 19.5, rootE, 0.32],
      [eighth * 20, rootD, 0.40],
    ];
    for (const [at, freq, vol] of chugs) {
      if (at < duration - 0.2) chugHit(at, eighth * 0.7, vol, freq);
    }

    // --- Sub bass drone — sustaining low-end rumble under the chug ---
    const subBass = ctx.createOscillator();
    subBass.type = 'sine';
    subBass.frequency.setValueAtTime(36.7, t0);  // D1
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, t0);
    subGain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.15);
    subGain.gain.setValueAtTime(0.22, t0 + duration - 0.3);
    subGain.gain.exponentialRampToValueAtTime(0.001, t0 + duration + 0.1);
    subBass.connect(subGain); subGain.connect(master);
    subBass.start(t0); subBass.stop(t0 + duration + 0.15);

    // --- Double-kick drum pattern ---
    const kick = (at: number, vol: number) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t0 + at);
      osc.frequency.exponentialRampToValueAtTime(35, t0 + at + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + at + 0.18);
      osc.connect(g); g.connect(master);
      osc.start(t0 + at); osc.stop(t0 + at + 0.2);
      // Beater click — noise transient
      noiseBurst(at, 0.03, vol * 0.5, 4500);
    };
    // Double-kick gallop synced to the chug rhythm
    for (let i = 0; i < 22; i++) {
      const at = i * eighth;
      if (at < duration - 0.15) kick(at, 0.28 + (at / duration) * 0.12);
    }

    // --- Snare crack (noise + body) on beats 2 and 4 ---
    const snare = (at: number, vol: number) => {
      noiseBurst(at, 0.12, vol, 7000);
      const body = ctx.createOscillator();
      body.type = 'triangle';
      body.frequency.setValueAtTime(220, t0 + at);
      body.frequency.exponentialRampToValueAtTime(120, t0 + at + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol * 0.6, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + at + 0.10);
      body.connect(g); g.connect(master);
      body.start(t0 + at); body.stop(t0 + at + 0.12);
    };
    snare(eighth * 4, 0.30);
    snare(eighth * 12, 0.34);
    snare(eighth * 18, 0.38);

    // --- Industrial noise layer — filtered white noise swell ---
    const indN = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const indBuf = ctx.createBuffer(1, indN, ctx.sampleRate);
    const indD = indBuf.getChannelData(0);
    for (let i = 0; i < indN; i++) indD[i] = Math.random() * 2 - 1;
    const indSrc = ctx.createBufferSource();
    indSrc.buffer = indBuf;
    const indFilt = ctx.createBiquadFilter();
    indFilt.type = 'bandpass';
    indFilt.frequency.setValueAtTime(400, t0);
    indFilt.frequency.exponentialRampToValueAtTime(2000, t0 + duration);
    indFilt.Q.value = 1.0;
    const indGain = ctx.createGain();
    indGain.gain.setValueAtTime(0.04, t0);
    indGain.gain.linearRampToValueAtTime(0.12, t0 + duration * 0.8);
    indGain.gain.exponentialRampToValueAtTime(0.001, t0 + duration + 0.1);
    indSrc.connect(indFilt); indFilt.connect(indGain); indGain.connect(master);
    indSrc.start(t0);

    // --- Forceful REVEAL IMPACT — massive low slam + distorted stab ---
    const impactAt = duration - 0.15;
    // Sub slam
    const slam = ctx.createOscillator();
    slam.type = 'sawtooth';
    slam.frequency.setValueAtTime(110, t0 + impactAt);
    slam.frequency.exponentialRampToValueAtTime(30, t0 + impactAt + 0.5);
    const slamDist = makeDistortion(120);
    const slamGain = ctx.createGain();
    slamGain.gain.setValueAtTime(0.45, t0 + impactAt);
    slamGain.gain.exponentialRampToValueAtTime(0.001, t0 + impactAt + 0.6);
    slam.connect(slamDist); slamDist.connect(slamGain); slamGain.connect(master);
    slam.start(t0 + impactAt); slam.stop(t0 + impactAt + 0.65);
    // Crash noise
    noiseBurst(impactAt, 0.5, 0.35, 5000);
  }

  resume() {
    this.ctx?.resume?.();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 0.3;
    }
    return this.muted;
  }

  get isMuted() { return this.muted; }

  /** Optional mobile haptics (feature-detected in haptic()); persisted per device. Default ON. */
  private hapticsEnabled: boolean = (() => {
    try { return typeof window === 'undefined' || window.localStorage.getItem('tet_haptic_v1') !== '0'; } catch { return true; }
  })();

  get hapticsOn() { return this.hapticsEnabled; }

  setHaptics(on: boolean) {
    this.hapticsEnabled = on;
    try { window.localStorage.setItem('tet_haptic_v1', on ? '1' : '0'); } catch { /* storage blocked */ }
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'square', volume: number = 0.2) {
    if (!this.ctx) return;
    this.oscVoice(this.ctx.currentTime, type, freq, freq, duration, volume);
  }

  private playNoise(duration: number, volume: number = 0.1) {
    if (!this.ctx) return;
    // Raw white noise is the loudest "arcade" tell — shave the fizz off the top.
    this.noiseVoice(this.ctx.currentTime, duration, volume, 'lowpass', 6500, 6500, 0.5);
  }

  /** Pitch-swept oscillator — glides fromFreq → toFreq (down = impact, up = whoosh). */
  private playSweep(
    fromFreq: number, toFreq: number, duration: number,
    type: OscillatorType = 'sawtooth', volume: number = 0.2,
    out: AudioNode | null = null,
  ) {
    if (!this.ctx) return;
    this.oscVoice(this.ctx.currentTime, type, fromFreq, toFreq, duration, volume, out);
  }

  /** Band-limited noise burst (lowpass = wet tear, bandpass = gristle/metal shred). */
  private playFilteredNoise(
    duration: number, volume: number,
    filterType: BiquadFilterType, filterFreq: number, q: number = 1,
  ) {
    if (!this.ctx) return;
    this.noiseVoice(this.ctx.currentTime, duration, volume, filterType, filterFreq, filterFreq, q);
  }

  // ===== ACTION SFX ENGINE =====
  // Every procedural voice now runs through the action bus: low-shelf weight,
  // a cut in the harsh 3 kHz "chiptune" band, tape saturation, glue
  // compression and a dark room-reverb send, so layers read as one physical
  // event instead of stacked arcade beeps.

  private get fxOut(): AudioNode | null { return this.fxIn ?? this.masterGain; }

  /** Shared per-event pitch jitter (cents): all layers of one sound move together, consecutive sounds never repeat. */
  private evJitter(): number {
    const t = this.ctx ? this.ctx.currentTime : 0;
    if (t !== this.jitterAt) { this.jitterAt = t; this.jitterCents = (Math.random() * 2 - 1) * 38; }
    return this.jitterCents;
  }

  /** Rate-limit a sound key so pellet/burst spam can't machine-gun identical voices. */
  private gate(key: string, gap: number): boolean {
    if (!this.ctx) return false;
    const t = this.ctx.currentTime;
    const last = this.gateAt.get(key) ?? -1;
    if (t - last < gap) return false;
    this.gateAt.set(key, t);
    return true;
  }

  /** Core oscillator voice: 4 ms attack (no clicks), tracking lowpass on buzzy waves, event jitter. */
  private oscVoice(
    t0: number, type: OscillatorType, fromFreq: number, toFreq: number,
    duration: number, volume: number, dest?: AudioNode | null,
  ) {
    if (!this.ctx) return;
    const out = dest ?? this.fxOut;
    if (!out) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.detune.value = this.evJitter();
    osc.frequency.setValueAtTime(Math.max(1, fromFreq), t0);
    if (toFreq !== fromFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, toFreq), t0 + duration);
    const gain = this.ctx.createGain();
    const atk = Math.min(0.004, duration * 0.25);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    let head: AudioNode = osc;
    if (type === 'square' || type === 'sawtooth') {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = Math.min(5200, Math.max(700, Math.max(fromFreq, toFreq) * 7));
      lp.Q.value = 0.5;
      osc.connect(lp);
      head = lp;
    }
    head.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** Core noise voice: cached white/brown buffers at random offsets, optional swept filter. */
  private noiseVoice(
    t0: number, duration: number, volume: number,
    filterType: BiquadFilterType | null, fFrom: number, fTo: number, q: number = 1,
    dest?: AudioNode | null, brown?: boolean,
  ) {
    if (!this.ctx || !this.noiseWhite || !this.noiseBrown) return;
    const out = dest ?? this.fxOut;
    if (!out) return;
    const useBrown = brown ?? (filterType === 'lowpass' && fFrom <= 700);
    const buf = useBrown ? this.noiseBrown : this.noiseWhite;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = Math.pow(2, this.evJitter() / 1200);
    const gain = this.ctx.createGain();
    const atk = Math.min(0.003, duration * 0.2);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(Math.max(0.0002, volume), t0 + atk);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    let head: AudioNode = src;
    if (filterType) {
      const f = this.ctx.createBiquadFilter();
      f.type = filterType;
      f.frequency.setValueAtTime(Math.max(20, fFrom), t0);
      if (fTo !== fFrom) f.frequency.exponentialRampToValueAtTime(Math.max(20, fTo), t0 + duration);
      f.Q.value = q;
      src.connect(f);
      head = f;
    }
    head.connect(gain);
    gain.connect(out);
    src.start(t0, Math.random() * Math.max(0, buf.duration - 0.1));
    src.stop(t0 + duration + 0.02);
  }

  /** Kick-drum style sine pitch drop — the physical body of every hit. */
  private thump(t: number, from: number, to: number, dur: number, vol: number, dest?: AudioNode | null) {
    this.oscVoice(t, 'sine', from, to, dur, vol, dest);
  }

  /** Struck steel plate: inharmonic partials + strike noise. */
  private clang(t: number, base: number, dur: number, vol: number, dest?: AudioNode | null) {
    const ratios = [1, 2.32, 3.86, 5.41, 7.13];
    for (let i = 0; i < ratios.length; i++) {
      const f = base * ratios[i];
      if (f > 16000) break;
      this.oscVoice(t, 'sine', f, f * 0.985, dur * (1 - i * 0.14), vol / (1 + i * 0.8), dest);
    }
    this.noiseVoice(t, 0.025, vol * 1.6, 'bandpass', Math.min(12000, base * 4), Math.min(12000, base * 4), 1.2, dest);
  }

  /** Scattered debris ticks front-loaded over a time span (gravel, shrapnel, shards). */
  private debris(t: number, span: number, count: number, vol: number, freq: number, dest?: AudioNode | null) {
    for (let i = 0; i < count; i++) {
      const dt = Math.pow(Math.random(), 1.6) * span;
      const f = freq * (0.6 + Math.random() * 0.9);
      this.noiseVoice(t + dt, 0.015 + Math.random() * 0.03, vol * (0.5 + Math.random() * 0.7) * (1 - (dt / span) * 0.6), 'bandpass', f, f, 2.5, dest);
    }
  }

  /** Layered detonation: shock crack → concussion → fireball → roar → debris → rolling tail. */
  private boom(t: number, size: number) {
    const s = Math.max(0.2, size);
    this.noiseVoice(t, 0.04, 0.45, 'highpass', 1800, 1800, 0.7);
    this.thump(t, 95, 26, 0.35 + 0.35 * s, Math.min(1, 0.55 + 0.25 * s));
    this.noiseVoice(t, 0.35 + 0.7 * s, 0.5, 'lowpass', 3600, 110, 0.5, null, true);
    this.noiseVoice(t, 0.2 + 0.25 * s, 0.22, 'bandpass', 1000, 260, 0.8);
    this.debris(t + 0.07, 0.4 + 0.6 * s, Math.round(5 + 9 * s), 0.06, 2600);
    this.noiseVoice(t + 0.03, 1.0 + 0.9 * s, 0.28 * s + 0.1, 'lowpass', 700, 70, 0.5, this.verbIn, true);
  }

  /** Heavy ordnance report: pressure crack, low body, restrained machinery,
   * and a dark resonant tail. Variation is intentionally small so repeated
   * fire reads as the same weapon without sounding sample-looped. */
  private heavyReport(
    t: number,
    opts: {
      bodyHz: number;
      bodyDur: number;
      bodyVol: number;
      crackHz: number;
      crackVol: number;
      resonanceHz: number;
      resonanceDur: number;
      resonanceVol: number;
      tailHz: number;
      tailDur: number;
      tailVol: number;
      scatter?: boolean;
    },
  ) {
    const body = opts.bodyHz * (0.985 + Math.random() * 0.03);
    const crack = opts.crackHz * (0.94 + Math.random() * 0.12);
    const resonance = opts.resonanceHz * (0.97 + Math.random() * 0.06);
    const tail = opts.tailHz * (0.96 + Math.random() * 0.08);

    // Pressure crack: filtered rather than a raw oscillator transient.
    this.noiseVoice(t, 0.022 + Math.random() * 0.012, opts.crackVol, 'highpass', crack, crack, 0.8);
    // Fixed-frequency sine body: weight without an arcade-style pitch drop.
    this.oscVoice(t, 'sine', body, body, opts.bodyDur, opts.bodyVol);
    // Brown filtered blast gives the shot a physical air-displacement layer.
    this.noiseVoice(t, opts.bodyDur * 0.9, opts.bodyVol * 0.72, 'lowpass', 1700 + Math.random() * 500, 190, 0.55, null, true);
    // Inharmonic plate resonance provides the metallic identity.
    this.clang(t + 0.012 + Math.random() * 0.008, resonance, opts.resonanceDur, opts.resonanceVol);
    if (opts.scatter) this.debris(t + 0.02, 0.08, 4, 0.035, 2400 + Math.random() * 900);
    // Dark room tail keeps the report large without adding a bright arcade ring.
    this.noiseVoice(t + 0.025, opts.tailDur, opts.tailVol, 'lowpass', tail, Math.max(70, tail * 0.16), 0.5, this.verbIn, true);
  }

  /** Device vibration (mobile) — throttled, silent when muted or unsupported. */
  private haptic(pattern: number | number[], delayS: number = 0) {
    if (this.muted || !this.hapticsEnabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastHaptic < 55) return;
    this.lastHaptic = now;
    const fire = () => { try { navigator.vibrate(pattern); } catch { /* blocked before user gesture */ } };
    if (delayS > 0.01) setTimeout(fire, delayS * 1000); else fire();
  }

  /** Karplus-Strong plucked string, cached per pitch/length/brightness. */
  private pluckBuffer(freq: number, seconds: number, bright: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const key = `${freq.toFixed(2)}|${seconds}|${bright}`;
    const cached = this.pluckCache.get(key);
    if (cached) return cached;
    const sr = this.ctx.sampleRate;
    const n = Math.floor(sr * seconds);
    const period = Math.max(2, Math.round(sr / freq));
    const buf = this.ctx.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    const ring = new Float32Array(period);
    let prev = 0;
    for (let i = 0; i < period; i++) { prev = bright * (Math.random() * 2 - 1) + (1 - bright) * prev; ring[i] = prev; }
    let idx = 0;
    for (let i = 0; i < n; i++) {
      const cur = ring[idx];
      const nxt = ring[(idx + 1) % period];
      d[i] = cur;
      ring[idx] = 0.997 * 0.5 * (cur + nxt);
      idx = (idx + 1) % period;
    }
    this.pluckCache.set(key, buf);
    return buf;
  }

  /** Distorted guitar power chord. mute: 0 = open ring … 1 = tight palm mute. */
  private guitarChord(
    t: number, rootHz: number, dur: number, vol: number, mute: number,
    intervals: number[] = [1, 1.4983, 2],
  ) {
    if (!this.ctx || !this.guitarIn) return;
    const len = mute > 0.5 ? 0.45 : 2.0;
    for (let i = 0; i < intervals.length; i++) {
      const buf = this.pluckBuffer(rootHz * intervals[i], len, 0.75);
      if (!buf) continue;
      const st = t + i * 0.007;                       // down-strum spread
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.detune.value = (Math.random() * 2 - 1) * 6; // human tuning drift
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900 + (1 - mute) * 5000;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(vol, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + dur);
      src.connect(lp); lp.connect(g); g.connect(this.guitarIn);
      src.start(st);
      src.stop(st + Math.min(len, dur + 0.02));
    }
    this.noiseVoice(t, 0.012, 0.25 * vol, 'bandpass', 2500, 2500, 1.5, this.guitarIn); // pick attack
  }

  /** Bass-guitar "speaker haptic": a low plucked note + cone-pushing sub thump + device vibration. */
  playBassHaptic(strength: number = 0.6, semis: number = 0, at?: number) {
    if (!this.ctx || this.muted || !this.bassIn) return;
    const now = this.ctx.currentTime;
    const t = at ?? now;
    const f = 41.2 * Math.pow(2, semis / 12); // E1 base
    const buf = this.pluckBuffer(f, 1.2, 0.35);
    if (buf) {
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.5 * strength, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 + strength * 0.5);
      src.connect(g); g.connect(this.bassIn);
      src.start(t);
      src.stop(t + 1.2);
    }
    this.thump(t, f * 2.2, f * 0.9, 0.18 + strength * 0.12, 0.18 * strength);
    this.haptic(Math.round(8 + 22 * strength), t - now);
  }

  /** Builds the action bus, reverb, noise banks, guitar amp and bass rig. */
  private buildActionBus() {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain) return;
    const sr = ctx.sampleRate;
    // Noise banks (2 s, looped at random offsets)
    const len = sr * 2;
    this.noiseWhite = ctx.createBuffer(1, len, sr);
    this.noiseBrown = ctx.createBuffer(1, len, sr);
    const w = this.noiseWhite.getChannelData(0);
    const b = this.noiseBrown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const r = Math.random() * 2 - 1;
      w[i] = r;
      last = (last + 0.02 * r) / 1.02;
      b[i] = last * 3.5;
    }
    // Dry chain: weight → de-harsh → air trim → tape saturation → glue → limiter (sfxGain)
    this.fxIn = ctx.createGain();
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 95; low.gain.value = 5;
    const harsh = ctx.createBiquadFilter(); harsh.type = 'peaking'; harsh.frequency.value = 2900; harsh.Q.value = 1; harsh.gain.value = -4;
    const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 8500; air.gain.value = -3;
    const tape = ctx.createWaveShaper(); tape.curve = this.driveCurve(1.6); tape.oversample = '2x';
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -20; glue.knee.value = 10; glue.ratio.value = 3; glue.attack.value = 0.01; glue.release.value = 0.25;
    this.fxIn.connect(low); low.connect(harsh); harsh.connect(air); air.connect(tape); tape.connect(glue); glue.connect(this.sfxGain);
    // Room reverb: dark concrete hall, fed by a small send + an explicit wet input for tails
    this.verbIn = ctx.createGain();
    const send = ctx.createGain(); send.gain.value = 0.14;
    this.fxIn.connect(send); send.connect(this.verbIn);
    const conv = ctx.createConvolver(); conv.buffer = this.makeImpulse(1.8);
    const verbLp = ctx.createBiquadFilter(); verbLp.type = 'lowpass'; verbLp.frequency.value = 4500;
    const verbRet = ctx.createGain(); verbRet.gain.value = 0.5;
    this.verbIn.connect(conv); conv.connect(verbLp); verbLp.connect(verbRet); verbRet.connect(this.sfxGain);
    // Guitar amp: tighten → high-gain drive → cab sim (scooped mids, presence, rolled-off fizz)
    this.guitarIn = ctx.createGain();
    const tight = ctx.createBiquadFilter(); tight.type = 'highpass'; tight.frequency.value = 110;
    const drive = ctx.createWaveShaper(); drive.curve = this.driveCurve(26); drive.oversample = '4x';
    const scoop = ctx.createBiquadFilter(); scoop.type = 'peaking'; scoop.frequency.value = 520; scoop.Q.value = 0.9; scoop.gain.value = -4;
    const presence = ctx.createBiquadFilter(); presence.type = 'peaking'; presence.frequency.value = 1500; presence.Q.value = 0.8; presence.gain.value = 4;
    const cab = ctx.createBiquadFilter(); cab.type = 'lowpass'; cab.frequency.value = 4600; cab.Q.value = 0.7;
    const amp = ctx.createGain(); amp.gain.value = 0.09;
    this.guitarIn.connect(tight); tight.connect(drive); drive.connect(scoop); scoop.connect(presence); presence.connect(cab); cab.connect(amp); amp.connect(this.fxIn);
    // Bass rig: round lowpass + light grit
    this.bassIn = ctx.createGain();
    const bassLp = ctx.createBiquadFilter(); bassLp.type = 'lowpass'; bassLp.frequency.value = 850;
    const bassDrive = ctx.createWaveShaper(); bassDrive.curve = this.driveCurve(3); bassDrive.oversample = '2x';
    const bassOut = ctx.createGain(); bassOut.gain.value = 0.28;
    this.bassIn.connect(bassLp); bassLp.connect(bassDrive); bassDrive.connect(bassOut); bassOut.connect(this.fxIn);
  }

  /** tanh soft-clip curve; k = drive amount. */
  private driveCurve(k: number): Float32Array {
    const n = 2048;
    const c = new Float32Array(n);
    const norm = Math.tanh(k);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(k * x) / norm;
    }
    return c;
  }

  /** Synthetic stereo impulse: sparse early reflections + a tail that darkens as it decays. */
  private makeImpulse(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const n = Math.floor(sr * seconds);
    const ir = ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const p = i / n;
        const a = 0.6 - 0.52 * p;
        lp += a * ((Math.random() * 2 - 1) - lp);
        const early = i < sr * 0.08 && Math.random() < 0.003 ? 4 : 1;
        d[i] = lp * Math.pow(1 - p, 3.4) * early;
      }
    }
    return ir;
  }

  // ===== UI / MENU SFX — DISTORTED GUITAR RIFF + BASS HAPTICS =====
  // Every menu move plays the next palm-muted chug of a metal riff (resets
  // after a pause), confirms ring out as open power chords, and commits land
  // with a bass-guitar thump through the speakers plus device vibration.

  /** Next palm-muted chug of the menu riff when the highlighted item changes. */
  playUiHover() {
    if (!this.ctx || this.muted || !this.gate('uiHover', 0.06)) return;
    const now = this.ctx.currentTime;
    if (now - this.riffLast > 1.4) this.riffIndex = 0;
    this.riffLast = now;
    const semis = AudioManager.RIFF[this.riffIndex % AudioManager.RIFF.length];
    this.riffIndex++;
    const accent = this.riffIndex % 4 === 1;
    this.guitarChord(now, AudioManager.E2 * Math.pow(2, semis / 12), accent ? 0.22 : 0.13, accent ? 0.4 : 0.3, accent ? 0.55 : 0.85);
  }

  /** Open, ringing power chord on the current riff note + light bass thump. */
  playUiSelect() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const semis = AudioManager.RIFF[Math.max(0, this.riffIndex - 1) % AudioManager.RIFF.length];
    this.guitarChord(now, AudioManager.E2 * Math.pow(2, semis / 12), 0.9, 0.55, 0);
    this.playBassHaptic(0.45, semis, now);
  }

  /** Back / cancel: a quick descending two-chug slide. */
  playUiBack() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.guitarChord(now, AudioManager.E2 * Math.pow(2, 5 / 12), 0.1, 0.42, 0.7);
    this.guitarChord(now + 0.07, AudioManager.E2, 0.22, 0.45, 0.6);
    this.haptic(10);
  }

  /** Toggles / segmented selectors: one tight high chug + tick haptic. */
  playUiToggle() {
    if (!this.ctx || this.muted) return;
    this.guitarChord(this.ctx.currentTime, AudioManager.E2 * Math.pow(2, 7 / 12), 0.09, 0.38, 0.9);
    this.haptic(8);
  }

  /** DEPLOY: pick-slide screech into a huge open E5 with the bass slamming under it. */
  playUiDeploy() {
    if (!this.ctx || this.muted || !this.guitarIn) return;
    const now = this.ctx.currentTime;
    this.noiseVoice(now, 0.22, 0.35, 'bandpass', 3200, 700, 4, this.guitarIn);
    this.guitarChord(now + 0.2, AudioManager.E2, 1.8, 0.62, 0, [1, 1.4983, 2, 3]);
    this.playBassHaptic(1, 0, now + 0.2);
    this.thump(now + 0.2, 80, 34, 0.5, 0.26);
  }

  /** Denied: dissonant tritone dead-chug, twice. */
  playUiError() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    this.guitarChord(now, AudioManager.E2 * Math.pow(2, 1 / 12), 0.1, 0.42, 0.9, [1, 1.4142]);
    this.guitarChord(now + 0.1, AudioManager.E2 * Math.pow(2, 1 / 12), 0.14, 0.42, 0.9, [1, 1.4142]);
    this.haptic([20, 30, 20]);
  }

  /** Pick a sample variant, never repeating the previous one. */
  private pickVariant(keys: string[], last: number): number {
    if (keys.length < 2 || last < 0) return Math.floor(Math.random() * keys.length);
    let i = Math.floor(Math.random() * (keys.length - 1));
    if (i >= last) i += 1;
    return i;
  }

  /** Projectile hit on enemy: quiet tick, cycles variants, rate-gated. */
  playHitMarker() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this._lastHitMarkerAt < 0.05) return;
    this._lastHitMarkerAt = now;
    const i = this.pickVariant(AudioManager.HIT_MARKER_SAMPLES, this._lastHitMarkerSample);
    this._lastHitMarkerSample = i;
    this.playSample(AudioManager.HIT_MARKER_SAMPLES[i], { volume: 0.32 });
  }

  playShoot(weapon: string) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (weapon === 'MALICE') {
      const ci = this.pickVariant(AudioManager.CANNON_SAMPLES, this._lastCannonSample);
      this._lastCannonSample = ci;
      if (this.playSample(AudioManager.CANNON_SAMPLES[ci], { volume: 0.9 })) { this.haptic(22); return; }
      // MALICE — main-gun report: pressure crack, low hull body, steel plate
      // resonance, and a dark room tail. No square/saw voice or pitch sweep.
      this.heavyReport(t, {
        bodyHz: 76, bodyDur: 0.34, bodyVol: 0.72,
        crackHz: 2450, crackVol: 0.5,
        resonanceHz: 170 + Math.random() * 24, resonanceDur: 0.32, resonanceVol: 0.055,
        tailHz: 900, tailDur: 1.1, tailVol: 0.28,
      });
      this.noiseVoice(t, 0.11, 0.16, 'bandpass', 1000 + Math.random() * 180, 620, 0.9);
      this.clang(t + 0.34, 1650 + Math.random() * 180, 0.12, 0.018);
      this.haptic(22);
    } else {
      const si = this.pickVariant(AudioManager.SHOTGUN_SAMPLES, this._lastShotgunSample);
      this._lastShotgunSample = si;
      if (this.playSample(AudioManager.SHOTGUN_SAMPLES[si], { volume: 0.9 })) { this.haptic(26); return; }
      // HELLSTORM — hull shotgun: broad pressure, pellet scatter, receiver
      // resonance, and a dark report tail. No square/saw voice or pitch sweep.
      this.heavyReport(t, {
        bodyHz: 84, bodyDur: 0.3, bodyVol: 0.78,
        crackHz: 2150, crackVol: 0.43,
        resonanceHz: 430 + Math.random() * 120, resonanceDur: 0.18, resonanceVol: 0.065,
        tailHz: 980, tailDur: 0.9, tailVol: 0.27, scatter: true,
      });
      this.noiseVoice(t, 0.13, 0.2, 'bandpass', 760 + Math.random() * 100, 380, 0.7);
      this.clang(t + 0.22, 500 + Math.random() * 70, 0.06, 0.022);
      this.noiseVoice(t + 0.3, 0.035, 0.12, 'bandpass', 1900, 1500, 2);
      this.clang(t + 0.3, 620 + Math.random() * 70, 0.07, 0.026);
      this.haptic(26);
    }
  }

  // ===== Session 79 — shotgun magazine cues (procedural, in-house; no asset files) =====
  /** Last shell chambered: a thin high tick so the empty mag is heard coming. */
  playLastShell() {
    if (!this.ctx || this.muted || !this.gate('lastShell', 0.12)) return;
    const t = this.ctx.currentTime + 0.12;
    this.clang(t, 1900, 0.06, 0.02);
    this.noiseVoice(t, 0.02, 0.08, 'bandpass', 3600, 3600, 3);
  }

  /** Empty trigger pull: hollow dry click, no report. */
  playDryFire() {
    if (!this.ctx || this.muted || !this.gate('dryFire', 0.2)) return;
    const t = this.ctx.currentTime;
    this.noiseVoice(t, 0.018, 0.16, 'bandpass', 2400, 2000, 4);
    this.clang(t + 0.005, 900, 0.04, 0.014);
    this.haptic(6);
  }

  /** Magazine full: pump back, shell seat, ready click. */
  playShotgunReady() {
    if (!this.ctx || this.muted || !this.gate('sgReady', 0.3)) return;
    const t = this.ctx.currentTime;
    this.noiseVoice(t, 0.04, 0.14, 'bandpass', 1300, 1000, 2);
    this.clang(t, 480, 0.06, 0.02);
    this.noiseVoice(t + 0.09, 0.035, 0.14, 'bandpass', 1900, 1500, 2);
    this.clang(t + 0.09, 660, 0.06, 0.022);
    this.clang(t + 0.17, 1500, 0.04, 0.016);
  }

  /** SARGE — compact, hard Slug-Buck report with a bright buckshot crack. */
  playSargeSlugBuck() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.heavyReport(t, {
      bodyHz: 112, bodyDur: 0.14, bodyVol: 0.34,
      crackHz: 2600, crackVol: 0.25,
      resonanceHz: 880 + Math.random() * 100, resonanceDur: 0.07, resonanceVol: 0.04,
      tailHz: 700, tailDur: 0.34, tailVol: 0.09, scatter: true,
    });
  }

  /** SARGE — heavy pump-action discharge and metallic receiver kick. */
  playSargePumpBlast() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.heavyReport(t, {
      bodyHz: 96, bodyDur: 0.22, bodyVol: 0.55,
      crackHz: 1950, crackVol: 0.31,
      resonanceHz: 210 + Math.random() * 35, resonanceDur: 0.13, resonanceVol: 0.075,
      tailHz: 760, tailDur: 0.55, tailVol: 0.14,
    });
    this.noiseVoice(t + 0.045, 0.07, 0.18, 'bandpass', 3200, 1500, 1.5);
    this.haptic(24);
  }

  playSargeIncendiaryShot() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.thump(t, 125, 44, 0.1, 0.28);
    this.noiseVoice(t, 0.08, 0.24, 'bandpass', 3200, 1400, 1.2);
    this.noiseVoice(t + 0.035, 0.12, 0.12, 'highpass', 2600, 4200, 0.8);
  }

  playSargeBarrageStart() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.thump(t, 88, 36, 0.28, 0.45);
    this.clang(t + 0.05, 420, 0.16, 0.05);
    this.noiseVoice(t + 0.04, 0.24, 0.18, 'bandpass', 1800, 900, 1.2);
  }

  playMastodonCannon(side: -1 | 1, rapid: boolean) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const root = side < 0 ? 68 : 92; // one-two: low left, higher right
    this.heavyReport(t, {
      bodyHz: root, bodyDur: rapid ? 0.12 : 0.17, bodyVol: rapid ? 0.3 : 0.4,
      crackHz: 1450, crackVol: rapid ? 0.2 : 0.27,
      resonanceHz: (side < 0 ? 170 : 260) + Math.random() * 28, resonanceDur: 0.09, resonanceVol: 0.04,
      tailHz: 650, tailDur: rapid ? 0.35 : 0.5, tailVol: rapid ? 0.1 : 0.13,
    });
  }

  playMastodonShotgun() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.heavyReport(t, {
      bodyHz: 78, bodyDur: 0.28, bodyVol: 0.64,
      crackHz: 2200, crackVol: 0.32,
      resonanceHz: 165 + Math.random() * 32, resonanceDur: 0.17, resonanceVol: 0.065,
      tailHz: 680, tailDur: 0.65, tailVol: 0.16, scatter: true,
    });
    this.noiseVoice(t + 0.015, 0.13, 0.18, 'bandpass', 2700, 700, 1.4);
    this.haptic(28);
  }

  playWarDrumsStart() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.thump(t, 58, 26, 0.48, 0.72);
    this.noiseVoice(t, 0.3, 0.22, 'lowpass', 800, 100, 0.6, null, true);
    this.clang(t + 0.12, 350, 0.12, 0.055);
  }

  playWarDrumBeat() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.thump(t, 62, 32, 0.24, 0.38);
    this.clang(t + 0.035, 140, 0.11, 0.035);
  }

  playMastodonWarDrumsDash() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.thump(t, 48, 22, 0.34, 0.62);
    this.thump(t + 0.055, 72, 30, 0.16, 0.32);
    this.noiseVoice(t, 0.28, 0.28, 'bandpass', 260, 1600, 0.8);
    this.clang(t + 0.045, 190, 0.18, 0.055);
    this.haptic(24);
  }

  /** WULF — suppressed report. Muffled thup + cycling bolt; no crack, no wall
   *  report, no reverb send. heavy=true is the scoped cannon, false the shotgun. */
  playSuppressed(heavy: boolean) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.noiseVoice(t, heavy ? 0.07 : 0.09, heavy ? 0.22 : 0.26, 'lowpass', heavy ? 900 : 1300, 260, 0.7, null, true);
    this.thump(t, heavy ? 92 : 80, 40, heavy ? 0.14 : 0.12, heavy ? 0.32 : 0.28);
    this.noiseVoice(t + 0.05, 0.025, 0.06, 'bandpass', 2600, 2200, 3);
    this.clang(t + 0.06, heavy ? 880 : 640, 0.05, 0.012);
    this.haptic(heavy ? 14 : 12);
  }

  /** FROST — SMG round: tight snap, light body. Fires ~12Hz so it stays thin. */
  playSmg() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.noiseVoice(t, 0.022, 0.18, 'bandpass', 3000, 2200, 0.9);
    this.thump(t, 150, 70, 0.05, 0.14);
  }

  /** FROST — flare launch: hollow pop + fizzing hiss. */
  playFlare() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.thump(t, 220, 90, 0.12, 0.3);
    this.noiseVoice(t + 0.02, 0.5, 0.14, 'highpass', 3500, 6000, 0.6);
    this.haptic(16);
  }

  /** Time-scheduled tone — like playTone but starts at an absolute AudioContext time. */
  /** Time-scheduled tone — like playTone but starts at an absolute AudioContext time. */
  private scheduleTone(startTime: number, freq: number, duration: number, type: OscillatorType, volume: number) {
    this.oscVoice(startTime, type, freq, freq, duration, volume);
  }

  /** Time-scheduled filtered noise burst — starts at an absolute AudioContext time. */
  private scheduleNoise(startTime: number, duration: number, volume: number, filterType: BiquadFilterType, filterFreq: number, q: number = 1) {
    this.noiseVoice(startTime, duration, volume, filterType, filterFreq, filterFreq, q);
  }

  /** RED RIG BURST MG — rising servo spin-up whine as the barrel comes to speed. */
  playMgWindup() {
    // Fast upward servo whine 200 -> 820 Hz, thin metallic edge.
    this.playSweep(200, 820, 0.09, 'sawtooth', 0.12);
    this.playSweep(400, 1640, 0.09, 'square', 0.05); // harmonic shimmer
    this.playFilteredNoise(0.06, 0.05, 'bandpass', 1800, 2.2); // mechanical air
  }

  /** RED RIG BURST MG — a tight 3-round burst. Supersonic crack, chest thump, bark, brass. */
  playMgBurst() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const step = 0.045;
    for (let i = 0; i < 3; i++) {
      const dt = t0 + i * step;
      this.noiseVoice(dt, 0.022, 0.4, 'highpass', 2800, 2800, 0.7);   // crack
      this.thump(dt, 140 - i * 6, 52, 0.08, 0.5);                    // body
      this.noiseVoice(dt, 0.06, 0.22, 'bandpass', 1300, 700, 0.8);    // bark
    }
    // Report off the walls + brass hitting the deck.
    this.noiseVoice(t0 + 0.03, 0.5, 0.16, 'lowpass', 900, 120, 0.5, this.verbIn, true);
    this.clang(t0 + 0.18, 2600, 0.08, 0.015);
    this.clang(t0 + 0.25, 2900, 0.07, 0.012);
    this.haptic(12);
  }

  /** RED RIG BURST MG — barrel overheats: venting steam hiss + a low metal groan. */
  playMgOverheat() {
    this.playFilteredNoise(0.55, 0.16, 'highpass', 3200, 0.7); // pressurised steam hiss
    this.playFilteredNoise(0.4, 0.1, 'bandpass', 1500, 1.2);   // wet vent texture
    this.playSweep(180, 70, 0.5, 'sawtooth', 0.14);            // stressed metal groan
    this.playTone(55, 0.5, 'square', 0.1);                     // low body
  }

  /** RED RIG BURST MG — cooldown complete: a crisp ready tick/blip. */
  playMgCooldownReady() {
    this.playTone(880, 0.05, 'square', 0.12);
    this.playTone(1320, 0.04, 'sine', 0.08);
    this.playFilteredNoise(0.03, 0.05, 'bandpass', 3000, 2.0);
  }

  playDevour(chainCount: number) {
    const basePitch = 200 + chainCount * 30;
    this.playTone(basePitch, 0.2, 'sawtooth', 0.22);
    this.playTone(basePitch * 1.5, 0.15, 'square', 0.15);
    // Meaty crunch layer — multiple low freq hits for visceral bite
    this.playTone(50, 0.18, 'square', 0.3);
    this.playTone(35, 0.2, 'sawtooth', 0.25);
    this.playTone(80, 0.1, 'square', 0.15);
    // CRUNCH CORE — fast downward sweep = the hull caving in under the jaws
    this.playSweep(180, 38, 0.16, 'sawtooth', 0.3);
    this.playSweep(90, 24, 0.22, 'square', 0.22);
    // Wet meat tear (lowpass noise) + gristle shred (bandpass noise)
    this.playFilteredNoise(0.13, 0.26, 'lowpass', 900, 0.7);
    this.playFilteredNoise(0.08, 0.16, 'bandpass', 2600, 1.4);
    // Bright metallic teeth clack on contact
    this.playTone(720 + chainCount * 40, 0.05, 'square', 0.12);
    // Gore squelch layer
    this.playTone(150, 0.06, 'sine', 0.12);
    // SAW-CLAW serration — the articulated mandible blades gnashing through the
    // hull. A fast high buzz-sweep + a servo clamp that matches the BREACHER rig.
    this.playSweep(1400, 480, 0.07, 'sawtooth', 0.1);   // serrated teeth gnash
    this.playFilteredNoise(0.06, 0.12, 'bandpass', 3400, 2.2); // metal-on-metal shred
    this.playSweep(300, 90, 0.1, 'square', 0.16);        // claw servo clamp-down
    // DEEP BODY THUMP — the gut-level 'weight' of the consume (added juice pass)
    this.playTone(30, 0.18, 'sine', 0.26);
    // Chain shimmer — a bright ascending sparkle that rewards deep chains
    if (chainCount >= 3) {
      this.playSweep(900, 1900, 0.14, 'sine', 0.09);
      this.playTone(1600 + chainCount * 40, 0.1, 'sine', 0.06);
    }
  }

  /** Quick predatory bite on a dash-devour kill — a forward lunge whoosh that
   *  snaps into a wet crunch. Tuned to feel fast and satisfying on repeat. */
  playDashKillBite() {
    // Lunge whoosh — rising then the jaws snap down
    this.playSweep(260, 620, 0.07, 'sawtooth', 0.14);
    this.playSweep(540, 70, 0.12, 'sawtooth', 0.26); // snap-down crunch
    this.playTone(46, 0.12, 'square', 0.24);          // sub thud
    this.playFilteredNoise(0.09, 0.2, 'lowpass', 1100, 0.6); // wet tear
    this.playTone(880, 0.04, 'square', 0.1);          // teeth clack
  }

  /** Apex execution stinger — the climactic crunch when a chomp finishes an
   *  elite/apex target. Big, cinematic, screen-stopping. */
  playApexExecution() {
    // Wind-up whoosh — the jaws draw back before the killing bite (added juice pass)
    this.playSweep(140, 520, 0.12, 'sawtooth', 0.14);
    // Deep body-drop sub — the world flinches on the kill
    this.playTone(24, 0.6, 'sine', 0.3);
    // Descending guillotine crunch stack
    this.playSweep(420, 50, 0.3, 'sawtooth', 0.3);
    this.playSweep(210, 30, 0.42, 'square', 0.24);
    this.playTone(40, 0.5, 'sawtooth', 0.2);          // long sub rumble
    this.playFilteredNoise(0.28, 0.26, 'lowpass', 800, 0.7);  // heavy gore
    this.playFilteredNoise(0.16, 0.18, 'bandpass', 3000, 1.6); // bone/metal shred
    // Bright finishing ring — the "kill confirmed" exclamation
    this.playTone(1320, 0.12, 'sine', 0.1);
    this.playTone(1760, 0.08, 'sine', 0.07);
  }

  /** Emotion Frame SFX — the cinematic money-shot stinger that fires with the comic
   *  panel on elite/apex fatality bites. A massive wet metallic CRUNCH that cuts through
   *  the mix, followed by a sub-bass body-drop thud and a bright resonant ring.
   *  apex = true for Jennifer-tier kills (deeper, longer, more sub). */
  playEmotionFrameHit(apex: boolean) {
    // 1. CRUNCH CORE — descending metallic impact, two detuned oscillators for width
    this.playSweep(apex ? 480 : 360, apex ? 32 : 44, apex ? 0.38 : 0.3, 'sawtooth', 0.36);
    this.playSweep(apex ? 260 : 200, apex ? 22 : 30, apex ? 0.44 : 0.36, 'square', 0.3);
    // 2. SUB BODY-DROP — the gut-punch floor shake
    this.playTone(apex ? 28 : 36, apex ? 0.6 : 0.45, 'sawtooth', 0.28);
    this.playTone(apex ? 18 : 24, apex ? 0.5 : 0.38, 'square', 0.22);
    // 3. WET TEAR — filtered noise for the biological horror
    this.playFilteredNoise(apex ? 0.3 : 0.22, 0.28, 'lowpass', apex ? 700 : 900, 0.8);
    this.playFilteredNoise(0.14, 0.18, 'bandpass', apex ? 3400 : 2800, 1.8);
    // 4. METALLIC SCREECH — teeth-on-hull shred
    this.playSweep(apex ? 1800 : 1400, apex ? 600 : 500, 0.08, 'sawtooth', 0.1);
    // 5. FINISHING RING — the "kill confirmed" resonance (higher + longer for apex)
    this.playTone(apex ? 1540 : 1320, 0.16, 'sine', 0.08);
    this.playTone(apex ? 2060 : 1760, 0.12, 'sine', 0.06);
    // 6. BONE/ARMOR SNAP — sharp transient clack
    this.playTone(apex ? 440 : 380, 0.04, 'square', 0.2);
  }

  // ========================
  // LATCHED BITE "DOG & CAR" AUDIO (Build 3)
  // ========================

  // Continuous nodes for the snarl loop — stored for cleanup
  private latchSnarlNodes: (OscillatorNode | AudioBufferSourceNode)[] = [];
  private latchSnarlGain: GainNode | null = null;

  /** Initial latch bite — massive wet metallic crunch + mechanical screech from the elite. */
  playLatchBite() {
    // Wet metallic CRUNCH (the player's jaws clamping onto the hull)
    this.playSweep(380, 40, 0.32, 'sawtooth', 0.34);
    this.playSweep(220, 28, 0.38, 'square', 0.28);
    this.playTone(32, 0.5, 'sawtooth', 0.26);  // sub impact
    this.playFilteredNoise(0.24, 0.26, 'lowpass', 800, 0.8);
    this.playFilteredNoise(0.12, 0.16, 'bandpass', 2800, 1.6);
    this.playTone(400, 0.04, 'square', 0.18);  // armor snap
    // Mechanical SCREECH from the elite (high metallic grinding)
    this.playSweep(2200, 800, 0.22, 'sawtooth', 0.12);
    this.playSweep(1600, 500, 0.18, 'square', 0.08);
    this.playTone(3200, 0.06, 'sawtooth', 0.06); // bright screech peak
  }

  /** Start the continuous dog-snarl delay loop (plays while latched). 
   *  Low growling oscillator through a feedback delay for that rabid snarling sound. */
  startLatchSnarl() {
    if (!this.ctx || !this.masterGain) return;
    this.stopLatchSnarl(); // clean any prior
    const now = this.ctx.currentTime;
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.18, now);
    out.connect(this.masterGain);
    this.latchSnarlGain = out;

    // 1. Growl oscillator — low sawtooth with random pitch wobble
    const growl = this.ctx.createOscillator();
    growl.type = 'sawtooth';
    growl.frequency.setValueAtTime(55, now);
    // LFO for pitch wobble (erratic snarling)
    const lfo = this.ctx.createOscillator();
    lfo.type = 'triangle';
    lfo.frequency.setValueAtTime(7, now); // fast wobble
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(18, now); // ±18 Hz wobble
    lfo.connect(lfoGain);
    lfoGain.connect(growl.frequency);
    lfo.start(now);

    // 2. Feedback delay — creates the "through delay" snarling echo
    const delay = this.ctx.createDelay(0.5);
    delay.delayTime.setValueAtTime(0.08, now); // very short delay = snarl stutter
    const feedback = this.ctx.createGain();
    feedback.gain.setValueAtTime(0.55, now); // moderate feedback
    const delayFilter = this.ctx.createBiquadFilter();
    delayFilter.type = 'bandpass';
    delayFilter.frequency.setValueAtTime(400, now);
    delayFilter.Q.setValueAtTime(2, now);

    // 3. Signal chain: growl -> delay -> filter -> feedback -> delay, + dry path
    growl.connect(out); // dry path
    growl.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(feedback);
    feedback.connect(delay); // feedback loop
    delayFilter.connect(out); // wet path

    // 4. Second growl voice — slightly higher, detuned for width
    const growl2 = this.ctx.createOscillator();
    growl2.type = 'square';
    growl2.frequency.setValueAtTime(42, now);
    const g2gain = this.ctx.createGain();
    g2gain.gain.setValueAtTime(0.1, now);
    growl2.connect(g2gain);
    g2gain.connect(out);

    // 5. Noise layer — filtered breathing/snarling texture
    const noiseLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) noiseData[i] = (Math.random() * 2 - 1) * 0.6;
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(600, now);
    nf.Q.setValueAtTime(3, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.08, now);
    noiseSrc.connect(nf);
    nf.connect(ng);
    ng.connect(out);

    growl.start(now);
    growl2.start(now);
    noiseSrc.start(now);

    this.latchSnarlNodes.push(growl, lfo as unknown as OscillatorNode, growl2);
    // Store buffer source separately (same stop() interface)
    this.latchSnarlNodes.push(noiseSrc as unknown as OscillatorNode);
  }

  /** Stop the dog-snarl delay loop. */
  stopLatchSnarl() {
    for (const n of this.latchSnarlNodes) {
      try { n.stop(); } catch (_) { /* */ }
    }
    this.latchSnarlNodes = [];
    this.latchSnarlGain = null;
  }

  /** Collision explosion SFX — when the latched elite plows through another enemy. */
  playLatchCollisionKill() {
    // Crunch impact
    this.playSweep(300, 50, 0.18, 'sawtooth', 0.28);
    this.playTone(45, 0.2, 'square', 0.22);
    // Metal shred
    this.playFilteredNoise(0.12, 0.18, 'bandpass', 2400, 1.4);
    // Bright clack
    this.playTone(600, 0.05, 'square', 0.14);
    // Gore squelch
    this.playFilteredNoise(0.1, 0.14, 'lowpass', 900, 0.6);
  }

  playChainBreak() {
    this.playTone(100, 0.3, 'sawtooth', 0.15);
    this.playTone(60, 0.4, 'square', 0.1);
  }

  playEnemyHit() {
    if (!this.ctx || !this.gate('enemyHit', 0.028)) return;
    const t = this.ctx.currentTime;
    // Round on armour: impact crack, plate thud, a short inharmonic ring
    // (randomised plate pitch so rapid hits never repeat), and spall.
    this.noiseVoice(t, 0.03, 0.28, 'bandpass', 3200, 2200, 1.1);
    this.thump(t, 170, 70, 0.07, 0.32);
    this.clang(t, 260 + Math.random() * 220, 0.14, 0.045);
    this.debris(t + 0.01, 0.06, 2, 0.05, 4200);
  }

  playEnemyDeath() {
    if (!this.ctx || !this.gate('enemyDeath', 0.03)) return;
    const t = this.ctx.currentTime;
    // Hull cook-off: low pressure, filtered rupture, and irregular steel
    // resonance. Kept separate from the larger explosion cue.
    this.heavyReport(t, {
      bodyHz: 68, bodyDur: 0.38, bodyVol: 0.48,
      crackHz: 1750, crackVol: 0.3,
      resonanceHz: 135 + Math.random() * 65, resonanceDur: 0.42, resonanceVol: 0.05,
      tailHz: 520, tailDur: 0.9, tailVol: 0.2, scatter: true,
    });
    this.noiseVoice(t + 0.04, 0.22, 0.16, 'bandpass', 900, 240, 0.7);
    this.haptic(14);
  }

  playDash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Forward lunge: air-tear whoosh, diesel surge, launch kick, tread bite.
    this.noiseVoice(t, 0.26, 0.26, 'bandpass', 380, 1900, 0.9);
    this.oscVoice(t, 'sawtooth', 62, 118, 0.24, 0.2);
    this.thump(t, 80, 48, 0.12, 0.35);
    this.noiseVoice(t, 0.05, 0.12, 'highpass', 3000, 3000, 0.7);
    this.haptic(16);
  }

  playDashImpact() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.thump(t, 110, 40, 0.16, 0.6);
    this.clang(t, 150, 0.25, 0.045);
    this.noiseVoice(t, 0.15, 0.22, 'lowpass', 1500, 180, 0.6, null, true);
    this.debris(t + 0.02, 0.15, 3, 0.05, 1600);
    this.haptic(18);
  }

  playMultikill() {
    // Deep bass slam + rising pitch sweep = "time fracture"
    this.playTone(40, 0.4, 'sawtooth', 0.3);
    this.playTone(60, 0.3, 'square', 0.25);
    this.playTone(120, 0.25, 'sawtooth', 0.2);
    this.playTone(200, 0.2, 'sine', 0.15);
    this.playNoise(0.12, 0.25);
  }

  // ===== GRAPPLE (Gadget pass) =====
  /** Harpoon launch — pneumatic thunk + chain paying out. */
  playGrappleFire() {
    this.playTone(140, 0.09, 'square', 0.18);     // launcher thunk
    this.playTone(430, 0.06, 'sawtooth', 0.09);   // chain rattle
    this.playNoise(0.14, 0.09);                   // rope hiss
  }

  /** Harpoon bite — timbre depends on what it caught. */
  playGrappleBite(kind: 'WALL' | 'ENEMY' | 'AIR') {
    if (kind === 'ENEMY') {
      this.playTone(95, 0.12, 'square', 0.2);     // wet meat clamp
      this.playTone(240, 0.07, 'sawtooth', 0.12);
      this.playNoise(0.07, 0.14);
    } else if (kind === 'WALL') {
      this.playTone(320, 0.07, 'square', 0.16);   // steel-on-stone clank
      this.playTone(760, 0.05, 'triangle', 0.1);
      this.playNoise(0.05, 0.1);
    } else {
      this.playTone(200, 0.1, 'triangle', 0.08);  // whiff — anchored on nothing
    }
    // Reel whine — the chain going taut and hauling the hull forward.
    this.playTone(520, 0.2, 'sawtooth', 0.07);
  }

  // Dash-Chain pass — rising ladder on each consecutive dash>kill link.
  // Pitch climbs with the streak so a deep chain literally sounds like it's escalating.
  playDashChain(streak: number) {
    const s = Math.max(1, Math.min(8, streak));
    const base = 300 * Math.pow(1.122, s - 1);   // ~semitone-and-a-bit per link
    const vol = 0.10 + Math.min(0.10, s * 0.016);
    this.playTone(base, 0.09, 'square', vol);
    this.playTone(base * 1.5, 0.07, 'triangle', vol * 0.6);
    this.playTone(base * 0.5, 0.13, 'sawtooth', vol * 0.55);  // body under the ping
    if (s >= 4) this.playNoise(0.05, 0.08);                    // grit once the chain is deep
  }

  playGoreHit() {
    // Wet impact thud — meatier splat
    this.playTone(75, 0.08, 'square', 0.12);
    this.playTone(180, 0.05, 'sawtooth', 0.08);
    this.playNoise(0.05, 0.10);
  }

  // ===== Sprint A: Player-Tank cues =====
  playOverdriveStart() {
    // Rising mechanical surge — the engine roars to life
    this.playTone(70, 0.45, 'sawtooth', 0.28);
    this.playTone(140, 0.35, 'square', 0.2);
    this.playTone(280, 0.3, 'sawtooth', 0.12);
    this.playNoise(0.18, 0.14);
  }

  playOverdriveEnd() {
    // Power-down sweep
    this.playTone(220, 0.25, 'sawtooth', 0.14);
    this.playTone(110, 0.35, 'square', 0.12);
    this.playTone(60, 0.3, 'sine', 0.1);
  }

  // ===== BLACK RIG — SIR ROBOTKILLER =====
  /** Secret-unlock sting: distorted robotic laugh + static. */
  playBlackUnlock() {
    if (!this.ctx) return;
    // Descending detuned square "laugh" stutters
    const base = 260;
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const f = base - i * 34;
        this.playTone(f, 0.09, 'square', 0.18);
        this.playTone(f * 1.01, 0.09, 'sawtooth', 0.1);
      }, i * 110);
    }
    // Grinding static wash + low collapse
    this.playFilteredNoise(0.5, 0.16, 'bandpass', 900, 6);
    setTimeout(() => this.playSweep(160, 40, 0.6, 'sawtooth', 0.2), 260);
  }

  /** Rising lock-on beep for the tandem heat-seeker turret. */
  playTurretLock() {
    this.playTone(680, 0.05, 'square', 0.09);
    setTimeout(() => this.playTone(880, 0.06, 'square', 0.1), 60);
  }

  /** "Thunk-hiss" launch of a homing turret shell. */
  playTurretFire() {
    this.playSweep(320, 90, 0.12, 'square', 0.16);
    this.playFilteredNoise(0.22, 0.12, 'highpass', 2600, 1);
  }

  /** Sharp high electric crack — Laser Prospo discharge. */
  playLaserProspo() {
    this.playTone(2100, 0.05, 'sawtooth', 0.14);
    this.playSweep(3200, 1400, 0.09, 'square', 0.1);
    this.playFilteredNoise(0.07, 0.1, 'bandpass', 3400, 8);
  }

  /** Poison smoke grenade launch hiss → whistle. */
  playPoisonLaunch() {
    this.playFilteredNoise(0.3, 0.14, 'highpass', 1800, 1);
    this.playSweep(500, 1400, 0.35, 'sine', 0.08);
  }

  /** Wet gas pop → bubbling as the cloud blooms. */
  playPoisonPop() {
    this.playSweep(240, 70, 0.16, 'sine', 0.16);
    this.playFilteredNoise(0.4, 0.12, 'lowpass', 700, 2);
    for (let i = 0; i < 4; i++) {
      setTimeout(() => this.playTone(120 + Math.random() * 90, 0.06, 'sine', 0.06), 120 + i * 90);
    }
  }

  playHeatCritical() {
    // Urgent alarm pulse — vent NOW
    this.playTone(880, 0.1, 'square', 0.16);
    this.playTone(660, 0.1, 'square', 0.14);
    this.playTone(880, 0.1, 'square', 0.16);
  }

  playHeatVent() {
    // Relief hiss — successful save
    this.playNoise(0.25, 0.18);
    this.playTone(300, 0.2, 'sine', 0.1);
    this.playTone(150, 0.25, 'sine', 0.08);
  }

  playHeatStagger() {
    // Heavy overheat slam — systems lock up
    this.playTone(50, 0.5, 'sawtooth', 0.3);
    this.playTone(90, 0.3, 'square', 0.2);
    this.playNoise(0.3, 0.25);
  }

  playAggArmor() {
    // Metallic plating clank — armor snaps on
    this.playTone(420, 0.08, 'square', 0.14);
    this.playTone(620, 0.1, 'sine', 0.12);
    this.playTone(310, 0.12, 'sawtooth', 0.1);
  }

  // ===== Sprint B: Infiltrator cues (distinct, alien-duelist palette) =====
  playInfiltratorSpawn() {
    // Cold descending tone + shimmer — "a thinking thing has entered"
    this.playTone(520, 0.18, 'sine', 0.14);
    this.playTone(390, 0.22, 'triangle', 0.12);
    this.playTone(260, 0.3, 'sawtooth', 0.1);
    this.playNoise(0.12, 0.06);
  }

  playInfiltratorDash() {
    // Sharp slicing whoosh — high, fast, dangerous
    this.playTone(900, 0.08, 'sawtooth', 0.12);
    this.playTone(1300, 0.06, 'sine', 0.1);
    this.playNoise(0.07, 0.08);
  }

  playInfiltratorDashTelegraph() {
    // Brief wind-up whine so the player can read the tell
    this.playTone(700, 0.18, 'triangle', 0.08);
    this.playTone(1050, 0.18, 'sine', 0.06);
  }

  playInfiltratorShoot() {
    // Crisp, precise rifle crack — leaner than the player's cannon
    this.playTone(640, 0.06, 'square', 0.12);
    this.playTone(320, 0.05, 'sawtooth', 0.08);
    this.playNoise(0.03, 0.06);
  }

  playInfiltratorDecoy() {
    // Glassy split — a clone peels off
    this.playTone(760, 0.12, 'sine', 0.1);
    this.playTone(1140, 0.1, 'triangle', 0.08);
    this.playTone(570, 0.14, 'sine', 0.07);
  }

  playInfiltratorSmoke() {
    // Soft canister pop + lingering hiss
    this.playTone(180, 0.1, 'square', 0.12);
    this.playNoise(0.35, 0.14);
  }

  playInfiltratorBackup() {
    // Radio-pulse summon — two-tone call sign
    this.playTone(480, 0.12, 'square', 0.12);
    this.playTone(620, 0.12, 'square', 0.12);
    this.playTone(480, 0.16, 'square', 0.1);
  }

  playInfiltratorSteal() {
    // Mocking denial sting — it took your meal
    this.playTone(330, 0.1, 'sawtooth', 0.16);
    this.playTone(220, 0.16, 'square', 0.14);
    this.playTone(160, 0.2, 'sawtooth', 0.1);
    this.playNoise(0.08, 0.1);
  }

  playInfiltratorDeath() {
    // Satisfying violet collapse — pitched-down shimmer + crunch
    this.playTone(420, 0.18, 'sawtooth', 0.2);
    this.playTone(260, 0.25, 'square', 0.16);
    this.playTone(140, 0.32, 'sawtooth', 0.14);
    this.playNoise(0.16, 0.18);
  }

  // ===== Phase 26: Jennifer Boss SFX =====

  playJenniferSpawn() {
    // Deep seismic arrival — the arena itself flinches
    this.playTone(80, 0.35, 'sawtooth', 0.22);
    this.playTone(160, 0.3, 'square', 0.18);
    this.playTone(320, 0.22, 'sine', 0.14);
    this.playTone(640, 0.15, 'sine', 0.1);
    this.playNoise(0.2, 0.16);
  }

  playJenniferPhaseShift() {
    // Reality-tear shimmer — magenta warp-in
    this.playTone(1200, 0.12, 'sine', 0.14);
    this.playTone(600, 0.18, 'triangle', 0.12);
    this.playTone(300, 0.25, 'sawtooth', 0.1);
    this.playNoise(0.1, 0.12);
  }

  playJenniferExecute() {
    // Guillotine slam — heavy descending impact
    this.playTone(900, 0.06, 'square', 0.2);
    this.playTone(450, 0.1, 'sawtooth', 0.18);
    this.playTone(120, 0.2, 'square', 0.16);
    this.playNoise(0.12, 0.2);
  }

  playJenniferDash() {
    // Predator lunge — faster, heavier than Infiltrator dash
    this.playTone(1100, 0.06, 'sawtooth', 0.16);
    this.playTone(700, 0.08, 'square', 0.12);
    this.playNoise(0.06, 0.1);
  }

  playJenniferDashTelegraph() {
    // Brief crimson whine — shorter window than Infiltrator
    this.playTone(800, 0.15, 'triangle', 0.1);
    this.playTone(1200, 0.15, 'sine', 0.08);
  }

  playJenniferFeint() {
    // Quick sidestep whoosh — deceptive evasion
    this.playTone(500, 0.08, 'sine', 0.1);
    this.playTone(800, 0.06, 'triangle', 0.08);
    this.playNoise(0.04, 0.06);
  }

  playJenniferEnraged() {
    // Molten eruption — she's below 30%, all bets off
    this.playTone(120, 0.3, 'sawtooth', 0.24);
    this.playTone(240, 0.25, 'square', 0.2);
    this.playTone(480, 0.2, 'sawtooth', 0.16);
    this.playTone(960, 0.12, 'sine', 0.12);
    this.playNoise(0.18, 0.2);
  }

  playJenniferDeath() {
    // Cataclysmic detonation — the apex falls, the arena shakes
    this.playTone(600, 0.2, 'sawtooth', 0.26);
    this.playTone(300, 0.3, 'square', 0.22);
    this.playTone(150, 0.4, 'sawtooth', 0.18);
    this.playTone(75, 0.5, 'square', 0.14);
    this.playNoise(0.25, 0.22);
  }

  // ===== Phase 19B: Expanded Game-Event SFX =====

  /** Wave clear fanfare — triumphant rising sweep + metallic ring. */
  playWaveClear() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    // Guitar sting: open E5 → muted G5 chug → ringing A5, with the bass under it.
    this.guitarChord(t, AudioManager.E2, 0.5, 0.55, 0);
    this.guitarChord(t + 0.17, AudioManager.E2 * Math.pow(2, 3 / 12), 0.12, 0.45, 0.85);
    this.guitarChord(t + 0.3, AudioManager.E2 * Math.pow(2, 5 / 12), 1.3, 0.6, 0);
    this.playBassHaptic(0.6, 0, t);
    this.playBassHaptic(0.7, 5, t + 0.3);
  }

  /** Last enemy alert — tense low pulse + rising alert tone. */
  playLastEnemy() {
    this.playTone(90, 0.35, 'sawtooth', 0.14);
    this.playTone(180, 0.3, 'square', 0.1);
    this.playTone(360, 0.2, 'sine', 0.08);
  }

  /** Breach impact — structural collapse slam + debris crunch + bass thud. */
  playBreachImpact() {
    this.playTone(35, 0.6, 'sawtooth', 0.28);
    this.playTone(55, 0.45, 'square', 0.22);
    this.playTone(110, 0.2, 'square', 0.14);
    this.playNoise(0.25, 0.2);
    // Metallic creak / structural groan
    this.playTone(220, 0.15, 'sawtooth', 0.08);
  }

  /** Chomp execution beat — dedicated layered tearing SFX per beat.
   *  Escalates in pitch/intensity with each beat for rhythmic buildup. */
  playChompBeat(beatIndex: number) {
    const pitch = 60 + beatIndex * 25;
    // Deep crunch core
    this.playTone(pitch, 0.2, 'sawtooth', 0.26);
    this.playTone(pitch * 0.7, 0.25, 'square', 0.22);
    // CRUNCH SWEEP — each beat caves the hull a little further (deeper per beat)
    this.playSweep(220 - beatIndex * 30, 30, 0.18 + beatIndex * 0.03, 'sawtooth', 0.28);
    // Wet meat tear (deepens with each beat) + bone/metal gristle shred
    this.playFilteredNoise(0.12 + beatIndex * 0.02, 0.2 + beatIndex * 0.04, 'lowpass', 1000 - beatIndex * 200, 0.7);
    this.playFilteredNoise(0.07, 0.12 + beatIndex * 0.03, 'bandpass', 2800 + beatIndex * 300, 1.5);
    // Metal teeth clank (escalating)
    this.playTone(300 + beatIndex * 80, 0.08, 'square', 0.12 + beatIndex * 0.02);
    // Also trigger the sample jaw clamp for layering
    this.playSample('jawsClamp', { volume: 0.8 + beatIndex * 0.07, rateJitter: 0.1 });
  }

  /** Chomp EXECUTION finisher — the decisive clamp that ends every chomp. A short
   *  wet crunch + sub thud so even fodder executions land with authority. apex adds
   *  a longer, deeper tail for elite/apex prey (layered atop playApexExecution). */
  playChompFinish(apex: boolean = false) {
    this.playSweep(apex ? 320 : 260, apex ? 34 : 46, apex ? 0.26 : 0.16, 'sawtooth', 0.26);
    this.playTone(apex ? 26 : 34, apex ? 0.42 : 0.26, 'sine', 0.24);
    this.playFilteredNoise(apex ? 0.2 : 0.13, 0.2, 'lowpass', apex ? 750 : 950, 0.7);
    this.playTone(apex ? 1400 : 1180, 0.07, 'sine', 0.07); // kill-confirm ring
  }

  /** HYDRA glaive laser-slice — a hot sabre swish: bright descending energy sweep
   *  + crackling high band-noise sizzle + a metallic ring, replacing the wet chomp
   *  crunch with a clean cauterising cleave. */
  playHydraSabre() {
    // Rising-then-falling energy swish (the blade passing through)
    this.playSweep(1600, 320, 0.22, 'sawtooth', 0.2);
    this.playSweep(520, 2200, 0.1, 'square', 0.1);
    // Searing plasma sizzle
    this.playFilteredNoise(0.14, 0.16, 'bandpass', 4200, 2.2);
    // Clean metallic cauterise ring
    this.playTone(1320, 0.12, 'sine', 0.12);
    this.playTone(1980, 0.08, 'sine', 0.07);
  }

  /** HYDRA SPLITSCAPE activation — a deep shroud whoosh + optic power-up whine as
   *  the rig turns opaque and night-vision engages. */
  playHydraSplit() {
    // Low shroud whoosh (smoke enveloping the hull)
    this.playSweep(90, 40, 0.5, 'sine', 0.22);
    this.playFilteredNoise(0.5, 0.14, 'lowpass', 700, 0.6);
    // Rising optic / night-vision power-up whine
    this.playSweep(300, 1500, 0.4, 'sawtooth', 0.1);
    this.playTone(1500, 0.18, 'sine', 0.08);
    // Sub thud punctuation
    this.playTone(46, 0.4, 'sine', 0.2);
  }

  playBloodlustStart() {
    this.playTone(100, 0.5, 'sawtooth', 0.2);
    this.playTone(200, 0.4, 'square', 0.15);
    this.playTone(300, 0.3, 'sawtooth', 0.1);
  }

  playBloodlustEnd() {
    this.playTone(200, 0.3, 'sawtooth', 0.1);
    this.playTone(100, 0.4, 'square', 0.08);
  }

  playPlayerHit() {
    if (!this.ctx || !this.gate('playerHit', 0.05)) return;
    const t = this.ctx.currentTime;
    // Taking a round: impact crack, a gut-level thud, and your own hull ringing.
    this.noiseVoice(t, 0.03, 0.4, 'bandpass', 2600, 1800, 1);
    this.thump(t, 130, 38, 0.26, 0.85);
    this.clang(t, 190 + Math.random() * 40, 0.45, 0.07);
    this.noiseVoice(t, 0.22, 0.3, 'lowpass', 1800, 200, 0.6, null, true);
    this.noiseVoice(t + 0.02, 0.6, 0.15, 'lowpass', 600, 90, 0.5, this.verbIn, true);
    this.haptic([28, 18, 16]);
  }

  playWeaponSwap() {
    this.playTone(500, 0.05, 'sine', 0.1);
    this.playTone(700, 0.05, 'sine', 0.08);
  }

  playThroneReclaimed() {
    this.playTone(200, 0.6, 'sawtooth', 0.25);
    this.playTone(400, 0.5, 'square', 0.2);
    this.playTone(600, 0.4, 'sine', 0.15);
  }

  /** Victory fanfare — triumphant ascending brass swell. */
  playVictory() {
    if (!this.ctx) return;
    // Ascending major chord swell
    this.playTone(330, 0.3, 'sawtooth', 0.14);   // E4
    setTimeout(() => this.playTone(415, 0.35, 'sawtooth', 0.14), 80);  // G#4
    setTimeout(() => this.playTone(523, 0.4, 'sawtooth', 0.16), 160);  // C5
    setTimeout(() => this.playTone(659, 0.5, 'sawtooth', 0.18), 280);  // E5 — crown note
    // Bright shimmer tail
    setTimeout(() => this.playSweep(659, 1320, 0.6, 'sine', 0.08), 400);
    setTimeout(() => this.playTone(880, 0.3, 'sine', 0.06), 500);      // A5 sparkle
  }

  playDeath() {
    // Cinematic engine-death — a long descending groan as the throne goes cold.
    this.playSweep(220, 28, 0.9, 'sawtooth', 0.24);
    this.playSweep(120, 20, 1.1, 'square', 0.18);
    this.playTone(60, 0.8, 'sawtooth', 0.18);
    this.playTone(40, 1.0, 'square', 0.14);
    this.playFilteredNoise(0.5, 0.16, 'lowpass', 600, 0.6); // structural collapse
    if (this.ctx) this.noiseVoice(this.ctx.currentTime, 1.8, 0.25, 'lowpass', 500, 60, 0.5, this.verbIn, true);
    this.haptic([80, 40, 140]);
  }

  /** Dash-duel blade clash — a sharp metallic ring + spark shriek as the two
   *  lunges collide. Used for the duel-clash cinematic. */
  playDuelClash() {
    // Bright metal-on-metal ring
    this.playTone(1400, 0.08, 'square', 0.16);
    this.playTone(2100, 0.06, 'sine', 0.1);
    // Spark shriek — upward then quick decay
    this.playSweep(900, 2600, 0.07, 'sawtooth', 0.12);
    this.playFilteredNoise(0.1, 0.16, 'bandpass', 3400, 1.8); // spark spray
    // Low impact body under the clash
    this.playTone(70, 0.14, 'square', 0.2);
  }

  playArtilleryCharge() {
    this.playTone(300, 0.8, 'sine', 0.06);
  }

  playArtilleryFire() {
    this.playTone(120, 0.3, 'sawtooth', 0.15);
    this.playNoise(0.15, 0.12);
  }

  // ========================
  // WALL SOUNDS
  // ========================

  playWallHit(material: string) {
    if (!this.ctx || !this.gate('wallHit', 0.035)) return;
    const t = this.ctx.currentTime;
    switch (material) {
      case 'CONCRETE':
        this.noiseVoice(t, 0.06, 0.18, 'bandpass', 1400, 800, 0.9);   // chip crack
        this.thump(t, 150, 70, 0.06, 0.2);
        this.debris(t + 0.01, 0.12, 3, 0.05, 1800);                   // grit spall
        break;
      case 'WOOD':
        this.noiseVoice(t, 0.05, 0.2, 'bandpass', 700, 700, 2.2);     // hollow knock
        this.thump(t, 220, 120, 0.05, 0.16);
        this.debris(t + 0.01, 0.08, 2, 0.04, 1200);
        break;
      case 'METAL':
        this.clang(t, 480 + Math.random() * 260, 0.32, 0.05);           // ricochet ring
        this.noiseVoice(t, 0.02, 0.18, 'highpass', 3000, 3000, 0.7);
        break;
      case 'GLASS':
        this.clang(t, 2300 + Math.random() * 500, 0.18, 0.025);
        this.noiseVoice(t, 0.04, 0.12, 'highpass', 5000, 5000, 0.7);
        break;
      case 'EXPLOSIVE':
        this.thump(t, 120, 60, 0.1, 0.28);                             // full drum thunk
        this.clang(t, 150, 0.3, 0.045);
        break;
    }
  }

  /** Tornado gust — low filtered-noise whoosh with a falling howl. */
  playTornadoGust() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playFilteredNoise(1.1, 0.16, 'lowpass', 380, 0.8);
    this.playFilteredNoise(0.7, 0.07, 'bandpass', 900, 2);
    this.playSweep(260, 70, 0.9, 'sine', 0.06);
  }

  /** Short sizzling fuse tick for a chained explosive about to pop. */
  playFuseHiss() {
    if (!this.ctx || !this.masterGain || this.muted) return;
    this.playFilteredNoise(0.12, 0.05, 'highpass', 3200, 1);
  }

  playWallDestroy(material: string) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    switch (material) {
      case 'CONCRETE':
        // Slab collapse: heavy drop, crumbling rubble body, gravel rain, echo.
        this.thump(t, 90, 30, 0.4, 0.6);
        this.noiseVoice(t, 0.7, 0.45, 'lowpass', 2200, 140, 0.6, null, true);
        this.debris(t + 0.05, 0.7, 12, 0.07, 1500);
        this.noiseVoice(t + 0.04, 1.0, 0.22, 'lowpass', 600, 80, 0.5, this.verbIn, true);
        this.haptic(20);
        break;
      case 'WOOD':
        // Splintering: a fast cluster of fibre cracks over a hollow timber thud.
        for (let i = 0; i < 4; i++) {
          this.noiseVoice(t + i * 0.035 + Math.random() * 0.02, 0.04, 0.22, 'bandpass', 1500 + Math.random() * 1500, 1200, 2.2);
        }
        this.thump(t, 160, 70, 0.2, 0.35);
        this.noiseVoice(t, 0.3, 0.2, 'lowpass', 1400, 200, 0.6, null, true);
        this.debris(t + 0.06, 0.35, 6, 0.05, 1100);
        this.haptic(12);
        break;
      case 'METAL':
        // Steel giving way: two big plate rings, a tearing shriek, a deep slam.
        this.clang(t, 210, 0.9, 0.09);
        this.clang(t + 0.04, 330, 0.7, 0.06);
        this.noiseVoice(t, 0.5, 0.16, 'bandpass', 2400, 600, 3);
        this.thump(t, 100, 35, 0.3, 0.5);
        this.noiseVoice(t + 0.03, 1.2, 0.2, 'lowpass', 900, 100, 0.5, this.verbIn, true);
        this.haptic(24);
        break;
      case 'GLASS':
        // Shatter: bright burst, a spray of shards tinkling down, short ring.
        this.noiseVoice(t, 0.18, 0.32, 'highpass', 4500, 4500, 0.7);
        this.debris(t + 0.01, 0.5, 16, 0.06, 5200);
        this.clang(t, 2800, 0.3, 0.025);
        this.noiseVoice(t + 0.02, 0.6, 0.1, 'highpass', 3000, 3000, 0.6, this.verbIn);
        break;
      case 'EXPLOSIVE':
        // Handled by playExplosion()
        break;
    }
  }

  playEntranceImpact() {
    // Cataclysmic arrival — the tank crashes into the arena and bites in.
    // Deep earth-shaking slam + metallic crunch + fiery rumble tail.
    this.playTone(32, 0.9, 'sawtooth', 0.32);
    this.playTone(48, 0.7, 'square', 0.26);
    this.playTone(24, 1.1, 'sawtooth', 0.2);
    this.playNoise(0.5, 0.28);
    // Metallic bite / crunch on landing
    this.playTone(160, 0.14, 'square', 0.14);
    this.playTone(90, 0.2, 'sawtooth', 0.12);
  }

  playEntranceWhoosh() {
    // Descent roar before impact — a rising sweep as the tank falls from hell.
    this.playTone(60, 0.55, 'sawtooth', 0.12);
    this.playTone(120, 0.5, 'square', 0.08);
    this.playNoise(0.45, 0.08);
  }

  playExplosion() {
    if (!this.ctx) return;
    // Layered action-movie detonation (crack → concussion → fireball → debris → tail).
    this.boom(this.ctx.currentTime, 1);
    this.haptic(36);
  }

  // === Phase 33 — POWER WEAPON / HEAVY ORDNANCE ===
  /** Heavy launch THUNK — the ordnance tube firing. Weighty, mechanical,
   *  distinct from MALICE/HELLSTORM so the player feels the commitment. */
  playPowerShot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Ordnance tube launch: heavy concussion, blast-out of the tube, a rocket
    // motor hiss that rides away, the tube ringing, and a report off the walls.
    this.thump(t, 90, 28, 0.42, 0.9);
    this.noiseVoice(t, 0.4, 0.45, 'lowpass', 2000, 150, 0.6, null, true);
    this.noiseVoice(t + 0.02, 0.5, 0.16, 'highpass', 2600, 4200, 0.7);
    this.clang(t + 0.01, 240, 0.3, 0.05);
    this.noiseVoice(t + 0.03, 1.0, 0.26, 'lowpass', 800, 100, 0.5, this.verbIn, true);
    this.haptic(34);
  }

  /** Devastating warhead detonation — the AOE boom. Bigger and longer than a
   *  normal explosion: a layered boom stack, a wide noise blast, and a low
   *  rumble tail that lets the domination spike land. */
  playWarheadBlast() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Ground-shaking detonation: a dedicated sub drop under an oversized boom,
    // a delayed secondary rumble as the blast wave rolls out, and a long
    // debris rain so the domination spike has room to land.
    this.thump(t, 62, 20, 1.3, 0.75);
    this.boom(t, 1.7);
    this.noiseVoice(t + 0.12, 0.9, 0.32, 'lowpass', 900, 90, 0.5, null, true);
    this.debris(t + 0.35, 1.2, 10, 0.05, 1900);
    this.haptic([60, 30, 45]);
  }

  // === Per-ordnance launch overlays ===
  // Each ordnance layers a short signature transient OVER playPowerShot() so
  // the five loadouts read apart by ear on the trigger pull, not just on impact.

  /** FLECHETTE — a bright metallic shard-spray shriek; a wall of shredding steel. */
  playOrdnanceFlechette() {
    this.playFilteredNoise(0.14, 0.22, 'bandpass', 3600, 2.2); // shard hiss
    this.playSweep(2600, 900, 0.1, 'sawtooth', 0.14);          // spray fan-out
    this.playTone(1500, 0.05, 'square', 0.1);                  // metal snap
  }

  /** CALAMITY — an ominous low ignition whoosh that swells as the little sun sinks. */
  playOrdnanceCalamity() {
    this.playSweep(90, 260, 0.4, 'sawtooth', 0.16);            // rising ignition
    this.playTone(55, 0.5, 'sine', 0.14);                      // ominous sub swell
    this.playFilteredNoise(0.4, 0.18, 'lowpass', 900, 0.5);    // furnace roar
  }

  /** AMBER — an eerie gravitational warble that bends upward as the well forms. */
  playOrdnanceAmber() {
    this.playSweep(180, 70, 0.35, 'sine', 0.16);               // gravity dip
    this.playSweep(300, 520, 0.3, 'sine', 0.1);                // detuned rise
    this.playTone(140, 0.4, 'triangle', 0.1);                  // hollow drone
  }

  /** STORM CORE — a sharp electric crackle + arc snap. */
  playOrdnanceStorm() {
    this.playFilteredNoise(0.16, 0.2, 'bandpass', 5200, 3.0);  // static crackle
    this.playSweep(1800, 4200, 0.08, 'square', 0.12);          // arc ignite
    this.playTone(3000, 0.05, 'sawtooth', 0.1);                // zap transient
  }

  // === Gadget signatures ===
  /** SONAR — a clean two-ping sonar chirp with a short echo tail. */
  playSonarPing() {
    this.playTone(1320, 0.08, 'sine', 0.16);
    this.playTone(1760, 0.12, 'sine', 0.12);
    this.playSweep(1760, 880, 0.28, 'sine', 0.06);             // echo drift
  }

  /** FLASHFRAG — a sharp EMP flash crack: bright snap + electric fizz + thud. */
  playFlashfrag() {
    this.playTone(2600, 0.05, 'square', 0.16);                 // bright snap
    this.playFilteredNoise(0.18, 0.2, 'bandpass', 4200, 2.4);  // electric fizz
    this.playSweep(900, 120, 0.16, 'sawtooth', 0.16);          // concussive drop
    this.playTone(70, 0.14, 'square', 0.14);                   // low thud body
  }

  // === BRUTE sounds ===
  playBruteCharge() {
    // Rumbling engine roar — low sawtooth sweep rising
    this.playTone(50, 0.6, 'sawtooth', 0.2);
    this.playTone(70, 0.5, 'square', 0.18);
    this.playTone(90, 0.4, 'sawtooth', 0.12);
    this.playNoise(0.3, 0.1);
  }

  playEnemyAlert() {
    // Short rising two-note "!?" sting when an enemy spots the player.
    this.playTone(520, 0.08, 'square', 0.07);
    this.playTone(780, 0.12, 'square', 0.06);
  }

  playBruteImpact() {
    // Heavy crash — deep thud + noise burst + crunch
    this.playTone(35, 0.5, 'sawtooth', 0.3);
    this.playTone(50, 0.4, 'square', 0.25);
    this.playNoise(0.25, 0.2);
    this.playTone(120, 0.1, 'square', 0.12);
  }

  playBruteDeath() {
    // Massive explosion — deeper and longer than normal death
    this.playTone(30, 1.0, 'sawtooth', 0.25);
    this.playTone(45, 0.8, 'square', 0.2);
    this.playTone(25, 1.2, 'sawtooth', 0.18);
    this.playNoise(0.5, 0.25);
    this.playTone(80, 0.3, 'square', 0.12);
  }

  playBruteStomp() {
    // Rhythmic thud while walking
    this.playTone(45, 0.12, 'square', 0.1);
    this.playNoise(0.06, 0.06);
  }

  // === WRAITH sounds ===
  playWraithScreech() {
    // High-pitched ethereal wail
    this.playTone(800, 0.4, 'sine', 0.08);
    this.playTone(1200, 0.3, 'sine', 0.06);
    this.playTone(600, 0.5, 'sawtooth', 0.04);
  }

  playWraithPhase() {
    // Ghostly shimmer when passing through walls
    this.playTone(1500, 0.15, 'sine', 0.04);
    this.playTone(2000, 0.1, 'sine', 0.03);
  }

  playWraithDeath() {
    // Dissolving screech — high to low fade
    this.playTone(1000, 0.3, 'sine', 0.1);
    this.playTone(600, 0.4, 'sawtooth', 0.08);
    this.playTone(300, 0.5, 'sine', 0.05);
    this.playNoise(0.15, 0.06);
  }

  // =====================================================
  // DYNAMIC AUDIO SYSTEM (Build 1)
  // Two procedural layers with performance-driven crossfade
  // =====================================================

  /** Start the dynamic audio system. Replaces static music playback. */
  startDynamicAudio() {
    if (this.dynamicActive || !this.ctx || !this.ambientGain || !this.aggressionGain) return;
    this.dynamicActive = true;
    this.intensitySmoothed = 0;
    this.ambientBeatTimer = 0;
    this.aggressionBeatTimer = 0;
    this.aggressionChordTimer = 0;
    this.monologueTimer = 0;
    this.monologueCooldown = 3.0; // initial delay before first monologue
    this._currentMonologue = null;
    this._monologueFadeTime = 0;

    // Shuffle monologue order
    this._monologueIndex = Math.floor(Math.random() * AudioManager.MONOLOGUE_LINES.length);

    // Start ambient drone layer — continuous low sub-bass + wind noise
    this.startAmbientDrone();

    // Set initial gains
    this.ambientGain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    this.aggressionGain.gain.setValueAtTime(0, this.ctx.currentTime);
  }

  /** Stop dynamic audio. */
  stopDynamicAudio() {
    this.dynamicActive = false;
    this._currentMonologue = null;
    // Kill ambient drone nodes
    for (const n of this.ambientNodes) {
      try { n.stop(); } catch (_) { /* */ }
    }
    this.ambientNodes = [];
    for (const n of this.aggressionNodes) {
      try { n.stop(); } catch (_) { /* */ }
    }
    this.aggressionNodes = [];
    if (this.ambientNoiseNode) {
      try { this.ambientNoiseNode.stop(); } catch (_) { /* */ }
      this.ambientNoiseNode = null;
    }
    if (this.ambientGain) this.ambientGain.gain.setValueAtTime(0, this.ctx?.currentTime || 0);
    if (this.aggressionGain) this.aggressionGain.gain.setValueAtTime(0, this.ctx?.currentTime || 0);
    this.stopLatchSnarl(); // Build 3 — kill any active snarl loop
  }

  /** Start the continuous ambient drone (sub-bass + filtered noise). */
  private startAmbientDrone() {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;

    // Sub-bass drone — very low, ominous
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(38, now);
    // Slow LFO pitch modulation for unease
    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.15, now);
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(3, now); // ±3 Hz wobble
    lfo.connect(lfoGain);
    lfoGain.connect(sub.frequency);
    lfo.start(now);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.35, now);
    sub.connect(subGain);
    subGain.connect(this.ambientGain);
    sub.start(now);
    this.ambientNodes.push(sub, lfo as unknown as OscillatorNode);

    // Second harmonic — fifth above, very quiet
    const fifth = this.ctx.createOscillator();
    fifth.type = 'sine';
    fifth.frequency.setValueAtTime(57, now); // ~perfect fifth above 38Hz
    const fifthGain = this.ctx.createGain();
    fifthGain.gain.setValueAtTime(0.08, now);
    fifth.connect(fifthGain);
    fifthGain.connect(this.ambientGain);
    fifth.start(now);
    this.ambientNodes.push(fifth);

    // Atmospheric noise — filtered wind
    const noiseLen = this.ctx.sampleRate * 4;
    const noiseBuf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      noiseData[i] = (Math.random() * 2 - 1) * 0.5;
    }
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    noiseFilter.frequency.setValueAtTime(300, now);
    noiseFilter.Q.setValueAtTime(1, now);
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.06, now);
    noiseSrc.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.ambientGain);
    noiseSrc.start(now);
    this.ambientNoiseNode = noiseSrc;
  }

  /**
   * Core update — call every frame from game loop.
   * @param dt - delta time in seconds
   * @param metrics - { velocity: 0..1, damageRate: 0..1, chainMult: number, isBloodlust: boolean, isRampage: boolean }
   */
  updateDynamicAudio(dt: number, metrics: {
    velocity: number;
    damageRate: number;
    chainMult: number;
    isBloodlust: boolean;
    isRampage: boolean;
  }) {
    if (!this.dynamicActive || !this.ctx || !this.ambientGain || !this.aggressionGain) return;

    // === Compute raw intensity from metrics ===
    // velocity: 0..1 (player speed / max speed)
    // damageRate: 0..1 (recent damage dealt, normalized)
    // chainMult: the current chain multiplier
    let rawIntensity = 0;
    rawIntensity += metrics.velocity * 0.25;       // movement contributes 25%
    rawIntensity += metrics.damageRate * 0.35;      // recent damage contributes 35%
    rawIntensity += Math.min(metrics.chainMult / 3, 1) * 0.3; // chain contributes 30%
    if (metrics.isBloodlust) rawIntensity += 0.15;
    if (metrics.isRampage) rawIntensity += 0.2;
    rawIntensity = Math.min(rawIntensity, 1);

    // Smooth intensity (fast attack, slow decay for drama)
    const attackRate = 4.0; // fast ramp-up
    const decayRate = 0.8;  // slow fade-down
    if (rawIntensity > this.intensitySmoothed) {
      this.intensitySmoothed += (rawIntensity - this.intensitySmoothed) * attackRate * dt;
    } else {
      this.intensitySmoothed += (rawIntensity - this.intensitySmoothed) * decayRate * dt;
    }
    this.intensitySmoothed = Math.max(0, Math.min(1, this.intensitySmoothed));

    const now = this.ctx.currentTime;
    const intensity = this.intensitySmoothed;

    // === Crossfade: ambient fades out as aggression fades in ===
    const ambientVol = 0.12 * (1 - intensity * 0.7); // ambient always somewhat present
    const aggressionVol = 0.22 * intensity;
    this.ambientGain.gain.setTargetAtTime(ambientVol, now, 0.1);
    this.aggressionGain.gain.setTargetAtTime(aggressionVol, now, 0.1);

    // === Ambient rhythmic beat (slow kick pulse) ===
    this.ambientBeatTimer -= dt;
    if (this.ambientBeatTimer <= 0) {
      const bpm = 50 + intensity * 30; // 50-80 BPM ambient
      this.ambientBeatTimer = 60 / bpm;
      this.playAmbientKick();
    }

    // === Aggression beats (only when intensity > threshold) ===
    if (intensity > 0.2) {
      this.aggressionBeatTimer -= dt;
      if (this.aggressionBeatTimer <= 0) {
        const bpm = 120 + intensity * 60; // 120-180 BPM for aggression
        this.aggressionBeatTimer = 60 / bpm;
        this.playAggressionKick();
      }
    }

    // === Aggression power chords ===
    if (intensity > 0.4) {
      this.aggressionChordTimer -= dt;
      if (this.aggressionChordTimer <= 0) {
        this.aggressionChordTimer = 0.8 + (1 - intensity) * 1.2; // faster chords at higher intensity
        this.playAggressionChord(intensity);
      }
    }

    // === Monologue system (triggers at low intensity moments) ===
    if (intensity < 0.15 && this.monologueCooldown <= 0 && !this._currentMonologue) {
      this.monologueTimer += dt;
      if (this.monologueTimer > 3.0) { // 3s of calm triggers monologue
        this._currentMonologue = AudioManager.MONOLOGUE_LINES[
          this._monologueIndex % AudioManager.MONOLOGUE_LINES.length
        ];
        this._monologueIndex++;
        this._monologueFadeTime = AudioManager.MONOLOGUE_DISPLAY_TIME;
        this.monologueCooldown = AudioManager.MONOLOGUE_COOLDOWN_BASE + Math.random() * 8;
        this.monologueTimer = 0;
      }
    } else if (intensity >= 0.15) {
      this.monologueTimer = 0; // reset calm timer if intensity spikes
    }

    // Fade current monologue
    if (this._currentMonologue) {
      this._monologueFadeTime -= dt;
      if (this._monologueFadeTime <= 0) {
        this._currentMonologue = null;
      }
    }
    if (this.monologueCooldown > 0) this.monologueCooldown -= dt;
  }

  /** Get current monologue text (null if none). Renderer reads this. */
  getMonologue(): { text: string; alpha: number } | null {
    if (!this._currentMonologue) return null;
    const total = AudioManager.MONOLOGUE_DISPLAY_TIME;
    const remaining = this._monologueFadeTime;
    // Fade in over first 0.5s, fade out over last 1s
    let alpha = 1;
    if (remaining > total - 0.5) alpha = (total - remaining) / 0.5;
    if (remaining < 1.0) alpha = remaining;
    return { text: this._currentMonologue, alpha: Math.max(0, Math.min(1, alpha)) };
  }

  /** Get current smoothed intensity (0..1). For HUD/renderer use. */
  getIntensity(): number { return this.intensitySmoothed; }

  // --- Procedural beat generation ---

  private playAmbientKick() {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    // Low, soft kick drum — sine with quick pitch drop
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(100, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.08);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  private playAggressionKick() {
    if (!this.ctx || !this.aggressionGain) return;
    const now = this.ctx.currentTime;
    // Punchy, distorted kick
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.04);
    // Waveshaper for distortion
    const shaper = this.ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 128) - 1;
      curve[i] = Math.tanh(x * 3);
    }
    shaper.curve = curve;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.6, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(shaper);
    shaper.connect(gain);
    gain.connect(this.aggressionGain);
    osc.start(now);
    osc.stop(now + 0.12);

    // Noise transient (snare-like click)
    if (Math.random() > 0.5) {
      const nLen = Math.floor(this.ctx.sampleRate * 0.04);
      const nBuf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
      const nData = nBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) nData[i] = (Math.random() * 2 - 1);
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = nBuf;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.3, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      nSrc.connect(nGain);
      nGain.connect(this.aggressionGain);
      nSrc.start(now);
    }
  }

  private playAggressionChord(intensity: number) {
    if (!this.ctx || !this.aggressionGain) return;
    const now = this.ctx.currentTime;
    // Power chord — root + fifth, distorted sawtooth
    const roots = [55, 65.4, 73.4, 82.4, 98]; // A1, C2, D2, E2, G2 — metal power chord roots
    const root = roots[Math.floor(Math.random() * roots.length)];
    const fifth = root * 1.5;
    const duration = 0.3 + intensity * 0.4;

    for (const freq of [root, fifth, root * 2]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      // Distortion
      const shaper = this.ctx.createWaveShaper();
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) {
        const x = (i / 128) - 1;
        curve[i] = Math.tanh(x * (2 + intensity * 4));
      }
      shaper.curve = curve;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18 * intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(shaper);
      shaper.connect(gain);
      gain.connect(this.aggressionGain);
      osc.start(now);
      osc.stop(now + duration);
    }
  }

  // ============================================================
  // BUILD 5 — HANGAR DOOR / BEDROOM / JOURNAL CINEMATIC AUDIO
  // ============================================================

  /** Heavy metal door groan + hydraulic hiss. ~2 seconds of industrial weight. */
  playDoorGroan() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Deep rumbling groan—two detuned sawtooths grinding
    for (const freq of [45, 48]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.6, now + 1.8);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(0.15, now + 0.3);
      g.gain.setValueAtTime(0.15, now + 1.2);
      g.gain.linearRampToValueAtTime(0, now + 1.8);
      osc.connect(g); g.connect(this.masterGain!);
      osc.start(now); osc.stop(now + 2.0);
    }
    // Hydraulic hiss (filtered noise burst after groan fades)
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.8, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const hpf = this.ctx.createBiquadFilter();
    hpf.type = 'highpass'; hpf.frequency.value = 3000;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0, now + 1.0);
    ng.gain.linearRampToValueAtTime(0.08, now + 1.15);
    ng.gain.linearRampToValueAtTime(0, now + 1.8);
    noise.connect(hpf); hpf.connect(ng); ng.connect(this.masterGain!);
    noise.start(now + 1.0); noise.stop(now + 2.0);
    // Metal clank at the start
    this.playTone(180, 0.08, 'square', 0.12);
  }

  /** Soft page turn—a whisper of paper. */
  playPageTurn() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.15, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bpf = this.ctx.createBiquadFilter();
    bpf.type = 'bandpass'; bpf.frequency.value = 2500; bpf.Q.value = 0.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(bpf); bpf.connect(g); g.connect(this.masterGain!);
    src.start(now); src.stop(now + 0.2);
  }

  /** Low warm bedroom ambient hum—a single soft tone held while in bedroom. */
  private _bedroomDrone: OscillatorNode | null = null;
  private _bedroomGain: GainNode | null = null;
  startBedroomAmbient() {
    if (!this.ctx || this._bedroomDrone) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 65; // low warm hum
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.04, now + 2.0);
    osc.connect(g); g.connect(this.masterGain!);
    osc.start(now);
    this._bedroomDrone = osc;
    this._bedroomGain = g;
  }
  stopBedroomAmbient() {
    if (!this.ctx || !this._bedroomDrone || !this._bedroomGain) return;
    const now = this.ctx.currentTime;
    this._bedroomGain.gain.linearRampToValueAtTime(0, now + 1.0);
    this._bedroomDrone.stop(now + 1.1);
    this._bedroomDrone = null;
    this._bedroomGain = null;
  }
}
