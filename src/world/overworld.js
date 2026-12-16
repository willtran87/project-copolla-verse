import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES } from '../data/creatures.js';

export const ZONES = [
  {
    id: 'sunlit_glade',
    name: 'Sunlit Glade',
    center: { x: -14, z: -6 },
    radius: 7.2,
    levelRange: [3, 5],
    pool: ['bulbajoe', 'voltajoe', 'aerojoe'],
  },
  {
    id: 'ember_clearing',
    name: 'Ember Clearing',
    center: { x: 16, z: -14 },
    radius: 7.0,
    levelRange: [4, 6],
    pool: ['pyrojoe', 'bouldajoe'],
  },
  {
    id: 'lakeside_reeds',
    name: 'Lakeside Reeds',
    center: { x: 14, z: 14 },
    radius: 7.2,
    levelRange: [4, 6],
    pool: ['aquajoe', 'voltajoe', 'bulbajoe'],
  },
  {
    id: 'highland_ridge',
    name: 'Highland Ridge',
    center: { x: -15, z: 16 },
    radius: 7.5,
    levelRange: [5, 7],
    pool: ['bouldajoe', 'aerojoe', 'pyrojoe'],
  },
];

const POND = { x: 22, z: 20, radius: 6.5 };
const SHRINE_POS = { x: 0, z: -8 };

export function getTerrainHeight(x, z) {
  const r = Math.hypot(x, z);
  const rim = Math.max(0, r - 28) * 0.14;
  const ridge = Math.max(0, 1 - Math.hypot(x + 17, z - 18) / 14) * 1.45;
  const pondDip = Math.max(0, 1 - Math.hypot(x - POND.x, z - POND.z) / (POND.radius + 1.8)) * 1.1;
  const waves = Math.sin(x * 0.11) * Math.cos(z * 0.11) * 0.25 + Math.sin((x + z) * 0.06) * 0.15;
  return rim + ridge - pondDip + waves;
}

export class Overworld {
  constructor(scene, camera, vfx, callbacks) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.callbacks = callbacks;

    this.group = new THREE.Group();
    this.group.name = 'OverworldGroup';
    this.scene.add(this.group);

    this.obstacles = [];
    this.grassTufts = [];
    this.wildCreatures = [];
    this.trainer = null;
    this.trainerPos = new THREE.Vector3(0, 0, 2);
    this.trainerYaw = Math.PI; // facing -Z initially toward shrine/meadow
    this.cameraYaw = 0;
    this.cameraDist = 11.5;
    this.cameraPitch = 0.55;

    this.keys = new Set();
    this.draggingOrbit = false;
    this.lastPointerX = 0;
    this.grassStepAccum = 0;
    this.encounterCooldown = 0;
    this.nearShrine = false;
    this.currentZoneName = 'Copolla Village Clearing';

    this.shrineRing = null;
    this.pondMesh = null;
    this.active = false;
  }

  async init() {
    this._buildTerrain();
    this._buildPond();
    await this._populateProps();
    await this._spawnTrainer();
    await this._spawnWildCreatures();
    this._bindInput();
  }

  setActive(isActive) {
    this.active = isActive;
    this.group.visible = isActive;
    if (!isActive) {
      this.keys.clear();
      this.draggingOrbit = false;
    }
  }

  resetToShrine() {
    this.trainerPos.set(0, getTerrainHeight(0, -3.5), -3.5);
    this.trainerYaw = Math.PI;
    this.encounterCooldown = 2.5;
    this.grassStepAccum = 0;
    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.play('Idle');
    }
  }

  _buildTerrain() {
    const size = 96;
    const segs = 96;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cMeadow = new THREE.Color('#63b856');
    const cMeadowAlt = new THREE.Color('#4fa347');
    const cTrail = new THREE.Color('#d7be8e');
    const cGrassPatch = new THREE.Color('#3c8f3d');
    const cSand = new THREE.Color('#dfcca0');
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const n = 0.5 + 0.5 * Math.sin(x * 0.25) * Math.cos(z * 0.25);
      tmp.copy(cMeadow).lerp(cMeadowAlt, n * 0.65);

      // Trail paths from center to shrine and 4 zones
      const dCenter = Math.hypot(x, z + 3);
      const dPath1 = Math.abs(x * 0.45 - z * 0.15) < 1.8 && z > -15 && z < 16 ? 1 : 0;
      const dPath2 = Math.abs(z * 0.7 - x * 0.1) < 1.7 && x > -18 && x < 18 ? 1 : 0;
      if (dCenter < 4.5 || dPath1 || dPath2) {
        tmp.lerp(cTrail, 0.78);
      }

      // Pond shore sand
      const dPond = Math.hypot(x - POND.x, z - POND.z);
      if (dPond < POND.radius + 1.8) {
        tmp.lerp(cSand, 0.85);
      }

      // Zone dark-green grass foundation
      for (const zone of ZONES) {
        const dz = Math.hypot(x - zone.center.x, z - zone.center.z);
        if (dz < zone.radius) {
          tmp.lerp(cGrassPatch, 0.72 * (1 - dz / zone.radius));
        }
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  _buildPond() {
    const geo = new THREE.CircleGeometry(POND.radius + 0.4, 24);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.84,
    });
    this.pondMesh = new THREE.Mesh(geo, mat);
    this.pondMesh.position.set(POND.x, -0.35, POND.z);
    this.pondMesh.receiveShadow = true;
    this.group.add(this.pondMesh);
  }

  async _populateProps() {
    // Healing Shrine
    const shrine = await instantiateModel('/models/props/healing_shrine.glb', { targetHeight: 3.4 });
    const sy = getTerrainHeight(SHRINE_POS.x, SHRINE_POS.z);
    shrine.root.position.set(SHRINE_POS.x, sy, SHRINE_POS.z);
    this.group.add(shrine.root);
    this.obstacles.push({ x: SHRINE_POS.x, z: SHRINE_POS.z, radius: 1.85 });

    // Glowing heal beacon ring
    const ringGeo = new THREE.RingGeometry(2.3, 2.65, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff66a3,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
    });
    this.shrineRing = new THREE.Mesh(ringGeo, ringMat);
    this.shrineRing.position.set(SHRINE_POS.x, sy + 0.08, SHRINE_POS.z);
    this.group.add(this.shrineRing);

    // Tall grass tufts across the 4 zones
    for (const zone of ZONES) {
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + (i % 3) * 0.4;
        const dist = (0.22 + ((i * 37) % 100) / 135) * (zone.radius - 1.1);
        const gx = zone.center.x + Math.cos(ang) * dist;
        const gz = zone.center.z + Math.sin(ang) * dist;
        const gy = getTerrainHeight(gx, gz);
        const tuft = await instantiateModel('/models/props/tall_grass.glb', {
          targetHeight: 0.78 + (i % 3) * 0.1,
          castShadow: false,
        });
        tuft.root.position.set(gx, gy - 0.03, gz);
        tuft.root.rotation.y = ang * 1.7;
        this.group.add(tuft.root);
        this.grassTufts.push({ mesh: tuft.root, baseRotZ: 0, phase: i * 0.7, x: gx, z: gz });
      }
    }

    // Perimeter oaks & pines
    const treePlacements = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = 34 + (i % 3) * 3.5;
      treePlacements.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * r,
        pine: i % 2 === 0,
        scaleH: i % 2 === 0 ? 4.8 + (i % 3) * 0.6 : 4.2 + (i % 3) * 0.5,
      });
    }
    // Decorative inner trees (avoiding zones & shrine)
    const innerTrees = [
      { x: -8, z: -18, pine: false, scaleH: 4.3 },
      { x: 9, z: -20, pine: true, scaleH: 5.0 },
      { x: -24, z: 3, pine: false, scaleH: 4.5 },
      { x: 25, z: -2, pine: false, scaleH: 4.2 },
      { x: -3, z: 18, pine: false, scaleH: 4.4 },
      { x: 6, z: 24, pine: true, scaleH: 4.9 },
    ];
    for (const t of [...treePlacements, ...innerTrees]) {
      const url = t.pine ? '/models/props/tree_pine.glb' : '/models/props/tree_oak.glb';
      const tree = await instantiateModel(url, { targetHeight: t.scaleH });
      tree.root.position.set(t.x, getTerrainHeight(t.x, t.z) - 0.06, t.z);
      tree.root.rotation.y = (t.x + t.z) * 0.5;
      this.group.add(tree.root);
      this.obstacles.push({ x: t.x, z: t.z, radius: 1.05 });
    }

    // Scenic boulders
    const rocks = [
      { x: 10, z: -8, h: 1.25 },
      { x: -9, z: 6, h: 1.1 },
      { x: -21, z: 18, h: 1.55 },
      { x: 21, z: -18, h: 1.4 },
      { x: 15, z: 23, h: 1.15 },
      { x: -18, z: -16, h: 1.3 },
    ];
    for (const rk of rocks) {
      const rock = await instantiateModel('/models/props/rock_prop.glb', { targetHeight: rk.h });
      rock.root.position.set(rk.x, getTerrainHeight(rk.x, rk.z) - 0.05, rk.z);
      rock.root.rotation.y = rk.x * 0.8;
      this.group.add(rock.root);
      this.obstacles.push({ x: rk.x, z: rk.z, radius: rk.h * 0.72 });
    }
  }

  async _spawnTrainer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    this.trainerPos.set(0, getTerrainHeight(0, -3.2), -3.2);
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');
    this.group.add(this.trainer.root);
  }

  async _spawnWildCreatures() {
    const spawns = [
      { zone: ZONES[0], speciesId: 'bulbajoe', dx: -1.8, dz: 1.2 },
      { zone: ZONES[0], speciesId: 'voltajoe', dx: 2.2, dz: -1.6 },
      { zone: ZONES[0], speciesId: 'aerojoe', dx: 0.2, dz: 2.6 },
      { zone: ZONES[1], speciesId: 'pyrojoe', dx: -1.5, dz: -1.2 },
      { zone: ZONES[1], speciesId: 'bouldajoe', dx: 2.0, dz: 1.5 },
      { zone: ZONES[2], speciesId: 'aquajoe', dx: -1.2, dz: 1.8 },
      { zone: ZONES[2], speciesId: 'voltajoe', dx: 1.9, dz: -1.4 },
      { zone: ZONES[3], speciesId: 'bouldajoe', dx: -1.8, dz: -1.0 },
      { zone: ZONES[3], speciesId: 'aerojoe', dx: 1.8, dz: 1.4 },
    ];

    for (const sp of spawns) {
      await this._createWildInstance(sp.zone, sp.speciesId, sp.zone.center.x + sp.dx, sp.zone.center.z + sp.dz);
    }
  }

  async _createWildInstance(zone, speciesId, x, z) {
    const spec = SPECIES[speciesId];
    const inst = await instantiateModel(spec.modelUrl, { targetHeight: spec.targetHeight });
    const y = getTerrainHeight(x, z);
    inst.root.position.set(x, y, z);
    inst.play('Idle');
    this.group.add(inst.root);

    const level =
      zone.levelRange[0] + Math.floor(Math.random() * (zone.levelRange[1] - zone.levelRange[0] + 1));

    const wild = {
      zone,
      speciesId,
      level,
      inst,
      pos: new THREE.Vector3(x, y, z),
      home: new THREE.Vector3(zone.center.x, 0, zone.center.z),
      target: new THREE.Vector3(x, 0, z),
      waitTimer: 1 + Math.random() * 2.5,
      moving: false,
      respawnTimer: 0,
      alive: true,
    };
    this.wildCreatures.push(wild);
    return wild;
  }

  markWildDefeated(wildRef) {
    if (!wildRef) return;
    wildRef.alive = false;
    wildRef.inst.root.visible = false;
    wildRef.respawnTimer = 14.0;
  }

  _bindInput() {
    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      const code = e.code;
      this.keys.add(code);
      if (code === 'KeyF' && this.nearShrine) {
        this.callbacks.onHealAtShrine?.();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    const canvas = document.getElementById('game-canvas');
    if (canvas) {
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('pointerdown', (e) => {
        if (!this.active) return;
        if (e.button === 2 || e.button === 0) {
          this.draggingOrbit = true;
          this.lastPointerX = e.clientX;
        }
      });
      window.addEventListener('pointermove', (e) => {
        if (!this.active || !this.draggingOrbit) return;
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        this.cameraYaw -= dx * 0.0065;
      });
      window.addEventListener('pointerup', () => {
        this.draggingOrbit = false;
      });
    }
  }

  update(dt, elapsed) {
    if (!this.active || !this.trainer) return;

    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);

    // Camera Q / E orbit
    if (this.keys.has('KeyQ')) this.cameraYaw += dt * 1.9;
    if (this.keys.has('KeyE')) this.cameraYaw -= dt * 1.9;

    // Trainer movement
    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = sprinting ? 9.2 : 5.6;

    const camFwdX = -Math.sin(this.cameraYaw);
    const camFwdZ = -Math.cos(this.cameraYaw);
    const camRightX = Math.cos(this.cameraYaw);
    const camRightZ = -Math.sin(this.cameraYaw);

    let mx = camFwdX * forward + camRightX * strafe;
    let mz = camFwdZ * forward + camRightZ * strafe;
    const len = Math.hypot(mx, mz);

    if (len > 0.01) {
      mx /= len;
      mz /= len;

      const nx = this.trainerPos.x + mx * moveSpeed * dt;
      const nz = this.trainerPos.z + mz * moveSpeed * dt;
      const resolved = this._resolveCollisions(nx, nz, 0.52);
      const movedDist = Math.hypot(resolved.x - this.trainerPos.x, resolved.z - this.trainerPos.z);

      this.trainerPos.x = resolved.x;
      this.trainerPos.z = resolved.z;
      this.trainerPos.y = getTerrainHeight(this.trainerPos.x, this.trainerPos.z);

      const targetYaw = Math.atan2(mx, mz);
      let diff = targetYaw - this.trainerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.trainerYaw += diff * Math.min(1, dt * 14);

      this.trainer.play(sprinting ? 'Run' : 'Walk', { timeScale: sprinting ? 1.15 : 1.0 });

      // Check tall grass random encounter steps
      const zone = this._getZoneAt(this.trainerPos.x, this.trainerPos.z);
      if (zone && this.encounterCooldown <= 0) {
        this.grassStepAccum += movedDist;
        if (this.grassStepAccum > 5.8) {
          this.grassStepAccum = 0;
          if (Math.random() < 0.62) {
            const spId = zone.pool[Math.floor(Math.random() * zone.pool.length)];
            const lvl =
              zone.levelRange[0] + Math.floor(Math.random() * (zone.levelRange[1] - zone.levelRange[0] + 1));
            this.encounterCooldown = 3.0;
            this.callbacks.onTriggerEncounter?.(spId, lvl, null);
            return;
          }
        }
      } else {
        this.grassStepAccum = Math.max(0, this.grassStepAccum - dt * 1.5);
      }
    } else {
      this.trainer.play('Idle');
    }

    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.update(dt);

    // Grass gentle wind sway + rustle near trainer
    for (const g of this.grassTufts) {
      const dist = Math.hypot(g.x - this.trainerPos.x, g.z - this.trainerPos.z);
      const rustle = dist < 1.3 ? Math.sin(elapsed * 18 + g.phase) * 0.24 : 0;
      g.mesh.rotation.z = Math.sin(elapsed * 1.8 + g.phase) * 0.06 + rustle;
    }

    // Shrine proximity + ring pulse
    const shrineDist = Math.hypot(this.trainerPos.x - SHRINE_POS.x, this.trainerPos.z - SHRINE_POS.z);
    const wasNear = this.nearShrine;
    this.nearShrine = shrineDist < 3.6;
    if (this.nearShrine !== wasNear) {
      this.callbacks.onShrineProximity?.(this.nearShrine);
    }
    if (this.shrineRing) {
      const pulse = 1 + Math.sin(elapsed * 3.2) * 0.06;
      this.shrineRing.scale.set(pulse, pulse, 1);
    }

    // Update current zone label
    const activeZone = this._getZoneAt(this.trainerPos.x, this.trainerPos.z);
    const zoneLabel = activeZone
      ? activeZone.name
      : shrineDist < 7.5
      ? 'Healing Joe-Shrine'
      : 'Copolla Meadow';
    if (zoneLabel !== this.currentZoneName) {
      this.currentZoneName = zoneLabel;
      this.callbacks.onZoneChange?.(zoneLabel);
    }

    // Update wandering wild creatures & check direct collision
    let nearestWildLabel = null;
    let nearestDist = 999;

    for (const w of this.wildCreatures) {
      if (!w.alive) {
        w.respawnTimer -= dt;
        if (w.respawnTimer <= 0) {
          w.alive = true;
          w.pos.set(
            w.zone.center.x + (Math.random() - 0.5) * 3.6,
            0,
            w.zone.center.z + (Math.random() - 0.5) * 3.6
          );
          w.pos.y = getTerrainHeight(w.pos.x, w.pos.z);
          w.inst.root.position.copy(w.pos);
          w.inst.root.visible = true;
        }
        continue;
      }

      if (w.moving) {
        const dx = w.target.x - w.pos.x;
        const dz = w.target.z - w.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) {
          w.moving = false;
          w.waitTimer = 1.6 + Math.random() * 2.8;
          w.inst.play('Idle');
        } else {
          const spd = 1.65;
          w.pos.x += (dx / d) * spd * dt;
          w.pos.z += (dz / d) * spd * dt;
          w.pos.y = getTerrainHeight(w.pos.x, w.pos.z);
          w.inst.root.position.copy(w.pos);
          w.inst.root.rotation.y = Math.atan2(dx, dz);
          w.inst.play('Walk');
        }
      } else {
        w.waitTimer -= dt;
        w.inst.play('Idle');
        if (w.waitTimer <= 0) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.random() * (w.zone.radius - 1.4);
          w.target.set(w.zone.center.x + Math.cos(ang) * r, 0, w.zone.center.z + Math.sin(ang) * r);
          w.moving = true;
        }
      }
      w.inst.update(dt);

      const dTrainer = Math.hypot(w.pos.x - this.trainerPos.x, w.pos.z - this.trainerPos.z);
      if (dTrainer < 5.5 && dTrainer < nearestDist) {
        nearestDist = dTrainer;
        nearestWildLabel = `Wild ${SPECIES[w.speciesId].name} (Lv.${w.level})`;
      }
      if (dTrainer < 1.35 && this.encounterCooldown <= 0) {
        this.encounterCooldown = 3.0;
        this.callbacks.onTriggerEncounter?.(w.speciesId, w.level, w);
        return;
      }
    }

    this.callbacks.onNearbyCreature?.(nearestWildLabel);

    // Smooth third-person follow camera
    const camOffX = Math.sin(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffZ = Math.cos(this.cameraYaw) * Math.cos(this.cameraPitch) * this.cameraDist;
    const camOffY = Math.sin(this.cameraPitch) * this.cameraDist + 1.4;

    const desiredPos = new THREE.Vector3(
      this.trainerPos.x + camOffX,
      this.trainerPos.y + camOffY,
      this.trainerPos.z + camOffZ
    );
    this.camera.position.lerp(desiredPos, Math.min(1, dt * 8.5));
    this.camera.lookAt(this.trainerPos.x, this.trainerPos.y + 1.15, this.trainerPos.z);
  }

  _getZoneAt(x, z) {
    for (const zone of ZONES) {
      if (Math.hypot(x - zone.center.x, z - zone.center.z) <= zone.radius) {
        return zone;
      }
    }
    return null;
  }

  _resolveCollisions(x, z, playerRad) {
    let rx = Math.max(-33, Math.min(33, x));
    let rz = Math.max(-33, Math.min(33, z));

    // Keep out of deep pond water
    const pdx = rx - POND.x;
    const pdz = rz - POND.z;
    const pd = Math.hypot(pdx, pdz);
    const minPond = POND.radius + playerRad - 0.5;
    if (pd < minPond && pd > 1e-4) {
      rx = POND.x + (pdx / pd) * minPond;
      rz = POND.z + (pdz / pd) * minPond;
    }

    for (const obs of this.obstacles) {
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + playerRad;
      if (d < minD && d > 1e-4) {
        rx = obs.x + (dx / d) * minD;
        rz = obs.z + (dz / d) * minD;
      }
    }
    return { x: rx, z: rz };
  }
}
