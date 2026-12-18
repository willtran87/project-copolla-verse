import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';

function normalizeAngle(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function assignActorProp(actor, key, value) {
  if (!actor || typeof actor !== 'object') return;
  try {
    actor[key] = value;
  } catch {
    // Ignore getter-only wrappers without setters
  }
}

function getActorPos(actor) {
  if (!actor) return { x: 0, y: 0, z: 0 };
  const rootPos = actor.inst?.root?.position;
  const x =
    actor.pos && typeof actor.pos.x === 'number'
      ? actor.pos.x
      : typeof actor.x === 'number'
      ? actor.x
      : rootPos?.x ?? 0;
  const y =
    actor.pos && typeof actor.pos.y === 'number'
      ? actor.pos.y
      : typeof actor.y === 'number'
      ? actor.y
      : rootPos?.y ?? 0;
  const z =
    actor.pos && typeof actor.pos.z === 'number'
      ? actor.pos.z
      : typeof actor.z === 'number'
      ? actor.z
      : rootPos?.z ?? 0;
  return { x, y, z };
}

function setActorPos(actor, x, y, z) {
  if (!actor) return;
  if (actor.pos && typeof actor.pos === 'object') {
    if (typeof actor.pos.set === 'function') {
      actor.pos.set(x, y, z);
    } else {
      actor.pos.x = x;
      if ('y' in actor.pos) actor.pos.y = y;
      actor.pos.z = z;
    }
  }
  if ('x' in actor || actor.isTemp || !actor.pos) assignActorProp(actor, 'x', x);
  if ('y' in actor || actor.isTemp || !actor.pos) assignActorProp(actor, 'y', y);
  if ('z' in actor || actor.isTemp || !actor.pos) assignActorProp(actor, 'z', z);

  if (actor.inst?.root?.position) {
    actor.inst.root.position.set(x, y, z);
  }
  if (actor.obstacleRef && typeof actor.obstacleRef === 'object') {
    actor.obstacleRef.x = x;
    actor.obstacleRef.z = z;
  }
}

function getActorYaw(actor) {
  if (!actor) return 0;
  if (typeof actor.yaw === 'number') return actor.yaw;
  return actor.inst?.root?.rotation?.y ?? 0;
}

function setActorYaw(actor, yaw) {
  if (!actor) return;
  assignActorProp(actor, 'yaw', yaw);
  if (actor.inst?.root?.rotation) {
    actor.inst.root.rotation.y = yaw;
  }
}

function createExclamationSprite() {
  if (typeof document === 'undefined') {
    const mat = new THREE.SpriteMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(0.78, 0.78, 0.78);
    sprite.renderOrder = 999;
    return { sprite, tex: null, mat };
  }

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
  return { sprite, tex, mat };
}

export class CutsceneRunner {
  constructor({ scene, vfx, audio, getGroundY = () => 0 } = {}) {
    this._scene = scene || null;
    this._vfx = vfx || null;
    this._audio = audio || null;
    this._getGroundY = typeof getGroundY === 'function' ? getGroundY : () => 0;

    this._active = false;
    this._cameraTarget = null;
    this._tempActors = [];
    this._stepTasks = [];
    this._alertSprites = [];
    this._dialogueResolvers = new Set();
    this._currentRun = null;
    this._activePromise = null;
    this._runSeq = 0;
  }

  get isActive() {
    return this._active;
  }

  get cameraTarget() {
    return this._cameraTarget;
  }

  setCameraTarget(posOrNull) {
    if (posOrNull == null) {
      this._cameraTarget = null;
      return;
    }
    if (!this._cameraTarget) {
      this._cameraTarget = new THREE.Vector3();
    }
    this._cameraTarget.set(
      Number(posOrNull.x) || 0,
      Number(posOrNull.y) || 0,
      Number(posOrNull.z) || 0
    );
  }

  async run(asyncFn) {
    if (typeof asyncFn !== 'function') return;

    while (this._active && this._activePromise) {
      try {
        await this._activePromise;
      } catch {
        // Previous cutscene rejected; continue cleanly
      }
    }

    const runState = { id: ++this._runSeq, cancelled: false };
    this._currentRun = runState;
    this._active = true;
    const ctx = this._createContext(runState);

    const execPromise = (async () => {
      try {
        await asyncFn(ctx);
      } finally {
        this._cleanupRun(runState);
      }
    })();

    this._activePromise = execPromise;
    try {
      await execPromise;
    } finally {
      if (this._activePromise === execPromise) {
        this._activePromise = null;
      }
    }
  }

  cancel() {
    if (this._currentRun) {
      this._currentRun.cancelled = true;
    }
    this._drainTasksAndCleanup();
    this._active = false;
    this._cameraTarget = null;
    this._currentRun = null;
  }

  update(dt, elapsed) {
    const safeDt = Math.max(0, Number(dt) || 0);
    const updatedInsts = new Set();

    if (this._stepTasks.length > 0) {
      const snapshot = [...this._stepTasks];
      for (const task of snapshot) {
        if (!task.done) {
          task.tick(safeDt, elapsed, updatedInsts);
        }
      }
    }

    for (const actor of this._tempActors) {
      if (actor?.inst && !updatedInsts.has(actor.inst)) {
        actor.inst.update?.(safeDt);
      }
    }

    for (const entry of this._alertSprites) {
      if (entry?.sprite && entry.sprite.visible) {
        entry.clock = (entry.clock || 0) + safeDt;
        entry.sprite.position.y = 2.15 + Math.abs(Math.sin(entry.clock * 12)) * 0.14;
      }
    }
  }

  _cleanupRun(runState) {
    if (this._currentRun !== runState) return;
    this._drainTasksAndCleanup();
    this._cameraTarget = null;
    this._active = false;
    this._currentRun = null;
  }

  _drainTasksAndCleanup() {
    const tasks = this._stepTasks.splice(0, this._stepTasks.length);
    for (const task of tasks) {
      if (!task.done) {
        task.cancel();
      }
    }

    const dlgResolvers = [...this._dialogueResolvers];
    this._dialogueResolvers.clear();
    for (const resolveFn of dlgResolvers) {
      resolveFn();
    }

    const alerts = this._alertSprites.splice(0, this._alertSprites.length);
    for (const entry of alerts) {
      this._cleanupAlertEntry(entry);
    }

    const temps = this._tempActors.splice(0, this._tempActors.length);
    for (const actor of temps) {
      this._removeTempActor(actor);
    }
  }

  _cleanupAlertEntry(entry) {
    if (!entry) return;
    if (entry.reused) {
      if (entry.sprite) {
        entry.sprite.visible = false;
        entry.sprite.position.y = 2.15;
      }
    } else {
      if (entry.parent && entry.sprite) {
        entry.parent.remove(entry.sprite);
      }
      entry.tex?.dispose?.();
      entry.mat?.dispose?.();
    }
  }

  _removeTempActor(actor) {
    if (!actor) return;
    const parent = actor.parentGroup || actor.inst?.root?.parent;
    if (parent && actor.inst?.root) {
      parent.remove(actor.inst.root);
    }
    actor.inst?.dispose?.();
  }

  _addStepTask(runState, { tick, onCancel }) {
    if (runState.cancelled) {
      onCancel?.();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const task = {
        done: false,
        tick: (dt, elapsed, updatedInsts) => {
          if (task.done) return;
          if (runState.cancelled) {
            task.cancel();
            return;
          }
          const finished = tick(dt, elapsed, updatedInsts);
          if (finished) {
            task.done = true;
            const idx = this._stepTasks.indexOf(task);
            if (idx >= 0) this._stepTasks.splice(idx, 1);
            resolve();
          }
        },
        cancel: () => {
          if (task.done) return;
          task.done = true;
          const idx = this._stepTasks.indexOf(task);
          if (idx >= 0) this._stepTasks.splice(idx, 1);
          onCancel?.();
          resolve();
        },
      };
      this._stepTasks.push(task);
    });
  }

  _createContext(runState) {
    const runner = this;

    const ctx = {
      get isCancelled() {
        return runState.cancelled;
      },

      wait(seconds) {
        const dur = Number(seconds) || 0;
        if (runState.cancelled || dur <= 0) return Promise.resolve();
        let remaining = dur;
        return runner._addStepTask(runState, {
          tick: (dt) => {
            remaining -= dt;
            return remaining <= 0;
          },
        });
      },

      dialogue(showDialogueFn, { speaker, lines } = {}) {
        if (runState.cancelled || typeof showDialogueFn !== 'function') {
          return Promise.resolve();
        }
        if (lines == null || (Array.isArray(lines) && lines.length === 0)) {
          return Promise.resolve();
        }
        return new Promise((resolve) => {
          let settled = false;
          const finish = () => {
            if (settled) return;
            settled = true;
            runner._dialogueResolvers.delete(finish);
            resolve();
          };
          runner._dialogueResolvers.add(finish);
          try {
            const ret = showDialogueFn({ speaker, lines, onComplete: finish });
            if (ret && typeof ret.catch === 'function') {
              ret.catch(finish);
            }
          } catch {
            finish();
          }
        });
      },

      isOffScreen(worldPos, camera, margin = 0.16) {
        if (!camera) return true;
        camera.updateMatrixWorld?.();
        const p = new THREE.Vector3(
          worldPos?.x ?? 0,
          worldPos?.y ?? 0,
          worldPos?.z ?? 0
        );
        p.project(camera);
        return Boolean(
          Math.abs(p.x) > 1 + margin ||
            Math.abs(p.y) > 1 + margin ||
            p.z > 1 ||
            p.z < -1
        );
      },

      walkActor(
        actor,
        waypoints,
        {
          speed = 4.4,
          anim = 'Walk',
          endAnim = 'Idle',
          stopDist = 0.08,
          maxTime = 6.0,
          getGroundY,
          faceWaypoints = true,
          stopWhenOffScreenCamera = null,
          offScreenMargin = 0.16,
          minOffScreenDist = 6.0,
        } = {}
      ) {
        if (!actor) return Promise.resolve();
        const pts = Array.isArray(waypoints)
          ? waypoints.filter((w) => w && typeof w.x === 'number' && typeof w.z === 'number')
          : [];
        if (runState.cancelled || pts.length === 0) {
          if (endAnim) actor.inst?.play?.(endAnim);
          return Promise.resolve();
        }

        const groundFn = typeof getGroundY === 'function' ? getGroundY : runner._getGroundY;
        const moveSpeed = Math.max(0.05, Number(speed) || 4.4);
        const minStopDist = Math.max(0.005, Number(stopDist) || 0.08);
        const timeLimit = Math.max(0.05, Number(maxTime) || 6.0);
        const parsedMargin = Number(offScreenMargin);
        const margin = Number.isFinite(parsedMargin) ? parsedMargin : 0.16;
        const parsedMinDist = Number(minOffScreenDist);
        const minOffDist = Number.isFinite(parsedMinDist) ? Math.max(0, parsedMinDist) : 6.0;

        let { x: curX, y: curY, z: curZ } = getActorPos(actor);
        let curYaw = getActorYaw(actor);
        let targetYaw = curYaw;
        let wpIndex = 0;
        let elapsedTime = 0;
        let walkedDist = 0;
        let offScreenTime = 0;

        if (anim) actor.inst?.play?.(anim);

        return runner._addStepTask(runState, {
          tick: (dt, _elapsed, updatedInsts) => {
            elapsedTime += dt;
            let budget = moveSpeed * dt;

            while (wpIndex < pts.length) {
              const wp = pts[wpIndex];
              const dx = wp.x - curX;
              const dz = wp.z - curZ;
              const dist = Math.hypot(dx, dz);

              if (faceWaypoints && dist > 1e-4) {
                targetYaw = Math.atan2(dx, dz);
              }

              if (dist <= minStopDist || budget >= dist) {
                curX = wp.x;
                curZ = wp.z;
                walkedDist += dist;
                budget -= dist;
                wpIndex += 1;
                if (budget <= 1e-6) break;
              } else {
                const inv = 1 / dist;
                curX += dx * inv * budget;
                curZ += dz * inv * budget;
                walkedDist += budget;
                budget = 0;
                break;
              }
            }

            if (faceWaypoints) {
              const delta = normalizeAngle(targetYaw - curYaw);
              const blend = Math.min(1, dt * 14);
              curYaw = normalizeAngle(curYaw + delta * blend);
            }

            const activeWp = pts[Math.min(wpIndex, pts.length - 1)];
            curY = typeof activeWp?.y === 'number' ? activeWp.y : groundFn(curX, curZ);

            setActorPos(actor, curX, curY, curZ);
            setActorYaw(actor, curYaw);

            if (actor.inst) {
              actor.inst.update?.(dt);
              updatedInsts?.add(actor.inst);
            }

            if (stopWhenOffScreenCamera && walkedDist >= minOffDist) {
              const root = actor.inst?.root;
              let actorWorldPos;
              if (root && typeof root.getWorldPosition === 'function') {
                root.updateMatrixWorld?.(true);
                actorWorldPos = new THREE.Vector3();
                root.getWorldPosition(actorWorldPos);
              } else {
                actorWorldPos = { x: curX, y: curY, z: curZ };
              }
              if (ctx.isOffScreen(actorWorldPos, stopWhenOffScreenCamera, margin)) {
                offScreenTime += dt;
              } else {
                offScreenTime = 0;
              }
              if (offScreenTime >= 0.18) {
                if (endAnim) actor.inst?.play?.(endAnim);
                return true;
              }
            } else {
              offScreenTime = 0;
            }

            if (wpIndex >= pts.length || elapsedTime >= timeLimit) {
              const lastWp = pts[pts.length - 1];
              const finalY = typeof lastWp.y === 'number' ? lastWp.y : groundFn(lastWp.x, lastWp.z);
              setActorPos(actor, lastWp.x, finalY, lastWp.z);
              if (faceWaypoints) {
                setActorYaw(actor, targetYaw);
              }
              if (endAnim) actor.inst?.play?.(endAnim);
              return true;
            }

            return false;
          },
          onCancel: () => {
            if (endAnim) actor.inst?.play?.(endAnim);
          },
        });
      },

      walkParallel(specs) {
        if (runState.cancelled || !Array.isArray(specs) || specs.length === 0) {
          return Promise.resolve([]);
        }
        return Promise.all(
          specs.map((s) => ctx.walkActor(s.actor, s.waypoints, s.opts))
        );
      },

      turnActor(actor, targetYaw, duration = 0.22) {
        if (runState.cancelled || !actor) return Promise.resolve();
        const startYaw = getActorYaw(actor);
        const delta = normalizeAngle(targetYaw - startYaw);
        const dur = Number(duration) || 0;
        if (dur <= 0 || Math.abs(delta) < 1e-4) {
          setActorYaw(actor, normalizeAngle(targetYaw));
          return Promise.resolve();
        }
        let elapsedTime = 0;
        return runner._addStepTask(runState, {
          tick: (dt) => {
            elapsedTime += dt;
            const u = Math.min(1, elapsedTime / dur);
            const smooth = u * u * (3 - 2 * u);
            setActorYaw(actor, normalizeAngle(startYaw + delta * smooth));
            if (u >= 1) {
              setActorYaw(actor, normalizeAngle(targetYaw));
              return true;
            }
            return false;
          },
        });
      },

      faceTarget(actor, tx, tz, duration = 0.2) {
        if (runState.cancelled || !actor) return Promise.resolve();
        const { x, z } = getActorPos(actor);
        const dx = tx - x;
        const dz = tz - z;
        if (Math.hypot(dx, dz) < 1e-5) return Promise.resolve();
        const targetYaw = Math.atan2(dx, dz);
        return ctx.turnActor(actor, targetYaw, duration);
      },

      showExclamation(actor, duration = 0.65) {
        if (runState.cancelled) return Promise.resolve();
        runner._audio?.playExclamation?.();
        const dur = Number(duration) || 0;
        if (!actor?.inst?.root || dur <= 0) return Promise.resolve();

        let entry;
        if (actor.alertSprite) {
          actor.alertSprite.position.set(0, 2.15, 0);
          actor.alertSprite.visible = true;
          entry = {
            sprite: actor.alertSprite,
            reused: true,
            clock: 0,
            tex: null,
            mat: null,
          };
        } else {
          const { sprite, tex, mat } = createExclamationSprite();
          sprite.position.set(0, 2.15, 0);
          sprite.visible = true;
          actor.inst.root.add(sprite);
          entry = {
            sprite,
            reused: false,
            parent: actor.inst.root,
            clock: 0,
            tex,
            mat,
          };
        }
        runner._alertSprites.push(entry);

        const removeEntry = () => {
          const idx = runner._alertSprites.indexOf(entry);
          if (idx >= 0) runner._alertSprites.splice(idx, 1);
          runner._cleanupAlertEntry(entry);
        };

        let elapsedTime = 0;
        return runner._addStepTask(runState, {
          tick: (dt) => {
            elapsedTime += dt;
            if (elapsedTime >= dur) {
              removeEntry();
              return true;
            }
            return false;
          },
          onCancel: removeEntry,
        });
      },

      async spawnTempActor(
        parentGroup,
        modelUrl,
        {
          x = 0,
          y = 0,
          z = 0,
          yaw = 0,
          targetHeight = 1.6,
          fallbackColor = 0x38bdf8,
          localOffsetX = 0,
        } = {}
      ) {
        const inst = await instantiateModel(modelUrl, {
          targetHeight,
          fallbackColor,
        });
        const targetParent = parentGroup || runner._scene;
        const actor = {
          inst,
          x,
          y,
          z,
          yaw,
          parentGroup: targetParent,
          localOffsetX,
          isTemp: true,
        };

        if (runState.cancelled) {
          inst.dispose?.();
          return actor;
        }

        inst.root.position.set(x, y, z);
        inst.root.rotation.y = yaw;
        inst.play?.('Idle');
        targetParent?.add?.(inst.root);
        runner._tempActors.push(actor);
        return actor;
      },

      despawnTempActor(actor) {
        if (!actor) return;
        const idx = runner._tempActors.indexOf(actor);
        if (idx >= 0) runner._tempActors.splice(idx, 1);
        runner._removeTempActor(actor);
      },

      vanishActor(
        actor,
        { duration = 0.55, vfxType = 'Psychic', ascendY = 0, playSfx = 'warp' } = {}
      ) {
        if (runState.cancelled || !actor?.inst?.root) return Promise.resolve();

        const root = actor.inst.root;
        root.updateMatrixWorld?.(true);
        const worldPos = new THREE.Vector3();
        if (typeof root.getWorldPosition === 'function') {
          root.getWorldPosition(worldPos);
        } else {
          worldPos.copy(root.position);
        }

        runner._vfx?.spawnBurst?.(
          worldPos.add(new THREE.Vector3(0, 0.9, 0)),
          vfxType,
          28,
          3.6,
          0.6
        );
        if (playSfx === 'door') {
          runner._audio?.playDoorEnter?.();
        } else if (playSfx) {
          runner._audio?.playWarp?.();
        }

        const dur = Number(duration) || 0;
        const startY = root.position.y;
        const startScale = root.scale.clone();

        if (dur <= 0) {
          root.visible = false;
          root.scale.set(1, 1, 1);
          return Promise.resolve();
        }

        const finishVanish = () => {
          root.visible = false;
          root.scale.set(1, 1, 1);
          if (ascendY) {
            root.position.y = startY;
          }
        };

        let elapsedTime = 0;
        return runner._addStepTask(runState, {
          tick: (dt) => {
            elapsedTime += dt;
            const u = Math.min(1, elapsedTime / dur);
            const s = Math.max(0.005, 1 - u);
            root.scale.set(startScale.x * s, startScale.y * s, startScale.z * s);
            if (ascendY) {
              root.position.y = startY + ascendY * u;
            }
            if (u >= 1) {
              finishVanish();
              return true;
            }
            return false;
          },
          onCancel: finishVanish,
        });
      },

      setCameraTarget(posOrNull) {
        if (!runState.cancelled) {
          runner.setCameraTarget(posOrNull);
        }
      },

      moveGroup(
        group,
        { dx = 0, dy = 0, dz = 0, duration = 3.0, bobAmp = 0.08, onTick } = {}
      ) {
        if (runState.cancelled || !group) return Promise.resolve();
        const startX = group.position.x;
        const startY = group.position.y;
        const startZ = group.position.z;
        const dur = Number(duration) || 0;

        if (dur <= 0) {
          group.position.set(startX + dx, startY + dy, startZ + dz);
          onTick?.(1, group.position);
          return Promise.resolve();
        }

        let elapsedTime = 0;
        return runner._addStepTask(runState, {
          tick: (dt) => {
            elapsedTime += dt;
            const progress = Math.min(1, elapsedTime / dur);
            const bob = progress < 1 ? Math.sin(progress * Math.PI * 3) * bobAmp : 0;
            group.position.set(
              startX + dx * progress,
              startY + dy * progress + bob,
              startZ + dz * progress
            );
            onTick?.(progress, group.position);
            return progress >= 1;
          },
        });
      },
    };

    return ctx;
  }
}
