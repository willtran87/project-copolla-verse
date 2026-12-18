#!/usr/bin/env node
/**
 * Idempotent Draco mesh compressor and verifier for `public/models/**\/*.glb`.
 *
 * Compresses eligible indexed triangle mesh primitives using `KHR_draco_mesh_compression`
 * while preserving `images[].uri`, `materials`, `skins`, `inverseBindMatrices`, and `animations`
 * 100% untouched.
 *
 * Usage:
 *   node scripts/compress-glbs-draco.mjs           Compress all GLBs under public/models/
 *   node scripts/compress-glbs-draco.mjs --verify  Verify all GLBs under public/models/ (read-only)
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const MODELS_ROOT = path.join(REPO_ROOT, 'public', 'models');
const ENCODER_JS = path.join(
  REPO_ROOT,
  'node_modules',
  'three',
  'examples',
  'jsm',
  'libs',
  'draco',
  'gltf',
  'draco_encoder.js'
);
const DECODER_JS = path.join(REPO_ROOT, 'public', 'draco', 'draco_decoder.js');

const GLB_MAGIC = 0x46546c67; // 'glTF'
const GLB_VERSION = 2;
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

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

const SUPPORTED_ATTRS = new Set([
  'POSITION',
  'NORMAL',
  'COLOR_0',
  'TEXCOORD_0',
  'JOINTS_0',
  'WEIGHTS_0',
]);

const OPENING_MODEL_REL_PATHS = new Set([
  'trainer.glb',
  'joeball.glb',
  'creatures/spectrajoe.glb',
  'creatures/nidojoe.glb',
  'creatures/bulbajoe.glb',
  'creatures/pyrojoe.glb',
  'creatures/aquajoe.glb',
  'creatures/voltajoe.glb',
  'props/tree_oak.glb',
  'props/tall_grass.glb',
]);

async function loadDracoModule(jsPath, exportName) {
  const code = fs.readFileSync(jsPath, 'utf8');
  const ctx = {
    console,
    Math,
    Int8Array,
    Uint8Array,
    Int16Array,
    Uint16Array,
    Int32Array,
    Uint32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    Promise,
    Set,
    Map,
    WeakMap,
    TextDecoder,
    TextEncoder,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Error,
    TypeError,
    RangeError,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    performance,
    process,
    Buffer,
    require,
    __filename: jsPath,
    __dirname: path.dirname(jsPath),
  };
  ctx.self = ctx;
  ctx.global = ctx;
  vm.runInNewContext(code, ctx);
  const res = ctx[exportName]();
  const mod = await new Promise((resolve, reject) => {
    if (res && typeof res.then === 'function') {
      res.then((m) => {
        if (m && typeof m.then === 'function') delete m.then;
        resolve(m);
      }, reject);
    } else {
      resolve(res);
    }
  });
  if (mod && typeof mod.then === 'function') delete mod.then;
  return mod;
}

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

function alignBuffer4(buf) {
  const padded = align4(buf.length);
  if (padded === buf.length) return buf;
  const out = Buffer.alloc(padded, 0);
  buf.copy(out, 0);
  return out;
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
      throw new Error(
        `${filePath}: BIN chunk end (${binHeaderOffset + 8 + binLen}) !== totalLength (${totalLength})`
      );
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

  out.writeUInt32LE(GLB_MAGIC, pos);
  pos += 4;
  out.writeUInt32LE(GLB_VERSION, pos);
  pos += 4;
  out.writeUInt32LE(totalLength, pos);
  pos += 4;

  out.writeUInt32LE(jsonPaddedLen, pos);
  pos += 4;
  out.writeUInt32LE(CHUNK_JSON, pos);
  pos += 4;
  jsonRaw.copy(out, pos);
  pos += jsonRaw.length;
  if (jsonPad > 0) {
    out.fill(0x20, pos, pos + jsonPad);
    pos += jsonPad;
  }

  if (hasBin) {
    out.writeUInt32LE(binPaddedLen, pos);
    pos += 4;
    out.writeUInt32LE(CHUNK_BIN, pos);
    pos += 4;
    binBuffer.copy(out, pos);
    pos += binBuffer.length;
    const binPad = binPaddedLen - binBuffer.length;
    if (binPad > 0) {
      out.fill(0x00, pos, pos + binPad);
    }
  }

  return out;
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

function getAccessorMetrics(acc, bv) {
  const compCount = TYPE_COMP_COUNT[acc.type];
  const compSize = COMP_BYTE_SIZE[acc.componentType];
  if (!compCount || !compSize) {
    throw new Error(`Unsupported accessor type=${acc.type} componentType=${acc.componentType}`);
  }
  const itemBytes = compCount * compSize;
  const stride = bv && bv.byteStride ? bv.byteStride : itemBytes;
  return { compCount, compSize, itemBytes, stride };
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

function readComponentValue(buf, off, componentType, normalized) {
  switch (componentType) {
    case COMP.FLOAT:
      return buf.readFloatLE(off);
    case COMP.BYTE: {
      const v = buf.readInt8(off);
      return normalized ? Math.max(v / 127.0, -1.0) : v;
    }
    case COMP.UNSIGNED_BYTE: {
      const v = buf.readUInt8(off);
      return normalized ? v / 255.0 : v;
    }
    case COMP.SHORT: {
      const v = buf.readInt16LE(off);
      return normalized ? Math.max(v / 32767.0, -1.0) : v;
    }
    case COMP.UNSIGNED_SHORT: {
      const v = buf.readUInt16LE(off);
      return normalized ? v / 65535.0 : v;
    }
    case COMP.UNSIGNED_INT:
      return buf.readUInt32LE(off);
    default:
      throw new Error(`Unsupported componentType=${componentType}`);
  }
}

function readFloatAttribute(acc, bvEntry) {
  const { compCount, compSize, stride } = getAccessorMetrics(acc, bvEntry);
  const base = acc.byteOffset || 0;
  const buf = bvEntry.data;
  const norm = Boolean(acc.normalized);
  const out = new Float32Array(acc.count * compCount);
  for (let i = 0; i < acc.count; i++) {
    const vOff = base + i * stride;
    for (let c = 0; c < compCount; c++) {
      out[i * compCount + c] = readComponentValue(buf, vOff + c * compSize, acc.componentType, norm);
    }
  }
  return out;
}

function readNormalizedNormals(acc, bvEntry) {
  const floats = readFloatAttribute(acc, bvEntry);
  for (let i = 0; i < acc.count; i++) {
    const b = i * 3;
    const nx = floats[b];
    const ny = floats[b + 1];
    const nz = floats[b + 2];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-8) {
      floats[b] = nx / len;
      floats[b + 1] = ny / len;
      floats[b + 2] = nz / len;
    } else {
      floats[b] = 0;
      floats[b + 1] = 0;
      floats[b + 2] = 0;
    }
  }
  return floats;
}

function readColorAttribute(acc, bvEntry) {
  const floats = readFloatAttribute(acc, bvEntry);
  for (let i = 0; i < floats.length; i++) {
    floats[i] = clamp(floats[i], 0, 1);
  }
  return floats;
}

function readJointsUint8(acc, bvEntry) {
  const { compCount, compSize, stride } = getAccessorMetrics(acc, bvEntry);
  if (compCount !== 4) {
    throw new Error(`Expected VEC4 JOINTS_0, got ${acc.type}`);
  }
  const base = acc.byteOffset || 0;
  const buf = bvEntry.data;
  const out = new Uint8Array(acc.count * 4);
  for (let i = 0; i < acc.count; i++) {
    const vOff = base + i * stride;
    for (let c = 0; c < 4; c++) {
      const val = readComponentValue(buf, vOff + c * compSize, acc.componentType, false);
      const rounded = Math.round(val);
      if (rounded < 0 || rounded > 255) {
        throw new Error(`JOINTS_0 value ${val} out of Uint8 range [0..255]`);
      }
      out[i * 4 + c] = rounded;
    }
  }
  return out;
}

function readWeightsUint8(acc, bvEntry) {
  const { compCount, compSize, stride } = getAccessorMetrics(acc, bvEntry);
  if (compCount !== 4) {
    throw new Error(`Expected VEC4 WEIGHTS_0, got ${acc.type}`);
  }
  const base = acc.byteOffset || 0;
  const buf = bvEntry.data;
  const out = new Uint8Array(acc.count * 4);

  if (acc.componentType === COMP.UNSIGNED_BYTE && acc.normalized) {
    for (let i = 0; i < acc.count; i++) {
      const vOff = base + i * stride;
      out[i * 4] = buf.readUInt8(vOff);
      out[i * 4 + 1] = buf.readUInt8(vOff + 1);
      out[i * 4 + 2] = buf.readUInt8(vOff + 2);
      out[i * 4 + 3] = buf.readUInt8(vOff + 3);
    }
    return out;
  }

  for (let i = 0; i < acc.count; i++) {
    const vOff = base + i * stride;
    let w0 = Math.max(0, readComponentValue(buf, vOff, acc.componentType, Boolean(acc.normalized)));
    let w1 = Math.max(
      0,
      readComponentValue(buf, vOff + compSize, acc.componentType, Boolean(acc.normalized))
    );
    let w2 = Math.max(
      0,
      readComponentValue(buf, vOff + 2 * compSize, acc.componentType, Boolean(acc.normalized))
    );
    let w3 = Math.max(
      0,
      readComponentValue(buf, vOff + 3 * compSize, acc.componentType, Boolean(acc.normalized))
    );
    const fSum = w0 + w1 + w2 + w3;
    if (fSum <= 0) {
      out[i * 4] = 255;
      out[i * 4 + 1] = 0;
      out[i * 4 + 2] = 0;
      out[i * 4 + 3] = 0;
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
    out[i * 4] = q[0];
    out[i * 4 + 1] = q[1];
    out[i * 4 + 2] = q[2];
    out[i * 4 + 3] = q[3];
  }
  return out;
}

function computePositionMinMaxFromFloat32(floats, count) {
  if (count === 0) {
    return { min: [0, 0, 0], max: [0, 0, 0] };
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < count; i++) {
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

function isValidMinMax3(acc) {
  if (!Array.isArray(acc.min) || acc.min.length !== 3) return false;
  if (!Array.isArray(acc.max) || acc.max.length !== 3) return false;
  for (let k = 0; k < 3; k++) {
    if (!Number.isFinite(acc.min[k]) || !Number.isFinite(acc.max[k]) || acc.min[k] > acc.max[k]) {
      return false;
    }
  }
  return true;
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

function removeExtension(json, name) {
  if (Array.isArray(json.extensionsUsed)) {
    json.extensionsUsed = json.extensionsUsed.filter((x) => x !== name);
    if (json.extensionsUsed.length === 0) delete json.extensionsUsed;
  }
  if (Array.isArray(json.extensionsRequired)) {
    json.extensionsRequired = json.extensionsRequired.filter((x) => x !== name);
    if (json.extensionsRequired.length === 0) delete json.extensionsRequired;
  }
}

function hasRemainingQuantizedUncompressedAccessors(json) {
  const accessors = json.accessors || [];
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      if (prim.extensions?.KHR_draco_mesh_compression) continue;
      for (const [attrName, accIdx] of Object.entries(prim.attributes || {})) {
        const acc = accessors[accIdx];
        if (!acc || acc.bufferView === undefined) continue;
        if (acc.componentType === COMP.BYTE || acc.componentType === COMP.SHORT) {
          return true;
        }
        if (
          (attrName === 'POSITION' || attrName === 'NORMAL' || attrName === 'TANGENT') &&
          (acc.componentType === COMP.UNSIGNED_BYTE || acc.componentType === COMP.UNSIGNED_SHORT)
        ) {
          return true;
        }
      }
      for (const target of prim.targets || []) {
        for (const accIdx of Object.values(target || {})) {
          const acc = accessors[accIdx];
          if (!acc || acc.bufferView === undefined) continue;
          if (acc.componentType === COMP.BYTE || acc.componentType === COMP.SHORT) {
            return true;
          }
        }
      }
    }
  }
  return false;
}

function encodePrimitiveDraco(dracoEncoder, prim, accessors, bvEntries) {
  const attrs = prim.attributes || {};
  const idxAcc = accessors[prim.indices];
  const posAcc = accessors[attrs.POSITION];
  const count = posAcc.count;
  const indicesUint32 = readIndexArray(idxAcc, bvEntries[idxAcc.bufferView]);
  const faceCount = Math.floor(indicesUint32.length / 3);

  const posF32 = readFloatAttribute(posAcc, bvEntries[posAcc.bufferView]);
  const normF32 =
    attrs.NORMAL !== undefined
      ? readNormalizedNormals(accessors[attrs.NORMAL], bvEntries[accessors[attrs.NORMAL].bufferView])
      : null;
  const uvF32 =
    attrs.TEXCOORD_0 !== undefined
      ? readFloatAttribute(
          accessors[attrs.TEXCOORD_0],
          bvEntries[accessors[attrs.TEXCOORD_0].bufferView]
        )
      : null;
  const colorAcc = attrs.COLOR_0 !== undefined ? accessors[attrs.COLOR_0] : null;
  const colorComps = colorAcc ? TYPE_COMP_COUNT[colorAcc.type] : 0;
  const colorF32 = colorAcc
    ? readColorAttribute(colorAcc, bvEntries[colorAcc.bufferView])
    : null;
  const jointsU8 =
    attrs.JOINTS_0 !== undefined
      ? readJointsUint8(accessors[attrs.JOINTS_0], bvEntries[accessors[attrs.JOINTS_0].bufferView])
      : null;
  const weightsU8 =
    attrs.WEIGHTS_0 !== undefined
      ? readWeightsUint8(
          accessors[attrs.WEIGHTS_0],
          bvEntries[accessors[attrs.WEIGHTS_0].bufferView]
        )
      : null;

  const builder = new dracoEncoder.MeshBuilder();
  const mesh = new dracoEncoder.Mesh();
  const encoder = new dracoEncoder.Encoder();
  const outBuf = new dracoEncoder.DracoInt8Array();

  try {
    if (!builder.AddFacesToMesh(mesh, faceCount, indicesUint32)) {
      throw new Error(`AddFacesToMesh failed (faces=${faceCount})`);
    }

    const attrMap = {};
    const addFloat = (name, dracoType, comps, arr) => {
      const id = builder.AddFloatAttribute(mesh, dracoType, count, comps, arr);
      if (id < 0) {
        throw new Error(`AddFloatAttribute failed for ${name} (id=${id})`);
      }
      attrMap[name] = id;
    };
    const addUInt8 = (name, dracoType, comps, arr) => {
      const id = builder.AddUInt8Attribute(mesh, dracoType, count, comps, arr);
      if (id < 0) {
        throw new Error(`AddUInt8Attribute failed for ${name} (id=${id})`);
      }
      attrMap[name] = id;
    };

    addFloat('POSITION', dracoEncoder.POSITION, 3, posF32);
    if (normF32) addFloat('NORMAL', dracoEncoder.NORMAL, 3, normF32);
    if (uvF32) addFloat('TEXCOORD_0', dracoEncoder.TEX_COORD, 2, uvF32);
    if (colorF32) addFloat('COLOR_0', dracoEncoder.COLOR, colorComps, colorF32);
    if (jointsU8) addUInt8('JOINTS_0', dracoEncoder.GENERIC, 4, jointsU8);
    if (weightsU8) addUInt8('WEIGHTS_0', dracoEncoder.GENERIC, 4, weightsU8);

    encoder.SetEncodingMethod(dracoEncoder.MESH_EDGEBREAKER_ENCODING);
    encoder.SetSpeedOptions(5, 5);
    encoder.SetAttributeQuantization(dracoEncoder.POSITION, 14);
    encoder.SetAttributeQuantization(dracoEncoder.NORMAL, 10);
    encoder.SetAttributeQuantization(dracoEncoder.TEX_COORD, 12);
    encoder.SetAttributeQuantization(dracoEncoder.COLOR, 10);
    // Do NOT quantize draco.GENERIC so JOINTS_0 and WEIGHTS_0 stay 100% bit-exact.

    const encodedLen = encoder.EncodeMeshToDracoBuffer(mesh, outBuf);
    if (!encodedLen || encodedLen <= 0) {
      throw new Error(`EncodeMeshToDracoBuffer failed (length=${encodedLen})`);
    }
    const size = typeof outBuf.size === 'function' ? outBuf.size() : encodedLen;
    const dracoBytes = Buffer.allocUnsafe(size);
    for (let i = 0; i < size; i++) {
      dracoBytes[i] = outBuf.GetValue(i) & 0xff;
    }

    return { dracoBytes, attrMap, posF32 };
  } finally {
    dracoEncoder.destroy(outBuf);
    dracoEncoder.destroy(encoder);
    dracoEncoder.destroy(mesh);
    dracoEncoder.destroy(builder);
  }
}

async function compressGlbFile(filePath, dracoEncoder, stats) {
  const origBuf = fs.readFileSync(filePath);
  const { json, bin } = parseGlb(origBuf, filePath);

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

  const { totalRefs, locked } = buildAccessorRefCounts(json);
  const accessors = json.accessors || [];
  let compressedInFile = 0;

  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      stats.primitivesTotal++;

      if (prim.extensions?.KHR_draco_mesh_compression) {
        stats.primitivesAlreadyDraco++;
        continue;
      }

      const attrs = prim.attributes || {};
      const mode = prim.mode ?? 4;
      const hasTargets = Array.isArray(prim.targets) && prim.targets.length > 0;
      if (hasTargets || mode !== 4 || prim.indices === undefined || prim.indices === null) {
        stats.primitivesSkipped++;
        continue;
      }

      const attrEntries = Object.entries(attrs);
      if (attrEntries.length === 0 || attrs.POSITION === undefined) {
        stats.primitivesSkipped++;
        continue;
      }
      if (!attrEntries.every(([name]) => SUPPORTED_ATTRS.has(name))) {
        stats.primitivesSkipped++;
        continue;
      }

      const idxAcc = accessors[prim.indices];
      if (
        !idxAcc ||
        totalRefs.get(prim.indices) !== 1 ||
        locked.has(prim.indices) ||
        idxAcc.sparse ||
        idxAcc.bufferView === undefined ||
        idxAcc.count === 0 ||
        idxAcc.count % 3 !== 0
      ) {
        stats.primitivesSkipped++;
        continue;
      }

      const posAcc = accessors[attrs.POSITION];
      if (!posAcc || posAcc.count === 0) {
        stats.primitivesSkipped++;
        continue;
      }

      const allAttrsEligible = attrEntries.every(([, ai]) => {
        const a = accessors[ai];
        return (
          a &&
          totalRefs.get(ai) === 1 &&
          !locked.has(ai) &&
          !a.sparse &&
          a.bufferView !== undefined &&
          a.count === posAcc.count
        );
      });
      if (!allAttrsEligible) {
        stats.primitivesSkipped++;
        continue;
      }

      const { dracoBytes, attrMap, posF32 } = encodePrimitiveDraco(
        dracoEncoder,
        prim,
        accessors,
        bvEntries
      );

      const dracoBvIdx = allocBufferView(dracoBytes);
      prim.extensions = {
        ...(prim.extensions || {}),
        KHR_draco_mesh_compression: {
          bufferView: dracoBvIdx,
          attributes: attrMap,
        },
      };

      // Update indices accessor per KHR_draco_mesh_compression
      delete idxAcc.bufferView;
      delete idxAcc.byteOffset;
      delete idxAcc.min;
      delete idxAcc.max;

      // Update attribute accessors per KHR_draco_mesh_compression
      for (const [name, ai] of attrEntries) {
        const acc = accessors[ai];
        delete acc.bufferView;
        delete acc.byteOffset;

        if (name === 'POSITION') {
          acc.componentType = COMP.FLOAT;
          delete acc.normalized;
          if (!isValidMinMax3(acc)) {
            const { min, max } = computePositionMinMaxFromFloat32(posF32, posAcc.count);
            acc.min = min;
            acc.max = max;
          }
        } else if (name === 'NORMAL' || name === 'TEXCOORD_0' || name === 'COLOR_0') {
          acc.componentType = COMP.FLOAT;
          delete acc.normalized;
          delete acc.min;
          delete acc.max;
        } else if (name === 'JOINTS_0') {
          acc.componentType = COMP.UNSIGNED_BYTE;
          delete acc.normalized;
          delete acc.min;
          delete acc.max;
        } else if (name === 'WEIGHTS_0') {
          acc.componentType = COMP.UNSIGNED_BYTE;
          acc.normalized = true;
          delete acc.min;
          delete acc.max;
        }
      }

      compressedInFile++;
      stats.primitivesCompressed++;
    }
  }

  stats.bytesBefore += origBuf.length;

  if (compressedInFile === 0) {
    stats.bytesAfter += origBuf.length;
    stats.unchanged++;
    return { bytesBefore: origBuf.length, bytesAfter: origBuf.length, changed: false };
  }

  addExtension(json, 'KHR_draco_mesh_compression');
  if (!hasRemainingQuantizedUncompressedAccessors(json)) {
    removeExtension(json, 'KHR_mesh_quantization');
  }

  // Rebuild bufferViews cleanly (strict 4-byte alignment) dropping replaced raw vertex/index buffers
  const usedBvSet = new Set();
  const markBv = (i) => {
    if (i !== undefined && i !== null) usedBvSet.add(i);
  };
  for (const acc of accessors) {
    markBv(acc.bufferView);
    if (acc.sparse) {
      markBv(acc.sparse.indices?.bufferView);
      markBv(acc.sparse.values?.bufferView);
    }
  }
  for (const img of json.images || []) {
    markBv(img.bufferView);
  }
  for (const mesh of json.meshes || []) {
    for (const prim of mesh.primitives || []) {
      markBv(prim.extensions?.KHR_draco_mesh_compression?.bufferView);
    }
  }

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

    const bvObj = {
      buffer: 0,
      byteOffset: binCursor,
      byteLength: entry.data.length,
    };
    if (entry.byteStride !== undefined) bvObj.byteStride = entry.byteStride;
    if (entry.target !== undefined) bvObj.target = entry.target;

    bvRemap.set(i, newBufferViews.length);
    newBufferViews.push(bvObj);
    binChunks.push(entry.data);
    binCursor += entry.data.length;
  }

  stats.bufferViewsDropped += (json.bufferViews?.length || 0) - newBufferViews.length;

  for (const acc of accessors) {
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
      const dracoExt = prim.extensions?.KHR_draco_mesh_compression;
      if (dracoExt && dracoExt.bufferView !== undefined) {
        dracoExt.bufferView = bvRemap.get(dracoExt.bufferView);
      }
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
  stats.bytesAfter += outBuf.length;
  if (outBuf.equals(origBuf)) {
    stats.unchanged++;
    return { bytesBefore: origBuf.length, bytesAfter: outBuf.length, changed: false };
  }
  stats.filesChanged++;
  await writeFileSafe(filePath, outBuf);
  return { bytesBefore: origBuf.length, bytesAfter: outBuf.length, changed: true };
}

function verifyGlbFile(filePath, dracoDecoder) {
  const errors = [];
  let parsed;
  try {
    const buf = fs.readFileSync(filePath);
    parsed = parseGlb(buf, filePath);
  } catch (err) {
    return { errors: [err.message], dracoPrims: 0 };
  }

  const { json, bin } = parsed;
  if (!json || typeof json !== 'object' || Array.isArray(json)) {
    return { errors: [`${filePath}: JSON root is not an object`], dracoPrims: 0 };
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
    const bufLen = buffers[bv.buffer ?? 0]?.byteLength ?? bin.length;
    if (byteOffset + bv.byteLength > bufLen) {
      errors.push(
        `${filePath}: bufferView[${i}] overflows buffer (${byteOffset + bv.byteLength} > ${bufLen})`
      );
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

  // Verify external image URIs (including shared/*.webp)
  for (let i = 0; i < (json.images || []).length; i++) {
    const img = json.images[i];
    if (img.uri && !img.uri.startsWith('data:') && !img.uri.startsWith('blob:')) {
      const resolved = path.resolve(path.dirname(filePath), decodeURIComponent(img.uri));
      if (!fs.existsSync(resolved)) {
        errors.push(`${filePath}: images[${i}].uri missing on disk -> ${resolved}`);
      }
    }
  }

  // Map mesh index -> skin joint counts referenced by scene nodes
  const meshSkinJointLimits = new Map();
  for (const node of json.nodes || []) {
    if (node.mesh !== undefined && node.skin !== undefined) {
      const skin = json.skins?.[node.skin];
      if (skin && Array.isArray(skin.joints)) {
        const prev = meshSkinJointLimits.get(node.mesh);
        const len = skin.joints.length;
        meshSkinJointLimits.set(node.mesh, prev === undefined ? len : Math.min(prev, len));
      }
    }
  }

  let dracoPrims = 0;
  const meshes = json.meshes || [];
  for (let mIdx = 0; mIdx < meshes.length; mIdx++) {
    const mesh = meshes[mIdx];
    const maxJointLimit = meshSkinJointLimits.get(mIdx);

    for (let pIdx = 0; pIdx < (mesh.primitives || []).length; pIdx++) {
      const prim = mesh.primitives[pIdx];
      const posIdx = prim.attributes?.POSITION;
      if (posIdx === undefined) continue;
      const posAcc = accessors[posIdx];
      if (!posAcc || !isValidMinMax3(posAcc)) {
        errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] invalid POSITION min/max`);
      }

      const dracoExt = prim.extensions?.KHR_draco_mesh_compression;
      if (!dracoExt) continue;
      dracoPrims++;

      if (
        !json.extensionsUsed?.includes('KHR_draco_mesh_compression') ||
        !json.extensionsRequired?.includes('KHR_draco_mesh_compression')
      ) {
        errors.push(
          `${filePath}: mesh[${mIdx}].prim[${pIdx}] missing KHR_draco_mesh_compression in extensionsUsed/extensionsRequired`
        );
      }

      const bv = bufferViews[dracoExt.bufferView];
      if (!bv) {
        errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] invalid Draco bufferView ${dracoExt.bufferView}`);
        continue;
      }
      if (bv.target !== undefined || bv.byteStride !== undefined) {
        errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] Draco bufferView must not set target/byteStride`);
      }

      const idxAcc = accessors[prim.indices];
      if (!idxAcc) {
        errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] missing indices accessor`);
        continue;
      }
      if (idxAcc.bufferView !== undefined || idxAcc.byteOffset !== undefined) {
        errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] compressed indices accessor still has bufferView/byteOffset`);
      }

      for (const [attrName, accIdx] of Object.entries(prim.attributes || {})) {
        const acc = accessors[accIdx];
        if (!acc) {
          errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] missing accessor ${accIdx} for ${attrName}`);
          continue;
        }
        if (acc.bufferView !== undefined || acc.byteOffset !== undefined) {
          errors.push(
            `${filePath}: mesh[${mIdx}].prim[${pIdx}] compressed ${attrName} accessor still has bufferView/byteOffset`
          );
        }
        if (
          (attrName === 'POSITION' ||
            attrName === 'NORMAL' ||
            attrName === 'COLOR_0' ||
            attrName === 'TEXCOORD_0') &&
          (acc.componentType !== COMP.FLOAT || acc.normalized)
        ) {
          errors.push(
            `${filePath}: mesh[${mIdx}].prim[${pIdx}] ${attrName} accessor expected FLOAT non-normalized`
          );
        }
        if (attrName === 'JOINTS_0' && (acc.componentType !== COMP.UNSIGNED_BYTE || acc.normalized)) {
          errors.push(
            `${filePath}: mesh[${mIdx}].prim[${pIdx}] JOINTS_0 accessor expected UNSIGNED_BYTE non-normalized`
          );
        }
        if (attrName === 'WEIGHTS_0' && (acc.componentType !== COMP.UNSIGNED_BYTE || !acc.normalized)) {
          errors.push(
            `${filePath}: mesh[${mIdx}].prim[${pIdx}] WEIGHTS_0 accessor expected UNSIGNED_BYTE normalized`
          );
        }
      }

      // Decode Draco buffer using draco_decoder.js
      const bvStart = bv.byteOffset || 0;
      const bvSlice = bin.subarray(bvStart, bvStart + bv.byteLength);
      const decoder = new dracoDecoder.Decoder();
      const decBuf = new dracoDecoder.DecoderBuffer();
      const dracoMesh = new dracoDecoder.Mesh();

      try {
        decBuf.Init(new Int8Array(bvSlice.buffer, bvSlice.byteOffset, bvSlice.byteLength), bvSlice.byteLength);
        const status = decoder.DecodeBufferToMesh(decBuf, dracoMesh);
        if (!status.ok() || dracoMesh.ptr === 0) {
          errors.push(
            `${filePath}: mesh[${mIdx}].prim[${pIdx}] Draco decode failed: ${status.error_msg()}`
          );
          continue;
        }

        const expectedFaces = idxAcc.count / 3;
        if (dracoMesh.num_faces() !== expectedFaces) {
          errors.push(
            `${filePath}: mesh[${mIdx}].prim[${pIdx}] face count ${dracoMesh.num_faces()} !== ${expectedFaces}`
          );
        }

        const numPoints = dracoMesh.num_points();
        if (numPoints <= 0) {
          errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] decoded 0 points`);
          continue;
        }

        const dracoAttrs = dracoExt.attributes || {};
        for (const [attrName, uniqueId] of Object.entries(dracoAttrs)) {
          const dracoAttr = decoder.GetAttributeByUniqueId(dracoMesh, uniqueId);
          if (!dracoAttr || dracoAttr.ptr === 0) {
            errors.push(
              `${filePath}: mesh[${mIdx}].prim[${pIdx}] GetAttributeByUniqueId(${uniqueId}) failed for ${attrName}`
            );
            continue;
          }

          if (attrName === 'POSITION') {
            const arr = new dracoDecoder.DracoFloat32Array();
            try {
              const ok = decoder.GetAttributeFloatForAllPoints(dracoMesh, dracoAttr, arr);
              const nVals = numPoints * 3;
              if (!ok || arr.size() !== nVals) {
                errors.push(
                  `${filePath}: mesh[${mIdx}].prim[${pIdx}] POSITION decode size ${arr.size()} !== ${nVals}`
                );
              } else {
                for (let i = 0; i < nVals; i++) {
                  if (!Number.isFinite(arr.GetValue(i))) {
                    errors.push(`${filePath}: mesh[${mIdx}].prim[${pIdx}] non-finite POSITION[${i}]`);
                    break;
                  }
                }
              }
            } finally {
              dracoDecoder.destroy(arr);
            }
          } else if (attrName === 'JOINTS_0') {
            const arr = new dracoDecoder.DracoUInt8Array();
            try {
              const ok = decoder.GetAttributeUInt8ForAllPoints(dracoMesh, dracoAttr, arr);
              const nVals = numPoints * 4;
              if (!ok || arr.size() !== nVals) {
                errors.push(
                  `${filePath}: mesh[${mIdx}].prim[${pIdx}] JOINTS_0 decode size ${arr.size()} !== ${nVals}`
                );
              } else if (maxJointLimit !== undefined) {
                let maxJoint = -1;
                for (let i = 0; i < nVals; i++) {
                  const j = arr.GetValue(i);
                  if (j > maxJoint) maxJoint = j;
                }
                if (maxJoint >= maxJointLimit) {
                  errors.push(
                    `${filePath}: mesh[${mIdx}].prim[${pIdx}] JOINTS_0 max ${maxJoint} >= skin.joints.length ${maxJointLimit}`
                  );
                }
              }
            } finally {
              dracoDecoder.destroy(arr);
            }
          } else if (attrName === 'WEIGHTS_0') {
            const arr = new dracoDecoder.DracoUInt8Array();
            try {
              const ok = decoder.GetAttributeUInt8ForAllPoints(dracoMesh, dracoAttr, arr);
              const nVals = numPoints * 4;
              if (!ok || arr.size() !== nVals) {
                errors.push(
                  `${filePath}: mesh[${mIdx}].prim[${pIdx}] WEIGHTS_0 decode size ${arr.size()} !== ${nVals}`
                );
              } else {
                for (let v = 0; v < numPoints; v++) {
                  const sum =
                    arr.GetValue(v * 4) +
                    arr.GetValue(v * 4 + 1) +
                    arr.GetValue(v * 4 + 2) +
                    arr.GetValue(v * 4 + 3);
                  if (sum <= 0 || sum !== 255) {
                    errors.push(
                      `${filePath}: mesh[${mIdx}].prim[${pIdx}] WEIGHTS_0 vertex ${v} sum=${sum} !== 255`
                    );
                    break;
                  }
                }
              }
            } finally {
              dracoDecoder.destroy(arr);
            }
          }
        }
      } finally {
        dracoDecoder.destroy(dracoMesh);
        dracoDecoder.destroy(decBuf);
        dracoDecoder.destroy(decoder);
      }
    }
  }

  return { errors, dracoPrims };
}

function fmtMiB(bytes) {
  return (bytes / 1048576).toFixed(2);
}

function addBucket(buckets, key, before, after) {
  if (!buckets[key]) buckets[key] = { files: 0, before: 0, after: 0 };
  buckets[key].files++;
  buckets[key].before += before;
  buckets[key].after += after;
}

async function main() {
  const argv = process.argv.slice(2);
  const args = new Set(argv);
  const verifyOnly = args.has('--verify');
  const singleArg = argv.find((a) => a.startsWith('--file='))?.slice('--file='.length);
  const verbose = args.has('--verbose');

  if (!fs.existsSync(MODELS_ROOT)) {
    console.error(`Models directory not found: ${MODELS_ROOT}`);
    process.exit(1);
  }

  const files = singleArg ? [path.resolve(REPO_ROOT, singleArg)] : walkGlbs(MODELS_ROOT);

  if (verifyOnly) {
    const dracoDecoder = await loadDracoModule(DECODER_JS, 'DracoDecoderModule');
    const allErrors = [];
    let totalDracoPrims = 0;
    for (const file of files) {
      const { errors, dracoPrims } = verifyGlbFile(file, dracoDecoder);
      allErrors.push(...errors);
      totalDracoPrims += dracoPrims;
    }
    if (allErrors.length > 0) {
      console.error(
        `VERIFICATION FAILED (${allErrors.length} error(s) across ${files.length} GLBs):`
      );
      for (const err of allErrors.slice(0, 50)) console.error(`  - ${err}`);
      process.exit(1);
    }
    console.log(
      `VERIFIED ${files.length} GLBs (${totalDracoPrims} Draco primitives) under public/models/: 0 errors.`
    );
    return;
  }

  const dracoEncoder = await loadDracoModule(ENCODER_JS, 'DracoEncoderModule');
  const dracoDecoder = await loadDracoModule(DECODER_JS, 'DracoDecoderModule');

  const stats = {
    files: files.length,
    filesChanged: 0,
    unchanged: 0,
    bytesBefore: 0,
    bytesAfter: 0,
    primitivesTotal: 0,
    primitivesCompressed: 0,
    primitivesAlreadyDraco: 0,
    primitivesSkipped: 0,
    bufferViewsDropped: 0,
  };
  const buckets = {};

  for (let idx = 0; idx < files.length; idx++) {
    const file = files[idx];
    const res = await compressGlbFile(file, dracoEncoder, stats);
    const rel = path.relative(MODELS_ROOT, file).split(path.sep).join('/');
    if (verbose || (idx + 1) % 25 === 0) {
      console.log(`[${idx + 1}/${files.length}] ${rel}: ${res.bytesBefore} -> ${res.bytesAfter} B`);
    }
    const parts = rel.split('/');
    const cat = parts.length > 1 ? parts[0] : '(root)';
    addBucket(buckets, cat, res.bytesBefore, res.bytesAfter);
    if (cat !== 'items') {
      addBucket(buckets, 'non-items (210)', res.bytesBefore, res.bytesAfter);
    }
    if (OPENING_MODEL_REL_PATHS.has(rel)) {
      addBucket(buckets, 'opening (10)', res.bytesBefore, res.bytesAfter);
    }
  }

  // Verify immediately after compression
  const postErrors = [];
  let verifiedPrims = 0;
  for (const file of files) {
    const { errors, dracoPrims } = verifyGlbFile(file, dracoDecoder);
    postErrors.push(...errors);
    verifiedPrims += dracoPrims;
  }
  if (postErrors.length > 0) {
    console.error(`POST-COMPRESSION VERIFICATION FAILED (${postErrors.length} error(s)):`);
    for (const err of postErrors.slice(0, 50)) console.error(`  - ${err}`);
    process.exit(1);
  }

  const saved = stats.bytesBefore - stats.bytesAfter;
  const pct = stats.bytesBefore > 0 ? ((saved / stats.bytesBefore) * 100).toFixed(2) : '0.00';
  console.log(
    `Draco compressed & verified ${stats.files} GLBs (${verifiedPrims} Draco primitives): ` +
      `${fmtMiB(stats.bytesBefore)} MiB -> ${fmtMiB(stats.bytesAfter)} MiB (saved ${fmtMiB(saved)} MiB, ${pct}%)`
  );
  for (const [key, b] of Object.entries(buckets)) {
    const bSaved = b.before - b.after;
    const bPct = b.before > 0 ? ((bSaved / b.before) * 100).toFixed(2) : '0.00';
    console.log(
      `  [${key}] ${b.files} files: ${fmtMiB(b.before)} MiB -> ${fmtMiB(b.after)} MiB (-${bPct}%)`
    );
  }
  console.log(JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
