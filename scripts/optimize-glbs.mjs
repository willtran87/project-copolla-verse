#!/usr/bin/env node
/**
 * Idempotent GLB asset optimizer and verifier for `public/models/**\/*.glb`.
 *
 * Optimizations (100% native THREE.GLTFLoader compatible; Draco-safe: KHR_draco_mesh_compression
 * primitives keep their compressed payload untouched and their bufferView is remapped on re-pack):
 *  1. Replace embedded Joe-face PNGs with external shared WebP URIs (`public/models/shared/`).
 *  2. Quantize FLOAT VEC4 WEIGHTS_0 -> normalized UNSIGNED_BYTE (4 B/v, exact sum = 255).
 *  3. Strip all-white FLOAT VEC3 COLOR_0 (within 1e-4) or quantize -> normalized UNSIGNED_SHORT (8 B/v, 4-byte aligned).
 *  4. Quantize FLOAT VEC3 NORMAL -> KHR_mesh_quantization normalized BYTE (4 B/v, 4-byte aligned).
 *  5. Quantize FLOAT VEC2 TEXCOORD_0 in [0, 1] -> normalized UNSIGNED_SHORT (4 B/v).
 *  6. 100% lossless exact-byte vertex welding on eligible indexed primitives.
 *  6b. Animations: drop channels constant at the node rest pose in EVERY clip (clip durations kept via
 *     anchor channels), collapse in-clip constants to 2 keys, prune collinear LINEAR keys (<3e-4 / <1.5e-3 rad)
 *     & repeated STEP keys, dedupe identical timestamp/value accessors; un-share indices accessors for Draco.
 *  6c. Lossless glTF 2.0 JSON compaction: pack every animation-only accessor into ONE shared `bufferView`
 *     (no `target`, 4-byte aligned; mesh / Draco / skin IBM / image bufferViews stay separate) and omit spec
 *     defaults (`interpolation: LINEAR`, `byteOffset: 0`, `doubleSided: false`, `alphaMode: OPAQUE`).
 *  7. Clean binary re-assembly with strict 4-byte alignment and unused accessor/bufferView pruning.
 *
 * Usage:
 *   node scripts/optimize-glbs.mjs           Optimize all GLBs under public/models/
 *   node scripts/optimize-glbs.mjs --verify  Verify all GLBs under public/models/ (read-only)
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const MODELS_ROOT = path.join(REPO_ROOT, 'public', 'models');

const GLB_MAGIC = 0x46546c67; // 'glTF'
const GLB_VERSION = 2;
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

const TARGET_ARRAY_BUFFER = 34962;
const TARGET_ELEMENT_ARRAY_BUFFER = 34963;

const COMP = {
  BYTE: 5120,
  UNSIGNED_BYTE: 5121,
  SHORT: 5122,
  UNSIGNED_SHORT: 5123,
  UNSIGNED_INT: 5125,
  FLOAT: 5126,
};

const COMP_BYTE_SIZE = {
  [COMP.BYTE]: 1,
  [COMP.UNSIGNED_BYTE]: 1,
  [COMP.SHORT]: 2,
  [COMP.UNSIGNED_SHORT]: 2,
  [COMP.UNSIGNED_INT]: 4,
  [COMP.FLOAT]: 4,
};

const TYPE_COMP_COUNT = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
  MAT2: 4,
  MAT3: 9,
  MAT4: 16,
};

const SHARED_IMAGE_HASHES = {
  '7d44f3a8af72': 'joe_face_512.webp',
  'a2a5688a3987': 'joe_face_1024.webp',
};

const SHARED_URI_RE = /(?:^|\/)(joe_face_(?:512|1024)\.webp)$/;

function walkGlbs(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkGlbs(full));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.glb')) {
      results.push(full);
    }
  }
  return results.sort();
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function align4(n) {
  return (n + 3) & ~3;
}

function parseGlb(buf, filePath) {
  if (buf.length < 20) {
    throw new Error(`${filePath}: file too small (${buf.length} bytes)`);
  }
  const magic = buf.readUInt32LE(0);
  const version = buf.readUInt32LE(4);
  const totalLength = buf.readUInt32LE(8);
  if (magic !== GLB_MAGIC) {
    throw new Error(`${filePath}: invalid GLB magic 0x${magic.toString(16)}`);
  }
  if (version !== GLB_VERSION) {
    throw new Error(`${filePath}: unsupported GLB version ${version}`);
  }
  if (totalLength !== buf.length) {
    throw new Error(`${filePath}: header length ${totalLength} !== file size ${buf.length}`);
  }

  const jsonLen = buf.readUInt32LE(12);
  const jsonType = buf.readUInt32LE(16);
  if (jsonType !== CHUNK_JSON) {
    throw new Error(`${filePath}: first chunk is not JSON (0x${jsonType.toString(16)})`);
  }
  if (20 + jsonLen > totalLength) {
    throw new Error(`${filePath}: JSON chunk overflows GLB`);
  }
  const jsonText = buf.subarray(20, 20 + jsonLen).toString('utf8');
  const json = JSON.parse(jsonText);

  let bin = Buffer.alloc(0);
  const binHeaderOffset = 20 + jsonLen;
  if (binHeaderOffset < totalLength) {
    if (binHeaderOffset + 8 > totalLength) {
      throw new Error(`${filePath}: truncated BIN chunk header`);
    }
    const binLen = buf.readUInt32LE(binHeaderOffset);
    const binType = buf.readUInt32LE(binHeaderOffset + 4);
    if (binType !== CHUNK_BIN) {
      throw new Error(`${filePath}: second chunk is not BIN (0x${binType.toString(16)})`);
    }
    if (binHeaderOffset + 8 + binLen !== totalLength) {
      throw new Error(`${filePath}: BIN chunk end (${binHeaderOffset + 8 + binLen}) !== totalLength (${totalLength})`);
    }
    bin = buf.subarray(binHeaderOffset + 8, binHeaderOffset + 8 + binLen);
  }

  return { json, bin };
}

function serializeGlb(json, binBuffer) {
  const jsonRaw = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPaddedLen = align4(jsonRaw.length);
  const jsonPad = jsonPaddedLen - jsonRaw.length;

  const hasBin = binBuffer.length > 0;
  const binPaddedLen = hasBin ? align4(binBuffer.length) : 0;
  const totalLength = 12 + 8 + jsonPaddedLen + (hasBin ? 8 + binPaddedLen : 0);

  const out = Buffer.alloc(totalLength);
  let pos = 0;

  // GLB Header
  out.writeUInt32LE(GLB_MAGIC, pos); pos += 4;
  out.writeUInt32LE(GLB_VERSION, pos); pos += 4;
  out.writeUInt32LE(totalLength, pos); pos += 4;

  // JSON Chunk
  out.writeUInt32LE(jsonPaddedLen, pos); pos += 4;
  out.writeUInt32LE(CHUNK_JSON, pos); pos += 4;
  jsonRaw.copy(out, pos); pos += jsonRaw.length;
  if (jsonPad > 0) {
    out.fill(0x20, pos, pos + jsonPad);
    pos += jsonPad;
  }

  // BIN Chunk
  if (hasBin) {
    out.writeUInt32LE(binPaddedLen, pos); pos += 4;
    out.writeUInt32LE(CHUNK_BIN, pos); pos += 4;
    binBuffer.copy(out, pos); pos += binBuffer.length;
    const binPad = binPaddedLen - binBuffer.length;
    if (binPad > 0) {
      out.fill(0x00, pos, pos + binPad);
    }
  }

  return out;
}

function getAccessorMetrics(acc, bv) {
  const compCount = TYPE_COMP_COUNT[acc.type];
  const compSize = COMP_BYTE_SIZE[acc.componentType];
  if (!compCount || !compSize) {
    throw new Error(`Unsupported accessor type=${acc.type} componentType=${acc.componentType}`);
  }
  const itemBytes = compCount * compSize;
  const stride = (bv && bv.byteStride) ? bv.byteStride : itemBytes;
  return { compCount, compSize, itemBytes, stride };
}

function readFloatComponents(acc, bvEntry) {
  const { compCount, compSize, stride } = getAccessorMetrics(acc, bvEntry);
  if (acc.componentType !== COMP.FLOAT || compSize !== 4) {
    throw new Error(`Expected FLOAT accessor, got componentType=${acc.componentType}`);
  }
  const base = acc.byteOffset || 0;
  const buf = bvEntry.data;
  const out = new Float32Array(acc.count * compCount);
  for (let i = 0; i < acc.count; i++) {
    const vOff = base + i * stride;
    for (let c = 0; c < compCount; c++) {
      out[i * compCount + c] = buf.readFloatLE(vOff + c * 4);
    }
  }
  return out;
}

function readIndexArray(acc, bvEntry) {
  const base = acc.byteOffset || 0;
  const buf = bvEntry.data;
  const { stride } = getAccessorMetrics(acc, bvEntry);
  const out = new Uint32Array(acc.count);
  for (let i = 0; i < acc.count; i++) {
    const off = base + i * stride;
    if (acc.componentType === COMP.UNSIGNED_BYTE) {
      out[i] = buf.readUInt8(off);
    } else if (acc.componentType === COMP.UNSIGNED_SHORT) {
      out[i] = buf.readUInt16LE(off);
    } else if (acc.componentType === COMP.UNSIGNED_INT) {
      out[i] = buf.readUInt32LE(off);
    } else {
      throw new Error(`Unsupported index componentType=${acc.componentType}`);
    }
  }
  return out;
}

function computePositionMinMax(acc, bvEntry) {
  const floats = readFloatComponents(acc, bvEntry);
  if (acc.count === 0) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < acc.count; i++) {
    const x = floats[i * 3];
    const y = floats[i * 3 + 1];
    const z = floats[i * 3 + 2];
    if (x < min[0]) min[0] = x;
    if (y < min[1]) min[1] = y;
    if (z < min[2]) min[2] = z;
    if (x > max[0]) max[0] = x;
    if (y > max[1]) max[1] = y;
    if (z > max[2]) max[2] = z;
  }
  return { min, max };
}

function buildAccessorRefCounts(json) {
  const totalRefs = new Map();
  const locked = new Set();

  const addRef = (idx, lock = false) => {
    if (idx === undefined || idx === null) return;
    totalRefs.set(idx, (totalRefs.get(idx) || 0) + 1);
    if (lock) locked.add(idx);
  };

  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      addRef(prim.indices, false);
      for (const accIdx of Object.values(prim.attributes || {})) {
        addRef(accIdx, false);
      }
      for (const target of prim.targets || []) {
        for (const accIdx of Object.values(target || {})) {
          addRef(accIdx, true);
        }
      }
    }
  }
  for (const skin of json.skins || []) {
    addRef(skin.inverseBindMatrices, true);
  }
  for (const anim of json.animations || []) {
    for (const sampler of anim.samplers || []) {
      addRef(sampler.input, true);
      addRef(sampler.output, true);
    }
  }

  for (const [idx, count] of totalRefs.entries()) {
    if (count > 1) locked.add(idx);
  }

  return { totalRefs, locked };
}

function addExtension(json, name) {
  if (!Array.isArray(json.extensionsUsed)) json.extensionsUsed = [];
  if (!json.extensionsUsed.includes(name)) json.extensionsUsed.push(name);
  if (!Array.isArray(json.extensionsRequired)) json.extensionsRequired = [];
  if (!json.extensionsRequired.includes(name)) json.extensionsRequired.push(name);
}

function hasAnyQuantizedNormal(json) {
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const ni = prim.attributes?.NORMAL;
      if (ni !== undefined) {
        const acc = json.accessors?.[ni];
        if (acc && acc.componentType === COMP.BYTE) return true;
      }
    }
  }
  return false;
}

async function writeFileSafe(filePath, buf) {
  const tmpPath = `${filePath}.tmp-${process.pid}`;
  const isRetryable = (err) => ['EPERM', 'EBUSY', 'EACCES', 'UNKNOWN'].includes(err?.code);
  try {
    fs.writeFileSync(tmpPath, buf);
    for (let attempt = 0; attempt < 15; attempt++) {
      try {
        fs.renameSync(tmpPath, filePath);
        return;
      } catch (err) {
        if (!isRetryable(err)) throw err;
        try {
          fs.copyFileSync(tmpPath, filePath);
          return;
        } catch (copyErr) {
          if (attempt === 14 || !isRetryable(copyErr)) {
            if (attempt === 14) throw copyErr;
          }
        }
        await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
      }
    }
  } finally {
    if (fs.existsSync(tmpPath)) {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Animation optimization (Draco-safe: only touches animation accessors/bufferViews)
// ---------------------------------------------------------------------------

const ANIM_REST_TOL = 1e-4; // channel is "at rest" if every key is within this of the node's TRS
const ANIM_CONST_TOL = 1e-6; // in-clip constant detection
const ANIM_LINEAR_TOL = 3e-4; // translation / scale linear-interpolation error (Euclidean)
const ANIM_QUAT_TOL = 1.5e-3; // rotation slerp angular error (radians, ~0.086 deg)
const ANIM_PATH_COMPS = { translation: 3, rotation: 4, scale: 3 };
const ANIM_MAX_PRUNE_PASSES = 16;

function quatAngle(a, ao, b, bo) {
  // Angular distance (rad) between unit quaternions a & b, hemisphere-insensitive and
  // numerically stable near 0 (uses atan2 of the relative rotation instead of acos).
  const ax = a[ao], ay = a[ao + 1], az = a[ao + 2], aw = a[ao + 3];
  const bx = b[bo], by = b[bo + 1], bz = b[bo + 2], bw = b[bo + 3];
  // r = conj(a) * b
  const rw = aw * bw + ax * bx + ay * by + az * bz;
  const rx = aw * bx - ax * bw - ay * bz + az * by;
  const ry = aw * by + ax * bz - ay * bw - az * bx;
  const rz = aw * bz - ax * by + ay * bx - az * bw;
  return 2 * Math.atan2(Math.hypot(rx, ry, rz), Math.abs(rw));
}

function slerpQuat(out, a, ao, b, bo, t) {
  let bx = b[bo], by = b[bo + 1], bz = b[bo + 2], bw = b[bo + 3];
  const ax = a[ao], ay = a[ao + 1], az = a[ao + 2], aw = a[ao + 3];
  let cos = ax * bx + ay * by + az * bz + aw * bw;
  if (cos < 0) {
    bx = -bx; by = -by; bz = -bz; bw = -bw; cos = -cos;
  }
  let s0;
  let s1;
  if (cos > 0.9995) {
    s0 = 1 - t;
    s1 = t;
  } else {
    const theta = Math.acos(Math.min(1, cos));
    const sin = Math.sin(theta);
    s0 = Math.sin((1 - t) * theta) / sin;
    s1 = Math.sin(t * theta) / sin;
  }
  out[0] = s0 * ax + s1 * bx;
  out[1] = s0 * ay + s1 * by;
  out[2] = s0 * az + s1 * bz;
  out[3] = s0 * aw + s1 * bw;
  const len = Math.hypot(out[0], out[1], out[2], out[3]) || 1;
  out[0] /= len; out[1] /= len; out[2] /= len; out[3] /= len;
}

/** Max linear/slerp error of original keys (a+1..b-1) against the segment a -> b. */
function segmentError(times, vals, n, isQuat, a, b) {
  const span = times[b] - times[a];
  if (!(span > 0)) return Infinity;
  let worst = 0;
  const tmp = [0, 0, 0, 0];
  for (let k = a + 1; k < b; k++) {
    const t = (times[k] - times[a]) / span;
    let err;
    if (isQuat) {
      slerpQuat(tmp, vals, a * 4, vals, b * 4, t);
      err = quatAngle(tmp, 0, vals, k * 4);
    } else {
      let s = 0;
      for (let c = 0; c < n; c++) {
        const interp = vals[a * n + c] + (vals[b * n + c] - vals[a * n + c]) * t;
        const d = interp - vals[k * n + c];
        s += d * d;
      }
      err = Math.sqrt(s);
    }
    if (err > worst) worst = err;
  }
  return worst;
}

function subsetKeys(times, vals, n, keep) {
  const t = new Float32Array(keep.length);
  const v = new Float32Array(keep.length * n);
  for (let i = 0; i < keep.length; i++) {
    t[i] = times[keep[i]];
    for (let c = 0; c < n; c++) v[i * n + c] = vals[keep[i] * n + c];
  }
  return { times: t, vals: v };
}

function isConstantKeys(vals, n, count) {
  for (let k = 1; k < count; k++) {
    for (let c = 0; c < n; c++) {
      if (Math.abs(vals[k * n + c] - vals[c]) > ANIM_CONST_TOL) return false;
    }
  }
  return true;
}

/** One greedy pass: repeatedly drop the interior key with the smallest in-tolerance error. */
function linearPrunePass(times, vals, n, isQuat) {
  const count = times.length;
  const tol = isQuat ? ANIM_QUAT_TOL : ANIM_LINEAR_TOL;
  const kept = Array.from({ length: count }, (_, i) => i);
  const errAt = new Map();
  const errFor = (pos) => segmentError(times, vals, n, isQuat, kept[pos - 1], kept[pos + 1]);
  // Error of key `i` is measured against the *current* kept neighbours and every original
  // key in between (so dropped keys can never drift beyond tolerance within a pass).
  const recompute = (pos) => {
    if (pos <= 0 || pos >= kept.length - 1) return;
    errAt.set(kept[pos], errFor(pos));
  };
  for (let p = 1; p < kept.length - 1; p++) recompute(p);
  for (;;) {
    let bestPos = -1;
    let bestErr = Infinity;
    for (let p = 1; p < kept.length - 1; p++) {
      const e = errAt.get(kept[p]);
      if (e < tol && e < bestErr) {
        bestErr = e;
        bestPos = p;
      }
    }
    if (bestPos < 0) break;
    errAt.delete(kept[bestPos]);
    kept.splice(bestPos, 1);
    recompute(bestPos - 1);
    recompute(bestPos);
  }
  return kept;
}

/** STEP: interior keys equal to the previously kept key are redundant (exactly lossless). */
function stepPrune(times, vals, n) {
  const count = times.length;
  const kept = [0];
  for (let k = 1; k < count - 1; k++) {
    const prev = kept[kept.length - 1];
    let same = true;
    for (let c = 0; c < n; c++) {
      if (vals[k * n + c] !== vals[prev * n + c]) {
        same = false;
        break;
      }
    }
    if (!same) kept.push(k);
  }
  if (count > 1) kept.push(count - 1);
  return kept;
}

/** Collapse constant -> 2 keys; prune LINEAR collinear keys (to fixpoint) / STEP repeats. */
function simplifyChannelKeys(times, vals, n, path, interp, stats) {
  const before = times.length;
  if (before <= 2) return { times, vals };
  if (interp !== 'LINEAR' && interp !== 'STEP') return { times, vals };

  if (isConstantKeys(vals, n, before)) {
    const r = subsetKeys(times, vals, n, [0, before - 1]);
    stats.channelsCollapsed++;
    stats.keyframesPruned += before - 2;
    return r;
  }

  let cur = { times, vals };
  for (let pass = 0; pass < ANIM_MAX_PRUNE_PASSES; pass++) {
    if (cur.times.length <= 2) break;
    const kept =
      interp === 'STEP'
        ? stepPrune(cur.times, cur.vals, n)
        : linearPrunePass(cur.times, cur.vals, n, path === 'rotation');
    if (kept.length === cur.times.length) break;
    cur = subsetKeys(cur.times, cur.vals, n, kept);
  }
  stats.keyframesPruned += before - cur.times.length;
  if (cur.times.length === 2 && isConstantKeys(cur.vals, n, 2)) {
    // already minimal
  }
  // Track worst-case deviation vs. the original keys (reporting only).
  if (interp === 'LINEAR' && cur.times.length < before) {
    const isQuat = path === 'rotation';
    const tmp = [0, 0, 0, 0];
    let j = 0;
    for (let k = 0; k < before; k++) {
      while (j < cur.times.length - 2 && cur.times[j + 1] < times[k]) j++;
      const a = j;
      const b = j + 1;
      const span = cur.times[b] - cur.times[a];
      const t = span > 0 ? Math.min(1, Math.max(0, (times[k] - cur.times[a]) / span)) : 0;
      let err;
      if (isQuat) {
        slerpQuat(tmp, cur.vals, a * 4, cur.vals, b * 4, t);
        err = quatAngle(tmp, 0, vals, k * 4);
        if (err > stats.maxRotErrRad) stats.maxRotErrRad = err;
      } else {
        let s = 0;
        for (let c = 0; c < n; c++) {
          const d = cur.vals[a * n + c] + (cur.vals[b * n + c] - cur.vals[a * n + c]) * t - vals[k * n + c];
          s += d * d;
        }
        err = Math.sqrt(s);
        if (err > stats.maxLinErr) stats.maxLinErr = err;
      }
    }
  }
  return cur;
}

function isRestChannel(vals, n, path, rest) {
  const count = vals.length / n;
  for (let k = 0; k < count; k++) {
    if (path === 'rotation') {
      let dPos = 0;
      let dNeg = 0;
      for (let c = 0; c < 4; c++) {
        dPos = Math.max(dPos, Math.abs(vals[k * 4 + c] - rest[c]));
        dNeg = Math.max(dNeg, Math.abs(vals[k * 4 + c] + rest[c]));
      }
      if (Math.min(dPos, dNeg) > ANIM_REST_TOL) return false;
    } else {
      for (let c = 0; c < n; c++) {
        if (Math.abs(vals[k * n + c] - rest[c]) > ANIM_REST_TOL) return false;
      }
    }
  }
  return true;
}

function nodeRest(json, nodeIdx, path) {
  const node = json.nodes?.[nodeIdx];
  if (!node || node.matrix) return null;
  if (path === 'translation') return node.translation || [0, 0, 0];
  if (path === 'rotation') return node.rotation || [0, 0, 0, 1];
  if (path === 'scale') return node.scale || [1, 1, 1];
  return null;
}

function animAccessorReadable(json, bvEntries, idx, type) {
  const acc = json.accessors?.[idx];
  return !!(
    acc &&
    acc.type === type &&
    acc.componentType === COMP.FLOAT &&
    !acc.normalized &&
    !acc.sparse &&
    acc.bufferView !== undefined &&
    bvEntries[acc.bufferView]
  );
}

/**
 * Draco-safe animation optimization. Rebuilds every animation's samplers/accessors/bufferViews
 * from decoded keyframes; mesh (incl. KHR_draco_mesh_compression) data is never touched.
 */
function optimizeAnimations(json, bvEntries, allocBufferView, stats) {
  const anims = json.animations;
  if (!Array.isArray(anims) || anims.length === 0) return;

  // Decode every channel; bail out (leave animations untouched) on anything unexpected.
  const decoded = [];
  for (let ai = 0; ai < anims.length; ai++) {
    const anim = anims[ai];
    const list = [];
    for (const ch of anim.channels || []) {
      const sampler = anim.samplers?.[ch.sampler];
      const path = ch.target?.path;
      const n = ANIM_PATH_COMPS[path];
      if (!sampler || ch.target?.node === undefined || !n || ch.target.extensions || ch.extensions) return;
      if (!animAccessorReadable(json, bvEntries, sampler.input, 'SCALAR')) return;
      if (!animAccessorReadable(json, bvEntries, sampler.output, n === 3 ? 'VEC3' : 'VEC4')) return;
      const interp = sampler.interpolation || 'LINEAR';
      const inAcc = json.accessors[sampler.input];
      const outAcc = json.accessors[sampler.output];
      if (interp === 'CUBICSPLINE' ? outAcc.count !== inAcc.count * 3 : outAcc.count !== inAcc.count) return;
      const times = readFloatComponents(inAcc, bvEntries[inAcc.bufferView]);
      const vals = readFloatComponents(outAcc, bvEntries[outAcc.bufferView]);
      list.push({
        node: ch.target.node,
        path,
        n,
        interp,
        explicitInterp: sampler.interpolation,
        chExtras: ch.extras,
        times,
        vals,
      });
    }
    decoded.push(list);
    if ((anim.channels || []).length === 0 && (anim.samplers || []).length > 0) return;
  }

  const totalBefore = decoded.reduce((s, l) => s + l.length, 0);
  stats.channelsBefore += totalBefore;

  // 1. Per-channel key simplification (constant collapse, collinear / repeat pruning).
  const origEnd = decoded.map((list) => list.reduce((m, c) => Math.max(m, c.times.length ? c.times[c.times.length - 1] : 0), 0));
  for (const list of decoded) {
    for (const c of list) {
      c.local = { channelsCollapsed: 0, keyframesPruned: 0, maxRotErrRad: 0, maxLinErr: 0 };
      c.keysBefore = c.times.length;
      const r = simplifyChannelKeys(c.times, c.vals, c.n, c.path, c.interp, c.local);
      c.times = r.times;
      c.vals = r.vals;
    }
  }

  // 2. Always-rest pairs: constant at the node's rest pose in EVERY clip of this GLB.
  const pairInfo = new Map(); // key -> { animated: bool }
  for (const list of decoded) {
    for (const c of list) {
      const key = `${c.node}:${c.path}`;
      const rest = nodeRest(json, c.node, c.path);
      const atRest = !!rest && c.interp !== 'CUBICSPLINE' && isRestChannel(c.vals, c.n, c.path, rest);
      const prev = pairInfo.get(key);
      pairInfo.set(key, { animated: (prev ? prev.animated : false) || !atRest });
    }
  }

  // 3. Build the retained channel list per clip, keeping duration anchors so clip lengths stay exact.
  const retained = decoded.map((list, ai) => {
    const keep = [];
    const dropped = [];
    for (const c of list) {
      if (pairInfo.get(`${c.node}:${c.path}`).animated) keep.push(c);
      else dropped.push(c);
    }
    const keptEnd = keep.reduce((m, c) => Math.max(m, c.times.length ? c.times[c.times.length - 1] : 0), 0);
    if (dropped.length > 0 && (keep.length === 0 || keptEnd < origEnd[ai])) {
      const anchor = dropped.find((c) => c.times.length && c.times[c.times.length - 1] === origEnd[ai]);
      if (anchor) {
        // Constant rest channel collapsed to [tStart, tEnd] only so the clip keeps its exact duration.
        const k = anchor.times.length;
        const r = k > 2 ? subsetKeys(anchor.times, anchor.vals, anchor.n, [0, k - 1]) : anchor;
        anchor.times = r.times;
        anchor.vals = r.vals;
        keep.push(anchor);
        dropped.splice(dropped.indexOf(anchor), 1);
        stats.durationAnchors++;
      }
    }
    // Collapse non-anchor constant multi-keyframe tracks down to 1 keyframe while preserving exact clip end time.
    let maxEnd = 0;
    for (const c of keep) {
      const end = c.times.length ? c.times[c.times.length - 1] : 0;
      if (end > maxEnd) maxEnd = end;
    }
    let endHolders = 0;
    for (const c of keep) {
      if (c.times.length && c.times[c.times.length - 1] === maxEnd) endHolders++;
    }
    for (const c of keep) {
      if (c.interp === 'CUBICSPLINE' || c.times.length < 2) continue;
      if (!isConstantKeys(c.vals, c.n, c.times.length)) continue;
      const endsClip = c.times[c.times.length - 1] === maxEnd;
      if (endsClip && endHolders <= 1) continue;
      const r = subsetKeys(c.times, c.vals, c.n, [0]);
      c.times = r.times;
      c.vals = r.vals;
      if (endsClip) endHolders--;
    }
    stats.channelsDropped += dropped.length;
    for (const c of dropped) stats.keyframesInDroppedChannels += c.keysBefore;
    for (const c of keep) {
      stats.channelsCollapsed += c.local.channelsCollapsed;
      stats.keyframesPruned += c.keysBefore - c.times.length;
      stats.maxRotErrRad = Math.max(stats.maxRotErrRad, c.local.maxRotErrRad);
      stats.maxLinErr = Math.max(stats.maxLinErr, c.local.maxLinErr);
    }
    return keep;
  });

  // 4. Re-emit samplers/channels with deduplicated timestamp / value accessors.
  const accCache = new Map();
  const emitAccessor = (role, type, floats, n) => {
    const bytes = Buffer.from(floats.buffer, floats.byteOffset, floats.byteLength);
    const hash = crypto.createHash('sha1').update(bytes).digest('hex');
    const key = `${role}|${type}|${floats.length / n}|${hash}`;
    let idx = accCache.get(key);
    if (idx !== undefined) {
      stats.animAccessorsDeduped++;
      return idx;
    }
    const bv = allocBufferView(Buffer.from(bytes));
    const acc = { bufferView: bv, componentType: COMP.FLOAT, count: floats.length / n, type };
    if (role === 'I') {
      let mn = Infinity;
      let mx = -Infinity;
      for (let i = 0; i < floats.length; i++) {
        if (floats[i] < mn) mn = floats[i];
        if (floats[i] > mx) mx = floats[i];
      }
      acc.min = [mn];
      acc.max = [mx];
    }
    idx = json.accessors.length;
    json.accessors.push(acc);
    accCache.set(key, idx);
    return idx;
  };

  for (let ai = 0; ai < anims.length; ai++) {
    const anim = anims[ai];
    const samplers = [];
    const channels = [];
    const samplerKeys = new Map();
    for (const c of retained[ai]) {
      const input = emitAccessor('I', 'SCALAR', c.times, 1);
      const type = c.n === 3 ? 'VEC3' : 'VEC4';
      const output = emitAccessor('O', type, c.vals, c.n);
      const sKey = `${input}|${output}|${c.interp}`;
      let sIdx = samplerKeys.get(sKey);
      if (sIdx === undefined) {
        sIdx = samplers.length;
        const s = { input };
        if (c.explicitInterp !== undefined && c.explicitInterp !== 'LINEAR') s.interpolation = c.explicitInterp;
        s.output = output;
        samplers.push(s);
        samplerKeys.set(sKey, sIdx);
      }
      const ch = { sampler: sIdx, target: { node: c.node, path: c.path } };
      if (c.chExtras !== undefined) ch.extras = c.chExtras;
      channels.push(ch);
    }
    anim.channels = channels;
    anim.samplers = samplers;
    stats.channelsAfter += channels.length;
  }
}

/**
 * Pack all animation-only accessors into ONE shared bufferView (no `target`: forbidden on animation
 * bufferViews by glTF 2.0). Accessors that are also used by meshes / skins, and bufferViews that also back
 * meshes, images, Draco payloads or sparse data, are left untouched.
 */
function packAnimationAccessors(json, bvEntries, allocBufferView, stats) {
  const accessors = json.accessors || [];
  const animAcc = new Set();
  for (const anim of json.animations || []) {
    for (const s of anim.samplers || []) {
      if (s.input !== undefined) animAcc.add(s.input);
      if (s.output !== undefined) animAcc.add(s.output);
    }
  }
  if (animAcc.size === 0) return;

  // Accessors with any non-animation use (live references only; orphans are pruned later).
  const nonAnimAcc = new Set();
  const blockedBv = new Set();
  const addNonAnim = (i) => {
    if (i !== undefined && i !== null) nonAnimAcc.add(i);
  };
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      addNonAnim(prim.indices);
      for (const ai of Object.values(prim.attributes || {})) addNonAnim(ai);
      for (const t of prim.targets || []) for (const ai of Object.values(t || {})) addNonAnim(ai);
      const d = prim.extensions?.KHR_draco_mesh_compression;
      if (d && d.bufferView !== undefined) blockedBv.add(d.bufferView);
    }
  }
  for (const skin of json.skins || []) addNonAnim(skin.inverseBindMatrices);
  for (const img of json.images || []) if (img.bufferView !== undefined) blockedBv.add(img.bufferView);
  for (const i of nonAnimAcc) {
    const a = accessors[i];
    if (a?.bufferView !== undefined) blockedBv.add(a.bufferView);
  }
  for (const i of animAcc) {
    const a = accessors[i];
    if (a?.sparse) {
      if (a.sparse.indices?.bufferView !== undefined) blockedBv.add(a.sparse.indices.bufferView);
      if (a.sparse.values?.bufferView !== undefined) blockedBv.add(a.sparse.values.bufferView);
    }
  }

  const eligible = [...animAcc]
    .filter((i) => {
      const a = accessors[i];
      if (!a || a.sparse || a.bufferView === undefined || nonAnimAcc.has(i)) return false;
      const e = bvEntries[a.bufferView];
      return !!e && e.byteStride === undefined && !blockedBv.has(a.bufferView);
    })
    .sort((a, b) => a - b);
  if (eligible.length === 0) return;

  const chunks = [];
  let cursor = 0;
  const placements = [];
  for (const i of eligible) {
    const a = accessors[i];
    const { itemBytes } = getAccessorMetrics(a, null);
    const start = a.byteOffset || 0;
    const len = a.count * itemBytes;
    const src = bvEntries[a.bufferView].data;
    if (start + len > src.length) return; // malformed: leave everything as-is
    const aligned = align4(cursor);
    if (aligned > cursor) chunks.push(Buffer.alloc(aligned - cursor, 0));
    cursor = aligned;
    placements.push({ i, offset: cursor });
    chunks.push(Buffer.from(src.subarray(start, start + len)));
    cursor += len;
  }
  const packedIdx = allocBufferView(Buffer.concat(chunks, cursor));
  for (const { i, offset } of placements) {
    accessors[i].bufferView = packedIdx;
    if (offset === 0) delete accessors[i].byteOffset;
    else accessors[i].byteOffset = offset;
  }
  stats.animAccessorsPacked += placements.length;
}

/** Omit glTF 2.0 spec-default properties (loader-equivalent, strictly lossless). */
function omitSpecDefaults(json) {
  for (const anim of json.animations || []) {
    for (const s of anim.samplers || []) {
      if (s.interpolation === 'LINEAR') delete s.interpolation;
    }
  }
  for (const acc of json.accessors || []) {
    if (acc.byteOffset === 0) delete acc.byteOffset;
    if (acc.sparse) {
      if (acc.sparse.indices?.byteOffset === 0) delete acc.sparse.indices.byteOffset;
      if (acc.sparse.values?.byteOffset === 0) delete acc.sparse.values.byteOffset;
    }
  }
  for (const mat of json.materials || []) {
    if (mat.doubleSided === false) delete mat.doubleSided;
    if (mat.alphaMode === 'OPAQUE') delete mat.alphaMode;
  }
}

/** Give every non-Draco primitive its own indices accessor (same bytes) so Draco can compress it. */
function splitSharedIndexAccessors(json, stats) {
  const accessors = json.accessors;
  if (!accessors) return;
  const seen = new Set();
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const idx = prim.indices;
      if (idx === undefined || idx === null) continue;
      if (!seen.has(idx)) {
        seen.add(idx);
        continue;
      }
      const acc = accessors[idx];
      if (!acc || acc.sparse || acc.bufferView === undefined) continue;
      accessors.push({ ...acc });
      prim.indices = accessors.length - 1;
      stats.sharedIndicesSplit++;
    }
  }
}

async function optimizeGlbFile(filePath, stats) {
  const origBuf = fs.readFileSync(filePath);
  const { json, bin } = parseGlb(origBuf, filePath);

  // Extract every bufferView into an isolated Buffer entry so updates never clobber siblings
  const bvEntries = (json.bufferViews || []).map((bv) => {
    const start = bv.byteOffset || 0;
    const end = start + bv.byteLength;
    return {
      data: Buffer.from(bin.subarray(start, end)),
      byteStride: bv.byteStride,
      target: bv.target,
    };
  });

  const allocBufferView = (data, { byteStride, target } = {}) => {
    const idx = bvEntries.length;
    bvEntries.push({ data, byteStride, target });
    return idx;
  };

  // 1. Replace embedded Joe-face PNGs (or normalize existing shared WebP URIs)
  const relDirToShared = path.posix.relative(
    path.posix.dirname(path.relative(MODELS_ROOT, filePath).split(path.sep).join('/')),
    'shared'
  );
  const makeSharedUri = (filename) =>
    relDirToShared ? `${relDirToShared}/${filename}` : filename;

  for (const img of json.images || []) {
    if (img.bufferView !== undefined) {
      const bv = bvEntries[img.bufferView];
      if (!bv) throw new Error(`${filePath}: missing image bufferView ${img.bufferView}`);
      const sha1Prefix = crypto.createHash('sha1').update(bv.data).digest('hex').slice(0, 12);
      const sharedName = SHARED_IMAGE_HASHES[sha1Prefix];
      if (sharedName) {
        delete img.bufferView;
        img.mimeType = 'image/webp';
        img.uri = makeSharedUri(sharedName);
        stats.imagesExternalized++;
      }
    } else if (typeof img.uri === 'string') {
      const m = img.uri.match(SHARED_URI_RE);
      if (m) {
        delete img.bufferView;
        img.mimeType = 'image/webp';
        img.uri = makeSharedUri(m[1]);
      }
    }
  }

  // Un-share indices accessors between primitives (lossless) so each can be welded / Draco-compressed
  splitSharedIndexAccessors(json, stats);

  // Build ref-counts before attribute transformations
  const { totalRefs, locked } = buildAccessorRefCounts(json);
  const accessors = json.accessors || [];
  let usedMeshQuantization = hasAnyQuantizedNormal(json);

  // 2-5. Transform primitive attributes
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      if (prim.extensions?.KHR_draco_mesh_compression) continue;
      const attrs = prim.attributes || {};

      // WEIGHTS_0: FLOAT VEC4 -> normalized UNSIGNED_BYTE (4 B/v, exact sum 255)
      if (attrs.WEIGHTS_0 !== undefined && !locked.has(attrs.WEIGHTS_0)) {
        const acc = accessors[attrs.WEIGHTS_0];
        if (acc.componentType === COMP.FLOAT && acc.type === 'VEC4' && !acc.sparse) {
          const floats = readFloatComponents(acc, bvEntries[acc.bufferView]);
          const out = new Uint8Array(acc.count * 4);
          for (let i = 0; i < acc.count; i++) {
            const base = i * 4;
            let w0 = Math.max(0, floats[base]);
            let w1 = Math.max(0, floats[base + 1]);
            let w2 = Math.max(0, floats[base + 2]);
            let w3 = Math.max(0, floats[base + 3]);
            const fSum = w0 + w1 + w2 + w3;
            if (fSum <= 0) {
              out[base] = 255;
              out[base + 1] = 0;
              out[base + 2] = 0;
              out[base + 3] = 0;
              continue;
            }
            if (Math.abs(fSum - 1) > 1e-4) {
              w0 /= fSum;
              w1 /= fSum;
              w2 /= fSum;
              w3 /= fSum;
            }
            const ws = [clamp(w0, 0, 1), clamp(w1, 0, 1), clamp(w2, 0, 1), clamp(w3, 0, 1)];
            let maxIdx = 0;
            for (let k = 1; k < 4; k++) {
              if (ws[k] > ws[maxIdx]) maxIdx = k;
            }
            const q = [
              Math.round(ws[0] * 255),
              Math.round(ws[1] * 255),
              Math.round(ws[2] * 255),
              Math.round(ws[3] * 255),
            ];
            const qSum = q[0] + q[1] + q[2] + q[3];
            q[maxIdx] = clamp(q[maxIdx] + (255 - qSum), 0, 255);
            out[base] = q[0];
            out[base + 1] = q[1];
            out[base + 2] = q[2];
            out[base + 3] = q[3];
          }
          acc.bufferView = allocBufferView(Buffer.from(out.buffer), { target: TARGET_ARRAY_BUFFER });
          acc.byteOffset = 0;
          acc.componentType = COMP.UNSIGNED_BYTE;
          acc.normalized = true;
          delete acc.min;
          delete acc.max;
          stats.weightsQuantized++;
        }
      }

      // COLOR_0: Strip all-white VEC3 or FLOAT -> normalized UNSIGNED_SHORT (8 B/v)
      if (attrs.COLOR_0 !== undefined && !locked.has(attrs.COLOR_0)) {
        const acc = accessors[attrs.COLOR_0];
        if (acc.componentType === COMP.FLOAT && (acc.type === 'VEC3' || acc.type === 'VEC4') && !acc.sparse) {
          const floats = readFloatComponents(acc, bvEntries[acc.bufferView]);
          if (acc.type === 'VEC3') {
            let allWhite = true;
            for (let i = 0; i < floats.length; i++) {
              if (Math.abs(floats[i] - 1) > 1e-4) {
                allWhite = false;
                break;
              }
            }
            if (allWhite) {
              delete attrs.COLOR_0;
              stats.colorsStripped++;
            } else {
              const out = new Uint16Array(acc.count * 4);
              for (let i = 0; i < acc.count; i++) {
                out[i * 4] = Math.round(clamp(floats[i * 3], 0, 1) * 65535);
                out[i * 4 + 1] = Math.round(clamp(floats[i * 3 + 1], 0, 1) * 65535);
                out[i * 4 + 2] = Math.round(clamp(floats[i * 3 + 2], 0, 1) * 65535);
                out[i * 4 + 3] = 65535;
              }
              acc.bufferView = allocBufferView(Buffer.from(out.buffer), {
                byteStride: 8,
                target: TARGET_ARRAY_BUFFER,
              });
              acc.byteOffset = 0;
              acc.componentType = COMP.UNSIGNED_SHORT;
              acc.normalized = true;
              delete acc.min;
              delete acc.max;
              stats.colorsQuantized++;
            }
          } else {
            const out = new Uint16Array(acc.count * 4);
            for (let i = 0; i < out.length; i++) {
              out[i] = Math.round(clamp(floats[i], 0, 1) * 65535);
            }
            acc.bufferView = allocBufferView(Buffer.from(out.buffer), {
              target: TARGET_ARRAY_BUFFER,
            });
            acc.byteOffset = 0;
            acc.componentType = COMP.UNSIGNED_SHORT;
            acc.normalized = true;
            delete acc.min;
            delete acc.max;
            stats.colorsQuantized++;
          }
        }
      }

      // NORMAL: FLOAT VEC3 -> KHR_mesh_quantization normalized BYTE (4 B/v, stride 4)
      if (attrs.NORMAL !== undefined && !locked.has(attrs.NORMAL)) {
        const acc = accessors[attrs.NORMAL];
        if (acc.componentType === COMP.FLOAT && acc.type === 'VEC3' && !acc.sparse) {
          const floats = readFloatComponents(acc, bvEntries[acc.bufferView]);
          const out = new Int8Array(acc.count * 4);
          for (let i = 0; i < acc.count; i++) {
            let nx = floats[i * 3];
            let ny = floats[i * 3 + 1];
            let nz = floats[i * 3 + 2];
            const len = Math.hypot(nx, ny, nz);
            if (len > 1e-8) {
              nx /= len;
              ny /= len;
              nz /= len;
            } else {
              nx = 0;
              ny = 0;
              nz = 0;
            }
            out[i * 4] = clamp(Math.round(nx * 127), -127, 127);
            out[i * 4 + 1] = clamp(Math.round(ny * 127), -127, 127);
            out[i * 4 + 2] = clamp(Math.round(nz * 127), -127, 127);
            out[i * 4 + 3] = 0;
          }
          acc.bufferView = allocBufferView(Buffer.from(out.buffer), {
            byteStride: 4,
            target: TARGET_ARRAY_BUFFER,
          });
          acc.byteOffset = 0;
          acc.componentType = COMP.BYTE;
          acc.normalized = true;
          delete acc.min;
          delete acc.max;
          usedMeshQuantization = true;
          stats.normalsQuantized++;
        }
      }

      // TEXCOORD_0: FLOAT VEC2 in [0, 1] -> normalized UNSIGNED_SHORT (4 B/v)
      if (attrs.TEXCOORD_0 !== undefined && !locked.has(attrs.TEXCOORD_0)) {
        const acc = accessors[attrs.TEXCOORD_0];
        if (acc.componentType === COMP.FLOAT && acc.type === 'VEC2' && !acc.sparse) {
          const floats = readFloatComponents(acc, bvEntries[acc.bufferView]);
          let inUnitRange = true;
          for (let i = 0; i < floats.length; i++) {
            if (floats[i] < 0 || floats[i] > 1) {
              inUnitRange = false;
              break;
            }
          }
          if (inUnitRange) {
            const out = new Uint16Array(acc.count * 2);
            for (let i = 0; i < out.length; i++) {
              out[i] = Math.round(clamp(floats[i], 0, 1) * 65535);
            }
            acc.bufferView = allocBufferView(Buffer.from(out.buffer), {
              target: TARGET_ARRAY_BUFFER,
            });
            acc.byteOffset = 0;
            acc.componentType = COMP.UNSIGNED_SHORT;
            acc.normalized = true;
            delete acc.min;
            delete acc.max;
            stats.uvsQuantized++;
          }
        }
      }

      // 6. 100% Lossless Exact Vertex Welding (indexed primitives without targets, refCount === 1)
      const attrEntries = Object.entries(attrs).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
      const canWeld =
        prim.indices !== undefined &&
        (!prim.targets || prim.targets.length === 0) &&
        totalRefs.get(prim.indices) === 1 &&
        !locked.has(prim.indices) &&
        attrEntries.length > 0 &&
        attrEntries.every(([, ai]) => {
          const a = accessors[ai];
          return a && totalRefs.get(ai) === 1 && !locked.has(ai) && !a.sparse && a.bufferView !== undefined;
        });

      if (canWeld) {
        const vertexCount = accessors[attrEntries[0][1]].count;
        const allSameCount = attrEntries.every(([, ai]) => accessors[ai].count === vertexCount);
        const idxAcc = accessors[prim.indices];
        if (allSameCount && !idxAcc.sparse && idxAcc.bufferView !== undefined && vertexCount > 0) {
          const attrInfos = attrEntries.map(([name, ai]) => {
            const acc = accessors[ai];
            const bv = bvEntries[acc.bufferView];
            const metrics = getAccessorMetrics(acc, bv);
            return {
              name,
              acc,
              bv,
              baseOffset: acc.byteOffset || 0,
              itemBytes: metrics.itemBytes,
              stride: metrics.stride,
            };
          });

          const totalKeyBytes = attrInfos.reduce((sum, a) => sum + a.itemBytes, 0);
          const keyScratch = Buffer.allocUnsafe(totalKeyBytes);
          const keyToNewIdx = new Map();
          const remap = new Uint32Array(vertexCount);
          const keptOldIndices = [];

          for (let v = 0; v < vertexCount; v++) {
            let kOff = 0;
            for (let a = 0; a < attrInfos.length; a++) {
              const info = attrInfos[a];
              const srcOff = info.baseOffset + v * info.stride;
              info.bv.data.copy(keyScratch, kOff, srcOff, srcOff + info.itemBytes);
              kOff += info.itemBytes;
            }
            const key = keyScratch.toString('latin1');
            let newIdx = keyToNewIdx.get(key);
            if (newIdx === undefined) {
              newIdx = keptOldIndices.length;
              keyToNewIdx.set(key, newIdx);
              keptOldIndices.push(v);
            }
            remap[v] = newIdx;
          }

          const newVertexCount = keptOldIndices.length;
          if (newVertexCount < vertexCount) {
            stats.verticesBefore += vertexCount;
            stats.verticesAfter += newVertexCount;
            stats.primitivesWelded++;

            for (const info of attrInfos) {
              const compacted = Buffer.alloc(newVertexCount * info.stride);
              for (let nv = 0; nv < newVertexCount; nv++) {
                const ov = keptOldIndices[nv];
                const srcOff = info.baseOffset + ov * info.stride;
                info.bv.data.copy(compacted, nv * info.stride, srcOff, srcOff + info.stride);
              }
              info.acc.bufferView = allocBufferView(compacted, {
                byteStride: info.bv.byteStride,
                target: info.bv.target || TARGET_ARRAY_BUFFER,
              });
              info.acc.byteOffset = 0;
              info.acc.count = newVertexCount;
            }

            const oldIndices = readIndexArray(idxAcc, bvEntries[idxAcc.bufferView]);
            const useUShort = newVertexCount - 1 <= 65535;
            let newIdxBuf;
            if (useUShort) {
              const arr = new Uint16Array(oldIndices.length);
              for (let i = 0; i < oldIndices.length; i++) arr[i] = remap[oldIndices[i]];
              newIdxBuf = Buffer.from(arr.buffer);
              idxAcc.componentType = COMP.UNSIGNED_SHORT;
            } else {
              const arr = new Uint32Array(oldIndices.length);
              for (let i = 0; i < oldIndices.length; i++) arr[i] = remap[oldIndices[i]];
              newIdxBuf = Buffer.from(arr.buffer);
              idxAcc.componentType = COMP.UNSIGNED_INT;
            }
            idxAcc.bufferView = allocBufferView(newIdxBuf, { target: TARGET_ELEMENT_ARRAY_BUFFER });
            idxAcc.byteOffset = 0;
            delete idxAcc.min;
            delete idxAcc.max;
          }
        }
      }

      // Recompute exact POSITION min & max
      if (attrs.POSITION !== undefined) {
        const posAcc = accessors[attrs.POSITION];
        if (posAcc && posAcc.type === 'VEC3' && posAcc.componentType === COMP.FLOAT && !posAcc.sparse) {
          const { min, max } = computePositionMinMax(posAcc, bvEntries[posAcc.bufferView]);
          posAcc.min = min;
          posAcc.max = max;
        }
      }
    }
  }

  if (usedMeshQuantization) {
    addExtension(json, 'KHR_mesh_quantization');
  }

  // 6b. Draco-safe animation optimization (channel pruning, keyframe decimation, buffer dedup)
  optimizeAnimations(json, bvEntries, allocBufferView, stats);

  // 6c. Lossless JSON compaction: one shared animation bufferView + omit spec defaults
  packAnimationAccessors(json, bvEntries, allocBufferView, stats);
  omitSpecDefaults(json);

  // 7. Clean Binary Re-Assembly: drop unreferenced accessors & bufferViews, pack 4-byte aligned
  const usedAccSet = new Set();
  const usedBvSet = new Set();
  const markBvDraco = (prim) => {
    const d = prim.extensions?.KHR_draco_mesh_compression;
    if (d && d.bufferView !== undefined && d.bufferView !== null) usedBvSet.add(d.bufferView);
  };
  const markAcc = (i) => {
    if (i !== undefined && i !== null) usedAccSet.add(i);
  };
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      markAcc(prim.indices);
      for (const ai of Object.values(prim.attributes || {})) markAcc(ai);
      markBvDraco(prim);
      for (const target of prim.targets || []) {
        for (const ai of Object.values(target || {})) markAcc(ai);
      }
    }
  }
  for (const skin of json.skins || []) markAcc(skin.inverseBindMatrices);
  for (const anim of json.animations || []) {
    for (const sampler of anim.samplers || []) {
      markAcc(sampler.input);
      markAcc(sampler.output);
    }
  }

  const accRemap = new Map();
  const newAccessors = [];
  for (let i = 0; i < accessors.length; i++) {
    if (usedAccSet.has(i)) {
      accRemap.set(i, newAccessors.length);
      newAccessors.push(accessors[i]);
    }
  }
  stats.accessorsDropped += accessors.length - newAccessors.length;

  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      if (prim.indices !== undefined) prim.indices = accRemap.get(prim.indices);
      for (const [k, ai] of Object.entries(prim.attributes || {})) {
        prim.attributes[k] = accRemap.get(ai);
      }
      for (const target of prim.targets || []) {
        for (const [k, ai] of Object.entries(target || {})) {
          target[k] = accRemap.get(ai);
        }
      }
    }
  }
  for (const skin of json.skins || []) {
    if (skin.inverseBindMatrices !== undefined) {
      skin.inverseBindMatrices = accRemap.get(skin.inverseBindMatrices);
    }
  }
  for (const anim of json.animations || []) {
    for (const sampler of anim.samplers || []) {
      if (sampler.input !== undefined) sampler.input = accRemap.get(sampler.input);
      if (sampler.output !== undefined) sampler.output = accRemap.get(sampler.output);
    }
  }
  if (newAccessors.length > 0) {
    json.accessors = newAccessors;
  } else {
    delete json.accessors;
  }

  // Collect referenced bufferViews in deterministic order
  const markBv = (i) => {
    if (i !== undefined && i !== null) usedBvSet.add(i);
  };
  for (const acc of newAccessors) {
    markBv(acc.bufferView);
    if (acc.sparse) {
      markBv(acc.sparse.indices?.bufferView);
      markBv(acc.sparse.values?.bufferView);
    }
  }
  for (const img of json.images || []) markBv(img.bufferView);

  const bvRemap = new Map();
  const newBufferViews = [];
  const binChunks = [];
  let binCursor = 0;

  for (let i = 0; i < bvEntries.length; i++) {
    if (!usedBvSet.has(i)) continue;
    const entry = bvEntries[i];
    const alignedOffset = align4(binCursor);
    if (alignedOffset > binCursor) {
      binChunks.push(Buffer.alloc(alignedOffset - binCursor, 0));
      binCursor = alignedOffset;
    }

    const bvObj = { buffer: 0 };
    if (binCursor !== 0) bvObj.byteOffset = binCursor;
    bvObj.byteLength = entry.data.length;
    if (entry.byteStride !== undefined) bvObj.byteStride = entry.byteStride;
    if (entry.target !== undefined) bvObj.target = entry.target;

    bvRemap.set(i, newBufferViews.length);
    newBufferViews.push(bvObj);
    binChunks.push(entry.data);
    binCursor += entry.data.length;
  }

  stats.bufferViewsDropped += (json.bufferViews?.length || 0) - newBufferViews.length;

  for (const acc of newAccessors) {
    if (acc.bufferView !== undefined) acc.bufferView = bvRemap.get(acc.bufferView);
    if (acc.sparse) {
      if (acc.sparse.indices?.bufferView !== undefined) {
        acc.sparse.indices.bufferView = bvRemap.get(acc.sparse.indices.bufferView);
      }
      if (acc.sparse.values?.bufferView !== undefined) {
        acc.sparse.values.bufferView = bvRemap.get(acc.sparse.values.bufferView);
      }
    }
  }
  for (const img of json.images || []) {
    if (img.bufferView !== undefined) img.bufferView = bvRemap.get(img.bufferView);
  }
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const d = prim.extensions?.KHR_draco_mesh_compression;
      if (d && d.bufferView !== undefined) d.bufferView = bvRemap.get(d.bufferView);
    }
  }

  const finalBin = alignBuffer4(Buffer.concat(binChunks, binCursor));
  if (newBufferViews.length > 0) {
    json.bufferViews = newBufferViews;
  } else {
    delete json.bufferViews;
  }
  if (finalBin.length > 0) {
    json.buffers = [{ byteLength: finalBin.length }];
  } else {
    delete json.buffers;
  }

  const outBuf = serializeGlb(json, finalBin);
  stats.bytesBefore += origBuf.length;
  stats.bytesAfter += outBuf.length;
  if (outBuf.equals(origBuf)) {
    stats.unchanged++;
    return;
  }
  await writeFileSafe(filePath, outBuf);
}

function alignBuffer4(buf) {
  const padded = align4(buf.length);
  if (padded === buf.length) return buf;
  const out = Buffer.alloc(padded, 0);
  buf.copy(out, 0);
  return out;
}

function verifyGlbFile(filePath) {
  const errors = [];
  let parsed;
  try {
    const buf = fs.readFileSync(filePath);
    parsed = parseGlb(buf, filePath);
  } catch (err) {
    return [err.message];
  }

  const { json, bin } = parsed;
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    errors.push(`${filePath}: JSON root is not an object`);
    return errors;
  }

  const buffers = json.buffers || [];
  const bufferViews = json.bufferViews || [];
  const accessors = json.accessors || [];

  if (buffers.length > 0 && buffers[0].byteLength > bin.length) {
    errors.push(`${filePath}: buffers[0].byteLength (${buffers[0].byteLength}) > BIN chunk (${bin.length})`);
  }

  for (let i = 0; i < bufferViews.length; i++) {
    const bv = bufferViews[i];
    const byteOffset = bv.byteOffset ?? 0;
    if (byteOffset % 4 !== 0) {
      errors.push(`${filePath}: bufferView[${i}].byteOffset (${byteOffset}) % 4 !== 0`);
    }
    if (bv.byteLength === undefined || bv.byteLength < 0) {
      errors.push(`${filePath}: bufferView[${i}] invalid byteLength`);
      continue;
    }
    const bufLen = (buffers[bv.buffer ?? 0]?.byteLength) ?? bin.length;
    if (byteOffset + bv.byteLength > bufLen) {
      errors.push(`${filePath}: bufferView[${i}] overflows buffer (${byteOffset + bv.byteLength} > ${bufLen})`);
    }
    if (bv.byteStride !== undefined && bv.byteStride % 4 !== 0) {
      errors.push(`${filePath}: bufferView[${i}].byteStride (${bv.byteStride}) % 4 !== 0`);
    }
  }

  for (let i = 0; i < accessors.length; i++) {
    const acc = accessors[i];
    if (acc.bufferView === undefined) continue;
    const bv = bufferViews[acc.bufferView];
    if (!bv) {
      errors.push(`${filePath}: accessor[${i}] references missing bufferView ${acc.bufferView}`);
      continue;
    }
    const { itemBytes, stride } = getAccessorMetrics(acc, bv);
    const accOffset = acc.byteOffset ?? 0;
    const requiredBytes = acc.count > 0 ? accOffset + (acc.count - 1) * stride + itemBytes : accOffset;
    if (requiredBytes > bv.byteLength) {
      errors.push(
        `${filePath}: accessor[${i}] overflows bufferView[${acc.bufferView}] (${requiredBytes} > ${bv.byteLength})`
      );
    }
  }

  for (let i = 0; i < (json.images || []).length; i++) {
    const img = json.images[i];
    if (img.bufferView !== undefined) {
      const ibv = bufferViews[img.bufferView];
      if (!ibv) {
        errors.push(`${filePath}: images[${i}] references missing bufferView ${img.bufferView}`);
      } else {
        const s = ibv.byteOffset ?? 0;
        const h = crypto.createHash('sha1').update(bin.subarray(s, s + ibv.byteLength)).digest('hex').slice(0, 12);
        if (SHARED_IMAGE_HASHES[h]) {
          errors.push(`${filePath}: images[${i}] is an embedded Joe-face PNG (${h}); expected external shared WebP`);
        }
      }
    }
    if (img.uri && !img.uri.startsWith('data:') && !img.uri.startsWith('blob:')) {
      const resolved = path.resolve(path.dirname(filePath), decodeURIComponent(img.uri));
      if (!fs.existsSync(resolved)) {
        errors.push(`${filePath}: images[${i}].uri missing on disk -> ${resolved}`);
      }
    }
  }

  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const draco = prim.extensions?.KHR_draco_mesh_compression;
      if (draco) {
        const dbv = bufferViews[draco.bufferView];
        if (draco.bufferView === undefined || !dbv) {
          errors.push(`${filePath}: KHR_draco_mesh_compression references missing bufferView ${draco.bufferView}`);
        } else if ((dbv.byteOffset ?? 0) + dbv.byteLength > bin.length) {
          errors.push(`${filePath}: KHR_draco_mesh_compression bufferView ${draco.bufferView} out of BIN bounds`);
        }
      }
      const posIdx = prim.attributes?.POSITION;
      if (posIdx === undefined) continue;
      const posAcc = accessors[posIdx];
      if (!posAcc) {
        errors.push(`${filePath}: missing POSITION accessor ${posIdx}`);
        continue;
      }
      if (!Array.isArray(posAcc.min) || posAcc.min.length !== 3 || !Array.isArray(posAcc.max) || posAcc.max.length !== 3) {
        errors.push(`${filePath}: POSITION accessor ${posIdx} missing valid min/max`);
        continue;
      }
      for (let k = 0; k < 3; k++) {
        if (!Number.isFinite(posAcc.min[k]) || !Number.isFinite(posAcc.max[k]) || posAcc.min[k] > posAcc.max[k]) {
          errors.push(`${filePath}: POSITION accessor ${posIdx} invalid min/max[${k}]`);
        }
      }
      if (posAcc.componentType === COMP.FLOAT && posAcc.type === 'VEC3' && posAcc.bufferView !== undefined) {
        const bv = bufferViews[posAcc.bufferView];
        const bvStart = bv.byteOffset || 0;
        const bvEntry = {
          data: bin.subarray(bvStart, bvStart + bv.byteLength),
          byteStride: bv.byteStride,
        };
        const { min, max } = computePositionMinMax(posAcc, bvEntry);
        for (let k = 0; k < 3; k++) {
          if (Math.abs(posAcc.min[k] - min[k]) > 1e-6 || Math.abs(posAcc.max[k] - max[k]) > 1e-6) {
            errors.push(`${filePath}: POSITION accessor ${posIdx} min/max mismatch on axis ${k}`);
          }
        }
      }

      const normIdx = prim.attributes?.NORMAL;
      if (normIdx !== undefined && accessors[normIdx]?.componentType === COMP.BYTE) {
        if (!json.extensionsUsed?.includes('KHR_mesh_quantization') || !json.extensionsRequired?.includes('KHR_mesh_quantization')) {
          errors.push(`${filePath}: BYTE NORMAL missing KHR_mesh_quantization in extensionsUsed/extensionsRequired`);
        }
      }

      const wIdx = prim.attributes?.WEIGHTS_0;
      if (wIdx !== undefined && !draco && accessors[wIdx]?.componentType === COMP.UNSIGNED_BYTE && accessors[wIdx]?.normalized && accessors[wIdx]?.bufferView !== undefined) {
        const wAcc = accessors[wIdx];
        const bv = bufferViews[wAcc.bufferView];
        const { stride } = getAccessorMetrics(wAcc, bv);
        const start = (bv.byteOffset || 0) + (wAcc.byteOffset || 0);
        for (let v = 0; v < wAcc.count; v++) {
          const off = start + v * stride;
          const sum = bin[off] + bin[off + 1] + bin[off + 2] + bin[off + 3];
          if (sum !== 255) {
            errors.push(`${filePath}: WEIGHTS_0 vertex ${v} sum=${sum} !== 255`);
            break;
          }
        }
      }
    }
  }

  // Animation validation (sampler/accessor indices, counts, monotonic timestamps)
  const nodeCount = (json.nodes || []).length;
  for (let ai = 0; ai < (json.animations || []).length; ai++) {
    const anim = json.animations[ai];
    const label = `${filePath}: animations[${ai}]${anim.name ? ` (${anim.name})` : ''}`;
    const samplers = anim.samplers || [];
    const channels = anim.channels || [];
    for (let si = 0; si < samplers.length; si++) {
      const s = samplers[si];
      const inAcc = accessors[s.input];
      const outAcc = accessors[s.output];
      if (!inAcc || !outAcc) {
        errors.push(`${label}.samplers[${si}] references missing accessor (input=${s.input}, output=${s.output})`);
        continue;
      }
      const interp = s.interpolation ?? 'LINEAR'; // omitted => spec default LINEAR
      for (const acc of [inAcc, outAcc]) {
        if (acc.bufferView !== undefined && bufferViews[acc.bufferView]?.target !== undefined) {
          errors.push(`${label}.samplers[${si}] accessor bufferView ${acc.bufferView} must not have a target`);
        }
      }
      const expectedOut = interp === 'CUBICSPLINE' ? inAcc.count * 3 : inAcc.count;
      if (outAcc.count !== expectedOut) {
        errors.push(`${label}.samplers[${si}] output count ${outAcc.count} !== expected ${expectedOut} (${interp})`);
      }
      if (inAcc.type !== 'SCALAR' || inAcc.componentType !== COMP.FLOAT || inAcc.bufferView === undefined) {
        errors.push(`${label}.samplers[${si}] input accessor must be a FLOAT SCALAR with a bufferView`);
        continue;
      }
      const ibv = bufferViews[inAcc.bufferView];
      if (!ibv) continue; // already reported by accessor checks
      const base = (ibv.byteOffset ?? 0) + (inAcc.byteOffset ?? 0);
      const stride = ibv.byteStride || 4;
      let prev = -Infinity;
      let mn = Infinity;
      let mx = -Infinity;
      for (let k = 0; k < inAcc.count; k++) {
        const off = base + k * stride;
        if (off + 4 > bin.length) {
          errors.push(`${label}.samplers[${si}] input read out of BIN bounds`);
          break;
        }
        const t = bin.readFloatLE(off);
        if (!Number.isFinite(t) || t < prev) {
          errors.push(`${label}.samplers[${si}] timestamps not monotonically non-decreasing at key ${k} (${t} < ${prev})`);
          break;
        }
        prev = t;
        if (t < mn) mn = t;
        if (t > mx) mx = t;
      }
      if (inAcc.count > 0 && Array.isArray(inAcc.min) && Array.isArray(inAcc.max)) {
        if (Math.abs(inAcc.min[0] - mn) > 1e-6 || Math.abs(inAcc.max[0] - mx) > 1e-6) {
          errors.push(`${label}.samplers[${si}] input min/max mismatch`);
        }
      } else if (inAcc.count > 0) {
        errors.push(`${label}.samplers[${si}] input accessor missing min/max`);
      }
    }
    for (let ci = 0; ci < channels.length; ci++) {
      const ch = channels[ci];
      if (!Number.isInteger(ch.sampler) || ch.sampler < 0 || ch.sampler >= samplers.length) {
        errors.push(`${label}.channels[${ci}] references missing sampler ${ch.sampler}`);
      }
      if (ch.target?.node !== undefined && (ch.target.node < 0 || ch.target.node >= nodeCount)) {
        errors.push(`${label}.channels[${ci}] targets missing node ${ch.target.node}`);
      }
    }
  }

  return errors;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const verifyOnly = args.has('--verify');

  if (!fs.existsSync(MODELS_ROOT)) {
    console.error(`Models directory not found: ${MODELS_ROOT}`);
    process.exit(1);
  }

  const files = walkGlbs(MODELS_ROOT);
  if (verifyOnly) {
    const allErrors = [];
    for (const file of files) {
      allErrors.push(...verifyGlbFile(file));
    }
    if (allErrors.length > 0) {
      console.error(`VERIFICATION FAILED (${allErrors.length} error(s) across ${files.length} GLBs):`);
      for (const err of allErrors.slice(0, 50)) console.error(`  - ${err}`);
      process.exit(1);
    }
    console.log(`VERIFIED ${files.length} GLBs under public/models/: 0 errors.`);
    return;
  }

  const stats = {
    files: files.length,
    unchanged: 0,
    bytesBefore: 0,
    bytesAfter: 0,
    imagesExternalized: 0,
    weightsQuantized: 0,
    colorsStripped: 0,
    colorsQuantized: 0,
    normalsQuantized: 0,
    uvsQuantized: 0,
    primitivesWelded: 0,
    verticesBefore: 0,
    verticesAfter: 0,
    accessorsDropped: 0,
    bufferViewsDropped: 0,
    sharedIndicesSplit: 0,
    channelsBefore: 0,
    channelsAfter: 0,
    channelsDropped: 0,
    channelsCollapsed: 0,
    durationAnchors: 0,
    keyframesPruned: 0,
    keyframesInDroppedChannels: 0,
    animAccessorsDeduped: 0,
    animAccessorsPacked: 0,
    maxLinErr: 0,
    maxRotErrRad: 0,
  };

  for (const file of files) {
    await optimizeGlbFile(file, stats);
  }

  // Run verification immediately after optimization
  const postErrors = [];
  for (const file of files) {
    postErrors.push(...verifyGlbFile(file));
  }
  if (postErrors.length > 0) {
    console.error(`POST-OPTIMIZATION VERIFICATION FAILED (${postErrors.length} error(s)):`);
    for (const err of postErrors.slice(0, 50)) console.error(`  - ${err}`);
    process.exit(1);
  }

  const savedBytes = stats.bytesBefore - stats.bytesAfter;
  const pct = stats.bytesBefore > 0 ? ((savedBytes / stats.bytesBefore) * 100).toFixed(2) : '0.00';
  console.log(
    `Optimized & verified ${stats.files} GLBs: ${(stats.bytesBefore / 1048576).toFixed(2)} MiB -> ${(stats.bytesAfter / 1048576).toFixed(2)} MiB (saved ${(savedBytes / 1048576).toFixed(2)} MiB, ${pct}%)`
  );
  console.log(JSON.stringify(stats, null, 2));
}

main();
