import * as THREE from 'three';
import { mergeStaticGroupMeshes } from '../engine/mergeStaticMeshes.js';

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

export class BattleArenaEnvironment {
  constructor(group, origin, playerPos, wildPos) {
    this.group = group;
    this.origin = origin.clone();
    this.playerPos = playerPos.clone();
    this.wildPos = wildPos.clone();

    this.root = new THREE.Group();
    this.root.name = 'BattleArenaEnvironment';
    this.group.add(this.root);

    this._groundTexCache = new Map();
    this._bannerTexCache = new Map();
    this._bannerMatCache = new Map();
    this._geoCache = new Map();
    this._geometries = [];
    this._materials = [];
    this._textures = [];

    this.contactShadows = [];
    this.biomeGroups = new Map();
    this.activeBiome = 'meadow';

    // Animated prop references
    this._clouds = [];
    this._swayItems = [];
    this._pulseEmissives = [];
    this._brazierFlames = [];
    this._waterRings = [];

    this._buildContactShadows();
    this._buildAllBiomes();
    this.setBiome('meadow');
  }

  _trackGeo(geo) {
    this._geometries.push(geo);
    return geo;
  }

  _getGeo(key, factory) {
    let geo = this._geoCache.get(key);
    if (!geo) {
      geo = this._trackGeo(factory());
      this._geoCache.set(key, geo);
    }
    return geo;
  }

  _trackMat(mat) {
    this._materials.push(mat);
    return mat;
  }

  _trackTex(tex) {
    this._textures.push(tex);
    return tex;
  }

  getGroundTexture(biome) {
    const key = String(biome || 'meadow').toLowerCase();
    const mapped = this._normalizeBiomeKey(key);
    if (!this._groundTexCache.has(mapped)) {
      const tex = this._trackTex(buildGroundCanvasTexture(mapped));
      this._groundTexCache.set(mapped, tex);
    }
    return this._groundTexCache.get(mapped);
  }

  _normalizeBiomeKey(biome) {
    const k = String(biome || 'meadow').toLowerCase();
    if (
      k === 'meadow' ||
      k === 'forest' ||
      k === 'lab' ||
      k === 'gym' ||
      k === 'cave' ||
      k === 'rock' ||
      k === 'ember' ||
      k === 'water' ||
      k === 'frost' ||
      k === 'summit'
    ) {
      return k;
    }
    return 'meadow';
  }

  _buildContactShadows() {
    const shadowTex = this._trackTex(createContactShadowTexture());
    const shadowGeo = this._trackGeo(new THREE.PlaneGeometry(2.1, 1.55));
    shadowGeo.rotateX(-Math.PI / 2);

    for (const pos of [this.playerPos, this.wildPos]) {
      const mat = this._trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      );
      const disc = new THREE.Mesh(shadowGeo, mat);
      disc.position.set(pos.x, this.origin.y + 0.038, pos.z);
      disc.rotation.y = -Math.PI / 4;
      this.contactShadows.push(disc);
      this.root.add(disc);
    }
  }

  _newBiomeGroup(name) {
    const g = new THREE.Group();
    g.name = `ArenaBiome_${name}`;
    g.visible = false;
    this.biomeGroups.set(name, g);
    this.root.add(g);
    return g;
  }

  _addTree(parent, x, z, scale = 1, kind = 'pine', snow = false) {
    const ox = this.origin.x + x;
    const oz = this.origin.z + z;
    const oy = this.origin.y;
    const group = new THREE.Group();
    group.position.set(ox, oy, oz);
    group.scale.setScalar(scale);

    const trunkGeo = this._getGeo('tree_trunk', () => new THREE.CylinderGeometry(0.22, 0.32, 1.5, 7));
    const trunkMat = this._trackMat(makeFlatMat({ color: 0x6b4423 }));
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.75;
    group.add(trunk);

    if (kind === 'pine') {
      const leafColor = snow ? 0x2d5e4e : 0x2e7d32;
      const leafColorTop = snow ? 0x9fb8c7 : 0x4caf50;
      for (let i = 0; i < 3; i++) {
        const coneGeo = this._getGeo(
          `tree_pine_cone_${i}`,
          () => new THREE.ConeGeometry(1.25 - i * 0.28, 1.45 - i * 0.15, 7)
        );
        const coneMat = this._trackMat(makeFlatMat({ color: i === 2 && snow ? leafColorTop : leafColor }));
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.y = 1.65 + i * 0.88;
        group.add(cone);
      }
    } else {
      const crownGeo = this._getGeo('tree_oak_crown', () => new THREE.DodecahedronGeometry(1.15, 0));
      const crownMat = this._trackMat(makeFlatMat({ color: snow ? 0x8fb5a8 : 0x3b8c3f }));
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 2.25;
      crown.scale.set(1.15, 0.92, 1.15);
      group.add(crown);
    }

    parent.add(group);
    return group;
  }

  _addClouds(parent, color = 0xdbe6f0, count = 6, height = 8.2) {
    const cloudMat = this._trackMat(makeFlatMat({ color, roughness: 0.95 }));
    const puffGeo = this._getGeo('cloud_puff', () => new THREE.DodecahedronGeometry(0.95, 0));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.3;
      const radius = 16 + (i % 3) * 3.5;
      const cloud = new THREE.Group();
      for (const [px, py, pz, s] of [
        [-0.75, 0, 0.1, 0.72],
        [0, 0.28, 0, 1.0],
        [0.82, 0.04, -0.1, 0.78],
        [0.2, -0.05, 0.55, 0.62],
      ]) {
        const m = new THREE.Mesh(puffGeo, cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(s * 1.2, s * 0.72, s);
        cloud.add(m);
      }
      cloud.position.set(
        this.origin.x + Math.cos(angle) * radius,
        this.origin.y + height + (i % 2) * 1.4,
        this.origin.z + Math.sin(angle) * radius
      );
      cloud.rotation.y = -angle;
      parent.add(cloud);
      this._clouds.push({
        group: cloud,
        biomeParent: parent,
        angle,
        radius,
        y: this.origin.y + height + (i % 2) * 1.4,
        speed: 0.018 + (i % 3) * 0.006,
      });
    }
  }

  _addBoulder(parent, x, z, sx = 1.0, sy = 0.8, sz = 1.0, color = 0x7c746b) {
    const geo = this._getGeo('boulder', () => new THREE.DodecahedronGeometry(0.85, 0));
    const mat = this._trackMat(makeFlatMat({ color, roughness: 0.92 }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(this.origin.x + x, this.origin.y + sy * 0.35, this.origin.z + z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(x * 0.3, z * 0.5, 0);
    parent.add(mesh);
    return mesh;
  }

  _addGrassTuft(parent, x, z, color = 0x4ca64a, scale = 1) {
    const bladeGeo = this._getGeo('grass_blade', () => new THREE.ConeGeometry(0.11, 0.55, 4));
    const mat = this._trackMat(makeFlatMat({ color }));
    const g = new THREE.Group();
    g.position.set(this.origin.x + x, this.origin.y, this.origin.z + z);
    g.scale.setScalar(scale);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(bladeGeo, mat);
      const a = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.14, 0.25, Math.sin(a) * 0.14);
      m.rotation.set((Math.random() - 0.5) * 0.35, a, (Math.random() - 0.5) * 0.35);
      g.add(m);
    }
    parent.add(g);
    this._swayItems.push({ obj: g, parent, baseRotZ: 0, phase: x * 0.7 + z * 0.4, amp: 0.06, speed: 2.1 });
  }

  _addBanner(parent, x, y, z, rotY, colorHex = 0xb91c1c, trimHex = 0xd9a834) {
    const g = new THREE.Group();
    g.position.set(this.origin.x + x, this.origin.y + y, this.origin.z + z);
    g.rotation.y = rotY;

    const rodGeo = this._getGeo('banner_rod', () => {
      const geo = new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8);
      geo.rotateZ(Math.PI / 2);
      return geo;
    });
    const rodMat = this._trackMat(makeMat({ color: trimHex, metalness: 0.5, roughness: 0.35 }));
    const rod = new THREE.Mesh(rodGeo, rodMat);
    g.add(rod);

    const clothGeo = this._getGeo('banner_cloth', () => {
      const geo = new THREE.BoxGeometry(0.88, 2.2, 0.05);
      geo.translate(0, -1.12, 0);
      return geo;
    });
    const clothMat = this._trackMat(makeMat({ color: colorHex, roughness: 0.78 }));
    const cloth = new THREE.Mesh(clothGeo, clothMat);
    g.add(cloth);

    const emblemGeo = this._getGeo('banner_emblem', () => {
      const geo = new THREE.CylinderGeometry(0.22, 0.22, 0.07, 16);
      geo.rotateX(Math.PI / 2);
      geo.translate(0, -0.95, 0);
      return geo;
    });
    const emblem = new THREE.Mesh(emblemGeo, rodMat);
    g.add(emblem);

    parent.add(g);
    this._swayItems.push({
      obj: cloth,
      parent,
      baseRotX: 0,
      phase: x * 0.5 + z * 0.3,
      amp: 0.045,
      speed: 1.7,
      axis: 'x',
    });
  }

  _addStadiumBanner(
    parent,
    x,
    y,
    z,
    rotY,
    text,
    width = 4.6,
    height = 1.15,
    { bgHex = '#102a4e', trimHex = '#d9a834', textHex = '#fef3c7', accentHex = '#1e3a5f', frameHex = 0x9c7b2c } = {}
  ) {
    const texKey = `${text}|${bgHex}|${trimHex}|${textHex}|${accentHex}`;
    let tex = this._bannerTexCache.get(texKey);
    if (!tex) {
      tex = this._trackTex(createStadiumBannerTexture(text, bgHex, trimHex, textHex, accentHex));
      this._bannerTexCache.set(texKey, tex);
    }
    let faceMat = this._bannerMatCache.get(texKey);
    if (!faceMat) {
      faceMat = this._trackMat(makeMat({ map: tex, roughness: 0.72 }));
      this._bannerMatCache.set(texKey, faceMat);
    }
    const frameKey = `banner_frame_${frameHex}`;
    let frameMat = this._bannerMatCache.get(frameKey);
    if (!frameMat) {
      frameMat = this._trackMat(makeMat({ color: frameHex, roughness: 0.42 }));
      this._bannerMatCache.set(frameKey, frameMat);
    }

    const g = new THREE.Group();
    g.position.set(this.origin.x + x, this.origin.y + y, this.origin.z + z);
    g.rotation.y = rotY;

    const boardGeo = this._getGeo(`st_banner_board_${width}_${height}`, () => new THREE.PlaneGeometry(width, height));
    const backingGeo = this._getGeo(
      `st_banner_back_${width}_${height}`,
      () => new THREE.BoxGeometry(width + 0.18, height + 0.16, 0.08)
    );

    const backing = new THREE.Mesh(backingGeo, frameMat);
    backing.position.z = -0.05;
    const face = new THREE.Mesh(boardGeo, faceMat);
    g.add(backing, face);
    parent.add(g);
    return g;
  }

  _buildAllBiomes() {
    this._buildMeadowBiome();
    this._buildForestBiome();
    this._buildLabBiome();
    this._buildGymBiome();
    this._buildCaveBiome();
    this._buildRockBiome();
    this._buildEmberBiome();
    this._buildWaterBiome();
    this._buildFrostBiome();
    this._buildSummitBiome();
    this._freezeStaticArenaMeshes();
  }

  _freezeStaticArenaMeshes() {
    const dynamicOrAncestor = new Set();
    const markWithAncestors = (obj) => {
      let cur = obj;
      while (cur) {
        if (dynamicOrAncestor.has(cur)) break;
        dynamicOrAncestor.add(cur);
        if (cur === this.root) break;
        cur = cur.parent;
      }
    };
    const markSubtreeAndAncestors = (obj) => {
      if (!obj) return;
      markWithAncestors(obj);
      obj.traverse((child) => {
        dynamicOrAncestor.add(child);
      });
    };

    dynamicOrAncestor.add(this.root);
    for (const g of this.biomeGroups.values()) {
      dynamicOrAncestor.add(g);
    }

    for (const c of this._clouds) {
      markSubtreeAndAncestors(c.group);
    }
    for (const item of this._swayItems) {
      markSubtreeAndAncestors(item.obj);
    }
    for (const f of this._brazierFlames) {
      markSubtreeAndAncestors(f.mesh);
    }
    for (const wr of this._waterRings) {
      markSubtreeAndAncestors(wr.ring);
    }

    for (const disc of this.contactShadows) {
      markSubtreeAndAncestors(disc);
      disc.updateMatrix();
      disc.matrixAutoUpdate = false;
    }

    for (const g of this.biomeGroups.values()) {
      mergeStaticGroupMeshes(g, { exclude: dynamicOrAncestor });
      g.traverse((obj) => {
        if (dynamicOrAncestor.has(obj)) return;
        obj.updateMatrix();
        obj.matrixAutoUpdate = false;
      });
    }
  }

  _buildMeadowBiome() {
    const g = this._newBiomeGroup('meadow');

    // Distant rolling horizon hills
    const hillMat = this._trackMat(makeFlatMat({ color: 0x5d9c52, roughness: 0.92 }));
    const hillMatFar = this._trackMat(makeFlatMat({ color: 0x4c8a4a, roughness: 0.95 }));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 19.5 + (i % 2) * 3.5;
      const hillGeo = this._getGeo(
        `meadow_hill_${i % 3}`,
        () => new THREE.SphereGeometry(5.2 + (i % 3) * 1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)
      );
      const hill = new THREE.Mesh(hillGeo, i % 2 === 0 ? hillMat : hillMatFar);
      hill.position.set(this.origin.x + Math.cos(a) * r, this.origin.y - 0.1, this.origin.z + Math.sin(a) * r);
      hill.scale.set(1.3, 0.48 + (i % 3) * 0.12, 1.0);
      hill.rotation.y = -a;
      g.add(hill);
    }

    // Classic wooden Route fences framing the back & flanks
    const postGeo = this._trackGeo(new THREE.BoxGeometry(0.18, 0.85, 0.18));
    const railGeo = this._trackGeo(new THREE.BoxGeometry(1.9, 0.11, 0.09));
    const woodMat = this._trackMat(makeFlatMat({ color: 0x8d5b32 }));
    const fenceAngles = [-2.55, -2.18, -1.8, -1.42, -0.58, -0.2, 0.18, 0.56];
    for (const ang of fenceAngles) {
      const r = 9.2;
      const fx = this.origin.x + Math.cos(ang) * r;
      const fz = this.origin.z + Math.sin(ang) * r;
      const fg = new THREE.Group();
      fg.position.set(fx, this.origin.y, fz);
      fg.rotation.y = -ang + Math.PI / 2;
      for (const px of [-0.85, 0.85]) {
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(px, 0.42, 0);
        fg.add(post);
      }
      for (const ry of [0.3, 0.62]) {
        const rail = new THREE.Mesh(railGeo, woodMat);
        rail.position.set(0, ry, 0);
        fg.add(rail);
      }
      g.add(fg);
    }

    // Route wooden signpost behind opponent flank
    const signGroup = new THREE.Group();
    signGroup.position.set(this.origin.x - 4.8, this.origin.y, this.origin.z - 6.8);
    signGroup.rotation.y = 0.42;
    const signPost = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(0.16, 1.15, 0.16)), woodMat);
    signPost.position.y = 0.57;
    const signBoard = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(1.15, 0.68, 0.12)),
      this._trackMat(makeFlatMat({ color: 0xb67b45 }))
    );
    signBoard.position.y = 1.05;
    signGroup.add(signPost, signBoard);
    g.add(signGroup);

    // Perimeter trees (all outside clear radius & SW sightline)
    const treeCoords = [
      [-8.5, -6.2, 1.15, 'oak'],
      [-5.2, -9.4, 1.35, 'pine'],
      [-1.0, -10.8, 1.2, 'oak'],
      [3.8, -9.8, 1.3, 'pine'],
      [7.8, -7.2, 1.15, 'oak'],
      [10.2, -2.5, 1.25, 'pine'],
      [9.8, 2.8, 1.1, 'oak'],
      [-10.4, -1.8, 1.22, 'pine'],
      [-9.5, 3.2, 1.05, 'oak'],
      [6.4, 7.6, 1.25, 'pine'],
    ];
    for (const [x, z, sc, kind] of treeCoords) {
      this._addTree(g, x, z, sc, kind);
    }

    // Wildflower clusters & swaying tall grass
    const flowerColors = [0xe8b923, 0xe57373, 0x90caf9, 0xd9a7ec];
    const petalGeo = this._trackGeo(new THREE.DodecahedronGeometry(0.12, 0));
    const rand = seededRand(101);
    for (let i = 0; i < 36; i++) {
      const a = rand() * Math.PI * 2;
      const r = 7.4 + rand() * 5.2;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      this._addGrassTuft(g, px - this.origin.x, pz - this.origin.z, i % 2 === 0 ? 0x4ca64a : 0x62b850, 0.9 + rand() * 0.45);
      if (i % 3 === 0) {
        const fMat = this._trackMat(makeFlatMat({ color: flowerColors[i % flowerColors.length] }));
        const fl = new THREE.Mesh(petalGeo, fMat);
        fl.position.set(px + 0.16, this.origin.y + 0.24, pz - 0.1);
        g.add(fl);
      }
    }

    this._addBoulder(g, -6.8, -7.2, 1.1, 0.72, 0.9, 0x7b7872);
    this._addBoulder(g, 8.2, 1.4, 0.9, 0.6, 0.85, 0x73706a);
    this._addClouds(g, 0xdbe6f0, 7, 8.4);
  }

  _buildForestBiome() {
    const g = this._newBiomeGroup('forest');

    // Dense Viridian Forest canopy ring
    const rand = seededRand(202);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const r = 8.4 + (i % 3) * 2.1;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      this._addTree(g, px - this.origin.x, pz - this.origin.z, 1.2 + rand() * 0.55, i % 2 === 0 ? 'pine' : 'oak');
    }

    // Mossy fallen log & boulders
    const logMat = this._trackMat(makeFlatMat({ color: 0x563922 }));
    const mossMat = this._trackMat(makeFlatMat({ color: 0x457d3b }));
    const logGeo = this._trackGeo(new THREE.CylinderGeometry(0.38, 0.42, 3.2, 8));
    logGeo.rotateZ(Math.PI / 2);
    const log = new THREE.Mesh(logGeo, logMat);
    log.position.set(this.origin.x - 4.5, this.origin.y + 0.35, this.origin.z - 7.8);
    log.rotation.y = 0.45;
    g.add(log);

    const patchGeo = this._trackGeo(new THREE.BoxGeometry(1.4, 0.2, 0.55));
    const moss = new THREE.Mesh(patchGeo, mossMat);
    moss.position.set(this.origin.x - 4.5, this.origin.y + 0.68, this.origin.z - 7.8);
    moss.rotation.y = 0.45;
    g.add(moss);

    // Forest grass tufts & mushrooms
    const capGeo = this._trackGeo(new THREE.ConeGeometry(0.22, 0.16, 7));
    const capMat = this._trackMat(makeFlatMat({ color: 0xd14d42 }));
    for (let i = 0; i < 34; i++) {
      const a = rand() * Math.PI * 2;
      const r = 7.4 + rand() * 4.5;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      this._addGrassTuft(g, px - this.origin.x, pz - this.origin.z, 0x3b7f3e, 1.0 + rand() * 0.5);
      if (i % 6 === 0) {
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(px + 0.2, this.origin.y + 0.22, pz + 0.1);
        g.add(cap);
      }
    }

    this._addBoulder(g, 7.6, -5.6, 1.2, 0.85, 1.0, 0x5f6358);
  }

  _buildLabBiome() {
    const g = this._newBiomeGroup('lab');

    const wallMat = this._trackMat(makeMat({ color: 0xcbd5df, roughness: 0.82 }));
    const wainscotMat = this._trackMat(makeMat({ color: 0x52738c, roughness: 0.72 }));
    const trimMat = this._trackMat(makeMat({ color: 0x7c5738, roughness: 0.75 }));
    const woodMat = this._trackMat(makeMat({ color: 0x8b5a34, roughness: 0.72 }));
    const darkMetalMat = this._trackMat(makeMat({ color: 0x3b4754, roughness: 0.45, metalness: 0.45 }));

    // U-shaped Lab walls framing back and sides (kept well open toward SW camera)
    const backWall = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(20.5, 6.2, 0.4)), wallMat);
    backWall.position.set(this.origin.x + 1.0, this.origin.y + 3.1, this.origin.z - 8.8);
    g.add(backWall);

    const backBase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(20.5, 1.45, 0.46)), wainscotMat);
    backBase.position.set(this.origin.x + 1.0, this.origin.y + 0.72, this.origin.z - 8.78);
    g.add(backBase);

    const backRail = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(20.5, 0.14, 0.52)), trimMat);
    backRail.position.set(this.origin.x + 1.0, this.origin.y + 1.46, this.origin.z - 8.76);
    g.add(backRail);

    // Side walls
    const sideWallGeo = this._getGeo('lab_side_wall', () => new THREE.BoxGeometry(0.4, 6.2, 16.0));
    const sideBaseGeo = this._getGeo('lab_side_base', () => new THREE.BoxGeometry(0.46, 1.45, 16.0));
    for (const [sx, rotY] of [
      [-9.0, 0],
      [11.0, 0],
    ]) {
      const sideWall = new THREE.Mesh(sideWallGeo, wallMat);
      sideWall.position.set(this.origin.x + sx, this.origin.y + 3.1, this.origin.z - 1.0);
      sideWall.rotation.y = rotY;
      g.add(sideWall);

      const sideBase = new THREE.Mesh(sideBaseGeo, wainscotMat);
      sideBase.position.set(this.origin.x + sx, this.origin.y + 0.72, this.origin.z - 1.0);
      g.add(sideBase);
    }

    // Large sunlit lab window on back wall looking outside
    const winSkyMat = this._trackMat(
      new THREE.MeshBasicMaterial({ color: 0x7cb9e8 })
    );
    const winGlass = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(4.4, 2.3)), winSkyMat);
    winGlass.position.set(this.origin.x + 0.6, this.origin.y + 3.65, this.origin.z - 8.54);
    g.add(winGlass);

    // Window frame & mullions
    const frameParts = [
      [0, 1.2, 4.6, 0.16],
      [0, -1.2, 4.6, 0.16],
      [-2.25, 0, 0.16, 2.5],
      [2.25, 0, 0.16, 2.5],
      [0, 0, 0.1, 2.3],
    ];
    for (const [fx, fy, fw, fh] of frameParts) {
      const bar = new THREE.Mesh(
        this._getGeo(`lab_win_bar_${fw}_${fh}`, () => new THREE.BoxGeometry(fw, fh, 0.14)),
        trimMat
      );
      bar.position.set(this.origin.x + 0.6 + fx, this.origin.y + 3.65 + fy, this.origin.z - 8.5);
      g.add(bar);
    }

    // Iconic Starter Selection Table behind back-left
    const tableGroup = new THREE.Group();
    tableGroup.position.set(this.origin.x - 2.6, this.origin.y, this.origin.z - 7.1);
    tableGroup.rotation.y = 0.24;
    const tableTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(3.2, 0.18, 1.25)), woodMat);
    tableTop.position.y = 0.95;
    tableGroup.add(tableTop);
    const tableCloth = new THREE.Mesh(
      this._trackGeo(new THREE.BoxGeometry(2.8, 0.04, 0.95)),
      this._trackMat(makeMat({ color: 0x2c6e78 }))
    );
    tableCloth.position.y = 1.05;
    tableGroup.add(tableCloth);
    const tableLegGeo = this._getGeo('lab_table_leg', () => new THREE.BoxGeometry(0.14, 0.92, 0.14));
    for (const lx of [-1.35, 1.35]) {
      for (const lz of [-0.46, 0.46]) {
        const leg = new THREE.Mesh(tableLegGeo, woodMat);
        leg.position.set(lx, 0.46, lz);
        tableGroup.add(leg);
      }
    }
    // 3 Joeballs resting on display cushions
    const topHemGeo = this._trackGeo(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2));
    const botHemGeo = this._trackGeo(
      new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    );
    const redMat = this._trackMat(makeMat({ color: 0xc92a2a, roughness: 0.35 }));
    const whiteBallMat = this._trackMat(makeMat({ color: 0xd0d7de, roughness: 0.4 }));
    for (const bx of [-0.85, 0, 0.85]) {
      const top = new THREE.Mesh(topHemGeo, redMat);
      top.position.set(bx, 1.22, 0);
      const bot = new THREE.Mesh(botHemGeo, whiteBallMat);
      bot.position.set(bx, 1.22, 0);
      tableGroup.add(top, bot);
    }
    g.add(tableGroup);

    // Tall Research Bookshelves on back-left and side wall
    const shelfBookColors = [0xb93838, 0x2f6fa8, 0x3b8c52, 0xc7922c, 0x6b4c9a];
    const shelfFrameGeo = this._getGeo('lab_shelf_frame', () => new THREE.BoxGeometry(2.4, 3.6, 0.72));
    for (const [bx, bz, rotY] of [
      [-6.5, -7.8, 0.08],
      [-8.3, -4.5, Math.PI / 2],
      [6.8, -7.8, -0.08],
    ]) {
      const shelf = new THREE.Group();
      shelf.position.set(this.origin.x + bx, this.origin.y, this.origin.z + bz);
      shelf.rotation.y = rotY;
      const frame = new THREE.Mesh(shelfFrameGeo, woodMat);
      frame.position.y = 1.8;
      shelf.add(frame);
      for (let row = 0; row < 3; row++) {
        for (let b = 0; b < 6; b++) {
          const book = new THREE.Mesh(
            this._getGeo(`lab_book_${b % 2}`, () => new THREE.BoxGeometry(0.28, 0.52 + (b % 2) * 0.1, 0.5)),
            this._trackMat(makeMat({ color: shelfBookColors[(row * 6 + b) % shelfBookColors.length] }))
          );
          book.position.set(-0.82 + b * 0.33, 0.82 + row * 0.95, 0.18);
          shelf.add(book);
        }
      }
      g.add(shelf);
    }

    // Lab Computer Workstation with glowing cyan monitor
    const deskGroup = new THREE.Group();
    deskGroup.position.set(this.origin.x + 4.3, this.origin.y, this.origin.z - 7.15);
    deskGroup.rotation.y = -0.32;
    const deskTop = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(2.4, 0.14, 1.1)), darkMetalMat);
    deskTop.position.y = 0.95;
    deskGroup.add(deskTop);
    const deskLegGeo = this._getGeo('lab_desk_leg', () => new THREE.BoxGeometry(0.12, 0.92, 0.85));
    for (const lx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(deskLegGeo, darkMetalMat);
      leg.position.set(lx, 0.46, 0);
      deskGroup.add(leg);
    }
    const screenMat = this._trackMat(
      makeMat({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.25 })
    );
    const monCase = new THREE.Mesh(this._trackGeo(new THREE.BoxGeometry(1.15, 0.76, 0.14)), darkMetalMat);
    monCase.position.set(0, 1.48, -0.15);
    const monScreen = new THREE.Mesh(this._trackGeo(new THREE.PlaneGeometry(0.98, 0.58)), screenMat);
    monScreen.position.set(0, 1.48, -0.07);
    deskGroup.add(monCase, monScreen);
    this._pulseEmissives.push({ mat: screenMat, parent: g, base: 0.75, amp: 0.18, speed: 1.8 });
    g.add(deskGroup);

    // Overhead ceiling beams & pendant lamps
    const beamGeo = this._getGeo('lab_ceiling_beam', () => new THREE.BoxGeometry(20.5, 0.28, 0.36));
    for (const bz of [-3.5, -7.2]) {
      const beam = new THREE.Mesh(beamGeo, trimMat);
      beam.position.set(this.origin.x + 1.0, this.origin.y + 6.1, this.origin.z + bz);
      g.add(beam);
    }

    // Subtle indoor League & Arena wall banners (framed cleanly above shelves/window)
    this._addStadiumBanner(g, -4.6, 4.75, -8.52, 0, 'COPOLLA JOE LEAGUE', 3.7, 0.92, {
      bgHex: '#1b3554',
      accentHex: '#254a73',
      trimHex: '#d9a834',
      textHex: '#fef3c7',
      frameHex: 0x7c5c26,
    });
    this._addStadiumBanner(g, 5.8, 4.75, -8.52, 0, 'COPOLLAMON ARENA', 3.7, 0.92, {
      bgHex: '#1b3554',
      accentHex: '#254a73',
      trimHex: '#d9a834',
      textHex: '#fef3c7',
      frameHex: 0x7c5c26,
    });
    this._addStadiumBanner(g, 10.72, 3.85, -4.0, -Math.PI / 2, 'JOE CHAMPIONSHIP', 4.1, 1.02, {
      bgHex: '#5b1d2e',
      accentHex: '#7e2236',
      trimHex: '#d9a834',
      textHex: '#fef3c7',
      frameHex: 0x7c5c26,
    });
  }

  _buildGymBiome() {
    const g = this._newBiomeGroup('gym');

    const stoneMat = this._trackMat(makeMat({ color: 0x475569, roughness: 0.85 }));
    const seatMat = this._trackMat(makeMat({ color: 0x334155, roughness: 0.82 }));
    const colMat = this._trackMat(makeMat({ color: 0x94a3b8, roughness: 0.72 }));
    const steelMat = this._trackMat(makeMat({ color: 0x3b4454, metalness: 0.5, roughness: 0.45 }));

    // Curved spectator bleachers along the back & sides
    const stepGeo = this._getGeo('gym_bleacher_step', () => new THREE.BoxGeometry(3.2, 0.75, 1.35));
    for (let seg = 0; seg < 11; seg++) {
      const ang = -Math.PI * 0.92 + (seg / 10) * Math.PI * 1.1;
      for (let tier = 0; tier < 3; tier++) {
        const r = 10.6 + tier * 1.45;
        const step = new THREE.Mesh(stepGeo, tier % 2 === 0 ? stoneMat : seatMat);
        step.position.set(this.origin.x + Math.cos(ang) * r, this.origin.y + 0.38 + tier * 0.68, this.origin.z + Math.sin(ang) * r);
        step.rotation.y = -ang + Math.PI / 2;
        g.add(step);
      }
    }

    // Fluted stadium pillars + swaying crimson/gold Gym Banners
    const colGeo = this._trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 6.8, 12));
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.88 + (i / 5) * Math.PI * 1.02;
      const r = 9.4;
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(this.origin.x + px, this.origin.y + 3.4, this.origin.z + pz);
      g.add(col);
      this._addBanner(g, px * 0.93, 4.6, pz * 0.93, -ang + Math.PI / 2, i % 2 === 0 ? 0xb91c1c : 0x1d4ed8, 0xd4a338);
    }

    // Overhead steel floodlight rig & corner pylons
    const lampMat = this._trackMat(
      makeMat({ color: 0xdbeafe, emissive: 0x60a5fa, emissiveIntensity: 0.72, roughness: 0.3 })
    );
    const truss = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(9.4, 0.14, 8, 40, Math.PI * 1.15)), steelMat);
    truss.rotation.x = Math.PI / 2;
    truss.rotation.z = -Math.PI * 0.95;
    truss.position.set(this.origin.x, this.origin.y + 6.9, this.origin.z);
    g.add(truss);

    const lampGeo = this._getGeo('gym_lamp', () => new THREE.BoxGeometry(1.1, 0.35, 0.45));
    for (const [lx, lz] of [
      [-6.5, -6.5],
      [0, -9.2],
      [6.5, -6.5],
    ]) {
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(this.origin.x + lx, this.origin.y + 6.75, this.origin.z + lz);
      lamp.lookAt(this.origin.x, this.origin.y, this.origin.z);
      g.add(lamp);
    }

    // Corner arena pylons
    const pylonGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.24, 1.35, 8));
    for (const [px, pz] of [
      [-5.6, -5.8],
      [6.2, -5.8],
      [6.8, 3.6],
    ]) {
      const pylon = new THREE.Mesh(pylonGeo, steelMat);
      pylon.position.set(this.origin.x + px, this.origin.y + 0.67, this.origin.z + pz);
      g.add(pylon);
    }

    // Perimeter stadium banners centered in open bays between pillars (clear of vertical drapes)
    const gymBannerSpecs = [
      [-Math.PI * 0.574, 'COPOLLA JOE LEAGUE', '#5c1824', '#991b1b'],
      [-Math.PI * 0.37, 'COPOLLAMON ARENA', '#102a4e', '#1d4ed8'],
      [-Math.PI * 0.166, 'JOE CHAMPIONSHIP', '#5c1824', '#991b1b'],
    ];
    for (const [ang, label, bgHex, accentHex] of gymBannerSpecs) {
      const r = 9.15;
      this._addStadiumBanner(
        g,
        Math.cos(ang) * r,
        3.55,
        Math.sin(ang) * r,
        -ang - Math.PI / 2,
        label,
        3.85,
        0.96,
        { bgHex, accentHex, trimHex: '#d9a834', textHex: '#fef3c7', frameHex: 0x3b4454 }
      );
    }
  }

  _buildCaveBiome() {
    const g = this._newBiomeGroup('cave');
    const rockMat = this._trackMat(makeFlatMat({ color: 0x45413e, roughness: 0.94 }));
    const spireMat = this._trackMat(makeFlatMat({ color: 0x57534e, roughness: 0.9 }));

    // Jagged cavern walls & stalagmites
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 10.0 + (i % 3) * 2.2;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      const h = 3.5 + (i % 4) * 1.4;
      const col = new THREE.Mesh(
        this._getGeo(`cave_stalagmite_${i % 4}`, () => new THREE.ConeGeometry(1.75 + (i % 2) * 0.6, h, 6)),
        i % 2 === 0 ? rockMat : spireMat
      );
      col.position.set(px, this.origin.y + h * 0.45, pz);
      col.rotation.y = a;
      g.add(col);
    }

    // Glowing amethyst & cyan crystal clusters
    const crystalGeo = this._trackGeo(new THREE.ConeGeometry(0.28, 1.35, 5));
    const crystalColors = [
      [0xa855f7, 0x7e22ce],
      [0x38bdf8, 0x0284c7],
    ];
    for (const [idx, [cx, cz]] of [
      [-6.5, -5.8],
      [-2.2, -8.5],
      [4.5, -7.2],
      [7.8, -3.2],
      [7.2, 4.4],
      [-8.0, 0.2],
    ].entries()) {
      const [col, em] = crystalColors[idx % crystalColors.length];
      const mat = this._trackMat(
        makeFlatMat({ color: col, emissive: em, emissiveIntensity: 0.85, roughness: 0.28 })
      );
      const cluster = new THREE.Group();
      cluster.position.set(this.origin.x + cx, this.origin.y, this.origin.z + cz);
      for (let k = 0; k < 3; k++) {
        const cr = new THREE.Mesh(crystalGeo, mat);
        cr.position.set((k - 1) * 0.25, 0.48 + (k === 1 ? 0.25 : 0), (k % 2) * 0.16);
        cr.rotation.z = (k - 1) * 0.28;
        cr.scale.setScalar(k === 1 ? 1.15 : 0.78);
        cluster.add(cr);
      }
      g.add(cluster);
      this._pulseEmissives.push({ mat, parent: g, base: 0.82, amp: 0.26, speed: 1.9 + idx * 0.2 });
    }
  }

  _buildRockBiome() {
    const g = this._newBiomeGroup('rock');
    const mesaMat = this._trackMat(makeFlatMat({ color: 0x9c7b59, roughness: 0.92 }));
    const spireMat = this._trackMat(makeFlatMat({ color: 0xb58f67, roughness: 0.9 }));

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 11.2 + (i % 3) * 2.5;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      const h = 2.8 + (i % 4) * 1.15;
      const mesa = new THREE.Mesh(
        this._getGeo(
          `rock_mesa_${i % 2}_${i % 3}_${i % 4}`,
          () => new THREE.CylinderGeometry(1.1 + (i % 2) * 0.5, 2.1 + (i % 3) * 0.4, h, 7)
        ),
        i % 2 === 0 ? mesaMat : spireMat
      );
      mesa.position.set(px, this.origin.y + h * 0.48, pz);
      mesa.rotation.y = a;
      g.add(mesa);
    }

    for (const [bx, bz, s] of [
      [-6.8, -5.8, 1.15],
      [3.5, -8.2, 1.3],
      [7.8, -1.8, 1.05],
      [-8.5, -1.2, 0.95],
    ]) {
      this._addBoulder(g, bx, bz, s, s * 0.72, s, 0x8f7458);
    }
    this._addClouds(g, 0xdfcdb5, 6, 8.6);
  }

  _buildEmberBiome() {
    const g = this._newBiomeGroup('ember');
    const basaltMat = this._trackMat(makeFlatMat({ color: 0x2c2220, roughness: 0.94 }));
    const magmaMat = this._trackMat(
      makeMat({ color: 0xea580c, emissive: 0xf97316, emissiveIntensity: 0.92, roughness: 0.38 })
    );
    this._pulseEmissives.push({ mat: magmaMat, parent: g, base: 0.85, amp: 0.32, speed: 2.3 });

    // Basalt spires
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 10.8 + (i % 3) * 2.4;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      const h = 3.2 + (i % 4) * 1.4;
      const spire = new THREE.Mesh(
        this._getGeo(`ember_spire_${i % 4}`, () => new THREE.ConeGeometry(1.5, h, 6)),
        basaltMat
      );
      spire.position.set(px, this.origin.y + h * 0.45, pz);
      spire.rotation.y = a;
      g.add(spire);
    }

    // Glowing magma pools outside arena clear radius
    const poolGeo = this._trackGeo(new THREE.CylinderGeometry(1.5, 1.6, 0.05, 14));
    for (const [lx, lz, sx, sz] of [
      [-6.2, -7.2, 1.4, 0.9],
      [2.6, -8.5, 1.6, 1.0],
      [8.2, -4.2, 1.2, 1.3],
      [-8.5, -1.6, 1.1, 1.2],
    ]) {
      const pool = new THREE.Mesh(poolGeo, magmaMat);
      pool.position.set(this.origin.x + lx, this.origin.y + 0.02, this.origin.z + lz);
      pool.scale.set(sx, 1, sz);
      g.add(pool);
    }
  }

  _buildWaterBiome() {
    const g = this._newBiomeGroup('water');
    const rockMat = this._trackMat(makeFlatMat({ color: 0x5c6873, roughness: 0.9 }));
    const woodMat = this._trackMat(makeFlatMat({ color: 0x735238, roughness: 0.88 }));

    // Coastal sea stacks / reef rocks
    for (const [rx, rz, sx, sy] of [
      [-7.4, -6.5, 1.5, 2.2],
      [-2.2, -9.8, 2.2, 3.1],
      [5.5, -8.4, 1.9, 2.6],
      [9.4, -2.2, 1.6, 1.8],
      [-9.4, -0.5, 1.4, 1.5],
    ]) {
      const stack = new THREE.Mesh(this._trackGeo(new THREE.ConeGeometry(sx, sy, 7)), rockMat);
      stack.position.set(this.origin.x + rx, this.origin.y + sy * 0.44, this.origin.z + rz);
      g.add(stack);
    }

    // Weathered wooden pier posts
    const postGeo = this._trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 1.45, 8));
    for (const [px, pz] of [
      [-5.8, -5.2],
      [-4.2, -6.8],
      [7.4, 1.8],
      [8.0, 3.6],
    ]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(this.origin.x + px, this.origin.y + 0.65, this.origin.z + pz);
      g.add(post);
    }

    // Gently pulsing water foam rings around both pads
    const foamGeo = this._trackGeo(new THREE.TorusGeometry(1.75, 0.035, 6, 36));
    foamGeo.rotateX(Math.PI / 2);
    for (const [idx, pos] of [this.playerPos, this.wildPos].entries()) {
      const foamMat = this._trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xd8f1ff,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      );
      const ring = new THREE.Mesh(foamGeo, foamMat);
      ring.position.set(pos.x, this.origin.y + 0.025, pos.z);
      ring.scale.set(1.22, 1, 0.86);
      ring.rotation.y = -Math.PI / 4;
      g.add(ring);
      this._waterRings.push({ ring, mat: foamMat, phase: idx * Math.PI });
    }

    this._addClouds(g, 0xd8eaf8, 6, 8.2);
  }

  _buildFrostBiome() {
    const g = this._newBiomeGroup('frost');
    const iceMat = this._trackMat(
      makeFlatMat({ color: 0x99d6f2, emissive: 0x2278a8, emissiveIntensity: 0.25, roughness: 0.25 })
    );
    const snowMat = this._trackMat(makeFlatMat({ color: 0xc2d5e5, roughness: 0.92 }));

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 9.4 + (i % 3) * 2.1;
      const px = this.origin.x + Math.cos(a) * r;
      const pz = this.origin.z + Math.sin(a) * r;
      if (!isClearSightline(px, pz, this.origin)) continue;
      if (i % 2 === 0) {
        const h = 2.6 + (i % 4) * 1.1;
        const spire = new THREE.Mesh(
          this._getGeo(`frost_spire_${i % 4}`, () => new THREE.ConeGeometry(0.85, h, 5)),
          iceMat
        );
        spire.position.set(px, this.origin.y + h * 0.48, pz);
        spire.rotation.y = a;
        g.add(spire);
      } else {
        this._addTree(g, px - this.origin.x, pz - this.origin.z, 1.05 + (i % 3) * 0.2, 'pine', true);
      }
    }

    const driftGeo = this._getGeo(
      'frost_drift',
      () => new THREE.SphereGeometry(2.1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5)
    );
    for (const [sx, sz] of [
      [-6.5, -7.2],
      [6.4, -7.2],
      [8.2, 2.4],
    ]) {
      const drift = new THREE.Mesh(driftGeo, snowMat);
      drift.position.set(this.origin.x + sx, this.origin.y - 0.05, this.origin.z + sz);
      drift.scale.set(1.4, 0.4, 1.0);
      g.add(drift);
    }
    this._addClouds(g, 0xcfdce8, 5, 8.6);
  }

  _buildSummitBiome() {
    const g = this._newBiomeGroup('summit');
    const marbleMat = this._trackMat(makeMat({ color: 0xbec0d6, roughness: 0.68 }));
    const goldMat = this._trackMat(makeMat({ color: 0xc99c2e, metalness: 0.58, roughness: 0.34 }));
    const pedestalMat = this._trackMat(makeMat({ color: 0x4c3c72, roughness: 0.78 }));

    // Grand marble colonnade & royal banners
    const colGeo = this._trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 6.6, 12));
    const capGeo = this._trackGeo(new THREE.BoxGeometry(1.15, 0.28, 1.15));
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.88 + (i / 5) * Math.PI * 1.02;
      const r = 9.2;
      const px = Math.cos(ang) * r;
      const pz = Math.sin(ang) * r;
      const col = new THREE.Mesh(colGeo, marbleMat);
      col.position.set(this.origin.x + px, this.origin.y + 3.3, this.origin.z + pz);
      const base = new THREE.Mesh(capGeo, goldMat);
      base.position.set(this.origin.x + px, this.origin.y + 0.14, this.origin.z + pz);
      const top = new THREE.Mesh(capGeo, goldMat);
      top.position.set(this.origin.x + px, this.origin.y + 6.6, this.origin.z + pz);
      g.add(col, base, top);
      this._addBanner(g, px * 0.92, 4.7, pz * 0.92, -ang + Math.PI / 2, 0x7e1d36, 0xc99c2e);
    }

    // Ceremonial Braziers flanking back of enemy platform
    const bowlGeo = this._trackGeo(new THREE.CylinderGeometry(0.55, 0.28, 0.45, 8));
    const pedGeo = this._trackGeo(new THREE.CylinderGeometry(0.3, 0.42, 0.9, 8));
    const flameGeo = this._trackGeo(new THREE.ConeGeometry(0.32, 0.82, 6));
    const flameMat = this._trackMat(
      makeMat({ color: 0xfbbf24, emissive: 0xf97316, emissiveIntensity: 1.05, roughness: 0.2 })
    );
    for (const [idx, [bx, bz]] of [
      [-3.8, -6.9],
      [6.4, -5.2],
    ].entries()) {
      const ped = new THREE.Mesh(pedGeo, pedestalMat);
      ped.position.set(this.origin.x + bx, this.origin.y + 0.45, this.origin.z + bz);
      const bowl = new THREE.Mesh(bowlGeo, goldMat);
      bowl.position.set(this.origin.x + bx, this.origin.y + 1.05, this.origin.z + bz);
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(this.origin.x + bx, this.origin.y + 1.55, this.origin.z + bz);
      g.add(ped, bowl, flame);
      this._brazierFlames.push({ mesh: flame, baseY: this.origin.y + 1.55, phase: idx * 1.7 });
    }

    // Golden Champion ceiling crown ring
    const crownRing = new THREE.Mesh(this._trackGeo(new THREE.TorusGeometry(6.8, 0.09, 8, 48)), goldMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.position.set(this.origin.x, this.origin.y + 6.75, this.origin.z - 1.2);
    g.add(crownRing);

    // Royal League & Championship perimeter banners centered in open bays between columns
    const leagueBannerSpecs = [
      [-Math.PI * 0.574, 'COPOLLA JOE LEAGUE', '#2e1d52', '#4c3280'],
      [-Math.PI * 0.37, 'JOE CHAMPIONSHIP', '#4a1428', '#7e1d36'],
      [-Math.PI * 0.166, 'COPOLLAMON ARENA', '#2e1d52', '#4c3280'],
    ];
    for (const [ang, label, bgHex, accentHex] of leagueBannerSpecs) {
      const r = 8.95;
      this._addStadiumBanner(
        g,
        Math.cos(ang) * r,
        3.65,
        Math.sin(ang) * r,
        -ang - Math.PI / 2,
        label,
        3.85,
        0.96,
        { bgHex, accentHex, trimHex: '#d9a834', textHex: '#fef3c7', frameHex: 0xa67c1e }
      );
    }
  }

  setBiome(biome) {
    const key = this._normalizeBiomeKey(biome);
    this.activeBiome = key;
    for (const [name, g] of this.biomeGroups.entries()) {
      g.visible = name === key;
    }
    return this.getGroundTexture(key);
  }

  update(dt, elapsed) {
    const safeDt = Math.min(0.05, Number(dt) || 0);
    const t = Number(elapsed) || 0;

    for (const c of this._clouds) {
      if (!c.biomeParent.visible) continue;
      c.angle += c.speed * safeDt;
      c.group.position.set(
        this.origin.x + Math.cos(c.angle) * c.radius,
        c.y + Math.sin(t * 0.7 + c.angle) * 0.14,
        this.origin.z + Math.sin(c.angle) * c.radius
      );
      c.group.rotation.y = -c.angle;
    }

    for (const item of this._swayItems) {
      if (!item.parent.visible) continue;
      const sway = Math.sin(t * item.speed + item.phase) * item.amp;
      if (item.axis === 'x') {
        item.obj.rotation.x = (item.baseRotX || 0) + sway;
      } else {
        item.obj.rotation.z = (item.baseRotZ || 0) + sway;
      }
    }

    for (const em of this._pulseEmissives) {
      if (!em.parent.visible) continue;
      em.mat.emissiveIntensity = em.base + Math.sin(t * em.speed) * em.amp;
    }

    for (const f of this._brazierFlames) {
      const flicker = 0.92 + 0.16 * Math.sin(t * 11.5 + f.phase) + 0.08 * Math.cos(t * 17.3);
      f.mesh.scale.set(1.0 + (1 - flicker) * 0.3, flicker, 1.0 + (1 - flicker) * 0.3);
      f.mesh.position.y = f.baseY + (flicker - 1) * 0.15;
    }

    for (const wr of this._waterRings) {
      const pulse = (Math.sin(t * 2.2 + wr.phase) + 1) * 0.5;
      const sc = 1 + pulse * 0.12;
      wr.ring.scale.set(1.22 * sc, 1, 0.86 * sc);
      wr.mat.opacity = 0.55 - pulse * 0.32;
    }
  }

  dispose() {
    this.group?.traverse((obj) => {
      if (obj.isMesh && obj.userData?._mergedOwnedGeo === true) {
        obj.geometry?.dispose?.();
      }
    });
    for (const geo of this._geometries) geo.dispose?.();
    for (const mat of this._materials) mat.dispose?.();
    for (const tex of this._textures) tex.dispose?.();
    this._geometries.length = 0;
    this._materials.length = 0;
    this._textures.length = 0;
    this._groundTexCache.clear();
    this._bannerTexCache.clear();
    this._bannerMatCache.clear();
    this._geoCache.clear();
  }
}
