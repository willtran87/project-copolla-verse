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
};

export const TYPES = Object.keys(TYPE_COLORS);

const EFFECTIVENESS = {
  Normal: { Rock: 0.67, Ghost: 0 },
  Fire: { Grass: 1.5, Ice: 1.5, Water: 0.67, Rock: 0.67, Fire: 0.67, Dragon: 0.67 },
  Water: { Fire: 1.5, Rock: 1.5, Ground: 1.5, Water: 0.67, Grass: 0.67, Dragon: 0.67 },
  Grass: { Water: 1.5, Rock: 1.5, Ground: 1.5, Fire: 0.67, Grass: 0.67, Flying: 0.67, Poison: 0.67, Dragon: 0.67 },
  Electric: { Water: 1.5, Flying: 1.5, Grass: 0.67, Electric: 0.67, Dragon: 0.67, Ground: 0 },
  Rock: { Fire: 1.5, Flying: 1.5, Ice: 1.5, Ground: 0.67 },
  Ground: { Fire: 1.5, Electric: 1.5, Rock: 1.5, Poison: 1.5, Grass: 0.67, Flying: 0 },
  Flying: { Grass: 1.5, Electric: 0.67, Rock: 0.67 },
  Ice: { Grass: 1.5, Ground: 1.5, Flying: 1.5, Dragon: 1.5, Fire: 0.67, Water: 0.67, Ice: 0.67 },
  Ghost: { Ghost: 1.5, Psychic: 1.5, Normal: 0 },
  Psychic: { Poison: 1.5, Psychic: 0.67 },
  Poison: { Grass: 1.5, Poison: 0.67, Ground: 0.67, Rock: 0.67, Ghost: 0.67 },
  Dragon: { Dragon: 1.5 },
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
