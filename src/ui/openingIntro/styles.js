/**
 * OpeningIntro: injected opening / title screen stylesheet.
 */

export function ensureOpeningStyles() {
  if (typeof document === 'undefined' || document.getElementById('copolla-opening-styles')) return;
  const style = document.createElement('style');
  style.id = 'copolla-opening-styles';
  style.textContent = `
    .opening-overlay {
      position: fixed;
      inset: 0;
      pointer-events: auto;
      z-index: 30;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 0;
      color: #181818;
      background: transparent;
      font-family: var(--font-rpg, 'VT323', 'Consolas', 'Courier New', monospace);
      overflow: hidden;
    }

    .opening-overlay.phase-stinger,
    .opening-overlay.phase-menu {
      background: #f8f8f0;
    }

    .opening-overlay.phase-title {
      padding: 20px 24px 22px;
    }

    .opening-overlay.phase-menu {
      align-items: flex-start;
      justify-content: flex-start;
      padding: 28px 32px;
      gap: 18px;
    }

    /* Classic Game Boy double-bordered paper-white box */
    .pkred-box {
      background: #f8f8f0;
      color: #181818;
      border: 3px solid #181818;
      box-shadow: inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818;
      border-radius: 2px;
    }

    /* Phase 1: Shooting Star Stinger */
    .pkred-stinger-stage {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      background: #f8f8f0;
    }

    .pkred-shooting-star {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 92px;
      height: 92px;
      margin-top: -120px;
      margin-left: -16px;
      pointer-events: none;
      opacity: 0;
      animation: pkredStarSweep 0.603s linear 0.335s forwards;
    }

    @keyframes pkredStarSweep {
      0% {
        opacity: 0;
        transform: translate(240px, -200px) scale(0.9);
      }
      8% {
        opacity: 1;
      }
      90% {
        opacity: 1;
        transform: translate(-18px, -12px) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(-42px, 6px) scale(0.5);
      }
    }

    .pkred-star-burst {
      position: relative;
      width: 220px;
      height: 76px;
      margin-bottom: 6px;
      pointer-events: none;
    }

    .pkred-twinkle {
      position: absolute;
      top: 0;
      width: 16px;
      height: 16px;
      opacity: 0;
      animation: pkredTwinkleFall 1.68s steps(16, end) var(--delay, 1.44s) forwards;
    }

    .pkred-twinkle svg {
      display: block;
      width: 100%;
      height: 100%;
      animation: pkredTwinkleFlash 0.10s steps(2, end) infinite;
    }

    @keyframes pkredTwinkleFall {
      0% {
        opacity: 0;
        transform: translate(0, -18px) scale(0.6);
      }
      12% {
        opacity: 1;
        transform: translate(var(--dx, 0px), 8px) scale(1);
      }
      84% {
        opacity: 1;
        transform: translate(calc(var(--dx, 0px) * 1.4), 54px) scale(0.92);
      }
      100% {
        opacity: 0;
        transform: translate(calc(var(--dx, 0px) * 1.5), 68px) scale(0.5);
      }
    }

    @keyframes pkredTwinkleFlash {
      0% { opacity: 1; }
      50% { opacity: 0.3; }
    }

    .pkred-stinger-brand {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      opacity: 0;
      animation:
        pkredBrandAppear 0.14s steps(2, end) 0.94s forwards,
        pkredLogoFlash 0.167s steps(2, end) 0.94s 3;
    }

    @keyframes pkredBrandAppear {
      0% { opacity: 0; transform: translateY(4px); }
      100% { opacity: 1; transform: translateY(0); }
    }

    @keyframes pkredLogoFlash {
      0%, 49% { filter: invert(0); }
      50%, 100% { filter: invert(0.85); }
    }

    .pkred-gb-badge {
      width: 56px;
      height: 56px;
      image-rendering: pixelated;
    }

    .pkred-gamejoe-title {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(20px, 3.6vw, 34px);
      line-height: 1.2;
      letter-spacing: 0.14em;
      color: #181818;
      text-align: center;
    }

    .pkred-gamejoe-sub {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(9px, 1.2vw, 11px);
      letter-spacing: 0.22em;
      color: #52525b;
      text-align: center;
    }

    .pkred-stinger-skip {
      position: absolute;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9px;
      letter-spacing: 0.12em;
      color: #71717a;
      white-space: nowrap;
    }

    .pkred-flash-veil {
      position: fixed;
      inset: 0;
      background: #ffffff;
      pointer-events: none;
      opacity: 0;
      z-index: 40;
    }

    /* Phase 2: FireRed Cinema Letterboxed Meadow Duel */
    .pkred-clash-shell {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      pointer-events: auto;
    }

    .pkred-letterbox-bar {
      width: 100%;
      height: 14vh;
      background: #101010;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      z-index: 2;
    }

    .pkred-clash-band {
      position: relative;
      flex: 1;
      width: 100%;
      pointer-events: none;
      overflow: hidden;
    }

    .pkred-clash-skip {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9px;
      letter-spacing: 0.14em;
      color: #a1a1aa;
    }

    .pkred-speed-lines {
      position: absolute;
      inset: -35%;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.08s linear;
      background: repeating-conic-gradient(
        from 0deg,
        rgba(255, 255, 255, 0.55) 0deg 2deg,
        transparent 2deg 11deg
      );
      -webkit-mask-image: radial-gradient(circle, transparent 28%, rgba(0, 0, 0, 0.9) 76%);
      mask-image: radial-gradient(circle, transparent 28%, rgba(0, 0, 0, 0.9) 76%);
      z-index: 1;
    }

    .pkred-speed-lines.active {
      opacity: 0.36;
      animation: pkredSpeedSpin 0.42s linear infinite;
    }

    @keyframes pkredSpeedSpin {
      0% { transform: rotate(0deg) scale(1); }
      50% { transform: rotate(6deg) scale(1.03); }
      100% { transform: rotate(12deg) scale(1); }
    }

    /* Phase 3: Exact Pokémon Red Title Screen */
    .pkred-title-header {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      margin-top: 2px;
      pointer-events: none;
    }

    .pkred-logo-row {
      display: inline-flex;
      align-items: flex-start;
      gap: 4px;
    }

    .pkred-logo-word {
      margin: 0;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(24px, 4.9vw, 56px);
      line-height: 1.04;
      letter-spacing: 0.06em;
      white-space: nowrap;
      color: #facc15;
      -webkit-text-stroke: 3px #1d4ed8;
      paint-order: stroke fill;
      text-shadow:
        -3px -3px 0 #1d4ed8,
         3px -3px 0 #1d4ed8,
        -3px  3px 0 #1d4ed8,
         3px  3px 0 #1d4ed8,
         0px -3px 0 #1d4ed8,
         0px  3px 0 #1d4ed8,
        -3px  0px 0 #1d4ed8,
         3px  0px 0 #1d4ed8,
         6px  6px 0 #1e3a8a;
    }

    .pkred-logo-tm {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(9px, 1.1vw, 12px);
      color: #1d4ed8;
      margin-top: 4px;
      letter-spacing: 0.02em;
    }

    .pkred-version-stack {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
    }

    .pkred-version-banner {
      display: inline-block;
      padding: 6px 20px;
      background: #181818;
      color: #f8f8f0;
      border: 3px solid #181818;
      box-shadow: 4px 4px 0 #cc2929;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(12px, 1.75vw, 18px);
      letter-spacing: 0.14em;
    }

    .pkred-version-banner span {
      color: #ff4b4b;
    }

    .pkred-title-footer {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      margin-bottom: 2px;
    }

    .opening-overlay .pkred-press-start {
      appearance: none;
      background: transparent;
      border: 2px solid transparent;
      border-radius: 2px;
      padding: 6px 14px;
      color: #181818;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(12px, 1.6vw, 15px);
      letter-spacing: 0.14em;
      cursor: pointer;
      animation: pkredStartBlink 1.05s steps(2, end) infinite;
    }

    .opening-overlay .pkred-press-start:hover {
      background: #ececd8;
      border-color: #181818;
      animation: none;
      opacity: 1;
    }

    @keyframes pkredStartBlink {
      0%, 55% { opacity: 1; }
      56%, 100% { opacity: 0.12; }
    }

    .pkred-copyright {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: clamp(9px, 1.15vw, 11px);
      letter-spacing: 0.12em;
      color: #181818;
      text-align: center;
    }

    /* Phase 4: Classic Pokémon Red Top-Left Main Menu */
    .pkred-menu-layout {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
      width: min(420px, 92vw);
    }

    .pkred-menu-box {
      width: min(340px, 90vw);
      padding: 16px 16px;
      display: flex;
      flex-direction: column;
      gap: 5px;
      border-top: 5px solid #cc2929;
      box-shadow: 0 16px 36px rgba(10, 12, 20, 0.25), inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818;
      border-radius: 5px;
    }

    .opening-overlay .opening-menu-btn {
      width: 100%;
      border: 2px solid transparent;
      border-left: 4px solid transparent;
      background: transparent;
      color: #181818;
      border-radius: 3px;
      padding: 9px 10px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 13px;
      line-height: 1.4;
      letter-spacing: 0.06em;
      cursor: pointer;
      text-align: left;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 8px;
      transition: transform 0.08s ease, background 0.1s ease, border-color 0.1s ease;
    }

    .opening-overlay .opening-menu-btn.is-focused,
    .opening-overlay .opening-menu-btn:hover {
      background: #ececd8;
      border-color: #181818;
      border-left-color: #cc2929;
      transform: translateX(2px);
    }

    .opening-overlay .opening-cursor {
      display: inline-block;
      width: 16px;
      color: #cc2929;
      font-weight: 900;
      flex-shrink: 0;
    }

    .pkred-save-box {
      width: min(360px, 90vw);
      padding: 14px 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: 0 12px 28px rgba(10, 12, 20, 0.16), inset 0 0 0 3px #f8f8f0, inset 0 0 0 6px #181818;
      border-radius: 5px;
    }

    .pkred-save-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 11px;
      line-height: 1.4;
      color: #181818;
    }

    .pkred-save-key {
      color: #52525b;
    }

    .pkred-save-val {
      color: #181818;
      text-align: right;
    }

    .pkred-menu-hint {
      font-family: var(--font-pixel, 'Press Start 2P', 'Courier New', monospace);
      font-size: 9px;
      letter-spacing: 0.08em;
      color: #71717a;
      padding-left: 4px;
    }
  `;
  document.head.appendChild(style);
}
