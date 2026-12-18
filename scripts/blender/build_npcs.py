"""Build and export 7 high-detail sculpted low-poly rigged NPCs in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/npcs/<id>.glb
  - models/previews/npcs_sheet.png

NPCs (~1.58-1.66 m, grounded at Z = 0, facing -Y, 4 NLA clips: Idle, Walk, Talk, Challenge):
  1. prof_copolla       (flared lab coat, notched lapels, tie, pen pocket, clear eyeglasses, loafers)
  2. rival              (layered swept spiky hair, upturned collar, silver pendant, fingerless gloves, cuffed boots)
  3. gym_leader_flora   (multi-petal flower hat, scalloped botanical cape with gold brooch, ruffled tunic, vine boots)
  4. gym_leader_volt    (lightning-bolt lapels, shoulder armor, utility belt, forehead visor, metallic boots)
  5. gym_leader_draco   (layered 5-point ruby crown, collared dragon cloak, pauldrons, chest emblem, royal boots)
  6. trainer_scout      (curved-brim explorer hat, multi-pocket vest, neckerchief bandana, explorer pack, trail boots)
  7. mart_clerk         (badged store cap, collared shirt/tie, strapped Mart apron with pocket, polished shoes)
"""

from __future__ import annotations

import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402

NPCS_OUT_DIR = os.path.join(core.PUBLIC_MODELS_DIR, "npcs")

HUMANOID_TAGS = [
    "hips",
    "spine",
    "chest",
    "pack",
    "head",
    "arm_l",
    "forearm_l",
    "arm_r",
    "forearm_r",
    "leg_l",
    "shin_l",
    "foot_l",
    "leg_r",
    "shin_r",
    "foot_r",
]


def build_humanoid_rig_and_clips(name: str, col, height_scale: float = 1.0):
    hs = height_scale
    bones = [
        ("Hips", None, (0.0, 0.0, 0.68 * hs), (0.0, 0.0, 0.82 * hs)),
        ("Spine", "Hips", (0.0, 0.0, 0.82 * hs), (0.0, 0.0, 0.96 * hs)),
        ("Chest", "Spine", (0.0, 0.0, 0.96 * hs), (0.0, 0.0, 1.10 * hs)),
        ("Head", "Chest", (0.0, 0.0, 1.12 * hs), (0.0, 0.0, 1.62 * hs)),
        ("Arm.L", "Chest", (0.180, 0.002, 1.036 * hs), (0.228, 0.002, 0.875 * hs)),
        ("Forearm.L", "Arm.L", (0.228, 0.002, 0.875 * hs), (0.245, -0.022, 0.675 * hs)),
        ("Arm.R", "Chest", (-0.180, 0.002, 1.036 * hs), (-0.228, 0.002, 0.875 * hs)),
        ("Forearm.R", "Arm.R", (-0.228, 0.002, 0.875 * hs), (-0.245, -0.022, 0.675 * hs)),
        ("Leg.L", "Hips", (0.092, 0.0, 0.680 * hs), (0.098, -0.002, 0.400 * hs)),
        ("Shin.L", "Leg.L", (0.098, -0.002, 0.400 * hs), (0.098, 0.004, 0.085)),
        ("Foot.L", "Shin.L", (0.098, 0.004, 0.085), (0.098, -0.115, 0.030)),
        ("Leg.R", "Hips", (-0.092, 0.0, 0.680 * hs), (-0.098, -0.002, 0.400 * hs)),
        ("Shin.R", "Leg.R", (-0.098, -0.002, 0.400 * hs), (-0.098, 0.004, 0.085)),
        ("Foot.R", "Shin.R", (-0.098, 0.004, 0.085), (-0.098, -0.115, 0.030)),
    ]
    arm = core.build_armature_from_spec(name, bones, col)

    def _torso_w(co: Vector) -> dict[str, float]:
        t_hs = core.smooth(0.71 * hs, 0.84 * hs, co.z)
        t_sc = core.smooth(0.84 * hs, 0.98 * hs, co.z)
        return {"Hips": 1.0 - t_hs, "Spine": t_hs * (1.0 - t_sc), "Chest": t_sc}

    def _pack_w(co: Vector) -> dict[str, float]:
        if co.y >= 0.145 or co.z >= 0.98 * hs:
            return {"Chest": 1.0}
        b_pack = max(core.smooth(0.11, 0.15, co.y), core.smooth(0.88 * hs, 0.98 * hs, co.z))
        tw = _torso_w(co)
        return {
            "Hips": tw["Hips"] * (1.0 - b_pack),
            "Spine": tw["Spine"] * (1.0 - b_pack),
            "Chest": tw["Chest"] * (1.0 - b_pack) + b_pack,
        }

    def _arm_w(up_b: str, low_b: str):
        def _w(co: Vector) -> dict[str, float]:
            ax = abs(co.x)
            if ax < 0.200:
                s = core.smooth(0.155, 0.200, ax)
                return {"Chest": 1.0 - s, up_b: s}
            e = core.smooth(0.905 * hs, 0.845 * hs, co.z)
            return {up_b: 1.0 - e, low_b: e}
        return _w

    def _leg_w(th_b: str, sh_b: str, ft_b: str):
        def _w(co: Vector) -> dict[str, float]:
            if co.z > 0.62 * hs:
                h = core.smooth(0.70 * hs, 0.63 * hs, co.z)
                return {"Hips": 1.0 - h, th_b: h}
            if co.z >= 0.30 * hs:
                k = core.smooth(0.435 * hs, 0.365 * hs, co.z)
                return {th_b: 1.0 - k, sh_b: k}
            a = core.smooth(0.125, 0.095, co.z)
            return {sh_b: 1.0 - a, ft_b: a}
        return _w

    core.skin_by_tags(
        arm,
        {
            "hips": _torso_w,
            "spine": _torso_w,
            "chest": _torso_w,
            "pack": _pack_w,
            "head": (lambda _co: {"Head": 1.0}),
            "arm_l": _arm_w("Arm.L", "Forearm.L"),
            "forearm_l": _arm_w("Arm.L", "Forearm.L"),
            "arm_r": _arm_w("Arm.R", "Forearm.R"),
            "forearm_r": _arm_w("Arm.R", "Forearm.R"),
            "leg_l": _leg_w("Leg.L", "Shin.L", "Foot.L"),
            "shin_l": _leg_w("Leg.L", "Shin.L", "Foot.L"),
            "foot_l": _leg_w("Leg.L", "Shin.L", "Foot.L"),
            "leg_r": _leg_w("Leg.R", "Shin.R", "Foot.R"),
            "shin_r": _leg_w("Leg.R", "Shin.R", "Foot.R"),
            "foot_r": _leg_w("Leg.R", "Shin.R", "Foot.R"),
        },
    )

    def _periodic_gauss(p: float, center: float, width: float) -> float:
        d = ((p - center + 0.5) % 1.0) - 0.5
        return math.exp(-(d * d) / (2.0 * width * width))

    def _periodic_interp(p: float, knots: list[tuple[float, float]]) -> float:
        p = p % 1.0
        n = len(knots)
        for i in range(n):
            p0, v0 = knots[i]
            p1, v1 = knots[(i + 1) % n]
            span = (p1 - p0) % 1.0
            if span <= 1e-6:
                continue
            d = (p - p0) % 1.0
            if d <= span:
                u = d / span
                s = u * u * (3.0 - 2.0 * u)
                return v0 + (v1 - v0) * s
        return knots[0][1]

    def _walk_leg(p: float) -> tuple[float, float, float]:
        # p=0.00 heel-strike, p=0.25 mid-stance, p=0.50 toe-off, p=0.66 mid-swing
        thigh = -20.5 * math.cos(2 * math.pi * p) + 2.8 * math.sin(2 * math.pi * p)
        knee = 3.0 + 7.5 * _periodic_gauss(p, 0.14, 0.08) + 36.0 * _periodic_gauss(p, 0.66, 0.14)
        world_pitch = _periodic_interp(
            p,
            [(0.00, -11.0), (0.10, 0.0), (0.34, 0.0), (0.50, 22.0), (0.68, 7.5), (0.86, -4.0)],
        )
        foot_local = max(-38.0, min(28.0, world_pitch - (thigh + knee)))
        return thigh, knee, foot_local

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        return (
            {
                "Hips": [((0, 0, 1), 2.4 * s), ((0, 1, 0), -1.8 * c)],
                "Spine": [((0, 0, 1), -2.0 * s), ((1, 0, 0), 1.2 * s)],
                "Chest": [((1, 0, 0), 2.4 * s), ((0, 0, 1), -1.5 * s)],
                "Head": [((0, 0, 1), 4.5 * c), ((1, 0, 0), -1.8 * s), ((0, 1, 0), 2.0 * s)],
                "Arm.L": [((0, 1, 0), -2.0 - 1.4 * s), ((1, 0, 0), -6.0 + 2.0 * c)],
                "Forearm.L": [((1, 0, 0), -14.0 - 2.5 * s)],
                "Arm.R": [((0, 1, 0), 2.0 + 1.4 * s), ((1, 0, 0), -6.0 - 2.0 * c)],
                "Forearm.R": [((1, 0, 0), -14.0 + 2.5 * s)],
                "Leg.L": [((0, 1, 0), 1.2 * c)],
                "Shin.L": [((1, 0, 0), 2.5)],
                "Foot.L": [((1, 0, 0), -2.5)],
                "Leg.R": [((0, 1, 0), -1.2 * c)],
                "Shin.R": [((1, 0, 0), 2.5)],
                "Foot.R": [((1, 0, 0), -2.5)],
            },
            (0.006 * c, 0.0, -0.002 * (1.0 - s2)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        th_l, kn_l, ft_l = _walk_leg(t)
        th_r, kn_r, ft_r = _walk_leg((t + 0.5) % 1.0)
        return (
            {
                "Hips": [((0, 0, 1), -5.0 * c), ((0, 1, 0), -3.2 * s)],
                "Spine": [((0, 0, 1), 4.6 * c), ((0, 1, 0), 2.8 * s)],
                "Chest": [((1, 0, 0), 3.2), ((0, 0, 1), 5.0 * c)],
                "Head": [((0, 0, 1), -4.2 * c), ((1, 0, 0), -2.2)],
                "Leg.L": [((1, 0, 0), th_l)],
                "Shin.L": [((1, 0, 0), kn_l)],
                "Foot.L": [((1, 0, 0), ft_l)],
                "Leg.R": [((1, 0, 0), th_r)],
                "Shin.R": [((1, 0, 0), kn_r)],
                "Foot.R": [((1, 0, 0), ft_r)],
                "Arm.L": [((1, 0, 0), 17.5 * c - 2.0), ((0, 1, 0), -2.5)],
                "Forearm.L": [((1, 0, 0), -16.5 + 8.5 * math.cos(2 * math.pi * t - 0.35))],
                "Arm.R": [((1, 0, 0), -17.5 * c - 2.0), ((0, 1, 0), 2.5)],
                "Forearm.R": [((1, 0, 0), -16.5 - 8.5 * math.cos(2 * math.pi * t - 0.35))],
            },
            (0.015 * s, 0.0, (-0.007 - 0.016 * c2) * hs),
        )

    def talk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        return (
            {
                "Hips": [((0, 0, 1), -3.2 * s), ((0, 1, 0), -2.0 * c)],
                "Spine": [((0, 0, 1), 5.5 * s), ((1, 0, 0), 2.0 * s2)],
                "Chest": [((1, 0, 0), 4.0 + 2.8 * s2), ((0, 0, 1), 4.0 * s)],
                "Head": [((1, 0, 0), 7.5 * s2), ((0, 0, 1), 6.5 * c), ((0, 1, 0), 4.0 * s)],
                "Arm.R": [((1, 0, 0), -26.0 - 10.0 * s2), ((0, 1, 0), 3.5 + 2.0 * s), ((0, 0, 1), 6.0)],
                "Forearm.R": [((1, 0, 0), -48.0 - 12.0 * c), ((0, 0, 1), 6.0 * s)],
                "Arm.L": [((1, 0, 0), -18.0 + 6.0 * s2), ((0, 1, 0), -3.5 - 2.0 * s), ((0, 0, 1), -6.0)],
                "Forearm.L": [((1, 0, 0), -38.0 - 10.0 * s)],
                "Shin.L": [((1, 0, 0), 3.0)],
                "Foot.L": [((1, 0, 0), -3.0)],
                "Shin.R": [((1, 0, 0), 3.0)],
                "Foot.R": [((1, 0, 0), -3.0)],
            },
            (0.008 * c, 0.0, -0.003 * (1.0 - math.cos(4 * math.pi * t))),
        )

    def challenge(t):
        # Heroic battle-challenge lunge: coil (0..0.24) -> lunge & forward point (0.24..0.78) -> settle
        coil = math.sin(math.pi * min(1.0, max(0.0, t / 0.34)))
        thrust = math.sin(math.pi * min(1.0, max(0.0, (t - 0.16) / 0.72)))
        th_l = -24.0 * thrust
        kn_l = 22.0 * thrust
        th_r = 20.0 * thrust
        kn_r = 10.0 * coil + 12.0 * thrust
        return (
            {
                "Hips": [((0, 0, 1), 8.0 * coil - 14.0 * thrust), ((0, 1, 0), 2.5 * coil - 3.0 * thrust)],
                "Spine": [((0, 0, 1), 8.0 * coil + 10.0 * thrust), ((1, 0, 0), -5.0 * coil + 7.0 * thrust)],
                "Chest": [((1, 0, 0), -4.0 * coil + 9.0 * thrust), ((0, 0, 1), 16.0 * thrust)],
                "Head": [((1, 0, 0), -8.0 * thrust), ((0, 0, 1), -12.0 * thrust)],
                "Arm.R": [((1, 0, 0), 20.0 * coil - 92.0 * thrust), ((0, 1, 0), 10.0 * coil + 10.0 * thrust)],
                "Forearm.R": [((1, 0, 0), -54.0 * coil - 10.0 * thrust)],
                "Arm.L": [((1, 0, 0), -10.0 * coil + 4.0 * thrust), ((0, 1, 0), -10.0 * thrust)],
                "Forearm.L": [((1, 0, 0), -28.0 * coil - 48.0 * thrust)],
                "Leg.L": [((1, 0, 0), th_l)],
                "Shin.L": [((1, 0, 0), kn_l)],
                "Foot.L": [((1, 0, 0), 2.0 * thrust)],
                "Leg.R": [((1, 0, 0), th_r)],
                "Shin.R": [((1, 0, 0), kn_r)],
                "Foot.R": [((1, 0, 0), -26.0 * thrust - 10.0 * coil)],
            },
            (0.0, 0.02 * coil - 0.075 * thrust, 0.008 * coil - 0.028 * thrust),
        )

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in [("Idle", 2.4, idle), ("Walk", 0.80, walk), ("Talk", 1.4, talk), ("Challenge", 1.1, challenge)]:
        act, frames = core.bake_clip(arm, cname, secs, fn, root_bone="Hips")
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)
    return arm


def _add_sculpted_hand(
    body: core.Part,
    side: float,
    wrist_pos: tuple[float, float, float],
    palm_key: str,
    finger_key: str | None = None,
) -> None:
    """Build a sculpted low-poly hand (palm + curled fingers + thumb) at wrist_pos."""
    f_key = finger_key or palm_key
    wx, wy, wz = wrist_pos
    palm_rings = [
        core.ellipse_ring(wx, wy, wz, 0.018, 0.027, 8),
        core.ellipse_ring(wx + 0.002 * side, wy - 0.003, wz - 0.020, 0.019, 0.031, 8),
        core.ellipse_ring(wx + 0.001 * side, wy - 0.005, wz - 0.041, 0.016, 0.028, 8),
    ]
    body.loft(palm_rings, palm_key, cap_start=palm_key, cap_end=palm_key)

    finger_rings = [
        core.ellipse_ring(wx + 0.001 * side, wy - 0.006, wz - 0.039, 0.015, 0.026, 8),
        core.ellipse_ring(wx - 0.005 * side, wy - 0.009, wz - 0.060, 0.013, 0.023, 8),
        core.ellipse_ring(wx - 0.014 * side, wy - 0.006, wz - 0.075, 0.010, 0.018, 8),
    ]
    body.loft(finger_rings, f_key, cap_end=f_key)

    # Thumb: base in palm_key, tip in f_key
    body.limb(
        [
            ((wx - 0.005 * side, wy - 0.022, wz - 0.015), 0.011, 0.011),
            ((wx - 0.012 * side, wy - 0.034, wz - 0.032), 0.009, 0.009),
        ],
        palm_key,
        segs=6,
        cap_start=palm_key,
        cap_end=palm_key,
    )
    body.limb(
        [
            ((wx - 0.012 * side, wy - 0.034, wz - 0.032), 0.009, 0.009),
            ((wx - 0.018 * side, wy - 0.039, wz - 0.048), 0.007, 0.007),
        ],
        f_key,
        segs=6,
        cap_start=f_key,
        cap_end=f_key,
    )


def _footprint_ring(
    cx: float,
    side: float,
    z: float,
    sx: float = 1.0,
    sy: float = 1.0,
    y_shift: float = 0.0,
    toe_z: float = 0.0,
    heel_z: float = 0.0,
):
    """Return a 12-point anatomical shoe footprint ring grounded at Z."""
    pts_2d = [
        (0.000, -0.140),
        (0.030, -0.128),
        (0.048, -0.092),
        (0.046, -0.038),
        (0.040, 0.012),
        (0.036, 0.050),
        (0.000, 0.064),
        (-0.036, 0.050),
        (-0.038, 0.012),
        (-0.044, -0.038),
        (-0.048, -0.092),
        (-0.030, -0.128),
    ]
    ring = []
    for dx, dy in pts_2d:
        x = cx + dx * side * sx
        y = dy * sy + y_shift
        dz = 0.0
        if dy < -0.07:
            dz += toe_z * min(1.0, (-dy - 0.07) / 0.07)
        elif dy > 0.01:
            dz += heel_z * min(1.0, (dy - 0.01) / 0.055)
        ring.append(Vector((x, y, z + dz)))
    if side < 0:
        ring = [ring[0], *ring[:0:-1]]
    return ring


def _add_sculpted_footwear(
    body: core.Part,
    side: float,
    cx: float,
    shoe_main: str,
    shoe_sole: str,
    shoe_accent: str | None = None,
    shoe_style: str = "boot",
) -> None:
    """Build multi-part sculpted shoes or boots (zero raw body.box)."""
    accent = shoe_accent or shoe_sole
    is_boot = shoe_style in ("boot", "vine_boot", "metal_boot", "royal_boot", "trail_boot")
    is_dress = shoe_style in ("loafer", "dress_shoe")
    sole_sx = 0.96 if is_dress else 1.03
    sole_sy = 1.02 if is_dress else 1.00

    # 1. Beveled sole (Z = 0.000 .. 0.028)
    sole_rings = [
        _footprint_ring(cx, side, 0.000, sx=sole_sx * 0.94, sy=sole_sy * 0.97),
        _footprint_ring(cx, side, 0.012, sx=sole_sx * 1.02, sy=sole_sy * 1.02, toe_z=0.004),
        _footprint_ring(cx, side, 0.027, sx=sole_sx * 1.00, sy=sole_sy * 1.00, toe_z=0.006),
    ]
    body.loft(sole_rings, shoe_sole, cap_start=shoe_sole, cap_end=shoe_sole)

    # Distinct sculpted heel block for dress shoes / loafers / royal boots
    if is_dress or shoe_style == "royal_boot":
        heel_rings = [
            core.ellipse_ring(cx, 0.030, 0.000, 0.036, 0.036, 8),
            core.ellipse_ring(cx, 0.030, 0.026, 0.038, 0.038, 8),
        ]
        body.loft(heel_rings, shoe_sole, cap_start=shoe_sole)

    # 2. Arched vamp + sculpted toe cap + quarter
    upper_r0 = _footprint_ring(cx, side, 0.026, sx=sole_sx * 0.97, sy=sole_sy * 0.98, toe_z=0.005)
    toe_z_mid = 0.044 if is_dress else 0.050
    upper_r1 = [
        Vector((cx, -0.130, toe_z_mid)),
        Vector((cx + 0.027 * side, -0.118, toe_z_mid)),
        Vector((cx + 0.043 * side, -0.082, 0.054)),
        Vector((cx + 0.044 * side, -0.030, 0.070)),
        Vector((cx + 0.040 * side, 0.014, 0.070)),
        Vector((cx + 0.036 * side, 0.048, 0.068)),
        Vector((cx, 0.060, 0.068)),
        Vector((cx - 0.036 * side, 0.048, 0.068)),
        Vector((cx - 0.039 * side, 0.014, 0.070)),
        Vector((cx - 0.043 * side, -0.030, 0.070)),
        Vector((cx - 0.043 * side, -0.082, 0.054)),
        Vector((cx - 0.027 * side, -0.118, toe_z_mid)),
    ]
    if side < 0:
        upper_r1 = [upper_r1[0], *upper_r1[:0:-1]]

    top_z = 0.086 if is_dress else 0.104
    upper_r2 = [
        Vector((cx, -0.084, 0.062)),
        Vector((cx + 0.022 * side, -0.076, 0.062)),
        Vector((cx + 0.037 * side, -0.050, 0.070)),
        Vector((cx + 0.041 * side, -0.016, 0.084)),
        Vector((cx + 0.039 * side, 0.018, 0.086)),
        Vector((cx + 0.034 * side, 0.046, 0.088)),
        Vector((cx, 0.056, 0.090)),
        Vector((cx - 0.034 * side, 0.046, 0.088)),
        Vector((cx - 0.038 * side, 0.018, 0.086)),
        Vector((cx - 0.040 * side, -0.016, 0.084)),
        Vector((cx - 0.037 * side, -0.050, 0.070)),
        Vector((cx - 0.022 * side, -0.076, 0.062)),
    ]
    if side < 0:
        upper_r2 = [upper_r2[0], *upper_r2[:0:-1]]

    upper_r3 = core.ellipse_ring(cx, 0.005, top_z, 0.046, 0.055, 12)

    def upper_pal(k: int, i: int) -> str:
        if shoe_style in ("trail_boot", "metal_boot", "royal_boot") and k == 0 and i in (0, 1, 10, 11):
            return accent if shoe_style != "trail_boot" else shoe_sole
        if k == 2 and i in (4, 5, 6, 7):
            return accent
        return shoe_main

    body.loft([upper_r0, upper_r1, upper_r2, upper_r3], upper_pal, cap_end=shoe_sole)

    # 3. Heel counter cup
    heel_outer = []
    heel_inner = []
    for z_row, rad_s in ((0.028, 1.03), (0.060, 1.04), (0.082, 1.00)):
        o_pts = []
        i_pts = []
        for s_i in range(5):
            ang = math.radians(15 + 150 * s_i / 4)
            dx = math.cos(ang) * 0.042 * rad_s
            dy = 0.018 + math.sin(ang) * 0.047 * rad_s
            o_pts.append(Vector((cx + dx, dy, z_row)))
            i_pts.append(Vector((cx + dx * 0.86, dy - 0.006, z_row)))
        heel_outer.append(o_pts)
        heel_inner.append(i_pts)
    body.shell(heel_outer, heel_inner, accent, shoe_sole, accent)

    # 4. Style-specific sculpted shaft / collar / strap details
    if shoe_style == "loafer":
        # Penny-loafer strap across vamp + moc apron ridge
        strap_pts = [
            Vector((cx - 0.038, -0.048, 0.072)),
            Vector((cx + 0.038, -0.048, 0.072)),
            Vector((cx + 0.038, -0.026, 0.082)),
            Vector((cx - 0.038, -0.026, 0.082)),
        ]
        body.plate(strap_pts, Vector((0.0, -0.004, 0.006)), accent)
    elif shoe_style == "dress_shoe":
        # Sleek dress collar + tongue + lace bar
        tongue_pts = [
            Vector((cx - 0.020, -0.056, 0.068)),
            Vector((cx + 0.020, -0.056, 0.068)),
            Vector((cx + 0.022, -0.034, 0.104)),
            Vector((cx - 0.022, -0.034, 0.104)),
        ]
        body.plate(tongue_pts, Vector((0.0, 0.008, -0.003)), shoe_main, accent)
        body.loft(
            [
                core.ellipse_ring(cx, 0.004, 0.084, 0.049, 0.058, 12),
                core.ellipse_ring(cx, 0.004, 0.102, 0.050, 0.058, 12),
            ],
            accent,
            cap_end=shoe_sole,
        )
    elif is_boot:
        shaft_top = 0.235 if shoe_style in ("boot", "royal_boot", "metal_boot") else 0.185
        shaft_rings = [
            core.ellipse_ring(cx, 0.004, 0.098, 0.050, 0.058, 12),
            core.ellipse_ring(cx, 0.004, (0.098 + shaft_top) * 0.5, 0.052, 0.060, 12),
            core.ellipse_ring(cx, 0.004, shaft_top, 0.055, 0.063, 12),
        ]
        body.loft(shaft_rings, shoe_main, cap_end=shoe_sole)

        # Folded cuff / collar at top of boot
        cuff_rings = [
            core.ellipse_ring(cx, 0.004, shaft_top - 0.034, 0.059, 0.067, 12),
            core.ellipse_ring(cx, 0.004, shaft_top + 0.006, 0.062, 0.070, 12),
            core.ellipse_ring(cx, 0.004, shaft_top + 0.012, 0.054, 0.062, 12),
        ]
        body.loft(cuff_rings, accent, cap_end=shoe_sole)

        if shoe_style == "boot":
            # Rival twin buckle straps across ankle/calf
            for bz in (0.145, 0.195):
                body.loft(
                    [
                        core.ellipse_ring(cx, 0.004, bz - 0.008, 0.056, 0.064, 12),
                        core.ellipse_ring(cx, 0.004, bz + 0.008, 0.056, 0.064, 12),
                    ],
                    shoe_sole,
                )
        elif shoe_style == "vine_boot":
            # Spiral emerald vine wrap + twin leaf accents on outer cuff
            for k in range(2):
                vz = 0.120 + k * 0.036
                body.loft(
                    [
                        core.ellipse_ring(cx, 0.004, vz, 0.056, 0.064, 12),
                        core.ellipse_ring(cx, 0.004, vz + 0.010, 0.056, 0.064, 12),
                    ],
                    accent,
                )
            body.octa((cx + 0.060 * side, -0.01, shaft_top - 0.005), 0.016, 0.022, 0.022, accent)
        elif shoe_style == "metal_boot":
            # Armored shin plate on front of boot
            plate_pts = [
                Vector((cx - 0.028, -0.056, 0.095)),
                Vector((cx + 0.028, -0.056, 0.095)),
                Vector((cx + 0.032, -0.058, 0.225)),
                Vector((cx - 0.032, -0.058, 0.225)),
            ]
            body.plate(plate_pts, Vector((0.0, -0.010, 0.0)), accent)
        elif shoe_style == "trail_boot":
            # Tongue + 3 lace bars
            tongue_pts = [
                Vector((cx - 0.022, -0.056, 0.068)),
                Vector((cx + 0.022, -0.056, 0.068)),
                Vector((cx + 0.024, -0.036, 0.145)),
                Vector((cx - 0.024, -0.036, 0.145)),
            ]
            body.plate(tongue_pts, Vector((0.0, 0.010, -0.003)), shoe_main, accent)
            for l_i in range(3):
                t = l_i / 2.0
                ly = -0.072 + 0.022 * t
                lz = 0.064 + 0.024 * t
                lace_pts = [
                    Vector((cx - 0.025, ly - 0.004, lz)),
                    Vector((cx + 0.025, ly - 0.004, lz)),
                    Vector((cx + 0.025, ly + 0.005, lz + 0.006)),
                    Vector((cx - 0.025, ly + 0.005, lz + 0.006)),
                ]
                body.plate(lace_pts, Vector((0.0, 0.005, -0.004)), accent)


def add_standard_limbs(
    body: core.Part,
    hs: float,
    sleeve_top: str,
    sleeve_bot: str,
    skin_key: str,
    pants_top: str,
    pants_bot: str,
    shoe_main: str,
    shoe_sole: str,
    hand_key: str | None = None,
    finger_key: str | None = None,
    cuff_pal: str | None = None,
    shoe_accent: str | None = None,
    shoe_style: str = "boot",
    shorts: bool = False,
):
    hand = hand_key or skin_key
    cuff = cuff_pal or sleeve_top
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.184 * side, 0.002, 1.036 * hs), 0.054, 0.056, 0.052, sleeve_top, segs=12, rings=5)
        body.limb(
            [
                ((0.184 * side, 0.002, 1.036 * hs), 0.053, 0.054),
                ((0.212 * side, 0.002, 0.955 * hs), 0.046, 0.048),
                ((0.228 * side, 0.002, 0.875 * hs), 0.042, 0.044),
            ],
            sleeve_top,
            segs=12,
            cap_start=sleeve_top,
            cap_end=sleeve_top,
        )
        if sleeve_bot == skin_key:
            # Clean short-sleeve cuff ring transitioning onto bare elbow/forearm
            body.limb(
                [
                    ((0.223 * side, 0.002, 0.895 * hs), 0.047, 0.049),
                    ((0.228 * side, 0.002, 0.872 * hs), 0.046, 0.048),
                ],
                cuff,
                segs=12,
                cap_start=cuff,
                cap_end=skin_key,
            )

        body.tag = tag_f
        body.limb(
            [
                ((0.228 * side, 0.002, 0.875 * hs), 0.042, 0.043),
                ((0.238 * side, -0.010, 0.800 * hs), 0.039, 0.041),
                ((0.244 * side, -0.022, 0.728 * hs), 0.034, 0.035),
            ],
            sleeve_bot,
            segs=12,
            cap_start=sleeve_bot,
            cap_end=sleeve_bot,
        )
        if sleeve_bot != skin_key:
            # Folded sleeve cuff
            body.limb(
                [
                    ((0.243 * side, -0.021, 0.738 * hs), 0.040, 0.041),
                    ((0.245 * side, -0.025, 0.715 * hs), 0.039, 0.040),
                ],
                cuff,
                segs=12,
                cap_start=cuff,
                cap_end=sleeve_bot,
            )
        # Wrist + sculpted hand
        body.limb(
            [
                ((0.244 * side, -0.024, 0.722 * hs), 0.024, 0.026),
                ((0.245 * side, -0.024, 0.706 * hs), 0.021, 0.024),
            ],
            hand,
            segs=10,
            cap_start=hand,
            cap_end=hand,
        )
        _add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708 * hs), hand, finger_key=finger_key)

    cx_leg = 0.098
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        if shorts:
            body.limb(
                [
                    ((0.088 * side, 0.002, 0.680 * hs), 0.074, 0.080),
                    ((0.096 * side, -0.004, 0.550 * hs), 0.070, 0.075),
                    ((cx_leg * side, -0.002, 0.430 * hs), 0.066, 0.070),
                ],
                pants_top,
                segs=12,
                cap_start=pants_top,
                cap_end=pants_top,
            )
            # Shorts hem cuff
            body.limb(
                [
                    ((0.097 * side, -0.002, 0.452 * hs), 0.071, 0.075),
                    ((cx_leg * side, -0.002, 0.422 * hs), 0.070, 0.074),
                ],
                pants_top,
                segs=12,
                cap_start=pants_top,
                cap_end=skin_key,
            )
            # Exposed knee
            body.limb(
                [
                    ((cx_leg * side, -0.002, 0.430 * hs), 0.054, 0.058),
                    ((cx_leg * side, -0.002, 0.395 * hs), 0.052, 0.056),
                ],
                skin_key,
                segs=12,
                cap_start=skin_key,
                cap_end=skin_key,
            )
        else:
            body.limb(
                [
                    ((0.088 * side, 0.002, 0.680 * hs), 0.074, 0.080),
                    ((0.096 * side, -0.004, 0.540 * hs), 0.068, 0.074),
                    ((cx_leg * side, -0.002, 0.400 * hs), 0.060, 0.064),
                ],
                pants_top,
                segs=12,
                cap_start=pants_top,
                cap_end=pants_top,
            )

        body.tag = tag_s
        if shorts:
            # Bare calf + folded sock cuff + sock into boot
            body.limb(
                [
                    ((cx_leg * side, -0.002, 0.395 * hs), 0.052, 0.056),
                    ((cx_leg * side, 0.008, 0.295 * hs), 0.054, 0.059),
                    ((cx_leg * side, 0.004, 0.220), 0.047, 0.051),
                ],
                skin_key,
                segs=12,
                cap_start=skin_key,
                cap_end=skin_key,
            )
            body.limb(
                [
                    ((cx_leg * side, 0.004, 0.230), 0.052, 0.056),
                    ((cx_leg * side, 0.004, 0.195), 0.051, 0.055),
                ],
                "socks",
                segs=12,
                cap_start="socks",
                cap_end="socks",
            )
            body.limb(
                [
                    ((cx_leg * side, 0.004, 0.195), 0.048, 0.052),
                    ((cx_leg * side, 0.004, 0.145), 0.047, 0.051),
                ],
                "socks",
                segs=12,
                cap_start="socks",
                cap_end="socks",
            )
        else:
            body.limb(
                [
                    ((cx_leg * side, -0.002, 0.400 * hs), 0.059, 0.063),
                    ((cx_leg * side, 0.010, 0.305 * hs), 0.058, 0.065),
                    ((cx_leg * side, 0.004, 0.115), 0.047, 0.051),
                ],
                pants_top,
                segs=12,
                cap_start=pants_top,
                cap_end=pants_bot,
            )
            if shoe_style in ("loafer", "dress_shoe"):
                body.limb(
                    [
                        ((cx_leg * side, 0.004, 0.148), 0.054, 0.058),
                        ((cx_leg * side, 0.004, 0.114), 0.053, 0.057),
                    ],
                    pants_bot,
                    segs=12,
                    cap_start=pants_top,
                    cap_end=pants_bot,
                )

        body.tag = tag_ft
        _add_sculpted_footwear(body, side, cx_leg * side, shoe_main, shoe_sole, shoe_accent, shoe_style)


def add_torso(
    body: core.Part,
    hs: float,
    center_pal,
    main_pal: str,
    lower_pal: str,
    open_v: bool = True,
    collar_pal: str | None = None,
    collar_in_pal: str | None = None,
    belt_pal: str | None = None,
    buckle_pal: str | None = None,
    pelvis_pal: str | None = None,
) -> core.Sec:
    torso_sec = core.Sec(
        [
            (0.700 * hs, 0.002, 0.160, 0.114, 0.122),
            (0.790 * hs, 0.002, 0.148, 0.106, 0.114),
            (0.900 * hs, 0.000, 0.168, 0.124, 0.128),
            (0.990 * hs, -0.002, 0.184, 0.132, 0.134),
            (1.055 * hs, 0.000, 0.180, 0.118, 0.124),
            (1.105 * hs, 0.004, 0.116, 0.088, 0.092),
        ],
        pf=0.86,
        pb=0.92,
    )
    t_rings = [torso_sec.ring(z, 16) for z in torso_sec.z]
    for k, r in enumerate(t_rings):
        body.tag = "hips" if k == 0 else ("spine" if k <= 2 else "chest")
        t_rings[k] = [body.vert(p) for p in r]
    for k, (a, b) in enumerate(zip(t_rings[:-1], t_rings[1:])):
        for i in range(16):
            j = (i + 1) % 16
            if i in (0, 15) or (open_v and k >= 3 and i in (1, 14)):
                pk = center_pal(k) if callable(center_pal) else center_pal
            else:
                pk = lower_pal if k == 0 else main_pal
            body.face((a[i], a[j], b[j], b[i]), pk)
    body.face(t_rings[0][::-1], lower_pal)
    body.face(t_rings[-1], center_pal(4) if callable(center_pal) else center_pal)

    if pelvis_pal:
        body.tag = "hips"
        pelvis_sec = core.Sec(
            [
                (0.605 * hs, 0.002, 0.072, 0.068, 0.074),
                (0.640 * hs, 0.002, 0.146, 0.098, 0.108),
                (0.680 * hs, 0.002, 0.156, 0.108, 0.116),
                (0.718 * hs, 0.002, 0.158, 0.112, 0.120),
            ],
            pf=0.86,
            pb=0.90,
        )
        body.loft([pelvis_sec.ring(z, 16) for z in pelvis_sec.z], pelvis_pal, cap_start=pelvis_pal, cap_end=pelvis_pal)

    if collar_pal:
        body.tag = "chest"
        c_out = []
        c_in = []
        for rz, rx, ry in ((1.095 * hs, 0.098, 0.086), (1.148 * hs, 0.114, 0.098)):
            row_o = []
            row_i = []
            for s_i in range(9):
                ang = math.radians(-48 + 276 * s_i / 8)
                row_o.append(Vector((math.cos(ang) * rx, 0.008 + math.sin(ang) * ry, rz)))
                row_i.append(Vector((math.cos(ang) * (rx - 0.016), 0.008 + math.sin(ang) * (ry - 0.014), rz)))
            c_out.append(row_o)
            c_in.append(row_i)
        body.shell(c_out, c_in, collar_pal, collar_in_pal or collar_pal, collar_pal)

    if belt_pal:
        body.tag = "spine"
        belt_rings = [
            torso_sec.ring(0.745 * hs, 16, grow=0.008),
            torso_sec.ring(0.790 * hs, 16, grow=0.008),
        ]
        body.loft(belt_rings, belt_pal, cap_start=belt_pal, cap_end=belt_pal)
        if buckle_pal:
            fy_b = torso_sec.front_y(0.0, 0.768 * hs) - 0.008
            body.mat_kind = "metal"
            body.box((0.0, fy_b, 0.768 * hs), 0.056, 0.018, 0.048, buckle_pal)
            body.mat_kind = None
            body.box((0.0, fy_b - 0.005, 0.768 * hs), 0.024, 0.016, 0.024, belt_pal)

    return torso_sec


def _add_over_shoulder_strap(
    body: core.Part,
    side: float,
    torso_sec: core.Sec,
    hs: float,
    pal_strap: str = "strap",
    pal_buckle: str | None = None,
    apron_mode: bool = False,
) -> None:
    """Build a twist-free flat contoured strap arching cleanly over the shoulder."""
    def th(d_deg: float) -> float:
        ang = math.radians(d_deg)
        return -math.pi * 0.5 + ang if side > 0 else -math.pi * 0.5 - ang

    def surf(d_deg: float, z: float, grow: float = 0.0045) -> tuple[Vector, Vector]:
        t_ang = th(d_deg)
        return torso_sec.pt(t_ang, z, grow=grow), torso_sec.normal(t_ang, z)

    if apron_mode:
        c1_p, c1_n = surf(30.0, 1.005 * hs, grow=0.006)
        b1_p, b1_n = surf(132.0, 0.960 * hs, grow=0.005)
        b2_p, b2_n = surf(138.0, 0.785 * hs, grow=0.006)
        waypoints = [
            (c1_p, c1_n, 0.014, 0.0055),
            (Vector((0.098 * side, -0.072, 1.076 * hs)), Vector((0.25 * side, -0.58, 0.77)).normalized(), 0.015, 0.0060),
            (Vector((0.105 * side, 0.004, 1.110 * hs)), Vector((0.22 * side, 0.00, 0.97)).normalized(), 0.015, 0.0065),
            (Vector((0.096 * side, 0.082, 1.086 * hs)), Vector((0.20 * side, 0.48, 0.85)).normalized(), 0.015, 0.0060),
            (b1_p, b1_n, 0.014, 0.0055),
            (b2_p, b2_n, 0.014, 0.0055),
        ]
    else:
        c1_p, c1_n = surf(44.0, 1.005 * hs, grow=0.0045)
        c2_p, c2_n = surf(44.0, 0.920 * hs, grow=0.0045)
        c3_p, c3_n = surf(64.0, 0.845 * hs, grow=0.0045)
        u_p, u_n = surf(92.0, 0.805 * hs, grow=0.0045)
        r_p, r_n = surf(130.0, 0.785 * hs, grow=0.0045)
        waypoints = [
            (Vector((0.086 * side, 0.145, 1.035 * hs)), Vector((0.15 * side, 0.78, 0.60)).normalized(), 0.020, 0.0075),
            (Vector((0.112 * side, 0.080, 1.092 * hs)), Vector((0.22 * side, 0.44, 0.87)).normalized(), 0.021, 0.0085),
            (Vector((0.125 * side, 0.002, 1.108 * hs)), Vector((0.22 * side, 0.00, 0.97)).normalized(), 0.022, 0.0090),
            (Vector((0.130 * side, -0.076, 1.076 * hs)), Vector((0.30 * side, -0.56, 0.77)).normalized(), 0.021, 0.0085),
            (c1_p, c1_n, 0.020, 0.0080),
            (c2_p, c2_n, 0.019, 0.0075),
            (c3_p, c3_n, 0.018, 0.0070),
            (u_p, u_n, 0.016, 0.0065),
            (r_p, r_n, 0.016, 0.0065),
            (Vector((0.098 * side, 0.150, 0.778 * hs)), Vector((0.40 * side, 0.88, -0.25)).normalized(), 0.016, 0.0065),
        ]

    sm_pts = core.catmull([w[0] for w in waypoints], samples=3)
    sm_nrms = core.catmull([w[1] for w in waypoints], samples=3)
    sm_szs = core.catmull([Vector((w[2], w[3], 0.0)) for w in waypoints], samples=3)

    prof = [
        (1.00, 0.15),
        (0.78, 1.00),
        (-0.78, 1.00),
        (-1.00, 0.15),
        (-0.78, -0.65),
        (0.78, -0.65),
    ]
    rings = []
    m = len(sm_pts)
    for i in range(m):
        pos = sm_pts[i]
        tan = (sm_pts[min(i + 1, m - 1)] - sm_pts[max(i - 1, 0)]).normalized()
        n_raw = sm_nrms[i]
        n = n_raw - tan * n_raw.dot(tan)
        n = n.normalized() if n.length >= 1e-5 else Vector((side, -0.2, 0.8)).normalized()
        side_v = tan.cross(n).normalized()
        hw = max(0.006, sm_szs[i].x)
        ht = max(0.003, sm_szs[i].y)
        rings.append([pos + side_v * (hw * sw) + n * (ht * sh) for sw, sh in prof])

    body.loft(rings, pal_strap, closed=True, cap_start=pal_strap, cap_end=pal_strap)

    if pal_buckle and not apron_mode:
        rot_z = (math.pi * 0.5 - abs(th(44.0))) * side
        body.mat_kind = "metal"
        body.box(
            (c2_p.x + c2_n.x * 0.006, c2_p.y + c2_n.y * 0.006, 0.922 * hs),
            0.044,
            0.015,
            0.025,
            pal_buckle,
            rot_euler=(0.0, 0.0, rot_z),
        )
        body.mat_kind = None
        body.box(
            (c2_p.x + c2_n.x * 0.006, c2_p.y + c2_n.y * 0.006, 0.892 * hs),
            0.042,
            0.014,
            0.013,
            pal_strap,
            rot_euler=(0.0, 0.0, rot_z),
        )


def add_cape(
    body: core.Part,
    hs: float,
    z_top: float,
    z_bot: float,
    w_top: float,
    w_bot: float,
    pal_outer: str,
    pal_inner: str,
    arch_back: float = 0.09,
    scalloped: bool = False,
):
    """Build a clean faceted cape/cloak hanging down the back (+Y) attached to Chest/Spine/Hips."""
    rows_n = 5
    cols_n = 7
    outer_grid = []
    inner_grid = []
    for r in range(rows_n):
        t = r / (rows_n - 1)
        w = w_top + (w_bot - w_top) * t
        y_back = 0.142 + arch_back * t + 0.024 * math.sin(t * math.pi)
        body.tag = "chest" if r <= 1 else ("spine" if r == 2 else "hips")
        o_row = []
        i_row = []
        for c in range(cols_n):
            u = -1.0 + 2.0 * c / (cols_n - 1)
            x = w * u
            curve_y = y_back - 0.072 * (u * u) * (1.0 - 0.30 * t)
            z = z_top - (z_top - z_bot) * t
            if scalloped and r == rows_n - 1:
                # Scalloped botanical / royal hem points
                z += 0.032 * (1.0 if c % 2 == 1 else -0.6)
            o_row.append(Vector((x, curve_y + 0.018, z)))
            i_row.append(Vector((x * 0.96, curve_y, z)))
        outer_grid.append(o_row)
        inner_grid.append(i_row)
    body.shell(outer_grid, inner_grid, pal_outer, pal_inner, pal_outer)


def add_hair_cap(body: core.Part, hs: float, main_pal: str, dark_pal: str | None = None, z_start_off: float = -0.105, z_top_off: float = 0.264) -> None:
    """Wrap-around sculpted hair shell anchored to head_c (1.35*hs) covering sides, back, and skull apex cleanly."""
    dk = dark_pal or main_pal
    hc_z = 1.35 * hs
    hair_sec = core.Sec(
        [
            (hc_z + z_start_off, 0.055, 0.132, 0.080, 0.128),
            (hc_z - 0.010, 0.032, 0.174, 0.106, 0.162),
            (hc_z + 0.070, 0.020, 0.186, 0.120, 0.180),
            (hc_z + 0.118, 0.010, 0.186, 0.152, 0.186),
            (hc_z + 0.185, 0.010, 0.170, 0.140, 0.172),
            (hc_z + 0.235, 0.012, 0.126, 0.104, 0.130),
            (hc_z + z_top_off, 0.014, 0.058, 0.048, 0.060),
        ]
    )
    # Lower wrap (back & sides behind temples, leaving face & brows 100% open)
    wrap_rings = [hair_sec.ring(z, 13, a0=math.radians(-16), a1=math.radians(196)) for z in hair_sec.z[:4]]
    vr = [[body.vert(p) for p in r] for r in wrap_rings]
    body.skin(vr, lambda k, _i: dk if k == 0 else main_pal, closed=False)
    body.face(vr[0][::-1], dk)
    # Upper crown dome (above forehead hc_z + 0.118, covering 100% of skull apex hc_z + 0.244)
    crown_rings = [hair_sec.ring(z, 16) for z in hair_sec.z[3:]]
    body.loft(crown_rings, main_pal, cap_start=dk, cap_end=main_pal)


def render_npc_row(tmp_dir: str, npc_id: str, target_z: float, face_target: tuple[float, float, float]) -> np.ndarray:
    """Render Front, 3/4, and Face Closeup panels for one NPC using unique _tmp_npc_ filenames."""
    out_dir = tmp_dir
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

    world = bpy.data.worlds.new("NpcPreviewWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.90
    scene.world = world

    sun_data = bpy.data.lights.new("NpcPreviewSun", "SUN")
    sun_data.energy = 1.15
    sun = bpy.data.objects.new("NpcPreviewSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("NpcPreviewCam")
    cam_data.type = "ORTHO"
    cam = bpy.data.objects.new("NpcPreviewCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    tmp_paths = []

    def shot(tag: str, azim_deg: float, elev_deg: float, target, ortho: float):
        a, e = math.radians(azim_deg), math.radians(elev_deg)
        d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
        cam.location = Vector(target) + d * 8.0
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        cam_data.ortho_scale = ortho
        scene.render.resolution_x, scene.render.resolution_y = (320, 320)
        scene.render.resolution_percentage = 100
        p = os.path.join(out_dir, f"_tmp_npc_{npc_id}_{tag}.png")
        tmp_paths.append(p)
        scene.render.filepath = p
        bpy.ops.render.render(write_still=True)
        rgb, alpha = core._load_image_rgba(p)
        return rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])

    panels = [
        shot("front", 0.0, 4.0, (0.0, 0.0, target_z), 1.85),
        shot("three_quarter", 36.0, 12.0, (0.0, 0.0, target_z), 1.85),
        shot("face", 12.0, 4.0, face_target, 0.62),
    ]

    for p in tmp_paths:
        if os.path.exists(p):
            os.remove(p)

    for ob in (sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.lights.remove(sun_data)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)
    return np.hstack(panels)


def export_npc(npc_id: str, arm, target_z: float, face_target: tuple[float, float, float]) -> np.ndarray:
    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[{npc_id}] {total} tris | {len(arm.data.bones)} bones")
    core.export_model(
        arm,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, f"{npc_id}.blend"),
        os.path.join(NPCS_OUT_DIR, f"{npc_id}.glb"),
    )
    return render_npc_row(core.PREVIEW_DIR, npc_id, target_z, face_target)


# --------------------------------------------------------------------------------------
# 1. Prof. Copolla (~1.64 m): flared lab coat, notched lapels, tie, clear glasses, loafers
# --------------------------------------------------------------------------------------
def build_prof_copolla() -> np.ndarray:
    hs = 1.04
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair_dk": "#3a3f47",
        "hair_grey": "#b8c0cc",
        "coat": "#f3f5f8",
        "coat_dk": "#d7dde6",
        "shirt": "#ffffff",
        "vest": "#2a6270",
        "tie": "#b93848",
        "tie_dk": "#8b2331",
        "pants": "#3c4452",
        "pants_dk": "#2a303b",
        "shoe": "#5a3c28",
        "shoe_dk": "#3d2618",
        "sole": "#2c1d13",
        "frame": "#2b303a",
        "pen": "#dc2626",
        "gold": "#eab308",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_ProfCopolla")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_ProfFace")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Prof_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=201, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Prof_Body")
    body.tag = "head"
    # Full sculpted hair cap + silver temple streaks + swept top wave (100% clear of brows)
    add_hair_cap(body, hs, "hair_dk", "hair_dk", z_start_off=-0.10, z_top_off=0.264)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.158 * side, -0.022, 1.460 * hs)),
                Vector((0.168 * side, -0.028, 1.415 * hs)),
                Vector((0.162 * side, -0.024, 1.355 * hs)),
            ],
            width=0.044,
            thick=0.020,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair_grey",
            samples=2,
            root=0.85,
            tip_pow=1.3,
        )
        body.lock(
            [
                Vector((0.095 * side, -0.085, 1.35 * hs + 0.14)),
                Vector((0.135 * side, -0.030, 1.35 * hs + 0.19)),
                Vector((0.145 * side, 0.050, 1.35 * hs + 0.21)),
            ],
            width=0.050,
            thick=0.022,
            center=Vector((0.0, 0.0, 1.35 * hs + 0.10)),
            pal="hair_grey",
            samples=2,
            root=0.85,
            tip_pow=1.2,
        )
    # Swept top wave with silver highlight
    body.lock(
        [
            Vector((0.0, -0.105, 1.35 * hs + 0.16)),
            Vector((0.012, -0.020, 1.35 * hs + 0.27)),
            Vector((0.018, 0.085, 1.35 * hs + 0.27)),
        ],
        width=0.115,
        thick=0.050,
        center=Vector((0.0, 0.0, 1.35 * hs + 0.10)),
        pal="hair_grey",
        samples=3,
        root=0.78,
        tip_pow=1.1,
    )

    # Refined slim eyeglasses centered cleanly on Joe's eyes (eye center: x=+-0.0763, z=1.35*hs+0.002=1.406)
    # Top bar sits at gz+0.028 (below brows), bottom bar at gz-0.026 (below lower lid) -> 0% eye obstruction!
    gz = 1.35 * hs + 0.002
    gy = -0.168
    for side in (1, -1):
        cx = 0.076 * side
        body.box((cx, gy, gz + 0.027), 0.088, 0.005, 0.0038, "frame")
        body.box((cx, gy, gz - 0.026), 0.084, 0.005, 0.0036, "frame")
        body.box((cx - 0.042, gy, gz), 0.0038, 0.005, 0.054, "frame")
        body.box((cx + 0.042, gy, gz), 0.0038, 0.005, 0.054, "frame")
        # Slim temple arm reaching back to top of ear
        body.limb(
            [
                ((0.118 * side, gy, gz + 0.018), 0.0025, 0.0025),
                ((0.166 * side, -0.090, gz + 0.014), 0.0025, 0.0025),
                ((0.172 * side, -0.005, gz + 0.006), 0.0025, 0.0025),
            ],
            "frame",
            segs=4,
        )
    # Nose bridge
    body.box((0.0, gy, gz + 0.014), 0.068, 0.005, 0.0038, "frame")

    # Neck
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075 * hs), 0.056, 0.052), ((0.0, 0.0, 1.20 * hs), 0.047, 0.045)], "skin", segs=10)

    # Torso: crisp shirt collar/vest + open white lab coat
    torso_sec = add_torso(
        body,
        hs,
        lambda k: "shirt" if k >= 3 else "vest",
        "coat",
        "coat",
        open_v=True,
        collar_pal="coat",
        collar_in_pal="coat_dk",
        pelvis_pal="pants",
    )

    # Dress shirt collar points + tie knot + tapered tie blade
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.012 * side, torso_sec.front_y(0.012, 1.115 * hs), 1.115 * hs)),
                Vector((0.055 * side, torso_sec.front_y(0.055, 1.095 * hs) - 0.002, 1.095 * hs)),
                Vector((0.046 * side, torso_sec.front_y(0.046, 1.055 * hs) - 0.004, 1.055 * hs)),
                Vector((0.008 * side, torso_sec.front_y(0.008, 1.095 * hs) - 0.002, 1.095 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            "shirt",
        )
    # Tie knot & blade
    fy_tk = torso_sec.front_y(0.0, 1.085 * hs) - 0.006
    fy_tb0 = torso_sec.front_y(0.0, 1.075 * hs) - 0.010
    fy_tb1 = torso_sec.front_y(0.0, 0.945 * hs) - 0.005
    body.octa((0.0, fy_tk, 1.085 * hs), 0.018, 0.012, 0.018, "tie_dk")
    body.plate(
        [
            Vector((-0.014, fy_tb0, 1.075 * hs)),
            Vector((0.014, fy_tb0, 1.075 * hs)),
            Vector((0.022, fy_tb1, 0.945 * hs)),
            Vector((0.0, fy_tb1 + 0.002, 0.915 * hs)),
            Vector((-0.022, fy_tb1, 0.945 * hs)),
        ],
        Vector((0.0, 0.008, 0.0)),
        "tie",
        "tie_dk",
    )

    # Notched lab coat lapels + breast pen pocket
    for side in (1, -1):
        # Upper notched lapel
        body.plate(
            [
                Vector((0.046 * side, torso_sec.front_y(0.046, 0.99 * hs) - 0.002, 0.99 * hs)),
                Vector((0.088 * side, torso_sec.front_y(0.088, 1.02 * hs) - 0.004, 1.02 * hs)),
                Vector((0.102 * side, torso_sec.front_y(0.102, 1.092 * hs) - 0.003, 1.092 * hs)),
                Vector((0.066 * side, torso_sec.front_y(0.066, 1.102 * hs) - 0.002, 1.102 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "coat_dk",
            "coat",
        )
        # Lower lapel drop
        body.plate(
            [
                Vector((0.040 * side, torso_sec.front_y(0.040, 0.85 * hs) - 0.002, 0.85 * hs)),
                Vector((0.065 * side, torso_sec.front_y(0.065, 0.87 * hs) - 0.004, 0.87 * hs)),
                Vector((0.072 * side, torso_sec.front_y(0.072, 0.99 * hs) - 0.004, 0.99 * hs)),
                Vector((0.046 * side, torso_sec.front_y(0.046, 0.99 * hs) - 0.002, 0.99 * hs)),
            ],
            Vector((0.0, -0.010, 0.0)),
            "coat",
            "coat_dk",
        )
    # Breast pen pocket + red/gold pen
    fy_p0 = torso_sec.front_y(0.130, 0.935 * hs) - 0.003
    fy_p1 = torso_sec.front_y(0.082, 0.935 * hs) - 0.003
    body.plate(
        [
            Vector((-0.130, fy_p0, 0.935 * hs)),
            Vector((-0.082, fy_p1, 0.935 * hs)),
            Vector((-0.082, torso_sec.front_y(0.082, 0.985 * hs) - 0.003, 0.985 * hs)),
            Vector((-0.130, torso_sec.front_y(0.130, 0.985 * hs) - 0.003, 0.985 * hs)),
        ],
        Vector((0.0, -0.008, 0.0)),
        "coat_dk",
    )
    fy_pen = torso_sec.front_y(0.102, 0.985 * hs) - 0.006
    body.limb([((-0.102, fy_pen, 0.960 * hs), 0.006, 0.006), ((-0.102, fy_pen, 1.008 * hs), 0.006, 0.006)], "pen", segs=6)
    body.mat_kind = "metal"
    body.sphere((-0.102, fy_pen, 1.010 * hs), 0.007, 0.007, 0.007, "gold", segs=6, rings=3)
    body.mat_kind = None

    # Flared open-front lab coat skirt (sculpted shell from waist z=0.77*hs down to z=0.39*hs)
    skirt_outer = []
    skirt_inner = []
    for r, (z_s, rad_s, tag_s) in enumerate(
        [
            (0.77 * hs, 1.02, "spine"),
            (0.64 * hs, 1.12, "hips"),
            (0.51 * hs, 1.24, "hips"),
            (0.39 * hs, 1.34, "hips"),
        ]
    ):
        body.tag = tag_s
        o_row = []
        i_row = []
        for s_i in range(11):
            # Wide front opening (-48 deg around back +90 deg to +228 deg) so knees clear during lunge
            ang = math.radians(-48 + 276 * s_i / 10)
            rx = 0.172 * rad_s
            ry = (0.118 if math.sin(ang) < 0 else 0.130) * rad_s
            x = math.cos(ang) * rx
            y = 0.005 + math.sin(ang) * ry
            o_row.append(Vector((x, y, z_s)))
            i_row.append(Vector((x * 0.92, y * 0.92, z_s)))
        skirt_outer.append(o_row)
        skirt_inner.append(i_row)
    body.shell(skirt_outer, skirt_inner, "coat", "coat_dk", "coat_dk")

    add_standard_limbs(
        body,
        hs,
        "coat",
        "coat_dk",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="coat",
        shoe_accent="shoe_dk",
        shoe_style="loafer",
    )

    core.finalize(body, mat_pal, col, seed=211, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_humanoid_rig_and_clips("ProfCopolla", col, hs)
    return export_npc("prof_copolla", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. Rival (~1.61 m): layered swept spiky hair, upturned collar, pendant, fingerless gloves, cuffed boots
# --------------------------------------------------------------------------------------
def build_rival() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#1b1824",
        "hair_hi": "#2d283c",
        "purple": "#6d28d9",
        "purple_hi": "#8b5cf6",
        "black": "#1c1926",
        "trim": "#c4b5fd",
        "silver": "#e2e8f0",
        "pants": "#22202d",
        "pants_dk": "#15141c",
        "boot": "#3b1d6e",
        "sole": "#111018",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_Rival")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_RivalFace")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Rival_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=202, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Rival_Body")
    body.tag = "head"
    # Full sculpted dark hair cap (0% scalp peeking!) + layered swept spiky anime hair above brows
    add_hair_cap(body, hs, "hair", "hair", z_start_off=-0.11, z_top_off=0.268)

    # Swept multi-layer anime hair locks & sharp spikes
    hair_locks = [
        # Crown & back swept spikes
        ([Vector((0.0, -0.02, 1.54 * hs)), Vector((0.02, -0.03, 1.66 * hs)), Vector((0.03, 0.04, 1.76 * hs))], 0.102, 0.054, "hair_hi"),
        ([Vector((0.08, -0.02, 1.52 * hs)), Vector((0.16, -0.02, 1.63 * hs)), Vector((0.25, 0.04, 1.71 * hs))], 0.086, 0.046, "hair_hi"),
        ([Vector((-0.08, -0.02, 1.52 * hs)), Vector((-0.16, -0.02, 1.63 * hs)), Vector((-0.25, 0.04, 1.71 * hs))], 0.086, 0.046, "hair_hi"),
        ([Vector((0.13, 0.04, 1.46 * hs)), Vector((0.22, 0.10, 1.53 * hs)), Vector((0.30, 0.16, 1.58 * hs))], 0.078, 0.042, "hair"),
        ([Vector((-0.13, 0.04, 1.46 * hs)), Vector((-0.22, 0.10, 1.53 * hs)), Vector((-0.30, 0.16, 1.58 * hs))], 0.078, 0.042, "hair"),
        ([Vector((0.0, 0.09, 1.48 * hs)), Vector((0.0, 0.19, 1.56 * hs)), Vector((0.0, 0.28, 1.62 * hs))], 0.090, 0.048, "hair_hi"),
        ([Vector((0.10, 0.10, 1.38 * hs)), Vector((0.18, 0.18, 1.41 * hs)), Vector((0.24, 0.26, 1.44 * hs))], 0.072, 0.038, "hair"),
        ([Vector((-0.10, 0.10, 1.38 * hs)), Vector((-0.18, 0.18, 1.41 * hs)), Vector((-0.24, 0.26, 1.44 * hs))], 0.072, 0.038, "hair"),
        # Clean short brow-skimming forehead sweeps (strictly above brows z >= 1.445*hs)
        ([Vector((-0.075, -0.115, 1.505 * hs)), Vector((-0.105, -0.155, 1.475 * hs)), Vector((-0.125, -0.175, 1.448 * hs))], 0.038, 0.018, "hair"),
        ([Vector((0.075, -0.115, 1.505 * hs)), Vector((0.105, -0.155, 1.475 * hs)), Vector((0.125, -0.175, 1.448 * hs))], 0.038, 0.018, "hair"),
        ([Vector((0.0, -0.125, 1.515 * hs)), Vector((0.014, -0.165, 1.482 * hs)), Vector((0.024, -0.180, 1.456 * hs))], 0.036, 0.018, "hair_hi"),
        # Temple sideburns in front of ears
        ([Vector((0.156 * 1, -0.022, 1.455 * hs)), Vector((0.165, -0.030, 1.405 * hs)), Vector((0.154, -0.022, 1.345 * hs))], 0.038, 0.018, "hair"),
        ([Vector((0.156 * -1, -0.022, 1.455 * hs)), Vector((-0.165, -0.030, 1.405 * hs)), Vector((-0.154, -0.022, 1.345 * hs))], 0.038, 0.018, "hair"),
    ]
    for path, w, th, pk in hair_locks:
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, 1.42 * hs)), pal=pk, samples=2, root=0.80, tip_pow=1.35)

    # Neck + high flared upturned jacket collar
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075 * hs), 0.056, 0.052), ((0.0, 0.0, 1.20 * hs), 0.047, 0.045)], "skin", segs=10)
    c_out, c_in = [], []
    for rz, rx, ry in ((1.085 * hs, 0.112, 0.098), (1.175 * hs, 0.140, 0.120)):
        ro, ri = [], []
        for s_i in range(11):
            ang = math.radians(-52 + 284 * s_i / 10)
            ro.append(Vector((math.cos(ang) * rx, 0.012 + math.sin(ang) * ry, rz)))
            ri.append(Vector((math.cos(ang) * (rx - 0.020), 0.012 + math.sin(ang) * (ry - 0.018), rz)))
        c_out.append(ro)
        c_in.append(ri)
    body.shell(c_out, c_in, "purple", "purple_hi", "trim")

    torso_sec = add_torso(body, hs, "black", "purple", "black", open_v=True, belt_pal="black", buckle_pal="silver", pelvis_pal="pants")
    # Open jacket lapels + shoulder armor + silver pendant on chain
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.044 * side, torso_sec.front_y(0.044, 0.96 * hs) - 0.002, 0.96 * hs)),
                Vector((0.078 * side, torso_sec.front_y(0.078, 0.99 * hs) - 0.004, 0.99 * hs)),
                Vector((0.102 * side, torso_sec.front_y(0.102, 1.09 * hs) - 0.003, 1.09 * hs)),
                Vector((0.066 * side, torso_sec.front_y(0.066, 1.10 * hs) - 0.002, 1.10 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "black",
            "purple_hi",
        )
        # Sculpted shoulder armor cap
        body.sphere((0.184 * side, 0.004, 1.052 * hs), 0.062, 0.066, 0.038, "black", segs=10, rings=4)
        # Pendant cord
        body.limb(
            [
                ((0.046 * side, torso_sec.front_y(0.046, 1.09 * hs) - 0.004, 1.090 * hs), 0.005, 0.005),
                ((0.0, torso_sec.front_y(0.0, 0.985 * hs) - 0.004, 0.985 * hs), 0.005, 0.005),
            ],
            "silver",
            segs=5,
        )
    # Silver pendant diamond
    body.octa((0.0, torso_sec.front_y(0.0, 0.962 * hs) - 0.006, 0.962 * hs), 0.022, 0.012, 0.028, "silver")

    add_standard_limbs(
        body,
        hs,
        "black",
        "purple",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        hand_key="black",
        finger_key="skin",
        cuff_pal="purple_hi",
        shoe_accent="purple_hi",
        shoe_style="boot",
    )

    core.finalize(body, mat_pal, col, seed=212, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_humanoid_rig_and_clips("Rival", col, hs)
    return export_npc("rival", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. Gym Leader Flora (~1.59 m): multi-petal flower hat, scalloped botanical cape, ruffled tunic, vine boots
# --------------------------------------------------------------------------------------
def build_gym_leader_flora() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#7c3f26",
        "hair_dk": "#5a2b18",
        "hat": "#e6be6a",
        "hat_dk": "#c89e4a",
        "hat_band": "#15803d",
        "flower": "#f43f5e",
        "flower_hi": "#fb7185",
        "flower_ctr": "#facc15",
        "gold": "#f59e0b",
        "emerald": "#15803d",
        "emerald_hi": "#22c55e",
        "cape_in": "#86efac",
        "tunic": "#ecfdf5",
        "pants": "#365314",
        "pants_dk": "#263b0e",
        "boot": "#6b4226",
        "sole": "#3a2212",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_Flora")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_FloraFace")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Flora_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=203, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Flora_Body")
    body.tag = "head"
    # Full hair cap under hat + flowing side locks + back cascade + neat bangs above brows
    add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.13, z_top_off=0.255)
    body.sphere((0.0, 0.075, 1.24 * hs), 0.145, 0.120, 0.110, "hair_dk", segs=10, rings=5)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.012, 1.44 * hs)),
                Vector((0.166 * side, -0.012, 1.31 * hs)),
                Vector((0.148 * side, 0.015, 1.15 * hs)),
            ],
            width=0.056,
            thick=0.026,
            center=Vector((0.0, 0.0, 1.30 * hs)),
            pal="hair",
            samples=3,
            root=0.85,
            tip_pow=1.2,
        )
        body.lock(
            [
                Vector((0.068 * side, -0.112, 1.485 * hs)),
                Vector((0.112 * side, -0.142, 1.462 * hs)),
                Vector((0.138 * side, -0.148, 1.445 * hs)),
            ],
            width=0.038,
            thick=0.018,
            center=Vector((0.0, 0.0, 1.42 * hs)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    # Wavy wide-brimmed botanical hat cleanly above forehead (z >= 1.458*hs)
    brim_top = []
    brim_bot = []
    for r, rad in ((0, 0.184), (1, 0.258), (2, 0.342)):
        row_t = []
        row_b = []
        for c in range(17):
            ang = -math.pi / 2 + 2 * math.pi * c / 16
            wave = (0.010 * math.cos(3 * ang) + 0.008 * math.cos(ang - math.pi)) * (r / 2.0)
            # Keep front (-pi/2) slightly tilted up so Joe's brows/eyes stay 100% open & bright!
            front_lift = 0.016 * max(0.0, -math.sin(ang)) * (r / 2.0)
            z_b = 1.462 * hs + wave + front_lift
            x = rad * math.cos(ang)
            y = 0.010 + rad * math.sin(ang)
            row_t.append(Vector((x, y, z_b + 0.012)))
            row_b.append(Vector((x, y, z_b)))
        brim_top.append(row_t)
        brim_bot.append(row_b)
    body.shell(brim_top, brim_bot, "hat", "hat_dk", "hat_dk")

    crown_rings = [
        core.ellipse_ring(0.0, 0.010, 1.470 * hs, 0.188, 0.188, 16),
        core.ellipse_ring(0.0, 0.010, 1.512 * hs, 0.184, 0.184, 16),
        core.ellipse_ring(0.0, 0.010, 1.575 * hs, 0.160, 0.160, 16),
        core.ellipse_ring(0.0, 0.010, 1.615 * hs, 0.120, 0.120, 16),
    ]
    body.loft(crown_rings, lambda k, _i: "hat_band" if k == 0 else "hat", cap_end="hat_dk")

    # Multi-petal flower (outer ring of 6 + inner staggered ring of 5 + 3 veined leaves)
    fx, fy, fz = 0.215, -0.068, 1.512 * hs
    for k in range(6):
        a = 2 * math.pi * k / 6
        body.octa((fx + math.cos(a) * 0.060, fy - 0.008, fz + math.sin(a) * 0.060), 0.036, 0.018, 0.036, "flower")
    for k in range(5):
        a = 2 * math.pi * (k + 0.5) / 5
        body.octa((fx + math.cos(a) * 0.036, fy - 0.022, fz + math.sin(a) * 0.036), 0.028, 0.016, 0.028, "flower_hi")
    body.sphere((fx, fy - 0.030, fz), 0.028, 0.020, 0.028, "flower_ctr", segs=8, rings=4)
    for lx, ly, lz in ((-0.12, -0.01, 0.03), (-0.09, 0.03, -0.04), (0.04, 0.04, 0.08)):
        body.cone((fx + lx * 0.3, fy, fz + lz * 0.3), (fx + lx, fy + ly, fz + lz), 0.028, "emerald_hi", segs=4)

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075 * hs), 0.052, 0.048), ((0.0, 0.0, 1.20 * hs), 0.044, 0.042)], "skin", segs=10)

    torso_sec = add_torso(body, hs, "tunic", "emerald", "emerald_hi", open_v=True, belt_pal="hat_band", buckle_pal="gold", pelvis_pal="pants")
    # Ruffled botanical tunic hem (16-seg flared scalloped skirt around hips z=0.75 -> 0.56)
    body.tag = "hips"
    ruffle_rings = []
    for rz, r_base, amp in ((0.75 * hs, 1.00, 0.0), (0.66 * hs, 1.14, 0.010), (0.56 * hs, 1.28, 0.018)):
        row = []
        for i in range(16):
            ang = -math.pi / 2 + 2 * math.pi * i / 16
            mod = 1.0 + amp * math.cos(8 * ang) / 0.18
            row.append(Vector((0.168 * r_base * mod * math.cos(ang), 0.124 * r_base * mod * math.sin(ang), rz)))
        ruffle_rings.append(row)
    body.loft(ruffle_rings, lambda k, _i: "tunic" if k == 1 else "emerald_hi", cap_end="emerald")

    # Scalloped botanical cape + shoulder leaf mantle + gold brooch at collarbone
    add_cape(body, hs, z_top=1.08 * hs, z_bot=0.33 * hs, w_top=0.19, w_bot=0.35, pal_outer="emerald", pal_inner="cape_in", scalloped=True)
    body.tag = "chest"
    for side in (1, -1):
        fy_m = torso_sec.front_y(0.140, 1.05 * hs) - 0.004
        body.octa((0.140 * side, fy_m, 1.055 * hs), 0.056, 0.032, 0.034, "emerald_hi")
        body.mat_kind = "metal"
        body.limb(
            [
                ((0.11 * side, torso_sec.front_y(0.11, 1.055 * hs) - 0.006, 1.055 * hs), 0.008, 0.008),
                ((0.015 * side, torso_sec.front_y(0.015, 1.045 * hs) - 0.006, 1.045 * hs), 0.007, 0.007),
            ],
            "gold",
            segs=5,
        )
        body.mat_kind = None
    # Gold brooch with floral ruby center
    fy_br = torso_sec.front_y(0.0, 1.045 * hs) - 0.006
    body.mat_kind = "metal"
    body.octa((0.0, fy_br, 1.045 * hs), 0.028, 0.014, 0.028, "gold")
    body.mat_kind = None
    body.octa((0.0, fy_br - 0.008, 1.045 * hs), 0.014, 0.010, 0.014, "flower")

    add_standard_limbs(
        body,
        hs,
        "emerald",
        "emerald_hi",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        cuff_pal="tunic",
        shoe_accent="emerald_hi",
        shoe_style="vine_boot",
    )

    core.finalize(body, mat_pal, col, seed=213, jitter=0.022, shade_min=0.77, faceted=True)
    arm = build_humanoid_rig_and_clips("GymLeaderFlora", col, hs)
    return export_npc("gym_leader_flora", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. Gym Leader Volt (~1.62 m): lightning-bolt lapels, armored shoulders, utility belt, visor, metal boots
# --------------------------------------------------------------------------------------
def build_gym_leader_volt() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#facc15",
        "hair_dk": "#1f2937",
        "visor_amber": "#fbbf24",
        "visor_blk": "#111827",
        "jacket": "#18181b",
        "jacket_hi": "#3f3f46",
        "amber": "#f59e0b",
        "bolt": "#fde047",
        "steel": "#94a3b8",
        "pants": "#27272a",
        "pants_dk": "#18181b",
        "shoe": "#1f2937",
        "sole": "#111827",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_Volt")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_VoltFace")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Volt_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=204, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Volt_Body")
    body.tag = "head"
    # Undercut dark base + full golden crown + dynamic swept lightning hair spikes (strictly above brows)
    add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.10, z_top_off=0.264)
    for path, w, th in (
        ([Vector((0.0, -0.02, 1.35 * hs + 0.17)), Vector((0.02, -0.02, 1.35 * hs + 0.27)), Vector((0.05, 0.02, 1.35 * hs + 0.37))], 0.094, 0.048),
        ([Vector((0.10, -0.01, 1.35 * hs + 0.15)), Vector((0.18, -0.01, 1.35 * hs + 0.24)), Vector((0.26, 0.02, 1.35 * hs + 0.32))], 0.080, 0.042),
        ([Vector((-0.10, -0.01, 1.35 * hs + 0.15)), Vector((-0.18, -0.01, 1.35 * hs + 0.24)), Vector((-0.26, 0.02, 1.35 * hs + 0.32))], 0.080, 0.042),
        ([Vector((0.0, 0.07, 1.35 * hs + 0.14)), Vector((0.0, 0.15, 1.35 * hs + 0.22)), Vector((0.0, 0.22, 1.35 * hs + 0.28))], 0.086, 0.044),
        ([Vector((0.085, -0.115, 1.35 * hs + 0.14)), Vector((0.120, -0.145, 1.35 * hs + 0.115)), Vector((0.145, -0.155, 1.35 * hs + 0.095))], 0.036, 0.018),
        ([Vector((-0.085, -0.115, 1.35 * hs + 0.14)), Vector((-0.120, -0.145, 1.35 * hs + 0.115)), Vector((-0.145, -0.155, 1.35 * hs + 0.095))], 0.036, 0.018),
    ):
        body.lock(path, width=w, thick=th, center=Vector((0.0, 0.0, 1.35 * hs + 0.09)), pal="hair", samples=2, root=0.80, tip_pow=1.35)

    # Clean forehead visor band (z = hc_z + 0.095 .. hc_z + 0.130, completely ABOVE Joe's brows!)
    v_out, v_in = [], []
    for z_v, rad_s in ((1.35 * hs + 0.094, 1.0), (1.35 * hs + 0.128, 1.0)):
        ro, ri = [], []
        for c in range(9):
            ang = math.radians(-165 + 150 * c / 8)
            rx = 0.184 * rad_s
            ry = 0.188 * rad_s
            ro.append(Vector((math.cos(ang) * rx, 0.006 + math.sin(ang) * ry, z_v)))
            ri.append(Vector((math.cos(ang) * (rx - 0.024), 0.006 + math.sin(ang) * (ry - 0.024), z_v)))
        v_out.append(ro)
        v_in.append(ri)
    body.shell(v_out, v_in, "visor_amber", "visor_blk", "visor_blk")
    # Dark tech upper visor rim & side ear comms pods
    body.loft(
        [
            [Vector((p.x * 1.02, p.y * 1.02, 1.35 * hs + 0.126)) for p in v_out[0]],
            [Vector((p.x * 1.02, p.y * 1.02, 1.35 * hs + 0.138)) for p in v_out[0]],
        ],
        "visor_blk",
    )
    for side in (1, -1):
        body.cone((0.175 * side, -0.01, 1.36 * hs), (0.212 * side, -0.01, 1.36 * hs), 0.038, "visor_blk", segs=6, r_tip=0.026)
        body.octa((0.214 * side, -0.01, 1.36 * hs), 0.010, 0.020, 0.020, "visor_amber")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075 * hs), 0.056, 0.052), ((0.0, 0.0, 1.20 * hs), 0.047, 0.045)], "skin", segs=10)

    torso_sec = add_torso(
        body,
        hs,
        "amber",
        "jacket",
        "jacket",
        open_v=True,
        collar_pal="amber",
        collar_in_pal="visor_blk",
        belt_pal="visor_blk",
        buckle_pal="bolt",
        pelvis_pal="pants",
    )

    # Sculpted lightning-bolt lapels + armored shoulder pads + utility belt pouches
    body.tag = "chest"
    for side in (1, -1):
        # Zigzag lightning lapel
        body.plate(
            [
                Vector((0.042 * side, torso_sec.front_y(0.042, 0.86 * hs) - 0.002, 0.86 * hs)),
                Vector((0.072 * side, torso_sec.front_y(0.072, 0.93 * hs) - 0.004, 0.93 * hs)),
                Vector((0.054 * side, torso_sec.front_y(0.054, 0.96 * hs) - 0.004, 0.96 * hs)),
                Vector((0.106 * side, torso_sec.front_y(0.106, 1.04 * hs) - 0.003, 1.04 * hs)),
                Vector((0.088 * side, torso_sec.front_y(0.088, 1.09 * hs) - 0.002, 1.09 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 1.085 * hs) - 0.002, 1.085 * hs)),
            ],
            Vector((0.0, -0.014, 0.0)),
            "bolt",
            "amber",
        )
        # Armored layered shoulder pauldrons
        body.loft(
            [
                core.ellipse_ring(0.180 * side, 0.004, 1.036 * hs, 0.072, 0.078, 10),
                core.ellipse_ring(0.192 * side, 0.004, 1.074 * hs, 0.066, 0.072, 10),
                core.ellipse_ring(0.196 * side, 0.004, 1.096 * hs, 0.038, 0.044, 10),
            ],
            lambda k, _i: "amber" if k == 0 else "jacket_hi",
            cap_end="amber",
        )
    # Chest lightning diamond emblem
    body.octa((0.0, torso_sec.front_y(0.0, 0.96 * hs) - 0.004, 0.96 * hs), 0.042, 0.016, 0.058, "bolt")

    # Utility belt side battery pouches
    body.tag = "spine"
    for side in (1, -1):
        body.limb(
            [
                ((0.155 * side, -0.025, 0.740 * hs), 0.024, 0.032),
                ((0.158 * side, -0.025, 0.795 * hs), 0.024, 0.032),
            ],
            "jacket_hi",
            segs=6,
            cap_start="visor_blk",
            cap_end="amber",
        )

    add_standard_limbs(
        body,
        hs,
        "jacket",
        "amber",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="bolt",
        shoe_accent="bolt",
        shoe_style="metal_boot",
    )

    core.finalize(body, mat_pal, col, seed=214, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_humanoid_rig_and_clips("GymLeaderVolt", col, hs)
    return export_npc("gym_leader_volt", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. Gym Leader Draco (~1.66 m): layered 5-point ruby crown, collared dragon cloak, pauldrons, royal boots
# --------------------------------------------------------------------------------------
def build_gym_leader_draco() -> np.ndarray:
    hs = 1.05
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#2d1a24",
        "hair_dk": "#1c0f16",
        "crimson": "#991b1b",
        "crimson_hi": "#dc2626",
        "cloak_in": "#5c1010",
        "gold": "#fbbf24",
        "gold_dk": "#d97706",
        "tunic": "#1f1b24",
        "pants": "#27232e",
        "pants_dk": "#18151d",
        "boot": "#451a1a",
        "sole": "#111015",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_Draco")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_DracoFace")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Draco_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=205, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Draco_Body")
    body.tag = "head"
    # Lush hair cap + sculpted dragon mane down back + dramatic bangs cleanly above brows (z >= hc_z + 0.095)
    add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.12, z_top_off=0.266)
    body.lock(
        [
            Vector((0.0, 0.115, 1.38 * hs)),
            Vector((0.0, 0.195, 1.27 * hs)),
            Vector((0.0, 0.245, 1.15 * hs)),
        ],
        width=0.220,
        thick=0.085,
        center=Vector((0.0, 0.02, 1.30 * hs)),
        pal="hair_dk",
        samples=3,
        root=0.90,
        tip_pow=1.2,
    )
    for ox, tx, tz in ((-0.085, -0.13, 1.35 * hs + 0.095), (0.0, 0.0, 1.35 * hs + 0.105), (0.085, 0.13, 1.35 * hs + 0.095)):
        body.lock(
            [
                Vector((ox, -0.115, 1.35 * hs + 0.145)),
                Vector((ox * 1.15, -0.155, 1.35 * hs + 0.120)),
                Vector((tx, -0.168, tz)),
            ],
            width=0.036,
            thick=0.018,
            center=Vector((0.0, 0.0, 1.35 * hs + 0.07)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    # Layered 5-point Ruby Crown (anchored relative to hc_z = 1.35*hs so it frames the hair dome cleanly)
    cz0 = 1.35 * hs + 0.145
    crown_rings = [
        core.ellipse_ring(0.0, 0.006, cz0, 0.180, 0.172, 16),
        core.ellipse_ring(0.0, 0.006, cz0 + 0.030, 0.186, 0.178, 16),
        core.ellipse_ring(0.0, 0.006, cz0 + 0.060, 0.192, 0.184, 16),
    ]
    body.loft(crown_rings, lambda k, _i: "gold_dk" if k == 0 else "gold", cap_start="gold_dk")
    # 5 faceted crown peaks (center front, front-left, front-right, back-left, back-right)
    for k in range(5):
        a = -math.pi / 2 + 2 * math.pi * k / 5
        bx, by = 0.184 * math.cos(a), 0.006 + 0.176 * math.sin(a)
        h_pt = cz0 + (0.195 if k == 0 else (0.150 if k in (1, 4) else 0.125))
        rad = 0.042 if k == 0 else 0.034
        body.cone((bx, by, cz0 + 0.050), (bx * 1.12, by * 1.12, h_pt), rad, "gold", segs=4)
    # Beveled center ruby + bezel + two side rubies
    body.octa((0.0, -0.178, cz0 + 0.038), 0.034, 0.018, 0.038, "gold_dk")
    body.octa((0.0, -0.188, cz0 + 0.038), 0.024, 0.016, 0.028, "crimson_hi")
    for side in (1, -1):
        body.octa((0.110 * side, -0.145, cz0 + 0.032), 0.016, 0.014, 0.018, "crimson_hi")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075 * hs), 0.058, 0.054), ((0.0, 0.0, 1.20 * hs), 0.049, 0.046)], "skin", segs=10)

    torso_sec = add_torso(body, hs, "gold_dk", "tunic", "tunic", open_v=True, belt_pal="crimson", buckle_pal="gold", pelvis_pal="pants")

    # Grand collared dragon champion cloak + sweeping scalloped cape
    add_cape(
        body,
        hs,
        z_top=1.10 * hs,
        z_bot=0.25 * hs,
        w_top=0.22,
        w_bot=0.40,
        pal_outer="crimson",
        pal_inner="cloak_in",
        arch_back=0.13,
        scalloped=True,
    )
    body.tag = "chest"
    # High dramatic upturned dragon cloak collar
    c_out, c_in = [], []
    for rz, rx, ry in ((1.095 * hs, 0.118, 0.104), (1.205 * hs, 0.162, 0.140)):
        ro, ri = [], []
        for s_i in range(11):
            ang = math.radians(-50 + 280 * s_i / 10)
            ro.append(Vector((math.cos(ang) * rx, 0.014 + math.sin(ang) * ry, rz)))
            ri.append(Vector((math.cos(ang) * (rx - 0.022), 0.014 + math.sin(ang) * (ry - 0.020), rz)))
        c_out.append(ro)
        c_in.append(ri)
    body.shell(c_out, c_in, "crimson", "cloak_in", "gold")

    # Layered dragon-scale shoulder pauldrons
    for side in (1, -1):
        body.loft(
            [
                core.ellipse_ring(0.182 * side, 0.004, 1.034 * hs, 0.074, 0.082, 10),
                core.ellipse_ring(0.205 * side, 0.004, 1.078 * hs, 0.068, 0.076, 10),
                core.ellipse_ring(0.226 * side, 0.004, 1.112 * hs, 0.042, 0.048, 10),
            ],
            lambda k, _i: "crimson_hi" if k == 0 else "gold",
            cap_end="gold_dk",
        )
        body.mat_kind = "metal"
        body.octa((0.120 * side, torso_sec.front_y(0.120, 1.045 * hs) - 0.006, 1.045 * hs), 0.028, 0.018, 0.028, "gold")
        body.mat_kind = None

    # Sculpted winged dragon chest emblem
    body.octa((0.0, torso_sec.front_y(0.0, 0.985 * hs) - 0.006, 0.985 * hs), 0.036, 0.018, 0.048, "crimson_hi")
    body.mat_kind = "metal"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.022 * side, torso_sec.front_y(0.022, 0.98 * hs) - 0.004, 0.98 * hs)),
                Vector((0.095 * side, torso_sec.front_y(0.095, 1.02 * hs) - 0.004, 1.02 * hs)),
                Vector((0.085 * side, torso_sec.front_y(0.085, 1.045 * hs) - 0.004, 1.045 * hs)),
                Vector((0.018 * side, torso_sec.front_y(0.018, 1.015 * hs) - 0.004, 1.015 * hs)),
            ],
            Vector((0.0, -0.008, 0.0)),
            "gold",
        )
    body.mat_kind = None

    add_standard_limbs(
        body,
        hs,
        "crimson_hi",
        "tunic",
        "skin",
        "pants",
        "pants_dk",
        "boot",
        "sole",
        cuff_pal="gold",
        shoe_accent="gold",
        shoe_style="royal_boot",
    )

    core.finalize(body, mat_pal, col, seed=215, jitter=0.022, shade_min=0.76, faceted=True)
    arm = build_humanoid_rig_and_clips("GymLeaderDraco", col, hs)
    return export_npc("gym_leader_draco", arm, target_z=0.84, face_target=head_c)


# --------------------------------------------------------------------------------------
# 6. Trainer Scout (~1.59 m): curved-brim explorer hat, multi-pocket vest, neckerchief, trail boots
# --------------------------------------------------------------------------------------
def build_trainer_scout() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#4a3222",
        "hair_dk": "#322014",
        "hat": "#c8ad7a",
        "hat_dk": "#a88d5c",
        "hat_band": "#6b4c2e",
        "vest": "#b89b64",
        "vest_dk": "#8c7244",
        "shirt": "#eef2e6",
        "bandana": "#d9534f",
        "bandana_dk": "#a8322e",
        "buckle": "#eab308",
        "shorts": "#735f3e",
        "socks": "#e5e7eb",
        "boot": "#5c3d24",
        "sole": "#2b1c10",
        "pack": "#6b4c2e",
        "pack_dk": "#4a321d",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_Scout")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_ScoutFace")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Scout_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=206, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Scout_Body")
    body.tag = "head"
    add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.255)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, 1.450 * hs)),
                Vector((0.163 * side, -0.026, 1.410 * hs)),
                Vector((0.156 * side, -0.020, 1.365 * hs)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    # Curved-brim explorer hat with leather band & brass buckle (cleanly above brows z >= 1.458*hs)
    brim_top, brim_bot = [], []
    for r, rad in ((0, 0.182), (1, 0.248), (2, 0.318)):
        rt, rb = [], []
        for c in range(17):
            ang = -math.pi / 2 + 2 * math.pi * c / 16
            # Sides curl slightly up, front/back dip gently while front stays cleanly above brows
            side_curl = 0.022 * (math.cos(ang) ** 2) * (r / 2.0)
            front_lift = 0.010 * max(0.0, -math.sin(ang)) * (r / 2.0)
            zb = 1.462 * hs + side_curl + front_lift
            x = rad * math.cos(ang)
            y = 0.010 + rad * 1.04 * math.sin(ang)
            rt.append(Vector((x, y, zb + 0.011)))
            rb.append(Vector((x, y, zb)))
        brim_top.append(rt)
        brim_bot.append(rb)
    body.shell(brim_top, brim_bot, "hat", "hat_dk", "hat_dk")

    # Pinched explorer crown + band
    crown_rings = [
        core.ellipse_ring(0.0, 0.010, 1.468 * hs, 0.186, 0.186, 16),
        core.ellipse_ring(0.0, 0.010, 1.508 * hs, 0.182, 0.182, 16),
        core.ellipse_ring(0.0, 0.010, 1.572 * hs, 0.148, 0.162, 16),
        core.ellipse_ring(0.0, 0.010, 1.608 * hs, 0.108, 0.132, 16),
    ]
    body.loft(crown_rings, lambda k, _i: "hat_band" if k == 0 else "hat", cap_end="hat_dk")
    body.box((0.150, -0.105, 1.490 * hs), 0.022, 0.022, 0.032, "buckle")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075 * hs), 0.055, 0.051), ((0.0, 0.0, 1.20 * hs), 0.046, 0.043)], "skin", segs=10)

    torso_sec = add_torso(body, hs, "shirt", "vest", "vest_dk", open_v=True, belt_pal="hat_band", buckle_pal="buckle", pelvis_pal="shorts")

    # Multi-pocket vest (kept cleanly inside |x| <= 0.112 so shoulder backpack straps clear pockets)
    body.tag = "chest"
    for side in (1, -1):
        # Upper chest pocket + flap
        body.plate(
            [
                Vector((0.054 * side, torso_sec.front_y(0.054, 0.94 * hs) - 0.002, 0.94 * hs)),
                Vector((0.102 * side, torso_sec.front_y(0.102, 0.94 * hs) - 0.002, 0.94 * hs)),
                Vector((0.102 * side, torso_sec.front_y(0.102, 1.00 * hs) - 0.002, 1.00 * hs)),
                Vector((0.054 * side, torso_sec.front_y(0.054, 1.00 * hs) - 0.002, 1.00 * hs)),
            ],
            Vector((0.0, -0.012, 0.0)),
            "vest_dk",
        )
        body.mat_kind = "metal"
        body.box((0.078 * side, torso_sec.front_y(0.078, 0.985 * hs) - 0.013, 0.985 * hs), 0.012, 0.010, 0.012, "buckle")
        body.mat_kind = None
        # Lower cargo pocket
        body.plate(
            [
                Vector((0.058 * side, torso_sec.front_y(0.058, 0.78 * hs) - 0.002, 0.78 * hs)),
                Vector((0.114 * side, torso_sec.front_y(0.114, 0.78 * hs) - 0.002, 0.78 * hs)),
                Vector((0.114 * side, torso_sec.front_y(0.114, 0.86 * hs) - 0.002, 0.86 * hs)),
                Vector((0.058 * side, torso_sec.front_y(0.058, 0.86 * hs) - 0.002, 0.86 * hs)),
            ],
            Vector((0.0, -0.014, 0.0)),
            "vest_dk",
        )

    # Neckerchief bandana (rolled ring around collar + front knot + hanging tails)
    bandana_rings = [
        core.ellipse_ring(0.0, 0.004, 1.090 * hs, 0.078, 0.074, 12),
        core.ellipse_ring(0.0, 0.004, 1.128 * hs, 0.068, 0.066, 12),
    ]
    body.loft(bandana_rings, "bandana", cap_start="bandana_dk", cap_end="bandana")
    body.octa((0.0, torso_sec.front_y(0.0, 1.095 * hs) - 0.006, 1.095 * hs), 0.022, 0.018, 0.020, "bandana_dk")
    for side in (1, -1):
        body.cone(
            (0.006 * side, torso_sec.front_y(0.006, 1.085 * hs) - 0.006, 1.085 * hs),
            (0.032 * side, torso_sec.front_y(0.032, 0.995 * hs) - 0.010, 0.995 * hs),
            0.016,
            "bandana",
            segs=4,
        )

    # Snug explorer pack + rolled sleeping mat + over-shoulder straps
    body.tag = "pack"
    pack_sec = core.Sec(
        [
            (0.76 * hs, 0.172, 0.105, 0.062, 0.064),
            (0.86 * hs, 0.180, 0.118, 0.072, 0.074),
            (0.99 * hs, 0.174, 0.110, 0.066, 0.068),
            (1.04 * hs, 0.168, 0.075, 0.048, 0.050),
        ],
        pf=0.82,
        pb=0.82,
    )
    body.loft([pack_sec.ring(z, 10) for z in pack_sec.z], "pack", cap_start="pack_dk", cap_end="pack_dk")
    body.limb(
        [((-0.145, 0.174, 1.065 * hs), 0.048, 0.048), ((0.145, 0.174, 1.065 * hs), 0.048, 0.048)],
        "hat_band",
        segs=10,
        cap_start="pack_dk",
        cap_end="pack_dk",
    )
    for side in (1, -1):
        _add_over_shoulder_strap(body, side, torso_sec, hs, pal_strap="pack_dk", pal_buckle="buckle", apron_mode=False)

    add_standard_limbs(
        body,
        hs,
        "shirt",
        "skin",
        "skin",
        "shorts",
        "skin",
        "boot",
        "sole",
        cuff_pal="shirt",
        shoe_accent="hat_band",
        shoe_style="trail_boot",
        shorts=True,
    )

    core.finalize(body, mat_pal, col, seed=216, jitter=0.022, shade_min=0.77, faceted=True)
    arm = build_humanoid_rig_and_clips("TrainerScout", col, hs)
    return export_npc("trainer_scout", arm, target_z=0.81, face_target=head_c)


# --------------------------------------------------------------------------------------
# 7. Mart Clerk (~1.58 m): badged store cap, collared shirt/tie, strapped Mart apron, polished shoes
# --------------------------------------------------------------------------------------
def build_mart_clerk() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#3b2a22",
        "hair_dk": "#261b15",
        "cap_blue": "#1d4ed8",
        "cap_dk": "#1e3a8a",
        "cap_white": "#f8fafc",
        "shirt": "#f8fafc",
        "tie": "#1e3a8a",
        "apron": "#2563eb",
        "apron_dk": "#1e40af",
        "apron_hi": "#60a5fa",
        "gold": "#fbbf24",
        "pants": "#1e293b",
        "pants_dk": "#0f172a",
        "shoe": "#1e293b",
        "sole": "#0f172a",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_pbr_materials("Mat_MartClerk")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_MartFace")

    head_c = (0.0, 0.0, 1.35 * hs)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Mart_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=207, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Mart_Body")
    body.tag = "head"
    add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.105, z_top_off=0.255)
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.020, 1.448 * hs)),
                Vector((0.163 * side, -0.026, 1.408 * hs)),
                Vector((0.156 * side, -0.020, 1.365 * hs)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40 * hs)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    # Badged 16-seg Mart cap with curved visor (cleanly above brows z >= 1.452*hs)
    cap_sec = core.Sec(
        [
            (1.452 * hs, 0.012, 0.184, 0.160, 0.194),
            (1.505 * hs, 0.012, 0.190, 0.166, 0.200),
            (1.568 * hs, 0.012, 0.180, 0.158, 0.190),
            (1.620 * hs, 0.012, 0.146, 0.130, 0.154),
            (1.660 * hs, 0.012, 0.082, 0.074, 0.088),
        ],
        pf=0.90,
        pb=0.96,
    )
    cap_rings = [cap_sec.ring(z, 16) for z in cap_sec.z]
    body.loft(
        cap_rings,
        lambda k, i: "cap_white" if (k in (0, 1) and i in (0, 1, 14, 15)) else ("cap_dk" if k == 0 else "cap_blue"),
        cap_start="hair",
        cap_end="cap_blue",
    )
    body.sphere((0.0, 0.012, 1.664 * hs), 0.018, 0.018, 0.009, "cap_white", segs=8, rings=4)
    # Front Mart badge emblem on white panel
    body.octa((0.0, -0.158, 1.505 * hs), 0.028, 0.012, 0.026, "cap_blue")
    body.octa((0.0, -0.164, 1.505 * hs), 0.014, 0.008, 0.014, "gold")

    # Curved visor
    v_top, v_bot = [], []
    for r in range(3):
        t = r / 2.0
        rt, rb = [], []
        for c in range(9):
            u = -1.0 + 2.0 * c / 8
            ang = u * math.radians(65)
            reach = 0.150 + 0.138 * t * (1.0 - 0.16 * u * u)
            x = math.sin(ang) * reach * (1.0 - 0.12 * t)
            y = 0.012 - math.cos(ang) * reach
            arch_z = 1.466 * hs - 0.014 * (u * u) + 0.008 * t
            thick = 0.013 - 0.004 * t
            rt.append(Vector((x, y, arch_z + thick)))
            rb.append(Vector((x, y, arch_z)))
        v_top.append(rt)
        v_bot.append(rb)
    body.shell(v_top, v_bot, "cap_blue", "cap_dk", "cap_dk")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075 * hs), 0.055, 0.051), ((0.0, 0.0, 1.20 * hs), 0.046, 0.043)], "skin", segs=10)

    torso_sec = add_torso(body, hs, "shirt", "shirt", "shirt", open_v=False, collar_pal="shirt", collar_in_pal="cap_white", pelvis_pal="pants")
    # Dress collar points + neat navy tie
    body.tag = "chest"
    for side in (1, -1):
        body.plate(
            [
                Vector((0.010 * side, torso_sec.front_y(0.010, 1.115 * hs), 1.115 * hs)),
                Vector((0.052 * side, torso_sec.front_y(0.052, 1.095 * hs) - 0.002, 1.095 * hs)),
                Vector((0.042 * side, torso_sec.front_y(0.042, 1.060 * hs) - 0.004, 1.060 * hs)),
                Vector((0.006 * side, torso_sec.front_y(0.006, 1.095 * hs) - 0.002, 1.095 * hs)),
            ],
            Vector((0.0, -0.006, 0.0)),
            "cap_white",
        )
    body.octa((0.0, torso_sec.front_y(0.0, 1.090 * hs) - 0.006, 1.090 * hs), 0.016, 0.010, 0.016, "tie")
    fy_mt0 = torso_sec.front_y(0.0, 1.080 * hs) - 0.008
    fy_mt1 = torso_sec.front_y(0.0, 0.990 * hs) - 0.004
    body.plate(
        [
            Vector((-0.012, fy_mt0, 1.080 * hs)),
            Vector((0.012, fy_mt0, 1.080 * hs)),
            Vector((0.018, fy_mt1, 0.990 * hs)),
            Vector((0.0, fy_mt1 + 0.002, 0.965 * hs)),
            Vector((-0.018, fy_mt1, 0.990 * hs)),
        ],
        Vector((0.0, 0.006, 0.0)),
        "tie",
    )

    # Contoured strapped Mart apron (bib + shoulder straps + waist band + flared apron skirt + pocket)
    # Apron bib hugging chest
    bib_outer, bib_inner = [], []
    for rz, w_bib in ((0.78 * hs, 0.125), (0.90 * hs, 0.115), (1.01 * hs, 0.098)):
        body.tag = "spine" if rz < 0.95 * hs else "chest"
        ro, ri = [], []
        for s_i in range(5):
            u = -1.0 + 2.0 * s_i / 4
            x = w_bib * u
            yf = torso_sec.front_y(x, rz, grow=0.010)
            ro.append(Vector((x, yf - 0.010, rz)))
            ri.append(Vector((x, yf + 0.002, rz)))
        bib_outer.append(ro)
        bib_inner.append(ri)
    body.shell(bib_outer, bib_inner, "apron", "apron_dk", "apron_hi")

    # Twist-free apron shoulder straps wrapping cleanly over shoulders
    body.tag = "chest"
    for side in (1, -1):
        _add_over_shoulder_strap(body, side, torso_sec, hs, pal_strap="apron_dk", pal_buckle=None, apron_mode=True)
        body.mat_kind = "metal"
        body.octa((0.082 * side, torso_sec.front_y(0.082, 1.005 * hs) - 0.018, 1.005 * hs), 0.012, 0.008, 0.012, "gold")
        body.mat_kind = None

    # Waist apron tie band
    body.tag = "spine"
    body.loft(
        [torso_sec.ring(0.755 * hs, 16, grow=0.012), torso_sec.ring(0.790 * hs, 16, grow=0.012)],
        "apron_dk",
        cap_start="apron_dk",
        cap_end="apron_dk",
    )

    # Flared apron skirt wrap (front & sides from z=0.77*hs down to z=0.56*hs)
    sk_out, sk_in = [], []
    for rz, rad_s, tag_s in ((0.77 * hs, 1.04, "spine"), (0.67 * hs, 1.12, "hips"), (0.56 * hs, 1.20, "hips")):
        body.tag = tag_s
        ro, ri = [], []
        for s_i in range(9):
            ang = math.radians(-170 + 160 * s_i / 8)
            x = 0.172 * rad_s * math.cos(ang)
            y = 0.124 * rad_s * math.sin(ang)
            ro.append(Vector((x, y - 0.012, rz)))
            ri.append(Vector((x * 0.94, y, rz)))
        sk_out.append(ro)
        sk_in.append(ri)
    body.shell(sk_out, sk_in, "apron", "apron_dk", "apron_hi")

    # Front apron utility pocket
    body.tag = "hips"
    body.plate(
        [
            Vector((-0.075, -0.142, 0.63 * hs)),
            Vector((0.075, -0.142, 0.63 * hs)),
            Vector((0.075, -0.138, 0.73 * hs)),
            Vector((-0.075, -0.138, 0.73 * hs)),
        ],
        Vector((0.0, -0.012, 0.0)),
        "apron_hi",
        "apron_dk",
    )

    add_standard_limbs(
        body,
        hs,
        "shirt",
        "shirt",
        "skin",
        "pants",
        "pants_dk",
        "shoe",
        "sole",
        cuff_pal="cap_white",
        shoe_accent="apron_dk",
        shoe_style="dress_shoe",
    )

    core.finalize(body, mat_pal, col, seed=217, jitter=0.020, shade_min=0.77, faceted=True)
    arm = build_humanoid_rig_and_clips("MartClerk", col, hs)
    return export_npc("mart_clerk", arm, target_z=0.80, face_target=head_c)


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(NPCS_OUT_DIR, exist_ok=True)
    rows = [
        build_prof_copolla(),
        build_rival(),
        build_gym_leader_flora(),
        build_gym_leader_volt(),
        build_gym_leader_draco(),
        build_trainer_scout(),
        build_mart_clerk(),
    ]
    sheet = np.vstack(rows)
    core._save_png(sheet, os.path.join(core.PREVIEW_DIR, "npcs_sheet.png"))
    print("All 7 NPCs built and previewed successfully.")


if __name__ == "__main__":
    main()
