/**
 * Loading screen, battle swirl transition and room fade.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { gameState, GS } from './gameState.js';
import { uiRoot } from './scene.js';

let battleTransitionEl;

let roomFadeEl;

export function createLoadingScreen() {
  const el = document.createElement('div');
  el.id = 'loading-screen';
  el.className = 'loading-screen';
  el.innerHTML = `
    <div class="loading-card">
      <div class="brand-badge">3D COPOLLAMON RPG • ALL-JOE VERSION</div>
      <h1 class="loading-logo">COPOLLAMON</h1>
      <div class="muted" id="loading-status">Preparing Copolla Region assets...</div>
      <div class="loading-bar-track">
        <div class="loading-bar-fill" id="loading-bar-fill"></div>
      </div>
      <div class="loading-meta">
        <span id="loading-count">0 / 0 models</span>
        <strong id="loading-pct">0%</strong>
      </div>
      <div class="loading-start-wrap hidden" id="loading-start-wrap">
        <button type="button" class="action-btn primary-cta loading-start-btn" id="btn-cold-start">
          &#9654; POWER ON
        </button>
      </div>
    </div>
  `;
  uiRoot.appendChild(el);

  const fillEl = el.querySelector('#loading-bar-fill');
  const pctEl = el.querySelector('#loading-pct');
  const countEl = el.querySelector('#loading-count');
  const statusEl = el.querySelector('#loading-status');
  const startWrapEl = el.querySelector('#loading-start-wrap');
  const startBtnEl = el.querySelector('#btn-cold-start');
  let hideToken = 0;
  let waitingForStart = false;

  return {
    setProgress(loaded, total, label = null) {
      if (waitingForStart) return;
      const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 100;
      if (fillEl) fillEl.style.width = `${pct}%`;
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (countEl) countEl.textContent = `${loaded} / ${total} models`;
      if (statusEl && label) statusEl.textContent = label;
    },
    waitForStart() {
      this.show('Cartridge ready!');
      waitingForStart = true;
      if (fillEl) fillEl.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
      if (countEl) countEl.textContent = 'Audio & visuals ready';
      if (startWrapEl) startWrapEl.classList.remove('hidden');
      if (startBtnEl) {
        startBtnEl.disabled = false;
        requestAnimationFrame(() => startBtnEl.focus?.());
      }
      return new Promise((resolve) => {
        let settled = false;
        const activate = async (e) => {
          if (settled) return;
          if (e) {
            e.preventDefault?.();
            e.stopPropagation?.();
          }
          settled = true;
          waitingForStart = false;
          if (startBtnEl) startBtnEl.disabled = true;
          startBtnEl?.removeEventListener('click', onClick);
          popLayer();
          await audio.ensureResumed();
          audio.playBootChime();
          await new Promise((r) => setTimeout(r, 220));
          resolve();
        };
        const onClick = (e) => {
          activate(e);
        };
        const onKeyDown = (e, ctx) => {
          if (ctx.is('confirm') || e.code === 'Enter' || e.code === 'Space') {
            activate(e);
          }
        };
        startBtnEl?.addEventListener('click', onClick);
        const popLayer = input.pushLayer('powerOn', onKeyDown);
      });
    },
    show(label = null) {
      hideToken += 1;
      waitingForStart = false;
      if (!el.parentNode) {
        uiRoot.appendChild(el);
      }
      if (startWrapEl) startWrapEl.classList.add('hidden');
      if (startBtnEl) startBtnEl.disabled = false;
      el.classList.remove('hidden', 'fade-out');
      if (statusEl && label) statusEl.textContent = label;
    },
    async hide() {
      const token = ++hideToken;
      waitingForStart = false;
      if (startWrapEl) startWrapEl.classList.add('hidden');
      el.classList.add('fade-out');
      await new Promise((r) => setTimeout(r, 340));
      if (token !== hideToken) return;
      el.classList.add('hidden');
      el.remove();
    },
  };
}

export function playBattleTransition() {
  if (!battleTransitionEl) {
    battleTransitionEl = document.createElement('div');
    battleTransitionEl.className = 'battle-transition-overlay hidden';
    uiRoot.appendChild(battleTransitionEl);
  }
  const barsHtml = Array.from(
    { length: 8 },
    (_, idx) => `<div class="battle-shutter-bar" style="--bar-idx:${idx}"></div>`
  ).join('');
  battleTransitionEl.innerHTML = `
    <div class="battle-transition-flash"></div>
    <div class="battle-shutter-bars">${barsHtml}</div>
    <div class="battle-shutter-top"></div>
    <div class="battle-shutter-bottom"></div>
  `;
  battleTransitionEl.classList.remove('hidden', 'is-active');
  void battleTransitionEl.offsetWidth;
  battleTransitionEl.classList.add('is-active');
  return new Promise((resolve) => {
    setTimeout(resolve, 1700);
  });
}

export function clearBattleTransition() {
  if (!battleTransitionEl) return;
  battleTransitionEl.classList.remove('is-active');
  battleTransitionEl.classList.add('hidden');
  battleTransitionEl.innerHTML = '';
}

export async function playRoomFade(midFn, { playSfx = true, nextTrack = null, preDelayMs = 0, holdMs = 140 } = {}) {
  // One room fade at a time; the TRANSITION hold blocks walking, encounters, menus and saves
  // (a save requested mid-fade is written when the fade ends) and is always released below.
  const release = gameState.hold(GS.TRANSITION, 'roomFade');
  if (!release) return;
  try {
    input.releaseAll();
    if (!roomFadeEl) {
      roomFadeEl = document.createElement('div');
      roomFadeEl.className = 'room-fade-curtain';
      uiRoot.appendChild(roomFadeEl);
    }
    if (playSfx) audio.playSelect?.();
    if (preDelayMs > 0) {
      await new Promise((r) => setTimeout(r, preDelayMs));
    }
    if (nextTrack && !audio.isSameTrack?.(nextTrack)) {
      audio.fadeOutMusic?.(0.32);
    }
    roomFadeEl.classList.add('active');
    await new Promise((r) => setTimeout(r, 320));
    try {
      await midFn?.();
    } catch (err) {
      // Never leave the curtain down (black screen) if the room swap throws.
      console.error('[roomFade] transition failed', err);
    }
    const midHold = Math.max(0, Number(holdMs) || 0);
    if (midHold > 0) {
      await new Promise((r) => setTimeout(r, midHold));
    }
    roomFadeEl.classList.remove('active');
    await new Promise((r) => setTimeout(r, 320));
  } finally {
    roomFadeEl?.classList.remove('active');
    release();
  }
}
