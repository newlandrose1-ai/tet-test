/**
 * Session 78 — ENVIRONMENT THEME: the single file the director edits to retune the look
 * of cover props. Every value here is PROPOSED and awaits director approval.
 * The renderer reads these values; it builds no palette objects per frame.
 */

export interface PropPalette {
  fill: string;
  stroke: string;
  accent: string;
}

export const ENV_THEME = {
  /** Per prop type: body fill, dark edge, highlight/accent. */
  props: {
    CRATE: { fill: '#5A3A1A', stroke: '#3D2510', accent: '#7A5020' },
    BARREL: { fill: '#6E4A18', stroke: '#3A2408', accent: '#FF7A18' },
    FIRE_BARREL: { fill: '#6A2418', stroke: '#35120E', accent: '#FF5428' },
    PILLAR: { fill: '#6B6B6B', stroke: '#3A3A3A', accent: '#888888' },
    PIPE: { fill: '#556B6B', stroke: '#334444', accent: '#44AA88' },
    DEBRIS: { fill: '#3A3530', stroke: '#222018', accent: '#665840' },
    TIRE_STACK: { fill: '#26262A', stroke: '#131315', accent: '#48484E' },
    CONTAINER: { fill: '#7A3A2A', stroke: '#3A1B13', accent: '#A85A3E' },
  } as Record<string, PropPalette>,
  /** Hard rim drawn on the collider circle — the silhouette the tank actually bumps into. */
  propRim: {
    color: 'rgba(12,10,8,0.9)',
    width: 2.2,          // screen px at zoom 1 (scaled by zoom)
    lightColor: 'rgba(255,214,160,0.28)', // top-left rim light for top-down volume
    lightWidth: 1.4,
  },
};

export function propPalette(type: string): PropPalette {
  return ENV_THEME.props[type] ?? ENV_THEME.props.DEBRIS;
}
