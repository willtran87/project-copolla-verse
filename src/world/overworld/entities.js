/**
 * Overworld: Entity spawning: player, NPCs, trainers, story NPCs, item orbs; entity model state.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import { instantiateModel } from '../../engine/assetLoader.js';
import { POKERED_MAP_RECTS, tileToWorld } from '../../data/pokeredWorldGrid.js';
import * as trainersMod from '../../data/trainers.js';
import { getItemModelUrl } from '../../data/items.js';
import {
  buildSurfboardRig,
  buildMountedBicycle,
  buildFishingRod,
  buildFishingWaterRig,
} from '../../engine/playerProps.js';
import {
  MAP_ALIGNED,
  CERULEAN_CAVE_DOOR,
  NPCS,
  TRAINERS,
  ITEM_ORBS,
  STORY_NPCS,
  getDoorExitPosition,
  getEffectiveGroundHeight,
  parseFacingYaw,
  createAlertSprite,
} from './shared.js';

export const entitiesMethods = {
  _formatTrainerName(tr) {
    if (!tr) return 'Trainer';
    if (typeof trainersMod.formatTrainerName === 'function') {
      return trainersMod.formatTrainerName(tr, this.rivalName);
    }
    let name = tr.name || 'Trainer';
    if (this.rivalName) {
      name = name.replace(/\{RIVAL\}/g, this.rivalName).replace(/\bVance\b/g, this.rivalName);
    }
    if (!tr.title) return name;
    return `${tr.title} ${name}`;
  },

  async _spawnPlayer() {
    this.trainer = await instantiateModel('/models/trainer.glb', { targetHeight: 1.58 });
    const spawnPos = getDoorExitPosition('house_1f');
    this.trainerPos.set(spawnPos.x, getEffectiveGroundHeight(spawnPos.x, spawnPos.z), spawnPos.z);
    this.trainer.root.position.copy(this.trainerPos);
    this.trainer.root.rotation.y = this.trainerYaw;
    this.trainer.play('Idle');

    // Glowing Surfboard + water-ripple ring attached to player (visible only when surfActive)
    const surfRig = buildSurfboardRig((color, opts) => this._stdMat(color, opts));
    this.surfboardMesh = surfRig.surfboard;
    this.surfboardMesh.visible = this.surfActive;
    this.trainer.root.add(this.surfboardMesh);

    this.surfRippleMesh = surfRig.ripple;
    this.surfRippleMesh.visible = this.surfActive;
    this.trainer.root.add(this.surfRippleMesh);

    // Mounted Miracle Cycle bicycle attached to player (aligned along +Z forward, grounded at y=0)
    const bikeRig = buildMountedBicycle((color, opts) => this._stdMat(color, opts));
    this.bikeMesh = bikeRig.bike;
    this._bikeFrontWheel = bikeRig.frontWheel;
    this._bikeRearWheel = bikeRig.rearWheel;
    this._bikeCrank = bikeRig.crank;
    this.bikeMesh.visible = this.bikeActive && !this.surfActive;
    this.trainer.root.add(this.bikeMesh);

    // Fishing rod attached to right forearm bone so it swings/sways/yanks with skeletal clips
    const forearmR =
      this.trainer.root.getObjectByName('Forearm.R') ||
      this.trainer.root.getObjectByName('ForearmR') ||
      null;
    const rodParent = forearmR || this.trainer.root;
    const rodRig = buildFishingRod((color, opts) => this._stdMat(color, opts), Boolean(forearmR));
    this.fishingRodGroup = rodRig.group;
    this._fishingRodTip = rodRig.tip;
    this._fishingRodPoleMat = rodRig.poleMat;
    this._fishingRodAccentMat = rodRig.accentMat;
    this.fishingRodGroup.visible = false;
    rodParent.add(this.fishingRodGroup);

    // World-space fishing water rig (bobber, expanding ripple, dynamic cast line)
    const waterRig = buildFishingWaterRig((color, opts) => this._stdMat(color, opts));
    this.fishingWaterGroup = waterRig.group;
    this._fishingBobber = waterRig.bobber;
    this._fishingRipple = waterRig.ripple;
    this._fishingLine = waterRig.line;
    this.fishingWaterGroup.visible = false;
    this.group.add(this.fishingWaterGroup);

    this.group.add(this.trainer.root);
  },

  _applyEntityModelState(ent) {
    const inst = ent?.inst;
    if (!inst?.root) return;

    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;
    const ex = ent.pos ? ent.pos.x : ent.x;
    const ez = ent.pos ? ent.pos.z : ent.z;
    const dx = ex - px;
    const dz = ez - pz;
    const inView = Boolean(this._inspectTopDown) || dx * dx + dz * dz <= 68 * 68;

    switch (ent._entityKind) {
      case 'npc':
        inst.root.position.set(ent.x, ent.y, ent.z);
        inst.root.rotation.y = ent.yaw;
        inst.play?.('Idle');
        inst.root.visible = inView;
        break;
      case 'trainer':
        inst.root.position.set(ent.x, ent.y, ent.z);
        inst.root.rotation.y = ent.yaw;
        inst.play?.('Idle');
        if (!ent.alertSprite) {
          const alertSprite = createAlertSprite();
          alertSprite.position.set(0, 2.15, 0);
          ent.alertSprite = alertSprite;
        }
        if (ent.alertSprite.parent !== inst.root) {
          inst.root.add(ent.alertSprite);
        }
        ent.alertSprite.visible = ent.alertTimer > 0;
        inst.root.visible = !this._isTrainerRemoved(ent) && (inView || ent.alertTimer > 0);
        break;
      case 'story':
        inst.root.position.set(ent.x, ent.baseY, ent.z);
        inst.root.rotation.y = ent.yaw;
        if (!ent.isPedestal) {
          inst.play?.('Idle');
        }
        inst.root.visible = !((ent.isPedestal && ent.collected) || ent.departed) && inView;
        break;
      case 'orb':
        inst.root.position.set(ent.x, ent.baseY, ent.z);
        inst.root.visible = !ent.collected && inView;
        break;
      case 'wild':
        inst.root.position.copy(ent.pos);
        inst.play?.('Idle');
        inst.root.visible = Boolean(ent.alive) && inView;
        break;
      case 'static':
        inst.root.position.set(ent.x, ent.baseY, ent.z);
        inst.play?.('Idle');
        inst.root.visible = !ent.defeated && inView;
        break;
      default:
        break;
    }
  },

  async _ensureEntityModel(ent) {
    if (!ent || ent.inst || ent._loadingModel || !ent._spawnModel) return ent?.inst || null;
    ent._loadingModel = true;
    try {
      const inst = await ent._spawnModel();
      if (!inst) return null;
      ent.inst = inst;
      this._applyEntityModelState(ent);
      if (inst.root && inst.root.parent !== this.group) {
        this.group.add(inst.root);
      }
      return inst;
    } finally {
      ent._loadingModel = false;
    }
  },

  async _spawnNpcsAndTrainers() {
    const npcList = Array.isArray(NPCS) ? NPCS : Object.values(NPCS || {});
    for (const npc of npcList) {
      if (npc?.interiorId) continue;
      const x = npc.x ?? npc.pos?.x ?? 0;
      const z = npc.z ?? npc.pos?.z ?? 0;
      if (!MAP_ALIGNED) continue;
      const y = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(npc.yaw ?? npc.facing ?? 0);
      this.obstacles.push({ x, z, radius: 0.5 });

      let kind = npc.kind || npc.role || 'npc';
      if (npc.id === 'nurse_joe') kind = 'heal';
      else if (npc.id === 'mart_clerk') kind = 'shop';

      this.npcEntities.push({
        _entityKind: 'npc',
        data: npc,
        kind,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(npc.modelUrl || '/models/npcs/prof_copolla.glb', {
            targetHeight: 1.6,
            fallbackColor: 0x38bdf8,
          }),
        x,
        y,
        z,
        yaw,
      });
    }

    // Viridian City Old Man (catching demo) — stands on the open lawn just east of the
    // north road (tile 21,5 of ViridianCity) so he never blocks the Route 2 path or any door.
    const viridianRect = POKERED_MAP_RECTS.find((m) => m.key === 'ViridianCity');
    if (MAP_ALIGNED && viridianRect) {
      const pt = tileToWorld(viridianRect.tx + 21, viridianRect.tz + 5);
      const ox = Number(pt.x.toFixed(2));
      const oz = Number(pt.z.toFixed(2));
      this.obstacles.push({ x: ox, z: oz, radius: 0.5 });
      this.npcEntities.push({
        _entityKind: 'npc',
        data: {
          id: 'viridian_old_man_tutorial',
          name: 'Old Man',
          kind: 'old_man_tutorial',
          label: 'Talk to Old Man (Catching Demo)',
          modelUrl: '/models/npcs/mr_fuji.glb',
          x: ox,
          z: oz,
          yaw: -Math.PI * 0.5,
        },
        kind: 'old_man_tutorial',
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel('/models/npcs/mr_fuji.glb', {
            targetHeight: 1.6,
            fallbackColor: 0xa8a29e,
          }),
        x: ox,
        y: getEffectiveGroundHeight(ox, oz),
        z: oz,
        yaw: -Math.PI * 0.5,
      });
    }

    const trainerList = Array.isArray(TRAINERS) ? TRAINERS : Object.values(TRAINERS || {});
    for (const tr of trainerList) {
      if (tr?.interiorId) continue;
      const x = tr.x ?? tr.pos?.x ?? 0;
      const z = tr.z ?? tr.pos?.z ?? 0;
      if (!MAP_ALIGNED) continue;
      const y = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(tr.yaw ?? tr.facing ?? 0);
      const obstacleRef = { x, z, radius: 0.52, dynamic: true };

      const isBoss = Boolean(tr.badge || tr.badgeId || tr.isGymLeader || tr.isChampion);
      const sightRange =
        typeof tr.sightRange === 'number' ? tr.sightRange : isBoss ? 0 : 7.0;

      const trainerEntity = {
        _entityKind: 'trainer',
        data: tr,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(tr.modelUrl || '/models/npcs/trainer_scout.glb', {
            targetHeight: 1.62,
            fallbackColor: 0xf43f5e,
          }),
        alertSprite: null,
        alertTimer: 0,
        obstacleRef,
        x,
        y,
        z,
        yaw,
        sightRange,
        isBoss,
        defeated: false,
        departing: false,
        departed: false,
      };
      obstacleRef.isActive = () => !this._isTrainerRemoved(trainerEntity);
      this.obstacles.push(obstacleRef);
      this.trainerEntities.push(trainerEntity);
    }
  },

  async _spawnStoryNpcs() {
    if (!MAP_ALIGNED) return;
    const storyList =
      Array.isArray(STORY_NPCS) && STORY_NPCS.length > 0
        ? STORY_NPCS
        : Array.isArray(trainersMod.STORY_NPCS)
        ? trainersMod.STORY_NPCS
        : [];

    for (let i = 0; i < storyList.length; i++) {
      const raw = storyList[i];
      if (!raw || raw.interiorId) continue;
      let s = raw;
      if (raw.id === 'cerulean_cave_guard' && CERULEAN_CAVE_DOOR) {
        s = {
          ...raw,
          x: CERULEAN_CAVE_DOOR.x - 1.65,
          z: (CERULEAN_CAVE_DOOR.exitZ ?? CERULEAN_CAVE_DOOR.z + 1.4) + 0.05,
          yaw: 0,
          unlockedOffset: { dx: -0.05, dz: 0.25, yaw: Math.PI * 0.5 },
        };
      }
      const x = s.x ?? s.pos?.x ?? 0;
      const z = s.z ?? s.pos?.z ?? 0;
      const groundY = getEffectiveGroundHeight(x, z);
      const yaw = parseFacingYaw(s.yaw ?? s.facing ?? 0);
      const isPedestal = !s.modelUrl;
      const modelUrl = s.modelUrl
        ? s.modelUrl
        : s.id === 'celadon_eevee'
        ? '/models/joeball.glb'
        : '/models/props/item_orb.glb';

      const baseY = isPedestal ? groundY + 0.1 : groundY;
      const collected = Boolean(s.storyFlag && this.storyFlags.has(s.storyFlag));

      const entity = {
        _entityKind: 'story',
        data: s,
        kind: 'story_npc',
        storyFlag: s.storyFlag || null,
        isPedestal,
        collected,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(modelUrl, {
            targetHeight: isPedestal ? 0.58 : 1.6,
            fallbackColor: isPedestal ? 0xfacc15 : 0x38bdf8,
          }),
        x,
        baseY,
        z,
        yaw,
        origX: x,
        origZ: z,
        origYaw: yaw,
        steppedAside: false,
        departed: false,
        obstacleRef: null,
        phase: i * 0.85,
      };
      const obstacleRef = {
        x,
        z,
        radius: 0.52,
        dynamic: true,
        isActive: () => !(entity.isPedestal && entity.collected) && !entity.departed,
      };
      entity.obstacleRef = obstacleRef;
      this.storyEntities.push(entity);
      this.obstacles.push(obstacleRef);
    }
  },

  _faceEntityTowardPlayer(ent) {
    if (!ent || ent.isPedestal) return;
    const dx = this.trainerPos.x - ent.x;
    const dz = this.trainerPos.z - ent.z;
    if (dx * dx + dz * dz < 1e-6) return;
    const yaw = Math.atan2(dx, dz);
    ent.yaw = yaw;
    if (ent.inst?.root) {
      ent.inst.root.rotation.y = yaw;
    }
  },

  async _spawnItemOrbs() {
    if (!MAP_ALIGNED) return;
    const orbList = Array.isArray(ITEM_ORBS) ? ITEM_ORBS : Object.values(ITEM_ORBS || {});
    for (let i = 0; i < orbList.length; i++) {
      const orb = orbList[i];
      const x = orb.x ?? orb.pos?.x ?? 0;
      const z = orb.z ?? orb.pos?.z ?? 0;
      const y = getEffectiveGroundHeight(x, z);
      this.orbEntities.push({
        _entityKind: 'orb',
        data: orb,
        inst: null,
        _loadingModel: false,
        _spawnModel: () =>
          instantiateModel(getItemModelUrl(orb.itemId) || '/models/props/item_orb.glb', {
            targetHeight: 0.54,
            fallbackColor: 0xfacc15,
          }),
        x,
        baseY: y + 0.08,
        z,
        phase: i * 0.9,
        collected: false,
      });
    }
  },
};
