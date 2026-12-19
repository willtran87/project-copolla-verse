export const TEXT_SPEED_CONFIG = {
  slow: { charMs: 83, holdMult: 1.35, hpMult: 1.25, animMult: 1.15 },
  mid: { charMs: 50, holdMult: 1.0, hpMult: 1.0, animMult: 1.0 },
  fast: { charMs: 17, holdMult: 0.65, hpMult: 0.65, animMult: 0.85 },
};

export function getTextSpeedConfig(speed = 'mid') {
  return TEXT_SPEED_CONFIG[speed] || TEXT_SPEED_CONFIG.mid;
}

export function calcTypewriterMs(text, speed = 'mid') {
  const cfg = getTextSpeedConfig(speed);
  return Math.min(3200, String(text || '').length * cfg.charMs);
}

export function calcHpDrainMs(hpDelta, maxHp, speed = 'mid') {
  const delta = Math.abs(Number(hpDelta) || 0);
  const max = Number(maxHp) || 0;
  if (delta <= 0 || max <= 0) return 0;
  const cfg = getTextSpeedConfig(speed);
  return Math.round((360 + Math.min(1, delta / Math.max(1, max)) * 980) * cfg.hpMult);
}
