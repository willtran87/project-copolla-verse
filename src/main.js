/**
 * Entry point: install the test API (test mode only), boot, start the frame loop.
 * Game code lives in src/game/* (core: state, scene, context G, boot, loop), src/flows/* (gameplay
 * flows: battle, interactions, safari, ...), and src/ui/modals/*.
 */
import './style.css';
import { IS_TEST_MODE } from './engine/testMode.js';
import { boot } from './game/boot.js';
import { animate } from './game/loop.js';

async function start() {
  if (IS_TEST_MODE && typeof window !== 'undefined') {
    const { installTestApi } = await import('./game/testApi.js');
    installTestApi();
  }
  await boot();
}

start().catch((err) => {
  console.error('Failed to initialize Copolla-verse:', err);
});

animate();
