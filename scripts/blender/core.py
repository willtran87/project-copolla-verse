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


def catmull(pts, samples: int):
    pts = [Vector(p) for p in pts]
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
    u = t.cross(up_hint).normalized()
    v = u.cross(t).normalized()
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
        self.vtag = self.bm.verts.layers.int.new("tag")
        self.flag = 0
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

    def limb(self, pts_radii, pal, segs: int = 8, cap_start=None, cap_end=None, up_hint=Vector((0, -1, 0))):
        """Loft a tube along [(pos, rx, ry), ...] points."""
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

    def tail(self, pts_radii, pal, segs: int = 8, cap_start=None, cap_end=None):
        return self.limb(pts_radii, pal, segs=segs, cap_start=cap_start, cap_end=cap_end, up_hint=Vector((0, 0, 1)))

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
def finalize(
    part: Part,
    mat: bpy.types.Material,
    collection: bpy.types.Collection,
    seed: int = 0,
    uv_fn=None,
    jitter: float = 0.03,
    shade_min: float = 0.72,
    base_override=None,
    tag_override: str | None = None,
) -> bpy.types.Object:
    bm = part.bm
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.00005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.normal_update()
    bm.faces.ensure_lookup_table()
    bm.faces.index_update()

    if uv_fn is not None:
        uv = bm.loops.layers.uv.new("UVMap")
        for f in bm.faces:
            for loop in f.loops:
                loop[uv].uv = uv_fn(f, loop.vert.co, f[part.proj])

    rnd = random.Random(seed)
    cols = []
    for f in bm.faces:
        base = srgb(base_override or PALETTE[PAL_KEYS[f[part.pal]]])
        n = f.normal
        k = shade_min + (1.0 - shade_min) * max(0.0, n.dot(LIGHT)) + rnd.uniform(-jitter, jitter)
        if n.z < -0.6:
            k -= 0.06
        cols.append(to_linear(np.clip(base * k, 0.0, 1.0)))

    me = bpy.data.meshes.new(part.name)
    bm.to_mesh(me)
    bm.free()
    buf = np.ones((len(me.loops), 4), dtype=np.float32)
    for poly in me.polygons:
        buf[poly.loop_start : poly.loop_start + poly.loop_total, :3] = cols[poly.index]
    attr = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    attr.data.foreach_set("color", buf.ravel())

    if tag_override is not None:
        tags = [TAG_IDX[tag_override]] * len(me.vertices)
    else:
        tags = [0] * len(me.vertices)
        me.attributes["tag"].data.foreach_get("value", tags)
    VERT_TAGS[part.name] = tags

    for name in ("pal", "proj", "tag"):
        a = me.attributes.get(name)
        if a is not None:
            me.attributes.remove(a)
    me.materials.append(mat)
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

    rest_inv_cache: dict[str, Matrix] = {}
    root_pb = arm.pose.bones[root_bone]
    root_inv = root_pb.bone.matrix_local.to_3x3().inverted()

    frames = round(seconds * fps)
    prev: dict[str, Quaternion] = {}
    for f in range(frames + 1):
        rots_dict, root_off = sample_fn(f / frames)
        for pb in arm.pose.bones:
            q = bone_quat(pb, rots_dict.get(pb.name, ()), rest_inv_cache)
            if pb.name in prev and prev[pb.name].dot(q) < 0.0:
                q.negate()
            prev[pb.name] = q
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=f)
        root_pb.location = root_inv @ Vector(root_off)
        root_pb.keyframe_insert("location", frame=f)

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
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    h, w = arr.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(arr, 0.0, 1.0)
    im = bpy.data.images.new("preview_tmp", width=w, height=h, alpha=False)
    im.pixels.foreach_set(rgba[::-1].ravel())
    im.filepath_raw = os.path.abspath(path)
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)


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
        bg.inputs[1].default_value = 0.90
    scene.world = world

    sun_data = bpy.data.lights.new("PreviewSun", "SUN")
    sun_data.energy = 1.15
    sun = bpy.data.objects.new("PreviewSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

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

    for ob in (sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.lights.remove(sun_data)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)
