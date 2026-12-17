"""Build and export Batch B of the 6 Gen 1 Title Screen Joe-faced creatures in Blender 5.1.

Creatures:
  1. gastlyjoe    (#092 Gastly)    ~1.05 m floating charcoal-indigo orb with spectral gas halo & hover wisps
  2. dittojoe     (#132 Ditto)     ~0.72 m squishy lavender-pink slime blob grounded flat at Z=0
  3. pidgeottojoe (#017 Pidgeotto) ~1.24 m proud brown-and-cream raptor with crimson crest, wide wings & banded tail
  4. onixjoe      (#095 Onix)      ~1.66 m S-curving chain of 8 faceted stone boulders with tall forehead horn
  5. ponytajoe    (#077 Ponyta)    ~1.24 m sleek cream-white flame horse quadruped with blazing mane, fetlocks & tail
  6. magikarpjoe  (#129 Magikarp)  ~1.00 m plump orange-red fish poised over light-blue splash with golden crown & barbels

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
from blender.build_creatures import bake_and_finish, make_w_dict  # noqa: E402
from blender.build_creatures_ext import (  # noqa: E402
    add_biped_leg,
    add_hover_stones,
    add_quad_leg,
    setup_creature,
)


def _add_faceted_boulder(
    body: core.Part,
    center: tuple[float, float, float],
    radii: tuple[float, float, float],
    pal_main: str,
    pal_accent: str,
    crag_dir: tuple[float, float, float] = (0.0, 0.0, 1.0),
):
    """Build a chiseled low-poly rock boulder with subtle faceted ridge plates."""
    cx, cy, cz = center
    rx, ry, rz = radii
    body.sphere(center, rx, ry, rz, pal_main, segs=8, rings=4)
    dx, dy, dz = crag_dir
    body.octa(
        (cx + dx * rx * 0.34, cy + dy * ry * 0.34, cz + dz * rz * 0.34),
        rx * 0.68,
        ry * 0.66,
        rz * 0.68,
        pal_accent,
    )


def _add_flame_tuft(
    body: core.Part,
    base: tuple[float, float, float],
    tip: tuple[float, float, float],
    radius: float,
    pal_out: str,
    pal_mid: str,
    pal_in: str,
    segs: int = 6,
):
    """Build a layered low-poly flame tongue with visible outer, mid-amber, and yellow core licks."""
    b = Vector(base)
    t = Vector(tip)
    dir_v = t - b
    body.cone(b, t, radius, pal_out, segs=segs)
    # Offset amber and yellow licks forward/up/laterally so all 3 fire layers pop in front, 3/4, and side views
    mid_b = b + Vector((radius * 0.28, -0.018, 0.010))
    mid_t = b + dir_v * 0.84 + Vector((radius * 0.42, -0.028, 0.022))
    body.cone(mid_b, mid_t, radius * 0.70, pal_mid, segs=segs)
    in_b = b + Vector((-radius * 0.24, -0.020, 0.014))
    in_t = b + dir_v * 0.66 + Vector((-radius * 0.34, -0.032, 0.015))
    body.cone(in_b, in_t, radius * 0.50, pal_in, segs=5)


# ======================================================================================
# 1. GASTLYJOE (#092 Gastly) — floating shadow orb + halo of violet-magenta spectral gas
# ======================================================================================
def build_gastlyjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "charcoal": "#1e182b",
        "charcoal_dk": "#110d1b",
        "violet": "#6f38b8",
        "orchid": "#9d57e3",
        "magenta": "#c946b8",
    }
    tags = ["root", "body", "head", "gas"]
    head_c = (0.0, -0.11, 0.62)
    head_s = (0.94, 0.90, 0.92)
    col, mat_pal, body = setup_creature(
        "gastlyjoe",
        "Gastlyjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=201,
        cowl_main=None,
    )

    # Dark charcoal-indigo shadow sphere cradling Joe's face from behind (front stays <= -0.19, behind face)
    body.tag = "body"
    body.sphere((0.0, 0.05, 0.62), 0.275, 0.235, 0.275, "charcoal", segs=12, rings=7)
    body.sphere((0.0, 0.14, 0.63), 0.245, 0.210, 0.245, "charcoal_dk", segs=10, rings=5)

    # Dramatic halo of jagged violet-purple & magenta spectral gas plumes around perimeter (never crossing front face)
    body.tag = "gas"
    n_plumes = 12
    for i in range(n_plumes):
        ang = 2.0 * math.pi * i / n_plumes + 0.18
        ca, sa = math.cos(ang), math.sin(ang)
        base_r = 0.24
        tip_r = 0.49 + 0.07 * (i % 3)
        y_base = 0.09 + 0.04 * (i % 2)
        y_tip = 0.16 + 0.08 * ((i + 1) % 3)
        bx, bz = ca * base_r, 0.62 + sa * base_r
        tx, tz = ca * tip_r, 0.62 + sa * tip_r
        pal_cone = ("violet", "orchid", "magenta")[i % 3]
        body.cone((bx, y_base, bz), (tx, y_tip, tz), 0.095, pal_cone, segs=6)

        # Flanking spectral gas octas for billowy haunted silhouette
        mid_r = 0.34 + 0.03 * (i % 2)
        ang2 = ang + 0.26
        ox, oz = math.cos(ang2) * mid_r, 0.62 + math.sin(ang2) * mid_r
        body.octa((ox, 0.15 + 0.03 * (i % 2), oz), 0.105, 0.095, 0.105, "violet" if i % 2 == 0 else "magenta")

    # Billowing back-cloud wisps behind the orb
    for ox, oy, oz, rx, ry, rz, pk in (
        (0.00, 0.28, 0.72, 0.18, 0.15, 0.18, "violet"),
        (0.18, 0.24, 0.56, 0.14, 0.13, 0.14, "orchid"),
        (-0.18, 0.24, 0.56, 0.14, 0.13, 0.14, "orchid"),
        (0.00, 0.26, 0.44, 0.15, 0.14, 0.13, "charcoal_dk"),
    ):
        body.octa((ox, oy, oz), rx, ry, rz, pk)

    # Dark hover wisps & tiny spectral embers grounded near Z=0
    add_hover_stones(
        body,
        [
            (0.16, -0.04, 0.055, 0.055, 0.055, 0.055),
            (-0.17, 0.05, 0.052, 0.052, 0.052, 0.052),
            (0.02, 0.18, 0.050, 0.050, 0.050, 0.050),
        ],
        "charcoal_dk",
    )
    add_hover_stones(
        body,
        [
            (0.26, 0.08, 0.075, 0.038, 0.038, 0.046),
            (-0.25, -0.02, 0.078, 0.036, 0.036, 0.044),
        ],
        "violet",
    )

    core.finalize(body, mat_pal, col, seed=202, jitter=0.032, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.20), (0.0, 0.0, 0.42)),
        ("Body", "Root", (0.0, 0.05, 0.46), (0.0, 0.05, 0.78)),
        ("Head", "Body", (0.0, -0.11, 0.54), (0.0, -0.11, 0.78)),
        ("Gas", "Body", (0.0, 0.12, 0.62), (0.0, 0.12, 0.90)),
    ]
    arm = core.build_armature_from_spec("Gastlyjoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "gas": "Gas"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 4 * s), ((0, 1, 0), 4 * c)],
                "Head": [((0, 0, 1), 6 * c)],
                "Gas": [((0, 1, 0), 18 * s), ((0, 0, 1), 10 * c)],
            },
            (0, 0, 0.055 * s + 0.055),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 14), ((0, 1, 0), 7 * s)],
                "Gas": [((0, 1, 0), 30 * s), ((1, 0, 0), -10)],
            },
            (0, 0, 0.06 + 0.04 * abs(s)),
        )

    def attack(t):
        if t < 0.30:
            w = math.sin(math.pi * 0.5 * (t / 0.30))
            return (
                {"Body": [((1, 0, 0), -14 * w)], "Gas": [((0, 1, 0), -35 * w)]},
                (0, 0.12 * w, 0.04 * w),
            )
        u = (t - 0.30) / 0.70
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 22 * p)],
                "Head": [((1, 0, 0), -10 * p)],
                "Gas": [((0, 1, 0), 180 * u)],
            },
            (0, -0.26 * p + 0.12 * blend, 0.08 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Gas": [((0, 1, 0), 26 * p), ((1, 0, 0), -14 * p)],
            },
            (0, 0.16 * p, 0.04 * p),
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
# 2. DITTOJOE (#132 Ditto) — squishy amorphous lavender-pink slime blob grounded at Z=0
# ======================================================================================
def build_dittojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "pink": "#db8cd7",
        "pink_hi": "#efb5ee",
        "pink_dk": "#a95da8",
        "lilac": "#c776d4",
    }
    tags = ["root", "body", "head", "arm_l", "arm_r"]
    head_c = (0.0, -0.10, 0.44)
    head_s = (0.98, 0.90, 0.90)
    col, mat_pal, body = setup_creature(
        "dittojoe",
        "Dittojoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=211,
        cowl_main="pink",
        cowl_accent="pink_hi",
        cowl_extra=0.024,
    )

    # Wavy Ditto crown lobes above Joe's hairline
    body.tag = "head"
    body.sphere((0.115, 0.02, 0.645), 0.095, 0.090, 0.075, "pink_hi", segs=10, rings=5)
    body.sphere((-0.115, 0.02, 0.645), 0.095, 0.090, 0.075, "pink_hi", segs=10, rings=5)
    body.sphere((0.0, 0.05, 0.665), 0.085, 0.085, 0.068, "pink", segs=8, rings=4)

    # Wide squishy amorphous slime torso grounded cleanly flat at Z=0
    body.tag = "body"
    blob_sec = core.Sec(
        [
            (0.00, 0.04, 0.41, 0.30, 0.34),
            (0.11, 0.03, 0.39, 0.28, 0.32),
            (0.24, 0.02, 0.31, 0.22, 0.27),
            (0.39, 0.02, 0.23, 0.16, 0.22),
            (0.53, 0.03, 0.17, 0.12, 0.18),
        ],
        pf=0.95,
        pb=1.0,
    )
    rings = [blob_sec.ring(z, 14) for z in blob_sec.z]
    body.loft(rings, lambda k, _i: "pink_dk" if k == 0 else ("pink_hi" if k >= 3 else "pink"), cap_start="pink_dk", cap_end="pink_hi")

    # Wavy pseudopod lobes forming Ditto's blobby puddle skirt at Z=0
    body.tag = "root"
    lobe_specs = [
        (0.34, -0.14, 0.068, 0.13, 0.12, 0.068, "pink"),
        (-0.34, -0.14, 0.068, 0.13, 0.12, 0.068, "pink"),
        (0.41, 0.06, 0.072, 0.14, 0.13, 0.072, "lilac"),
        (-0.41, 0.06, 0.072, 0.14, 0.13, 0.072, "lilac"),
        (0.26, 0.28, 0.074, 0.14, 0.13, 0.074, "pink_dk"),
        (-0.26, 0.28, 0.074, 0.14, 0.13, 0.074, "pink_dk"),
        (0.00, 0.34, 0.076, 0.15, 0.13, 0.076, "pink"),
        (0.00, -0.25, 0.062, 0.16, 0.11, 0.062, "pink_dk"),
    ]
    for lx, ly, lz, rx, ry, rz, pk in lobe_specs:
        body.sphere((lx, ly, lz), rx, ry, rz, pk, segs=10, rings=5)

    # Two small stubby side arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.limb(
            [
                ((0.26 * side, -0.01, 0.31), 0.072, 0.068),
                ((0.38 * side, -0.04, 0.34), 0.062, 0.058),
                ((0.46 * side, -0.06, 0.37), 0.044, 0.044),
            ],
            "pink_hi",
            segs=8,
            cap_start="pink",
            cap_end="pink_hi",
        )

    core.finalize(body, mat_pal, col, seed=212, jitter=0.028, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.02, 0.08), (0.0, 0.02, 0.22)),
        ("Body", "Root", (0.0, 0.02, 0.18), (0.0, 0.02, 0.44)),
        ("Head", "Body", (0.0, -0.04, 0.40), (0.0, -0.10, 0.62)),
        ("Arm.L", "Body", (0.26, -0.01, 0.31), (0.46, -0.06, 0.37)),
        ("Arm.R", "Body", (-0.26, -0.01, 0.31), (-0.46, -0.06, 0.37)),
    ]
    arm = core.build_armature_from_spec("Dittojoe", bones, col)
    core.skin_by_tags(
        arm,
        make_w_dict({"root": "Root", "body": "Body", "head": "Head", "arm_l": "Arm.L", "arm_r": "Arm.R"}),
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 6 * s), ((1, 0, 0), 4 * c)],
                "Head": [((0, 0, 1), 6 * s)],
                "Arm.L": [((0, 1, 0), 16 * s)],
                "Arm.R": [((0, 1, 0), -16 * s)],
            },
            (0, 0, 0.025 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(math.sin(2 * math.pi * t))
        return (
            {
                "Body": [((1, 0, 0), 12 * hop), ((0, 1, 0), 8 * s)],
                "Arm.L": [((0, 1, 0), 26 * s), ((1, 0, 0), -16 * hop)],
                "Arm.R": [((0, 1, 0), 26 * s), ((1, 0, 0), -16 * hop)],
            },
            (0, 0, 0.075 * hop),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {"Body": [((1, 0, 0), -14 * w)], "Arm.L": [((0, 1, 0), -25 * w)], "Arm.R": [((0, 1, 0), 25 * w)]},
                (0, 0.08 * w, 0.01 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -14 * blend + 26 * p)],
                "Arm.L": [((0, 0, 1), 40 * p)],
                "Arm.R": [((0, 0, 1), -40 * p)],
            },
            (0, -0.26 * p + 0.08 * blend, 0.09 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -22 * p)],
                "Arm.L": [((0, 1, 0), -35 * p)],
                "Arm.R": [((0, 1, 0), 35 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "dittojoe",
        col,
        arm,
        [("Idle", 2.0, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.38,
        ortho_scale=1.28,
        face_target=head_c,
    )


# ======================================================================================
# 3. PIDGEOTTOJOE (#017 Pidgeotto) — brown-and-cream raptor + crimson crest + wide wings
# ======================================================================================
def build_pidgeottojoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "brown": "#9b673f",
        "brown_dk": "#6b4326",
        "cream": "#f6ead0",
        "crest": "#e2476f",
        "crest_hi": "#ff6f8d",
        "gold": "#f2be35",
        "claw": "#ece4d4",
    }
    tags = ["root", "body", "head", "wing_l", "wing_r", "tail", "leg_l", "leg_r"]
    head_c = (0.0, -0.09, 0.84)
    head_s = (0.94, 0.90, 0.90)
    col, mat_pal, body = setup_creature(
        "pidgeottojoe",
        "Pidgeottojoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=221,
        cowl_main="brown",
        cowl_accent="crest",
        cowl_extra=0.022,
    )

    # Long sweeping crimson-pink head crest ABOVE Joe's hairline + side cheek plumage
    body.tag = "head"
    body.cone((0.0, -0.04, 1.03), (0.0, 0.32, 1.24), 0.068, "crest", segs=6)
    body.cone((0.0, -0.01, 1.02), (0.0, 0.25, 1.15), 0.050, "crest_hi", segs=5)
    for side in (1, -1):
        body.cone((0.05 * side, -0.01, 1.01), (0.10 * side, 0.26, 1.17), 0.042, "crest", segs=5)
        body.cone((0.12 * side, -0.02, 0.93), (0.20 * side, 0.11, 1.01), 0.042, "brown_dk", segs=5)

    # Proud brown-and-cream raptor torso
    body.tag = "body"
    torso_sec = core.Sec(
        [
            (0.24, 0.04, 0.13, 0.12, 0.14),
            (0.42, 0.02, 0.20, 0.18, 0.20),
            (0.58, 0.00, 0.18, 0.17, 0.18),
            (0.70, -0.03, 0.13, 0.12, 0.13),
        ]
    )
    body.loft(
        [torso_sec.ring(z, 12) for z in torso_sec.z],
        lambda _k, i: "cream" if i in (0, 1, 2, 10, 11) else "brown",
        cap_start="brown_dk",
        cap_end="brown",
    )

    # Wide outstretched brown-and-cream wings
    for side, tag in ((1, "wing_l"), (-1, "wing_r")):
        body.tag = tag
        w_pts = [
            Vector((0.15 * side, 0.00, 0.62)),
            Vector((0.40 * side, 0.04, 0.72)),
            Vector((0.72 * side, 0.12, 0.67)),
            Vector((0.76 * side, 0.23, 0.48)),
            Vector((0.46 * side, 0.18, 0.44)),
            Vector((0.19 * side, 0.10, 0.46)),
        ]
        body.plate(w_pts, Vector((0.0, 0.026, -0.024)), "brown", "cream")
        body.limb(
            [
                ((0.15 * side, -0.01, 0.63), 0.032, 0.026),
                ((0.41 * side, 0.03, 0.73), 0.028, 0.024),
                ((0.72 * side, 0.11, 0.67), 0.018, 0.015),
            ],
            "brown_dk",
            segs=6,
        )
        for i, fz in enumerate((0.55, 0.47)):
            f_pts = [
                Vector(((0.40 - i * 0.12) * side, 0.13, fz)),
                Vector(((0.78 - i * 0.12) * side, 0.21, fz - 0.02)),
                Vector(((0.72 - i * 0.12) * side, 0.25, fz - 0.09)),
                Vector(((0.35 - i * 0.12) * side, 0.16, fz - 0.06)),
            ]
            body.plate(f_pts, Vector((0.0, 0.018, -0.016)), "cream" if i == 0 else "brown_dk")

    # Banded pink-and-gold tail fan
    body.tag = "tail"
    for dx, p_key in ((-0.145, "crest"), (-0.050, "gold"), (0.050, "gold"), (0.145, "crest")):
        body.box((dx, 0.26, 0.27), 0.082, 0.28, 0.024, p_key, rot_euler=(-0.36, 0.0, -dx * 2.1))
    # Outer crimson-pink fan tips & gold inner accent band
    for dx in (-0.165, 0.0, 0.165):
        body.box((dx, 0.35, 0.23), 0.072, 0.15, 0.022, "crest", rot_euler=(-0.36, 0.0, -dx * 1.9))

    # Grounded raptor legs & talons at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.limb(
            [
                ((0.10 * side, 0.01, 0.28), 0.058, 0.058),
                ((0.11 * side, -0.01, 0.14), 0.034, 0.034),
                ((0.11 * side, -0.02, 0.024), 0.026, 0.034),
            ],
            "gold",
            segs=7,
            cap_start="cream",
            cap_end="gold",
        )
        for dx in (-0.028, 0.0, 0.028):
            body.cone((0.11 * side + dx, -0.04, 0.020), (0.11 * side + dx, -0.115, 0.005), 0.014, "claw", segs=5)
        body.cone((0.11 * side, 0.00, 0.020), (0.11 * side, 0.065, 0.005), 0.013, "claw", segs=5)

    core.finalize(body, mat_pal, col, seed=222, jitter=0.034, shade_min=0.72)

    bones = [
        ("Root", None, (0.0, 0.0, 0.28), (0.0, 0.0, 0.44)),
        ("Body", "Root", (0.0, 0.0, 0.44), (0.0, -0.03, 0.70)),
        ("Head", "Body", (0.0, -0.05, 0.70), (0.0, -0.09, 0.98)),
        ("Wing.L", "Body", (0.15, 0.00, 0.62), (0.72, 0.12, 0.62)),
        ("Wing.R", "Body", (-0.15, 0.00, 0.62), (-0.72, 0.12, 0.62)),
        ("Tail", "Root", (0.0, 0.14, 0.29), (0.0, 0.36, 0.20)),
        ("Leg.L", "Root", (0.10, 0.01, 0.28), (0.11, -0.02, 0.02)),
        ("Leg.R", "Root", (-0.10, 0.01, 0.28), (-0.11, -0.02, 0.02)),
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
        return (
            {
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((0, 0, 1), 6 * math.cos(2 * math.pi * t))],
                "Wing.L": [((0, 1, 0), 12 * s)],
                "Wing.R": [((0, 1, 0), -12 * s)],
                "Tail": [((1, 0, 0), 8 * s)],
            },
            (0, 0, 0.016 * abs(s)),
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
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 24 * p)],
                "Head": [((1, 0, 0), -14 * p)],
                "Wing.L": [((0, 1, 0), -38 * p), ((0, 0, 1), 22 * p)],
                "Wing.R": [((0, 1, 0), 38 * p), ((0, 0, 1), -22 * p)],
            },
            (0, -0.22 * p, 0.14 * p),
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
# 4. ONIXJOE (#095 Onix) — dramatic S-curving chain of 8 faceted stone boulders + horn
# ======================================================================================
def build_onixjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "stone": "#8b919d",
        "stone_hi": "#b1b8c4",
        "stone_dk": "#5c626e",
        "horn": "#777d8a",
    }
    tags = ["root", "seg2", "seg1", "head", "tail1", "tail2"]
    head_c = (0.0, -0.18, 1.18)
    head_s = (1.02, 0.96, 0.96)
    col, mat_pal, body = setup_creature(
        "onixjoe",
        "Onixjoe",
        pal,
        tags,
        head_c=head_c,
        head_s=head_s,
        seed=231,
        cowl_main="stone",
        cowl_accent="stone_hi",
        cowl_extra=0.030,
    )

    # Bold faceted rock head backing & crags + tall grey forehead horn ABOVE Joe's hairline
    body.tag = "head"
    _add_faceted_boulder(body, (0.0, 0.04, 1.21), (0.24, 0.21, 0.23), "stone", "stone_hi", (0.0, 1.0, 0.4))
    for side in (1, -1):
        body.octa((0.20 * side, -0.05, 1.22), 0.095, 0.11, 0.12, "stone_dk")
        body.octa((0.18 * side, -0.08, 1.06), 0.085, 0.10, 0.08, "stone_hi")
    # Tall angular grey forehead horn cleanly above Joe's hairline (z ~ 1.35)
    body.cone((0.0, -0.15, 1.37), (0.0, -0.20, 1.43), 0.072, "stone_dk", segs=6, r_tip=0.058)
    body.cone((0.0, -0.18, 1.42), (0.0, -0.24, 1.67), 0.058, "horn", segs=6)

    # Dramatic rising & S-curving chain of 8 faceted grey stone boulders grounded cleanly at Z=0
    boulder_chain = [
        # (tag, center, radii, pal_main, pal_accent, crag_dir)
        ("seg1", (0.08, -0.04, 0.92), (0.23, 0.22, 0.21), "stone", "stone_hi", (0.5, -0.3, 0.3)),
        ("seg1", (0.16, 0.09, 0.68), (0.24, 0.22, 0.22), "stone_hi", "stone", (0.7, 0.2, 0.2)),
        ("seg2", (0.05, 0.21, 0.44), (0.24, 0.23, 0.22), "stone", "stone_dk", (0.3, 0.6, 0.2)),
        ("root", (-0.14, 0.16, 0.21), (0.24, 0.23, 0.21), "stone_dk", "stone", (-0.4, 0.4, 0.5)),
        ("root", (-0.34, 0.02, 0.17), (0.19, 0.19, 0.17), "stone", "stone_hi", (-0.6, -0.3, 0.4)),
        ("tail1", (-0.37, 0.22, 0.28), (0.15, 0.15, 0.15), "stone_hi", "stone", (-0.5, 0.4, 0.4)),
        ("tail2", (-0.25, 0.41, 0.44), (0.12, 0.12, 0.13), "stone", "stone_dk", (-0.2, 0.6, 0.5)),
        ("tail2", (-0.12, 0.54, 0.60), (0.085, 0.085, 0.105), "stone_dk", "stone", (0.2, 0.4, 0.8)),
    ]
    for tag, ctr, rads, pm, pa, cdir in boulder_chain:
        body.tag = tag
        _add_faceted_boulder(body, ctr, rads, pm, pa, cdir)

    # Rocky tapered tail tip spike on the 8th boulder
    body.tag = "tail2"
    body.cone((-0.12, 0.54, 0.66), (-0.05, 0.61, 0.81), 0.068, "stone_hi", segs=6)

    core.finalize(body, mat_pal, col, seed=232, jitter=0.042, shade_min=0.70)

    bones = [
        ("Root", None, (-0.14, 0.16, 0.14), (-0.14, 0.16, 0.34)),
        ("Seg2", "Root", (0.05, 0.21, 0.36), (0.08, 0.14, 0.60)),
        ("Seg1", "Seg2", (0.12, 0.04, 0.64), (0.06, -0.06, 1.00)),
        ("Head", "Seg1", (0.0, -0.14, 1.02), (0.0, -0.18, 1.38)),
        ("Tail1", "Root", (-0.34, 0.12, 0.20), (-0.36, 0.28, 0.34)),
        ("Tail2", "Tail1", (-0.28, 0.36, 0.40), (-0.12, 0.54, 0.66)),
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
                "Seg2": [((0, 0, 1), 6 * s)],
                "Seg1": [((1, 0, 0), 4 * c), ((0, 0, 1), -8 * s)],
                "Head": [((1, 0, 0), -5 * c), ((0, 0, 1), 8 * s)],
                "Tail1": [((0, 0, 1), 10 * s)],
                "Tail2": [((0, 0, 1), 16 * c), ((1, 0, 0), 8 * s)],
            },
            (0, 0, 0.012 * abs(s)),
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
                    "Seg2": [((1, 0, 0), -12 * w)],
                    "Seg1": [((1, 0, 0), -14 * w)],
                    "Head": [((1, 0, 0), -10 * w)],
                },
                (0, 0.08 * w, 0.02 * w),
            )
        u = (t - 0.30) / 0.70
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Seg2": [((1, 0, 0), -12 * blend + 16 * p)],
                "Seg1": [((1, 0, 0), -14 * blend + 20 * p)],
                "Head": [((1, 0, 0), -10 * blend + 18 * p)],
                "Tail2": [((0, 0, 1), 28 * p)],
            },
            (0, -0.22 * p + 0.08 * blend, 0.04 * p),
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
        target_z=0.80,
        ortho_scale=1.88,
        face_target=head_c,
    )


# ======================================================================================
# 5. PONYTAJOE (#077 Ponyta) — cream-white flame horse quadruped with blazing mane & tail
# ======================================================================================
def build_ponytajoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "cream": "#f8f1df",
        "cream_sh": "#dfd2b8",
        "hoof": "#363a47",
        "flame_out": "#ff5416",
        "flame_mid": "#ff8f24",
        "flame_in": "#ffe246",
    }
    tags = ["root", "body", "head", "tail", "leg_fl", "leg_fr", "leg_bl", "leg_br"]
    head_c = (0.0, -0.24, 0.78)
    head_s = (0.90, 0.86, 0.86)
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
        cowl_extra=0.020,
    )

    # Pointed cream horse ears + blazing crown & neck flame mane ABOVE Joe's hairline
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.095 * side, -0.18, 0.93), (0.135 * side, -0.14, 1.07), 0.036, "cream", segs=5)
    # Crown crest flame plumes starting cleanly above Joe's hairline (z ~ 0.93)
    _add_flame_tuft(body, (0.0, -0.19, 0.95), (0.0, -0.02, 1.25), 0.072, "flame_out", "flame_mid", "flame_in", segs=6)
    _add_flame_tuft(body, (0.0, -0.12, 0.91), (0.0, 0.12, 1.15), 0.064, "flame_out", "flame_mid", "flame_in", segs=6)

    # Arched equine neck + sleek cream horse torso + neck flame mane
    body.tag = "body"
    body.limb(
        [
            ((0.0, -0.13, 0.48), 0.115, 0.125),
            ((0.0, -0.18, 0.62), 0.095, 0.105),
            ((0.0, -0.21, 0.72), 0.082, 0.090),
        ],
        "cream",
        segs=10,
        cap_start="cream_sh",
        cap_end="cream",
    )
    body.tail(
        [
            ((0.0, -0.20, 0.48), 0.125, 0.125),
            ((0.0, -0.05, 0.48), 0.165, 0.165),
            ((0.0, 0.14, 0.48), 0.160, 0.160),
            ((0.0, 0.30, 0.49), 0.135, 0.135),
            ((0.0, 0.38, 0.48), 0.075, 0.075),
        ],
        "cream",
        segs=10,
        cap_start="cream_sh",
        cap_end="cream",
    )
    # Neck flame mane & shoulder flame ridge
    for base, tip, rad in (
        ((0.0, -0.11, 0.80), (0.0, 0.12, 1.03), 0.064),
        ((0.0, -0.07, 0.69), (0.0, 0.16, 0.90), 0.060),
        ((0.0, -0.02, 0.59), (0.0, 0.22, 0.77), 0.054),
    ):
        _add_flame_tuft(body, base, tip, rad, "flame_out", "flame_mid", "flame_in", segs=6)

    # Roaring layered flame tail
    body.tag = "tail"
    _add_flame_tuft(body, (0.0, 0.35, 0.49), (0.0, 0.64, 0.90), 0.115, "flame_out", "flame_mid", "flame_in", segs=7)
    _add_flame_tuft(body, (0.0, 0.38, 0.46), (0.09, 0.66, 0.76), 0.078, "flame_out", "flame_mid", "flame_in", segs=6)
    _add_flame_tuft(body, (0.0, 0.38, 0.46), (-0.09, 0.66, 0.76), 0.078, "flame_out", "flame_mid", "flame_in", segs=6)

    # 4 slender horse legs grounded cleanly at Z=0 with dark slate hooves & flaming fetlocks
    for tag, lx, ly in (("leg_fl", 0.105, -0.12), ("leg_fr", -0.105, -0.12), ("leg_bl", 0.110, 0.26), ("leg_br", -0.110, 0.26)):
        add_quad_leg(body, tag, lx, ly, 0.42, 0.052, 0.030, "cream")
        body.cone((lx, ly - 0.01, 0.00), (lx, ly - 0.01, 0.055), 0.040, "hoof", segs=7, r_tip=0.032)
        _add_flame_tuft(body, (lx, ly + 0.02, 0.07), (lx, ly + 0.12, 0.21), 0.036, "flame_out", "flame_mid", "flame_in", segs=5)

    core.finalize(body, mat_pal, col, seed=242, jitter=0.028, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.06, 0.34), (0.0, 0.06, 0.50)),
        ("Body", "Root", (0.0, 0.06, 0.46), (0.0, -0.15, 0.54)),
        ("Head", "Body", (0.0, -0.18, 0.62), (0.0, -0.24, 0.86)),
        ("Tail", "Body", (0.0, 0.34, 0.49), (0.0, 0.60, 0.82)),
        ("LegFL", "Root", (0.105, -0.12, 0.38), (0.105, -0.12, 0.02)),
        ("LegFR", "Root", (-0.105, -0.12, 0.38), (-0.105, -0.12, 0.02)),
        ("LegBL", "Root", (0.110, 0.26, 0.38), (0.110, 0.26, 0.02)),
        ("LegBR", "Root", (-0.110, 0.26, 0.38), (-0.110, 0.26, 0.02)),
    ]
    arm = core.build_armature_from_spec("Ponytajoe", bones, col)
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
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((1, 0, 0), -5 * s), ((0, 0, 1), 5 * c)],
                "Tail": [((0, 0, 1), 14 * s), ((1, 0, 0), 8 * c)],
            },
            (0, 0, 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        gallop = math.sin(2 * math.pi * t + 0.5)
        return (
            {
                "Body": [((1, 0, 0), 6 * gallop)],
                "Head": [((1, 0, 0), -6 * gallop)],
                "LegFL": [((1, 0, 0), 28 * s)],
                "LegBR": [((1, 0, 0), 28 * s)],
                "LegFR": [((1, 0, 0), -28 * s)],
                "LegBL": [((1, 0, 0), -28 * s)],
                "Tail": [((1, 0, 0), 16 * gallop)],
            },
            (0, 0, 0.032 * abs(s)),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {
                    "Body": [((1, 0, 0), -18 * w)],
                    "LegFL": [((1, 0, 0), -34 * w)],
                    "LegFR": [((1, 0, 0), -34 * w)],
                },
                (0, 0.06 * w, 0.06 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -18 * blend + 16 * p)],
                "Head": [((1, 0, 0), 16 * p)],
                "LegFL": [((1, 0, 0), -34 * blend + 32 * p)],
                "LegFR": [((1, 0, 0), -34 * blend + 32 * p)],
                "LegBL": [((1, 0, 0), -30 * p)],
                "LegBR": [((1, 0, 0), -30 * p)],
            },
            (0, -0.26 * p + 0.06 * blend, 0.08 * p + 0.06 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -18 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Tail": [((1, 0, 0), -16 * p)],
            },
            (0, 0.14 * p, 0.03 * p),
        )

    bake_and_finish(
        "ponytajoe",
        col,
        arm,
        [("Idle", 2.2, idle), ("Walk", 0.75, walk), ("Attack", 0.85, attack), ("Hit", 0.65, hit)],
        "Root",
        target_z=0.62,
        ortho_scale=1.56,
        face_target=head_c,
    )


# ======================================================================================
# 6. MAGIKARPJOE (#129 Magikarp) — plump orange fish above splash + gold crown & barbels
# ======================================================================================
def build_magikarpjoe():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "orange": "#f25322",
        "orange_dk": "#c53514",
        "belly": "#f9b879",
        "gold": "#f7cb28",
        "white": "#f5f7fb",
        "splash": "#5ec2f5",
        "splash_hi": "#b8ebff",
    }
    tags = ["root", "body", "head", "fin_l", "fin_r", "tail"]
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

    # Golden 3-point dorsal crown fin ABOVE Joe's hairline + long golden catfish barbels sweeping outward
    body.tag = "head"
    for cx, cz_tip, rx in ((-0.095, 0.94, 0.036), (0.0, 1.00, 0.044), (0.095, 0.94, 0.036)):
        body.cone((cx * 0.72, 0.01, 0.77), (cx * 1.15, 0.08, cz_tip), rx, "gold", segs=5)
    # Golden crown base ridge
    body.box((0.0, 0.02, 0.78), 0.16, 0.075, 0.045, "gold")

    # Long golden Magikarp barbels/whiskers sweeping outward from lower cheek corners (unobstructed!)
    for side in (1, -1):
        body.tail(
            [
                ((0.145 * side, -0.13, 0.45), 0.022, 0.022),
                ((0.28 * side, -0.14, 0.39), 0.018, 0.018),
                ((0.43 * side, -0.11, 0.36), 0.014, 0.014),
                ((0.52 * side, -0.05, 0.42), 0.008, 0.008),
            ],
            "gold",
            segs=6,
            cap_start="gold",
            cap_end="gold",
        )

    # Plump bright orange-red fish body poised angled/upright behind & below Joe's face
    body.tag = "body"
    fish_sec = core.Sec(
        [
            (0.20, 0.21, 0.075, 0.085, 0.105),
            (0.32, 0.12, 0.165, 0.180, 0.220),
            (0.45, 0.07, 0.195, 0.190, 0.245),
            (0.60, 0.04, 0.175, 0.165, 0.210),
            (0.73, 0.01, 0.120, 0.115, 0.140),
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
    # Extra dorsal spine fin ridge behind upper fish body
    body.cone((0.0, 0.21, 0.62), (0.0, 0.34, 0.79), 0.052, "gold", segs=5)

    # White fan-shaped pectoral fins
    for side, tag in ((1, "fin_l"), (-1, "fin_r")):
        body.tag = tag
        fin_pts = [
            Vector((0.17 * side, 0.03, 0.43)),
            Vector((0.40 * side, 0.07, 0.50)),
            Vector((0.44 * side, 0.12, 0.37)),
            Vector((0.32 * side, 0.11, 0.30)),
            Vector((0.18 * side, 0.07, 0.34)),
        ]
        body.plate(fin_pts, Vector((0.0, 0.022, -0.016)), "white")

    # Broad white forked caudal tail fin sweeping back and upward (centered at X=0)
    body.tag = "tail"
    upper_lobe = [
        Vector((-0.012, 0.23, 0.24)),
        Vector((-0.012, 0.42, 0.48)),
        Vector((-0.012, 0.54, 0.42)),
        Vector((-0.012, 0.36, 0.24)),
    ]
    lower_lobe = [
        Vector((-0.012, 0.23, 0.22)),
        Vector((-0.012, 0.38, 0.22)),
        Vector((-0.012, 0.50, 0.12)),
        Vector((-0.012, 0.36, 0.11)),
    ]
    body.plate(upper_lobe, Vector((0.024, 0.0, 0.0)), "white")
    body.plate(lower_lobe, Vector((0.024, 0.0, 0.0)), "white")

    # Small light-blue water splash base grounded cleanly at Z=0
    body.tag = "root"
    body.sphere((0.0, 0.05, 0.030), 0.25, 0.24, 0.030, "splash", segs=12, rings=4)
    for i in range(6):
        ang = 2.0 * math.pi * i / 6.0 + 0.3
        ca, sa = math.cos(ang), math.sin(ang)
        body.cone(
            (ca * 0.17, 0.05 + sa * 0.17, 0.018),
            (ca * 0.29, 0.05 + sa * 0.29, 0.125),
            0.044,
            "splash_hi" if i % 2 == 0 else "splash",
            segs=5,
        )

    core.finalize(body, mat_pal, col, seed=252, jitter=0.030, shade_min=0.74)

    bones = [
        ("Root", None, (0.0, 0.05, 0.04), (0.0, 0.05, 0.22)),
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
        return (
            {
                "Body": [((0, 1, 0), 10 * s), ((1, 0, 0), 4 * flop)],
                "Head": [((0, 0, 1), 6 * s)],
                "Fin.L": [((0, 1, 0), 18 * flop)],
                "Fin.R": [((0, 1, 0), -18 * flop)],
                "Tail": [((0, 0, 1), 20 * flop)],
            },
            (0, 0, 0.045 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        hop = abs(math.sin(2 * math.pi * t))
        return (
            {
                "Body": [((0, 1, 0), 16 * s), ((1, 0, 0), 12 * hop)],
                "Fin.L": [((0, 1, 0), 28 * s)],
                "Fin.R": [((0, 1, 0), 28 * s)],
                "Tail": [((0, 0, 1), 28 * s)],
            },
            (0, 0, 0.11 * hop),
        )

    def attack(t):
        if t < 0.28:
            w = math.sin(math.pi * 0.5 * (t / 0.28))
            return (
                {"Body": [((1, 0, 0), -18 * w)], "Tail": [((0, 0, 1), 25 * w)]},
                (0, 0.06 * w, 0.08 * w),
            )
        u = (t - 0.28) / 0.72
        p = math.sin(math.pi * u)
        blend = 1.0 - u
        return (
            {
                "Body": [((1, 0, 0), -18 * blend + 26 * p)],
                "Fin.L": [((0, 0, 1), 36 * p)],
                "Fin.R": [((0, 0, 1), -36 * p)],
                "Tail": [((0, 0, 1), -30 * p)],
            },
            (0, -0.24 * p + 0.06 * blend, 0.14 * p + 0.08 * blend),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), -20 * p), ((0, 1, 0), 14 * p)],
                "Fin.L": [((0, 1, 0), -30 * p)],
                "Fin.R": [((0, 1, 0), 30 * p)],
            },
            (0, 0.14 * p, 0.06 * p),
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
