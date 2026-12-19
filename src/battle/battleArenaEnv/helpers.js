import * as THREE from 'three';

const GROUND_RADIUS = 28;
const VIRT_TEX_SIZE = 1024;
const TEX_SIZE = 512;
const PX_PER_METER = VIRT_TEX_SIZE / (GROUND_RADIUS * 2); // ~18.29 px/m in virtual draw space

function seededRand(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeMat({ roughness: _r, metalness: _m, ...rest } = {}) {
  return new THREE.MeshLambertMaterial(rest);
}

function makeFlatMat({ roughness: _r, metalness: _m, ...rest } = {}) {
  return new THREE.MeshLambertMaterial({
    flatShading: true,
    ...rest,
  });
}

function createContactShadowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.48);
  grad.addColorStop(0.0, 'rgba(10, 14, 24, 0.52)');
  grad.addColorStop(0.5, 'rgba(10, 14, 24, 0.28)');
  grad.addColorStop(0.85, 'rgba(10, 14, 24, 0.06)');
  grad.addColorStop(1.0, 'rgba(10, 14, 24, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawJoeballEmblem(
  ctx,
  cx,
  cy,
  r,
  lineCol = 'rgba(255,255,255,0.45)',
  alpha = 0.28,
  crestCol = 'rgba(20,24,34,0.72)'
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = Math.max(3, r * 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx - r * 0.28, cy);
  ctx.moveTo(cx + r * 0.28, cy);
  ctx.lineTo(cx + r, cy);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = lineCol;
  ctx.fill();

  // Crisp stylized "J" crest centered inside the Joeball button
  const jr = r * 0.115;
  ctx.strokeStyle = crestCol;
  ctx.lineWidth = Math.max(2, r * 0.042);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  // Subtle top serif bar
  ctx.moveTo(cx - jr * 0.18, cy - jr * 0.88);
  ctx.lineTo(cx + jr * 0.62, cy - jr * 0.88);
  // Stem & curved hook
  ctx.moveTo(cx + jr * 0.26, cy - jr * 0.88);
  ctx.lineTo(cx + jr * 0.26, cy + jr * 0.34);
  ctx.arc(cx - jr * 0.14, cy + jr * 0.34, jr * 0.4, 0, Math.PI * 0.92, false);
  ctx.stroke();
  ctx.restore();
}

function createStadiumBannerTexture(
  text,
  bgHex = '#102a4e',
  trimHex = '#d9a834',
  textHex = '#fef3c7',
  accentHex = '#b91c1c'
) {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Subtle fabric base gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bgHex);
  grad.addColorStop(0.5, accentHex);
  grad.addColorStop(1, bgHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Diagonal pennant stripes at ends
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(0, 0, 26, h);
  ctx.fillRect(w - 26, 0, 26, h);

  // Double gold trim border
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Corner mini Joeball crests
  drawJoeballEmblem(ctx, 42, h * 0.5, 16, trimHex, 0.9, bgHex);
  drawJoeballEmblem(ctx, w - 42, h * 0.5, 16, trimHex, 0.9, bgHex);

  // Crisp banner lettering
  ctx.fillStyle = textHex;
  ctx.strokeStyle = 'rgba(12, 16, 28, 0.72)';
  ctx.lineWidth = 5;
  // Shrink to fit between the corner crests so longer names never overlap the emblems.
  const maxTextW = w - 132;
  let fontPx = 34;
  ctx.font = `bold ${fontPx}px Georgia, "Times New Roman", serif`;
  while (fontPx > 18 && ctx.measureText(text).width > maxTextW) {
    fontPx -= 1;
    ctx.font = `bold ${fontPx}px Georgia, "Times New Roman", serif`;
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(text, w * 0.5, h * 0.5 + 1);
  ctx.fillText(text, w * 0.5, h * 0.5 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildGroundCanvasTexture(biome) {
  const key = String(biome || 'meadow').toLowerCase();
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.scale(TEX_SIZE / VIRT_TEX_SIZE, TEX_SIZE / VIRT_TEX_SIZE);
  const cx = VIRT_TEX_SIZE * 0.5;
  const cy = VIRT_TEX_SIZE * 0.5;
  const rand = seededRand(key.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7919));

  if (key === 'meadow' || key === 'forest') {
    const isForest = key === 'forest';
    const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, VIRT_TEX_SIZE * 0.52);
    baseGrad.addColorStop(0, isForest ? '#72aa63' : '#9ed47f');
    baseGrad.addColorStop(0.32, isForest ? '#588c4f' : '#85c46a');
    baseGrad.addColorStop(1, isForest ? '#3a6638' : '#65a651');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    // Sunlit sandy clearing / dirt battle ring in center
    const clearGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 135);
    clearGrad.addColorStop(0, isForest ? 'rgba(138, 128, 92, 0.34)' : 'rgba(218, 198, 136, 0.42)');
    clearGrad.addColorStop(0.65, isForest ? 'rgba(110, 125, 78, 0.18)' : 'rgba(196, 186, 120, 0.18)');
    clearGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = clearGrad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    // Grass blade speckles
    for (let i = 0; i < 450; i++) {
      const x = rand() * VIRT_TEX_SIZE;
      const y = rand() * VIRT_TEX_SIZE;
      const shade = rand();
      ctx.fillStyle =
        shade < 0.45
          ? isForest
            ? 'rgba(42, 82, 42, 0.32)'
            : 'rgba(72, 138, 56, 0.28)'
          : isForest
          ? 'rgba(148, 196, 102, 0.24)'
          : 'rgba(190, 232, 128, 0.26)';
      ctx.fillRect(x, y, 2 + rand() * 3, 4 + rand() * 5);
    }

    // Subtle stepping pebbles near battle pads
    for (let i = 0; i < 95; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = 25 + rand() * 145;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(182, 168, 132, 0.35)' : 'rgba(130, 122, 98, 0.3)';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, 1.5 + rand() * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (key === 'lab') {
    ctx.fillStyle = '#c8d2de';
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    // Neat laboratory floor tiles
    const tile = Math.round(1.1 * PX_PER_METER);
    for (let y = 0; y < VIRT_TEX_SIZE; y += tile) {
      for (let x = 0; x < VIRT_TEX_SIZE; x += tile) {
        const checker = ((x / tile + y / tile) | 0) % 2 === 0;
        ctx.fillStyle = checker ? '#cdd6e2' : '#c0cbd9';
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.36)';
    ctx.lineWidth = 2;
    for (let p = 0; p < VIRT_TEX_SIZE; p += tile) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, VIRT_TEX_SIZE);
      ctx.moveTo(0, p);
      ctx.lineTo(VIRT_TEX_SIZE, p);
      ctx.stroke();
    }

    // Center court carpet / inlay mat aligned with CylinderGeometry top-cap UV diagonal (+45 deg)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(30, 64, 120, 0.14)';
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
    ctx.lineWidth = 5;
    ctx.fillRect(-95, -62, 190, 124);
    ctx.strokeRect(-95, -62, 190, 124);
    ctx.restore();
    drawJoeballEmblem(ctx, cx, cy, 44, 'rgba(30, 41, 59, 0.48)', 0.45, 'rgba(241, 245, 249, 0.88)');
  } else if (key === 'gym') {
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, VIRT_TEX_SIZE * 0.52);
    grad.addColorStop(0, '#9fb0c4');
    grad.addColorStop(0.45, '#8697ac');
    grad.addColorStop(1, '#58677a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    // Subtle stadium floor grid
    const tile = Math.round(1.5 * PX_PER_METER);
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.25)';
    ctx.lineWidth = 1.5;
    for (let p = 0; p < VIRT_TEX_SIZE; p += tile) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, VIRT_TEX_SIZE);
      ctx.moveTo(0, p);
      ctx.lineTo(VIRT_TEX_SIZE, p);
      ctx.stroke();
    }

    // Regulation battle court oriented with CylinderGeometry top-cap UV diagonal (+45 deg)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
    ctx.fillRect(-115, -68, 115, 136);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.12)';
    ctx.fillRect(0, -68, 115, 136);
    ctx.strokeStyle = 'rgba(235, 240, 248, 0.72)';
    ctx.lineWidth = 5;
    ctx.strokeRect(-115, -68, 230, 136);
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(0, 68);
    ctx.stroke();
    ctx.restore();
    drawJoeballEmblem(ctx, cx, cy, 48, 'rgba(235, 240, 248, 0.72)', 0.58, 'rgba(24, 34, 52, 0.85)');
  } else if (key === 'cave' || key === 'rock') {
    const isCave = key === 'cave';
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, VIRT_TEX_SIZE * 0.52);
    grad.addColorStop(0, isCave ? '#706a65' : '#b89f82');
    grad.addColorStop(0.5, isCave ? '#57524e' : '#9c8366');
    grad.addColorStop(1, isCave ? '#383431' : '#735e47');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    // Cracked stone striations & gravel
    ctx.strokeStyle = isCave ? 'rgba(28, 25, 23, 0.42)' : 'rgba(92, 68, 44, 0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 65; i++) {
      let x = rand() * VIRT_TEX_SIZE;
      let y = rand() * VIRT_TEX_SIZE;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let seg = 0; seg < 4; seg++) {
        x += (rand() - 0.5) * 65;
        y += (rand() - 0.5) * 65;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(20,16,12,0.18)';
      ctx.fillRect(rand() * VIRT_TEX_SIZE, rand() * VIRT_TEX_SIZE, 2 + rand() * 3, 2 + rand() * 3);
    }
  } else if (key === 'ember') {
    const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, VIRT_TEX_SIZE * 0.52);
    grad.addColorStop(0, '#5c4138');
    grad.addColorStop(0.32, '#422c26');
    grad.addColorStop(1, '#221512');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    // Outer magma veins outside central fighting zone
    for (let i = 0; i < 36; i++) {
      const ang = (i / 36) * Math.PI * 2 + rand() * 0.14;
      let r = 125 + rand() * 40;
      ctx.strokeStyle = rand() > 0.35 ? 'rgba(234, 88, 12, 0.68)' : 'rgba(245, 158, 11, 0.55)';
      ctx.lineWidth = 2.5 + rand() * 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
      for (let s = 0; s < 5; s++) {
        r += 42 + rand() * 35;
        const a2 = ang + (rand() - 0.5) * 0.25;
        ctx.lineTo(cx + Math.cos(a2) * r, cy + Math.sin(a2) * r);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 220; i++) {
      ctx.fillStyle = 'rgba(255, 220, 180, 0.06)';
      ctx.fillRect(rand() * VIRT_TEX_SIZE, rand() * VIRT_TEX_SIZE, 2 + rand() * 3, 2 + rand() * 3);
    }
  } else if (key === 'water') {
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, VIRT_TEX_SIZE * 0.52);
    grad.addColorStop(0, '#38a3dc');
    grad.addColorStop(0.45, '#1d82c4');
    grad.addColorStop(1, '#0b518a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.22)';
    ctx.lineWidth = 2;
    for (let r = 55; r < 480; r += 34) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 90; i++) {
      const rx = rand() * VIRT_TEX_SIZE;
      const ry = rand() * VIRT_TEX_SIZE;
      ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
      ctx.fillRect(rx, ry, 14 + rand() * 24, 2);
    }
  } else if (key === 'frost') {
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, VIRT_TEX_SIZE * 0.52);
    grad.addColorStop(0, '#cde0f2');
    grad.addColorStop(0.48, '#a9cae8');
    grad.addColorStop(1, '#79a4cf');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const x = rand() * VIRT_TEX_SIZE;
      const y = rand() * VIRT_TEX_SIZE;
      const l = 18 + rand() * 44;
      const a = rand() * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      ctx.stroke();
    }
  } else if (key === 'summit') {
    const grad = ctx.createRadialGradient(cx, cy, 30, cx, cy, VIRT_TEX_SIZE * 0.52);
    grad.addColorStop(0, '#cfc6e6');
    grad.addColorStop(0.4, '#b3a3d4');
    grad.addColorStop(1, '#685094');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);

    // Ornate Champion Hall rings + royal runner aligned with CylinderGeometry top-cap UV diagonal (+45 deg)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(153, 27, 27, 0.36)';
    ctx.fillRect(-160, -34, 320, 68);
    ctx.strokeStyle = 'rgba(217, 179, 72, 0.72)';
    ctx.lineWidth = 4;
    ctx.strokeRect(-160, -34, 320, 68);
    ctx.restore();

    ctx.strokeStyle = 'rgba(217, 179, 72, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 138, 0, Math.PI * 2);
    ctx.stroke();
    drawJoeballEmblem(ctx, cx, cy, 46, 'rgba(217, 179, 72, 0.78)', 0.65, 'rgba(54, 24, 86, 0.9)');
  } else {
    ctx.fillStyle = '#a7d996';
    ctx.fillRect(0, 0, VIRT_TEX_SIZE, VIRT_TEX_SIZE);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Check if an (x, z) point lies too close to the combat center, either battle pad,
 * trainer position, or inside the camera-to-fighters sightline cone.
 */
function isClearSightline(x, z, origin) {
  const lx = x - origin.x;
  const lz = z - origin.z;
  const r2 = lx * lx + lz * lz;
  if (r2 < 7.2 * 7.2) return false;
  // Keep SW camera wedge clear (cam at -2.45, +6.65 looking NE)
  if (lx < 1.8 && lz > 2.2 && r2 < 15.5 * 15.5) return false;
  return true;
}

export { GROUND_RADIUS, VIRT_TEX_SIZE, TEX_SIZE, PX_PER_METER, seededRand, makeMat, makeFlatMat, createContactShadowTexture, drawJoeballEmblem, createStadiumBannerTexture, buildGroundCanvasTexture, isClearSightline };
