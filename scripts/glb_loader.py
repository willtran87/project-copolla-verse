#!/usr/bin/env python3
"""Shared GLB parser and accessor reader with automatic batch Draco decoding."""

from __future__ import annotations

import json
import os
import struct
import subprocess


_FMT = {
    5120: ("b", 1, 127.0),
    5121: ("B", 1, 255.0),
    5122: ("h", 2, 32767.0),
    5123: ("H", 2, 65535.0),
    5125: ("I", 4, 1.0),
    5126: ("f", 4, 1.0),
}
_CNT = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
_CACHE: dict[str, tuple[dict, bytes]] = {}
_DECODER_SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "decode-glb-draco.mjs")


def _parse_glb_bytes(data: bytes) -> tuple[dict, bytes]:
    if len(data) < 20 or data[:4] != b"glTF":
        raise ValueError("Invalid glTF header")
    jlen = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20 : 20 + jlen].decode("utf-8"))
    bin_off = 20 + jlen
    blob = b""
    if bin_off + 8 <= len(data):
        blen = struct.unpack_from("<I", data, bin_off)[0]
        blob = data[bin_off + 8 : bin_off + 8 + blen]
    return gltf, blob


def _has_draco(gltf: dict) -> bool:
    if "KHR_draco_mesh_compression" in (gltf.get("extensionsUsed") or ()):
        return True
    for mesh in gltf.get("meshes", ()):
        for prim in mesh.get("primitives", ()):
            if "KHR_draco_mesh_compression" in (prim.get("extensions") or ()):
                return True
    return False


def preload_glbs(paths: list[str]) -> None:
    """Parse GLBs into the module cache, batch-decoding any Draco-compressed files once."""
    draco_paths: list[str] = []
    for p in paths:
        ap = os.path.abspath(p)
        if ap in _CACHE:
            continue
        with open(ap, "rb") as fh:
            data = fh.read()
        gltf, blob = _parse_glb_bytes(data)
        if _has_draco(gltf):
            draco_paths.append(ap)
        else:
            _CACHE[ap] = (gltf, blob)

    if not draco_paths:
        return

    proc = subprocess.run(
        ["node", _DECODER_SCRIPT],
        input=("\n".join(draco_paths) + "\n").encode("utf-8"),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=False,
    )
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"Draco batch decode failed ({proc.returncode}): {err}")

    out = proc.stdout
    pos = 0
    end = len(out)
    while pos < end:
        plen = struct.unpack_from("<I", out, pos)[0]
        pos += 4
        rpath = out[pos : pos + plen].decode("utf-8")
        pos += plen
        glen = struct.unpack_from("<I", out, pos)[0]
        pos += 4
        gbytes = out[pos : pos + glen]
        pos += glen
        _CACHE[os.path.abspath(rpath)] = _parse_glb_bytes(gbytes)


def load_glb_data(path: str) -> tuple[dict, bytes]:
    """Return parsed (gltf_json, bin_blob) for a GLB path, decoding Draco if needed."""
    ap = os.path.abspath(path)
    if ap not in _CACHE:
        preload_glbs([ap])
    return _CACHE[ap]


def read_accessor(gltf: dict, blob: bytes, acc_idx: int) -> list:
    """Unpack an uncompressed glTF accessor into Python scalars or tuples."""
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    fc, sz, denom = _FMT[acc["componentType"]]
    norm = bool(acc.get("normalized", False))
    nc = _CNT[acc["type"]]
    n = acc["count"]
    stride = bv.get("byteStride") or (nc * sz)
    if stride == nc * sz:
        vals = struct.unpack_from(f"<{n * nc}{fc}", blob, off)
        if norm:
            vals = tuple(v / denom for v in vals)
        return [vals[i * nc : (i + 1) * nc] for i in range(n)] if nc > 1 else list(vals)
    out = []
    for k in range(n):
        vals = struct.unpack_from(f"<{nc}{fc}", blob, off + k * stride)
        if norm:
            vals = tuple(v / denom for v in vals)
        out.append(vals if nc > 1 else vals[0])
    return out
