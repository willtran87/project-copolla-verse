// Security hardening regression tests for CV-H1 (stored/import-save DOM XSS across 5 UIs)
// and CV-H2 (safe static JS-literal parser + unterminated block-comment scanner fix).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { escapeHtml, sanitizeDisplayText } from '../../src/ui/escapeHtml.js';
import { importSaveJson, createDefaultSave } from '../../src/engine/saveSystem.js';
import { createCreatureInstance, ensureCreatureFields } from '../../src/data/creatures.js';
import { renderHelpersMethods as H } from '../../src/ui/battleUI/renderHelpers.js';
import { BattleUI } from '../../src/ui/battleUI.js';
import { JoedexUI } from '../../src/ui/joedexUI.js';
import { createTradeOfferModal } from '../../src/ui/modals/tradeOfferModal.js';
import { TownMapUI } from '../../src/ui/townMapUI.js';
import { NameRaterUI } from '../../src/ui/nameRaterUI.js';
import { sliceBalanced, parseStaticLiteral, extractStaticLiteral } from '../../scripts/lib/staticLiteral.mjs';

function makeMockEl() {
  const classes = new Set();
  return {
    innerHTML: '',
    textContent: '',
    className: '',
    style: {},
    dataset: {},
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) classes.add(c);
        else classes.delete(c);
      },
      contains: (c) => classes.has(c),
    },
    setAttribute() {},
    removeAttribute() {},
    appendChild(child) {
      return child;
    },
    addEventListener() {},
    removeEventListener() {},
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    contains() {
      return false;
    },
  };
}

let origDocument;
let origWindow;

beforeEach(() => {
  origDocument = globalThis.document;
  origWindow = globalThis.window;
  globalThis.document = {
    createElement: () => makeMockEl(),
    getElementById: () => ({ id: 'existing', remove() {} }),
    head: { appendChild() {} },
    body: { classList: makeMockEl().classList },
  };
  globalThis.window = {
    addEventListener() {},
    removeEventListener() {},
    devicePixelRatio: 1,
  };
});

afterEach(() => {
  if (origDocument === undefined) delete globalThis.document;
  else globalThis.document = origDocument;
  if (origWindow === undefined) delete globalThis.window;
  else globalThis.window = origWindow;
});

const XSS_TAG = '<img src=x onerror=alert(1)>';
const XSS_ATTR = '" onmouseover="alert(1)';

describe('CV-H1: escapeHtml & save/creature sanitization', () => {
  it('escapes all 5 HTML metacharacters', () => {
    expect(escapeHtml(`<a href="'&">`)).toBe('&lt;a href=&quot;&#39;&amp;&quot;&gt;');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('sanitizeDisplayText strips control chars and angle brackets while capping length', () => {
    expect(sanitizeDisplayText('  <b>\x00JOE\x1f</b>  ', 12)).toBe('bJOE/b');
    expect(sanitizeDisplayText('   ', 12)).toBe('');
  });

  it('importSaveJson sanitizes malicious playerName, rivalName, nickname, status, and moves', () => {
    const base = createDefaultSave();
    const mon = createCreatureInstance('bulbajoe', 10);
    mon.nickname = '<img src=x>';
    mon.status = '" onmouseover="alert(1)';
    mon.level = Infinity;
    mon.maxHp = -5;
    mon.moves = [
      null,
      { id: mon.moves[0].id, name: XSS_TAG, type: XSS_ATTR, pp: NaN, maxPp: Infinity },
      { id: 'custom_move', name: XSS_TAG, type: XSS_ATTR, power: 40, pp: 5, maxPp: 10 },
    ];
    const payload = {
      ...base,
      locationId: 'pallet_town',
      playerName: '<script>alert(1)</script>',
      rivalName: '"><svg onload=alert(1)>',
      party: [mon],
      joedexCaught: [],
      joedexSeen: [],
      defeatedTrainers: [],
      defeatedStatics: [],
      collectedOrbs: [],
      hiddenItemsFound: [],
      storyFlags: [],
      cutBushesCleared: [],
      pushedBoulders: [],
    };
    const res = importSaveJson(JSON.stringify(payload), { write: false });
    expect(res.ok).toBe(true);
    expect(res.state.playerName).not.toMatch(/[<>]/);
    expect(res.state.rivalName).not.toMatch(/[<>]/);
    const hydrated = res.state.party[0];
    expect(hydrated.nickname).not.toMatch(/[<>]/);
    expect(hydrated.status).toBeNull();
    expect(hydrated.level).toBe(5);
    expect(hydrated.maxHp).toBeGreaterThanOrEqual(1);
    expect(hydrated.moves.length).toBe(2);
    // Canonical move metadata overrides untrusted save move name/type
    expect(hydrated.moves[0].name).not.toContain('<img');
    expect(hydrated.moves[0].type).not.toContain('onmouseover');
    // Unknown/custom moves still strip angle brackets and enforce valid type
    expect(hydrated.moves[1].name).not.toMatch(/[<>]/);
    expect(hydrated.moves[1].type).toBe('Normal');
  });

  it('ensureCreatureFields handles malformed moves array without throwing', () => {
    const mon = createCreatureInstance('pyrojoe', 8);
    mon.moves = [null, undefined, 42, 'bad'];
    expect(() => ensureCreatureFields(mon)).not.toThrow();
    expect(mon.moves.length).toBeGreaterThan(0);
  });
});

describe('CV-H1: 5 production UIs escape untrusted fields in innerHTML', () => {
  it('renderHelpers escapes status, party label, type pills, move detail, and levelUpBox', () => {
    const balls = H._renderPartyBallsHtml([{ hp: 10, status: XSS_ATTR }], XSS_TAG);
    expect(balls).not.toContain('<img');
    expect(balls).not.toContain('" onmouseover="');
    expect(balls).toContain('&quot; ONMOUSEOVER=&quot;');
    expect(balls).toContain('&lt;img');

    const pills = H._renderTypePills({ types: [XSS_TAG] });
    expect(pills).not.toContain('<img');
    expect(pills).toContain('&lt;img');

    const moveHtml = H._renderMoveDetailHtml.call(
      H,
      { name: XSS_TAG, type: XSS_TAG, category: 'physical', power: 40, pp: 5, maxPp: 10, accuracy: 100 },
      { types: ['Normal'] }
    );
    expect(moveHtml).not.toContain('<img');
    expect(moveHtml).toContain('&lt;img');

    const lvlHtml = H._renderLevelUpBoxHtml({ name: XSS_TAG, level: 5, stats: {}, deltas: {} });
    expect(lvlHtml).not.toContain('<img');
  });

  it('BattleUI escapes player/opponent nicknames, trainer name, moves, log, and shiftPrompt', () => {
    const root = makeMockEl();
    const ui = new BattleUI(root, {});
    const player = {
      uid: 'p1',
      speciesId: 'bulbajoe',
      name: 'Bulbajoe',
      nickname: XSS_TAG,
      level: 10,
      hp: 25,
      maxHp: 30,
      xp: 0,
      nextXp: 100,
      types: ['Grass'],
      status: XSS_ATTR,
      moves: [{ id: 'tackle', name: XSS_TAG, type: XSS_TAG, category: 'physical', power: 40, pp: 10, maxPp: 10 }],
    };
    const opp = { ...player, uid: 'e1', nickname: XSS_TAG, status: XSS_ATTR };

    // Root view
    ui.render({ player, opponent: opp, mode: 'trainer', trainerName: XSS_TAG, trainerTeam: [opp], log: XSS_TAG }, [player], {});
    expect(ui.el.innerHTML).not.toContain('<img');
    expect(ui.el.innerHTML).not.toContain('" onmouseover="');
    expect(ui.el.innerHTML).toContain('&lt;img');

    // Fight submenu
    ui.subMenu = 'fight';
    ui.render({ player, opponent: opp, mode: 'trainer', trainerName: XSS_TAG, trainerTeam: [opp], log: XSS_TAG }, [player], {});
    expect(ui.el.innerHTML).not.toContain('<img');
    expect(ui.el.innerHTML).toContain('&lt;img');

    // Shift prompt
    ui.render(
      {
        player,
        opponent: opp,
        mode: 'trainer',
        shiftPrompt: { trainerName: XSS_TAG, nextSpeciesName: XSS_TAG, nextLevel: 12 },
      },
      [player],
      {}
    );
    expect(ui.el.innerHTML).not.toContain('<img');
    expect(ui.el.innerHTML).toContain('&lt;img');
  });

  it('JoedexUI escapes move type/name, creature name/nickname, player/rival names, and searchQuery', () => {
    const root = makeMockEl();
    const ui = new JoedexUI(root, {});
    ui.isOpen = true;
    ui.activeTab = 'party';
    ui.searchQuery = XSS_ATTR;
    ui.state = {
      party: [
        {
          speciesId: 'bulbajoe',
          name: XSS_TAG,
          nickname: XSS_TAG,
          level: 10,
          hp: 20,
          maxHp: 20,
          xp: 0,
          nextXp: 50,
          atk: 10,
          def: 10,
          spd: 10,
          types: [XSS_TAG],
          moves: [{ name: XSS_TAG, type: XSS_TAG, power: 40, pp: 10, maxPp: 10 }],
        },
      ],
      playerName: XSS_TAG,
      rivalName: XSS_TAG,
      joedexCaught: new Set(['bulbajoe']),
      joedexSeen: new Set(['bulbajoe']),
      badges: new Set(),
      defeatedTrainers: new Set(),
    };
    ui.render();
    expect(ui.el.innerHTML).not.toContain('<img');
    expect(ui.el.innerHTML).toContain('&lt;img');

    ui.activeTab = 'joedex';
    ui.render();
    expect(ui.el.innerHTML).not.toContain('" onmouseover="');
    expect(ui.el.innerHTML).toContain('&quot; onmouseover=&quot;');
  });

  it('tradeOfferModal escapes speaker, offered creature nickname, and giveNickname', () => {
    const root = makeMockEl();
    const modal = createTradeOfferModal(root);
    let capturedEl = null;
    root.appendChild = (c) => {
      capturedEl = c;
      return c;
    };
    const modal2 = createTradeOfferModal(root);
    modal2.open({
      npc: { name: XSS_TAG },
      offeredCreature: { speciesId: 'bulbajoe', name: 'Bulbajoe', nickname: XSS_TAG, level: 10 },
      offer: { giveSpeciesId: 'pyrojoe', giveNickname: XSS_TAG, giveLevel: 12 },
    });
    expect(modal.isOpen).toBe(false);
    expect(capturedEl.innerHTML).not.toContain('<img');
    expect(capturedEl.innerHTML).toContain('&lt;img');
  });

  it('TownMapUI escapes rivalName interpolated into Indigo Plateau leader card', () => {
    const root = makeMockEl();
    const ui = new TownMapUI(root, {});
    ui.isOpen = true;
    ui.selectedId = 'indigo_plateau';
    ui.state = {
      rivalName: XSS_TAG,
      playerPos: { x: 0, z: 0 },
      joedexCaught: new Set(),
      joedexSeen: new Set(),
      badges: new Set(),
      defeatedTrainers: new Set(),
      visitedLandmarks: new Set(['pallet_town']),
    };
    ui.render();
    expect(ui.el.innerHTML).not.toContain('<img');
    expect(ui.el.innerHTML).toContain('&lt;img');
  });

  it('NameRaterUI strips angle brackets on save and escapes feedback', () => {
    const root = makeMockEl();
    const ui = new NameRaterUI(root, {});
    const mon = createCreatureInstance('bulbajoe', 5);
    ui.state = { party: [mon] };
    ui.selectedIdx = 0;
    ui.draftName = '<img src=x>';
    ui.isOpen = true;
    ui._saveNickname();
    expect(mon.nickname).not.toMatch(/[<>]/);
  });
});

describe('CV-H2: staticLiteral safe parser & comment scanner', () => {
  it('parses JS object/array literals with comments, single quotes, unquoted keys, hex, and trailing commas', () => {
    const src = `{
      // line comment
      unquoted_key: 'hello\\'world',
      /* block comment */
      nested: [1, -2.5, 0x10, true, false, null, undefined,],
      "quoted": { a: 1, },
    }`;
    const parsed = parseStaticLiteral(src);
    expect(parsed).toEqual({
      unquoted_key: "hello'world",
      nested: [1, -2.5, 16, true, false, null, undefined],
      quoted: { a: 1 },
    });
  });

  it('rejects arbitrary JS execution payloads without executing them', () => {
    globalThis.__cv_h2_pwned = false;
    const payloads = [
      '{ a: (() => { globalThis.__cv_h2_pwned = true; return 1; })() }',
      '{ a: process.exit(1) }',
      '{ a: new Function("globalThis.__cv_h2_pwned = true")() }',
      '{ a: `${globalThis.__cv_h2_pwned = true}` }',
      '[1 + 2]',
    ];
    for (const p of payloads) {
      expect(() => parseStaticLiteral(p)).toThrow(SyntaxError);
    }
    expect(globalThis.__cv_h2_pwned).toBe(false);
    delete globalThis.__cv_h2_pwned;
  });

  it('does not pollute Object.prototype via __proto__ key', () => {
    const parsed = parseStaticLiteral('{ "__proto__": { polluted: true } }');
    expect(({}).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(parsed, '__proto__')).toBe(true);
  });

  it('throws cleanly without infinite looping on unterminated /* block comments', () => {
    expect(() => sliceBalanced('const X = { /* unterminated comment', 10)).toThrow(/unterminated block comment/);
    expect(() => parseStaticLiteral('{ /* unterminated')).toThrow(/unterminated block comment/);
    expect(() => extractStaticLiteral('const X = /* unterminated { a: 1 }', /const X = /, 'X')).toThrow(
      /unterminated block comment/
    );
  });
});
