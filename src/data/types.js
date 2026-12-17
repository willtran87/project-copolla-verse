export const TYPE_COLORS = {
  Normal: { bg: '#94a3b8', text: '#0f172a', glow: 0xe2e8f0 },
  Fire: { bg: '#f97316', text: '#ffffff', glow: 0xff6b2b },
  Water: { bg: '#0ea5e9', text: '#ffffff', glow: 0x38bdf8 },
  Grass: { bg: '#22c55e', text: '#ffffff', glow: 0x4ade80 },
  Electric: { bg: '#eab308', text: '#1c1917', glow: 0xfacc15 },
  Rock: { bg: '#78716c', text: '#ffffff', glow: 0xf59e0b },
  Ground: { bg: '#b45309', text: '#ffffff', glow: 0xd97706 },
  Flying: { bg: '#6366f1', text: '#ffffff', glow: 0x818cf8 },
  Ice: { bg: '#06b6d4', text: '#083344', glow: 0x67e8f9 },
  Ghost: { bg: '#7e22ce', text: '#ffffff', glow: 0xa855f7 },
  Psychic: { bg: '#ec4899', text: '#ffffff', glow: 0xf472b6 },
  Poison: { bg: '#a21caf', text: '#ffffff', glow: 0xd946ef },
  Dragon: { bg: '#4f46e5', text: '#ffffff', glow: 0x818cf8 },
  Bug: { bg: '#84cc16', text: '#1a2e05', glow: 0xa3e635 },
  Fighting: { bg: '#dc2626', text: '#ffffff', glow: 0xf87171 },
};

export const TYPES = Object.keys(TYPE_COLORS);

// Verbatim pret/pokered data/types/type_matchups.asm
const EFFECTIVENESS = {
  Normal: { Rock: 0.5, Ghost: 0 },
  Fire: { Fire: 0.5, Water: 0.5, Grass: 2.0, Ice: 2.0, Bug: 2.0, Rock: 0.5, Dragon: 0.5 },
  Water: { Fire: 2.0, Water: 0.5, Grass: 0.5, Ground: 2.0, Rock: 2.0, Dragon: 0.5 },
  Electric: { Water: 2.0, Electric: 0.5, Grass: 0.5, Ground: 0, Flying: 2.0, Dragon: 0.5 },
  Grass: { Fire: 0.5, Water: 2.0, Grass: 0.5, Poison: 0.5, Ground: 2.0, Flying: 0.5, Bug: 0.5, Rock: 2.0, Dragon: 0.5 },
  Ice: { Water: 0.5, Grass: 2.0, Ice: 0.5, Ground: 2.0, Flying: 2.0, Dragon: 2.0 },
  Fighting: { Normal: 2.0, Ice: 2.0, Poison: 0.5, Flying: 0.5, Psychic: 0.5, Bug: 0.5, Rock: 2.0, Ghost: 0 },
  Poison: { Grass: 2.0, Poison: 0.5, Ground: 0.5, Bug: 2.0, Rock: 0.5, Ghost: 0.5 },
  Ground: { Fire: 2.0, Electric: 2.0, Grass: 0.5, Poison: 2.0, Flying: 0, Bug: 0.5, Rock: 2.0 },
  Flying: { Electric: 0.5, Grass: 2.0, Fighting: 2.0, Bug: 2.0, Rock: 0.5 },
  Psychic: { Fighting: 2.0, Poison: 2.0, Psychic: 0.5 },
  Bug: { Fire: 0.5, Grass: 2.0, Fighting: 0.5, Poison: 2.0, Flying: 0.5, Psychic: 2.0, Ghost: 0.5 },
  Rock: { Fire: 2.0, Ice: 2.0, Fighting: 0.5, Ground: 0.5, Flying: 2.0, Bug: 2.0 },
  Ghost: { Normal: 0, Psychic: 0, Ghost: 2.0 },
  Dragon: { Dragon: 2.0 },
};

export function getTypeEffectiveness(moveType, defenderTypes) {
  const list = Array.isArray(defenderTypes)
    ? defenderTypes
    : defenderTypes
      ? [defenderTypes]
      : [];
  let mult = 1.0;
  for (const defType of list) {
    const factor = EFFECTIVENESS[moveType]?.[defType];
    if (factor === 0) return 0;
    mult *= factor ?? 1.0;
  }
  return Number(mult.toFixed(2));
}

export const STATUS_INFO = {
  burn: { label: 'Burn', shortCode: 'BRN', color: '#ef4444' },
  paralyze: { label: 'Paralyzed', shortCode: 'PAR', color: '#eab308' },
  poison: { label: 'Poisoned', shortCode: 'PSN', color: '#a855f7' },
  freeze: { label: 'Frozen', shortCode: 'FRZ', color: '#38bdf8' },
  sleep: { label: 'Asleep', shortCode: 'SLP', color: '#94a3b8' },
};
