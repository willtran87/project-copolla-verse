/**
 * InteriorManager methods — Joe-themed room decor overlays applied to exact Gen 1 rooms, plus Elite Four room entity fixes.
 *
 * Mixed into InteriorManager.prototype by ../interiors.js (`this` is the InteriorManager).
 */
import * as THREE from 'three';
import {
  getStdMat,
  getGlassMat,
  createFramedJoePortrait,
  createJoeTvScreenTexture,
  createJoeFloorCrestMesh,
  buildJoeGuardianBust,
  createJoePlaqueTexture,
  createAncientJoessilDisplay,
  createJoeLumbiaShuttleDisplay,
} from '../interiorStyles.js';
import { INTERIOR_TILES } from '../../data/pokeredInteriorData.js';
import { tileToLocal } from '../dungeonBuilder.js';
import { TRAINERS, getBoxGeo, getCylGeo } from './shared.js';

export const roomDecorMethods = {
  // ---------- Build All 111 Exact Kanto Interiors & Dungeons (Lazy Registry) ----------

  _fixEliteFourRoomEntities(room, roomId, spec) {
    if (!room) return;
    if (roomId === 'indigo_league') {
      const movedBosses = new Set(['e4_bruno', 'e4_agatha', 'e4_lance', 'champion_rival']);
      const removedObstacles = new Set();
      room.entities = room.entities.filter((ent) => {
        if (!movedBosses.has(ent.id)) return true;
        if (ent.inst?.root) room.group.remove(ent.inst.root);
        if (ent.obstacleRef) removedObstacles.add(ent.obstacleRef);
        return false;
      });
      if (removedObstacles.size > 0) {
        room.circles = room.circles.filter((c) => !removedObstacles.has(c));
      }
      return;
    }

    const e4BossMap = {
      brunos_room: { id: 'e4_bruno', sprite: 'SPRITE_BRUNO' },
      agathas_room: { id: 'e4_agatha', sprite: 'SPRITE_AGATHA' },
      lances_room: { id: 'e4_lance', sprite: 'SPRITE_LANCE' },
      champions_room: { id: 'champion_rival', sprite: 'SPRITE_BLUE' },
    };
    const cfg = e4BossMap[roomId];
    if (!cfg || !TRAINERS[cfg.id]) return;
    if (room.entities.some((e) => e.id === cfg.id)) return;

    const obj = (spec?.objectEvents || []).find(
      (o) => o.sprite === cfg.sprite || o.trainerClass
    );
    const tx = obj ? obj.x : Math.floor((spec?.w || 10) * 0.5);
    const ty = obj ? obj.y : 2;
    const pt = room.tileGrid ? tileToLocal(room.tileGrid, tx, ty) : { x: 0, z: -2 };
    this._addTrainerById(room, cfg.id, {
      x: pt.x,
      z: pt.z,
      yaw: 0,
      interactRadius: 2.7,
    });
  },

  _applyJoeRoomDecor(room, roomId, spec) {
    if (!room?.group || !spec) return;
    const S = 1.25;
    const halfW = spec.w * S * 0.5;
    const halfD = spec.h * S * 0.5;
    const tg = room.tileGrid;
    const tileAtLocal = (tx, ty) => {
      if (!tg?.tiles || tx < 0 || ty < 0 || tx >= tg.w || ty >= tg.h) return -1;
      return tg.tiles[ty * tg.w + tx];
    };
    const isWall = (tx, ty) => {
      const t = tileAtLocal(tx, ty);
      return t === INTERIOR_TILES.WALL || t === INTERIOR_TILES.VOID;
    };
    const isFloor = (tx, ty) => {
      const t = tileAtLocal(tx, ty);
      return t === INTERIOR_TILES.FLOOR || t === INTERIOR_TILES.PATH;
    };
    const findNorthWallWorld = (preferX = 0, usedXs = []) => {
      if (!tg?.tiles) return null;
      let best = null;
      let bestDist = Infinity;
      for (let ty = 0; ty < Math.min(3, tg.h - 1); ty++) {
        for (let tx = 1; tx < tg.w - 1; tx++) {
          if (tileAtLocal(tx, ty) !== INTERIOR_TILES.WALL) continue;
          if (!isFloor(tx, ty + 1) && tileAtLocal(tx, ty + 1) !== INTERIOR_TILES.COUNTER && tileAtLocal(tx, ty + 1) !== INTERIOR_TILES.TABLE) continue;
          const wx = (tx + 0.5) * S - halfW;
          const wz = (ty + 1) * S - halfD + 0.03;
          if (usedXs.some((ux) => Math.abs(ux - wx) < 1.8)) continue;
          const d = Math.abs(wx - preferX) + ty * 3.0;
          if (d < bestDist) {
            bestDist = d;
            best = { x: wx, z: wz };
          }
        }
      }
      return best;
    };
    const mountPortrait = (variant, preferX, usedXs, { y = 1.48, scale = 0.92 } = {}) => {
      const spot = findNorthWallWorld(preferX, usedXs);
      if (!spot) {
        // Fallback: hover flush near the inner north wall edge
        const fbX = preferX;
        const fbZ = -halfD + S + 0.03;
        if (usedXs.some((ux) => Math.abs(ux - fbX) < 1.8)) return;
        usedXs.push(fbX);
        const p = createFramedJoePortrait(variant, { scale });
        p.position.set(fbX, y, fbZ);
        room.group.add(p);
        return;
      }
      usedXs.push(spot.x);
      const p = createFramedJoePortrait(variant, { scale });
      p.position.set(spot.x, y, spot.z);
      room.group.add(p);
    };
    const addFloorCrest = (x, z, radius = 1.35, variant = 'joeball') => {
      const crest = createJoeFloorCrestMesh(radius, variant);
      crest.position.set(x, 0.015, z);
      room.group.add(crest);
    };
    const addGuardianPedestal = (x, z, colorHex = 0xeab308, scale = 0.85, portraitKey = 'prof_joe') => {
      const stoneMat = getStdMat(0xcbd5e1, { roughness: 0.68, flatShading: true });
      const pedMat = getStdMat(colorHex, { roughness: 0.52, metalness: 0.25, flatShading: true });
      const ped = new THREE.Mesh(getCylGeo(0.28, 0.34, 0.88, 8), pedMat);
      ped.position.set(x, 0.44, z);
      room.group.add(ped);
      buildJoeGuardianBust(room.group, x, 0.88, z, pedMat, { stoneMat, scale, portraitKey });
    };

    const used = [];

    const GYM_PORTRAITS = {
      pewter_gym: 'brock_joe',
      cerulean_gym: 'misty_joe',
      vermilion_gym: 'lt_surge_joe',
      celadon_gym: 'erika_joe',
      fuchsia_gym: 'koga_joe',
      saffron_gym: 'sabrina_joe',
      cinnabar_gym: 'blaine_joe',
      viridian_gym: 'viridian_giovanni',
    };
    const GYM_BUST_KEYS = {
      ...GYM_PORTRAITS,
      viridian_gym: 'giovanni_joe',
    };
    const LEAGUE_PORTRAITS = {
      indigo_lobby: { left: 'indigo_league', right: 'hall_of_fame', bust: 'lance_joe' },
      indigo_league: { left: 'lorelei_joe', right: 'lorelei_joe', bust: 'lorelei_joe' },
      brunos_room: { left: 'bruno_joe', right: 'bruno_joe', bust: 'bruno_joe' },
      agathas_room: { left: 'agatha_joe', right: 'agatha_joe', bust: 'agatha_joe' },
      lances_room: { left: 'lance_joe', right: 'lance_joe', bust: 'lance_joe' },
      champions_room: { left: 'rival_joe', right: 'rival_joe', bust: 'rival_joe' },
      hall_of_fame: { left: 'hall_of_fame', right: 'hall_of_fame', bust: 'prof_joe' },
    };

    if (roomId === 'joe_center') {
      mountPortrait('nurse_joe', -halfW * 0.42, used, { y: 1.5, scale: 0.9 });
      mountPortrait('nurse_joe', halfW * 0.42, used, { y: 1.5, scale: 0.9 });
      addFloorCrest(0, 0.85, 1.35, 'joeball');
    } else if (roomId === 'joe_mart' || roomId === 'celadon_dept') {
      mountPortrait('mart_clerk', -halfW * 0.36, used, { y: 1.5, scale: 0.9 });
      if (spec.w >= 14) mountPortrait('mart_clerk', halfW * 0.36, used, { y: 1.5, scale: 0.9 });
    } else if (roomId === 'prof_lab') {
      mountPortrait('prof_joe', -1.8, used, { y: 1.5, scale: 0.95 });
      if (spec.w >= 14) mountPortrait('prof_joe', 2.4, used, { y: 1.5, scale: 0.95 });
    } else if (roomId === 'cinnabar_lab' || roomId === 'cinnabar_lab_fossil_room') {
      mountPortrait('scientist_joe', -1.8, used, { y: 1.5, scale: 0.95 });
      if (spec.w >= 14) mountPortrait('scientist_joe', 2.4, used, { y: 1.5, scale: 0.95 });
    } else if (roomId === 'house_1f') {
      mountPortrait('mama_joe', -halfW * 0.38, used, { y: 1.5, scale: 0.88 });
    } else if (roomId === 'rival_house') {
      mountPortrait('daisy_joe', -halfW * 0.38, used, { y: 1.5, scale: 0.88 });
    } else if (roomId === 'bills_cottage') {
      mountPortrait('bill_joe', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'fuji_house') {
      mountPortrait('mr_fuji', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'warden_house') {
      mountPortrait('safari_warden', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'fighting_dojo') {
      mountPortrait('blackbelt_joe', -halfW * 0.42, used, { y: 1.5, scale: 0.94 });
      mountPortrait('blackbelt_joe', halfW * 0.42, used, { y: 1.5, scale: 0.94 });
    } else if (roomId === 'vermilion_fan_club') {
      mountPortrait('fan_club_chair', 0, used, { y: 1.5, scale: 0.92 });
    } else if (roomId === 'joe_corner' || roomId === 'joe_corner_prize_room') {
      mountPortrait('wanted_giovanni', -halfW * 0.48, used, { y: 1.48, scale: 0.92 });
      mountPortrait('wanted_giovanni', halfW * 0.48, used, { y: 1.48, scale: 0.92 });
      if (roomId === 'joe_corner') {
        addFloorCrest(0, 1.2, 1.5, 'rocket_rj');
      }
    } else if (LEAGUE_PORTRAITS[roomId]) {
      const lp = LEAGUE_PORTRAITS[roomId];
      mountPortrait(lp.left, -2.2, used, { y: 1.55, scale: 0.92 });
      mountPortrait(lp.right, 2.2, used, { y: 1.55, scale: 0.92 });
      // Non-colliding guardian Joe busts tucked beside the north wall
      const bz = -halfD + S + 0.55;
      const bx = Math.max(1.8, Math.min(halfW - S - 0.65, 3.2));
      addGuardianPedestal(-bx, bz, 0xeab308, 0.86, lp.bust);
      addGuardianPedestal(bx, bz, 0xeab308, 0.86, lp.bust);
    } else if (roomId.endsWith('_gym')) {
      const leaderPreset = GYM_PORTRAITS[roomId] || 'prof_joe';
      const leaderBustKey = GYM_BUST_KEYS[roomId] || 'prof_joe';
      mountPortrait(leaderPreset, 0, used, { y: 1.55, scale: 0.96 });
      // Place inlaid Joeball "J" crest on the best unobstructed open floor spot (preferring centered south foyer)
      let crestX = 0;
      let crestZ = halfD - S * 2.0;
      let crestR = 1.15;
      if (tg?.tiles) {
        let bestScore = -1e9;
        for (let y = 1; y < tg.h - 1; y += 0.5) {
          for (let x = 1; x < tg.w - 1; x += 0.5) {
            const wx = x * S - halfW;
            const wz = y * S - halfD;
            let minD = 99;
            for (let ty = 0; ty < tg.h; ty++) {
              for (let tx = 0; tx < tg.w; tx++) {
                if (!isFloor(tx, ty)) {
                  const ox = (tx + 0.5) * S - halfW;
                  const oz = (ty + 0.5) * S - halfD;
                  const d = Math.hypot(
                    Math.max(0, Math.abs(wx - ox) - S * 0.5),
                    Math.max(0, Math.abs(wz - oz) - S * 0.5)
                  );
                  if (d < minD) minD = d;
                }
              }
            }
            if (minD < 0.75) continue;
            const score = Math.min(minD, 1.45) * 8 + (y / tg.h) * 3.0 - Math.abs(wx) * 1.1;
            if (score > bestScore) {
              bestScore = score;
              crestX = wx;
              crestZ = wz;
              crestR = Math.min(1.4, Math.max(0.72, minD - 0.1));
            }
          }
        }
      }
      addFloorCrest(crestX, crestZ, crestR, 'joeball');
      // Upgrade any Gym entrance statue entity with a sculpted Gym Leader Joe guardian bust
      const statues = (room.entities || []).filter((e) => e.kind === 'gym_statue' || /statue/i.test(e.id || ''));
      if (statues.length) {
        for (const st of statues) {
          buildJoeGuardianBust(room.group, st.x, 0.96, st.z, getStdMat(0x64748b, 0.65), { scale: 0.82, portraitKey: leaderBustKey });
        }
      } else {
        const bz = -halfD + S + 0.65;
        const bx = Math.max(2.0, Math.min(halfW - S - 0.65, 3.4));
        addGuardianPedestal(-bx, bz, 0x94a3b8, 0.8, leaderBustKey);
        addGuardianPedestal(bx, bz, 0x94a3b8, 0.8, leaderBustKey);
      }
    } else if (roomId === 'pewter_museum' || roomId === 'pewter_museum_2f') {
      mountPortrait('museum_curator', 0, used, { y: 1.55, scale: 0.94 });
      const exhibitZ = -halfD + S + 1.45;
      const exOffset = Math.min(halfW - S - 1.4, roomId === 'pewter_museum_2f' ? 2.6 : 4.2);
      const is2F = roomId === 'pewter_museum_2f';

      const makeExhibit = (ex, title, subtitle, lines, isShuttle) => {
        const vitrineBase = new THREE.Mesh(getBoxGeo(1.15, 0.72, 0.95), getStdMat(0x57534e, 0.78));
        vitrineBase.position.set(ex, 0.36, exhibitZ);
        room.group.add(vitrineBase);
        const rim = new THREE.Mesh(getBoxGeo(1.22, 0.08, 1.02), getStdMat(0xa8a29e, 0.62));
        rim.position.set(ex, 0.74, exhibitZ);
        room.group.add(rim);
        const model = isShuttle ? createJoeLumbiaShuttleDisplay() : createAncientJoessilDisplay();
        model.position.set(ex, 0.78, exhibitZ);
        room.group.add(model);
        const glass = new THREE.Mesh(
          getBoxGeo(1.06, 0.68, 0.86),
          getGlassMat(0xbae6fd, 0x38bdf8, 0.16, { transparent: true, opacity: 0.35 })
        );
        glass.position.set(ex, 1.12, exhibitZ);
        room.group.add(glass);

        const plaqueTex = createJoePlaqueTexture(title, subtitle, lines);
        const plaque = new THREE.Mesh(
          getBoxGeo(0.76, 0.36, 0.04),
          getStdMat(0xffffff, { map: plaqueTex, emissive: 0x332200, emissiveMap: plaqueTex, emissiveIntensity: 0.28, flatShading: false })
        );
        plaque.position.set(ex, 0.56, exhibitZ + 0.5);
        plaque.rotation.x = -0.25;
        room.group.add(plaque);

        room.entities.push({
          id: `${roomId}_${isShuttle ? 'joelumbia' : 'joessil'}_plaque`,
          kind: 'npc',
          x: ex,
          z: exhibitZ + 0.75,
          interactRadius: 2.0,
          label: `Read Plaque: ${title}`,
          npc: {
            id: `${roomId}_${isShuttle ? 'joelumbia' : 'joessil'}_plaque`,
            name: title,
            dialogue: lines,
          },
        });
      };

      if (is2F) {
        makeExhibit(
          exOffset,
          'SPACE SHUTTLE JOE-LUMBIA',
          'ORBITAL EXHIBIT',
          [
            'Space Shuttle Joe-lumbia carried the first Joeball into orbit!',
            'Astronauts confirmed Kanto looks remarkably like Joe from space.',
          ],
          true
        );
      } else {
        makeExhibit(
          -exOffset,
          'ANCIENT JOE-SSIL',
          'PREHISTORIC EXHIBIT',
          [
            'Ancient Joe-ssil: Discovered deep beneath Mt. Moon.',
            "Researchers believe Kanto's 151 creatures evolved Joe's face over 100 million years!",
          ],
          false
        );
        makeExhibit(
          exOffset,
          'SPACE SHUTTLE JOE-LUMBIA',
          'AEROSPACE EXHIBIT',
          [
            'Space Shuttle Joe-lumbia launched Kanto into the Joe-Space Age.',
            "Scientists studied how zero gravity enhances Joe's iconic jawline.",
          ],
          true
        );
      }
    }
    // Wall TV for the two family houses (previously unreachable: the chain above already
    // matched house_1f / rival_house for their portraits).
    if (roomId === 'house_1f' || roomId === 'rival_house') {
      const tvSpot = findNorthWallWorld(0, used);
      if (tvSpot) {
        const tvTex = createJoeTvScreenTexture(roomId === 'rival_house' ? 'standby' : 'news');
        const tvFrame = new THREE.Mesh(getBoxGeo(0.92, 0.62, 0.08), getStdMat(0x1e293b, 0.62));
        tvFrame.position.set(tvSpot.x, 1.48, tvSpot.z + 0.02);
        room.group.add(tvFrame);
        const tvScr = new THREE.Mesh(
          new THREE.PlaneGeometry(0.78, 0.50),
          getStdMat(0xffffff, {
            map: tvTex,
            emissive: 0xffffff,
            emissiveMap: tvTex,
            emissiveIntensity: 0.62,
            flatShading: false,
          })
        );
        tvScr.position.set(tvSpot.x, 1.48, tvSpot.z + 0.066);
        room.group.add(tvScr);
        used.push(tvSpot.x);
      }
    }
  },
};
