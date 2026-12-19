// New-player clarity: HM gate prompt wording (from the game's own HM / badge data) and the
// one-time menu hint text.
import { describe, it, expect } from 'vitest';
import { hmGateStatus, hmGatePrompt, hmGateLabel, hmNeedsText, hmBadgeFor } from '../../src/data/hmGates.js';
import { HM_REQUIREMENTS } from '../../src/data/kantoMapData.js';
import { BADGES } from '../../src/data/trainers.js';
import { ITEMS } from '../../src/data/items.js';
import { menuHintText } from '../../src/ui/hud.js';

describe('HM gate prompts', () => {
  it('every HM requirement points at a real badge and HM item', () => {
    for (const [hmId, badgeId] of Object.entries(HM_REQUIREMENTS)) {
      expect(ITEMS[hmId], hmId).toBeTruthy();
      expect(BADGES[badgeId], badgeId).toBeTruthy();
      expect(hmBadgeFor(hmId)).toBe(badgeId);
    }
  });

  it('names the HM and badge from the data', () => {
    const s = hmGateStatus('hm01_cut', new Set(), new Set());
    expect(s).toMatchObject({ hmName: ITEMS.hm01_cut.name, badgeName: BADGES[HM_REQUIREMENTS.hm01_cut].name, ok: false });
    expect(s.moveName).toBe('Cut');
  });

  it('says exactly what is missing', () => {
    const cutBadge = BADGES[HM_REQUIREMENTS.hm01_cut].name;
    expect(hmNeedsText(hmGateStatus('hm01_cut', [], []))).toBe(`Needs ${ITEMS.hm01_cut.name} + ${cutBadge}`);
    expect(hmNeedsText(hmGateStatus('hm01_cut', ['hm01_cut'], []))).toBe(`Needs the ${cutBadge} to use Cut`);
    expect(hmNeedsText(hmGateStatus('hm01_cut', [], [HM_REQUIREMENTS.hm01_cut]))).toBe(`Needs ${ITEMS.hm01_cut.name}`);
  });

  it('describes the obstacle when blocked and names the move when usable', () => {
    const blocked = hmGatePrompt('cut', new Set(), new Set());
    expect(blocked.ok).toBe(false);
    expect(blocked.label).toMatch(/^A small tree\. Maybe it can be cut\. \(Needs /);
    const usable = hmGatePrompt('strength', new Set(['hm04_strength']), new Set([HM_REQUIREMENTS.hm04_strength]));
    expect(usable.ok).toBe(true);
    expect(usable.label).toBe(`Push the boulder (${ITEMS.hm04_strength.name})`);
    expect(hmGateLabel('surf', true, true)).toBe(`Surf across (${ITEMS.hm03_surf.name})`);
    expect(hmGateLabel('surf', true, false)).toContain(`Needs the ${BADGES[HM_REQUIREMENTS.hm03_surf].name} to use Surf`);
    expect(hmGateLabel('flash', false, false)).toMatch(/pitch dark/);
    expect(() => hmGateLabel('fly', true, true)).toThrow();
  });
});

describe('menu hint text', () => {
  it('uses the live menu key, START for gamepads and the on-screen START for touch', () => {
    expect(menuHintText({ menuKey: 'Esc' })).toMatch(/^Press ESC for the menu/);
    expect(menuHintText({ menuKey: 'M' })).toMatch(/^Press M for the menu/);
    expect(menuHintText({ gamepad: true, menuKey: 'Esc' })).toMatch(/^Press START \(or ESC\)/);
    expect(menuHintText({ touch: true, gamepad: true })).toMatch(/^Tap START/);
  });
});
