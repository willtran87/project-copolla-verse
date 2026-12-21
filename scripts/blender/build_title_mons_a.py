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
# 1. WEEDLEJOE (#013 Weedle) — Plump warm-ochre horizontal caterpillar, rosy snout nub, ivory horn & stinger
# ======================================================================================
def build_weedlejoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "tan": "#d89c4c",
        "tan_hi": "#efb666",
        "tan_dk": "#a86e2c",
        "chitin_band": "#8a5722",
        "pink_nose": "#f27c96",
        "pink_foot": "#ea6a86",
        "pink_hi": "#ffa7bc",
        "horn": "#f8f1e2",
        "horn_dk": "#dad0b6",
    }
    tags = ["root", "body", "head", "mid", "tail"]
    head_c = (0.0, -0.285, 0.515)
    head_r = (0.236, 0.224, 0.218)
    col, mat_pal, body = _setup_sculpted_creature(
        "Weedlejoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1401,
        head_pal="tan",
        rim_pal=None,
        face_scale=(0.76, 0.72),
        segs=18,
        rings=11,
        rim_width=0.008,
        protrude=0.008,
        mat_kind="body",
    )

    # Crisp iconic glossy ivory conical forehead horn deeply rooted inside skull above Joe's brow
    body.tag = "head"
    prev_mk = body.mat_kind
    body.mat_kind = "gloss"
    _add_tapered_horn(
        body,
        (0.0, -0.275, 0.600),
        (0.0, -0.338, 0.760),
        (0.0, -0.398, 0.905),
        0.098,
        0.048,
        "horn_dk",
        "horn",
        segs=14,
    )

    # Cute rosy-pink bulbous nose/snout nub deeply rooted into the chin below Joe's face (zero side-view gap!)
    # Smooth plump rounded snout ellipsoid spanning y in [-0.362, -0.506], z in [0.298, 0.402]
    body.sphere((0.0, -0.434, 0.350), 0.086, 0.072, 0.052, "pink_nose", segs=14, rings=8)
    body.mat_kind = prev_mk

    # Plump lower-head chin & smooth neck-to-thorax collar uniting head smoothly into larva body
    body.tag = "head"
    body.sphere((0.0, -0.315, 0.365), 0.140, 0.124, 0.088, "tan", segs=12, rings=7)
    body.tag = "body"
    body.sphere((0.0, -0.255, 0.415), 0.184, 0.168, 0.152, "tan", segs=14, rings=7)

    # Plump horizontally-curving warm-ochre caterpillar bead segments + upturned tail
    bead_nodes = [
        (Vector((0.0, -0.225, 0.390)), 0.178, 0.164, "body"),
        (Vector((0.0, -0.130, 0.268)), 0.192, 0.176, "body"),
        (Vector((0.0, 0.000, 0.196)), 0.196, 0.178, "body"),
        (Vector((0.0, 0.140, 0.178)), 0.190, 0.172, "mid"),
        (Vector((0.0, 0.280, 0.192)), 0.176, 0.160, "mid"),
        (Vector((0.0, 0.410, 0.236)), 0.154, 0.142, "tail"),
        (Vector((0.0, 0.525, 0.305)), 0.128, 0.122, "tail"),
        (Vector((0.0, 0.618, 0.392)), 0.098, 0.094, "tail"),
    ]
    stations = []
    n_beads = len(bead_nodes)
    for k in range(n_beads):
        p_c, rx_c, rz_c, tag_c = bead_nodes[k]
        if k == 0:
            stations.append((p_c, rx_c * 0.96, rz_c * 0.96, tag_c, "plump"))
        if k < n_beads - 1:
            p_n, rx_n, rz_n, tag_n = bead_nodes[k + 1]
            # Smooth rounded bead swell across 7 stations per segment, tucking gently into crease
            for frac, swell, role in (
                (0.14, 1.04, "plump"),
                (0.28, 1.00, "plump"),
                (0.41, 0.93, "mid"),
                (0.50, 0.87, "crease"),
                (0.59, 0.93, "mid"),
                (0.72, 1.00, "plump"),
                (0.86, 1.04, "plump"),
            ):
                rx_i = (rx_c * (1.0 - frac) + rx_n * frac) * swell
                rz_i = (rz_c * (1.0 - frac) + rz_n * frac) * swell
                tag_i = tag_c if frac <= 0.50 else tag_n
                stations.append((p_c.lerp(p_n, frac), rx_i, rz_i, tag_i, role))
        else:
            stations.append((p_c, rx_c, rz_c, tag_c, "plump"))
            stations.append((p_c + Vector((0.0, 0.032, 0.042)), rx_c * 0.72, rz_c * 0.72, tag_c, "mid"))

    n_seg = 18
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
            is_top = d_i >= 6 and d_j >= 6
            is_bot = d_i <= 2 and d_j <= 2
            if is_cr:
                p_name = "tan_dk"
            elif is_top and (role_k == "plump" or role_n == "plump"):
                p_name = "tan_hi"
            elif is_bot:
                p_name = "tan_dk"
            else:
                p_name = "tan"
            body.face((a[i], a[j], b[j], b[i]), p_name)
    body.face(vr[0][::-1], "tan_dk")
    body.face(vr[-1], "tan")

    # Sharp conical glossy ivory rear tail stinger rooted deeply inside final upturned tail bead
    body.tag = "tail"
    body.mat_kind = "gloss"
    stinger_pts = [
        Vector((0.0, 0.618, 0.392)),
        Vector((0.0, 0.686, 0.502)),
        Vector((0.0, 0.728, 0.614)),
        Vector((0.0, 0.736, 0.728)),
    ]
    stinger_rads = [0.078, 0.056, 0.030, 0.004]
    st_rings = []
    for i, (p, sr) in enumerate(zip(stinger_pts, stinger_rads)):
        tan = stinger_pts[min(i + 1, 3)] - stinger_pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, Vector((1.0, 0.0, 0.0)))
        st_rings.append(core.axis_ring(p, u, v, sr, sr, 12))
    body.loft(st_rings, lambda k, _i: "horn_dk" if k == 0 else "horn", closed=True, cap_start="horn_dk", cap_end="horn")

    # 6 pairs (12 total) vibrant rose-pink rounded nodular feet seated cleanly on lower flanks (front 4 pairs grounded at Z=0!)
    proleg_specs = (
        ("body", -0.130, 0.115, 0.038, 0.136, 0.044),
        ("body", 0.000, 0.078, 0.038, 0.148, 0.044),
        ("mid", 0.140, 0.072, 0.038, 0.146, 0.044),
        ("mid", 0.280, 0.088, 0.038, 0.136, 0.042),
        ("tail", 0.410, 0.132, 0.100, 0.120, 0.038),
        ("tail", 0.525, 0.214, 0.184, 0.102, 0.034),
    )
    for tag, cy, sock_z, foot_z, spread, r_f in proleg_specs:
        body.tag = tag
        for side in (1, -1):
            body.mat_kind = None
            body.sphere((spread * 0.72 * side, cy, sock_z), r_f * 0.96, r_f * 0.98, r_f * 0.92, "tan_dk", segs=8, rings=5)
            body.mat_kind = "gloss"
            body.sphere((spread * side, cy, foot_z), r_f, r_f * 1.04, r_f * 0.86, "pink_foot", segs=10, rings=6)
    body.mat_kind = None

    core.finalize(body, mat_pal, col, seed=1402, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.08, 0.14), (0.0, 0.08, 0.28)),
        ("Body", "Root", (0.0, -0.02, 0.20), (0.0, -0.20, 0.34)),
        ("Head", "Body", (0.0, -0.23, 0.36), (0.0, -0.285, 0.62)),
        ("Mid", "Body", (0.0, 0.08, 0.18), (0.0, 0.34, 0.21)),
        ("Tail", "Mid", (0.0, 0.38, 0.22), (0.0, 0.68, 0.55)),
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
        """Crisp angular serrated royal-violet rhino-rabbit ear with recessed dark-teal hollow deeply seated in skull."""
        # Deeply seated ear stem socket inside skull (ensures base_out == 0.000m)
        body.limb(
            [
                ((0.082 * side, -0.235, 0.365), 0.054, 0.048),
                ((0.148 * side, -0.195, 0.445), 0.048, 0.042),
            ],
            "nido",
            segs=8,
            cap_start="nido_dk",
            cap_end="nido",
        )
        # 8-vertex cupped angular ear loft (nidokingjoe craft: broad angular frame + deep dark-teal concave trough)
        axis_pts = [
            Vector((0.095 * side, -0.228, 0.380)),
            Vector((0.175 * side, -0.175, 0.472)),
            Vector((0.258 * side, -0.118, 0.578)),
            Vector((0.320 * side, -0.065, 0.668)),
            Vector((0.362 * side, -0.020, 0.740)),
        ]
        widths = [0.060, 0.116, 0.128, 0.088, 0.020]
        thicks = [0.034, 0.036, 0.032, 0.024, 0.014]
        fwd_dir = Vector((-0.16 * side, -0.95, 0.26)).normalized()
        ear_rings = []
        outer_rim = []
        for k, (cp, hw, thk) in enumerate(zip(axis_pts, widths, thicks)):
            tan = axis_pts[min(k + 1, 4)] - axis_pts[max(k - 1, 0)]
            u_lat = tan.cross(fwd_dir).normalized()
            if u_lat.x * side < 0:
                u_lat = -u_lat
            hw_in = hw * 0.56
            trough = thk * 0.72
            outer_pt = cp + u_lat * hw + fwd_dir * (thk * 0.15)
            outer_rim.append((outer_pt, u_lat))
            ear_rings.append(
                [
                    cp - u_lat * hw + fwd_dir * (thk * 0.15),
                    cp - u_lat * hw_in + fwd_dir * (thk * 0.42),
                    cp - fwd_dir * trough,
                    cp + u_lat * hw_in + fwd_dir * (thk * 0.42),
                    outer_pt,
                    cp + u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                    cp - fwd_dir * (thk * 1.18),
                    cp - u_lat * (hw * 0.56) - fwd_dir * (thk * 0.90),
                ]
            )
        body.loft(
            ear_rings,
            lambda _k, idx: "ear_dk" if idx in (1, 2) else ("nido_hi" if idx in (0, 3) else "nido"),
            closed=True,
            cap_start="nido_dk",
            cap_end="nido",
        )
        # Bold upward-swept serrated royal-violet ear spikes rooted strictly on OUTER rim (nidokingjoe style)
        for r_idx, sp_len, sp_rad, sp_up in ((1, 0.082, 0.032, 0.082), (2, 0.090, 0.030, 0.098)):
            p_rim, u_l = outer_rim[r_idx]
            body.cone(
                p_rim - u_l * 0.018,
                p_rim + u_l * sp_len + Vector((0.0, 0.015, sp_up)),
                (sp_rad, sp_rad * 0.75),
                "nido",
                segs=5,
                r_tip=0.005,
            )
        body.cone((0.112 * side, -0.222, 0.408), (0.168 * side, -0.205, 0.482), 0.026, "nido_hi", segs=5, r_tip=0.005)

    # --- Head: clean sculpted cheek crests, lower snout & fangs below chin, prominent ivory horn, angular serrated ears
    body.tag = "head"
    body.mat_kind = "matte"
    body.sphere((0.0, -0.245, 0.365), 0.165, 0.158, 0.145, "nido", segs=14, rings=7)

    # Broader sculpted lower muzzle deeply seated inside skull (`back_w_s <= 0.58`) cleanly below Joe's chin (z <= 0.248)
    snout_stations = [
        ((0.0, -0.232, 0.246), 0.112, 0.050),
        ((0.0, -0.315, 0.230), 0.110, 0.040),
        ((0.0, -0.392, 0.220), 0.086, 0.032),
        ((0.0, -0.445, 0.216), 0.062, 0.025),
    ]
    s_rings = []
    for (sx_c, sy_c, sz_c), wx, hz in snout_stations:
        s_rings.append(
            [
                Vector((sx_c + wx * math.cos(th), sy_c, sz_c + hz * math.sin(th)))
                for th in (-math.pi * 0.5 + 2.0 * math.pi * i / 12 for i in range(12))
            ]
        )
    body.loft(
        s_rings,
        lambda _k, i: "nido_dk" if i in (0, 1, 11) else "nido",
        closed=True,
        cap_start="nido_dk",
        cap_end="nido",
    )

    for side in (1, -1):
        # Cheek puffs & bold swept-back Gen-1 cheek-jaw armor crests
        body.sphere((0.145 * side, -0.282, 0.312), 0.076, 0.080, 0.070, "nido", segs=10, rings=6)
        body.cone((0.125 * side, -0.295, 0.292), (0.222 * side, -0.212, 0.298), (0.044, 0.050), "nido_hi", segs=6, r_tip=0.008)
        body.cone((0.120 * side, -0.282, 0.258), (0.198 * side, -0.216, 0.256), (0.036, 0.042), "nido", segs=6, r_tip=0.007)
        # Angular brow ridge framing Joe's eyes below the horn base
        brow_pts = [
            Vector((0.024 * side, -0.402, 0.436)),
            Vector((0.102 * side, -0.382, 0.452)),
            Vector((0.148 * side, -0.328, 0.422)),
            Vector((0.105 * side, -0.352, 0.408)),
            Vector((0.024 * side, -0.382, 0.412)),
        ]
        body.bevel_plate(brow_pts, Vector((0.0, 0.050, -0.012)), "nido_hi", "nido_dk", "nido", bevel=0.20)
        # Angular serrated dark-teal-lined rhino-rabbit ears deeply seated in skull
        _sculpted_ear(side)

    # Cute ivory corner fangs seated cleanly on lower muzzle corners below Joe's chin (zero face clipping!)
    body.mat_kind = "gloss"
    for side in (1, -1):
        body.cone((0.062 * side, -0.408, 0.222), (0.068 * side, -0.428, 0.248), 0.012, "horn", segs=6, r_tip=0.002)

    # Prominent sharp ivory forehead horn deeply seated inside skull above Joe's brow (base_out == 0.000m)
    body.limb(
        [
            ((0.0, -0.215, 0.390), 0.068, 0.066),
            ((0.0, -0.320, 0.445), 0.054, 0.054),
            ((0.0, -0.445, 0.525), 0.035, 0.035),
            ((0.0, -0.555, 0.598), 0.017, 0.017),
            ((0.0, -0.640, 0.655), 0.004, 0.004),
        ],
        lambda k, _i: "horn_dk" if k == 0 else ("horn_hi" if k >= 6 else "horn"),
        segs=12,
        cap_start="horn_dk",
        cap_end="horn_hi",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )

    # --- Compact feisty royal-violet barrel + muscular shoulders & haunches
    body.tag = "body"
    body.mat_kind = "matte"
    barrel_stations = [
        (-0.235, 0.318, 0.162, 0.146),
        (-0.125, 0.296, 0.208, 0.180),
        (0.015, 0.282, 0.222, 0.186),
        (0.155, 0.268, 0.216, 0.178),
        (0.275, 0.246, 0.160, 0.138),
        (0.345, 0.228, 0.090, 0.084),
    ]
    body.limb(
        [((0.0, y, z), rx, rz) for y, z, rx, rz in barrel_stations],
        lambda _k, i: "nido_dk" if i in (0, 1, 19) else "nido",
        segs=20,
        cap_start="nido",
        cap_end="nido_dk",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    for sx, sy, sz, rx, ry, rz in (
        (0.140, -0.125, 0.252, 0.098, 0.106, 0.092),
        (-0.140, -0.125, 0.252, 0.098, 0.106, 0.092),
        (0.148, 0.175, 0.244, 0.116, 0.126, 0.106),
        (-0.148, 0.175, 0.244, 0.116, 0.126, 0.106),
    ):
        body.sphere((sx, sy, sz), rx, ry, rz, "nido", segs=12, rings=6)

    # Crisp faceted dorsal spine crest marching down neck & back (matching nidokingjoe craft)
    central_spines = [
        ((0.0, -0.165, 0.388), (0.0, -0.075, 0.545), (0.044, 0.062)),
        ((0.0, -0.055, 0.405), (0.0, 0.060, 0.595), (0.054, 0.074)),
        ((0.0, 0.065, 0.398), (0.0, 0.185, 0.578), (0.052, 0.070)),
        ((0.0, 0.175, 0.368), (0.0, 0.295, 0.520), (0.044, 0.060)),
        ((0.0, 0.268, 0.322), (0.0, 0.375, 0.445), (0.036, 0.048)),
    ]
    for base_p, tip_p, rad_xy in central_spines:
        body.cone(base_p, tip_p, rad_xy, "nido_dk", segs=6, up_hint=Vector((1, 0, 0)), r_tip=0.007)
    for side in (1, -1):
        for base_p, tip_p, rad_xy in (
            ((0.068 * side, -0.055, 0.365), (0.115 * side, 0.055, 0.475), (0.026, 0.034)),
            ((0.070 * side, 0.105, 0.352), (0.118 * side, 0.215, 0.455), (0.024, 0.032)),
        ):
            body.cone(base_p, tip_p, rad_xy, "nido_hi", segs=5, up_hint=Vector((1, 0, 0)), r_tip=0.005)

    # Flush-contoured dark-violet angular flank & back spots hugging the barrel surface
    def _nido_barrel_profile(y: float) -> tuple[float, float, float]:
        if y <= barrel_stations[0][0]:
            return barrel_stations[0][1:]
        if y >= barrel_stations[-1][0]:
            return barrel_stations[-1][1:]
        for idx in range(len(barrel_stations) - 1):
            y0, z0, rx0, rz0 = barrel_stations[idx]
            y1, z1, rx1, rz1 = barrel_stations[idx + 1]
            if y0 <= y <= y1:
                t = (y - y0) / (y1 - y0)
                return z0 + (z1 - z0) * t, rx0 + (rx1 - rx0) * t, rz0 + (rz1 - rz0) * t
        return barrel_stations[-1][1:]

    def _add_flush_nido_spot(side: int, cy: float, th_c: float, hy: float, hth: float):
        y_rows = [cy - hy, cy - hy * 0.60, cy - hy * 0.20, cy + hy * 0.20, cy + hy * 0.60, cy + hy]
        outer, inner = [], []
        for r_i, y_v in enumerate(y_rows):
            vf = r_i / 5.0
            ve = math.sin(math.pi * vf) if 0 < r_i < 5 else 0.0
            zc, rx, rz = _nido_barrel_profile(y_v)
            orow, irow = [], []
            span = hth * (0.26 + 0.74 * ve)
            for c_i in range(6):
                uf = c_i / 5.0
                ue = math.sin(math.pi * uf) if 0 < c_i < 5 else 0.0
                th = th_c + (uf * 2.0 - 1.0) * span
                g = 0.002 + 0.009 * ue * ve
                orow.append(Vector((side * (rx + g) * math.cos(th), y_v, zc + (rz + g) * math.sin(th))))
                irow.append(Vector((side * (rx - 0.014) * math.cos(th), y_v, zc + (rz - 0.014) * math.sin(th))))
            outer.append(orow)
            inner.append(irow)
        body.shell(outer, inner, "nido_spot", "nido_dk", pal_rim="nido_dk")

    for side in (1, -1):
        _add_flush_nido_spot(side, 0.00, 0.16, 0.088, 0.38)
        _add_flush_nido_spot(side, 0.18, 0.22, 0.074, 0.34)
        _add_flush_nido_spot(side, -0.13, 0.28, 0.058, 0.28)

    # Stubby pointed tail
    body.tag = "tail"
    body.tail(
        [
            ((0.0, 0.32, 0.228), 0.064, 0.064),
            ((0.0, 0.405, 0.248), 0.038, 0.038),
            ((0.0, 0.478, 0.285), 0.010, 0.010),
        ],
        "nido",
        segs=10,
        cap_start="nido_dk",
        cap_end="nido_dk",
    )

    # Muscular sturdy 3-clawed paws grounded cleanly at Z=0
    for tag, lx, ly in (
        ("leg_fl", 0.164, -0.135),
        ("leg_fr", -0.164, -0.135),
        ("leg_bl", 0.170, 0.195),
        ("leg_br", -0.170, 0.195),
    ):
        add_quad_leg(body, tag, lx, ly, 0.245, 0.088, 0.066, "nido", "claw")
        body.tag = tag
        if ly < 0:
            body.sphere((lx * 1.03, ly + 0.032, 0.145), 0.054, 0.052, 0.056, "nido_hi", segs=8, rings=5)
        else:
            body.sphere((lx * 1.04, ly - 0.036, 0.155), 0.058, 0.054, 0.060, "nido_hi", segs=8, rings=5)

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
# 3. SCYTHERJOE (#123 Scyther) — Gen-1 emerald mantis warrior with swept crests & scythes
# ======================================================================================
def build_scytherjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "emerald": "#42ad49",
        "emerald_hi": "#6cd46c",
        "emerald_dk": "#25702f",
        "chitin_plate": "#33913d",
        "chitin_cream": "#f4eac4",
        "chitin_cream_dk": "#d4c590",
        "blade": "#fcf8ec",
        "blade_edge": "#dfd6b8",
        "wing_cream": "#f6f3dc",
        "wing_vein": "#88c279",
        "claw": "#f6efda",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.112, 1.045)
    head_r = (0.154, 0.162, 0.136)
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

    # Fierce prehistoric mantis head: sharp chiseled snout-jaw, angular cheek ridges & swept-back 3-horned crest
    body.tag = "head"
    jaw_pts = [
        (Vector((0.0, -0.115, 0.945)), 0.098, 0.052),
        (Vector((0.0, -0.178, 0.918)), 0.072, 0.042),
        (Vector((0.0, -0.236, 0.900)), 0.042, 0.028),
        (Vector((0.0, -0.280, 0.892)), 0.014, 0.012),
    ]
    body.limb(
        jaw_pts,
        lambda k, _i: "emerald_hi" if k == 2 else "emerald",
        segs=10,
        cap_start="emerald_dk",
        cap_end="emerald_hi",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    # Sharp V-brow visor framing Joe's eyes cleanly & flowing smoothly into central swept-back horn
    brow_rings = [
        [
            Vector((-0.082, -0.215, 1.116)),
            Vector((0.000, -0.238, 1.132)),
            Vector((0.082, -0.215, 1.116)),
            Vector((0.000, -0.185, 1.095)),
        ],
        [
            Vector((-0.068, -0.135, 1.148)),
            Vector((0.000, -0.165, 1.168)),
            Vector((0.068, -0.135, 1.148)),
            Vector((0.000, -0.095, 1.112)),
        ],
        [
            Vector((-0.040, -0.045, 1.150)),
            Vector((0.000, -0.065, 1.170)),
            Vector((0.040, -0.045, 1.150)),
            Vector((0.000, -0.020, 1.114)),
        ],
    ]
    body.loft(brow_rings, lambda _k, i: "emerald_hi" if i in (0, 1) else "emerald", closed=True, cap_start="emerald", cap_end="emerald_dk")

    # Central swept-back triangular mantis horn-crest (sleek ~28-deg backward rake!)
    _add_curved_blade(
        body,
        Vector((0.0, -0.105, 1.072)),
        Vector((0.0, 0.085, 1.168)),
        Vector((0.0, 0.255, 1.198)),
        0.106,
        0.072,
        0.042,
        "emerald_hi",
        "emerald_dk",
        up_hint=Vector((0, -1, 0)),
    )
    for side in (1, -1):
        # Sharp angular reptilian temple/cheek armor ridges
        temple_base = [
            Vector((0.095 * side, -0.205, 1.095)),
            Vector((0.150 * side, -0.142, 1.118)),
            Vector((0.172 * side, -0.045, 1.058)),
            Vector((0.148 * side, -0.095, 0.962)),
            Vector((0.102 * side, -0.172, 0.978)),
        ]
        body.bevel_plate(temple_base, Vector((-0.038 * side, 0.068, 0.012)), "emerald_hi", "emerald_dk", "emerald", bevel=0.26)
        # Flared swept-back lateral mantis horn-crests (broad fierce swept-back horns at ~30 deg!)
        _add_curved_blade(
            body,
            Vector((0.070 * side, -0.088, 1.058)),
            Vector((0.205 * side, 0.078, 1.158)),
            Vector((0.328 * side, 0.248, 1.195)),
            0.106,
            0.072,
            0.040,
            "emerald_hi",
            "emerald_dk",
            up_hint=Vector((0, -1, 0)),
        )

    # Articulated neck + V-tapered emerald mantis thorax with sculpted flush cream sternum armor
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.065, 0.875), 0.086, 0.082),
            ((0.0, -0.086, 0.916), 0.078, 0.076),
            ((0.0, -0.102, 0.955), 0.076, 0.076),
        ],
        lambda k, _i: "chitin_cream_dk" if k == 0 else "emerald",
        segs=12,
        cap_start="emerald_dk",
        cap_end="emerald",
        up_hint=Vector((0, -1, 0)),
    )
    body.rounded_belt_or_collar((0.0, -0.078, 0.892), 0.092, 0.088, 0.038, "chitin_cream", "chitin_cream_dk", segs=12)

    torso_sec = core.Sec(
        [
            (0.44, 0.025, 0.084, 0.072, 0.078),
            (0.52, 0.012, 0.118, 0.092, 0.104),
            (0.62, -0.004, 0.170, 0.124, 0.142),
            (0.73, -0.022, 0.208, 0.140, 0.158),
            (0.82, -0.042, 0.192, 0.130, 0.148),
            (0.89, -0.062, 0.116, 0.092, 0.104),
            (0.93, -0.078, 0.088, 0.076, 0.084),
        ],
        pf=0.90,
        pb=1.02,
    )
    body.loft(
        [torso_sec.ring(z, 16) for z in torso_sec.z],
        lambda k, i: "emerald_dk" if i in (7, 8) else ("chitin_plate" if k in (2, 3, 4) and i in (3, 4, 11, 12) else "emerald"),
        cap_start="emerald_dk",
        cap_end="emerald",
    )

    # Flush contoured cream chest & sternum armor plates hugging the thorax smoothly
    upper_chest = [
        Vector((-0.092, -0.168, 0.836)),
        Vector((0.000, -0.180, 0.848)),
        Vector((0.092, -0.168, 0.836)),
        Vector((0.112, -0.162, 0.720)),
        Vector((0.076, -0.142, 0.628)),
        Vector((0.000, -0.152, 0.606)),
        Vector((-0.076, -0.142, 0.628)),
        Vector((-0.112, -0.162, 0.720)),
    ]
    body.bevel_plate(upper_chest, Vector((0.0, 0.056, 0.008)), "chitin_cream", "chitin_cream_dk", "chitin_cream_dk", bevel=0.28)
    lower_sternum = [
        Vector((-0.064, -0.138, 0.638)),
        Vector((0.000, -0.150, 0.652)),
        Vector((0.064, -0.138, 0.638)),
        Vector((0.074, -0.108, 0.525)),
        Vector((0.000, -0.104, 0.456)),
        Vector((-0.074, -0.108, 0.525)),
    ]
    body.bevel_plate(lower_sternum, Vector((0.0, 0.048, 0.008)), "chitin_cream", "chitin_cream_dk", "chitin_cream_dk", bevel=0.26)

    # Sculpted layered emerald shoulder pauldrons & pectoral flank ridges
    for side in (1, -1):
        pec_flank = [
            Vector((0.104 * side, -0.148, 0.818)),
            Vector((0.186 * side, -0.102, 0.822)),
            Vector((0.204 * side, -0.025, 0.725)),
            Vector((0.146 * side, -0.095, 0.635)),
            Vector((0.096 * side, -0.128, 0.655)),
        ]
        body.bevel_plate(pec_flank, Vector((-0.028 * side, 0.048, 0.006)), "chitin_plate", "emerald_dk", "emerald_hi", bevel=0.24)
        pauldron_rings = []
        for _s_frac, cx, cy, cz, rx, rz in (
            (0.0, 0.140 * side, -0.030, 0.865, 0.062, 0.048),
            (0.4, 0.210 * side, -0.020, 0.842, 0.092, 0.062),
            (0.8, 0.275 * side, -0.005, 0.798, 0.088, 0.056),
            (1.0, 0.305 * side, 0.015, 0.752, 0.052, 0.034),
        ):
            pauldron_rings.append(
                [
                    Vector((cx, cy - rx * 0.85, cz)),
                    Vector((cx + 0.020 * side, cy - rx * 0.35, cz + rz * 0.85)),
                    Vector((cx, cy + rx * 0.45, cz + rz)),
                    Vector((cx - 0.015 * side, cy + rx * 0.95, cz + rz * 0.25)),
                    Vector((cx, cy + rx * 0.75, cz - rz * 0.55)),
                    Vector((cx, cy - rx * 0.45, cz - rz * 0.65)),
                ]
            )
        body.loft(
            pauldron_rings,
            lambda _k, i: "emerald_hi" if i in (1, 2) else ("emerald_dk" if i in (4, 5) else "chitin_plate"),
            closed=True,
            cap_start="emerald_dk",
            cap_end="chitin_plate",
        )

    # Segmented cream-and-green mantis abdomen (Tail parented to Body: overlapping emerald dorsal tergites + cream ventral plates)
    body.tag = "tail"
    ab_spine = [
        ((0.0, 0.035, 0.455), 0.078, 0.074),
        ((0.0, 0.115, 0.418), 0.132, 0.122),
        ((0.0, 0.215, 0.380), 0.172, 0.154),
        ((0.0, 0.335, 0.362), 0.176, 0.158),
        ((0.0, 0.445, 0.368), 0.148, 0.136),
        ((0.0, 0.545, 0.398), 0.106, 0.098),
        ((0.0, 0.628, 0.442), 0.064, 0.058),
        ((0.0, 0.695, 0.495), 0.022, 0.020),
    ]
    ab_rings = []
    m_ab = len(ab_spine)
    for k, (pt_t, rx, rz) in enumerate(ab_spine):
        pos = Vector(pt_t)
        tan = Vector(ab_spine[min(k + 1, m_ab - 1)][0]) - Vector(ab_spine[max(k - 1, 0)][0])
        u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
        ridge = 1.0 if k in (0, m_ab - 1) else (1.07 if k % 2 == 1 else 0.92)
        ab_rings.append(core.axis_ring(pos, u, v, rx * ridge, rz * ridge, 14, start=math.pi / 2))
    # Dorsal (0..4, 10..13) emerald segmented armor over crisp ventral cream plates (5..8)
    ab_vr = body.loft(
        ab_rings,
        lambda k, i: (
            "chitin_cream"
            if (1 <= k <= 5 and i in (5, 6, 7, 8))
            else (
                "chitin_cream_dk"
                if (1 <= k <= 5 and i in (4, 9))
                else ("emerald_hi" if i in (0, 1, 13) else ("emerald_dk" if k % 2 == 0 else "emerald"))
            )
        ),
        closed=True,
        cap_start="emerald_dk",
    )
    body.fan(ab_vr[-1], Vector((0.0, 0.755, 0.542)), "emerald_hi")

    # Two pairs of crisp translucent pale-cream scalloped insect wings with proud 8-sided branching spars (zero clipping!)
    def _wing_surface(side: int, p_root: Vector, p_tip: Vector, p_trail_out: Vector, p_trail_in: Vector, camber: float):
        grid = []
        nu, nv = 8, 5
        for iu in range(nu):
            u = iu / (nu - 1)
            # Graceful rounded insect-wing leading-edge curve & softly rounded apex
            le = p_root.lerp(p_tip, u)
            le = le + Vector((0.0, -0.022 * math.sin(math.pi * u), 0.052 * math.sin(math.pi * u)))
            te = p_trail_in.lerp(p_trail_out, u)
            scallop = 1.0 + 0.08 * math.sin(3.0 * math.pi * u)
            chord_shrink = (0.36 + 0.72 * math.sin(math.pi * (0.16 + 0.74 * u))) * scallop
            te = le.lerp(te, min(1.08, chord_shrink))
            row = []
            for iv in range(nv):
                v = iv / (nv - 1)
                p = le.lerp(te, v)
                p = p + Vector((0.0, 0.020 * math.sin(math.pi * v) * math.sin(math.pi * u), camber * math.sin(math.pi * v) * math.sin(math.pi * u)))
                row.append(p)
            grid.append(row)
        return grid

    def _grid_normals(grid, side: int):
        nu, nv = len(grid), len(grid[0])
        nrms = []
        for iu in range(nu):
            row_n = []
            for iv in range(nv):
                du = grid[min(iu + 1, nu - 1)][iv] - grid[max(iu - 1, 0)][iv]
                dv = grid[iu][min(iv + 1, nv - 1)] - grid[iu][max(iv - 1, 0)]
                n = du.cross(dv) if side == 1 else dv.cross(du)
                if n.length < 1e-6:
                    n = Vector((-0.24 * side, -0.82, 0.52))
                else:
                    n.normalize()
                    if n.y > 0:
                        n = -n
                row_n.append(n)
            nrms.append(row_n)
        return nrms

    wing_specs = [
        (
            "fore",
            Vector((0.085, 0.112, 0.790)),
            Vector((0.830, 0.445, 1.330)),
            Vector((0.700, 0.425, 0.945)),
            Vector((0.125, 0.145, 0.675)),
            0.024,
            0.017,
        ),
        (
            "hind",
            Vector((0.080, 0.125, 0.678)),
            Vector((0.640, 0.390, 0.735)),
            Vector((0.520, 0.350, 0.485)),
            Vector((0.135, 0.155, 0.560)),
            0.016,
            0.014,
        ),
    ]

    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        root_fairing = [
            Vector((0.052 * side, 0.082, 0.822)),
            Vector((0.168 * side, 0.148, 0.836)),
            Vector((0.184 * side, 0.172, 0.708)),
            Vector((0.132 * side, 0.145, 0.605)),
            Vector((0.048 * side, 0.095, 0.635)),
        ]
        body.bevel_plate(root_fairing, Vector((-0.032 * side, -0.052, 0.0)), "chitin_plate", "emerald_dk", "emerald_hi", bevel=0.26)
        body.sphere((0.112 * side, 0.122, 0.745), 0.064, 0.058, 0.088, "emerald_dk", segs=10, rings=6)

        for _wkind, r0, t0, to0, ti0, camber, r_spar in wing_specs:
            p_r = Vector((r0.x * side, r0.y, r0.z))
            p_t = Vector((t0.x * side, t0.y, t0.z))
            p_to = Vector((to0.x * side, to0.y, to0.z))
            p_ti = Vector((ti0.x * side, ti0.y, ti0.z))
            grid = _wing_surface(side, p_r, p_t, p_to, p_ti, camber)
            # Proud 8-sided leading-edge spar + 3 symmetric centered 8-sided veins (> 0.00375m membrane half_t, ZERO clipping!)
            le_pts = []
            for iu, row in enumerate(grid):
                u = iu / (len(grid) - 1)
                rad = max(0.0075, r_spar * (1.0 - 0.56 * u))
                le_pts.append((row[0], rad))
            body.limb(le_pts, "chitin_plate", segs=8, cap_start="emerald_dk", cap_end="wing_vein", smooth_path=False)

            vein_a = []
            for iu, row in enumerate(grid):
                u = iu / (len(grid) - 1)
                rad = max(0.0065, r_spar * 0.58 * (1.0 - 0.48 * u))
                frac = 0.25 + 0.45 * u
                vein_a.append((row[1].lerp(row[2], frac), rad))
            body.limb(vein_a, "wing_vein", segs=8, cap_start="chitin_plate", cap_end="wing_vein", smooth_path=False)

            vein_b = []
            for iu in range(1, len(grid)):
                u = iu / (len(grid) - 1)
                rad = max(0.0060, r_spar * 0.50 * (1.0 - 0.42 * u))
                frac = 0.20 + 0.55 * u
                vein_b.append((grid[iu][2].lerp(grid[iu][3], frac), rad))
            body.limb(vein_b, "wing_vein", segs=8, cap_start="wing_vein", cap_end="wing_vein", smooth_path=False)

            # Trailing edge delicate 8-sided framing vein
            te_pts = []
            for iu, row in enumerate(grid):
                u = iu / (len(grid) - 1)
                rad = max(0.0058, r_spar * 0.46 * (1.0 - 0.35 * u))
                te_pts.append((row[-1], rad))
            body.limb(te_pts, "wing_vein", segs=8, cap_start="emerald_dk", cap_end="wing_vein", smooth_path=False)

    # Massive gleaming curved razor-sharp ivory scythe blades seated solidly onto muscular green forearms
    blade_ctrl_r = [
        (Vector((0.395, -0.278, 0.822)), 0.026, 0.088),
        (Vector((0.460, -0.392, 0.942)), 0.028, 0.124),
        (Vector((0.415, -0.555, 0.968)), 0.024, 0.126),
        (Vector((0.315, -0.688, 0.855)), 0.018, 0.098),
        (Vector((0.215, -0.715, 0.675)), 0.012, 0.058),
        (Vector((0.155, -0.635, 0.530)), 0.006, 0.024),
    ]
    b_pts_base = core.catmull([p for p, _w, _h in blade_ctrl_r], samples=3)
    b_ws_base = core.catmull([Vector((w, h, 0.0)) for _p, w, h in blade_ctrl_r], samples=3)
    nb = len(b_pts_base)
    blade_rings_pos = []
    blade_lat_hint = Vector((0.88, 0.26, 0.0)).normalized()
    for idx_b, (pos, wh) in enumerate(zip(b_pts_base, b_ws_base)):
        tan = (b_pts_base[min(idx_b + 1, nb - 1)] - b_pts_base[max(idx_b - 1, 0)]).normalized()
        # Consistent lateral normal keeps blade plane continuous and prevents tip twist/pinch!
        v = tan.cross(blade_lat_hint).normalized()
        u = v.cross(tan).normalized()
        w, h = max(0.003, wh.x), max(0.008, wh.y)
        blade_rings_pos.append(
            [
                pos + v * h,                           # 0: dorsal spine apex
                pos + u * w + v * (h * 0.42),          # 1: outer dorsal shoulder
                pos + u * (w * 0.58) - v * (h * 0.25), # 2: outer ivory bevel
                pos - v * h,                           # 3: razor cutting edge
                pos - u * (w * 0.58) - v * (h * 0.25), # 4: inner ivory bevel
                pos - u * w + v * (h * 0.42),          # 5: inner dorsal shoulder
            ]
        )

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.185 * side, -0.022, 0.788), 0.064, 0.062),
                ((0.310 * side, 0.032, 0.708), 0.056, 0.056),
                ((0.382 * side, 0.068, 0.635), 0.054, 0.058),
            ],
            "emerald",
            segs=10,
            cap_start="chitin_plate",
            cap_end="emerald_dk",
            smooth_path=True,
        )
        body.sphere((0.382 * side, 0.068, 0.635), 0.060, 0.062, 0.060, "chitin_plate", segs=8, rings=5)
        body.cone((0.382 * side, 0.088, 0.630), (0.440 * side, 0.175, 0.595), 0.034, "emerald_hi", segs=6)

        body.limb(
            [
                ((0.382 * side, 0.058, 0.638), 0.056, 0.056),
                ((0.420 * side, -0.085, 0.705), 0.066, 0.064),
                ((0.410 * side, -0.228, 0.788), 0.062, 0.060),
                ((0.395 * side, -0.285, 0.822), 0.052, 0.054),
            ],
            lambda k, _i: "chitin_plate" if k >= 2 else "emerald_hi",
            segs=10,
            cap_start="emerald_dk",
            cap_end="chitin_plate",
            smooth_path=True,
        )
        body.rounded_belt_or_collar((0.398 * side, -0.268, 0.812), 0.060, 0.060, 0.038, "chitin_cream_dk", "chitin_plate", segs=10)
        body.cone((0.368 * side, -0.262, 0.805), (0.292 * side, -0.315, 0.768), 0.022, "claw", segs=6)

        if side == 1:
            b_rings = blade_rings_pos
            def _b_pal(_k, i):
                return "emerald_hi" if i in (0, 5) else ("blade_edge" if i in (2, 3) else "blade")
        else:
            b_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in blade_rings_pos]
            def _b_pal(_k, i):
                orig_i = (6 - 2 - i) % 6
                return "emerald_hi" if orig_i in (0, 5) else ("blade_edge" if orig_i in (2, 3) else "blade")

        bvr = body.loft(b_rings, _b_pal, closed=True, cap_start="chitin_plate")
        tip_tan = (b_pts_base[-1] - b_pts_base[-2]).normalized()
        tip_pt = b_pts_base[-1] + tip_tan * 0.062
        body.fan(bvr[-1], Vector((tip_pt.x * side, tip_pt.y, tip_pt.z)), "blade")
        for sb, st in (
            ((0.445 * side, -0.365, 0.985), (0.478 * side, -0.325, 1.095)),
            ((0.415 * side, -0.515, 1.045), (0.435 * side, -0.490, 1.145)),
        ):
            body.cone(sb, st, 0.022, "emerald_hi", segs=5)

    # Powerful reverse-jointed armored mantis legs grounded cleanly at Z=0
    thigh_ctrl_r = [
        ((0.135, 0.005, 0.435), 0.080, 0.084),
        ((0.180, -0.028, 0.420), 0.092, 0.100),
        ((0.198, -0.082, 0.375), 0.070, 0.076),
        ((0.192, -0.112, 0.326), 0.044, 0.046),
    ]
    t_pts_base = core.catmull([Vector(p) for p, _rx, _ry in thigh_ctrl_r], samples=3)
    t_rads_base = core.catmull([Vector((rx, ry, 0.0)) for _p, rx, ry in thigh_ctrl_r], samples=3)
    thigh_rings_pos = []
    nt = len(t_pts_base)
    for kt, (pos, rr) in enumerate(zip(t_pts_base, t_rads_base)):
        tan = t_pts_base[min(kt + 1, nt - 1)] - t_pts_base[max(kt - 1, 0)]
        u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
        thigh_rings_pos.append(core.axis_ring(pos, u, v, max(0.01, rr.x), max(0.01, rr.y), 8, start=math.pi / 2))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.132 * side, 0.005, 0.435), 0.086, 0.082, 0.080, "emerald", segs=10, rings=5)
        body.tag = tag
        if side == 1:
            t_rings = thigh_rings_pos
            t_pal = lambda k, i: "emerald_hi" if i in (0, 1, 7) else ("emerald_dk" if k >= 6 else "emerald")
        else:
            t_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in thigh_rings_pos]
            t_pal = lambda k, i: "emerald_hi" if ((8 - 2 - i) % 8) in (0, 1, 7) else ("emerald_dk" if k >= 6 else "emerald")
        body.loft(t_rings, t_pal, closed=True, cap_start="emerald_dk", cap_end="chitin_cream_dk")

        body.cone((0.165 * side, -0.025, 0.482), (0.185 * side, -0.068, 0.592), 0.034, "emerald_hi", segs=5)
        body.cone((0.194 * side, -0.012, 0.476), (0.232 * side, -0.022, 0.580), 0.036, "emerald_hi", segs=5)
        body.cone((0.208 * side, 0.022, 0.450), (0.252 * side, 0.045, 0.535), 0.028, "emerald_hi", segs=5)

        body.sphere((0.192 * side, -0.112, 0.326), 0.046, 0.048, 0.046, "chitin_cream_dk", segs=8, rings=5)
        body.limb(
            [
                ((0.192 * side, -0.112, 0.326), 0.044, 0.046),
                ((0.192 * side, -0.042, 0.252), 0.052, 0.056),
                ((0.188 * side, 0.048, 0.168), 0.045, 0.048),
                ((0.184 * side, -0.040, 0.062), 0.038, 0.042),
                ((0.182 * side, -0.086, 0.032), 0.042, 0.036),
            ],
            lambda k, _i: "chitin_cream_dk" if k == 0 else ("emerald_hi" if k == 1 else "emerald"),
            segs=8,
            cap_start="chitin_cream_dk",
            cap_end="emerald_dk",
            smooth_path=True,
        )
        body.cone((0.188 * side, 0.056, 0.168), (0.192 * side, 0.138, 0.145), 0.026, "emerald_hi", segs=5)

        body.sphere((0.182 * side, -0.095, 0.030), 0.052, 0.064, 0.030, "emerald_dk", segs=8, rings=5)
        for toe_ang, toe_len in ((-0.36, 0.115), (0.0, 0.132), (0.36, 0.115)):
            dx = math.sin(toe_ang) * toe_len
            dy = -math.cos(toe_ang) * toe_len
            toe_base = Vector((0.182 * side + dx * 0.28, -0.105 + dy * 0.28, 0.028))
            toe_mid = Vector((0.182 * side + dx * 0.72, -0.105 + dy * 0.72, 0.020))
            toe_tip = Vector((0.182 * side + dx * 1.08, -0.105 + dy * 1.08, 0.004))
            body.limb([(toe_base, 0.020, 0.018), (toe_mid, 0.016, 0.015)], "emerald", segs=6, cap_start="emerald_dk", up_hint=Vector((0, 0, 1)))
            body.cone(toe_mid, toe_tip, 0.016, "claw", segs=5)
        body.cone((0.182 * side, -0.055, 0.026), (0.182 * side, 0.035, 0.006), 0.018, "claw", segs=5)

    core.finalize(body, mat_pal, col, seed=1602, jitter=0.026, shade_min=0.72)

    # Double-pair translucent pale-cream curved insect wing membranes (slim 0.0075m = +/-0.00375m, zero clipping!)
    wings_part = core.Part("Scytherjoe_Wings")
    mat_wings = _make_translucent_vc_mat("Mat_Scytherjoe_Wings", alpha=0.78, roughness=0.20)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        wings_part.tag = tag
        for _wkind, r0, t0, to0, ti0, camber, _r_spar in wing_specs:
            p_r = Vector((r0.x * side, r0.y, r0.z))
            p_t = Vector((t0.x * side, t0.y, t0.z))
            p_to = Vector((to0.x * side, to0.y, to0.z))
            p_ti = Vector((ti0.x * side, ti0.y, ti0.z))
            grid = _wing_surface(side, p_r, p_t, p_to, p_ti, camber)
            nrms = _grid_normals(grid, side)
            half_t = 0.00375
            nu, nv = len(grid), len(grid[0])
            wing_rings = []
            for iu in range(nu):
                row = grid[iu]
                row_n = nrms[iu]
                row_adj = [row[0].lerp(row[1], 0.14)] + row[1:-1] + [row[-1].lerp(row[-2], 0.08)]
                top_pts = [p + row_n[iv] * (half_t * (1.0 - 0.30 * (iv / (nv - 1)))) for iv, p in enumerate(row_adj)]
                bot_pts = [p - row_n[iv] * (half_t * (1.0 - 0.30 * (iv / (nv - 1)))) for iv, p in enumerate(row_adj)]
                loop_pts = top_pts + list(reversed(bot_pts[1:-1]))
                if side == -1:
                    loop_pts = [loop_pts[0]] + list(reversed(loop_pts[1:]))
                wing_rings.append(loop_pts)
            wings_part.loft(
                wing_rings,
                "wing_cream",
                closed=True,
                cap_start="wing_cream",
                cap_end="wing_cream",
            )

    core.finalize(wings_part, mat_wings, col, seed=1603, jitter=0.014, shade_min=0.84)

    bones = [
        ("Root", None, (0.0, 0.0, 0.36), (0.0, 0.0, 0.48)),
        ("Body", "Root", (0.0, 0.0, 0.48), (0.0, -0.05, 0.89)),
        ("Head", "Body", (0.0, -0.07, 0.91), (0.0, -0.11, 1.24)),
        ("Tail", "Body", (0.0, 0.04, 0.45), (0.0, 0.68, 0.48)),
        ("Wing.L", "Body", (0.085, 0.115, 0.745), (0.55, 0.36, 1.02)),
        ("Wing.R", "Body", (-0.085, 0.115, 0.745), (-0.55, 0.36, 1.02)),
        ("Arm.L", "Body", (0.185, -0.022, 0.788), (0.378, -0.285, 0.822)),
        ("Arm.R", "Body", (-0.185, -0.022, 0.788), (-0.378, -0.285, 0.822)),
        ("Leg.L", "Root", (0.135, 0.005, 0.435), (0.182, -0.095, 0.030)),
        ("Leg.R", "Root", (-0.135, 0.005, 0.435), (-0.182, -0.095, 0.030)),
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
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -4 * s), ((0, 0, 1), 6 * c)],
                "Arm.L": [((1, 0, 0), 8 * s), ((0, 1, 0), 6 * c)],
                "Arm.R": [((1, 0, 0), -8 * s), ((0, 1, 0), -6 * c)],
                "Wing.L": [((0, 0, 1), 16 * w)],
                "Wing.R": [((0, 0, 1), -16 * w)],
                "Tail": [((1, 0, 0), 8 * c)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        w = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 9), ((0, 1, 0), 5 * s)],
                "Head": [((1, 0, 0), -6)],
                "Leg.L": [((1, 0, 0), 26 * s)],
                "Leg.R": [((1, 0, 0), -26 * s)],
                "Arm.L": [((1, 0, 0), -14 * s)],
                "Arm.R": [((1, 0, 0), 14 * s)],
                "Wing.L": [((0, 0, 1), 14 * w)],
                "Wing.R": [((0, 0, 1), -14 * w)],
            },
            (0, 0, 0.022 * abs(s)),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Arm.L": [((0, 1, 0), -34 * w), ((0, 0, 1), -26 * w), ((1, 0, 0), -22 * w)],
                    "Arm.R": [((0, 1, 0), 34 * w), ((0, 0, 1), 26 * w), ((1, 0, 0), -22 * w)],
                    "Wing.L": [((0, 0, 1), 22 * w)],
                    "Wing.R": [((0, 0, 1), -22 * w)],
                    "Tail": [((1, 0, 0), -14 * w)],
                },
                (0, 0.05 * w, 0.03 * w),
            )
        u = (t - 0.34) / 0.66
        s = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 24 * s)],
                "Head": [((1, 0, 0), -10 * s)],
                "Arm.L": [((0, 1, 0), -34 * blend + 22 * s), ((0, 0, 1), -26 * blend + 36 * s), ((1, 0, 0), -22 * blend + 40 * s)],
                "Arm.R": [((0, 1, 0), 34 * blend - 22 * s), ((0, 0, 1), 26 * blend - 36 * s), ((1, 0, 0), -22 * blend + 40 * s)],
                "Wing.L": [((0, 0, 1), 22 * blend - 18 * s)],
                "Wing.R": [((0, 0, 1), -22 * blend + 18 * s)],
                "Tail": [((1, 0, 0), -14 * blend + 22 * s)],
            },
            (0, -0.24 * s + 0.05 * blend, 0.05 * s + 0.03 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Arm.L": [((0, 1, 0), -24 * p)],
                "Arm.R": [((0, 1, 0), 24 * p)],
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
        ortho_scale=1.84,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.46,
    )


# ======================================================================================
# 4. CLEFAIRYJOE (#035 Clefairy) — plump star-puff fairy with broad brown-tipped ears
# ======================================================================================
def build_clefairyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "pink": "#f8b8ce",
        "pink_hi": "#ffd8e6",
        "pink_dk": "#d885a2",
        "ear_brn": "#533226",
        "ear_dark": "#311c15",
        "nail": "#fff4f8",
    }
    tags = ["root", "body", "head", "tail", "wing_l", "wing_r", "arm_l", "arm_r", "leg_l", "leg_r"]
    blob_c = (0.0, 0.0, 0.398)
    blob_r = (0.346, 0.306, 0.312)
    head_c = (0.0, blob_c[1] - blob_r[1], 0.398)

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Clefairyjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Clefairyjoe_Face")

    body = core.Part("Clefairyjoe_Body")
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Clefairyjoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.74, 0.72),
        bone_tag="body",
        rim_part=None,
        rim_pal=None,
        rim_width=0.008,
        protrude=0.015,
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

    # Smooth plump star-fairy orb/pear body (32 segs x 15 rings + pole fans, harmonized with v52 Wigglytuff)
    body.tag = "body"
    body.mat_kind = "matte"
    body_segs = 32

    def _ell_ryf(z_val: float) -> float:
        t = max(-0.96, min(0.96, (z_val - blob_c[2]) / blob_r[2]))
        return blob_r[1] * math.sqrt(max(0.04, 1.0 - t * t))

    pear_rows = [
        (0.086, 0.016, 0.175, 0.145, 0.165),
        (0.122, 0.014, 0.272, _ell_ryf(0.122) * 0.96, 0.248),
        (0.168, 0.010, 0.330, _ell_ryf(0.168) * 0.98, 0.296),
        (0.222, 0.005, 0.354, _ell_ryf(0.222) * 0.99, 0.316),
        (0.280, 0.002, 0.356, _ell_ryf(0.280) * 0.995, 0.318),
        (0.340, 0.000, 0.352, _ell_ryf(0.340) * 0.995, 0.314),
        (0.398, 0.000, 0.346, _ell_ryf(0.398) * 0.998, 0.306),
        (0.456, 0.000, 0.332, _ell_ryf(0.456) * 0.998, 0.294),
        (0.514, 0.000, 0.308, _ell_ryf(0.514) * 0.998, 0.274),
        (0.568, 0.000, 0.274, _ell_ryf(0.568), 0.244),
        (0.616, 0.000, 0.226, _ell_ryf(0.616), 0.200),
        (0.654, 0.000, 0.170, _ell_ryf(0.654), 0.150),
        (0.684, 0.000, 0.110, _ell_ryf(0.684), 0.098),
        (0.702, 0.000, 0.054, _ell_ryf(0.702), 0.048),
    ]
    pear_sec = core.Sec(pear_rows, pf=0.97, pb=1.01)
    pear_vr = body.loft([pear_sec.ring(z, body_segs) for z in pear_sec.z], lambda _k, _i: "pink", closed=True)
    body.fan(pear_vr[0], Vector((0.0, 0.016, 0.068)), "pink", closed=True, flip=True)
    body.fan(pear_vr[-1], Vector((0.0, 0.000, 0.712)), "pink", closed=True, flip=False)

    # Plush dark-brown-tipped triangular fairy ears deeply seated in crown
    ear_segs = 24
    ear_front = core.ring_front_set(ear_segs, 4)
    ear_pts = [
        ((0.132, 0.006, 0.526), 0.166, 0.104, 0.0),
        ((0.198, 0.008, 0.606), 0.158, 0.096, 0.18),
        ((0.262, 0.012, 0.686), 0.134, 0.080, 0.24),
        ((0.322, 0.014, 0.760), 0.100, 0.060, 0.22),
        ((0.372, 0.016, 0.822), 0.062, 0.040, 0.14),
        ((0.406, 0.018, 0.862), 0.026, 0.020, 0.04),
    ]
    for side in (1, -1):
        e_rings = []
        for k, (pt, w, th, cup_k) in enumerate(ear_pts):
            p_cur = Vector((pt[0] * side, pt[1], pt[2]))
            p_prev_pt = ear_pts[max(0, k - 1)][0]
            p_next_pt = ear_pts[min(len(ear_pts) - 1, k + 1)][0]
            p_prev = Vector((p_prev_pt[0] * side, p_prev_pt[1], p_prev_pt[2]))
            p_next = Vector((p_next_pt[0] * side, p_next_pt[1], p_next_pt[2]))
            tan = (p_next - p_prev).normalized()
            u = tan.cross(Vector((0.0, -1.0, 0.0)))
            if u.length < 1e-4:
                u = Vector((1.0, 0.0, 0.0))
            u.normalize()
            v = u.cross(tan).normalized()
            if v.y > 0:
                v = -v
                u = -u
            ring = []
            for i in range(ear_segs):
                a = 2.0 * math.pi * i / ear_segs
                ca, sa = math.cos(a), math.sin(a)
                cup = -cup_k * th * ca if ca > 0 else 0.0
                ring.append(p_cur + u * (w * sa) + v * (th * ca + cup))
            e_rings.append(ring)

        def _ear_pal(k, i, fs=ear_front):
            if k >= 3:
                return "ear_dark"
            return "pink_dk" if i in fs else "pink"

        e_vr = body.loft(e_rings, _ear_pal, closed=True, cap_start="pink")
        e_end = Vector((ear_pts[-1][0][0] * side, ear_pts[-1][0][1], ear_pts[-1][0][2]))
        e_prev = Vector((ear_pts[-2][0][0] * side, ear_pts[-2][0][1], ear_pts[-2][0][2]))
        body.fan(e_vr[-1], e_end + (e_end - e_prev).normalized() * 0.020, "ear_dark", closed=True, flip=False)

    # Single lush plush sculpted 3D spiral forehead curl nestled snugly above Joe's brow (zero double-worm gap)
    body.tag = "body"
    main_curl = [
        ((0.024, -0.025, 0.662), 0.068, 0.060),
        ((-0.020, -0.128, 0.730), 0.078, 0.068),
        ((-0.098, -0.198, 0.718), 0.074, 0.064),
        ((-0.112, -0.230, 0.664), 0.066, 0.056),
        ((-0.044, -0.246, 0.632), 0.058, 0.050),
        ((0.048, -0.242, 0.640), 0.050, 0.044),
        ((0.092, -0.218, 0.686), 0.044, 0.038),
        ((0.054, -0.210, 0.726), 0.038, 0.034),
        ((-0.008, -0.218, 0.720), 0.030, 0.028),
        ((-0.026, -0.228, 0.688), 0.024, 0.022),
    ]
    body.limb(main_curl, "pink_hi", segs=14, cap_start="pink_hi", cap_end="pink_hi", smooth_path=True)
    body.sphere(main_curl[-1][0], 0.025, 0.025, 0.025, "pink_hi", segs=10, rings=5)

    # Cute scalloped rosy-pink twin fairy wings cleanly seated on upper back (visible framing, zero clipping)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        body.sphere((0.116 * side, 0.210, 0.458), 0.056, 0.044, 0.068, "pink_dk", segs=10, rings=5)
        nu_w, nv_w = 7, 20
        w_outer = []
        w_inner = []
        for iu in range(nu_w):
            u = iu / (nu_w - 1)
            row_o = []
            row_i = []
            for iv in range(nv_w):
                v = iv / (nv_w - 1)
                lobe = max(
                    math.sqrt(max(0.0, 1.0 - ((v - c) / rad) ** 2))
                    for c, rad in ((0.18, 0.21), (0.50, 0.23), (0.82, 0.21))
                )
                scallop = 0.66 + 0.34 * lobe
                span_u = u * scallop
                wx = (0.105 + 0.290 * span_u) * side
                wz = 0.468 + (v - 0.50) * (0.155 + 0.190 * (0.35 + 0.65 * u)) + 0.045 * span_u
                wy = 0.216 + 0.118 * span_u - 0.014 * math.sin(math.pi * v) * u
                thick = 0.025 * math.sin(math.pi * max(0.08, min(0.95, 0.12 + 0.82 * u))) * (0.45 + 0.55 * math.sin(math.pi * v))
                thick = max(0.009, thick)
                nx = 0.34 * side
                ny = 0.94
                row_o.append(Vector((wx + nx * thick, wy + ny * thick, wz)))
                row_i.append(Vector((wx - nx * thick, wy - ny * thick, wz)))
            w_outer.append(row_o)
            w_inner.append(row_i)
        body.shell(
            w_outer,
            w_inner,
            lambda ku, kv: "pink_dk" if (ku >= nu_w - 2 or kv in (0, nv_w - 2)) else "pink_hi",
            lambda ku, kv: "pink_dk" if ku >= nu_w - 2 else "pink",
            pal_rim="pink_dk",
        )

    # Big lush high-curled spiral pink tail rooted deeply in rear (strictly symmetric in X, parented to Body)
    body.tag = "tail"
    tail_pts = [
        ((0.0, 0.185, 0.220), 0.106, 0.102),
        ((0.0, 0.355, 0.228), 0.100, 0.096),
        ((0.0, 0.495, 0.314), 0.092, 0.088),
        ((0.0, 0.515, 0.444), 0.082, 0.078),
        ((0.0, 0.428, 0.518), 0.070, 0.068),
        ((0.0, 0.342, 0.460), 0.060, 0.058),
        ((0.0, 0.355, 0.378), 0.050, 0.048),
        ((0.0, 0.418, 0.384), 0.042, 0.040),
    ]
    body.limb(tail_pts, "pink", segs=16, cap_start="pink", cap_end="pink_hi", up_hint=Vector((1, 0, 0)), smooth_path=True)
    body.sphere(tail_pts[-1][0], 0.042, 0.042, 0.042, "pink_hi", segs=10, rings=5)

    # Raised pudgy arms with soft stubby rounded hands & 3 gentle rounded fairy fingers (no sharp tip pins)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = (0.258 * side, -0.020, 0.405)
        el = (0.376 * side, -0.072, 0.450)
        hd = (0.454 * side, -0.118, 0.518)
        body.sphere(sh, 0.106, 0.100, 0.100, "pink", segs=12, rings=6)
        body.limb(
            [
                (sh, 0.098, 0.096),
                (el, 0.080, 0.078),
                (hd, 0.066, 0.064),
            ],
            "pink",
            segs=14,
            cap_start="pink",
            cap_end="pink_hi",
            smooth_path=True,
        )
        body.sphere(hd, 0.068, 0.064, 0.066, "pink_hi", segs=12, rings=6)
        for fx, fy, fz in ((-0.022, -0.014, 0.058), (0.016, -0.012, 0.062), (0.048, -0.002, 0.032)):
            f_base = Vector((hd[0] + fx * side * 0.42, hd[1] + fy * 0.42, hd[2] + fz * 0.42))
            f_tip = Vector((hd[0] + fx * side * 1.18, hd[1] + fy * 1.18, hd[2] + fz * 1.18))
            body.limb([(f_base, 0.026, 0.024), (f_tip, 0.015, 0.015)], "pink_hi", segs=8, cap_start="pink_hi", cap_end="pink_hi")
            body.sphere(f_tip, 0.015, 0.015, 0.015, "pink_hi", segs=8, rings=4)

    # Sturdy short pink legs & soft grounded oval feet tucked smoothly into plump lower hips (zero dangling pipes)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.152 * side, -0.018, 0.135), 0.104, 0.100, 0.090, "pink", segs=12, rings=6)
        body.limb(
            [
                ((0.152 * side, -0.018, 0.142), 0.096, 0.092),
                ((0.156 * side, -0.044, 0.052), 0.086, 0.092),
            ],
            "pink",
            segs=14,
            cap_start="pink",
            cap_end="pink",
            smooth_path=True,
        )
        fc = Vector((0.156 * side, -0.072, 0.044))
        yaw = math.radians(18.0 * side)
        cy, sy = math.cos(yaw), math.sin(yaw)
        f_rx, f_ry, f_rz = 0.092, 0.126, 0.042
        f_segs, f_rings = 18, 8
        f_bot = body.vert(fc + Vector((0.0, 0.0, -f_rz)))
        f_top = body.vert(fc + Vector((0.0, 0.0, f_rz)))
        f_vr = []
        for ir in range(1, f_rings):
            phi = -math.pi * 0.5 + math.pi * ir / f_rings
            cp, sp = math.cos(phi), math.sin(phi)
            row = []
            for iseg in range(f_segs):
                th = 2.0 * math.pi * iseg / f_segs
                lx, ly, lz = f_rx * cp * math.cos(th), f_ry * cp * math.sin(th), f_rz * sp
                row.append(body.vert(fc + Vector((lx * cy - ly * sy, lx * sy + ly * cy, lz))))
            f_vr.append(row)
        for iseg in range(f_segs):
            jn = (iseg + 1) % f_segs
            body.face((f_bot, f_vr[0][jn], f_vr[0][iseg]), "pink")
            body.face((f_vr[-1][iseg], f_vr[-1][jn], f_top), "pink")
        for ir in range(len(f_vr) - 1):
            a, b = f_vr[ir], f_vr[ir + 1]
            for iseg in range(f_segs):
                jn = (iseg + 1) % f_segs
                body.face((a[iseg], a[jn], b[jn], b[iseg]), "pink")
        # Subtle soft oval pink toe cushion on front of foot (zero sharp spike)
        toe_c = fc + Vector((sy * 0.106, -cy * 0.106, -0.008))
        body.sphere(toe_c, 0.026, 0.022, 0.016, "pink_hi", segs=8, rings=4)

    core.finalize(body, mat_pal, col, seed=1702, jitter=0.013, shade_min=0.82)

    bones = [
        ("Root", None, (0.0, 0.0, 0.15), (0.0, 0.0, 0.28)),
        ("Body", "Root", (0.0, 0.0, 0.28), (0.0, 0.0, 0.68)),
        ("Head", "Body", (0.0, -0.05, 0.68), (0.0, -0.08, 0.90)),
        ("Tail", "Body", (0.0, 0.22, 0.25), (0.0, 0.40, 0.42)),
        ("Wing.L", "Body", (0.12, 0.21, 0.46), (0.36, 0.33, 0.56)),
        ("Wing.R", "Body", (-0.12, 0.21, 0.46), (-0.36, 0.33, 0.56)),
        ("Arm.L", "Body", (0.255, -0.02, 0.425), (0.455, -0.118, 0.538)),
        ("Arm.R", "Body", (-0.255, -0.02, 0.425), (-0.455, -0.118, 0.538)),
        ("Leg.L", "Root", (0.145, 0.0, 0.195), (0.152, -0.05, 0.03)),
        ("Leg.R", "Root", (-0.145, 0.0, 0.195), (-0.152, -0.05, 0.03)),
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
        "granite": "#7e8896",
        "granite_hi": "#a0aab8",
        "granite_dk": "#4b5461",
        "stone_deep": "#313842",
        "belly": "#e2d8be",
        "belly_dk": "#bcae92",
        "horn_ivory": "#f5f0de",
        "horn_ivory_dk": "#d4ccb2",
        "claw": "#f5f0de",
    }
    tags = ["root", "body", "head", "tail1", "tail2", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.175, 1.115)
    head_r = (0.232, 0.226, 0.188)
    col, mat_pal, body = _setup_sculpted_creature(
        "Rhydonjoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1801,
        head_pal="granite",
        rim_pal=None,
        face_scale=(0.76, 0.72),
        segs=16,
        rings=10,
        rim_width=0.009,
        protrude=0.009,
        mat_kind="matte",
    )

    def _carapace_shield(
        y_front: float,
        y_back: float,
        z_top_f: float,
        z_top_b: float,
        rx_f: float,
        rx_b: float,
        rz_f: float,
        rz_b: float,
        thick: float,
        max_theta_deg: float,
        n_arc: int,
        pal_crest: str,
        pal_flank: str,
        pal_rim: str,
        embed: float = 0.060,
    ):
        """Contoured overlapping granite carapace armor shield deeply seated into torso core."""
        y_prof = [
            (0.00, 0.00, 0.86),
            (0.16, thick * 0.96, 0.98),
            (0.50, thick * 1.14, 1.02),
            (0.84, thick * 0.94, 0.98),
            (1.00, 0.00, 0.84),
        ]
        max_th = math.radians(max_theta_deg)
        outer_grid = []
        inner_grid = []
        for u_y, rad_out, span_s in y_prof:
            py = y_front + (y_back - y_front) * u_y
            z_top = z_top_f + (z_top_b - z_top_f) * u_y
            rx = rx_f + (rx_b - rx_f) * u_y
            rz = rz_f + (rz_b - rz_f) * u_y
            z_center = z_top - rz
            row_o = []
            row_i = []
            for j in range(n_arc + 1):
                frac = -1.0 + 2.0 * (j / n_arc)
                th = frac * max_th * span_s
                st, ct = math.sin(th), math.cos(th)
                ridge = 0.018 * max(0.0, 1.0 - abs(th) / 0.45)
                edge_taper = 1.0 - 0.46 * (abs(frac) ** 3)
                # Wrap cleanly onto the back (+Y) and flanks
                px_o = (rx + rad_out * edge_taper) * st
                pz_o = z_center + (rz + rad_out * edge_taper + ridge) * ct
                px_i = (rx - embed) * st
                pz_i = z_center + (rz - embed) * ct
                row_o.append(Vector((px_o, py, pz_o)))
                row_i.append(Vector((px_i, py, pz_i)))
            outer_grid.append(row_o)
            inner_grid.append(row_i)

        def _carapace_pal(k: int, j: int) -> str:
            if k in (0, 3):
                return pal_rim
            mid_j = n_arc // 2
            if abs(j - mid_j) <= 1:
                return pal_crest
            return pal_flank

        body.shell(outer_grid, inner_grid, _carapace_pal, pal_rim, pal_rim=pal_rim)

    # --- HEAD, SOLID TAPERED RHINO SNOUT + SMOOTH CONICAL FLUTED DRILL HORN, SECONDARY RIDGE HORN & EARS ---
    body.tag = "head"
    body.mat_kind = "matte"

    # Faceted V-brow helmet crest cleanly above Joe's brow
    brow_hood = [
        Vector((-0.17, -0.29, 1.230)),
        Vector((0.00, -0.35, 1.250)),
        Vector((0.17, -0.29, 1.230)),
        Vector((0.20, -0.11, 1.315)),
        Vector((0.00, -0.14, 1.335)),
        Vector((-0.20, -0.11, 1.315)),
    ]
    body.bevel_plate(brow_hood, Vector((0.0, 0.085, -0.055)), "granite_hi", "granite_dk", "granite", bevel=0.22)

    # Smaller secondary stone ridge horn on top of head behind brow
    body.cone((0.0, -0.10, 1.285), (0.0, 0.05, 1.485), 0.068, "granite_hi", segs=6)

    # Solid, tapered armored gray rhino snout cleanly integrated into lower head below Joe's chin (clearly above chest!)
    snout_stations = [
        (-0.18, 0.195, 0.905, 1.002, "granite"),
        (-0.28, 0.176, 0.908, 0.996, "granite"),
        (-0.40, 0.146, 0.914, 0.986, "granite_hi"),
        (-0.50, 0.108, 0.918, 0.978, "granite_hi"),
        (-0.57, 0.068, 0.922, 0.968, "granite_dk"),
    ]
    snout_rings = []
    for sy, sw, zb, zt, _sp in snout_stations:
        zm = 0.5 * (zb + zt)
        zh = 0.5 * (zt - zb)
        snout_rings.append([
            Vector((0.0, sy, zt)),
            Vector((sw * 0.65, sy, zm + zh * 0.72)),
            Vector((sw, sy, zm)),
            Vector((sw * 0.72, sy, zm - zh * 0.75)),
            Vector((0.0, sy, zb)),
            Vector((-sw * 0.72, sy, zm - zh * 0.75)),
            Vector((-sw, sy, zm)),
            Vector((-sw * 0.65, sy, zm + zh * 0.72)),
        ])
    body.loft(
        snout_rings,
        lambda k, i: snout_stations[k][4] if i in (0, 1, 7) else "granite_dk" if i in (3, 4, 5) else "granite",
        closed=True,
        cap_start="granite",
        cap_end="granite_dk",
    )
    # Armored lower jaw/chin plate tightly tucked under the tapered rhino snout
    jaw_plate = [
        Vector((-0.145, -0.195, 0.912)),
        Vector((0.000, -0.460, 0.910)),
        Vector((0.145, -0.195, 0.912)),
        Vector((0.125, -0.180, 0.858)),
        Vector((0.000, -0.415, 0.858)),
        Vector((-0.125, -0.180, 0.858)),
    ]
    body.bevel_plate(jaw_plate, Vector((0.0, 0.110, 0.018)), "granite", "granite_dk", "granite_dk", bevel=0.22)
    for side in (1, -1):
        # Twin snout corner fangs strictly below Joe's chin
        body.cone((0.105 * side, -0.375, 0.905), (0.115 * side, -0.405, 0.955), 0.018, "claw", segs=5)

    # Smooth conical spiral-fluted ivory drill-horn seated firmly into snout tip at ~15 deg forward-upward (NO base flaps!)
    drill_base = Vector((0.0, -0.465, 0.935))
    drill_tip = Vector((0.0, -0.875, 1.045))
    drill_dir = drill_tip - drill_base
    u_ax, v_ax = core.ortho_frame(drill_dir, Vector((0, 0, 1)))
    drill_segs = 12
    drill_rings = []
    n_st = 14
    for k in range(n_st):
        t = k / (n_st - 1)
        pos = drill_base.lerp(drill_tip, t)
        r_base = 0.056 * (1.0 - 0.88 * t)
        flute_amp = min(1.0, t * 2.5) * (1.0 - 0.25 * t)
        ring_step = 1.0 + 0.08 * math.sin(t * 6.0 * math.pi) * flute_amp
        ring = []
        for i in range(drill_segs):
            ang = 2.0 * math.pi * i / drill_segs + t * 3.0
            flute = 1.0 + 0.18 * math.sin(3.0 * ang - t * 6.0 * math.pi) * flute_amp
            rr = max(0.004, r_base * flute * ring_step)
            ring.append(pos + (u_ax * math.cos(ang) + v_ax * math.sin(ang)) * rr)
        drill_rings.append(ring)

    body.mat_kind = "gloss"
    d_vr = body.loft(
        drill_rings,
        lambda k, _i: "horn_ivory_dk" if k % 2 == 0 else "horn_ivory",
        closed=True,
        cap_start="horn_ivory_dk",
    )
    body.fan(d_vr[-1], drill_tip + drill_dir.normalized() * 0.028, "horn_ivory")
    body.mat_kind = "matte"

    # Sharp swept-back angular stone ears & deeply seated cheek/frill armor shields
    for side in (1, -1):
        ear_pts = [
            Vector((0.085 * side, -0.145, 1.200)),
            Vector((0.165 * side, -0.075, 1.260)),
            Vector((0.235 * side, 0.015, 1.360)),
            Vector((0.275 * side, 0.095, 1.450)),
            Vector((0.295 * side, 0.145, 1.500)),
        ]
        ear_dims = [(0.092, 0.068), (0.128, 0.090), (0.150, 0.098), (0.112, 0.068), (0.044, 0.028)]
        ear_rings = []
        m_ep = len(ear_pts)
        for idx_e, (ep, (ew, et)) in enumerate(zip(ear_pts, ear_dims)):
            tan = (ear_pts[min(idx_e + 1, m_ep - 1)] - ear_pts[max(idx_e - 1, 0)]).normalized()
            u_e, v_e = core.ortho_frame(tan, Vector((0.0, -1.0, 0.30)))
            hw, ht = ew * 0.5, et * 0.5
            ring = [
                ep + u_e * hw - v_e * (ht * 0.10),
                ep + u_e * (hw * 0.48) + v_e * ht,
                ep - u_e * (hw * 0.48) + v_e * ht,
                ep - u_e * hw - v_e * (ht * 0.10),
                ep - u_e * (hw * 0.55) - v_e * (ht * 0.85),
                ep + u_e * (hw * 0.55) - v_e * (ht * 0.85),
            ]
            if side == -1:
                ring.reverse()
            ear_rings.append(ring)

        def _ear_pal(k, i, s=side):
            if k == 0:
                return "granite_dk"
            oi = i if s == 1 else (4 - i if i < 5 else 5)
            return "granite_hi" if oi in (0, 1, 2) else "granite"

        e_vr = body.loft(ear_rings, _ear_pal, closed=True, cap_start="granite_dk")
        body.fan(e_vr[-1], Vector((0.305 * side, 0.175, 1.530)), "granite_hi", closed=True, flip=False)

        # Recessed dark triangular ear-hollow wedge on upper front ear face
        hollow = [
            Vector((0.180 * side, -0.025, 1.290)),
            Vector((0.255 * side, 0.055, 1.410)),
            Vector((0.228 * side, 0.085, 1.300)),
        ]
        body.bevel_plate(hollow, Vector((-0.015 * side, 0.028, -0.008)), "stone_deep", "granite_dk", "granite_dk", bevel=0.18)

        # Sleek swept-back angular skull frill deeply seated into cranium (base_out == 0!)
        ear_frill = [
            Vector((0.095 * side, -0.085, 1.200)),
            Vector((0.285 * side, 0.075, 1.280)),
            Vector((0.265 * side, 0.095, 1.170)),
            Vector((0.310 * side, 0.120, 1.100)),
            Vector((0.245 * side, 0.085, 1.020)),
            Vector((0.095 * side, -0.075, 1.010)),
        ]
        body.bevel_plate(ear_frill, Vector((-0.024 * side, 0.048, 0.0)), "granite_hi", "granite_dk", "granite", bevel=0.22)

        cheek_shield = [
            Vector((0.115 * side, -0.195, 1.140)),
            Vector((0.265 * side, -0.055, 1.190)),
            Vector((0.255 * side, -0.010, 1.090)),
            Vector((0.285 * side, 0.010, 1.030)),
            Vector((0.225 * side, 0.005, 0.970)),
            Vector((0.105 * side, -0.155, 0.970)),
        ]
        body.bevel_plate(cheek_shield, Vector((-0.036 * side, 0.050, 0.0)), "granite_hi", "granite_dk", "granite", bevel=0.22)

    # --- POWERFUL HUNCHED GRANITE-KAIJU TORSO WITH FLUSH SEGMENTED CREAM BELLY PANEL ---
    body.tag = "body"
    body.mat_kind = "matte"
    body.sphere((0.0, -0.125, 0.945), 0.228, 0.192, 0.125, "granite", segs=12, rings=6)

    torso_sec = core.Sec(
        [
            (0.22, 0.050, 0.305, 0.240, 0.270),
            (0.28, 0.036, 0.358, 0.278, 0.312),
            (0.35, 0.020, 0.398, 0.306, 0.340),
            (0.43, 0.002, 0.418, 0.318, 0.352),
            (0.51, -0.018, 0.418, 0.314, 0.346),
            (0.59, -0.042, 0.408, 0.302, 0.334),
            (0.67, -0.068, 0.390, 0.286, 0.314),
            (0.75, -0.095, 0.362, 0.262, 0.286),
            (0.83, -0.118, 0.308, 0.224, 0.244),
            (0.91, -0.138, 0.228, 0.180, 0.194),
        ],
        pf=0.86,
        pb=1.0,
    )

    # 20-seg flush torso loft with L/R-symmetric cream ribbed belly plates (zero protruding strips!)
    # Belly rows use paired rib-crest (grow=+0.010) and groove (grow=-0.003) stations.
    t_segs = 20
    half_w = 4  # symmetric indices 0, 1..4, 16..19
    belly_rows = [
        (0.235, 0.26, False, False),
        (0.275, 0.42, True, False),   # bottom groove
        (0.302, 0.56, True, True),    # rib 1 crest
        (0.336, 0.62, True, False),   # groove 1-2
        (0.368, 0.68, True, True),    # rib 2 crest
        (0.405, 0.72, True, False),   # groove 2-3
        (0.440, 0.74, True, True),    # rib 3 crest
        (0.478, 0.73, True, False),   # groove 3-4
        (0.514, 0.71, True, True),    # rib 4 crest
        (0.550, 0.67, True, False),   # groove 4-5
        (0.586, 0.63, True, True),    # rib 5 crest
        (0.622, 0.56, True, False),   # groove 5-6
        (0.658, 0.48, True, True),    # rib 6 crest
        (0.694, 0.36, True, False),   # top belly border groove
        (0.750, 0.28, False, False),
        (0.830, 0.24, False, False),
        (0.910, 0.20, False, False),
    ]
    t_rings = []
    for rz, span, is_belly, is_crest in belly_rows:
        rem = t_segs - 2 * half_w
        thetas = [0.0] * t_segs
        thetas[0] = -math.pi * 0.5
        for m in range(1, half_w + 1):
            ang = span * (m / half_w)
            thetas[m] = -math.pi * 0.5 + ang
            thetas[t_segs - m] = -math.pi * 0.5 - ang
        back_arc = 2.0 * math.pi - 2.0 * span
        for j in range(1, rem):
            thetas[half_w + j] = (-math.pi * 0.5 + span) + back_arc * (j / rem)
        ring = []
        for idx_i, th in enumerate(thetas):
            sd = core.ring_sym_dist(idx_i, t_segs)
            if is_belly and sd < half_w:
                g = 0.010 if is_crest else -0.004
            elif is_belly and sd == half_w:
                g = 0.002 if is_crest else -0.002
            else:
                g = 0.0
            ring.append(torso_sec.pt(th, rz, grow=g))
        t_rings.append(ring)

    def _torso_pal(k: int, i: int) -> str:
        sd = core.ring_sym_dist(i, t_segs)
        _, _, b0, c0 = belly_rows[k]
        _, _, b1, c1 = belly_rows[k + 1]
        if b0 and b1 and sd < half_w:
            return "belly" if (c0 or c1) else "belly_dk"
        if sd >= t_segs // 2 - 1:
            return "granite_dk"
        return "granite"

    body.loft(t_rings, _torso_pal, closed=True, cap_start="granite_dk", cap_end="granite")

    # Heavy granite V-chevron chest carapace overlapping the top of the flush cream belly
    chest_collar = [
        Vector((-0.31, -0.17, 0.895)),
        Vector((0.00, -0.29, 0.895)),
        Vector((0.31, -0.17, 0.895)),
        Vector((0.33, -0.22, 0.745)),
        Vector((0.15, -0.34, 0.715)),
        Vector((0.00, -0.38, 0.665)),
        Vector((-0.15, -0.34, 0.715)),
        Vector((-0.33, -0.22, 0.745)),
    ]
    body.bevel_plate(chest_collar, Vector((0.0, 0.115, 0.025)), "granite_hi", "granite_dk", "granite", bevel=0.24)

    # 3 sculpted overlapping beveled granite carapace armor shields across hunched back & shoulders
    _carapace_shield(-0.18, 0.14, 0.89, 0.82, 0.36, 0.42, 0.25, 0.29, 0.056, 84.0, 10, "granite_hi", "granite", "granite_dk", embed=0.065)
    _carapace_shield(0.06, 0.29, 0.82, 0.66, 0.41, 0.41, 0.28, 0.28, 0.052, 82.0, 10, "granite_hi", "granite", "granite_dk", embed=0.065)
    _carapace_shield(0.20, 0.39, 0.68, 0.48, 0.39, 0.34, 0.27, 0.24, 0.048, 78.0, 10, "granite", "granite", "granite_dk", embed=0.060)

    # Broad overlapping shoulder, flank & thigh stone armor plates
    for side in (1, -1):
        sh_upper = [
            Vector((0.18 * side, -0.18, 0.92)),
            Vector((0.46 * side, -0.10, 0.86)),
            Vector((0.45 * side, 0.14, 0.74)),
            Vector((0.18 * side, 0.10, 0.80)),
        ]
        body.bevel_plate(sh_upper, Vector((0.0, 0.0, -0.086)), "granite_hi", "granite_dk", "granite", bevel=0.24)
        sh_lower = [
            Vector((0.25 * side, -0.16, 0.78)),
            Vector((0.50 * side, -0.06, 0.71)),
            Vector((0.46 * side, 0.12, 0.61)),
            Vector((0.23 * side, 0.06, 0.68)),
        ]
        body.bevel_plate(sh_lower, Vector((0.0, 0.0, -0.066)), "granite", "granite_dk", "granite_hi", bevel=0.24)
        hip_plate = [
            Vector((0.22 * side, -0.12, 0.54)),
            Vector((0.43 * side, -0.04, 0.47)),
            Vector((0.42 * side, 0.18, 0.36)),
            Vector((0.22 * side, 0.14, 0.40)),
        ]
        body.bevel_plate(hip_plate, Vector((0.0, 0.0, -0.105)), "granite_hi", "granite_dk", "granite", bevel=0.24)

    # Bold chiseled faceted dorsal back spine spikes along hunched spine
    dorsal_spikes = [
        ((0.0, -0.04, 0.92), (0.0, 0.12, 1.15), 0.082, "granite_hi"),
        ((0.0, 0.08, 0.82), (0.0, 0.29, 1.06), 0.094, "granite_hi"),
        ((0.0, 0.18, 0.68), (0.0, 0.42, 0.90), 0.092, "granite"),
        ((0.0, 0.25, 0.52), (0.0, 0.48, 0.71), 0.082, "granite_hi"),
        ((0.0, 0.28, 0.38), (0.0, 0.49, 0.52), 0.072, "granite"),
    ]
    for sb, st, sr, sp_pal in dorsal_spikes:
        body.cone(sb, st, sr, sp_pal, segs=5)

    # --- HEAVY SEGMENTED STRIPED ARMORED TAIL (Tail1 parented to Body!) ---
    # Built as clean continuous lofted segments with stepped ridge bands (zero z-fighting collars)
    body.tag = "tail1"
    body.mat_kind = "matte"
    t1_pts = [
        ((0.0, 0.18, 0.37), 0.230, 0.222, "granite_dk"),
        ((0.0, 0.30, 0.35), 0.215, 0.208, "granite"),
        ((0.0, 0.36, 0.34), 0.224, 0.216, "granite_dk"),
        ((0.0, 0.44, 0.34), 0.194, 0.188, "granite"),
        ((0.0, 0.52, 0.34), 0.202, 0.194, "granite_dk"),
        ((0.0, 0.60, 0.35), 0.174, 0.168, "granite"),
        ((0.0, 0.67, 0.37), 0.166, 0.160, "granite_dk"),
    ]
    t1_rings = []
    for idx_t, (pt, rx, ry, _p) in enumerate(t1_pts):
        pos = Vector(pt)
        tan = Vector(t1_pts[min(idx_t + 1, len(t1_pts) - 1)][0]) - Vector(t1_pts[max(idx_t - 1, 0)][0])
        u_t, v_t = core.ortho_frame(tan, Vector((0, 0, 1)))
        t1_rings.append(core.axis_ring(pos, u_t, v_t, rx, ry, 12))
    body.loft(t1_rings, lambda k, _i: t1_pts[k][3], closed=True, cap_start="granite_dk", cap_end="granite_dk")
    body.cone((0.0, 0.42, 0.46), (0.0, 0.53, 0.68), 0.068, "granite_hi", segs=5)

    body.tag = "tail2"
    t2_pts = [
        ((0.0, 0.63, 0.36), 0.168, 0.162, "granite_dk"),
        ((0.0, 0.74, 0.39), 0.146, 0.140, "granite"),
        ((0.0, 0.82, 0.43), 0.150, 0.144, "granite_dk"),
        ((0.0, 0.92, 0.48), 0.112, 0.108, "granite"),
        ((0.0, 1.00, 0.53), 0.110, 0.106, "granite_dk"),
        ((0.0, 1.12, 0.61), 0.036, 0.034, "granite_hi"),
    ]
    t2_rings = []
    for idx_t, (pt, rx, ry, _p) in enumerate(t2_pts):
        pos = Vector(pt)
        tan = Vector(t2_pts[min(idx_t + 1, len(t2_pts) - 1)][0]) - Vector(t2_pts[max(idx_t - 1, 0)][0])
        u_t, v_t = core.ortho_frame(tan, Vector((0, 0, 1)))
        t2_rings.append(core.axis_ring(pos, u_t, v_t, rx, ry, 12))
    body.loft(t2_rings, lambda k, _i: t2_pts[k][3], closed=True, cap_start="granite_dk", cap_end="granite_hi")
    body.cone((0.0, 0.80, 0.51), (0.0, 0.91, 0.71), 0.056, "granite_hi", segs=5)
    body.cone((0.0, 0.98, 0.58), (0.0, 1.11, 0.73), 0.044, "granite_hi", segs=5)

    # --- MUSCULAR 3-CLAWED KAIJU ARMS ---
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.mat_kind = "matte"
        body.sphere((0.33 * side, -0.08, 0.78), 0.145, 0.140, 0.132, "granite", segs=10, rings=6)
        body.limb(
            [
                ((0.33 * side, -0.08, 0.78), 0.125, 0.122),
                ((0.46 * side, -0.14, 0.63), 0.106, 0.104),
                ((0.42 * side, -0.31, 0.59), 0.092, 0.090),
            ],
            "granite_hi",
            segs=10,
            cap_start="granite",
            cap_end="granite_dk",
            smooth_path=True,
        )
        # Faceted forearm armor shield
        arm_guard = [
            Vector((0.41 * side, -0.16, 0.68)),
            Vector((0.50 * side, -0.14, 0.63)),
            Vector((0.47 * side, -0.30, 0.59)),
            Vector((0.39 * side, -0.28, 0.63)),
        ]
        body.bevel_plate(arm_guard, Vector((0.03 * side, 0.0, 0.04)), "granite_hi", "granite_dk", "granite", bevel=0.22)
        body.mat_kind = "gloss"
        body.sculpted_claw_hand(
            (0.42 * side, -0.31, 0.59),
            (-0.16 * side, -1.0, -0.12),
            (0.0, 0.22, 1.0),
            (side, -0.16 * side, 0.0),
            0.098,
            "granite",
            "claw",
            fingers=3,
        )

    # --- MUSCULAR KAIJU LEGS WITH TAPERED ARMORED THIGHS, BEVELED KNEE PLATES & 3 IVORY WEDGE TOES ---
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.mat_kind = "matte"
        lx = 0.270 * side
        # Heavy muscular hip/thigh haunch flaring cleanly out from the pelvis
        body.sphere((lx * 0.86, 0.015, 0.395), 0.188, 0.196, 0.172, "granite", segs=12, rings=6)
        body.limb(
            [
                ((lx * 0.86, 0.015, 0.405), 0.180, 0.186),
                ((lx * 1.04, -0.015, 0.320), 0.168, 0.174),
                ((lx * 1.05, -0.052, 0.225), 0.146, 0.152),
                ((lx * 0.99, -0.025, 0.110), 0.122, 0.130),
                ((lx * 0.98, -0.030, 0.024), 0.126, 0.136),
            ],
            "granite",
            segs=10,
            cap_start="granite",
            cap_end="granite_dk",
            smooth_path=True,
        )
        # Sculpted faceted outer thigh armor plate & beveled forward knee shield
        thigh_plate = [
            Vector((lx * 0.96, -0.115, 0.415)),
            Vector((lx * 1.18, -0.055, 0.380)),
            Vector((lx * 1.17, 0.085, 0.295)),
            Vector((lx * 0.96, 0.075, 0.305)),
        ]
        body.bevel_plate(thigh_plate, Vector((-0.055 * side, 0.0, -0.030)), "granite_hi", "granite_dk", "granite", bevel=0.24)
        knee_plate = [
            Vector((lx - 0.095, -0.185, 0.295)),
            Vector((lx + 0.095, -0.185, 0.295)),
            Vector((lx + 0.078, -0.172, 0.175)),
            Vector((lx - 0.078, -0.172, 0.175)),
        ]
        body.bevel_plate(knee_plate, Vector((0.0, 0.070, 0.015)), "granite_hi", "granite_dk", "granite", bevel=0.24)
        # Broad grounded foot pad & faceted shin armor
        body.cone((lx * 0.98, -0.035, 0.008), (lx * 0.98, -0.035, 0.072), 0.146, "granite_dk", segs=10, r_tip=0.128)
        shin_guard = [
            Vector((lx - 0.072, -0.150, 0.180)),
            Vector((lx + 0.072, -0.150, 0.180)),
            Vector((lx + 0.064, -0.152, 0.085)),
            Vector((lx - 0.064, -0.152, 0.085)),
        ]
        body.bevel_plate(shin_guard, Vector((0.0, 0.058, 0.0)), "granite", "granite_dk", "granite_dk", bevel=0.22)
        # 3 bold sculpted ivory wedge claws per stomping foot
        body.mat_kind = "gloss"
        for tx_off, ty_off, tw in ((-0.072, 0.012, 0.030), (0.0, -0.012, 0.036), (0.072, 0.012, 0.030)):
            tcx = lx * 0.98 + tx_off
            tcy = -0.155 + ty_off
            toe_rings = [
                [
                    Vector((tcx - tw, tcy + 0.038, 0.010)),
                    Vector((tcx + tw, tcy + 0.038, 0.010)),
                    Vector((tcx + tw * 0.85, tcy + 0.038, 0.072)),
                    Vector((tcx - tw * 0.85, tcy + 0.038, 0.072)),
                ],
                [
                    Vector((tcx - tw * 0.82, tcy - 0.024, 0.008)),
                    Vector((tcx + tw * 0.82, tcy - 0.024, 0.008)),
                    Vector((tcx + tw * 0.55, tcy - 0.024, 0.052)),
                    Vector((tcx - tw * 0.55, tcy - 0.024, 0.052)),
                ],
                [
                    Vector((tcx - tw * 0.42, tcy - 0.072, 0.010)),
                    Vector((tcx + tw * 0.42, tcy - 0.072, 0.010)),
                    Vector((tcx + tw * 0.22, tcy - 0.060, 0.028)),
                    Vector((tcx - tw * 0.22, tcy - 0.060, 0.028)),
                ],
            ]
            body.loft(toe_rings, lambda k, _i: "claw" if k >= 1 else "horn_ivory_dk", closed=True, cap_start="granite_dk", cap_end="claw")

    core.finalize(body, mat_pal, col, seed=1802, jitter=0.018, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.02, 0.26), (0.0, 0.01, 0.42)),
        ("Body", "Root", (0.0, 0.01, 0.42), (0.0, -0.14, 0.94)),
        ("Head", "Body", (0.0, -0.15, 0.96), (0.0, -0.18, 1.26)),
        ("Tail1", "Body", (0.0, 0.20, 0.37), (0.0, 0.66, 0.36)),
        ("Tail2", "Tail1", (0.0, 0.66, 0.36), (0.0, 1.10, 0.59)),
        ("Arm.L", "Body", (0.33, -0.08, 0.78), (0.42, -0.31, 0.59)),
        ("Arm.R", "Body", (-0.33, -0.08, 0.78), (-0.42, -0.31, 0.59)),
        ("Leg.L", "Root", (0.265, 0.0, 0.39), (0.265, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.265, 0.0, 0.39), (-0.265, -0.04, 0.02)),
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
        ortho_scale=2.04,
        face_target=(head_c[0], head_c[1] - head_r[1], head_c[2]),
        face_ortho=0.50,
    )


# ======================================================================================
# ======================================================================================
# 6. ABRAJOE (#063 Abra) — floating cross-legged meditating golden psychic fox-sloth
# ======================================================================================
def build_abrajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "gold": "#f2ca38",
        "gold_hi": "#ffe46c",
        "gold_dk": "#c4961a",
        "armor": "#744724",
        "armor_hi": "#986138",
        "armor_dk": "#4b2b12",
        "ear_tan": "#cca25e",
        "nail": "#f7f2e0",
    }
    tags = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]
    head_c = (0.0, -0.105, 0.775)
    head_r = (0.172, 0.166, 0.148)
    col, mat_pal, body = _setup_sculpted_creature(
        "Abrajoe",
        pal,
        tags,
        head_c=head_c,
        head_r=head_r,
        seed=1901,
        head_pal="gold",
        rim_pal=None,
        face_scale=(0.78, 0.74),
        segs=18,
        rings=10,
        rim_width=0.008,
        protrude=0.007,
        mat_kind="body",
    )

    # Sleek golden fox cranium (matching v45 psyjoe craft): tapered snout below Joe's chin,
    # smooth integrated brow dome, swept cheek tufts, and tall pointed 5-sided fox ears
    body.tag = "head"
    snout_pts = [
        (Vector((0.0, -0.138, 0.674)), 0.098, 0.044),
        (Vector((0.0, -0.204, 0.658)), 0.072, 0.036),
        (Vector((0.0, -0.262, 0.646)), 0.042, 0.022),
        (Vector((0.0, -0.306, 0.638)), 0.015, 0.011),
    ]
    body.limb(
        snout_pts,
        lambda k, _i: "gold_hi" if k >= 2 else "gold",
        segs=10,
        cap_start="gold_dk",
        cap_end="gold_hi",
        up_hint=Vector((0, 0, 1)),
        smooth_path=True,
    )
    # Smooth sculpted supraorbital fox brow arch tucked cleanly into cranium (no dorsal fin)
    brow_rings = [
        [
            Vector((-0.078, -0.220, 0.850)),
            Vector((0.000, -0.236, 0.862)),
            Vector((0.078, -0.220, 0.850)),
            Vector((0.000, -0.168, 0.834)),
        ],
        [
            Vector((-0.066, -0.168, 0.884)),
            Vector((0.000, -0.184, 0.896)),
            Vector((0.066, -0.168, 0.884)),
            Vector((0.000, -0.114, 0.866)),
        ],
        [
            Vector((-0.044, -0.105, 0.890)),
            Vector((0.000, -0.120, 0.900)),
            Vector((0.044, -0.105, 0.890)),
            Vector((0.000, -0.062, 0.874)),
        ],
    ]
    body.loft(brow_rings, lambda _k, i: "gold_hi" if i in (0, 1) else "gold", closed=True, cap_start="gold", cap_end="gold_dk")

    # Tall pointed 5-sided golden fox ears & swept cheek tufts built on +X and mirrored cleanly to -X
    ear_stations_pos = [
        (Vector((0.084, -0.068, 0.818)), 0.068, 0.046),
        (Vector((0.136, -0.022, 0.918)), 0.066, 0.040),
        (Vector((0.194, 0.032, 1.022)), 0.048, 0.028),
        (Vector((0.246, 0.082, 1.114)), 0.026, 0.016),
        (Vector((0.282, 0.118, 1.178)), 0.008, 0.006),
    ]
    ear_rings_pos = []
    ne = len(ear_stations_pos)
    for ke, (epos, rw, rt) in enumerate(ear_stations_pos):
        etan = ear_stations_pos[min(ke + 1, ne - 1)][0] - ear_stations_pos[max(ke - 1, 0)][0]
        eu, ev = core.ortho_frame(etan, Vector((0.0, -1.0, 0.0)))
        ear_rings_pos.append(
            [
                epos + eu * rw,
                epos + eu * (rw * 0.42) + ev * (rt * 0.95),
                epos - eu * (rw * 0.42) + ev * (rt * 0.95),
                epos - eu * rw,
                epos - ev * (rt * 0.52),
            ]
        )

    for side in (1, -1):
        # Swept faceted fox-cheek fur tufts hugging lower temples cleanly (psyjoe style)
        for z_ck, y_ck, tip_off, w_ck in (
            (0.768, -0.088, Vector((0.118 * side, 0.056, 0.024)), 0.056),
            (0.722, -0.098, Vector((0.136 * side, 0.048, -0.008)), 0.062),
            (0.684, -0.088, Vector((0.106 * side, 0.044, -0.032)), 0.050),
        ):
            b_ck = Vector((0.108 * side, y_ck, z_ck))
            _add_curved_blade(
                body,
                b_ck,
                b_ck + tip_off * 0.52,
                b_ck + tip_off,
                w_ck,
                w_ck * 0.58,
                0.020,
                "gold_hi",
                "gold_dk",
                up_hint=Vector((0, -1, 0.15)),
            )

        # Outer golden fox ear deeply seated inside cranium (exact L/R mirror)
        if side == 1:
            e_rings = ear_rings_pos
            e_pal = lambda k, i: "gold_hi" if (i == 4 or k >= 3) else ("gold_dk" if i in (1, 2) else "gold")
        else:
            e_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in ear_rings_pos]
            e_pal = lambda k, i: "gold_hi" if (((5 - 2 - i) % 5) == 4 or k >= 3) else ("gold_dk" if ((5 - 2 - i) % 5) in (1, 2) else "gold")
        evr = body.loft(e_rings, e_pal, closed=True, cap_start="gold_dk")
        body.fan(evr[-1], Vector((0.298 * side, 0.134, 1.210)), "gold_hi")

        # Crisp beveled chocolate-tan inner ear triangle cleanly visible on front face
        inner_ear_plate = [
            Vector((0.088 * side, -0.104, 0.844)),
            Vector((0.146 * side, -0.094, 0.860)),
            Vector((0.236 * side, 0.032, 1.096)),
            Vector((0.160 * side, -0.024, 0.980)),
        ]
        body.bevel_plate(inner_ear_plate, Vector((0.0, 0.032, -0.012)), "armor", "armor_dk", "gold_hi", bevel=0.20)

    # Sleek hunched-forward golden psychic torso + angular chocolate-brown shoulder, chest & pelvis armor
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.32, 0.022, 0.122, 0.102, 0.110),
            (0.39, 0.008, 0.120, 0.102, 0.110),
            (0.47, -0.012, 0.134, 0.114, 0.120),
            (0.55, -0.034, 0.156, 0.126, 0.132),
            (0.63, -0.058, 0.150, 0.122, 0.128),
            (0.69, -0.078, 0.108, 0.092, 0.098),
            (0.735, -0.096, 0.080, 0.074, 0.080),
        ],
        pf=0.92,
        pb=1.02,
    )
    body.loft(
        [torso_sec.ring(z, 18) for z in torso_sec.z],
        lambda k, i: (
            "armor"
            if k in (0, 4, 5)
            else ("armor_dk" if k == 3 else ("gold_dk" if i in (8, 9) else "gold"))
        ),
        closed=True,
        cap_start="armor_dk",
        cap_end="armor_dk",
    )

    # Sculpted angular chocolate-brown collar, chest breastplate & V-sternum shield (matching psyjoe!)
    body.rounded_belt_or_collar((0.0, -0.068, 0.678), 0.126, 0.110, 0.036, "armor_dk", "armor", segs=14)
    chest_plate = [
        Vector((-0.138, -0.140, 0.648)),
        Vector((0.000, -0.178, 0.658)),
        Vector((0.138, -0.140, 0.648)),
        Vector((0.134, -0.136, 0.548)),
        Vector((0.078, -0.134, 0.486)),
        Vector((0.000, -0.152, 0.464)),
        Vector((-0.078, -0.134, 0.486)),
        Vector((-0.134, -0.136, 0.548)),
    ]
    body.bevel_plate(chest_plate, Vector((0.0, 0.088, 0.014)), "armor", "armor_dk", "armor_dk", bevel=0.24)
    body.bevel_plate(
        [
            Vector((-0.088, -0.154, 0.628)),
            Vector((0.000, -0.184, 0.638)),
            Vector((0.088, -0.154, 0.628)),
            Vector((0.068, -0.148, 0.542)),
            Vector((0.000, -0.164, 0.506)),
            Vector((-0.068, -0.148, 0.542)),
        ],
        Vector((0.0, 0.048, 0.0)),
        "armor_hi",
        "armor_dk",
        "armor",
        bevel=0.22,
    )

    # Angular chocolate-brown pelvis/hip armor girdle & flush front pelvic shield plate
    body.rounded_belt_or_collar((0.0, 0.012, 0.352), 0.130, 0.110, 0.044, "armor_dk", "armor", segs=14)
    pelvis_plate = [
        Vector((-0.086, -0.088, 0.368)),
        Vector((0.000, -0.106, 0.376)),
        Vector((0.086, -0.088, 0.368)),
        Vector((0.064, -0.082, 0.312)),
        Vector((0.000, -0.092, 0.284)),
        Vector((-0.064, -0.082, 0.312)),
    ]
    body.bevel_plate(pelvis_plate, Vector((0.0, 0.072, 0.012)), "armor", "armor_dk", "armor_hi", bevel=0.22)

    # Form-fitting sculpted chocolate-brown shoulder pauldrons built on +X and mirrored cleanly to -X
    pauldron_rings_pos = []
    for cx, cy, cz, rx, rz in (
        (0.118, -0.048, 0.648, 0.064, 0.044),
        (0.174, -0.040, 0.632, 0.082, 0.052),
        (0.224, -0.028, 0.602, 0.072, 0.044),
        (0.254, -0.018, 0.562, 0.040, 0.026),
    ):
        pauldron_rings_pos.append(
            [
                Vector((cx, cy - rx * 0.85, cz)),
                Vector((cx + 0.016, cy - rx * 0.35, cz + rz * 0.85)),
                Vector((cx, cy + rx * 0.45, cz + rz)),
                Vector((cx - 0.012, cy + rx * 0.92, cz + rz * 0.25)),
                Vector((cx, cy + rx * 0.72, cz - rz * 0.55)),
                Vector((cx, cy - rx * 0.45, cz - rz * 0.65)),
            ]
        )
    for side in (1, -1):
        body.sphere((0.145 * side, -0.040, 0.612), 0.062, 0.060, 0.056, "armor_dk", segs=8, rings=5)
        if side == 1:
            p_rings = pauldron_rings_pos
            p_pal = lambda _k, i: "armor_hi" if i in (1, 2) else ("armor_dk" if i in (4, 5) else "armor")
        else:
            p_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in pauldron_rings_pos]
            p_pal = lambda _k, i: "armor_hi" if ((6 - 2 - i) % 6) in (1, 2) else ("armor_dk" if ((6 - 2 - i) % 6) in (4, 5) else "armor")
        body.loft(p_rings, p_pal, closed=True, cap_start="armor_dk", cap_end="armor")

    # Thick chocolate-brown-banded tapered fox tail sweeping gracefully backward & upward
    body.tag = "tail"
    tail_ctrl = [
        (Vector((0.0, 0.088, 0.345)), 0.086, 0.086),
        (Vector((0.0, 0.265, 0.295)), 0.128, 0.124),
        (Vector((0.0, 0.445, 0.348)), 0.138, 0.132),
        (Vector((0.0, 0.545, 0.492)), 0.120, 0.114),
        (Vector((0.0, 0.535, 0.658)), 0.088, 0.084),
        (Vector((0.0, 0.450, 0.768)), 0.054, 0.052),
        (Vector((0.0, 0.362, 0.816)), 0.026, 0.026),
        (Vector((0.0, 0.292, 0.822)), 0.010, 0.010),
    ]
    t_pts = core.catmull([p for p, _rx, _ry in tail_ctrl], samples=2)
    t_rads = core.catmull([Vector((rx, ry, 0.0)) for _p, rx, ry in tail_ctrl], samples=2)
    tail_rings = []
    mt = len(t_pts)
    for kt, (pos, rr) in enumerate(zip(t_pts, t_rads)):
        tan = t_pts[min(kt + 1, mt - 1)] - t_pts[max(kt - 1, 0)]
        u, v = core.ortho_frame(tan, Vector((1, 0, 0)))
        tail_rings.append(core.axis_ring(pos, u, v, max(0.010, rr.x), max(0.010, rr.y), 14))
    body.loft(
        tail_rings,
        lambda k, _i: "armor_dk" if k in (5, 8) else ("armor" if k in (6, 7) else ("gold_hi" if k >= 11 else "gold")),
        closed=True,
        cap_start="gold_dk",
        cap_end="gold_hi",
    )

    # Dainty tucked meditating arms & 3-clawed paws poised calmly in front of chest/lap (strictly L/R symmetric!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.162 * side, -0.042, 0.595), 0.044, 0.044),
                ((0.228 * side, -0.056, 0.492), 0.036, 0.036),
                ((0.186 * side, -0.132, 0.452), 0.034, 0.034),
                ((0.104 * side, -0.206, 0.456), 0.028, 0.028),
            ],
            "gold_hi",
            segs=10,
            cap_start="armor",
            cap_end="gold",
            smooth_path=True,
        )
        body.sphere((0.224 * side, -0.062, 0.486), 0.038, 0.038, 0.036, "gold", segs=8, rings=4)
        body.sculpted_claw_hand(
            (0.104 * side, -0.206, 0.456),
            (-0.55 * side, -0.78, -0.26),
            (0.0, 0.30, 0.95),
            (side, -0.25, 0.0),
            0.032,
            "gold_hi",
            "nail",
            fingers=3,
        )

    # Cross-legged meditative hind legs hovering cleanly above Z=0 (strictly L/R symmetric lotus pose!)
    leg_ctrl_pos = [
        ((0.104, 0.014, 0.342), 0.068, 0.068),
        ((0.214, -0.050, 0.332), 0.064, 0.064),
        ((0.244, -0.108, 0.285), 0.052, 0.054),
        ((0.158, -0.168, 0.228), 0.044, 0.046),
        ((0.072, -0.186, 0.194), 0.036, 0.038),
    ]
    l_pts_base = core.catmull([Vector(p) for p, _rx, _ry in leg_ctrl_pos], samples=3)
    l_rads_base = core.catmull([Vector((rx, ry, 0.0)) for _p, rx, ry in leg_ctrl_pos], samples=3)
    leg_rings_pos = []
    nl = len(l_pts_base)
    for kl, (pos, rr) in enumerate(zip(l_pts_base, l_rads_base)):
        tan = l_pts_base[min(kl + 1, nl - 1)] - l_pts_base[max(kl - 1, 0)]
        u, v = core.ortho_frame(tan, Vector((0, 0, 1)))
        leg_rings_pos.append(core.axis_ring(pos, u, v, max(0.01, rr.x), max(0.01, rr.y), 10))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.100 * side, 0.014, 0.342), 0.074, 0.074, 0.070, "armor_dk", segs=8, rings=5)
        body.tag = tag
        if side == 1:
            l_rings = leg_rings_pos
        else:
            l_rings = [[Vector((-p.x, p.y, p.z)) for p in r][::-1] for r in leg_rings_pos]
        body.loft(l_rings, lambda k, _i: "gold_hi" if 4 <= k <= 9 else "gold", closed=True, cap_start="gold_dk", cap_end="gold_dk")
        body.sphere((0.242 * side, -0.106, 0.285), 0.056, 0.056, 0.054, "gold_hi", segs=8, rings=5)

        # Dainty 3-clawed lotus feet tucked inward symmetrically (hovering cleanly around Z=0.14..0.20)
        foot_c = Vector((0.068 * side, -0.186, 0.192))
        body.sphere(foot_c, 0.038, 0.044, 0.032, "gold", segs=8, rings=5)
        for toe_dx, toe_dy, toe_dz in (
            (-0.042 * side, -0.040, -0.022),
            (-0.026 * side, -0.068, -0.026),
            (-0.004 * side, -0.078, -0.022),
        ):
            tb = foot_c + Vector((toe_dx * 0.25, toe_dy * 0.25, 0.0))
            tm = foot_c + Vector((toe_dx * 0.72, toe_dy * 0.72, toe_dz * 0.60))
            tt = foot_c + Vector((toe_dx * 1.12, toe_dy * 1.12, toe_dz * 1.12))
            body.limb([(tb, 0.015, 0.014), (tm, 0.012, 0.012)], "gold_hi", segs=6, cap_start="gold", up_hint=Vector((0, 0, 1)))
            body.cone(tm, tt, 0.012, "nail", segs=5)
        body.cone(foot_c + Vector((0.014 * side, 0.012, 0.0)), foot_c + Vector((0.042 * side, 0.048, -0.022)), 0.013, "nail", segs=5)

    core.finalize(body, mat_pal, col, seed=1902, jitter=0.026, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.26), (0.0, 0.0, 0.36)),
        ("Body", "Root", (0.0, 0.0, 0.36), (0.0, -0.07, 0.68)),
        ("Head", "Body", (0.0, -0.07, 0.68), (0.0, -0.105, 0.94)),
        ("Tail", "Body", (0.0, 0.088, 0.345), (0.0, 0.52, 0.72)),
        ("Arm.L", "Body", (0.162, -0.042, 0.595), (0.104, -0.206, 0.456)),
        ("Arm.R", "Body", (-0.162, -0.042, 0.595), (-0.104, -0.206, 0.456)),
        ("Leg.L", "Root", (0.104, 0.014, 0.342), (0.072, -0.186, 0.194)),
        ("Leg.R", "Root", (-0.104, 0.014, 0.342), (-0.072, -0.186, 0.194)),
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
                "Body": [((1, 0, 0), 5 * s), ((0, 0, 1), 4 * c)],
                "Head": [((1, 0, 0), -6 * s), ((0, 0, 1), 8 * c)],
                "Arm.L": [((0, 1, 0), 10 * s), ((1, 0, 0), 6 * c)],
                "Arm.R": [((0, 1, 0), -10 * s), ((1, 0, 0), 6 * c)],
                "Leg.L": [((1, 0, 0), 6 * s)],
                "Leg.R": [((1, 0, 0), -6 * s)],
                "Tail": [((0, 0, 1), 16 * s), ((1, 0, 0), 8 * c)],
            },
            (0, 0, 0.045 * s + 0.045),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 10), ((0, 1, 0), 5 * s)],
                "Head": [((1, 0, 0), -8)],
                "Leg.L": [((1, 0, 0), 8 * s), ((0, 1, 0), 4 * c)],
                "Leg.R": [((1, 0, 0), -8 * s), ((0, 1, 0), -4 * c)],
                "Arm.L": [((1, 0, 0), 8 * c)],
                "Arm.R": [((1, 0, 0), -8 * c)],
                "Tail": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.055 + 0.028 * c),
        )

    def attack(t):
        if t < 0.34:
            w = math.sin(math.pi * 0.5 * (t / 0.34))
            return (
                {
                    "Body": [((1, 0, 0), -12 * w)],
                    "Head": [((1, 0, 0), -8 * w)],
                    "Arm.L": [((0, 1, 0), -30 * w), ((1, 0, 0), -16 * w)],
                    "Arm.R": [((0, 1, 0), 30 * w), ((1, 0, 0), -16 * w)],
                    "Tail": [((1, 0, 0), -14 * w)],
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
                "Arm.L": [((0, 1, 0), -30 * blend), ((1, 0, 0), -16 * blend + 40 * s)],
                "Arm.R": [((0, 1, 0), 30 * blend), ((1, 0, 0), -16 * blend + 40 * s)],
                "Tail": [((1, 0, 0), -14 * blend + 22 * s)],
            },
            (0, -0.18 * s + 0.04 * blend, 0.06 * s + 0.04 * blend),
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
            (0, 0.12 * p, 0.03 * p),
        )

    bake_and_finish(
        "abrajoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.60,
        ortho_scale=1.52,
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
