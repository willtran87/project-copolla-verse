import { TYPE_COLORS, STATUS_INFO, getTypeEffectiveness } from '../data/types.js';
import { ITEMS, ITEM_LIST } from '../data/items.js';
import * as creaturesMod from '../data/creatures.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { getTextSpeedConfig, calcHpDrainMs } from '../battle/battlePacing.js';

function getDisplayName(creature) {
  if (!creature) return '';
  if (typeof creaturesMod.getDisplayName === 'function') {
    return creaturesMod.getDisplayName(creature);
  }
  return creature.nickname || creature.name || '';
}

function ensureBattleUiStyles() {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('battle-ui-enhanced-styles');
  if (existing) existing.remove();
  const style = document.createElement('style');
  style.id = 'battle-ui-enhanced-styles';
  style.textContent = `
    .battle-ui {
      position: fixed;
      inset: 0;
      pointer-events: none;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 18px 24px 16px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      color: #181818;
      z-index: 15;
    }
    .battle-ui::before {
      content: '';
      position: fixed;
      inset: 0;
      background: rgba(6, 6, 10, 0.88);
      opacity: 0;
      pointer-events: none;
      z-index: 0;
      transition: opacity 0.45s ease;
    }
    .battle-ui.is-blackout-fade::before {
      opacity: 1;
    }
    .battle-ui.is-blackout-fade .pkred-hud-top,
    .battle-ui.is-blackout-fade .pkred-player-row {
      opacity: 0.25;
      transition: opacity 0.45s ease;
    }
    .battle-ui::after {
      content: '';
      position: fixed;
      inset: 0;
      background: #040406;
      opacity: 0;
      pointer-events: none;
      z-index: 30;
    }
    .battle-ui.is-blackout-full::after {
      animation: battleBlackoutFullFade 1.05s ease-in forwards;
    }
    @keyframes battleBlackoutFullFade {
      0%, 24% { opacity: 0; }
      100% { opacity: 1; }
    }
    .battle-ui .pkred-hud-top {
      position: relative;
      z-index: 2;
      display: flex;
      justify-content: flex-start;
      align-items: flex-start;
      width: 100%;
    }
    .battle-ui .pkred-hud-bottom {
      position: relative;
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
      width: 100%;
    }
    .battle-ui .pkred-player-row {
      display: flex;
      justify-content: flex-end;
      width: 100%;
    }
    .battle-ui .status-card {
      position: relative;
      background: #f8f8f0;
      color: #181818;
      border-radius: 3px;
      padding: 11px 15px;
      box-shadow: 4px 4px 0 rgba(24, 24, 24, 0.28);
      backdrop-filter: none;
    }
    .battle-ui .pkred-enemy-box {
      width: min(390px, 90vw);
      border-top: 2px solid #181818;
      border-right: 2px solid #181818;
      border-left: 4px solid #181818;
      border-bottom: 4px solid #181818;
      border-bottom-left-radius: 6px;
    }
    .battle-ui .pkred-player-box {
      width: min(410px, 92vw);
      border-top: 2px solid #181818;
      border-left: 2px solid #181818;
      border-right: 4px solid #181818;
      border-bottom: 4px solid #181818;
      border-bottom-right-radius: 6px;
    }
    .battle-ui .status-card.low-hp-pulse {
      border-color: #cc2929;
    }
    .battle-ui .status-card.low-hp-pulse::after {
      content: '';
      position: absolute;
      inset: -4px;
      border-radius: 6px;
      border: 2px solid #cc2929;
      box-shadow: inset 0 0 0 2px rgba(204, 41, 41, 0.55), 0 0 0 2px rgba(204, 41, 41, 0.35);
      pointer-events: none;
      animation: battleLowHpPulse 0.95s ease-in-out infinite;
      will-change: opacity;
    }
    @keyframes battleLowHpPulse {
      0%, 100% { opacity: 0.2; }
      50% { opacity: 1; }
    }
    .battle-ui .pkred-name-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
    }
    .battle-ui .pkred-mon-name {
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.03em;
      color: #181818;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .battle-ui .pkred-name-right {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }
    .battle-ui .pkred-lvl {
      font-size: 11px;
      font-weight: 800;
      color: #181818;
      font-variant-numeric: tabular-nums;
    }
    .battle-ui .pkred-hp-bar-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .battle-ui .pkred-hp-tag {
      background: #181818;
      color: #facc15;
      font-size: 8.5px;
      font-weight: 900;
      padding: 2px 5px;
      border-radius: 2px;
      letter-spacing: 0.04em;
      flex-shrink: 0;
    }
    .battle-ui .hp-track {
      flex: 1;
      height: 11px;
      background: #dcdcc8;
      border: 2px solid #181818;
      border-radius: 2px;
      overflow: hidden;
    }
    .battle-ui .hp-fill {
      height: 100%;
      background: #2ea44f;
      transition: none;
    }
    .battle-ui .hp-fill.hp-mid,
    .battle-ui .hp-mini-fill.hp-mid {
      background: #d9a300;
    }
    .battle-ui .hp-fill.hp-low,
    .battle-ui .hp-mini-fill.hp-low {
      background: #dc2626;
    }
    .battle-ui .pkred-hp-numbers {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 5px;
      font-size: 11px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      color: #181818;
    }
    .battle-ui .pkred-hp-val {
      margin-left: auto;
      white-space: nowrap;
    }
    .battle-ui .pkred-exp-row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 5px;
    }
    .battle-ui .pkred-exp-tag {
      font-size: 8px;
      font-weight: 900;
      color: #1d4ed8;
      letter-spacing: 0.04em;
    }
    .battle-ui .xp-mini-track {
      flex: 1;
      height: 6px;
      background: #dcdcc8;
      border: 1.5px solid #181818;
      border-radius: 2px;
      overflow: hidden;
    }
    .battle-ui .xp-mini-fill {
      height: 100%;
      background: #2563eb;
      transition: width 0.78s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .battle-ui .pkred-party-balls {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 6px;
      padding-bottom: 4px;
      border-bottom: 1.5px solid #d4d4be;
      font-size: 9px;
      color: #52525b;
    }
    .battle-ui .pkred-balls-label {
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #181818;
    }
    .battle-ui .pkred-balls-row {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      margin-left: auto;
    }
    .battle-ui .pkred-ball-slot {
      position: relative;
      display: inline-block;
      width: 13px;
      height: 13px;
      border-radius: 50%;
      border: 1.5px solid #181818;
      box-sizing: border-box;
      flex-shrink: 0;
    }
    .battle-ui .pkred-ball-slot.is-healthy {
      background: linear-gradient(180deg, #dc2626 48%, #181818 48%, #181818 55%, #f8f8f0 55%);
    }
    .battle-ui .pkred-ball-slot.is-status {
      background: linear-gradient(180deg, #eab308 48%, #181818 48%, #181818 55%, #fef08a 55%);
    }
    .battle-ui .pkred-ball-slot.is-fainted {
      background: #9ca3af;
      border-color: #52525b;
    }
    .battle-ui .pkred-ball-slot.is-fainted::after {
      content: '×';
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      line-height: 1;
      font-weight: 900;
      color: #181818;
    }
    .battle-ui .pkred-ball-slot.is-empty {
      background: transparent;
      border: 1.5px dashed #a1a1aa;
    }
    .battle-ui .pkred-levelup-box {
      position: fixed;
      right: 26px;
      bottom: 184px;
      z-index: 25;
      min-width: 248px;
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 5px #181818, 5px 5px 0 rgba(24, 24, 24, 0.38);
      border-radius: 3px;
      padding: 12px 14px;
      pointer-events: none;
    }
    .battle-ui .pkred-levelup-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 10.5px;
      font-weight: 900;
      border-bottom: 2px solid #181818;
      padding-bottom: 6px;
      margin-bottom: 7px;
    }
    .battle-ui .pkred-levelup-rows {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .battle-ui .pkred-levelup-row {
      display: grid;
      grid-template-columns: 1fr auto auto;
      align-items: center;
      gap: 10px;
      font-size: 10px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    .battle-ui .pkred-levelup-delta {
      color: #15803d;
      font-weight: 900;
    }
    .battle-ui .pkred-levelup-total {
      min-width: 32px;
      text-align: right;
      color: #181818;
    }
    .battle-ui .volatile-pill.vol-sub { background: #e9d5ff; }
    .battle-ui .volatile-pill.vol-trap { background: #fde68a; }
    .battle-ui .volatile-pill.vol-dis { background: #fecaca; }
    .battle-ui .volatile-pill.vol-mist { background: #cffafe; }
    .battle-ui .volatile-pill.vol-invuln { background: #ddd6fe; }
    .battle-ui .type-row {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .battle-ui .type-pill {
      font-size: 8.5px;
      padding: 2px 6px;
      border-radius: 2px;
      border: 1px solid #181818;
      font-weight: 800;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }
    .battle-ui .status-pill {
      font-size: 8.5px;
      padding: 2px 5px;
      border-radius: 2px;
      border: 1px solid #181818;
      font-weight: 800;
      color: #fff;
    }
    .battle-ui .stage-pill {
      display: inline-block;
      padding: 1px 5px;
      border-radius: 2px;
      background: #e0f2fe;
      border: 1px solid #181818;
      color: #181818;
      font-size: 8.5px;
      font-weight: 800;
      margin-left: 0;
    }
    .battle-ui .stage-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .battle-ui .volatile-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      margin-top: 5px;
    }
    .battle-ui .volatile-pill {
      display: inline-flex;
      align-items: center;
      padding: 1px 5px;
      border-radius: 2px;
      font-size: 8.5px;
      font-weight: 800;
      letter-spacing: 0.04em;
      border: 1px solid #181818;
      color: #181818;
    }
    .battle-ui .volatile-pill.vol-conf { background: #fef08a; }
    .battle-ui .volatile-pill.vol-seed { background: #bbf7d0; }
    .battle-ui .volatile-pill.vol-refl { background: #fed7aa; }
    .battle-ui .volatile-pill.vol-lscr { background: #bae6fd; }
    .battle-ui .volatile-pill.vol-crit { background: #fecdd3; }

    /* Bottom Split Double-Bordered Frame */
    .battle-ui .pkred-bottom-frame {
      position: relative;
      z-index: 4;
      pointer-events: auto;
      width: 100%;
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818, 4px 4px 0 rgba(24, 24, 24, 0.35);
      border-radius: 4px;
      padding: 14px 16px;
      min-height: 152px;
      overflow: visible;
    }
    .battle-ui .pkred-split {
      display: grid;
      grid-template-columns: 1.25fr 1fr;
      gap: 14px;
      align-items: stretch;
      min-height: 122px;
    }
    .battle-ui .pkred-left-pane {
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 4px 6px;
      min-width: 0;
    }
    .battle-ui .pkred-left-pane.is-advanceable {
      cursor: pointer;
    }
    .battle-ui .pkred-log-caret {
      display: inline-block;
      margin-left: 6px;
      color: #cc2929;
      font-size: 14px;
      vertical-align: middle;
      animation: pkredCaretBlink 0.75s steps(2, start) infinite;
    }
    @keyframes pkredCaretBlink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    .battle-ui .pkred-right-pane {
      border-left: 3px solid #181818;
      padding-left: 14px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 8px;
    }
    .battle-ui .pkred-battle-log {
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
      font-size: 21px;
      line-height: 1.25;
      font-weight: 700;
      color: #181818;
      margin: 0;
      white-space: pre-line;
      overflow-wrap: break-word;
      word-break: normal;
    }
    .battle-ui .battle-root-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      height: 100%;
    }
    .battle-ui .pkred-cmd-btn {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 7px;
      padding: 10px 10px;
      background: #f8f8f0;
      border: 2px solid #181818;
      border-left: 4px solid #181818;
      border-radius: 3px;
      font-family: inherit;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.04em;
      white-space: nowrap;
      color: #181818;
      cursor: pointer;
      text-align: left;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
      transition: background 0.08s ease, border-color 0.08s ease, transform 0.08s ease;
    }
    .battle-ui .pkred-cmd-btn:hover:not(:disabled),
    .battle-ui .pkred-cmd-btn:focus-visible:not(:disabled),
    .battle-ui .pkred-cmd-btn.is-focused:not(:disabled) {
      background: #ececd8;
      border-left-color: #cc2929;
      outline: none;
      transform: translateX(2px);
    }
    .battle-ui .pkred-cmd-btn:disabled {
      opacity: 0.42;
      cursor: not-allowed;
    }
    .battle-ui .pkred-cursor {
      color: #cc2929;
      font-weight: 900;
      opacity: 0.35;
      transition: opacity 0.08s ease;
    }
    .battle-ui .pkred-cmd-btn:hover:not(:disabled) .pkred-cursor,
    .battle-ui .pkred-cmd-btn:focus-visible:not(:disabled) .pkred-cursor,
    .battle-ui .pkred-cmd-btn.is-focused .pkred-cursor {
      opacity: 1;
    }
    /* Keyboard / gamepad cursor (input router). */
    .battle-ui.kb-nav .kb-focus {
      outline: 3px solid #2563eb;
      outline-offset: 1px;
      position: relative;
      z-index: 1;
    }
    .battle-ui.kb-nav .pkred-cmd-btn.kb-focus:not(:disabled),
    .battle-ui.kb-nav .move-btn.kb-focus:not(:disabled) {
      background: #ececd8;
      border-left-color: #cc2929;
    }
    .battle-ui.kb-nav .kb-focus .pkred-cursor {
      opacity: 1;
    }
    .battle-ui.kb-nav .kb-focus:disabled {
      outline-style: dashed;
    }
    .battle-ui.kb-nav .switch-btn.kb-focus::before,
    .battle-ui.kb-nav .battle-item-btn.kb-focus::before,
    .battle-ui.kb-nav .mini-tab.kb-focus::before,
    .battle-ui.kb-nav .mini-btn.kb-focus::before,
    .battle-ui.kb-nav .pkred-back-btn.kb-focus::before,
    .battle-ui.kb-nav .struggle-btn.kb-focus::before,
    .battle-ui.kb-nav .action-btn.kb-focus::before {
      content: '▶';
      position: absolute;
      left: -2px;
      top: 50%;
      transform: translate(-100%, -50%);
      color: #cc2929;
      font-size: 11px;
      font-weight: 900;
      pointer-events: none;
    }
    .battle-ui .pkred-moves-list {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      align-content: stretch;
    }
    .battle-ui .move-btn {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: 6px;
      background: #f8f8f0;
      border: 2px solid #181818;
      border-left: 4px solid #181818;
      border-radius: 3px;
      padding: 10px 10px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 800;
      color: #181818;
      cursor: pointer;
      text-align: left;
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);
      transition: background 0.08s ease, border-color 0.08s ease, transform 0.08s ease;
    }
    .battle-ui .move-btn:hover:not(:disabled),
    .battle-ui .move-btn:focus-visible:not(:disabled),
    .battle-ui .move-btn.is-focused {
      background: #ececd8;
      border-color: #cc2929;
      transform: translateX(2px);
      outline: none;
    }
    .battle-ui .move-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .battle-ui .move-btn .move-name {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
    }
    .battle-ui .move-btn .move-pp-mini {
      font-size: 9.5px;
      color: #52525b;
      white-space: nowrap;
    }
    .battle-ui .move-btn .move-pp-mini.empty {
      color: #cc2929;
    }
    .battle-ui .pkred-move-detail {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .battle-ui .pkred-move-detail-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }
    .battle-ui .pkred-move-detail-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      font-size: 10.5px;
      font-weight: 800;
      color: #181818;
    }
    .battle-ui .move-cat-badge {
      font-size: 9px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 2px;
      border: 1px solid #181818;
      letter-spacing: 0.03em;
    }
    .battle-ui .move-cat-badge.cat-phys { background: #fee2e2; color: #991b1b; }
    .battle-ui .move-cat-badge.cat-spec { background: #dbeafe; color: #1e40af; }
    .battle-ui .move-cat-badge.cat-stat { background: #e4e4e7; color: #3f3f46; }
    .battle-ui .eff-tag {
      font-size: 9.5px;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 2px;
      border: 1px solid #181818;
    }
    .battle-ui .eff-super { background: #bbf7d0; color: #14532d; }
    .battle-ui .eff-resist,
    .battle-ui .eff-weak { background: #fee2e2; color: #7f1d1d; }
    .battle-ui .eff-immune { background: #e4e4e7; color: #3f3f46; }
    .battle-ui .eff-neutral { background: #f4f4e6; color: #181818; }
    .battle-ui .eff-status { background: #f3e8ff; color: #581c87; }

    /* Subpanels (ITEM, JOE-TEAM, SHIFT) */
    .battle-ui .pkred-subpanel {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .battle-ui .pkred-subhead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      border-bottom: 2px solid #181818;
      padding-bottom: 6px;
    }
    .battle-ui .pkred-subhead .pkred-battle-log {
      font-size: 19px;
    }
    .battle-ui .battle-bag-tabs {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .battle-ui .mini-tab,
    .battle-ui .mini-btn,
    .battle-ui .pkred-back-btn {
      font-family: inherit;
      font-size: 10px;
      font-weight: 800;
      padding: 6px 10px;
      border-radius: 3px;
      border: 2px solid #181818;
      background: #ececd8;
      color: #181818;
      cursor: pointer;
    }
    .battle-ui .mini-tab.active {
      background: #181818;
      color: #f8f8f0;
    }
    .battle-ui .pkred-back-btn:hover:not(:disabled),
    .battle-ui .mini-btn:hover:not(:disabled),
    .battle-ui .mini-tab:hover:not(:disabled) {
      background: #d9d9c0;
    }
    .battle-ui .mini-tab.active:hover {
      background: #181818;
    }
    .battle-ui .moves-grid,
    .battle-ui .switch-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 0;
    }
    .battle-ui .switch-btn,
    .battle-ui .battle-item-btn {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 4px;
      background: #f8f8f0;
      border: 2px solid #181818;
      border-radius: 3px;
      padding: 8px 10px;
      font-family: inherit;
      font-size: 10px;
      color: #181818;
      cursor: pointer;
      text-align: left;
    }
    .battle-ui .switch-btn:hover:not(:disabled),
    .battle-ui .battle-item-btn:hover:not(:disabled) {
      background: #ececd8;
      border-color: #cc2929;
    }
    .battle-ui .switch-btn:disabled,
    .battle-ui .battle-item-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .battle-ui .switch-top,
    .battle-ui .battle-item-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      width: 100%;
    }
    .battle-ui .hp-mini-track {
      width: 100%;
      height: 7px;
      background: #dcdcc8;
      border: 1.5px solid #181818;
      border-radius: 2px;
      overflow: hidden;
    }
    .battle-ui .hp-mini-fill {
      height: 100%;
      background: #2ea44f;
    }
    .battle-ui .muted {
      color: #52525b;
      font-size: 9.5px;
      font-family: var(--font-rpg, 'VT323', 'Courier New', monospace);
      font-size: 16px;
      line-height: 1.1;
    }
    .battle-ui .bag-qty {
      font-weight: 800;
      color: #cc2929;
    }
    .battle-ui .struggle-btn {
      grid-column: 1 / -1;
      background: #fee2e2;
      border: 2px solid #cc2929;
      color: #991b1b;
      padding: 10px 12px;
      font-family: inherit;
      font-size: 11px;
      font-weight: 800;
      cursor: pointer;
    }
    .battle-ui .action-btn {
      font-family: inherit;
      font-size: 10.5px;
      font-weight: 800;
      padding: 9px 12px;
      border-radius: 3px;
      border: 2px solid #181818;
      background: #f8f8f0;
      color: #181818;
      cursor: pointer;
    }
    .battle-ui .action-btn.catch {
      background: #cc2929;
      color: #f8f8f0;
    }
    .battle-ui .action-btn.secondary {
      background: #ececd8;
      color: #181818;
    }
    .battle-ui .action-btn.ghost {
      background: #f8f8f0;
      color: #181818;
    }
    .battle-ui .shift-prompt-box {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .battle-ui .shift-prompt-text {
      font-family: var(--font-rpg, 'VT323', 'Courier New', monospace);
      font-size: 20px;
      color: #181818;
      font-weight: 700;
    }
    .battle-ui .battle-actions-row {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
    }

    /* Floating Hit Popup & Screen Impact Feedback */
    .battle-ui .battle-impact-flash {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 22;
      opacity: 0;
      background:
        radial-gradient(circle at 50% 45%, rgba(var(--impact-rgb, 255, 255, 255), 0) 48%, rgba(var(--impact-rgb, 255, 255, 255), 0.14) 76%, rgba(var(--impact-rgb, 255, 255, 255), 0.28) 100%);
      mix-blend-mode: screen;
    }
    .battle-ui .battle-impact-flash.is-heavy-flash {
      animation: battleImpactHeavy 0.26s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .battle-ui .battle-impact-flash.is-super-flash {
      background:
        radial-gradient(circle at 50% 45%, rgba(254, 240, 138, 0) 48%, rgba(var(--impact-rgb, 250, 204, 21), 0.18) 76%, rgba(var(--impact-rgb, 250, 204, 21), 0.34) 100%);
      animation: battleImpactSuper 0.3s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .battle-ui .battle-impact-flash.is-crit-flash {
      background:
        radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0) 46%, rgba(var(--impact-rgb, 251, 113, 133), 0.22) 74%, rgba(225, 29, 72, 0.38) 100%);
      animation: battleImpactCrit 0.32s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes battleImpactHeavy {
      0% { opacity: 0.85; }
      100% { opacity: 0; }
    }
    @keyframes battleImpactSuper {
      0% { opacity: 0.95; transform: scale(1.02); }
      35% { opacity: 0.62; transform: scale(1); }
      100% { opacity: 0; transform: scale(1); }
    }
    @keyframes battleImpactCrit {
      0% { opacity: 1; filter: brightness(1.3); }
      25% { opacity: 0.75; }
      45% { opacity: 0.9; }
      100% { opacity: 0; filter: brightness(1); }
    }
    .battle-ui .status-card.is-hit-shake {
      animation: battleCardHitShake 0.36s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
    }
    @keyframes battleCardHitShake {
      0%, 100% { transform: translate3d(0, 0, 0); }
      15% { transform: translate3d(-6px, 2px, 0); }
      32% { transform: translate3d(6px, -2px, 0); }
      48% { transform: translate3d(-5px, -1px, 0); }
      66% { transform: translate3d(4px, 1px, 0); }
      84% { transform: translate3d(-2px, 0, 0); }
    }
    .battle-ui .dmg-popup {
      position: absolute;
      right: 12px;
      top: -18px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 2px;
      pointer-events: none;
      z-index: 10;
      animation: battleDmgPop 1.05s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
    }
    .battle-ui .dmg-num {
      font-size: 18px;
      font-weight: 900;
      color: #f8f8f0;
      background: #181818;
      border: 2px solid var(--dmg-glow, #f8f8f0);
      padding: 3px 8px;
      border-radius: 3px;
      box-shadow: 0 0 10px rgba(var(--dmg-rgb, 248, 248, 240), 0.55), 2px 2px 0 rgba(24, 24, 24, 0.6);
    }
    .battle-ui .dmg-popup.is-super .dmg-num {
      color: #fde047;
      border-color: #fde047;
      box-shadow: 0 0 14px rgba(250, 204, 21, 0.72), 2px 2px 0 rgba(24, 24, 24, 0.65);
    }
    .battle-ui .dmg-popup.is-crit .dmg-num {
      color: #fef08a;
      font-size: 21px;
      border-color: #facc15;
      box-shadow: 0 0 16px rgba(250, 204, 21, 0.85), 2px 2px 0 rgba(24, 24, 24, 0.72);
    }
    .battle-ui .dmg-popup.is-ko .dmg-num {
      color: #fef9c3;
      font-size: 23px;
      border-color: #f59e0b;
      background: #2b0f0a;
      box-shadow: 0 0 20px rgba(250, 204, 21, 0.92), 0 0 8px rgba(220, 38, 38, 0.85), 2px 2px 0 rgba(24, 24, 24, 0.8);
    }
    .battle-ui .dmg-popup.is-immune .dmg-num {
      color: #d4d4d8;
      font-size: 13px;
      border-color: #a1a1aa;
    }
    .battle-ui .dmg-crit-tag {
      background: linear-gradient(180deg, #fef08a 0%, #f59e0b 100%);
      color: #181818;
      border: 1.5px solid #181818;
      font-size: 9.5px;
      font-weight: 900;
      padding: 2px 7px;
      border-radius: 2px;
      letter-spacing: 0.08em;
      box-shadow: 0 0 10px rgba(250, 204, 21, 0.75), 2px 2px 0 rgba(24, 24, 24, 0.55);
      animation: battleJoeBadgePop 0.24s cubic-bezier(0.34, 1.56, 0.64, 1) both;
    }
    .battle-ui .dmg-ko-tag {
      background: linear-gradient(180deg, #fef08a 0%, #f59e0b 52%, #dc2626 100%);
      color: #fffbeb;
      text-shadow: 1px 1px 0 #181818, -1px -1px 0 #181818;
      border: 2px solid #181818;
      font-size: 10.5px;
      font-weight: 900;
      padding: 3px 8px;
      border-radius: 3px;
      letter-spacing: 0.09em;
      box-shadow: 0 0 14px rgba(250, 204, 21, 0.88), 2px 2px 0 rgba(24, 24, 24, 0.7);
      animation: battleJoeBadgePop 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) both;
    }
    @keyframes battleJoeBadgePop {
      0% { transform: scale(0.4) rotate(-8deg); opacity: 0; }
      70% { transform: scale(1.16) rotate(2deg); opacity: 1; }
      100% { transform: scale(1) rotate(-2deg); opacity: 1; }
    }
    .battle-ui .dmg-super-tag {
      background: #eab308;
      color: #181818;
      border: 1.5px solid #181818;
      font-size: 8.5px;
      font-weight: 900;
      padding: 2px 6px;
      border-radius: 2px;
      letter-spacing: 0.05em;
      box-shadow: 2px 2px 0 rgba(24, 24, 24, 0.45);
    }
    @keyframes battleDmgPop {
      0% { opacity: 0; transform: translateY(12px) scale(0.55); }
      18% { opacity: 1; transform: translateY(-6px) scale(1.16); }
      30% { opacity: 1; transform: translateY(-8px) scale(0.98); }
      75% { opacity: 1; transform: translateY(-18px) scale(1.0); }
      100% { opacity: 0; transform: translateY(-30px) scale(0.95); }
    }
    @media (max-width: 860px) {
      .battle-ui .pkred-split {
        grid-template-columns: 1fr;
      }
      .battle-ui .pkred-right-pane {
        border-left: 0;
        border-top: 2px solid #181818;
        padding-left: 0;
        padding-top: 10px;
      }
      .battle-ui .moves-grid,
      .battle-ui .switch-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `;
  document.head.appendChild(style);
}

export class BattleUI {
  constructor(rootEl, handlers = {}) {
    this.rootEl = rootEl;
    this.handlers = handlers;
    ensureBattleUiStyles();

    this.el = document.createElement('div');
    this.el.className = 'battle-ui hidden';
    this.rootEl.appendChild(this.el);

    this.subMenu = 'root'; // 'root' | 'fight' | 'bag' | 'switch'
    this.bagTab = 'balls'; // 'balls' | 'medicine'
    this.pendingMedicineId = null;
    this.shiftPicking = false;
    this.focusedMoveIdx = 0;
    this.textSpeed = 'mid';

    this._logFullText = '';
    this._logCharIdx = 0;
    this._logIsTyping = false;
    this._logTimer = null;
    this._logShowCaret = false;

    this._hpAnim = {
      enemy: { key: null, cur: 0, target: 0, max: 1, raf: null },
      player: { key: null, cur: 0, target: 0, max: 1, raf: null },
    };

    this._lastHitTs = 0;
    this._activePopups = { enemy: null, player: null };
    this._popupTimers = { enemy: null, player: null };
    this._activeImpactFlash = null;
    this._impactFlashTimer = null;
    this._activeHitShake = { enemy: 0, player: 0 };
    this._hitShakeTimers = { enemy: null, player: null };

    this.lastState = null;
    this.lastParty = [];
    this.lastBag = {};
    this._domStructureKey = null;
    this._patchCache = {};
    this._domRefs = {};
    this._lastBlackoutFade = false;
    this._lastBlackoutFull = false;

    // Keyboard: routed through the input router. The 'battle' layer is pushed in show() and
    // popped in hide(); overlays opened during battle (catch modal, move learn, dialogue) push
    // their own layers on top, so this handler never sees their keys.
    this._popLayer = null;
    /** Keyboard cursor: current screen id and index into _kbFocusables(screen). */
    this._kb = { screen: null, idx: 0 };
    this._onKeyDown = (e, ctx) => this._handleKey(e, ctx);
    // Mouse hover moves the keyboard cursor too, so the two never disagree.
    this.el.addEventListener('mouseover', (e) => {
      const btn = e.target?.closest?.('button');
      if (!btn || !this.el.contains(btn)) return;
      const screen = this._kbScreen();
      if (!screen || screen !== this._kb.screen) return;
      const idx = this._kbFocusables(screen).indexOf(btn);
      if (idx >= 0 && idx !== this._kb.idx) {
        this._kb.idx = idx;
        this._applyKbFocus();
      }
    });
  }

  show(state, party, bagOrBalls) {
    const wasHidden = this.el.classList.contains('hidden');
    this.el.classList.remove('hidden', 'is-blackout-fade', 'is-blackout-full');
    // Push once per showing. A repeat show() while visible must not jump above an overlay
    // (catch modal, move learn) that is currently on top of the battle.
    if (wasHidden || !this._popLayer) {
      this._popLayer?.();
      this._popLayer = input.pushLayer('battle', this._onKeyDown, {
        isActive: () => !this.el.classList.contains('hidden'),
      });
      this._kb = { screen: null, idx: 0 };
    }
    // The classes were just stripped, so the dirty-check cache must forget them too
    // or render() will never re-add them on the next state update.
    this._lastBlackoutFade = false;
    this._lastBlackoutFull = false;
    if (state?.busy) {
      this.pendingMedicineId = null;
    }
    this.render(state, party, bagOrBalls);
  }

  hide() {
    this._popLayer?.();
    this._popLayer = null;
    this._kb = { screen: null, idx: 0 };
    this._stopTypewriter();
    this._stopAllHpAnims();
    this._logFullText = '';
    this._logCharIdx = 0;
    this._logShowCaret = false;
    this._hpAnim.enemy.key = null;
    this._hpAnim.player.key = null;

    this.el.classList.add('hidden');
    this.el.classList.remove('is-blackout-fade', 'is-blackout-full');
    this._lastBlackoutFade = false;
    this._lastBlackoutFull = false;
    this.subMenu = 'root';
    this.pendingMedicineId = null;
    this.shiftPicking = false;
    this.focusedMoveIdx = 0;
    this._domStructureKey = null;
    this._patchCache = {};
    this._invalidateDomRefs();
    this._activePopups = { enemy: null, player: null };
    this._activeImpactFlash = null;
    if (this._impactFlashTimer) {
      clearTimeout(this._impactFlashTimer);
      this._impactFlashTimer = null;
    }
    this._activeHitShake = { enemy: 0, player: 0 };
    for (const k of ['enemy', 'player']) {
      if (this._popupTimers[k]) {
        clearTimeout(this._popupTimers[k]);
        this._popupTimers[k] = null;
      }
      if (this._hitShakeTimers[k]) {
        clearTimeout(this._hitShakeTimers[k]);
        this._hitShakeTimers[k] = null;
      }
    }
  }

  setTextSpeed(speed = 'mid') {
    this.textSpeed = speed || 'mid';
  }

  _stopTypewriter() {
    if (this._logTimer !== null) {
      clearInterval(this._logTimer);
      this._logTimer = null;
    }
    this._logIsTyping = false;
  }

  _invalidateDomRefs() {
    this._domRefs = {};
  }

  _cacheDomRefs() {
    const roles = [
      'impact-flash-host',
      'enemy-box',
      'enemy-popup-host',
      'enemy-balls-host',
      'enemy-status',
      'enemy-level',
      'enemy-hp-fill',
      'enemy-types',
      'enemy-hp-val',
      'enemy-volatiles-host',
      'levelup-host',
      'player-box',
      'player-popup-host',
      'player-balls-host',
      'player-status',
      'player-level',
      'player-hp-fill',
      'player-stages',
      'player-hp-val',
      'player-xp-fill',
      'player-volatiles-host',
      'battle-log',
    ];
    const refs = {};
    for (let i = 0; i < roles.length; i++) {
      const sel = `[data-role="${roles[i]}"]`;
      const el = this.el.querySelector(sel);
      if (el) refs[sel] = el;
    }
    const leftPane = this.el.querySelector('.pkred-left-pane');
    if (leftPane) refs['.pkred-left-pane'] = leftPane;
    const bottomFrame = this.el.querySelector('.pkred-bottom-frame');
    if (bottomFrame) refs['.pkred-bottom-frame'] = bottomFrame;
    this._domRefs = refs;
  }

  _getRef(selector) {
    let el = this._domRefs[selector];
    if (el && el.isConnected !== false) return el;
    el = this.el.querySelector(selector);
    if (el) this._domRefs[selector] = el;
    return el;
  }

  _renderLogNode() {
    const pane = this._getRef('.pkred-left-pane');
    if (pane) {
      const adv = Boolean(this.lastState?.busy && !this.lastState?.shiftPrompt);
      if (this._patchCache.paneAdvanceable !== adv) {
        this._patchCache.paneAdvanceable = adv;
        pane.classList.toggle('is-advanceable', adv);
      }
    }
    const node = this._getRef('[data-role="battle-log"]');
    if (!node) return;
    const shown = this._logFullText.slice(0, this._logCharIdx);
    const showCaret = !this._logIsTyping && this._logShowCaret;
    if (this._patchCache.logShown === shown && this._patchCache.logCaret === showCaret) {
      return;
    }
    this._patchCache.logShown = shown;
    this._patchCache.logCaret = showCaret;
    node.textContent = shown;
    if (showCaret) {
      const caret = document.createElement('span');
      caret.className = 'pkred-log-caret';
      caret.setAttribute('aria-hidden', 'true');
      caret.textContent = '▼';
      node.appendChild(caret);
    }
  }

  _updateBattleLog(fullText, { animate = false, showCaret = false, forceDomSync = false } = {}) {
    const text = String(fullText ?? '');
    this._logShowCaret = Boolean(showCaret);

    if (text === this._logFullText) {
      if (forceDomSync || !this._logIsTyping) {
        this._renderLogNode();
      }
      return;
    }

    this._stopTypewriter();
    this._logFullText = text;

    if (!animate || text.length === 0) {
      this._logCharIdx = text.length;
      this._logIsTyping = false;
      this._renderLogNode();
      return;
    }

    this._logCharIdx = Math.min(1, text.length);
    this._logIsTyping = this._logCharIdx < text.length;
    this._renderLogNode();

    if (this._logIsTyping) {
      const charMs = Math.max(5, getTextSpeedConfig(this.textSpeed).charMs);
      this._logTimer = setInterval(() => {
        this._logCharIdx = Math.min(this._logFullText.length, this._logCharIdx + 1);
        if (this._logCharIdx >= this._logFullText.length) {
          this._stopTypewriter();
        }
        this._renderLogNode();
      }, charMs);
    }
  }

  finishTypewriter() {
    this._stopTypewriter();
    this._logCharIdx = this._logFullText.length;
    this._logIsTyping = false;
    this._renderLogNode();
  }

  _handleAdvanceInput() {
    if (this._logIsTyping) {
      this.finishTypewriter();
      this.handlers.onAdvance?.('finishText');
    } else {
      this.handlers.onAdvance?.('advance');
    }
  }

  _creatureHpKey(c) {
    return `${c?.uid || ''}:${c?.speciesId || c?.id || ''}:${c?.maxHp || 0}`;
  }

  _stopHpAnim(side) {
    const slot = this._hpAnim?.[side];
    if (!slot) return;
    if (slot.raf !== null) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(slot.raf);
      } else {
        clearTimeout(slot.raf);
      }
      slot.raf = null;
    }
  }

  _stopAllHpAnims() {
    this._stopHpAnim('enemy');
    this._stopHpAnim('player');
  }

  _getDisplayedHp(side, creature) {
    const slot = this._hpAnim?.[side];
    const key = this._creatureHpKey(creature);
    const max = Math.max(1, Number(creature?.maxHp) || 1);
    const actual = Math.max(0, Math.min(max, Number(creature?.hp) || 0));
    if (!slot || slot.key !== key) {
      return { hp: actual, max, pct: Math.max(0, Math.min(100, Math.round((actual / max) * 100))) };
    }
    const cur = Math.max(0, Math.min(max, slot.cur));
    return {
      hp: Math.round(cur),
      max,
      pct: Math.max(0, Math.min(100, (cur / max) * 100)),
    };
  }

  _applyHpDom(side, curHp, maxHp) {
    const max = Math.max(1, Number(maxHp) || 1);
    const clamped = Math.max(0, Math.min(max, Number(curHp) || 0));
    const pct = Math.max(0, Math.min(100, (clamped / max) * 100));
    const fillEl = this._getRef(`[data-role="${side}-hp-fill"]`);
    if (fillEl) {
      const cls = `hp-fill ${this._hpClass(Math.round(pct))}`;
      const clsKey = `hpCls_${side}`;
      if (this._patchCache[clsKey] !== cls) {
        this._patchCache[clsKey] = cls;
        if (fillEl.className !== cls) fillEl.className = cls;
      }
      const w = `${pct.toFixed(2)}%`;
      const wKey = `hpWidth_${side}`;
      if (this._patchCache[wKey] !== w) {
        this._patchCache[wKey] = w;
        if (fillEl.style.width !== w) fillEl.style.width = w;
      }
    }
    this._patchText(`[data-role="${side}-hp-val"]`, `${Math.round(clamped)}/ ${max}`);
  }

  _syncHpDisplay(side, creature, { forceDom = false } = {}) {
    const slot = this._hpAnim?.[side];
    if (!slot || !creature) return;
    const key = this._creatureHpKey(creature);
    const max = Math.max(1, Number(creature.maxHp) || 1);
    const target = Math.max(0, Math.min(max, Number(creature.hp) || 0));

    if (slot.key !== key) {
      this._stopHpAnim(side);
      slot.key = key;
      slot.cur = target;
      slot.target = target;
      slot.max = max;
      this._applyHpDom(side, target, max);
      return;
    }

    if (slot.target !== target) {
      this._stopHpAnim(side);
      const from = slot.cur;
      slot.target = target;
      slot.max = max;
      const duration = calcHpDrainMs(target - from, max, this.textSpeed);
      if (duration <= 0) {
        slot.cur = target;
        this._applyHpDom(side, target, max);
        return;
      }
      const startAt = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
      const step = (ts) => {
        const now = typeof ts === 'number' ? ts : (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
        const t = Math.min(1, Math.max(0, (now - startAt) / duration));
        slot.cur = from + (target - from) * t;
        this._applyHpDom(side, slot.cur, max);
        if (t < 1 && slot.key === key && slot.target === target) {
          slot.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(step) : setTimeout(() => step(), 16);
        } else {
          slot.cur = target;
          slot.raf = null;
          this._applyHpDom(side, target, max);
        }
      };
      this._applyHpDom(side, from, max);
      slot.raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(step) : setTimeout(() => step(), 16);
      return;
    }

    if (forceDom) {
      this._applyHpDom(side, slot.cur, max);
    }
  }

  _normalizeBag(bagOrBalls) {
    if (typeof bagOrBalls === 'number') {
      return { joeball: bagOrBalls };
    }
    return bagOrBalls || {};
  }

  _hpClass(pct) {
    if (pct > 50) return 'hp-high';
    if (pct > 22) return 'hp-mid';
    return 'hp-low';
  }

  _renderTypePills(entity) {
    const types = Array.isArray(entity.types) && entity.types.length ? entity.types : [entity.type];
    return types
      .map((t) => {
        const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
        return `<span class="type-pill" style="background:${tc.bg};color:${tc.text}">${t}</span>`;
      })
      .join('');
  }

  _renderStatusPill(entity) {
    if (!entity?.status) return '';
    const si = STATUS_INFO?.[entity.status];
    if (!si) return `<span class="status-pill">${String(entity.status).toUpperCase()}</span>`;
    return `<span class="status-pill" style="background:${si.color}">${si.shortCode}</span>`;
  }

  _renderVolatileBadges(vol) {
    if (!vol) return '';
    const pills = [];
    if (vol.confused > 0) {
      pills.push('<span class="volatile-pill vol-conf" title="Confused">CONF</span>');
    }
    if (vol.leechSeed) {
      pills.push('<span class="volatile-pill vol-seed" title="Leech Seed">SEED</span>');
    }
    if (vol.reflect > 0) {
      pills.push(`<span class="volatile-pill vol-refl" title="Reflect (${vol.reflect} turns)">REFL</span>`);
    }
    if (vol.lightScreen > 0) {
      pills.push(`<span class="volatile-pill vol-lscr" title="Light Screen (${vol.lightScreen} turns)">LSCR</span>`);
    }
    if (vol.focusEnergy) {
      pills.push('<span class="volatile-pill vol-crit" title="Focus Energy (4x Crit Rate)">CRIT+</span>');
    }
    if (vol.substituteHp > 0) {
      pills.push(`<span class="volatile-pill vol-sub" title="Substitute (${vol.substituteHp} HP)">SUB</span>`);
    }
    if (vol.trappedTurns > 0) {
      pills.push('<span class="volatile-pill vol-trap" title="Trapped">TRAP</span>');
    }
    if (vol.disabledTurns > 0) {
      pills.push('<span class="volatile-pill vol-dis" title="Move Disabled">DIS</span>');
    }
    if (vol.mist > 0) {
      pills.push('<span class="volatile-pill vol-mist" title="Mist">MIST</span>');
    }
    if (vol.semiInvuln === 'fly') {
      pills.push('<span class="volatile-pill vol-invuln" title="Flying High">FLY</span>');
    } else if (vol.semiInvuln === 'dig') {
      pills.push('<span class="volatile-pill vol-invuln" title="Underground">DIG</span>');
    }
    if (pills.length === 0) return '';
    return `<div class="volatile-row">${pills.join('')}</div>`;
  }

  _renderPartyBallsHtml(team, label = '') {
    const list = Array.isArray(team) ? team.slice(0, 6) : [];
    const slots = Array.from({ length: 6 }, (_, i) => {
      const m = list[i];
      if (!m) {
        return '<span class="pkred-ball-slot is-empty" title="Empty"></span>';
      }
      if (m.hp <= 0) {
        return '<span class="pkred-ball-slot is-fainted" title="Fainted"></span>';
      }
      if (m.status) {
        return `<span class="pkred-ball-slot is-status" title="Status: ${String(m.status).toUpperCase()}"></span>`;
      }
      return '<span class="pkred-ball-slot is-healthy" title="Healthy"></span>';
    }).join('');
    return `<div class="pkred-party-balls">${label ? `<span class="pkred-balls-label">${label}</span>` : ''}<div class="pkred-balls-row">${slots}</div></div>`;
  }

  _renderLevelUpBoxHtml(box) {
    if (!box) return '';
    const s = box.stats || {};
    const d = box.deltas || {};
    const specialDelta = Math.max(d.spAtk || 0, d.spDef || 0);
    const specialTotal = s.spAtk ?? s.spDef ?? 0;
    const rows = [
      ['ATTACK', d.atk || 0, s.atk ?? 0],
      ['DEFENSE', d.def || 0, s.def ?? 0],
      ['SPEED', d.spd || 0, s.spd ?? 0],
      ['SPECIAL', specialDelta, specialTotal],
      ['MAX HP', d.maxHp || 0, s.maxHp ?? 0],
    ];
    return `
      <div class="pkred-levelup-box" aria-live="polite">
        <div class="pkred-levelup-head">
          <span>${String(box.name || '').toUpperCase()}</span>
          <span>:L${box.level ?? ''}</span>
        </div>
        <div class="pkred-levelup-rows">
          ${rows
            .map(
              ([label, delta, total]) => `
            <div class="pkred-levelup-row">
              <span>${label}</span>
              <span class="pkred-levelup-delta">+${delta}</span>
              <span class="pkred-levelup-total">${total}</span>
            </div>`
            )
            .join('')}
        </div>
      </div>
    `;
  }

  _effectivenessHint(move, opponent) {
    if (move.category === 'status' || !move.power) {
      return { text: 'STATUS', cls: 'eff-status' };
    }
    const defTypes = Array.isArray(opponent.types) && opponent.types.length ? opponent.types : [opponent.type];
    const mult = getTypeEffectiveness(move.type, defTypes);
    if (mult === 0) return { text: '0x IMMUNE', cls: 'eff-immune' };
    if (mult >= 2) return { text: `${mult}x SUPER`, cls: 'eff-super' };
    if (mult > 1.05) return { text: `${mult}x SUPER`, cls: 'eff-super' };
    if (mult <= 0.45) return { text: `${mult}x WEAK`, cls: 'eff-weak' };
    if (mult < 0.95) return { text: `${mult}x RESIST`, cls: 'eff-resist' };
    return { text: '1x NORMAL', cls: 'eff-neutral' };
  }

  _categoryBadge(move) {
    const cat = move?.category;
    if (cat === 'special') {
      return '<span class="move-cat-badge cat-spec">SPEC</span>';
    }
    if (cat === 'status' || !move?.power) {
      return '<span class="move-cat-badge cat-stat">STAT</span>';
    }
    return '<span class="move-cat-badge cat-phys">PHYS</span>';
  }

  _renderMoveDetailHtml(move, opp) {
    if (!move) {
      return '<div class="muted">Select a move</div>';
    }
    const tc = TYPE_COLORS[move.type] || TYPE_COLORS.Normal;
    const ppCur = move.isStruggle ? '--' : move.pp ?? move.maxPp ?? 15;
    const ppMax = move.isStruggle ? '--' : move.maxPp ?? 15;
    const eff = this._effectivenessHint(move, opp);
    const catBadge = this._categoryBadge(move);
    return `
      <div class="pkred-move-detail-top">
        <span class="type-pill" style="background:${tc.bg};color:${tc.text}">${move.type}</span>
        ${catBadge}
        <span class="eff-tag ${eff.cls}">${eff.text}</span>
      </div>
      <div class="pkred-move-detail-meta">
        <span>PP ${ppCur}/${ppMax}</span>
        <span>${move.power ? `PWR ${move.power}` : 'STATUS'}</span>
        <span>ACC ${move.isStruggle ? '--' : move.accuracy ? `${move.accuracy}%` : '--'}</span>
      </div>
    `;
  }

  _canUseMedicineOn(item, creature, { isActive = false, playerVolatiles = null } = {}) {
    if (!item || !creature) return false;
    if (item.revive) return creature.hp <= 0;
    if (creature.hp <= 0) return false;
    const hasConf = Boolean(isActive && (playerVolatiles?.confused ?? 0) > 0);
    if (item.fullRestore || (item.curesStatus && item.heal)) {
      return creature.hp < creature.maxHp || Boolean(creature.status) || hasConf;
    }
    if (item.curesStatus) return Boolean(creature.status) || hasConf;
    if (item.curesStatusType) {
      return (
        creature.status === item.curesStatusType ||
        (item.curesStatusType === 'poison' && creature.status === 'toxic')
      );
    }
    if (item.restorePp) {
      return (
        Array.isArray(creature.moves) &&
        creature.moves.some((m) => (m.pp ?? m.maxPp ?? 15) < (m.maxPp ?? 15))
      );
    }
    if (item.heal) return creature.hp < creature.maxHp;
    return false;
  }

  _typeTintInfo(moveType) {
    const tc = TYPE_COLORS[moveType] || TYPE_COLORS.Normal;
    const hexNum = typeof tc.glow === 'number' ? tc.glow : 0xf8f8f0;
    const hexStr = `#${hexNum.toString(16).padStart(6, '0')}`;
    const r = (hexNum >> 16) & 255;
    const g = (hexNum >> 8) & 255;
    const b = hexNum & 255;
    return { hexStr, rgb: `${r}, ${g}, ${b}` };
  }

  _renderImpactFlashHtml() {
    const f = this._activeImpactFlash;
    if (!f) return '';
    const durationMs = f.cls === 'is-crit-flash' ? 480 : f.cls === 'is-super-flash' ? 440 : 360;
    const elapsed = Math.max(0, Date.now() - f.ts);
    if (elapsed >= durationMs) return '';
    return `<div class="battle-impact-flash ${f.cls}" style="--impact-rgb:${f.rgb};animation-delay:-${elapsed}ms" aria-hidden="true"></div>`;
  }

  _renderHitPopup(targetKey, targetMon = null) {
    const p = this._activePopups[targetKey];
    if (!p) return '';
    const elapsed = Math.max(0, Date.now() - p.ts);
    if (elapsed >= 1050) return '';
    const isImmune = p.eff === 0;
    const isSuper = !isImmune && p.eff > 1.05;
    const isOhko =
      !isImmune &&
      Boolean(
        p.isOhko ||
        p.ohko ||
        (targetMon &&
          Number(targetMon.maxHp) > 0 &&
          Number(p.dmg) >= Number(targetMon.maxHp) &&
          Number(targetMon.hp) <= 0)
      );
    const tint = this._typeTintInfo(p.moveType);
    const cls = [
      'dmg-popup',
      isOhko ? 'is-ko' : '',
      p.crit ? 'is-crit' : '',
      isImmune ? 'is-immune' : isSuper ? 'is-super' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const joeBadgeHtml = isOhko
      ? '<span class="dmg-ko-tag">JOE-KO!</span>'
      : p.crit
      ? '<span class="dmg-crit-tag">J-CRIT!</span>'
      : '';
    return `
      <div class="${cls}" data-popup-target="${targetKey}" data-hit-ts="${p.ts}" style="--dmg-glow:${tint.hexStr};--dmg-rgb:${tint.rgb};animation-delay:-${elapsed}ms">
        ${joeBadgeHtml}
        ${isSuper ? '<span class="dmg-super-tag">SUPER EFFECTIVE!</span>' : ''}
        <span class="dmg-num">${isImmune ? 'IMMUNE!' : `-${p.dmg}`}</span>
      </div>
    `;
  }

  _computeStructureKey(state, player, opp, party, isTrainer, isLegendary, movesList, allOutOfPp) {
    const shiftPrompt = state.shiftPrompt;
    const playerId = `${player.uid || ''}:${player.speciesId || player.id || ''}:${player.name || ''}:${player.nickname || ''}`;
    const oppId = `${opp.uid || ''}:${opp.speciesId || opp.id || ''}:${opp.name || ''}:${opp.nickname || ''}`;
    const trainerLabel = isTrainer ? (state.trainerName || state.trainer?.name || 'TRAINER') : '';
    let subKey = this.subMenu;
    if (shiftPrompt) {
      subKey = `shift:${shiftPrompt.forced ? 'forced:' : ''}${this.shiftPicking ? 'pick' : 'ask'}:${shiftPrompt.trainerName || ''}:${shiftPrompt.nextSpeciesName || ''}:${shiftPrompt.nextLevel || ''}`;
      if (this.shiftPicking) {
        const partyKey = Array.isArray(party)
          ? party.map((c) => `${c.uid || ''}:${c.speciesId || c.id || ''}:${getDisplayName(c)}`).join(',')
          : '';
        subKey += `:${partyKey}`;
      }
    } else if (this.subMenu === 'fight') {
      subKey = allOutOfPp
        ? 'fight:struggle'
        : `fight:${movesList.map((m) => m.name || m.id || '').join('|')}`;
    } else if (this.subMenu === 'switch') {
      const partyKey = Array.isArray(party)
        ? party.map((c) => `${c.uid || ''}:${c.speciesId || c.id || ''}:${getDisplayName(c)}`).join(',')
        : '';
      subKey = `switch:${partyKey}`;
    } else if (this.subMenu === 'bag') {
      subKey = `bag:${this.bagTab}:${this.pendingMedicineId || ''}`;
      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const partyKey = Array.isArray(party)
          ? party.map((c) => `${c.uid || ''}:${c.speciesId || c.id || ''}:${getDisplayName(c)}`).join(',')
          : '';
        subKey += `:${partyKey}`;
      }
    }
    return [
      subKey,
      state.phase || '',
      isTrainer ? '1' : '0',
      isLegendary ? '1' : '0',
      trainerLabel,
      playerId,
      oppId,
    ].join('||');
  }

  _patchHtml(cacheKey, selector, html, useDisplayContents = false) {
    if (this._patchCache[cacheKey] === html) return;
    this._patchCache[cacheKey] = html;
    const node = this._getRef(selector);
    if (!node) return;
    node.innerHTML = html;
    if (useDisplayContents) {
      node.style.display = html ? 'contents' : 'none';
    }
  }

  _patchText(selector, text) {
    const cacheKey = `text:${selector}`;
    if (this._patchCache[cacheKey] === text) return;
    this._patchCache[cacheKey] = text;
    const node = this._getRef(selector);
    if (node && node.textContent !== text) {
      node.textContent = text;
    }
  }

  _patchPartyButtons(selector, party, player, busy, allowWhenBusy = false, med = null, playerVolatiles = null) {
    const btns = this.el.querySelectorAll(selector);
    btns.forEach((btn, idx) => {
      const c = party[idx];
      if (!c) return;
      const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
      let disabled = false;
      let suffix = '';
      if (med) {
        const isActive = c === player || Boolean(player?.uid && c.uid === player.uid);
        const ok = this._canUseMedicineOn(med, c, { isActive, playerVolatiles });
        disabled = Boolean(busy || !ok);
        suffix = c.hp <= 0 ? ' (FAINTED)' : '';
      } else {
        const isCurrent = c === player || c.uid === player.uid;
        disabled = Boolean((!allowWhenBusy && busy) || c.hp <= 0 || isCurrent);
        suffix = isCurrent ? ' (ACTIVE)' : c.hp <= 0 ? ' (FAINTED)' : '';
      }
      if (btn.disabled !== disabled) btn.disabled = disabled;

      const statusHost = btn.querySelector('[data-role="party-status"]');
      if (statusHost) {
        const statusHtml = this._renderStatusPill(c);
        if (statusHost.dataset.lastHtml !== statusHtml) {
          statusHost.dataset.lastHtml = statusHtml;
          statusHost.innerHTML = statusHtml;
          statusHost.style.display = statusHtml ? 'contents' : 'none';
        }
      }
      const lvlEl = btn.querySelector('[data-role="party-level"]');
      const lvlText = `:L${c.level}`;
      if (lvlEl && lvlEl.textContent !== lvlText) lvlEl.textContent = lvlText;

      const fillEl = btn.querySelector('[data-role="party-hp-fill"]');
      if (fillEl) {
        const nextClass = `hp-mini-fill ${this._hpClass(pct)}`;
        if (fillEl.className !== nextClass) fillEl.className = nextClass;
        const nextWidth = `${pct}%`;
        if (fillEl.style.width !== nextWidth) fillEl.style.width = nextWidth;
      }
      const hpTextEl = btn.querySelector('[data-role="party-hp-text"]');
      const hpText = `${c.hp}/${c.maxHp} HP${suffix}`;
      if (hpTextEl && hpTextEl.textContent !== hpText) hpTextEl.textContent = hpText;
    });
  }

  _patchInPlace({
    state,
    party,
    bag,
    player,
    opp,
    busy,
    log,
    shiftPrompt,
    isTrainer,
    oppPct,
    playerPct,
    isPlayerLowHp,
    xpPct,
    trainerBallsHtml,
    playerBallsHtml,
    levelUpBoxHtml,
    stageBadges,
    movesList,
    disabledMoveIdx,
    allOutOfPp,
    enemyHitShake,
    enemyShakeElapsed,
    playerHitShake,
    playerShakeElapsed,
    playerNameUpper,
  }) {
    const impactKey = this._activeImpactFlash
      ? `${this._activeImpactFlash.cls}:${this._activeImpactFlash.ts}`
      : '';
    if (this._patchCache.impactKey !== impactKey) {
      this._patchCache.impactKey = impactKey;
      const host = this._getRef('[data-role="impact-flash-host"]');
      if (host) {
        const html = this._renderImpactFlashHtml();
        host.innerHTML = html;
        host.style.display = html ? 'contents' : 'none';
      }
    }

    const enemyPopupKey = this._activePopups.enemy ? String(this._activePopups.enemy.ts) : '';
    if (this._patchCache.enemyPopupKey !== enemyPopupKey) {
      this._patchCache.enemyPopupKey = enemyPopupKey;
      const host = this._getRef('[data-role="enemy-popup-host"]');
      if (host) {
        const html = this._renderHitPopup('enemy', opp);
        host.innerHTML = html;
        host.style.display = html ? 'contents' : 'none';
      }
    }

    const playerPopupKey = this._activePopups.player ? String(this._activePopups.player.ts) : '';
    if (this._patchCache.playerPopupKey !== playerPopupKey) {
      this._patchCache.playerPopupKey = playerPopupKey;
      const host = this._getRef('[data-role="player-popup-host"]');
      if (host) {
        const html = this._renderHitPopup('player', player);
        host.innerHTML = html;
        host.style.display = html ? 'contents' : 'none';
      }
    }

    const enemyBox = this._getRef('[data-role="enemy-box"]');
    if (enemyBox) {
      const enemyShakeTs = enemyHitShake ? this._activeHitShake.enemy : 0;
      if (this._patchCache.enemyShakeTs !== enemyShakeTs) {
        this._patchCache.enemyShakeTs = enemyShakeTs;
        enemyBox.classList.toggle('is-hit-shake', enemyHitShake);
        enemyBox.style.animationDelay = enemyHitShake ? `-${enemyShakeElapsed}ms` : '';
      }
    }

    const playerBox = this._getRef('[data-role="player-box"]');
    if (playerBox) {
      if (this._patchCache.isPlayerLowHp !== isPlayerLowHp) {
        this._patchCache.isPlayerLowHp = isPlayerLowHp;
        playerBox.classList.toggle('low-hp-pulse', isPlayerLowHp);
      }
      const playerShakeTs = playerHitShake ? this._activeHitShake.player : 0;
      if (this._patchCache.playerShakeTs !== playerShakeTs) {
        this._patchCache.playerShakeTs = playerShakeTs;
        playerBox.classList.toggle('is-hit-shake', playerHitShake);
        playerBox.style.animationDelay = playerHitShake ? `-${playerShakeElapsed}ms` : '';
      }
    }

    this._patchHtml('enemyBallsHtml', '[data-role="enemy-balls-host"]', trainerBallsHtml, true);
    this._patchHtml('playerBallsHtml', '[data-role="player-balls-host"]', playerBallsHtml, true);
    this._patchHtml('levelUpBoxHtml', '[data-role="levelup-host"]', levelUpBoxHtml, true);

    const enemyStatusHtml = this._renderStatusPill(opp);
    this._patchHtml('enemyStatusHtml', '[data-role="enemy-status"]', enemyStatusHtml, true);
    this._patchText('[data-role="enemy-level"]', `:L${opp.level}`);
    this._syncHpDisplay('enemy', opp);
    this._patchHtml('enemyTypesHtml', '[data-role="enemy-types"]', this._renderTypePills(opp));
    this._patchHtml('enemyVolatilesHtml', '[data-role="enemy-volatiles-host"]', this._renderVolatileBadges(state.enemyVolatiles), true);

    const playerStatusHtml = this._renderStatusPill(player);
    this._patchHtml('playerStatusHtml', '[data-role="player-status"]', playerStatusHtml, true);
    this._patchText('[data-role="player-level"]', `:L${player.level}`);
    this._syncHpDisplay('player', player);
    this._patchHtml('playerStagesHtml', '[data-role="player-stages"]', stageBadges);
    const xpFill = this._getRef('[data-role="player-xp-fill"]');
    if (xpFill) {
      const xw = `${xpPct}%`;
      if (this._patchCache.xpWidth !== xw) {
        this._patchCache.xpWidth = xw;
        if (xpFill.style.width !== xw) xpFill.style.width = xw;
      }
    }
    this._patchHtml('playerVolatilesHtml', '[data-role="player-volatiles-host"]', this._renderVolatileBadges(state.playerVolatiles), true);

    if (shiftPrompt) {
      if (this.shiftPicking) {
        this._patchPartyButtons('[data-shift-pick]', party, player, busy, true);
      }
      return;
    }

    if (this.subMenu === 'fight') {
      if (allOutOfPp) {
        const struggleBtn = this._getRef('#btn-battle-struggle');
        if (struggleBtn && struggleBtn.disabled !== Boolean(busy)) {
          struggleBtn.disabled = Boolean(busy);
        }
      } else {
        const moveBtns = this.el.querySelectorAll('.move-btn');
        moveBtns.forEach((btn) => {
          const idx = Number(btn.dataset.move);
          const m = movesList[idx];
          if (!m) return;
          const ppCur = m.pp ?? m.maxPp ?? 15;
          const ppMax = m.maxPp ?? 15;
          const isDisabledMove = disabledMoveIdx !== null && idx === disabledMoveIdx;
          const disabled = Boolean(busy || ppCur <= 0 || isDisabledMove);
          if (btn.disabled !== disabled) btn.disabled = disabled;
          btn.classList.toggle('is-focused', idx === this.focusedMoveIdx);
          const ppEl = btn.querySelector('[data-role="move-pp"]');
          if (ppEl) {
            ppEl.classList.toggle('empty', ppCur === 0 || isDisabledMove);
            const ppText = isDisabledMove ? 'DIS' : `${ppCur}/${ppMax}`;
            if (ppEl.textContent !== ppText) ppEl.textContent = ppText;
          }
        });
      }
      const activeMove = allOutOfPp
        ? { name: 'Struggle', type: 'Normal', category: 'physical', power: 50, isStruggle: true }
        : movesList[this.focusedMoveIdx] || movesList[0];
      const detailHtml = this._renderMoveDetailHtml(activeMove, opp);
      this._patchHtml('moveDetailHtml', '#pkred-move-detail', detailHtml);
      const backBtn = this._getRef('#btn-battle-back');
      if (backBtn && backBtn.disabled !== Boolean(busy)) backBtn.disabled = Boolean(busy);
      return;
    }

    if (this.subMenu === 'switch') {
      // Route through the log state so a still-running typewriter can't overwrite the prompt.
      this._updateBattleLog(log || 'Bring out which Copollamon?', { animate: false });
      const backBtn = this._getRef('#btn-battle-back');
      if (backBtn && backBtn.disabled !== Boolean(busy)) backBtn.disabled = Boolean(busy);
      this._patchPartyButtons('.switch-btn[data-switch]', party, player, busy, false);
      return;
    }

    if (this.subMenu === 'bag') {
      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const med = ITEMS[this.pendingMedicineId];
        this._updateBattleLog(`Use ${med?.name} on which Copollamon?`, { animate: false });
        this._patchPartyButtons('[data-med-target]', party, player, busy, false, med, state.playerVolatiles);
      } else {
        this.el.querySelectorAll('[data-battle-item]').forEach((btn) => {
          const itemId = btn.dataset.battleItem;
          const item = ITEMS[itemId];
          const isFlute = itemId === 'poke_flute';
          const count = bag[itemId] ?? 0;
          const disabled = Boolean(
            busy ||
              (!isFlute && count <= 0) ||
              (this.bagTab === 'balls' && isTrainer) ||
              (item?.escapeWild && isTrainer)
          );
          if (btn.disabled !== disabled) btn.disabled = disabled;
          const qtyEl = btn.querySelector('[data-role="bag-qty"]');
          const qtyText = isFlute ? 'KEY' : `x${count}`;
          if (qtyEl && qtyEl.textContent !== qtyText) qtyEl.textContent = qtyText;
        });
        const backBtn = this._getRef('#btn-battle-back');
        if (backBtn && backBtn.disabled !== Boolean(busy)) backBtn.disabled = Boolean(busy);
      }
      return;
    }

    const totalBalls =
      (bag.joeball ?? 0) +
      (bag.great_joeball ?? 0) +
      (bag.ultra_joeball ?? 0) +
      (bag.master_joeball ?? 0) +
      (bag.safari_joeball ?? 0);
    const defaultPrompt = `What will ${playerNameUpper} do?`;
    this._updateBattleLog(log || defaultPrompt, {
      animate: Boolean(busy && log),
      showCaret: Boolean(state.awaitingInput || (busy && log)),
    });

    const fightBtn = this._getRef('#btn-battle-fight');
    if (fightBtn && fightBtn.disabled !== Boolean(busy)) fightBtn.disabled = Boolean(busy);
    const switchBtn = this._getRef('#btn-battle-switch');
    const switchDisabled = Boolean(busy || party.length < 2);
    if (switchBtn && switchBtn.disabled !== switchDisabled) switchBtn.disabled = switchDisabled;
    const bagBtn = this._getRef('#btn-battle-bag');
    if (bagBtn) {
      if (bagBtn.disabled !== Boolean(busy)) bagBtn.disabled = Boolean(busy);
      const bagTitle = `${totalBalls} Joeballs`;
      if (bagBtn.title !== bagTitle) bagBtn.title = bagTitle;
    }
    const runBtn = this._getRef('#btn-battle-run');
    const runDisabled = Boolean(busy || isTrainer);
    if (runBtn && runBtn.disabled !== runDisabled) runBtn.disabled = runDisabled;
  }

  render(state, party = this.lastParty, bagOrBalls = this.lastBag) {
    if (!state || !state.player) return;
    const opp = state.opponent || state.wild;
    if (!opp) return;

    if (state.textSpeed) this.textSpeed = state.textSpeed;
    this.lastState = state;
    this.lastParty = party;
    const bag = this._normalizeBag(bagOrBalls);
    this.lastBag = bag;

    const blackoutFade = Boolean(state.blackoutFade);
    if (this._lastBlackoutFade !== blackoutFade) {
      this._lastBlackoutFade = blackoutFade;
      this.el.classList.toggle('is-blackout-fade', blackoutFade);
    }
    const blackoutFull = Boolean(state.blackoutFull);
    if (this._lastBlackoutFull !== blackoutFull) {
      this._lastBlackoutFull = blackoutFull;
      this.el.classList.toggle('is-blackout-full', blackoutFull);
    }

    if (state.hitEvent && state.hitEvent.ts && state.hitEvent.ts !== this._lastHitTs) {
      this._lastHitTs = state.hitEvent.ts;
      const targetKey = state.hitEvent.target === 'player' ? 'player' : 'enemy';
      this._activePopups[targetKey] = { ...state.hitEvent };
      if (this._popupTimers[targetKey]) {
        clearTimeout(this._popupTimers[targetKey]);
      }
      this._popupTimers[targetKey] = setTimeout(() => {
        this._activePopups[targetKey] = null;
        this._popupTimers[targetKey] = null;
        const node = this.el.querySelector(`.dmg-popup[data-popup-target="${targetKey}"]`);
        if (node) node.remove();
      }, 1050);

      const isImmuneHit = state.hitEvent.eff === 0;
      const isSuperHit = !isImmuneHit && state.hitEvent.eff > 1.05;
      const isCritHit = Boolean(state.hitEvent.crit);
      const dmgVal = Number(state.hitEvent.dmg) || 0;

      if (!isImmuneHit && dmgVal > 0) {
        const targetMon = targetKey === 'player' ? state.player : opp;
        const heavyThreshold = Math.max(12, Math.round((targetMon?.maxHp || 100) * 0.2));
        if (isCritHit || isSuperHit || dmgVal >= heavyThreshold) {
          const flashCls = isCritHit
            ? 'is-crit-flash'
            : isSuperHit
            ? 'is-super-flash'
            : 'is-heavy-flash';
          const flashMs = isCritHit ? 480 : isSuperHit ? 440 : 360;
          const tint = this._typeTintInfo(state.hitEvent.moveType);
          this._activeImpactFlash = { cls: flashCls, rgb: tint.rgb, ts: Date.now() };
          if (this._impactFlashTimer) clearTimeout(this._impactFlashTimer);
          this._impactFlashTimer = setTimeout(() => {
            this._activeImpactFlash = null;
            this._impactFlashTimer = null;
            const flashNode = this.el.querySelector('.battle-impact-flash');
            if (flashNode) flashNode.remove();
          }, flashMs);
        }

        this._activeHitShake[targetKey] = Date.now();
        if (this._hitShakeTimers[targetKey]) clearTimeout(this._hitShakeTimers[targetKey]);
        this._hitShakeTimers[targetKey] = setTimeout(() => {
          this._activeHitShake[targetKey] = 0;
          this._hitShakeTimers[targetKey] = null;
          const cardSel = targetKey === 'player' ? '[data-role="player-box"]' : '[data-role="enemy-box"]';
          this._getRef(cardSel)?.classList.remove('is-hit-shake');
        }, 380);
      }
    }

    if (!state.shiftPrompt) {
      this.shiftPicking = false;
    } else if (state.shiftPrompt.forced) {
      // Replacing a fainted creature: go straight to the party picker, no way to back out.
      this.shiftPicking = true;
    }

    const { player, busy, log, shiftPrompt } = state;
    const mode = state.mode || (state.trainer ? 'trainer' : 'wild');
    const isTrainer = mode === 'trainer';
    const isLegendary = mode === 'legendary';

    const oppPct = Math.max(0, Math.round((opp.hp / opp.maxHp) * 100));
    const playerPct = Math.max(0, Math.round((player.hp / player.maxHp) * 100));
    const isPlayerLowHp = player.hp > 0 && player.maxHp > 0 && player.hp / player.maxHp < 0.2;
    const xpPct = player.nextXp ? Math.min(100, Math.round((player.xp / player.nextXp) * 100)) : 0;

    // Trainer & Player Joeball indicators (healthy / status / fainted / empty)
    let trainerBallsHtml = '';
    if (isTrainer) {
      const team = state.trainerTeam || state.opponentTeam;
      const tName = (state.trainerName || state.trainer?.name || 'TRAINER').toUpperCase();
      if (Array.isArray(team) && team.length > 0) {
        trainerBallsHtml = this._renderPartyBallsHtml(team, tName);
      } else if (typeof state.trainerRemaining === 'number' && typeof state.trainerTotal === 'number') {
        const pseudoTeam = Array.from({ length: state.trainerTotal }, (_, i) => ({
          hp: i < state.trainerRemaining ? 1 : 0,
        }));
        trainerBallsHtml = this._renderPartyBallsHtml(pseudoTeam, tName);
      }
    }
    const playerBallsHtml = Array.isArray(party) && party.length > 0 ? this._renderPartyBallsHtml(party) : '';
    const levelUpBoxHtml = this._renderLevelUpBoxHtml(state.levelUpBox);

    const oppNameUpper = (
      isLegendary
        ? `LEGENDARY ${getDisplayName(opp)}`
        : isTrainer
        ? getDisplayName(opp)
        : `WILD ${getDisplayName(opp)}`
    ).toUpperCase();

    const playerNameUpper = getDisplayName(player).toUpperCase();

    const stageBadges = [
      player.atkStage ? `ATK ${player.atkStage > 0 ? '+' : ''}${player.atkStage}` : '',
      player.defStage ? `DEF ${player.defStage > 0 ? '+' : ''}${player.defStage}` : '',
      player.spAtkStage ? `SPA ${player.spAtkStage > 0 ? '+' : ''}${player.spAtkStage}` : '',
      player.spDefStage ? `SPD ${player.spDefStage > 0 ? '+' : ''}${player.spDefStage}` : '',
      player.spdStage ? `SPE ${player.spdStage > 0 ? '+' : ''}${player.spdStage}` : '',
      player.accStage ? `ACC ${player.accStage > 0 ? '+' : ''}${player.accStage}` : '',
      player.evaStage ? `EVA ${player.evaStage > 0 ? '+' : ''}${player.evaStage}` : '',
    ]
      .filter(Boolean)
      .map((s) => `<span class="stage-pill">${s}</span>`)
      .join('');

    const movesList = Array.isArray(player.moves) ? player.moves : [];
    const disabledMoveIdx =
      state.playerVolatiles?.disabledTurns > 0 ? state.playerVolatiles.disabledMoveIndex : null;
    const allOutOfPp =
      movesList.length > 0 &&
      movesList.every(
        (m, idx) =>
          (disabledMoveIdx !== null && idx === disabledMoveIdx) || (m.pp ?? m.maxPp ?? 15) <= 0
      );
    if (this.focusedMoveIdx < 0 || this.focusedMoveIdx >= movesList.length) {
      this.focusedMoveIdx = 0;
    }

    const nowMs = Date.now();
    const enemyShakeElapsed = this._activeHitShake.enemy ? nowMs - this._activeHitShake.enemy : 9999;
    const playerShakeElapsed = this._activeHitShake.player ? nowMs - this._activeHitShake.player : 9999;
    const enemyHitShake = enemyShakeElapsed >= 0 && enemyShakeElapsed < 380;
    const playerHitShake = playerShakeElapsed >= 0 && playerShakeElapsed < 380;

    const structureKey = this._computeStructureKey(
      state,
      player,
      opp,
      party,
      isTrainer,
      isLegendary,
      movesList,
      allOutOfPp
    );

    if (
      this._domStructureKey === structureKey &&
      this._getRef('.pkred-bottom-frame')
    ) {
      this._patchInPlace({
        state,
        party,
        bag,
        player,
        opp,
        busy,
        log,
        shiftPrompt,
        isTrainer,
        oppPct,
        playerPct,
        isPlayerLowHp,
        xpPct,
        trainerBallsHtml,
        playerBallsHtml,
        levelUpBoxHtml,
        stageBadges,
        movesList,
        disabledMoveIdx,
        allOutOfPp,
        enemyHitShake,
        enemyShakeElapsed,
        playerHitShake,
        playerShakeElapsed,
        playerNameUpper,
      });
      this._applyKbFocus();
      return;
    }

    const renderPartyButtons = (attrName, allowWhenBusy = false) =>
      party
        .map((c, idx) => {
          const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
          const isCurrent = c === player || c.uid === player.uid;
          const disabled = (!allowWhenBusy && busy) || c.hp <= 0 || isCurrent;
          const statusHtml = this._renderStatusPill(c);
          return `
            <button class="switch-btn" ${attrName}="${idx}" ${disabled ? 'disabled' : ''}>
              <div class="switch-top">
                <strong>${getDisplayName(c).toUpperCase()}</strong>
                <span data-role="party-status" style="display:${statusHtml ? 'contents' : 'none'}">${statusHtml}</span>
                <span data-role="party-level">:L${c.level}</span>
              </div>
              <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" data-role="party-hp-fill" style="width:${pct}%"></div></div>
              <div class="muted" data-role="party-hp-text">${c.hp}/${c.maxHp} HP${isCurrent ? ' (ACTIVE)' : c.hp <= 0 ? ' (FAINTED)' : ''}</div>
            </button>
          `;
        })
        .join('');

    let bottomFrameInnerHtml = '';
    let activeMove = null;

    if (shiftPrompt) {
      if (this.shiftPicking) {
        bottomFrameInnerHtml = `
          <div class="pkred-subpanel">
            <div class="pkred-subhead">
              <div class="shift-prompt-text">${shiftPrompt.forced ? 'Choose the next Copollamon' : 'Choose a Copollamon to send out'} against ${shiftPrompt.nextSpeciesName}:</div>
              ${
                shiftPrompt.forced
                  ? ''
                  : `<div class="battle-actions-row">
                <button class="action-btn secondary" id="btn-shift-back">BACK</button>
                <button class="action-btn ghost" id="btn-shift-keep">KEEP FIGHTING</button>
              </div>`
              }
            </div>
            <div class="switch-grid">${renderPartyButtons('data-shift-pick', true)}</div>
          </div>
        `;
      } else {
        bottomFrameInnerHtml = `
          <div class="pkred-split">
            <div class="pkred-left-pane">
              <p class="pkred-battle-log" data-role="battle-log">${shiftPrompt.trainerName} is about to send out ${shiftPrompt.nextSpeciesName}${shiftPrompt.nextLevel ? ` (:L${shiftPrompt.nextLevel})` : ''}! Will you switch Copollamons?</p>
            </div>
            <div class="pkred-right-pane">
              <button class="pkred-cmd-btn" id="btn-shift-switch"><span class="pkred-cursor">&#9654;</span> SWITCH</button>
              <button class="pkred-cmd-btn" id="btn-shift-keep"><span class="pkred-cursor">&#9654;</span> KEEP FIGHTING</button>
            </div>
          </div>
        `;
      }
    } else if (this.subMenu === 'fight') {
      const movesHtml = allOutOfPp
        ? `<button class="struggle-btn" id="btn-battle-struggle" ${busy ? 'disabled' : ''}>&#9654; STRUGGLE (0 PP FALLBACK)</button>`
        : movesList
            .map((m, idx) => {
              const ppCur = m.pp ?? m.maxPp ?? 15;
              const ppMax = m.maxPp ?? 15;
              const isDisabledMove = disabledMoveIdx !== null && idx === disabledMoveIdx;
              const disabled = busy || ppCur <= 0 || isDisabledMove;
              const focused = idx === this.focusedMoveIdx ? 'is-focused' : '';
              return `
                <button class="move-btn ${focused}" data-move="${idx}" ${disabled ? 'disabled' : ''}>
                  <span class="pkred-cursor">&#9654;</span>
                  <span class="move-name">${m.name}</span>
                  <span class="move-pp-mini ${ppCur === 0 || isDisabledMove ? 'empty' : ''}" data-role="move-pp">${isDisabledMove ? 'DIS' : `${ppCur}/${ppMax}`}</span>
                </button>
              `;
            })
            .join('');

      activeMove = allOutOfPp
        ? { name: 'Struggle', type: 'Normal', category: 'physical', power: 50, isStruggle: true }
        : movesList[this.focusedMoveIdx] || movesList[0];

      bottomFrameInnerHtml = `
        <div class="pkred-split">
          <div class="pkred-left-pane">
            <div class="pkred-moves-list">${movesHtml}</div>
          </div>
          <div class="pkred-right-pane">
            <div class="pkred-move-detail" id="pkred-move-detail">
              ${this._renderMoveDetailHtml(activeMove, opp)}
            </div>
            <div class="battle-actions-row">
              <button class="pkred-back-btn" id="btn-battle-back" ${busy ? 'disabled' : ''}>BACK (ESC)</button>
            </div>
          </div>
        </div>
      `;
    } else if (this.subMenu === 'switch') {
      bottomFrameInnerHtml = `
        <div class="pkred-subpanel">
          <div class="pkred-subhead">
            <p class="pkred-battle-log" data-role="battle-log">${log || 'Bring out which Copollamon?'}</p>
            <button class="pkred-back-btn" id="btn-battle-back" ${busy ? 'disabled' : ''}>BACK (ESC)</button>
          </div>
          <div class="switch-grid">${renderPartyButtons('data-switch')}</div>
        </div>
      `;
    } else if (this.subMenu === 'bag') {
      const ballItems = ITEM_LIST.filter((i) => i.category === 'ball');
      const medItems = ITEM_LIST.filter(
        (i) =>
          (i.category === 'medicine' || i.category === 'battle') &&
          !i.rareCandy &&
          !i.repelSteps &&
          (i.heal || i.revive || i.curesStatus || i.curesStatusType || i.restorePp || i.battleStat || i.escapeWild)
      );
      if ((state.hasPokeFlute || (bag.poke_flute ?? 0) > 0) && ITEMS.poke_flute) {
        medItems.push(ITEMS.poke_flute);
      }

      let bagBodyHtml = '';
      if (this.bagTab === 'medicine' && this.pendingMedicineId) {
        const med = ITEMS[this.pendingMedicineId];
        const targetBtns = party
          .map((c, idx) => {
            const isActive = c === player || Boolean(player?.uid && c.uid === player.uid);
            const ok = this._canUseMedicineOn(med, c, {
              isActive,
              playerVolatiles: state.playerVolatiles,
            });
            const pct = Math.max(0, Math.round((c.hp / c.maxHp) * 100));
            const statusHtml = this._renderStatusPill(c);
            return `
              <button class="switch-btn" data-med-target="${idx}" ${busy || !ok ? 'disabled' : ''}>
                <div class="switch-top">
                  <strong>${getDisplayName(c).toUpperCase()}</strong>
                  <span data-role="party-status" style="display:${statusHtml ? 'contents' : 'none'}">${statusHtml}</span>
                  <span data-role="party-level">:L${c.level}</span>
                </div>
                <div class="hp-mini-track"><div class="hp-mini-fill ${this._hpClass(pct)}" data-role="party-hp-fill" style="width:${pct}%"></div></div>
                <div class="muted" data-role="party-hp-text">${c.hp}/${c.maxHp} HP${c.hp <= 0 ? ' (FAINTED)' : ''}</div>
              </button>
            `;
          })
          .join('');
        bagBodyHtml = `
          <div class="pkred-subhead">
            <p class="pkred-battle-log" data-role="battle-log">Use ${med?.name} on which Copollamon?</p>
            <button class="mini-btn" id="btn-cancel-med-target">ITEMS</button>
          </div>
          <div class="switch-grid">${targetBtns}</div>
        `;
      } else {
        const activeList = this.bagTab === 'balls' ? ballItems : medItems;
        const itemBtns = activeList
          .map((item) => {
            const isFlute = item.id === 'poke_flute';
            const count = bag[item.id] ?? 0;
            const disabled =
              busy ||
              (!isFlute && count <= 0) ||
              (this.bagTab === 'balls' && isTrainer) ||
              (item.escapeWild && isTrainer);
            return `
              <button class="battle-item-btn" data-battle-item="${item.id}" ${disabled ? 'disabled' : ''}>
                <div class="battle-item-top">
                  <strong>${item.name.toUpperCase()}</strong>
                  <span class="bag-qty" data-role="bag-qty">${isFlute ? 'KEY' : `x${count}`}</span>
                </div>
                <div class="muted">${item.category === 'ball' ? `${item.catchMult}x Catch` : item.desc}</div>
              </button>
            `;
          })
          .join('');

        bagBodyHtml = `
          <div class="pkred-subhead">
            <div class="battle-bag-tabs">
              <button class="mini-tab ${this.bagTab === 'balls' ? 'active' : ''}" id="tab-battle-balls">JOEBALLS</button>
              <button class="mini-tab ${this.bagTab === 'medicine' ? 'active' : ''}" id="tab-battle-meds">MEDICINE</button>
              ${isTrainer && this.bagTab === 'balls' ? `<span class="muted">Can't catch trainer creatures!</span>` : ''}
            </div>
            <button class="pkred-back-btn" id="btn-battle-back" ${busy ? 'disabled' : ''}>BACK (ESC)</button>
          </div>
          <div class="moves-grid">${itemBtns}</div>
        `;
      }
      bottomFrameInnerHtml = `<div class="pkred-subpanel">${bagBodyHtml}</div>`;
    } else {
      const totalBalls =
        (bag.joeball ?? 0) +
        (bag.great_joeball ?? 0) +
        (bag.ultra_joeball ?? 0) +
        (bag.master_joeball ?? 0) +
        (bag.safari_joeball ?? 0);
      const defaultPrompt = `What will ${playerNameUpper} do?`;
      bottomFrameInnerHtml = `
        <div class="pkred-split">
          <div class="pkred-left-pane">
            <p class="pkred-battle-log" data-role="battle-log">${log || defaultPrompt}</p>
          </div>
          <div class="pkred-right-pane">
            <div class="battle-root-grid">
              <button class="pkred-cmd-btn fight" id="btn-battle-fight" ${busy ? 'disabled' : ''}>
                <span class="pkred-cursor">&#9654;</span> FIGHT
              </button>
              <button class="pkred-cmd-btn team" id="btn-battle-switch" ${busy || party.length < 2 ? 'disabled' : ''}>
                <span class="pkred-cursor">&#9654;</span> JOE-TEAM
              </button>
              <button class="pkred-cmd-btn bag" id="btn-battle-bag" ${busy ? 'disabled' : ''} title="${totalBalls} Joeballs">
                <span class="pkred-cursor">&#9654;</span> ITEM
              </button>
              <button
                class="pkred-cmd-btn run"
                id="btn-battle-run"
                ${busy || isTrainer ? 'disabled' : ''}
                title="${isTrainer ? 'Cannot run from a Trainer battle!' : 'Escape back to overworld'}"
              >
                <span class="pkred-cursor">&#9654;</span> ${isTrainer ? 'NO RUN' : 'RUN'}
              </button>
            </div>
          </div>
        </div>
      `;
    }

    const impactFlashHtml = this._renderImpactFlashHtml();
    const enemyPopupHtml = this._renderHitPopup('enemy', opp);
    const playerPopupHtml = this._renderHitPopup('player', player);
    const enemyStatusHtml = this._renderStatusPill(opp);
    const playerStatusHtml = this._renderStatusPill(player);
    const enemyTypesHtml = this._renderTypePills(opp);
    const enemyVolatilesHtml = this._renderVolatileBadges(state.enemyVolatiles);
    const playerVolatilesHtml = this._renderVolatileBadges(state.playerVolatiles);

    const oppDisp = this._getDisplayedHp('enemy', opp);
    const playerDisp = this._getDisplayedHp('player', player);

    this._invalidateDomRefs();
    this.el.innerHTML = `
      <div data-role="impact-flash-host" style="display:${impactFlashHtml ? 'contents' : 'none'}">${impactFlashHtml}</div>
      <div class="pkred-hud-top">
        <div class="status-card pkred-enemy-box ${enemyHitShake ? 'is-hit-shake' : ''}" data-role="enemy-box" ${enemyHitShake ? `style="animation-delay:-${enemyShakeElapsed}ms"` : ''}>
          <div data-role="enemy-popup-host" style="display:${enemyPopupHtml ? 'contents' : 'none'}">${enemyPopupHtml}</div>
          <div data-role="enemy-balls-host" style="display:${trainerBallsHtml ? 'contents' : 'none'}">${trainerBallsHtml}</div>
          <div class="pkred-name-row">
            <span class="pkred-mon-name" data-role="enemy-name">${oppNameUpper}</span>
            <span class="pkred-name-right">
              <span data-role="enemy-status" style="display:${enemyStatusHtml ? 'contents' : 'none'}">${enemyStatusHtml}</span>
              <span class="pkred-lvl" data-role="enemy-level">:L${opp.level}</span>
            </span>
          </div>
          <div class="pkred-hp-bar-row">
            <span class="pkred-hp-tag">HP:</span>
            <div class="hp-track"><div class="hp-fill ${this._hpClass(Math.round(oppDisp.pct))}" data-role="enemy-hp-fill" style="width:${oppDisp.pct.toFixed(2)}%"></div></div>
          </div>
          <div class="pkred-hp-numbers">
            <div class="type-row" data-role="enemy-types">${enemyTypesHtml}</div>
            <span class="pkred-hp-val" data-role="enemy-hp-val">${oppDisp.hp}/ ${oppDisp.max}</span>
          </div>
          <div data-role="enemy-volatiles-host" style="display:${enemyVolatilesHtml ? 'contents' : 'none'}">${enemyVolatilesHtml}</div>
        </div>
      </div>

      <div data-role="levelup-host" style="display:${levelUpBoxHtml ? 'contents' : 'none'}">${levelUpBoxHtml}</div>

      <div class="pkred-hud-bottom">
        <div class="pkred-player-row">
          <div class="status-card pkred-player-box ${isPlayerLowHp ? 'low-hp-pulse' : ''} ${playerHitShake ? 'is-hit-shake' : ''}" data-role="player-box" ${playerHitShake ? `style="animation-delay:-${playerShakeElapsed}ms"` : ''}>
            <div data-role="player-popup-host" style="display:${playerPopupHtml ? 'contents' : 'none'}">${playerPopupHtml}</div>
            <div data-role="player-balls-host" style="display:${playerBallsHtml ? 'contents' : 'none'}">${playerBallsHtml}</div>
            <div class="pkred-name-row">
              <span class="pkred-mon-name" data-role="player-name">${playerNameUpper}</span>
              <span class="pkred-name-right">
                <span data-role="player-status" style="display:${playerStatusHtml ? 'contents' : 'none'}">${playerStatusHtml}</span>
                <span class="pkred-lvl" data-role="player-level">:L${player.level}</span>
              </span>
            </div>
            <div class="pkred-hp-bar-row">
              <span class="pkred-hp-tag">HP:</span>
              <div class="hp-track"><div class="hp-fill ${this._hpClass(Math.round(playerDisp.pct))}" data-role="player-hp-fill" style="width:${playerDisp.pct.toFixed(2)}%"></div></div>
            </div>
            <div class="pkred-hp-numbers">
              <div class="stage-row" data-role="player-stages">${stageBadges}</div>
              <span class="pkred-hp-val" data-role="player-hp-val">${playerDisp.hp}/ ${playerDisp.max}</span>
            </div>
            <div class="pkred-exp-row">
              <span class="pkred-exp-tag">EXP</span>
              <div class="xp-mini-track"><div class="xp-mini-fill" data-role="player-xp-fill" style="width:${xpPct}%"></div></div>
            </div>
            <div data-role="player-volatiles-host" style="display:${playerVolatilesHtml ? 'contents' : 'none'}">${playerVolatilesHtml}</div>
          </div>
        </div>

        <div class="pkred-bottom-frame">
          ${bottomFrameInnerHtml}
        </div>
      </div>
    `;

    this._cacheDomRefs();
    this._domStructureKey = structureKey;
    this._patchCache = {
      impactKey: this._activeImpactFlash
        ? `${this._activeImpactFlash.cls}:${this._activeImpactFlash.ts}`
        : '',
      enemyPopupKey: this._activePopups.enemy ? String(this._activePopups.enemy.ts) : '',
      playerPopupKey: this._activePopups.player ? String(this._activePopups.player.ts) : '',
      enemyShakeTs: enemyHitShake ? this._activeHitShake.enemy : 0,
      playerShakeTs: playerHitShake ? this._activeHitShake.player : 0,
      isPlayerLowHp,
      xpWidth: `${xpPct}%`,
      enemyBallsHtml: trainerBallsHtml,
      playerBallsHtml,
      levelUpBoxHtml,
      enemyStatusHtml,
      playerStatusHtml,
      enemyTypesHtml,
      enemyVolatilesHtml,
      playerStagesHtml: stageBadges,
      playerVolatilesHtml,
      moveDetailHtml: activeMove ? this._renderMoveDetailHtml(activeMove, opp) : '',
    };

    this._syncHpDisplay('enemy', opp, { forceDom: true });
    this._syncHpDisplay('player', player, { forceDom: true });
    if (!shiftPrompt && this.subMenu === 'root') {
      const rootLog = log || `What will ${playerNameUpper} do?`;
      this._updateBattleLog(rootLog, {
        animate: Boolean(busy && log),
        showCaret: Boolean(state.awaitingInput || (busy && log)),
        forceDomSync: true,
      });
    }

    this._getRef('.pkred-left-pane')?.addEventListener('click', () => {
      if (this.lastState?.busy && !this.lastState?.shiftPrompt) {
        this._handleAdvanceInput();
      }
    });

    // Root 2x2 menu handlers (always read latest refs from this.lastState / this.lastParty / this.lastBag)
    this.el.querySelector('#btn-battle-fight')?.addEventListener('click', () => {
      const curState = this.lastState;
      const locked = Boolean(
        curState?.playerVolatiles?.chargingMove ||
          curState?.playerVolatiles?.bideTurns > 0 ||
          curState?.playerVolatiles?.rampageTurns > 0
      );
      audio.playSelect();
      if (locked) {
        this.subMenu = 'root';
        this.handlers.onMove?.(0);
        return;
      }
      this.subMenu = 'fight';
      this.render(curState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-battle-bag')?.addEventListener('click', () => {
      const curState = this.lastState;
      const curMode = curState?.mode || (curState?.trainer ? 'trainer' : 'wild');
      audio.playSelect();
      this.subMenu = 'bag';
      this.pendingMedicineId = null;
      this.bagTab = curMode === 'trainer' ? 'medicine' : 'balls';
      this.render(curState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-battle-switch')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'switch';
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-battle-run')?.addEventListener('click', () => {
      const curState = this.lastState;
      const curMode = curState?.mode || (curState?.trainer ? 'trainer' : 'wild');
      if (curMode === 'trainer') return;
      audio.playSelect();
      this.handlers.onRun?.();
    });

    this.el.querySelector('#btn-battle-back')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'root';
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    // Fight moves + focus detail updates
    this.el.querySelector('#btn-battle-struggle')?.addEventListener('click', () => {
      audio.playSelect();
      this.subMenu = 'root';
      this.handlers.onMove?.(-1);
    });

    const moveBtns = this.el.querySelectorAll('.move-btn');
    moveBtns.forEach((btn) => {
      const idx = Number(btn.dataset.move);
      const updateFocus = () => this._setFocusedMove(idx);
      btn.addEventListener('mouseenter', updateFocus);
      btn.addEventListener('focus', updateFocus);
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.subMenu = 'root';
        this.handlers.onMove?.(idx);
      });
    });

    // Bag tabs & items
    this.el.querySelector('#tab-battle-balls')?.addEventListener('click', () => {
      audio.playSelect();
      this.bagTab = 'balls';
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#tab-battle-meds')?.addEventListener('click', () => {
      audio.playSelect();
      this.bagTab = 'medicine';
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-cancel-med-target')?.addEventListener('click', () => {
      audio.playSelect();
      this.pendingMedicineId = null;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelectorAll('[data-battle-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const itemId = btn.dataset.battleItem;
        const item = ITEMS[itemId];
        if (!item) return;
        audio.playSelect();
        if (item.category === 'ball') {
          this.subMenu = 'root';
          this.handlers.onThrowBall?.(itemId);
        } else if (item.category === 'battle' || item.battleStat || item.escapeWild || item.id === 'poke_flute') {
          this.pendingMedicineId = null;
          this.subMenu = 'root';
          this.handlers.onUseItem?.(itemId);
        } else {
          this.pendingMedicineId = itemId;
          this.render(this.lastState, this.lastParty, this.lastBag);
        }
      });
    });

    this.el.querySelectorAll('[data-med-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.pendingMedicineId) return;
        const itemId = this.pendingMedicineId;
        const idx = Number(btn.dataset.medTarget);
        this.pendingMedicineId = null;
        this.subMenu = 'root';
        audio.playSelect();
        this.handlers.onUseItem?.(itemId, idx);
      });
    });

    // Switch party
    this.el.querySelectorAll('.switch-btn[data-switch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.subMenu = 'root';
        this.handlers.onSwitch?.(Number(btn.dataset.switch));
      });
    });

    // Shift-mode switch prompt handlers
    this.el.querySelector('#btn-shift-switch')?.addEventListener('click', () => {
      audio.playSelect();
      this.shiftPicking = true;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-shift-back')?.addEventListener('click', () => {
      audio.playSelect();
      this.shiftPicking = false;
      this.render(this.lastState, this.lastParty, this.lastBag);
    });

    this.el.querySelector('#btn-shift-keep')?.addEventListener('click', () => {
      audio.playSelect();
      this.shiftPicking = false;
      this.subMenu = 'root';
      this.handlers.onShiftResponse?.(null);
    });

    this.el.querySelectorAll('[data-shift-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playSelect();
        this.shiftPicking = false;
        this.subMenu = 'root';
        this.handlers.onShiftResponse?.(Number(btn.dataset.shiftPick));
      });
    });

    this._applyKbFocus();
  }

  // ---------------------------------------------------------------------------
  // Keyboard navigation
  // ---------------------------------------------------------------------------

  /** Which interactive screen is up, or null while text/animations play (advance-only). */
  _kbScreen() {
    const s = this.lastState;
    if (!s || this.el.classList.contains('hidden')) return null;
    if (s.shiftPrompt) return this.shiftPicking ? 'shiftPick' : 'shiftPrompt';
    if (s.busy) return null;
    if (this.subMenu === 'fight') return 'fight';
    if (this.subMenu === 'switch') return 'switch';
    if (this.subMenu === 'bag') return this.bagTab === 'medicine' && this.pendingMedicineId ? 'medTarget' : 'bag';
    return 'root';
  }

  /** Buttons the cursor can visit on a screen, in a stable order. */
  _kbFocusables(screen) {
    const q = (sel) => this.el.querySelector(sel);
    const qa = (sel) => [...this.el.querySelectorAll(sel)];
    let list = [];
    switch (screen) {
      case 'root':
        list = [q('#btn-battle-fight'), q('#btn-battle-switch'), q('#btn-battle-bag'), q('#btn-battle-run')];
        break;
      case 'fight':
        list = [...qa('.move-btn[data-move]'), q('#btn-battle-struggle'), q('#btn-battle-back')];
        break;
      case 'switch':
        list = [...qa('.switch-btn[data-switch]'), q('#btn-battle-back')];
        break;
      case 'bag':
        list = [q('#tab-battle-balls'), q('#tab-battle-meds'), ...qa('[data-battle-item]'), q('#btn-battle-back')];
        break;
      case 'medTarget':
        list = [...qa('[data-med-target]'), q('#btn-cancel-med-target')];
        break;
      case 'shiftPrompt':
        list = [q('#btn-shift-switch'), q('#btn-shift-keep')];
        break;
      case 'shiftPick':
        list = [...qa('[data-shift-pick]'), q('#btn-shift-back'), q('#btn-shift-keep')];
        break;
      default:
        list = [];
    }
    return list.filter(Boolean);
  }

  _kbDefaultIdx(screen, items) {
    if (screen === 'root' || screen === 'shiftPrompt') return 0; // FIGHT / SWITCH
    if (screen === 'fight') {
      const i = items.findIndex((b) => Number(b.dataset?.move) === this.focusedMoveIdx);
      return i >= 0 ? i : 0;
    }
    const isEntry = (b) =>
      b.matches?.('[data-switch], [data-shift-pick], [data-med-target], [data-battle-item]') && !b.disabled;
    const firstEnabledEntry = items.findIndex(isEntry);
    if (firstEnabledEntry >= 0) return firstEnabledEntry;
    const firstEnabled = items.findIndex((b) => !b.disabled);
    return firstEnabled >= 0 ? firstEnabled : 0;
  }

  /** Re-apply the visible cursor after any (re)render. */
  _applyKbFocus() {
    const screen = this._kbScreen();
    this.el.querySelectorAll('.kb-focus').forEach((b) => b.classList.remove('kb-focus'));
    this.el.classList.toggle('kb-nav', Boolean(screen));
    if (!screen) return;
    const items = this._kbFocusables(screen);
    if (!items.length) return;
    if (screen !== this._kb.screen) {
      this._kb.screen = screen;
      this._kb.idx = this._kbDefaultIdx(screen, items);
    }
    this._kb.idx = Math.max(0, Math.min(items.length - 1, this._kb.idx));
    const btn = items[this._kb.idx];
    btn.classList.add('kb-focus');
    if (screen === 'fight' && btn.dataset?.move != null) {
      const moveIdx = Number(btn.dataset.move);
      if (moveIdx !== this.focusedMoveIdx) this._setFocusedMove(moveIdx);
    }
  }

  /** Focus a move: highlight it and show its type / power / accuracy / PP in the detail pane. */
  _setFocusedMove(idx) {
    const curState = this.lastState;
    const curMoves = Array.isArray(curState?.player?.moves) ? curState.player.moves : [];
    const curOpp = curState?.opponent || curState?.wild;
    this.focusedMoveIdx = idx;
    this.el.querySelectorAll('.move-btn').forEach((b) => b.classList.toggle('is-focused', Number(b.dataset.move) === idx));
    const detailBox = this.el.querySelector('#pkred-move-detail');
    if (detailBox && curMoves[idx] && curOpp) {
      const nextHtml = this._renderMoveDetailHtml(curMoves[idx], curOpp);
      this._patchCache.moveDetailHtml = nextHtml;
      detailBox.innerHTML = nextHtml;
    }
  }

  /**
   * Pick the next button in a direction by on-screen geometry (works for the 2x2 move grid,
   * 3-column party/item grids, tab rows and side buttons alike). Falls back to list order when
   * there is no layout (e.g. hidden or non-rendering environments).
   */
  _kbPickNeighbor(items, idx, dx, dy) {
    const n = items.length;
    const rects = items.map((b) => b.getBoundingClientRect?.());
    const cur = rects[idx];
    const hasLayout = cur && (cur.width > 0 || cur.height > 0);
    if (!hasLayout) {
      const step = dx || dy;
      return (idx + step + n) % n;
    }
    const cx = cur.left + cur.width / 2;
    const cy = cur.top + cur.height / 2;
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < n; i++) {
      if (i === idx) continue;
      const r = rects[i];
      if (!r || (r.width <= 0 && r.height <= 0)) continue;
      const ox = r.left + r.width / 2 - cx;
      const oy = r.top + r.height / 2 - cy;
      const primary = dx ? ox * dx : oy * dy;
      if (primary <= 4) continue;
      const secondary = Math.abs(dx ? oy : ox);
      const score = primary + secondary * 2;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  _kbMove(dx, dy) {
    const screen = this._kbScreen();
    if (!screen) return;
    if (screen !== this._kb.screen) this._applyKbFocus();
    const items = this._kbFocusables(screen);
    if (!items.length) return;
    const idx = Math.max(0, Math.min(items.length - 1, this._kb.idx));
    let next;
    if (screen === 'root') {
      // Fixed 2x2: FIGHT | JOE-TEAM / ITEM | RUN. The cursor may rest on a disabled command.
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const nc = Math.max(0, Math.min(1, col + dx));
      const nr = Math.max(0, Math.min(1, row + dy));
      next = Math.min(items.length - 1, nr * 2 + nc);
    } else {
      next = this._kbPickNeighbor(items, idx, dx, dy);
    }
    if (next < 0 || next === idx) return;
    this._kb.idx = next;
    audio.playSelect?.();
    this._applyKbFocus();
  }

  _kbConfirm() {
    const screen = this._kbScreen();
    if (!screen) return;
    if (screen !== this._kb.screen) this._applyKbFocus();
    const items = this._kbFocusables(screen);
    const btn = items[this._kb.idx];
    if (!btn || btn.disabled) return;
    btn.click();
  }

  _kbCancel() {
    const screen = this._kbScreen();
    if (!screen || screen === 'root') return;
    if (screen === 'shiftPrompt') {
      // "No" — keep fighting.
      this.el.querySelector('#btn-shift-keep')?.click();
      return;
    }
    if (screen === 'shiftPick') {
      // A forced replacement after a faint can't be backed out of.
      if (this.lastState?.shiftPrompt?.forced) return;
      this.el.querySelector('#btn-shift-back')?.click();
      return;
    }
    audio.playSelect();
    if (screen === 'medTarget') {
      this.pendingMedicineId = null;
    } else {
      this.subMenu = 'root';
      this.pendingMedicineId = null;
    }
    this.render(this.lastState, this.lastParty, this.lastBag);
  }

  _handleKey(e, ctx) {
    if (ctx.type !== 'keydown' || this.el.classList.contains('hidden')) return;
    const s = this.lastState;

    // Text / animation playing: confirm advances, everything else is swallowed.
    if (s?.busy && !s?.shiftPrompt) {
      if (ctx.is('confirm')) {
        e.preventDefault();
        if (!ctx.repeat) this._handleAdvanceInput();
      } else if (ctx.isDirection() || ctx.code === 'Tab' || ctx.code === 'Space') {
        e.preventDefault();
      }
      return;
    }

    if (ctx.isDirection()) {
      e.preventDefault();
      this._kbMove(ctx.dx, ctx.dy);
    } else if (ctx.is('confirm')) {
      e.preventDefault();
      if (!ctx.repeat) this._kbConfirm();
    } else if (ctx.is('cancel')) {
      e.preventDefault();
      this._kbCancel();
    } else if (ctx.code === 'Tab') {
      e.preventDefault();
    }
  }

  /** Read-only snapshot of the keyboard cursor (tests / diagnostics). */
  getKeyboardFocus() {
    const screen = this._kbScreen();
    if (!screen) return { menu: null, index: -1, id: null };
    const items = this._kbFocusables(screen);
    const btn = items[this._kb.idx] || null;
    const id =
      btn?.id ||
      (btn?.dataset?.move != null ? `move:${btn.dataset.move}` : null) ||
      (btn?.dataset?.battleItem ? `item:${btn.dataset.battleItem}` : null) ||
      (btn?.dataset?.switch != null ? `switch:${btn.dataset.switch}` : null) ||
      (btn?.dataset?.shiftPick != null ? `shift:${btn.dataset.shiftPick}` : null) ||
      (btn?.dataset?.medTarget != null ? `med:${btn.dataset.medTarget}` : null);
    return { menu: screen, index: this._kb.screen === screen ? this._kb.idx : -1, id };
  }
}
