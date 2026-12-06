// ============================================================
// GAME FONT — one typeface across the whole game.
// ------------------------------------------------------------
// Every canvas `font` write is routed through remapFont() by a
// property interceptor installed on the live 2D context, so all
// ~350 draw sites (HUD, menus, overlays, damage numbers) render in
// the same condensed display face as the TAKE A BITE title (Teko)
// without touching each call. Sizes are cap-height matched so text
// laid out for a wider face keeps its visual weight and never
// overflows (Teko is narrower than every face it replaces).
// ============================================================

export const GAME_FONT = {
  family: '"Teko", "Impact", "Arial Narrow", sans-serif',
  /** Cap-height match for faces with taller caps (JetBrains Mono, Courier, Arial…). */
  wideFaceScale: 1.15,
  /** Smallest size remapped body text may land on (Teko gets mushy below this). */
  minPx: 10,
  /** Already in the Teko family / cap-height compatible → size untouched. */
  sameScaleFaces: /teko|impact|bebas|rajdhani|cinzel|arial black/i,
  /** Handwritten notebook voice keeps its own face. */
  keepFaces: /caveat/i,
};

const FONT_RE = /^\s*(.*?)\b(\d*\.?\d+)px(?:\s*\/\s*\S+)?\s+(.+?)\s*$/;

function remapWeight(pre: string): string {
  const out: string[] = [];
  for (const tok of pre.split(/\s+/)) {
    if (!tok) continue;
    const t = tok.toLowerCase();
    if (t === 'italic' || t === 'oblique') continue; // Teko has no italic — faux-slant looks cheap
    if (t === 'bolder' || t === 'black' || /^[89]00$/.test(t)) { out.push('700'); continue; }
    out.push(tok);
  }
  return out.join(' ');
}

export function remapFont(v: string): string {
  const m = FONT_RE.exec(v);
  if (!m) return v;
  const pre = m[1];
  const size = parseFloat(m[2]);
  const fam = m[3];
  if (GAME_FONT.keepFaces.test(fam)) return v;
  const famLc = fam.trim().toLowerCase();
  // Bare generic families are used for emoji / glyph icons — leave them alone.
  if (famLc === 'serif' || famLc === 'sans-serif') return v;
  let px = size;
  if (!GAME_FONT.sameScaleFaces.test(fam)) {
    px = Math.max(size * GAME_FONT.wideFaceScale, Math.min(GAME_FONT.minPx, size * 1.3));
  }
  const weight = remapWeight(pre);
  return `${weight ? weight + ' ' : ''}${Math.round(px * 10) / 10}px ${GAME_FONT.family}`;
}

/** Install the remap on a context instance (idempotent). Cached per input
 *  string so the per-frame cost is one Map lookup per font write. */
export function installFontRemap(ctx: CanvasRenderingContext2D): boolean {
  const anyCtx = ctx as any;
  if (anyCtx.__fontRemap) return true;
  const proto = Object.getPrototypeOf(ctx);
  const desc = proto && Object.getOwnPropertyDescriptor(proto, 'font');
  if (!desc || !desc.get || !desc.set) return false;
  const nativeGet = desc.get;
  const nativeSet = desc.set;
  const cache = new Map<string, string>();
  try {
    Object.defineProperty(ctx, 'font', {
      configurable: true,
      get(this: CanvasRenderingContext2D) { return nativeGet.call(this); },
      set(this: CanvasRenderingContext2D, v: string) {
        let mapped = cache.get(v);
        if (mapped === undefined) {
          mapped = remapFont(String(v));
          if (cache.size > 6000) cache.clear();
          cache.set(v, mapped);
        }
        nativeSet.call(this, mapped);
      },
    });
    anyCtx.__fontRemap = true;
    return true;
  } catch {
    return false;
  }
}

/** Kick the browser to fetch every Teko weight up-front so the first frames
 *  of a screen never flash the fallback face. */
export function preloadGameFont(): void {
  if (typeof document === 'undefined' || !(document as any).fonts?.load) return;
  for (const wt of ['400', '500', '600', '700']) {
    (document as any).fonts.load(`${wt} 32px "Teko"`).catch(() => {});
  }
}
