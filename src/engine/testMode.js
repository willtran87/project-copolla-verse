// @ts-check
/**
 * Test-mode flags. Debug/test hooks (window.__COPOLLA_TEST__, __COPOLLA_EVENTS_TEST__,
 * __COPOLLAMON_INSPECT__, __copollaVfxTest) are only installed when IS_TEST_MODE is true:
 * always in `vite dev`, and in production builds only with `?test` in the URL.
 *
 * `?test=1&fixedStep=1` additionally makes the requestAnimationFrame loop advance the
 * simulation by a fixed 1/30 s per frame instead of wall-clock time (deterministic e2e runs).
 */
function readSearchParams() {
  try {
    if (typeof location === 'undefined') return new URLSearchParams();
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams();
  }
}

const params = readSearchParams();

export const IS_TEST_MODE = Boolean(import.meta.env?.DEV) || params.has('test');

export const IS_FIXED_STEP = IS_TEST_MODE && params.has('fixedStep') && params.get('fixedStep') !== '0';

export const FIXED_STEP_DT = 1 / 30;
