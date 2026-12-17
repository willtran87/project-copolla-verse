"""Build and export Batch B of the 6 Gen 1 Title Screen Joe-faced creatures in Blender 5.1.

Creatures:
  1. gastlyjoe    (#092 Gastly)    ~1.05 m floating charcoal-indigo orb with emissive spectral gas tendrils & hover wisps
  2. dittojoe     (#132 Ditto)     ~0.72 m glossy squishy lavender-pink undulating slime blob grounded flat at Z=0
  3. pidgeottojoe (#017 Pidgeotto) ~1.24 m proud brown-and-cream raptor with crimson crest, layered wings & banded tail
  4. onixjoe      (#095 Onix)      ~1.66 m S-curving chain of 9 chiseled faceted stone boulders with tall glossy forehead horn
  5. ponytajoe    (#077 Ponyta)    ~1.24 m sleek cream-white flame horse quadruped with glossy hooves & emissive blazing mane/tail
  6. magikarpjoe  (#129 Magikarp)  ~1.00 m plump orange-red scaled fish poised over glossy splash with golden crown & barbels

Every creature wears Joe's exact 1024px face via `joe_face.py`, faces -Y, is grounded at Z=0,
and exports 4 NLA clips in exact order: Idle, Walk, Attack, Hit.
"""

from __future__ import annotations

import math
import os
import sys

from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402
from blender.build_creatures import _add_curved_blade, bake_and_finish, make_w_dict  # noqa: E402
from blender.build_creatures_ext import (  # noqa: E402
    add_hover_stones,
    add_quad_leg,
    setup_creature,
)


def _add_faceted_boulder(
    part: core.Part,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    pal_main: str,
    pal_accent: str,
    pal_crag: str,
    crag_dir: tuple[float, float, float] = (0.0, 0.0, 1.0),
):
    """Build a chiseled faceted stone boulder with layered rock crags."""
    cx, cy, cz = center
    rx, ry, rz = radii
    part.sphere(center, rx, ry, rz, pal_main, segs=8, rings=4)
    dx, dy, dz = crag_dir
    part.octa(
        (cx + dx * rx * 0.34, cy + dy * ry * 0.34, cz + dz * rz * 0.34),
        rx * 0.68,
        ry * 0.66,
        rz * 0.68,
        pal_accent,
    )
    # Secondary asymmetric crag facet on opposite lower flank for chiseled mineral planes
    part.octa(
        (cx - dx * rx * 0.28, cy + abs(dy) * ry * 0.22, cz - dz * rz * 0.24),
        rx * 0.52,
        ry * 0.50,
        rz * 0.48,
        pal_crag,
    )


def _add_flame_tuft(
    body: core.Part,
    base: tuple[float, float, float],
    tip: tuple[float, float, float],
    radius: float,
    pal_out: str,
    pal_mid: str,
    pal_in: str,
    segs: int = 5,
    curl: float = 0.08,
):
    """Build a rich S-curved multi-layered emissive flame wave with outer, mid, and golden core tongues (zero detached sparks)."""
    b = Vector(base)
    t = Vector(tip)
    dir_v = t - b
    mid_pt = b.lerp(t, 0.48) + Vector((0.0, -curl * 0.55, curl))
    _add_curved_blade(body, b, mid_pt, t, radius * 1.9, radius * 2.1, radius * 0.55, pal_out, pal_mid, up_hint=Vector((0, -1, 0)))
    body.fur_plume(b, mid_pt + Vector((0.0, curl * 0.25, 0.015)), t, radius * 1.55, radius * 1.35, pal_out, pal_mid, segs=segs)
    mid_b = b + Vector((radius * 0.20, -0.016, 0.010))
    mid_m = b + dir_v * 0.44 + Vector((radius * 0.30, -curl * 0.45, curl * 0.85))
    mid_t = b + dir_v * 0.84 + Vector((radius * 0.32, 0.012, 0.016))
    _add_curved_blade(body, mid_b, mid_m, mid_t, radius * 1.4, radius * 1.5, radius * 0.42, pal_mid, pal_in, up_hint=Vector((0, -1, 0)))
    in_b = b + Vector((-radius * 0.16, -0.020, 0.012))
    in_m = b + dir_v * 0.38 + Vector((-radius * 0.22, -curl * 0.40, curl * 0.70))
    in_t = b + dir_v * 0.72 + Vector((-radius * 0.20, 0.008, 0.010))
    body.fur_plume(in_b, in_m, in_t, radius * 1.15, radius * 0.95, pal_in, pal_in, segs=5)


# ======================================================================================
# 1. GASTLYJOE (#092 Gastly) — floating shadow orb + halo of emissive spectral gas
# ======================================================================================
def build_gastlyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "charcoal": "#1e182b",
        "charcoal_dk": "#110d1b",
        "gas_violet": "#3e2763",
        "gas_orchid": "#573980",
        "gas_magenta": "#724a94",
        "wisp_glow": "#8e68ab",
    }
    tags = ["root", "body", "head", "gas_a", "gas_b", "wisps"]
    orb_c = (0.0, 0.04, 0.62)
    orb_r = (0.282, 0.282, 0.282)
    head_c = (0.0, orb_c[1] - orb_r[1], orb_c[2])
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Gastlyjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Gastlyjoe_Face")

    body = core.Part("Gastlyjoe_Body")
    body.tag = "head"
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Gastlyjoe_Face",
        center=orb_c,
        radius_xyz=orb_r,
        face_scale=(0.82, 0.80),
        bone_tag="head",
        rim_part=body,
        rim_pal="charcoal_dk",
        rim_width=0.016,
        protrude=0.009,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=201,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Crisp faceted dark charcoal-indigo spherical core (flush Joe face, zero snowman protrusion)
    body.tag = "body"
    body.sphere(orb_c, orb_r[0], orb_r[1], orb_r[2], "charcoal", segs=14, rings=8)
    body.sphere((0.0, 0.14, 0.63), 0.245, 0.225, 0.245, "charcoal_dk", segs=10, rings=6)

    # Lush volumetric 3D cloud of overlapping swirling faceted purple-violet & indigo gas spheres/plumes
    # blooming organically behind, above, and around Gastly (zero 2D cutout star, zero bottom teardrops!).
    inner_cloud = [
        (0.00, 0.24, 0.72, 0.20, 0.17, 0.20, "charcoal_dk"),
        (0.21, 0.18, 0.70, 0.17, 0.15, 0.17, "gas_violet"),
        (-0.21, 0.18, 0.70, 0.17, 0.15, 0.17, "gas_violet"),
        (0.25, 0.17, 0.52, 0.16, 0.14, 0.16, "gas_orchid"),
        (-0.25, 0.17, 0.52, 0.16, 0.14, 0.16, "gas_orchid"),
        (0.00, 0.24, 0.43, 0.18, 0.16, 0.15, "charcoal_dk"),
        (0.14, 0.22, 0.85, 0.15, 0.14, 0.15, "gas_violet"),
        (-0.14, 0.22, 0.85, 0.15, 0.14, 0.15, "gas_violet"),
        (0.00, 0.27, 0.62, 0.23, 0.18, 0.22, "gas_violet"),
    ]
    for idx, (ox, oy, oz, rx, ry, rz, pk) in enumerate(inner_cloud):
        body.tag = "gas_a" if idx % 2 == 0 else "gas_b"
        body.sphere((ox, oy, oz), rx, ry, rz, pk, segs=9, rings=5)

    # Outer billowing 3D cloud lobes + softly curled volumetric smoke plumes with varied Y depth
    n_lobes = 14
    for i in range(n_lobes):
        body.tag = "gas_a" if i % 2 == 0 else "gas_b"
        ang = 2.0 * math.pi * i / n_lobes + 0.14
        ca, sa = math.cos(ang), math.sin(ang)
        ring_r = 0.340 + 0.048 * ((i * 3) % 3)
        puff_r = 0.118 + 0.026 * ((i + 1) % 3)
        px = ca * ring_r
        pz = 0.63 + sa * (ring_r * 0.96)
        # Varied Y depth so side profile reads as a lush 3D cloud wrapping behind & around the orb
        py = 0.06 + 0.08 * (i % 3) + 0.04 * max(0.0, -sa)
        pal_main = ("gas_violet", "gas_orchid", "gas_magenta")[i % 3]
        pal_alt = ("gas_orchid", "gas_magenta", "wisp_glow")[i % 3]
        body.sphere((px, py, pz), puff_r, puff_r * 0.95, puff_r * 1.02, pal_main, segs=8, rings=5)

        swirl = ang + 0.34
        cs, ss = math.cos(swirl), math.sin(swirl)
        outer_r = ring_r + 0.120 + 0.040 * (i % 2)
        ox = cs * outer_r
        oz = 0.63 + ss * (outer_r * 0.94)
        oy = py + 0.09 + 0.05 * ((i + 1) % 2)
        body.sphere((ox, oy, oz), puff_r * 0.78, puff_r * 0.80, puff_r * 0.78, pal_alt, segs=8, rings=5)
        body.fur_plume(
            (px, py + 0.02, pz),
            (ox * 0.96, oy + 0.04, oz),
            (ox + cs * 0.085, oy + 0.08, oz + ss * 0.070),
            puff_r * 1.38,
            puff_r * 1.18,
            pal_main,
            pal_alt,
            segs=6,
        )
    # Extra deep back-cloud billows for rich 3D volume from side/3/4 angles
    for idx, (ox, oy, oz, r, pk) in enumerate(
        (
            (0.0, 0.36, 0.68, 0.21, "gas_violet"),
            (0.16, 0.32, 0.78, 0.16, "gas_orchid"),
            (-0.16, 0.32, 0.78, 0.16, "gas_orchid"),
            (0.20, 0.31, 0.48, 0.15, "gas_violet"),
            (-0.20, 0.31, 0.48, 0.15, "gas_violet"),
        )
    ):
        body.tag = "gas_a" if idx % 2 == 0 else "gas_b"
        body.sphere((ox, oy, oz), r, r * 0.95, r, pk, segs=8, rings=5)

    # Small orbiting ambient purple gas puffs (integrated around the upper/side cloud, NO bottom black teardrops!)
    body.tag = "wisps"
    for wx, wy, wz, wr, pk in (
        (0.45, 0.20, 0.90, 0.044, "gas_magenta"),
        (-0.46, 0.18, 0.86, 0.042, "wisp_glow"),
        (0.50, 0.22, 0.50, 0.040, "gas_orchid"),
        (-0.48, 0.20, 0.44, 0.040, "gas_magenta"),
        (0.14, 0.22, 1.07, 0.038, "wisp_glow"),
        (-0.24, 0.24, 0.28, 0.044, "gas_orchid"),
        (0.28, 0.24, 0.27, 0.044, "gas_violet"),
    ):
        body.sphere((wx, wy, wz), wr, wr * 0.88, wr, pk, segs=7, rings=4)

    core.finalize(body, mat_pal, col, seed=202, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.20), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.04, 0.46), (0.0, 0.04, 0.78)),
        ("Head", "Body", (0.0, 0.04, 0.54), (0.0, 0.04, 0.78)),
        ("GasA", "Body", (0.0, 0.12, 0.62), (0.0, 0.12, 0.90)),
        ("GasB", "Body", (0.0, 0.12, 0.62), (0.0, 0.12, 0.90)),
        ("Wisps", "Body", (0.0, 0.12, 0.62), (0.0, 0.12, 0.90)),
    ]
    arm = core.build_armature_from_spec("Gastlyjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "gas_a": "GasA", "gas_b": "GasB", "wisps": "Wisps"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6 * s), ((0, 1, 0), 5 * c)],
                "Head": [((0, 0, 1), 8 * c), ((1, 0, 0), 4 * s)],
                "GasA": [((0, 1, 0), 22 * s), ((0, 0, 1), 12 * c)],
                "GasB": [((0, 1, 0), -22 * s2), ((0, 0, 1), -12 * c2)],
                "Wisps": [((0, 0, 1), 16 * s)],
            },
            (0, 0, 0.055 * s + 0.055),
            {
                "GasA": {"scale": (1.02 + 0.12 * s, 1.02 - 0.08 * c, 1.02 + 0.12 * s), "loc": (0.0, 0.015 * (1.0 + c), 0.018 * s)},
                "GasB": {"scale": (1.02 - 0.12 * s, 1.02 + 0.08 * c2, 1.02 - 0.12 * s), "loc": (0.0, 0.015 * (1.0 - c), -0.018 * s)},
                "Wisps": {"scale": (1.02 + 0.14 * c2, 1.02 + 0.12 * s2, 1.02 + 0.14 * c2), "loc": (0.018 * s, 0.010 * (1.0 + c), 0.026 * c)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 14), ((0, 1, 0), 7 * s)],
                "GasA": [((0, 1, 0), 28 * s), ((1, 0, 0), -10)],
                "GasB": [((0, 1, 0), -28 * s2), ((1, 0, 0), -8)],
                "Wisps": [((0, 0, 1), 22 * s)],
            },
            (0, 0, 0.06 + 0.04 * abs(s)),
            {
                "GasA": {"scale": (1.02 + 0.12 * s2, 1.02 - 0.08 * c2, 1.02 + 0.12 * s2), "loc": (0.0, 0.020 * (1.0 + c), 0.015 * s2)},
                "GasB": {"scale": (1.02 - 0.12 * s2, 1.02 + 0.08 * c2, 1.02 - 0.12 * s2), "loc": (0.0, 0.020 * (1.0 - c), -0.015 * s2)},
                "Wisps": {"scale": (1.02 + 0.14 * s2, 1.02 + 0.10 * c2, 1.02 + 0.14 * s2), "loc": (0.022 * c, 0.025, 0.024 * s)},
            },
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {"Body": [((1, 0, 0), -14 * w)], "GasA": [((0, 1, 0), -35 * w)], "GasB": [((0, 1, 0), 35 * w)]},
                (0, 0.12 * w, 0.04 * w),
                {
                    "GasA": {"scale": (1.0 - 0.12 * w, 1.0 - 0.10 * w, 1.0 - 0.12 * w)},
                    "GasB": {"scale": (1.0 - 0.12 * w, 1.0 - 0.10 * w, 1.0 - 0.12 * w)},
                    "Wisps": {"scale": (0.90, 0.90, 0.90)},
                },
            )
        u = (t - 0.30) / 0.70
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 22 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "GasA": [((0, 1, 0), 180 * u)],
                "GasB": [((0, 1, 0), -180 * u)],
                "Wisps": [((0, 0, 1), 65 * p)],
            },
            (0, -0.26 * p + 0.12 * blend, 0.08 * p),
            {
                "GasA": {"scale": (1.0 + 0.30 * p, 1.0 + 0.24 * p, 1.0 + 0.30 * p), "loc": (0.0, 0.04 * p, 0.03 * p)},
                "GasB": {"scale": (1.0 + 0.28 * p, 1.0 + 0.26 * p, 1.0 + 0.28 * p), "loc": (0.0, 0.05 * p, -0.02 * p)},
                "Wisps": {"scale": (1.0 + 0.25 * p, 1.0 + 0.25 * p, 1.0 + 0.25 * p), "loc": (0.0, 0.03 * p, 0.05 * p)},
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "GasA": [((0, 1, 0), 26 * p), ((1, 0, 0), -14 * p)],
                "GasB": [((0, 1, 0), -26 * p), ((1, 0, 0), -14 * p)],
                "Wisps": [((0, 0, 1), -32 * p)],
            },
            (0, 0.16 * p, 0.04 * p),
            {
                "GasA": {"scale": (1.0 + 0.22 * p, 1.0 + 0.16 * p, 1.0 + 0.22 * p), "loc": (0.02 * p, 0.06 * p, 0.04 * p)},
                "GasB": {"scale": (1.0 + 0.22 * p, 1.0 + 0.16 * p, 1.0 + 0.22 * p), "loc": (-0.02 * p, 0.06 * p, 0.03 * p)},
                "Wisps": {"scale": (1.0 + 0.30 * p, 1.0 + 0.30 * p, 1.0 + 0.30 * p), "loc": (0.0, 0.08 * p, 0.05 * p)},
            },
        )

    bake_and_finish(
        "gastlyjoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.9, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.56,
        ortho_scale=1.42,
        face_target=head_c,
    )


# ======================================================================================
# 2. DITTOJOE (#132 Ditto) — iconic plump amorphous lavender-pink jelly mound at Z=0
# ======================================================================================
def build_dittojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "slime_pink": "#d094db",
        "slime_hi": "#e4b8ed",
        "slime_dk": "#a268b0",
        "slime_lilac": "#bd7ec9",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    # Ellipsoid center & semi-axes for the plump front Ditto torso where Joe's face sits FLUSH
    blob_c = (0.0, 0.02, 0.36)
    blob_r = (0.36, 0.28, 0.26)
    head_c = (0.0, blob_c[1] - blob_r[1], blob_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Dittojoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Dittojoe_Face")

    body = core.Part("Dittojoe_Body")
    # Embed Joe's face FLUSH directly into Ditto's front slime wall (skinned to Body so it squashes seamlessly!)
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Dittojoe_Face",
        center=blob_c,
        radius_xyz=blob_r,
        face_scale=(0.72, 0.74),
        bone_tag="body",
        rim_part=body,
        rim_pal="slime_pink",
        rim_width=0.018,
        protrude=0.010,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=211,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # True iconic Ditto silhouette: lofted cleanly from wavy scalloped puddle base up to soft rounded crown
    # Upper-mid cross-sections match the front ellipsoid curvature so the flush face has zero clipping.
    def ellip_r(z_val: float) -> tuple[float, float]:
        sv = max(-0.92, min(0.92, (z_val - blob_c[2]) / blob_r[2]))
        cv = math.sqrt(max(0.0, 1.0 - sv * sv))
        return blob_r[0] * cv, blob_r[1] * cv

    rx22, ry22 = ellip_r(0.22)
    rx30, ry30 = ellip_r(0.30)
    rx36, ry36 = ellip_r(0.36)
    rx44, ry44 = ellip_r(0.44)
    rx51, ry51 = ellip_r(0.51)

    blob_sec = core.Sec(
        [
            (0.00, 0.02, 0.41, 0.31, 0.33),
            (0.050, 0.02, 0.46, 0.35, 0.37),
            (0.14, 0.02, 0.40, 0.29, 0.31),
            (0.22, 0.02, rx22 + 0.02, ry22, ry22 + 0.02),
            (0.30, 0.02, rx30 + 0.01, ry30, ry30 + 0.01),
            (0.36, 0.02, rx36, ry36, ry36 + 0.01),
            (0.44, 0.02, rx44, ry44, ry44 + 0.01),
            (0.51, 0.02, rx51 + 0.01, ry51, ry51 + 0.02),
            (0.555, 0.03, 0.25, 0.16, 0.19),
            (0.585, 0.03, 0.14, 0.09, 0.11),
        ],
        pf=1.0,
        pb=1.0,
    )

    n_seg = 16
    rings = []
    for k, z in enumerate(blob_sec.z):
        base_ring = blob_sec.ring(z, n_seg)
        # Organic scalloped puddle ripples around bottom & subtle back wave, kept smooth across the front face patch
        skirt_w = max(0.0, 1.0 - max(0.0, z - 0.05) / 0.18)
        crown_w = max(0.0, (z - 0.48) / 0.12)
        undulated = []
        for i, pt in enumerate(base_ring):
            th = -math.pi / 2 + 2.0 * math.pi * i / n_seg
            front_mask = 1.0 if z <= 0.14 else max(0.0, (math.sin(th) + 0.35) / 1.35)
            puddle_wave = skirt_w * 0.095 * (math.cos(6.0 * th + 0.35) + 0.35 * math.sin(3.0 * th))
            top_wave = crown_w * 0.060 * math.cos(2.0 * th + 0.20)
            w = 1.0 + front_mask * (puddle_wave + top_wave)
            # Soft vertical lip roll near Z=0.045
            z_mod = pt.z + (skirt_w * 0.010 * math.sin(6.0 * th) if k in (1, 2) else 0.0)
            undulated.append(Vector((pt.x * w, 0.02 + (pt.y - 0.02) * w, z_mod)))
        rings.append(undulated)

    # Tag lower puddle skirt as root, main body as body, crown ridge as head
    body.tag = "body"
    vr = body.loft(
        rings,
        lambda k, _i: "slime_dk" if k <= 1 else ("slime_lilac" if k == 2 else ("slime_hi" if k >= 7 else "slime_pink")),
        cap_start="slime_dk",
        cap_end="slime_hi",
    )
    # Softly re-tag bottom two rings as root so puddle squashes smoothly on landing
    for v in vr[0] + vr[1]:
        v[body.vtag] = core.TAG_IDX["root"]

    # Two iconic soft asymmetric rounded Ditto crown ear-nubs & undulating jelly top (NO sharp cone!)
    body.tag = "head"
    body.sphere((-0.148, 0.03, 0.542), 0.148, 0.128, 0.092, "slime_hi", segs=10, rings=6)
    body.sphere((0.152, 0.035, 0.532), 0.152, 0.128, 0.084, "slime_hi", segs=10, rings=6)

    # Softly curved jelly pseudopod side arms emerging naturally from the upper-mid sides
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.27 * side, -0.01, 0.33), 0.088, 0.080),
                ((0.36 * side, -0.04, 0.365), 0.066, 0.060),
                ((0.44 * side, -0.06, 0.400), 0.046, 0.044),
            ],
            "slime_hi",
            segs=8,
            cap_start="slime_pink",
            cap_end="slime_hi",
            smooth_path=True,
        )
        body.sphere((0.44 * side, -0.06, 0.400), 0.050, 0.048, 0.050, "slime_hi", segs=8, rings=5)

    core.finalize(body, mat_pal, col, seed=212, jitter=0.026, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.18)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, 0.02, 0.44)),
        ("Head", "Body", (0.0, 0.03, 0.48), (0.0, 0.03, 0.65)),
        ("Arm.L", "Body", (0.28, -0.01, 0.33), (0.48, -0.07, 0.395)),
        ("Arm.R", "Body", (-0.28, -0.01, 0.33), (-0.48, -0.07, 0.395)),
    ]
    arm = core.build_armature_from_spec("Dittojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "arm_l": "Arm.L", "arm_r": "Arm.R"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        w2 = math.sin(4 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 7 * s), ((1, 0, 0), 5 * c), ((0, 0, 1), 5 * s)],
                "Head": [((0, 0, 1), 9 * s), ((0, 1, 0), 8 * c)],
                "Arm.L": [((0, 1, 0), 22 * s), ((0, 0, 1), 12 * c)],
                "Arm.R": [((0, 1, 0), -22 * s), ((0, 0, 1), -12 * c)],
            },
            (0, 0, 0.022 * max(0.0, w2)),
            {
                "Root": {"scale": (1.0 + 0.08 * w2, 1.0, 1.0 + 0.08 * w2)},
                "Body": {"scale": (1.0 - 0.08 * w2, 1.0 + 0.10 * w2, 1.0 - 0.08 * w2)},
                "Head": {"scale": (1.0 + 0.08 * c2, 1.0 - 0.06 * c2, 1.0 + 0.08 * c2)},
                "Arm.L": {"scale": (1.0 + 0.08 * s, 1.0 + 0.14 * c, 1.0 + 0.08 * s)},
                "Arm.R": {"scale": (1.0 - 0.08 * s, 1.0 - 0.14 * c, 1.0 - 0.08 * s)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        sq = math.cos(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 12 * hop - 5 * (1.0 - hop)), ((0, 1, 0), 9 * s)],
                "Head": [((1, 0, 0), -8 * hop), ((0, 1, 0), -10 * s)],
                "Arm.L": [((0, 1, 0), 28 * s), ((1, 0, 0), -18 * hop)],
                "Arm.R": [((0, 1, 0), 28 * s), ((1, 0, 0), -18 * hop)],
            },
            (0, 0, 0.080 * hop),
            {
                "Root": {"scale": (1.0 + 0.12 * (1.0 - hop), 1.0, 1.0 + 0.12 * (1.0 - hop))},
                "Body": {"scale": (1.0 - 0.11 * sq, 1.0 + 0.15 * sq, 1.0 - 0.11 * sq)},
                "Head": {"scale": (1.0 + 0.10 * sq, 1.0 - 0.08 * sq, 1.0 + 0.10 * sq)},
                "Arm.L": {"scale": (1.0, 1.0 + 0.16 * hop, 1.0)},
                "Arm.R": {"scale": (1.0, 1.0 + 0.16 * hop, 1.0)},
            },
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -16 * w)],
                    "Head": [((1, 0, 0), 10 * w)],
                    "Arm.L": [((0, 1, 0), -32 * w), ((0, 0, 1), -16 * w)],
                    "Arm.R": [((0, 1, 0), 32 * w), ((0, 0, 1), 16 * w)],
                },
                (0, 0.08 * w, 0.01 * w),
                {
                    "Root": {"scale": (1.0 + 0.18 * w, 1.0, 1.0 + 0.18 * w)},
                    "Body": {"scale": (1.0 + 0.22 * w, 1.0 - 0.20 * w, 1.0 + 0.22 * w)},
                    "Head": {"scale": (1.0 + 0.10 * w, 1.0 - 0.10 * w, 1.0 + 0.10 * w)},
                },
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -16 * blend + 28 * p)],
                "Head": [((1, 0, 0), 10 * blend - 18 * p)],
                "Arm.L": [((0, 1, 0), -32 * blend), ((0, 0, 1), -16 * blend + 48 * p), ((1, 0, 0), 26 * p)],
                "Arm.R": [((0, 1, 0), 32 * blend), ((0, 0, 1), 16 * blend - 48 * p), ((1, 0, 0), 26 * p)],
            },
            (0, -0.25 * p + 0.08 * blend, 0.09 * p),
            {
                "Root": {"scale": (1.0 + 0.18 * blend - 0.10 * p, 1.0, 1.0 + 0.18 * blend - 0.10 * p)},
                "Body": {"scale": (1.0 + 0.22 * blend - 0.12 * p, 1.0 - 0.20 * blend + 0.24 * p, 1.0 + 0.22 * blend - 0.12 * p)},
                "Head": {"scale": (1.0 + 0.10 * blend + 0.12 * p, 1.0 - 0.10 * blend + 0.14 * p, 1.0 + 0.10 * blend + 0.12 * p)},
                "Arm.L": {"scale": (1.0, 1.0 + 0.30 * p, 1.0)},
                "Arm.R": {"scale": (1.0, 1.0 + 0.30 * p, 1.0)},
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        wob = math.sin(4 * math.pi * t) * (1.0 - t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p), ((0, 1, 0), 12 * wob)],
                "Head": [((1, 0, 0), -12 * p), ((0, 0, 1), 14 * wob)],
                "Arm.L": [((0, 1, 0), -36 * p), ((0, 0, 1), 16 * wob)],
                "Arm.R": [((0, 1, 0), 36 * p), ((0, 0, 1), -16 * wob)],
            },
            (0, 0.13 * p, 0.03 * p),
            {
                "Root": {"scale": (1.0 + 0.16 * p, 1.0, 1.0 + 0.16 * p)},
                "Body": {"scale": (1.0 + 0.20 * p + 0.08 * wob, 1.0 - 0.18 * p, 1.0 + 0.20 * p - 0.08 * wob)},
                "Arm.L": {"scale": (1.0, 1.0 + 0.18 * p, 1.0)},
                "Arm.R": {"scale": (1.0, 1.0 + 0.18 * p, 1.0)},
            },
        )

    bake_and_finish(
        "dittojoe",
        col,
        arm,
        [("Idle", 2.0, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.35,
        ortho_scale=1.22,
        face_target=head_c,
    )


# ======================================================================================
# 3. PIDGEOTTOJOE (#017 Pidgeotto) — brown-and-cream raptor + crimson crest + layered wings
# ======================================================================================
def build_pidgeottojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "brown": "#9b673f",
        "brown_dk": "#6b4326",
        "cream": "#f6ead0",
        "crest": "#e2476f",
        "crest_hi": "#ff6f8d",
        "gold": "#e8b44c",
        "leg_pink": "#d6a092",
        "claw": "#ece4d4",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.09, 0.84)
    head_s = (0.82, 0.78, 0.78)
    col, mat_pal, body = setup_creature(
        "pidgeottojoe",
        "Pidgeottojoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=221,
        cowl_main="brown",
        cowl_accent="brown_dk",
        cowl_extra=0.020,
    )

    # Sculpted sweeping crimson-pink head crest ABOVE Joe's hairline (no floating cheek sticks)
    body.tag = "head"
    body.fur_plume((0.0, -0.07, 0.98), (0.0, 0.12, 1.14), (0.0, 0.34, 1.24), 0.115, 0.085, "crest", "crest_hi", segs=5)
    body.fur_plume((0.0, -0.03, 0.97), (0.0, 0.12, 1.09), (0.0, 0.28, 1.14), 0.085, 0.066, "crest_hi", "crest", segs=5)
    for side in (1, -1):
        body.fur_plume(
            (0.052 * side, -0.04, 0.97),
            (0.084 * side, 0.12, 1.10),
            (0.112 * side, 0.29, 1.16),
            0.072,
            0.058,
            "crest",
            "crest_hi",
            segs=5,
        )

    # Proud smooth brown-and-cream raptor torso + smooth chin-to-chest neck blend
    body.tag = "body"
    body.sphere((0.0, -0.045, 0.675), 0.120, 0.110, 0.082, "cream", segs=10, rings=5)
    torso_sec = core.Sec(
        [
            (0.24, 0.04, 0.135, 0.125, 0.145),
            (0.42, 0.02, 0.205, 0.185, 0.205),
            (0.58, 0.00, 0.185, 0.175, 0.185),
            (0.695, -0.035, 0.130, 0.118, 0.128),
        ]
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda _k, i: "cream" if i in (0, 1, 2, 10, 11) else "brown",
        cap_start="brown_dk",
        cap_end="brown",
    )

    # Multi-layered feathered brown-and-cream wings (swept back in natural dynamic flight poise)
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        w_pts = [
            Vector((0.15 * side, 0.00, 0.62)),
            Vector((0.38 * side, 0.08, 0.74)),
            Vector((0.67 * side, 0.22, 0.68)),
            Vector((0.69 * side, 0.30, 0.53)),
            Vector((0.44 * side, 0.22, 0.48)),
            Vector((0.19 * side, 0.10, 0.47)),
        ]
        body.bevel_plate(w_pts, Vector((0.0, 0.026, -0.024)), "brown", "cream", "brown_dk", bevel=0.20)
        body.limb(
            [
                ((0.15 * side, -0.01, 0.63), 0.036, 0.030),
                ((0.39 * side, 0.07, 0.75), 0.030, 0.025),
                ((0.67 * side, 0.21, 0.68), 0.018, 0.015),
            ],
            "brown_dk",
            segs=6,
        )
        feather_specs = [
            ((0.54 * side, 0.19, 0.66), (0.68 * side, 0.26, 0.63), (0.80 * side, 0.33, 0.56), 0.095, 0.088, "brown_dk", "cream"),
            ((0.46 * side, 0.18, 0.59), (0.60 * side, 0.25, 0.55), (0.72 * side, 0.32, 0.47), 0.098, 0.090, "cream", "brown_dk"),
            ((0.36 * side, 0.16, 0.54), (0.50 * side, 0.22, 0.49), (0.61 * side, 0.29, 0.41), 0.096, 0.086, "brown", "cream"),
            ((0.25 * side, 0.13, 0.50), (0.37 * side, 0.19, 0.45), (0.48 * side, 0.25, 0.38), 0.088, 0.078, "cream", "brown_dk"),
        ]
        for b_v, m_v, t_v, wb, wm, pt, pb in feather_specs:
            _add_curved_blade(body, Vector(b_v), Vector(m_v), Vector(t_v), wb, wm, 0.022, pt, pb, up_hint=Vector((0, -1, 0)))

    # Banded pink-and-gold fanned tail feathers
    body.tag = "tail"
    tail_feathers = [
        (-0.08, -0.20, "crest", "crest_hi"),
        (-0.04, -0.10, "gold", "crest"),
        (0.0, 0.0, "crest", "gold"),
        (0.04, 0.10, "gold", "crest"),
        (0.08, 0.20, "crest", "crest_hi"),
    ]
    for bx, tx, p_top, p_bot in tail_feathers:
        _add_curved_blade(
            body,
            Vector((bx * 0.65, 0.15, 0.29)),
            Vector((tx * 0.68, 0.30, 0.24)),
            Vector((tx * 1.10, 0.46, 0.18)),
            0.076,
            0.092,
            0.022,
            p_top,
            p_bot,
        )

    # Grounded raptor legs with feathered cream thighs & glossy hooked talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.105 * side, 0.01, 0.265), 0.072, 0.078, 0.082, "cream", segs=10, rings=6)
        body.limb(
            [
                ((0.105 * side, 0.01, 0.24), 0.044, 0.044),
                ((0.11 * side, -0.01, 0.14), 0.034, 0.034),
                ((0.11 * side, -0.02, 0.024), 0.028, 0.034),
            ],
            "leg_pink",
            segs=7,
            cap_start="cream",
            cap_end="leg_pink",
        )
        body.sphere((0.11 * side, -0.025, 0.024), 0.032, 0.036, 0.024, "leg_pink", segs=7, rings=4)
        for dx, yaw in ((-0.030, -0.25), (0.0, 0.0), (0.030, 0.25)):
            body.cone((0.11 * side + dx, -0.04, 0.020), (0.11 * side + dx + math.sin(yaw) * 0.025, -0.120, 0.005), 0.014, "claw", segs=5)
        body.cone((0.11 * side, 0.00, 0.020), (0.11 * side, 0.068, 0.005), 0.013, "claw", segs=5)

    core.finalize(body, mat_pal, col, seed=222, jitter=0.034, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.03, 0.70)),
        ("Head", "Body", (0.0, -0.05, 0.70), (0.0, -0.09, 0.98)),
        ("Wing.L", "Body", (0.15, 0.00, 0.62), (0.72, 0.12, 0.62)),
        ("Wing.R", "Body", (-0.15, 0.00, 0.62), (-0.72, 0.12, 0.62)),
        ("Tail", "Root", (0.0, 0.14, 0.29), (0.0, 0.42, 0.20)),
        ("Leg.L", "Root", (0.105, 0.01, 0.28), (0.11, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.01, 0.28), (-0.11, -0.02, 0.02)),
    ]
    arm = core.build_armature_from_spec("Pidgeottojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "wing_l": "Wing.L",
                "wing_r": "Wing.R",
                "tail": "Tail",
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
                "Head": [((0, 0, 1), 8 * c), ((1, 0, 0), -3 * s)],
                "Wing.L": [((0, 1, 0), 18 * s), ((0, 0, 1), -5 * c)],
                "Wing.R": [((0, 1, 0), -18 * s), ((0, 0, 1), 5 * c)],
                "Tail": [((1, 0, 0), 12 * s)],
            },
            (0, 0, 0.018 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        flap = math.sin(4 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 10)],
                "Wing.L": [((0, 1, 0), 30 * flap)],
                "Wing.R": [((0, 1, 0), -30 * flap)],
                "Leg.L": [((1, 0, 0), 20 * s)],
                "Leg.R": [((1, 0, 0), -20 * s)],
                "Tail": [((1, 0, 0), 10 * flap)],
            },
            (0, 0, 0.055 + 0.03 * flap),
        )

    def attack(t):
        if t < 0.25:
            w = math.sin(math.pi * 0.5 * (t / 0.25))
            return (
                {
                    "Body": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), 8 * w)],
                    "Wing.L": [((0, 1, 0), 32 * w), ((0, 0, 1), -16 * w)],
                    "Wing.R": [((0, 1, 0), -32 * w), ((0, 0, 1), 16 * w)],
                    "Tail": [((1, 0, 0), -16 * w)],
                },
                (0, 0.07 * w, 0.08 * w),
            )
        u = (t - 0.25) / 0.75
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 28 * p)],
                "Head": [((1, 0, 0), 8 * blend - 16 * p)],
                "Wing.L": [((0, 1, 0), 32 * blend - 44 * p), ((0, 0, 1), -16 * blend + 26 * p)],
                "Wing.R": [((0, 1, 0), -32 * blend + 44 * p), ((0, 0, 1), 16 * blend - 26 * p)],
                "Leg.L": [((1, 0, 0), -32 * p)],
                "Leg.R": [((1, 0, 0), -32 * p)],
                "Tail": [((1, 0, 0), -16 * blend + 22 * p)],
            },
            (0, -0.22 * p + 0.07 * blend, 0.14 * p + 0.08 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {"Body": [((1, 0, 0), -18 * p)], "Wing.L": [((0, 1, 0), 34 * p)], "Wing.R": [((0, 1, 0), -34 * p)]},
            (0, 0.12 * p, 0.04 * p),
        )

    bake_and_finish(
        "pidgeottojoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.8, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.62,
        ortho_scale=1.60,
        face_target=head_c,
    )


# ======================================================================================
# 4. ONIXJOE (#095 Onix) — massive angular rock boulder head (flush Joe) + S-coiled chain
# ======================================================================================
def build_onixjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#8b919d",
        "stone_hi": "#b1b8c4",
        "stone_dk": "#5c626e",
        "crevice_rock": "#3a3f4a",
        "horn": "#8f96a6",
        "horn_dk": "#5a606d",
    }
    tags = ["root", "seg2", "seg1", "head", "tail1", "tail2"]
    boulder_head_c = (0.0, -0.08, 1.30)
    boulder_head_r = (0.295, 0.295, 0.310)
    head_c = (0.0, boulder_head_c[1] - boulder_head_r[1], boulder_head_c[2])

    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Onixjoe")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Onixjoe_Face")

    boulders = core.Part("Onixjoe_Boulders")
    boulders.tag = "head"
    # Embed Joe's face FLUSH directly into the flat-faceted front face of the massive boulder head
    head_part, uv_fn = joe_face.build_flush_face_plate(
        "Onixjoe_Face",
        center=boulder_head_c,
        radius_xyz=boulder_head_r,
        face_scale=(0.74, 0.74),
        bone_tag="head",
        rim_part=boulders,
        rim_pal="stone_dk",
        rim_width=0.018,
        protrude=0.010,
    )
    core.finalize(
        head_part,
        mat_face,
        col,
        seed=231,
        uv_fn=uv_fn,
        jitter=0.014,
        shade_min=0.84,
        base_override="#ffffff",
    )

    # Massive angular faceted rock boulder head matching Onix (NO tiny hood, NO protruding side spikes)
    boulders.sphere(boulder_head_c, boulder_head_r[0], boulder_head_r[1], boulder_head_r[2], "stone", segs=8, rings=4)
    # Smoothly integrated chiseled brow, cheek, and jaw rock boulders (tucked within head silhouette)
    boulders.sphere((0.0, 0.06, 1.36), 0.275, 0.245, 0.265, "stone_hi", segs=7, rings=4)
    boulders.sphere((0.0, 0.09, 1.24), 0.260, 0.235, 0.220, "stone_dk", segs=7, rings=4)
    for side in (1, -1):
        boulders.sphere((0.155 * side, -0.02, 1.34), 0.145, 0.165, 0.155, "stone_hi", segs=7, rings=4)
        boulders.sphere((0.145 * side, -0.03, 1.18), 0.135, 0.155, 0.135, "stone_dk", segs=7, rings=4)
    # Rugged lower rock jaw slab framing beneath Joe's flush chin
    boulders.sphere((0.0, -0.11, 1.07), 0.21, 0.18, 0.12, "stone_dk", segs=7, rings=4)

    # Bold thick tapering rough-stone forehead horn rising directly out of the upper rock brow
    boulders.octa((0.0, -0.16, 1.54), 0.125, 0.130, 0.095, "stone_hi")
    boulders.limb(
        [
            ((0.0, -0.18, 1.52), 0.098, 0.105),
            ((0.0, -0.20, 1.66), 0.072, 0.076),
            ((0.0, -0.22, 1.80), 0.044, 0.046),
            ((0.0, -0.23, 1.94), 0.014, 0.014),
        ],
        "horn",
        segs=6,
        cap_start="stone_dk",
        cap_end="stone_hi",
    )

    # Dramatic rising coiled S-curve of diminishing faceted boulder segments nestled snugly together
    boulder_chain = [
        # (tag, center, radii, pal_main, pal_accent, pal_crag, crag_dir)
        ("seg1", (0.11, 0.04, 1.00), (0.28, 0.27, 0.25), "stone", "stone_hi", "stone_dk", (0.5, -0.2, 0.4)),
        ("seg1", (0.21, 0.16, 0.74), (0.29, 0.27, 0.25), "stone_hi", "stone", "stone_dk", (0.7, 0.2, 0.2)),
        ("seg2", (0.07, 0.27, 0.49), (0.30, 0.28, 0.25), "stone", "stone_dk", "stone_hi", (0.3, 0.6, 0.2)),
        ("root", (-0.16, 0.21, 0.23), (0.29, 0.27, 0.23), "stone_dk", "stone", "stone_hi", (-0.4, 0.4, 0.5)),
        ("root", (-0.38, 0.06, 0.19), (0.23, 0.23, 0.19), "stone", "stone_hi", "stone_dk", (-0.6, -0.3, 0.4)),
        ("tail1", (-0.41, 0.26, 0.31), (0.185, 0.185, 0.180), "stone_hi", "stone", "stone_dk", (-0.5, 0.4, 0.4)),
        ("tail1", (-0.31, 0.44, 0.45), (0.155, 0.155, 0.155), "stone", "stone_dk", "stone_hi", (-0.3, 0.6, 0.5)),
        ("tail2", (-0.18, 0.58, 0.59), (0.125, 0.125, 0.130), "stone_hi", "stone", "stone_dk", (0.1, 0.5, 0.6)),
        ("tail2", (-0.07, 0.68, 0.73), (0.098, 0.098, 0.108), "stone_dk", "stone", "stone_hi", (0.2, 0.4, 0.8)),
    ]
    prev_pos = Vector((0.0, -0.02, 1.15))
    prev_r = 0.23
    for tag, ctr, rads, pm, pa, pc, cdir in boulder_chain:
        boulders.tag = tag
        cur_pos = Vector(ctr)
        joint_pos = prev_pos.lerp(cur_pos, 0.50)
        jr = min(prev_r, rads[0]) * 0.72
        boulders.sphere(joint_pos, jr, jr, jr, "crevice_rock", segs=7, rings=4)
        _add_faceted_boulder(boulders, ctr, rads, pm, pa, pc, cdir)
        prev_pos = cur_pos
        prev_r = rads[0]

    # Rocky tapered tail tip spike on the final boulder
    boulders.tag = "tail2"
    boulders.cone((-0.07, 0.68, 0.78), (0.00, 0.77, 0.96), 0.074, "stone_hi", segs=6)

    core.finalize(boulders, mat_pal, col, seed=233, jitter=0.044, shade_min=0.68)

    bones = [
        ("Root", None, (-0.16, 0.21, 0.15), (-0.16, 0.21, 0.36)),
        ("Seg2", "Root", (0.07, 0.27, 0.39), (0.11, 0.18, 0.64)),
        ("Seg1", "Seg2", (0.16, 0.08, 0.68), (0.09, 0.00, 1.08)),
        ("Head", "Seg1", (0.0, -0.06, 1.12), (0.0, -0.10, 1.48)),
        ("Tail1", "Root", (-0.38, 0.16, 0.22), (-0.33, 0.40, 0.44)),
        ("Tail2", "Tail1", (-0.26, 0.48, 0.49), (-0.07, 0.68, 0.80)),
    ]
    arm = core.build_armature_from_spec("Onixjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "seg2": "Seg2",
                "seg1": "Seg1",
                "head": "Head",
                "tail1": "Tail1",
                "tail2": "Tail2",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Seg2": [((0, 0, 1), 8 * s)],
                "Seg1": [((1, 0, 0), 5 * c), ((0, 0, 1), -10 * s)],
                "Head": [((1, 0, 0), -6 * c), ((0, 0, 1), 10 * s)],
                "Tail1": [((0, 0, 1), 14 * s)],
                "Tail2": [((0, 0, 1), 18 * c), ((1, 0, 0), 9 * s)],
            },
            (0, 0, 0.014 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Seg2": [((0, 0, 1), 14 * s), ((0, 1, 0), 6 * c)],
                "Seg1": [((0, 0, 1), -14 * s), ((1, 0, 0), 8)],
                "Head": [((0, 0, 1), 10 * s), ((1, 0, 0), -6)],
                "Tail1": [((0, 0, 1), 18 * c)],
                "Tail2": [((0, 0, 1), -22 * s)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {
                    "Seg2": [((1, 0, 0), -16 * w)],
                    "Seg1": [((1, 0, 0), -18 * w)],
                    "Head": [((1, 0, 0), -14 * w)],
                    "Tail1": [((0, 0, 1), -16 * w)],
                    "Tail2": [((0, 0, 1), -12 * w)],
                },
                (0, 0.08 * w, 0.02 * w),
            )
        u = (t - 0.30) / 0.70
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Seg2": [((1, 0, 0), -16 * blend + 26 * p)],
                "Seg1": [((1, 0, 0), -18 * blend + 36 * p)],
                "Head": [((1, 0, 0), -14 * blend + 44 * p)],
                "Tail1": [((0, 0, 1), -16 * blend + 26 * p)],
                "Tail2": [((0, 0, 1), -12 * blend + 42 * p)],
            },
            (0, -0.24 * p + 0.08 * blend, 0.04 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Seg2": [((1, 0, 0), -12 * p)],
                "Seg1": [((1, 0, 0), -16 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Tail2": [((0, 1, 0), 20 * p)],
            },
            (0, 0.14 * p, 0.02 * p),
        )

    bake_and_finish(
        "onixjoe",
        col,
        arm,
        [("Idle", 2.4, idle), ("Walk", 0.9, walk), ("Attack", 0.9, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.90,
        ortho_scale=2.14,
        face_target=head_c,
        face_ortho=0.50,
    )


# ======================================================================================
# 5. PONYTAJOE (#077 Ponyta) — cream-white flame horse quadruped with blazing mane & tail
# ======================================================================================
def build_ponytajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "cream": "#f7f0da",
        "cream_sh": "#dfd2b4",
        "hoof": "#415478",
        "flame_out": "#e44c26",
        "flame_mid": "#f08528",
        "flame_in": "#f8dc48",
    }
    tags = ["root", "body", "head", "tail", "mane_a", "mane_b", "tail_flame", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.26, 0.96)
    head_s = (0.76, 0.74, 0.74)
    col, mat_pal, body = setup_creature(
        "ponytajoe",
        "Ponytajoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=241,
        cowl_main="cream",
        cowl_accent="cream_sh",
        cowl_extra=0.018,
    )

    # Pointed cream horse ears + rich sweeping flame crown crest ABOVE Joe's hairline
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.080 * side, -0.21, 1.09), (0.118 * side, -0.17, 1.22), 0.032, "cream", segs=5)
    body.tag = "mane_a"
    _add_flame_tuft(body, (0.0, -0.26, 1.075), (0.0, -0.02, 1.38), 0.082, "flame_out", "flame_mid", "flame_in", segs=6, curl=0.10)
    _add_flame_tuft(body, (0.0, -0.20, 1.06), (0.0, 0.14, 1.36), 0.088, "flame_out", "flame_mid", "flame_in", segs=6, curl=0.11)
    body.tag = "mane_b"
    _add_flame_tuft(body, (0.0, -0.15, 1.01), (0.0, 0.22, 1.26), 0.080, "flame_out", "flame_mid", "flame_in", segs=6, curl=0.10)

    # Sleek raised arched equine neck + smooth chin-to-throat collar blend + athletic cream foal torso
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.10, 0.54), 0.122, 0.132),
            ((0.0, -0.15, 0.66), 0.108, 0.116),
            ((0.0, -0.20, 0.78), 0.098, 0.106),
            ((0.0, -0.245, 0.905), 0.098, 0.104),
        ],
        "cream",
        segs=10,
        cap_start="cream",
        cap_end="cream",
        smooth_path=True,
    )
    body.sphere((0.0, -0.24, 0.89), 0.102, 0.104, 0.094, "cream", segs=10, rings=5)
    body.sphere((0.0, -0.17, 0.57), 0.118, 0.122, 0.120, "cream", segs=10, rings=6)
    body.tail(
        [
            ((0.0, -0.18, 0.58), 0.122, 0.122),
            ((0.0, -0.05, 0.58), 0.156, 0.156),
            ((0.0, 0.14, 0.58), 0.148, 0.148),
            ((0.0, 0.31, 0.59), 0.128, 0.128),
            ((0.0, 0.40, 0.58), 0.074, 0.074),
        ],
        "cream",
        segs=10,
        cap_start="cream",
        cap_end="cream",
    )
    for sx, sy in ((0.082, -0.12), (-0.082, -0.12), (0.088, 0.27), (-0.088, 0.27)):
        body.sphere((sx, sy, 0.54), 0.068, 0.076, 0.076, "cream", segs=8, rings=5)

    # Lush continuous overlapping blazing neck mane & withers flame cascade
    for idx, (base, tip, rad) in enumerate(
        (
            ((0.0, -0.15, 0.96), (0.0, 0.14, 1.24), 0.080),
            ((0.0, -0.12, 0.86), (0.0, 0.18, 1.12), 0.078),
            ((0.0, -0.07, 0.76), (0.0, 0.24, 1.00), 0.072),
            ((0.0, -0.01, 0.68), (0.0, 0.29, 0.89), 0.066),
            ((0.0, 0.06, 0.63), (0.0, 0.34, 0.80), 0.056),
        )
    ):
        body.tag = "mane_a" if idx % 2 == 0 else "mane_b"
        _add_flame_tuft(body, base, tip, rad, "flame_out", "flame_mid", "flame_in", segs=5)

    # Roaring multi-layered flat-tone fire tail driven by TailFlame
    body.tag = "tail_flame"
    _add_flame_tuft(body, (0.0, 0.37, 0.59), (0.0, 0.70, 1.06), 0.124, "flame_out", "flame_mid", "flame_in", segs=6)
    _add_flame_tuft(body, (0.0, 0.40, 0.56), (0.105, 0.72, 0.90), 0.084, "flame_out", "flame_mid", "flame_in", segs=5)
    _add_flame_tuft(body, (0.0, 0.40, 0.56), (-0.105, 0.72, 0.90), 0.084, "flame_out", "flame_mid", "flame_in", segs=5)
    _add_flame_tuft(body, (0.0, 0.43, 0.58), (0.0, 0.79, 0.76), 0.068, "flame_mid", "flame_in", "flame_in", segs=5)

    # 4 sleek long horse legs grounded cleanly at Z=0 with glossy dark hooves & blazing ankle flames
    for tag, lx, ly in (("leg_fl", 0.102, -0.13), ("leg_fr", -0.102, -0.13), ("leg_bl", 0.108, 0.27), ("leg_br", -0.108, 0.27)):
        add_quad_leg(body, tag, lx, ly, 0.52, 0.052, 0.030, "cream")
        body.cone((lx, ly - 0.01, 0.00), (lx, ly - 0.01, 0.072), 0.044, "hoof", segs=8, r_tip=0.035)
        _add_flame_tuft(body, (lx, ly + 0.02, 0.080), (lx, ly + 0.155, 0.265), 0.042, "flame_out", "flame_mid", "flame_in", segs=5)

    core.finalize(body, mat_pal, col, seed=242, jitter=0.028, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.06, 0.44), (0.0, 0.06, 0.60)),
        ("Body", "Root", (0.0, 0.06, 0.56), (0.0, -0.16, 0.64)),
        ("Head", "Body", (0.0, -0.20, 0.76), (0.0, -0.26, 1.04)),
        ("ManeFlameA", "Body", (0.0, -0.07, 0.66), (0.0, -0.07, 0.98)),
        ("ManeFlameB", "Body", (0.0, -0.05, 0.66), (0.0, -0.05, 0.98)),
        ("Tail", "Body", (0.0, 0.36, 0.59), (0.0, 0.53, 0.72)),
        ("TailFlame", "Tail", (0.0, 0.37, 0.56), (0.0, 0.37, 0.92)),
        ("LegFL", "Root", (0.102, -0.13, 0.48), (0.102, -0.13, 0.02)),
        ("LegFR", "Root", (-0.102, -0.13, 0.48), (-0.102, -0.13, 0.02)),
        ("LegBL", "Root", (0.108, 0.27, 0.48), (0.108, 0.27, 0.02)),
        ("LegBR", "Root", (-0.108, 0.27, 0.48), (-0.108, 0.27, 0.02)),
    ]
    arm = core.build_armature_from_spec("Ponytajoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "body": "Body",
                "head": "Head",
                "mane_a": "ManeFlameA",
                "mane_b": "ManeFlameB",
                "tail": "Tail",
                "tail_flame": "TailFlame",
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
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(4 * math.pi * t)
        f3 = math.sin(6 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 4 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 7 * c)],
                "ManeFlameA": [((0, 1, 0), 14 * f1), ((1, 0, 0), 8 * f2)],
                "ManeFlameB": [((0, 1, 0), -14 * f2), ((1, 0, 0), -8 * f3)],
                "Tail": [((0, 0, 1), 16 * s), ((1, 0, 0), 9 * c)],
                "TailFlame": [((0, 1, 0), 16 * f1), ((1, 0, 0), 9 * f3)],
            },
            (0, 0, 0.015 * abs(s)),
            {
                "ManeFlameA": {"scale": (1.0 - 0.08 * f1, 1.04 + 0.14 * f1, 1.0 - 0.08 * f1)},
                "ManeFlameB": {"scale": (1.0 + 0.08 * f2, 1.04 + 0.14 * f2, 1.0 + 0.08 * f2)},
                "TailFlame": {"scale": (1.0 - 0.08 * f3, 1.05 + 0.16 * f3, 1.0 - 0.08 * f3)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        gallop = math.sin(2 * math.pi * t + 0.5)
        f1 = math.sin(4 * math.pi * t)
        f2 = math.cos(4 * math.pi * t)
        f3 = math.sin(8 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 6 * gallop)],
                "Head": [((1, 0, 0), -5 * gallop)],
                "ManeFlameA": [((1, 0, 0), -14), ((0, 1, 0), 12 * f1)],
                "ManeFlameB": [((1, 0, 0), -12), ((0, 1, 0), -12 * f2)],
                "LegFL": [((1, 0, 0), 28 * s)],
                "LegBR": [((1, 0, 0), 28 * s)],
                "LegFR": [((1, 0, 0), -28 * s)],
                "LegBL": [((1, 0, 0), -28 * s)],
                "Tail": [((1, 0, 0), 16 * gallop)],
                "TailFlame": [((1, 0, 0), -14), ((0, 1, 0), 16 * f3)],
            },
            (0, 0, 0.032 * abs(s)),
            {
                "ManeFlameA": {"scale": (0.96, 1.06 + 0.16 * f1, 0.96)},
                "ManeFlameB": {"scale": (0.96, 1.06 + 0.16 * f2, 0.96)},
                "TailFlame": {"scale": (0.95, 1.08 + 0.18 * f3, 0.95)},
            },
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -20 * w)],
                    "LegFL": [((1, 0, 0), -42 * w)],
                    "LegFR": [((1, 0, 0), -42 * w)],
                    "ManeFlameA": [((1, 0, 0), 10 * w)],
                    "ManeFlameB": [((1, 0, 0), 12 * w)],
                },
                (0, 0.06 * w, 0.06 * w),
                {
                    "ManeFlameA": {"scale": (1.0 + 0.12 * w, 1.0 + 0.18 * w, 1.0 + 0.12 * w)},
                    "ManeFlameB": {"scale": (1.0 + 0.12 * w, 1.0 + 0.18 * w, 1.0 + 0.12 * w)},
                    "TailFlame": {"scale": (1.0 + 0.15 * w, 1.0 + 0.22 * w, 1.0 + 0.15 * w)},
                },
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        f = math.sin(6 * math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -20 * blend + 20 * p)],
                "Head": [((1, 0, 0), 14 * p)],
                "ManeFlameA": [((1, 0, 0), -16 * p), ((0, 1, 0), 14 * f)],
                "ManeFlameB": [((1, 0, 0), -14 * p), ((0, 1, 0), -14 * f)],
                "TailFlame": [((1, 0, 0), -16 * p), ((0, 1, 0), 18 * f)],
                "LegFL": [((1, 0, 0), -42 * blend + 36 * p)],
                "LegFR": [((1, 0, 0), -42 * blend + 36 * p)],
                "LegBL": [((1, 0, 0), -38 * p)],
                "LegBR": [((1, 0, 0), -38 * p)],
            },
            (0, -0.26 * p + 0.06 * blend, 0.08 * p + 0.06 * blend),
            {
                "ManeFlameA": {"scale": (1.0 + 0.16 * p, 1.0 + 0.34 * p + 0.06 * f, 1.0 + 0.16 * p)},
                "ManeFlameB": {"scale": (1.0 + 0.16 * p, 1.0 + 0.34 * p - 0.06 * f, 1.0 + 0.16 * p)},
                "TailFlame": {"scale": (1.0 + 0.22 * p, 1.0 + 0.42 * p + 0.08 * f, 1.0 + 0.22 * p)},
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "Tail": [((1, 0, 0), -16 * p)],
                "ManeFlameA": [((0, 1, 0), 18 * p)],
                "ManeFlameB": [((0, 1, 0), -18 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
            {
                "ManeFlameA": {"scale": (1.0 - 0.16 * p, 1.0 - 0.24 * p, 1.0 - 0.16 * p)},
                "ManeFlameB": {"scale": (1.0 - 0.16 * p, 1.0 - 0.24 * p, 1.0 - 0.16 * p)},
                "TailFlame": {"scale": (1.0 - 0.18 * p, 1.0 - 0.28 * p, 1.0 - 0.18 * p)},
            },
        )

    bake_and_finish(
        "ponytajoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.74,
        ortho_scale=1.72,
        face_target=head_c,
        face_ortho=0.46,
    )


# ======================================================================================
# 6. MAGIKARPJOE (#129 Magikarp) — plump orange scaled fish above splash + gold crown
# ======================================================================================
def build_magikarpjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#f25322",
        "orange_dk": "#c53514",
        "orange_scale": "#ff6a33",
        "belly": "#f9b879",
        "gold_pearl": "#f7cb28",
        "white": "#f5f7fb",
        "cream_fin": "#fff9e8",
        "splash": "#5ec2f5",
        "splash_hi": "#b8ebff",
    }
    tags = ["root", "splash", "body", "head", "fin_l", "fin_r", "tail"]
    head_c = (0.0, -0.11, 0.58)
    head_s = (0.94, 0.90, 0.90)
    col, mat_pal, body = setup_creature(
        "magikarpjoe",
        "Magikarpjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=251,
        cowl_main="orange",
        cowl_accent="orange_dk",
        cowl_extra=0.022,
    )

    # Gleaming golden 3-point dorsal crown fin ABOVE Joe's hairline + flowing golden barbels
    body.tag = "head"
    for cx, cz_tip, rx in ((-0.095, 0.95, 0.036), (0.0, 1.02, 0.044), (0.095, 0.95, 0.036)):
        body.cone((cx * 0.72, 0.01, 0.77), (cx * 1.15, 0.08, cz_tip), rx, "gold_pearl", segs=5)
    body.rounded_belt_or_collar((0.0, 0.01, 0.78), 0.095, 0.048, 0.042, "gold_pearl", segs=12)

    # Long curved flowing golden Magikarp barbels sweeping smoothly from lower cheek corners
    for side in (1, -1):
        body.tail(
            [
                ((0.145 * side, -0.13, 0.45), 0.023, 0.023),
                ((0.28 * side, -0.15, 0.39), 0.018, 0.018),
                ((0.43 * side, -0.12, 0.35), 0.014, 0.014),
                ((0.54 * side, -0.05, 0.43), 0.006, 0.006),
            ],
            "gold_pearl",
            segs=6,
            cap_start="gold_pearl",
            cap_end="gold_pearl",
            smooth_path=True,
        )

    # Plump orange-red scaled fish body poised angled/upright behind & below Joe's face
    body.tag = "body"
    fish_sec = core.Sec(
        [
            (0.20, 0.21, 0.078, 0.088, 0.108),
            (0.32, 0.12, 0.168, 0.184, 0.222),
            (0.45, 0.07, 0.198, 0.192, 0.248),
            (0.60, 0.04, 0.178, 0.168, 0.212),
            (0.73, 0.01, 0.122, 0.118, 0.142),
        ],
        pf=0.9,
        pb=1.0,
    )
    body.loft(
        [fish_sec.ring(z, 12) for z in fish_sec.z],
        lambda k, i: "belly" if k <= 2 and i in (0, 1, 11) else ("orange_dk" if k == 0 else "orange"),
        cap_start="orange_dk",
        cap_end="orange",
    )
    # Sculpted overlapping glossy scale chevrons on the fish flanks
    for side in (1, -1):
        for sy, sz in ((0.06, 0.54), (0.11, 0.44), (0.15, 0.34)):
            body.sphere((0.172 * side, sy, sz), 0.024, 0.042, 0.036, "orange_scale", segs=7, rings=4)
    # Golden dorsal fin ridge behind upper fish body
    body.cone((0.0, 0.21, 0.62), (0.0, 0.35, 0.80), 0.052, "gold_pearl", segs=5)

    # Scalloped 3-lobe cream-white pectoral fins matching Gen-1 Magikarp's rayed fins
    for side, tag in ((1, "fin_l"), (-1, "fin_r")):
        body.tag = tag
        fin_pts = [
            Vector((0.17 * side, 0.03, 0.43)),
            Vector((0.34 * side, 0.06, 0.54)),
            Vector((0.46 * side, 0.09, 0.49)),
            Vector((0.40 * side, 0.10, 0.44)),
            Vector((0.47 * side, 0.11, 0.40)),
            Vector((0.39 * side, 0.11, 0.35)),
            Vector((0.43 * side, 0.11, 0.30)),
            Vector((0.30 * side, 0.10, 0.28)),
            Vector((0.18 * side, 0.07, 0.34)),
        ]
        body.bevel_plate(fin_pts, Vector((0.0, 0.022, -0.016)), "cream_fin", "white", "white", bevel=0.20)

    # Broad scalloped cream-white forked caudal tail fin sweeping back and upward
    body.tag = "tail"
    upper_lobe = [
        Vector((-0.012, 0.23, 0.25)),
        Vector((-0.012, 0.39, 0.46)),
        Vector((-0.012, 0.55, 0.44)),
        Vector((-0.012, 0.49, 0.33)),
        Vector((-0.012, 0.36, 0.25)),
    ]
    lower_lobe = [
        Vector((-0.012, 0.24, 0.23)),
        Vector((-0.012, 0.39, 0.24)),
        Vector((-0.012, 0.52, 0.15)),
        Vector((-0.012, 0.42, 0.11)),
        Vector((-0.012, 0.34, 0.15)),
    ]
    body.bevel_plate(upper_lobe, Vector((0.024, 0.0, 0.0)), "cream_fin", "white", "white", bevel=0.20)
    body.bevel_plate(lower_lobe, Vector((0.024, 0.0, 0.0)), "cream_fin", "white", "white", bevel=0.20)

    # Sculpted glossy light-blue splash burst grounded cleanly at Z=0 and rising to cradle the fish
    body.tag = "splash"
    body.sphere((0.0, 0.05, 0.032), 0.26, 0.25, 0.032, "splash", segs=12, rings=4)
    body.sphere((0.0, 0.11, 0.11), 0.16, 0.15, 0.10, "splash", segs=10, rings=5)
    for i in range(8):
        ang = 2.0 * math.pi * i / 8.0 + 0.25
        ca, sa = math.cos(ang), math.sin(ang)
        r_mid = 0.22 + 0.02 * (i % 2)
        r_tip = 0.31 + 0.04 * (i % 2)
        z_tip = 0.165 + 0.035 * (i % 2)
        body.fur_plume(
            (ca * 0.14, 0.06 + sa * 0.14, 0.025),
            (ca * r_mid, 0.06 + sa * r_mid, 0.095),
            (ca * r_tip, 0.06 + sa * r_tip, z_tip),
            0.082,
            0.060,
            "splash",
            "splash_hi",
            segs=5,
        )
        body.sphere((ca * (r_tip + 0.015), 0.06 + sa * (r_tip + 0.015), z_tip + 0.025), 0.020, 0.020, 0.024, "splash_hi", segs=6, rings=4)

    core.finalize(body, mat_pal, col, seed=252, jitter=0.030, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.05, 0.04), (0.0, 0.05, 0.22)),
        ("Splash", "Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.10, 0.26), (0.0, 0.06, 0.62)),
        ("Head", "Body", (0.0, -0.06, 0.52), (0.0, -0.11, 0.78)),
        ("Fin.L", "Body", (0.17, 0.04, 0.40), (0.42, 0.10, 0.42)),
        ("Fin.R", "Body", (-0.17, 0.04, 0.40), (-0.42, 0.10, 0.42)),
        ("Tail", "Body", (0.0, 0.23, 0.23), (0.0, 0.45, 0.28)),
    ]
    arm = core.build_armature_from_spec("Magikarpjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict(
            {
                "root": "Root",
                "splash": "Splash",
                "body": "Body",
                "head": "Head",
                "fin_l": "Fin.L",
                "fin_r": "Fin.R",
                "tail": "Tail",
            }
        ),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        flop = math.sin(4 * math.pi * t)
        ripple = abs(s)
        return (
            {
                "Body": [((0, 1, 0), 10 * s), ((1, 0, 0), 4 * flop)],
                "Head": [((0, 0, 1), 6 * s)],
                "Fin.L": [((0, 1, 0), 18 * flop)],
                "Fin.R": [((0, 1, 0), -18 * flop)],
                "Tail": [((0, 0, 1), 20 * flop)],
                "Splash": [((0, 0, 1), 10 * s)],
            },
            (0, 0, 0.045 * ripple),
            {
                "Splash": {"scale": (0.96 + 0.12 * ripple, 0.90 + 0.24 * abs(flop), 0.96 + 0.12 * ripple), "loc": (0.0, 0.0, -0.025 * ripple)},
            },
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(s)
        ripple = abs(math.sin(4 * math.pi * t))
        return (
            {
                "Body": [((0, 1, 0), 16 * s), ((1, 0, 0), 12 * hop)],
                "Fin.L": [((0, 1, 0), 28 * s)],
                "Fin.R": [((0, 1, 0), 28 * s)],
                "Tail": [((0, 0, 1), 28 * s)],
                "Splash": [((0, 0, 1), 18 * s)],
            },
            (0, 0, 0.11 * hop),
            {
                "Splash": {"scale": (0.94 + 0.20 * ripple, 0.86 + 0.34 * hop, 0.94 + 0.20 * ripple), "loc": (0.0, 0.0, -0.075 * hop)},
            },
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {"Body": [((1, 0, 0), -18 * w)], "Head": [((1, 0, 0), -12 * w)], "Tail": [((0, 0, 1), 25 * w)], "Splash": [((0, 0, 1), -14 * w)]},
                (0, 0.06 * w, 0.08 * w),
                {
                    "Splash": {"scale": (1.0 + 0.14 * w, 1.0 - 0.14 * w, 1.0 + 0.14 * w), "loc": (0.0, 0.0, -0.05 * w)},
                },
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -18 * blend + 26 * p)],
                "Head": [((1, 0, 0), -12 * blend + 16 * p)],
                "Fin.L": [((0, 0, 1), 36 * p)],
                "Fin.R": [((0, 0, 1), -36 * p)],
                "Tail": [((0, 0, 1), 25 * blend - 36 * p)],
                "Splash": [((0, 0, 1), -14 * blend + 24 * p)],
            },
            (0, -0.24 * p + 0.06 * blend, 0.14 * p + 0.08 * blend),
            {
                "Splash": {
                    "scale": (1.0 + 0.30 * p + 0.14 * blend, 1.0 + 0.42 * p - 0.14 * blend, 1.0 + 0.30 * p + 0.14 * blend),
                    "loc": (0.0, 0.0, -0.10 * p - 0.05 * blend),
                },
            },
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p), ((0, 1, 0), 14 * p)],
                "Fin.L": [((0, 1, 0), -30 * p)],
                "Fin.R": [((0, 1, 0), 30 * p)],
                "Splash": [((0, 0, 1), -20 * p)],
            },
            (0, 0.14 * p, 0.06 * p),
            {
                "Splash": {"scale": (1.0 + 0.24 * p, 1.0 - 0.18 * p, 1.0 + 0.24 * p), "loc": (0.0, 0.0, -0.04 * p)},
            },
        )

    bake_and_finish(
        "magikarpjoe",
        col,
        arm,
        [("Idle", 1.8, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.48,
        ortho_scale=1.38,
        face_target=head_c,
    )


BUILDERS = {
    "gastlyjoe": build_gastlyjoe,
    "dittojoe": build_dittojoe,
    "pidgeottojoe": build_pidgeottojoe,
    "onixjoe": build_onixjoe,
    "ponytajoe": build_ponytajoe,
    "magikarpjoe": build_magikarpjoe,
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
    print(f"Built {len(targets)} Batch B title-screen creatures successfully.")


if __name__ == "__main__":
    main()
