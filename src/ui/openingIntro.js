import * as THREE from 'three';
import { instantiateModel } from '../engine/assetLoader.js';
import { SPECIES, SPECIES_LIST } from '../data/creatures.js';
import { BADGE_LIST } from '../data/trainers.js';
import { listSaveSlots } from '../engine/saveSystem.js';
import { input } from '../engine/input.js';
import { audio } from '../engine/audio.js';
import { GB_FPS, gbFrames, STAGE_Y, STINGER_DURATION, SHOWCASE_HOLD_DURATION, SLIDE_OUT_DURATION, SLIDE_IN_DURATION } from './openingIntro/constants.js';
import { ensureOpeningStyles } from './openingIntro/styles.js';
import { createMeadowSkyTexture, buildPixelStarSvg, buildShootingStarSvg, buildGameBoyBadgeSvg } from './openingIntro/art.js';
import { clashMethods } from './openingIntro/clash.js';
import { installMethods } from './openingIntro/installMethods.js';

const CORE_TITLE_IDS = new Set(['pyrojoe', 'aquajoe', 'bulbajoe', 'voltajoe']);
export const TITLE_MON_SPECS = [
  { id: 'pyrojoe', height: 1.12 },       // STARTER1: Charmander (ALWAYS shown first!)
  { id: 'aquajoe', height: 1.02 },       // STARTER2: Squirtle
  { id: 'bulbajoe', height: 0.96 },      // STARTER3: Bulbasaur
  { id: 'weedlejoe', height: 0.78 },     // Weedle
  { id: 'nidoranjoe', height: 0.86 },    // Nidoran♂
  { id: 'scytherjoe', height: 1.38 },    // Scyther
  { id: 'voltajoe', height: 0.94 },      // Pikachu
  { id: 'clefairyjoe', height: 0.92 },   // Clefairy
  { id: 'rhydonjoe', height: 1.42 },     // Rhydon
  { id: 'abrajoe', height: 0.98 },       // Abra
  { id: 'gastlyjoe', height: 1.08 },     // Gastly
  { id: 'dittojoe', height: 0.76 },      // Ditto
  { id: 'pidgeottojoe', height: 1.18 },  // Pidgeotto
  { id: 'onixjoe', height: 1.50 },       // Onix
  { id: 'ponytajoe', height: 1.18 },     // Ponyta
  { id: 'magikarpjoe', height: 0.96 },   // Magikarp
];

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const freezeStaticMesh = (obj) => {
  obj.updateMatrix();
  obj.matrixAutoUpdate = false;
};

export class OpeningIntro {
  constructor(scene, camera, vfx, rootEl, handlers = {}) {
    this.scene = scene;
    this.camera = camera;
    this.vfx = vfx;
    this.rootEl = rootEl;
    this.handlers = handlers;

    ensureOpeningStyles();

    this.group = new THREE.Group();
    this.group.name = 'OpeningIntroStage';
    this.group.visible = false;
    this.scene.add(this.group);

    this.el = document.createElement('div');
    this.el.className = 'opening-overlay hidden';
    this.rootEl.appendChild(this.el);

    this.isOpen = false;
    this.phase = 'stinger'; // 'stinger' | 'clash' | 'title' | 'menu'
    this.phaseTime = 0;
    this.saveSummary = null;
    this.menuIdx = 0;
    this._menuItems = [];

    this.whiteDome = null;
    this.clashEnvGroup = null;
    this.grassTufts = [];

    this.trainer = null;
    this.spectrajoe = null;
    this.nidojoe = null;
    this.showcaseModels = [];
    this.showcaseIdx = 0;
    this.showcaseTimer = 0;
    this.showcaseSlidePhase = 'hold'; // 'hold' | 'slideOut' | 'slideIn'
    this.showcaseSlideTime = 0;

    // Intro choreography one-shot cue flags
    this._stingerChimeFired = false;
    this._clashBeat = 0;
    this._hop1Fired = false;
    this._hop2Fired = false;
    this._hop3Fired = false;
    this._hop4Fired = false;
    this._raiseCueFired = false;
    this._slashCrashFired = false;
    this._evadeHopFired = false;
    this._stepBackFired = false;
    this._smirkCloseUpFired = false;
    this._feintHop1Fired = false;
    this._feintHop2Fired = false;
    this._crouchCoilFired = false;
    this._finalClashFired = false;
    this._finalImpactFired = false;
    this._titleFadeInTimer = 0;
    this._titleCrashFired = false;
    this._titleWhooshFired = false;
    this._titleMusicStarted = false;
    this._titleExitPending = false;
    this._titleExitTimer = 0;

    this.camPos = new THREE.Vector3(0, STAGE_Y + 0.85, 5.4);
    this.camLook = new THREE.Vector3(0, STAGE_Y + 0.85, 0);

    // Keys arrive through the input router: a layer is pushed in show() and popped in hide().
    // The router drops auto-repeats of confirm, so holding Enter can't skip intro+title+menu.
    this._popLayer = null;
    this._onKeyDown = (e, ctx) => {
      if (!this.isOpen) return;
      if (document.querySelector('.modal-backdrop:not(.hidden)')) return;
      if (this.phase === 'stinger' || this.phase === 'clash') {
        if (ctx.is('confirm')) {
          e.preventDefault();
          audio.unlock?.();
          this._setPhase('title');
        }
        return;
      }

      if (this.phase === 'title') {
        if (ctx.is('confirm')) {
          e.preventDefault();
          audio.unlock?.();
          this._triggerTitleStart();
        }
        return;
      }

      if (this.phase === 'menu' && this._menuItems.length > 0) {
        if (ctx.is('up')) {
          e.preventDefault();
          this._moveMenuCursor(-1);
        } else if (ctx.is('down')) {
          e.preventDefault();
          this._moveMenuCursor(1);
        } else if (ctx.is('confirm')) {
          e.preventDefault();
          const item = this._menuItems[this.menuIdx];
          if (item) this._activateMenuItem(item.id);
        } else if (ctx.code === 'Tab') {
          e.preventDefault();
        }
      }
    };

    this.el.addEventListener('click', (e) => {
      if (!this.isOpen) return;
      if (this.phase === 'stinger' || this.phase === 'clash') {
        audio.unlock?.();
        this._setPhase('title');
      } else if (this.phase === 'title') {
        if (e.target.closest('button')) return;
        audio.unlock?.();
        this._triggerTitleStart();
      }
    });
  }

  async init() {
    // Pure crisp Game Boy / Pokémon Red paper-white sky dome for stinger, title & menu
    this.whiteDome = new THREE.Mesh(
      new THREE.SphereGeometry(42, 24, 16),
      new THREE.MeshBasicMaterial({
        color: 0xf8f8f0,
        side: THREE.BackSide,
        fog: false,
        toneMapped: false,
      })
    );
    this.whiteDome.position.set(0, STAGE_Y, 0);
    freezeStaticMesh(this.whiteDome);
    this.group.add(this.whiteDome);

    // Shadow-catcher floor plane directly over the paper-white backdrop
    const shadowFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 36),
      new THREE.ShadowMaterial({ color: 0x181818, opacity: 0.14, transparent: true })
    );
    shadowFloor.rotation.x = -Math.PI / 2;
    shadowFloor.position.set(0, STAGE_Y, 0);
    shadowFloor.receiveShadow = true;
    freezeStaticMesh(shadowFloor);
    this.group.add(shadowFloor);

    // Dedicated FireRed 3D sunlit meadow environment shown exclusively during 'clash'
    this.clashEnvGroup = new THREE.Group();
    this.clashEnvGroup.name = 'ClashMeadowEnv';
    this.clashEnvGroup.visible = false;
    this.group.add(this.clashEnvGroup);

    const meadowSky = new THREE.Mesh(
      new THREE.SphereGeometry(42, 24, 16),
      new THREE.MeshBasicMaterial({
        map: createMeadowSkyTexture(),
        side: THREE.BackSide,
        fog: false,
        toneMapped: false,
      })
    );
    meadowSky.position.set(0, STAGE_Y, 0);
    freezeStaticMesh(meadowSky);
    this.clashEnvGroup.add(meadowSky);

    const meadowFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 24, 0.4, 36),
      new THREE.MeshLambertMaterial({ color: 0x58b848 })
    );
    meadowFloor.position.set(0, STAGE_Y - 0.2, 0);
    meadowFloor.receiveShadow = true;
    freezeStaticMesh(meadowFloor);
    this.clashEnvGroup.add(meadowFloor);

    const grassRing = new THREE.Mesh(
      new THREE.CylinderGeometry(4.2, 4.4, 0.04, 36),
      new THREE.MeshLambertMaterial({ color: 0x8fd16a })
    );
    grassRing.position.set(0, STAGE_Y - 0.01, 0);
    grassRing.receiveShadow = true;
    freezeStaticMesh(grassRing);
    this.clashEnvGroup.add(grassRing);

    const dirtClearing = new THREE.Mesh(
      new THREE.CylinderGeometry(2.55, 2.75, 0.05, 32),
      new THREE.MeshLambertMaterial({ color: 0xcfc295 })
    );
    dirtClearing.position.set(0, STAGE_Y - 0.005, 0);
    dirtClearing.receiveShadow = true;
    freezeStaticMesh(dirtClearing);
    this.clashEnvGroup.add(dirtClearing);

    // Clean neutral-warm directional + hemisphere lighting
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xe8eed8, 0.78);
    hemiLight.position.set(0, STAGE_Y + 10, 0);
    this.group.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfffaf0, 1.12);
    dirLight.position.set(2.8, STAGE_Y + 6.5, 5.4);
    dirLight.target.position.set(0, STAGE_Y + 0.6, 0);
    this.group.add(dirLight, dirLight.target);

    const rimLight = new THREE.DirectionalLight(0xfef9ec, 0.44);
    rimLight.position.set(-3.0, STAGE_Y + 3.0, -3.5);
    rimLight.target.position.set(0, STAGE_Y + 0.6, 0);
    this.group.add(rimLight, rimLight.target);

    const spectraUrl = SPECIES.spectrajoe?.modelUrl || '/models/creatures/spectrajoe.glb';
    const nidoUrl = SPECIES.nidojoe?.modelUrl || '/models/creatures/nidojoe.glb';

    const grassCoords = [
      // Foreground framing tufts (kept out of central camera lane)
      [-3.5, 2.15],
      [-2.7, 2.45],
      [-2.05, 2.25],
      [2.05, 2.25],
      [2.75, 2.45],
      [3.55, 2.15],
      // Mid-back clearing border tufts
      [-4.2, -2.9],
      [-2.6, -3.5],
      [-0.9, -4.1],
      [0.9, -4.1],
      [2.6, -3.5],
      [4.2, -2.9],
    ];

    const treeCoords = [
      [-9.5, -10.5],
      [-6.0, -12.0],
      [-2.4, -12.8],
      [2.4, -12.8],
      [6.0, -12.0],
      [9.5, -10.5],
    ];

    const coreTitleSpecs = TITLE_MON_SPECS.filter((spec) => CORE_TITLE_IDS.has(spec.id));

    const [trainerInst, spectra, nido, coreShowcase, grassList, treeList] = await Promise.all([
      instantiateModel('/models/trainer.glb', { targetHeight: 1.58 }),
      instantiateModel(spectraUrl, { targetHeight: (SPECIES.spectrajoe?.targetHeight || 1.12) * 1.28 }),
      instantiateModel(nidoUrl, { targetHeight: (SPECIES.nidojoe?.targetHeight || 1.05) * 1.24 }),
      Promise.all(
        coreTitleSpecs.map((spec) =>
          instantiateModel(SPECIES[spec.id]?.modelUrl || `/models/creatures/${spec.id}.glb`, {
            targetHeight: (SPECIES[spec.id]?.targetHeight || spec.height) * 1.15,
          })
        )
      ),
      Promise.all(
        grassCoords.map(() =>
          instantiateModel('/models/props/tall_grass.glb', { targetHeight: 0.78, fallbackColor: 0x22c55e })
        )
      ),
      Promise.all(
        treeCoords.map(() =>
          instantiateModel('/models/props/tree_oak.glb', { targetHeight: 4.3, fallbackColor: 0x15803d })
        )
      ),
    ]);

    this.grassTufts = grassCoords.map(([gx, gz], i) => {
      const tuft = grassList[i];
      tuft.root.position.set(gx, STAGE_Y - 0.02, gz);
      tuft.root.rotation.y = (i * 0.9) % (Math.PI * 2);
      this.clashEnvGroup.add(tuft.root);
      return { root: tuft.root, phase: i * 0.75 };
    });

    treeCoords.forEach(([tx, tz], i) => {
      const tree = treeList[i];
      tree.root.position.set(tx, STAGE_Y - 0.04, tz);
      tree.root.rotation.y = i * 1.1;
      tree.root.traverse(freezeStaticMesh);
      this.clashEnvGroup.add(tree.root);
    });

    trainerInst.root.position.set(1.05, STAGE_Y, 0.2);
    trainerInst.root.rotation.y = -0.28;
    trainerInst.root.visible = false;
    trainerInst.play('Idle');
    this.group.add(trainerInst.root);
    this.trainer = trainerInst;

    spectra.root.visible = false;
    nido.root.visible = false;
    this.group.add(spectra.root, nido.root);
    this.spectrajoe = spectra;
    this.nidojoe = nido;

    const coreMap = new Map(coreTitleSpecs.map((spec, i) => [spec.id, coreShowcase[i]]));
    this.showcaseModels = TITLE_MON_SPECS.map((spec) => {
      const inst = coreMap.get(spec.id);
      if (!inst) return null;
      inst.root.position.set(-1.05, STAGE_Y, 0.2);
      inst.root.rotation.y = 0.35;
      inst.root.visible = false;
      inst.play('Idle');
      this.group.add(inst.root);
      return { id: spec.id, inst };
    });

    // Load the remaining 12 canonical Red TitleMons asynchronously without blocking boot
    this._loadExtraTitleMons();
  }

  _loadExtraTitleMons() {
    const tasks = TITLE_MON_SPECS.map((spec, idx) => {
      if (CORE_TITLE_IDS.has(spec.id)) return Promise.resolve();
      return instantiateModel(`/models/creatures/${spec.id}.glb`, {
        targetHeight: spec.height * 1.15,
      }).then((inst) => {
        if (!inst?.root) return;
        inst.root.position.set(-1.05, STAGE_Y, 0.2);
        inst.root.rotation.y = 0.35;
        inst.root.visible = false;
        inst.play('Idle');
        this.group.add(inst.root);
        this.showcaseModels[idx] = { id: spec.id, inst };
      });
    });
    return Promise.allSettled(tasks);
  }

  setSaveSummary(saveSummary) {
    this.saveSummary = saveSummary || null;
    if (this.isOpen && this.phase === 'menu') {
      this._render();
    }
  }

  show(saveSummary) {
    if (saveSummary !== undefined) {
      this.saveSummary = saveSummary;
    }
    this.isOpen = true;
    this.group.visible = true;
    this.el.classList.remove('hidden');
    this._popLayer?.();
    this._popLayer = input.pushLayer('openingIntro', this._onKeyDown, { isActive: () => this.isOpen });
    this.showcaseIdx = 0;
    this.showcaseTimer = 0;
    this.showcaseSlidePhase = 'hold';
    this.showcaseSlideTime = 0;
    this.menuIdx = 0;
    this._setPhase('stinger');
  }

  hide() {
    this.isOpen = false;
    this._popLayer?.();
    this._popLayer = null;
    this.group.visible = false;
    this.el.classList.add('hidden');
    this.vfx?.clear?.();
  }

  _applyCamera() {
    const aspect = Math.max(0.45, this.camera.aspect || 1.6);
    const pullBack = Math.max(1, 1.38 / aspect);
    if (pullBack > 1) {
      this.camera.position.copy(this.camPos).sub(this.camLook).multiplyScalar(pullBack).add(this.camLook);
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);
  }

  _hideAllModels() {
    if (this.trainer) this.trainer.root.visible = false;
    if (this.spectrajoe) {
      this.spectrajoe.root.visible = false;
      this.spectrajoe.root.scale.set(1, 1, 1);
      this.spectrajoe.root.rotation.x = 0;
    }
    if (this.nidojoe) {
      this.nidojoe.root.visible = false;
      this.nidojoe.root.scale.set(1, 1, 1);
      this.nidojoe.root.rotation.x = 0;
    }
    this.showcaseModels.forEach((m) => {
      if (!m?.inst) return;
      m.inst.root.visible = false;
      m.inst.root.scale.set(1, 1, 1);
    });
  }

  _setPhase(nextPhase) {
    const prevPhase = this.phase;
    this.phase = nextPhase;
    this.phaseTime = 0;

    this._stingerChimeFired = false;
    this._clashBeat = 0;
    this._hop1Fired = false;
    this._hop2Fired = false;
    this._hop3Fired = false;
    this._hop4Fired = false;
    this._raiseCueFired = false;
    this._slashCrashFired = false;
    this._evadeHopFired = false;
    this._stepBackFired = false;
    this._smirkCloseUpFired = false;
    this._feintHop1Fired = false;
    this._feintHop2Fired = false;
    this._crouchCoilFired = false;
    this._finalClashFired = false;
    this._finalImpactFired = false;
    this._titleFadeInTimer = prevPhase === 'clash' && nextPhase === 'title' ? 0.2 : 0;
    this._titleCrashFired = false;
    this._titleWhooshFired = false;
    this._titleMusicStarted = false;
    this._titleExitPending = false;
    this._titleExitTimer = 0;

    this._hideAllModels();
    this.vfx?.clear?.();

    if (this.whiteDome) this.whiteDome.visible = nextPhase !== 'clash';
    if (this.clashEnvGroup) this.clashEnvGroup.visible = nextPhase === 'clash';

    this.el.className = `opening-overlay phase-${nextPhase}`;

    if (nextPhase === 'stinger') {
      audio.playMusic?.('none');
      this.camPos.set(0, STAGE_Y + 0.85, 5.4);
      this.camLook.set(0, STAGE_Y + 0.85, 0);
      this._applyCamera();
    } else if (nextPhase === 'clash') {
      audio.playMusic?.('intro');
      if (this.spectrajoe) {
        this.spectrajoe.root.visible = true;
        this.spectrajoe.root.position.set(-3.2, STAGE_Y, -0.15);
        this.spectrajoe.root.rotation.set(0, 1.18, 0);
        this.spectrajoe.root.scale.set(1, 1, 1);
        this.spectrajoe.play('Idle');
      }
      if (this.nidojoe) {
        this.nidojoe.root.visible = true;
        this.nidojoe.root.position.set(3.2, STAGE_Y, 0.15);
        this.nidojoe.root.rotation.set(0, -1.18, 0);
        this.nidojoe.root.scale.set(1, 1, 1);
        this.nidojoe.play('Idle');
      }
      this.camPos.set(-0.55, STAGE_Y + 0.62, 4.75);
      this.camLook.set(0, STAGE_Y + 0.72, 0);
      this._applyCamera();
    } else if (nextPhase === 'title') {
      audio.playMusic?.('none');
      this.showcaseIdx = 0;
      this.showcaseTimer = 0;
      this.showcaseSlidePhase = 'hold';
      this.showcaseSlideTime = 0;

      if (this.trainer) {
        this.trainer.root.visible = true;
        this.trainer.root.position.set(1.05, STAGE_Y, 0.2);
        this.trainer.root.rotation.y = -0.28;
        this.trainer.play('Idle');
      }
      this.showcaseModels.forEach((m, i) => {
        if (!m?.inst) return;
        const active = i === this.showcaseIdx;
        m.inst.root.visible = active;
        if (active) {
          m.inst.root.position.set(-1.05, STAGE_Y, 0.2);
          m.inst.root.rotation.y = 0.35;
          m.inst.play('Idle');
        }
      });

      this.camPos.set(0, STAGE_Y + 1.05, 5.4);
      this.camLook.set(0, STAGE_Y + 0.95, 0);
      this._applyCamera();
    } else if (nextPhase === 'menu') {
      this.menuIdx = 0;
      audio.playMusic?.('title');
      audio.playMenuOpen?.() ?? audio.playSelect?.();
      this.camPos.set(0, STAGE_Y + 1.05, 5.4);
      this.camLook.set(0, STAGE_Y + 0.95, 0);
      this._applyCamera();
    }

    this._render();
  }

  _triggerTitleStart() {
    if (this.phase !== 'title') return;
    if (this._titleExitPending) {
      this._setPhase('menu');
      return;
    }
    this._titleExitPending = true;
    this._titleExitTimer = 0.36;
    audio.playMusic?.('title');
    const activeId = this.showcaseModels[this.showcaseIdx]?.id || 'pyrojoe';
    audio.playCreatureCry?.(activeId);
  }

  _resolveSaveSlots() {
    let manual = null;
    let auto = null;
    if (this.saveSummary && typeof this.saveSummary === 'object') {
      if (this.saveSummary.hasSave === false) {
        return { manual: null, auto: null, primarySlot: null, secondarySlot: null };
      }
      if (this.saveSummary.slots && typeof this.saveSummary.slots === 'object') {
        manual = this.saveSummary.slots.manual || null;
        auto = this.saveSummary.slots.auto || null;
      } else if (
        this.saveSummary.party?.length > 0 ||
        this.saveSummary.hasSave ||
        (this.saveSummary.locationId && this.saveSummary.locationId !== 'overworld')
      ) {
        auto = { slot: 'auto', label: 'AUTO SAVE', ...this.saveSummary };
      }
    }
    if (!manual && !auto) {
      const raw = listSaveSlots();
      if (raw.manual?.state) manual = { slot: 'manual', label: 'MANUAL SAVE', ...raw.manual.state };
      if (raw.auto?.state) auto = { slot: 'auto', label: 'AUTO SAVE', ...raw.auto.state };
    }
    if (!manual && !auto) {
      return { manual: null, auto: null, primarySlot: null, secondarySlot: null };
    }
    const primarySlot =
      manual && auto
        ? (Number(manual.savedAt) || 0) >= (Number(auto.savedAt) || 0)
          ? 'manual'
          : 'auto'
        : manual
        ? 'manual'
        : 'auto';
    const secondarySlot = manual && auto ? (primarySlot === 'manual' ? 'auto' : 'manual') : null;
    return { manual, auto, primarySlot, secondarySlot };
  }

  _formatSavedTime(savedAt) {
    const ts = Number(savedAt);
    if (!Number.isFinite(ts) || ts <= 0) return '';
    try {
      return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    } catch {
      return '';
    }
  }

  _buildSaveCardHtml(slotData, otherSlotData = null) {
    if (!slotData) return '';
    const slotLabel = slotData.slot === 'manual' ? 'MANUAL SAVE' : 'AUTO SAVE';
    const badges = slotData.badgeCount ?? slotData.badges?.size ?? slotData.badges?.length ?? 0;
    const caught = slotData.caughtCount ?? slotData.joedexCaught?.size ?? slotData.joedexCaught?.length ?? 0;
    const money = slotData.money ?? 0;
    const playerName = escapeHtml((slotData.playerName || 'JOE').toUpperCase());
    const when = this._formatSavedTime(slotData.savedAt);
    const otherBadges = otherSlotData
      ? otherSlotData.badgeCount ?? otherSlotData.badges?.size ?? otherSlotData.badges?.length ?? 0
      : 0;
    const otherLabel = otherSlotData?.slot === 'manual' ? 'MANUAL' : 'AUTO';
    return `
      <div class="pkred-box pkred-save-box" id="pkred-save-box" aria-label="Save Summary">
        <div class="pkred-save-row" style="border-bottom:2px solid #181818;padding-bottom:4px;margin-bottom:4px;">
          <span class="pkred-save-key">SLOT</span>
          <span class="pkred-save-val" style="color:${slotData.slot === 'manual' ? '#b91c1c' : '#1d4ed8'};">${slotLabel}</span>
        </div>
        <div class="pkred-save-row">
          <span class="pkred-save-key">PLAYER</span>
          <span class="pkred-save-val">${playerName}</span>
        </div>
        <div class="pkred-save-row">
          <span class="pkred-save-key">BADGES</span>
          <span class="pkred-save-val">${badges}/${BADGE_LIST.length || 8}</span>
        </div>
        <div class="pkred-save-row">
          <span class="pkred-save-key">JOEDEX</span>
          <span class="pkred-save-val">${caught}/${SPECIES_LIST.length}</span>
        </div>
        <div class="pkred-save-row">
          <span class="pkred-save-key">MONEY</span>
          <span class="pkred-save-val">₽${money.toLocaleString()}</span>
        </div>
        ${
          when
            ? `<div class="pkred-save-row"><span class="pkred-save-key">SAVED</span><span class="pkred-save-val">${escapeHtml(when)}</span></div>`
            : ''
        }
        ${
          otherSlotData
            ? `<div class="pkred-save-row" style="border-top:1px dashed #64748b;padding-top:4px;margin-top:4px;opacity:0.82;"><span class="pkred-save-key">${otherLabel}</span><span class="pkred-save-val">${otherBadges}/${BADGE_LIST.length || 8} BADGES</span></div>`
            : ''
        }
      </div>
    `;
  }

  _updateSavePreviewForFocus() {
    if (!this._resolvedSlots?.primarySlot) return;
    const focusedItem = this._menuItems[this.menuIdx];
    const previewSlot = focusedItem?.slot || this._resolvedSlots.primarySlot;
    const activeData = previewSlot === 'manual' ? this._resolvedSlots.manual : this._resolvedSlots.auto;
    const otherData = previewSlot === 'manual' ? this._resolvedSlots.auto : this._resolvedSlots.manual;
    const box = this.el.querySelector('#pkred-save-box');
    if (box && activeData) {
      box.outerHTML = this._buildSaveCardHtml(activeData, otherData);
    }
  }

  _moveMenuCursor(delta) {
    if (!this._menuItems.length) return;
    this.menuIdx = (this.menuIdx + delta + this._menuItems.length) % this._menuItems.length;
    audio.playSelect?.();
    this._syncMenuCursor();
  }

  _syncMenuCursor() {
    this.el.querySelectorAll('.opening-menu-btn').forEach((btn, idx) => {
      const active = idx === this.menuIdx;
      btn.classList.toggle('is-focused', active);
      const cursorEl = btn.querySelector('.opening-cursor');
      if (cursorEl) cursorEl.textContent = active ? '▶' : ' ';
    });
    this._updateSavePreviewForFocus();
  }

  _activateMenuItem(id) {
    audio.unlock?.();
    audio.playSelect?.();
    const item = this._menuItems.find((m) => m.id === id);
    if (id === 'continue' || id === 'continue_alt') {
      this.handlers.onContinue?.(item?.slot || this._resolvedSlots?.primarySlot || 'auto');
    } else if (id === 'newgame') {
      this.handlers.onNewGame?.();
    } else if (id === 'options') {
      this.handlers.onOptions?.();
    } else if (id === 'replay') {
      this._setPhase('stinger');
      this.handlers.onReplayIntro?.();
    }
  }

  _render() {
    if (!this.isOpen) return;

    if (this.phase === 'stinger') {
      const twinkles = [
        { left: '14%', delay: '1.44s', dx: '-22px', fill: '#181818', accent: '#facc15' },
        { left: '30%', delay: '1.68s', dx: '-12px', fill: '#cc2929', accent: '#facc15' },
        { left: '46%', delay: '1.52s', dx: '0px', fill: '#181818', accent: '#ffffff' },
        { left: '62%', delay: '1.84s', dx: '12px', fill: '#181818', accent: '#facc15' },
        { left: '78%', delay: '1.72s', dx: '22px', fill: '#cc2929', accent: '#facc15' },
        { left: '90%', delay: '2.04s', dx: '28px', fill: '#181818', accent: '#eab308' },
      ];
      const twinkleHtml = twinkles
        .map(
          (tw) =>
            `<div class="pkred-twinkle" style="left:${tw.left};--delay:${tw.delay};--dx:${tw.dx};">${buildPixelStarSvg(tw.fill, tw.accent)}</div>`
        )
        .join('');

      this.el.innerHTML = `
        <div class="pkred-stinger-stage">
          <div class="pkred-shooting-star">${buildShootingStarSvg()}</div>
          <div class="pkred-star-burst">${twinkleHtml}</div>
          <div class="pkred-stinger-brand">
            ${buildGameBoyBadgeSvg()}
            <div class="pkred-gamejoe-title">GAME JOE</div>
            <div class="pkred-gamejoe-sub">THE COPOLLA VERSE</div>
          </div>
          <div class="pkred-stinger-skip">CLICK OR PRESS SPACE / ENTER / F</div>
          <div class="pkred-flash-veil" id="pkred-stinger-flash"></div>
        </div>
      `;
      return;
    }

    if (this.phase === 'clash') {
      this.el.innerHTML = `
        <div class="pkred-clash-shell">
          <div class="pkred-letterbox-bar"></div>
          <div class="pkred-clash-band">
            <div class="pkred-speed-lines" id="pkred-clash-speedlines"></div>
          </div>
          <div class="pkred-letterbox-bar">
            <span class="pkred-clash-skip">SPACE / CLICK TO SKIP</span>
          </div>
          <div class="pkred-flash-veil" id="pkred-clash-flash" style="opacity:1;"></div>
        </div>
      `;
      return;
    }

    if (this.phase === 'title') {
      const showFlash = this._titleFadeInTimer > 0;
      this.el.innerHTML = `
        <div class="pkred-title-header">
          <div class="pkred-logo-row" id="pkred-title-logo-row" style="transform:translateY(-128px);">
            <h1 class="pkred-logo-word">COPOLLAMON</h1>
            <sup class="pkred-logo-tm">TM</sup>
          </div>
          <div class="pkred-version-stack" id="pkred-title-version-stack" style="transform:translateX(120vw);">
            <div class="pkred-version-banner"><span>All-Joe</span> Version</div>
          </div>
        </div>
        <div class="pkred-title-footer">
          <button type="button" class="pkred-press-start" id="btn-press-start" style="visibility:hidden;">PRESS START</button>
          <div class="pkred-copyright">'96.'98  GAME JOE inc.</div>
        </div>
        <div class="pkred-flash-veil" id="pkred-title-flash" style="display:${showFlash ? 'block' : 'none'};opacity:${showFlash ? 1 : 0};"></div>
      `;
      this.el.querySelector('#btn-press-start')?.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        audio.unlock?.();
        this._triggerTitleStart();
      });
      return;
    }

    // 'menu' (Pokémon Red main_menu.asm)
    const slots = this._resolveSaveSlots();
    this._resolvedSlots = slots;
    this._menuItems = [];
    if (slots.primarySlot) this._menuItems.push({ id: 'continue', slot: slots.primarySlot });
    if (slots.secondarySlot) this._menuItems.push({ id: 'continue_alt', slot: slots.secondarySlot });
    this._menuItems.push({ id: 'newgame' }, { id: 'options' }, { id: 'replay' });
    if (this.menuIdx >= this._menuItems.length) this.menuIdx = 0;

    const menuEntries = [];
    if (slots.primarySlot) {
      const primaryLabel = slots.secondarySlot
        ? slots.primarySlot === 'manual'
          ? 'CONTINUE (MANUAL)'
          : 'CONTINUE (AUTO)'
        : 'CONTINUE';
      menuEntries.push({ id: 'continue', elId: 'btn-menu-continue', label: primaryLabel });
    }
    if (slots.secondarySlot) {
      const altLabel = slots.secondarySlot === 'manual' ? 'LOAD MANUAL SAVE' : 'LOAD AUTO SAVE';
      menuEntries.push({ id: 'continue_alt', elId: 'btn-menu-continue-alt', label: altLabel });
    }
    menuEntries.push(
      { id: 'newgame', elId: 'btn-menu-newgame', label: 'NEW GAME' },
      { id: 'options', elId: 'btn-menu-options', label: 'OPTION' },
      { id: 'replay', elId: 'btn-menu-replay', label: 'REPLAY INTRO' }
    );

    const menuHtml = menuEntries
      .map((entry, idx) => {
        const isFocused = idx === this.menuIdx;
        return `
          <button type="button" class="opening-menu-btn ${isFocused ? 'is-focused' : ''}" id="${entry.elId}" data-menu-id="${entry.id}" data-menu-idx="${idx}">
            <span class="opening-cursor">${isFocused ? '▶' : ' '}</span>
            <span>${entry.label}</span>
          </button>
        `;
      })
      .join('');

    const focusedSlot = this._menuItems[this.menuIdx]?.slot || slots.primarySlot;
    const previewData = focusedSlot === 'manual' ? slots.manual : slots.auto;
    const otherData = focusedSlot === 'manual' ? slots.auto : slots.manual;
    const saveCardHtml = this._buildSaveCardHtml(previewData, otherData);

    this.el.innerHTML = `
      <div class="pkred-menu-layout">
        <div class="pkred-box pkred-menu-box" role="menu" aria-label="Main Menu">
          ${menuHtml}
        </div>
        ${saveCardHtml}
        <div class="pkred-menu-hint">UP/DOWN &middot; ENTER/SPACE</div>
      </div>
    `;

    this.el.querySelectorAll('.opening-menu-btn').forEach((btn) => {
      const idx = Number(btn.dataset.menuIdx);
      const id = btn.dataset.menuId;
      btn.addEventListener('mouseenter', () => {
        if (Number.isFinite(idx) && idx !== this.menuIdx) {
          this.menuIdx = idx;
          this._syncMenuCursor();
        }
      });
      btn.addEventListener('click', (e) => {
        e.stopImmediatePropagation();
        this._activateMenuItem(id);
      });
    });
  }

  _updateTitle(dt) {
    const f = this.phaseTime * GB_FPS;

    if (this._titleFadeInTimer > 0) {
      this._titleFadeInTimer = Math.max(0, this._titleFadeInTimer - dt);
      const titleFlash = this.el.querySelector('#pkred-title-flash');
      if (titleFlash) {
        const op = this._titleFadeInTimer / 0.2;
        titleFlash.style.opacity = String(op);
        if (this._titleFadeInTimer <= 0) {
          titleFlash.style.display = 'none';
        }
      }
    }

    if (this._titleExitPending) {
      this._titleExitTimer -= dt;
      if (this._titleExitTimer <= 0) {
        this._setPhase('menu');
        return;
      }
    }

    // title.asm logo drop & bounce (32f = -4x16, +3x4, -3x4, +2x2, -2x2, +1x2, -1x2)
    const logoRow = this.el.querySelector('#pkred-title-logo-row');
    if (logoRow) {
      let yPx = 0;
      if (f < 16) {
        yPx = THREE.MathUtils.lerp(-128, 0, f / 16);
      } else if (f < 20) {
        yPx = THREE.MathUtils.lerp(0, -18, (f - 16) / 4);
      } else if (f < 24) {
        if (!this._titleCrashFired) {
          this._titleCrashFired = true;
          audio.playIntroCrash?.();
        }
        yPx = THREE.MathUtils.lerp(-18, 0, (f - 20) / 4);
      } else if (f < 26) {
        yPx = THREE.MathUtils.lerp(0, -8, (f - 24) / 2);
      } else if (f < 28) {
        yPx = THREE.MathUtils.lerp(-8, 0, (f - 26) / 2);
      } else if (f < 30) {
        yPx = THREE.MathUtils.lerp(0, -3, (f - 28) / 2);
      } else if (f < 32) {
        yPx = THREE.MathUtils.lerp(-3, 0, (f - 30) / 2);
      } else {
        if (!this._titleCrashFired) {
          this._titleCrashFired = true;
          audio.playIntroCrash?.();
        }
        yPx = 0;
      }
      logoRow.style.transform = `translateY(${yPx.toFixed(1)}px)`;
    }

    // After 32f logo bounce + 36f hold = 68f: Red Version scrolls in from right over 28f (SFX_INTRO_WHOOSH)
    const versionStack = this.el.querySelector('#pkred-title-version-stack');
    if (versionStack) {
      if (f < 68) {
        versionStack.style.transform = 'translateX(120vw)';
      } else if (f < 96) {
        if (!this._titleWhooshFired) {
          this._titleWhooshFired = true;
          audio.playIntroWhoosh?.();
        }
        const wu = Math.min(1, (f - 68) / 28);
        const ease = 1 - Math.pow(1 - wu, 3);
        versionStack.style.transform = `translateX(${((1 - ease) * 120).toFixed(2)}vw)`;
      } else {
        if (!this._titleWhooshFired) {
          this._titleWhooshFired = true;
        }
        versionStack.style.transform = 'translateX(0px)';
      }
    }

    // At 96f (~1.61s): reveal PRESS START & begin MUSIC_TITLE_SCREEN
    if (f >= 96) {
      if (!this._titleMusicStarted) {
        this._titleMusicStarted = true;
        audio.playMusic?.('title');
      }
      const startBtn = this.el.querySelector('#btn-press-start');
      if (startBtn && startBtn.style.visibility !== 'visible') {
        startBtn.style.visibility = 'visible';
      }
    }

    if (this.trainer) {
      this.trainer.update(dt);
      this.trainer.root.position.set(1.05, STAGE_Y, 0.2);
      this.trainer.root.rotation.y = -0.28;
    }

    const activeModel = this.showcaseModels[this.showcaseIdx];
    if (activeModel?.inst) {
      activeModel.inst.update(dt);
      activeModel.inst.root.rotation.y = 0.35;
    }

    if (this.showcaseModels.length > 0) {
      if (this.showcaseSlidePhase === 'hold') {
        this.showcaseTimer += dt;
        if (activeModel?.inst) {
          activeModel.inst.root.position.set(-1.05, STAGE_Y, 0.2);
        }
        if (this.showcaseTimer >= SHOWCASE_HOLD_DURATION) {
          this.showcaseSlidePhase = 'slideOut';
          this.showcaseSlideTime = 0;
        }
      } else if (this.showcaseSlidePhase === 'slideOut') {
        this.showcaseSlideTime += dt;
        const u = Math.min(1, this.showcaseSlideTime / SLIDE_OUT_DURATION);
        const ease = u * u;
        if (activeModel?.inst) {
          activeModel.inst.root.position.set(THREE.MathUtils.lerp(-1.05, -5.5, ease), STAGE_Y, 0.2);
        }
        if (u >= 1) {
          if (activeModel?.inst) activeModel.inst.root.visible = false;
          // Mirror TitleScreenPickNewMon (title.asm lines 275-289): randomly pick another loaded mon
          const candidates = [];
          for (let i = 0; i < this.showcaseModels.length; i++) {
            if (this.showcaseModels[i]?.inst && i !== this.showcaseIdx) {
              candidates.push(i);
            }
          }
          if (candidates.length > 0) {
            this.showcaseIdx = candidates[Math.floor(Math.random() * candidates.length)];
          } else if (!this.showcaseModels[this.showcaseIdx]?.inst) {
            const fallbackIdx = this.showcaseModels.findIndex((m) => Boolean(m?.inst));
            this.showcaseIdx = fallbackIdx >= 0 ? fallbackIdx : 0;
          }
          const next = this.showcaseModels[this.showcaseIdx];
          if (next?.inst) {
            next.inst.root.visible = true;
            next.inst.root.position.set(4.5, STAGE_Y, 0.2);
            next.inst.root.rotation.y = 0.35;
            next.inst.play('Idle');
          }
          this.showcaseSlidePhase = 'slideIn';
          this.showcaseSlideTime = 0;
        }
      } else if (this.showcaseSlidePhase === 'slideIn') {
        this.showcaseSlideTime += dt;
        const u = Math.min(1, this.showcaseSlideTime / SLIDE_IN_DURATION);
        const ease = 1 - Math.pow(1 - u, 3);
        const current = this.showcaseModels[this.showcaseIdx];
        if (current?.inst) {
          current.inst.root.position.set(THREE.MathUtils.lerp(4.5, -1.05, ease), STAGE_Y, 0.2);
        }
        if (u >= 1) {
          this.showcaseSlidePhase = 'hold';
          this.showcaseTimer = 0;
        }
      }
    }

    this._applyCamera();
  }

  update(dt, _elapsed) {
    if (!this.isOpen) return;
    this.phaseTime += dt;

    if (this.phase === 'stinger') {
      if (!this._stingerChimeFired && this.phaseTime >= gbFrames(20)) {
        this._stingerChimeFired = true;
        audio.playIntroChime?.();
      }
      const flashEl = this.el.querySelector('#pkred-stinger-flash');
      if (flashEl) {
        if (this.phaseTime >= STINGER_DURATION - 0.16) {
          const fu = Math.min(1, (this.phaseTime - (STINGER_DURATION - 0.16)) / 0.16);
          flashEl.style.opacity = String(fu);
        } else {
          flashEl.style.opacity = '0';
        }
      }

      if (this.phaseTime >= STINGER_DURATION) {
        this._setPhase('clash');
      }
      return;
    }

    if (this.phase === 'clash') {
      this._updateClash(dt, _elapsed);
      return;
    }

    if (this.phase === 'title') {
      this._updateTitle(dt);
      return;
    }

    // 'menu': all 3D models hidden on crisp #f8f8f0 screen
    this._applyCamera();
  }
}

installMethods(OpeningIntro, [
  clashMethods,
]);
