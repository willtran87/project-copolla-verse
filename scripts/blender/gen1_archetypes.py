"""Shared modular Gen 1 Copollamon archetype builder for Blender 5.1.

Every creature built through `build_gen1_creature(spec)` gets:
- Joe's exact 1024->512 face texture via `joe_face.py` (unobstructed, facing -Y)
- Clean palette-shaded low-poly mesh with distinct Gen 1 anatomy
- Grounded Z=0 placement (or floating silhouette with hover shadows)
- Full 8-bone armature & 4 baked NLA clips: Idle, Walk, Attack, Hit
- Direct GLB export to `public/models/creatures/<id>.glb`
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
from blender.build_creatures import add_head_cowl, make_w_dict  # noqa: E402
from blender.build_creatures_ext import add_biped_leg, add_hover_stones, add_quad_leg  # noqa: E402


TAGS = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]


def _pal_get(pal: dict[str, str], *keys: str) -> str:
    for k in keys:
        if k in pal:
            return k
    for k in pal:
        if k != "skin":
            return k
    return "skin"


def _plate(body: core.Part, pts: list, offset: tuple[float, float, float] | Vector, pal_front: str, pal_back: str):
    body.plate([Vector(p) for p in pts], Vector(offset), pal_front, pal_back)


def _add_head_features(body: core.Part, pal: dict[str, str], head_c: tuple[float, float, float], head_s: tuple[float, float, float], feats: set[str]):
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "secondary", "main")
    p_hi = _pal_get(pal, "hi", "light", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw", "white", "hi")
    p_eye = _pal_get(pal, "inner", "accent", "dark")

    crown_z = hz + 0.16 * sz
    body.tag = "head"

    if "horn" in feats:
        body.cone((hx, hy - 0.04 * sy, crown_z - 0.01), (hx, hy - 0.14 * sy, crown_z + 0.22), 0.046 * sx, p_horn, segs=6)

    if "twin_horns" in feats:
        for side in (1, -1):
            body.cone((hx + 0.11 * sx * side, hy - 0.01, crown_z - 0.02), (hx + 0.20 * sx * side, hy - 0.06, crown_z + 0.18), 0.040 * sx, p_horn, segs=6)

    if "ears_tall" in feats:
        for side in (1, -1):
            body.cone((hx + 0.12 * sx * side, hy + 0.02, crown_z - 0.04), (hx + 0.23 * sx * side, hy + 0.07, crown_z + 0.24), 0.056 * sx, p_main, segs=5)
            body.cone((hx + 0.12 * sx * side, hy - 0.01, crown_z - 0.03), (hx + 0.21 * sx * side, hy + 0.04, crown_z + 0.20), 0.032 * sx, p_eye, segs=4)

    if "ears_round" in feats:
        for side in (1, -1):
            body.sphere((hx + 0.15 * sx * side, hy + 0.01, crown_z - 0.03), 0.072 * sx, 0.045 * sy, 0.078 * sz, p_main, segs=8, rings=5)
            body.sphere((hx + 0.15 * sx * side, hy - 0.015, crown_z - 0.03), 0.044 * sx, 0.025 * sy, 0.048 * sz, p_eye, segs=6, rings=4)

    if "ears_fin" in feats:
        for side in (1, -1):
            _plate(
                body,
                [
                    (hx + 0.11 * sx * side, hy + 0.01, hz + 0.04),
                    (hx + 0.28 * sx * side, hy + 0.05, hz + 0.16),
                    (hx + 0.24 * sx * side, hy + 0.07, hz - 0.02),
                ],
                (0.0, 0.022, 0.0),
                p_hi,
                p_dark,
            )

    if "antennae" in feats:
        for side in (1, -1):
            body.tail(
                [
                    ((hx + 0.07 * sx * side, hy - 0.01, crown_z), 0.018, 0.018),
                    ((hx + 0.15 * sx * side, hy - 0.08, crown_z + 0.16), 0.012, 0.012),
                ],
                p_dark,
                segs=5,
                cap_end=p_hi,
            )
            body.sphere((hx + 0.15 * sx * side, hy - 0.08, crown_z + 0.17), 0.028, 0.028, 0.028, p_hi, segs=6, rings=4)

    if "crest_feather" in feats:
        for idx, (dz, dy) in enumerate(((0.22, 0.08), (0.17, 0.14), (0.11, 0.18))):
            body.cone((hx, hy + 0.03, crown_z - 0.01), (hx, hy + 0.05 + dy, crown_z + dz), 0.042 - idx * 0.008, p_dark if idx % 2 else p_hi, segs=5)

    if "crown_fin" in feats:
        for ox, dz in ((0.0, 0.20), (0.08, 0.15), (-0.08, 0.15)):
            body.cone((hx + ox * 0.5, hy + 0.01, crown_z - 0.02), (hx + ox, hy + 0.04, crown_z + dz), 0.035, p_hi, segs=5)

    if "whiskers" in feats:
        for side in (1, -1):
            body.tail(
                [
                    ((hx + 0.13 * sx * side, hy - 0.08, hz - 0.04), 0.016, 0.016),
                    ((hx + 0.28 * sx * side, hy - 0.12, hz - 0.07), 0.011, 0.011),
                    ((hx + 0.36 * sx * side, hy - 0.08, hz - 0.02), 0.008, 0.008),
                ],
                p_horn,
                segs=5,
                cap_end=p_horn,
            )

    if "ice_crest" in feats:
        for ox, oz in ((0.0, 0.22), (0.09, 0.16), (-0.09, 0.16)):
            body.octa((hx + ox * 0.7, hy + 0.01, crown_z + oz * 0.45), 0.032, 0.025, oz * 0.55, p_hi)


def _add_wings(body: core.Part, pal: dict[str, str], body_top: float, body_r: float, feats: set[str]):
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "wing", "hi", "light", "cream")
    p_flame = _pal_get(pal, "flame", "accent", "hi")

    if "wings_bird" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _plate(
                body,
                [
                    (body_r * 0.75 * side, 0.06, body_top * 0.88),
                    ((body_r + 0.52) * side, 0.12, body_top * 1.08),
                    ((body_r + 0.46) * side, 0.20, body_top * 0.68),
                    (body_r * 0.82 * side, 0.14, body_top * 0.58),
                ],
                (0.0, 0.030, -0.012),
                _pal_get(pal, "main", "primary"),
                p_hi,
            )

    if "wings_bat" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _plate(
                body,
                [
                    (body_r * 0.7 * side, 0.06, body_top * 0.85),
                    ((body_r + 0.58) * side, 0.10, body_top * 1.25),
                    ((body_r + 0.44) * side, 0.16, body_top * 0.58),
                    ((body_r + 0.18) * side, 0.12, body_top * 0.70),
                ],
                (0.0, 0.025, 0.0),
                p_dark,
                p_hi,
            )

    if "wings_bug" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            for dz_hi, dz_lo, scale in ((0.42, 0.06, 1.0), (0.04, -0.22, 0.78)):
                _plate(
                    body,
                    [
                        (body_r * 0.6 * side, 0.10, body_top * 0.86),
                        ((body_r + 0.48 * scale) * side, 0.24, body_top + dz_hi),
                        ((body_r + 0.36 * scale) * side, 0.26, body_top + dz_lo),
                    ],
                    (0.0, 0.020, 0.0),
                    p_hi,
                    p_dark,
                )

    if "wings_dragon" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _plate(
                body,
                [
                    (body_r * 0.75 * side, 0.08, body_top * 0.90),
                    ((body_r + 0.55) * side, 0.16, body_top * 1.26),
                    ((body_r + 0.42) * side, 0.20, body_top * 0.62),
                ],
                (0.0, 0.028, 0.0),
                p_dark,
                p_hi,
            )

    if "wings_flame" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            for i, (dx, dz) in enumerate(((0.34, 0.34), (0.50, 0.20), (0.40, 0.02))):
                body.cone(
                    (body_r * 0.75 * side, 0.08, body_top * 0.85),
                    ((body_r + dx) * side, 0.22, body_top + dz),
                    0.075 - i * 0.012,
                    p_flame if i % 2 == 0 else p_hi,
                    segs=5,
                )


def _add_tail_features(body: core.Part, pal: dict[str, str], base_z: float, body_d: float, feats: set[str]):
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly")
    p_flame = _pal_get(pal, "flame", "accent", "hi")
    body.tag = "tail"

    if "tail_long" in feats:
        body.tail(
            [
                ((0.0, body_d * 0.82, base_z), 0.08, 0.08),
                ((0.0, body_d + 0.24, base_z + 0.08), 0.055, 0.055),
                ((0.0, body_d + 0.42, base_z + 0.26), 0.028, 0.028),
            ],
            p_main,
            segs=7,
            cap_start=p_dark,
            cap_end=p_hi,
        )
    elif "tail_curly" in feats:
        body.tail(
            [
                ((0.0, body_d * 0.80, base_z), 0.075, 0.075),
                ((0.0, body_d + 0.20, base_z + 0.14), 0.06, 0.06),
                ((0.0, body_d + 0.12, base_z + 0.28), 0.045, 0.045),
            ],
            p_main,
            segs=7,
            cap_start=p_main,
            cap_end=p_hi,
        )
    elif "tail_flame" in feats:
        body.tail(
            [
                ((0.0, body_d * 0.82, base_z + 0.04), 0.07, 0.07),
                ((0.0, body_d + 0.26, base_z + 0.20), 0.05, 0.05),
            ],
            p_main,
            segs=6,
            cap_end=p_flame,
        )
        for ox, oz in ((0.0, 0.22), (0.08, 0.16), (-0.08, 0.16)):
            body.cone((0.0, body_d + 0.26, base_z + 0.20), (ox, body_d + 0.36, base_z + 0.22 + oz), 0.06, p_flame if ox == 0 else p_hi, segs=5)
    elif "tail_fin" in feats:
        _plate(
            body,
            [
                (0.0, body_d * 0.85, base_z + 0.04),
                (0.0, body_d + 0.26, base_z + 0.24),
                (0.0, body_d + 0.30, base_z - 0.10),
            ],
            (0.022, 0.0, 0.0),
            p_hi,
            p_dark,
        )
    elif "tail_spike" in feats:
        body.cone((0.0, body_d * 0.82, base_z), (0.0, body_d + 0.34, base_z + 0.14), 0.068, p_dark, segs=6)
    elif "tail_multi" in feats:
        for i, ang in enumerate((-0.45, -0.22, 0.0, 0.22, 0.45)):
            dx = math.sin(ang) * 0.32
            dy = math.cos(ang) * 0.34
            body.tail(
                [
                    ((0.0, body_d * 0.80, base_z + 0.05), 0.05, 0.05),
                    ((dx, body_d * 0.80 + dy, base_z + 0.26 + (i % 2) * 0.06), 0.025, 0.025),
                ],
                p_main if i % 2 == 0 else p_hi,
                segs=5,
                cap_end=p_flame,
            )
    elif "tail_leaf" in feats:
        _plate(
            body,
            [
                (0.0, body_d * 0.82, base_z + 0.02),
                (-0.14, body_d + 0.22, base_z + 0.16),
                (0.0, body_d + 0.32, base_z + 0.24),
                (0.14, body_d + 0.22, base_z + 0.16),
            ],
            (0.0, 0.020, 0.014),
            p_hi,
            p_dark,
        )
    else:
        body.cone((0.0, body_d * 0.82, base_z), (0.0, body_d + 0.18, base_z + 0.06), 0.055, p_dark, segs=5)


def _add_back_and_special(body: core.Part, pal: dict[str, str], torso_mid_z: float, torso_top_z: float, body_r: float, feats: set[str]):
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_leaf = _pal_get(pal, "leaf", "hi", "accent")
    p_horn = _pal_get(pal, "horn", "cream", "claw")

    body.tag = "body"
    if "shell_back" in feats:
        body.sphere((0.0, body_r * 0.55, torso_mid_z + 0.04), body_r * 1.05, body_r * 0.72, body_r * 1.15, p_dark, segs=10, rings=6)
    if "shell_spiral" in feats:
        body.sphere((0.0, body_r * 0.65, torso_mid_z + 0.06), body_r * 0.96, body_r * 0.96, body_r * 0.96, p_hi, segs=12, rings=6)
        body.cone((0.12, body_r * 0.7, torso_mid_z + 0.06), (0.28, body_r * 0.7, torso_mid_z + 0.10), 0.10, p_dark, segs=6)
    if "bulb_back" in feats:
        body.sphere((0.0, body_r * 0.45, torso_top_z + 0.05), body_r * 0.85, body_r * 0.85, body_r * 0.92, p_leaf, segs=10, rings=5)
        body.cone((0.0, body_r * 0.45, torso_top_z + 0.16), (0.0, body_r * 0.5, torso_top_z + 0.34), 0.08, p_leaf, segs=6)
    if "flower_back" in feats:
        for i in range(5):
            a = math.radians(i * 72)
            _plate(
                body,
                [
                    (0.0, body_r * 0.35, torso_top_z + 0.08),
                    (math.cos(a) * 0.28, body_r * 0.35 + math.sin(a) * 0.22, torso_top_z + 0.16),
                    (math.cos(a + 0.35) * 0.22, body_r * 0.35 + math.sin(a + 0.35) * 0.18, torso_top_z + 0.14),
                ],
                (0.0, 0.0, 0.025),
                p_leaf,
                p_dark,
            )
    if "mushroom_caps" in feats:
        for ox, oy in ((0.14, body_r * 0.35), (-0.14, body_r * 0.35)):
            body.sphere((ox, oy, torso_top_z + 0.10), 0.13, 0.13, 0.09, p_dark, segs=8, rings=4)
            body.sphere((ox, oy, torso_top_z + 0.14), 0.05, 0.05, 0.03, p_hi, segs=6, rings=3)
    if "dorsal_spikes" in feats:
        for sz in (torso_top_z + 0.02, torso_mid_z + 0.06, torso_mid_z - 0.08):
            body.cone((0.0, body_r * 0.72, sz), (0.0, body_r * 1.18, sz + 0.12), 0.05, p_dark, segs=5)
    if "neck_frill" in feats:
        for i in range(8):
            a = math.radians(i * 45)
            body.cone((math.cos(a) * body_r * 0.65, math.sin(a) * body_r * 0.55, torso_top_z + 0.02), (math.cos(a) * (body_r + 0.14), math.sin(a) * (body_r + 0.10), torso_top_z + 0.06), 0.045, p_hi if i % 2 == 0 else p_dark, segs=5)
    if "belly_plates" in feats:
        body.sphere((0.0, -body_r * 0.42, torso_mid_z), body_r * 0.72, body_r * 0.46, body_r * 0.92, p_hi, segs=8, rings=5)
    if "magnets" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            body.box(((body_r + 0.12) * side, -0.02, torso_mid_z + 0.04), 0.14, 0.05, 0.14, p_hi)
            body.box(((body_r + 0.18) * side, -0.02, torso_mid_z + 0.09), 0.05, 0.05, 0.05, p_dark)
    if "gas_halo" in feats:
        for a_deg in (20, 65, 115, 160, 200, 245, 295, 340):
            a = math.radians(a_deg)
            gx = math.cos(a) * (body_r + 0.14)
            gz = torso_mid_z + 0.10 + math.sin(a) * (body_r + 0.14)
            body.octa((gx, 0.12, gz), 0.08, 0.07, 0.10, p_dark if a_deg % 2 == 0 else p_hi)
    if "flames" in feats:
        for i, (oy, oz) in enumerate(((0.10, torso_top_z + 0.16), (0.20, torso_top_z + 0.06), (0.24, torso_mid_z))):
            body.cone((0.0, oy, oz), (0.0, oy + 0.08, oz + 0.22), 0.075 - i * 0.01, p_hi if i % 2 == 0 else p_dark, segs=5)
    if "electric_spikes" in feats:
        for side in (1, -1):
            for oz in (torso_mid_z + 0.12, torso_mid_z - 0.04):
                body.cone((body_r * 0.8 * side, 0.04, oz), ((body_r + 0.24) * side, 0.12, oz + 0.10), 0.045, p_hi, segs=4)
    if "star_points" in feats:
        for i in range(5):
            a = math.radians(90 + i * 72)
            body.cone((0.0, 0.08, torso_mid_z + 0.08), (math.cos(a) * 0.42, 0.08, torso_mid_z + 0.08 + math.sin(a) * 0.42), 0.085, p_main if i % 2 == 0 else p_hi, segs=4)
        body.sphere((0.0, -0.08, torso_mid_z + 0.04), 0.075, 0.04, 0.075, p_dark, segs=8, rings=4)
    if "egg_cluster" in feats:
        for ox, oy, oz in ((0.22, -0.06, 0.14), (-0.22, -0.06, 0.14), (0.18, 0.16, 0.12), (-0.18, 0.16, 0.12), (0.0, 0.22, 0.16)):
            body.sphere((ox, oy, oz), 0.10, 0.10, 0.13, p_hi if ox >= 0 else p_main, segs=8, rings=5)
    if "palm_crown" in feats:
        for i in range(5):
            a = math.radians(i * 72)
            _plate(
                body,
                [
                    (0.0, 0.0, torso_top_z + 0.28),
                    (math.cos(a) * 0.34, math.sin(a) * 0.34, torso_top_z + 0.38),
                    (math.cos(a) * 0.46, math.sin(a) * 0.46, torso_top_z + 0.22),
                ],
                (0.0, 0.0, 0.025),
                p_leaf,
                p_dark,
            )


def _add_arms(body: core.Part, pal: dict[str, str], shoulder_x: float, shoulder_z: float, feats: set[str]):
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        if "arms_boxing" in feats:
            body.limb([((shoulder_x * side, 0.0, shoulder_z), 0.055, 0.055), (((shoulder_x + 0.16) * side, -0.14, shoulder_z - 0.04), 0.05, 0.05)], p_main, segs=6)
            body.sphere(((shoulder_x + 0.20) * side, -0.18, shoulder_z - 0.04), 0.09, 0.09, 0.09, p_dark, segs=8, rings=5)
        elif "arms_pincer" in feats:
            body.limb([((shoulder_x * side, 0.0, shoulder_z), 0.05, 0.05), (((shoulder_x + 0.16) * side, -0.12, shoulder_z + 0.04), 0.045, 0.045)], p_main, segs=6)
            body.cone(((shoulder_x + 0.16) * side, -0.12, shoulder_z + 0.04), ((shoulder_x + 0.28) * side, -0.26, shoulder_z + 0.10), 0.055, p_hi, segs=5)
        elif "arms_scythe" in feats:
            body.limb([((shoulder_x * side, 0.0, shoulder_z), 0.048, 0.048), (((shoulder_x + 0.16) * side, -0.10, shoulder_z - 0.04), 0.042, 0.042)], p_main, segs=6)
            body.cone(((shoulder_x + 0.16) * side, -0.10, shoulder_z - 0.04), ((shoulder_x + 0.24) * side, -0.32, shoulder_z - 0.22), 0.045, p_horn, segs=4)
        elif "arms_spoon" in feats:
            body.limb([((shoulder_x * side, 0.0, shoulder_z), 0.048, 0.048), (((shoulder_x + 0.14) * side, -0.12, shoulder_z - 0.04), 0.042, 0.042)], p_main, segs=6)
            if side == 1:
                body.cone(((shoulder_x + 0.16) * side, -0.16, shoulder_z - 0.06), ((shoulder_x + 0.20) * side, -0.28, shoulder_z + 0.08), 0.012, p_hi, segs=5, r_tip=0.012)
                body.sphere(((shoulder_x + 0.20) * side, -0.29, shoulder_z + 0.10), 0.032, 0.018, 0.04, p_hi, segs=6, rings=4)
        elif "bone_club" in feats:
            body.limb([((shoulder_x * side, 0.0, shoulder_z), 0.048, 0.048), (((shoulder_x + 0.14) * side, -0.12, shoulder_z - 0.04), 0.042, 0.042)], p_main, segs=6)
            if side == 1:
                body.cone(((shoulder_x + 0.16) * side, -0.14, shoulder_z - 0.05), ((shoulder_x + 0.22) * side, -0.28, shoulder_z + 0.14), 0.022, p_horn, segs=5, r_tip=0.022)
                body.sphere(((shoulder_x + 0.22) * side, -0.28, shoulder_z + 0.15), 0.042, 0.042, 0.042, p_horn, segs=6, rings=4)
        elif "boulder_arms" in feats or "arms_four" in feats:
            body.limb([((shoulder_x * side, 0.0, shoulder_z), 0.065, 0.065), (((shoulder_x + 0.18) * side, -0.12, shoulder_z - 0.06), 0.06, 0.06)], p_main, segs=6, cap_end=p_dark)
            body.limb([((shoulder_x * 0.9 * side, 0.04, shoulder_z + 0.14), 0.055, 0.055), (((shoulder_x + 0.22) * side, -0.06, shoulder_z + 0.22), 0.055, 0.055)], p_dark, segs=6, cap_end=p_horn)
        else:
            body.limb(
                [((shoulder_x * side, 0.0, shoulder_z), 0.055, 0.052), (((shoulder_x + 0.16) * side, -0.10, shoulder_z - 0.08), 0.045, 0.042)],
                p_main,
                segs=6,
                cap_start=p_main,
                cap_end=p_dark,
            )
            if "arms_claw" in feats:
                body.cone(((shoulder_x + 0.16) * side, -0.10, shoulder_z - 0.08), ((shoulder_x + 0.20) * side, -0.18, shoulder_z - 0.12), 0.02, p_horn, segs=4)


def build_gen1_creature(spec: dict):
    """Build and export one Gen 1 Copollamon creature GLB (and optional PNG preview) from a spec dict."""
    cid = spec["id"]
    title = spec.get("title", cid.capitalize())
    seed = int(spec.get("seed", sum(ord(c) for c in cid) * 17))
    btype = spec.get("body_type", "biped")
    feats = set(spec.get("features", []))
    pal = {"skin": joe_face.JOE_SKIN_HEX, **spec["palette"]}
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw")

    body_r = float(spec.get("body_r", 0.22))
    body_h = float(spec.get("body_h", 0.42))
    default_heads = {
        "quadruped": (0.0, -body_r * 1.12, 0.52),
        "serpent": (0.0, -0.06, 0.74),
        "avian": (0.0, -0.04, 0.74),
        "aquatic": (0.0, -body_r * 0.90, 0.50),
        "floating": (0.0, -body_r * 0.72, 0.52),
        "blob": (0.0, -body_r * 0.70, 0.34),
        "insect": (0.0, -body_r * 0.55, 0.58),
        "plant": (0.0, -0.05, 0.58 if "mound_base" in feats else 0.60),
        "shell": (0.0, -body_r * 0.55, 0.56),
        "biped": (0.0, -0.05, 0.42 + body_h * 0.50 + 0.14),
        "humanoid": (0.0, -0.05, 0.42 + body_h * 0.50 + 0.16),
    }
    head_c = tuple(spec.get("head_c", default_heads.get(btype, (0.0, -0.05, 0.72))))
    head_s = tuple(spec.get("head_s", (0.94, 0.90, 0.90)))
    cowl_main = spec.get("cowl_main", p_main)
    cowl_accent = spec.get("cowl_accent", p_dark)

    col = core.reset_scene_state(pal, TAGS)
    mat_pal = core.make_palette_material(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=512)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    head_part, uv_fn = joe_face.build_joe_head_part(f"{title}_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part(f"{title}_Body")
    if cowl_main is not None:
        add_head_cowl(body, head_c, head_s, cowl_main, cowl_accent or cowl_main, cowl_extra=float(spec.get("cowl_extra", 0.022)), tag="head")

    _add_head_features(body, pal, head_c, head_s, feats)

    # Body architecture by body_type
    if btype == "quadruped":
        torso_z = 0.36
        torso_d = body_r * 1.45
        body.tag = "body"
        body.sphere((0.0, 0.12, torso_z), body_r, torso_d, body_r * 0.95, p_main, segs=10, rings=6)
        _add_back_and_special(body, pal, torso_z, torso_z + body_r * 0.75, body_r, feats)
        for tag, lx, ly in (("arm_l", body_r * 0.68, -0.05), ("arm_r", -body_r * 0.68, -0.05), ("leg_l", body_r * 0.68, 0.28), ("leg_r", -body_r * 0.68, 0.28)):
            add_quad_leg(body, tag, lx, ly, torso_z - 0.06, 0.065, 0.052, p_main, p_horn)
        _add_tail_features(body, pal, torso_z, body_r * 1.45, feats)
        _add_wings(body, pal, torso_z + body_r * 0.7, body_r, feats)

    elif btype == "serpent":
        body.tag = "body"
        coils = [
            (0.0, 0.00, 0.14, body_r * 0.92),
            (0.10, 0.18, 0.13, body_r * 0.88),
            (-0.08, 0.34, 0.15, body_r * 0.82),
            (0.0, 0.18, 0.34, body_r * 0.78),
            (0.0, 0.04, 0.54, body_r * 0.72),
        ]
        for cx, cy, cz, cr in coils:
            body.sphere((cx, cy, cz), cr, cr, cr, p_main, segs=8, rings=5)
        body.tag = "tail"
        body.cone((-0.06, 0.38, 0.16), (-0.12, 0.64, 0.34), body_r * 0.48, p_dark, segs=6)
        _add_back_and_special(body, pal, 0.36, 0.56, body_r * 0.75, feats)

    elif btype == "avian":
        torso_z = 0.42
        body.tag = "body"
        body.sphere((0.0, 0.04, torso_z), body_r * 0.88, body_r * 0.96, body_r * 1.25, p_hi, segs=10, rings=6)
        _add_back_and_special(body, pal, torso_z, torso_z + body_r * 1.1, body_r * 0.88, feats)
        _add_wings(body, pal, torso_z + body_r * 0.9, body_r * 0.85, feats | ({"wings_bird"} if not (feats & {"wings_bat", "wings_flame", "wings_dragon"}) else set()))
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            add_biped_leg(body, side, tag, 0.11, 0.22, 0.11, 0.048, 0.036, 0.03, p_dark, p_horn, p_horn, foot_size=(0.08, 0.13, 0.045), claw_count=2)
        _add_tail_features(body, pal, torso_z - 0.12, body_r * 0.9, feats | {"tail_fin"})

    elif btype == "aquatic":
        torso_z = 0.42
        body.tag = "body"
        body.sphere((0.0, 0.04, torso_z), body_r * 0.95, body_r * 1.15, body_r * 1.05, p_main, segs=10, rings=6)
        _add_back_and_special(body, pal, torso_z, torso_z + body_r, body_r * 0.95, feats)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _plate(
                body,
                [(body_r * 0.82 * side, -0.02, torso_z), ((body_r + 0.24) * side, 0.06, torso_z - 0.06), (body_r * 0.78 * side, 0.12, torso_z - 0.12)],
                (0.0, 0.018, 0.0),
                p_hi,
                p_dark,
            )
        _add_tail_features(body, pal, torso_z, body_r * 1.1, feats | {"tail_fin"})
        if "tentacles" in feats:
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                body.tag = tag
                for dx in (0.06, 0.16):
                    body.tail([((dx * side, 0.0, 0.26), 0.035, 0.035), ((dx * 1.5 * side, -0.06, 0.02), 0.022, 0.022)], p_main, segs=5, cap_end=p_hi)
        else:
            add_hover_stones(body, [(0.16, -0.10, 0.03, 0.06, 0.06, 0.03), (-0.16, -0.10, 0.03, 0.06, 0.06, 0.03), (0.0, 0.14, 0.03, 0.07, 0.07, 0.03)], p_hi)

    elif btype == "floating":
        torso_z = 0.50
        body.tag = "body"
        if "orb_body" in feats:
            body.sphere((0.0, 0.02, torso_z), body_r * 1.15, body_r * 1.15, body_r * 1.15, p_main, segs=12, rings=6)
        else:
            body.sphere((0.0, 0.04, torso_z), body_r, body_r, body_r, p_main, segs=10, rings=6)
        _add_back_and_special(body, pal, torso_z, torso_z + body_r, body_r, feats)
        _add_arms(body, pal, body_r * 0.85, torso_z + 0.04, feats)
        _add_wings(body, pal, torso_z + body_r * 0.6, body_r, feats)
        if "multi_heads" in feats:
            for side in (1, -1):
                body.sphere((0.26 * side, 0.04, torso_z - 0.06), 0.14, 0.14, 0.14, p_dark, segs=8, rings=5)
        add_hover_stones(body, [(0.14, -0.05, 0.04, 0.042, 0.042, 0.042), (-0.14, 0.04, 0.04, 0.042, 0.042, 0.042)], p_dark)

    elif btype == "blob":
        body.tag = "body"
        body.sphere((0.0, 0.04, 0.24), body_r * 1.35, body_r * 1.25, 0.24, p_main, segs=12, rings=6)
        for a_deg in (0, 60, 120, 180, 240, 300):
            a = math.radians(a_deg)
            body.sphere((math.cos(a) * body_r * 1.1, 0.04 + math.sin(a) * body_r * 1.0, 0.07), 0.11, 0.11, 0.07, p_dark, segs=7, rings=4)
        _add_arms(body, pal, body_r * 1.1, 0.28, feats)

    elif btype in ("insect", "plant", "shell"):
        torso_z = 0.36
        body.tag = "body"
        if "mound_base" in feats:
            body.sphere((0.0, 0.04, 0.08), 0.30, 0.28, 0.09, p_dark, segs=10, rings=4)
            body.cone((0.0, 0.0, 0.08), (0.0, 0.0, 0.48), body_r * 0.72, p_main, segs=8, r_tip=body_r * 0.68)
            if "multi_heads" in feats:
                for side in (1, -1):
                    body.cone((0.18 * side, 0.08, 0.08), (0.18 * side, 0.08, 0.36), 0.09, p_main, segs=7, r_tip=0.085)
                    body.sphere((0.18 * side, 0.08, 0.38), 0.09, 0.09, 0.09, p_main, segs=8, rings=4)
        else:
            body.sphere((0.0, 0.04, torso_z), body_r, body_r * 1.05, body_h * 0.55, p_main, segs=10, rings=6)
        _add_back_and_special(body, pal, torso_z, torso_z + body_h * 0.45, body_r, feats)
        _add_wings(body, pal, torso_z + body_h * 0.42, body_r, feats)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            add_biped_leg(body, side, tag, body_r * 0.65, 0.22, 0.11, 0.06, 0.05, 0.045, p_dark, p_dark, p_horn, foot_size=(0.09, 0.13, 0.05), claw_count=2)
        if btype == "insect":
            _add_arms(body, pal, body_r * 0.85, torso_z + 0.08, feats)
        _add_tail_features(body, pal, torso_z - 0.06, body_r, feats)

    else:
        # "biped" | "humanoid"
        torso_z = 0.42
        body.tag = "body"
        body.sphere((0.0, 0.02, torso_z), body_r, body_r * 0.92, body_h * 0.55, p_main, segs=10, rings=6)
        _add_back_and_special(body, pal, torso_z, torso_z + body_h * 0.48, body_r, feats)
        _add_arms(body, pal, body_r * 0.92, torso_z + body_h * 0.30, feats)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            add_biped_leg(body, side, tag, body_r * 0.68, 0.26, 0.14, 0.075, 0.062, 0.055, p_main, p_dark, p_horn, foot_size=(0.10, 0.15, 0.055), claw_count=2)
        _add_tail_features(body, pal, torso_z - 0.10, body_r * 0.92, feats)
        _add_wings(body, pal, torso_z + body_h * 0.42, body_r, feats)

    core.finalize(body, mat_pal, col, seed=seed + 1, jitter=0.025, shade_min=0.76)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.02, 0.56)),
        ("Head", "Body", (0.0, -0.04, 0.56), (head_c[0], head_c[1], head_c[2] + 0.18)),
        ("Tail", "Body", (0.0, 0.18, 0.30), (0.0, 0.46, 0.40)),
        ("Arm.L", "Body", (body_r * 0.85, 0.0, 0.52), (body_r + 0.18, -0.10, 0.42)),
        ("Arm.R", "Body", (-body_r * 0.85, 0.0, 0.52), (-body_r - 0.18, -0.10, 0.42)),
        ("Leg.L", "Root", (body_r * 0.65, 0.0, 0.24), (body_r * 0.65, -0.02, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.65, 0.0, 0.24), (-body_r * 0.65, -0.02, 0.02)),
    ]
    arm = core.build_armature_from_spec(title, bones, col)
    core.skin_by_tags(arm, make_w_dict({"root": "Root", "body": "Body", "head": "Head", "tail": "Tail", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}))

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 3 * s)],
                "Head": [((1, 0, 0), 4 * s)],
                "Arm.L": [((0, 0, 1), 8 * s)],
                "Arm.R": [((0, 0, 1), -8 * s)],
                "Tail": [((0, 0, 1), 10 * s)],
            },
            (0, 0, 0.03 * s if btype in ("floating", "avian") else 0.015 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Body": [((0, 1, 0), 5 * s)],
                "Leg.L": [((1, 0, 0), 22 * s)],
                "Leg.R": [((1, 0, 0), -22 * s)],
                "Arm.L": [((1, 0, 0), -18 * s)],
                "Arm.R": [((1, 0, 0), 18 * s)],
                "Tail": [((0, 0, 1), 14 * s)],
            },
            (0, 0, 0.028 * abs(s)),
        )

    def attack(t):
        p = math.sin(math.pi * t)
        return (
            {
                "Body": [((1, 0, 0), 20 * p)],
                "Head": [((1, 0, 0), -12 * p)],
                "Arm.L": [((1, 0, 0), -42 * p)],
                "Arm.R": [((1, 0, 0), -42 * p)],
            },
            (0, -0.20 * p, 0.07 * p),
        )

    def hit(t):
        p = math.sin(math.pi * t)
        return (
            {"Body": [((1, 0, 0), -18 * p)], "Arm.L": [((0, 1, 0), -20 * p)], "Arm.R": [((0, 1, 0), 20 * p)]},
            (0, 0.14 * p, 0.03 * p),
        )

    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[{cid}] {total} tris | {len(arm.data.bones)} bones")

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in (("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.90, attack), ("Hit", 0.65, hit)):
        act, frames = core.bake_clip(arm, cname, secs, fn, root_bone="Root")
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)

    glb_path = os.path.join(core.PUBLIC_MODELS_DIR, "creatures", f"{cid}.glb")
    core.export_model(arm, core.OBJECTS, None, glb_path)

    if spec.get("preview"):
        preview_path = os.path.join(core.PREVIEW_DIR, f"{cid}.png")
        core.render_preview_sheet(
            preview_path,
            target_z=float(spec.get("target_z", 0.50)),
            ortho_scale=float(spec.get("ortho_scale", 1.45)),
            face_target=head_c,
            face_ortho=float(spec.get("face_ortho", 0.52)),
        )
