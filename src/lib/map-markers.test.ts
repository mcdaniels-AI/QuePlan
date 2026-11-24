import { describe, expect, it } from 'vitest';
import { demoItems } from '@/lib/demo/seed';
import { markerDataUrl, markerKind, markerSvg, MARKER_STYLES } from '@/lib/map-markers';
import type { Item } from '@/types';

function findItem(predicate: (item: Item) => boolean): Item {
  const item = demoItems.find(predicate);
  if (!item) throw new Error('Expected demo item not found');
  return item;
}

describe('markerKind', () => {
  it('maps food to the food marker', () => {
    const item = findItem((candidate) => candidate.type === 'food' && !candidate.isVolunteer);
    expect(markerKind(item)).toBe('food');
  });

  it('splits places into free and paid markers', () => {
    const free = findItem((candidate) => candidate.type === 'place' && candidate.isFree);
    const paid = findItem((candidate) => candidate.type === 'place' && !candidate.isFree);
    expect(markerKind(free)).toBe('free-place');
    expect(markerKind(paid)).toBe('paid-place');
  });

  it('maps events to the event marker', () => {
    const item = findItem((candidate) => candidate.type === 'event' && !candidate.isVolunteer);
    expect(markerKind(item)).toBe('event');
  });

  it('gives volunteering precedence over the event marker', () => {
    const item = findItem((candidate) => candidate.isVolunteer === true);
    expect(item.type).toBe('event');
    expect(markerKind(item)).toBe('volunteer');
  });
});

describe('marker styles', () => {
  it('uses the documented colours', () => {
    expect(MARKER_STYLES.food.color).toBe('#ef4444');
    expect(MARKER_STYLES['free-place'].color).toBe('#22c55e');
    expect(MARKER_STYLES['paid-place'].color).toBe('#3b82f6');
    expect(MARKER_STYLES.event.color).toBe('#f97316');
    expect(MARKER_STYLES.volunteer.color).toBe('#a855f7');
  });

  it('only glows for missions', () => {
    expect(MARKER_STYLES.event.glow).toBe(true);
    expect(MARKER_STYLES.volunteer.glow).toBe(true);
    expect(MARKER_STYLES.food.glow).toBe(false);
    expect(MARKER_STYLES['free-place'].glow).toBe(false);
    expect(MARKER_STYLES['paid-place'].glow).toBe(false);
  });

  it('renders an inline SVG with the marker colour and vector glyph', () => {
    const svg = markerSvg('event');
    expect(svg).toContain('#f97316');
    expect(svg).toContain('<path');
    expect(svg).not.toContain('<text');
  });

  it('encodes the SVG as a data URL', () => {
    const url = markerDataUrl('volunteer');
    expect(url.startsWith('data:image/svg+xml;charset=UTF-8,')).toBe(true);
    expect(decodeURIComponent(url.split(',')[1] ?? '')).toContain('#a855f7');
  });
});
