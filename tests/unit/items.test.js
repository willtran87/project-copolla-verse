import { describe, it, expect } from 'vitest';
import {
  ITEMS,
  ITEM_LIST,
  EXTRA_KEY_ITEM_MODELS,
  ITEM_MODELS_BY_ID,
  SHOP_ITEM_IDS,
  getSellPrice,
  getItemModelUrl,
} from '../../src/data/items.js';
import { createDefaultSave } from '../../src/engine/saveSystem.js';

describe('items data', () => {
  it.each(Object.keys(ITEMS))('%s has id, name and a sane price', (key) => {
    const item = ITEMS[key];
    expect(item.id).toBe(key);
    expect(typeof item.name).toBe('string');
    expect(item.name.trim().length).toBeGreaterThan(0);
    const price = item.price ?? 0;
    expect(Number.isFinite(price)).toBe(true);
    expect(price).toBeGreaterThanOrEqual(0);
  });

  it.each(Object.keys(ITEMS))('%s sells for no more than it costs', (key) => {
    const sell = getSellPrice(key);
    expect(Number.isInteger(sell)).toBe(true);
    expect(sell).toBeGreaterThanOrEqual(0);
    expect(sell).toBeLessThanOrEqual(ITEMS[key].price ?? 0);
  });

  it('getSellPrice defaults to half price, accepts objects, and returns 0 for unknown ids', () => {
    expect(getSellPrice({ price: 301 })).toBe(150);
    expect(getSellPrice({ price: 100, sellPrice: 7 })).toBe(7);
    expect(getSellPrice('not_an_item')).toBe(0);
    expect(getSellPrice(null)).toBe(0);
  });

  it('item ids are unique across ITEMS and extra key-item models', () => {
    const ids = [...ITEM_LIST, ...EXTRA_KEY_ITEM_MODELS].map((i) => i.id);
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(dupes).toEqual([]);
    expect(Object.keys(ITEM_MODELS_BY_ID)).toHaveLength(ids.length);
  });

  it('every shop item exists, is purchasable and has a positive price', () => {
    const bad = SHOP_ITEM_IDS.filter((id) => !ITEMS[id] || !(ITEMS[id].price > 0) || ITEMS[id].notForSale);
    expect(bad).toEqual([]);
    expect(new Set(SHOP_ITEM_IDS).size).toBe(SHOP_ITEM_IDS.length);
  });

  it('every default bag entry refers to a real item', () => {
    const missing = Object.keys(createDefaultSave().bag).filter((id) => !ITEMS[id]);
    expect(missing).toEqual([]);
  });

  it('default key items resolve to item models', () => {
    for (const id of createDefaultSave().keyItems) expect(ITEM_MODELS_BY_ID[id], id).toBeDefined();
  });

  it('getItemModelUrl handles ids, objects and junk', () => {
    expect(getItemModelUrl('joeball')).toBe(ITEMS.joeball.modelUrl);
    expect(getItemModelUrl({ id: 'joeball' })).toBe(ITEMS.joeball.modelUrl);
    expect(getItemModelUrl('nope')).toBeNull();
    expect(getItemModelUrl(null)).toBeNull();
  });

  it('balls have a positive catch multiplier', () => {
    for (const item of ITEM_LIST.filter((i) => i.category === 'ball')) {
      expect(item.catchMult, item.id).toBeGreaterThan(0);
    }
  });
});
