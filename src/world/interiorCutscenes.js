import * as THREE from 'three';
import { TRAINERS } from '../data/trainers.js';

const DEFAULT_STAGE_Y = 210;

function formatText(text, playerName, rivalName) {
  const safePlayer = (String(playerName || 'JOE').trim() || 'JOE').toUpperCase();
  const safeRival = (String(rivalName || 'EVIL JOE').trim() || 'EVIL JOE').toUpperCase();
  return String(text || '')
    .replace(/\{PLAYER\}/gi, safePlayer)
    .replace(/\{RIVAL\}/gi, safeRival);
}

function formatLines(lines, playerName, rivalName) {
  return (Array.isArray(lines) ? lines : [lines])
    .filter((l) => l != null)
    .map((l) => formatText(l, playerName, rivalName));
}

function getPlayerLocalPos(interiors, room) {
  const offsetX = room ? room.offsetX : 0;
  return {
    lx: (interiors.trainerPos?.x ?? offsetX) - offsetX,
    lz: interiors.trainerPos?.z ?? 0,
  };
}

function createPlayerWorldActor(interiors) {
  return {
    inst: interiors.trainer,
    pos: interiors.trainerPos,
    get yaw() {
      return interiors.trainerYaw;
    },
    set yaw(v) {
      interiors.trainerYaw = v;
      if (interiors.trainer?.root) {
        interiors.trainer.root.rotation.y = v;
      }
    },
  };
}

function syncEntityObstacle(ent) {
  if (ent?.obstacleRef) {
    ent.obstacleRef.x = ent.x;
    ent.obstacleRef.z = ent.z;
  }
}

function refreshAfterCutscene(interiors) {
  interiors._refreshDynamicVisuals?.();
  if (interiors.active) {
    interiors._promptKey = '';
    interiors._updateInteractionPrompt?.();
  }
}

function findRoomEntity(room, id) {
  if (!room || !id) return null;
  return room.entities.find((e) => e.id === id || e.trainer?.id === id) || null;
}

async function ensureRoomReady(interiors, roomId) {
  if (!interiors || !roomId) return null;
  if (typeof interiors.waitForRoomModels === 'function') {
    return await interiors.waitForRoomModels(roomId);
  }
  return interiors.rooms?.get(roomId) || null;
}

/**
 * Prof. Joe Oak arrives in his lab with the player, greets the waiting Rival,
 * and invites the player to choose one of the 3 starter Copollamons.
 */
export async function playLabOakArrival(
  interiors,
  { showDialogue, playerName, rivalName } = {}
) {
  if (!interiors?.cutscene) return;
  const room = await ensureRoomReady(interiors, 'prof_lab');
  if (!room) return;

  const prof = findRoomEntity(room, 'prof_copolla');
  const rival = interiors._rivalLabEntity;
  const pName = playerName || interiors.state?.playerName;
  const rName = rivalName || interiors.state?.rivalName;
  const stageY = interiors.trainerPos?.y || DEFAULT_STAGE_Y;
  const playerActor = createPlayerWorldActor(interiors);

  interiors._labOakArriving = true;
  interiors.keys?.clear?.();
  interiors.trainer?.play?.('Idle');

  if (prof) {
    prof.x = 0;
    prof.z = 3.4;
    prof.yaw = Math.PI;
    if (prof.inst?.root) {
      prof.inst.root.position.set(0, 0, 3.4);
      prof.inst.root.rotation.y = Math.PI;
      prof.inst.root.scale.set(1, 1, 1);
      prof.inst.root.visible = true;
    }
    syncEntityObstacle(prof);
  }

  if (interiors.trainerPos) {
    interiors.trainerPos.set(room.offsetX + 0, stageY, 4.4);
  }
  interiors.trainerYaw = Math.PI;
  if (interiors.trainer?.root) {
    interiors.trainer.root.position.set(room.offsetX + 0, stageY, 4.4);
    interiors.trainer.root.rotation.y = Math.PI;
  }

  if (rival?.inst?.root && !interiors.state?.labRivalDone) {
    rival.inst.root.visible = true;
    rival.inst.root.scale.set(1, 1, 1);
  }

  try {
    await interiors.cutscene.run(async (ctx) => {
      const walkSpecs = [
        {
          actor: playerActor,
          waypoints: [{ x: room.offsetX + 0, z: -1.6 }],
          opts: { speed: 4.0, maxTime: 4.5, getGroundY: () => stageY },
        },
      ];
      if (prof) {
        walkSpecs.unshift({
          actor: prof,
          waypoints: [{ x: 0, z: -3.8 }],
          opts: { speed: 4.0, maxTime: 4.5 },
        });
      }
      await ctx.walkParallel(walkSpecs);

      if (prof) {
        await ctx.turnActor(prof, 0, 0.16);
        syncEntityObstacle(prof);
      }
      await ctx.turnActor(playerActor, Math.PI, 0.14);
      if (rival) {
        await ctx.faceTarget(rival, 0, -3.8, 0.16);
      }

      await ctx.dialogue(showDialogue, {
        speaker: formatText('{RIVAL}', pName, rName),
        lines: formatLines(["{RIVAL}: Gramps! I'm fed up with waiting!"], pName, rName),
      });

      await ctx.dialogue(showDialogue, {
        speaker: 'PROF. JOE',
        lines: formatLines(
          [
            "PROF. JOE: {RIVAL}? Let me think... Oh, that's right, I told you to come! Just wait! Here, {PLAYER}! There are 3 Copollamons here—choose one!",
          ],
          pName,
          rName
        ),
      });
    });
  } finally {
    if (prof) {
      prof.x = 0;
      prof.z = -3.8;
      prof.yaw = 0;
      if (prof.inst?.root) {
        prof.inst.root.position.set(0, 0, -3.8);
        prof.inst.root.rotation.y = 0;
        prof.inst.root.visible = true;
      }
      syncEntityObstacle(prof);
    }
    interiors.state?.storyFlags?.add('oak_lab_escort_done');
    interiors._labOakArriving = false;
    refreshAfterCutscene(interiors);
  }
}

/**
 * Rival walks up to Prof. Joe's table, takes the counter-starter Joeball,
 * introduces his new partner, and moves into position on the center runner.
 */
export async function playLabStarterRivalPick(
  interiors,
  rivalStarterId,
  { showDialogue, rivalName, playerName } = {}
) {
  if (!interiors?.cutscene) return;
  const room = await ensureRoomReady(interiors, 'prof_lab');
  const rival = interiors._rivalLabEntity;
  const ball = (interiors._starterBalls || []).find((b) => b.speciesId === rivalStarterId);
  if (!room || !rival) return;

  const pName = playerName || interiors.state?.playerName;
  const rName = rivalName || interiors.state?.rivalName;

  interiors._rivalBallPicked = false;
  if (ball?.inst?.root) {
    ball.inst.root.visible = true;
  }
  if (rival.inst?.root) {
    rival.inst.root.visible = true;
    rival.inst.root.scale.set(1, 1, 1);
  }
  rival.x = -2.2;
  rival.z = 1.4;
  rival.yaw = 0.45;
  rival.inst?.root?.position?.set(-2.2, 0, 1.4);
  if (rival.inst?.root) rival.inst.root.rotation.y = 0.45;
  syncEntityObstacle(rival);

  const ballX = typeof ball?.x === 'number' ? ball.x : 2.4;

  await interiors.cutscene.run(async (ctx) => {
    await ctx.walkActor(
      rival,
      [
        { x: -0.6, z: 1.4 },
        { x: -0.6, z: -0.5 },
        { x: ballX, z: -0.5 },
      ],
      { speed: 4.4, maxTime: 4.5 }
    );
    await ctx.turnActor(rival, Math.PI, 0.16);
    await ctx.wait(0.15);

    if (ball?.inst?.root) {
      ball.inst.root.visible = false;
    }
    interiors._rivalBallPicked = true;
    interiors.audio?.playCatchSuccess?.() ?? interiors.audio?.playSelect?.();

    const { lx, lz } = getPlayerLocalPos(interiors, room);
    await ctx.faceTarget(rival, lx, lz, 0.18);

    await ctx.dialogue(showDialogue, {
      speaker: formatText('{RIVAL}', pName, rName),
      lines: formatLines(
        [
          "{RIVAL}: I'll take this one, then!",
          '{RIVAL}: Hey {PLAYER}! Let\'s test our new Copollamons right here before we head out!',
        ],
        pName,
        rName
      ),
    });

    await ctx.walkActor(
      rival,
      [
        { x: -0.4, z: 0.4 },
        { x: 0, z: 1.6 },
      ],
      { speed: 4.2, maxTime: 3.5 }
    );
    await ctx.turnActor(rival, 0, 0.16);
    syncEntityObstacle(rival);
  });

  interiors._rivalBallPicked = true;
  if (ball?.inst?.root) ball.inst.root.visible = false;
  syncEntityObstacle(rival);
  refreshAfterCutscene(interiors);
}

/**
 * Rival spots the player trying to leave Prof. Joe's Lab, shows `!`,
 * plays Rival theme, and walks up to challenge them.
 */
export async function playLabRivalApproach(interiors, { onStartBattle } = {}) {
  if (!interiors?.cutscene || interiors.state?.labRivalDone) {
    onStartBattle?.();
    return;
  }
  const room = await ensureRoomReady(interiors, 'prof_lab');
  const rival = interiors._rivalLabEntity;
  if (!room || !rival || !interiors.trainer) {
    onStartBattle?.();
    return;
  }

  if (rival.inst?.root) {
    rival.inst.root.visible = true;
    rival.inst.root.scale.set(1, 1, 1);
  }
  interiors.keys?.clear?.();
  interiors.trainer.play?.('Idle');

  let wasCancelled = false;
  await interiors.cutscene.run(async (ctx) => {
    interiors.audio?.playMusic?.('meetRival');

    const playerActor = createPlayerWorldActor(interiors);
    await Promise.all([
      ctx.showExclamation(rival, 0.55),
      ctx.turnActor(playerActor, Math.PI, 0.18),
    ]);

    const { lx, lz } = getPlayerLocalPos(interiors, room);
    let targetX = lx;
    let targetZ = lz - 1.55;
    if (lz <= rival.z + 0.4) {
      const dx = rival.x - lx;
      const dz = rival.z - lz;
      const dist = Math.hypot(dx, dz) || 1;
      targetX = lx + (dx / dist) * 1.55;
      targetZ = lz + (dz / dist) * 1.55;
    }

    await ctx.walkActor(rival, [{ x: targetX, z: targetZ }], {
      speed: 4.3,
      maxTime: 2.5,
    });
    syncEntityObstacle(rival);

    await Promise.all([
      ctx.faceTarget(rival, lx, lz, 0.14),
      ctx.faceTarget(playerActor, room.offsetX + rival.x, rival.z, 0.14),
    ]);
    await ctx.wait(0.1);
    wasCancelled = ctx.isCancelled;
  });

  syncEntityObstacle(rival);
  if (!wasCancelled) {
    onStartBattle?.();
  }
}

/**
 * After losing the first Lab battle, Rival steps around the player and
 * exits through the south door.
 */
export async function playLabRivalExit(interiors) {
  if (!interiors?.cutscene) return;
  const room = await ensureRoomReady(interiors, 'prof_lab');
  const rival = interiors._rivalLabEntity;
  if (!room || !rival) {
    if (interiors.state) interiors.state.labRivalDone = true;
    interiors._rivalLabDeparting = false;
    refreshAfterCutscene(interiors);
    return;
  }

  interiors._rivalLabDeparting = true;
  if (rival.inst?.root) {
    rival.inst.root.visible = true;
    rival.inst.root.scale.set(1, 1, 1);
  }

  try {
    await interiors.cutscene.run(async (ctx) => {
      await ctx.turnActor(rival, 0, 0.14);

      const { lx, lz } = getPlayerLocalPos(interiors, room);
      const waypoints = [];
      if (Math.abs(lx - rival.x) < 1.1 && lz > rival.z - 0.5) {
        const dodgeX = Math.abs(lx - 1.1) < 0.7 ? -1.1 : 1.1;
        waypoints.push(
          { x: dodgeX, z: Math.min(4.4, rival.z + 0.5) },
          { x: dodgeX, z: Math.min(4.6, lz + 1.1) }
        );
      }
      waypoints.push({ x: 0, z: 5.1 });

      await ctx.walkActor(rival, waypoints, { speed: 4.6, maxTime: 4.0 });
      await ctx.vanishActor(rival, {
        duration: 0.25,
        vfxType: 'Normal',
        playSfx: 'door',
      });
    });
  } finally {
    if (rival.inst?.root) {
      rival.inst.root.visible = false;
      rival.inst.root.scale.set(1, 1, 1);
    }
    interiors._rivalLabDeparting = false;
    if (interiors.state) {
      interiors.state.labRivalDone = true;
    }
    syncEntityObstacle(rival);
    refreshAfterCutscene(interiors);
  }
}

/**
 * Oak's Parcel scene in Prof. Joe's Lab: a temporary Rival enters from the
 * south door, receives the Joedex alongside the player, and departs.
 */
export async function playLabParcelRivalScene(
  interiors,
  { showDialogue, playerName, rivalName } = {}
) {
  if (!interiors?.cutscene) return;
  const room = await ensureRoomReady(interiors, 'prof_lab');
  if (!room) return;

  const pName = playerName || interiors.state?.playerName;
  const rName = rivalName || interiors.state?.rivalName;
  const rivalModel = TRAINERS?.rival_lab?.modelUrl || '/models/npcs/rival.glb';
  const profEnt = findRoomEntity(room, 'prof_copolla');

  await interiors.cutscene.run(async (ctx) => {
    interiors.audio?.playDoorEnter?.();
    const tempRival = await ctx.spawnTempActor(room.group, rivalModel, {
      x: 0,
      y: 0,
      z: 5.1,
      yaw: Math.PI,
      targetHeight: 1.62,
      fallbackColor: 0xf43f5e,
    });

    await ctx.walkActor(
      tempRival,
      [
        { x: 0, z: 1.4 },
        { x: -1.35, z: -1.6 },
      ],
      { speed: 4.5, maxTime: 4.5 }
    );
    await ctx.turnActor(tempRival, Math.PI, 0.16);
    if (profEnt) {
      await ctx.turnActor(profEnt, 0, 0.14);
    }

    await ctx.dialogue(showDialogue, {
      speaker: 'PROF. JOE',
      lines: formatLines(
        [
          'PROF. JOE: Oh, {PLAYER}! This is my custom Joedex—the high-tech Copollamon encyclopedia!',
          'PROF. JOE: To make a complete guide on all Copollamons in Kanto... That was my dream! You and {RIVAL}, take these Joedexes and make it come true!',
        ],
        pName,
        rName
      ),
    });

    const { lx, lz } = getPlayerLocalPos(interiors, room);
    await ctx.faceTarget(tempRival, lx, lz, 0.16);
    await ctx.dialogue(showDialogue, {
      speaker: formatText('{RIVAL}', pName, rName),
      lines: formatLines(
        [
          '{RIVAL}: Leave it all to me, Gramps! Hey {PLAYER}, grab a Town Map from my sis before heading up Route 1! Smell ya later!',
        ],
        pName,
        rName
      ),
    });

    await ctx.turnActor(tempRival, 0, 0.16);
    await ctx.walkActor(
      tempRival,
      [
        { x: -0.9, z: 1.4 },
        { x: 0, z: 5.1 },
      ],
      { speed: 4.7, maxTime: 4.5 }
    );
    interiors.audio?.playDoorEnter?.();
    ctx.despawnTempActor(tempRival);
  });

  refreshAfterCutscene(interiors);
}

/**
 * Viridian Joe-Mart arrival scene: Clerk Joe spots the player from Pallet Town,
 * waves them up to the counter, and hands over Prof. Joe's Parcel.
 */
export async function playViridianMartParcelScene(
  interiors,
  { showDialogue, playerName, onGiveParcel } = {}
) {
  if (!interiors?.cutscene) {
    onGiveParcel?.();
    return;
  }
  const room = await ensureRoomReady(interiors, 'joe_mart');
  if (!room) {
    onGiveParcel?.();
    return;
  }

  const clerk = findRoomEntity(room, 'mart_clerk');
  const pName = playerName || interiors.state?.playerName;
  const stageY = interiors.trainerPos?.y || DEFAULT_STAGE_Y;
  const playerActor = createPlayerWorldActor(interiors);

  interiors.keys?.clear?.();
  interiors.trainer?.play?.('Idle');

  await interiors.cutscene.run(async (ctx) => {
    if (clerk) {
      const { lx, lz } = getPlayerLocalPos(interiors, room);
      await Promise.all([
        ctx.showExclamation(clerk, 0.55),
        ctx.faceTarget(clerk, lx, lz, 0.18),
      ]);
    }

    await ctx.dialogue(showDialogue, {
      speaker: 'CLERK JOE',
      lines: formatLines(['Hey! You came from Pallet Town? Wait right there!'], pName),
    });

    const targetLocalX = clerk ? Math.max(-1.1, clerk.x + 2.3) : -1.1;
    const targetLocalZ = clerk ? clerk.z : -1.5;
    await ctx.walkActor(
      playerActor,
      [
        { x: room.offsetX + targetLocalX, z: 0.4 },
        { x: room.offsetX + targetLocalX, z: targetLocalZ },
      ],
      { speed: 4.2, maxTime: 4.0, getGroundY: () => stageY }
    );

    if (clerk) {
      await Promise.all([
        ctx.faceTarget(playerActor, room.offsetX + clerk.x, clerk.z, 0.16),
        ctx.faceTarget(clerk, targetLocalX, targetLocalZ, 0.16),
      ]);
    } else {
      await ctx.turnActor(playerActor, -Math.PI * 0.5, 0.16);
    }

    if (!ctx.isCancelled) {
      onGiveParcel?.();
    }

    await ctx.dialogue(showDialogue, {
      speaker: 'CLERK JOE',
      lines: formatLines(
        [
          "You know Prof. Joe Oak, right? His order came in. Will you take PROF. JOE'S PARCEL to him?",
        ],
        pName
      ),
    });
  });

  refreshAfterCutscene(interiors);
}

/**
 * Mt. Moon fossil claim scene: after the player picks Helix or Dome,
 * Super Nerd Miguel Joe claims the remaining fossil and walks out of the cave.
 */
export async function playMtMoonFossilTakeScene(
  interiors,
  chosenChoice,
  { showDialogue } = {}
) {
  if (!interiors?.cutscene) return;
  const room = await ensureRoomReady(interiors, 'mt_moon');
  if (!room) return;

  interiors._mtMoonFossilSceneActive = true;
  if (chosenChoice === 'helix') {
    if (room.mtMoonHelixMesh) room.mtMoonHelixMesh.visible = false;
  } else {
    if (room.mtMoonDomeMesh) room.mtMoonDomeMesh.visible = false;
  }

  const nerd = findRoomEntity(room, 'super_nerd_moon');
  if (nerd) {
    nerd.departed = false;
    nerd.departing = true;
    if (nerd.inst?.root) {
      nerd.inst.root.visible = true;
      nerd.inst.root.scale.set(1, 1, 1);
    }
  }

  try {
    await interiors.cutscene.run(async (ctx) => {
      if (nerd) {
        await ctx.walkActor(nerd, [{ x: 0.4, z: -3.5 }], {
          speed: 4.3,
          maxTime: 3.5,
        });
        await ctx.turnActor(nerd, Math.PI, 0.16);
        syncEntityObstacle(nerd);
      }

      await ctx.dialogue(showDialogue, {
        speaker: 'SUPER NERD MIGUEL JOE',
        lines: ['All right! Then this Fossil is mine!'],
      });

      if (room.mtMoonHelixMesh) room.mtMoonHelixMesh.visible = false;
      if (room.mtMoonDomeMesh) room.mtMoonDomeMesh.visible = false;

      if (nerd) {
        await ctx.turnActor(nerd, 0, 0.14);
        await ctx.walkActor(
          nerd,
          [
            { x: 0.4, z: -0.2 },
            { x: -0.2, z: 1.6 },
            { x: -4.8, z: 1.6 },
            { x: -4.8, z: 6.2 },
          ],
          { speed: 4.7, maxTime: 5.5 }
        );
        await ctx.vanishActor(nerd, {
          duration: 0.3,
          vfxType: 'Normal',
          playSfx: 'door',
        });
      }
    });
  } finally {
    if (room.mtMoonHelixMesh) room.mtMoonHelixMesh.visible = false;
    if (room.mtMoonDomeMesh) room.mtMoonDomeMesh.visible = false;
    if (nerd) {
      nerd.defeated = true;
      nerd.departed = true;
      nerd.departing = false;
      if (nerd.inst?.root) {
        nerd.inst.root.visible = false;
        nerd.inst.root.scale.set(1, 1, 1);
      }
      syncEntityObstacle(nerd);
    }
    interiors.state?.storyFlags?.add('mtmoon_fossil_taken');
    interiors._mtMoonFossilSceneActive = false;
    refreshAfterCutscene(interiors);
  }
}

/**
 * Animates an indoor defeated trainer's canonical departure (walk to exit,
 * teleporter warp, or dramatic Dark-vanish) and hides cleared grunts.
 */
export async function playIndoorTrainerDeparture(interiors, trainerId) {
  if (!interiors?.cutscene || !trainerId) return;
  const room = await ensureRoomReady(interiors, interiors.activeRoomId);
  const ent = findRoomEntity(room, trainerId);
  if (!room || !ent) return;

  ent.departing = true;
  ent.defeated = true;
  ent.departed = false;
  if (ent.inst?.root) {
    ent.inst.root.visible = true;
    ent.inst.root.scale.set(1, 1, 1);
  }

  try {
    await interiors.cutscene.run(async (ctx) => {
      const { lx, lz } = getPlayerLocalPos(interiors, room);

      if (trainerId === 'rival_ss_anne') {
        await ctx.turnActor(ent, 0, 0.14);
        const waypoints = [];
        if (Math.abs(lx - ent.x) < 1.1 && lz > ent.z - 0.5) {
          const dodgeX = Math.abs(lx - 1.1) < 0.7 ? -1.1 : 1.1;
          waypoints.push(
            { x: dodgeX, z: ent.z + 0.6 },
            { x: dodgeX, z: Math.min(6.4, lz + 1.2) }
          );
        }
        waypoints.push({ x: 0, z: 7.5 });
        await ctx.walkActor(ent, waypoints, { speed: 4.6, maxTime: 4.5 });
        await ctx.vanishActor(ent, {
          duration: 0.25,
          vfxType: 'Normal',
          playSfx: 'door',
        });
      } else if (trainerId === 'silph_rival') {
        const padZ = lz >= ent.z ? -6.8 : 7.2;
        if (Math.abs(lz - padZ) > 1.2) {
          await ctx.walkActor(ent, [{ x: 4.8, z: padZ }], { speed: 4.8, maxTime: 3.5 });
        }
        await ctx.vanishActor(ent, {
          duration: 0.55,
          vfxType: 'Psychic',
          playSfx: 'warp',
        });
      } else if (
        trainerId === 'hideout_giovanni' ||
        trainerId === 'silph_giovanni' ||
        trainerId === 'gym_viridian'
      ) {
        await ctx.wait(0.12);
        await ctx.vanishActor(ent, {
          duration: 0.6,
          vfxType: 'Dark',
          playSfx: 'warp',
        });
      } else if (trainerId === 'mtmoon_rocket') {
        await ctx.walkActor(
          ent,
          [
            { x: -4.2, z: 3.4 },
            { x: -4.8, z: 6.2 },
          ],
          { speed: 4.7, maxTime: 3.5 }
        );
        await ctx.vanishActor(ent, {
          duration: 0.35,
          vfxType: 'Normal',
          playSfx: 'door',
        });
      } else if (trainerId === 'corner_poster_grunt') {
        await ctx.turnActor(ent, 0, 0.14);
        const waypoints = [];
        if (Math.abs(lx - ent.x) < 1.1 && lz > ent.z - 0.5 && lz < 1.5) {
          const dodgeX = lx >= ent.x ? 3.5 : 5.0;
          waypoints.push(
            { x: dodgeX, z: ent.z + 0.6 },
            { x: dodgeX, z: Math.min(1.5, lz + 1.1) }
          );
        }
        waypoints.push({ x: 4.3, z: 1.5 }, { x: 0, z: 4.1 });
        await ctx.walkActor(ent, waypoints, { speed: 4.6, maxTime: 4.5 });
        await ctx.vanishActor(ent, {
          duration: 0.3,
          vfxType: 'Normal',
          playSfx: 'door',
        });
      } else if (trainerId === 'tower_rocket') {
        await ctx.wait(0.1);
        await ctx.vanishActor(ent, {
          duration: 0.55,
          vfxType: 'Dark',
          playSfx: 'warp',
        });
      } else {
        await ctx.vanishActor(ent, {
          duration: 0.45,
          vfxType: 'Normal',
          playSfx: 'warp',
        });
      }
    });
  } finally {
    ent.departing = false;
    ent.departed = true;
    if (ent.inst?.root) {
      ent.inst.root.visible = false;
      ent.inst.root.scale.set(1, 1, 1);
    }

    if (trainerId === 'hideout_giovanni' || trainerId === 'silph_giovanni') {
      for (const gr of room.entities) {
        const isHideoutGrunt =
          trainerId === 'hideout_giovanni' &&
          (gr.id === 'hideout_grunt_1' || gr.id === 'hideout_grunt_2');
        const isSilphGrunt =
          trainerId === 'silph_giovanni' && gr.id === 'silph_rocket';
        const clearedBy = gr.trainer?.clearedByTrainer === trainerId;
        if (isHideoutGrunt || isSilphGrunt || clearedBy) {
          gr.defeated = true;
          gr.departed = true;
          gr.departing = false;
          if (gr.inst?.root) {
            gr.inst.root.visible = false;
          }
        }
      }
    }

    syncEntityObstacle(ent);
    refreshAfterCutscene(interiors);
  }
}

/**
 * Bill's Sea Cottage transformation: Clefairy-Bill walks into the left
 * teleporter capsule, vanishes in Psychic sparkles, and re-emerges as
 * human Bill from the right capsule to award the S.S. Ticket.
 */
export async function playBillTransformation(
  interiors,
  { showDialogue, playerName, onAward } = {}
) {
  if (!interiors?.cutscene) return;
  const room = await ensureRoomReady(interiors, 'bills_cottage');
  if (!room) return;

  const pName = playerName || interiors.state?.playerName;
  const clef = findRoomEntity(room, 'bill_clefairy');
  const human = findRoomEntity(room, 'bill_joe');
  const stageY = interiors.trainerPos?.y || DEFAULT_STAGE_Y;

  interiors._billTransforming = false;
  interiors._billHumanRevealed = false;
  if (clef?.inst?.root) {
    clef.inst.root.visible = true;
    clef.inst.root.scale.set(1, 1, 1);
  }
  if (human?.inst?.root) {
    human.inst.root.visible = false;
    human.inst.root.scale.set(1, 1, 1);
  }

  try {
    await interiors.cutscene.run(async (ctx) => {
      if (clef) {
        const { lx, lz } = getPlayerLocalPos(interiors, room);
        await ctx.faceTarget(clef, lx, lz, 0.16);
      }

      await ctx.dialogue(showDialogue, {
        speaker: 'CLEFAIRY? (BILL)',
        lines: formatLines(
          ["Hey! I'm not a Copollamon—I'm BILL! Push the teleport separation lever on my PC!"],
          pName
        ),
      });

      if (clef) {
        await ctx.walkActor(clef, [{ x: -3.0, z: -2.4 }], { speed: 4.0, maxTime: 3.0 });
        await ctx.turnActor(clef, 0, 0.15);
        interiors._billTransforming = true;
        await ctx.vanishActor(clef, {
          duration: 0.55,
          vfxType: 'Psychic',
          playSfx: 'warp',
        });
      } else {
        interiors._billTransforming = true;
      }

      await ctx.wait(0.25);

      interiors.vfx?.spawnBurst?.(
        new THREE.Vector3(room.offsetX + 3.0, stageY + 0.9, -2.4),
        'Psychic',
        28,
        3.6,
        0.65
      );
      interiors.audio?.playWarp?.();

      interiors._billHumanRevealed = true;
      if (human) {
        human.x = 3.0;
        human.z = -2.4;
        human.yaw = 0;
        if (human.inst?.root) {
          human.inst.root.position.set(3.0, 0, -2.4);
          human.inst.root.rotation.y = 0;
          human.inst.root.scale.set(1, 1, 1);
          human.inst.root.visible = true;
        }
        syncEntityObstacle(human);
        await ctx.walkActor(human, [{ x: 0, z: -2.2 }], { speed: 4.0, maxTime: 3.0 });
        await ctx.turnActor(human, 0, 0.16);
        syncEntityObstacle(human);
      }

      interiors.state?.storyFlags?.add('bill_helped');
      onAward?.();

      await ctx.dialogue(showDialogue, {
        speaker: 'BILL JOE',
        lines: formatLines(
          [
            "Yeehaw! That Clefairyjoe teleport experiment nearly swapped my Joe-face! Thanks, {PLAYER}!",
            'Here, take this S.S. TICKET! You can board the luxury liner S.S. Anne in Vermilion City!',
          ],
          pName
        ),
      });
    });
  } finally {
    interiors._billTransforming = false;
    interiors.state?.storyFlags?.add('bill_helped');
    if (clef?.inst?.root) {
      clef.inst.root.visible = false;
      clef.inst.root.scale.set(1, 1, 1);
    }
    if (human) {
      human.x = 0;
      human.z = -2.2;
      human.yaw = 0;
      if (human.inst?.root) {
        human.inst.root.position.set(0, 0, -2.2);
        human.inst.root.rotation.y = 0;
        human.inst.root.scale.set(1, 1, 1);
        human.inst.root.visible = true;
      }
      syncEntityObstacle(human);
    }
    refreshAfterCutscene(interiors);
  }
}

/**
 * Calmed Marowakjoe spirit in Copollamon Tower ascends peacefully in
 * Psychic/Fairy sparkles and disappears permanently.
 */
export async function playTowerMarowakAscend(interiors) {
  if (!interiors?.cutscene) {
    interiors?.calmTowerMarowak?.();
    return;
  }
  const room = await ensureRoomReady(interiors, 'pokemon_tower');
  const ghost = findRoomEntity(room, 'tower_marowak');
  if (!room || !ghost?.mesh) {
    interiors.calmTowerMarowak?.();
    return;
  }

  interiors._marowakAscending = true;
  ghost.mesh.visible = true;
  ghost.mesh.scale.set(1, 1, 1);

  try {
    await interiors.cutscene.run(async (ctx) => {
      const worldPos = new THREE.Vector3();
      ghost.mesh.updateMatrixWorld?.(true);
      ghost.mesh.getWorldPosition?.(worldPos);
      interiors.vfx?.spawnBurst?.(
        worldPos.clone().add(new THREE.Vector3(0, 0.8, 0)),
        'Fairy',
        26,
        3.2,
        0.75
      );
      await ctx.vanishActor(
        { inst: { root: ghost.mesh } },
        {
          duration: 0.85,
          vfxType: 'Psychic',
          ascendY: 2.2,
          playSfx: 'warp',
        }
      );
    });
  } finally {
    interiors._marowakAscending = false;
    interiors.calmTowerMarowak?.();
    refreshAfterCutscene(interiors);
  }
}

/**
 * After defeating the Champion at Indigo Plateau, Prof. Joe Oak walks up the
 * marble hall to congratulate the player and escort them into the Hall of Fame.
 */
export async function playChampionOakEntrance(
  interiors,
  { showDialogue, playerName, rivalName, onEnterHallOfFame } = {}
) {
  if (!interiors?.cutscene) {
    onEnterHallOfFame?.();
    return;
  }
  const room = await ensureRoomReady(interiors, 'indigo_league');
  if (!room || !interiors.trainer) {
    onEnterHallOfFame?.();
    return;
  }

  const pName = playerName || interiors.state?.playerName;
  const rName = rivalName || interiors.state?.rivalName;
  const stageY = interiors.trainerPos?.y || DEFAULT_STAGE_Y;
  const playerActor = createPlayerWorldActor(interiors);
  const rivalEnt = findRoomEntity(room, 'champion_rival');

  let wasCancelled = false;
  await interiors.cutscene.run(async (ctx) => {
    const oak = await ctx.spawnTempActor(room.group, '/models/npcs/prof_copolla.glb', {
      x: 0,
      y: 0,
      z: -5.6,
      yaw: Math.PI,
      targetHeight: 1.6,
      fallbackColor: 0x38bdf8,
    });

    interiors.cutscene.setCameraTarget?.({
      x: room.offsetX,
      y: stageY,
      z: -7.2,
    });

    await ctx.walkActor(oak, [{ x: -1.35, z: -7.6 }], {
      speed: 4.4,
      maxTime: 3.5,
    });

    const { lx, lz } = getPlayerLocalPos(interiors, room);
    await Promise.all([
      ctx.faceTarget(oak, lx, lz, 0.16),
      ctx.faceTarget(playerActor, room.offsetX + oak.x, oak.z, 0.16),
    ]);

    interiors.cutscene.setCameraTarget?.({
      x: room.offsetX,
      y: stageY,
      z: -8.4,
    });

    await ctx.dialogue(showDialogue, {
      speaker: 'PROF. JOE',
      lines: formatLines(
        [
          'PROF. JOE: So, you have finally won, {PLAYER}! Your bond with your Copollamons carried you all the way to the top!',
        ],
        pName,
        rName
      ),
    });

    await ctx.dialogue(showDialogue, {
      speaker: formatText('{RIVAL}', pName, rName),
      lines: formatLines(["{RIVAL}: Tch... Next time I won't lose!"], pName, rName),
    });

    if (rivalEnt) {
      await ctx.walkActor(rivalEnt, [{ x: 1.8, z: -9.2 }], {
        speed: 3.6,
        maxTime: 2.5,
      });
      await ctx.turnActor(rivalEnt, 0, 0.14);
      syncEntityObstacle(rivalEnt);
    }

    await ctx.walkParallel([
      {
        actor: oak,
        waypoints: [{ x: -0.8, z: -10.0 }],
        opts: { speed: 3.6, maxTime: 3.5 },
      },
      {
        actor: playerActor,
        waypoints: [{ x: room.offsetX + 0, z: -10.0 }],
        opts: { speed: 3.6, maxTime: 3.5, getGroundY: () => stageY },
      },
    ]);

    await Promise.all([
      ctx.turnActor(oak, Math.PI, 0.14),
      ctx.turnActor(playerActor, Math.PI, 0.14),
    ]);
    await ctx.wait(0.25);

    wasCancelled = ctx.isCancelled;
    ctx.despawnTempActor(oak);
    interiors.cutscene.setCameraTarget?.(null);
  });

  if (!wasCancelled) {
    onEnterHallOfFame?.();
  }
}
