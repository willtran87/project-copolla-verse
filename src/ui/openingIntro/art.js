/**
 * OpeningIntro: procedural art for the title screen (meadow sky texture, pixel star / shooting star / Game Boy badge SVGs).
 */
import * as THREE from 'three';

let _meadowSkyTexture = null;

export function createMeadowSkyTexture() {
  if (_meadowSkyTexture) return _meadowSkyTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#4ea3f5');
  grad.addColorStop(0.42, '#9cd6ff');
  grad.addColorStop(0.68, '#dff4ff');
  grad.addColorStop(1.0, '#f4fbff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Soft retro cloud bands along the sky
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (const [cx, cy, rx, ry] of [
    [42, 48, 28, 8],
    [118, 42, 34, 9],
    [205, 52, 30, 8],
    [82, 62, 22, 6],
    [168, 60, 26, 7],
  ]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _meadowSkyTexture = tex;
  return tex;
}

export function buildPixelStarSvg(fill = '#181818', accent = '#facc15') {
  return `
    <svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">
      <rect x="7" y="1" width="2" height="14" fill="${fill}"/>
      <rect x="1" y="7" width="14" height="2" fill="${fill}"/>
      <rect x="5" y="5" width="6" height="6" fill="${accent}"/>
      <rect x="7" y="3" width="2" height="10" fill="${accent}"/>
      <rect x="3" y="7" width="10" height="2" fill="${accent}"/>
    </svg>
  `;
}

export function buildShootingStarSvg() {
  return `
    <svg viewBox="0 0 48 48" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Diagonal trail upper-right to lower-left -->
      <rect x="38" y="4" width="4" height="4" fill="#d4d4c8"/>
      <rect x="34" y="8" width="4" height="4" fill="#a1a1aa"/>
      <rect x="30" y="12" width="4" height="4" fill="#71717a"/>
      <rect x="26" y="16" width="4" height="4" fill="#52525b"/>
      <rect x="22" y="20" width="4" height="4" fill="#181818"/>
      <rect x="32" y="6" width="3" height="3" fill="#eab308"/>
      <rect x="25" y="13" width="3" height="3" fill="#facc15"/>
      <!-- Star head -->
      <rect x="14" y="20" width="4" height="16" fill="#181818"/>
      <rect x="8" y="26" width="16" height="4" fill="#181818"/>
      <rect x="12" y="24" width="8" height="8" fill="#facc15"/>
      <rect x="14" y="22" width="4" height="12" fill="#facc15"/>
      <rect x="10" y="26" width="12" height="4" fill="#facc15"/>
    </svg>
  `;
}

export function buildGameBoyBadgeSvg() {
  return `
    <svg class="pkred-gb-badge" viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true">
      <!-- Outer dark ink pixel Game Boy shell -->
      <rect x="5" y="2" width="14" height="20" fill="#181818"/>
      <rect x="6" y="3" width="12" height="18" fill="#e4e4d4"/>
      <!-- Screen bezel -->
      <rect x="7" y="4" width="10" height="8" fill="#181818"/>
      <rect x="8" y="5" width="8" height="6" fill="#9bbc0f"/>
      <!-- Tiny pixel star inside Game Boy screen -->
      <rect x="11" y="6" width="2" height="4" fill="#0f380f"/>
      <rect x="10" y="7" width="4" height="2" fill="#0f380f"/>
      <!-- D-pad -->
      <rect x="8" y="14" width="2" height="4" fill="#181818"/>
      <rect x="7" y="15" width="4" height="2" fill="#181818"/>
      <!-- A/B buttons -->
      <rect x="14" y="15" width="2" height="2" fill="#cc2929"/>
      <rect x="16" y="13" width="2" height="2" fill="#cc2929"/>
      <!-- Start/Select -->
      <rect x="10" y="19" width="2" height="1" fill="#52525b"/>
      <rect x="13" y="19" width="2" height="1" fill="#52525b"/>
    </svg>
  `;
}
