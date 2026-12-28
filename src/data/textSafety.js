// @ts-check
/**
 * Pure text-sanitization helpers shared by data, save schema, and UI modules.
 * Kept under src/data/ so battle-engine rules stay free of src/ui/ and src/engine/ imports.
 */

/**
 * Strip ASCII control characters and HTML angle brackets from player-supplied text
 * (names, nicknames, custom labels), trim whitespace, and cap length.
 * @param {unknown} value
 * @param {number} [maxLen=24]
 * @returns {string}
 */
export function sanitizeDisplayText(value, maxLen = 24) {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim();
  return maxLen > 0 ? cleaned.slice(0, maxLen) : cleaned;
}
