/**
 * Entry point: install the test API (test mode only), boot, start the frame loop.
 * Game code lives in src/game/* (core: state, scene, context G, boot, loop), src/flows/* (gameplay
 * flows: battle, interactions, safari, ...), and src/ui/modals/*.
 */
import './style.css';
import { IS_TEST_MODE } from './engine/testMode.js';
import { boot } from './game/boot.js';
import { animate } from './game/loop.js';
import { installTestApi } from './game/testApi.js';

if (IS_TEST_MODE && typeof window !== 'undefined') {
  installTestApi();
}

boot().catch((err) => {
  console.error('Failed to initialize Copolla-verse:', err);
});

animate();
