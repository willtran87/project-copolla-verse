import { describe, it, expect } from 'vitest';
import { TYPES, TYPE_COLORS, STATUS_INFO, getTypeEffectiveness } from '../../src/data/types.js';

// Independent golden copy of pret/pokered data/types/type_matchups.asm (Gen 1, including its
// quirks: Ghost -> Psychic is 0x, Bug <-> Poison are 2x, Ice -> Fire is neutral).
// Every pair not listed here must be 1x.
const GEN1_CHART = [
  ['Water', 'Fire', 2], ['Fire', 'Grass', 2], ['Fire', 'Ice', 2], ['Grass', 'Water', 2],
  ['Electric', 'Water', 2], ['Water', 'Rock', 2], ['Ground', 'Flying', 0], ['Water', 'Water', 0.5],
  ['Fire', 'Fire', 0.5], ['Electric', 'Electric', 0.5], ['Ice', 'Ice', 0.5], ['Grass', 'Grass', 0.5],
  ['Psychic', 'Psychic', 0.5], ['Fire', 'Water', 0.5], ['Grass', 'Fire', 0.5], ['Water', 'Grass', 0.5],
  ['Electric', 'Grass', 0.5], ['Normal', 'Rock', 0.5], ['Normal', 'Ghost', 0], ['Ghost', 'Ghost', 2],
  ['Fire', 'Bug', 2], ['Fire', 'Rock', 0.5], ['Water', 'Ground', 2], ['Electric', 'Ground', 0],
  ['Electric', 'Flying', 2], ['Grass', 'Ground', 2], ['Grass', 'Bug', 0.5], ['Grass', 'Poison', 0.5],
  ['Grass', 'Rock', 2], ['Grass', 'Flying', 0.5], ['Ice', 'Water', 0.5], ['Ice', 'Grass', 2],
  ['Ice', 'Ground', 2], ['Ice', 'Flying', 2], ['Fighting', 'Normal', 2], ['Fighting', 'Poison', 0.5],
  ['Fighting', 'Flying', 0.5], ['Fighting', 'Psychic', 0.5], ['Fighting', 'Bug', 0.5], ['Fighting', 'Rock', 2],
  ['Fighting', 'Ice', 2], ['Fighting', 'Ghost', 0], ['Poison', 'Grass', 2], ['Poison', 'Poison', 0.5],
  ['Poison', 'Ground', 0.5], ['Poison', 'Bug', 2], ['Poison', 'Rock', 0.5], ['Poison', 'Ghost', 0.5],
  ['Ground', 'Fire', 2], ['Ground', 'Electric', 2], ['Ground', 'Grass', 0.5], ['Ground', 'Bug', 0.5],
  ['Ground', 'Rock', 2], ['Ground', 'Poison', 2], ['Flying', 'Electric', 0.5], ['Flying', 'Fighting', 2],
  ['Flying', 'Bug', 2], ['Flying', 'Grass', 2], ['Flying', 'Rock', 0.5], ['Psychic', 'Fighting', 2],
  ['Psychic', 'Poison', 2], ['Bug', 'Fire', 0.5], ['Bug', 'Grass', 2], ['Bug', 'Fighting', 0.5],
  ['Bug', 'Flying', 0.5], ['Bug', 'Psychic', 2], ['Bug', 'Ghost', 0.5], ['Bug', 'Poison', 2],
  ['Rock', 'Fire', 2], ['Rock', 'Fighting', 0.5], ['Rock', 'Ground', 0.5], ['Rock', 'Flying', 2],
  ['Rock', 'Bug', 2], ['Rock', 'Ice', 2], ['Ghost', 'Normal', 0], ['Ghost', 'Psychic', 0],
  ['Fire', 'Dragon', 0.5], ['Water', 'Dragon', 0.5], ['Electric', 'Dragon', 0.5], ['Grass', 'Dragon', 0.5],
  ['Ice', 'Dragon', 2], ['Dragon', 'Dragon', 2],
];

const golden = new Map(GEN1_CHART.map(([a, d, m]) => [`${a}>${d}`, m]));

describe('type chart', () => {
  it('has the 15 Gen 1 types', () => {
    expect(TYPES).toHaveLength(15);
    expect(new Set(TYPES).size).toBe(15);
    expect(TYPES).toEqual(Object.keys(TYPE_COLORS));
  });

  it('golden chart only references known types', () => {
    for (const [a, d] of GEN1_CHART) {
      expect(TYPES).toContain(a);
      expect(TYPES).toContain(d);
    }
  });

  it('full 15x15 matrix matches the pokered chart exactly', () => {
    const mismatches = [];
    for (const atk of TYPES) {
      for (const def of TYPES) {
        const expected = golden.get(`${atk}>${def}`) ?? 1;
        const actual = getTypeEffectiveness(atk, [def]);
        if (actual !== expected) mismatches.push(`${atk}->${def}: ${actual} (want ${expected})`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  it('every matrix value is one of 0, 0.5, 1, 2', () => {
    for (const atk of TYPES) {
      for (const def of TYPES) {
        expect([0, 0.5, 1, 2]).toContain(getTypeEffectiveness(atk, def));
      }
    }
  });

  it.each([
    ['Normal', 'Ghost'],
    ['Fighting', 'Ghost'],
    ['Electric', 'Ground'],
    ['Ground', 'Flying'],
    ['Ghost', 'Normal'],
    ['Ghost', 'Psychic'], // Gen 1 bug, preserved
  ])('%s does nothing to %s', (atk, def) => {
    expect(getTypeEffectiveness(atk, [def])).toBe(0);
  });

  it.each([
    ['Water', ['Fire'], 2],
    ['Grass', ['Water'], 2],
    ['Ice', ['Dragon'], 2],
    ['Bug', ['Poison'], 2],
    ['Poison', ['Bug'], 2],
    ['Fire', ['Water'], 0.5],
    ['Psychic', ['Psychic'], 0.5],
    ['Ice', ['Fire'], 1],
    ['Ice', ['Dragon', 'Flying'], 4],
    ['Rock', ['Fire', 'Flying'], 4],
    ['Grass', ['Poison', 'Flying'], 0.25],
    ['Water', ['Water', 'Ground'], 1],
    ['Electric', ['Water', 'Ground'], 0],
    ['Normal', ['Normal', 'Ghost'], 0],
  ])('%s vs %j = %s', (atk, defs, mult) => {
    expect(getTypeEffectiveness(atk, defs)).toBe(mult);
  });

  it('accepts a single type string, an empty list, or nothing', () => {
    expect(getTypeEffectiveness('Water', 'Fire')).toBe(2);
    expect(getTypeEffectiveness('Water', [])).toBe(1);
    expect(getTypeEffectiveness('Water', null)).toBe(1);
  });

  it('unknown types are neutral', () => {
    expect(getTypeEffectiveness('Fairy', ['Dragon'])).toBe(1);
    expect(getTypeEffectiveness('Fire', ['Steel'])).toBe(1);
  });

  it('status table has the five Gen 1 major statuses', () => {
    expect(Object.keys(STATUS_INFO).sort()).toEqual(['burn', 'freeze', 'paralyze', 'poison', 'sleep']);
  });
});
