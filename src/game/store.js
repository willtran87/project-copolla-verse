/**
 * World-facing views of the one game `state` (src/game/state.js), plus change subscriptions.
 *
 * The overworld and interior layers used to keep their own *copies* of story flags, defeated
 * trainers, cut bushes, pushed boulders... refreshed by syncState()/syncWorldState(). A flag a
 * puzzle set in the copy was lost whenever the next sync replaced the copy with main state
 * (the lost-puzzle-flag bug class). Now the layers are bound to a view whose properties read and
 * write the shared `state` directly:
 *
 *  - Set-valued fields (storyFlags, defeatedTrainers, ...) return the live Set on `state`
 *    (created on demand), so `layer.storyFlags.add(x)` *is* `state.storyFlags.add(x)` and a
 *    save picks it up immediately. Replacing the Set on `state` (applySaveData on Continue) is
 *    seen at once, because nothing caches it.
 *  - Array-valued fields kept as arrays in the save (badges, keyItems) are exposed through a
 *    small Set-like adapter (has/add/delete/size/iteration) over the live array.
 *  - Scalars (hasStarter, playerName, repelSteps, ...) are plain accessors; derived values
 *    (badgeCount, leadLevel) are computed on read.
 *
 * Pure module (no DOM / three.js / game imports) so tests can bind it to a plain object.
 */

/** Fields stored as Sets on `state`. */
export const WORLD_SET_KEYS = Object.freeze([
  'storyFlags',
  'defeatedTrainers',
  'defeatedStatics',
  'cutBushesCleared',
  'pushedBoulders',
  'hiddenItemsFound',
]);

/** Fields stored as arrays on `state` but read as Sets by the world layers. */
export const WORLD_ARRAY_SET_KEYS = Object.freeze(['badges', 'keyItems']);

function toSet(val) {
  if (val instanceof Set) return val;
  if (Array.isArray(val)) return new Set(val);
  if (val && typeof val[Symbol.iterator] === 'function' && typeof val !== 'string') return new Set(val);
  return new Set();
}

/** The live Set for `key` on `state`, converting a legacy array/missing value in place. */
export function liveSet(state, key) {
  if (!(state[key] instanceof Set)) state[key] = toSet(state[key]);
  return state[key];
}

/** Set-like adapter over a live array (writes go to the array). */
class ArraySetView {
  constructor(arr) {
    this._arr = arr;
  }
  has(v) {
    return this._arr.includes(v);
  }
  add(v) {
    if (!this._arr.includes(v)) this._arr.push(v);
    return this;
  }
  delete(v) {
    const i = this._arr.indexOf(v);
    if (i < 0) return false;
    this._arr.splice(i, 1);
    return true;
  }
  clear() {
    this._arr.length = 0;
  }
  get size() {
    // addBadge()/addKeyItem() and the save schema keep these arrays duplicate-free.
    return this._arr.length;
  }
  forEach(fn, thisArg) {
    for (const v of this.values()) fn.call(thisArg, v, v, this);
  }
  values() {
    return new Set(this._arr).values();
  }
  keys() {
    return this.values();
  }
  [Symbol.iterator]() {
    return this.values();
  }
}

const arrayViews = new WeakMap();

/** Set-like access to `state[key]`, whether it is an array (normal) or a Set. */
export function liveArraySet(state, key) {
  let val = state[key];
  if (val instanceof Set) return val;
  if (!Array.isArray(val)) {
    val = Array.from(val || []);
    state[key] = val;
  }
  let view = arrayViews.get(val);
  if (!view) {
    view = new ArraySetView(val);
    arrayViews.set(val, view);
  }
  return view;
}

function leadLevelOf(state) {
  const party = Array.isArray(state.party) ? state.party : [];
  const lead = party.find((c) => c && c.hp > 0) || party[0];
  const lvl = Number(lead?.level);
  return Number.isFinite(lvl) ? Math.max(1, Math.floor(lvl)) : 1;
}

/**
 * Property descriptors for a world-facing view of `getState()`. `keys` limits which are made
 * (default: all). Every getter reads `getState()` afresh.
 */
export function worldStateDescriptors(getState, keys = null) {
  const s = () => getState();
  const all = {};
  for (const key of WORLD_SET_KEYS) {
    all[key] = {
      get: () => liveSet(s(), key),
      set: (v) => {
        const st = s();
        const next = toSet(v);
        if (next === st[key]) return;
        // Assigning a new collection replaces the contents but keeps the live Set's identity.
        const target = liveSet(st, key);
        const copy = [...next];
        target.clear();
        for (const x of copy) target.add(x);
      },
    };
  }
  for (const key of WORLD_ARRAY_SET_KEYS) {
    all[key] = {
      get: () => liveArraySet(s(), key),
      set: (v) => {
        const copy = [...toSet(v)];
        const st = s();
        if (Array.isArray(st[key])) {
          st[key].length = 0;
          st[key].push(...copy);
        } else {
          st[key] = copy;
        }
      },
    };
  }
  const bool = (key) => ({ get: () => Boolean(s()[key]), set: (v) => (s()[key] = Boolean(v)) });
  const plain = (key, fallback = null) => ({
    get: () => s()[key] ?? fallback,
    set: (v) => (s()[key] = v),
  });
  Object.assign(all, {
    hasStarter: bool('hasStarter'),
    labRivalDone: bool('labRivalDone'),
    hallOfFame: bool('hallOfFame'),
    starterId: plain('starterId'),
    rivalStarterId: plain('rivalStarterId'),
    playerName: plain('playerName', 'JOE'),
    rivalName: plain('rivalName', 'EVIL JOE'),
    repelSteps: {
      get: () => Math.max(0, Math.floor(Number(s().repelSteps) || 0)),
      set: (v) => (s().repelSteps = Math.max(0, Math.floor(Number(v) || 0))),
    },
    badgeCount: { get: () => liveArraySet(s(), 'badges').size, set: () => {} },
    leadLevel: { get: () => leadLevelOf(s()), set: () => {} },
    safariActive: { get: () => Boolean(s().safari?.active), set: () => {} },
  });
  const out = {};
  for (const key of keys || Object.keys(all)) {
    if (!all[key]) throw new Error(`worldStateDescriptors: unknown key ${key}`);
    out[key] = { ...all[key], enumerable: true, configurable: true };
  }
  return out;
}

/** A standalone view object over `getState()` (what InteriorManager uses as `this.state`). */
export function createWorldStateView(getState, keys = null) {
  return Object.defineProperties({}, worldStateDescriptors(getState, keys));
}

/**
 * Define accessors on an existing object (the Overworld instance) so its `this.storyFlags`
 * etc. become the live fields of `getState()`.
 */
export function bindWorldState(target, getState, keys) {
  Object.defineProperties(target, worldStateDescriptors(getState, keys));
  return target;
}

// ---- change subscriptions ----------------------------------------------------------------

const subscribers = new Set();

/** Subscribe to world-relevant changes: fn({ key, id, value }). Returns unsubscribe. */
export function subscribe(fn) {
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function notifyChange(change) {
  for (const fn of subscribers) {
    try {
      fn(change);
    } catch (err) {
      console.error('[store] subscriber failed', err);
    }
  }
}

/** Set or clear a story flag on `state` and notify subscribers. Returns true if it changed. */
export function setStoryFlag(state, flag, value = true) {
  if (!flag) return false;
  const flags = liveSet(state, 'storyFlags');
  const had = flags.has(flag);
  if (value) flags.add(flag);
  else flags.delete(flag);
  const changed = had !== Boolean(value);
  if (changed) notifyChange({ key: 'storyFlags', id: flag, value: Boolean(value) });
  return changed;
}
