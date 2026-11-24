import type { Item } from '@/types';

/**
 * Visual language for map markers. Colours and glyphs are shared by the Google
 * Maps provider and the Leaflet fallback so both maps tell the same story:
 *
 *   food          → red     fork & knife
 *   free place    → green   trees
 *   paid place    → blue    landmark
 *   event         → orange  ticket (glowing mission)
 *   volunteer     → violet  heart & handshake (glowing mission)
 */
export type MarkerKind = 'food' | 'free-place' | 'paid-place' | 'event' | 'volunteer';

export interface MarkerStyle {
  kind: MarkerKind;
  color: string;
  legendKey: string;
  glow: boolean;
  icon: string;
}

const ICONS = {
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  trees:
    '<path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z"/><path d="M7 16v6"/><path d="M13 19v3"/><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"/>',
  landmark:
    '<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
  event:
    '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>',
  volunteer:
    '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M12 5 9.04 7.96a2.17 2.17 0 0 0 0 3.08c.82.82 2.13.85 3 .07l2.07-1.9a2.82 2.82 0 0 1 3.79 0l2.96 2.66"/><path d="m18 15-2-2"/><path d="m15 18-2-2"/>',
} as const;

export const MARKER_STYLES: Record<MarkerKind, MarkerStyle> = {
  food: {
    kind: 'food',
    color: '#ef4444',
    legendKey: 'map.legendFood',
    glow: false,
    icon: ICONS.food,
  },
  'free-place': {
    kind: 'free-place',
    color: '#22c55e',
    legendKey: 'map.legendFreePlace',
    glow: false,
    icon: ICONS.trees,
  },
  'paid-place': {
    kind: 'paid-place',
    color: '#3b82f6',
    legendKey: 'map.legendPaidPlace',
    glow: false,
    icon: ICONS.landmark,
  },
  event: {
    kind: 'event',
    color: '#f97316',
    legendKey: 'map.legendEvent',
    glow: true,
    icon: ICONS.event,
  },
  volunteer: {
    kind: 'volunteer',
    color: '#a855f7',
    legendKey: 'map.legendVolunteer',
    glow: true,
    icon: ICONS.volunteer,
  },
};

export const MARKER_WIDTH = 44;
export const MARKER_HEIGHT = 54;

/** Ordered list used by the legend and documentation. */
export const MARKER_LEGEND: MarkerKind[] = [
  'food',
  'free-place',
  'paid-place',
  'event',
  'volunteer',
];

/** Volunteers win over the generic event style; free/paid places split by price. */
export function markerKind(item: Item): MarkerKind {
  if (item.isVolunteer) return 'volunteer';
  if (item.type === 'food') return 'food';
  if (item.type === 'event') return 'event';
  return item.isFree ? 'free-place' : 'paid-place';
}

/** Inline SVG pin with a white vector glyph, safe to use as an image source. */
export function markerSvg(kind: MarkerKind): string {
  const style = MARKER_STYLES[kind];
  const glowId = `queplan-glow-${kind}`;
  const glow = style.glow
    ? `<circle cx="22" cy="22" r="19" fill="${style.color}" opacity="0.35" filter="url(#${glowId})"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${MARKER_WIDTH}" height="${MARKER_HEIGHT}" viewBox="0 0 44 54">
    <defs>
      <filter id="${glowId}" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="3.2" result="blur"/>
        <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    ${glow}
    <path d="M22 2C11 2 2 11 2 22c0 14 20 30 20 30s20-16 20-30C42 11 33 2 22 2z" fill="${style.color}" stroke="white" stroke-width="2.5"${style.glow ? ` filter="url(#${glowId})"` : ''}/>
    <circle cx="22" cy="22" r="14" fill="rgba(255,255,255,.16)"/>
    <g transform="translate(13 13) scale(0.75)" fill="none" stroke="white" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${style.icon}</g>
  </svg>`;
}

export function markerDataUrl(kind: MarkerKind): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(markerSvg(kind))}`;
}
