// @ts-check
/**
 * Shared HTML escaping helper for UI rendering (re-exports sanitizeDisplayText from src/data/textSafety.js).
 */
export { sanitizeDisplayText } from '../data/textSafety.js';

const HTML_ESCAPE_MAP = /** @type {Record<string, string>} */ ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

/**
 * Escape a value for safe interpolation into HTML text nodes and quoted HTML attributes.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}
