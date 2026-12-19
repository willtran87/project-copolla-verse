import * as THREE from 'three';
import { canWalkPokeredTile, worldToTile } from '../data/pokeredWorldGrid.js';

function isWalkableWorldPoint(x, z) {
  const { tx, tz } = worldToTile(x, z);
  return canWalkPokeredTile(tx, tz);
}

function createPlayerActor(overworld) {
  return {
    inst: overworld.trainer,
    pos: overworld.trainerPos,
    get x() {
      return overworld.trainerPos.x;
    },
    set x(v) {
      overworld.trainerPos.x = v;
    },
    get y() {
      return overworld.trainerPos.y;
    },
    set y(v) {
      overworld.trainerPos.y = v;
    },
    get z() {
      return overworld.trainerPos.z;
    },
    set z(v) {
      overworld.trainerPos.z = v;
    },
    get yaw() {
      return overworld.trainerYaw;
    },
    set yaw(v) {
      overworld.trainerYaw = v;
    },
  };
}

function getGroundY(overworld, x, z, fallback = 0) {
  if (typeof overworld?.getGroundY === 'function') {
    return overworld.getGroundY(x, z);
  }
  if (typeof overworld?.cutscene?._getGroundY === 'function') {
    return overworld.cutscene._getGroundY(x, z);
  }
  return fallback;
}

/**
 * Pallet Town North Exit rescue cutscene: Prof. Joe Oak stops the player
 * from stepping into tall grass without a Copollamon and leads them south
 * toward Oak's Lab.
 */
export async function playPalletOakRescue(overworld, { showDialogue, onEnterLab } = {}) {
  if (!overworld?.trainer || !overworld?.trainerPos || !overworld?.cutscene) return;

  const player = createPlayerActor(overworld);
  overworld.keys?.clear?.();
  overworld._clearTrainerApproach?.();

  return overworld.cutscene.run(async (ctx) => {
    let oak = null;
    try {
      await Promise.all([
        ctx.showExclamation(player, 1.0),
        ctx.turnActor(player, 0, 0.18),
      ]);
      await ctx.wait(0.2);

      await ctx.dialogue(showDialogue, {
        speaker: 'Prof. Joe Oak',
        lines: ["Hey! Wait! Don't go out!"],
      });

      const startX = overworld.trainerPos.x;
      const startZ = overworld.trainerPos.z;
      const spawnZ = startZ + 9.5;
      const spawnY = getGroundY(overworld, startX, spawnZ, overworld.trainerPos.y);

      oak = await ctx.spawnTempActor(overworld.group, '/models/npcs/prof_copolla.glb', {
        x: startX,
        y: spawnY,
        z: spawnZ,
        yaw: Math.PI,
        targetHeight: 1.6,
        fallbackColor: 0x38bdf8,
      });

      ctx.setCameraTarget(oak.inst.root.position);
      await ctx.walkActor(
        oak,
        [{ x: startX, z: startZ + 1.85 }],
        { speed: 5.0, anim: 'Walk', endAnim: 'Idle', maxTime: 4.5 }
      );
      await ctx.faceTarget(oak, overworld.trainerPos.x, overworld.trainerPos.z, 0.18);
      ctx.setCameraTarget(null);

      await ctx.dialogue(showDialogue, {
        speaker: 'Prof. Joe Oak',
        lines: [
          "It's unsafe! Wild Copollamons live in tall grass!",
          'You need your own Copollamon for your protection. I know! Here, come with me!',
        ],
      });

      const walkDistZ = 6.5;
      await ctx.walkParallel([
        {
          actor: oak,
          waypoints: [{ x: startX, z: startZ + 1.85 + walkDistZ }],
          opts: { speed: 4.2, anim: 'Walk', endAnim: 'Idle', maxTime: 4.5 },
        },
        {
          actor: player,
          waypoints: [{ x: startX, z: startZ + walkDistZ }],
          opts: { speed: 4.2, anim: 'Walk', endAnim: 'Idle', maxTime: 4.5 },
        },
      ]);

      await Promise.all([
        ctx.turnActor(oak, 0, 0.15),
        ctx.turnActor(player, 0, 0.15),
      ]);
      await ctx.wait(0.15);

      onEnterLab?.();
    } finally {
      if (oak) {
        ctx.despawnTempActor(oak);
      }
    }
  });
}

/**
 * Walks a defeated transient overworld trainer (e.g. Rival) smoothly off-screen,
 * dodging sideways if the player stands directly in their departure path.
 */
export async function playOverworldTrainerDeparture(overworld, trainerId) {
  if (!overworld?.cutscene || !Array.isArray(overworld?.trainerEntities)) return;

  const t = overworld.trainerEntities.find((ent) => ent.data?.id === trainerId);
  if (!t) return;

  t.departing = true;
  t.defeated = true;
  if (t.inst?.root) t.inst.root.visible = true;
  if (t.alertSprite) t.alertSprite.visible = false;
  overworld.keys?.clear?.();

  return overworld.cutscene.run(async (ctx) => {
    try {
      const customWaypoints =
        Array.isArray(t.data?.departWaypoints) && t.data.departWaypoints.length > 0
          ? t.data.departWaypoints
          : null;

      let waypoints = [];
      if (customWaypoints) {
        waypoints = customWaypoints.map((w) => ({ x: w.x, z: w.z }));
        const wp0 = waypoints[0];
        const segDx = wp0.x - t.x;
        const segDz = wp0.z - t.z;
        const segLen = Math.hypot(segDx, segDz);

        if (overworld.trainerPos && segLen > 1e-4) {
          const dirX = segDx / segLen;
          const dirZ = segDz / segLen;
          const relX = overworld.trainerPos.x - t.x;
          const relZ = overworld.trainerPos.z - t.z;
          const proj = relX * dirX + relZ * dirZ;
          const clampedProj = Math.max(0, Math.min(segLen, proj));
          const closestX = t.x + dirX * clampedProj;
          const closestZ = t.z + dirZ * clampedProj;
          const passDist = Math.hypot(
            overworld.trainerPos.x - closestX,
            overworld.trainerPos.z - closestZ
          );

          if (proj > -0.2 && proj < segLen + 0.5 && passDist < 1.15) {
            const perpX = -dirZ;
            const perpZ = dirX;
            const sideDot = relX * perpX + relZ * perpZ;
            const preferredSign = sideDot >= 0 ? -1 : 1;
            const dodgeDist = t.data?.departDodgeDist ?? 1.35;

            for (const sign of [preferredSign, -preferredSign]) {
              const stepPt = {
                x: t.x + perpX * sign * dodgeDist,
                z: t.z + perpZ * sign * dodgeDist,
              };
              if (!isWalkableWorldPoint(stepPt.x, stepPt.z)) continue;
              const endPt = {
                x: wp0.x + perpX * sign * dodgeDist,
                z: wp0.z + perpZ * sign * dodgeDist,
              };
              if (isWalkableWorldPoint(endPt.x, endPt.z)) {
                waypoints[0] = endPt;
              }
              waypoints.unshift(stepPt);
              break;
            }
          }
        }
      } else {
        const rawDir = t.data?.departDir || { x: 0, z: -1 };
        const len = Math.hypot(rawDir.x || 0, rawDir.z || 0);
        const dirX = len > 1e-4 ? (rawDir.x || 0) / len : 0;
        const dirZ = len > 1e-4 ? (rawDir.z || 0) / len : -1;

        const walkDist = 24;
        let baseX = t.x;
        let baseZ = t.z;

        if (overworld.trainerPos) {
          const relX = overworld.trainerPos.x - t.x;
          const relZ = overworld.trainerPos.z - t.z;
          const proj = relX * dirX + relZ * dirZ;
          const clampedProj = Math.max(0, Math.min(walkDist, proj));
          const closestX = t.x + dirX * clampedProj;
          const closestZ = t.z + dirZ * clampedProj;
          const passDist = Math.hypot(
            overworld.trainerPos.x - closestX,
            overworld.trainerPos.z - closestZ
          );

          if (proj > -0.2 && passDist < 1.2) {
            const perpX = -dirZ;
            const perpZ = dirX;
            const sideDot = relX * perpX + relZ * perpZ;
            const preferredSign = sideDot >= 0 ? -1 : 1;
            const dodgeSign =
              isWalkableWorldPoint(
                t.x + perpX * preferredSign * 2.2,
                t.z + perpZ * preferredSign * 2.2
              ) ||
              !isWalkableWorldPoint(
                t.x - perpX * preferredSign * 2.2,
                t.z - perpZ * preferredSign * 2.2
              )
                ? preferredSign
                : -preferredSign;
            baseX = t.x + perpX * dodgeSign * 2.2;
            baseZ = t.z + perpZ * dodgeSign * 2.2;
            waypoints.push({ x: baseX, z: baseZ });
          }
        }

        waypoints.push({
          x: baseX + dirX * walkDist,
          z: baseZ + dirZ * walkDist,
        });
      }

      await ctx.walkActor(t, waypoints, {
        speed: 4.8,
        anim: 'Walk',
        endAnim: 'Idle',
        maxTime: customWaypoints ? 9.0 : 7.0,
        stopWhenOffScreenCamera: overworld.camera,
        offScreenMargin: 0.18,
      });
      await ctx.wait(0.15);
    } finally {
      if (t.inst?.root) t.inst.root.visible = false;
      t.departed = true;
      t.departing = false;
      if (t.obstacleRef) {
        t.obstacleRef.isActive = () => !overworld._isTrainerRemoved(t);
      }
      overworld._promptKey = '';
      overworld.currentPrompt = null;
      overworld._updateInteractionPrompt?.();
    }
  });
}

/**
 * Plays the S.S. Anne departure sequence at Vermilion Pier with funnel steam,
 * wake splashes, farewell dialogue, and smooth eastward sailing.
 */
export async function playSSAnneDeparture(overworld, { showDialogue } = {}) {
  if (!overworld) return;

  if (!overworld.ssAnneGroup) {
    overworld.storyFlags?.add?.('ss_anne_departed');
    overworld.syncWorldState?.({ storyFlags: overworld.storyFlags });
    return;
  }

  if (!overworld.cutscene) return;
  const ship = overworld.ssAnneGroup;
  overworld.keys?.clear?.();

  return overworld.cutscene.run(async (ctx) => {
    try {
      const staticTarget = ship.position.clone();
      ctx.setCameraTarget(staticTarget);

      overworld.vfx?.spawnBurst?.(
        ship.position.clone().add(new THREE.Vector3(1.6, 5.9, 0)),
        'Snow',
        22,
        3.0,
        0.75
      );
      overworld.vfx?.spawnBurst?.(
        ship.position.clone().add(new THREE.Vector3(-6.8, 0.25, 0)),
        'Water',
        22,
        3.4,
        0.65
      );

      await ctx.dialogue(showDialogue, {
        speaker: 'S.S. ANNE',
        lines: ['The S.S. ANNE is setting sail! Bon voyage!'],
      });

      let nextBurstProgress = 0.06;
      await ctx.moveGroup(ship, {
        dx: 34,
        dy: 0,
        dz: 0,
        duration: 4.0,
        bobAmp: 0.09,
        onTick: (progress, pos) => {
          const p = pos || ship.position;
          if (progress >= nextBurstProgress) {
            nextBurstProgress += 0.16;
            overworld.vfx?.spawnBurst?.(
              new THREE.Vector3(p.x - 6.8, p.y + 0.25, p.z),
              'Water',
              14,
              2.8,
              0.55
            );
            overworld.vfx?.spawnBurst?.(
              new THREE.Vector3(p.x + 1.6, p.y + 5.9, p.z),
              'Snow',
              10,
              2.1,
              0.65
            );
          }
        },
      });
    } finally {
      ship.visible = false;
      overworld.storyFlags?.add?.('ss_anne_departed');
      overworld._refreshWorldGates?.();
      overworld._promptKey = '';
      overworld.currentPrompt = null;
      overworld._updateInteractionPrompt?.();
      ctx.setCameraTarget(null);
    }
  });
}

/**
 * Smoothly walks an unlocked blocker Story NPC off the road onto their
 * `unlockedOffset` resting spot.
 */
export async function playStoryNpcStepAside(overworld, storyNpcId) {
  if (!overworld?.cutscene || !Array.isArray(overworld?.storyEntities)) return;

  const st = overworld.storyEntities.find((ent) => ent.data?.id === storyNpcId);
  if (!st || !st.data?.unlockedOffset) return;

  const off = st.data.unlockedOffset;
  const origX = typeof st.origX === 'number' ? st.origX : st.x;
  const origZ = typeof st.origZ === 'number' ? st.origZ : st.z;
  const targetX = origX + (off.dx || 0);
  const targetZ = origZ + (off.dz || 0);
  overworld.keys?.clear?.();

  return overworld.cutscene.run(async (ctx) => {
    try {
      await ctx.walkActor(st, [{ x: targetX, z: targetZ }], {
        speed: 3.2,
        anim: 'Walk',
        endAnim: 'Idle',
        maxTime: 3.5,
      });
      if (typeof off.yaw === 'number') {
        await ctx.turnActor(st, off.yaw, 0.2);
        st.yaw = off.yaw;
      }
    } finally {
      const groundY = getGroundY(overworld, targetX, targetZ, st.baseY ?? 0);
      st.x = targetX;
      st.z = targetZ;
      st.baseY = groundY;
      if (typeof off.yaw === 'number') {
        st.yaw = off.yaw;
      }
      if (st.inst?.root) {
        st.inst.root.position.set(targetX, groundY, targetZ);
        st.inst.root.rotation.y = st.yaw;
      }
      if (st.obstacleRef) {
        st.obstacleRef.x = targetX;
        st.obstacleRef.z = targetZ;
      }
      st.steppedAside = true;
      overworld._promptKey = '';
      overworld.currentPrompt = null;
      overworld._updateInteractionPrompt?.();
    }
  });
}

/**
 * Plays a brief depart/vanish burst for a woken Snorlax static encounter
 * before marking it defeated and hiding it.
 */
export async function playSnorlaxLeave(overworld, staticId) {
  if (!overworld?.cutscene || !Array.isArray(overworld?.staticEntities)) return;

  const s = overworld.staticEntities.find(
    (ent) => ent.id === staticId || ent.aliasId === staticId
  );
  if (!s) return;

  overworld.keys?.clear?.();

  return overworld.cutscene.run(async (ctx) => {
    try {
      if (s.inst?.root) s.inst.root.visible = true;
      await ctx.vanishActor(s, {
        duration: 0.72,
        vfxType: 'Normal',
        ascendY: 0.65,
        playSfx: 'warp',
      });
    } finally {
      s.defeated = true;
      if (s.inst?.root) s.inst.root.visible = false;
      overworld.defeatedStatics?.add?.(s.id);
      if (s.aliasId) overworld.defeatedStatics?.add?.(s.aliasId);
      overworld._promptKey = '';
      overworld.currentPrompt = null;
      overworld._updateInteractionPrompt?.();
    }
  });
}

/**
 * Pewter City East Exit escort cutscene: Pewter Guide Joe stops a player
 * without the Boulder Badge from entering Route 3, walks them west toward
 * Pewter City plaza, and reminds them to challenge Brock Joe at Pewter Gym.
 */
export async function playPewterGuideEscort(overworld, { showDialogue } = {}) {
  if (!overworld?.trainer || !overworld?.trainerPos || !overworld?.cutscene) return;

  const player = createPlayerActor(overworld);
  const st = Array.isArray(overworld.storyEntities)
    ? overworld.storyEntities.find((ent) => ent.data?.id === 'pewter_guide')
    : null;

  overworld.keys?.clear?.();
  overworld._clearTrainerApproach?.();

  if (!st) {
    return overworld.cutscene.run(async (ctx) => {
      await Promise.all([
        ctx.showExclamation(player, 1.0),
        ctx.turnActor(player, Math.PI * 0.5, 0.18),
      ]);
      await ctx.dialogue(showDialogue, {
        speaker: 'Pewter Guide Joe',
        lines: [
          'Wait, rookie! Going past Pewter City into Route 3 without beating Brock Joe?!',
          'Pewter Gym is led by Brock Joe! Earn the Boulder Badge before heading east onto Route 3!',
        ],
      });
      const nudgeX = player.x - 3.0;
      const nudgeZ = THREE.MathUtils.clamp(player.z, -153.0, -150.5);
      await ctx.walkActor(
        player,
        [{ x: nudgeX, y: getGroundY(overworld, nudgeX, nudgeZ, player.y), z: nudgeZ }],
        { speed: 4.0, anim: 'Walk', endAnim: 'Idle', maxTime: 2.5 }
      );
    });
  }

  const origX = typeof st.origX === 'number' ? st.origX : st.x;
  const origZ = typeof st.origZ === 'number' ? st.origZ : st.z;
  const origYaw = typeof st.origYaw === 'number' ? st.origYaw : (st.yaw ?? -Math.PI * 0.5);

  return overworld.cutscene.run(async (ctx) => {
    try {
      if (st.inst?.root) st.inst.root.visible = true;

      await Promise.all([
        ctx.showExclamation(player, 1.0),
        ctx.faceTarget(player, st.x, st.z, 0.18),
        ctx.faceTarget(st, player.x, player.z, 0.18),
      ]);
      await ctx.wait(0.15);

      await ctx.dialogue(showDialogue, {
        speaker: st.data?.name || 'Pewter Guide Joe',
        lines: [
          'Wait, rookie! Going past Pewter City into Route 3 without beating Brock Joe?!',
          "Follow me—I'll show you the way to Pewter Gym!",
        ],
      });

      const startX = player.x;
      const walkZ = THREE.MathUtils.clamp(player.z, -153.0, -150.5);
      const playerDestX = startX - 5.5;
      const guideDestX = playerDestX - 1.8;
      const playerDestY = getGroundY(overworld, playerDestX, walkZ, player.y);
      const guideDestY = getGroundY(overworld, guideDestX, walkZ, st.baseY ?? 0);

      await ctx.walkParallel([
        {
          actor: st,
          waypoints: [{ x: guideDestX, y: guideDestY, z: walkZ }],
          opts: { speed: 4.4, anim: 'Walk', endAnim: 'Idle', maxTime: 4.5 },
        },
        {
          actor: player,
          waypoints: [{ x: playerDestX, y: playerDestY, z: walkZ }],
          opts: { speed: 4.2, anim: 'Walk', endAnim: 'Idle', maxTime: 4.5 },
        },
      ]);

      await Promise.all([
        ctx.faceTarget(st, player.x, player.z, 0.18),
        ctx.faceTarget(player, st.x, st.z, 0.18),
      ]);

      await ctx.dialogue(showDialogue, {
        speaker: st.data?.name || 'Pewter Guide Joe',
        lines: [
          'Pewter Gym is led by Brock Joe! Earn the Boulder Badge before heading east onto Route 3!',
        ],
      });

      const origY = getGroundY(overworld, origX, origZ, st.baseY ?? 0);
      await ctx.turnActor(st, Math.PI * 0.5, 0.16);
      await ctx.walkActor(
        st,
        [{ x: origX, y: origY, z: origZ }],
        { speed: 4.0, anim: 'Walk', endAnim: 'Idle', maxTime: 4.5 }
      );
      await ctx.turnActor(st, origYaw, 0.2);
    } finally {
      const groundY = getGroundY(overworld, origX, origZ, st.baseY ?? 0);
      st.x = origX;
      st.z = origZ;
      st.baseY = groundY;
      st.yaw = origYaw;
      if (st.inst?.root) {
        st.inst.root.position.set(origX, groundY, origZ);
        st.inst.root.rotation.y = origYaw;
      }
      if (st.obstacleRef) {
        st.obstacleRef.x = origX;
        st.obstacleRef.z = origZ;
      }
      overworld._promptKey = '';
      overworld.currentPrompt = null;
      overworld._updateInteractionPrompt?.();
    }
  });
}
