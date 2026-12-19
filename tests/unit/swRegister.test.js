import { describe, it, expect } from 'vitest';
import { isStaleChunkError, shouldRegister } from '../../src/engine/swRegister.js';

const env = (over = {}, query = '') => ({
  prod: true,
  testMode: false,
  webdriver: false,
  hasSW: true,
  params: new URLSearchParams(query),
  ...over,
});

describe('swRegister', () => {
  it('recognises stale/missing lazy chunk errors across browsers', () => {
    expect(isStaleChunkError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/a-1.js'))).toBe(true);
    expect(isStaleChunkError(new TypeError('error loading dynamically imported module'))).toBe(true);
    expect(isStaleChunkError(new TypeError('Importing a module script failed.'))).toBe(true);
    expect(isStaleChunkError(new Error('Unable to preload CSS for /assets/x.css'))).toBe(true);
    expect(isStaleChunkError('Failed to fetch dynamically imported module')).toBe(true);
    expect(isStaleChunkError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isStaleChunkError(null)).toBe(false);
  });

  it('registers only in production, outside test mode and automation', () => {
    expect(shouldRegister(env())).toBe(true);
    expect(shouldRegister(env({ prod: false }))).toBe(false);
    expect(shouldRegister(env({ testMode: true }))).toBe(false);
    expect(shouldRegister(env({ webdriver: true }))).toBe(false);
    expect(shouldRegister(env({ hasSW: false }))).toBe(false);
  });

  it('?sw=1 forces registration in a prod build; ?nosw always wins', () => {
    expect(shouldRegister(env({ webdriver: true }, '?sw=1'))).toBe(true);
    expect(shouldRegister(env({ testMode: true }, '?sw=1'))).toBe(true);
    expect(shouldRegister(env({ prod: false }, '?sw=1'))).toBe(false);
    expect(shouldRegister(env({}, '?sw=0'))).toBe(true);
    expect(shouldRegister(env({ webdriver: true }, '?sw=0'))).toBe(false);
    expect(shouldRegister(env({}, '?nosw'))).toBe(false);
    expect(shouldRegister(env({}, '?sw=1&nosw'))).toBe(false);
  });
});
