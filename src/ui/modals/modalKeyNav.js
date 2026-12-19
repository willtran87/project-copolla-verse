/**
 * Keyboard/gamepad focus navigation shared by the flow modals.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { audio } from '../../engine/audio.js';
import { input } from '../../engine/input.js';
import { currentKbFocus, navTargets, setKbFocus, stepKbFocus } from '../kbCursor.js';

/**
 * Keyboard cursor for the small main.js modals (trade / choice / fossil / quiz): pushes an input
 * layer, arrows/WASD move a visible `.kb-focus` cursor over `selector` buttons, confirm clicks
 * the focused one, cancel calls onCancel. Returns the layer's pop function.
 */
export function attachModalKeyNav(el, { name, selector = 'button', initial = null, onCancel, isOpen }) {
  const targets = () => navTargets(el, selector);
  const items = targets();
  setKbFocus(el, (initial && items.find((b) => b.matches(initial))) || items[0] || null, false);
  return input.pushLayer(
    name,
    (e, ctx) => {
      if (ctx.is('cancel')) {
        e.preventDefault();
        onCancel?.();
      } else if (ctx.isDirection()) {
        e.preventDefault();
        const list = targets();
        if (!list.length) return;
        stepKbFocus(el, list, ctx);
        audio.playSelect?.();
      } else if (ctx.is('confirm')) {
        e.preventDefault();
        const list = targets();
        (currentKbFocus(el, list) || list[0])?.click();
      } else if (ctx.code === 'Tab' || ctx.isAny('menu', 'bag', 'dex')) {
        e.preventDefault();
      }
    },
    { isActive: isOpen }
  );
}
