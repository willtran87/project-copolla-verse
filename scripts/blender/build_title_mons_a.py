"""Build and export 6 Gen 1 Title Screen Joe-faced creatures (Batch A) in Blender 5.1.

Creatures:
  1. weedlejoe   (#013 Weedle)     round tan grub head + button nose + horn + curved multi-segment caterpillar & stinger
  2. nidoranjoe  (#032 Nidoran♂)   low sturdy horizontal lavender quadruped with huge teal-lined ears, horn & dorsal spines
  3. scytherjoe  (#123 Scyther)    sleek triangular-crowned mantis with twin crests, wasp waist, spiked thighs, scythes & 4 wings
  4. clefairyjoe (#035 Clefairy)   plump pastel-pink fairy with broad brown-tipped ears, plush curl, back wings & spiral tail
  5. rhydonjoe   (#112 Rhydon)     wide faceted stony kaiju cranium, drill horn, cheek shields, ribbed belly & sweeping tail
  6. abrajoe     (#063 Abra)       compact golden fox cranium, plated shoulder pads, cross-legged lotus pose & ringed tail

Every creature wears Joe's exact 1024px face via `joe_face.py`, faces -Y, is grounded at Z=0,
and exports 4 NLA clips in exact order: Idle, Walk, Attack, Hit.
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402
from blender.build_creatures import _add_curved_blade, bake_and_finish, make_w_dict  # noqa: E402
from blender.build_creatures_ext import add_biped_leg, add_quad_leg  # noqa: E402


def _make_translucent_vc_mat(
    name: str,
    alpha: float = 0.72,
    roughness: float = 0.24,
) -> bpy.types.Material:
    """Create a double-sided translucent pearlescent material for insect wings."""
    mat, nt, bsdf = core.new_principled(name, roughness=roughness, metallic=0.05)
    vc = nt.nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Col"
    vc.location = (-260, 0)
    nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Alpha"].default_value = alpha
    coat_in = bsdf.inputs.get("Coat Weight")
    if coat_in is not None:
        coat_in.default_value = 0.35
    if hasattr(mat, "blend_method"):
        mat.blend_method = "BLEND"
    mat.use_backface_culling = False
    return mat


def _setup_sculpted_creature(
    title: str,
    pal: dict[str, str],
    tags: list[str],
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    seed: int,
    head_pal: str,
    rim_pal: str | None = None,
    face_scale: tuple[float, float] = (0.74, 0.70),
    head_tag: str = "head",
    segs: int = 12,
    rings: int = 8,
    rim_width: float = 0.014,
    protrude: float = 0.008,
    mat_kind: str = "body",
):
    """Initialize scene, materials, and a sculpted low-poly Pokémon head carrying Joe's flush face."""
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    body = core.Part(f"{title}_Body")
    head_part, uv_fn = joe_face.build_sculpted_head_with_face(
        body,
        f"{title}_Face",
        head_c,
        head_r,
        head_pal,
        pal_rim=rim_pal,
        face_scale=face_scale,
        tag=head_tag,
        segs=segs,
        rings=rings,
        rim_width=rim_width,
        protrude=protrude,
        mat_kind=mat_kind,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=seed,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )
    return col, mat_pal, body


def _add_tapered_horn(
    part: core.Part,
    base: tuple[float, float, float],
    mid: tuple[float, float, float],
    tip: tuple[float, float, float],
    r_base: float,
    r_mid: float,
    pal_collar: str,
    pal_horn: str,
    segs: int = 8,
):
    """Build a crisp faceted curved glossy horn with a smooth beveled base collar."""
    vb, vm, vt = Vector(base), Vector(mid), Vector(tip)
    collar_top = vb.lerp(vm, 0.24)
    part.limb(
        [
            (vb, r_base, r_base),
            (collar_top, r_base * 0.84, r_base * 0.84),
            (vm, r_mid, r_mid),
            (vm.lerp(vt, 0.56), r_mid * 0.50, r_mid * 0.50),
            (vt, 0.004, 0.004),
        ],
        lambda k, _i: pal_collar if k == 0 else pal_horn,
        segs=segs,
        cap_start=pal_collar,
        cap_end=pal_horn,
        smooth_path=False,
    )


# ======================================================================================
# 1. WEEDLEJOE (#013 Weedle) — S-arched ochre caterpillar, blush nose, sharp horn & stinger
# ======================================================================================
def build_weedlejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "tan": "#d6a15c",
        "tan_hi": "#ecba76",
        "tan_dk": "#a97336",
        "chitin_band": "#8c5a24",
        "pink_nose": "#f496a2",
        "pink_foot": "#ea7d8c",
        "pink_hi": "#ffb8c2",
        "horn": "#f8f0da",
        "horn_dk": "#d8c9a4",
    }
    tags = ["root", "body", "head", "mid", "tail"]
    head_c = (0.0, -0.27, 0.475)
    head_r = (0.205, 0.195, 0.188)
    col, mat_pal, body = _setup_sculpted_creature(
        "Weedlejoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1401,
        head_pal="tan",
        rim_pal=None,
        face_scale=(0.82, 0.78),
        segs=16,
        rings=10,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Crisp iconic glossy ivory conical forehead horn rooted deeply inside skull above Joe's brow
    body.tag = "head"
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    _add_tapered_horn(
        body,
        (0.0, -0.252, 0.560),
        (0.0, -0.288, 0.735),
        (0.0, -0.325, 0.905),
        0.088,
        0.044,
        "horn_dk",
        "horn",
        segs=10,
    )

    # Iconic cute glossy blush-pink bulbous nose bead tucked cleanly below Joe's chin (zero face clip)
    body.sphere((0.0, -0.435, 0.322), 0.072, 0.068, 0.056, "pink_nose", segs=12, rings=8)
    body.mat_kind = prev_mk

    # Subtle lower cheek / neck collar unifying head into arched thorax
    for side in (1, -1):
        body.sphere((0.145 * side, -0.250, 0.430), 0.065, 0.068, 0.065, "tan", segs=10, rings=6)

    # Lively S-arched plump segmented warm-ochre/tan caterpillar body (continuous 16-seg loft with crisp chitin creases)
    seg_nodes = [
        (-0.245, 0.400, 0.142, 0.135, "body"),
        (-0.185, 0.325, 0.168, 0.154, "body"),
        (-0.100, 0.258, 0.184, 0.166, "body"),
        (0.035, 0.205, 0.186, 0.166, "body"),
        (0.185, 0.205, 0.174, 0.156, "mid"),
        (0.325, 0.245, 0.154, 0.142, "mid"),
        (0.445, 0.328, 0.130, 0.124, "tail"),
        (0.535, 0.432, 0.104, 0.102, "tail"),
        (0.585, 0.538, 0.076, 0.076, "tail"),
    ]
    stations = []  # (pos, rx, rz, tag, role) role: "plump" | "mid" | "crease"
    for k in range(len(seg_nodes)):
        y_c, z_c, rx_c, rz_c, tag_c = seg_nodes[k]
        p_c = Vector((0.0, y_c, z_c))
        stations.append((p_c, rx_c, rz_c, tag_c, "plump"))
        if k < len(seg_nodes) - 1:
            y_n, z_n, rx_n, rz_n, tag_n = seg_nodes[k + 1]
            p_n = Vector((0.0, y_n, z_n))
            if k == 0:
                stations.append((p_c.lerp(p_n, 0.50), 0.5 * (rx_c + rx_n), 0.5 * (rz_c + rz_n), tag_c, "mid"))
            else:
                stations.append((p_c.lerp(p_n, 0.28), rx_c * 0.96 + rx_n * 0.04, rz_c * 0.96 + rz_n * 0.04, tag_c, "mid"))
                stations.append((p_c.lerp(p_n, 0.50), 0.5 * (rx_c + rx_n) * 0.85, 0.5 * (rz_c + rz_n) * 0.85, tag_c, "crease"))
                stations.append((p_c.lerp(p_n, 0.72), rx_c * 0.04 + rx_n * 0.96, rz_c * 0.04 + rz_n * 0.96, tag_n, "mid"))

    n_seg = 16
    rings = []
    ring_meta = []
    m_st = len(stations)
    for idx, (pos, rx, rz, tag, role) in enumerate(stations):
        tan = stations[min(idx + 1, m_st - 1)][0] - stations[max(idx - 1, 0)][0]
        if tan.length < 1e-6:
            tan = Vector((0.0, 1.0, 0.0))
        tan.normalize()
        lat = Vector((1.0, 0.0, 0.0))
        vent = lat.cross(tan).normalized()
        if vent.z > 0.0:
            vent = -vent
        ring = []
        for i in range(n_seg):
            th = 2.0 * math.pi * i / n_seg
            ring.append(pos + vent * (rz * math.cos(th)) + lat * (rx * math.sin(th)))
        rings.append(ring)
        ring_meta.append((tag, role))

    vr = []
    for ring, (tag, _role) in zip(rings, ring_meta):
        body.tag = tag
        vr.append([body.vert(p) for p in ring])
    for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
        _t1, role_k = ring_meta[k]
        _t2, role_n = ring_meta[k + 1]
        is_cr = role_k == "crease" or role_n == "crease"
        for i in range(n_seg):
            j = (i + 1) % n_seg
            d_i = min(i, n_seg - i)
            d_j = min(j, n_seg - j)
            is_top = d_i >= 5 and d_j >= 5
            if is_cr:
                p_name = "chitin_band" if (role_k == "crease" and role_n == "crease") else "tan_dk"
            elif is_top and (role_k == "plump" or role_n == "plump"):
                p_name = "tan_hi"
            else:
                p_name = "tan"
            body.face((a[i], a[j], b[j], b[i]), p_name)
    body.face(vr[0][::-1], "tan_dk")
    body.face(vr[-1], "tan")

    # Matching sharp glossy ivory rear tail stinger rooted deeply inside final upturned tail bead
    body.tag = "tail"
    body.mat_kind = "gloss"
    _add_tapered_horn(
        body,
        (0.0, 0.580, 0.525),
        (0.0, 0.625, 0.685),
        (0.0, 0.618, 0.855),
        0.072,
        0.036,
        "horn_dk",
        "horn",
        segs=10,
    )

    # Cute paired blush-pink bulbous caterpillar feet solidly seated underneath segments 1..5
    for tag, cy, cz, sock_z, foot_z, spread in (
        ("body", -0.100, 0.132, 0.118, 0.056, 0.086),
        ("body", 0.035, 0.080, 0.075, 0.028, 0.090),
        ("mid", 0.185, 0.086, 0.082, 0.034, 0.084),
        ("mid", 0.325, 0.134, 0.128, 0.082, 0.074),
        ("tail", 0.445, 0.228, 0.218, 0.178, 0.062),
    ):
        body.tag = tag
        for side in (1, -1):
            body.mat_kind = None
            body.sphere((spread * 0.86 * side, cy, sock_z), 0.042, 0.044, 0.040, "tan_dk", segs=8, rings=5)
            body.mat_kind = "gloss"
            body.sphere((spread * side, cy, foot_z), 0.040, 0.044, 0.036, "pink_foot", segs=10, rings=6)
    body.mat_kind = None

    core.finalize(body, mat_pal, col, seed=1402, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.14), (0.0, 0.08, 0.28)),
        ("Body", "Root", (0.0, -0.02, 0.21), (0.0, -0.20, 0.33)),
        ("Head", "Body", (0.0, -0.22, 0.36), (0.0, -0.27, 0.58)),
        ("Mid", "Body", (0.0, 0.08, 0.20), (0.0, 0.32, 0.25)),
        ("Tail", "Mid", (0.0, 0.36, 0.27), (0.0, 0.60, 0.60)),
    ]
    arm = core.build_armature_from_spec("Weedlejoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "mid": "Mid", "tail": "Tail"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 8 * s), ((0, 0, 1), 5 * c)],
                "Head": [((1, 0, 0), -10 * s), ((0, 0, 1), 12 * c)],
                "Mid": [((0, 0, 1), 10 * s), ((1, 0, 0), 4 * c)],
                "Tail": [((0, 0, 1), 18 * c), ((1, 0, 0), 10 * s)],
            },
            (0, 0, 0.020 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 0, 1), 8 * s), ((1, 0, 0), 8 * c)],
                "Head": [((0, 0, 1), -10 * s), ((1, 0, 0), -8 * c)],
                "Mid": [((0, 0, 1), -12 * s), ((1, 0, 0), 6 * c)],
                "Tail": [((0, 0, 1), 14 * c), ((1, 0, 0), 10 * s)],
            },
            (0, -0.04 * abs(s), 0.032 * abs(s)),
        )

    def attack(t):
        if t < 0.32:
            w = math.sin(math.pi * 0.5 * (t / 0.32))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), -16 * w)],
                    "Mid": [((1, 0, 0), 8 * w)],
                    "Tail": [((1, 0, 0), 12 * w)],
                },
                (0, 0.08 * w, 0.03 * w),
            )
        u = (t - 0.32) / 0.68
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 24 * s)],
                "Head": [((1, 0, 0), -16 * blend + 42 * s)],
                "Mid": [((1, 0, 0), 8 * blend - 8 * s)],
                "Tail": [((1, 0, 0), 12 * blend + 10 * s)],
            },
            (0, -0.24 * s + 0.08 * blend, 0.05 * s + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -16 * p), ((0, 0, 1), 12 * sh)],
                "Mid": [((1, 0, 0), -8 * p)],
                "Tail": [((1, 0, 0), 12 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "weedlejoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.38,
        ortho_scale=1.34,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
    )


# ======================================================================================
# 2. NIDORANJOE (#032 Nidoran♂) — TRUE HORIZONTAL QUADRUPED with huge teal-lined ears
# ======================================================================================
def build_nidoranjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "nido": "#7e449c",
        "nido_dk": "#52256b",
        "nido_spot": "#3e1954",
        "nido_hi": "#9c62bd",
        "ear_in": "#2e8b82",
        "ear_dk": "#1c5e58",
        "horn": "#f7f3e4",
        "horn_hi": "#fffdf5",
        "horn_dk": "#d8cfb8",
        "claw": "#f5f0dc",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.280, 0.345)
    head_r = (0.192, 0.184, 0.162)
    col, mat_pal, body = _setup_sculpted_creature(
        "Nidoranjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1501,
        head_pal="nido",
        rim_pal=None,
        face_scale=(0.80, 0.76),
        segs=16,
        rings=10,
        rim_width=0.010,
        protrude=0.008,
        mat_kind="matte",
    )

    def _sculpted_ear(side: int):
        """Tall angular royal-violet Gen-1 ear with crisp turquoise-teal inner hollow deeply seated in skull."""
        ctrl = [
            Vector((0.082 * side, -0.215, 0.375)),
            Vector((0.185 * side, -0.155, 0.495)),
            Vector((0.285 * side, -0.095, 0.625)),
            Vector((0.355 * side, -0.045, 0.755)),
        ]
        pts = core.catmull(ctrl, samples=3)
        m = len(pts)
        widths = [0.064, 0.128, 0.112, 0.016]
        thicks = [0.038, 0.034, 0.026, 0.014]
        ws = core.catmull([Vector((w, 0.0, 0.0)) for w in widths], samples=3)
        ts = core.catmull([Vector((t, 0.0, 0.0)) for t in thicks], samples=3)
        segs = 14
        hint = Vector((0.15 * side, -0.94, 0.28)).normalized()
        rings = []
        prev_v = hint
        for i, c in enumerate(pts):
            tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]).normalized()
            u = tan.cross(prev_v)
            if u.length < 1e-4:
                u = tan.cross(hint)
            u.normalize()
            v = u.cross(tan).normalized()
            prev_v = v
            w = max(1e-4, ws[i].x)
            th = max(1e-4, ts[i].x)
            tr = 0.022 * min(1.0, th / thicks[0])
            ring = []
            for j in range(segs):
                a = 2.0 * math.pi * j / segs
                sa = math.sin(a)
                vv = (th * 0.5 * sa - tr * sa * sa) if sa > 0 else (th * sa)
                ring.append(c + u * (w * math.cos(a)) + v * vv)
            rings.append(ring)
        front = set(range(1, segs // 2 - 1))
        vr = [[body.vert(q) for q in r] for r in rings]
        body.skin(
            vr,
            lambda k, j: "ear_in" if (j in front and 1 <= k <= m - 3) else ("nido_dk" if j >= segs // 2 else "nido"),
            closed=True,
        )
        body.face(vr[0][::-1], "nido_dk")
        tip = body.vert(pts[-1] + (pts[-1] - pts[-2]).normalized() * 0.018)
        for j in range(segs):
            body.face((vr[-1][j], vr[-1][(j + 1) % segs], tip), "nido_hi")
        # Crisp angular Gen-1 outer ear point anchored along back-outer rim (clean inner teal bowl)
        body.cone((0.320 * side, -0.072, 0.575), (0.415 * side, -0.048, 0.620), 0.028, "nido", segs=5, r_tip=0.005)

    # --- Head: clean sculpted cheek tufts, tiny fangs below chin, crisp conical ivory forehead horn, tall angular ears
    body.tag = "head"
    body.mat_kind = "matte"
    # Smooth lower jaw cushion blended cleanly below Joe's chin (zero protruding shelf)
    body.sphere((0.0, -0.312, 0.236), 0.108, 0.092, 0.044, "nido", segs=12, rings=6)
    body.sphere((0.0, -0.245, 0.365), 0.165, 0.158, 0.145, "nido", segs=12, rings=6)
    for side in (1, -1):
        # Cheek puffs & clean swept-back Gen-1 cheek tufts
        body.sphere((0.145 * side, -0.282, 0.312), 0.072, 0.076, 0.068, "nido", segs=10, rings=6)
        _add_curved_blade(
            body,
            Vector((0.132 * side, -0.285, 0.305)),
            Vector((0.205 * side, -0.215, 0.292)),
            Vector((0.252 * side, -0.140, 0.280)),
            0.052,
            0.038,
            0.032,
            "nido_hi",
            "nido_dk",
            up_hint=Vector((0, 0, 1)),
        )
        # Subtle brow ridge framing Joe's eyes below the horn base
        brow_pts = [
            Vector((0.025 * side, -0.402, 0.436)),
            Vector((0.102 * side, -0.382, 0.452)),
            Vector((0.148 * side, -0.328, 0.422)),
            Vector((0.105 * side, -0.352, 0.408)),
            Vector((0.025 * side, -0.382, 0.412)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.050, -0.012)), "nido_hi", "nido_dk", "nido", bevel=0.20)
        # Tall sculpted angular ears deeply seated in skull
        _sculpted_ear(side)

    # Subtle tiny ivory fangs cleanly below Joe's chin
    body.mat_kind = "gloss"
    for side in (1, -1):
        body.cone((0.028 * side, -0.388, 0.214), (0.026 * side, -0.396, 0.184), 0.011, "horn", segs=5, r_tip=0.002)

    # Crisp conical ivory forehead horn cleanly seated above Joe's face (zero clipping)
    body.mat_kind = "matte"
    body.sphere((0.0, -0.312, 0.448), 0.058, 0.052, 0.042, "nido_dk", segs=10, rings=5)
    body.mat_kind = "gloss"
    body.limb(
        [
            ((0.0, -0.245, 0.418), 0.064, 0.064),
            ((0.0, -0.328, 0.458), 0.054, 0.054),
            ((0.0, -0.432, 0.518), 0.034, 0.034),
            ((0.0, -0.525, 0.574), 0.016, 0.016),
            ((0.0, -0.590, 0.614), 0.004, 0.004),
        ],
        lambda k, _i: "horn_dk" if k == 0 else ("horn_hi" if k >= 3 else "horn"),
        segs=10,
        cap_start="horn_dk",
        cap_end="horn_hi",
        up_hint=Vector((0, 0, 1)),
        smooth_path=False,
    )

    # --- Compact feisty royal-violet rodent barrel + muscular shoulders & haunches
    body.tag = "body"
    body.mat_kind = "matte"
    body.limb(
        [
            ((0.0, -0.235, 0.318), 0.158, 0.144),
            ((0.0, -0.125, 0.296), 0.204, 0.178),
            ((0.0, 0.015, 0.282), 0.218, 0.184),
            ((0.0, 0.155, 0.268), 0.214, 0.176),
            ((0.0, 0.275, 0.246), 0.158, 0.136),
            ((0.0, 0.345, 0.228), 0.088, 0.082),
        ],
        "nido",
        segs=16,
        cap_start="nido",
        cap_end="nido_dk",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    for sx, sy, sz, rx, ry, rz in (
        (0.136, -0.12, 0.252, 0.094, 0.102, 0.090),
        (-0.136, -0.12, 0.252, 0.094, 0.102, 0.090),
        (0.144, 0.17, 0.244, 0.112, 0.122, 0.104),
        (-0.144, 0.17, 0.244, 0.112, 0.122, 0.104),
    ):
        body.sphere((sx, sy, sz), rx, ry, rz, "nido", segs=10, rings=6)

    # Sharp row of sculpted purple dorsal spines marching along the back
    central_spines = [
        ((0.0, -0.135, 0.405), (0.0, -0.075, 0.525), (0.0, 0.015, 0.625), 0.074, 0.054),
        ((0.0, -0.020, 0.415), (0.0, 0.065, 0.555), (0.0, 0.175, 0.668), 0.082, 0.060),
        ((0.0, 0.105, 0.402), (0.0, 0.195, 0.525), (0.0, 0.305, 0.620), 0.074, 0.052),
        ((0.0, 0.215, 0.365), (0.0, 0.295, 0.460), (0.0, 0.385, 0.532), 0.060, 0.042),
        ((0.0, 0.295, 0.315), (0.0, 0.360, 0.385), (0.0, 0.425, 0.438), 0.044, 0.030),
    ]
    for b, m, t, wb, wm in central_spines:
        _add_curved_blade(
            body,
            Vector(b),
            Vector(m),
            Vector(t),
            wb,
            wm,
            wb * 0.64,
            "nido_hi",
            "nido_dk",
            up_hint=Vector((1, 0, 0)),
        )
    # Compact flanking shoulder/hip spine accents (solidly seated, zero stick needles)
    for side in (1, -1):
        for b, m, t, wb in (
            ((0.068 * side, -0.055, 0.375), (0.095 * side, 0.010, 0.455), (0.120 * side, 0.085, 0.515), 0.042),
            ((0.070 * side, 0.105, 0.362), (0.098 * side, 0.175, 0.435), (0.122 * side, 0.245, 0.485), 0.038),
        ):
            _add_curved_blade(body, Vector(b), Vector(m), Vector(t), wb, wb * 0.78, wb * 0.56, "nido", "nido_dk", up_hint=Vector((1, 0, 0)))

    # Bold deep-violet angular flank & haunch spots proudly seated on outer surface
    for side in (1, -1):
        spot_main = [
            Vector((0.232 * side, -0.055, 0.320)),
            Vector((0.242 * side, 0.025, 0.358)),
            Vector((0.234 * side, 0.105, 0.295)),
            Vector((0.228 * side, 0.020, 0.242)),
        ]
        body.bevel_plate(spot_main, Vector((-0.066 * side, 0.0, 0.0)), "nido_spot", "nido_dk", "nido_dk", bevel=0.22)
        spot_hind = [
            Vector((0.252 * side, 0.135, 0.295)),
            Vector((0.262 * side, 0.208, 0.315)),
            Vector((0.246 * side, 0.262, 0.252)),
            Vector((0.246 * side, 0.185, 0.222)),
        ]
        body.bevel_plate(spot_hind, Vector((-0.076 * side, 0.0, 0.0)), "nido_spot", "nido_dk", "nido_dk", bevel=0.22)
        spot_upper = [
            Vector((0.188 * side, 0.035, 0.388)),
            Vector((0.184 * side, 0.105, 0.404)),
            Vector((0.196 * side, 0.140, 0.358)),
            Vector((0.202 * side, 0.068, 0.342)),
        ]
        body.bevel_plate(spot_upper, Vector((-0.056 * side, 0.0, -0.024)), "nido_spot", "nido_dk", "nido_dk", bevel=0.22)

    # Stubby pointed tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.32, 0.228), 0.064, 0.064),
            ((0.0, 0.405, 0.248), 0.038, 0.038),
            ((0.0, 0.478, 0.285), 0.010, 0.010),
        ],
        "nido",
        segs=8,
        cap_start="nido_dk",
        cap_end="nido_dk",
    )

    # Nimble 3-clawed paws grounded cleanly at Z=0
    for tag, lx, ly in (
        ("leg_fl", 0.162, -0.135),
        ("leg_fr", -0.162, -0.135),
        ("leg_bl", 0.168, 0.195),
        ("leg_br", -0.168, 0.195),
    ):
        add_quad_leg(body, tag, lx, ly, 0.238, 0.084, 0.062, "nido", "claw")

    core.finalize(body, mat_pal, col, seed=1502, jitter=0.028, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.03, 0.18), (0.0, 0.03, 0.32)),
        ("Body", "Root", (0.0, 0.05, 0.26), (0.0, -0.18, 0.31)),
        ("Head", "Body", (0.0, -0.21, 0.32), (0.0, -0.30, 0.45)),
        ("Tail", "Body", (0.0, 0.32, 0.228), (0.0, 0.478, 0.285)),
        ("LegFL", "Root", (0.162, -0.135, 0.22), (0.162, -0.135, 0.02)),
        ("LegFR", "Root", (-0.162, -0.135, 0.22), (-0.162, -0.135, 0.02)),
        ("LegBL", "Root", (0.168, 0.195, 0.22), (0.168, 0.195, 0.02)),
        ("LegBR", "Root", (-0.168, 0.195, 0.22), (-0.168, 0.195, 0.02)),
    ]
    arm = core.build_armature_from_spec("Nidoranjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "leg_fl": "LegFL",
                "leg_fr": "LegFR",
                "leg_bl": "LegBL",
                "leg_br": "LegBR",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6.5 * s), ((0, 1, 0), 3.5 * c)],
                "Head": [((1, 0, 0), -8.5 * s), ((0, 0, 1), 9.5 * c)],
                "Tail": [((0, 0, 1), 20 * s), ((1, 0, 0), 6 * c)],
                "LegFL": [((1, 0, 0), 8 * s), ((0, 1, 0), 4 * c)],
                "LegFR": [((1, 0, 0), -8 * s), ((0, 1, 0), -4 * c)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5 * s)],
                "Head": [((1, 0, 0), 5 * abs(s))],
                "LegFL": [((1, 0, 0), 24 * s)],
                "LegBR": [((1, 0, 0), 24 * s)],
                "LegFR": [((1, 0, 0), -24 * s)],
                "LegBL": [((1, 0, 0), -24 * s)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), -12 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                    "LegFL": [((1, 0, 0), -22 * w)],
                    "LegFR": [((1, 0, 0), -22 * w)],
                    "LegBL": [((1, 0, 0), 12 * w)],
                    "LegBR": [((1, 0, 0), 12 * w)],
                },
                (0, 0.07 * w, 0.015 * w),
            )
        u = (t - 0.30) / 0.70
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 24 * s)],
                "Head": [((1, 0, 0), -12 * blend + 46 * s)],
                "Tail": [((1, 0, 0), -16 * blend + 28 * s)],
                "LegFL": [((1, 0, 0), -22 * blend + 32 * s)],
                "LegFR": [((1, 0, 0), -22 * blend + 32 * s)],
                "LegBL": [((1, 0, 0), 12 * blend - 42 * s)],
                "LegBR": [((1, 0, 0), 12 * blend - 42 * s)],
            },
            (0, -0.24 * s + 0.07 * blend, 0.04 * s + 0.015 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -14 * p), ((0, 0, 1), 10 * sh)],
                "Tail": [((1, 0, 0), -14 * p)],
                "LegFL": [((1, 0, 0), -12 * p)],
                "LegFR": [((1, 0, 0), -12 * p)],
            },
            (0, 0.11 * p, 0.02 * p),
        )

    bake_and_finish(
        "nidoranjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.40,
        ortho_scale=1.48,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
    )


# ======================================================================================
# 3. SCYTHERJOE (#123 Scyther) — triangular-crowned mantis with wasp waist & scythes
# ======================================================================================
def build_scytherjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "emerald": "#42ad49",
        "emerald_hi": "#68cf68",
        "emerald_dk": "#277531",
        "chitin_plate": "#34943e",
        "chitin_cream": "#f2e8c0",
        "chitin_cream_dk": "#d8cb98",
        "blade": "#fbf7ea",
        "blade_edge": "#e2dac0",
        "wing_cream": "#f4f2da",
        "wing_vein": "#9fd18f",
        "claw": "#f5eed2",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.105, 1.030)
    head_r = (0.160, 0.162, 0.138)
    col, mat_pal, body = _setup_sculpted_creature(
        "Scytherjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1601,
        head_pal="emerald",
        rim_pal=None,
        face_scale=(0.82, 0.78),
        segs=14,
        rings=9,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Fierce angular 3-crest reptilian mantis crown + pointed snout below Joe's chin
    body.tag = "head"
    body.sphere((0.0, -0.118, 0.918), 0.100, 0.102, 0.052, "emerald", segs=10, rings=5)
    mantis_snout = [
        Vector((-0.076, -0.185, 0.935)),
        Vector((0.0, -0.275, 0.918)),
        Vector((0.076, -0.185, 0.935)),
        Vector((0.052, -0.155, 0.876)),
        Vector((0.0, -0.245, 0.874)),
        Vector((-0.052, -0.155, 0.876)),
    ]
    body.bevel_plate(mantis_snout, Vector((0.0, 0.072, 0.018)), "emerald_hi", "emerald_dk", "emerald", bevel=0.22)
    # Broad razor-sharp central mantis blade-crest rooted deeply into skull
    _add_curved_blade(
        body,
        Vector((0.0, -0.115, 1.075)),
        Vector((0.0, -0.025, 1.265)),
        Vector((0.0, 0.125, 1.405)),
        0.096,
        0.072,
        0.044,
        "emerald_hi",
        "emerald_dk",
        up_hint=Vector((0, -1, 0)),
    )
    for side in (1, -1):
        # Swept angular brow/temple helmet fins framing Joe's face cleanly
        brow_plate = [
            Vector((0.020 * side, -0.222, 1.120)),
            Vector((0.158 * side, -0.162, 1.148)),
            Vector((0.212 * side, -0.022, 1.075)),
            Vector((0.148 * side, -0.135, 0.960)),
            Vector((0.092 * side, -0.188, 1.092)),
        ]
        body.bevel_plate(brow_plate, Vector((-0.026 * side, 0.058, -0.012)), "emerald_hi", "emerald_dk", "emerald", bevel=0.22)
        # Flared sculpted side blade-crests rooted deeply inside head
        _add_curved_blade(
            body,
            Vector((0.072 * side, -0.085, 1.065)),
            Vector((0.225 * side, 0.010, 1.240)),
            Vector((0.365 * side, 0.145, 1.365)),
            0.094,
            0.070,
            0.040,
            "emerald_hi",
            "emerald_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Tapered neck + athletic V-tapered green thorax with flush pale-cream chest armor
    body.tag = "body"
    body.rounded_belt_or_collar((0.0, -0.078, 0.888), 0.088, 0.084, 0.042, "chitin_cream", "chitin_cream_dk", segs=12)
    torso_sec = core.Sec(
        [
            (0.46, 0.020, 0.084, 0.076, 0.082),
            (0.56, 0.005, 0.128, 0.106, 0.114),
            (0.69, -0.015, 0.205, 0.162, 0.172),
            (0.81, -0.035, 0.194, 0.152, 0.162),
            (0.88, -0.060, 0.106, 0.094, 0.102),
            (0.93, -0.080, 0.086, 0.078, 0.086),
        ],
        pf=0.92,
        pb=1.0,
    )

    def _scy_torso_pal(k: int, i: int) -> str:
        if k == 0:
            return "chitin_cream_dk"
        # Flush symmetric pale-cream chest sternum armor across front quads (segs=14: front is 0,1,2,11,12,13)
        if k in (1, 2, 3) and i in (0, 1, 12, 13):
            return "chitin_cream" if k in (2, 3) else "chitin_cream_dk"
        if i in (6, 7):
            return "emerald_dk"
        return "emerald"

    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        _scy_torso_pal,
        cap_start="chitin_cream_dk",
        cap_end="emerald",
    )
    # Sculpted flush upper pectoral armor ridges & broad flared green shoulder pauldrons
    # (kept cleanly clear of central cream chest plate so zero green triangles poke through!)
    for side in (1, -1):
        pec_pts = [
            Vector((0.088 * side, -0.156, 0.818)),
            Vector((0.172 * side, -0.118, 0.822)),
            Vector((0.192 * side, -0.058, 0.728)),
            Vector((0.146 * side, -0.118, 0.655)),
            Vector((0.094 * side, -0.148, 0.665)),
        ]
        body.bevel_plate(pec_pts, Vector((0.0, 0.048, 0.010)), "chitin_plate", "emerald_dk", "emerald_hi", bevel=0.24)
        body.sphere((0.200 * side, -0.022, 0.795), 0.094, 0.088, 0.086, "emerald_dk", segs=10, rings=6)
        body.sphere((0.194 * side, -0.012, 0.812), 0.084, 0.080, 0.076, "chitin_plate", segs=10, rings=6)
        pauldron_pts = [
            Vector((0.128 * side, -0.105, 0.875)),
            Vector((0.295 * side, -0.045, 0.858)),
            Vector((0.305 * side, 0.085, 0.768)),
            Vector((0.150 * side, 0.085, 0.780)),
        ]
        body.bevel_plate(pauldron_pts, Vector((0.0, 0.0, -0.050)), "emerald_dk", "chitin_plate", "emerald_hi", bevel=0.24)
    # Clean flush pale-cream chest sternum armor plate proud of green thorax (zero green poke-through)
    chest_plate = [
        Vector((-0.072, -0.188, 0.822)),
        Vector((0.072, -0.188, 0.822)),
        Vector((0.098, -0.184, 0.695)),
        Vector((0.066, -0.146, 0.548)),
        Vector((0.0, -0.156, 0.515)),
        Vector((-0.066, -0.146, 0.548)),
        Vector((-0.098, -0.184, 0.695)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.056, 0.0)), "chitin_cream", "chitin_cream_dk", "chitin_cream_dk", bevel=0.22)

    # Segmented ovoid mantis abdomen with banded pale-cream ventral rings (parented to Body!)
    body.tag = "tail"
    ab_sec = core.Sec(
        [
            (0.24, 0.39, 0.078, 0.076, 0.082),
            (0.29, 0.28, 0.162, 0.150, 0.162),
            (0.35, 0.18, 0.182, 0.172, 0.182),
            (0.41, 0.09, 0.146, 0.136, 0.146),
            (0.47, 0.02, 0.084, 0.078, 0.084),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [ab_sec.ring(z, 14) for z in ab_sec.z],
        lambda k, i: ("chitin_cream_dk" if i in (0, 1, 12, 13) else "emerald_hi") if k in (1, 3) else ("chitin_cream" if (k == 2 and i in (0, 13)) else "emerald"),
        cap_start="emerald_dk",
        cap_end="chitin_cream_dk",
    )
    body.tail(
        [
            ((0.0, 0.36, 0.255), 0.092, 0.092),
            ((0.0, 0.47, 0.295), 0.058, 0.058),
            ((0.0, 0.56, 0.355), 0.014, 0.014),
        ],
        "chitin_plate",
        segs=8,
        cap_start="emerald",
        cap_end="emerald_hi",
        smooth_path=True,
    )

    # Sculpted green wing-root shoulder fairings + delicate arched wing spars & branching veins
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        root_fairing = [
            Vector((0.055 * side, 0.085, 0.815)),
            Vector((0.165 * side, 0.152, 0.832)),
            Vector((0.182 * side, 0.170, 0.708)),
            Vector((0.128 * side, 0.142, 0.618)),
            Vector((0.048 * side, 0.098, 0.648)),
        ]
        body.bevel_plate(root_fairing, Vector((-0.028 * side, -0.048, 0.0)), "chitin_plate", "emerald_dk", "emerald_hi", bevel=0.26)
        body.sphere((0.116 * side, 0.125, 0.752), 0.060, 0.054, 0.076, "emerald_dk", segs=9, rings=5)
        # Upper forewing leading spar + 2 branching structural veins
        body.limb(
            [
                ((0.10 * side, 0.125, 0.790), 0.020),
                ((0.32 * side, 0.235, 0.995), 0.014),
                ((0.54 * side, 0.335, 1.175), 0.010),
                ((0.76 * side, 0.415, 1.305), 0.004),
            ],
            "chitin_plate",
            segs=6,
            cap_start="emerald_dk",
            cap_end="wing_vein",
            smooth_path=True,
        )
        body.limb(
            [
                ((0.14 * side, 0.145, 0.745), 0.011),
                ((0.40 * side, 0.275, 0.895), 0.007),
                ((0.67 * side, 0.385, 1.005), 0.003),
            ],
            "wing_vein",
            segs=5,
            cap_start="chitin_plate",
            cap_end="wing_vein",
            smooth_path=True,
        )
        body.limb(
            [
                ((0.28 * side, 0.215, 0.840), 0.008),
                ((0.54 * side, 0.340, 0.875), 0.004),
            ],
            "wing_vein",
            segs=5,
            cap_start="wing_vein",
            cap_end="wing_vein",
        )
        # Lower hindwing leading spar + branching vein
        body.limb(
            [
                ((0.095 * side, 0.140, 0.678), 0.016),
                ((0.32 * side, 0.255, 0.752), 0.011),
                ((0.60 * side, 0.380, 0.655), 0.004),
            ],
            "chitin_plate",
            segs=5,
            cap_start="emerald_dk",
            cap_end="wing_vein",
            smooth_path=True,
        )
        body.limb(
            [
                ((0.12 * side, 0.150, 0.648), 0.010),
                ((0.34 * side, 0.265, 0.580), 0.006),
                ((0.50 * side, 0.335, 0.525), 0.003),
            ],
            "wing_vein",
            segs=5,
            cap_start="chitin_plate",
            cap_end="wing_vein",
            smooth_path=True,
        )

    # Muscular green shoulders/elbows + DRAMATIC outward-sweeping curved ivory forearm scythe-blades (zero clipping!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.205 * side, -0.020, 0.790), 0.066, 0.066),
                ((0.355 * side, 0.035, 0.665), 0.058, 0.058),
                ((0.415 * side, -0.175, 0.745), 0.068, 0.068),
            ],
            "emerald_hi",
            segs=8,
            cap_start="chitin_plate",
            cap_end="chitin_plate",
        )
        body.sphere((0.295 * side, 0.010, 0.725), 0.066, 0.064, 0.064, "emerald", segs=8, rings=4)
        body.sphere((0.385 * side, -0.070, 0.705), 0.070, 0.074, 0.068, "chitin_plate", segs=8, rings=4)
        body.sphere((0.415 * side, -0.175, 0.745), 0.068, 0.072, 0.068, "chitin_plate", segs=8, rings=5)
        # Sleek sweeping razor scythe-blade held cleanly outward/forward with flared blade angle
        blade_spine = [
            (Vector((0.415 * side, -0.175, 0.755)), 0.024, 0.078),
            (Vector((0.475 * side, -0.355, 0.905)), 0.026, 0.124),
            (Vector((0.445 * side, -0.565, 0.835)), 0.022, 0.128),
            (Vector((0.385 * side, -0.735, 0.635)), 0.016, 0.094),
            (Vector((0.325 * side, -0.845, 0.425)), 0.009, 0.048),
        ]
        blade_rings = []
        for pos, w, h in blade_spine:
            blade_rings.append(
                [
                    pos + Vector((0.0, 0.0, h)),
                    pos + Vector((w * side, 0.0, h * 0.34)),
                    pos + Vector((w * 0.42 * side, 0.0, -h * 0.36)),
                    pos + Vector((0.0, 0.0, -h)),
                    pos + Vector((-w * 0.42 * side, 0.0, -h * 0.36)),
                    pos + Vector((-w * side, 0.0, h * 0.34)),
                ]
            )
        bvr = body.loft(
            blade_rings,
            lambda _k, i: "emerald_hi" if i in (0, 5) else ("blade_edge" if i in (2, 3, 4) else "blade"),
            closed=True,
            cap_start="chitin_plate",
        )
        body.fan(bvr[-1], Vector((0.285 * side, -0.920, 0.255)), "blade")
        # Serrated green dorsal spines along upper scythe ridge
        for sb, st in (
            ((0.465 * side, -0.305, 0.965), (0.480 * side, -0.260, 1.065)),
            ((0.455 * side, -0.465, 0.955), (0.465 * side, -0.425, 1.045)),
        ):
            body.cone(sb, st, 0.024, "emerald_hi", segs=5)

    # Agile wide-stance 3-spiked thighs -> slender cream knees -> digitigrade shins & 3-taloned raptor feet at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.155 * side, -0.01, 0.415), 0.092, 0.092, 0.088, "emerald", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.195 * side, -0.01, 0.395), 0.112, 0.116, 0.112, "emerald", segs=10, rings=6)
        body.cone((0.168 * side, -0.04, 0.465), (0.190 * side, -0.09, 0.585), 0.042, "emerald_hi", segs=5)
        body.cone((0.212 * side, -0.01, 0.465), (0.252 * side, -0.01, 0.595), 0.044, "emerald_hi", segs=5)
        body.cone((0.242 * side, 0.03, 0.445), (0.292 * side, 0.06, 0.545), 0.036, "emerald_hi", segs=5)
        body.limb(
            [
                ((0.202 * side, -0.02, 0.340), 0.044, 0.046),
                ((0.215 * side, 0.025, 0.240), 0.038, 0.040),
            ],
            "chitin_cream_dk",
            segs=8,
            cap_start="emerald_dk",
            cap_end="emerald",
        )
        add_biped_leg(body, side, tag, 0.205, 0.255, 0.15, 0.078, 0.074, 0.064, "emerald", "emerald_dk", "claw", (0.132, 0.185, 0.056), 3)

    core.finalize(body, mat_pal, col, seed=1602, jitter=0.026, shade_min=0.72)

    # Two pairs of sculpted translucent-cream veined swept mantis wings anchored cleanly into upper back
    wings_part = core.Part("Scytherjoe_Wings")
    mat_wings = _make_translucent_vc_mat("Mat_Scytherjoe_Wings", alpha=0.76, roughness=0.20)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        wings_part.tag = tag
        upper_pts = [
            Vector((0.082 * side, 0.105, 0.790)),
            Vector((0.42 * side, 0.270, 1.125)),
            Vector((0.77 * side, 0.420, 1.315)),
            Vector((0.68 * side, 0.395, 0.960)),
            Vector((0.52 * side, 0.340, 0.825)),
            Vector((0.120 * side, 0.135, 0.690)),
        ]
        wings_part.bevel_plate(upper_pts, Vector((0.0, 0.014, -0.008)), "wing_cream", "wing_vein", "wing_vein", bevel=0.18)

        lower_pts = [
            Vector((0.078 * side, 0.122, 0.680)),
            Vector((0.405 * side, 0.295, 0.780)),
            Vector((0.610 * side, 0.385, 0.655)),
            Vector((0.495 * side, 0.330, 0.525)),
            Vector((0.265 * side, 0.215, 0.490)),
        ]
        wings_part.bevel_plate(lower_pts, Vector((0.0, 0.012, -0.008)), "wing_cream", "wing_vein", "wing_vein", bevel=0.18)

    core.finalize(wings_part, mat_wings, col, seed=1603, jitter=0.016, shade_min=0.82)

    bones = [
        ("Root", None, (0.0, 0.0, 0.34), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, -0.04, 0.88)),
        ("Head", "Body", (0.0, -0.06, 0.90), (0.0, -0.10, 1.24)),
        ("Tail", "Body", (0.0, 0.08, 0.45), (0.0, 0.56, 0.52)),
        ("Wing.L", "Body", (0.08, 0.12, 0.75), (0.50, 0.35, 0.99)),
        ("Wing.R", "Body", (-0.08, 0.12, 0.75), (-0.50, 0.35, 0.99)),
        ("Arm.L", "Body", (0.20, -0.02, 0.79), (0.36, -0.16, 0.73)),
        ("Arm.R", "Body", (-0.20, -0.02, 0.79), (-0.36, -0.16, 0.73)),
        ("Leg.L", "Root", (0.165, -0.01, 0.415), (0.215, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.165, -0.01, 0.415), (-0.215, -0.02, 0.02)),
    ]
    arm = core.build_armature_from_spec("Scytherjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        w = math.sin(6 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 5 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 7 * c)],
                "Arm.L": [((1, 0, 0), 10 * s), ((0, 1, 0), 10 * c)],
                "Arm.R": [((1, 0, 0), -10 * s), ((0, 1, 0), -10 * c)],
                "Wing.L": [((0, 0, 1), 18 * w)],
                "Wing.R": [((0, 0, 1), -18 * w)],
                "Tail": [((1, 0, 0), 10 * c)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        w = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 10), ((0, 1, 0), 5 * s)],
                "Head": [((1, 0, 0), -6)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Wing.L": [((0, 0, 1), 14 * w)],
                "Wing.R": [((0, 0, 1), -14 * w)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Arm.L": [((0, 1, 0), -42 * w), ((0, 0, 1), 24 * w), ((1, 0, 0), -22 * w)],
                    "Arm.R": [((0, 1, 0), 42 * w), ((0, 0, 1), -24 * w), ((1, 0, 0), -22 * w)],
                    "Wing.L": [((0, 0, 1), 20 * w)],
                    "Wing.R": [((0, 0, 1), -20 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                },
                (0, 0.05 * w, 0.03 * w),
            )
        u = (t - 0.34) / 0.66
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 26 * s)],
                "Head": [((1, 0, 0), -10 * s)],
                "Arm.L": [((0, 1, 0), -42 * blend + 24 * s), ((0, 0, 1), 24 * blend - 52 * s), ((1, 0, 0), -22 * blend + 42 * s)],
                "Arm.R": [((0, 1, 0), 42 * blend - 24 * s), ((0, 0, 1), -24 * blend + 52 * s), ((1, 0, 0), -22 * blend + 42 * s)],
                "Wing.L": [((0, 0, 1), 20 * blend - 18 * s)],
                "Wing.R": [((0, 0, 1), -20 * blend + 18 * s)],
                "Tail": [((1, 0, 0), -16 * blend + 24 * s)],
            },
            (0, -0.26 * s + 0.05 * blend, 0.05 * s + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Arm.L": [((0, 1, 0), -28 * p)],
                "Arm.R": [((0, 1, 0), 28 * p)],
                "Wing.L": [((0, 0, 1), 24 * p)],
                "Wing.R": [((0, 0, 1), -24 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "scytherjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.72,
        ortho_scale=1.78,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.46,
    )


# ======================================================================================
# 4. CLEFAIRYJOE (#035 Clefairy) — plump star-puff fairy with broad brown-tipped ears
# ======================================================================================
def build_clefairyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "pink": "#f7b2c8",
        "pink_hi": "#ffd0e0",
        "pink_dk": "#d9849f",
        "ear_brn": "#5a392c",
        "ear_dark": "#2d1d17",
        "ear_blk": "#17110f",
        "nail": "#fff6fa",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    blob_c = (0.0, 0.0, 0.395)
    blob_r = (0.355, 0.295, 0.310)
    head_c = (0.0, blob_c[1] - blob_r[1], 0.400)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Clefairyjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Clefairyjoe_Face")

    body = core.Part("Clefairyjoe_Body")
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Clefairyjoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.78, 0.76),
        bone_tag="body",
        rim_part=None,
        rim_pal=None,
        rim_width=0.008,
        protrude=0.009,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=1701,
        uv_fn=uv_fn,
        jitter=0.012,
        shade_min=0.86,
        base_override="#ffffff",
    )

    # Plump rosy-pink moon-fairy body in crisp flat-shaded low-poly facets (14 segs x 8 rings)
    body.tag = "body"
    body.sphere(blob_c, blob_r[0], blob_r[1], blob_r[2], "pink", segs=14, rings=8)
    # Soft pear-belly swell low on the torso (stays behind/below Joe's flush face plate)
    body.sphere((0.0, 0.028, 0.255), 0.315, 0.268, 0.205, "pink", segs=14, rings=7)

    # Deeply rooted pointed pink ears with crisp dark-brown tips angled smoothly outward
    for side in (1, -1):
        e_base = Vector((0.125 * side, 0.002, 0.565))
        e_low = Vector((0.205 * side, 0.010, 0.675))
        e_mid = Vector((0.278 * side, 0.018, 0.775))
        e_hi = Vector((0.335 * side, 0.026, 0.855))
        e_tip = Vector((0.380 * side, 0.032, 0.910))
        eu, ev = core.ortho_frame(e_tip - e_base, Vector((0.0, -1.0, 0.0)))
        e_rings = [
            core.axis_ring(e_base, eu, ev, 0.158, 0.096, 8),
            core.axis_ring(e_low, eu, ev, 0.126, 0.076, 8),
            core.axis_ring(e_mid, eu, ev, 0.088, 0.056, 8),
            core.axis_ring(e_hi, eu, ev, 0.048, 0.034, 8),
        ]

        def _ear_pal(k, i, eb=e_base, ring0=e_rings[0]):
            if k >= 3:
                return "ear_dark"
            if k == 2:
                return "ear_brn"
            return "pink_dk" if (ring0[i] - eb).y < -0.002 else "pink"

        e_vr = body.loft(e_rings, _ear_pal, closed=True, cap_start="pink")
        body.fan(e_vr[-1], e_tip, "ear_dark", closed=True, flip=False)

    # Cute swirled pink forelock curl deeply rooted on crown above Joe's brow
    body.tag = "body"
    curl_pts = []
    n_c = 10
    for k in range(n_c):
        a = math.radians(220.0 - 420.0 * k / (n_c - 1))
        rr = 0.086 - 0.056 * k / (n_c - 1)
        curl_pts.append(
            (
                (rr * math.cos(a) - 0.006, -0.128 - 0.004 * k, 0.758 + rr * math.sin(a)),
                0.046 - 0.020 * k / (n_c - 1),
                0.046 - 0.020 * k / (n_c - 1),
            )
        )
    body.limb(
        [((0.0, -0.072, 0.620), 0.070, 0.070), ((-0.046, -0.115, 0.692), 0.058, 0.058)] + curl_pts,
        "pink_hi",
        segs=8,
        cap_start="pink_hi",
        cap_end="pink_hi",
        smooth_path=True,
    )

    # Dainty rounded scalloped pink fairy wings tucked cleanly behind the shoulders (NOT spiky side flaps!)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        w_root = Vector((0.125 * side, 0.215, 0.465))
        body.sphere(w_root, 0.076, 0.048, 0.095, "pink_dk", segs=8, rings=5)
        for lx, ly, lz, w_mid, w_tip in (
            (0.245 * side, 0.305, 0.585, 0.076, 0.048),
            (0.295 * side, 0.325, 0.475, 0.084, 0.052),
            (0.235 * side, 0.295, 0.375, 0.070, 0.042),
        ):
            p_mid = Vector((lx * 0.76, ly - 0.020, lz * 0.98 + 0.01))
            p_hi = Vector((lx, ly, lz))
            p_tip = Vector((lx * 1.07, ly + 0.016, lz + (lz - 0.47) * 0.12))
            wu, wv = core.ortho_frame(p_tip - w_root, Vector((0.0, -1.0, 0.0)))
            w_rings = [
                core.axis_ring(w_root, wu, wv, 0.048, 0.026, 6),
                core.axis_ring(p_mid, wu, wv, w_mid, 0.024, 6),
                core.axis_ring(p_hi, wu, wv, w_tip, 0.020, 6),
            ]
            w_vr = body.loft(
                w_rings,
                lambda k, _i: "pink_dk" if k >= 2 else ("pink_dk" if k == 0 else "pink_hi"),
                closed=True,
                cap_start="pink_dk",
            )
            body.fan(w_vr[-1], p_tip, "pink_dk", closed=True, flip=False)

    # Big curled puffy snail-shell fairy tail rooted deeply at rear (strictly symmetric in X)
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.19, 0.24), 0.094, 0.092),
            ((0.0, 0.33, 0.25), 0.088, 0.086),
            ((0.0, 0.46, 0.32), 0.078, 0.076),
            ((0.0, 0.49, 0.43), 0.068, 0.066),
            ((0.0, 0.41, 0.49), 0.056, 0.054),
            ((0.0, 0.35, 0.43), 0.044, 0.044),
        ],
        "pink",
        segs=8,
        cap_start="pink",
        cap_end="pink_hi",
        smooth_path=True,
    )

    # Plump welcoming arms deeply rooted in shoulder sockets, with soft 3-fingered hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.21 * side, -0.01, 0.43), 0.102, 0.096),
                ((0.33 * side, -0.05, 0.46), 0.084, 0.080),
                ((0.41 * side, -0.09, 0.50), 0.070, 0.068),
                ((0.445 * side, -0.115, 0.545), 0.062, 0.060),
            ],
            "pink",
            segs=8,
            cap_start="pink",
            cap_end="pink_hi",
            smooth_path=True,
        )
        body.sphere((0.452 * side, -0.122, 0.554), 0.068, 0.064, 0.066, "pink_hi", segs=8, rings=5)
        for fx, fz in ((-0.022, 0.046), (0.014, 0.052), (0.042, 0.024)):
            body.sphere(((0.452 + fx) * side, -0.128, 0.554 + fz), 0.020, 0.018, 0.020, "nail", segs=5, rings=3)

    # Plump seated legs and padded 2-toed feet planted at Z >= 0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.135 * side, -0.01, 0.185), 0.110, 0.104, 0.096, "pink", segs=8, rings=5)
        body.limb(
            [
                ((0.135 * side, -0.01, 0.195), 0.102, 0.098),
                ((0.140 * side, -0.02, 0.105), 0.092, 0.090),
                ((0.142 * side, -0.03, 0.042), 0.090, 0.094),
            ],
            "pink",
            segs=8,
            cap_start="pink",
            cap_end="pink_dk",
        )
        body.sphere((0.142 * side, -0.050, 0.040), 0.092, 0.110, 0.040, "pink_dk", segs=8, rings=5)
        for tx in (-0.028, 0.028):
            body.sphere((0.142 * side + tx * side, -0.130, 0.032), 0.024, 0.022, 0.020, "nail", segs=5, rings=3)

    core.finalize(body, mat_pal, col, seed=1702, jitter=0.016, shade_min=0.78)

    bones = [
        ("Root", None, (0.0, 0.0, 0.15), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, 0.66)),
        ("Head", "Body", (0.0, -0.05, 0.68), (0.0, -0.08, 0.90)),
        ("Tail", "Body", (0.0, 0.22, 0.25), (0.0, 0.39, 0.42)),
        ("Wing.L", "Body", (0.12, 0.20, 0.50), (0.42, 0.30, 0.70)),
        ("Wing.R", "Body", (-0.12, 0.20, 0.50), (-0.42, 0.30, 0.70)),
        ("Arm.L", "Body", (0.24, -0.01, 0.46), (0.46, -0.12, 0.56)),
        ("Arm.R", "Body", (-0.24, -0.01, 0.46), (-0.46, -0.12, 0.56)),
        ("Leg.L", "Root", (0.135, 0.0, 0.19), (0.14, -0.04, 0.03)),
        ("Leg.R", "Root", (-0.135, 0.0, 0.19), (-0.14, -0.04, 0.03)),
    ]
    arm = core.build_armature_from_spec("Clefairyjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        w = math.sin(6 * math.pi * t)
        return (
            {
                "Body": [((0, 0, 1), 8 * c), ((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), 8 * s), ((0, 0, 1), 8 * c)],
                "Arm.L": [((0, 1, 0), 22 * s), ((0, 0, 1), 10 * c)],
                "Arm.R": [((0, 1, 0), -22 * s), ((0, 0, 1), -10 * c)],
                "Wing.L": [((0, 0, 1), 22 * w)],
                "Wing.R": [((0, 0, 1), -22 * w)],
                "Tail": [((0, 0, 1), 20 * s), ((1, 0, 0), 6 * c)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 8 * s), ((1, 0, 0), 5)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Arm.L": [((0, 0, 1), 18 * s)],
                "Arm.R": [((0, 0, 1), 18 * s)],
                "Wing.L": [((0, 0, 1), 14 * abs(s))],
                "Wing.R": [((0, 0, 1), -14 * abs(s))],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def attack(t):
        if t < 0.35:
            w = math.sin(math.pi * 0.5 * (t / 0.35))
            wag = math.sin(8 * math.pi * (t / 0.35))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w), ((0, 1, 0), 10 * wag * w)],
                    "Head": [((0, 0, 1), -14 * wag * w), ((1, 0, 0), -10 * w)],
                    "Arm.L": [((0, 1, 0), -54 * w), ((0, 0, 1), 20 * w + 16 * wag * w)],
                    "Arm.R": [((0, 1, 0), 54 * w), ((0, 0, 1), -20 * w + 16 * wag * w)],
                    "Wing.L": [((0, 0, 1), 28 * w)],
                    "Wing.R": [((0, 0, 1), -28 * w)],
                    "Tail": [((1, 0, 0), -18 * w)],
                    "Leg.L": [((1, 0, 0), -20 * w)],
                    "Leg.R": [((1, 0, 0), -20 * w)],
                },
                (0, 0.05 * w, 0.06 * w),
            )
        u = (t - 0.35) / 0.65
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        flut = math.sin(8 * math.pi * u)
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 24 * s)],
                "Head": [((1, 0, 0), -10 * blend - 14 * s)],
                "Arm.L": [((0, 1, 0), -54 * blend), ((0, 0, 1), 20 * blend - 50 * s), ((1, 0, 0), 42 * s)],
                "Arm.R": [((0, 1, 0), 54 * blend), ((0, 0, 1), -20 * blend + 50 * s), ((1, 0, 0), 42 * s)],
                "Wing.L": [((0, 0, 1), 28 * blend - 26 * s + 12 * flut * s)],
                "Wing.R": [((0, 0, 1), -28 * blend + 26 * s - 12 * flut * s)],
                "Tail": [((1, 0, 0), -18 * blend + 26 * s)],
                "Leg.L": [((1, 0, 0), -20 * blend + 26 * s)],
                "Leg.R": [((1, 0, 0), -20 * blend + 26 * s)],
            },
            (0, -0.20 * s + 0.05 * blend, 0.11 * s + 0.06 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        sh = math.sin(3 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 12 * sh)],
                "Arm.L": [((0, 1, 0), -28 * p)],
                "Arm.R": [((0, 1, 0), 28 * p)],
                "Wing.L": [((0, 0, 1), 26 * p)],
                "Wing.R": [((0, 0, 1), -26 * p)],
                "Tail": [((1, 0, 0), -18 * p)],
            },
            (0, 0.12 * p, 0.03 * p),
        )

    bake_and_finish(
        "clefairyjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.45,
        ortho_scale=1.38,
        face_target=head_c,
    )


# ======================================================================================
# 5. RHYDONJOE (#112 Rhydon) — wide stony kaiju cranium, drill horn & ribbed armor torso
# ======================================================================================
def build_rhydonjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "slate": "#7c8594",
        "slate_hi": "#98a2b3",
        "slate_dk": "#535b68",
        "belly": "#ddd4be",
        "belly_dk": "#b8ae96",
        "horn_ivory": "#f5f0de",
        "horn_ivory_dk": "#d4ccb2",
        "claw": "#f5f0de",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.155, 1.055)
    head_r = (0.228, 0.226, 0.190)
    col, mat_pal, body = _setup_sculpted_creature(
        "Rhydonjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1801,
        head_pal="slate",
        rim_pal=None,
        face_scale=(0.90, 0.86),
        segs=14,
        rings=9,
        rim_width=0.009,
        protrude=0.008,
        mat_kind="body",
    )

    # Bolder horned kaiju drill-horn, faceted brow/snout bridge & jagged cheek/ear frill armor framing Joe's face
    body.tag = "head"
    snout_brow = [
        Vector((-0.15, -0.31, 1.155)),
        Vector((0.0, -0.385, 1.175)),
        Vector((0.15, -0.31, 1.155)),
        Vector((0.16, -0.17, 1.255)),
        Vector((0.0, -0.19, 1.280)),
        Vector((-0.16, -0.17, 1.255)),
    ]
    body.bevel_plate(snout_brow, Vector((0.0, 0.095, -0.045)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Stronger spiraled ivory drill horn with crisp helical ridge rings, cleanly clear of Joe's face
    drill_base = Vector((0.0, -0.275, 1.185))
    drill_tip = Vector((0.0, -0.675, 1.465))
    drill_dir = drill_tip - drill_base
    u_ax, v_ax = core.ortho_frame(drill_dir, Vector((0, 0, 1)))
    drill_segs = 10
    drill_rings = []
    n_st = 11
    for k in range(n_st):
        t = k / (n_st - 1)
        pos = drill_base.lerp(drill_tip, t)
        r_base = 0.120 * (1.0 - 0.90 * t)
        ring_step = 1.0 + 0.16 * math.sin(t * 5.5 * math.pi) * (1.0 - 0.20 * t)
        ring = []
        for i in range(drill_segs):
            ang = 2.0 * math.pi * i / drill_segs + t * 2.4
            flute = 1.0 + 0.24 * math.sin(2.0 * ang - t * 4.5 * math.pi) * (1.0 - 0.30 * t)
            rr = max(0.005, r_base * flute * ring_step)
            ring.append(pos + (u_ax * math.cos(ang) + v_ax * math.sin(ang)) * rr)
        drill_rings.append(ring)

    d_vr = body.loft(
        drill_rings,
        lambda k, _i: "horn_ivory_dk" if k % 2 == 0 else "horn_ivory",
        closed=True,
        cap_start="horn_ivory_dk",
    )
    body.fan(d_vr[-1], drill_tip + drill_dir.normalized() * 0.032, "horn_ivory")

    # Swept-back triangular rhino ear-horns, jagged wing-like neck frills & chunky horned snout below Joe's chin
    body.cone((0.0, -0.06, 1.240), (0.0, 0.09, 1.445), 0.072, "slate_hi", segs=5)
    body.sphere((0.0, -0.145, 0.892), 0.195, 0.160, 0.068, "slate", segs=12, rings=6)
    jaw_snout = [
        Vector((-0.145, -0.255, 0.916)),
        Vector((0.000, -0.398, 0.902)),
        Vector((0.145, -0.255, 0.916)),
        Vector((0.130, -0.215, 0.840)),
        Vector((0.000, -0.358, 0.835)),
        Vector((-0.130, -0.215, 0.840)),
    ]
    body.bevel_plate(jaw_snout, Vector((0.0, 0.125, 0.024)), "slate_hi", "slate_dk", "slate", bevel=0.22)
    for side in (1, -1):
        # Lower kaiju snout corner fangs strictly below Joe's chin, embedded in the angled jaw plate
        body.cone((0.092 * side, -0.292, 0.882), (0.100 * side, -0.312, 0.924), 0.020, "claw", segs=4)
    for side in (1, -1):
        # Swept-back triangular rhino ear-horns rooted deeply in head
        ear_horn = [
            Vector((0.088 * side, -0.07, 1.135)),
            Vector((0.185 * side, -0.01, 1.115)),
            Vector((0.270 * side, 0.13, 1.435)),
            Vector((0.145 * side, 0.06, 1.265)),
        ]
        body.bevel_plate(ear_horn, Vector((-0.025 * side, 0.055, -0.015)), "slate_hi", "slate_dk", "slate", bevel=0.22)
        # Jagged ear/neck frill crest behind the ear-horns matching #112 ref
        ear_frill = [
            Vector((0.170 * side, 0.03, 1.145)),
            Vector((0.295 * side, 0.11, 1.235)),
            Vector((0.275 * side, 0.12, 1.125)),
            Vector((0.330 * side, 0.15, 1.075)),
            Vector((0.265 * side, 0.12, 0.995)),
            Vector((0.165 * side, 0.04, 0.965)),
        ]
        body.bevel_plate(ear_frill, Vector((-0.022 * side, 0.045, 0.0)), "slate_hi", "slate_dk", "slate", bevel=0.22)
        # Broad jagged cheek armor plates framing Joe's face cleanly
        cheek_shield = [
            Vector((0.148 * side, -0.215, 1.075)),
            Vector((0.265 * side, -0.04, 1.125)),
            Vector((0.245 * side, 0.00, 1.035)),
            Vector((0.275 * side, 0.02, 0.985)),
            Vector((0.220 * side, 0.02, 0.925)),
            Vector((0.130 * side, -0.155, 0.925)),
        ]
        body.bevel_plate(cheek_shield, Vector((-0.034 * side, 0.045, 0.0)), "slate_hi", "slate_dk", "slate", bevel=0.22)

    # Broader pear-shaped plated slate-grey torso with strictly symmetric cream segmented belly plates
    body.tag = "body"
    body.sphere((0.0, -0.08, 0.925), 0.228, 0.192, 0.118, "slate", segs=12, rings=6)
    torso_sec = core.Sec(
        [
            (0.27, 0.04, 0.362, 0.295, 0.312),
            (0.36, 0.02, 0.388, 0.322, 0.332),
            (0.46, 0.01, 0.392, 0.328, 0.336),
            (0.56, 0.00, 0.376, 0.314, 0.322),
            (0.65, -0.01, 0.352, 0.290, 0.304),
            (0.74, -0.02, 0.324, 0.264, 0.280),
            (0.83, -0.04, 0.284, 0.224, 0.248),
            (0.92, -0.07, 0.214, 0.172, 0.196),
        ],
        pf=0.84,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 14) for z in torso_sec.z],
        lambda k, i: (
            "belly" if (1 <= k <= 4 and i in (0, 13))
            else ("slate_dk" if i in (6, 7) else "slate")
        ),
        cap_start="slate_dk",
        cap_end="slate",
    )

    # Strictly symmetric cream segmented chest/belly armor plates contoured to the broader pear torso
    belly_rings = []
    belly_z_rows = [
        (0.285, 0.214, -0.290),
        (0.335, 0.248, -0.322),
        (0.388, 0.268, -0.338),
        (0.442, 0.278, -0.346),
        (0.500, 0.276, -0.344),
        (0.558, 0.266, -0.332),
        (0.616, 0.248, -0.312),
        (0.674, 0.226, -0.290),
        (0.730, 0.198, -0.266),
    ]
    n_belly = 11
    for row_idx, (bz, brx, bry_f) in enumerate(belly_z_rows):
        row = []
        # Subtle armor plate relief per segment
        ridge = 0.008 if row_idx % 2 == 1 else 0.0
        for j in range(n_belly):
            u = -1.0 + 2.0 * j / (n_belly - 1)
            ang = math.pi * 0.44 * u
            px = brx * math.sin(ang)
            py = (bry_f - ridge) * (math.cos(ang) ** 0.88)
            row.append(Vector((px, py, bz)))
        row.append(Vector((brx * 0.58, bry_f * 0.30 + 0.08, bz)))
        row.append(Vector((-brx * 0.58, bry_f * 0.30 + 0.08, bz)))
        belly_rings.append(row)
    body.loft(
        belly_rings,
        lambda k, i: "belly_dk" if (i >= n_belly - 1 or k in (0, 2, 4, 6)) else "belly",
        closed=True,
        cap_start="belly_dk",
        cap_end="belly_dk",
    )

    # Heavy slate-grey V-chevron chest carapace plate overlapping the top of the curved cream belly
    chest_collar = [
        Vector((-0.29, -0.13, 0.905)),
        Vector((0.0, -0.23, 0.905)),
        Vector((0.29, -0.13, 0.905)),
        Vector((0.31, -0.18, 0.745)),
        Vector((0.15, -0.29, 0.710)),
        Vector((0.0, -0.33, 0.640)),
        Vector((-0.15, -0.29, 0.710)),
        Vector((-0.31, -0.18, 0.745)),
    ]
    body.bevel_plate(chest_collar, Vector((0.0, 0.105, 0.026)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Larger plated shoulder, upper-back & hip kaiju rock armor plates
    for side in (1, -1):
        body.sphere((0.305 * side, -0.02, 0.81), 0.138, 0.134, 0.124, "slate", segs=10, rings=6)
        sh_pts = [
            Vector((0.17 * side, -0.13, 0.94)),
            Vector((0.47 * side, -0.05, 0.88)),
            Vector((0.45 * side, 0.17, 0.77)),
            Vector((0.18 * side, 0.13, 0.82)),
        ]
        body.bevel_plate(sh_pts, Vector((0.0, 0.0, -0.082)), "slate_hi", "slate_dk", "slate", bevel=0.24)
        sh_lower = [
            Vector((0.24 * side, -0.12, 0.81)),
            Vector((0.50 * side, -0.02, 0.74)),
            Vector((0.45 * side, 0.15, 0.65)),
            Vector((0.22 * side, 0.08, 0.71)),
        ]
        body.bevel_plate(sh_lower, Vector((0.0, 0.0, -0.064)), "slate", "slate_dk", "slate_hi", bevel=0.24)
        back_flank = [
            Vector((0.11 * side, 0.14, 0.84)),
            Vector((0.32 * side, 0.18, 0.78)),
            Vector((0.30 * side, 0.24, 0.56)),
            Vector((0.10 * side, 0.22, 0.58)),
        ]
        body.bevel_plate(back_flank, Vector((-0.02 * side, -0.08, 0.0)), "slate_hi", "slate_dk", "slate", bevel=0.24)
        hip_plate = [
            Vector((0.20 * side, -0.10, 0.52)),
            Vector((0.38 * side, -0.04, 0.46)),
            Vector((0.37 * side, 0.15, 0.36)),
            Vector((0.20 * side, 0.12, 0.39)),
        ]
        body.bevel_plate(hip_plate, Vector((0.0, 0.0, -0.098)), "slate_hi", "slate_dk", "slate", bevel=0.24)

    # Bolder serrated chiseled dorsal back ridge blades running down the spine
    dorsal_plates = [
        ((0.0, 0.05, 0.96), (0.0, 0.21, 1.13), (0.0, 0.34, 1.24), 0.094, "slate_hi", "slate_dk"),
        ((0.0, 0.17, 0.84), (0.0, 0.35, 0.99), (0.0, 0.50, 1.09), 0.104, "slate_dk", "slate_hi"),
        ((0.0, 0.24, 0.70), (0.0, 0.43, 0.82), (0.0, 0.58, 0.90), 0.102, "slate_hi", "slate_dk"),
        ((0.0, 0.27, 0.54), (0.0, 0.45, 0.64), (0.0, 0.59, 0.70), 0.092, "slate_dk", "slate_hi"),
        ((0.0, 0.27, 0.40), (0.0, 0.43, 0.48), (0.0, 0.56, 0.53), 0.080, "slate_hi", "slate_dk"),
    ]
    for b, m, t, w, p1, p2 in dorsal_plates:
        _add_curved_blade(body, Vector(b), Vector(m), Vector(t), w, w * 0.92, w * 0.50, p1, p2, up_hint=Vector((1, 0, 0)))

    # Hefty ridged rhino tail sweeping boldly back, outward, and upward
    body.tag = "tail1"
    body.tail(
        [
            ((0.0, 0.19, 0.38), 0.222, 0.214),
            ((0.06, 0.46, 0.34), 0.186, 0.178),
            ((0.16, 0.69, 0.36), 0.148, 0.144),
        ],
        "slate",
        segs=10,
        cap_start="slate_dk",
        cap_end="slate",
    )
    body.rounded_belt_or_collar((0.03, 0.34, 0.36), 0.205, 0.056, 0.200, "slate_dk", "slate", segs=10)
    body.rounded_belt_or_collar((0.10, 0.56, 0.35), 0.174, 0.052, 0.170, "slate_dk", "slate", segs=10)
    _add_curved_blade(body, Vector((0.06, 0.44, 0.46)), Vector((0.10, 0.55, 0.60)), Vector((0.14, 0.66, 0.70)), 0.086, 0.072, 0.044, "slate_hi", "slate_dk", up_hint=Vector((1, 0, 0)))

    body.tag = "tail2"
    body.rounded_belt_or_collar((0.16, 0.69, 0.36), 0.150, 0.050, 0.146, "slate_dk", "slate", segs=10)
    body.tail(
        [
            ((0.16, 0.67, 0.355), 0.146, 0.142),
            ((0.26, 0.89, 0.44), 0.104, 0.100),
            ((0.35, 1.07, 0.57), 0.036, 0.036),
        ],
        "slate",
        segs=10,
        cap_start="slate_dk",
        cap_end="slate_hi",
    )
    body.rounded_belt_or_collar((0.22, 0.81, 0.41), 0.124, 0.046, 0.120, "slate_dk", "slate", segs=10)
    _add_curved_blade(body, Vector((0.21, 0.78, 0.48)), Vector((0.26, 0.87, 0.61)), Vector((0.31, 0.96, 0.72)), 0.066, 0.052, 0.034, "slate_hi", "slate_dk", up_hint=Vector((1, 0, 0)))
    body.cone((0.30, 0.94, 0.52), (0.37, 1.08, 0.66), 0.052, "slate_hi", segs=5)

    # Muscular clawed kaiju arms bent forward in dynamic combat guard
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.30 * side, -0.02, 0.80), 0.102, 0.102),
                ((0.41 * side, -0.09, 0.67), 0.088, 0.088),
                ((0.38 * side, -0.25, 0.63), 0.076, 0.076),
            ],
            "slate_hi",
            segs=8,
            cap_start="slate",
            cap_end="slate_dk",
        )
        body.sculpted_claw_hand(
            (0.38 * side, -0.25, 0.63),
            (-0.18 * side, -1.0, -0.15),
            (0.0, 0.20, 1.0),
            (side, -0.18 * side, 0.0),
            0.076,
            "slate_dk",
            "claw",
            fingers=3,
        )

    # Bulky kaiju thigh haunches & thick stomping clawed legs at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.24 * side, 0.00, 0.36), 0.158, 0.175, 0.155, "slate", segs=9, rings=5)
        add_biped_leg(body, side, tag, 0.21, 0.35, 0.18, 0.152, 0.132, 0.114, "slate", "slate_dk", "claw", (0.182, 0.244, 0.082), 3)

    core.finalize(body, mat_pal, col, seed=1802, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.06, 0.94)),
        ("Head", "Body", (0.0, -0.09, 0.96), (0.0, -0.14, 1.24)),
        ("Tail1", "Root", (0.0, 0.22, 0.37), (0.12, 0.65, 0.34)),
        ("Tail2", "Tail1", (0.12, 0.65, 0.34), (0.26, 0.98, 0.52)),
        ("Arm.L", "Body", (0.30, -0.02, 0.80), (0.38, -0.25, 0.63)),
        ("Arm.R", "Body", (-0.30, -0.02, 0.80), (-0.38, -0.25, 0.63)),
        ("Leg.L", "Root", (0.205, 0.0, 0.34), (0.215, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.205, 0.0, 0.34), (-0.215, -0.04, 0.02)),
    ]
    arm = core.build_armature_from_spec("Rhydonjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail1": "Tail1",
                "tail2": "Tail2",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 4.5 * s)],
                "Head": [((1, 0, 0), -6 * s), ((0, 0, 1), 6 * c)],
                "Arm.L": [((0, 1, 0), 14 * s)],
                "Arm.R": [((0, 1, 0), -14 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), 18 * c)],
            },
            (0, 0, 0.016 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6 * s), ((1, 0, 0), 6)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.026 * abs(s)),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((0, 1, 0), -34 * w)],
                    "Arm.R": [((0, 1, 0), 34 * w)],
                    "Tail1": [((0, 0, 1), -14 * w)],
                },
                (0, 0.06 * w, 0.02 * w),
            )
        u = (t - 0.34) / 0.66
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 32 * s)],
                "Head": [((1, 0, 0), 10 * blend + 30 * s)],
                "Arm.L": [((0, 1, 0), -34 * blend), ((1, 0, 0), 54 * s)],
                "Arm.R": [((0, 1, 0), 34 * blend), ((1, 0, 0), 54 * s)],
                "Tail1": [((0, 0, 1), -14 * blend + 30 * s)],
                "Tail2": [((0, 0, 1), 36 * s)],
            },
            (0, -0.28 * s + 0.06 * blend, 0.06 * s + 0.02 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "rhydonjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.74,
        ortho_scale=1.82,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.50,
    )


# ======================================================================================
# 6. ABRAJOE (#063 Abra) — compact golden fox cranium, plated shoulders & lotus tail pose
# ======================================================================================
def build_abrajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#f4ce3b",
        "gold_hi": "#ffe36e",
        "gold_dk": "#c79a1c",
        "armor": "#7a4d2a",
        "armor_hi": "#9b663d",
        "armor_dk": "#4f2e15",
        "ear_tan": "#c9a86a",
        "nail": "#f8f4e2",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.085, 0.785)
    head_r = (0.166, 0.166, 0.142)
    col, mat_pal, body = _setup_sculpted_creature(
        "Abrajoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1901,
        head_pal="gold",
        rim_pal=None,
        face_scale=(0.82, 0.78),
        segs=14,
        rings=9,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Sleek tapered fox muzzle cleanly below Joe's chin, narrow swept cheek tufts & pointed fox ears
    body.tag = "head"
    body.sphere((0.0, -0.125, 0.678), 0.094, 0.092, 0.040, "gold", segs=12, rings=5)
    fox_snout = [
        Vector((-0.094, -0.145, 0.692)),
        Vector((-0.046, -0.225, 0.678)),
        Vector((0.000, -0.270, 0.662)),
        Vector((0.046, -0.225, 0.678)),
        Vector((0.094, -0.145, 0.692)),
        Vector((0.070, -0.135, 0.640)),
        Vector((0.000, -0.242, 0.636)),
        Vector((-0.070, -0.135, 0.640)),
    ]
    body.bevel_plate(fox_snout, Vector((0.0, 0.082, 0.018)), "gold_hi", "gold_dk", "gold", bevel=0.22)
    # Subtle fox brow ridge above Joe's forehead
    brow_pts = [
        Vector((-0.095, -0.225, 0.862)),
        Vector((0.000, -0.242, 0.878)),
        Vector((0.095, -0.225, 0.862)),
        Vector((0.076, -0.165, 0.905)),
        Vector((0.000, -0.175, 0.918)),
        Vector((-0.076, -0.165, 0.905)),
    ]
    body.bevel_plate(brow_pts, Vector((0.0, 0.060, -0.012)), "gold_hi", "gold_dk", "gold", bevel=0.22)

    for side in (1, -1):
        # Sleek swept fox-cheek fur tufts hugging cranium (no wide flat kite)
        cheek_tuft = [
            Vector((0.125 * side, -0.145, 0.798)),
            Vector((0.205 * side, -0.025, 0.778)),
            Vector((0.185 * side, -0.035, 0.708)),
            Vector((0.112 * side, -0.145, 0.698)),
        ]
        body.bevel_plate(cheek_tuft, Vector((-0.028 * side, 0.065, 0.0)), "gold_hi", "gold_dk", "gold", bevel=0.22)
        # Pointed golden fox ears deeply seated inside upper cranium
        body.sphere((0.102 * side, -0.030, 0.840), 0.064, 0.062, 0.056, "gold", segs=8, rings=5)
        body.cone((0.096 * side, -0.028, 0.822), (0.275 * side, 0.048, 1.155), (0.088, 0.080), "gold", segs=6)
        body.cone((0.104 * side, -0.060, 0.842), (0.245 * side, 0.018, 1.095), (0.048, 0.040), "ear_tan", segs=5)

    # Sleek slender golden torso with strictly symmetric chocolate-brown chest/shoulder armor plates
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.32, 0.02, 0.110, 0.102, 0.110),
            (0.41, 0.01, 0.124, 0.112, 0.120),
            (0.51, -0.005, 0.142, 0.124, 0.132),
            (0.61, -0.025, 0.148, 0.126, 0.134),
            (0.695, -0.048, 0.098, 0.090, 0.098),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda k, _i: "armor_dk" if k >= 3 else ("armor" if k == 2 else "gold"),
        cap_start="gold_dk",
        cap_end="armor_dk",
    )
    # Clean chocolate-brown chest collar & form-fitting chest breastplate (clean golden belly like Gen-1 Abra)
    body.rounded_belt_or_collar((0.0, -0.028, 0.635), 0.126, 0.114, 0.044, "armor_dk", "armor", segs=12)
    chest_plate = [
        Vector((-0.128, -0.102, 0.632)),
        Vector((0.000, -0.150, 0.638)),
        Vector((0.128, -0.102, 0.632)),
        Vector((0.134, -0.122, 0.515)),
        Vector((0.000, -0.154, 0.488)),
        Vector((-0.134, -0.122, 0.515)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.058, 0.014)), "armor", "armor_dk", "armor_hi", bevel=0.26)

    # Form-fitting curved chocolate-brown shoulder pauldrons wrapping over upper arms
    for side in (1, -1):
        body.sphere((0.136 * side, -0.02, 0.602), 0.058, 0.058, 0.054, "armor_dk", segs=8, rings=5)
        body.sphere((0.165 * side, -0.02, 0.598), 0.072, 0.070, 0.064, "armor", segs=10, rings=6)
        sh_plate = [
            Vector((0.088 * side, -0.082, 0.652)),
            Vector((0.232 * side, -0.032, 0.620)),
            Vector((0.222 * side, 0.088, 0.542)),
            Vector((0.098 * side, 0.062, 0.568)),
        ]
        body.bevel_plate(sh_plate, Vector((0.0, 0.0, -0.042)), "armor_hi", "armor_dk", "armor", bevel=0.26)

    # Sweeping thick dark-brown-ringed golden fox tail curving gracefully behind & upward (closed=True!)
    body.tag = "tail"
    tail_raw = [
        ((0.00, 0.10, 0.34), 0.082, 0.082),
        ((0.13, 0.27, 0.33), 0.102, 0.102),
        ((0.28, 0.43, 0.41), 0.114, 0.114),
        ((0.38, 0.48, 0.57), 0.112, 0.112),
        ((0.39, 0.42, 0.76), 0.098, 0.098),
        ((0.35, 0.34, 0.93), 0.078, 0.078),
        ((0.29, 0.26, 1.05), 0.052, 0.052),
        ((0.22, 0.20, 1.13), 0.018, 0.018),
    ]
    rings = []
    m = len(tail_raw)
    for i, (pos_t, rx, ry) in enumerate(tail_raw):
        pos = Vector(pos_t)
        if i == 0:
            tan = Vector(tail_raw[1][0]) - pos
        elif i == m - 1:
            tan = pos - Vector(tail_raw[m - 2][0])
        else:
            tan = Vector(tail_raw[i + 1][0]) - Vector(tail_raw[i - 1][0])
        u, v = core.ortho_frame(tan, Vector((1, 0, 0)))
        rings.append(core.axis_ring(pos, u, v, rx, ry, 10))
    body.loft(
        rings,
        lambda k, _i: "armor_dk" if k in (2, 4) else ("armor" if k == 3 else ("gold_hi" if k >= 6 else "gold")),
        closed=True,
        cap_start="gold_dk",
        cap_end="gold_hi",
    )

    # Expressive slender golden arms & 3-fingered hands poised gracefully in psychic meditation
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.155 * side, -0.02, 0.575), 0.044, 0.044),
                ((0.225 * side, -0.07, 0.465), 0.036, 0.036),
                ((0.135 * side, -0.20, 0.435), 0.032, 0.032),
            ],
            "gold_hi",
            segs=8,
            cap_start="armor",
            cap_end="gold",
        )
        body.sculpted_claw_hand(
            (0.135 * side, -0.20, 0.435),
            (-0.35 * side, -0.90, -0.05),
            (0.0, 0.15, 1.0),
            (side, -0.30 * side, 0.0),
            0.036,
            "gold_hi",
            "nail",
            fingers=3,
        )

    # Meditative floating cross-legged pose (~0.065m above ground) with sleek 3-toed fox feet
    for side, tag, shin_z in ((1, "leg_l", 0.215), (-1, "leg_r", 0.165)):
        body.tag = "body"
        body.sphere((0.100 * side, 0.00, 0.320), 0.070, 0.070, 0.066, "gold_dk", segs=8, rings=5)
        body.tag = tag
        body.limb(
            [
                ((0.105 * side, 0.00, 0.315), 0.066, 0.066),
                ((0.220 * side, -0.065, 0.255), 0.056, 0.056),
                ((0.085 * side, -0.185, shin_z), 0.046, 0.046),
                ((-0.065 * side, -0.170, shin_z - 0.010), 0.040, 0.040),
            ],
            "gold",
            segs=8,
            cap_start="gold_dk",
            cap_end="gold_dk",
            smooth_path=True,
        )
        body.sphere((0.220 * side, -0.065, 0.255), 0.058, 0.058, 0.054, "gold_hi", segs=8, rings=5)
        body.sculpted_claw_hand(
            (-0.065 * side, -0.170, shin_z - 0.010),
            (-0.75 * side, -0.65, -0.06),
            (0.0, 0.0, 1.0),
            (0.65 * side, -0.75, 0.0),
            0.048,
            "gold_hi",
            "nail",
            fingers=3,
        )

    core.finalize(body, mat_pal, col, seed=1902, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.26), (0.0, 0.0, 0.38)),
        ("Body", "Root", (0.0, 0.0, 0.38), (0.0, -0.04, 0.66)),
        ("Head", "Body", (0.0, -0.05, 0.67), (0.0, -0.085, 0.94)),
        ("Tail", "Body", (0.0, 0.11, 0.34), (0.20, 0.44, 0.78)),
        ("Arm.L", "Body", (0.155, -0.02, 0.575), (0.135, -0.20, 0.435)),
        ("Arm.R", "Body", (-0.155, -0.02, 0.575), (-0.135, -0.20, 0.435)),
        ("Leg.L", "Root", (0.100, 0.00, 0.320), (0.19, -0.11, 0.22)),
        ("Leg.R", "Root", (-0.100, 0.00, 0.320), (-0.19, -0.11, 0.17)),
    ]
    arm = core.build_armature_from_spec("Abrajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "tail": "Tail",
                "arm_l": "Arm.L",
                "arm_r": "Arm.R",
                "leg_l": "Leg.L",
                "leg_r": "Leg.R",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 7 * s), ((0, 0, 1), 5 * c)],
                "Head": [((1, 0, 0), -8 * s), ((0, 0, 1), 11 * c)],
                "Arm.L": [((0, 1, 0), 16 * s), ((1, 0, 0), 9 * c)],
                "Arm.R": [((0, 1, 0), -16 * s), ((1, 0, 0), 9 * c)],
                "Leg.L": [((1, 0, 0), 9 * s)],
                "Leg.R": [((1, 0, 0), -9 * s)],
                "Tail": [((0, 0, 1), 20 * s), ((1, 0, 0), 8 * c)],
            },
            (0, 0, 0.042 * s + 0.042),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 14), ((0, 1, 0), 6 * s)],
                "Head": [((1, 0, 0), -10)],
                "Leg.L": [((1, 0, 0), 10 * s), ((0, 1, 0), 5 * c)],
                "Leg.R": [((1, 0, 0), -10 * s), ((0, 1, 0), -5 * c)],
                "Arm.L": [((1, 0, 0), 8 * c)],
                "Arm.R": [((1, 0, 0), -8 * c)],
                "Tail": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.045 + 0.025 * c),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Head": [((1, 0, 0), -8 * w)],
                    "Arm.L": [((0, 1, 0), -38 * w), ((1, 0, 0), -18 * w)],
                    "Arm.R": [((0, 1, 0), 38 * w), ((1, 0, 0), -18 * w)],
                    "Tail": [((0, 0, 1), -16 * w)],
                },
                (0, 0.04 * w, 0.04 * w),
            )
        u = (t - 0.34) / 0.66
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -12 * blend + 20 * s)],
                "Head": [((1, 0, 0), -8 * blend + 10 * s)],
                "Arm.L": [((0, 1, 0), -38 * blend), ((1, 0, 0), -18 * blend + 46 * s)],
                "Arm.R": [((0, 1, 0), 38 * blend), ((1, 0, 0), -18 * blend + 46 * s)],
                "Tail": [((0, 0, 1), -16 * blend + 28 * s)],
            },
            (0, -0.18 * s + 0.04 * blend, 0.06 * s + 0.04 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Arm.L": [((0, 1, 0), -26 * p)],
                "Arm.R": [((0, 1, 0), 26 * p)],
            },
            (0, 0.12 * p, 0.03 * p),
        )

    bake_and_finish(
        "abrajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.58,
        ortho_scale=1.48,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
    )


BUILDERS = {
    "weedlejoe": build_weedlejoe,
    "nidoranjoe": build_nidoranjoe,
    "scytherjoe": build_scytherjoe,
    "clefairyjoe": build_clefairyjoe,
    "rhydonjoe": build_rhydonjoe,
    "abrajoe": build_abrajoe,
}


def main():
    selected = []
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    for i, arg in enumerate(args):
        if arg == "--only" and i + 1 < len(args):
            selected.extend(tok for tok in args[i + 1].split(",") if tok in BUILDERS)
        elif arg.startswith("--only="):
            selected.extend(tok for tok in arg.split("=", 1)[1].split(",") if tok in BUILDERS)
        elif arg in BUILDERS:
            selected.append(arg)
    targets = selected or list(BUILDERS.keys())
    for cid in targets:
        BUILDERS[cid]()
    print(f"Built {len(targets)} Title Screen Batch A creatures successfully.")


if __name__ == "__main__":
    main()
