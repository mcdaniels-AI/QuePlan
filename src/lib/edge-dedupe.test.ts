import { describe, expect, it } from 'vitest';
import {
  classifyDuplicate,
  distanceMeters,
  similarity,
} from '../../supabase/functions/_shared/dedupe';

describe('edge candidate dedupe', () => {
  it('normalizes accents, case and punctuation before comparing names', () => {
    expect(similarity('Café Paprika', 'cafe-paprika')).toBe(1);
    expect(similarity('Paprika', 'Paprika')).toBe(1);
    expect(similarity('Paprika', 'La Paz')).toBeLessThan(0.5);
  });

  it('computes real-world distances near Cochabamba', () => {
    const center = { lat: -17.3938, lng: -66.157 };
    expect(distanceMeters(center, center)).toBe(0);
    const nearby = distanceMeters(center, { lat: -17.3943, lng: -66.157 });
    expect(nearby).toBeGreaterThan(50);
    expect(nearby).toBeLessThan(70);
  });

  it('classifies exact nearby names as duplicates and similar nearby names for review', () => {
    expect(classifyDuplicate(0.95, 20)).toBe('duplicate');
    expect(classifyDuplicate(0.7, 120)).toBe('possible_duplicate');
    expect(classifyDuplicate(0.7, 400)).toBe('new');
    expect(classifyDuplicate(0.4, 20)).toBe('new');
    expect(classifyDuplicate(0.95, 80)).toBe('possible_duplicate');
  });
});
