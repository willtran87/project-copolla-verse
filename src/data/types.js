export const TYPE_COLORS = {
  Fire: { bg: '#f97316', text: '#ffffff', glow: 0xff6b2b },
  Grass: { bg: '#22c55e', text: '#ffffff', glow: 0x4ade80 },
  Water: { bg: '#0ea5e9', text: '#ffffff', glow: 0x38bdf8 },
  Electric: { bg: '#eab308', text: '#1c1917', glow: 0xfacc15 },
  Rock: { bg: '#78716c', text: '#ffffff', glow: 0xf59e0b },
  Flying: { bg: '#6366f1', text: '#ffffff', glow: 0x818cf8 },
  Normal: { bg: '#94a3b8', text: '#0f172a', glow: 0xe2e8f0 },
};

const EFFECTIVENESS = {
  Fire: { Grass: 1.5, Water: 0.67, Rock: 0.67, Fire: 0.67 },
  Grass: { Water: 1.5, Rock: 1.5, Fire: 0.67, Flying: 0.67, Grass: 0.67 },
  Water: { Fire: 1.5, Rock: 1.5, Grass: 0.67, Water: 0.67 },
  Electric: { Water: 1.5, Flying: 1.5, Grass: 0.67, Electric: 0.67, Rock: 0.67 },
  Rock: { Fire: 1.5, Flying: 1.5, Grass: 0.67 },
  Flying: { Grass: 1.5, Rock: 0.67, Electric: 0.67 },
  Normal: { Rock: 0.67 },
};

export function getTypeEffectiveness(moveType, defenderType) {
  return EFFECTIVENESS[moveType]?.[defenderType] ?? 1.0;
}
