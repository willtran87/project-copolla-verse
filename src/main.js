import * as THREE from 'three';
import './style.css';
import { SPECIES_LIST, createCreatureInstance } from './data/creatures.js';
import { preloadAllModels } from './engine/assetLoader.js';
import { audio } from './engine/audio.js';
import { VfxManager } from './engine/vfx.js';
import { Overworld } from './world/overworld.js';
import { BattleScene } from './battle/battleScene.js';
import { StarterSelect } from './ui/starterSelect.js';
import { OverworldHUD } from './ui/hud.js';
import { BattleUI } from './ui/battleUI.js';
import { JoedexUI } from './ui/joedexUI.js';

const canvas = document.getElementById('game-canvas');
const uiRoot = document.getElementById('ui-root');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fd3fe);
scene.fog = new THREE.FogExp2(0xa3dcff, 0.011);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 180);

// Sunlit stylized lighting
const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x3b6e38, 1.05);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff5db, 1.55);
sun.position.set(22, 34, 18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 110;
const d = 38;
sun.shadow.camera.left = -d;
sun.shadow.camera.right = d;
sun.shadow.camera.top = d;
sun.shadow.camera.bottom = -d;
sun.shadow.bias = -0.0005;
scene.add(sun);

const vfx = new VfxManager(scene);

// Game state
const state = {
  mode: 'LOADING', // 'STARTER' | 'OVERWORLD' | 'BATTLE'
  party: [],
  joedexCaught: new Set(),
  joeballs: 10,
  activeWildRef: null,
};

let overworld;
let battle;
let starterUI;
let hud;
let battleUI;
let joedexUI;

function healParty() {
  for (const c of state.party) {
    c.hp = c.maxHp;
  }
  state.joeballs = Math.max(state.joeballs, 10);
  audio.playHeal();
  if (overworld?.trainerPos) {
    vfx.spawnBurst(overworld.trainerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 'Heal', 28, 3.8, 0.8);
  }
  hud.setToast('✨ Party healed to full HP & Joeballs refilled to 10!');
  hud.render(state);
}

function enterOverworld() {
  state.mode = 'OVERWORLD';
  starterUI.hide();
  battle.setActive(false);
  battleUI.hide();
  overworld.setActive(true);
  hud.show(state);
}

async function startEncounter(speciesId, level, wildRef) {
  if (state.mode !== 'OVERWORLD') return;
  state.mode = 'BATTLE';
  state.activeWildRef = wildRef;
  audio.playEncounter();
  overworld.setActive(false);
  hud.hide();

  await battle.startBattle({
    party: state.party,
    wildSpeciesId: speciesId,
    wildLevel: level,
    onStateUpdate: (bState) => {
      battleUI.show(bState, state.party, state.joeballs);
    },
  });
}

function handleBattleEnd({ outcome, caughtCreature }) {
  if (outcome === 'caught' && caughtCreature) {
    state.joedexCaught.add(caughtCreature.speciesId);
    if (state.party.length < 6) {
      state.party.push(caughtCreature);
      hud.setToast(`🎉 ${caughtCreature.name} joined your party!`);
    } else {
      hud.setToast(`📖 ${caughtCreature.name} registered to Joedex!`);
    }
    overworld.markWildDefeated(state.activeWildRef);
  } else if (outcome === 'win') {
    overworld.markWildDefeated(state.activeWildRef);
  } else if (outcome === 'blackout') {
    overworld.resetToShrine();
    healParty();
  }
  state.activeWildRef = null;
  enterOverworld();
}

async function boot() {
  // Preload all Blender GLBs
  const urls = [
    ...SPECIES_LIST.map((s) => s.modelUrl),
    '/models/trainer.glb',
    '/models/joeball.glb',
    '/models/props/tree_oak.glb',
    '/models/props/tree_pine.glb',
    '/models/props/tall_grass.glb',
    '/models/props/rock_prop.glb',
    '/models/props/healing_shrine.glb',
  ];
  await preloadAllModels(urls);

  overworld = new Overworld(scene, camera, vfx, {
    onTriggerEncounter: (spId, lvl, ref) => startEncounter(spId, lvl, ref),
    onHealAtShrine: () => healParty(),
    onShrineProximity: (near) => {
      hud.nearShrine = near;
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
    onZoneChange: (zone) => {
      hud.zoneName = zone;
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
    onNearbyCreature: (label) => {
      if (hud.nearbyLabel !== label) {
        hud.nearbyLabel = label;
        if (state.mode === 'OVERWORLD') hud.render(state);
      }
    },
  });

  battle = new BattleScene(scene, camera, vfx, {
    consumeJoeball: () => {
      if (state.joeballs <= 0) return false;
      state.joeballs -= 1;
      return true;
    },
    onBattleEnd: (res) => handleBattleEnd(res),
  });

  starterUI = new StarterSelect(scene, camera, uiRoot, (starterId) => {
    audio.unlock();
    const starter = createCreatureInstance(starterId, 5);
    state.party = [starter];
    state.joedexCaught.add(starterId);
    enterOverworld();
    hud.setToast(`🌟 ${starter.name} (with Joe's face) joined your adventure!`);
    hud.render(state);
  });

  hud = new OverworldHUD(uiRoot, {
    onOpenJoedex: () => {
      if (state.mode === 'OVERWORLD') {
        audio.playSelect();
        overworld.keys.clear();
        joedexUI.open(state);
      }
    },
    onToggleMute: (muted) => audio.setMuted(muted),
    onHeal: () => healParty(),
  });

  battleUI = new BattleUI(uiRoot, {
    onMove: (idx) => battle.executeMove(idx),
    onThrowBall: () => battle.throwJoeball(),
    onSwitch: (idx) => battle.switchCreature(idx),
    onRun: () => battle.tryRun(),
  });

  joedexUI = new JoedexUI(uiRoot, {
    onSetLead: (idx) => {
      if (idx > 0 && idx < state.party.length) {
        const [picked] = state.party.splice(idx, 1);
        state.party.unshift(picked);
        hud.render(state);
      }
    },
    onClose: () => {
      if (state.mode === 'OVERWORLD') hud.render(state);
    },
  });

  await Promise.all([overworld.init(), starterUI.init()]);

  overworld.setActive(false);
  battle.setActive(false);
  state.mode = 'STARTER';
  starterUI.show();

  // Keyboard shortcuts for Joedex (Tab / Escape)
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab' && state.mode === 'OVERWORLD') {
      e.preventDefault();
      audio.playSelect();
      if (joedexUI.isOpen) joedexUI.close();
      else {
        overworld.keys.clear();
        joedexUI.open(state);
      }
    } else if (e.code === 'Escape' && joedexUI.isOpen) {
      joedexUI.close();
    }
  });
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  if (state.mode === 'STARTER') {
    starterUI?.update(dt, elapsed);
  } else if (state.mode === 'OVERWORLD') {
    if (!joedexUI?.isOpen) {
      overworld?.update(dt, elapsed);
    } else {
      joedexUI?.update(dt);
    }
  } else if (state.mode === 'BATTLE') {
    battle?.update(dt);
  }

  // Keep directional sun shadow centered on active camera region
  if (state.mode === 'BATTLE') {
    sun.position.set(16, 114, 16);
    sun.target.position.set(0, 80, 0);
  } else if (overworld?.trainerPos) {
    sun.position.set(overworld.trainerPos.x + 22, overworld.trainerPos.y + 34, overworld.trainerPos.z + 18);
    sun.target.position.copy(overworld.trainerPos);
  }
  sun.target.updateMatrixWorld();

  vfx.update(dt);
  renderer.render(scene, camera);
}

boot().catch((err) => {
  console.error('Failed to initialize Copolla-verse:', err);
});
animate();
