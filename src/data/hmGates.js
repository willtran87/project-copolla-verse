/**
 * Field-move gate wording for interaction prompts (Cut trees, Strength boulders, Surf water,
 * dark caves). Requirements come from HM_REQUIREMENTS (kantoMapData.js), names from ITEMS and
 * BADGES, so prompts always match what the game actually checks.
 */
import { HM_REQUIREMENTS } from './kantoMapData.js';
import { BADGES } from './trainers.js';
import { ITEMS } from './items.js';

const has = (collection, id) => {
  if (!collection || !id) return false;
  if (typeof collection.has === 'function') return collection.has(id);
  if (Array.isArray(collection)) return collection.includes(id);
  return false;
};

/** What a field move needs and what the player has: { ok, hasHm, hasBadge, hmName, moveName, badgeName }. */
export function hmGateStatus(hmId, keyItems, badges) {
  const badgeId = HM_REQUIREMENTS[hmId] || null;
  const hmName = ITEMS[hmId]?.name || hmId.toUpperCase();
  const moveName = hmName.replace(/^HM\d+\s*/i, '') || hmName;
  const badgeName = badgeId ? BADGES[badgeId]?.name || badgeId : null;
  const hasHm = has(keyItems, hmId);
  const hasBadge = !badgeId || has(badges, badgeId);
  return { hmId, badgeId, hmName, moveName, badgeName, hasHm, hasBadge, ok: hasHm && hasBadge };
}

/** "Needs HM01 Cut + Cascade Badge" / "Needs the Cascade Badge to use Cut" / "Needs HM01 Cut". */
export function hmNeedsText(status) {
  if (!status.hasHm && !status.hasBadge) return `Needs ${status.hmName} + ${status.badgeName}`;
  if (!status.hasHm) return `Needs ${status.hmName}`;
  if (!status.hasBadge) return `Needs the ${status.badgeName} to use ${status.moveName}`;
  return '';
}

const GATES = {
  cut: {
    hmId: 'hm01_cut',
    can: (s) => `Cut the tree (${s.hmName})`,
    cannot: 'A small tree. Maybe it can be cut.',
  },
  strength: {
    hmId: 'hm04_strength',
    can: (s) => `Push the boulder (${s.hmName})`,
    cannot: 'A heavy boulder. A strong Copollamon could move it.',
  },
  surf: {
    hmId: 'hm03_surf',
    can: (s) => `Surf across (${s.hmName})`,
    cannot: 'Deep water. A Copollamon could Surf across it.',
  },
  flash: {
    hmId: 'hm05_flash',
    can: (s) => `Lit by ${s.moveName} (${s.hmName})`,
    cannot: "It's pitch dark. Flash would light the way.",
  },
};

/**
 * Prompt for a field-move gate. kind: 'cut' | 'strength' | 'surf' | 'flash'.
 * Returns { ok, label, status } where label names the move when usable and says exactly what is
 * missing when not.
 */
export function hmGatePrompt(kind, keyItems, badges) {
  const gate = GATES[kind];
  if (!gate) throw new Error(`hmGatePrompt: unknown gate ${kind}`);
  const status = hmGateStatus(gate.hmId, keyItems, badges);
  return { ok: status.ok, label: gateLabel(gate, status), status };
}

/**
 * Same wording for callers that already know what the player has (their own key-item / badge
 * checks stay the source of truth): hmGateLabel('cut', hasHm, hasBadge).
 */
export function hmGateLabel(kind, hasHm, hasBadge) {
  const gate = GATES[kind];
  if (!gate) throw new Error(`hmGateLabel: unknown gate ${kind}`);
  const status = { ...hmGateStatus(gate.hmId, null, null), hasHm: Boolean(hasHm), hasBadge: Boolean(hasBadge) };
  status.ok = status.hasHm && status.hasBadge;
  return gateLabel(gate, status);
}

/** The badge an HM needs (HM_REQUIREMENTS), or null. */
export function hmBadgeFor(hmId) {
  return HM_REQUIREMENTS[hmId] || null;
}

function gateLabel(gate, status) {
  return status.ok ? gate.can(status) : `${gate.cannot} (${hmNeedsText(status)})`;
}
