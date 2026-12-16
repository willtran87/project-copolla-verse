import * as THREE from 'three';

export const VFX_COLORS = {
  Normal: [0xf8fafc, 0xcbd5e1],
  Fire: [0xff551a, 0xffb703],
  Water: [0x0ea5e9, 0xbae6fd],
  Grass: [0x22c55e, 0xa3e635],
  Electric: [0xfacc15, 0xffffff],
  Rock: [0x78716c, 0xf59e0b],
  Ground: [0xb45309, 0xfbbf24],
  Flying: [0x60a5fa, 0xe0e7ff],
  Ice: [0x22d3ee, 0xecfeff],
  Ghost: [0x9333ea, 0xe9d5ff],
  Psychic: [0xec4899, 0xfce7f3],
  Poison: [0xa855f7, 0x84cc16],
  Dragon: [0x4f46e5, 0xf59e0b],
  Catch: [0xfbbf24, 0xfef08a],
  Heal: [0xf472b6, 0x4ade80],
  Status: [0xc084fc, 0xfde047],
  Evolve: [0xffffff, 0xfef08a, 0x38bdf8],
};

const POOL_CAPACITY = 320;
const MODE_LINEAR = 0;
const MODE_SWIRL = 1;

function gravityForStyle(style) {
  if (style === 'Rock' || style === 'Ground') return 9.5;
  if (style === 'Heal' || style === 'Evolve' || style === 'Ghost' || style === 'Psychic') return -1.4;
  if (style === 'Ice') return 2.2;
  return 3.2;
}

export class VfxManager {
  constructor(scene) {
    this.scene = scene;
    this.capacity = POOL_CAPACITY;
    this.geo = new THREE.OctahedronGeometry(0.11, 0);
    this.mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.94,
      toneMapped: false,
    });

    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, this.capacity);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color(0xffffff);
    this._cursor = 0;

    this.slots = new Array(this.capacity);
    this._dummy.position.set(0, 0, 0);
    this._dummy.rotation.set(0, 0, 0);
    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();

    for (let i = 0; i < this.capacity; i++) {
      this.slots[i] = {
        active: false,
        mode: MODE_LINEAR,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 7,
        vry: 9,
        life: 0,
        maxLife: 1,
        gravity: 0,
        baseScale: 1,
        cx: 0,
        cz: 0,
        angle: 0,
        radius: 0,
        angularVel: 0,
        radialVel: 0,
      };
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, this._color);
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.mesh.instanceColor.needsUpdate = true;
    }

    this.scene.add(this.mesh);
  }

  _allocSlot() {
    for (let offset = 0; offset < this.capacity; offset++) {
      const idx = (this._cursor + offset) % this.capacity;
      if (!this.slots[idx].active) {
        this._cursor = (idx + 1) % this.capacity;
        return idx;
      }
    }
    const idx = this._cursor;
    this._cursor = (idx + 1) % this.capacity;
    return idx;
  }

  _commitSlotVisual(idx, slot, colorHex) {
    this._color.setHex(colorHex);
    this.mesh.setColorAt(idx, this._color);
    this._dummy.position.set(slot.x, slot.y, slot.z);
    this._dummy.rotation.set(slot.rx, slot.ry, 0);
    this._dummy.scale.setScalar(slot.baseScale);
    this._dummy.updateMatrix();
    this.mesh.setMatrixAt(idx, this._dummy.matrix);
  }

  _flushBuffers() {
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  spawnBurst(origin, style = 'Normal', count = 24, speed = 4.2, life = 0.65) {
    if (!origin) return;
    const palette = VFX_COLORS[style] || VFX_COLORS.Normal;
    const gravity = gravityForStyle(style);
    const ox = origin.x || 0;
    const oy = origin.y || 0;
    const oz = origin.z || 0;
    const safeLife = Math.max(0.05, life);

    for (let i = 0; i < count; i++) {
      const idx = this._allocSlot();
      const slot = this.slots[idx];
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const cosPhi = Math.cos(phi);

      slot.active = true;
      slot.mode = MODE_LINEAR;
      slot.x = ox;
      slot.y = oy;
      slot.z = oz;
      slot.vx = Math.cos(theta) * cosPhi * spd;
      slot.vy = Math.sin(phi) * spd + (gravity < 0 ? 1.8 : 1.4);
      slot.vz = Math.sin(theta) * cosPhi * spd;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.vrx = 7;
      slot.vry = 9;
      slot.life = safeLife;
      slot.maxLife = safeLife;
      slot.gravity = gravity;
      slot.baseScale = style === 'Evolve' ? 0.9 + Math.random() * 1.1 : 0.7 + Math.random() * 0.9;

      this._commitSlotVisual(idx, slot, palette[i % palette.length]);
    }
    this._flushBuffers();
  }

  spawnStream(fromPos, toPos, style = 'Fire', duration = 0.38) {
    if (!fromPos || !toPos) return;
    const palette = VFX_COLORS[style] || VFX_COLORS.Normal;
    const count = 18;
    const dur = Math.max(0.05, duration);
    const totalLife = dur + 0.18;

    for (let i = 0; i < count; i++) {
      const idx = this._allocSlot();
      const slot = this.slots[idx];
      const frac = i / count;
      const jx = (Math.random() - 0.5) * 0.55;
      const jy = (Math.random() - 0.5) * 0.45;
      const jz = (Math.random() - 0.5) * 0.55;

      const vx = (toPos.x + jx - fromPos.x) / dur;
      const vy = (toPos.y + jy - fromPos.y) / dur;
      const vz = (toPos.z + jz - fromPos.z) / dur;

      slot.active = true;
      slot.mode = MODE_LINEAR;
      slot.x = fromPos.x - vx * frac * 0.14;
      slot.y = fromPos.y - vy * frac * 0.14;
      slot.z = fromPos.z - vz * frac * 0.14;
      slot.vx = vx;
      slot.vy = vy;
      slot.vz = vz;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.vrx = 7;
      slot.vry = 9;
      slot.life = totalLife;
      slot.maxLife = totalLife;
      slot.gravity = 0;
      slot.baseScale = 0.9 + Math.random() * 0.8;

      this._commitSlotVisual(idx, slot, palette[i % palette.length]);
    }
    this._flushBuffers();
  }

  spawnClash(centerPos, styleA = 'Fire', styleB = 'Water') {
    if (!centerPos) return;
    const palA = VFX_COLORS[styleA] || VFX_COLORS.Fire;
    const palB = VFX_COLORS[styleB] || VFX_COLORS.Water;
    const palCore = VFX_COLORS.Evolve;
    const cx = centerPos.x || 0;
    const cy = centerPos.y || 0;
    const cz = centerPos.z || 0;

    // Opposing dual-element shockwave arcs + radiant clash sparks
    for (let side = 0; side < 2; side++) {
      const pal = side === 0 ? palA : palB;
      const dirSign = side === 0 ? -1 : 1;
      for (let i = 0; i < 18; i++) {
        const idx = this._allocSlot();
        const slot = this.slots[idx];
        const ringAngle = (i / 18) * Math.PI * 2 + Math.random() * 0.25;
        const radialSpd = 2.8 + Math.random() * 3.4;

        slot.active = true;
        slot.mode = MODE_LINEAR;
        slot.x = cx + dirSign * 0.15;
        slot.y = cy + (Math.random() - 0.5) * 0.2;
        slot.z = cz;
        slot.vx = dirSign * (0.8 + Math.random() * 1.4) + Math.cos(ringAngle) * radialSpd * 0.55;
        slot.vy = Math.sin(ringAngle) * radialSpd + 0.9;
        slot.vz = Math.cos(ringAngle) * radialSpd;
        slot.rx = Math.random() * Math.PI;
        slot.ry = Math.random() * Math.PI;
        slot.vrx = 9;
        slot.vry = 11;
        slot.life = 0.55 + Math.random() * 0.2;
        slot.maxLife = slot.life;
        slot.gravity = 1.6;
        slot.baseScale = 0.95 + Math.random() * 0.85;

        this._commitSlotVisual(idx, slot, pal[i % pal.length]);
      }
    }

    for (let i = 0; i < 10; i++) {
      const idx = this._allocSlot();
      const slot = this.slots[idx];
      const theta = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * 3.2;

      slot.active = true;
      slot.mode = MODE_LINEAR;
      slot.x = cx;
      slot.y = cy;
      slot.z = cz;
      slot.vx = Math.cos(theta) * spd * 0.45;
      slot.vy = 1.4 + Math.random() * 2.6;
      slot.vz = Math.sin(theta) * spd;
      slot.rx = 0;
      slot.ry = 0;
      slot.vrx = 12;
      slot.vry = 14;
      slot.life = 0.42;
      slot.maxLife = 0.42;
      slot.gravity = -0.8;
      slot.baseScale = 1.1 + Math.random() * 0.6;

      this._commitSlotVisual(idx, slot, palCore[i % palCore.length]);
    }

    this._flushBuffers();
  }

  spawnEvolutionSwirl(origin, style = 'Evolve', count = 28) {
    if (!origin) return;
    const palette = VFX_COLORS[style] || VFX_COLORS.Evolve;
    const cx = origin.x || 0;
    const cy = origin.y || 0;
    const cz = origin.z || 0;

    for (let i = 0; i < count; i++) {
      const idx = this._allocSlot();
      const slot = this.slots[idx];
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const radius = 0.32 + Math.random() * 0.68;

      slot.active = true;
      slot.mode = MODE_SWIRL;
      slot.cx = cx;
      slot.cz = cz;
      slot.angle = angle;
      slot.radius = radius;
      slot.angularVel = 5.4 + Math.random() * 3.2;
      slot.radialVel = 0.35;
      slot.x = cx + Math.cos(angle) * radius;
      slot.y = cy + Math.random() * 0.35;
      slot.z = cz + Math.sin(angle) * radius;
      slot.vx = 0;
      slot.vy = 1.45 + Math.random() * 1.25;
      slot.vz = 0;
      slot.rx = Math.random() * Math.PI;
      slot.ry = Math.random() * Math.PI;
      slot.vrx = 8;
      slot.vry = 11;
      slot.life = 0.9 + Math.random() * 0.35;
      slot.maxLife = slot.life;
      slot.gravity = 0;
      slot.baseScale = 0.85 + Math.random() * 0.85;

      this._commitSlotVisual(idx, slot, palette[i % palette.length]);
    }
    this._flushBuffers();
  }

  update(dt) {
    if (!dt || dt <= 0) return;
    let dirty = false;

    for (let i = 0; i < this.capacity; i++) {
      const slot = this.slots[i];
      if (!slot.active) continue;

      slot.life -= dt;
      if (slot.life <= 0) {
        slot.active = false;
        this._dummy.position.set(0, 0, 0);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.scale.setScalar(0);
        this._dummy.updateMatrix();
        this.mesh.setMatrixAt(i, this._dummy.matrix);
        dirty = true;
        continue;
      }

      if (slot.mode === MODE_SWIRL) {
        slot.angle += slot.angularVel * dt;
        slot.radius = Math.max(0.12, slot.radius + slot.radialVel * dt);
        slot.y += slot.vy * dt;
        slot.x = slot.cx + Math.cos(slot.angle) * slot.radius;
        slot.z = slot.cz + Math.sin(slot.angle) * slot.radius;
      } else {
        slot.vy -= slot.gravity * dt;
        slot.x += slot.vx * dt;
        slot.y += slot.vy * dt;
        slot.z += slot.vz * dt;
      }

      slot.rx += slot.vrx * dt;
      slot.ry += slot.vry * dt;

      const ratio = slot.life / slot.maxLife;
      const scale = Math.max(0.05, ratio * 1.15 * slot.baseScale);

      this._dummy.position.set(slot.x, slot.y, slot.z);
      this._dummy.rotation.set(slot.rx, slot.ry, 0);
      this._dummy.scale.setScalar(scale);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      dirty = true;
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear() {
    let dirty = false;
    this._dummy.position.set(0, -999, 0);
    this._dummy.rotation.set(0, 0, 0);
    this._dummy.scale.setScalar(0);
    this._dummy.updateMatrix();
    for (let i = 0; i < this.capacity; i++) {
      if (this.slots[i].active) {
        this.slots[i].active = false;
        this.slots[i].life = 0;
        this.mesh.setMatrixAt(i, this._dummy.matrix);
        dirty = true;
      }
    }
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.scene?.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
  }
}
