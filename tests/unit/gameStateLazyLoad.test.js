import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  installUnhandledRejectionHandler,
  isReported,
  loadLazy,
  setErrorNotifier,
  setErrorRecorder,
} from '../../src/game/lazyLoad.js';

describe('loadLazy: one loader with retry and a visible error', () => {
  let toasts;
  let recorded;
  let errSpy;
  let warnSpy;
  beforeEach(() => {
    toasts = [];
    recorded = [];
    setErrorNotifier((m) => toasts.push(m));
    setErrorRecorder((e) => recorded.push(e));
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    errSpy.mockRestore();
    warnSpy.mockRestore();
    setErrorRecorder(null);
  });

  it('returns the module on the first try', async () => {
    const mod = { Thing: 1 };
    await expect(loadLazy('Thing', async () => mod)).resolves.toBe(mod);
    expect(toasts).toEqual([]);
  });

  it('retries once and succeeds without bothering the player', async () => {
    let calls = 0;
    const mod = await loadLazy(
      'Bag',
      async () => {
        calls += 1;
        if (calls === 1) throw new TypeError('Failed to fetch');
        return { ok: true };
      },
      { retryDelayMs: 1 }
    );
    expect(mod).toEqual({ ok: true });
    expect(calls).toBe(2);
    expect(toasts).toEqual([]);
  });

  it('after the retry fails: toast, record, rethrow (tagged as reported)', async () => {
    const boom = new Error('network down');
    let calls = 0;
    const p = loadLazy(
      'The Town Map',
      async () => {
        calls += 1;
        throw boom;
      },
      { retryDelayMs: 1 }
    );
    await expect(p).rejects.toBe(boom);
    expect(calls).toBe(2);
    expect(toasts).toHaveLength(1);
    expect(toasts[0]).toMatch(/The Town Map failed to load/);
    expect(recorded).toEqual([{ kind: 'lazy', message: 'network down' }]);
    expect(isReported(boom)).toBe(true);
  });

  it('a stale chunk shows the reload banner path, not a toast', async () => {
    const stale = new TypeError('Failed to fetch dynamically imported module: /assets/bagUI-abc.js');
    await expect(loadLazy('The Bag', async () => Promise.reject(stale), { retryDelayMs: 1 })).rejects.toBe(stale);
    expect(toasts).toEqual([]);
    expect(isReported(stale)).toBe(true);
  });
});

describe('global unhandledrejection handler', () => {
  it('logs, toasts and records; skips errors loadLazy already surfaced', async () => {
    const toasts = [];
    const recorded = [];
    setErrorNotifier((m) => toasts.push(m));
    setErrorRecorder((e) => recorded.push(e));
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const target = new EventTarget();
    expect(installUnhandledRejectionHandler(target)).toBe(true);
    expect(installUnhandledRejectionHandler(target)).toBe(false); // idempotent

    const fire = (reason) => {
      const ev = new Event('unhandledrejection', { cancelable: true });
      ev.reason = reason;
      target.dispatchEvent(ev);
      return ev;
    };
    fire(new Error('forgot to catch'));
    expect(errSpy).toHaveBeenCalled();
    expect(toasts).toHaveLength(1);
    expect(recorded).toEqual([{ kind: 'unhandledrejection', message: 'forgot to catch' }]);

    // Already shown by loadLazy: no second toast, and the default console report is suppressed.
    const shown = new Error('chunk');
    await loadLazy('X', async () => Promise.reject(shown), { retries: 0 }).catch(() => {});
    const before = toasts.length;
    const ev = fire(shown);
    expect(toasts.length).toBe(before);
    expect(ev.defaultPrevented).toBe(true);

    errSpy.mockRestore();
    warnSpy.mockRestore();
    setErrorRecorder(null);
  });
});
