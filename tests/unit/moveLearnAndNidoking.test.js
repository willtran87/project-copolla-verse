import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { SPECIES, createCreatureInstance } from '../../src/data/creatures.js';
import {
  createDefaultSave,
  loadSave,
  writeSave,
} from '../../src/engine/saveSystem.js';
import { SAVE_INVARIANTS } from '../../src/engine/saveSchema.js';
import {
  correctSaveMoves,
  backfillEvolutionMoves,
} from '../../scripts/dev-correct-save-moves.mjs';

beforeEach(() => {
  localStorage.clear();
});

describe('Nidokingjoe Thrash instead of Tackle', () => {
  it('fresh Nidokingjoe species data and instances have Thrash and no Tackle', () => {
    const startIds = SPECIES.nidokingjoe.startMoves.map((m) => m.id);
    expect(startIds).toContain('thrash');
    expect(startIds).not.toContain('tackle');

    const mon = createCreatureInstance('nidokingjoe', 22);
    const moveIds = mon.moves.map((m) => m.id);
    expect(moveIds).toContain('thrash');
    expect(moveIds).not.toContain('tackle');
  });

  it('runtime save loader contains no dev move-correction script and leaves saved moves intact', () => {
    expect(SAVE_INVARIANTS.some((inv) => inv.id.includes('nidokingjoe'))).toBe(false);

    const mon = createCreatureInstance('nidokingjoe', 23);
    mon.moves = [
      { id: 'tackle', name: 'Tackle', type: 'Normal', power: 35, accuracy: 95, maxPp: 35, pp: 35, category: 'physical' },
      { id: 'horn_attack', name: 'Horn Attack', type: 'Normal', power: 65, accuracy: 100, maxPp: 25, pp: 25, category: 'physical' },
    ];
    const save = { ...createDefaultSave(), locationId: 'overworld', party: [mon] };
    expect(writeSave(save)).toBe(true);

    const loaded = loadSave();
    expect(loaded.party[0].moves.map((m) => m.id)).toEqual(['tackle', 'horn_attack']);
  });

  it('dev-only move-correction helpers are never imported or defined anywhere under src/', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const walk = (dir) =>
      fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return walk(full);
        return entry.name.endsWith('.js') ? [full] : [];
      });
    const forbidden = [
      'dev-correct-save-moves',
      'backfillMissedEvolutionMoves',
      'getEvolutionLevelMovesForSpecies',
    ];
    const offenders = walk(srcRoot).filter((f) => {
      const text = fs.readFileSync(f, 'utf8');
      return forbidden.some((token) => text.includes(token));
    });
    expect(offenders).toEqual([]);
  });

  it('dev-only backfillEvolutionMoves restores Kadabrajoe Lv.16 Confusion without exceeding 4 moves', () => {
    const kadabra = createCreatureInstance('kadabrajoe', 16);
    kadabra.moves = [
      { id: 'teleport', name: 'Teleport', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, pp: 20, category: 'status' },
    ];
    const fullKadabra = createCreatureInstance('kadabrajoe', 16);
    fullKadabra.moves = [
      { id: 'teleport', name: 'Teleport', type: 'Psychic', power: 0, accuracy: 100, maxPp: 20, pp: 20, category: 'status' },
      { id: 'kinesis', name: 'Kinesis', type: 'Psychic', power: 0, accuracy: 80, maxPp: 15, pp: 15, category: 'status' },
      { id: 'disable', name: 'Disable', type: 'Normal', power: 0, accuracy: 55, maxPp: 20, pp: 20, category: 'status' },
      { id: 'recover', name: 'Recover', type: 'Normal', power: 0, accuracy: 100, maxPp: 20, pp: 20, category: 'status' },
    ];

    const exported = {
      format: 'copolla-verse-save',
      formatVersion: 1,
      save: {
        ...createDefaultSave(),
        locationId: 'overworld',
        party: [kadabra],
        pcBox: [fullKadabra],
      },
    };

    const { data, updatedCount } = backfillEvolutionMoves(exported);
    expect(updatedCount).toBe(1);
    expect(data.save.party[0].moves.map((m) => m.id)).toEqual(['teleport', 'confusion']);
    expect(data.save.pcBox[0].moves).toHaveLength(4);
    expect(data.save.pcBox[0].moves.map((m) => m.id)).not.toContain('confusion');
  });

  it('dev-only correctSaveMoves replaces Tackle with Thrash (and drops duplicate Tackle)', () => {
    const monA = createCreatureInstance('nidokingjoe', 23);
    monA.moves = [
      { id: 'tackle', name: 'Tackle', type: 'Normal', power: 35, accuracy: 95, maxPp: 35, pp: 35, category: 'physical' },
      { id: 'horn_attack', name: 'Horn Attack', type: 'Normal', power: 65, accuracy: 100, maxPp: 25, pp: 25, category: 'physical' },
      { id: 'poison_sting', name: 'Poison Sting', type: 'Poison', power: 15, accuracy: 100, maxPp: 35, pp: 35, category: 'physical' },
      { id: 'leer', name: 'Leer', type: 'Normal', power: 0, accuracy: 100, maxPp: 30, pp: 30, category: 'status' },
    ];
    const monB = createCreatureInstance('nidokingjoe', 25);
    monB.moves = [
      { id: 'tackle', name: 'Tackle', type: 'Normal', power: 35, accuracy: 95, maxPp: 35, pp: 35, category: 'physical' },
      { id: 'thrash', name: 'Thrash', type: 'Normal', power: 90, accuracy: 100, maxPp: 20, pp: 14, category: 'physical' },
      { id: 'horn_attack', name: 'Horn Attack', type: 'Normal', power: 65, accuracy: 100, maxPp: 25, pp: 25, category: 'physical' },
    ];
    const exported = {
      format: 'copolla-verse-save',
      formatVersion: 1,
      save: { ...createDefaultSave(), locationId: 'overworld', party: [monA], pcBox: [monB] },
    };

    const { data, updatedCount } = correctSaveMoves(exported, {
      speciesId: 'nidokingjoe',
      replaceMoveId: 'tackle',
      withMoveId: 'thrash',
    });
    expect(updatedCount).toBe(2);
    expect(data.save.party[0].moves.map((m) => m.id)).toEqual(['thrash', 'horn_attack', 'poison_sting', 'leer']);
    expect(data.save.party[0].moves[0]).toMatchObject({ id: 'thrash', maxPp: 20, pp: 20 });
    expect(data.save.pcBox[0].moves.map((m) => m.id)).toEqual(['thrash', 'horn_attack']);
    expect(data.save.pcBox[0].moves[0].pp).toBe(14);
  });
});
