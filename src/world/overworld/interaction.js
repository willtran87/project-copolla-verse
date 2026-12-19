/**
 * Overworld: Interaction prompt (NPC/door/sign/item/HM prompts near the player).
 * Methods are installed on Overworld.prototype by ../overworld.js (`this` is the Overworld).
 */
import { SPECIES } from '../../data/creatures.js';
import { TILE_SIZE, TILE_CODES, getPokeredTile } from '../../data/pokeredWorldGrid.js';
import { ITEMS } from '../../data/items.js';
import { HM_REQUIREMENTS, WATER_PROBE_DISTS } from './shared.js';
import { hmGateLabel } from '../../data/hmGates.js';

export const interactionMethods = {
  _updateInteractionPrompt() {
    let best = null;
    let bestDist = 3.4;
    let bestDistSq = bestDist * bestDist;
    const px = this.trainerPos.x;
    const pz = this.trainerPos.z;

    // 1. Friendly NPCs
    for (let i = 0; i < this.npcEntities.length; i++) {
      const n = this.npcEntities[i];
      const dx = px - n.x;
      const dz = pz - n.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        const label =
          n.kind === 'heal'
            ? 'Heal Party & Open PC Box (Joe-Center)'
            : n.kind === 'shop'
            ? 'Shop at Joe-Mart'
            : n.kind === 'trade'
            ? `Trade with ${n.data.name || 'Trader Joe'}`
            : n.kind === 'daycare'
            ? `Visit Joe-Daycare (${n.data.name || 'Daycare Joe'})`
            : n.kind === 'slots'
            ? `Play Joe-Corner Slots (${n.data.name || 'Dealer Joe'})`
            : n.kind === 'old_man_tutorial'
            ? n.data.label || 'Talk to Old Man (Catching Demo)'
            : `Talk to ${n.data.name || 'NPC'}`;
        best = {
          kind: n.kind,
          id: n.data.id,
          label,
          npc: n.data,
        };
      }
    }

    // 1b. Story NPCs & Gift Pedestals
    for (let i = 0; i < this.storyEntities.length; i++) {
      const st = this.storyEntities[i];
      if (st.departed || (st.isPedestal && st.collected)) continue;
      if (st.inst?.root && !st.inst.root.visible) continue;
      const dx = px - st.x;
      const dz = pz - st.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        best = {
          kind: 'story_npc',
          id: st.data.id,
          label: st.data.label || `Talk to ${st.data.name || 'NPC'}`,
          storyNpc: st.data,
        };
      }
    }

    // 2. Trainers
    for (let i = 0; i < this.trainerEntities.length; i++) {
      const t = this.trainerEntities[i];
      if (this._isTrainerRemoved(t)) continue;
      const dx = px - t.x;
      const dz = pz - t.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        const titleName = this._formatTrainerName(t.data);
        best = {
          kind: 'trainer',
          id: t.data.id,
          label: t.defeated ? `Talk to ${titleName}` : `Challenge ${titleName}`,
          trainer: t.data,
          defeated: t.defeated,
        };
      }
    }

    // 3. Collectible Item Orbs
    let orbLim = Math.min(bestDist, 2.7);
    let orbLimSq = orbLim * orbLim;
    for (let i = 0; i < this.orbEntities.length; i++) {
      const o = this.orbEntities[i];
      if (o.collected) continue;
      const dx = px - o.x;
      const dz = pz - o.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < orbLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        orbLim = bestDist;
        orbLimSq = dSq;
        const itemName = ITEMS?.[o.data.itemId]?.name || o.data.itemId;
        const qty = o.data.qty ?? o.data.quantity ?? 1;
        best = {
          kind: 'item',
          id: o.data.id,
          label: `Pick up ${qty > 1 ? `${qty}x ` : ''}${itemName}`,
          orb: o.data,
        };
      }
    }

    // 3b. Hidden Items
    const hiddenItems = this._getHiddenItems();
    let hiddenLim = Math.min(bestDist, 2.2);
    let hiddenLimSq = hiddenLim * hiddenLim;
    for (let i = 0; i < hiddenItems.length; i++) {
      const h = hiddenItems[i];
      if (!h || this.hiddenItemsFound.has(h.id)) continue;
      const hx = h.x ?? h.pos?.x ?? 0;
      const hz = h.z ?? h.pos?.z ?? 0;
      const dx = px - hx;
      const dz = pz - hz;
      const dSq = dx * dx + dz * dz;
      if (dSq < hiddenLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        hiddenLim = bestDist;
        hiddenLimSq = dSq;
        best = {
          kind: 'hidden_item',
          id: h.id,
          label: 'Pick up Hidden Item',
          item: h,
          hiddenItem: h,
        };
      }
    }

    // 3c. Route Signs
    let signLim = Math.min(bestDist, 2.8);
    let signLimSq = signLim * signLim;
    for (let i = 0; i < this.signEntities.length; i++) {
      const s = this.signEntities[i];
      const dx = px - s.x;
      const dz = pz - s.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < signLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        signLim = bestDist;
        signLimSq = dSq;
        best = {
          kind: 'sign',
          id: s.data.id || `sign_${Math.round(s.x)}_${Math.round(s.z)}`,
          label: 'Read Sign',
          sign: s.data,
        };
      }
    }

    // 3d. Building Door Mats
    let doorLim = Math.min(bestDist, 2.1);
    let doorLimSq = doorLim * doorLim;
    for (let i = 0; i < this.doors.length; i++) {
      const d = this.doors[i];
      const dcx = typeof d._cx === 'number' ? d._cx : d.x;
      const dcz = typeof d._cz === 'number' ? d._cz : d.z;
      const dhw = d._hw || 0;
      const dhd = d._hd || 0;
      const nx = Math.max(dcx - dhw, Math.min(dcx + dhw, px));
      const nz = Math.max(dcz - dhd, Math.min(dcz + dhd, pz));
      const dx = px - nx;
      const dz = pz - nz;
      const dSq = dx * dx + dz * dz;
      if (dSq < doorLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        doorLim = bestDist;
        doorLimSq = dSq;
        const doorLabel = String(d.label || d.doorId)
          .replace(/\{PLAYER\}/gi, this.playerName || 'JOE')
          .replace(/\{RIVAL\}/gi, this.rivalName || 'EVIL JOE');
        const ssAnneDeparted =
          d.doorId === 'ss_anne' && this.storyFlags.has('ss_anne_departed');
        best = {
          kind: 'door',
          id: d.doorId,
          label: ssAnneDeparted ? 'Inspect Vermilion Harbor Pier' : `Enter ${doorLabel}`,
          door: d,
        };
      }
    }

    // 4. Static Copollamons (Snorlax blockers)
    for (let i = 0; i < this.staticEntities.length; i++) {
      const stat = this.staticEntities[i];
      if (stat.defeated) continue;
      const dx = px - stat.x;
      const dz = pz - stat.z;
      const dSq = dx * dx + dz * dz;
      const maxRange = stat.isMewtwo ? 4.0 : stat.speciesId === 'snorlaxjoe' ? 3.8 : 3.4;
      const thresh = Math.min(maxRange, bestDist + 0.6);
      if (dSq < thresh * thresh) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        const spName = stat.data?.name || SPECIES[stat.speciesId]?.name || stat.speciesId;
        best = {
          kind: stat.isMewtwo ? 'legendary' : 'static_encounter',
          id: stat.id,
          staticId: stat.id,
          speciesId: stat.speciesId,
          level: stat.level,
          label: stat.isMewtwo
            ? `Challenge Legendary Lv.${stat.level} ${spName}!`
            : `Challenge Lv.${stat.level} ${spName}!`,
        };
      }
    }

    // 5. Cuttable Bushes (KANTO_CUT_BUSHES)
    let bushLim = Math.min(bestDist, 2.8);
    let bushLimSq = bushLim * bushLim;
    for (let i = 0; i < this.cutBushEntities.length; i++) {
      const b = this.cutBushEntities[i];
      if (b.cleared || this.cutBushesCleared.has(b.id)) continue;
      const dx = px - b.x;
      const dz = pz - b.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bushLimSq) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        bushLim = bestDist;
        bushLimSq = dSq;
        const hasCutHm = this.keyItems.has('hm01_cut');
        const hasCutBadge = this.badges.has(HM_REQUIREMENTS.hm01_cut || 'cascade_badge');
        const canCut = hasCutHm && hasCutBadge;
        best = {
          kind: 'cut_bush',
          id: b.id,
          bush: b.data,
          canCut,
          label: hmGateLabel('cut', hasCutHm, hasCutBadge),
        };
      }
    }

    // 6. Active World Progression Gates (KANTO_WORLD_GATES)
    for (let i = 0; i < this.worldGateEntities.length; i++) {
      const g = this.worldGateEntities[i];
      if (!this._isWorldGateBlocked(g.data)) continue;
      const dx = px - g.x;
      const dz = pz - g.z;
      const dSq = dx * dx + dz * dz;
      const gatePromptRange = Math.max(3.2, (g.data.radius || 2.6) + 1.0);
      const thresh = Math.min(gatePromptRange, bestDist + 0.5);
      if (dSq < thresh * thresh) {
        bestDistSq = dSq;
        bestDist = Math.sqrt(dSq);
        best = {
          kind: 'world_gate',
          id: g.id,
          gate: g.data,
          label: `Talk to ${g.data.blockedSpeaker || g.data.name || 'Guard'}`,
        };
      }
    }

    // 7. Water Edge (Surf & Fishing prompt when facing deep water)
    if (!best && !this.surfActive) {
      const fx = Math.sin(this.trainerYaw);
      const fz = Math.cos(this.trainerYaw);
      let facingWater = this._facingWater;
      let facingSurfZoneWater = false;
      for (let pi = 0; pi < WATER_PROBE_DISTS.length; pi++) {
        const probeDist = WATER_PROBE_DISTS[pi];
        const wx = px + fx * probeDist;
        const wz = pz + fz * probeDist;
        const wtx = Math.floor(wx / TILE_SIZE + 170);
        const wtz = Math.floor(wz / TILE_SIZE + 180);
        if (getPokeredTile(wtx, wtz) === TILE_CODES.WATER) {
          facingWater = true;
          facingSurfZoneWater = true;
          break;
        }
        // Don't "see" water past a fence/tree/ledge between the player and the shore.
        const ptx = Math.floor(px / TILE_SIZE + 170);
        const ptz = Math.floor(pz / TILE_SIZE + 180);
        if ((wtx !== ptx || wtz !== ptz) && this._isTileSolid(wtx, wtz)) break;
      }
      if (facingWater) {
        const hasSurfHm = this.keyItems.has('hm03_surf');
        const hasSurfBadge = this.badges.has(HM_REQUIREMENTS.hm03_surf || 'soul_badge');
        const canSurf = facingSurfZoneWater && hasSurfHm && hasSurfBadge;
        const rodId = this.keyItems.has('super_rod')
          ? 'super_rod'
          : this.keyItems.has('good_rod')
          ? 'good_rod'
          : this.keyItems.has('old_rod')
          ? 'old_rod'
          : null;
        const canFish = Boolean(rodId);
        best = {
          kind: 'water_edge',
          id: 'surf_water',
          label: facingSurfZoneWater
            ? hmGateLabel('surf', hasSurfHm, hasSurfBadge)
            : canFish
            ? 'Fish Here (Non-Surfable Waters)'
            : 'Deep Water (Non-Surfable)',
          canSurf,
          canFish,
          rodId,
        };
      }
    }

    const nearHeal = best?.kind === 'heal';
    if (nearHeal !== this.nearShrine) {
      this.nearShrine = nearHeal;
      this.callbacks.onShrineProximity?.(nearHeal);
    }

    const nextKey = best
      ? `${best.kind}:${best.id}:${best.defeated ? 1 : 0}:${best.canSurf ? 1 : 0}:${best.canCut ? 1 : 0}:${best.label || ''}`
      : '';
    if (nextKey !== this._promptKey) {
      this._promptKey = nextKey;
      this.currentPrompt = best;
      this.callbacks.onInteractionPrompt?.(best);
    }
  },
};
