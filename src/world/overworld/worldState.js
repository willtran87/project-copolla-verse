/**
 * Overworld: World/story state: defeated trainers, removed NPCs, world gates, cut bushes, orbs, hidden items.
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import * as THREE from 'three';
import * as trainersMod from '../../data/trainers.js';
import { TRAINERS, HIDDEN_ITEMS, getEffectiveGroundHeight } from './shared.js';

export const worldStateMethods = {
  /** Walk undefeated trainers that approached the player back to their post (e.g. after a whiteout or flee). */
  _restoreApproachedTrainers() {
    for (const t of this.trainerEntities || []) {
      const home = t._approachHome;
      if (!home) continue;
      t._approachHome = null;
      if (t.defeated) continue;
      t.x = home.x;
      t.z = home.z;
      t.yaw = home.yaw;
      t.y = getEffectiveGroundHeight(t.x, t.z);
      if (t.inst?.root) {
        t.inst.root.position.set(t.x, t.y, t.z);
        t.inst.root.rotation.y = t.yaw;
      }
      if (t.obstacleRef) {
        t.obstacleRef.x = t.x;
        t.obstacleRef.z = t.z;
      }
    }
    this._nearbyDirty = true;
  },

  _isTrainerRemoved(t) {
    return Boolean(
      t &&
        (t.departed ||
          (t.defeated && t.data?.despawnsOnDefeat && !t.departing) ||
          (t.data?.clearedByTrainer && this.defeatedTrainers.has(t.data.clearedByTrainer)) ||
          (t.data?.clearedByFlag && this.storyFlags.has(t.data.clearedByFlag)) ||
          (t.data?.requiresStoryFlag && !this.storyFlags.has(t.data.requiresStoryFlag)) ||
          (typeof t.data?.requiresBadges === 'number' && this.badges.size < t.data.requiresBadges))
    );
  },

  _isStoryNpcUnlocked(st) {
    const d = st?.data;
    if (!d) return false;
    let hasCond = false;
    if (d.storyFlag) {
      hasCond = true;
      if (!this.storyFlags.has(d.storyFlag)) return false;
    }
    if (d.requiresBadgeId) {
      hasCond = true;
      if (!this.badges.has(d.requiresBadgeId)) return false;
    }
    if (typeof d.requiresBadges === 'number') {
      hasCond = true;
      if (this.badges.size < d.requiresBadges) return false;
    }
    if (d.requiresHallOfFame) {
      hasCond = true;
      if (!this.hallOfFame) return false;
    }
    return hasCond;
  },

  _isWorldGateBlocked(gate) {
    if (!gate) return false;
    const cond = gate.flagOrCondition;
    if (!cond) return false;
    if (cond === 'hasStarter') return !this.hasStarter;
    if (cond === 'badges>=8') return this.badges.size < 8;
    if (cond === 'hallOfFame') return !this.hallOfFame;
    if (cond.startsWith('keyItem:')) return !this.keyItems.has(cond.slice(8));
    if (cond.endsWith('_badge')) return !this.badges.has(cond);
    return !this.storyFlags.has(cond);
  },

  _refreshWorldGates() {
    for (const g of this.worldGateEntities) {
      const blocked = this._isWorldGateBlocked(g.data);
      g.blocked = blocked;
      if (g.group) g.group.visible = blocked;
    }
    this._nearbyDirty = true;
  },

  markCutBushCleared(id) {
    if (!id) return;
    this.cutBushesCleared.add(id);
    const found = this.cutBushEntities.find((b) => b.id === id);
    if (found) {
      found.cleared = true;
      if (found.mesh) found.mesh.visible = false;
      const gy = getEffectiveGroundHeight(found.x, found.z);
      this.vfx?.spawnBurst(new THREE.Vector3(found.x, gy + 0.65, found.z), 'Grass', 26, 4.2, 0.55);
    }
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  },

  /**
   * Bind the story/progress fields to the game's store: `descriptors` come from
   * src/game/store.js worldStateDescriptors() and turn `this.storyFlags`, `this.defeatedTrainers`,
   * `this.badges`, ... into live accessors of the shared game state. After this the overworld
   * holds no copies: a trainer it marks defeated or a bush it clears is in the save at once, and
   * syncWorldState() only refreshes visuals (and the few fields that stay local).
   */
  bindStore(descriptors) {
    if (!descriptors || typeof descriptors !== 'object') return;
    Object.defineProperties(this, descriptors);
    this._boundStoreKeys = new Set(Object.keys(descriptors));
    this.syncWorldState({});
  },

  syncWorldState({
    defeatedTrainers,
    collectedOrbs,
    hiddenItemsFound,
    defeatedStatics,
    storyFlags,
    omnijoeDefeated,
    playerName,
    rivalName,
    repelSteps,
    leadLevel,
    party,
    hasStarter,
    badges,
    keyItems,
    cutBushesCleared,
    surfActive,
    bikeActive,
    hallOfFame,
  } = {}) {
    // Store-bound fields are live views of the game state: never copy over them (that would
    // replace the shared Sets); just treat them as changed so the visuals below refresh.
    const bound = this._boundStoreKeys || null;
    const isBound = (key) => Boolean(bound?.has(key));
    if (isBound('defeatedTrainers')) defeatedTrainers = this.defeatedTrainers;
    if (isBound('defeatedStatics')) defeatedStatics = this.defeatedStatics;
    if (isBound('storyFlags')) storyFlags = this.storyFlags;
    if (isBound('badges')) badges = this.badges;
    if (isBound('cutBushesCleared')) cutBushesCleared = this.cutBushesCleared;
    if (typeof hasStarter === 'boolean' && !isBound('hasStarter')) {
      this.hasStarter = hasStarter;
    }
    if (typeof hallOfFame === 'boolean' && !isBound('hallOfFame')) {
      this.hallOfFame = hallOfFame;
    }
    if (badges && !isBound('badges')) {
      this.badges = new Set(badges);
    }
    if (keyItems && !isBound('keyItems')) {
      this.keyItems = new Set(keyItems);
    }
    if (cutBushesCleared) {
      if (!isBound('cutBushesCleared')) this.cutBushesCleared = new Set(cutBushesCleared);
      for (const b of this.cutBushEntities) {
        b.cleared = this.cutBushesCleared.has(b.id);
        if (b.mesh) b.mesh.visible = !b.cleared;
      }
    }
    if (typeof bikeActive === 'boolean') {
      this.setBikeActive(bikeActive);
    }
    if (typeof surfActive === 'boolean') {
      this.setSurfActive(surfActive);
    }
    if (playerName || rivalName) {
      this.setNames({ playerName, rivalName });
    }
    if (typeof repelSteps === 'number' && Number.isFinite(repelSteps)) {
      this.repelSteps = Math.max(0, Math.floor(repelSteps));
      if (this.repelSteps === 0) this.repelStepAccum = 0;
    }
    if (typeof leadLevel === 'number' && Number.isFinite(leadLevel)) {
      this.leadLevel = Math.max(1, Math.floor(leadLevel));
    } else if (Array.isArray(party) && party.length > 0) {
      const lead = party.find((c) => c && c.hp > 0) || party[0];
      if (lead && typeof lead.level === 'number') {
        this.leadLevel = Math.max(1, Math.floor(lead.level));
      }
    }
    if (defeatedTrainers) {
      const set = defeatedTrainers instanceof Set ? defeatedTrainers : new Set(defeatedTrainers);
      if (!isBound('defeatedTrainers')) this.defeatedTrainers = new Set(set);
      for (const t of this.trainerEntities) {
        t.defeated = set.has(t.data.id);
        if (!set.has(t.data.id)) {
          t.departed = false;
          t.departing = false;
        } else {
          t._approachHome = null; // defeated trainers stay where the battle happened
        }
      }
    }
    if (collectedOrbs) {
      const set = collectedOrbs instanceof Set ? collectedOrbs : new Set(collectedOrbs);
      for (const o of this.orbEntities) {
        o.collected = set.has(o.data.id);
        if (o.inst?.root) o.inst.root.visible = !o.collected;
      }
    }
    if (hiddenItemsFound && !isBound('hiddenItemsFound')) {
      this.hiddenItemsFound = new Set(hiddenItemsFound);
    }
    if (defeatedStatics) {
      const set = defeatedStatics instanceof Set ? defeatedStatics : new Set(defeatedStatics);
      if (!isBound('defeatedStatics')) this.defeatedStatics = new Set(set);
      for (const s of this.staticEntities) {
        const isDef = set.has(s.id) || Boolean(s.aliasId && set.has(s.aliasId));
        s.defeated = isDef;
        if (s.inst?.root) s.inst.root.visible = !isDef;
      }
      if (this.legendaryRing) {
        this.legendaryRing.visible = !set.has('static_mewtwo');
      }
    }
    if (storyFlags && !isBound('storyFlags')) {
      this.storyFlags = new Set(storyFlags);
    }
    if (defeatedTrainers || storyFlags || badges) {
      for (const t of this.trainerEntities) {
        if (t.inst?.root) {
          t.inst.root.visible = !this._isTrainerRemoved(t);
        }
      }
    }
    for (const st of this.storyEntities) {
      const done = Boolean(st.storyFlag && this.storyFlags.has(st.storyFlag));
      st.collected = done;
      if (st.isPedestal) {
        if (st.inst?.root) st.inst.root.visible = !done;
      } else {
        if (st.inst?.root) st.inst.root.visible = !st.departed;
        if (st.data?.unlockedOffset) {
          if (this._isStoryNpcUnlocked(st) && !st.departed) {
            const off = st.data.unlockedOffset;
            const tx = (st.origX ?? st.x) + (off.dx || 0);
            const tz = (st.origZ ?? st.z) + (off.dz || 0);
            const tyaw = typeof off.yaw === 'number' ? off.yaw : (st.origYaw ?? st.yaw);
            const gy = getEffectiveGroundHeight(tx, tz);
            st.x = tx;
            st.z = tz;
            st.yaw = tyaw;
            st.baseY = gy;
            st.steppedAside = true;
            if (st.inst?.root) {
              st.inst.root.position.set(tx, gy, tz);
              st.inst.root.rotation.y = tyaw;
            }
            if (st.obstacleRef) {
              st.obstacleRef.x = tx;
              st.obstacleRef.z = tz;
            }
          } else if (typeof st.origX === 'number' && typeof st.origZ === 'number') {
            const gy = getEffectiveGroundHeight(st.origX, st.origZ);
            st.x = st.origX;
            st.z = st.origZ;
            st.yaw = st.origYaw ?? 0;
            st.baseY = gy;
            st.steppedAside = false;
            if (st.inst?.root) {
              st.inst.root.position.set(st.origX, gy, st.origZ);
              st.inst.root.rotation.y = st.yaw;
            }
            if (st.obstacleRef) {
              st.obstacleRef.x = st.origX;
              st.obstacleRef.z = st.origZ;
            }
          }
        }
      }
    }
    if (this.ssAnneGroup) {
      this.ssAnneGroup.visible = !this.storyFlags.has('ss_anne_departed');
    }
    this._refreshWorldGates();
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
    if (typeof omnijoeDefeated === 'boolean') {
      if (omnijoeDefeated) {
        this.markStaticDefeated('static_mewtwo');
      } else if (!defeatedStatics) {
        // (Unreachable when bound: defeatedStatics is always the live Set then.)
        this.defeatedStatics.delete('static_mewtwo');
        const m2 = this.staticEntities.find((s) => s.id === 'static_mewtwo');
        if (m2) {
          m2.defeated = false;
          if (m2.inst?.root) m2.inst.root.visible = true;
        }
        if (this.legendaryRing) this.legendaryRing.visible = true;
      }
    }
    if (this.active) {
      this._updateVisibilityCulling(true);
    }
  },

  markTrainerDefeated(trainerId, { deferDeparture = false } = {}) {
    if (trainerId) this.defeatedTrainers.add(trainerId);
    const found = this.trainerEntities.find((t) => t.data.id === trainerId);
    if (found) {
      found.defeated = true;
      if (found.data?.despawnsOnDefeat) {
        if (deferDeparture) {
          found.departing = true;
        } else {
          found.departing = false;
          found.departed = true;
          if (found.inst?.root) found.inst.root.visible = false;
        }
      }
    }
    for (const t of this.trainerEntities) {
      if (t === found) continue;
      if (this._isTrainerRemoved(t) && t.inst?.root) {
        t.inst.root.visible = false;
      }
    }
    this._nearbyDirty = true;
    this.encounterCooldown = 2.0;
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  },

  isTrainerTransient(trainerId) {
    const found = this.trainerEntities.find((t) => t.data?.id === trainerId);
    const data =
      found?.data ||
      (Array.isArray(TRAINERS) ? TRAINERS.find((tr) => tr?.id === trainerId) : TRAINERS?.[trainerId]);
    return Boolean(data?.despawnsOnDefeat || data?.departMode);
  },

  markOrbCollected(orbId) {
    const found = this.orbEntities.find((o) => o.data.id === orbId);
    if (found) {
      found.collected = true;
      if (found.inst?.root) found.inst.root.visible = false;
    }
    this._nearbyDirty = true;
  },

  markHiddenItemCollected(hiddenId) {
    if (!hiddenId) return;
    this.hiddenItemsFound.add(hiddenId);
    this._promptKey = '';
    this.currentPrompt = null;
    this._updateInteractionPrompt();
  },

  _getHiddenItems() {
    return Array.isArray(HIDDEN_ITEMS) && HIDDEN_ITEMS.length > 0
      ? HIDDEN_ITEMS
      : Array.isArray(trainersMod.HIDDEN_ITEMS)
      ? trainersMod.HIDDEN_ITEMS
      : [];
  },

  scanHiddenItems() {
    const items = this._getHiddenItems().filter((h) => h && !this.hiddenItemsFound.has(h.id));
    if (items.length === 0) {
      return { found: false, distance: null, direction: null, item: null };
    }

    let nearest = null;
    let nearestDist = Infinity;
    for (const h of items) {
      const hx = h.x ?? h.pos?.x ?? 0;
      const hz = h.z ?? h.pos?.z ?? 0;
      const d = Math.hypot(hx - this.trainerPos.x, hz - this.trainerPos.z);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = h;
      }
    }

    if (!nearest) {
      return { found: false, distance: null, direction: null, item: null };
    }

    const hx = nearest.x ?? nearest.pos?.x ?? 0;
    const hz = nearest.z ?? nearest.pos?.z ?? 0;
    const dx = hx - this.trainerPos.x;
    const dz = hz - this.trainerPos.z;
    const distance = Math.round(nearestDist * 10) / 10;

    let direction = 'Right here';
    if (nearestDist > 2.2) {
      const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
      const norm = ((deg % 360) + 360) % 360;
      const dirs = [
        'North',
        'Northeast',
        'East',
        'Southeast',
        'South',
        'Southwest',
        'West',
        'Northwest',
      ];
      direction = dirs[Math.round(norm / 45) % 8];
    }

    const itemY = getEffectiveGroundHeight(hx, hz) + 0.45;
    this.vfx?.spawnBurst(new THREE.Vector3(hx, itemY, hz), 'Catch', 34, 4.8, 1.15);
    if (nearestDist > 10 && nearestDist > 1e-3) {
      const ux = dx / nearestDist;
      const uz = dz / nearestDist;
      const px = this.trainerPos.x + ux * 2.4;
      const pz = this.trainerPos.z + uz * 2.4;
      this.vfx?.spawnBurst(
        new THREE.Vector3(px, getEffectiveGroundHeight(px, pz) + 0.85, pz),
        'Electric',
        16,
        3.2,
        0.7
      );
    }

    return { found: true, distance, direction, item: nearest };
  },
};
