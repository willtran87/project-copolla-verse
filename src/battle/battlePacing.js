export const TEXT_SPEED_CONFIG = {
  slow: { charMs: 46, holdMult: 1.4, hpMult: 1.25, animMult: 1.15 },
  mid: { charMs: 26, holdMult: 1.0, hpMult: 1.0, animMult: 1.0 },
  fast: { charMs: 10, holdMult: 0.55, hpMult: 0.6, animMult: 0.8 },
};

export function getTextSpeedConfig(speed = 'mid') {
  return TEXT_SPEED_CONFIG[speed] || TEXT_SPEED_CONFIG.mid;
}

export function calcTypewriterMs(text, speed = 'mid') {
  const cfg = getTextSpeedConfig(speed);
  return Math.min(2200, String(text || '').length * cfg.charMs);
}

export function calcHpDrainMs(hpDelta, maxHp, speed = 'mid') {
  const delta = Math.abs(Number(hpDelta) || 0);
  const max = Number(maxHp) || 0;
  if (delta <= 0 || max <= 0) return 0;
  const cfg = getTextSpeedConfig(speed);
  return Math.round((360 + Math.min(1, delta / Math.max(1, max)) * 980) * cfg.hpMult);
}
