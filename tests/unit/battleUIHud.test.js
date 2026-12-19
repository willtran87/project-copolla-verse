// Battle HUD chips: status badges (PAR/SLP/BRN/PSN/FRZ) and stat-stage chips (ATK+2, SPD−1) on
// both cards, built from the UI state BattleScene emits (playerStages / enemyStages). The HTML
// builders are pure string functions, so no DOM is needed.
import { describe, it, expect } from 'vitest';
import { renderHelpersMethods as H } from '../../src/ui/battleUI/renderHelpers.js';
import { stageSnapshot } from '../../src/battle/engine/battleState.js';

const zero = { atk: 0, def: 0, spAtk: 0, spDef: 0, spd: 0, acc: 0, eva: 0 };
const chips = (html) => [...html.matchAll(/<span class="stage-pill ([^"]+)"[^>]*aria-label="([^"]+)"[^>]*>([^<]+)<\/span>/g)].map((m) => ({
  cls: m[1],
  aria: m[2],
  text: m[3],
}));

describe('stat-stage chips', () => {
  it('no chips when every stage is 0 (or no snapshot)', () => {
    expect(H._renderStageBadges(zero)).toBe('');
    expect(H._renderStageBadges(null)).toBe('');
    expect(H._renderEnemyStageRow.call(H, zero)).toBe('');
  });

  it('one chip per changed stat, signed, with a spoken label', () => {
    const out = chips(H._renderStageBadges({ ...zero, atk: 2, spd: -1, eva: 6 }));
    expect(out.map((c) => c.text)).toEqual(['ATK+2', 'SPD\u22121', 'EVA+6']);
    expect(out.map((c) => c.cls)).toEqual(['stage-up', 'stage-down', 'stage-up']);
    expect(out[0].aria).toBe('Attack raised 2 stages');
    expect(out[1].aria).toBe('Speed lowered 1 stage');
  });

  it('the two special stages share one SPC chip while equal (Gen 1 has one Special stat)', () => {
    expect(chips(H._renderStageBadges({ ...zero, spAtk: 1, spDef: 1 })).map((c) => c.text)).toEqual(['SPC+1']);
    expect(chips(H._renderStageBadges({ ...zero, spAtk: 0, spDef: -1 })).map((c) => c.text)).toEqual(['S.DEF\u22121']);
  });

  it('chips are list items inside a labelled list on the enemy card', () => {
    const row = H._renderEnemyStageRow.call(H, { ...zero, def: -2 });
    expect(row).toMatch(/^<div class="stage-row enemy-stage-row" role="list" aria-label="Foe stat changes">/);
    expect(row).toContain('role="listitem"');
  });

  it('reads the emitted snapshot, falling back to the creature fields for older states', () => {
    expect(H._stagesFor({ playerStages: { ...zero, atk: 3 } }, 'player').atk).toBe(3);
    expect(H._stagesFor({ opponent: { atkStage: -1 } }, 'enemy').atk).toBe(-1);
    expect(H._stagesFor({}, 'enemy')).toBeNull();
  });

  it('stageSnapshot clamps to -6..+6 and defaults missing stages to 0', () => {
    expect(stageSnapshot({ atkStage: 9, defStage: -9, spdStage: 2 })).toEqual({ ...zero, atk: 6, def: -6, spd: 2 });
    expect(stageSnapshot(null)).toEqual(zero);
  });
});

describe('status badges', () => {
  it.each([
    ['paralyze', 'PAR', 'Paralyzed'],
    ['sleep', 'SLP', 'Asleep'],
    ['burn', 'BRN', 'Burn'],
    ['poison', 'PSN', 'Poisoned'],
    ['toxic', 'PSN', 'Badly poisoned'],
    ['freeze', 'FRZ', 'Frozen'],
  ])('%s -> %s with an accessible name', (status, code, label) => {
    const html = H._renderStatusPill({ status });
    expect(html).toContain(`>${code}</span>`);
    expect(html).toContain(`aria-label="${label}"`);
    expect(html).toContain('role="img"');
  });

  it('no badge without a status; unknown statuses are escaped', () => {
    expect(H._renderStatusPill({ status: null })).toBe('');
    expect(H._renderStatusPill({ status: '<b>' })).not.toContain('<b>');
  });
});

describe('move category badge', () => {
  it('follows the Gen 1 type rule, not a mislabelled category', () => {
    expect(H._categoryBadge({ type: 'Normal', category: 'special', power: 135 })).toContain('PHYS');
    expect(H._categoryBadge({ type: 'Water', category: 'physical', power: 90 })).toContain('SPEC');
    expect(H._categoryBadge({ type: 'Normal', category: 'status', power: 0 })).toContain('STAT');
  });
});
