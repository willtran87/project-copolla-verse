"""Shared Blender 5.1 low-poly faceted mesh, vertex-color, armature, NLA, export, and preview kit.

Adapted for Copolla-verse from project-travquest-models/scripts/joe_opt2 (read-only).
Blender coordinate convention: Z-up, -Y forward, +X character's left, grounded at Z = 0.
"""

from __future__ import annotations

import math
import os
import random

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BLEND_DIR = os.path.join(ROOT, "models", "blend")
PUBLIC_MODELS_DIR = os.path.join(ROOT, "public", "models")
PREVIEW_DIR = os.path.join(ROOT, "models", "previews")

LIGHT = Vector((-0.42, -0.58, 0.70)).normalized()
FPS = 30

# Active palette & object registries (reset per model build via reset_scene_state)
PALETTE: dict[str, str] = {}
PAL_KEYS: list[str] = []
PAL_IDX: dict[str, int] = {}

OBJECTS: list[bpy.types.Object] = []
VERT_TAGS: dict[str, list[int]] = {}
TAG_NAMES: list[str] = ["root", "body", "head", "neck", "hair", "arm_l", "arm_r", "leg_l", "leg_r"]
TAG_IDX: dict[str, int] = {k: i for i, k in enumerate(TAG_NAMES)}


# --------------------------------------------------------------------------------------
# Multi-material PBR slot taxonomy
# --------------------------------------------------------------------------------------
MAT_SLOTS = ("body", "gloss", "metal", "emissive", "matte")
MAT_SLOT_IDX = {k: i for i, k in enumerate(MAT_SLOTS)}

_EMISSIVE_KEYS = (
    "flame",
    "fire",
    "ember",
    "glow",
    "spark",
    "bolt",
    "lightning",
    "orb",
    "gem",
    "ruby",
    "energy",
    "plasma",
    "psychic",
    "gas",
    "wisp",
    "cheek",
    "laser",
    "core",
    "sun",
    "magma",
    "lava",
    "_gold_glow",
)
_METAL_KEYS = (
    "metal",
    "steel",
    "silver",
    "iron",
    "chrome",
    "magnet",
    "spoon",
    "shackle",
    "coin",
    "buckle",
    "bell",
    "cannon",
    "armor_metal",
)
_GLOSS_KEYS = (
    "claw",
    "horn",
    "beak",
    "shell",
    "carapace",
    "tooth",
    "teeth",
    "fang",
    "tusk",
    "ice",
    "crystal",
    "pearl",
    "scale",
    "chitin",
    "hoof",
    "nail",
    "scythe",
    "lance",
    "blade",
    "water",
    "splash",
    "slime",
    "sludge",
    "egg",
    "visor",
    "eye",
)
_MATTE_KEYS = (
    "rock",
    "stone",
    "boulder",
    "granite",
    "earth",
    "dirt",
    "mud",
    "sand",
    "fur",
    "mane",
    "fluff",
    "wool",
    "cloud",
    "leaf",
    "vine",
    "bark",
    "wood",
    "cloth",
    "gown",
    "belt",
)


def infer_mat_slot(pal_name: str) -> int:
    """Infer PBR material slot index from a palette key name."""
    s = (pal_name or "").lower()
    if any(k in s for k in _EMISSIVE_KEYS):
        return 3
    for k in _METAL_KEYS:
        if k == "bell":
            if "bell" in s and "belly" not in s:
                return 2
        elif k in s:
            return 2
    if any(k in s for k in _GLOSS_KEYS):
        return 1
    if any(k in s for k in _MATTE_KEYS):
        return 4
    return 0


def set_palette(pal: dict[str, str]) -> None:
    PALETTE.clear()
    PALETTE.update(pal)
    PAL_KEYS.clear()
    PAL_KEYS.extend(PALETTE.keys())
    PAL_IDX.clear()
    PAL_IDX.update({k: i for i, k in enumerate(PAL_KEYS)})


def set_tags(tag_names: list[str]) -> None:
    TAG_NAMES.clear()
    TAG_NAMES.extend(tag_names)
    TAG_IDX.clear()
    TAG_IDX.update({k: i for i, k in enumerate(TAG_NAMES)})


def reset_scene_state(pal: dict[str, str], tag_names: list[str] | None = None) -> bpy.types.Collection:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    col = bpy.data.collections.new("AssetCollection")
    scene.collection.children.link(col)
    OBJECTS.clear()
    VERT_TAGS.clear()
    set_palette(pal)
    if tag_names is not None:
        set_tags(tag_names)
    return col


# --------------------------------------------------------------------------------------
# Colour & math helpers
# --------------------------------------------------------------------------------------
def srgb(hex_str: str) -> np.ndarray:
    h = hex_str.lstrip("#")
    return np.array([int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def to_linear(c) -> np.ndarray:
    c = np.asarray(c, dtype=np.float32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def sgn(v: float) -> float:
    return -1.0 if v < 0 else 1.0


def smooth(a: float, b: float, x: float) -> float:
    if abs(b - a) < 1e-9:
        return 0.0 if x < a else 1.0
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


# --------------------------------------------------------------------------------------
# Cross-section model: superellipse rings keyed by height
# --------------------------------------------------------------------------------------
class Sec:
    """Rows are (z, cy, rx, ry_front, ry_back); values interpolate linearly in z."""

    def __init__(self, keys, pf: float = 1.0, pb: float = 1.0):
        a = np.array(sorted(keys), dtype=float)
        self.z = a[:, 0]
        self.cols = a[:, 1:]
        self.pf, self.pb = pf, pb

    def col(self, z: float, i: int) -> float:
        return float(np.interp(z, self.z, self.cols[:, i]))

    def at(self, z: float, grow: float = 0.0):
        return self.col(z, 0), self.col(z, 1) + grow, self.col(z, 2) + grow, self.col(z, 3) + grow

    def pt(self, theta: float, z: float, grow: float = 0.0, zout=None, scale: float = 1.0) -> Vector:
        cy, rx, ryf, ryb = self.at(z, grow)
        c, s = math.cos(theta), math.sin(theta)
        p = self.pf if s < 0 else self.pb
        x = rx * sgn(c) * abs(c) ** p * scale
        y = (ryf if s < 0 else ryb) * sgn(s) * abs(s) ** p * scale
        return Vector((x, cy + y, z if zout is None else zout))

    def ang(self, x: float, z: float, grow: float = 0.0) -> float:
        _, rx, _, _ = self.at(z, grow)
        if rx <= 1e-9:
            return -math.pi / 2
        c = max(0.0, min(1.0, abs(x) / rx)) ** (1.0 / self.pf)
        a = math.acos(c)
        return -a if x >= 0 else -(math.pi - a)

    def front_y(self, x: float, z: float, grow: float = 0.0) -> float:
        return self.pt(self.ang(x, z, grow), z, grow).y

    def normal(self, theta: float, z: float, eps: float = 1e-3) -> Vector:
        p = self.pt(theta, z)
        return (self.pt(theta + eps, z) - p).cross(self.pt(theta, z + eps) - p).normalized()

    def ring(self, z, n, grow=0.0, a0=None, a1=None, zout=None):
        if a0 is None:
            thetas = [-math.pi / 2 + 2 * math.pi * i / n for i in range(n)]
        else:
            thetas = [a0 + (a1 - a0) * i / (n - 1) for i in range(n)]
        return [self.pt(t, z, grow, zout) for t in thetas]


def ellipse_ring(cx, cy, z, rx, ry, n, start=-math.pi / 2):
    return [
        Vector((cx + rx * math.cos(start + 2 * math.pi * i / n), cy + ry * math.sin(start + 2 * math.pi * i / n), z))
        for i in range(n)
    ]


def axis_ring(center: Vector, u: Vector, v: Vector, ru: float, rv: float, n: int, start: float = 0.0):
    return [
        center + u * (ru * math.cos(start + 2 * math.pi * i / n)) + v * (rv * math.sin(start + 2 * math.pi * i / n))
        for i in range(n)
    ]


def ring_sym_dist(i: int, segs: int) -> int:
    """Symmetric quad distance from center-front (x=0) for rings with vertex 0 at x=0."""
    return min(i, segs - 1 - i)


def ring_front_set(segs: int, half_w: int) -> set[int]:
    """Exact symmetric set of `2 * half_w` front-facing quad indices around x=0."""
    return {i for i in range(segs) if min(i, segs - 1 - i) < half_w}


def ring_back_set(segs: int, half_w: int) -> set[int]:
    """Exact symmetric set of `2 * half_w` back-facing quad indices around x=0 (even segs)."""
    mid = segs // 2
    return {i for i in range(mid - half_w, mid + half_w) if 0 <= i < segs}


def catmull(pts, samples: int = 3):
    pts = [Vector(p) for p in pts]
    if len(pts) < 2:
        return pts
    ext = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = ext[i], ext[i + 1], ext[i + 2], ext[i + 3]
        for k in range(samples):
            t = k / samples
            out.append(
                0.5
                * (
                    (2 * p1)
                    + (-p0 + p2) * t
                    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                    + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t
                )
            )
    out.append(pts[-1])
    return out


def ortho_frame(tangent: Vector, up_hint: Vector = Vector((0, 0, 1))):
    t = tangent.normalized()
    if abs(t.dot(up_hint.normalized())) > 0.96:
        up_hint = Vector((1, 0, 0))
    u = up_hint.cross(t).normalized()
    v = t.cross(u).normalized()
    return u, v


# --------------------------------------------------------------------------------------
# Low-poly faceted Part builder
# --------------------------------------------------------------------------------------
class Part:
    def __init__(self, name: str):
        self.name = name
        self.bm = bmesh.new()
        self.pal = self.bm.faces.layers.int.new("pal")
        self.proj = self.bm.faces.layers.int.new("proj")
        self.mat_slot = self.bm.faces.layers.int.new("mat_slot")
        self.vtag = self.bm.verts.layers.int.new("tag")
        self.flag = 0
        self.mat_kind: str | None = None
        self.tag = TAG_NAMES[0] if TAG_NAMES else "body"

    def vert(self, co):
        v = self.bm.verts.new(co)
        v[self.vtag] = TAG_IDX.get(self.tag, 0)
        return v

    def face(self, verts, pal: str):
        vs = []
        for v in verts:
            if v not in vs:
                vs.append(v)
        if len(vs) < 3:
            return None
        try:
            f = self.bm.faces.new(vs)
        except ValueError:
            return None
        f[self.pal] = PAL_IDX[pal]
        f[self.proj] = self.flag
        f[self.mat_slot] = MAT_SLOT_IDX[self.mat_kind] if self.mat_kind in MAT_SLOT_IDX else infer_mat_slot(pal)
        return f

    def skin(self, vr, pal, closed=True):
        n = len(vr[0])
        m = n if closed else n - 1
        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            for i in range(m):
                j = (i + 1) % n
                p_name = pal(k, i) if callable(pal) else pal
                self.face((a[i], a[j], b[j], b[i]), p_name)

    def loft(self, rings, pal, closed=True, cap_start=None, cap_end=None):
        vr = [[self.vert(p) for p in r] for r in rings]
        self.skin(vr, pal, closed)
        if cap_start:
            self.face(vr[0][::-1], cap_start)
        if cap_end:
            self.face(vr[-1], cap_end)
        return vr

    def fan(self, ring_verts, center, pal, closed=True, flip=False):
        c = self.vert(center)
        n = len(ring_verts)
        for i in range(n if closed else n - 1):
            a, b = ring_verts[i], ring_verts[(i + 1) % n]
            self.face((b, a, c) if flip else (a, b, c), pal)

    def plate(self, pts, vec, pal, pal_back=None):
        front = [self.vert(p) for p in pts]
        back = [self.vert(p + (vec(p) if callable(vec) else vec)) for p in pts]
        self.face(front, pal)
        self.face(back[::-1], pal_back or pal)
        n = len(pts)
        for i in range(n):
            j = (i + 1) % n
            self.face((front[i], front[j], back[j], back[i]), pal)

    def shell(self, outer, inner, pal_out, pal_in, pal_rim=None):
        pal_rim = pal_rim or pal_out
        vo = [[self.vert(p) for p in r] for r in outer]
        vi = [[self.vert(p) for p in r] for r in inner]
        self.skin(vo, pal_out, closed=False)
        self.skin(vi, pal_in, closed=False)
        n = len(vo[0])
        for k in (0, len(vo) - 1):
            for i in range(n - 1):
                self.face((vo[k][i], vo[k][i + 1], vi[k][i + 1], vi[k][i]), pal_rim)

        def is_closed(k):
            return (outer[k][0] - outer[k][-1]).length < 1e-5

        for k in range(len(vo) - 1):
            if is_closed(k) and is_closed(k + 1):
                continue
            for i in (0, n - 1):
                self.face((vo[k][i], vo[k + 1][i], vi[k + 1][i], vi[k][i]), pal_rim)
        return vo, vi

    def octa(self, c: Vector, rx, ry, rz, pal):
        c = Vector(c)
        top, bot = self.vert(c + Vector((0, 0, rz))), self.vert(c - Vector((0, 0, rz)))
        mid = [
            self.vert(c + Vector((rx, 0, 0))),
            self.vert(c + Vector((0, ry, 0))),
            self.vert(c + Vector((-rx, 0, 0))),
            self.vert(c + Vector((0, -ry, 0))),
        ]
        for i in range(4):
            self.face((mid[i], mid[(i + 1) % 4], top), pal)
            self.face((mid[(i + 1) % 4], mid[i], bot), pal)

    def sphere(self, center, rx, ry, rz, pal, segs: int = 10, rings: int = 6):
        c = Vector(center)
        bot = self.vert(c + Vector((0, 0, -rz)))
        top = self.vert(c + Vector((0, 0, rz)))
        ring_verts = []
        for r in range(1, rings):
            phi = -math.pi / 2 + math.pi * r / rings
            cp, sp = math.cos(phi), math.sin(phi)
            row = []
            for s in range(segs):
                th = 2.0 * math.pi * s / segs
                p = c + Vector((rx * cp * math.cos(th), ry * cp * math.sin(th), rz * sp))
                row.append(self.vert(p))
            ring_verts.append(row)
        for s in range(segs):
            sn = (s + 1) % segs
            self.face((bot, ring_verts[0][sn], ring_verts[0][s]), pal)
            self.face((ring_verts[-1][s], ring_verts[-1][sn], top), pal)
        for r in range(len(ring_verts) - 1):
            a, b = ring_verts[r], ring_verts[r + 1]
            for s in range(segs):
                sn = (s + 1) % segs
                self.face((a[s], a[sn], b[sn], b[s]), pal)

    def cone(self, base_center, tip, r_base, pal, segs: int = 8, up_hint=Vector((0, 0, 1)), r_tip: float = 0.0):
        bc, tp = Vector(base_center), Vector(tip)
        u, v = ortho_frame(tp - bc, up_hint)
        rx, ry = r_base if isinstance(r_base, (tuple, list)) else (r_base, r_base)
        base_ring = axis_ring(bc, u, v, rx, ry, segs)
        bv = [self.vert(p) for p in base_ring]
        self.face(bv[::-1], pal)
        if r_tip <= 1e-5:
            tv = self.vert(tp)
            for i in range(segs):
                self.face((bv[i], bv[(i + 1) % segs], tv), pal)
        else:
            tx, ty = r_tip if isinstance(r_tip, (tuple, list)) else (r_tip, r_tip)
            tip_ring = axis_ring(tp, u, v, tx, ty, segs)
            tv = [self.vert(p) for p in tip_ring]
            for i in range(segs):
                j = (i + 1) % segs
                self.face((bv[i], bv[j], tv[j], tv[i]), pal)
            self.face(tv, pal)

    def box(self, center, sx, sy, sz, pal, rot_euler=(0.0, 0.0, 0.0)):
        c = Vector(center)
        rot = Euler(rot_euler, "XYZ").to_matrix()
        hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
        corners = [
            Vector((-hx, -hy, -hz)),
            Vector((hx, -hy, -hz)),
            Vector((hx, hy, -hz)),
            Vector((-hx, hy, -hz)),
            Vector((-hx, -hy, hz)),
            Vector((hx, -hy, hz)),
            Vector((hx, hy, hz)),
            Vector((-hx, hy, hz)),
        ]
        vs = [self.vert(c + rot @ p) for p in corners]
        faces = [
            (0, 3, 2, 1),
            (4, 5, 6, 7),
            (0, 1, 5, 4),
            (1, 2, 6, 5),
            (2, 3, 7, 6),
            (3, 0, 4, 7),
        ]
        for f in faces:
            self.face([vs[i] for i in f], pal)

    def limb(
        self,
        pts_radii,
        pal,
        segs: int = 8,
        cap_start=None,
        cap_end=None,
        up_hint=Vector((0, -1, 0)),
        smooth_path: bool = False,
    ):
        """Loft a tube along [(pos, rx, ry), ...] points."""
        if smooth_path and len(pts_radii) >= 3:
            raw_pts = [Vector(item[0]) for item in pts_radii]
            raw_rads = [
                Vector((float(item[1]), float(item[2] if len(item) > 2 else item[1]), 0.0)) for item in pts_radii
            ]
            sm_pts = catmull(raw_pts, samples=3)
            sm_rads = catmull(raw_rads, samples=3)
            pts_radii = [(p, max(1e-4, r.x), max(1e-4, r.y)) for p, r in zip(sm_pts, sm_rads)]

        rings = []
        m = len(pts_radii)
        for i, item in enumerate(pts_radii):
            pos = Vector(item[0])
            rx = item[1]
            ry = item[2] if len(item) > 2 else rx
            if i == 0:
                tan = Vector(pts_radii[1][0]) - pos
            elif i == m - 1:
                tan = pos - Vector(pts_radii[m - 2][0])
            else:
                tan = Vector(pts_radii[i + 1][0]) - Vector(pts_radii[i - 1][0])
            u, v = ortho_frame(tan, up_hint)
            rings.append(axis_ring(pos, u, v, rx, ry, segs))
        return self.loft(rings, pal, closed=True, cap_start=cap_start, cap_end=cap_end)

    def tail(self, pts_radii, pal, segs: int = 8, cap_start=None, cap_end=None, smooth_path: bool = False):
        return self.limb(
            pts_radii,
            pal,
            segs=segs,
            cap_start=cap_start,
            cap_end=cap_end,
            up_hint=Vector((0, 0, 1)),
            smooth_path=smooth_path,
        )

    def bevel_plate(self, pts, thick, pal_front, pal_back=None, pal_rim=None, bevel=0.22):
        """Build a chamfered/beveled plate from polygon points."""
        pts_v = [Vector(p) for p in pts]
        n_pts = len(pts_v)
        if n_pts < 3:
            return
        pal_back = pal_back or pal_front
        pal_rim = pal_rim or pal_front

        ctr = sum(pts_v, Vector((0.0, 0.0, 0.0))) / n_pts
        nrm = Vector((0.0, 0.0, 0.0))
        for i in range(n_pts):
            nrm += (pts_v[i] - ctr).cross(pts_v[(i + 1) % n_pts] - ctr)
        if nrm.length < 1e-6:
            nrm = Vector((0.0, -1.0, 0.0))
        else:
            nrm.normalize()

        if callable(thick):
            vecs = [Vector(thick(p)) for p in pts_v]
        elif isinstance(thick, (int, float)):
            vecs = [-nrm * float(thick)] * n_pts
        else:
            v_ext = Vector(thick)
            vecs = [v_ext] * n_pts

        avg_ext = sum(vecs, Vector((0.0, 0.0, 0.0))) / n_pts
        # Orient winding so front cap faces opposite the extrusion direction
        pts_oriented = pts_v[::-1] if avg_ext.dot(nrm) > 0 else pts_v
        vecs_oriented = vecs[::-1] if avg_ext.dot(nrm) > 0 else vecs

        b = max(0.0, min(0.45, float(bevel)))
        if b <= 1e-4:
            front = [self.vert(p) for p in pts_oriented]
            back = [self.vert(p + v) for p, v in zip(pts_oriented, vecs_oriented)]
            self.face(front, pal_front)
            self.face(back[::-1], pal_back)
            for i in range(n_pts):
                j = (i + 1) % n_pts
                self.face((front[j], front[i], back[i], back[j]), pal_rim)
            return

        inset = b * 0.45
        front_in = [self.vert(p.lerp(ctr, inset)) for p in pts_oriented]
        mid_f = [self.vert(p + v * (b * 0.5)) for p, v in zip(pts_oriented, vecs_oriented)]
        mid_b = [self.vert(p + v * (1.0 - b * 0.5)) for p, v in zip(pts_oriented, vecs_oriented)]
        back_in = [self.vert(p.lerp(ctr, inset) + v) for p, v in zip(pts_oriented, vecs_oriented)]

        self.face(front_in, pal_front)
        self.face(back_in[::-1], pal_back)
        for i in range(n_pts):
            j = (i + 1) % n_pts
            self.face((front_in[j], front_in[i], mid_f[i], mid_f[j]), pal_rim)
            self.face((mid_f[j], mid_f[i], mid_b[i], mid_b[j]), pal_rim)
            self.face((mid_b[j], mid_b[i], back_in[i], back_in[j]), pal_rim)

    def sculpted_claw_hand(self, wrist, forward, up, side, radius, pal_hand, pal_claw=None, fingers=3):
        """Build an oriented sculpted palm with articulated fingers and tapered claws."""
        pal_claw = pal_claw or pal_hand
        w = Vector(wrist)
        fwd = Vector(forward).normalized()
        up_v = Vector(up).normalized()
        side_v = Vector(side).normalized()

        # Oriented right-handed palm loft along forward axis so both L/R palms wind outward
        palm_u = up_v.cross(fwd)
        if palm_u.length < 1e-5:
            palm_u = Vector((1.0, 0.0, 0.0)).cross(fwd)
        palm_u.normalize()
        palm_v = fwd.cross(palm_u).normalized()
        palm_spec = [
            (w, radius * 0.72, radius * 0.56),
            (w + fwd * (radius * 0.55), radius * 1.04, radius * 0.70),
            (w + fwd * (radius * 1.08), radius * 0.94, radius * 0.56),
        ]
        palm_rings = [axis_ring(pos, palm_u, palm_v, rx, ry, 6) for pos, rx, ry in palm_spec]
        self.loft(palm_rings, pal_hand, closed=True, cap_start=pal_hand, cap_end=pal_hand)

        f_count = max(1, int(fingers))
        for i in range(f_count):
            u_frac = 0.0 if f_count == 1 else (i / (f_count - 1) - 0.5) * 2.0
            knuckle = w + fwd * (radius * 1.02) + side_v * (u_frac * radius * 0.70) + up_v * (radius * 0.04)
            mid_j = knuckle + fwd * (radius * 0.52) + side_v * (u_frac * radius * 0.22) + up_v * (radius * 0.12)
            claw_base = mid_j + fwd * (radius * 0.34) - up_v * (radius * 0.10)
            claw_tip = claw_base + fwd * (radius * 0.68) - up_v * (radius * 0.30)
            self.limb(
                [
                    (knuckle, radius * 0.25),
                    (mid_j, radius * 0.21),
                    (claw_base, radius * 0.17),
                ],
                pal_hand,
                segs=5,
                cap_start=pal_hand,
                up_hint=up_v,
                smooth_path=False,
            )
            self.cone(claw_base, claw_tip, radius * 0.17, pal_claw, segs=5, up_hint=up_v)

    def fur_plume(self, base, mid, tip, width, thick, pal_main, pal_tip=None, segs=5):
        """Build a curved sculpted fur/mane/crest plume from base through mid to tip."""
        pal_tip = pal_tip or pal_main
        pts = catmull([Vector(base), Vector(mid), Vector(tip)], samples=3)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u, v = ortho_frame(tan, Vector((0.0, 0.0, 1.0)))
            env = max(0.02, (0.55 + 0.65 * math.sin(t * math.pi * 0.75)) * (1.0 - t**1.5))
            rings.append(axis_ring(p, u, v, width * 0.5 * env, thick * 0.5 * env, segs))

        if pal_tip != pal_main:
            def _plume_pal(k, _i):
                return pal_tip if k / max(1, m - 2) >= 0.65 else pal_main
            self.loft(rings, _plume_pal, closed=True, cap_start=pal_main, cap_end=pal_tip)
        else:
            self.loft(rings, pal_main, closed=True, cap_start=pal_main, cap_end=pal_main)

    def rounded_belt_or_collar(self, center, rx, ry, h, pal_main, pal_trim=None, segs=12):
        """Build a beveled rounded collar or belt band centered at center."""
        c = Vector(center)
        pal_trim = pal_trim or pal_main
        profile = [
            (-h * 0.48, 0.86),
            (-h * 0.34, 0.99),
            (0.0, 1.04),
            (h * 0.34, 0.99),
            (h * 0.48, 0.86),
        ]
        rings = [ellipse_ring(c.x, c.y, c.z + dz, rx * sc, ry * sc, segs) for dz, sc in profile]
        if pal_trim != pal_main:
            last_band = len(rings) - 2
            def _collar_pal(k, _i):
                return pal_trim if (k == 0 or k == last_band) else pal_main
            self.loft(rings, _collar_pal, closed=True)
        else:
            self.loft(rings, pal_main, closed=True)

    def lock(self, path, width, thick, center, pal="hair", samples=3, root=0.55, tip_pow=1.6):
        pts = catmull(path, samples)
        m = len(pts)
        rings = []
        for i, p in enumerate(pts):
            t = i / max(1, m - 1)
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            nrm = p - center
            nrm = nrm - tan * nrm.dot(tan)
            nrm = nrm.normalized() if nrm.length > 1e-6 else Vector((0, -1, 0))
            sd = tan.cross(nrm).normalized()
            w = width * max(0.03, (1.0 - t**tip_pow)) * (root + (1.0 - root) * min(1.0, t * 4.0))
            th = thick * (w / width) ** 0.6
            rings.append(
                [
                    p + sd * (w / 2),
                    p + sd * (w * 0.22) + nrm * th,
                    p - sd * (w * 0.22) + nrm * th,
                    p - sd * (w / 2),
                    p - nrm * (th * 0.4),
                ]
            )
        self.loft(rings, pal, cap_start=pal, cap_end=pal)


# --------------------------------------------------------------------------------------
# Finalize mesh + materials
# --------------------------------------------------------------------------------------
def _ensure_outward_shells(bm: bmesh.types.BMesh) -> None:
    """Recalculate normals per connected face island and flip any inside-out 3D shell outward."""
    bm.faces.ensure_lookup_table()
    visited = set()
    islands = []
    for start in bm.faces:
        if start in visited:
            continue
        stack = [start]
        visited.add(start)
        island = []
        while stack:
            f = stack.pop()
            island.append(f)
            for e in f.edges:
                for nb in e.link_faces:
                    if nb not in visited:
                        visited.add(nb)
                        stack.append(nb)
        islands.append(island)

    for island in islands:
        if len(island) < 3:
            continue
        bmesh.ops.recalc_face_normals(bm, faces=island)
        bm.normal_update()
        verts_in_island = {loop.vert for f in island for loop in f.loops}
        if not verts_in_island:
            continue
        ctr = sum((v.co for v in verts_in_island), Vector((0.0, 0.0, 0.0))) / len(verts_in_island)
        if all(len(f.loops) == 3 for f in island):
            vol6 = sum(
                (f.loops[0].vert.co - ctr).dot((f.loops[1].vert.co - ctr).cross(f.loops[2].vert.co - ctr))
                for f in island
            )
        else:
            vol6 = 2.0 * sum(f.calc_area() * f.normal.dot(f.calc_center_median() - ctr) for f in island)
        edges_in_island = {e for f in island for e in f.edges}
        bnd = sum(1 for e in edges_in_island if len(e.link_faces) == 1)
        if (bnd == 0 and vol6 < -1e-9) or (bnd > 0 and len(island) >= 4 and vol6 < -1e-7):
            bmesh.ops.reverse_faces(bm, faces=island)


def finalize(
    part: Part,
    mat: bpy.types.Material | list[bpy.types.Material],
    collection: bpy.types.Collection,
    seed: int = 0,
    uv_fn=None,
    jitter: float = 0.03,
    shade_min: float = 0.72,
    base_override=None,
    tag_override: str | None = None,
    smooth_angle: float = 44.0,
    faceted: bool = True,
    ao_strength: float = 0.16,
    grad_strength: float = 0.08,
) -> bpy.types.Object:
    bm = part.bm
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.00005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _ensure_outward_shells(bm)
    bm.normal_update()

    # Compute per-vertex geometric crevice AO and Z range before splitting edges
    ao_layer = bm.verts.layers.float.new("_v_ao")
    zs = [v.co.z for v in bm.verts]
    z_min = min(zs) if zs else 0.0
    z_max = max(zs) if zs else 1.0
    z_span = max(1e-5, z_max - z_min)
    ao_lo = 1.0 - ao_strength
    ao_hi = 1.0 + ao_strength * 0.25

    for v in bm.verts:
        vn = v.normal
        if vn.length < 1e-6 or not v.link_edges:
            v[ao_layer] = 1.0
            continue
        projs = []
        for e in v.link_edges:
            nb = e.other_vert(v)
            d = nb.co - v.co
            if d.length > 1e-6:
                projs.append(d.normalized().dot(vn))
        if not projs:
            v[ao_layer] = 1.0
        else:
            avg_proj = sum(projs) / len(projs)
            ao = 1.0 - avg_proj * (ao_strength * 1.6)
            v[ao_layer] = max(ao_lo, min(ao_hi, ao))

    if not faceted:
        angle_rad = math.radians(smooth_angle)
        sharp_edges = [
            e
            for e in bm.edges
            if len(e.link_faces) == 2
            and (
                e.calc_face_angle(0.0) > angle_rad
                or e.link_faces[0][part.pal] != e.link_faces[1][part.pal]
                or e.link_faces[0][part.mat_slot] != e.link_faces[1][part.mat_slot]
            )
        ]
        if sharp_edges:
            bmesh.ops.split_edges(bm, edges=sharp_edges)

    bmesh.ops.triangulate(bm, faces=bm.faces)
    _ensure_outward_shells(bm)
    for f in bm.faces:
        f.smooth = not faceted
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    bm.faces.index_update()

    if uv_fn is not None:
        uv = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for loop in f.loops:
                loop[uv].uv = uv_fn(f, loop.vert.co, f[part.proj])

    rnd = random.Random(seed)
    loop_cols: list[np.ndarray] = []
    face_mat_slots: list[int] = []
    for f in bm.faces:
        base = srgb(base_override or PALETTE[PAL_KEYS[f[part.pal]]])
        slot = f[part.mat_slot]
        face_mat_slots.append(slot)
        if not faceted:
            face_j = rnd.uniform(-jitter * 0.6, jitter * 0.6) if slot == 3 else rnd.uniform(-0.004, 0.004)
            eff_min = max(shade_min, 0.78) if slot == 3 else shade_min
            for loop in f.loops:
                v = loop.vert
                n = v.normal if v.normal.length > 1e-6 else f.normal
                k = eff_min + (1.0 - eff_min) * max(0.0, n.dot(LIGHT))
                v_ao = v[ao_layer]
                z_norm = min(1.0, max(0.0, (v.co.z - z_min) / z_span))
                if slot == 3:
                    ao = 1.0 - (1.0 - v_ao) * 0.45
                    k = min(k * ao * (0.94 + grad_strength * z_norm) + face_j, 0.88)
                else:
                    if n.z < -0.6:
                        k -= 0.05
                    k = k * v_ao * (0.94 + grad_strength * z_norm) + face_j
                loop_cols.append(to_linear(np.clip(base * k, 0.0, 1.0)))
        else:
            n = f.normal
            f_ao = sum(v[ao_layer] for v in f.verts) / max(1, len(f.verts))
            f_z = sum(v.co.z for v in f.verts) / max(1, len(f.verts))
            z_norm = min(1.0, max(0.0, (f_z - z_min) / z_span))
            if slot == 3:
                eff_min = max(shade_min, 0.78)
                ao = 1.0 - (1.0 - f_ao) * 0.45
                face_j = rnd.uniform(-jitter * 0.6, jitter * 0.6)
                k = eff_min + (1.0 - eff_min) * max(0.0, n.dot(LIGHT))
                k = min(k * ao * (0.95 + grad_strength * z_norm) + face_j, 0.88)
            else:
                face_j = rnd.uniform(-jitter, jitter)
                k = shade_min + (1.0 - shade_min) * max(0.0, n.dot(LIGHT))
                if n.z < -0.6:
                    k -= 0.06
                k = k * f_ao * (0.95 + grad_strength * z_norm) + face_j
            col_lin = to_linear(np.clip(base * k, 0.0, 1.0))
            for _ in f.loops:
                loop_cols.append(col_lin)

    bm.verts.layers.float.remove(ao_layer)

    me = bpy.data.meshes.new(part.name)
    bm.to_mesh(me)
    bm.free()
    buf = np.ones((len(me.loops), 4), dtype=np.float32)
    if loop_cols:
        buf[:, :3] = np.asarray(loop_cols, dtype=np.float32)
    attr = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    attr.data.foreach_set("color", buf.ravel())

    if tag_override is not None:
        tags = [TAG_IDX[tag_override]] * len(me.vertices)
    else:
        tags = [0] * len(me.vertices)
        me.attributes["tag"].data.foreach_get("value", tags)
    assert len(tags) == len(me.vertices), f"Tag count mismatch on {part.name}: {len(tags)} != {len(me.vertices)}"
    VERT_TAGS[part.name] = tags

    for name in ("pal", "proj", "tag", "mat_slot"):
        a = me.attributes.get(name)
        if a is not None:
            me.attributes.remove(a)

    mats = list(mat) if isinstance(mat, (list, tuple)) else [mat]
    for m in mats:
        me.materials.append(m)
    max_slot = max(0, len(mats) - 1)
    if max_slot > 0:
        for poly in me.polygons:
            slot = face_mat_slots[poly.index]
            poly.material_index = slot if 0 <= slot <= max_slot else 0

    ob = bpy.data.objects.new(part.name, me)
    collection.objects.link(ob)
    OBJECTS.append(ob)
    return ob


def new_principled(name: str, roughness=0.88, metallic=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    out.location, bsdf.location = (300, 0), (0, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat.use_backface_culling = True
    return mat, nt, bsdf


def make_palette_material(name: str = "Mat_Palette", roughness=0.62, metallic=0.06):
    mat, nt, bsdf = new_principled(name, roughness, metallic)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    vc.location = (-250, 0)
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def make_pbr_materials(prefix: str = "Mat") -> list[bpy.types.Material]:
    """Create 5 PBR Principled BSDF materials matching MAT_SLOTS ('body', 'gloss', 'metal', 'emissive', 'matte')."""
    specs = {
        "body": {"roughness": 0.56, "metallic": 0.04, "spec": 0.45},
        "gloss": {"roughness": 0.22, "metallic": 0.08, "coat": 0.35},
        "metal": {"roughness": 0.24, "metallic": 0.85},
        "emissive": {"roughness": 0.90, "metallic": 0.0, "spec": 0.08},
        "matte": {"roughness": 0.82, "metallic": 0.0},
    }
    mats: list[bpy.types.Material] = []
    for slot_name in MAT_SLOTS:
        cfg = specs[slot_name]
        mat, nt, bsdf = new_principled(f"{prefix}_{slot_name}", cfg["roughness"], cfg["metallic"])
        vc = nt.nodes.new("ShaderNodeVertexColor")
        vc.layer_name = "Col"
        vc.location = (-250, 0)
        nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

        if "spec" in cfg:
            spec_in = bsdf.inputs.get("Specular IOR Level")
            if spec_in is not None:
                spec_in.default_value = cfg["spec"]
        if "coat" in cfg:
            coat_in = bsdf.inputs.get("Coat Weight")
            if coat_in is not None:
                coat_in.default_value = cfg["coat"]
        mats.append(mat)
    return mats


def make_face_material(image: bpy.types.Image, name: str = "Mat_Joe_Face", roughness=0.58, metallic=0.0):
    mat, nt, bsdf = new_principled(name, roughness, metallic)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.extension = "EXTEND"
    tex.location = (-600, 100)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    vc.location = (-600, -200)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.location = (-250, 0)
    mix.inputs[0].default_value = 1.0
    nt.links.new(tex.outputs["Color"], mix.inputs[6])
    nt.links.new(vc.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    return mat


# --------------------------------------------------------------------------------------
# Armature, skinning, NLA baking, and GLB export (Blender 5.1)
# --------------------------------------------------------------------------------------
def build_armature_from_spec(name: str, bone_defs: list[tuple[str, str | None, tuple, tuple]], collection) -> bpy.types.Object:
    arm_data = bpy.data.armatures.new(f"{name}_Armature")
    arm = bpy.data.objects.new(f"{name}_Rig", arm_data)
    collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm_data.edit_bones
    for bname, parent, head, tail in bone_defs:
        b = eb.new(bname)
        b.head, b.tail = Vector(head), Vector(tail)
        if (b.tail - b.head).length < 1e-4:
            b.tail = b.head + Vector((0.0, 0.0, 0.1))
        if parent:
            b.parent = eb[parent]
            b.use_connect = (b.head - eb[parent].tail).length < 1e-5
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    arm.show_in_front = True
    return arm


def skin_by_tags(arm: bpy.types.Object, weight_fn_map: dict) -> None:
    for ob in OBJECTS:
        tags = VERT_TAGS[ob.name]
        groups: dict[str, bpy.types.VertexGroup] = {}
        for v in ob.data.vertices:
            tag_name = TAG_NAMES[tags[v.index]]
            w = weight_fn_map[tag_name](v.co)
            items = sorted(((b, float(x)) for b, x in w.items() if x > 1e-3), key=lambda it: -it[1])[:4]
            total = sum(x for _, x in items)
            assert items and total > 0.0, f"Unweighted vertex {v.index} ({tag_name}) on {ob.name}"
            for bone, x in items:
                g = groups.get(bone)
                if g is None:
                    g = groups[bone] = ob.vertex_groups.new(name=bone)
                g.add([v.index], x / total, "REPLACE")
        mod = ob.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
        ob.parent = arm


def bone_quat(pb: bpy.types.PoseBone, rots, rest_inv_cache: dict[str, Matrix]) -> Quaternion:
    inv = rest_inv_cache.get(pb.name)
    if inv is None:
        inv = rest_inv_cache[pb.name] = pb.bone.matrix_local.to_3x3().inverted()
    q = Quaternion()
    for axis, deg in rots:
        if abs(deg) > 1e-5:
            q = q @ Quaternion((inv @ Vector(axis)).normalized(), math.radians(deg))
    return q


def reset_pose(arm: bpy.types.Object) -> None:
    for pb in arm.pose.bones:
        pb.rotation_quaternion = Quaternion()
        pb.location = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)


def assign_action(arm: bpy.types.Object, action) -> None:
    ad = arm.animation_data
    ad.action = action
    if action is not None and getattr(ad, "action_slot", None) is None and len(getattr(action, "slots", ())) > 0:
        ad.action_slot = action.slots[0]


def bake_clip(arm: bpy.types.Object, name: str, seconds: float, sample_fn, root_bone: str = "Root", fps: int = FPS):
    if arm.animation_data is None:
        arm.animation_data_create()
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    assign_action(arm, action)
    reset_pose(arm)

    rest_inv_cache: dict[str, Matrix] = {}
    root_pb = arm.pose.bones[root_bone]
    root_inv = root_pb.bone.matrix_local.to_3x3().inverted()

    frames = round(seconds * fps)
    samples = []
    scale_bones: set[str] = set()
    loc_bones: set[str] = set()
    for f in range(frames + 1):
        res = sample_fn(f / frames)
        if len(res) == 2:
            rots_dict, root_off = res
            extras_dict = {}
        else:
            rots_dict, root_off, extras_dict = res
        extras_dict = extras_dict or {}
        for bname, extra in extras_dict.items():
            if not extra:
                continue
            if "scale" in extra:
                scale_bones.add(bname)
            if "loc" in extra and bname != root_bone:
                loc_bones.add(bname)
        samples.append((rots_dict, root_off, extras_dict))

    prev: dict[str, Quaternion] = {}
    for f, (rots_dict, root_off, extras_dict) in enumerate(samples):
        for pb in arm.pose.bones:
            q = bone_quat(pb, rots_dict.get(pb.name, ()), rest_inv_cache)
            if pb.name in prev and prev[pb.name].dot(q) < 0.0:
                q.negate()
            prev[pb.name] = q
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=f)

        root_extra_loc = extras_dict.get(root_bone, {}).get("loc", (0.0, 0.0, 0.0))
        root_pb.location = root_inv @ (Vector(root_off) + Vector(root_extra_loc))
        root_pb.keyframe_insert("location", frame=f)

        for bname in scale_bones:
            pb = arm.pose.bones.get(bname)
            if pb is not None:
                sc = extras_dict.get(bname, {}).get("scale", (1.0, 1.0, 1.0))
                pb.scale = Vector(sc)
                pb.keyframe_insert("scale", frame=f)

        for bname in loc_bones:
            pb = arm.pose.bones.get(bname)
            if pb is not None:
                inv = rest_inv_cache.get(pb.name)
                if inv is None:
                    inv = rest_inv_cache[pb.name] = pb.bone.matrix_local.to_3x3().inverted()
                off = extras_dict.get(bname, {}).get("loc", (0.0, 0.0, 0.0))
                pb.location = inv @ Vector(off)
                pb.keyframe_insert("location", frame=f)

    fcurves = list(getattr(action, "fcurves", ()))
    for layer in getattr(action, "layers", ()):
        for strip in getattr(layer, "strips", ()):
            for bag in getattr(strip, "channelbags", ()):
                fcurves.extend(getattr(bag, "fcurves", ()))
    for fc in fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
            kp.handle_left_type = "AUTO_CLAMPED"
            kp.handle_right_type = "AUTO_CLAMPED"
        if hasattr(fc, "update"):
            fc.update()
    return action, frames


def stash_clips(arm: bpy.types.Object, clips) -> None:
    ad = arm.animation_data
    assign_action(arm, None)
    for name, action, _frames in clips:
        track = ad.nla_tracks.new()
        track.name = name
        strip = track.strips.new(name, 0, action)
        strip.name = name
        if getattr(strip, "action_slot", None) is None and len(getattr(action, "slots", ())) > 0:
            strip.action_slot = action.slots[0]
    reset_pose(arm)


def export_model(arm: bpy.types.Object | None, objects: list[bpy.types.Object], blend_path: str, glb_path: str) -> None:
    if blend_path:
        blend_abs = os.path.abspath(blend_path)
        os.makedirs(os.path.dirname(blend_abs), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=blend_abs)
        blend1 = blend_abs + "1"
        if os.path.exists(blend1):
            os.remove(blend1)
        print(f"Saved {blend_abs}")

    if glb_path:
        glb_abs = os.path.abspath(glb_path)
        os.makedirs(os.path.dirname(glb_abs), exist_ok=True)
        bpy.ops.object.select_all(action="DESELECT")
        sel = [arm, *objects] if arm is not None else list(objects)
        for ob in sel:
            ob.select_set(True)
        bpy.context.view_layer.objects.active = arm if arm is not None else objects[0]
        kwargs = dict(
            filepath=glb_abs,
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_yup=True,
            export_materials="EXPORT",
            export_texcoords=True,
            export_normals=True,
            export_skins=arm is not None,
            export_animations=arm is not None,
            export_animation_mode="NLA_TRACKS",
            export_force_sampling=True,
            export_frame_range=False,
        )
        try:
            bpy.ops.export_scene.gltf(export_vertex_color="MATERIAL", **kwargs)
        except TypeError:
            bpy.ops.export_scene.gltf(**kwargs)
        print(f"Exported {glb_abs} ({os.path.getsize(glb_abs):,} bytes)")


# --------------------------------------------------------------------------------------
# Preview image renderer (Front, 3/4, Side, and optional Face Closeup)
# --------------------------------------------------------------------------------------
def _load_image_rgba(path: str):
    im = bpy.data.images.load(path)
    w, h = im.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(buf)
    bpy.data.images.remove(im)
    rgba = buf.reshape(h, w, 4)[::-1]
    return rgba[:, :, :3].copy(), rgba[:, :, 3].copy()


def _save_png(arr: np.ndarray, path: str) -> None:
    import time

    out_abs = os.path.abspath(path)
    out_dir = os.path.dirname(out_abs)
    os.makedirs(out_dir, exist_ok=True)
    h, w = arr.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(arr, 0.0, 1.0)
    tmp_abs = os.path.join(out_dir, f"_tmp_save_{os.getpid()}_{os.path.basename(out_abs)}")
    im = bpy.data.images.new("preview_tmp", width=w, height=h, alpha=False)
    try:
        im.pixels.foreach_set(rgba[::-1].ravel())
        im.filepath_raw = tmp_abs
        im.file_format = "PNG"
        im.save()
    finally:
        bpy.data.images.remove(im)
    for attempt in range(6):
        try:
            os.replace(tmp_abs, out_abs)
            return
        except OSError:
            if attempt == 5:
                raise
            time.sleep(0.15 * (attempt + 1))


def render_preview_sheet(
    out_png: str,
    target_z: float,
    ortho_scale: float,
    face_target: tuple[float, float, float] | None = None,
    face_ortho: float = 0.45,
) -> None:
    out_abs = os.path.abspath(out_png)
    out_dir = os.path.dirname(out_abs)
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene
    for engine in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT", "CYCLES"):
        try:
            scene.render.engine = engine
            break
        except TypeError:
            continue
    if scene.render.engine == "CYCLES":
        scene.cycles.samples = 16
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = True
    backdrop = np.array([0.92, 0.94, 0.97], dtype=np.float32)

    world = bpy.data.worlds.new("PreviewWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.78
    scene.world = world

    sun_data = bpy.data.lights.new("PreviewSun", "SUN")
    sun_data.energy = 1.10
    sun = bpy.data.objects.new("PreviewSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    fill_data = bpy.data.lights.new("PreviewFillSun", "SUN")
    fill_data.energy = 0.42
    fill_sun = bpy.data.objects.new("PreviewFillSun", fill_data)
    scene.collection.objects.link(fill_sun)
    fill_sun.rotation_euler = Vector((-0.65, 0.55, -0.45)).to_track_quat("-Z", "Y").to_euler()

    rim_data = bpy.data.lights.new("PreviewRimSun", "SUN")
    rim_data.energy = 0.55
    rim_sun = bpy.data.objects.new("PreviewRimSun", rim_data)
    scene.collection.objects.link(rim_sun)
    rim_sun.rotation_euler = Vector((0.25, -0.80, -0.55)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("PreviewCam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("PreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    tmp_paths: list[str] = []

    def shot(name: str, azim_deg: float, elev_deg: float, target, ortho: float, res=(420, 420)):
        a, e = math.radians(azim_deg), math.radians(elev_deg)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = Vector(target) + d * 8.0
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        cam_data.ortho_scale = ortho
        scene.render.resolution_x, scene.render.resolution_y = res
        scene.render.resolution_percentage = 100
        p = os.path.join(out_dir, f"_tmp_{os.path.basename(out_abs)}_{name}.png")
        tmp_paths.append(p)
        scene.render.filepath = p
        bpy.ops.render.render(write_still=True)
        rgb, alpha = _load_image_rgba(p)
        return rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])

    panels = [
        shot("front", 0.0, 4.0, (0.0, 0.0, target_z), ortho_scale),
        shot("three_quarter", 36.0, 12.0, (0.0, 0.0, target_z), ortho_scale),
        shot("side", 90.0, 6.0, (0.0, 0.0, target_z), ortho_scale),
    ]
    if face_target is not None:
        panels.append(shot("face", 14.0, 4.0, face_target, face_ortho))

    _save_png(np.hstack(panels), out_abs)

    for p in tmp_paths:
        if os.path.exists(p):
            os.remove(p)

    for ob in (sun, fill_sun, rim_sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    for lgt in (sun_data, fill_data, rim_data):
        bpy.data.lights.remove(lgt)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)
