/**
 * InteriorManager methods — Puzzle and persistent world-toggle state: Vermilion trash cans, Cinnabar quiz doors, Cut bushes,
 * Strength boulders (incl. Seafoam drop flags), Rocket Hideout poster, Tower Marowak, Silph card key/doors,
 * and indoor hidden items.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import { ITEMS } from '../../data/items.js';
// Namespace import so a missing/late `POKERED_INTERIOR_HIDDEN_ITEMS` export never breaks Vite/Node linking.
import * as extraItemsMod from '../../data/pokeredExtraItems.js';
import { audio } from '../../engine/audio.js';
import { STAGE_Y } from './shared.js';
import { isCardDoorOpen, isLegacyAllDoorsOpen, listAllCardDoors } from '../dungeonBuilder/cardDoors.js';

export const puzzleMethods = {
  // ---------- Puzzle State Helpers ----------

  _initVermilionTrashPuzzle() {
    const cols = 5;
    const rows = 3;
    const total = cols * rows;
    const s1 = Math.floor(Math.random() * total);
    const r = Math.floor(s1 / cols);
    const c = s1 % cols;
    const neighbors = [];
    if (r > 0) neighbors.push((r - 1) * cols + c);
    if (r < rows - 1) neighbors.push((r + 1) * cols + c);
    if (c > 0) neighbors.push(r * cols + (c - 1));
    if (c < cols - 1) neighbors.push(r * cols + (c + 1));
    const s2 = neighbors[Math.floor(Math.random() * neighbors.length)];
    this._vermilionSwitch1 = s1;
    this._vermilionSwitch2 = s2;
    this._vermilionStep = 0;
  },

  solveTrashCan(idx) {
    if (this._vermilionSolved) {
      return {
        status: 'already_solved',
        idx,
        solved: true,
        message: 'The electric barrier is already deactivated!',
      };
    }
    if (this._vermilionStep === 0) {
      if (idx === this._vermilionSwitch1) {
        this._vermilionStep = 1;
        audio.playSelect?.();
        return {
          status: 'first_switch',
          idx,
          solved: false,
          message: "Hey! There is a switch under the trash! Turn it on! The 1st electric lock opened!",
        };
      }
      audio.playBump?.();
      return {
        status: 'empty',
        idx,
        solved: false,
        message: 'Nope! There is only trash here.',
      };
    }

    if (idx === this._vermilionSwitch2) {
      this._vermilionStep = 2;
      this._vermilionSolved = true;
      this._setStoryFlag('vermilion_gym_solved');
      this._refreshDynamicVisuals();
      audio.playBadge?.() ?? audio.playCatchSuccess?.() ?? audio.playSelect?.();
      return {
        status: 'solved',
        idx,
        solved: true,
        message: 'Click! The 2nd electric lock opened! The motorized barrier to Lt. Surge Joe is open!',
      };
    }
    if (idx === this._vermilionSwitch1) {
      return {
        status: 'same_switch',
        idx,
        solved: false,
        message: 'The 1st switch is already active! Check an orthogonally adjacent trash can!',
      };
    }

    this._initVermilionTrashPuzzle();
    audio.playBump?.();
    return {
      status: 'reset',
      idx,
      solved: false,
      message: 'Nope! The electric locks reset! Find the 1st switch again.',
    };
  },

  isCinnabarChamberOpen(idx) {
    const trainerIds = ['cinnabar_quiz_1', 'cinnabar_quiz_2', 'cinnabar_quiz_3'];
    const tid = trainerIds[idx];
    return Boolean(
      this._cinnabarSolvedQuizzes.has(idx) ||
        this.state.storyFlags.has(`cinnabar_quiz_${idx}`) ||
        (tid && this.state.defeatedTrainers.has(tid)) ||
        this.state.badges.has('volcano_badge')
    );
  },

  solveCinnabarQuiz(idx) {
    const num = Number(idx);
    if (!Number.isFinite(num)) return false;
    this._cinnabarSolvedQuizzes.add(num);
    this._setStoryFlag(`cinnabar_quiz_${num}`);
    this._refreshDynamicVisuals();
    audio.playBadge?.() ?? audio.playSelect?.();
    return true;
  },

  markCutBushCleared(bushId) {
    if (!bushId) return;
    this.state.cutBushesCleared.add(bushId);
    this._setStoryFlag(`cut_${bushId}`);
    const room = this.rooms.get(this.activeRoomId);
    for (const r of this.rooms.values()) {
      for (const ent of r.entities) {
        if (ent.kind === 'cut_bush' && ent.id === bushId) {
          if (ent.mesh) ent.mesh.visible = false;
        }
      }
    }
    if (room && this.vfx) {
      const ent = room.entities.find((e) => e.id === bushId);
      if (ent) {
        this.vfx.spawnBurst?.(new THREE.Vector3(room.offsetX + ent.x, STAGE_Y + 0.6, ent.z), 'Grass', 18, 2.5, 0.5);
      }
    }
    audio.playSelect?.();
    this._refreshDynamicVisuals();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  },

  markBoulderPushed(boulderId) {
    if (!boulderId) return;
    this.state.pushedBoulders.add(boulderId);
    this._setStoryFlag(`pushed_${boulderId}`);
    let hostRoomId = null;
    let droppedEnt = null;
    for (const r of this.rooms.values()) {
      for (const ent of r.entities) {
        if (ent.kind === 'strength_boulder' && ent.id === boulderId) {
          hostRoomId = r.id;
          const tx = ent.pushedX !== undefined ? ent.pushedX : ent.origX;
          const tz = ent.pushedZ !== undefined ? ent.pushedZ : ent.origZ;
          const ty = ent.pushedY !== undefined ? ent.pushedY : ent.origY;
          if (ent.mesh) ent.mesh.position.set(tx, ty, tz);
          ent.x = tx;
          ent.z = tz;
          if (ent.obstacleRef) {
            ent.obstacleRef.x = tx;
            ent.obstacleRef.z = tz;
          }
          if (ent.dropsToHole) droppedEnt = ent;
        }
      }
    }
    this._handleBoulderPuzzleFlags(boulderId, hostRoomId, droppedEnt);
    audio.playBump?.();
    this._refreshDynamicVisuals();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  },

  /**
   * Boulder side-effects for Seafoam Islands (hole drops -> B4F current) and
   * Victory Road (pressure switches). Flags:
   *  - `seafoam_boulder_dropped_<boulderId>` (+ `seafoam_b4f_current_stopped` once both B3F boulders fell)
   *  - `victory_road_<1f|2f|3f>_switch`
   */
  _handleBoulderPuzzleFlags(boulderId, hostRoomId, droppedEnt) {
    if (!hostRoomId) return;
    // Read the live Set each time: _setStoryFlag() may trigger a host re-sync that swaps it.
    const has = (f) => this.state.storyFlags.has(f);
    const toast = (msg) => {
      this.callbacks.onToast?.(msg);
      this.callbacks.onPuzzleEvent?.({ roomId: hostRoomId, boulderId, message: msg });
    };

    if (hostRoomId.startsWith('seafoam_islands') && droppedEnt) {
      const dropFlag = `seafoam_boulder_dropped_${boulderId}`;
      if (!has(dropFlag)) {
        this._setStoryFlag(dropFlag);
        if (droppedEnt.mesh) droppedEnt.mesh.visible = false;
        const b3a = has('seafoam_boulder_dropped_seafoam_islands_b3f_boulder_5');
        const b3b = has('seafoam_boulder_dropped_seafoam_islands_b3f_boulder_6');
        if (hostRoomId === 'seafoam_islands_b3f' && b3a && b3b) {
          this._setStoryFlag('seafoam_b4f_current_stopped');
          toast('The boulders plugged the current below — the rushing water on B4F calms down!');
        } else if (hostRoomId === 'seafoam_islands_b3f') {
          toast('SPLASH! The boulder sank into the current below...');
        } else {
          toast('The boulder fell down the hole with a loud THUD!');
        }
      }
    }

    const vrFloor = { victory_road: '1f', victory_road_2f: '2f', victory_road_3f: '3f' }[hostRoomId];
    if (vrFloor) {
      const swFlag = `victory_road_${vrFloor}_switch`;
      if (!has(swFlag)) {
        this._setStoryFlag(swFlag);
        toast('CLICK! The boulder pressed the floor switch — a rock gate rumbles open!');
      }
    }
  },

  isRocketPosterOpened() {
    return Boolean(
      this._rocketPosterOpened ||
        this.state.storyFlags.has('rocket_poster_opened') ||
        this.state.defeatedTrainers.has('hideout_giovanni')
    );
  },

  openRocketPoster() {
    this._rocketPosterOpened = true;
    this._setStoryFlag('rocket_poster_opened');
    this._refreshDynamicVisuals();
    audio.playStairs?.() ?? audio.playSelect?.();
  },

  isTowerMarowakCalmed() {
    return Boolean(
      this._marowakCalmed ||
        this.state.storyFlags.has('marowak_calmed') ||
        this.state.storyFlags.has('fuji_saved')
    );
  },

  calmTowerMarowak() {
    this._marowakCalmed = true;
    this._setStoryFlag('marowak_calmed');
    for (const rid of ['pokemon_tower_6f', 'pokemon_tower']) {
      const tower = this.rooms.get(rid);
      if (tower) {
        const ent = tower.entities.find((e) => e.kind === 'tower_marowak');
        if (ent?.mesh) ent.mesh.visible = Boolean(this._marowakAscending);
      }
    }
    this._refreshDynamicVisuals();
    audio.playHeal?.() ?? audio.playBadge?.();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  },

  pickupSilphCardKey() {
    this._silphCardKeyTaken = true;
    this.state.keyItems.add('card_key');
    this._setStoryFlag('silph_card_key_taken');
    for (const rid of ['silph_co_5f', 'silph_co']) {
      const silph = this.rooms.get(rid);
      if (silph) {
        const ent = silph.entities.find((e) => e.kind === 'card_key_pickup');
        if (ent?.mesh) ent.mesh.visible = false;
      }
    }
    this._refreshDynamicVisuals();
    audio.playCatchSuccess?.() ?? audio.playSelect?.();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
  },

  /**
   * Unlock ONE Silph Co. card door (see ../dungeonBuilder/cardDoors.js for ids and persistence).
   * `doorId` defaults to the door of the current 'card_key_door' prompt, else the nearest closed door
   * in the active room (callers that predate per-door ids pass no argument).
   * @returns {string|null} the door id that was opened
   */
  openSilphCardDoor(doorId = null) {
    const id = doorId || this._resolveSilphCardDoorId();
    if (!id) return null;
    // Legacy save ("all doors open" via the old global flag): materialize every door before the marker
    // turns the legacy meaning off, so nothing that was open closes again.
    if (isLegacyAllDoorsOpen(this.state.storyFlags)) {
      for (const d of listAllCardDoors()) this._setStoryFlag(`silph_door_open_${d.id}`);
    }
    // Marker first: from now on the legacy global flag (which the host may still add) is ignored.
    this._setStoryFlag('silph_card_doors_v2');
    this._setStoryFlag(`silph_door_open_${id}`);
    this._refreshDynamicVisuals();
    audio.playStairs?.() ?? audio.playSelect?.();
    if (this.active) {
      this._promptKey = '';
      this._updateInteractionPrompt();
    }
    return id;
  },

  /** Door id for openSilphCardDoor() without an argument: current prompt's door, else nearest closed door. */
  _resolveSilphCardDoorId() {
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return null;
    const doors = room.entities.filter((e) => e.kind === 'card_key_door' && e.cardDoorId);
    if (!doors.length) return null;
    const p = this.currentPrompt;
    if (p?.kind === 'card_key_door' && p.id) {
      const hit = doors.find((e) => e.id === p.id);
      if (hit) return hit.cardDoorId;
    }
    const closed = doors.filter((e) => !isCardDoorOpen(this.state.storyFlags, e.cardDoorId));
    if (!closed.length || !this.trainerPos) return closed[0]?.cardDoorId ?? null;
    const lx = this.trainerPos.x - (room.offsetX || 0);
    const lz = this.trainerPos.z;
    let best = null;
    let bestD = Infinity;
    for (const e of closed) {
      const d = Math.hypot(e.x - lx, e.z - lz);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best.cardDoorId;
  },

  /** Normalized hidden-item list for an interior room (reads `POKERED_INTERIOR_HIDDEN_ITEMS[roomId]` gracefully). */
  _getInteriorHiddenItems(room = this.rooms.get(this.activeRoomId)) {
    if (!room) return [];
    const table = extraItemsMod.POKERED_INTERIOR_HIDDEN_ITEMS || {};
    const raw = table[room.id];
    const list = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? [raw] : [];
    if (!list.length) return [];
    const cache = (room._hiddenItemCache ||= new Map());
    const out = [];
    for (const h of list) {
      if (!h || !h.id) continue;
      let norm = cache.get(h.id);
      if (!norm) {
        let x = Number.isFinite(h.x) ? h.x : null;
        let z = Number.isFinite(h.z) ? h.z : null;
        const tg = room.tileGrid;
        if ((x === null || z === null) && tg && Number.isFinite(h.tx) && Number.isFinite(h.ty)) {
          const ts = tg.tileSize || 1.25;
          x = (h.tx + 0.5) * ts - tg.halfW;
          z = (h.ty + 0.5) * ts - tg.halfD;
        }
        if (x === null || z === null) continue;
        norm = {
          ...h,
          x,
          z,
          qty: h.qty ?? 1,
          itemName: h.itemName || ITEMS[h.itemId]?.name || String(h.itemId || 'item').replace(/_/g, ' ').toUpperCase(),
        };
        cache.set(h.id, norm);
      }
      out.push(norm);
    }
    return out;
  },

  _isInteriorHiddenItemFound(h) {
    const f = this.state.storyFlags;
    return f.has(h.id) || f.has(`interior_hidden_item_${h.id}`);
  },

  /** Call after the player collects an interior hidden item (stores `<id>` + `interior_hidden_item_<id>` story flags). */
  markInteriorHiddenItemCollected(hiddenId) {
    if (!hiddenId) return;
    this._setStoryFlag(hiddenId);
    this._setStoryFlag(`interior_hidden_item_${hiddenId}`);
    this._dynamicVisualsDirty = true;
    this._promptKey = '';
    this.currentPrompt = null;
    if (this.active) this._updateInteractionPrompt();
  },

  /** Itemfinder (joe_finder) helper: nearest uncollected hidden item in the active interior. */
  findNearestInteriorHiddenItem() {
    const room = this.rooms.get(this.activeRoomId);
    if (!room) return null;
    const lx = this.trainerPos.x - room.offsetX;
    const lz = this.trainerPos.z;
    let nearest = null;
    let nearestDist = Infinity;
    for (const h of this._getInteriorHiddenItems(room)) {
      if (this._isInteriorHiddenItemFound(h)) continue;
      const d = Math.hypot(h.x - lx, h.z - lz);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = h;
      }
    }
    if (!nearest) return null;
    let dirLabel = 'Right here';
    if (nearestDist > 2.2) {
      const deg = (Math.atan2(nearest.x - lx, -(nearest.z - lz)) * 180) / Math.PI;
      const norm = ((deg % 360) + 360) % 360;
      const dirs = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
      dirLabel = dirs[Math.round(norm / 45) % 8];
    }
    return { item: nearest, dist: Math.round(nearestDist * 10) / 10, dirLabel };
  },
};
