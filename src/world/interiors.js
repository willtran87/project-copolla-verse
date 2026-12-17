import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import * as trainersMod from '../data/trainers.js';
import { audio } from '../engine/audio.js';

const {
  NPCS = {},
  TRAINERS = {},
  GYM_GUIDES = {},
  STORY_NPCS = [],
  formatTrainerName = (tr) => (typeof tr === 'string' ? tr : tr?.name || 'Trainer'),
} = trainersMod;

const STAGE_Y = 210;
const ROOM_SPACING_X = 40;
const PLAYER_RADIUS = 0.44;

const _boxGeoCache = new Map();
function getBoxGeo(w, h, d) {
  const key = `${w}_${h}_${d}`;
  let geo = _boxGeoCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(w, h, d);
    _boxGeoCache.set(key, geo);
  }
  return geo;
}

const _stdMatCache = new Map();
function getStdMat(color, roughness = 0.72) {
  const key = `${color}_${roughness}`;
  let mat = _stdMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({ color, roughness });
    _stdMatCache.set(key, mat);
  }
  return mat;
}

function buildWallAndFloorMats(floorColor, wallColor, trimColor) {
  return {
    floorMat: new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.85 }),
    wallMat: getStdMat(wallColor, 0.82),
    trimMat: getStdMat(trimColor, 0.72),
  };
}

const _checkeredCanvasCache = new Map();
function createCheckeredFloorTexture(colorA, colorB, cells = 8) {
  const key = `${colorA}_${colorB}_${cells}`;
  let canvas = _checkeredCanvasCache.get(key);
  if (!canvas) {
    const size = 256;
    canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const step = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? colorA : colorB;
        ctx.fillRect(x * step, y * step, step, step);
      }
    }
    _checkeredCanvasCache.set(key, canvas);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createWoodFloorTexture(plankA = '#c99660', plankB = '#b8824b', seam = '#8c5d30') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = r % 2 === 0 ? plankA : plankB;
    ctx.fillRect(0, r * rowH, size, rowH);
    ctx.fillStyle = seam;
    ctx.fillRect(0, r * rowH, size, 2);
    const offset = (r % 2) * 64;
    ctx.fillRect((offset + 128) % size, r * rowH, 2, rowH);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAlertSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(48, 48, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 48, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.78, 0.78, 0.78);
  sprite.renderOrder = 999;
  sprite.visible = false;
  return sprite;
}

export class InteriorManager {
  constructor(scene, camera, vfx, callbacks = {}) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.callbacks = callbacks || {};

    this.group = new THREE.Group();
    this.group.name = 'InteriorsGroup';
    this.group.visible = false;
    this.scene.add(this.group);

    this.rooms = new Map();
    this.active = false;
    this.activeRoomId = 'bedroom_2f';
    this.currentReturnDoorId = null;

    this.trainer = null;
    this.trainerPos = new THREE.Vector3(0, STAGE_Y, 0);
    this.trainerYaw = 0;

    this.keys = new Set();
    this.warpCooldown = 0;
    this.encounterCooldown = 0;
    this._trainerAlertPending = false;
    this._trainerApproach = null;
    this.currentPrompt = null;
    this._promptKey = '';
    this._boundListeners = false;
    this._camDesiredPos = new THREE.Vector3();

    this.state = {
      hasStarter: false,
      starterId: null,
      rivalStarterId: null,
      labRivalDone: false,
      defeatedTrainers: new Set(),
      badgeCount: null,
      playerName: 'JOE',
      rivalName: 'EVIL JOE',
    };

    // Room-specific dynamic references
    this._starterBalls = [];
    this._rivalLabEntity = null;
    this._glowMeshes = [];
  }

  async init() {
    await this._spawnPlayer();
    await this._buildAllRooms();
    this._bindInput();
  }

  async _spawnPlayer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');
    this.group.add(this.trainer.root);
  }

  setActive(isActive) {
    this.active = Boolean(isActive);
    this.group.visible = this.active;
    if (!this.active) {
      this.keys.clear();
      this.currentPrompt = null;
      this._promptKey = '';
      this._clearTrainerApproach();
    } else {
      this.encounterCooldown = Math.max(this.encounterCooldown, 0.35);
      for (const [id, room] of this.rooms.entries()) {
        room.group.visible = id === this.activeRoomId;
      }
      this._snapCamera();
      this._updateInteractionPrompt();
    }
  }

  syncState({
    hasStarter,
    starterId,
    rivalStarterId,
    labRivalDone,
    defeatedTrainers,
    badges,
    badgeCount,
    playerName,
    rivalName,
  } = {}) {
    if (typeof hasStarter === 'boolean') this.state.hasStarter = hasStarter;
    if (starterId !== undefined) this.state.starterId = starterId;
    if (rivalStarterId !== undefined) this.state.rivalStarterId = rivalStarterId;
    if (typeof labRivalDone === 'boolean') this.state.labRivalDone = labRivalDone;
    if (defeatedTrainers) {
      this.state.defeatedTrainers =
        defeatedTrainers instanceof Set ? new Set(defeatedTrainers) : new Set(defeatedTrainers);
    }
    if (typeof badgeCount === 'number' && Number.isFinite(badgeCount)) {
      this.state.badgeCount = Math.max(0, Math.floor(badgeCount));
    } else if (Array.isArray(badges)) {
      this.state.badgeCount = badges.length;
    } else if (badges instanceof Set) {
      this.state.badgeCount = badges.size;
    }
    if (typeof playerName === 'string' && playerName.trim()) {
      this.state.playerName = playerName.trim();
    }
    if (typeof rivalName === 'string' && rivalName.trim()) {
      this.state.rivalName = rivalName.trim();
    }

    // Update starter Joeballs on Prof. Joe's lab table
    for (const b of this._starterBalls) {
      if (!this.state.hasStarter) {
        b.inst.root.visible = true;
      } else {
        const pickedBySomeone =
          b.speciesId === this.state.starterId || b.speciesId === this.state.rivalStarterId;
        b.inst.root.visible = !pickedBySomeone;
      }
    }

    // Update Rival presence in Prof. Joe's Lab
    if (this._rivalLabEntity) {
      this._rivalLabEntity.inst.root.visible = !this.state.labRivalDone;
    }

    // Update defeated state for indoor trainers
    for (const room of this.rooms.values()) {
      for (const ent of room.entities) {
        if (ent.kind === 'trainer' && ent.trainer) {
          ent.defeated = this.state.defeatedTrainers.has(ent.trainer.id);
        }
      }
    }

    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  }

  getRoomLabel(roomId = this.activeRoomId) {
    const room = this.rooms.get(roomId);
    if (!room) return 'INDOORS';
    const safePlayer = (this.state.playerName || 'JOE').toUpperCase();
    const safeRival = (this.state.rivalName || 'EVIL JOE').toUpperCase();
    return room.labelTemplate
      .replace(/\{PLAYER\}/gi, safePlayer)
      .replace(/\{RIVAL\}/gi, safeRival);
  }

  getDefaultSpawn(roomId = this.activeRoomId) {
    const room = this.rooms.get(roomId);
    if (!room) return { x: 0, z: 0, yaw: 0 };
    const sp = room.spawns.default || { x: 0, z: 0, yaw: 0 };
    return {
      x: room.offsetX + sp.x,
      z: sp.z,
      yaw: sp.yaw ?? 0,
    };
  }

  getExitReturnDoorId() {
    return this.currentReturnDoorId || this.activeRoomId;
  }

  enterRoom(roomId, spawnKeyOrPos = 'default', returnDoorId = null) {
    const room = this.rooms.get(roomId);
    if (!room) {
      console.warn(`[InteriorManager] Unknown roomId: ${roomId}`);
      return {
        roomId: this.activeRoomId,
        label: this.getRoomLabel(),
        returnDoorId: this.getExitReturnDoorId(),
      };
    }

    const prevRoomId = this.activeRoomId;
    this.activeRoomId = roomId;

    if (returnDoorId) {
      this.currentReturnDoorId = returnDoorId;
    } else if (spawnKeyOrPos === 'keep' && prevRoomId === roomId && this.currentReturnDoorId) {
      // Preserve existing returnDoorId when resuming the same interior
    } else {
      this.currentReturnDoorId = roomId;
    }

    for (const [id, r] of this.rooms.entries()) {
      r.group.visible = id === roomId;
    }

    this.keys.clear();
    this._clearTrainerApproach();
    this.warpCooldown = 0.65;
    this.encounterCooldown = 0.65;

    let targetX;
    let targetZ;
    let targetYaw;

    if (spawnKeyOrPos === 'keep' && prevRoomId === roomId) {
      targetX = this.trainerPos.x;
      targetZ = this.trainerPos.z;
      targetYaw = this.trainerYaw;
    } else if (spawnKeyOrPos && typeof spawnKeyOrPos === 'object') {
      const rawX = Number(spawnKeyOrPos.x);
      const rawZ = Number(spawnKeyOrPos.z);
      const isWorldCoord =
        Number.isFinite(rawX) &&
        Math.abs(rawX - room.offsetX) <= room.halfW + 1.0;
      targetX = Number.isFinite(rawX)
        ? isWorldCoord
          ? rawX
          : room.offsetX + rawX
        : room.offsetX + (room.spawns.default?.x || 0);
      targetZ = Number.isFinite(rawZ) ? rawZ : room.spawns.default?.z || 0;
      targetYaw = Number.isFinite(Number(spawnKeyOrPos.yaw))
        ? Number(spawnKeyOrPos.yaw)
        : room.spawns.default?.yaw ?? Math.PI;
    } else {
      const key = typeof spawnKeyOrPos === 'string' ? spawnKeyOrPos : 'default';
      const sp = room.spawns[key] || room.spawns.default || { x: 0, z: 0, yaw: Math.PI };
      targetX = room.offsetX + sp.x;
      targetZ = sp.z;
      targetYaw = sp.yaw ?? Math.PI;
    }

    const resolved = this._resolveRoomCollisions(room, targetX, targetZ);
    this.trainerPos.set(resolved.x, STAGE_Y, resolved.z);
    this.trainerYaw = targetYaw;

    if (this.trainer) {
      this.trainer.root.position.copy(this.trainerPos);
      this.trainer.root.rotation.y = this.trainerYaw;
      this.trainer.play('Idle');
    }

    this._snapCamera();
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();

    const label = this.getRoomLabel(roomId);
    this.callbacks.onZoneChange?.(label);
    return { roomId, label, returnDoorId: this.currentReturnDoorId };
  }

  _snapCamera() {
    const px = this.trainerPos.x;
    const py = this.trainerPos.y;
    const pz = this.trainerPos.z;
    this.camera.position.set(px, py + 15.0, pz + 9.2);
    this.camera.lookAt(px, py + 0.5, pz - 0.2);
  }

  _bindInput() {
    if (this._boundListeners) return;
    this._boundListeners = true;

    window.addEventListener('keydown', (e) => {
      if (!this.active) return;
      this.keys.add(e.code);
      if (e.code === 'KeyF' && this.currentPrompt && !this._trainerAlertPending) {
        this.interact();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  _faceEntityTowardPlayer(ent) {
    if (!ent || !ent.inst?.root) return;
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return;
    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    const dx = lx - ent.x;
    const dz = lz - ent.z;
    if (dx * dx + dz * dz < 1e-6) return;
    const yaw = Math.atan2(dx, dz);
    ent.yaw = yaw;
    ent.inst.root.rotation.y = yaw;
  }

  _clearTrainerApproach() {
    if (this._trainerApproach?.ent) {
      const ent = this._trainerApproach.ent;
      if (ent.alertSprite) ent.alertSprite.visible = false;
      ent.alertTimer = 0;
      ent.inst?.play('Idle');
    }
    this._trainerApproach = null;
    this._trainerAlertPending = false;
  }

  _dispatchTrainerChallenge(ent) {
    if (!ent || !ent.trainer) return;
    const tr = ent.trainer;
    if (typeof this.callbacks.onTrainerChallenge === 'function') {
      this.callbacks.onTrainerChallenge(tr);
    } else if (typeof this.callbacks.onInteract === 'function') {
      this.callbacks.onInteract({
        kind: 'trainer',
        id: tr.id,
        label: `Challenge ${formatTrainerName(tr, this.state.rivalName)}`,
        trainer: tr,
        defeated: false,
      });
    } else {
      this.callbacks.onTriggerTrainerBattle?.(tr);
    }
  }

  _startIndoorTrainerAlert(room, ent, { approachToPlayer = true } = {}) {
    if (!room || !ent || !ent.trainer) return;
    this._trainerAlertPending = true;
    this.keys.clear();
    this.trainer?.play('Idle');

    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    const dx = lx - ent.x;
    const dz = lz - ent.z;
    if (dx * dx + dz * dz > 1e-4) {
      ent.yaw = Math.atan2(dx, dz);
      ent.inst.root.rotation.y = ent.yaw;
      this.trainerYaw = Math.atan2(-dx, -dz);
      if (this.trainer) this.trainer.root.rotation.y = this.trainerYaw;
    }

    if (ent.alertSprite) {
      ent.alertSprite.position.set(0, 2.15, 0);
      ent.alertSprite.visible = true;
    }
    ent.alertTimer = 3.0;
    ent.inst?.play('Idle');

    if (typeof this.callbacks.onTrainerSpotted === 'function') {
      this.callbacks.onTrainerSpotted(ent.trainer);
    } else {
      audio.playExclamation?.() ?? audio.playAlert?.() ?? audio.playEncounter?.();
    }

    const displayName = formatTrainerName(ent.trainer, this.state.rivalName);
    this.callbacks.onInteractionPrompt?.({
      kind: 'alert',
      id: ent.trainer.id,
      label: `! ${displayName} spotted you!`,
    });

    this._trainerApproach = {
      room,
      ent,
      phase: 'alert',
      timer: 0.48,
      walkTimer: 0,
      approachToPlayer,
    };
  }

  interact() {
    if (!this.active || !this.currentPrompt || this._trainerAlertPending) return;
    this.keys.clear();

    const room = this.rooms.get(this.activeRoomId);
    let matchedEnt = null;
    if (room) {
      const promptId = this.currentPrompt.id;
      matchedEnt = room.entities.find(
        (e) => e.id === promptId || e.trainer?.id === promptId
      );
      if (matchedEnt && matchedEnt.inst?.root && matchedEnt.kind !== 'starter_ball') {
        this._faceEntityTowardPlayer(matchedEnt);
      }
    }

    if (
      this.currentPrompt.kind === 'trainer' &&
      !this.currentPrompt.defeated &&
      matchedEnt?.trainer
    ) {
      const req = matchedEnt.trainer.requiresBadges;
      const hasBadges =
        !req ||
        (typeof this.state.badgeCount === 'number' && this.state.badgeCount >= req);
      if (hasBadges) {
        this._startIndoorTrainerAlert(room, matchedEnt, { approachToPlayer: false });
        return;
      }
    }

    if (this.currentPrompt.kind === 'lab_rival_trigger') {
      if (this.callbacks.onLabRivalChallenge) {
        this.callbacks.onLabRivalChallenge();
      } else if (this.callbacks.onInteract) {
        this.callbacks.onInteract({
          kind: 'trainer',
          id: 'rival_lab',
          trainer: this.currentPrompt.trainer || TRAINERS.rival_lab || null,
          defeated: false,
        });
      }
      return;
    }

    if (this.callbacks.onInteract) {
      this.callbacks.onInteract(this.currentPrompt);
    } else if (this.currentPrompt.kind === 'trainer' && !this.currentPrompt.defeated) {
      this.callbacks.onTriggerTrainerBattle?.(this.currentPrompt.trainer);
    }
  }

  update(dt, elapsed) {
    if (!this.active || !this.trainer) return;

    this.warpCooldown = Math.max(0, this.warpCooldown - dt);
    this.encounterCooldown = Math.max(0, this.encounterCooldown - dt);
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return;

    if (this._trainerApproach && this._trainerApproach.room?.id === room.id) {
      const ap = this._trainerApproach;
      const ent = ap.ent;
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      const dx = lx - ent.x;
      const dz = lz - ent.z;
      const dist = Math.hypot(dx, dz);

      if (ap.phase === 'alert') {
        ap.timer -= dt;
        if (ent.alertSprite) {
          ent.alertSprite.visible = true;
          ent.alertSprite.position.y = 2.18 + Math.abs(Math.sin(elapsed * 12)) * 0.14;
        }
        ent.inst?.update(dt);
        if (ap.timer <= 0) {
          ap.phase = ap.approachToPlayer && dist > 1.85 ? 'walk' : 'finish';
          ap.walkTimer = 0;
        }
      } else if (ap.phase === 'walk') {
        ap.walkTimer += dt;
        if (ent.alertSprite) {
          ent.alertSprite.visible = true;
          ent.alertSprite.position.y = 2.15;
        }
        const stopDist = 1.8;
        if (dist > stopDist + 0.05 && ap.walkTimer < 2.0) {
          const walkSpeed = 4.2;
          const step = Math.min(dist - stopDist, walkSpeed * dt);
          ent.x += (dx / dist) * step;
          ent.z += (dz / dist) * step;
          ent.yaw = Math.atan2(dx, dz);
          ent.inst.root.position.set(ent.x, 0, ent.z);
          ent.inst.root.rotation.y = ent.yaw;
          ent.inst.play('Walk');
          ent.inst.update(dt);
          if (ent.obstacleRef) {
            ent.obstacleRef.x = ent.x;
            ent.obstacleRef.z = ent.z;
          }
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        } else {
          ap.phase = 'finish';
        }
      }

      if (ap.phase === 'finish') {
        if (dist > 1e-4) {
          ent.yaw = Math.atan2(dx, dz);
          ent.inst.root.rotation.y = ent.yaw;
          this.trainerYaw = Math.atan2(-dx, -dz);
          this.trainer.root.rotation.y = this.trainerYaw;
        }
        if (ent.alertSprite) ent.alertSprite.visible = false;
        ent.alertTimer = 0;
        ent.inst?.play('Idle');
        this._trainerApproach = null;
        this._trainerAlertPending = false;
        this.encounterCooldown = 2.0;
        this._dispatchTrainerChallenge(ent);
        return;
      }
    }

    // Player movement (fixed North = -Z)
    let forward = 0;
    let strafe = 0;
    if (!this._trainerAlertPending) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const moveSpeed = sprinting ? 7.4 : 4.8;

    const mx = strafe;
    const mz = -forward;
    const len = Math.hypot(mx, mz);

    if (len > 0.01 && !this._trainerAlertPending) {
      const ux = mx / len;
      const uz = mz / len;
      const nx = this.trainerPos.x + ux * moveSpeed * dt;
      const nz = this.trainerPos.z + uz * moveSpeed * dt;

      const resolved = this._resolveRoomCollisions(room, nx, nz);
      const intendedDist = Math.hypot(nx - this.trainerPos.x, nz - this.trainerPos.z);
      const movedDist = Math.hypot(resolved.x - this.trainerPos.x, resolved.z - this.trainerPos.z);
      const blockedDist = Math.hypot(resolved.x - nx, resolved.z - nz);
      if (intendedDist > 0.001 && blockedDist > intendedDist * 0.55 && movedDist < intendedDist * 0.35) {
        audio.playBump?.();
      }
      this.trainerPos.set(resolved.x, STAGE_Y, resolved.z);

      const targetYaw = Math.atan2(ux, uz);
      let diff = targetYaw - this.trainerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.trainerYaw += diff * Math.min(1, dt * 20);

      this.trainer.play(sprinting ? 'Run' : 'Walk', {
        timeScale: sprinting ? 1.15 : 1.0,
      });
    } else {
      this.trainer.play('Idle');
    }

    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.update(dt);

    // Update animated entities inside active room
    for (const ent of room.entities) {
      if (ent.inst && ent.inst.root.visible) {
        ent.inst.update(dt);
      }
    }

    // Gentle pulse on glowing healing machine / neon / balls
    for (let i = 0; i < this._glowMeshes.length; i++) {
      const g = this._glowMeshes[i];
      if (g.roomId === this.activeRoomId && g.mesh.material) {
        g.mesh.material.emissiveIntensity = 0.55 + Math.sin(elapsed * 3.0 + i) * 0.25;
      }
    }

    // Check indoor trainer eye-contact sight
    if (this.warpCooldown <= 0 && this.encounterCooldown <= 0 && !this._trainerAlertPending) {
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      for (const ent of room.entities) {
        if (ent.kind !== 'trainer' || ent.defeated || !(ent.sightRange > 0)) continue;
        const dx = lx - ent.x;
        const dz = lz - ent.z;
        const distSq = dx * dx + dz * dz;
        if (distSq <= ent.sightRange * ent.sightRange && distSq > 0.49) {
          const d = Math.sqrt(distSq);
          const fx = Math.sin(ent.yaw || 0);
          const fz = Math.cos(ent.yaw || 0);
          const dot = (dx * fx + dz * fz) / d;
          if (dot > 0.72) {
            this._startIndoorTrainerAlert(room, ent, { approachToPlayer: true });
            return;
          }
        }
      }
    }

    // Check stair / exit warps
    if (this.warpCooldown <= 0 && !this._trainerAlertPending) {
      const lx = this.trainerPos.x - room.offsetX;
      const lz = this.trainerPos.z;
      for (const w of room.warps) {
        if (Math.hypot(lx - w.x, lz - w.z) < (w.radius || 0.78)) {
          this.keys.clear();
          this.warpCooldown = 0.7;
          if (w.exitToOverworld) {
            if (room.id === 'prof_lab') {
              if (!this.state.hasStarter) {
                this.trainerPos.z = Math.min(lz, w.z - 1.25);
                this.trainer.root.position.copy(this.trainerPos);
                this.trainer.play('Idle');
                this.callbacks.onLabNeedStarter?.();
                return;
              }
              if (this.state.hasStarter && !this.state.labRivalDone) {
                this.trainerPos.z = Math.min(lz, w.z - 1.25);
                this.trainer.root.position.copy(this.trainerPos);
                this.trainer.play('Idle');
                this.callbacks.onLabRivalChallenge?.();
                return;
              }
            }
            this.callbacks.onExitToOverworld?.(this.currentReturnDoorId || w.exitToOverworld);
            return;
          }
          if (w.warpTo) {
            this.callbacks.onRequestWarp?.({ toRoom: w.warpTo, spawnKey: w.spawnKey || 'default' });
            return;
          }
        }
      }
    }

    this._updateInteractionPrompt();

    // Smooth fixed overhead Pokémon camera
    this._camDesiredPos.set(
      this.trainerPos.x,
      this.trainerPos.y + 15.0,
      this.trainerPos.z + 9.2
    );
    this.camera.position.lerp(this._camDesiredPos, Math.min(1, dt * 10));
    this.camera.lookAt(
      this.trainerPos.x,
      this.trainerPos.y + 0.5,
      this.trainerPos.z - 0.2
    );
  }

  _updateInteractionPrompt() {
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return;

    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    const safePlayer = (this.state.playerName || 'JOE').toUpperCase();

    let best = null;
    let bestDist = 2.8;

    for (const ent of room.entities) {
      if (ent.inst && !ent.inst.root.visible) continue;
      if (ent.kind === 'starter_ball' && this.state.hasStarter) continue;

      const maxR = ent.interactRadius || bestDist;
      const d = Math.hypot(lx - ent.x, lz - ent.z);
      if (d < Math.min(bestDist, maxR)) {
        bestDist = d;

        if (ent.kind === 'starter_ball') {
          const spLabel = ent.speciesLabel || ent.speciesId;
          best = {
            kind: 'starter_ball',
            id: ent.id,
            speciesId: ent.speciesId,
            label: `Inspect ${spLabel} Joeball`,
          };
        } else if (ent.kind === 'rival_lab_npc') {
          if (this.state.hasStarter && !this.state.labRivalDone) {
            const rivalTrainer = TRAINERS.rival_lab || {
              id: 'rival_lab',
              name: '{RIVAL}',
              title: 'Rival',
              interiorId: 'prof_lab',
              usesRivalStarter: true,
              party: [{ speciesId: 'aquajoe', level: 5 }],
            };
            const rivalTitle = formatTrainerName(rivalTrainer, this.state.rivalName);
            best = {
              kind: 'lab_rival_trigger',
              id: 'rival_lab',
              label: `Battle ${rivalTitle}`,
              trainer: rivalTrainer,
            };
          } else {
            const rivalName = this.state.rivalName || 'EVIL JOE';
            best = {
              kind: 'npc',
              id: 'rival_lab_wait',
              label: `Talk to ${rivalName}`,
              npc: {
                id: 'rival_lab_wait',
                name: rivalName,
                dialogue: [
                  `${rivalName}: Heh! Gramps said to let you pick first, {PLAYER}. Go grab a Joeball off the table!`,
                ],
              },
            };
          }
        } else if (ent.kind === 'trainer' && ent.trainer) {
          const titleName = formatTrainerName(ent.trainer, this.state.rivalName);
          const defeated = this.state.defeatedTrainers.has(ent.trainer.id);
          best = {
            kind: 'trainer',
            id: ent.trainer.id,
            label: defeated ? `Talk to ${titleName}` : `Challenge ${titleName}`,
            trainer: ent.trainer,
            defeated,
          };
        } else if (ent.kind === 'gym_statue') {
          best = {
            kind: 'gym_statue',
            id: ent.id,
            gymId: ent.gymId,
            badgeId: ent.badgeId || null,
            leaderName: ent.leaderName,
            gymTitle: ent.gymTitle,
            lines: ent.lines,
            label: ent.label || 'Read Gym Statue',
          };
        } else if (ent.kind === 'gym_guide') {
          best = {
            kind: 'gym_guide',
            id: ent.id,
            gymId: ent.gymId,
            guide: ent.guide || null,
            label: ent.label || 'Talk to Gym Guide Joe',
          };
        } else {
          const rawLabel = ent.label || `Talk to ${ent.npc?.name || 'NPC'}`;
          best = {
            kind: ent.kind,
            id: ent.id,
            label: rawLabel
              .replace(/\{PLAYER\}/gi, safePlayer)
              .replace(/\{RIVAL\}/gi, (this.state.rivalName || 'EVIL JOE').toUpperCase()),
            npc: ent.npc || null,
            storyNpc: ent.storyNpc || (ent.kind === 'story_npc' ? ent.npc || null : null),
          };
        }
      }
    }

    const nextKey = best ? `${best.kind}:${best.id}:${best.defeated ? 1 : 0}` : '';
    if (nextKey !== this._promptKey) {
      this._promptKey = nextKey;
      this.currentPrompt = best;
      this.callbacks.onInteractionPrompt?.(best);
    }
  }

  _resolveRoomCollisions(room, wx, wz) {
    let lx = THREE.MathUtils.clamp(
      wx - room.offsetX,
      -room.halfW + PLAYER_RADIUS + 0.12,
      room.halfW - PLAYER_RADIUS - 0.12
    );
    let lz = THREE.MathUtils.clamp(
      wz,
      -room.halfD + PLAYER_RADIUS + 0.18,
      room.halfD - PLAYER_RADIUS - 0.08
    );

    // AABB box obstacles (furniture, counters, tables, shelves)
    for (const box of room.boxes) {
      const expandW = box.hw + PLAYER_RADIUS;
      const expandD = box.hd + PLAYER_RADIUS;
      const dx = lx - box.x;
      const dz = lz - box.z;
      if (Math.abs(dx) < expandW && Math.abs(dz) < expandD) {
        const overlapX = expandW - Math.abs(dx);
        const overlapZ = expandD - Math.abs(dz);
        if (overlapX < overlapZ) {
          lx = box.x + (dx >= 0 ? expandW : -expandW);
        } else {
          lz = box.z + (dz >= 0 ? expandD : -expandD);
        }
      }
    }

    // Circular obstacles (NPCs, pillars, statues)
    for (const c of room.circles) {
      if (c.checkVisible && !c.checkVisible()) continue;
      const dx = lx - c.x;
      const dz = lz - c.z;
      const d = Math.hypot(dx, dz);
      const minD = c.radius + PLAYER_RADIUS;
      if (d < minD && d > 1e-4) {
        lx = c.x + (dx / d) * minD;
        lz = c.z + (dz / d) * minD;
      }
    }

    lx = THREE.MathUtils.clamp(
      lx,
      -room.halfW + PLAYER_RADIUS + 0.12,
      room.halfW - PLAYER_RADIUS - 0.12
    );
    lz = THREE.MathUtils.clamp(
      lz,
      -room.halfD + PLAYER_RADIUS + 0.18,
      room.halfD - PLAYER_RADIUS - 0.08
    );

    return { x: room.offsetX + lx, z: lz };
  }

  // ---------- Room Shell & Furniture Builders ----------

  _createRoomShell(id, index, labelTemplate, halfW, halfD, { floorTex, floorColor, wallColor, trimColor }) {
    const offsetX = index * ROOM_SPACING_X;
    const grp = new THREE.Group();
    grp.name = `Room_${id}`;
    grp.position.set(offsetX, STAGE_Y, 0);
    grp.visible = false;
    this.group.add(grp);

    const { floorMat, wallMat, trimMat } = buildWallAndFloorMats(
      floorColor || 0xf8fafc,
      wallColor || 0xf1f5f9,
      trimColor || 0x475569
    );
    if (floorTex) {
      floorTex.repeat.set(Math.max(2, Math.round(halfW)), Math.max(2, Math.round(halfD)));
      floorMat.map = floorTex;
      floorMat.color.setHex(0xffffff);
    }

    // Dark void plinth beneath room
    const basePlinth = new THREE.Mesh(
      getBoxGeo(halfW * 2 + 0.8, 0.4, halfD * 2 + 0.8),
      getStdMat(0x0f172a, 0.95)
    );
    basePlinth.position.y = -0.22;
    grp.add(basePlinth);

    // Floor
    const floor = new THREE.Mesh(getBoxGeo(halfW * 2, 0.08, halfD * 2), floorMat);
    floor.position.y = -0.04;
    floor.receiveShadow = true;
    grp.add(floor);

    // North, West, East walls (South left open for unobstructed camera)
    const wallH = 2.8;
    const wallThick = 0.28;

    const northWall = new THREE.Mesh(
      getBoxGeo(halfW * 2 + wallThick * 2, wallH, wallThick),
      wallMat
    );
    northWall.position.set(0, wallH * 0.5, -halfD - wallThick * 0.5);
    northWall.castShadow = true;
    northWall.receiveShadow = true;
    grp.add(northWall);

    const northTrim = new THREE.Mesh(
      getBoxGeo(halfW * 2 + wallThick * 2, 0.18, wallThick + 0.06),
      trimMat
    );
    northTrim.position.set(0, 0.09, -halfD - wallThick * 0.5);
    grp.add(northTrim);

    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(
        getBoxGeo(wallThick, wallH, halfD * 2),
        wallMat
      );
      sideWall.position.set(side * (halfW + wallThick * 0.5), wallH * 0.5, 0);
      sideWall.castShadow = true;
      sideWall.receiveShadow = true;
      grp.add(sideWall);

      const sideTrim = new THREE.Mesh(
        getBoxGeo(wallThick + 0.06, 0.18, halfD * 2),
        trimMat
      );
      sideTrim.position.set(side * (halfW + wallThick * 0.5), 0.09, 0);
      grp.add(sideTrim);
    }

    const room = {
      id,
      index,
      offsetX,
      labelTemplate,
      halfW,
      halfD,
      group: grp,
      boxes: [],
      circles: [],
      entities: [],
      warps: [],
      spawns: { default: { x: 0, z: halfD - 1.3, yaw: Math.PI } },
    };
    this.rooms.set(id, room);
    return room;
  }

  _addBoxProp(room, x, z, w, h, d, color, { collide = true, emissive = null, yOffset = 0 } = {}) {
    const mat =
      emissive !== null
        ? new THREE.MeshStandardMaterial({
            color,
            roughness: 0.72,
            emissive,
            emissiveIntensity: 0.6,
          })
        : getStdMat(color, 0.72);
    const mesh = new THREE.Mesh(getBoxGeo(w, h, d), mat);
    mesh.position.set(x, yOffset + h * 0.5, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    room.group.add(mesh);
    if (collide) {
      room.boxes.push({ x, z, hw: w * 0.5, hd: d * 0.5 });
    }
    return mesh;
  }

  _addRug(room, x, z, w, d, color, borderColor = 0xfef3c7) {
    const border = new THREE.Mesh(
      getBoxGeo(w + 0.22, 0.02, d + 0.22),
      getStdMat(borderColor, 0.9)
    );
    border.position.set(x, 0.01, z);
    border.receiveShadow = true;
    room.group.add(border);

    const rug = new THREE.Mesh(
      getBoxGeo(w, 0.03, d),
      getStdMat(color, 0.92)
    );
    rug.position.set(x, 0.015, z);
    rug.receiveShadow = true;
    room.group.add(rug);
  }

  _addExitOrStairMat(room, x, z, { isStairs = false, stairsUp = false, ...warpConfig }) {
    const matColor = isStairs ? 0xf59e0b : 0xdc2626;
    const border = new THREE.Mesh(
      getBoxGeo(1.42, 0.03, 0.95),
      getStdMat(0xf8fafc, 0.85)
    );
    border.position.set(x, 0.015, z);
    border.receiveShadow = true;
    room.group.add(border);

    const fill = new THREE.Mesh(
      getBoxGeo(1.18, 0.04, 0.72),
      new THREE.MeshStandardMaterial({
        color: matColor,
        emissive: isStairs ? 0xb45309 : 0x991b1b,
        emissiveIntensity: 0.28,
        roughness: 0.8,
      })
    );
    fill.position.set(x, 0.02, z);
    room.group.add(fill);

    if (isStairs) {
      const stepMat = getStdMat(0x92400e, 0.8);
      for (let s = 0; s < 4; s++) {
        const h = stairsUp ? 0.16 + s * 0.18 : 0.7 - s * 0.16;
        const step = new THREE.Mesh(getBoxGeo(1.15, h, 0.24), stepMat);
        step.position.set(x, h * 0.5, z - 0.72 + s * 0.24);
        step.castShadow = true;
        step.receiveShadow = true;
        room.group.add(step);
      }
      const rail = new THREE.Mesh(
        getBoxGeo(0.1, 0.75, 1.0),
        getStdMat(0x78350f, 0.75)
      );
      rail.position.set(x + 0.58, 0.45, z - 0.35);
      room.group.add(rail);
    }

    room.warps.push({ x, z, radius: 0.8, ...warpConfig });
  }

  async _addNpcEntity(room, { id, kind, npc, x, z, yaw = 0, label, interactRadius = 2.6, collide = true, gymId = null, guide = null }) {
    const inst = await instantiateModel(npc.modelUrl || '/models/npcs/prof_copolla.glb', {
      targetHeight: 1.6,
      fallbackColor: 0x38bdf8,
    });
    inst.root.position.set(x, 0, z);
    inst.root.rotation.y = yaw;
    inst.play('Idle');
    room.group.add(inst.root);
    if (collide) {
      room.circles.push({ x, z, radius: 0.52 });
    }
    const ent = { id, kind, npc, inst, x, z, interactRadius, label, gymId, guide };
    room.entities.push(ent);
    return ent;
  }

  async _addTrainerEntity(room, trainer, { x, z, yaw = 0, interactRadius = 2.6 }) {
    const inst = await instantiateModel(trainer.modelUrl || '/models/npcs/trainer_scout.glb', {
      targetHeight: 1.62,
      fallbackColor: 0xf43f5e,
    });
    inst.root.position.set(x, 0, z);
    inst.root.rotation.y = yaw;
    inst.play('Idle');
    room.group.add(inst.root);

    const alertSprite = createAlertSprite();
    alertSprite.position.set(0, 2.15, 0);
    inst.root.add(alertSprite);

    const obstacleRef = { x, z, radius: 0.54 };
    room.circles.push(obstacleRef);
    const ent = {
      id: trainer.id,
      kind: 'trainer',
      trainer,
      inst,
      alertSprite,
      alertTimer: 0,
      obstacleRef,
      x,
      z,
      yaw,
      sightRange: typeof trainer.sightRange === 'number' ? trainer.sightRange : 0,
      interactRadius,
      defeated: this.state.defeatedTrainers.has(trainer.id),
    };
    room.entities.push(ent);
    return ent;
  }

  async _addTrainerById(room, trainerId, opts, fallback = {}) {
    const trainer = TRAINERS[trainerId] || {
      id: trainerId,
      name: fallback.name || trainerId,
      title: fallback.title || 'Trainer',
      interiorId: room.id,
      modelUrl: fallback.modelUrl || '/models/npcs/trainer_scout.glb',
      party: fallback.party || [],
      dialogueBefore: fallback.dialogueBefore || ['Let us battle!'],
      dialogueAfter: fallback.dialogueAfter || ['Well fought!'],
    };
    return this._addTrainerEntity(room, trainer, opts);
  }

  _addComputerProp(room, x, z, screenColor = 0x38bdf8) {
    // Desk
    this._addBoxProp(room, x, z, 1.35, 0.72, 0.85, 0x92400e);
    // Monitor housing
    this._addBoxProp(room, x, z - 0.1, 0.72, 0.54, 0.45, 0xe2e8f0, { collide: false, yOffset: 0.72 });
    // Glowing screen
    const scr = this._addBoxProp(room, x, z + 0.13, 0.56, 0.36, 0.04, screenColor, {
      collide: false,
      emissive: screenColor,
      yOffset: 0.82,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: scr });
  }

  _addBookshelf(room, x, z, width = 1.6) {
    this._addBoxProp(room, x, z, width, 1.9, 0.65, 0x78350f);
    const colors = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15];
    for (let i = 0; i < 4; i++) {
      this._addBoxProp(
        room,
        x - width * 0.3 + i * (width * 0.2),
        z + 0.28,
        0.18,
        0.38,
        0.12,
        colors[i % colors.length],
        { collide: false, yOffset: 1.05 }
      );
    }
  }

  _addTvProp(room, x, z) {
    this._addBoxProp(room, x, z, 1.3, 0.52, 0.7, 0x475569);
    this._addBoxProp(room, x, z - 0.06, 0.96, 0.68, 0.44, 0x1e293b, { collide: false, yOffset: 0.52 });
    const scr = this._addBoxProp(room, x, z + 0.17, 0.78, 0.48, 0.04, 0x60a5fa, {
      collide: false,
      emissive: 0x3b82f6,
      yOffset: 0.62,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: scr });
    // Retro SNES console in front
    this._addBoxProp(room, x + 0.15, z + 0.55, 0.46, 0.12, 0.36, 0xd1d5db, { collide: false });
  }

  _addSlotMachineProp(room, x, z, bodyColor) {
    this._addBoxProp(room, x, z, 0.95, 1.65, 0.85, bodyColor);
    const screen = this._addBoxProp(room, x, z + 0.43, 0.72, 0.46, 0.05, 0xfef08a, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.9,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: screen });
    // Top jackpot light
    this._addBoxProp(room, x, z, 0.34, 0.22, 0.34, 0xfacc15, {
      collide: false,
      emissive: 0xeab308,
      yOffset: 1.65,
    });
  }

  _addGymStatue(room, x, z, gymId, pillarColor, { badgeId = null, leaderName, gymTitle, lines } = {}) {
    this._addBoxProp(room, x, z, 0.85, 0.5, 0.85, 0x64748b);
    this._addBoxProp(room, x, z, 0.58, 1.2, 0.58, pillarColor, { collide: false, yOffset: 0.5 });
    const crest = this._addBoxProp(room, x, z + 0.3, 0.34, 0.34, 0.06, 0xfacc15, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.9,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: crest });
    room.entities.push({
      id: `statue_${gymId}`,
      kind: 'gym_statue',
      gymId,
      badgeId,
      leaderName,
      gymTitle,
      lines,
      x,
      z,
      interactRadius: 2.0,
      label: leaderName ? `Read Gym Statue (${leaderName})` : 'Read Gym Statue',
    });
  }

  // ---------- Build All 19 Kanto Interiors ----------

  async _buildAllRooms() {
    await this._buildBedroom2F(0);
    await this._buildHouse1F(1);
    await this._buildProfLab(2);
    await this._buildJoeCenter(3);
    await this._buildJoeMart(4);
    await this._buildJoeCorner(5);
    await this._buildKantoGyms(6);
    await this._buildIndigoLeague(14);
    await this._buildRivalHouse(15);
    await this._buildPokemonTower(16);
    await this._buildSilphCo(17);
    await this._buildPokemonMansion(18);
  }

  async _buildBedroom2F(idx) {
    const room = this._createRoomShell('bedroom_2f', idx, "{PLAYER}'S ROOM 2F", 4.6, 4.0, {
      floorTex: createWoodFloorTexture('#d4a373', '#c6915f', '#8d5b32'),
      wallColor: 0xfef9ef,
      trimColor: 0xb45309,
    });
    room.spawns = {
      default: { x: 0, z: 0.4, yaw: 0 },
      stairs: { x: 2.2, z: -2.0, yaw: -Math.PI * 0.5 },
    };

    // Center rug
    this._addRug(room, 0, 0.4, 3.2, 2.4, 0xdc2626, 0xfde68a);

    // Bed in NW corner
    this._addBoxProp(room, -3.3, -2.5, 1.5, 0.46, 2.2, 0x78350f);
    this._addBoxProp(room, -3.3, -2.4, 1.32, 0.16, 1.95, 0xef4444, { collide: false, yOffset: 0.46 });
    this._addBoxProp(room, -3.3, -3.15, 1.15, 0.18, 0.48, 0xf8fafc, { collide: false, yOffset: 0.56 });

    // Desk + PC
    this._addComputerProp(room, -1.2, -3.2, 0x38bdf8);
    room.entities.push({
      id: 'bedroom_pc',
      kind: 'bedroom_pc',
      x: -1.2,
      z: -3.0,
      interactRadius: 2.1,
      label: "Check {PLAYER}'s PC",
    });

    // TV + SNES
    this._addTvProp(room, 1.1, -3.2);
    room.entities.push({
      id: 'bedroom_tv',
      kind: 'bedroom_tv',
      x: 1.1,
      z: -2.9,
      interactRadius: 2.1,
      label: 'Check SNES & TV',
    });

    // Potted plant in SW corner
    this._addBoxProp(room, -3.6, 2.8, 0.72, 0.48, 0.72, 0xb45309);
    this._addBoxProp(room, -3.6, 2.8, 0.85, 0.75, 0.85, 0x16a34a, { collide: false, yOffset: 0.48 });

    // Stairs Down to 1F
    this._addExitOrStairMat(room, 3.4, -2.6, {
      isStairs: true,
      stairsUp: false,
      warpTo: 'house_1f',
      spawnKey: 'stairs',
    });
  }

  async _buildHouse1F(idx) {
    const room = this._createRoomShell('house_1f', idx, "{PLAYER}'S HOUSE 1F", 5.0, 4.4, {
      floorTex: createWoodFloorTexture('#ddb892', '#cfa37b', '#9c6644'),
      wallColor: 0xfdf6e3,
      trimColor: 0x92400e,
    });
    room.spawns = {
      default: { x: 0, z: 2.4, yaw: Math.PI },
      stairs: { x: 2.3, z: -2.3, yaw: -Math.PI * 0.5 },
    };

    // Living rug + Dining table & chairs
    this._addRug(room, 0, -0.3, 3.6, 2.8, 0x2563eb, 0xfef3c7);
    this._addBoxProp(room, 0, -0.3, 1.9, 0.72, 1.25, 0x78350f);
    this._addBoxProp(room, -1.25, -0.3, 0.5, 0.48, 0.65, 0xb45309);
    this._addBoxProp(room, 1.25, -0.3, 0.5, 0.48, 0.65, 0xb45309);

    // Kitchenette / TV north wall
    this._addBookshelf(room, -3.6, -3.7, 1.7);
    this._addTvProp(room, 0, -3.7);

    // Mama Joe NPC
    await this._addNpcEntity(room, {
      id: 'mom',
      kind: 'mom',
      npc: NPCS.mom,
      x: -2.5,
      z: -1.1,
      yaw: 0.45,
      label: 'Talk to Mama Joe (Heal Party)',
      interactRadius: 2.5,
    });

    // Stairs Up to 2F
    this._addExitOrStairMat(room, 3.6, -3.0, {
      isStairs: true,
      stairsUp: true,
      warpTo: 'bedroom_2f',
      spawnKey: 'stairs',
    });

    // South Exit Mat to Copolla Town
    this._addExitOrStairMat(room, 0, 3.8, {
      exitToOverworld: 'house_1f',
    });
  }

  async _buildProfLab(idx) {
    const room = this._createRoomShell('prof_lab', idx, "PROF. JOE'S LAB", 6.2, 5.8, {
      floorTex: createCheckeredFloorTexture('#e2e8f0', '#cbd5e1', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x334155,
    });
    room.spawns = {
      default: { x: 0, z: 3.6, yaw: Math.PI },
    };

    // Bookshelves & Lab Research PC
    this._addBookshelf(room, -4.4, -5.0, 2.0);
    this._addBookshelf(room, 4.4, -5.0, 2.0);
    this._addComputerProp(room, -4.3, -2.5, 0x22d3ee);
    room.entities.push({
      id: 'lab_pc',
      kind: 'npc',
      x: -4.3,
      z: -2.3,
      interactRadius: 2.2,
      label: 'Inspect Lab Research PC',
      npc: {
        id: 'lab_pc',
        name: 'Lab Research PC',
        dialogue: [
          "There's an e-mail message on Prof. Joe's screen!",
          '"Calling all Copollamon Trainers! The elite Trainers of the Copollamon League await at Indigo Plateau!"',
        ],
      },
    });

    // Center lab runner rug
    this._addRug(room, 0, 1.4, 2.6, 5.2, 0x0ea5e9, 0xe0f2fe);

    // Prof. Joe
    await this._addNpcEntity(room, {
      id: 'prof_copolla',
      kind: 'professor',
      npc: NPCS.prof_copolla,
      x: 0,
      z: -3.8,
      yaw: 0,
      label: 'Talk to Prof. Joe',
      interactRadius: 2.8,
    });

    // Starter Table with 3 interactive 3D Joeballs
    this._addBoxProp(room, 2.4, -2.0, 2.8, 0.78, 1.15, 0xe2e8f0);
    this._addBoxProp(room, 2.4, -2.0, 2.9, 0.08, 1.24, 0x475569, { collide: false, yOffset: 0.76 });

    const starters = [
      { speciesId: 'bulbajoe', speciesLabel: 'Bulbajoe', x: 1.55, z: -2.0, fallback: 0x22c55e },
      { speciesId: 'pyrojoe', speciesLabel: 'Charjoe', x: 2.4, z: -2.0, fallback: 0xef4444 },
      { speciesId: 'aquajoe', speciesLabel: 'Squirtjoe', x: 3.25, z: -2.0, fallback: 0x3b82f6 },
    ];
    for (const s of starters) {
      const ballInst = await instantiateModel('/models/joeball.glb', {
        targetHeight: 0.42,
        fallbackColor: s.fallback,
      });
      ballInst.root.position.set(s.x, 0.84, s.z);
      room.group.add(ballInst.root);

      const ballEnt = {
        id: `ball_${s.speciesId}`,
        kind: 'starter_ball',
        speciesId: s.speciesId,
        speciesLabel: s.speciesLabel,
        inst: ballInst,
        x: s.x,
        z: s.z,
        interactRadius: 2.0,
      };
      room.entities.push(ballEnt);
      this._starterBalls.push(ballEnt);
    }

    // Rival in Lab (visible only before labRivalDone)
    const rivalInst = await instantiateModel(TRAINERS.rival_lab?.modelUrl || '/models/npcs/rival.glb', {
      targetHeight: 1.62,
      fallbackColor: 0xf43f5e,
    });
    rivalInst.root.position.set(-2.2, 0, 1.4);
    rivalInst.root.rotation.y = 0.45;
    rivalInst.play('Idle');
    rivalInst.root.visible = !this.state.labRivalDone;
    room.group.add(rivalInst.root);

    room.circles.push({
      x: -2.2,
      z: 1.4,
      radius: 0.54,
      checkVisible: () => !this.state.labRivalDone,
    });

    this._rivalLabEntity = {
      id: 'rival_lab',
      kind: 'rival_lab_npc',
      inst: rivalInst,
      x: -2.2,
      z: 1.4,
      interactRadius: 2.5,
    };
    room.entities.push(this._rivalLabEntity);

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 5.1, {
      exitToOverworld: 'prof_lab',
    });
  }

  async _buildJoeCenter(idx) {
    const room = this._createRoomShell('joe_center', idx, 'COPOLLA JOE-CENTER', 6.2, 5.2, {
      floorTex: createCheckeredFloorTexture('#fff1f2', '#ffe4e6', 10),
      wallColor: 0xfef2f2,
      trimColor: 0xe11d48,
    });
    room.spawns = {
      default: { x: 0, z: 3.1, yaw: Math.PI },
    };

    // Pokéball floor emblem rug
    this._addRug(room, 0, 0.3, 2.8, 2.8, 0xf43f5e, 0xffffff);

    // Healing Counter & 6-ball machine
    this._addBoxProp(room, 0, -2.7, 3.6, 0.92, 0.95, 0xf43f5e);
    this._addBoxProp(room, 0, -2.7, 3.7, 0.1, 1.02, 0xffffff, { collide: false, yOffset: 0.9 });
    this._addBoxProp(room, -1.6, -4.4, 1.3, 1.15, 0.75, 0xe2e8f0);
    for (let i = 0; i < 6; i++) {
      const bx = -1.9 + (i % 3) * 0.3;
      const bz = -4.25 - Math.floor(i / 3) * 0.28;
      const orb = this._addBoxProp(room, bx, bz, 0.16, 0.16, 0.16, 0xfef08a, {
        collide: false,
        emissive: 0xfacc15,
        yOffset: 1.18,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: orb });
    }

    // Nurse Joe behind counter
    await this._addNpcEntity(room, {
      id: 'nurse_joe',
      kind: 'heal',
      npc: NPCS.nurse_joe,
      x: 0,
      z: -3.7,
      yaw: 0,
      label: 'Heal Party (Nurse Joe)',
      interactRadius: 3.0,
    });

    // PC Terminal beside counter
    this._addComputerProp(room, 3.9, -3.7, 0x38bdf8);
    room.entities.push({
      id: 'pc_terminal',
      kind: 'pc_terminal',
      x: 3.9,
      z: -3.4,
      interactRadius: 2.3,
      label: 'Open Copolla PC Terminal',
    });

    // Trader Joe & Daycare Joe
    await this._addNpcEntity(room, {
      id: 'trader_joe',
      kind: 'trade',
      npc: NPCS.trader_joe,
      x: -3.8,
      z: -0.2,
      yaw: Math.PI * 0.5,
      label: 'Trade with Trader Joe',
      interactRadius: 2.4,
    });
    await this._addNpcEntity(room, {
      id: 'daycare_host',
      kind: 'daycare',
      npc: NPCS.daycare_host,
      x: 3.8,
      z: 0.4,
      yaw: -Math.PI * 0.5,
      label: 'Visit Joe-Daycare (Daycare Joe)',
      interactRadius: 2.4,
    });

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 4.5, {
      exitToOverworld: 'joe_center',
    });
  }

  async _buildJoeMart(idx) {
    const room = this._createRoomShell('joe_mart', idx, 'COPOLLA JOE-MART', 5.2, 4.6, {
      floorTex: createCheckeredFloorTexture('#eff6ff', '#dbeafe', 10),
      wallColor: 0xf8fafc,
      trimColor: 0x2563eb,
    });
    room.spawns = {
      default: { x: 0, z: 2.6, yaw: Math.PI },
    };

    // Mart Counter (L-shaped)
    this._addBoxProp(room, -2.2, -1.6, 0.85, 0.92, 2.8, 0x2563eb);
    this._addBoxProp(room, -3.5, -2.8, 2.4, 0.92, 0.85, 0x2563eb);

    // Clerk Joe
    await this._addNpcEntity(room, {
      id: 'mart_clerk',
      kind: 'shop',
      npc: NPCS.mart_clerk,
      x: -3.4,
      z: -1.5,
      yaw: Math.PI * 0.5,
      label: 'Shop with Clerk Joe',
      interactRadius: 3.0,
    });

    // Product Shelves
    for (const [sx, sz] of [
      [1.8, -2.4],
      [2.6, 0.4],
    ]) {
      this._addBoxProp(room, sx, sz, 2.4, 1.45, 0.85, 0x475569);
      this._addBoxProp(room, sx - 0.6, sz + 0.36, 0.5, 0.36, 0.14, 0xef4444, {
        collide: false,
        yOffset: 0.95,
      });
      this._addBoxProp(room, sx + 0.5, sz + 0.36, 0.5, 0.36, 0.14, 0x22c55e, {
        collide: false,
        yOffset: 0.95,
      });
    }

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 3.9, {
      exitToOverworld: 'joe_mart',
    });
  }

  async _buildJoeCorner(idx) {
    const room = this._createRoomShell('joe_corner', idx, 'JOE-CORNER ARCADE', 5.8, 4.8, {
      floorTex: createCheckeredFloorTexture('#991b1b', '#7f1d1d', 10),
      wallColor: 0x3b0764,
      trimColor: 0xfacc15,
    });
    room.spawns = {
      default: { x: 0, z: 2.8, yaw: Math.PI },
    };

    // Gold runner carpet
    this._addRug(room, 0, 0.3, 4.6, 1.6, 0xb91c1c, 0xfacc15);

    // 4 Colorful 3D Slot Machine cabinets
    const machines = [
      { x: -2.7, z: -2.1, color: 0xef4444 },
      { x: -0.9, z: -2.1, color: 0x3b82f6 },
      { x: 0.9, z: -2.1, color: 0x22c55e },
      { x: 2.7, z: -2.1, color: 0xa855f7 },
    ];
    for (let i = 0; i < machines.length; i++) {
      const m = machines[i];
      this._addSlotMachineProp(room, m.x, m.z, m.color);
      room.entities.push({
        id: `slot_machine_${i}`,
        kind: 'slots',
        x: m.x,
        z: m.z + 0.45,
        interactRadius: 1.9,
        label: 'Play Joe-Corner Slots',
      });
    }

    // Dealer Joe
    await this._addNpcEntity(room, {
      id: 'arcade_host',
      kind: 'slots',
      npc: NPCS.arcade_host,
      x: -3.8,
      z: 1.2,
      yaw: Math.PI * 0.5,
      label: 'Play Joe-Corner Slots (Dealer Joe)',
      interactRadius: 2.4,
    });

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 4.1, {
      exitToOverworld: 'joe_corner',
    });
  }

  async _buildKantoGyms(startIdx) {
    const gymConfigs = [
      {
        id: 'pewter_gym',
        title: 'PEWTER GYM',
        badgeId: 'boulder_badge',
        jrId: 'pewter_jr',
        leaderId: 'gym_pewter',
        fallbackLeader: 'Brock Joe',
        floorA: '#a8a29e',
        floorB: '#78716c',
        wallColor: 0xf5f5f4,
        trimColor: 0x57534e,
        carpetColor: 0x78716c,
        carpetBorder: 0xd6d3d1,
        podiumColor: 0x44403c,
        statueColor: 0x78716c,
        jrPos: { x: -1.5, z: 0.6, yaw: 0.45 },
        propStyle: 'boulders',
      },
      {
        id: 'cerulean_gym',
        title: 'CERULEAN GYM',
        badgeId: 'cascade_badge',
        jrId: 'cerulean_jr',
        leaderId: 'gym_cerulean',
        fallbackLeader: 'Misty Joe',
        floorA: '#bae6fd',
        floorB: '#7dd3fc',
        wallColor: 0xf0f9ff,
        trimColor: 0x0284c7,
        carpetColor: 0x0284c7,
        carpetBorder: 0xe0f2fe,
        podiumColor: 0x0369a1,
        statueColor: 0x0ea5e9,
        jrPos: { x: 1.5, z: 0.6, yaw: -0.45 },
        propStyle: 'pool',
      },
      {
        id: 'vermilion_gym',
        title: 'VERMILION GYM',
        badgeId: 'thunder_badge',
        jrId: 'vermilion_jr',
        leaderId: 'gym_vermilion',
        fallbackLeader: 'Lt. Joe',
        floorA: '#334155',
        floorB: '#1e293b',
        wallColor: 0x422006,
        trimColor: 0xf59e0b,
        carpetColor: 0xb45309,
        carpetBorder: 0xfacc15,
        podiumColor: 0x78350f,
        statueColor: 0xf59e0b,
        jrPos: { x: 1.5, z: 0.6, yaw: -0.45 },
        propStyle: 'electric',
      },
      {
        id: 'celadon_gym',
        title: 'CELADON GYM',
        badgeId: 'rainbow_badge',
        jrId: 'celadon_jr',
        leaderId: 'gym_celadon',
        fallbackLeader: 'Erika Joe',
        floorA: '#86efac',
        floorB: '#4ade80',
        wallColor: 0xf0fdf4,
        trimColor: 0x15803d,
        carpetColor: 0x166534,
        carpetBorder: 0xfef08a,
        podiumColor: 0x14532d,
        statueColor: 0x22c55e,
        jrPos: { x: -1.5, z: 0.6, yaw: 0.45 },
        propStyle: 'garden',
      },
      {
        id: 'fuchsia_gym',
        title: 'FUCHSIA GYM',
        badgeId: 'soul_badge',
        jrId: 'fuchsia_jr',
        leaderId: 'gym_fuchsia',
        fallbackLeader: 'Koga Joe',
        floorA: '#e9d5ff',
        floorB: '#d8b4fe',
        wallColor: 0x3b0764,
        trimColor: 0x9333ea,
        carpetColor: 0x6b21a8,
        carpetBorder: 0xf3e8ff,
        podiumColor: 0x581c87,
        statueColor: 0xa855f7,
        jrPos: { x: 1.5, z: 0.6, yaw: -0.45 },
        propStyle: 'dojo',
      },
      {
        id: 'saffron_gym',
        title: 'SAFFRON GYM',
        badgeId: 'marsh_badge',
        jrId: 'saffron_jr',
        leaderId: 'gym_saffron',
        fallbackLeader: 'Sabrina Joe',
        floorA: '#f5d0fe',
        floorB: '#c084fc',
        wallColor: 0x2e1065,
        trimColor: 0xe879f9,
        carpetColor: 0xa21caf,
        carpetBorder: 0xfdf4ff,
        podiumColor: 0x701a75,
        statueColor: 0xd946ef,
        jrPos: { x: -1.5, z: 0.6, yaw: 0.45 },
        propStyle: 'psychic',
      },
      {
        id: 'cinnabar_gym',
        title: 'CINNABAR GYM',
        badgeId: 'volcano_badge',
        jrId: 'cinnabar_jr',
        leaderId: 'gym_cinnabar',
        fallbackLeader: 'Blaine Joe',
        floorA: '#7f1d1d',
        floorB: '#450a0a',
        wallColor: 0x450a0a,
        trimColor: 0xf97316,
        carpetColor: 0xc2410c,
        carpetBorder: 0xfed7aa,
        podiumColor: 0x9a3412,
        statueColor: 0xef4444,
        jrPos: { x: 1.5, z: 0.6, yaw: -0.45 },
        propStyle: 'volcano',
      },
      {
        id: 'viridian_gym',
        title: 'VIRIDIAN GYM',
        badgeId: 'earth_badge',
        jrId: 'viridian_jr',
        leaderId: 'gym_viridian',
        fallbackLeader: 'Giovanni Joe',
        floorA: '#d6d3d1',
        floorB: '#a8a29e',
        wallColor: 0x1c1917,
        trimColor: 0xeab308,
        carpetColor: 0x991b1b,
        carpetBorder: 0xfacc15,
        podiumColor: 0x44403c,
        statueColor: 0xeab308,
        jrPos: { x: -1.5, z: 0.6, yaw: 0.45 },
        propStyle: 'earth',
      },
    ];

    for (let i = 0; i < gymConfigs.length; i++) {
      await this._buildKantoGym(startIdx + i, gymConfigs[i]);
    }
  }

  _populateGymSideProps(room, style) {
    const corners = [
      [-4.2, -2.0],
      [4.2, -2.0],
      [-4.2, 2.0],
      [4.2, 2.0],
    ];
    if (style === 'pool') {
      for (const sx of [-4.0, 4.0]) {
        this._addBoxProp(room, sx, 0, 2.2, 0.16, 7.0, 0x0369a1);
        const water = this._addBoxProp(room, sx, 0, 1.9, 0.08, 6.6, 0x38bdf8, {
          collide: false,
          emissive: 0x0284c7,
          yOffset: 0.16,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: water });
      }
      return;
    }

    for (let i = 0; i < corners.length; i++) {
      const [px, pz] = corners[i];
      if (style === 'boulders') {
        this._addBoxProp(room, px, pz, 1.45, 0.95, 1.45, 0x78716c);
        this._addBoxProp(room, px, pz, 1.05, 0.55, 1.05, 0xa8a29e, { collide: false, yOffset: 0.95 });
      } else if (style === 'electric') {
        this._addBoxProp(room, px, pz, 1.1, 1.75, 1.1, 0x475569);
        const coil = this._addBoxProp(room, px, pz, 1.24, 0.28, 1.24, 0xfacc15, {
          collide: false,
          emissive: 0xf59e0b,
          yOffset: 1.32,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: coil });
      } else if (style === 'garden') {
        const bloomColors = [0xf472b6, 0xfacc15, 0xc084fc, 0xfb7185];
        this._addBoxProp(room, px, pz, 1.35, 0.55, 1.35, 0x78350f);
        this._addBoxProp(room, px, pz, 1.15, 0.78, 1.15, 0x15803d, { collide: false, yOffset: 0.55 });
        this._addBoxProp(room, px, pz, 0.65, 0.24, 0.65, bloomColors[i % bloomColors.length], {
          collide: false,
          yOffset: 1.33,
        });
      } else if (style === 'dojo') {
        this._addBoxProp(room, px, pz, 1.15, 1.7, 0.35, 0x4c1d95);
        const orb = this._addBoxProp(room, px, pz, 0.42, 0.42, 0.42, 0xc084fc, {
          collide: false,
          emissive: 0x9333ea,
          yOffset: 1.7,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: orb });
      } else if (style === 'psychic') {
        this._addBoxProp(room, px, pz, 1.0, 0.35, 1.0, 0x3b0764);
        const crystal = this._addBoxProp(room, px, pz, 0.58, 1.25, 0.58, 0xe879f9, {
          collide: false,
          emissive: 0xd946ef,
          yOffset: 0.48,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: crystal });
      } else if (style === 'volcano') {
        this._addBoxProp(room, px, pz, 1.2, 0.9, 1.2, 0x292524);
        const ember = this._addBoxProp(room, px, pz, 0.85, 0.32, 0.85, 0xf97316, {
          collide: false,
          emissive: 0xea580c,
          yOffset: 0.9,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: ember });
      } else {
        // earth / Viridian monoliths
        this._addBoxProp(room, px, pz, 1.2, 1.65, 1.2, 0x292524);
        this._addBoxProp(room, px, pz, 1.3, 0.22, 1.3, 0xeab308, { collide: false, yOffset: 1.55 });
      }
    }
  }

  async _buildKantoGym(idx, cfg) {
    const room = this._createRoomShell(cfg.id, idx, cfg.title, 5.8, 7.2, {
      floorTex: createCheckeredFloorTexture(cfg.floorA, cfg.floorB, 10),
      wallColor: cfg.wallColor,
      trimColor: cfg.trimColor,
    });
    room.spawns = {
      default: { x: 0, z: 5.0, yaw: Math.PI },
    };

    // Gym aisle carpet & north podium
    this._addRug(room, 0, 0.2, 2.2, 8.6, cfg.carpetColor, cfg.carpetBorder);
    this._addBoxProp(room, 0, -4.7, 3.8, 0.24, 2.4, cfg.podiumColor, { collide: false });

    this._populateGymSideProps(room, cfg.propStyle);

    const leaderName = TRAINERS[cfg.leaderId]?.name || cfg.fallbackLeader;
    this._addGymStatue(room, -2.2, 4.4, cfg.id, cfg.statueColor, {
      badgeId: cfg.badgeId,
      leaderName,
      gymTitle: cfg.title,
      lines: [
        `${cfg.title} · Leader: ${leaderName}`,
        `Certified Trainers: ${leaderName}`,
      ],
    });

    const guideSource = GYM_GUIDES?.[cfg.id] || trainersMod.GYM_GUIDES?.[cfg.id] || null;
    const guideData = guideSource || {
      gymId: cfg.id,
      name: 'Gym Guide Joe',
      lines: [
        'Yo! Champ in the making!',
        `${leaderName} awaits ahead—check your type advantages before challenging ${cfg.title}!`,
      ],
    };
    await this._addNpcEntity(room, {
      id: `guide_${cfg.id}`,
      kind: 'gym_guide',
      gymId: cfg.id,
      guide: guideData,
      npc: {
        id: `guide_${cfg.id}`,
        name: guideData.name || 'Gym Guide Joe',
        modelUrl: '/models/npcs/trainer_scout.glb',
        dialogue: guideData.lines || [],
      },
      x: 2.2,
      z: 4.4,
      yaw: -0.35,
      label: 'Talk to Gym Guide Joe',
      interactRadius: 2.5,
    });

    await this._addTrainerById(room, cfg.jrId, cfg.jrPos, {
      name: `${cfg.title} Jr. Trainer`,
      title: 'Jr. Trainer',
      modelUrl: '/models/npcs/trainer_scout.glb',
    });
    await this._addTrainerById(
      room,
      cfg.leaderId,
      { x: 0, z: -4.7, yaw: 0, interactRadius: 2.8 },
      {
        name: cfg.fallbackLeader,
        title: `${cfg.title} Leader`,
        modelUrl: '/models/npcs/gym_leader_flora.glb',
      }
    );

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 6.4, {
      exitToOverworld: cfg.id,
    });
  }

  async _buildIndigoLeague(idx) {
    const room = this._createRoomShell('indigo_league', idx, 'INDIGO PLATEAU · POKEMON LEAGUE', 6.2, 11.5, {
      floorTex: createCheckeredFloorTexture('#f8fafc', '#e2e8f0', 12),
      wallColor: 0xf1f5f9,
      trimColor: 0xeab308,
    });
    room.spawns = {
      default: { x: 0, z: 9.5, yaw: Math.PI },
    };

    // Grand marble & gold royal runner from entrance to Champion podium
    this._addRug(room, 0, 0.2, 3.6, 19.6, 0x991b1b, 0xfacc15);

    // Golden Champion podium & royal throne backdrop at north end
    this._addBoxProp(room, 0, -9.2, 4.4, 0.24, 2.8, 0xd97706, { collide: false });
    this._addBoxProp(room, 0, -9.2, 3.4, 0.12, 2.0, 0xfacc15, { collide: false, yOffset: 0.24 });
    this._addBoxProp(room, 0, -10.8, 2.2, 2.4, 0.65, 0x78350f);
    this._addBoxProp(room, 0, -10.55, 1.6, 1.7, 0.25, 0xfacc15, { collide: false, yOffset: 0.35 });

    // Side marble pillars with glowing golden League braziers (clear walkable corridor)
    for (const pz of [7.0, 3.5, 0.0, -3.5, -7.0]) {
      for (const side of [-1, 1]) {
        const px = side * 4.6;
        this._addBoxProp(room, px, pz, 1.05, 2.2, 1.05, 0xcbd5e1);
        this._addBoxProp(room, px, pz, 1.2, 0.24, 1.2, 0xeab308, { collide: false, yOffset: 2.2 });
        const flame = this._addBoxProp(room, px, pz, 0.45, 0.36, 0.45, 0xfef08a, {
          collide: false,
          emissive: 0xf59e0b,
          yOffset: 2.44,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: flame });
      }
    }

    // 4 Elite Four + Champion Rival arranged south -> north
    const leagueTrainers = [
      { id: 'e4_lorelei', x: 0, z: 5.5, yaw: 0, name: 'Lorelei Joe', modelUrl: '/models/npcs/gym_leader_flora.glb' },
      { id: 'e4_bruno', x: 0, z: 2.0, yaw: 0, name: 'Bruno Joe', modelUrl: '/models/npcs/gym_leader_volt.glb' },
      { id: 'e4_agatha', x: 0, z: -1.5, yaw: 0, name: 'Agatha Joe', modelUrl: '/models/npcs/prof_copolla.glb' },
      { id: 'e4_lance', x: 0, z: -5.0, yaw: 0, name: 'Lance Joe', modelUrl: '/models/npcs/gym_leader_draco.glb' },
      { id: 'champion_rival', x: 0, z: -9.2, yaw: 0, name: 'Champion {RIVAL}', modelUrl: '/models/npcs/rival.glb' },
    ];
    for (const lt of leagueTrainers) {
      await this._addTrainerById(
        room,
        lt.id,
        { x: lt.x, z: lt.z, yaw: lt.yaw, interactRadius: 2.6 },
        {
          name: lt.name,
          title: lt.id === 'champion_rival' ? 'Indigo Champion' : 'Elite Four',
          modelUrl: lt.modelUrl,
        }
      );
    }

    // South Exit Mat
    this._addExitOrStairMat(room, 0, 10.6, {
      exitToOverworld: 'indigo_league',
    });
  }

  _getStoryNpcData(id, fallback = {}) {
    return (
      NPCS[id] ||
      STORY_NPCS.find((s) => s && s.id === id) ||
      { id, ...fallback }
    );
  }

  async _buildRivalHouse(idx) {
    const room = this._createRoomShell('rival_house', idx, "{RIVAL}'S HOUSE", 5.0, 4.4, {
      floorTex: createWoodFloorTexture('#d8b48a', '#c8a074', '#8f6036'),
      wallColor: 0xf8fafc,
      trimColor: 0x2563eb,
    });
    room.spawns = {
      default: { x: 0, z: 2.5, yaw: Math.PI },
    };

    // Parlor rug + wooden dining table & chairs
    this._addRug(room, 0, -0.3, 3.6, 2.6, 0x1d4ed8, 0xfef08a);
    this._addBoxProp(room, 0, -0.3, 1.95, 0.72, 1.25, 0x78350f);
    this._addBoxProp(room, -1.3, -0.3, 0.5, 0.48, 0.65, 0xb45309);
    this._addBoxProp(room, 1.3, -0.3, 0.5, 0.48, 0.65, 0xb45309);

    // Kanto Town Map spread on the table + wall map on North wall
    this._addBoxProp(room, 0, -0.3, 1.05, 0.04, 0.74, 0xfef3c7, { collide: false, yOffset: 0.72 });
    this._addBoxProp(room, -0.1, -0.34, 0.58, 0.05, 0.42, 0x22c55e, { collide: false, yOffset: 0.73 });
    this._addBoxProp(room, 0.28, -0.18, 0.34, 0.05, 0.28, 0x38bdf8, { collide: false, yOffset: 0.73 });

    this._addBoxProp(room, 0, -4.25, 1.9, 1.15, 0.08, 0x78350f, { collide: false, yOffset: 1.05 });
    this._addBoxProp(room, 0, -4.2, 1.65, 0.92, 0.08, 0x38bdf8, { collide: false, yOffset: 1.16 });
    this._addBoxProp(room, -0.15, -4.17, 0.95, 0.62, 0.08, 0x4ade80, { collide: false, yOffset: 1.32 });

    // Bookshelves & potted plants
    this._addBookshelf(room, -3.3, -3.7, 1.7);
    this._addBookshelf(room, 3.3, -3.7, 1.7);
    for (const px of [-4.0, 4.0]) {
      this._addBoxProp(room, px, 3.2, 0.7, 0.46, 0.7, 0xb45309);
      this._addBoxProp(room, px, 3.2, 0.82, 0.72, 0.82, 0x16a34a, { collide: false, yOffset: 0.46 });
    }

    const daisyData = this._getStoryNpcData('daisy_joe', {
      name: 'Daisy Joe',
      role: 'story',
      modelUrl: '/models/npcs/gym_leader_flora.glb',
      giftKeyItemId: 'town_map',
      storyFlag: 'got_town_map',
    });
    const daisyEnt = await this._addNpcEntity(room, {
      id: 'daisy_joe',
      kind: 'story_npc',
      npc: daisyData,
      x: -1.6,
      z: -1.7,
      yaw: 0.3,
      label: daisyData.label || 'Talk to Daisy Joe (Town Map)',
      interactRadius: 2.6,
    });
    daisyEnt.storyNpc = daisyData;

    this._addExitOrStairMat(room, 0, 3.8, {
      exitToOverworld: 'rival_house',
    });
  }

  async _buildPokemonTower(idx) {
    const room = this._createRoomShell('pokemon_tower', idx, 'LAVENDER · POKEMON TOWER', 5.8, 7.4, {
      floorTex: createCheckeredFloorTexture('#4c1d95', '#3b0764', 10),
      wallColor: 0x2e1065,
      trimColor: 0xa855f7,
    });
    room.spawns = {
      default: { x: 0, z: 5.4, yaw: Math.PI },
    };

    // Haunted violet runner carpet
    this._addRug(room, 0, 0.2, 2.2, 9.8, 0x581c87, 0xc084fc);

    // Haunted memorial gravestones & glowing spirit wisps along side aisles
    for (const pz of [2.6, -0.4, -3.4]) {
      for (const side of [-1, 1]) {
        const px = side * 3.8;
        this._addBoxProp(room, px, pz, 1.1, 0.36, 1.1, 0x475569);
        this._addBoxProp(room, px, pz, 0.65, 1.25, 0.45, 0x64748b, { collide: false, yOffset: 0.36 });
        const wisp = this._addBoxProp(room, px, pz, 0.32, 0.32, 0.32, 0xc084fc, {
          collide: false,
          emissive: 0xa855f7,
          yOffset: 1.75,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: wisp });
      }
    }

    // Purification Altar at top north end
    this._addBoxProp(room, 0, -5.2, 3.8, 0.24, 2.2, 0x4c1d95, { collide: false });
    const seal = this._addBoxProp(room, 0, -5.2, 1.9, 0.04, 1.2, 0xfef08a, {
      collide: false,
      emissive: 0xf59e0b,
      yOffset: 0.24,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: seal });

    // Channeler Joe trainer guarding the aisle (eye-contact sight enabled!)
    await this._addTrainerById(
      room,
      'tower_channeler',
      { x: 0, z: 0.8, yaw: 0, interactRadius: 2.6 },
      {
        name: 'Channeler Joe',
        title: 'Channeler',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/gym_leader_flora.glb',
      }
    );

    // Mr. Fuji Joe rescued at the top altar
    const fujiData = this._getStoryNpcData('mr_fuji_joe', {
      name: 'Mr. Fuji Joe',
      role: 'story',
      modelUrl: '/models/npcs/prof_copolla.glb',
      giftKeyItemId: 'poke_flute',
      storyFlag: 'fuji_saved',
    });
    const fujiEnt = await this._addNpcEntity(room, {
      id: 'mr_fuji_joe',
      kind: 'story_npc',
      npc: fujiData,
      x: 0,
      z: -5.2,
      yaw: 0,
      label: fujiData.label || 'Rescue Mr. Fuji Joe',
      interactRadius: 2.8,
    });
    fujiEnt.storyNpc = fujiData;

    this._addExitOrStairMat(room, 0, 6.6, {
      exitToOverworld: 'pokemon_tower',
    });
  }

  async _buildSilphCo(idx) {
    const room = this._createRoomShell('silph_co', idx, 'SAFFRON · SILPH CO. HQ', 6.2, 8.4, {
      floorTex: createCheckeredFloorTexture('#f1f5f9', '#cbd5e1', 12),
      wallColor: 0xe2e8f0,
      trimColor: 0x0284c7,
    });
    room.spawns = {
      default: { x: 0, z: 6.4, yaw: Math.PI },
    };

    // Corporate royal-blue runner carpet
    this._addRug(room, 0, 0.2, 2.8, 12.0, 0x1d4ed8, 0x93c5fd);

    // Sleek Silph Tech Pillars along sides
    for (const pz of [3.5, 0.0, -3.5]) {
      for (const side of [-1, 1]) {
        const px = side * 4.2;
        this._addBoxProp(room, px, pz, 1.05, 1.85, 1.05, 0x334155);
        const core = this._addBoxProp(room, px, pz, 0.65, 0.55, 0.65, 0x38bdf8, {
          collide: false,
          emissive: 0x0ea5e9,
          yOffset: 1.85,
        });
        this._glowMeshes.push({ roomId: room.id, mesh: core });
      }
    }

    // Executive boardroom dais + flanking conference tables
    this._addBoxProp(room, 0, -6.4, 4.6, 0.24, 2.8, 0x1e293b, { collide: false });
    this._addBoxProp(room, -3.6, -6.8, 2.1, 0.82, 1.05, 0x475569);
    this._addBoxProp(room, 3.6, -6.8, 2.1, 0.82, 1.05, 0x475569);

    // Team Rocket Grunt Joe (eye-contact sight enabled!)
    await this._addTrainerById(
      room,
      'silph_rocket',
      { x: 0, z: 1.4, yaw: 0, interactRadius: 2.6 },
      {
        name: 'Team Rocket Grunt Joe',
        title: 'Team Rocket',
        sightRange: 4.5,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/trainer_scout.glb',
      }
    );

    // Boss Giovanni Joe in the boardroom
    await this._addTrainerById(
      room,
      'silph_giovanni',
      { x: 0, z: -4.4, yaw: 0, interactRadius: 2.8 },
      {
        name: 'Boss Giovanni Joe',
        title: 'Team Rocket Boss',
        sightRange: 0,
        encounterMusic: 'meetEvilTrainer',
        modelUrl: '/models/npcs/gym_leader_draco.glb',
      }
    );

    // Silph Co. President Joe
    const presData = this._getStoryNpcData('silph_president', {
      name: 'Silph President Joe',
      role: 'story',
      modelUrl: '/models/npcs/prof_copolla.glb',
      giftItemId: 'master_joeball',
      storyFlag: 'silph_saved',
    });
    const presEnt = await this._addNpcEntity(room, {
      id: 'silph_president',
      kind: 'story_npc',
      npc: presData,
      x: 0,
      z: -6.4,
      yaw: 0,
      label: presData.label || 'Talk to Silph Co. President Joe',
      interactRadius: 2.8,
    });
    presEnt.storyNpc = presData;

    this._addExitOrStairMat(room, 0, 7.6, {
      exitToOverworld: 'silph_co',
    });
  }

  async _buildPokemonMansion(idx) {
    const room = this._createRoomShell('pokemon_mansion', idx, 'CINNABAR · POKEMON MANSION', 6.0, 7.2, {
      floorTex: createCheckeredFloorTexture('#57534e', '#44403c', 10),
      wallColor: 0x3f3f46,
      trimColor: 0x991b1b,
    });
    room.spawns = {
      default: { x: 0, z: 5.2, yaw: Math.PI },
    };

    // Weathered crimson carpet
    this._addRug(room, 0, 0.4, 2.2, 8.8, 0x7f1d1d, 0x78716c);

    // Cracked lab pillars
    for (const pz of [2.4, -1.0]) {
      for (const side of [-1, 1]) {
        const px = side * 3.8;
        this._addBoxProp(room, px, pz, 1.05, 1.45, 1.05, 0x57534e);
        this._addBoxProp(room, px + side * 0.1, pz, 0.72, 0.42, 0.72, 0x78716c, {
          collide: false,
          yOffset: 1.45,
        });
      }
    }

    // Twin Mewtwo Containment Capsules
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.65,
      roughness: 0.18,
    });
    const metalMat = getStdMat(0x334155, 0.65);
    for (const cx of [-2.8, 2.8]) {
      const cz = -4.0;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.42, 16), metalMat);
      base.position.set(cx, 0.21, cz);
      base.castShadow = true;
      base.receiveShadow = true;
      room.group.add(base);

      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.85, 16), glassMat);
      tube.position.set(cx, 1.35, cz);
      room.group.add(tube);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.85, 0.32, 16), metalMat);
      cap.position.set(cx, 2.42, cz);
      room.group.add(cap);

      const core = this._addBoxProp(room, cx, cz, 0.42, 0.58, 0.42, 0xa855f7, {
        collide: false,
        emissive: 0x9333ea,
        yOffset: 1.05,
      });
      this._glowMeshes.push({ roomId: room.id, mesh: core });
      room.circles.push({ x: cx, z: cz, radius: 0.95 });
    }

    // Research Pedestal + Mewtwo Diary & Secret Key
    this._addBoxProp(room, 0, -4.6, 1.1, 0.95, 0.95, 0x292524);
    const diaryMesh = this._addBoxProp(room, 0, -4.6, 0.58, 0.14, 0.46, 0xef4444, {
      collide: false,
      emissive: 0xdc2626,
      yOffset: 0.95,
    });
    this._glowMeshes.push({ roomId: room.id, mesh: diaryMesh });

    const journalData = this._getStoryNpcData('mansion_journal', {
      name: 'Pokemon Mansion Diary',
      role: 'story',
      giftKeyItemId: 'secret_key',
      storyFlag: 'has_secret_key',
    });
    room.entities.push({
      id: 'mansion_journal',
      kind: 'story_npc',
      npc: journalData,
      storyNpc: journalData,
      x: 0,
      z: -4.6,
      interactRadius: 2.6,
      label: journalData.label || 'Read Mewtwo Diary & Take Secret Key',
    });

    this._addExitOrStairMat(room, 0, 6.4, {
      exitToOverworld: 'pokemon_mansion',
    });
  }
}
