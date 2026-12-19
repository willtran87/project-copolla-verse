import { SPECIES_LIST } from '../data/creatures.js';
import { POKERED_MUSIC_DATA } from '../data/pokeredMusicData.js';
import { TYPE_COLORS } from '../data/types.js';
import { audio } from '../engine/audio.js';
import './audioViewer.css';

const APP_ROOT_PATH = window.location.pathname.replace(
  /\/dev(?:\/(?:copollamon|models|npcs|items|props|badges|vfx|audio|atlas|interior|world))?(?:\/index\.html)?\/?$/i,
  ''
);

function appUrl(relPath) {
  const clean = String(relPath || '').replace(/^\/+/, '');
  return clean ? `${APP_ROOT_PATH}/${clean}` : `${APP_ROOT_PATH}/`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TRACK_LABELS = {
  intro: { title: 'Intro Battle Theme', category: 'Events', tempo: 98, loop: false, channels: 3 },
  title: { title: 'Title Screen Theme', category: 'Events', tempo: 144, loop: true, channels: 4 },
  pallet: { title: 'Pallet Town', category: 'Towns', desc: 'Peaceful home town theme' },
  route1: { title: 'Routes 1–2 / Underground Paths', category: 'Routes' },
  route2: { title: 'Routes 24–25 / Nugget Bridge', category: 'Routes' },
  route3: { title: 'Routes 3–10, 16–22', category: 'Routes' },
  route24: { title: 'Routes 11–15 / Silence Bridge', category: 'Routes' },
  city: { title: 'Pewter / Viridian / Saffron', category: 'Towns' },
  cerulean: { title: 'Cerulean / Fuchsia City', category: 'Towns' },
  vermilion: { title: 'Vermilion City', category: 'Towns' },
  celadon: { title: 'Celadon City', category: 'Towns' },
  lavender: { title: 'Lavender Town', category: 'Towns' },
  cinnabar: { title: 'Cinnabar Island', category: 'Towns' },
  lab: { title: "Prof. Joe's Lab", category: 'Interiors' },
  center: { title: 'Copollamon Joe-Center / Dept. Store', category: 'Interiors' },
  gym: { title: "Copolla Gym Hall / Lorelei's Room", category: 'Interiors' },
  gamecorner: { title: 'Celadon Game Corner', category: 'Interiors' },
  cave: { title: "Rocket Hideout / Power Plant / Cerulean Cave / Bruno", category: 'Dungeons' },
  forest: { title: "Viridian Forest / Diglettjoe's Cave / Seafoam", category: 'Dungeons' },
  dungeon3: { title: 'Mt. Moon / Rock Tunnel / Victory Road', category: 'Dungeons' },
  pokemonTower: { title: "Copollamon Tower / Agatha's Room", category: 'Dungeons' },
  silphCo: { title: 'Silph Co. HQ', category: 'Dungeons' },
  safariZone: { title: 'Safari Zone / Evolution', category: 'Events' },
  cinnabarMansion: { title: 'Copollamon Mansion', category: 'Dungeons' },
  indigo: { title: 'Indigo Plateau / Route 23 / League', category: 'Dungeons' },
  surfing: { title: 'HM03 Ocean Surfing', category: 'Routes' },
  bikeRiding: { title: 'Miracle Cycle Biking', category: 'Routes' },
  ssAnne: { title: 'S.S. Anne Cruise Ship', category: 'Interiors' },
  battle: { title: 'Wild & Legendary Battle', category: 'Battles' },
  trainerBattle: { title: 'Trainer Battle', category: 'Battles' },
  gymBattle: { title: 'Gym Leader / Elite Four Battle', category: 'Battles' },
  champion: { title: 'Final Champion Battle', category: 'Battles' },
  victory: { title: 'Wild Battle Victory', category: 'Events' },
  trainerVictory: { title: 'Trainer Battle Victory', category: 'Events' },
  gymVictory: { title: 'Gym Leader Victory', category: 'Events' },
  hallOfFame: { title: 'Hall of Fame Induction', category: 'Events' },
  credits: { title: 'Ending Credits', category: 'Events' },
  pkmnHealed: { title: 'Joe-Center Healing Jingle', category: 'Events' },
  meetProfOak: { title: 'Meet Prof. Joe', category: 'Events' },
  meetRival: { title: 'Meet Rival Evil Joe', category: 'Events' },
  meetMaleTrainer: { title: 'Trainer Eyes Meet (Scout)', category: 'Events' },
  meetFemaleTrainer: { title: 'Trainer Eyes Meet (Lass)', category: 'Events' },
  meetEvilTrainer: { title: 'Trainer Eyes Meet (Rocket)', category: 'Events' },
  museumGuy: { title: 'Pewter Guide Escort', category: 'Events' },
  jigglypuff: { title: "Jigglypuffjoe's Song", category: 'Events' },
  unusedSong: { title: 'Unused Track (Gen 1)', category: 'Events' },
};

const ALL_TRACKS = [
  { id: 'intro', ...TRACK_LABELS.intro },
  { id: 'title', ...TRACK_LABELS.title },
  ...Object.entries(POKERED_MUSIC_DATA).map(([id, data]) => {
    const info = TRACK_LABELS[id] || {};
    return {
      id,
      title: info.title || id,
      category: info.category || 'Other',
      tempo: data?.tempo ?? 120,
      loop: !data?.noLoop,
      channels: data?.channels?.length ?? 3,
      hasDrums: Boolean(data?.drums),
    };
  }),
];

const SFX_GROUPS = [
  {
    title: 'Battle & Status',
    items: [
      { label: 'Normal Hit', fn: () => audio.playHit?.() },
      { label: 'Super Effective', fn: () => audio.playSuperEffective?.() },
      { label: 'Not Very Effective', fn: () => audio.playNotVeryEffective?.() },
      { label: 'Critical Hit', fn: () => audio.playCrit?.() },
      { label: 'Miss / Whiff', fn: () => audio.playMiss?.() },
      { label: 'Wild Encounter', fn: () => audio.playEncounter?.() },
      { label: 'Stat Up', fn: () => audio.playStatUp?.() },
      { label: 'Stat Down', fn: () => audio.playStatDown?.() },
      { label: 'Status Effect', fn: () => audio.playStatus?.('generic') },
      { label: 'Burn Status', fn: () => audio.playStatus?.('burn') },
      { label: 'Poison Status', fn: () => audio.playStatus?.('poison') },
      { label: 'Paralyze Status', fn: () => audio.playStatus?.('paralyze') },
      { label: 'Sleep Status', fn: () => audio.playStatus?.('sleep') },
      { label: 'Freeze Status', fn: () => audio.playStatus?.('freeze') },
      { label: 'Beam Travel', fn: () => audio.playMoveTravel?.('beam', 'Electric', 0.65) },
      { label: 'Earthquake Rumble', fn: () => audio.playMoveTravel?.('earth', 'Ground', 0.8) },
      { label: 'Explosion Boom', fn: () => audio.playMoveImpactAccent?.('explosion', 'Normal', { isExplode: true }) },
      { label: 'Poison Tick', fn: () => audio.playPoisonTick?.() },
      { label: 'Faint Drop', fn: () => audio.playFaint?.() },
      { label: 'Run / Escape', fn: () => audio.playRun?.() },
      { label: 'Switch Out', fn: () => audio.playSwitch?.() },
    ],
  },
  {
    title: 'Capture & Rewards',
    items: [
      { label: 'Throw Joeball', fn: () => audio.playThrow?.() },
      { label: 'Ball Poof / Absorb', fn: () => audio.playBallPoof?.() },
      { label: 'Ball Wobble', fn: () => audio.playWobble?.() },
      { label: 'Ball Click Lock', fn: () => audio.playBallClick?.() },
      { label: 'Catch Success!', fn: () => audio.playCatchSuccess?.() },
      { label: 'Break Out Fail', fn: () => audio.playCatchFail?.() },
      { label: 'EXP Tick', fn: () => audio.playExpTick?.() },
      { label: 'EXP Bar Fill', fn: () => audio.playExpFill?.(700) },
      { label: 'Level Up!', fn: () => audio.playLevelUp?.() },
      { label: 'Evolution Fanfare', fn: () => audio.playEvolve?.() },
      { label: 'Badge Earned!', fn: () => audio.playBadge?.() },
      { label: 'Hall of Fame', fn: () => audio.playHallOfFame?.() },
    ],
  },
  {
    title: 'Overworld & HMs',
    items: [
      { label: 'Trainer Alert (!)', fn: () => audio.playExclamation?.() },
      { label: 'Door Enter', fn: () => audio.playDoorEnter?.() },
      { label: 'Stairs', fn: () => audio.playStairs?.() },
      { label: 'Wall Bump', fn: () => audio.playBump?.() },
      { label: 'Ledge Hop', fn: () => audio.playLedgeHop?.() },
      { label: 'HM01 Cut', fn: () => audio.playCut?.() },
      { label: 'HM03 Water Splash', fn: () => audio.playSplash?.() },
      { label: 'HM04 Boulder Push', fn: () => audio.playPush?.() },
      { label: 'Teleport Warp', fn: () => audio.playWarp?.() },
      { label: 'Joe Flute', fn: () => audio.playFlute?.() },
      { label: 'Joe-Finder Ping', fn: () => audio.playItemfinderPing?.() },
      { label: 'Heal Recovery', fn: () => audio.playHeal?.() },
    ],
  },
  {
    title: 'UI, Intro & Game Corner',
    items: [
      { label: 'UI Select', fn: () => audio.playSelect?.() },
      { label: 'Dialog Blip', fn: () => audio.playDialog?.() },
      { label: 'Menu Open', fn: () => audio.playMenuOpen?.() },
      { label: 'PC Boot', fn: () => audio.playPcBoot?.() },
      { label: 'Save Chime', fn: () => audio.playSave?.() },
      { label: 'Shop Buy', fn: () => audio.playBuy?.() },
      { label: 'Slot Spin', fn: () => audio.playSlotSpin?.() },
      { label: 'Slot Jackpot!', fn: () => audio.playSlotWin?.() },
      { label: 'All-Joe Boot Ping', fn: () => audio.playBootChime?.() },
      { label: 'Blackout Fade', fn: () => audio.playBlackout?.() },
    ],
  },
];

const MUSIC_CATS = ['ALL', 'Towns', 'Routes', 'Dungeons', 'Interiors', 'Battles', 'Events'];

class AudioStudioApp {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.activeTab = 'music'; // 'music' | 'cries' | 'sfx'
    this.musicFilter = 'ALL';
    this.searchQuery = '';
    this.activeTrackId = null;
    this.lastCryId = null;
    this.musicVol = 0.7;
    this.sfxVol = 0.85;

    const params = new URLSearchParams(window.location.search);
    const reqTab = params.get('tab');
    if (reqTab && ['music', 'cries', 'sfx'].includes(reqTab)) this.activeTab = reqTab;
    const reqTrack = params.get('track');
    if (reqTrack && ALL_TRACKS.some((t) => t.id === reqTrack)) this.activeTrackId = reqTrack;

    this._render();
  }

  async _playTrack(trackId) {
    audio.unlock?.();
    audio.setMuted?.(false);
    audio.setMusicMuted?.(false);
    audio.setMusicVolume?.(this.musicVol);
    audio.setSfxVolume?.(this.sfxVol);
    this.activeTrackId = trackId;
    try {
      await audio.ensureMusicDataLoaded?.();
    } catch {}
    if (this.activeTrackId !== trackId) return;
    audio.playMusic(trackId, { fadeOut: 0.08, fadeIn: 0.08, restart: true });
    const url = new URL(window.location.href);
    url.searchParams.set('track', trackId);
    window.history.replaceState(null, '', url);
    this._render();
  }

  _stopTrack() {
    this.activeTrackId = null;
    audio.stopMusic?.({ fadeOut: 0.12 });
    this._render();
  }

  _render() {
    const activeTrack = ALL_TRACKS.find((t) => t.id === this.activeTrackId);
    const q = this.searchQuery.trim().toLowerCase();

    let bodyHtml = '';
    if (this.activeTab === 'music') {
      const tracks = ALL_TRACKS.filter((t) => {
        if (this.musicFilter !== 'ALL' && t.category !== this.musicFilter) return false;
        if (!q) return true;
        return t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
      });
      bodyHtml = `
        <div class="au-tab-group">
          ${MUSIC_CATS.map(
            (cat) => `<button type="button" class="au-btn${this.musicFilter === cat ? ' active' : ''}" data-music-cat="${escapeHtml(cat)}">${escapeHtml(cat === 'ALL' ? `All (${ALL_TRACKS.length})` : cat)}</button>`
          ).join('')}
        </div>
        <div class="au-grid">
          ${tracks
            .map(
              (t) => `
                <button type="button" class="au-track-card${t.id === this.activeTrackId ? ' active' : ''}" data-track-id="${escapeHtml(t.id)}">
                  <div class="au-track-top">
                    <span class="au-track-title">${t.id === this.activeTrackId ? '▶ ' : ''}${escapeHtml(t.title)}</span>
                    <span class="au-track-cat">${escapeHtml(t.category)}</span>
                  </div>
                  <div class="au-track-meta">${escapeHtml(t.id)} · ${t.tempo} BPM · ${t.channels}ch ${t.loop ? '· Loop' : '· Fanfare'}</div>
                </button>
              `
            )
            .join('')}
        </div>
      `;
    } else if (this.activeTab === 'cries') {
      const species = SPECIES_LIST.filter((s) => {
        if (!q) return true;
        return s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q) || String(s.number || '').includes(q);
      });
      bodyHtml = `
        <div class="au-cry-grid">
          ${species
            .map((s) => {
              const t0 = s.types?.[0] || s.type || 'Normal';
              const tc = TYPE_COLORS[t0] || TYPE_COLORS.Normal;
              return `
                <button type="button" class="au-track-card${s.id === this.lastCryId ? ' active' : ''}" data-cry-id="${escapeHtml(s.id)}">
                  <div class="au-track-top">
                    <span class="au-track-title">#${escapeHtml(s.number || '')} ${escapeHtml(s.name)}</span>
                    <span class="au-track-cat" style="background:${tc.bg};color:${tc.text};border-color:transparent">${escapeHtml(t0)}</span>
                  </div>
                  <div class="au-track-meta">🔊 Play Cry (${escapeHtml(s.id)})</div>
                </button>
              `;
            })
            .join('')}
        </div>
      `;
    } else {
      bodyHtml = SFX_GROUPS.map(
        (grp) => `
          <section class="au-sfx-group">
            <h3 class="au-sfx-group-title">${escapeHtml(grp.title)}</h3>
            <div class="au-sfx-row">
              ${grp.items
                .map(
                  (it, idx) => `<button type="button" class="au-btn" data-sfx-group="${escapeHtml(grp.title)}" data-sfx-idx="${idx}">🔊 ${escapeHtml(it.label)}</button>`
                )
                .join('')}
            </div>
          </section>
        `
      ).join('');
    }

    this.rootEl.innerHTML = `
      <div class="dh-shell">
        <header class="dh-header">
          <div class="dh-brand">
            <h1 class="dh-title">Chiptune Sound Test &amp; Cries</h1>
            <span class="dh-dev-badge">DEV AUDIO</span>
          </div>
          <div class="dh-header-actions">
            <a class="dh-back-link" href="${escapeHtml(appUrl('dev/'))}">← Dev Hub</a>
            <a class="dh-back-link" href="${escapeHtml(appUrl('dev/vfx/'))}">Battle VFX ↗</a>
            <a class="dh-back-link" href="${escapeHtml(appUrl('dev/copollamon/'))}">Copollamon ↗</a>
            <a class="dh-back-link" href="${escapeHtml(appUrl(''))}">← Play Game</a>
          </div>
        </header>

        <main class="dh-main">
          <section class="au-player-bar">
            <div class="au-now-playing">
              <div class="au-eq${activeTrack ? ' is-playing' : ''}" aria-hidden="true">
                <span></span><span></span><span></span><span></span><span></span>
              </div>
              <div>
                <div style="font-weight:700;font-size:15px;">${activeTrack ? escapeHtml(activeTrack.title) : 'No Music Playing'}</div>
                <div class="au-track-meta">${activeTrack ? `${activeTrack.id} · ${activeTrack.tempo} BPM · Click Stop or pick another track` : `${ALL_TRACKS.length} Chiptune Tracks • ${SPECIES_LIST.length} Species Cries • WebAudio Synth`}</div>
              </div>
            </div>

            <div class="au-controls">
              <label class="au-vol-group">BGM
                <input id="au-bgm-vol" type="range" min="0" max="1" step="0.05" value="${this.musicVol}" />
              </label>
              <label class="au-vol-group">SFX
                <input id="au-sfx-vol" type="range" min="0" max="1" step="0.05" value="${this.sfxVol}" />
              </label>
              <button id="au-stop-btn" type="button" class="au-btn danger">■ Stop Music</button>
            </div>
          </section>

          <section class="au-tabs-row">
            <div class="au-tab-group">
              <button type="button" class="au-btn${this.activeTab === 'music' ? ' active' : ''}" data-tab="music">🎵 Music (${ALL_TRACKS.length})</button>
              <button type="button" class="au-btn${this.activeTab === 'cries' ? ' active' : ''}" data-tab="cries">🔊 Species Cries (${SPECIES_LIST.length})</button>
              <button type="button" class="au-btn${this.activeTab === 'sfx' ? ' active' : ''}" data-tab="sfx">⚡ SFX Soundboard</button>
            </div>
            ${this.activeTab !== 'sfx' ? `<input id="au-search" class="au-search" type="search" value="${escapeHtml(this.searchQuery)}" placeholder="Search ${this.activeTab === 'music' ? 'track name or zone' : 'Copollamon species'}..." />` : ''}
          </section>

          ${bodyHtml}
        </main>
      </div>
    `;

    this.rootEl.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab;
        const url = new URL(window.location.href);
        url.searchParams.set('tab', this.activeTab);
        window.history.replaceState(null, '', url);
        this._render();
      });
    });

    this.rootEl.querySelectorAll('[data-music-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.musicFilter = btn.dataset.musicCat;
        this._render();
      });
    });

    this.rootEl.querySelectorAll('[data-track-id]').forEach((btn) => {
      btn.addEventListener('click', () => this._playTrack(btn.dataset.trackId));
    });

    this.rootEl.querySelectorAll('[data-cry-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.setMuted?.(false);
        audio.setSfxVolume?.(this.sfxVol);
        this.lastCryId = btn.dataset.cryId;
        audio.playCreatureCry?.(this.lastCryId);
        this._render();
      });
    });

    this.rootEl.querySelectorAll('[data-sfx-group]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.setMuted?.(false);
        audio.setSfxVolume?.(this.sfxVol);
        const grp = SFX_GROUPS.find((g) => g.title === btn.dataset.sfxGroup);
        const item = grp?.items?.[Number(btn.dataset.sfxIdx)];
        item?.fn?.();
      });
    });

    this.rootEl.querySelector('#au-stop-btn')?.addEventListener('click', () => this._stopTrack());

    this.rootEl.querySelector('#au-bgm-vol')?.addEventListener('input', (e) => {
      this.musicVol = Number(e.target.value);
      audio.setMusicVolume?.(this.musicVol);
    });
    this.rootEl.querySelector('#au-sfx-vol')?.addEventListener('input', (e) => {
      this.sfxVol = Number(e.target.value);
      audio.setSfxVolume?.(this.sfxVol);
    });

    const searchEl = this.rootEl.querySelector('#au-search');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        const pos = e.target.selectionStart;
        this.searchQuery = e.target.value;
        this._render();
        const nextSearch = this.rootEl.querySelector('#au-search');
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(pos, pos);
        }
      });
    }
  }
}

const appRoot = document.getElementById('audio-app');
if (appRoot) new AudioStudioApp(appRoot);
