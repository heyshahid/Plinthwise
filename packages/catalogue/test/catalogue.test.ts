import { describe, expect, it } from 'vitest';
import { allItems, catalogue, getItem, searchItems } from '../src/index';

describe('catalogue', () => {
  it('has the 5 phases in order', () => {
    expect(catalogue.map(p => p.id)).toEqual(['pre', 'grey', 'services', 'finishing', 'external']);
  });

  it('uses unique ids everywhere', () => {
    const ids = [
      ...catalogue.map(p => `phase:${p.id}`),
      ...catalogue.flatMap(p => p.categories.map(c => `cat:${c.id}`)),
      ...catalogue.flatMap(p => p.categories.flatMap(c => c.subs.map(s => `sub:${s.id}`))),
      ...allItems.map(i => `item:${i.id}`),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('has no empty category or sub-category', () => {
    for (const p of catalogue) for (const c of p.categories) {
      expect(c.subs.length, c.id).toBeGreaterThan(0);
      for (const s of c.subs) expect(s.items.length, s.id).toBeGreaterThan(0);
    }
  });

  it('covers carpentry, plumbing and electrical', () => {
    const cats = catalogue.flatMap(p => p.categories.map(c => c.id));
    expect(cats).toEqual(expect.arrayContaining(['carpentry', 'plumbing', 'electrical']));
  });

  it('gives engine items the unit the engine prices by', () => {
    const unitFor = { slab: 'm3', steel: 'kg', wall: 'm2', plaster: 'm2', tiles: 'm2', paint: 'm2', electric: 'point' } as const;
    for (const item of allItems.filter(i => i.engine)) expect(item.unit, item.id).toBe(unitFor[item.engine!]);
  });

  it('finds items by local words', () => {
    expect(searchItems('lakri').some(i => i.category.id === 'carpentry')).toBe(true);
    expect(searchItems('sariya').every(i => i.unit === 'kg')).toBe(true);
    expect(getItem('main-door')?.sub.name).toBe('Doors');
  });
});
