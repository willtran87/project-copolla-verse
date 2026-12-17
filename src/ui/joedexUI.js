import * as THREE from 'three';
import { SPECIES, SPECIES_LIST, getDisplayName } from '../data/creatures.js';
import { TYPE_COLORS, STATUS_INFO } from '../data/types.js';
import { BADGES, BADGE_LIST } from '../data/trainers.js';
import { instantiateModel } from '../engine/assetLoader.js';
import { audio } from '../engine/audio.js';

export class JoedexUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;

    this.el = document.createElement('div');
    this.el.className = 'joedex-modal hidden';
    this.rootEl.appendChild(this.el);

    this.selectedSpeciesId = SPECIES_LIST[0].id;
    this.activeTab = 'joedex'; // 'joedex' | 'party' | 'trainer'
    this.isOpen = false;
    this.state = null;

    // Dedicated persistent mini 3D turntable canvas & renderer (created lazily once)
    this.viewerCanvas = document.createElement('canvas');
    this.viewerCanvas.id = 'joedex-canvas';
    this.viewerCanvas.width = 320;
    this.viewerCanvas.height = 290;
    this.viewerRenderer = null;
    this._previewLoadToken = 0;

    this.viewerScene = new THREE.Scene();
    this.viewerScene.background = new THREE.Color(0x16213e);
    this.viewerCam = new THREE.PerspectiveCamera(36, 320 / 290, 0.1, 30);
    this.viewerCam.position.set(0, 1.05, 2.8);
    this.viewerCam.lookAt(0, 0.62, 0);

    const fillHemi = new THREE.HemisphereLight(0xdbeafe, 0x26324d, 1.15);
    const keyLight = new THREE.DirectionalLight(0xfff3d8, 1.85);
    keyLight.position.set(2.6, 3.8, 3.4);
    const fillLight = new THREE.DirectionalLight(0xc7dfff, 0.55);
    fillLight.position.set(-2.8, 1.8, 2.2);
    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 1.35);
    rimLight.position.set(-1.6, 2.8, -3.4);
    this.viewerScene.add(fillHemi, keyLight, fillLight, rimLight);

    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 0.12, 24),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, flatShading: true })
    );
    ped.position.y = -0.06;
    this.viewerScene.add(ped);

    this.previewModel = null;
    this.previewYaw = 0.25;
    this.activePreviewAnim = 'Idle';
    this._previewAnimToken = 0;
    this._animFinishCleanup = null;
    this.dragging = false;
    this.lastX = 0;

    this.viewerCanvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
    });
    this._onPointerMove = (e) => {
      if (!this.dragging || !this.isOpen) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.previewYaw += dx * 0.014;
    };
    this._onPointerUp = () => {
      this.dragging = false;
    };
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
  }

  _ensureRenderer() {
    if (!this.viewerRenderer) {
      this.viewerRenderer = new THREE.WebGLRenderer({ canvas: this.viewerCanvas, antialias: true });
      this.viewerRenderer.outputColorSpace = THREE.SRGBColorSpace;
      this.viewerRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.viewerRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.viewerRenderer.setSize(320, 290, false);
    }
    return this.viewerRenderer;
  }

  open(state, tab = null) {
    this.isOpen = true;
    this.state = state;
    if (tab) this.activeTab = tab;
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.dragging = false;
    this._animFinishCleanup?.();
    this._animFinishCleanup = null;
    this.el.classList.add('hidden');
    this.handlers.onClose?.();
  }

  _syncAnimButtons() {
    this.el.querySelectorAll('[data-dex-anim]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.dexAnim === this.activePreviewAnim);
    });
  }

  _playPreviewAnim(animName) {
    const anim = ['Idle', 'Walk', 'Attack', 'Hit'].includes(animName) ? animName : 'Idle';
    this.activePreviewAnim = anim;
    this._syncAnimButtons();
    this._animFinishCleanup?.();
    this._animFinishCleanup = null;

    const model = this.previewModel;
    if (!model) return;

    const token = ++this._previewAnimToken;
    const isOneShot = anim === 'Attack' || anim === 'Hit';
    const action = model.play(anim, {
      loop: isOneShot ? THREE.LoopOnce : THREE.LoopRepeat,
      clampWhenFinished: false,
    });

    if (anim === 'Attack') {
      model.triggerJuice?.('attack');
    } else if (anim === 'Hit') {
      model.triggerJuice?.('hit');
    } else {
      model.triggerJuice?.(null);
    }

    if (isOneShot) {
      if (model.mixer && action) {
        const onFinished = (e) => {
          if (e.action !== action) return;
          cleanup();
          if (token !== this._previewAnimToken || !this.isOpen || this.previewModel !== model) return;
          this.activePreviewAnim = 'Idle';
          model.play('Idle', { loop: THREE.LoopRepeat });
          this._syncAnimButtons();
        };
        const cleanup = () => {
          model.mixer?.removeEventListener('finished', onFinished);
          if (this._animFinishCleanup === cleanup) this._animFinishCleanup = null;
        };
        this._animFinishCleanup = cleanup;
        model.mixer.addEventListener('finished', onFinished);
      } else {
        const tid = setTimeout(() => {
          if (this._animFinishCleanup === cleanup) this._animFinishCleanup = null;
          if (token !== this._previewAnimToken || !this.isOpen || this.previewModel !== model) return;
          this.activePreviewAnim = 'Idle';
          model.play('Idle', { loop: THREE.LoopRepeat });
          this._syncAnimButtons();
        }, 420);
        const cleanup = () => {
          clearTimeout(tid);
          if (this._animFinishCleanup === cleanup) this._animFinishCleanup = null;
        };
        this._animFinishCleanup = cleanup;
      }
    }
  }

  async _loadPreview(speciesId) {
    const loadToken = ++this._previewLoadToken;
    this._animFinishCleanup?.();
    this._animFinishCleanup = null;
    if (this.previewModel) {
      this.viewerScene.remove(this.previewModel.root);
      this.previewModel.dispose?.();
      this.previewModel = null;
    }
    const sp = SPECIES[speciesId];
    if (!sp) return;
    const isCaught = this.state?.joedexCaught?.has(speciesId);
    const inst = await instantiateModel(sp.modelUrl, {
      targetHeight: 1.22,
      castShadow: false,
      receiveShadow: false,
    });
    if (loadToken !== this._previewLoadToken || !this.isOpen) {
      inst.dispose?.();
      return;
    }
    if (!isCaught) {
      inst.model.traverse((obj) => {
        if (obj.isMesh) {
          const silMat = new THREE.MeshBasicMaterial({ color: 0x090f1e });
          silMat._clonedInstance = true;
          obj.material = silMat;
        }
      });
    }
    inst.root.position.set(0, 0, 0);
    this.viewerScene.add(inst.root);
    this.previewModel = inst;
    this.activePreviewAnim = 'Idle';
    inst.play('Idle', { loop: THREE.LoopRepeat });
    this._syncAnimButtons();
  }

  _renderTypePills(entity) {
    const sp = entity?.speciesId ? SPECIES[entity.speciesId] : entity;
    const primary = sp?.type || entity?.type || entity?.types?.[0] || 'Normal';
    const secondary =
      sp?.type2 ??
      entity?.type2 ??
      (Array.isArray(sp?.types) ? sp.types[1] : null) ??
      (Array.isArray(entity?.types) ? entity.types[1] : null);
    const types = [primary, secondary].filter((t, i, arr) => Boolean(t) && arr.indexOf(t) === i);
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${t}</span>`;
      })
      .join('');
  }

  _hasBadge(badges, id) {
    if (badges instanceof Set) return badges.has(id);
    if (Array.isArray(badges)) return badges.includes(id);
    return false;
  }

  _badgeCount(badges) {
    if (badges instanceof Set) return badges.size;
    if (Array.isArray(badges)) return badges.length;
    return 0;
  }

  _renderBadges(earnedBadges) {
    const badgeList =
      Array.isArray(BADGE_LIST) && BADGE_LIST.length
        ? BADGE_LIST
        : Object.values(BADGES || {});
    if (badgeList.length === 0) return '<div class="muted">No badges configured.</div>';
    return badgeList
      .map((b) => {
        const earned = this._hasBadge(earnedBadges, b.id);
        return `
          <div class="trainer-badge-card ${earned ? 'earned' : 'locked'}" style="${earned && b.color ? `border-color:${b.color}` : ''}">
            <div class="badge-emblem" style="${earned && b.color ? `background:${b.color}22;color:${b.color}` : ''}">${earned ? '🏅' : '🔒'}</div>
            <div>
              <div><strong>${b.name}</strong></div>
              <div class="muted">${earned ? b.desc || 'Earned!' : `Defeat ${b.leader || 'Gym Leader'}`}</div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  render() {
    if (!this.isOpen || !this.state) return;
    const {
      party = [],
      pcBox = [],
      joedexCaught = new Set(),
      joedexSeen = new Set(),
      badges = new Set(),
      defeatedTrainers = new Set(),
      money = 0,
      playerName = 'Joe',
      rivalName = 'Vance',
      trainerId = 10420,
      hallOfFame = false,
      playTimeSec = 0,
    } = this.state;

    const effectiveSeen = new Set([...joedexSeen, ...joedexCaught]);
    const sp = SPECIES[this.selectedSpeciesId] || SPECIES_LIST[0];
    const isCaught = joedexCaught.has(sp.id);
    const isSeen = effectiveSeen.has(sp.id);

    const listHtml = SPECIES_LIST.map((item) => {
      const caught = joedexCaught.has(item.id);
      const seen = effectiveSeen.has(item.id);
      const displayName = caught ? item.name : seen ? `${item.name} (Seen)` : '??? (Unseen)';
      return `
        <button class="dex-entry ${item.id === sp.id ? 'selected' : ''} ${caught ? '' : 'locked'}" data-species="${item.id}">
          <span class="dex-num">#${item.number}</span>
          <span class="dex-name">${caught ? '🔴 ' : seen ? '👁️ ' : ''}${displayName}</span>
          <div class="dex-entry-types">${this._renderTypePills(item)}</div>
        </button>
      `;
    }).join('');

    const partyHtml = party
      .map((c, idx) => {
        const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
        const xpPct = c.nextXp ? Math.min(100, Math.round((c.xp / c.nextXp) * 100)) : 0;
        const si = c.status ? STATUS_INFO?.[c.status] : null;
        const displayName = getDisplayName(c);
        const hasNick = Boolean(c.nickname && c.nickname.trim() && c.nickname.trim() !== c.name);
        const movesHtml = (c.moves || [])
          .map((m) => {
            const mc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
            const ppCur = m.pp ?? m.maxPp ?? 15;
            const ppMax = m.maxPp ?? 15;
            return `
              <div class="party-move-chip">
                <span class="type-pill" style="background:${mc.bg};color:${mc.text}">${m.type}</span>
                <strong>${m.name}</strong>
                <span class="muted">${m.power ? `PWR ${m.power}` : 'Status'} • PP ${ppCur}/${ppMax}</span>
              </div>
            `;
          })
          .join('');

        return `
          <div class="party-manage-card">
            <div class="party-manage-head">
              <div>
                <strong>${displayName}</strong>${hasNick ? ` <span class="muted">(${c.name})</span>` : ''}
                ${this._renderTypePills(c)}
                ${si ? `<span class="status-pill" style="background:${si.color}">${si.shortCode}</span>` : ''}
              </div>
              <span class="lvl">Lv.${c.level}</span>
            </div>
            <div class="hp-track"><div class="hp-fill" style="width:${pct}%"></div></div>
            <div class="party-manage-row">
              <span>HP ${c.hp}/${c.maxHp} • ATK ${c.atk} • DEF ${c.def} • SPD ${c.spd}</span>
              <div class="party-manage-actions">
                <button class="action-btn secondary" data-summary="${idx}">📋 Summary</button>
                ${
                  idx === 0
                    ? `<span class="lead-badge">👑 Lead</span>`
                    : `<button class="action-btn secondary" data-lead="${idx}">Set Lead</button>`
                }
              </div>
            </div>
            <div class="xp-mini-row">
              <span class="muted">XP ${c.xp}/${c.nextXp}</span>
              <div class="xp-mini-track"><div class="xp-mini-fill" style="width:${xpPct}%"></div></div>
            </div>
            <div class="party-moves-list">${movesHtml}</div>
          </div>
        `;
      })
      .join('');

    const evoEntries = Array.isArray(sp.evolutions) && sp.evolutions.length
      ? sp.evolutions
      : sp.evolvesTo
        ? [{ method: 'level', level: sp.evolvesTo.level, speciesId: sp.evolvesTo.speciesId }]
        : [];
    const STONE_LABELS = {
      fire_stone: 'Fire Stone',
      water_stone: 'Water Stone',
      thunder_stone: 'Thunder Stone',
      leaf_stone: 'Leaf Stone',
      moon_stone: 'Moon Stone',
      joe_link_cable: 'Joe-Link Cable',
    };
    const evoNote = evoEntries.length
      ? evoEntries
          .map((e) => {
            const targetName = SPECIES[e.speciesId]?.name || e.speciesId;
            if (e.method === 'stone') {
              return `Evolves into <strong>${targetName}</strong> via ${STONE_LABELS[e.stone] || e.stone}`;
            }
            if (e.method === 'trade') {
              return `Evolves into <strong>${targetName}</strong> via Joe-Link Cable`;
            }
            return `Evolves into <strong>${targetName}</strong> at Lv.${e.level}`;
          })
          .join(' • ')
      : 'Final evolutionary form';

    const mins = Math.floor(playTimeSec / 60);
    const secs = Math.floor(playTimeSec % 60);
    const formattedId = String(trainerId ?? 0).padStart(5, '0');
    const isChamp = Boolean(hallOfFame);

    const trainerCardHtml = `
      <div class="trainer-card-panel">
        <div class="trainer-card-hero">
          <div class="trainer-avatar"><img src="${(import.meta.env && import.meta.env.BASE_URL) || './'}models/joe_face_portrait.png" alt="Trainer Joe" /></div>
          <div>
            <h3>${playerName}</h3>
            <div class="muted">ID No. <strong>#${formattedId}</strong> • Rival: <strong>${rivalName}</strong></div>
            ${
              isChamp
                ? `<div class="hof-banner">🏆 KANTO CHAMPION — HALL OF FAME</div>`
                : `<div class="muted">Earn all 8 Kanto Gym Badges to challenge the Indigo League!</div>`
            }
          </div>
          <div class="trainer-stats-pills">
            <div class="counter-pill">₽ <strong>${money.toLocaleString()}</strong></div>
            <div class="counter-pill">👁️ Seen <strong>${effectiveSeen.size}/${SPECIES_LIST.length}</strong></div>
            <div class="counter-pill">🔴 Caught <strong>${joedexCaught.size}/${SPECIES_LIST.length}</strong></div>
            <div class="counter-pill">📦 PC Box <strong>${pcBox.length}</strong></div>
            <div class="counter-pill">⚔️ Trainers <strong>${defeatedTrainers.size}</strong></div>
          </div>
        </div>
        <h4>Gym Badges (${this._badgeCount(badges)}/${BADGE_LIST.length || Object.keys(BADGES || {}).length || 8})</h4>
        <div class="badges-grid" style="grid-template-columns:repeat(auto-fill,minmax(200px,1fr))">${this._renderBadges(badges)}</div>
        <div class="trainer-card-footer muted">
          <span>⏱️ Play Time: <strong>${mins}m ${String(secs).padStart(2, '0')}s</strong></span>
          <span>🏆 Hall of Fame: <strong>${isChamp ? 'Inducted' : 'Not Yet'}</strong></span>
        </div>
      </div>
    `;

    let bodyHtml = '';
    if (this.activeTab === 'party') {
      bodyHtml = `<div class="party-manage-grid">${partyHtml}</div>`;
    } else if (this.activeTab === 'trainer') {
      bodyHtml = trainerCardHtml;
    } else {
      bodyHtml = `
        <div class="joedex-body">
          <div class="dex-list">${listHtml}</div>
          <div class="dex-detail">
            <div class="dex-viewer-wrap">
              <div class="dex-canvas-mount" id="dex-canvas-mount"></div>
              <div class="viewer-hint">${isCaught ? 'Drag to spin & inspect Joe’s face' : isSeen ? 'Seen in battle — catch this species to reveal its 3D colors!' : 'Catch this species to reveal its 3D model!'}</div>
              <div class="dex-anim-bar" style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;justify-content:center;">
                ${['Idle', 'Walk', 'Attack', 'Hit']
                  .map(
                    (anim) =>
                      `<button type="button" class="hud-btn ${this.activePreviewAnim === anim ? 'active' : ''}" data-dex-anim="${anim}" style="padding:4px 9px;font-size:8.5px;line-height:1.2;">${anim}</button>`
                  )
                  .join('')}
              </div>
            </div>
            <div class="dex-info">
              <div class="starter-title-row">
                <div>
                  <h3>#${sp.number} ${isCaught || isSeen ? sp.name : 'Unknown Copollamon'}</h3>
                  <div class="dex-species-title muted">${isCaught || isSeen ? (sp.speciesTitle || 'Copollamon') : 'Unidentified Species'}</div>
                </div>
                <div class="dex-detail-actions">
                  <button class="hud-btn cry-btn" id="btn-play-cry" title="Play creature cry">🔊 Play Cry</button>
                  <div class="type-row">${this._renderTypePills(sp)}</div>
                </div>
              </div>
              <div class="dex-meta-pills">
                <span><strong>Height:</strong> ${isCaught || isSeen ? `${sp.heightM ?? sp.targetHeight ?? '—'} m` : '???'}</span>
                <span><strong>Weight:</strong> ${isCaught || isSeen ? `${sp.weightKg ?? '—'} kg` : '???'}</span>
              </div>
              <p>${isCaught ? sp.lore : `Explore ${sp.habitat} to encounter and catch this Copollamon!`}</p>
              <div class="dex-meta"><strong>Habitat:</strong> ${sp.habitat}</div>
              <div class="dex-meta"><strong>Evolution:</strong> ${isCaught ? evoNote : '???'}</div>
              <div class="starter-stats">
                <span>HP <b>${sp.baseStats.hp}</b></span>
                <span>ATK <b>${sp.baseStats.atk}</b></span>
                <span>DEF <b>${sp.baseStats.def}</b></span>
                <span>Sp.ATK <b>${sp.baseStats.spAtk ?? sp.baseStats.atk}</b></span>
                <span>Sp.DEF <b>${sp.baseStats.spDef ?? sp.baseStats.def}</b></span>
                <span>SPD <b>${sp.baseStats.spd}</b></span>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    this.el.innerHTML = `
      <div class="joedex-card">
        <div class="joedex-header">
          <div>
            <h2>📖 Copolla Joedex, Party &amp; Trainer Card</h2>
            <span class="muted">Seen <strong>${effectiveSeen.size}/${SPECIES_LIST.length}</strong> • Caught <strong>${joedexCaught.size}/${SPECIES_LIST.length}</strong> Copollamons</span>
          </div>
          <div class="dex-tab-row">
            <button class="hud-btn ${this.activeTab === 'joedex' ? 'active' : ''}" id="tab-dex">Joedex (${joedexCaught.size}/${SPECIES_LIST.length})</button>
            <button class="hud-btn ${this.activeTab === 'party' ? 'active' : ''}" id="tab-party">Party (${party.length}/6)</button>
            <button class="hud-btn ${this.activeTab === 'trainer' ? 'active' : ''}" id="tab-trainer">Trainer Card</button>
            <button class="hud-btn close" id="btn-close-dex">✕ Close (Esc)</button>
          </div>
        </div>
        ${bodyHtml}
      </div>
    `;

    this.el.querySelector('#tab-dex')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'joedex';
      this.render();
    });
    this.el.querySelector('#tab-party')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'party';
      this.render();
    });
    this.el.querySelector('#tab-trainer')?.addEventListener('click', () => {
      audio.playSelect();
      this.activeTab = 'trainer';
      this.render();
    });
    this.el.querySelector('#btn-close-dex')?.addEventListener('click', () => this.close());
    this.el.querySelectorAll('.dex-entry').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.selectedSpeciesId = btn.dataset.species;
        this.activePreviewAnim = 'Idle';
        this.render();
      });
    });
    this.el.querySelectorAll('[data-dex-anim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this._playPreviewAnim(btn.dataset.dexAnim);
      });
    });
    this.el.querySelectorAll('[data-lead]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.handlers.onSetLead?.(Number(btn.dataset.lead));
        this.render();
      });
    });
    this.el.querySelectorAll('[data-summary]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        const creature = party[Number(btn.dataset.summary)];
        if (creature) this.handlers.onOpenSummary?.(creature);
      });
    });

    this.el.querySelector('#btn-play-cry')?.addEventListener('click', () => {
      audio.playCreatureCry?.(sp.id);
    });

    const mount = this.el.querySelector('#dex-canvas-mount');
    if (mount) {
      mount.appendChild(this.viewerCanvas);
      this._ensureRenderer();
      this._loadPreview(sp.id);
    }
  }

  update(dt) {
    if (!this.isOpen || this.activeTab !== 'joedex' || !this.viewerRenderer) return;
    if (this.previewModel) {
      if (!this.dragging) {
        this.previewYaw += dt * 0.55;
      }
      this.previewModel.root.rotation.y = this.previewYaw;
      this.previewModel.update(dt);
    }
    this.viewerRenderer.render(this.viewerScene, this.viewerCam);
  }
}
