/**
 * BattleUI: injected battle UI stylesheet.
 */

export function ensureBattleUiStyles() {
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
    .battle-ui .stage-pill.stage-up { background: #dcfce7; color: #14532d; }
    .battle-ui .stage-pill.stage-down { background: #fee2e2; color: #7f1d1d; }
    .battle-ui .stage-row {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .battle-ui .enemy-stage-row {
      margin-top: 4px;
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
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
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
      min-width: 0;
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
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      align-content: stretch;
    }
    .battle-ui .move-btn {
      display: flex;
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: 6px;
      min-width: 0;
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
    /* Phones in portrait: tighter move buttons so long names + PP fit two per row. */
    @media (max-width: 480px) {
      .battle-ui {
        padding-left: max(10px, env(safe-area-inset-left));
        padding-right: max(10px, env(safe-area-inset-right));
      }
      .battle-ui .pkred-bottom-frame {
        padding: 10px;
      }
      .battle-ui .pkred-moves-list {
        gap: 6px;
      }
      .battle-ui .move-btn {
        gap: 4px;
        padding: 9px 6px;
      }
      .battle-ui .move-btn .move-name {
        font-size: 10px;
      }
      .battle-ui .move-btn .move-pp-mini {
        font-size: 8.5px;
      }
    }
    /* Short screens (landscape phones, small windows): the full-size HUD + command panel is
       taller than the viewport, so shrink the status cards and the panel chrome. */
    @media (max-height: 520px) {
      .battle-ui {
        padding-top: max(6px, env(safe-area-inset-top));
        padding-bottom: max(6px, env(safe-area-inset-bottom));
      }
      .battle-ui :is(.pkred-hud-top, .pkred-player-row) {
        zoom: 0.72;
      }
      .battle-ui .pkred-bottom-frame {
        min-height: 0;
        padding: 8px 10px;
      }
      .battle-ui .pkred-split {
        min-height: 0;
      }
      .battle-ui .move-btn {
        padding-top: 7px;
        padding-bottom: 7px;
      }
    }
  `;
  document.head.appendChild(style);
}
