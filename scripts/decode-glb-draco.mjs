#!/usr/bin/env node
/**
 * Batch-decodes KHR_draco_mesh_compression GLB files in memory and streams
 * standard uncompressed GLB buffers to stdout for Python QA verification scripts.
 *
 * Input (stdin): newline-delimited GLB file paths.
 * Output (stdout): sequence of binary frames:
 *   <u32le pathByteLen><pathUtf8><u32le glbByteLen><glbBytes>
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
const DECODER_JS = path.join(REPO_ROOT, 'public', 'draco', 'draco_decoder.js');

const GLB_MAGIC = 0x46546c67; // 'glTF'
const GLB_VERSION = 2;
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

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

function parseGlb(data) {
  if (data.length < 20 || data.readUInt32LE(0) !== GLB_MAGIC) {
    throw new Error('Invalid GLB header');
  }
  const jlen = data.readUInt32LE(12);
  if (data.readUInt32LE(16) !== CHUNK_JSON) {
    throw new Error('Expected JSON chunk at offset 12');
  }
  const gltf = JSON.parse(data.subarray(20, 20 + jlen).toString('utf8'));
  let bin = Buffer.alloc(0);
  const binHeaderOff = 20 + jlen;
  if (binHeaderOff + 8 <= data.length && data.readUInt32LE(binHeaderOff + 4) === CHUNK_BIN) {
    const blen = data.readUInt32LE(binHeaderOff);
    bin = data.subarray(binHeaderOff + 8, binHeaderOff + 8 + blen);
  }
  return { gltf, bin };
}

function packGlb(gltf, binBuf) {
  const rawJson = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (rawJson.length % 4)) % 4;
  const jsonLen = rawJson.length + jsonPad;
  const binPad = (4 - (binBuf.length % 4)) % 4;
  const binLen = binBuf.length + binPad;
  const totalLen = 12 + 8 + jsonLen + 8 + binLen;

  const out = Buffer.alloc(totalLen);
  out.writeUInt32LE(GLB_MAGIC, 0);
  out.writeUInt32LE(GLB_VERSION, 4);
  out.writeUInt32LE(totalLen, 8);

  out.writeUInt32LE(jsonLen, 12);
  out.writeUInt32LE(CHUNK_JSON, 16);
  rawJson.copy(out, 20);
  if (jsonPad > 0) {
    out.fill(0x20, 20 + rawJson.length, 20 + jsonLen);
  }

  const binChunkOff = 20 + jsonLen;
  out.writeUInt32LE(binLen, binChunkOff);
  out.writeUInt32LE(CHUNK_BIN, binChunkOff + 4);
  binBuf.copy(out, binChunkOff + 8);
  return out;
}

function decodeGlbBuffer(rawBytes, dracoDecoder) {
  const { gltf, bin } = parseGlb(rawBytes);
  const bufferViews = gltf.bufferViews || (gltf.bufferViews = []);
  const accessors = gltf.accessors || [];

  const binParts = [];
  let binByteOffset = 0;
  if (bin.length > 0) {
    const initPad = (4 - (bin.length % 4)) % 4;
    binParts.push(bin);
    if (initPad > 0) binParts.push(Buffer.alloc(initPad));
    binByteOffset = bin.length + initPad;
  }

  const appendBin = (typedArr) => {
    const raw = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    const pad = (4 - (raw.length % 4)) % 4;
    const bvIdx = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset: binByteOffset,
      byteLength: raw.length,
    });
    binParts.push(raw);
    if (pad > 0) binParts.push(Buffer.alloc(pad));
    binByteOffset += raw.length + pad;
    return bvIdx;
  };

  for (const mesh of gltf.meshes || []) {
    for (const prim of mesh.primitives || []) {
      const dracoExt = prim.extensions?.KHR_draco_mesh_compression;
      if (!dracoExt) continue;

      const bv = bufferViews[dracoExt.bufferView];
      if (!bv) {
        throw new Error(`Missing Draco bufferView ${dracoExt.bufferView}`);
      }
      const bvStart = bv.byteOffset || 0;
      const bvSlice = bin.subarray(bvStart, bvStart + bv.byteLength);

      const decoder = new dracoDecoder.Decoder();
      const decBuf = new dracoDecoder.DecoderBuffer();
      const dracoMesh = new dracoDecoder.Mesh();
      try {
        decBuf.Init(new Int8Array(bvSlice.buffer, bvSlice.byteOffset, bvSlice.byteLength), bvSlice.byteLength);
        const status = decoder.DecodeBufferToMesh(decBuf, dracoMesh);
        if (!status.ok() || dracoMesh.ptr === 0) {
          throw new Error(`Draco decode failed: ${status.error_msg()}`);
        }

        const numFaces = dracoMesh.num_faces();
        const numPoints = dracoMesh.num_points();

        if (prim.indices !== undefined && accessors[prim.indices]) {
          const indices = new Uint32Array(numFaces * 3);
          const faceArr = new dracoDecoder.DracoInt32Array();
          try {
            for (let f = 0; f < numFaces; f++) {
              decoder.GetFaceFromMesh(dracoMesh, f, faceArr);
              indices[f * 3] = faceArr.GetValue(0);
              indices[f * 3 + 1] = faceArr.GetValue(1);
              indices[f * 3 + 2] = faceArr.GetValue(2);
            }
          } finally {
            dracoDecoder.destroy(faceArr);
          }
          const idxAcc = accessors[prim.indices];
          idxAcc.bufferView = appendBin(indices);
          idxAcc.byteOffset = 0;
          idxAcc.componentType = 5125;
          idxAcc.count = numFaces * 3;
          idxAcc.type = 'SCALAR';
          delete idxAcc.normalized;
        }

        const typeNames = { 1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4' };
        for (const [attrName, uniqueId] of Object.entries(dracoExt.attributes || {})) {
          const accIdx = prim.attributes?.[attrName];
          if (accIdx === undefined || !accessors[accIdx]) continue;
          const acc = accessors[accIdx];
          const dracoAttr = decoder.GetAttributeByUniqueId(dracoMesh, uniqueId);
          if (!dracoAttr || dracoAttr.ptr === 0) {
            throw new Error(`Missing Draco attribute uniqueId=${uniqueId} (${attrName})`);
          }
          const numComps = dracoAttr.num_components();
          const nVals = numPoints * numComps;

          if (attrName === 'JOINTS_0' || attrName === 'WEIGHTS_0') {
            const arr = new dracoDecoder.DracoUInt8Array();
            try {
              const ok = decoder.GetAttributeUInt8ForAllPoints(dracoMesh, dracoAttr, arr);
              if (!ok || arr.size() !== nVals) {
                throw new Error(`Draco UInt8 attribute decode failed for ${attrName}`);
              }
              const out = new Uint8Array(nVals);
              for (let i = 0; i < nVals; i++) {
                out[i] = arr.GetValue(i);
              }
              acc.bufferView = appendBin(out);
              acc.byteOffset = 0;
              acc.componentType = 5121;
              acc.count = numPoints;
              acc.type = typeNames[numComps] || acc.type;
              if (attrName === 'JOINTS_0') {
                acc.normalized = false;
              }
            } finally {
              dracoDecoder.destroy(arr);
            }
          } else {
            const arr = new dracoDecoder.DracoFloat32Array();
            try {
              const ok = decoder.GetAttributeFloatForAllPoints(dracoMesh, dracoAttr, arr);
              if (!ok || arr.size() !== nVals) {
                throw new Error(`Draco Float32 attribute decode failed for ${attrName}`);
              }
              const out = new Float32Array(nVals);
              for (let i = 0; i < nVals; i++) {
                out[i] = arr.GetValue(i);
              }
              acc.bufferView = appendBin(out);
              acc.byteOffset = 0;
              acc.componentType = 5126;
              acc.normalized = false;
              acc.count = numPoints;
              acc.type = typeNames[numComps] || acc.type;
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

      delete prim.extensions.KHR_draco_mesh_compression;
      if (Object.keys(prim.extensions).length === 0) {
        delete prim.extensions;
      }
    }
  }

  for (const key of ['extensionsUsed', 'extensionsRequired']) {
    if (Array.isArray(gltf[key])) {
      gltf[key] = gltf[key].filter((e) => e !== 'KHR_draco_mesh_compression');
      if (gltf[key].length === 0) delete gltf[key];
    }
  }

  if (!Array.isArray(gltf.buffers) || gltf.buffers.length === 0) {
    gltf.buffers = [{ byteLength: binByteOffset }];
  } else {
    gltf.buffers[0].byteLength = binByteOffset;
  }

  return packGlb(gltf, Buffer.concat(binParts, binByteOffset));
}

async function writeChunk(stream, buf) {
  if (!stream.write(buf)) {
    await new Promise((resolve) => stream.once('drain', resolve));
  }
}

async function main() {
  const stdinChunks = [];
  for await (const chunk of process.stdin) {
    stdinChunks.push(chunk);
  }
  const paths = Buffer.concat(stdinChunks)
    .toString('utf8')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (paths.length === 0) return;

  const dracoDecoder = await loadDracoModule(DECODER_JS, 'DracoDecoderModule');
  for (const p of paths) {
    const raw = fs.readFileSync(p);
    const decoded = decodeGlbBuffer(raw, dracoDecoder);
    const pathBuf = Buffer.from(p, 'utf8');
    const hdr = Buffer.alloc(4);
    hdr.writeUInt32LE(pathBuf.length, 0);
    const glbHdr = Buffer.alloc(4);
    glbHdr.writeUInt32LE(decoded.length, 0);

    await writeChunk(process.stdout, hdr);
    await writeChunk(process.stdout, pathBuf);
    await writeChunk(process.stdout, glbHdr);
    await writeChunk(process.stdout, decoded);
  }
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
