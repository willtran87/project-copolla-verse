"""Shared modular Gen 1 Copollamon archetype builder for Blender 5.1.

Every creature built through `build_gen1_creature(spec)` gets:
- Joe's exact 512x512 face texture via `joe_face.py` (unobstructed, facing -Y)
- Sculpted `core.Sec` / Catmull-Rom lofted low-poly geometry with smooth neck collars,
  articulated 2-segment limbs, integrated belly/chest plates, and zero floating parts
- Grounded Z=0 placement (or clean hovering silhouettes for aerial/psychic/ghostly floaters)
- Full 8-bone armature & 4 baked NLA clips: Idle, Walk, Attack, Hit
- Direct GLB export to `public/models/creatures/<id>.glb`
"""

from __future__ import annotations

import math
import os
import sys

import bpy
from mathutils import Quaternion, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402
from blender.build_creatures import add_head_cowl, make_w_dict  # noqa: E402

TAGS = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r"]


def _pal_get(pal: dict[str, str], *keys: str) -> str:
    for k in keys:
        if k in pal:
            return k
    for k in pal:
        if k != "skin" and not k.startswith("_"):
            return k
    return "skin"


def _hex_lum(hex_str: str) -> float:
    h = hex_str.lstrip("#")
    if len(h) != 6:
        return 0.5
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _pal_dark_contrast(pal: dict[str, str], *keys: str, max_lum: float = 0.42) -> str:
    """Pick the first key whose hex is genuinely dark, else fall back to `_ink`."""
    for k in keys:
        if k in pal and _hex_lum(pal[k]) <= max_lum:
            return k
    return "_ink" if "_ink" in pal else _pal_get(pal, *keys)


def _pal_light_contrast(pal: dict[str, str], *keys: str, min_lum: float = 0.55) -> str:
    """Pick the first key whose hex is genuinely light, else fall back to `_white`."""
    for k in keys:
        if k in pal and _hex_lum(pal[k]) >= min_lum:
            return k
    return "_white" if "_white" in pal else _pal_get(pal, *keys)


def _ensure_pal_fallbacks(pal: dict[str, str]) -> None:
    """Register internal contrast-safe fallback swatches without overriding any spec palette keys."""
    pal.setdefault("_ink", "#1b1e28")
    pal.setdefault("_white", "#f6f5ef")
    pal.setdefault("_blue", "#3b82f6")
    pal.setdefault("_red", "#e23636")
    pal.setdefault("_gold", "#eab308")
    pal.setdefault("_green", "#3fa34d")
    pal.setdefault("_pink", "#f28ca8")


def _plate(body: core.Part, pts: list, offset: tuple[float, float, float] | Vector, pal_front: str, pal_back: str):
    body.plate([Vector(p) for p in pts], Vector(offset), pal_front, pal_back)


def _belly_idx(n: int) -> tuple[int, ...]:
    """Symmetric front-facing column indices around -Y (theta = -pi/2) for Sec.ring."""
    return (n - 2, n - 1, 0, 1)


def _neck_target(head_c: tuple[float, float, float], head_s: tuple[float, float, float]) -> tuple[float, float, float]:
    """Point cleanly inside Joe's lower jaw/cowl base so the neck collar bridges with zero gap."""
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    return (hx, hy + 0.015 * sy, hz - 0.155 * sz)


def _add_sculpted_head_cowl(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
    cowl_main: str,
    cowl_accent: str,
    cowl_extra: float = 0.022,
):
    """Wrap Joe's head in the species cowl plus sculpted lower-jaw/temple rim framing (100% unobstructed face)."""
    add_head_cowl(body, head_c, head_s, cowl_main, cowl_accent, cowl_extra=cowl_extra, tag="head")

    body.tag = "head"
    hc = Vector(head_c)
    sx, sy, sz = head_s

    def xform(p: Vector) -> Vector:
        d = p - joe_face.CANON_CENTER
        return hc + Vector((d.x * sx, d.y * sy, d.z * sz))

    # Lower cheek-jaw cowl bevel wrapping behind/below the jawline without touching the front chin/stubble
    n_jaw = 13
    a0, a1 = math.radians(-16), math.radians(196)
    jaw_levels = (
        (1.248, cowl_extra * 0.45),
        (1.275, cowl_extra * 0.95),
        (1.312, cowl_extra * 0.72),
    )
    jaw_rings = [
        [xform(joe_face.SKULL.pt(a0 + (a1 - a0) * i / (n_jaw - 1), z, grow=ex)) for i in range(n_jaw)]
        for z, ex in jaw_levels
    ]
    jaw_vr = body.loft(jaw_rings, cowl_accent, closed=False)
    # Tuck front-side edges cleanly into skull behind cheeks
    for k in range(len(jaw_vr) - 1):
        in_l0 = body.vert(xform(joe_face.SKULL.pt(a0, jaw_levels[k][0], grow=-0.002)))
        in_l1 = body.vert(xform(joe_face.SKULL.pt(a0, jaw_levels[k + 1][0], grow=-0.002)))
        in_r0 = body.vert(xform(joe_face.SKULL.pt(a1, jaw_levels[k][0], grow=-0.002)))
        in_r1 = body.vert(xform(joe_face.SKULL.pt(a1, jaw_levels[k + 1][0], grow=-0.002)))
        body.face((jaw_vr[k][0], in_l0, in_l1, jaw_vr[k + 1][0]), cowl_accent)
        body.face((jaw_vr[k][-1], jaw_vr[k + 1][-1], in_r1, in_r0), cowl_accent)

    # Subtle side-temple cowl framing tabs beside the hairline (strictly behind y = -0.01)
    for side in (1, -1):
        ang_base = math.radians(8) if side > 0 else math.radians(172)
        ang_back = math.radians(28) if side > 0 else math.radians(152)
        p_lo = xform(joe_face.SKULL.pt(ang_base, 1.505, grow=cowl_extra * 0.85))
        p_hi = xform(joe_face.SKULL.pt(ang_base, 1.608, grow=cowl_extra * 1.15))
        p_bk = xform(joe_face.SKULL.pt(ang_back, 1.560, grow=cowl_extra * 0.90))
        _plate(body, [p_lo, p_hi, p_bk], (0.008 * side, 0.012, 0.0), cowl_accent, cowl_main)


def _add_neck_collar(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
    body_r: float,
    pal_main: str,
    pal_accent: str,
    pal_hi: str,
    feats: set[str],
):
    """Sculpted beveled neck-collar ring sealing the head cowl to the upper torso with zero seam gap."""
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    cy = hy + 0.014 * sy
    rx_base = max(min(body_r * 0.56, 0.110 * sx), 0.072 * sx)
    ry_base = max(min(body_r * 0.50, 0.092 * sy), 0.062 * sy)
    segs = 12
    b_idx = _belly_idx(segs)

    z_bot = hz - 0.198 * sz
    z_lip = hz - 0.174 * sz
    z_top = hz - 0.145 * sz

    body.tag = "body"
    rings = [
        core.ellipse_ring(hx, cy, z_bot, rx_base * 1.04, ry_base * 1.04, segs),
        core.ellipse_ring(hx, cy - 0.003 * sy, z_lip, rx_base * 1.14, ry_base * 1.12, segs),
        core.ellipse_ring(hx, cy + 0.004 * sy, z_top, rx_base * 0.88, ry_base * 0.86, segs),
    ]

    def collar_pal(k: int, i: int) -> str:
        if "belly_plates" in feats and i in b_idx and k == 0:
            return pal_hi
        return pal_accent if k == 1 else pal_main

    body.loft(rings, collar_pal, closed=True, cap_start=pal_main, cap_end=pal_main)


def _add_neck_bridge(
    body: core.Part,
    base_center: tuple[float, float, float],
    base_rx: float,
    base_ry: float,
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
    pal_main: str,
    pal_front: str | None = None,
    pal_accent: str | None = None,
    segs: int = 12,
):
    """Loft a smooth 4-station collar bridging horizontal/forward bodies cleanly into Joe's head."""
    nx, ny, nz = _neck_target(head_c, head_s)
    bx, by, bz = base_center
    sx, sy, sz = head_s
    top_rx = max(min(base_rx * 0.90, 0.098 * sx), 0.068 * sx)
    top_ry = max(min(base_ry * 0.90, 0.082 * sy), 0.058 * sy)
    lip_z = nz - 0.022 * sz
    mid_x = 0.5 * (bx + nx)
    mid_y = 0.5 * (by + ny)
    mid_z = 0.5 * (bz + lip_z) + 0.014
    rings = [
        core.ellipse_ring(bx, by, bz, base_rx, base_ry, segs),
        core.ellipse_ring(mid_x, mid_y, mid_z, 0.52 * (base_rx + top_rx), 0.52 * (base_ry + top_ry), segs),
        core.ellipse_ring(nx, ny - 0.004 * sy, lip_z, top_rx * 1.12, top_ry * 1.10, segs),
        core.ellipse_ring(nx, ny, nz + 0.012 * sz, top_rx * 0.88, top_ry * 0.86, segs),
    ]
    b_idx = _belly_idx(segs)
    acc = pal_accent or pal_main

    def pal_fn(k: int, i: int) -> str:
        if pal_front and i in b_idx and k < 2:
            return pal_front
        if k == 2:
            return acc
        return pal_main

    body.loft(rings, pal_fn, closed=True, cap_start=pal_main, cap_end=pal_main)


def _catmull_tube(
    body: core.Part,
    ctrl_pts: list[tuple[float, float, float]],
    radii: list[tuple[float, float]],
    segs: int,
    samples: int,
    pal_fn,
    tag_fn=None,
    cap_start: str | None = None,
    cap_end: str | None = None,
    init_front: Vector = Vector((0.0, -1.0, 0.0)),
):
    """Sweep a twist-free Bishop-framed tube along a 3D Catmull-Rom spline."""
    pts = core.catmull(ctrl_pts, samples)
    m = len(pts)
    tans = []
    for i in range(m):
        a = pts[max(0, i - 1)]
        b = pts[min(m - 1, i + 1)]
        d = b - a
        tans.append(d.normalized() if d.length > 1e-6 else Vector((0.0, 0.0, 1.0)))

    # Parallel-transport frame backward from the last station (neck/tip) so front stays aligned with -Y
    frames_u = [None] * m
    frames_v = [None] * m
    t_last = tans[-1]
    v0 = init_front - t_last * init_front.dot(t_last)
    if v0.length < 1e-5:
        v0 = Vector((1.0, 0.0, 0.0)).cross(t_last)
    v0.normalize()
    u0 = v0.cross(t_last).normalized()
    frames_u[-1], frames_v[-1] = u0, v0

    for i in range(m - 2, -1, -1):
        q = tans[i + 1].rotation_difference(tans[i])
        v = (q @ frames_v[i + 1])
        v = v - tans[i] * v.dot(tans[i])
        v = v.normalized() if v.length > 1e-6 else frames_v[i + 1]
        u = v.cross(tans[i]).normalized()
        frames_u[i], frames_v[i] = u, v

    # Interpolate radii along spline parameter t in [0, 1]
    r_count = len(radii)
    rings_pos = []
    vr = []
    for i, p in enumerate(pts):
        t = i / max(1, m - 1)
        rf = t * (r_count - 1)
        r0 = min(r_count - 1, int(rf))
        r1 = min(r_count - 1, r0 + 1)
        frac = rf - r0
        rx = radii[r0][0] * (1.0 - frac) + radii[r1][0] * frac
        ry = radii[r0][1] * (1.0 - frac) + radii[r1][1] * frac
        u, v = frames_u[i], frames_v[i]
        # Start at -pi/2 so index 0 aligns with +v (front belly)
        ring_p = [
            p + u * (rx * math.cos(-math.pi / 2 + 2.0 * math.pi * s / segs)) + (-v) * (ry * math.sin(-math.pi / 2 + 2.0 * math.pi * s / segs))
            for s in range(segs)
        ]
        rings_pos.append(ring_p)
        if tag_fn is not None:
            body.tag = tag_fn(t)
        vr.append([body.vert(co) for co in ring_p])

    body.skin(vr, pal_fn, closed=True)
    if cap_start:
        if tag_fn is not None:
            body.tag = tag_fn(0.0)
        body.face(vr[0][::-1], cap_start)
    if cap_end:
        if tag_fn is not None:
            body.tag = tag_fn(1.0)
        body.face(vr[-1], cap_end)

    return pts, tans, frames_u, frames_v


# --------------------------------------------------------------------------------------
# Articulated limbs & feet
# --------------------------------------------------------------------------------------
def _add_arched_paw(
    body: core.Part,
    cx: float,
    cy: float,
    pw: float,
    pl: float,
    ph: float,
    pal_foot: str,
    pal_claw: str | None = None,
    claw_count: int = 3,
):
    """Sculpted low-poly arched paw/foot grounded at Z=0 with rounded toe ridge and curved claws."""
    foot_sec = core.Sec(
        [
            (0.000, cy + pl * 0.06, pw * 0.44, pl * 0.48, pl * 0.36),
            (ph * 0.48, cy - pl * 0.02, pw * 0.52, pl * 0.54, pl * 0.38),
            (ph * 0.96, cy + pl * 0.08, pw * 0.36, pl * 0.34, pl * 0.28),
        ],
        pf=0.88,
        pb=0.95,
    )
    rings = [
        [Vector((p.x + cx, p.y, p.z)) for p in foot_sec.ring(z, 8)]
        for z in foot_sec.z
    ]
    body.loft(rings, pal_foot, closed=True, cap_start=pal_foot, cap_end=pal_foot)
    # Rounded toe-pad knuckle front
    body.sphere((cx, cy - pl * 0.36, ph * 0.38), pw * 0.44, pl * 0.24, ph * 0.38, pal_foot, segs=6, rings=3)
    if pal_claw and claw_count > 0:
        offsets = [0.0] if claw_count == 1 else [(-pw * 0.32 + pw * 0.64 * i / (claw_count - 1)) for i in range(claw_count)]
        for dx in offsets:
            mid_pt = (cx + dx * 1.08, cy - pl * 0.58, ph * 0.30)
            tip_pt = (cx + dx * 1.15, cy - pl * 0.78, 0.005)
            body.limb(
                [
                    ((cx + dx * 0.92, cy - pl * 0.42, ph * 0.36), 0.015, 0.015),
                    (mid_pt, 0.011, 0.011),
                    (tip_pt, 0.004, 0.004),
                ],
                pal_claw,
                segs=5,
                cap_end=pal_claw,
            )


def _add_biped_leg_sculpted(
    body: core.Part,
    side: int,
    tag: str,
    hip_x: float,
    hip_z: float,
    r_thigh: float,
    r_calf: float,
    pal_leg: str,
    pal_foot: str,
    pal_claw: str | None = None,
    claw_count: int = 3,
    feats: set[str] | None = None,
):
    """Sculpted 4-station thigh -> knee -> calf -> ankle cuff + arched grounded foot."""
    feats = feats or set()
    body.tag = tag
    kx = hip_x * 1.04 * side
    fx = hip_x * 1.06 * side
    knee_z = hip_z * 0.56
    calf_z = hip_z * 0.30

    if "spring_limbs" in feats:
        # Hitmonlee spring-coiled leg: stacked accordion coil rings from hip to ankle + 3-toed foot
        body.limb(
            [((hip_x * 0.92 * side, 0.01, hip_z + 0.02), r_thigh * 1.05, r_thigh * 1.08), ((kx, -0.02, knee_z), r_thigh * 0.85, r_thigh * 0.85)],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
        )
        for i in range(6):
            frac = i / 5.0
            cz = knee_z * (1.0 - frac) + 0.055 * frac
            rad = r_calf * (1.18 if i % 2 == 0 else 0.72)
            body.sphere((fx, -0.01, cz), rad, rad, 0.022, pal_leg if i % 2 == 0 else pal_foot, segs=8, rings=3)
    else:
        body.limb(
            [
                ((hip_x * 0.92 * side, 0.01, hip_z + 0.02), r_thigh * 1.05, r_thigh * 1.12),
                ((kx, -0.035, knee_z), r_thigh * 0.80, r_thigh * 0.86),
                ((fx, 0.01, calf_z), r_calf * 1.08, r_calf * 1.12),
                ((fx, -0.01, 0.048), r_calf * 0.82, r_calf * 0.94),
            ],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
            cap_end=pal_foot,
        )
    # Ankle cuff ring
    body.limb(
        [
            ((fx, -0.01, 0.056), r_calf * 0.96, r_calf * 1.04),
            ((fx, -0.015, 0.040), r_calf * 0.90, r_calf * 1.00),
        ],
        pal_foot,
        segs=8,
    )
    if "mime_suit" in feats:
        # Big curled-toe jester/clown shoes
        _add_arched_paw(body, fx, -0.06, 0.105, 0.165, 0.058, pal_foot, pal_claw=None, claw_count=0)
        _catmull_tube(
            body,
            [(fx, -0.13, 0.028), (fx, -0.20, 0.050), (fx, -0.22, 0.105)],
            [(0.034, 0.028), (0.024, 0.022), (0.014, 0.014)],
            segs=6,
            samples=2,
            pal_fn=pal_foot,
            cap_end=pal_foot,
        )
    else:
        fw = max(0.092, r_calf * 1.72)
        fl = max(0.148, r_calf * 2.40)
        _add_arched_paw(body, fx, -0.048, fw, fl, 0.054, pal_foot, pal_claw=pal_claw, claw_count=claw_count)


def _add_quad_leg_sculpted(
    body: core.Part,
    is_front: bool,
    side: int,
    tag: str,
    lx: float,
    ly: float,
    hip_z: float,
    r_top: float,
    pal_leg: str,
    pal_paw: str,
    pal_claw: str | None = None,
):
    """Bent articulated 2-segment quadruped leg (shoulder/thigh -> elbow/stifle -> ankle cuff -> arched paw)."""
    body.tag = tag
    x0 = lx * 0.88 * side
    x1 = lx * 1.04 * side
    if is_front:
        pts = [
            ((x0, ly, hip_z), r_top * 1.05, r_top * 1.12),
            ((x1, ly + 0.048, hip_z * 0.56), r_top * 0.78, r_top * 0.82),
            ((x1, ly - 0.015, 0.050), r_top * 0.70, r_top * 0.76),
        ]
        paw_y = ly - 0.042
    else:
        pts = [
            ((x0, ly, hip_z + 0.01), r_top * 1.18, r_top * 1.28),
            ((x1, ly - 0.060, hip_z * 0.62), r_top * 0.86, r_top * 0.92),
            ((x1, ly + 0.050, hip_z * 0.30), r_top * 0.68, r_top * 0.74),
            ((x1, ly - 0.012, 0.048), r_top * 0.68, r_top * 0.74),
        ]
        paw_y = ly - 0.040

    body.limb(pts, pal_leg, segs=7, cap_start=pal_leg, cap_end=pal_paw)
    pw = max(0.084, r_top * 1.42)
    pl = max(0.114, r_top * 1.82)
    _add_arched_paw(body, x1, paw_y, pw, pl, 0.048, pal_paw, pal_claw=pal_claw, claw_count=3)


def _add_avian_leg_sculpted(body: core.Part, side: int, tag: str, hip_x: float, hip_z: float, pal_leg: str, pal_claw: str):
    """Feathered bird thigh -> slender backward-angled tarsus -> ankle cuff -> curved 3-forward + rear hallux talons."""
    body.tag = tag
    kx = hip_x * 1.05 * side
    body.limb(
        [
            ((hip_x * 0.85 * side, 0.02, hip_z), 0.056, 0.062),
            ((kx, -0.02, hip_z * 0.56), 0.036, 0.038),
            ((kx, 0.02, hip_z * 0.25), 0.024, 0.024),
            ((kx, -0.01, 0.028), 0.028, 0.030),
        ],
        pal_leg,
        segs=8,
        cap_start=pal_leg,
        cap_end=pal_leg,
    )
    # Talon hub knuckle
    body.sphere((kx, -0.015, 0.024), 0.032, 0.036, 0.022, pal_leg, segs=6, rings=3)
    for ang in (-0.42, 0.0, 0.42):
        mx = kx + math.sin(ang) * 0.052
        my = -0.015 - math.cos(ang) * 0.052
        tx = kx + math.sin(ang) * 0.102
        ty = -0.015 - math.cos(ang) * 0.102
        body.limb(
            [((kx, -0.015, 0.024), 0.014, 0.014), ((mx, my, 0.022), 0.011, 0.011), ((tx, ty, 0.005), 0.004, 0.004)],
            pal_claw,
            segs=5,
            cap_end=pal_claw,
        )
    body.limb(
        [((kx, 0.005, 0.022), 0.013, 0.013), ((kx, 0.045, 0.018), 0.010, 0.010), ((kx, 0.082, 0.006), 0.004, 0.004)],
        pal_claw,
        segs=5,
        cap_end=pal_claw,
    )


# --------------------------------------------------------------------------------------
# Head, wings, tails, back/special details, and articulated arms
# --------------------------------------------------------------------------------------
def _add_head_features(body: core.Part, pal: dict[str, str], head_c: tuple[float, float, float], head_s: tuple[float, float, float], feats: set[str], btype: str = "biped"):
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "secondary", "main")
    p_hi = _pal_get(pal, "hi", "light", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw", "white", "hi")
    p_eye = _pal_get(pal, "inner", "accent", "dark")

    crown_z = hz + 0.16 * sz
    body.tag = "head"

    if "horn" in feats and btype != "caterpillar" and not (btype == "bivalve" and "spiked_bivalve" in feats):
        body.cone((hx, hy - 0.02 * sy, crown_z + 0.01), (hx, hy - 0.12 * sy, crown_z + 0.22), 0.044 * sx, p_horn, segs=7)

    if "twin_horns" in feats:
        for side in (1, -1):
            body.limb(
                [
                    ((hx + 0.10 * sx * side, hy + 0.01, crown_z - 0.01), 0.036 * sx, 0.036 * sx),
                    ((hx + 0.17 * sx * side, hy - 0.02, crown_z + 0.10), 0.024 * sx, 0.024 * sx),
                    ((hx + 0.21 * sx * side, hy - 0.06, crown_z + 0.20), 0.008 * sx, 0.008 * sx),
                ],
                p_horn,
                segs=6,
                cap_end=p_horn,
            )

    if "ears_tall" in feats:
        for side in (1, -1):
            body.cone((hx + 0.11 * sx * side, hy + 0.03, crown_z - 0.04), (hx + 0.22 * sx * side, hy + 0.09, crown_z + 0.24), 0.056 * sx, p_main, segs=6)
            body.cone((hx + 0.11 * sx * side, hy + 0.01, crown_z - 0.03), (hx + 0.20 * sx * side, hy + 0.06, crown_z + 0.20), 0.032 * sx, p_eye, segs=5)

    if "ears_round" in feats:
        for side in (1, -1):
            body.sphere((hx + 0.15 * sx * side, hy + 0.02, crown_z - 0.02), 0.070 * sx, 0.044 * sy, 0.074 * sz, p_main, segs=9, rings=5)
            body.sphere((hx + 0.15 * sx * side, hy - 0.005, crown_z - 0.02), 0.042 * sx, 0.024 * sy, 0.046 * sz, p_eye, segs=7, rings=4)

    if "ears_fin" in feats:
        for side in (1, -1):
            _plate(
                body,
                [
                    (hx + 0.13 * sx * side, hy + 0.02, hz + 0.06),
                    (hx + 0.30 * sx * side, hy + 0.06, hz + 0.17),
                    (hx + 0.31 * sx * side, hy + 0.08, hz + 0.01),
                    (hx + 0.22 * sx * side, hy + 0.06, hz - 0.06),
                ],
                (0.0, 0.020, 0.0),
                p_hi,
                p_dark,
            )

    if "antennae" in feats:
        for side in (1, -1):
            body.tail(
                [
                    ((hx + 0.07 * sx * side, hy + 0.01, crown_z), 0.018, 0.018),
                    ((hx + 0.12 * sx * side, hy - 0.03, crown_z + 0.10), 0.014, 0.014),
                    ((hx + 0.16 * sx * side, hy - 0.07, crown_z + 0.18), 0.010, 0.010),
                ],
                p_dark,
                segs=6,
                cap_end=p_hi,
            )
            body.sphere((hx + 0.16 * sx * side, hy - 0.07, crown_z + 0.19), 0.026, 0.026, 0.026, p_hi, segs=7, rings=4)

    if "crest_feather" in feats:
        for idx, (dz, dy) in enumerate(((0.22, 0.09), (0.17, 0.16), (0.11, 0.21))):
            body.cone((hx, hy + 0.04, crown_z), (hx, hy + 0.06 + dy, crown_z + dz), 0.044 - idx * 0.008, p_dark if idx % 2 else p_hi, segs=6)

    if "crown_fin" in feats:
        for ox, dz, dy in ((0.0, 0.20, 0.04), (0.075, 0.15, 0.05), (-0.075, 0.15, 0.05)):
            _plate(
                body,
                [
                    (hx + ox * 0.45 - 0.012, hy + 0.02, crown_z - 0.01),
                    (hx + ox * 0.45 + 0.012, hy + 0.02, crown_z - 0.01),
                    (hx + ox, hy + 0.04 + dy, crown_z + dz),
                ],
                (0.0, 0.022, 0.0),
                p_hi,
                p_dark,
            )

    if "whiskers" in feats:
        for side in (1, -1):
            # Anchor whiskers cleanly on the outer cowl rim behind the cheek so they frame Joe's face
            body.tail(
                [
                    ((hx + 0.156 * sx * side, hy + 0.02, hz - 0.06), 0.015, 0.015),
                    ((hx + 0.28 * sx * side, hy - 0.06, hz - 0.09), 0.012, 0.012),
                    ((hx + 0.39 * sx * side, hy - 0.02, hz - 0.02), 0.008, 0.008),
                    ((hx + 0.45 * sx * side, hy + 0.06, hz + 0.06), 0.005, 0.005),
                ],
                p_horn,
                segs=5,
                cap_end=p_horn,
            )

    if "ice_crest" in feats:
        for ox, oz in ((0.0, 0.22), (0.085, 0.16), (-0.085, 0.16)):
            body.octa((hx + ox * 0.72, hy + 0.02, crown_z + oz * 0.45), 0.032, 0.026, oz * 0.55, p_hi)

    if "short_bear_ears" in feats:
        for side in (1, -1):
            ex = hx + 0.13 * sx * side
            ey = hy + 0.03 * sy
            ez = crown_z - 0.01 * sz
            body.cone((ex, ey, ez), (ex + 0.06 * sx * side, ey + 0.02 * sy, ez + 0.11 * sz), 0.056 * sx, p_main, segs=6, r_tip=0.012 * sx)
            body.cone((ex, ey - 0.012 * sy, ez + 0.01 * sz), (ex + 0.045 * sx * side, ey + 0.005 * sy, ez + 0.085 * sz), 0.030 * sx, p_hi, segs=5, r_tip=0.008 * sx)

    if "skull_helmet" in feats:
        p_skull = _pal_get(pal, "skull", "horn", "hi", "_white")
        p_skull_sh = _pal_get(pal, "horn", "hi", p_skull)
        # Sculpted dinosaur skull cap & brow visor strictly above Joe's brows (z >= hz + 0.13 * sz)
        visor_z = hz + 0.145 * sz
        n_v = 11
        v_rings = []
        for dz, r_grow, yf in ((0.0, 0.036, -0.155), (0.042, 0.044, -0.135), (0.088, 0.032, -0.06)):
            ring = []
            for i in range(n_v):
                ang = math.radians(-18 + 216 * i / (n_v - 1))
                p = joe_face.SKULL.pt(ang, 1.605 + dz * 1.1, grow=r_grow)
                d = p - joe_face.CANON_CENTER
                co = Vector((hx + d.x * sx, hy + d.y * sy, hz + d.z * sz))
                if i in (4, 5, 6) and dz < 0.05:
                    co.y = min(co.y, hy + yf * sy)
                ring.append(co)
            v_rings.append(ring)
        body.loft(v_rings, p_skull, closed=False)
        # Central upper nasal snout ridge sitting cleanly on forehead crown (strictly above eyes)
        body.limb(
            [
                ((hx, hy - 0.04 * sy, visor_z + 0.055 * sz), 0.058 * sx, 0.038 * sz),
                ((hx, hy - 0.145 * sy, visor_z + 0.015 * sz), 0.052 * sx, 0.028 * sz),
                ((hx, hy - 0.175 * sy, visor_z - 0.004 * sz), 0.036 * sx, 0.018 * sz),
            ],
            p_skull,
            segs=7,
            cap_end=p_skull_sh,
        )
        # Cheekbone skull plates behind temples + swept rear skull horns
        for side in (1, -1):
            _plate(
                body,
                [
                    (hx + 0.155 * sx * side, hy + 0.01 * sy, hz - 0.02 * sz),
                    (hx + 0.195 * sx * side, hy + 0.06 * sy, hz + 0.10 * sz),
                    (hx + 0.165 * sx * side, hy + 0.08 * sy, hz + 0.17 * sz),
                    (hx + 0.125 * sx * side, hy + 0.04 * sy, hz + 0.04 * sz),
                ],
                (0.014 * side, 0.012, 0.0),
                p_skull,
                p_skull_sh,
            )
            body.cone(
                (hx + 0.105 * sx * side, hy + 0.08 * sy, crown_z + 0.02 * sz),
                (hx + 0.185 * sx * side, hy + 0.22 * sy, crown_z + 0.10 * sz),
                0.042 * sx,
                p_skull,
                segs=6,
            )

    if "stag_pincers" in feats:
        for side in (1, -1):
            pts_p = [
                ((hx + 0.10 * sx * side, hy + 0.01 * sy, crown_z - 0.01 * sz), 0.042 * sx, 0.038 * sy),
                ((hx + 0.22 * sx * side, hy - 0.02 * sy, crown_z + 0.14 * sz), 0.036 * sx, 0.032 * sy),
                ((hx + 0.20 * sx * side, hy - 0.04 * sy, crown_z + 0.32 * sz), 0.028 * sx, 0.026 * sy),
                ((hx + 0.09 * sx * side, hy - 0.05 * sy, crown_z + 0.42 * sz), 0.012 * sx, 0.012 * sy),
            ]
            body.limb(pts_p, p_horn, segs=7, cap_start=p_horn, cap_end=p_horn)
            # Inward-pointing serrated stag sawtooth spikes
            for f_z, f_x, r_sp in ((0.13, 0.20, 0.022), (0.22, 0.20, 0.020), (0.31, 0.16, 0.016)):
                bx = hx + f_x * sx * side
                bz = crown_z + f_z * sz
                body.cone((bx, hy - 0.03 * sy, bz), (bx - 0.075 * sx * side, hy - 0.04 * sy, bz + 0.02 * sz), r_sp * sx, p_horn, segs=5)

    if "koban_coin" in feats:
        p_coin = _pal_get(pal, "coin", "hi", "_gold")
        p_slit = _pal_dark_contrast(pal, "dark", "inner")
        cz_coin = crown_z + 0.022 * sz
        cy_coin = hy - 0.135 * sy
        body.sphere((hx, cy_coin, cz_coin), 0.036 * sx, 0.016 * sy, 0.052 * sz, p_coin, segs=10, rings=5)
        body.box((hx, cy_coin - 0.014 * sy, cz_coin), 0.010 * sx, 0.008 * sy, 0.036 * sz, p_slit)

    if "forehead_gem" in feats:
        p_gem = _pal_get(pal, "gem", "flame", "hi", "_red")
        cz_gem = crown_z + 0.016 * sz
        cy_gem = hy - 0.138 * sy
        body.octa((hx, cy_gem, cz_gem), 0.028 * sx, 0.018 * sy, 0.036 * sz, p_gem)

    if "forehead_curl" in feats:
        if feats & {"six_tails", "tail_multi"}:
            # Vulpix-style 3 curled forehead bangs tufts above crown
            for ox, oz, tilt in ((0.0, 0.11, 0.0), (0.065, 0.08, 0.04), (-0.065, 0.08, -0.04)):
                _catmull_tube(
                    body,
                    [
                        (hx + ox * 0.5, hy - 0.05 * sy, crown_z + 0.01),
                        (hx + ox, hy - 0.12 * sy, crown_z + oz),
                        (hx + ox + tilt, hy - 0.04 * sy, crown_z + oz + 0.04),
                    ],
                    [(0.028 * sx, 0.028 * sy), (0.022 * sx, 0.022 * sy), (0.012 * sx, 0.012 * sy)],
                    segs=6,
                    samples=3,
                    pal_fn=p_main,
                    cap_end=p_hi,
                )
        else:
            # Iconic Jigglypuff/Clefable spiral curl tuft cleanly above brows
            _catmull_tube(
                body,
                [
                    (hx, hy - 0.04 * sy, crown_z + 0.01),
                    (hx, hy - 0.14 * sy, crown_z + 0.07 * sz),
                    (hx + 0.03 * sx, hy - 0.16 * sy, crown_z + 0.14 * sz),
                    (hx - 0.01 * sx, hy - 0.10 * sy, crown_z + 0.12 * sz),
                ],
                [(0.040 * sx, 0.038 * sy), (0.034 * sx, 0.032 * sy), (0.024 * sx, 0.024 * sy), (0.016 * sx, 0.016 * sy)],
                segs=7,
                samples=3,
                pal_fn=p_main,
                cap_end=p_hi,
            )

    if "haunter_hands" in feats:
        # Swept jagged rear ghost spikes fanning backward from Haunter's head
        for side in (1, -1):
            for idx, (ax, az, ay, rad) in enumerate(((0.14, 0.14, 0.22, 0.052), (0.20, 0.04, 0.24, 0.046), (0.16, -0.06, 0.20, 0.040))):
                body.cone(
                    (hx + (0.08 + idx * 0.02) * sx * side, hy + 0.05 * sy, hz + az * 0.55 * sz),
                    (hx + ax * 1.45 * sx * side, hy + ay * sy, hz + az * 1.25 * sz),
                    rad * sx,
                    p_dark if idx % 2 else p_main,
                    segs=5,
                )

    if "long_tongue" in feats:
        p_tongue = _pal_get(pal, "tongue", "main", "_pink")
        # Giant curled pink tongue emerging cleanly below chin (zero obstruction of Joe's smile/face)
        tz0 = hz - 0.235 * sz
        _catmull_tube(
            body,
            [
                (hx, hy - 0.03 * sy, tz0 + 0.02),
                (hx, hy - 0.16 * sy, tz0 - 0.03),
                (hx, hy - 0.27 * sy, tz0 - 0.12),
                (hx, hy - 0.23 * sy, tz0 - 0.20),
                (hx, hy - 0.14 * sy, tz0 - 0.17),
            ],
            [(0.048, 0.028), (0.062, 0.030), (0.066, 0.028), (0.052, 0.024), (0.030, 0.018)],
            segs=8,
            samples=3,
            pal_fn=p_tongue,
            cap_start=p_tongue,
            cap_end=p_tongue,
        )

    if "jynx_gown" in feats:
        p_hair = _pal_get(pal, "hair", "hi", "_gold")
        # Flowing blonde crown cap & swept side locks behind temples (100% clear of face)
        for side in (1, -1):
            _catmull_tube(
                body,
                [
                    (hx + 0.03 * sx * side, hy + 0.01 * sy, crown_z + 0.04 * sz),
                    (hx + 0.18 * sx * side, hy + 0.03 * sy, crown_z - 0.02 * sz),
                    (hx + 0.22 * sx * side, hy + 0.06 * sy, hz - 0.06 * sz),
                    (hx + 0.20 * sx * side, hy + 0.08 * sy, hz - 0.26 * sz),
                ],
                [(0.062 * sx, 0.048 * sy), (0.068 * sx, 0.056 * sy), (0.064 * sx, 0.052 * sy), (0.040 * sx, 0.036 * sy)],
                segs=7,
                samples=3,
                pal_fn=p_hair,
                cap_end=p_hair,
            )
        # Rear hair curtain down the back of head/neck
        _catmull_tube(
            body,
            [
                (hx, hy + 0.06 * sy, crown_z + 0.03 * sz),
                (hx, hy + 0.14 * sy, hz),
                (hx, hy + 0.16 * sy, hz - 0.24 * sz),
            ],
            [(0.13 * sx, 0.055 * sy), (0.16 * sx, 0.055 * sy), (0.14 * sx, 0.045 * sy)],
            segs=8,
            samples=3,
            pal_fn=p_hair,
            cap_end=p_hair,
        )

    if "mime_suit" in feats:
        p_mime_horn = _pal_get(pal, "horn", "dark", "_pink")
        for side in (1, -1):
            _catmull_tube(
                body,
                [
                    (hx + 0.12 * sx * side, hy + 0.03 * sy, crown_z - 0.02 * sz),
                    (hx + 0.24 * sx * side, hy + 0.04 * sy, crown_z + 0.07 * sz),
                    (hx + 0.28 * sx * side, hy + 0.02 * sy, crown_z + 0.14 * sz),
                ],
                [(0.054 * sx, 0.048 * sy), (0.062 * sx, 0.052 * sy), (0.036 * sx, 0.036 * sy)],
                segs=7,
                samples=2,
                pal_fn=p_mime_horn,
                cap_end=p_mime_horn,
            )

    if "multi_neck_heads" in feats or "triple_neck_heads" in feats:
        # Doduo (1 extra head) or Dodrio (2 flanking heads) rising cleanly beside Joe without blocking face
        p_beak = _pal_get(pal, "horn", "hi", "_gold")
        p_dot = _pal_dark_contrast(pal, "dark")
        sides = (1, -1) if "triple_neck_heads" in feats else (-1,)
        for side in sides:
            body.tag = "head"
            nx0, ny0, nz0 = 0.08 * side, 0.02, max(0.36, hz - 0.34)
            hx_s, hy_s, hz_s = hx + 0.25 * sx * side, hy + 0.04 * sy, hz - 0.04 * sz
            _catmull_tube(
                body,
                [
                    (nx0, ny0, nz0),
                    (0.18 * side, 0.04, 0.5 * (nz0 + hz_s)),
                    (hx_s, hy_s, hz_s - 0.04),
                ],
                [(0.048, 0.048), (0.038, 0.038), (0.036, 0.036)],
                segs=7,
                samples=3,
                pal_fn=p_main,
            )
            body.sphere((hx_s, hy_s, hz_s), 0.088, 0.088, 0.084, p_main, segs=9, rings=5)
            # Pointed yellow ostrich beak facing -Y + eye dots + Dodrio crest plumes
            body.cone((hx_s, hy_s - 0.070, hz_s - 0.012), (hx_s, hy_s - 0.165, hz_s - 0.026), 0.032, p_beak, segs=6)
            for ex_s in (-0.030, 0.030):
                body.sphere((hx_s + ex_s, hy_s - 0.076, hz_s + 0.020), 0.014, 0.012, 0.016, p_dot, segs=5, rings=3)
            if "triple_neck_heads" in feats:
                for dz, dy in ((0.12, 0.03), (0.08, 0.08)):
                    body.cone((hx_s, hy_s + 0.02, hz_s + 0.07), (hx_s + 0.02 * side, hy_s + 0.05 + dy, hz_s + 0.07 + dz), 0.022, p_dot, segs=5)


def _add_fin_blade(
    body: core.Part,
    root_pt: tuple[float, float, float],
    tip_pt: tuple[float, float, float],
    rear_pt: tuple[float, float, float],
    base_pt: tuple[float, float, float],
    thickness: tuple[float, float, float],
    pal_main: str,
    pal_ridge: str,
    pal_back: str,
    ray_count: int = 3,
):
    """Sculpted hydrodynamic fin blade with radiating fin-ray ridges."""
    _plate(body, [root_pt, tip_pt, rear_pt, base_pt], thickness, pal_main, pal_back)
    rx, ry, rz = root_pt
    tx, ty, tz = tip_pt
    bx, by, bz = rear_pt
    for i in range(ray_count):
        f = (i + 1) / (ray_count + 1)
        end_x = tx * (1.0 - f) + bx * f
        end_y = ty * (1.0 - f) + by * f
        end_z = tz * (1.0 - f) + bz * f
        body.limb(
            [
                ((rx, ry, rz), 0.011, 0.010),
                (((rx + end_x) * 0.5, (ry + end_y) * 0.5, (rz + end_z) * 0.5), 0.008, 0.008),
                ((end_x, end_y, end_z), 0.003, 0.003),
            ],
            pal_ridge,
            segs=5,
            cap_end=pal_ridge,
        )


def _add_wings(body: core.Part, pal: dict[str, str], body_top: float, body_r: float, feats: set[str]):
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "wing", "hi", "light", "cream")
    p_flame = _pal_get(pal, "flame", "accent", "hi")

    if "wings_bird" in feats and "arms_leek" not in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sx, sy, sz = body_r * 0.72 * side, 0.03, body_top * 0.86
            wx, wy, wz = (body_r + 0.24) * side, 0.01, body_top * 1.04
            tx, ty, tz = (body_r + 0.58) * side, 0.10, body_top * 1.12
            body.limb(
                [((sx, sy, sz), 0.036, 0.032), ((wx, wy, wz), 0.030, 0.026), ((tx, ty, tz), 0.014, 0.012)],
                p_dark,
                segs=7,
                cap_start=p_dark,
                cap_end=p_hi,
            )
            # Primary wing vane & upper covert ridge
            _plate(
                body,
                [(sx, sy, sz), (wx, wy, wz), (tx, ty, tz), ((body_r + 0.44) * side, 0.18, body_top * 0.74), (body_r * 0.82 * side, 0.14, body_top * 0.62)],
                (0.0, 0.024, -0.010),
                p_main,
                p_hi,
            )
            # Layered primary flight-feather tips fanning outward at the wingtip
            for idx, (dx, dy, dz) in enumerate(((0.16, 0.04, 0.05), (0.14, 0.08, -0.05), (0.10, 0.10, -0.14))):
                _plate(
                    body,
                    [
                        (tx - 0.05 * side, ty + 0.02, tz - idx * 0.04),
                        (tx + dx * side, ty + dy, tz + dz),
                        (tx - 0.02 * side, ty + dy + 0.03, tz + dz - 0.07),
                    ],
                    (0.0, 0.014, -0.005),
                    p_hi if idx % 2 == 0 else p_main,
                    p_dark,
                )
            # Secondary covert feather tip layer along trailing edge
            for idx, frac in enumerate((0.36, 0.58, 0.80)):
                fx0 = sx + (tx - sx) * frac
                fz0 = sz + (tz - sz) * frac
                _plate(
                    body,
                    [
                        (fx0, 0.08, fz0),
                        (fx0 + 0.15 * side, 0.16, fz0 - 0.10),
                        (fx0 + 0.04 * side, 0.21, fz0 - 0.23),
                    ],
                    (0.0, 0.016, -0.006),
                    p_hi if idx % 2 == 0 else p_dark,
                    p_dark,
                )

    if "spiky_wings" in feats:
        # Jagged electric-yellow & jet-black double-layered thunderbird wings (Zapdos)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            root_pt = (body_r * 0.68 * side, 0.04, body_top * 0.86)
            for layer_idx, (dy_off, dz_off, scale, l_pal) in enumerate(((0.0, 0.0, 1.0, p_main), (0.045, -0.04, 0.90, p_dark))):
                for dx, dz in ((0.44, 0.34), (0.64, 0.18), (0.58, 0.00), (0.42, -0.14)):
                    _plate(
                        body,
                        [
                            (root_pt[0], root_pt[1] + dy_off, root_pt[2] + dz_off),
                            ((body_r + dx * 0.52 * scale) * side, 0.10 + dy_off, body_top + dz * 0.72 * scale + 0.08 + dz_off),
                            ((body_r + dx * scale) * side, 0.16 + dy_off, body_top + dz * scale + dz_off),
                            ((body_r + dx * 0.45 * scale) * side, 0.12 + dy_off, body_top + dz * 0.55 * scale - 0.06 + dz_off),
                        ],
                        (0.0, 0.016, 0.0),
                        l_pal,
                        p_dark,
                    )

    if "wings_butterfly" in feats:
        # Large rounded scalloped butterfly/moth wings with black wing veins (NOT triangles!)
        p_vein = _pal_dark_contrast(pal, "dark", "inner")
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            rx0, ry0, rz0 = body_r * 0.58 * side, 0.09, body_top * 0.88
            # Rounded scalloped upper forewing (8-pt curved butterfly outline)
            fore_pts = [
                (rx0, ry0, rz0 + 0.02),
                ((body_r + 0.22) * side, ry0 + 0.06, body_top + 0.36),
                ((body_r + 0.44) * side, ry0 + 0.10, body_top + 0.44),
                ((body_r + 0.56) * side, ry0 + 0.13, body_top + 0.34),
                ((body_r + 0.58) * side, ry0 + 0.14, body_top + 0.18),
                ((body_r + 0.50) * side, ry0 + 0.14, body_top + 0.06),
                ((body_r + 0.34) * side, ry0 + 0.12, body_top - 0.02),
                ((body_r + 0.12) * side, ry0 + 0.08, body_top - 0.02),
            ]
            _plate(body, fore_pts, (0.0, 0.016, 0.0), p_hi, p_vein)
            # Rounded scalloped lower hindwing
            hind_pts = [
                (rx0, ry0 + 0.01, rz0 - 0.04),
                ((body_r + 0.36) * side, ry0 + 0.13, body_top - 0.02),
                ((body_r + 0.46) * side, ry0 + 0.15, body_top - 0.14),
                ((body_r + 0.40) * side, ry0 + 0.15, body_top - 0.28),
                ((body_r + 0.24) * side, ry0 + 0.13, body_top - 0.32),
                ((body_r + 0.08) * side, ry0 + 0.09, body_top - 0.22),
            ]
            _plate(body, hind_pts, (0.0, 0.014, 0.0), p_hi, p_vein)
            # Crisp dark wing veins radiating across upper & lower wings
            for vx, vy, vz in (
                ((body_r + 0.44) * side, ry0 + 0.09, body_top + 0.40),
                ((body_r + 0.54) * side, ry0 + 0.12, body_top + 0.22),
                ((body_r + 0.44) * side, ry0 + 0.12, body_top + 0.07),
                ((body_r + 0.40) * side, ry0 + 0.13, body_top - 0.15),
                ((body_r + 0.28) * side, ry0 + 0.12, body_top - 0.27),
            ):
                body.limb([((rx0, ry0, rz0), 0.012, 0.012), ((vx, vy, vz), 0.006, 0.006)], p_vein, segs=4)
            # Wing eye-spots
            body.sphere(((body_r + 0.34) * side, ry0 + 0.09, body_top + 0.24), 0.044, 0.016, 0.052, p_vein, segs=8, rings=3)
            body.sphere(((body_r + 0.26) * side, ry0 + 0.11, body_top - 0.16), 0.034, 0.016, 0.040, p_main, segs=7, rings=3)

    if "wasp_body" in feats:
        # Twin translucent wasp wing pairs on upper thorax (Beedrill)
        p_vein = _pal_dark_contrast(pal, "dark")
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            rx0, ry0, rz0 = body_r * 0.55 * side, 0.07, body_top * 0.92
            _plate(
                body,
                [
                    (rx0, ry0, rz0),
                    ((body_r + 0.36) * side, ry0 + 0.18, body_top + 0.34),
                    ((body_r + 0.48) * side, ry0 + 0.22, body_top + 0.18),
                    ((body_r + 0.26) * side, ry0 + 0.18, body_top + 0.06),
                ],
                (0.0, 0.012, 0.0),
                p_hi,
                p_vein,
            )
            _plate(
                body,
                [
                    (rx0, ry0 + 0.01, rz0 - 0.04),
                    ((body_r + 0.32) * side, ry0 + 0.18, body_top + 0.04),
                    ((body_r + 0.24) * side, ry0 + 0.18, body_top - 0.12),
                ],
                (0.0, 0.010, 0.0),
                p_hi,
                p_vein,
            )
            body.limb([((rx0, ry0, rz0), 0.010, 0.010), (((body_r + 0.40) * side, ry0 + 0.19, body_top + 0.28), 0.005, 0.005)], p_vein, segs=4)

    if "wings_bat" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            s_v = (body_r * 0.70 * side, 0.04, body_top * 0.85)
            e_v = ((body_r + 0.26) * side, 0.00, body_top * 1.12)
            t_v = ((body_r + 0.60) * side, 0.10, body_top * 1.24)
            body.limb([(s_v, 0.028, 0.028), (e_v, 0.022, 0.022), (t_v, 0.012, 0.012)], p_dark, segs=6, cap_end=p_dark)
            # Thumb claw spike at wing wrist
            body.cone(e_v, ((body_r + 0.29) * side, -0.08, body_top * 1.20), 0.014, p_hi, segs=5)
            _plate(
                body,
                [
                    s_v,
                    e_v,
                    t_v,
                    ((body_r + 0.44) * side, 0.16, body_top * 0.62),
                    ((body_r + 0.26) * side, 0.14, body_top * 0.74),
                    ((body_r + 0.10) * side, 0.12, body_top * 0.62),
                ],
                (0.0, 0.022, 0.0),
                p_dark,
                p_hi,
            )
            # Finger strut ribs supporting bat membrane
            for rx, ry, rz in (
                ((body_r + 0.44) * side, 0.15, body_top * 0.66),
                ((body_r + 0.26) * side, 0.13, body_top * 0.76),
            ):
                body.limb([(e_v, 0.010, 0.010), ((rx, ry, rz), 0.005, 0.005)], p_main, segs=4)

    if "wings_bug" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            root_pt = (body_r * 0.60 * side, 0.08, body_top * 0.88)
            # Upper forewing + veined border
            _plate(
                body,
                [
                    root_pt,
                    ((body_r + 0.48) * side, 0.20, body_top + 0.42),
                    ((body_r + 0.56) * side, 0.24, body_top + 0.14),
                    ((body_r + 0.34) * side, 0.24, body_top + 0.02),
                ],
                (0.0, 0.018, 0.0),
                p_hi,
                p_dark,
            )
            body.limb([(root_pt, 0.016, 0.016), (((body_r + 0.46) * side, 0.20, body_top + 0.38), 0.010, 0.010)], p_dark, segs=5)
            body.limb([(root_pt, 0.011, 0.011), (((body_r + 0.48) * side, 0.23, body_top + 0.15), 0.006, 0.006)], p_dark, segs=4)
            # Lower hindwing + vein rib
            _plate(
                body,
                [
                    (body_r * 0.58 * side, 0.10, body_top * 0.80),
                    ((body_r + 0.38) * side, 0.24, body_top + 0.02),
                    ((body_r + 0.28) * side, 0.24, body_top - 0.24),
                ],
                (0.0, 0.016, 0.0),
                p_main,
                p_dark,
            )
            body.limb([((body_r * 0.58 * side, 0.10, body_top * 0.80), 0.010, 0.010), (((body_r + 0.28) * side, 0.23, body_top - 0.18), 0.005, 0.005)], p_dark, segs=4)

    if "wings_dragon" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            s_v = (body_r * 0.72 * side, 0.05, body_top * 0.90)
            e_v = ((body_r + 0.24) * side, 0.02, body_top * 1.15)
            t_v = ((body_r + 0.58) * side, 0.14, body_top * 1.28)
            body.limb([(s_v, 0.032, 0.032), (e_v, 0.026, 0.026), (t_v, 0.014, 0.014)], p_main, segs=6, cap_end=p_dark)
            body.cone(e_v, ((body_r + 0.27) * side, -0.06, body_top * 1.24), 0.015, p_hi, segs=5)
            _plate(
                body,
                [s_v, e_v, t_v, ((body_r + 0.44) * side, 0.18, body_top * 0.64), ((body_r + 0.20) * side, 0.14, body_top * 0.76)],
                (0.0, 0.024, 0.0),
                p_dark,
                p_hi,
            )
            body.limb([(e_v, 0.011, 0.011), (((body_r + 0.42) * side, 0.17, body_top * 0.68), 0.006, 0.006)], p_main, segs=4)

    if "wings_flame" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            s_v = (body_r * 0.70 * side, 0.06, body_top * 0.86)
            for i, (dx, dz) in enumerate(((0.38, 0.40), (0.56, 0.24), (0.46, 0.04), (0.28, -0.08))):
                _plate(
                    body,
                    [
                        s_v,
                        ((body_r + dx * 0.55) * side, 0.14, body_top + dz * 0.85 + 0.06),
                        ((body_r + dx) * side, 0.22, body_top + dz),
                        ((body_r + dx * 0.65) * side, 0.18, body_top + dz * 0.60 - 0.05),
                    ],
                    (0.0, 0.018, 0.0),
                    p_flame if i % 2 == 0 else p_hi,
                    p_dark,
                )


def _add_tail_features(body: core.Part, pal: dict[str, str], base_z: float, body_d: float, feats: set[str]):
    if "no_tail" in feats:
        return
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly")
    p_flame = _pal_get(pal, "flame", "accent", "hi")
    body.tag = "tail"

    if "wasp_body" in feats:
        # Bulbous yellow/black striped wasp abdomen + sharp rear stinger (Beedrill)
        p_stripe = _pal_dark_contrast(pal, "dark")
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.68, base_z + 0.04),
                (0.0, body_d + 0.14, base_z - 0.02),
                (0.0, body_d + 0.28, base_z - 0.08),
                (0.0, body_d + 0.36, base_z - 0.13),
            ],
            [(0.065, 0.065), (0.128, 0.124), (0.105, 0.100), (0.040, 0.040)],
            segs=10,
            samples=3,
            pal_fn=lambda k, _i: p_stripe if (k % 3 == 1) else p_main,
            cap_start=p_main,
            cap_end=p_stripe,
        )
        body.cone((0.0, body_d + 0.35, base_z - 0.12), (0.0, body_d + 0.50, base_z - 0.19), 0.042, p_stripe, segs=7)

    elif "shellder_tail" in feats:
        # Thick pink tail curving back + spiked grey spiral Shellder clamped onto the tail (Slowbro)
        p_shell = _pal_get(pal, "shell", "dark")
        p_rim = _pal_get(pal, "hi", "horn", "_white")
        p_eye = _pal_dark_contrast(pal, "dark")
        tail_anchor = (0.0, body_d + 0.16, base_z + 0.03)
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.72, base_z + 0.01),
                (0.0, body_d + 0.08, base_z + 0.02),
                tail_anchor,
            ],
            [(0.072, 0.070), (0.062, 0.060), (0.056, 0.054)],
            segs=8,
            samples=2,
            pal_fn=p_main,
            cap_start=p_main,
        )
        # Toothed clamping mouth + coiled conical spiral Shellder shell
        _catmull_tube(
            body,
            [
                (0.0, body_d + 0.15, base_z + 0.03),
                (0.0, body_d + 0.28, base_z + 0.06),
                (0.0, body_d + 0.40, base_z + 0.11),
                (0.0, body_d + 0.48, base_z + 0.18),
            ],
            [(0.118, 0.112), (0.145, 0.138), (0.105, 0.100), (0.042, 0.042)],
            segs=10,
            samples=3,
            pal_fn=lambda k, _i: p_rim if k == 0 else p_shell,
            cap_start=p_rim,
            cap_end=p_shell,
        )
        for ang_d in (-50, 0, 50, 140, -140):
            a = math.radians(ang_d)
            bx = math.sin(a) * 0.12
            bz = base_z + 0.07 + math.cos(a) * 0.11
            body.cone((bx, body_d + 0.28, bz), (bx * 1.7, body_d + 0.34, bz + math.cos(a) * 0.08), 0.032, p_rim, segs=5)
        for ex in (-0.045, 0.045):
            body.sphere((ex, body_d + 0.16, base_z + 0.12), 0.022, 0.018, 0.022, p_rim, segs=6, rings=3)
            body.sphere((ex, body_d + 0.145, base_z + 0.12), 0.010, 0.010, 0.010, p_eye, segs=5, rings=2)

    elif "nine_tails" in feats:
        # 9 lush golden sweeping tails arranged in a regal 2-tier peacock arc (Ninetales)
        for i in range(9):
            tier = i % 2
            ang = -1.10 + 2.20 * i / 8.0
            dx = math.sin(ang) * (0.36 if tier == 0 else 0.26)
            dy = math.cos(ang) * (0.42 if tier == 0 else 0.34)
            dz = 0.26 + (0.24 if tier == 1 else 0.06)
            tip = (dx, body_d * 0.72 + dy, base_z + dz)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.72, base_z + 0.04),
                    (dx * 0.50, body_d * 0.72 + dy * 0.45, base_z + dz * 0.45),
                    tip,
                ],
                [(0.042, 0.042), (0.048, 0.048), (0.018, 0.018)],
                segs=6,
                samples=3,
                pal_fn=p_main if tier == 0 else p_hi,
                cap_end=p_flame,
            )
            body.cone((tip[0] * 0.92, tip[1] - 0.02, tip[2] - 0.01), (tip[0] * 1.06, tip[1] + 0.04, tip[2] + 0.06), 0.026, p_flame, segs=5)

    elif "six_tails" in feats:
        # 6 cute curled rust-orange tails fanning upward with coiled tips (Vulpix)
        for i in range(6):
            ang = -0.82 + 1.64 * i / 5.0
            dx = math.sin(ang) * 0.24
            dy = math.cos(ang) * 0.26
            dz = 0.22 + (0.07 if i in (2, 3) else 0.0)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.72, base_z + 0.03),
                    (dx * 0.75, body_d * 0.74 + dy * 0.70, base_z + dz * 0.65),
                    (dx, body_d * 0.74 + dy, base_z + dz),
                    (dx * 0.85, body_d * 0.74 + dy * 0.78, base_z + dz + 0.05),
                ],
                [(0.040, 0.040), (0.048, 0.048), (0.038, 0.038), (0.020, 0.020)],
                segs=6,
                samples=3,
                pal_fn=p_main if i % 2 == 0 else p_hi,
                cap_end=p_hi,
            )

    elif "three_whip_tails" in feats:
        # 3 slender bull whip tails with bushy dark tufts (Tauros)
        for i, ang in enumerate((-0.44, 0.0, 0.44)):
            dx = math.sin(ang) * 0.24
            dy = 0.34
            dz = 0.14 + (0.10 if i == 1 else 0.02)
            tip = (dx, body_d + dy, base_z + dz)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.76, base_z + 0.03),
                    (dx * 0.55, body_d + 0.16, base_z + 0.16),
                    (dx * 1.10, body_d + 0.26, base_z + 0.06),
                    tip,
                ],
                [(0.022, 0.022), (0.016, 0.016), (0.013, 0.013), (0.014, 0.014)],
                segs=6,
                samples=3,
                pal_fn=p_main,
            )
            body.sphere(tip, 0.040, 0.052, 0.040, p_dark, segs=7, rings=4)

    elif "fluffy_tail" in feats:
        # Big plush puffy/curled cream-tipped tail (Eevee, Wartortle, Growlithe, Arcanine)
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.74, base_z + 0.02),
                (0.0, body_d + 0.14, base_z + 0.10),
                (0.0, body_d + 0.24, base_z + 0.26),
                (0.0, body_d + 0.14, base_z + 0.36),
            ],
            [(0.064, 0.064), (0.095, 0.095), (0.112, 0.112), (0.072, 0.072)],
            segs=9,
            samples=3,
            pal_fn=lambda k, _i: p_hi if k >= 5 else p_main,
            cap_start=p_main,
            cap_end=p_hi,
        )
        body.sphere((0.0, body_d + 0.12, base_z + 0.38), 0.076, 0.076, 0.068, p_hi, segs=8, rings=4)

    elif "ribbon_tail" in feats:
        # Long graceful flowing sky-blue ribbon streamer tail (Articuno)
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.74, base_z + 0.02),
                (0.04, body_d + 0.24, base_z - 0.04),
                (-0.05, body_d + 0.52, base_z + 0.04),
                (0.02, body_d + 0.78, base_z + 0.18),
                (0.00, body_d + 0.94, base_z + 0.28),
            ],
            [(0.058, 0.022), (0.068, 0.018), (0.062, 0.016), (0.044, 0.012), (0.014, 0.008)],
            segs=8,
            samples=3,
            pal_fn=lambda k, _i: p_hi if k % 3 == 2 else p_main,
            cap_start=p_main,
            cap_end=p_hi,
        )

    elif "bat_streamers" in feats:
        # Twin slender trailing blue tail-streamers (Zubat)
        for side in (1, -1):
            _catmull_tube(
                body,
                [
                    (0.03 * side, body_d * 0.60, base_z + 0.02),
                    (0.07 * side, body_d + 0.14, base_z - 0.08),
                    (0.10 * side, body_d + 0.26, base_z - 0.18),
                ],
                [(0.026, 0.024), (0.018, 0.016), (0.006, 0.006)],
                segs=5,
                samples=2,
                pal_fn=p_main,
                cap_end=p_dark,
            )

    elif "tail_long" in feats:
        tip_pt = (0.0, body_d + 0.44, base_z + 0.32)
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.74, base_z),
                (0.03, body_d + 0.18, base_z + 0.04),
                (-0.03, body_d + 0.34, base_z + 0.18),
                tip_pt,
            ],
            [(0.075, 0.075), (0.052, 0.052), (0.034, 0.034), (0.020, 0.020)],
            segs=8,
            samples=3,
            pal_fn=p_main,
            cap_start=p_dark,
            cap_end=p_hi,
        )
        # Sculpted tail-tip band collar + spade accent
        body.limb(
            [
                ((0.0, body_d + 0.40, base_z + 0.28), 0.032, 0.032),
                ((0.0, body_d + 0.43, base_z + 0.31), 0.028, 0.028),
            ],
            p_dark,
            segs=7,
        )
        _plate(
            body,
            [
                (0.0, body_d + 0.42, base_z + 0.30),
                (-0.055, body_d + 0.48, base_z + 0.36),
                (0.0, body_d + 0.54, base_z + 0.42),
                (0.055, body_d + 0.48, base_z + 0.36),
            ],
            (0.0, 0.014, 0.010),
            p_hi,
            p_dark,
        )
    elif "tail_curly" in feats:
        curl_tip = (0.0, body_d + 0.06, base_z + 0.34)
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.74, base_z + 0.02),
                (0.0, body_d + 0.18, base_z + 0.12),
                (0.0, body_d + 0.22, base_z + 0.28),
                curl_tip,
            ],
            [(0.072, 0.072), (0.068, 0.068), (0.060, 0.060), (0.044, 0.044)],
            segs=8,
            samples=3,
            pal_fn=p_hi if "neck_frill" in feats else p_main,
            cap_start=p_main,
            cap_end=p_hi,
        )
        # Curled spiral tip swirl crest
        body.sphere((0.0, body_d + 0.04, base_z + 0.34), 0.052, 0.054, 0.048, p_hi, segs=8, rings=4)
        body.cone((0.0, body_d + 0.04, base_z + 0.36), (0.0, body_d - 0.02, base_z + 0.30), 0.026, p_dark, segs=6)
    elif "tail_flame" in feats:
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.76, base_z + 0.03),
                (0.0, body_d + 0.20, base_z + 0.10),
                (0.0, body_d + 0.32, base_z + 0.25),
            ],
            [(0.068, 0.068), (0.048, 0.048), (0.032, 0.032)],
            segs=7,
            samples=3,
            pal_fn=p_main,
            cap_end=p_flame,
        )
        # Multi-layered outer flame tongues + bright inner glowing core
        for ox, oz in ((0.0, 0.24), (0.075, 0.17), (-0.075, 0.17)):
            body.cone((0.0, body_d + 0.31, base_z + 0.24), (ox, body_d + 0.40, base_z + 0.25 + oz), 0.060, p_flame if ox == 0 else p_hi, segs=6)
        body.sphere((0.0, body_d + 0.33, base_z + 0.31), 0.036, 0.036, 0.056, p_hi, segs=7, rings=4)
    elif "tail_fin" in feats:
        _add_fin_blade(
            body,
            (0.0, body_d * 0.78, base_z + 0.02),
            (0.0, body_d + 0.30, base_z + 0.25),
            (0.0, body_d + 0.30, base_z + 0.01),
            (0.0, body_d + 0.14, base_z - 0.02),
            (0.020, 0.0, 0.0),
            p_hi,
            p_dark,
            p_dark,
            ray_count=3,
        )
        _add_fin_blade(
            body,
            (0.0, body_d * 0.78, base_z - 0.01),
            (0.0, body_d + 0.26, base_z - 0.01),
            (0.0, body_d + 0.24, base_z - 0.18),
            (0.0, body_d + 0.10, base_z - 0.06),
            (0.018, 0.0, 0.0),
            p_dark,
            p_hi,
            p_dark,
            ray_count=2,
        )
    elif "tail_spike" in feats:
        body.limb(
            [
                ((0.0, body_d * 0.74, base_z + 0.02), 0.072, 0.072),
                ((0.0, body_d * 0.84, base_z + 0.04), 0.066, 0.066),
            ],
            p_hi,
            segs=7,
        )
        body.cone((0.0, body_d * 0.80, base_z + 0.03), (0.0, body_d + 0.36, base_z + 0.16), 0.068, p_dark, segs=7)
    elif "tail_multi" in feats:
        for i, ang in enumerate((-0.52, -0.26, 0.0, 0.26, 0.52)):
            dx = math.sin(ang) * 0.34
            dy = math.cos(ang) * 0.38
            tip = (dx, body_d * 0.74 + dy, base_z + 0.32 + (i % 2) * 0.07)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.72, base_z + 0.04),
                    (dx * 0.55, body_d * 0.74 + dy * 0.50, base_z + 0.18),
                    tip,
                ],
                [(0.048, 0.048), (0.052, 0.052), (0.024, 0.024)],
                segs=6,
                samples=3,
                pal_fn=p_main if i % 2 == 0 else p_hi,
                cap_end=p_flame,
            )
            body.sphere(tip, 0.028, 0.028, 0.028, p_flame if i % 2 == 0 else p_hi, segs=6, rings=3)
    elif "tail_leaf" in feats:
        _plate(
            body,
            [
                (0.0, body_d * 0.76, base_z + 0.02),
                (-0.15, body_d + 0.22, base_z + 0.16),
                (0.0, body_d + 0.34, base_z + 0.26),
                (0.15, body_d + 0.22, base_z + 0.16),
            ],
            (0.0, 0.020, 0.014),
            p_hi,
            p_dark,
        )
        body.limb(
            [((0.0, body_d * 0.76, base_z + 0.02), 0.014, 0.014), ((0.0, body_d + 0.32, base_z + 0.24), 0.006, 0.006)],
            p_dark,
            segs=5,
        )
    else:
        body.cone((0.0, body_d * 0.74, base_z), (0.0, body_d + 0.18, base_z + 0.06), 0.055, p_dark, segs=6)


def _add_back_and_special(
    body: core.Part,
    pal: dict[str, str],
    torso_mid_z: float,
    torso_top_z: float,
    body_r: float,
    feats: set[str],
    back_y: float | None = None,
    head_c: tuple[float, float, float] | None = None,
    head_s: tuple[float, float, float] | None = None,
    btype: str = "biped",
):
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_leaf = _pal_get(pal, "leaf", "hi", "accent")
    by = back_y if back_y is not None else body_r * 0.76

    body.tag = "body"
    if "shell_back" in feats:
        shell_sec = core.Sec(
            [
                (torso_mid_z - body_r * 0.85, by * 0.65, body_r * 0.86, body_r * 0.48, body_r * 0.78),
                (torso_mid_z, by * 0.70, body_r * 1.06, body_r * 0.56, body_r * 0.96),
                (torso_mid_z + body_r * 0.85, by * 0.65, body_r * 0.76, body_r * 0.42, body_r * 0.68),
            ],
            pf=0.95,
            pb=1.0,
        )
        body.loft([shell_sec.ring(z, 12) for z in shell_sec.z], p_dark, cap_start=p_hi, cap_end=p_hi)
        # Beveled shell rim & dorsal carapace scute ridges
        rim_sec = core.Sec(
            [
                (torso_mid_z - body_r * 0.88, by * 0.64, body_r * 0.92, body_r * 0.50, body_r * 0.82),
                (torso_mid_z - body_r * 0.76, by * 0.66, body_r * 0.96, body_r * 0.52, body_r * 0.86),
            ],
            pf=0.95,
            pb=1.0,
        )
        body.loft([rim_sec.ring(z, 12) for z in rim_sec.z], p_hi)
        for sz in (torso_mid_z - body_r * 0.32, torso_mid_z + body_r * 0.24):
            body.box((0.0, by * 0.68 + body_r * 0.84, sz), body_r * 0.92, 0.028, 0.022, p_hi)

    if "shell_spiral" in feats:
        body.sphere((0.0, by * 0.85, torso_mid_z + 0.06), body_r * 0.92, body_r * 0.92, body_r * 0.92, p_hi, segs=12, rings=6)
        body.cone((0.12, by * 0.90, torso_mid_z + 0.06), (0.28, by * 0.90, torso_mid_z + 0.10), 0.10, p_dark, segs=6)
        # Spiral ridge ribs across fossil shell
        for a_deg in (-35, 0, 35):
            a = math.radians(a_deg)
            body.box((0.0, by * 0.85 + math.cos(a) * body_r * 0.86, torso_mid_z + 0.06 + math.sin(a) * body_r * 0.86), body_r * 1.12, 0.024, 0.020, p_dark)

    if "bulb_back" in feats:
        bulb_sec = core.Sec(
            [
                (torso_top_z - 0.04, by * 0.60, body_r * 0.74, body_r * 0.72, body_r * 0.74),
                (torso_top_z + 0.08, by * 0.62, body_r * 0.90, body_r * 0.88, body_r * 0.90),
                (torso_top_z + 0.22, by * 0.64, body_r * 0.46, body_r * 0.44, body_r * 0.46),
            ],
            pf=0.9,
            pb=0.9,
        )
        body.loft([bulb_sec.ring(z, 10) for z in bulb_sec.z], p_leaf, cap_start=p_dark, cap_end=p_leaf)
        body.cone((0.0, by * 0.64, torso_top_z + 0.20), (0.0, by * 0.68, torso_top_z + 0.36), 0.065, p_leaf, segs=6)

    if "flower_back" in feats:
        cx, cy, cz = 0.0, by * 0.55 if btype == "quadruped" else 0.02, torso_top_z + 0.06
        for i in range(5):
            a = math.radians(i * 72)
            ca, sa = math.cos(a), math.sin(a)
            _plate(
                body,
                [
                    (cx, cy, cz),
                    (cx + ca * 0.18 - sa * 0.07, cy + sa * 0.16 + ca * 0.06, cz + 0.07),
                    (cx + ca * 0.32, cy + sa * 0.28, cz + 0.05),
                    (cx + ca * 0.18 + sa * 0.07, cy + sa * 0.16 - ca * 0.06, cz + 0.07),
                ],
                (0.0, 0.0, 0.022),
                p_leaf,
                p_dark,
            )
        body.sphere((cx, cy, cz + 0.04), 0.075, 0.075, 0.05, p_hi, segs=8, rings=4)

    if "mushroom_caps" in feats:
        for ox in (0.14, -0.14):
            body.cone((ox, by * 0.45, torso_top_z - 0.02), (ox, by * 0.45, torso_top_z + 0.08), 0.05, p_hi, segs=6, r_tip=0.04)
            body.sphere((ox, by * 0.45, torso_top_z + 0.11), 0.135, 0.135, 0.085, p_dark, segs=10, rings=5)
            body.sphere((ox + 0.03 * (1 if ox > 0 else -1), by * 0.42, torso_top_z + 0.16), 0.045, 0.045, 0.025, p_hi, segs=6, rings=3)

    if "dorsal_spikes" in feats and btype != "serpent":
        for sz in (torso_top_z - 0.02, torso_mid_z + 0.04, torso_mid_z - 0.10):
            body.cone((0.0, by * 0.80, sz), (0.0, by * 1.24, sz + 0.08), 0.052, p_dark, segs=6)

    if "neck_frill" in feats and btype != "serpent":
        # Lush layered mane/ruff anchored between neck collar and chest (never floating spikes!)
        if head_c is not None and head_s is not None:
            nx, ny, nz = _neck_target(head_c, head_s)
        else:
            nx, ny, nz = 0.0, -0.04, torso_top_z + 0.06
        if btype == "quadruped":
            # Full swept chest ruff + flared cheek/neck lion mane tufts (no chin-pillow look)
            body.sphere((nx, ny + 0.03, nz - 0.11), body_r * 0.44, body_r * 0.32, 0.10, p_hi, segs=8, rings=4)
            for side in (1, -1):
                for dz, dy, dx, rad in ((0.02, 0.08, 0.22, 0.058), (-0.06, 0.04, 0.24, 0.056), (0.06, 0.16, 0.16, 0.052)):
                    body.cone((nx + 0.06 * side, ny + 0.04, nz + dz - 0.02), (nx + dx * side, ny + dy, nz + dz + 0.05), rad, p_hi, segs=5)
            for ox, dz in ((0.0, 0.06), (0.08, 0.03), (-0.08, 0.03)):
                body.cone((nx + ox, ny + 0.08, nz + dz), (nx + ox * 1.2, ny + 0.24, nz + dz + 0.08), 0.054, p_hi, segs=5)
        else:
            # Chest-ruff collar ring seating the mane cleanly against neck
            body.sphere((nx, ny + 0.02, nz - 0.03), body_r * 0.54, body_r * 0.44, 0.065, p_hi, segs=10, rings=4)
            for i in range(10):
                a = math.radians(i * 36)
                ca, sa = math.cos(a), math.sin(a)
                body.cone(
                    (nx + ca * body_r * 0.42, ny + sa * body_r * 0.36, nz - 0.02),
                    (nx + ca * (body_r * 0.78 + 0.08), ny + sa * (body_r * 0.68 + 0.08), nz + 0.02),
                    0.048,
                    p_hi if i % 2 == 0 else p_dark,
                    segs=5,
                )

    if "magnets" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sx = (body_r + 0.06) * side
            body.box((sx, -0.02, torso_mid_z + 0.08), 0.12, 0.046, 0.044, p_hi)
            body.box((sx, -0.02, torso_mid_z - 0.06), 0.12, 0.046, 0.044, p_hi)
            body.box(((body_r + 0.01) * side, -0.02, torso_mid_z + 0.01), 0.046, 0.046, 0.18, p_hi)
            body.box(((body_r + 0.12) * side, -0.02, torso_mid_z + 0.08), 0.045, 0.048, 0.046, p_dark)
            body.box(((body_r + 0.12) * side, -0.02, torso_mid_z - 0.06), 0.045, 0.048, 0.046, p_dark)

    if "gas_mine" in feats:
        # Koffing/Weezing cratered exhaust nozzles studded around the purple mine sphere
        p_crater = _pal_dark_contrast(pal, "dark", "inner")
        for a_deg, z_off in ((35, 0.08), (145, 0.08), (90, -0.10), (220, 0.02), (320, 0.02)):
            a = math.radians(a_deg)
            nx = math.cos(a) * (body_r * 0.88)
            ny = 0.03 + math.sin(a) * (body_r * 0.80)
            nz = torso_mid_z + z_off
            dir_v = Vector((nx, ny - 0.03, z_off)).normalized()
            p0 = Vector((nx, ny, nz))
            p1 = p0 + dir_v * 0.065
            body.limb([(p0, 0.048, 0.048), (p1, 0.056, 0.056)], p_main, segs=8, cap_end=p_crater)
            body.sphere(p1 + dir_v * 0.004, 0.034, 0.034, 0.022, p_crater, segs=7, rings=3)

    if "twin_mine" in feats:
        # Weezing's linked secondary purple gas sphere fused by a thick neck bridge
        p_crater = _pal_dark_contrast(pal, "dark", "inner")
        sec_r = body_r * 0.72
        sec_c = (-body_r * 1.18, 0.05, torso_mid_z - 0.08)
        body.limb(
            [((0.0, 0.03, torso_mid_z), body_r * 0.48, body_r * 0.48), (sec_c, sec_r * 0.56, sec_r * 0.56)],
            p_main,
            segs=8,
        )
        body.sphere(sec_c, sec_r, sec_r, sec_r, p_main, segs=12, rings=6)
        # Subtle brow ridge & 3 exhaust nozzles on the secondary head
        body.sphere((sec_c[0], sec_c[1] - sec_r * 0.78, sec_c[2] + 0.03), sec_r * 0.48, 0.024, 0.028, p_dark, segs=6, rings=3)
        for dx, dy, dz in ((-sec_r * 0.82, -0.02, 0.06), (0.0, 0.04, sec_r * 0.88), (-sec_r * 0.50, 0.06, -sec_r * 0.70)):
            p0 = Vector((sec_c[0] + dx, sec_c[1] + dy, sec_c[2] + dz))
            d_v = Vector((dx, dy, dz)).normalized()
            p1 = p0 + d_v * 0.052
            body.limb([(p0, 0.036, 0.036), (p1, 0.042, 0.042)], p_main, segs=7, cap_end=p_crater)

    if "gas_halo" in feats:
        for a_deg in (25, 75, 125, 175, 225, 275, 325):
            a = math.radians(a_deg)
            gx = math.cos(a) * (body_r * 0.92)
            gz = torso_mid_z + 0.05 + math.sin(a) * (body_r * 0.88)
            body.sphere((gx, 0.10, gz), 0.075, 0.065, 0.085, p_dark if a_deg % 2 == 0 else p_hi, segs=7, rings=4)

    if "big_mushroom" in feats:
        # Huge dome-shaped crimson mushroom cap covering Parasect's back + cream spots
        cap_c = (0.0, by * 0.42, torso_top_z + 0.06)
        body.sphere(cap_c, body_r * 1.48, body_r * 1.44, body_r * 0.96, p_dark, segs=14, rings=6)
        for sx, sy, sz, sr in (
            (0.0, -body_r * 0.55, 0.19, 0.058),
            (0.18, -0.05, 0.16, 0.054),
            (-0.18, -0.05, 0.16, 0.054),
            (0.12, 0.18, 0.14, 0.050),
            (-0.12, 0.18, 0.14, 0.050),
        ):
            body.sphere((cap_c[0] + sx, cap_c[1] + sy, cap_c[2] + sz), sr, sr, sr * 0.55, p_hi, segs=7, rings=3)

    if "horse_flame" in feats:
        # Blazing flame mane flowing from crown down neck & spine + flame fetlocks on all 4 hooves
        p_fl = _pal_get(pal, "flame", "dark", "hi")
        if head_c is not None and head_s is not None:
            hz_fl = head_c[2] + 0.16 * head_s[2]
            hy_fl = head_c[1] + 0.04 * head_s[1]
        else:
            hz_fl, hy_fl = torso_top_z + 0.20, -0.10
        for i in range(6):
            frac = i / 5.0
            fy = hy_fl + frac * (by + 0.18)
            fz = hz_fl * (1.0 - frac) + (torso_top_z + 0.04) * frac
            body.cone((0.0, fy, fz - 0.02), (0.0, fy + 0.09, fz + 0.18 - frac * 0.04), 0.068 - frac * 0.015, p_fl if i % 2 == 0 else p_hi, segs=6)
        for side in (1, -1):
            for ly in (-body_r * 0.77, body_r * 1.22):
                body.cone((body_r * 0.76 * side, ly + 0.03, 0.08), (body_r * 0.84 * side, ly + 0.10, 0.20), 0.042, p_fl, segs=5)

    if "flames" in feats:
        for i, (oy, oz) in enumerate(((0.08, torso_top_z + 0.12), (0.18, torso_top_z + 0.04), (0.22, torso_mid_z))):
            body.cone((0.0, oy, oz), (0.0, oy + 0.10, oz + 0.22), 0.072 - i * 0.01, p_hi if i % 2 == 0 else p_dark, segs=6)

    if "electric_spikes" in feats:
        for side in (1, -1):
            for oz in (torso_mid_z + 0.10, torso_mid_z - 0.04):
                body.cone((body_r * 0.72 * side, 0.04, oz), ((body_r + 0.24) * side, 0.12, oz + 0.10), 0.046, p_hi, segs=4)

    if "poliwag_swirl" in feats:
        # Flush white belly disc + Archimedean dark spiral swirl on front torso
        p_disc = _pal_light_contrast(pal, "hi", "_white")
        p_swirl = _pal_dark_contrast(pal, "swirl", "dark", "horn")
        sy = -body_r * 0.84
        sz = torso_mid_z - 0.01
        r_disc = body_r * 0.62
        body.sphere((0.0, sy + 0.02, sz), r_disc, 0.042, r_disc * 0.94, p_disc, segs=12, rings=5)
        sw_pts = []
        steps = 22
        for k in range(steps):
            ang = 0.3 + 2.15 * 2.0 * math.pi * k / (steps - 1)
            rad = r_disc * 0.76 * (k / (steps - 1))
            sw_pts.append(((math.cos(ang) * rad, sy - 0.024, sz + math.sin(ang) * rad * 0.92), 0.010, 0.008))
        body.limb(sw_pts, p_swirl, segs=5, cap_start=p_swirl, cap_end=p_swirl)

    if "egg_pouch" in feats:
        # Chansey front belly pocket pouch cradling an oval white egg
        p_egg = _pal_light_contrast(pal, "hi", "horn", "_white")
        py = -body_r * 0.84
        pz = torso_mid_z - 0.05
        body.sphere((0.0, py - 0.02, pz + 0.03), 0.072, 0.062, 0.092, p_egg, segs=10, rings=5)
        body.sphere((0.0, py - 0.01, pz - 0.03), 0.105, 0.076, 0.055, p_dark, segs=10, rings=4)

    if "baby_pouch" in feats:
        # Kangaskhan front pouch with miniature joey peeking cleanly out below chest/waist
        py = -body_r * 0.82
        pz = torso_mid_z - 0.05
        body.sphere((0.0, py - 0.01, pz - 0.03), 0.118, 0.076, 0.062, p_hi, segs=10, rings=4)
        # Cute joey head, ears, tiny eye dots & paws
        body.sphere((0.0, py - 0.03, pz + 0.055), 0.064, 0.058, 0.062, p_main, segs=8, rings=4)
        for s in (1, -1):
            body.cone((0.038 * s, py - 0.02, pz + 0.105), (0.068 * s, py - 0.01, pz + 0.155), 0.024, p_main, segs=5)
            body.sphere((0.022 * s, py - 0.084, pz + 0.065), 0.009, 0.008, 0.010, p_dark, segs=5, rings=2)
            body.sphere((0.052 * s, py - 0.072, pz + 0.015), 0.022, 0.028, 0.018, p_main, segs=6, rings=3)

    if "mime_suit" in feats:
        # Crimson spherical shoulder pauldrons, ruffled collar & chest discs (Mr. Mime)
        p_btn = _pal_get(pal, "horn", "dark", "_pink")
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            body.sphere((body_r * 0.96 * side, 0.0, torso_top_z + 0.02), 0.078, 0.074, 0.078, p_btn, segs=9, rings=5)
        body.tag = "body"
        body.sphere((0.0, -body_r * 0.78, torso_mid_z + 0.02), 0.044, 0.022, 0.044, p_btn, segs=8, rings=4)
        body.sphere((0.0, -body_r * 0.76, torso_mid_z - 0.09), 0.036, 0.020, 0.036, p_btn, segs=8, rings=4)

    if "star_points" in feats:
        for i in range(5):
            a = math.radians(90 + i * 72)
            body.cone((0.0, 0.06, torso_mid_z + 0.06), (math.cos(a) * 0.42, 0.06, torso_mid_z + 0.06 + math.sin(a) * 0.42), 0.090, p_main if i % 2 == 0 else p_hi, segs=4)
        body.sphere((0.0, -0.05, torso_mid_z + 0.04), 0.075, 0.045, 0.075, p_dark, segs=8, rings=4)

    if "egg_cluster" in feats:
        for ox, oy, oz in ((0.20, -0.05, 0.13), (-0.20, -0.05, 0.13), (0.16, 0.15, 0.12), (-0.16, 0.15, 0.12), (0.0, 0.20, 0.15)):
            body.sphere((ox, oy, oz), 0.10, 0.10, 0.13, p_hi if ox >= 0 else p_main, segs=9, rings=5)

    if "palm_crown" in feats and btype != "exeggutor":
        # Start strictly at crown_z and arch outward & upward (NEVER dipping in front of Joe's eyes/face!)
        cz = (head_c[2] + 0.16 * head_s[2]) if (head_c is not None and head_s is not None) else (torso_top_z + 0.16)
        for i in range(6):
            a = math.radians(i * 60)
            ca, sa = math.cos(a), math.sin(a)
            _plate(
                body,
                [
                    (0.0, 0.0, cz),
                    (ca * 0.20 - sa * 0.055, sa * 0.20 + ca * 0.055, cz + 0.14),
                    (ca * 0.44, sa * 0.44, cz + 0.06),
                    (ca * 0.20 + sa * 0.055, sa * 0.20 - ca * 0.055, cz + 0.14),
                ],
                (0.0, 0.0, 0.020),
                p_leaf,
                p_dark,
            )


def _add_surface_accents(
    body: core.Part,
    pal: dict[str, str],
    btype: str,
    torso_mid_z: float,
    torso_top_z: float,
    body_r: float,
    feats: set[str],
    y_chest: float | None = None,
    y_rump: float | None = None,
):
    """Tasteful flush anatomical surface details (tiger stripes, belly stripe plates, insect carapace ridges)."""
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    body.tag = "body"

    if btype == "quadruped" and y_chest is not None and y_rump is not None:
        if "tiger_stripes" in feats:
            # Sleek flush dark tiger stripes wrapping smoothly across quadruped back & flanks (NO floating bricks!)
            p_str = _pal_dark_contrast(pal, "dark")
            for frac in (0.24, 0.48, 0.72):
                sy = y_chest + (y_rump - y_chest) * frac
                r_band = body_r * (0.86 if abs(frac - 0.5) < 0.1 else 0.90)
                pts_s = []
                for k in range(9):
                    ang = math.radians(-115 + 230 * k / 8.0)
                    pts_s.append(((math.sin(ang) * r_band * 0.95, sy, torso_mid_z + math.cos(ang) * r_band * 0.94), 0.016, 0.020))
                body.limb(pts_s, p_str, segs=5, cap_start=p_str, cap_end=p_str)
        if "belly_plates" in feats:
            for frac in (0.24, 0.50, 0.76):
                sy = y_chest + (y_rump - y_chest) * frac
                body.box((0.0, sy, torso_mid_z - body_r * 0.80), body_r * 0.74, 0.068, 0.022, p_hi)

    elif btype in ("biped", "humanoid"):
        if "tiger_stripes" in feats:
            # Electabuzz-style sleek flush black lightning-tiger bands across chest & waist
            p_str = _pal_dark_contrast(pal, "dark")
            for bz in (torso_mid_z + 0.04, torso_mid_z - 0.06):
                pts_s = []
                for k in range(9):
                    ang = math.radians(-70 + 140 * k / 8.0)
                    zig = 0.022 if k % 2 else -0.022
                    pts_s.append(((math.sin(ang) * body_r * 0.92, -math.cos(ang) * body_r * 0.88, bz + zig), 0.016, 0.016))
                body.limb(pts_s, p_str, segs=5, cap_start=p_str, cap_end=p_str)
        elif "belly_plates" in feats:
            for frac in (0.22, 0.48, 0.74):
                bz = torso_mid_z + (torso_top_z - torso_mid_z) * (frac - 0.35)
                body.box((0.0, -body_r * 0.80, bz), body_r * 0.76, 0.028, 0.032, p_hi)

    elif btype == "insect" and "mound_base" not in feats:
        # Chitinous dorsal carapace ridge bands wrapping thorax & abdomen
        for frac in (0.25, 0.52, 0.78):
            cz = torso_mid_z + (torso_top_z - torso_mid_z) * (frac - 0.40)
            body.box((0.0, body_r * 0.74, cz), body_r * 1.18, 0.050, 0.024, p_dark)

    elif btype == "shell" and "mound_base" not in feats:
        # Chitinous ribbed shell rim & dorsal ridge bands
        for frac in (0.25, 0.65):
            cz = torso_mid_z + (torso_top_z - torso_mid_z) * (frac - 0.35)
            body.box((0.0, body_r * 0.72, cz), body_r * 1.16, 0.048, 0.024, p_hi)


def _add_sculpted_hand(
    body: core.Part,
    wr: tuple[float, float, float],
    side: int,
    radius: float,
    pal_cuff: str,
    pal_hand: str,
    pal_tip: str,
    is_heavy: bool = False,
    has_claws: bool = False,
):
    """Sculpted wrist-cuffed hand with palm, opposable thumb, and 3 articulated finger/claw tips."""
    wx, wy, wz = wr
    # 1) Beveled wrist cuff ring
    body.limb(
        [
            ((wx - 0.008 * side, wy + 0.014, wz + 0.006), radius * 1.14, radius * 1.14),
            ((wx, wy, wz), radius * 1.24, radius * 1.20),
            ((wx + 0.008 * side, wy - 0.012, wz - 0.006), radius * 1.05, radius * 1.05),
        ],
        pal_cuff,
        segs=7,
    )
    # 2) Sculpted beveled palm extending forward (-Y)
    p1 = (wx + 0.014 * side, wy - radius * 0.85, wz - radius * 0.15)
    p2 = (wx + 0.022 * side, wy - radius * 1.65, wz - radius * 0.28)
    body.limb(
        [
            (wr, radius * 0.96, radius * 0.84),
            (p1, radius * (1.28 if is_heavy else 1.18), radius * (1.02 if is_heavy else 0.86)),
            (p2, radius * (1.08 if is_heavy else 0.96), radius * (0.86 if is_heavy else 0.72)),
        ],
        pal_hand,
        segs=7,
        cap_start=pal_hand,
        cap_end=pal_hand,
    )
    # 3) Opposable thumb on inner (-side) palm edge
    th_base = (p1[0] - radius * 0.92 * side, p1[1] + radius * 0.10, p1[2] + radius * 0.24)
    th_tip = (p1[0] - radius * 1.48 * side, p1[1] - radius * 0.58, p1[2] + radius * 0.12)
    body.limb(
        [(th_base, radius * 0.42, radius * 0.42), (th_tip, radius * 0.26, radius * 0.26)],
        pal_hand,
        segs=5,
        cap_end=pal_tip if has_claws else pal_hand,
    )
    # 4) Three articulated fingers (with tapered claw tips when clawed or knuckle pads on heavy fists)
    for idx, off in enumerate((-0.68, 0.0, 0.68)):
        fx = p2[0] + off * radius * 0.68
        fy = p2[1] - radius * 0.15
        fz = p2[2] + (0.14 if idx == 1 else -0.06) * radius
        mid_f = (fx + 0.008 * side, fy - radius * 0.62, fz - radius * 0.26)
        tip_f = (fx + 0.012 * side, fy - radius * (1.18 if has_claws else 0.96), fz - radius * (0.58 if has_claws else 0.44))
        body.limb(
            [
                ((fx, fy, fz), radius * 0.36, radius * 0.36),
                (mid_f, radius * 0.30, radius * 0.30),
            ],
            pal_hand,
            segs=5,
            cap_end=pal_hand,
        )
        body.limb(
            [
                (mid_f, radius * 0.28, radius * 0.28),
                (tip_f, radius * (0.09 if has_claws else 0.22), radius * (0.09 if has_claws else 0.22)),
            ],
            pal_tip if (has_claws or is_heavy) else pal_hand,
            segs=5,
            cap_end=pal_tip if (has_claws or is_heavy) else pal_hand,
        )


def _add_arms(body: core.Part, pal: dict[str, str], shoulder_x: float, shoulder_z: float, feats: set[str]):
    """2-segment articulated arms anchored cleanly inside shoulder sockets with sculpted hands."""
    if "no_arms" in feats:
        return
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = (shoulder_x * 0.84 * side, 0.0, shoulder_z)

        if "haunter_hands" in feats:
            # Detached floating 3-fingered clawed ghost hands hovering cleanly beside torso (zero arm tubes!)
            wr = ((shoulder_x + 0.19) * side, -0.15, shoulder_z - 0.04)
            body.limb(
                [
                    ((wr[0] - 0.015 * side, wr[1] + 0.05, wr[2] + 0.01), 0.026, 0.026),
                    (wr, 0.048, 0.044),
                ],
                p_dark,
                segs=6,
                cap_start=p_dark,
            )
            _add_sculpted_hand(body, wr, side, 0.044, p_dark, p_main, p_hi, is_heavy=False, has_claws=True)

        elif "arms_lance" in feats:
            # Beedrill twin big white cone lance-drills on slender jointed arms
            p_lance = _pal_light_contrast(pal, "horn", "hi", "_white")
            el = ((shoulder_x + 0.11) * side, -0.02, shoulder_z - 0.03)
            wr = ((shoulder_x + 0.15) * side, -0.13, shoulder_z - 0.02)
            body.limb([(sh, 0.036, 0.036), (el, 0.030, 0.030), (wr, 0.034, 0.034)], p_main, segs=7, cap_start=p_main, cap_end=p_dark)
            body.sphere(wr, 0.046, 0.046, 0.046, p_dark, segs=7, rings=3)
            body.cone(wr, ((shoulder_x + 0.24) * side, -0.44, shoulder_z - 0.08), 0.072, p_lance, segs=9)

        elif "arms_leek" in feats:
            # Farfetch'd feathered wing-arms where one wing holds a green-and-white spring onion leek
            p_wing = _pal_get(pal, "wing", "hi", "main")
            p_leek = _pal_get(pal, "leek", "leaf", "hi", "_green")
            p_bulb = _pal_get(pal, "wing", "horn", "_white")
            el = ((shoulder_x + 0.16) * side, 0.02, shoulder_z + 0.01)
            wr = ((shoulder_x + 0.25) * side, -0.12, shoulder_z - 0.04)
            body.limb([(sh, 0.044, 0.038), (el, 0.038, 0.032), (wr, 0.028, 0.024)], p_main, segs=7, cap_start=p_main, cap_end=p_wing)
            _plate(
                body,
                [sh, el, wr, ((shoulder_x + 0.18) * side, 0.12, shoulder_z - 0.14), (shoulder_x * 0.72 * side, 0.10, shoulder_z - 0.14)],
                (0.0, 0.016, -0.008),
                p_main,
                p_wing,
            )
            if side == 1:
                b_pt = ((shoulder_x + 0.20) * side, -0.16, shoulder_z - 0.12)
                t_pt = ((shoulder_x + 0.28) * side, -0.32, shoulder_z + 0.24)
                body.limb([(b_pt, 0.024, 0.024), (wr, 0.020, 0.020)], p_bulb, segs=7, cap_start=p_bulb)
                body.limb([(wr, 0.019, 0.019), (t_pt, 0.017, 0.017)], p_leek, segs=7, cap_end=p_leek)
                for ox in (-0.035, 0.035):
                    _plate(
                        body,
                        [t_pt, (t_pt[0] + ox, t_pt[1] - 0.05, t_pt[2] + 0.11), (t_pt[0] + ox * 0.3, t_pt[1] + 0.02, t_pt[2] + 0.08)],
                        (0.0, 0.010, 0.0),
                        p_leek,
                        p_leek,
                    )

        elif "arms_pendulum" in feats:
            # Hypno arms + gleaming swinging ring pendulum
            p_pend = _pal_get(pal, "hi", "horn", "_gold")
            el = ((shoulder_x + 0.11) * side, -0.01, shoulder_z - 0.07)
            wr = ((shoulder_x + 0.16) * side, -0.17, shoulder_z - 0.01)
            body.limb([(sh, 0.050, 0.050), (el, 0.042, 0.042), (wr, 0.038, 0.038)], p_main, segs=8, cap_start=p_main, cap_end=p_main)
            _add_sculpted_hand(body, wr, side, 0.035, p_hi, p_main, p_horn, is_heavy=False, has_claws=False)
            if side == 1:
                cord_bot = (wr[0] + 0.02, wr[1] - 0.04, wr[2] - 0.22)
                body.limb([((wr[0] + 0.01, wr[1] - 0.03, wr[2] - 0.01), 0.006, 0.006), (cord_bot, 0.006, 0.006)], p_pend, segs=4)
                ring_pts = []
                for k in range(13):
                    a = 2.0 * math.pi * k / 12.0
                    ring_pts.append(((cord_bot[0] + math.cos(a) * 0.052, cord_bot[1], cord_bot[2] - 0.052 + math.sin(a) * 0.052), 0.010, 0.010))
                body.limb(ring_pts, p_pend, segs=5)

        elif "spring_limbs" in feats:
            # Hitmonlee spring-coiled brown arms
            el = ((shoulder_x + 0.11) * side, 0.01, shoulder_z - 0.06)
            wr = ((shoulder_x + 0.16) * side, -0.12, shoulder_z - 0.04)
            body.limb([(sh, 0.048, 0.048), (el, 0.038, 0.038)], p_main, segs=7, cap_start=p_main)
            for i in range(5):
                frac = i / 4.0
                px = el[0] * (1.0 - frac) + wr[0] * frac
                py = el[1] * (1.0 - frac) + wr[1] * frac
                pz = el[2] * (1.0 - frac) + wr[2] * frac
                rad = 0.044 if i % 2 == 0 else 0.028
                body.sphere((px, py, pz), rad, rad, rad, p_main if i % 2 == 0 else p_dark, segs=7, rings=3)
            _add_sculpted_hand(body, wr, side, 0.034, p_hi, p_main, p_horn, is_heavy=False, has_claws=False)

        elif "arms_boxing" in feats:
            p_glove = _pal_get(pal, "glove") if "glove" in pal else (p_hi if "poliwag_swirl" in feats else p_dark)
            p_cuff = p_main if ("poliwag_swirl" in feats and "glove" not in pal) else p_hi
            el = ((shoulder_x + 0.11) * side, 0.02, shoulder_z - 0.08)
            wr = ((shoulder_x + 0.16) * side, -0.14, shoulder_z - 0.02)
            body.limb([(sh, 0.055, 0.055), (el, 0.048, 0.048), (wr, 0.045, 0.045)], p_main, segs=8, cap_start=p_main)
            # Sculpted wrist-cuffed boxing glove + thumb pad
            body.limb([(wr, 0.056, 0.056), (((shoulder_x + 0.17) * side, -0.16, shoulder_z - 0.02), 0.052, 0.052)], p_cuff, segs=8)
            glove_c = ((shoulder_x + 0.18) * side, -0.21, shoulder_z - 0.02)
            body.limb(
                [
                    (((shoulder_x + 0.17) * side, -0.16, shoulder_z - 0.02), 0.068, 0.064),
                    (glove_c, 0.088, 0.080),
                    (((shoulder_x + 0.19) * side, -0.27, shoulder_z - 0.03), 0.062, 0.056),
                ],
                p_glove,
                segs=8,
                cap_start=p_glove,
                cap_end=p_glove,
            )
            body.sphere(((shoulder_x + 0.12) * side, -0.21, shoulder_z + 0.03), 0.034, 0.046, 0.034, p_glove, segs=6, rings=3)

        elif "arms_pincer" in feats:
            el = ((shoulder_x + 0.12) * side, -0.02, shoulder_z + 0.02)
            wr = ((shoulder_x + 0.18) * side, -0.14, shoulder_z + 0.08)
            body.limb([(sh, 0.052, 0.052), (el, 0.045, 0.045), (wr, 0.048, 0.048)], p_main, segs=8, cap_start=p_main)
            body.limb([(el, 0.052, 0.052), (wr, 0.056, 0.056)], p_dark, segs=7)
            # Dual-jaw articulated pincer + serrated inner ridge
            body.cone(wr, ((shoulder_x + 0.28) * side, -0.28, shoulder_z + 0.16), 0.054, p_hi, segs=6)
            body.cone(wr, ((shoulder_x + 0.25) * side, -0.28, shoulder_z + 0.04), 0.042, p_dark, segs=6)
            body.cone(((shoulder_x + 0.22) * side, -0.20, shoulder_z + 0.12), ((shoulder_x + 0.21) * side, -0.21, shoulder_z + 0.08), 0.014, p_horn, segs=4)

        elif "arms_scythe" in feats:
            el = ((shoulder_x + 0.12) * side, -0.02, shoulder_z + 0.02)
            wr = ((shoulder_x + 0.18) * side, -0.12, shoulder_z - 0.04)
            body.limb([(sh, 0.048, 0.048), (el, 0.042, 0.042), (wr, 0.040, 0.040)], p_main, segs=7, cap_start=p_main)
            body.sphere(wr, 0.046, 0.046, 0.046, p_dark, segs=6, rings=3)
            _plate(
                body,
                [
                    wr,
                    ((shoulder_x + 0.26) * side, -0.22, shoulder_z - 0.10),
                    ((shoulder_x + 0.22) * side, -0.36, shoulder_z - 0.24),
                    ((shoulder_x + 0.16) * side, -0.20, shoulder_z - 0.16),
                ],
                (0.016 * side, 0.0, 0.0),
                p_horn,
                p_dark,
            )

        elif "arms_spoon" in feats:
            p_armor = _pal_get(pal, "armor", "dark")
            p_spoon = _pal_get(pal, "spoon", "hi", "_white")
            body.sphere((shoulder_x * 0.88 * side, 0.0, shoulder_z + 0.01), 0.072, 0.068, 0.068, p_armor, segs=8, rings=4)
            el = ((shoulder_x + 0.10) * side, 0.00, shoulder_z - 0.07)
            wr = ((shoulder_x + 0.14) * side, -0.14, shoulder_z - 0.03)
            body.limb([(sh, 0.050, 0.050), (el, 0.042, 0.042), (wr, 0.040, 0.040)], p_main, segs=7, cap_start=p_armor, cap_end=p_armor)
            _add_sculpted_hand(body, wr, side, 0.034, p_armor, p_main, p_horn, is_heavy=False, has_claws=False)
            if side == 1:
                body.cone(wr, ((shoulder_x + 0.20) * side, -0.26, shoulder_z + 0.12), 0.013, p_spoon, segs=6, r_tip=0.013)
                body.sphere(((shoulder_x + 0.20) * side, -0.27, shoulder_z + 0.14), 0.034, 0.020, 0.042, p_spoon, segs=7, rings=4)

        elif "bone_club" in feats:
            el = ((shoulder_x + 0.10) * side, 0.00, shoulder_z - 0.07)
            wr = ((shoulder_x + 0.15) * side, -0.14, shoulder_z - 0.03)
            body.limb([(sh, 0.050, 0.050), (el, 0.042, 0.042), (wr, 0.040, 0.040)], p_main, segs=7, cap_start=p_main, cap_end=p_dark)
            _add_sculpted_hand(body, wr, side, 0.035, p_hi, p_dark, p_horn, is_heavy=False, has_claws=True)
            if side == 1:
                b_bot = ((shoulder_x + 0.12) * side, -0.10, shoulder_z - 0.11)
                b_top = ((shoulder_x + 0.22) * side, -0.29, shoulder_z + 0.17)
                body.cone(b_bot, b_top, 0.022, p_horn, segs=7, r_tip=0.022)
                for ox in (-0.022, 0.022):
                    body.sphere((b_top[0] + ox, b_top[1], b_top[2] + 0.01), 0.028, 0.028, 0.028, p_horn, segs=6, rings=3)
                    body.sphere((b_bot[0] + ox, b_bot[1], b_bot[2] - 0.01), 0.024, 0.024, 0.024, p_horn, segs=6, rings=3)

        elif "boulder_arms" in feats or "arms_four" in feats:
            # Lower muscular arm anchored deeply into chest shoulder socket + sculpted heavy hand
            body.sphere((shoulder_x * 0.80 * side, 0.00, shoulder_z), 0.080, 0.080, 0.080, p_main, segs=7, rings=4)
            el1 = ((shoulder_x + 0.16) * side, 0.03, shoulder_z - 0.09)
            wr1 = ((shoulder_x + 0.24) * side, -0.14, shoulder_z - 0.05)
            body.limb([(sh, 0.070, 0.070), (el1, 0.060, 0.060), (wr1, 0.055, 0.055)], p_main, segs=7, cap_start=p_main, cap_end=p_dark)
            _add_sculpted_hand(body, wr1, side, 0.054, p_hi, p_dark, p_horn, is_heavy=True, has_claws=("arms_claw" in feats))

            # Upper arm anchored solidly into broad upper-back deltoid socket + sculpted heavy hand
            up_root = (shoulder_x * 0.56 * side, 0.04, shoulder_z + 0.03)
            up_sh = (shoulder_x * 0.86 * side, 0.06, shoulder_z + 0.09)
            body.sphere(up_sh, 0.076, 0.076, 0.076, p_main, segs=7, rings=4)
            up_el = ((shoulder_x + 0.21) * side, 0.05, shoulder_z + 0.18)
            up_wr = ((shoulder_x + 0.26) * side, -0.09, shoulder_z + 0.30)
            body.limb([(up_root, 0.068, 0.068), (up_sh, 0.066, 0.066), (up_el, 0.056, 0.056), (up_wr, 0.052, 0.052)], p_main, segs=7, cap_start=p_main, cap_end=p_dark)
            _add_sculpted_hand(body, up_wr, side, 0.050, p_hi, p_dark, p_horn, is_heavy=True, has_claws=("arms_claw" in feats))

        else:
            el = ((shoulder_x + 0.10) * side, 0.01, shoulder_z - 0.07)
            wr = ((shoulder_x + 0.15) * side, -0.10, shoulder_z - 0.11)
            body.limb([(sh, 0.054, 0.052), (el, 0.044, 0.044), (wr, 0.038, 0.038)], p_main, segs=8, cap_start=p_main, cap_end=p_dark)
            _add_sculpted_hand(body, wr, side, 0.036, p_hi, p_dark, p_horn, is_heavy=False, has_claws=("arms_claw" in feats))


# --------------------------------------------------------------------------------------
# Specialized Canonical Gen 1 Body Builders
# --------------------------------------------------------------------------------------
def _build_diglett(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Bumpy rocky dirt mound + smooth cylindrical brown mole body (plus staggered Dugtrio domes)."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_nose = _pal_get(pal, "nose", "hi", "horn", "_pink")
    p_eye = _pal_dark_contrast(pal, "dark", "inner")
    _nx, ny, nz = _neck_target(head_c, head_s)
    rx = max(0.145, min(body_r * 0.78, 0.145 * head_s[0]))
    ry = max(0.135, min(body_r * 0.74, 0.135 * head_s[1]))
    is_trio = "multi_heads" in feats

    # Bumpy rocky brown dirt mound base at Z=0 (NO green bands!)
    body.tag = "root"
    mw = 0.37 if is_trio else max(0.27, body_r * 1.28)
    md = 0.32 if is_trio else max(0.24, body_r * 1.16)
    mound_sec = core.Sec(
        [(0.00, 0.03, mw, md, mw), (0.07, 0.03, mw * 0.84, md * 0.82, mw * 0.84), (0.14, 0.02, mw * 0.58, md * 0.56, mw * 0.58)],
        pf=0.92,
        pb=1.0,
    )
    body.loft([mound_sec.ring(z, 14) for z in mound_sec.z], p_dark, cap_start=p_dark, cap_end=p_dark)
    n_clods = 10 if is_trio else 7
    for i in range(n_clods):
        a = 2.0 * math.pi * i / n_clods + 0.25
        cx = math.cos(a) * mw * (0.78 + 0.10 * (i % 2))
        cy = 0.03 + math.sin(a) * md * (0.76 + 0.10 * (i % 2))
        body.octa((cx, cy, 0.055 + 0.02 * (i % 2)), 0.068, 0.058, 0.052, p_dark)

    # Smooth rounded cylindrical brown mole body rising straight out to Joe's head
    body.tag = "body"
    mole_sec = core.Sec(
        [
            (0.08, 0.00, rx * 1.04, ry * 1.04, ry * 1.04),
            (0.5 * (0.08 + nz), ny * 0.5, rx * 1.00, ry * 1.00, ry * 1.00),
            (nz + 0.02, ny, rx * 0.94, ry * 0.92, ry * 0.94),
        ],
        pf=0.96,
        pb=1.0,
    )
    body.loft([mole_sec.ring(z, 14) for z in mole_sec.z], p_main, cap_start=p_main, cap_end=p_main)

    if is_trio:
        # 2 staggered rounded pill-shaped brown mole domes with pink/tan nose-nub nestled in mound
        for _side, tag, dx, dy, top_z in ((1, "arm_l", 0.205, 0.06, 0.41), (-1, "arm_r", -0.195, 0.09, 0.48)):
            body.tag = tag
            r_sub = 0.112
            body.limb([((dx, dy, 0.08), r_sub * 1.02, r_sub * 1.02), ((dx, dy, top_z - 0.06), r_sub * 0.98, r_sub * 0.98)], p_main, segs=12)
            body.sphere((dx, dy, top_z - 0.06), r_sub, r_sub, r_sub, p_main, segs=12, rings=6)
            # Subtle oval pink/tan nose-nub & eye dots on front
            body.sphere((dx, dy - r_sub * 0.96, top_z - 0.085), 0.036, 0.024, 0.022, p_nose, segs=8, rings=4)
            for ex in (-0.034, 0.034):
                body.sphere((dx + ex, dy - r_sub * 0.92, top_z - 0.038), 0.011, 0.010, 0.016, p_eye, segs=5, rings=2)


def _build_exeggutor(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Tall segmented brown coconut-palm trunk on 2 stubby legs, 3 top coconut heads, 6 high arching fronds."""
    p_trunk = _pal_get(pal, "main", "bark", "primary")
    p_bark = _pal_get(pal, "bark", "dark", "main")
    p_leaf = _pal_get(pal, "leaf", "dark", "_green")
    p_leaf_dk = _pal_get(pal, "dark", "leaf", "_green")
    p_toe = _pal_get(pal, "hi", "horn", "main")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)

    # 2 chunky stubby legs with 2 cream/tan toes each grounded at Z=0
    hip_z = 0.17
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.135 * side
        body.limb(
            [((lx * 0.85, 0.01, hip_z + 0.02), 0.082, 0.086), ((lx, -0.02, 0.045), 0.072, 0.080)],
            p_trunk,
            segs=9,
            cap_start=p_trunk,
            cap_end=p_trunk,
        )
        _add_arched_paw(body, lx, -0.055, 0.125, 0.155, 0.052, p_trunk, pal_claw=p_toe, claw_count=2)

    # Tall brown segmented coconut-palm trunk
    body.tag = "body"
    trunk_top = max(hip_z + 0.22, nz - 0.02)
    n_seg = 4
    rings = []
    for k in range(n_seg + 1):
        t = k / n_seg
        z = (hip_z - 0.03) * (1.0 - t) + trunk_top * t
        r_seg = (body_r * 0.96) * (1.0 - t * 0.24) + (0.014 if k % 2 else 0.0)
        rings.append(core.ellipse_ring(0.0, 0.01 * (1.0 - t) + ny * t, z, r_seg, r_seg * 0.94, 12))
    body.loft(rings, lambda k, _i: p_bark if k % 2 == 0 else p_trunk, cap_start=p_bark, cap_end=p_trunk)

    # 2 flanking side coconut heads clustered cleanly behind/beside Joe (zero face obstruction!)
    body.tag = "head"
    p_eye = _pal_dark_contrast(pal, "dark", "inner")
    for side in (1, -1):
        cx = hx + 0.185 * sx * side
        cy = hy + 0.105 * sy
        cz = hz - 0.025 * sz
        body.sphere((cx, cy, cz), 0.112 * sx, 0.108 * sy, 0.118 * sz, p_trunk, segs=10, rings=5)
        for ex in (-0.028, 0.028):
            body.sphere((cx + ex * sx, cy - 0.098 * sy, cz + 0.015), 0.011, 0.010, 0.014, p_eye, segs=5, rings=2)

    # Lush crown of 6 wide green arching palm fronds strictly ABOVE head_c[2] + 0.18 * head_s[2]
    cz_crown = hz + 0.18 * sz
    for i in range(6):
        a = math.radians(i * 60 + 15)
        ca, sa = math.cos(a), math.sin(a)
        _plate(
            body,
            [
                (hx, hy + 0.02, cz_crown),
                (hx + ca * 0.22 - sa * 0.075, hy + 0.02 + sa * 0.22 + ca * 0.075, cz_crown + 0.17),
                (hx + ca * 0.48, hy + 0.02 + sa * 0.48, cz_crown + 0.09),
                (hx + ca * 0.22 + sa * 0.075, hy + 0.02 + sa * 0.22 - ca * 0.075, cz_crown + 0.17),
            ],
            (0.0, 0.0, 0.022),
            p_leaf,
            p_leaf_dk,
        )
    # Central upright frond sprout
    body.cone((hx, hy + 0.02, cz_crown), (hx, hy + 0.04, cz_crown + 0.22), 0.055, p_leaf, segs=6)


def _build_exeggcute(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Cluster of 6 oval pink cracked eggs sitting directly on ground (Z=0, no trunk!)."""
    p_main = _pal_get(pal, "main", "primary")
    p_hi = _pal_get(pal, "hi", "horn", "main")
    p_crack = _pal_dark_contrast(pal, "dark", "inner")
    hx, hy, hz = head_c
    sx, sy, sz = head_s

    # Ground Joe's center egg cleanly down to Z=0 (handles both low head_c ~0.24 and legacy ~0.58)
    body.tag = "body"
    c_bot = 0.00
    c_top = max(0.28, hz - 0.10 * sz)
    egg_sec = core.Sec(
        [
            (c_bot, hy, 0.095, 0.095, 0.095),
            (c_bot + (c_top - c_bot) * 0.35, hy, 0.155, 0.145, 0.155),
            (c_bot + (c_top - c_bot) * 0.75, hy, 0.135, 0.125, 0.135),
            (c_top, hy, 0.095 * sx, 0.088 * sy, 0.095 * sy),
        ],
        pf=0.95,
        pb=1.0,
    )
    body.loft([egg_sec.ring(z, 14) for z in egg_sec.z], p_main, cap_start=p_main, cap_end=p_main)

    # 5 tilted flanking pink eggs sitting directly on Z=0 with dark crack lines
    flankers = (
        ("arm_l", 0.22, -0.02, 0.125, 0.105, 0.135, 0.20, 0.08),
        ("arm_r", -0.22, -0.02, 0.125, 0.105, 0.135, -0.22, 0.08),
        ("leg_l", 0.17, 0.18, 0.120, 0.102, 0.130, 0.14, -0.15),
        ("leg_r", -0.17, 0.18, 0.120, 0.102, 0.130, -0.14, -0.15),
        ("tail", 0.00, 0.24, 0.135, 0.108, 0.142, 0.04, -0.18),
    )
    for tag, ex, ey, ez, erx, erz, tx, ty in flankers:
        body.tag = tag
        _catmull_tube(
            body,
            [(ex - tx * 0.25, ey - ty * 0.25, 0.015), (ex, ey, ez), (ex + tx * 0.35, ey + ty * 0.35, ez + erz * 0.92)],
            [(erx * 0.55, erx * 0.55), (erx, erx), (erx * 0.42, erx * 0.42)],
            segs=10,
            samples=2,
            pal_fn=p_hi if ex >= 0 else p_main,
            cap_start=p_main,
            cap_end=p_hi,
        )
        # Jagged dark crack line on the egg's outer surface
        body.limb(
            [
                ((ex - 0.045, ey - erx * 0.92, ez + 0.03), 0.008, 0.008),
                ((ex, ey - erx * 0.98, ez - 0.01), 0.008, 0.008),
                ((ex + 0.045, ey - erx * 0.92, ez + 0.04), 0.008, 0.008),
            ],
            p_crack,
            segs=4,
        )


def _build_radish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Round blue-indigo bulb sphere body on 2 stubby oval feet + Oddish/Gloom/Vileplume crown."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "horn", "_white")
    p_leaf = _pal_get(pal, "leaf", "_green", "dark")
    p_flower = _pal_get(pal, "flower", "leaf", "hi", "dark")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)

    # 2 cute stubby oval indigo feet grounded at Z=0
    hip_z = 0.14
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = body_r * 0.54 * side
        body.limb([((fx * 0.85, 0.01, hip_z + 0.02), 0.054, 0.054), ((fx, -0.02, 0.04), 0.048, 0.054)], p_main, segs=8)
        _add_arched_paw(body, fx, -0.05, 0.095, 0.140, 0.050, p_main, pal_claw=None, claw_count=0)

    # Round bulb sphere body
    body.tag = "body"
    mid_z = 0.5 * (hip_z + nz)
    bulb_sec = core.Sec(
        [
            (hip_z - 0.03, 0.02, body_r * 0.78, body_r * 0.74, body_r * 0.80),
            (mid_z, 0.00, body_r * 1.06, body_r * 1.00, body_r * 1.06),
            (max(mid_z + 0.08, nz), ny, max(0.08, body_r * 0.65), max(0.07, body_r * 0.60), max(0.08, body_r * 0.65)),
        ],
        pf=0.95,
        pb=1.0,
    )
    body.loft([bulb_sec.ring(z, 14) for z in bulb_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
    _add_neck_collar(body, head_c, head_s, body_r, p_main, p_dark, p_hi, feats)

    # Tiny stubby arms for Gloom / Vileplume
    if feats & {"gloom_bud", "rafflesia_cap"}:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            body.limb(
                [((body_r * 0.88 * side, 0.0, mid_z + 0.04), 0.042, 0.042), ((body_r * 1.32 * side, -0.08, mid_z - 0.04), 0.028, 0.028)],
                p_main,
                segs=7,
                cap_end=p_main,
            )

    # Crown foliage / flower cap strictly above crown_z
    body.tag = "head"
    cz = hz + 0.16 * sz
    if "rafflesia_cap" in feats:
        # Huge wide 5-petal crimson umbrella flower cap with white spots & central ring (Vileplume)
        p_spot = _pal_light_contrast(pal, "hi", "horn", "_white")
        p_center = _pal_get(pal, "center", "dark", "hi")
        cap_y = hy + 0.045 * sy
        cap_z = cz + 0.035
        for i in range(5):
            a = math.radians(i * 72 + 18)
            ca, sa = math.cos(a), math.sin(a)
            _plate(
                body,
                [
                    (hx, cap_y, cap_z),
                    (hx + ca * 0.24 - sa * 0.16, cap_y + sa * 0.22 + ca * 0.14, cap_z + 0.06),
                    (hx + ca * 0.44 - sa * 0.08, cap_y + sa * 0.40 + ca * 0.07, cap_z + 0.03),
                    (hx + ca * 0.44 + sa * 0.08, cap_y + sa * 0.40 - ca * 0.07, cap_z + 0.03),
                    (hx + ca * 0.24 + sa * 0.16, cap_y + sa * 0.22 - ca * 0.14, cap_z + 0.06),
                ],
                (0.0, 0.0, 0.028),
                p_flower,
                p_dark,
            )
            # White petal spots on top surface
            body.sphere((hx + ca * 0.30, cap_y + sa * 0.27, cap_z + 0.068), 0.048, 0.044, 0.020, p_spot, segs=7, rings=3)
            body.sphere((hx + ca * 0.19 - sa * 0.08, cap_y + sa * 0.17 + ca * 0.07, cap_z + 0.072), 0.028, 0.026, 0.016, p_spot, segs=6, rings=3)
        # Raised central ring bulb
        body.sphere((hx, cap_y, cap_z + 0.075), 0.115, 0.110, 0.068, p_center, segs=10, rings=5)
        body.sphere((hx, cap_y, cap_z + 0.105), 0.068, 0.064, 0.040, p_hi, segs=8, rings=4)

    elif "gloom_bud" in feats:
        # 4 bulbous rust-red/orange flower lobes + 4 drooping green leaves on crown (Gloom)
        p_lobe = _pal_get(pal, "flower", "hi", "dark")
        p_droop = _pal_get(pal, "leaf", "_green", "dark")
        for i in range(4):
            a = math.radians(i * 90 + 45)
            ca, sa = math.cos(a), math.sin(a)
            body.sphere((hx + ca * 0.11, hy + 0.03 + sa * 0.10, cz + 0.085), 0.088, 0.084, 0.078, p_lobe, segs=8, rings=4)
            _plate(
                body,
                [
                    (hx + ca * 0.04, hy + 0.03 + sa * 0.04, cz + 0.01),
                    (hx + ca * 0.22 - sa * 0.06, hy + 0.03 + sa * 0.22 + ca * 0.06, cz + 0.05),
                    (hx + ca * 0.34, hy + 0.05 + sa * 0.34, cz - 0.01 if sa > -0.2 else cz + 0.02),
                    (hx + ca * 0.22 + sa * 0.06, hy + 0.03 + sa * 0.22 - ca * 0.06, cz + 0.05),
                ],
                (0.0, 0.0, 0.018),
                p_droop,
                p_dark,
            )
        body.sphere((hx, hy + 0.03, cz + 0.12), 0.068, 0.068, 0.052, p_hi, segs=8, rings=4)

    else:
        # Oddish ("radish_leaves" or default): 5 tall upright lush green leaves fanning upward from crown
        for i in range(5):
            a = math.radians(i * 72)
            ca, sa = math.cos(a), math.sin(a)
            spread = 0.06 if i == 0 else 0.20
            tip_z = cz + (0.32 if i == 0 else 0.27)
            _plate(
                body,
                [
                    (hx + ca * 0.02, hy + 0.02 + sa * 0.02, cz - 0.01),
                    (hx + ca * spread * 0.55 - sa * 0.055, hy + 0.02 + sa * spread * 0.55 + ca * 0.055, cz + 0.16),
                    (hx + ca * spread, hy + 0.03 + sa * spread, tip_z),
                    (hx + ca * spread * 0.55 + sa * 0.055, hy + 0.02 + sa * spread * 0.55 - ca * 0.055, cz + 0.16),
                ],
                (0.0, 0.018, 0.0),
                p_leaf,
                p_dark,
            )


def _build_pitcher(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Bellsprout (wavy vine stem + root feet + leaf arms + bell head) or Weepinbell/Victreebel (pitcher_lid)."""
    p_main = _pal_get(pal, "main", "primary")
    p_leaf = _pal_get(pal, "leaf", "dark", "_green")
    p_dark = _pal_get(pal, "dark", "leaf", "main")
    p_hi = _pal_get(pal, "hi", "main")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    nx, ny, nz = _neck_target(head_c, head_s)

    if "pitcher_lid" in feats:
        # Weepinbell / Victreebel: plump yellow pitcher body resting on trailing coiled vine + twin side leaves + crown lid
        body.tag = "body"
        pitch_sec = core.Sec(
            [
                (0.10, 0.03, body_r * 0.58, body_r * 0.56, body_r * 0.62),
                (0.24, 0.01, body_r * 1.12, body_r * 1.04, body_r * 1.14),
                (0.42, 0.00, body_r * 0.98, body_r * 0.90, body_r * 0.98),
                (max(0.48, nz), ny, max(0.08, body_r * 0.78), max(0.07, body_r * 0.72), max(0.08, body_r * 0.78)),
            ],
            pf=0.92,
            pb=1.0,
        )
        body.loft([pitch_sec.ring(z, 14) for z in pitch_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
        _add_neck_collar(body, head_c, head_s, body_r * 0.90, p_main, p_leaf, p_hi, feats)
        # Trailing green vine coiled cleanly at Z=0 so pitcher is grounded
        body.tag = "tail"
        _catmull_tube(
            body,
            [(0.0, 0.04, 0.12), (0.04, 0.12, 0.03), (0.14, 0.24, 0.03), (0.06, 0.34, 0.10), (-0.06, 0.36, 0.20)],
            [(0.032, 0.032), (0.024, 0.024), (0.020, 0.020), (0.016, 0.016), (0.010, 0.010)],
            segs=6,
            samples=3,
            pal_fn=p_leaf,
            cap_end=p_dark,
        )
        if "tail_leaf" in feats:
            _add_tail_features(body, pal, 0.20, 0.26, {"tail_leaf"})
        # Twin green side leaves
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _plate(
                body,
                [
                    (body_r * 0.90 * side, 0.02, 0.36),
                    ((body_r + 0.18) * side, 0.04, 0.44),
                    ((body_r + 0.26) * side, 0.08, 0.34),
                    ((body_r + 0.12) * side, 0.06, 0.24),
                ],
                (0.0, 0.016, 0.0),
                p_leaf,
                p_dark,
            )
        # Curved green leaf lid strictly above crown
        body.tag = "head"
        cz = hz + 0.17 * sz
        _plate(
            body,
            [
                (hx - 0.10 * sx, hy + 0.08 * sy, cz),
                (hx + 0.10 * sx, hy + 0.08 * sy, cz),
                (hx + 0.15 * sx, hy - 0.08 * sy, cz + 0.08),
                (hx, hy - 0.15 * sy, cz + 0.05),
                (hx - 0.15 * sx, hy - 0.08 * sy, cz + 0.08),
            ],
            (0.0, 0.0, 0.020),
            p_leaf,
            p_dark,
        )
    else:
        # Bellsprout: thin wavy vine stem + 2 forked root feet + 2 green leaf arms + yellow bell head framing
        body.tag = "root"
        body.sphere((0.0, 0.02, 0.07), 0.052, 0.052, 0.048, p_main, segs=8, rings=4)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            _catmull_tube(
                body,
                [(0.02 * side, 0.02, 0.06), (0.11 * side, -0.02, 0.028), (0.18 * side, -0.08, 0.014)],
                [(0.026, 0.026), (0.020, 0.020), (0.012, 0.012)],
                segs=6,
                samples=2,
                pal_fn=p_main,
                cap_end=p_dark,
            )
            _catmull_tube(
                body,
                [(0.09 * side, 0.00, 0.03), (0.14 * side, 0.07, 0.014)],
                [(0.018, 0.018), (0.010, 0.010)],
                segs=5,
                samples=2,
                pal_fn=p_main,
                cap_end=p_dark,
            )
        # Thin wavy vine stem rising to Joe's head
        body.tag = "body"
        stem_pts = [
            (0.0, 0.02, 0.07),
            (0.045, 0.05, 0.20),
            (-0.045, 0.03, 0.34),
            (0.020, 0.01, 0.46),
            (nx, ny, nz + 0.01),
        ]
        _catmull_tube(
            body,
            stem_pts,
            [(0.040, 0.040), (0.036, 0.036), (0.034, 0.034), (0.038, 0.038), (0.048, 0.048)],
            segs=8,
            samples=3,
            pal_fn=p_main,
            cap_end=p_hi,
        )
        # 2 green leaf-arms sprouting from mid-stem
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            az = 0.28 + 0.04 * (1 if side > 0 else -1)
            _plate(
                body,
                [(0.02 * side, 0.03, az), (0.18 * side, 0.01, az + 0.08), (0.28 * side, -0.02, az + 0.02), (0.16 * side, 0.02, az - 0.06)],
                (0.0, 0.014, 0.0),
                p_leaf,
                p_dark,
            )
        # Yellow bell rim collar behind chin/jaw
        _add_neck_collar(body, head_c, head_s, 0.14, p_hi, p_leaf, p_hi, feats)


def _build_tangela(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Round tangled ball of looping blue vines around Joe's unobstructed face + 2 red sneakers at Z=0."""
    p_main = _pal_get(pal, "main", "primary")
    p_hi = _pal_get(pal, "hi", "main")
    p_dark = _pal_get(pal, "flame", "inner", "main")
    p_shoe = _pal_get(pal, "shoe", "dark", "_red")
    p_sole = _pal_light_contrast(pal, "horn", "_white")
    hx, hy, hz = head_c

    # 2 cute bright red sneaker-like feet sticking out at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = body_r * 0.56 * side
        body.limb([((fx * 0.85, 0.02, 0.16), 0.040, 0.040), ((fx, -0.02, 0.055), 0.038, 0.042)], p_main, segs=7)
        _add_arched_paw(body, fx, -0.06, 0.105, 0.165, 0.058, p_shoe, pal_claw=None, claw_count=0)
        body.box((fx, -0.06, 0.008), 0.098, 0.155, 0.016, p_sole)

    # Inner dark shadow sphere core behind Joe's face (y >= 0.01) so there are zero gaps
    body.tag = "body"
    cz = max(0.36, hz - 0.04)
    cy = 0.04
    body.sphere((0.0, cy + 0.02, cz), body_r * 0.90, body_r * 0.86, body_r * 0.90, p_dark, segs=12, rings=6)

    # 16 thick sculpted looping blue vine tubes wrapping radially around ball, clear of Joe's front face!
    for i in range(16):
        ang = 2.0 * math.pi * i / 16.0
        tilt = ((i % 3) - 1) * 0.35
        r_v = body_r * (0.94 + 0.10 * (i % 2))
        pts_v = []
        for k in range(7):
            th = -math.pi * 0.55 + math.pi * 1.15 * k / 6.0
            vx = math.cos(ang + k * 0.12 * tilt) * math.cos(th) * r_v
            vz = cz + math.sin(th) * r_v * 0.96
            vy = cy + 0.04 + math.sin(ang + k * 0.12 * tilt) * math.cos(th) * r_v
            # Keep vines strictly behind Joe's front face window
            if abs(vx - hx) < 0.165 * head_s[0] and abs(vz - hz) < 0.185 * head_s[2]:
                vy = max(vy, hy + 0.02)
            pts_v.append((vx, vy, vz))
        _catmull_tube(
            body,
            pts_v,
            [(0.026, 0.026)] * len(pts_v),
            segs=5,
            samples=2,
            pal_fn=p_main if i % 2 == 0 else p_hi,
            cap_start=p_main,
            cap_end=p_hi,
        )


def _build_caterpillar(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Horizontal 5-segment rounded green caterpillar with yellow belly rings, prolegs, red Y-horn & tail tip."""
    p_main = _pal_get(pal, "main", "primary")
    p_belly = _pal_get(pal, "hi", "horn", "_gold")
    p_horn_red = _pal_get(pal, "flame", "dark", "_red")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)

    # Red Y-shaped osmeterium horn cleanly above brows
    body.tag = "head"
    cz_h = hz + 0.16 * sz
    body.limb([((hx, hy - 0.02 * sy, cz_h), 0.022, 0.022), ((hx, hy - 0.05 * sy, cz_h + 0.09), 0.018, 0.018)], p_horn_red, segs=6)
    for side in (1, -1):
        body.cone((hx, hy - 0.05 * sy, cz_h + 0.08), (hx + 0.09 * sx * side, hy - 0.08 * sy, cz_h + 0.19), 0.020, p_horn_red, segs=6)

    # 5 horizontal rounded caterpillar segments curving gently along +Y grounded at Z=0
    segs_spec = (
        ("body", 0.00, 0.16, 0.175, 0.165),
        ("body", 0.18, 0.15, 0.170, 0.160),
        ("body", 0.35, 0.145, 0.158, 0.148),
        ("tail", 0.51, 0.155, 0.136, 0.128),
        ("tail", 0.65, 0.185, 0.104, 0.098),
    )
    _add_neck_bridge(body, (0.0, -0.04, 0.24), body_r * 0.68, body_r * 0.64, head_c, head_s, p_main, pal_front=p_belly)
    for idx, (tag, sy_pos, sz_pos, r_seg, rz_seg) in enumerate(segs_spec):
        body.tag = tag
        body.sphere((0.0, sy_pos, sz_pos), r_seg, r_seg * 0.96, rz_seg, p_main, segs=12, rings=6)
        # Yellow belly ring crescent underneath each segment + yellow oval side spots
        body.sphere((0.0, sy_pos, sz_pos - rz_seg * 0.42), r_seg * 0.78, r_seg * 0.76, rz_seg * 0.58, p_belly, segs=10, rings=4)
        for side in (1, -1):
            body.sphere((r_seg * 0.94 * side, sy_pos, sz_pos + 0.02), 0.022, 0.036, 0.032, p_belly, segs=7, rings=3)
            if idx in (0, 2, 3):
                body.tag = "leg_l" if side > 0 else "leg_r"
                body.limb(
                    [((r_seg * 0.62 * side, sy_pos, sz_pos - 0.06), 0.032, 0.032), ((r_seg * 0.66 * side, sy_pos, 0.024), 0.026, 0.028)],
                    p_main,
                    segs=6,
                    cap_end=p_belly,
                )
    # Tapered yellow tail tip curving upward
    body.tag = "tail"
    body.cone((0.0, 0.70, 0.20), (0.0, 0.84, 0.30), 0.056, p_belly, segs=7)


def _build_cocoon(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Curved crescent green chrysalis (Metapod) or golden diamond wasp pupa with folded dark tie-arms (Kakuna)."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "horn", "main")
    hx, hy, hz = head_c
    _nx, ny, nz = _neck_target(head_c, head_s)
    is_kakuna = bool(feats & {"wasp_body", "tail_spike"})

    body.tag = "body"
    if is_kakuna:
        # Golden-yellow almond/diamond wasp pupa grounded at Z=0 + folded dark tie-arms
        pupa_sec = core.Sec(
            [
                (0.00, 0.04, 0.10, 0.10, 0.11),
                (0.16, 0.02, body_r * 0.96, body_r * 0.88, body_r * 0.96),
                (0.34, 0.00, body_r * 1.08, body_r * 0.96, body_r * 1.08),
                (max(0.46, nz), ny, max(0.09, body_r * 0.78), max(0.08, body_r * 0.72), max(0.09, body_r * 0.78)),
            ],
            pf=0.86,
            pb=0.96,
        )
        body.loft([pupa_sec.ring(z, 12) for z in pupa_sec.z], lambda k, _i: p_hi if k == 1 else p_main, cap_start=p_dark, cap_end=p_main)
        # Folded dark tie-arms across chest below chin
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _plate(
                body,
                [
                    (body_r * 0.84 * side, -body_r * 0.45, nz - 0.08),
                    (body_r * 1.08 * side, -body_r * 0.60, nz - 0.16),
                    (0.02 * side, -body_r * 0.98, nz - 0.30),
                    (0.02 * side, -body_r * 0.92, nz - 0.22),
                ],
                (0.0, 0.024, 0.0),
                p_dark,
                p_main,
            )
        # Pointed dorsal hood peak behind crown
        body.tag = "head"
        body.cone((hx, hy + 0.06, hz + 0.12 * head_s[2]), (hx, hy + 0.14, hz + 0.30 * head_s[2]), 0.092, p_main, segs=6)
    else:
        # Curved crescent green chrysalis (Metapod) grounded at Z=0
        _catmull_tube(
            body,
            [
                (0.0, -0.14, 0.07),
                (0.0, 0.04, 0.06),
                (0.0, 0.10, 0.24),
                (0.0, 0.02, 0.42),
                (0.0, ny, nz + 0.04),
            ],
            [(0.065, 0.065), (body_r * 0.92, body_r * 0.92), (body_r * 1.02, body_r * 0.98), (body_r * 0.88, body_r * 0.86), (0.10, 0.10)],
            segs=10,
            samples=3,
            pal_fn=lambda k, _i: p_dark if k % 4 == 2 else p_main,
            cap_start=p_dark,
            cap_end=p_main,
        )
        # Sharp dorsal crest fin & crescent nose peak behind crown
        body.tag = "head"
        _plate(
            body,
            [(hx, hy + 0.06, hz + 0.10), (hx, hy + 0.22, hz + 0.26), (hx, hy + 0.18, hz - 0.06)],
            (0.024, 0.0, 0.0),
            p_main,
            p_dark,
        )


def _build_starfish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Sculpted 5-pointed faceted starfish grounded on bottom 2 points + gold-rimmed crimson crystal gem."""
    p_main = _pal_get(pal, "main", "primary")
    p_gold = _pal_get(pal, "hi", "_gold")
    p_gem = _pal_get(pal, "gem", "dark", "_red")
    p_layer2 = _pal_get(pal, "layer2", "dark", "main")
    hx, hy, hz = head_c

    def add_star_layer(cy: float, cz: float, r_arm: float, thick: float, ang_off: float, pal_star: str, use_limb_tags: bool):
        for i in range(5):
            a = math.radians(90 + ang_off + i * 72)
            ca, sa = math.cos(a), math.sin(a)
            px, pz = -sa, ca  # perpendicular in XZ plane
            if use_limb_tags:
                body.tag = {1: "arm_l", 2: "leg_l", 3: "leg_r", 4: "arm_r"}.get(i, "body")
            else:
                body.tag = "body"
            pts_arm = [
                (Vector((px * 0.07, cy, cz + pz * 0.07)), Vector((0.0, cy - thick, cz)), Vector((-px * 0.07, cy, cz - pz * 0.07)), Vector((0.0, cy + thick, cz))),
                (Vector((ca * r_arm * 0.50 + px * 0.055, cy, cz + sa * r_arm * 0.50 + pz * 0.055)), Vector((ca * r_arm * 0.50, cy - thick * 0.72, cz + sa * r_arm * 0.50)), Vector((ca * r_arm * 0.50 - px * 0.055, cy, cz + sa * r_arm * 0.50 - pz * 0.055)), Vector((ca * r_arm * 0.50, cy + thick * 0.72, cz + sa * r_arm * 0.50))),
                (Vector((ca * r_arm + px * 0.012, cy, cz + sa * r_arm + pz * 0.012)), Vector((ca * r_arm, cy - 0.012, cz + sa * r_arm)), Vector((ca * r_arm - px * 0.012, cy, cz + sa * r_arm - pz * 0.012)), Vector((ca * r_arm, cy + 0.012, cz + sa * r_arm))),
            ]
            body.loft(pts_arm, pal_star, closed=True, cap_end=pal_star)

    # Center star grounded cleanly on bottom 2 points (cz = 0.36, r_arm = 0.44 -> bottom points at 0.36 - 0.356 = 0.004)
    cz = 0.36
    cy = 0.05
    body.tag = "body"
    body.sphere((0.0, cy, cz), 0.14, 0.095, 0.14, p_main, segs=10, rings=5)
    add_star_layer(cy, cz, 0.44, 0.078, 0.0, p_main, use_limb_tags=True)

    if "double_star" in feats:
        add_star_layer(cy + 0.11, cz, 0.45, 0.072, 36.0, p_layer2, use_limb_tags=False)

    # Gold-rimmed radiant crimson crystal gem on chest cleanly below Joe's chin
    body.tag = "body"
    gem_z = min(0.28, hz - 0.215 * head_s[2])
    gem_y = min(hy - 0.02, cy - 0.082)
    body.sphere((0.0, gem_y + 0.012, gem_z), 0.084, 0.036, 0.084, p_gold, segs=10, rings=4)
    body.octa((0.0, gem_y - 0.012, gem_z), 0.058, 0.034, 0.064, p_gem)


def _build_pokeball(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Crisp 16-sided exact Pokeball sphere with dark equatorial seam band (flipped when invert_ball)."""
    p_main = _pal_get(pal, "main", "primary")
    p_hi = _pal_get(pal, "hi", "_white")
    p_seam = _pal_dark_contrast(pal, "band", "seam", "black", "dark")
    top_pal = p_hi if "invert_ball" in feats else p_main
    bot_pal = p_main if "invert_ball" in feats else p_hi

    orb_r = body_r * 1.18
    torso_z = max(orb_r, head_c[2] - 0.04)
    cy = 0.04
    body.tag = "body"

    segs = 16
    rings = []
    # Latitude rings with crisp equatorial band rings at r_i = 3, 4
    lats = (-0.42, -0.26, -0.06, 0.06, 0.26, 0.42)
    for lat in lats:
        phi = lat * math.pi
        cp, sp = math.cos(phi), math.sin(phi)
        rings.append([
            Vector((orb_r * cp * math.cos(-math.pi / 2 + 2.0 * math.pi * s / segs), cy + orb_r * cp * math.sin(-math.pi / 2 + 2.0 * math.pi * s / segs), torso_z + orb_r * sp))
            for s in range(segs)
        ])

    def ball_pal(k: int, _i: int) -> str:
        if k == 2:
            return p_seam
        return bot_pal if k < 2 else top_pal

    body.loft(rings, ball_pal, cap_start=bot_pal, cap_end=top_pal)
    # Subtle equatorial center seam ring ridge around sides/back
    for s in range(segs):
        ang = -math.pi / 2 + 2.0 * math.pi * s / segs
        if math.sin(ang) > -0.5:
            body.sphere((math.cos(ang) * orb_r, cy + math.sin(ang) * orb_r, torso_z), 0.022, 0.022, 0.018, p_seam, segs=5, rings=2)


def _build_magnet(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Metallic silver sphere(s) with curved U-shaped horseshoe magnets (red & blue pole tips) + slotted screws."""
    p_main = _pal_get(pal, "main", "primary")
    p_red = _pal_get(pal, "hi", "_red")
    p_blue = _pal_get(pal, "pole_b", "dark")
    if _hex_lum(pal.get(p_blue, "#888888")) < 0.35 and p_blue == "dark" and pal.get("dark", "").lower() in ("#475569", "#64748b", "#334155"):
        p_blue = "_blue"
    p_screw = _pal_get(pal, "horn", "main")
    p_slot = _pal_dark_contrast(pal, "steel_dk", "dark")

    def add_horseshoe(cx: float, cy: float, cz: float, r_sph: float, side: int, ang_z: float = 0.0, tag: str = "body"):
        body.tag = tag
        rot = Quaternion(Vector((0.0, 1.0, 0.0)), ang_z).to_matrix()
        c_vec = Vector((cx, cy, cz))
        u_pts = [
            Vector(((r_sph + 0.14) * side, -0.02, 0.075)),
            Vector(((r_sph + 0.05) * side, -0.02, 0.075)),
            Vector(((r_sph - 0.01) * side, -0.02, 0.035)),
            Vector(((r_sph - 0.01) * side, -0.02, -0.035)),
            Vector(((r_sph + 0.05) * side, -0.02, -0.075)),
            Vector(((r_sph + 0.14) * side, -0.02, -0.075)),
        ]
        t_pts = [c_vec + rot @ p for p in u_pts]
        _catmull_tube(
            body,
            [(p.x, p.y, p.z) for p in t_pts],
            [(0.022, 0.022)] * len(t_pts),
            segs=6,
            samples=2,
            pal_fn=lambda k, _i: p_red if k < 2 else (p_blue if k >= 7 else p_screw),
            cap_start=p_red,
            cap_end=p_blue,
        )

    def add_screw(cx: float, cy: float, cz: float, dir_z: float):
        body.tag = "body"
        body.limb([((cx, cy, cz), 0.022, 0.022), ((cx, cy, cz + dir_z * 0.048), 0.020, 0.020)], p_screw, segs=7)
        cap_z = cz + dir_z * 0.060
        body.sphere((cx, cy, cap_z), 0.052, 0.052, 0.024, p_screw, segs=10, rings=4)
        body.box((cx, cy, cap_z + dir_z * 0.018), 0.076, 0.012, 0.012, p_slot)

    torso_z = max(0.38, head_c[2] - 0.04)
    cy = 0.04
    is_trio = bool(feats & {"triple_magnet", "multi_heads"})
    r_sph = body_r * (0.98 if is_trio else 1.05)

    body.tag = "body"
    body.sphere((0.0, cy, torso_z), r_sph, r_sph, r_sph, p_main, segs=14, rings=7)
    add_screw(0.0, cy, torso_z + r_sph * 0.90, 1.0)
    if not is_trio:
        add_screw(0.0, cy, torso_z - r_sph * 0.90, -1.0)
        add_horseshoe(0.0, cy, torso_z, r_sph, 1, tag="arm_l")
        add_horseshoe(0.0, cy, torso_z, r_sph, -1, tag="arm_r")
    else:
        # Magneton: 3 linked silver spheres in tight triangle + 6 horseshoe magnets + cyclops eye lenses on lower two
        add_horseshoe(0.0, cy, torso_z, r_sph, 1, ang_z=0.35, tag="arm_l")
        add_horseshoe(0.0, cy, torso_z, r_sph, -1, ang_z=-0.35, tag="arm_r")
        r_sub = body_r * 0.84
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            sx, sy, sz = 0.22 * side, cy + 0.03, torso_z - 0.23
            body.tag = "body"
            body.limb([((0.0, cy, torso_z), 0.055, 0.055), ((sx, sy, sz), 0.055, 0.055)], p_slot, segs=6)
            body.tag = tag
            body.sphere((sx, sy, sz), r_sub, r_sub, r_sub, p_main, segs=12, rings=6)
            # Cyclops eye lens on front of each lower sphere
            body.sphere((sx, sy - r_sub * 0.92, sz), 0.050, 0.018, 0.050, "_white", segs=10, rings=4)
            body.sphere((sx, sy - r_sub * 0.96, sz), 0.020, 0.014, 0.020, "_ink", segs=7, rings=3)
            add_screw(sx, sy, sz - r_sub * 0.88, -1.0)
            add_horseshoe(sx, sy, sz, r_sub, side, ang_z=-0.25 * side, tag=tag)
            add_horseshoe(sx, sy, sz, r_sub, -side, ang_z=0.85 * side, tag=tag)


def _build_porygon(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Crisp angular faceted origami cyber-duck (zero spheres!)."""
    p_main = _pal_get(pal, "main", "primary")
    p_cyan = _pal_get(pal, "dark", "hi", "_blue")
    p_hi = _pal_get(pal, "hi", "dark", "_blue")
    hx, hy, hz = head_c
    _nx, ny, nz = _neck_target(head_c, head_s)

    # Angular origami prism head crest & faceted cheek prisms (zero spheres!)
    body.tag = "head"
    body.box((hx, hy + 0.05, hz + 0.04), 0.28 * head_s[0], 0.22 * head_s[1], 0.24 * head_s[2], p_main, rot_euler=(0.15, 0.0, 0.0))

    # Faceted 6-sided pink origami torso
    body.tag = "body"
    hip_z = 0.22
    top_z = max(hip_z + 0.22, nz)
    pory_rings = [
        core.ellipse_ring(0.0, 0.03, hip_z, body_r * 0.84, body_r * 0.92, 6),
        core.ellipse_ring(0.0, 0.00, 0.5 * (hip_z + top_z), body_r * 1.05, body_r * 1.08, 6),
        core.ellipse_ring(0.0, ny, top_z, 0.10, 0.09, 6),
    ]
    body.loft(pory_rings, p_main, cap_start=p_main, cap_end=p_main)
    # Crisp cyan faceted chest plate
    _plate(
        body,
        [
            (-body_r * 0.64, -body_r * 0.82, top_z - 0.05),
            (body_r * 0.64, -body_r * 0.82, top_z - 0.05),
            (body_r * 0.44, -body_r * 0.92, hip_z + 0.02),
            (-body_r * 0.44, -body_r * 0.92, hip_z + 0.02),
        ],
        (0.0, 0.06, 0.0),
        p_cyan,
        p_hi,
    )
    # Angular blocky cyan origami legs grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = body_r * 0.82 * side
        body.box((lx, -0.02, 0.14), 0.10, 0.14, 0.16, p_cyan, rot_euler=(0.0, 0.12 * side, 0.0))
        body.box((lx, -0.09, 0.04), 0.11, 0.24, 0.08, p_hi)
    # Angular wing-fins
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        _plate(
            body,
            [(body_r * 0.78 * side, 0.02, top_z - 0.06), ((body_r + 0.18) * side, 0.08, top_z - 0.02), ((body_r + 0.12) * side, 0.16, hip_z + 0.06)],
            (0.0, 0.026, 0.0),
            p_cyan,
            p_hi,
        )
    # Pointed prism tail
    body.tag = "tail"
    _plate(
        body,
        [(-0.06, body_r * 0.85, hip_z + 0.06), (0.06, body_r * 0.85, hip_z + 0.06), (0.0, body_r + 0.28, hip_z + 0.28)],
        (0.0, 0.032, -0.022),
        p_cyan,
        p_hi,
    )


def _build_bivalve(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Shellder (opening upper/lower clamshells + clam_tongue) or Cloyster (spiked_bivalve armor + horn)."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "horn", "_white")
    p_horn = _pal_light_contrast(pal, "horn", "hi", "_white")
    hx, hy, hz = head_c
    sx, sy, sz = head_s

    if "spiked_bivalve" in feats:
        # Cloyster: vertical double-layered spiked armored purple-grey bivalve shell grounded at Z=0
        body.tag = "body"
        cz = max(0.36, hz - 0.04)
        # Inner dark shell cradle behind Joe's face
        body.sphere((0.0, 0.08, cz), body_r * 1.05, body_r * 0.86, body_r * 1.24, p_dark, segs=14, rings=6)
        # Left & right vertical armored fluted half-shells framing Joe cleanly from behind
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            _plate(
                body,
                [
                    (0.11 * side, -0.04, cz + 0.28),
                    (0.30 * side, 0.02, cz + 0.16),
                    (0.34 * side, 0.04, cz - 0.08),
                    (0.20 * side, 0.00, 0.00),
                    (0.08 * side, 0.04, 0.00),
                    (0.08 * side, 0.10, cz + 0.28),
                ],
                (0.0, 0.16, 0.0),
                p_main,
                p_dark,
            )
            # Long ivory outer shell spikes radiating outward
            for sz_off, rx_out, ry_out in ((0.20, 0.42, 0.06), (0.04, 0.48, 0.08), (-0.12, 0.40, 0.06), (0.14, 0.30, 0.24)):
                body.cone((0.24 * side, ry_out, cz + sz_off), (rx_out * side, ry_out + 0.06, cz + sz_off + 0.04), 0.044, p_horn, segs=6)
        # Tall central ivory crown horn above Joe's head
        body.tag = "head"
        body.cone((hx, hy + 0.06 * sy, hz + 0.16 * sz), (hx, hy + 0.04 * sy, hz + 0.42 * sz), 0.058 * sx, p_horn, segs=7)
    else:
        # Shellder: opening purple ridged upper & lower clamshells framing Joe's face + optional pink tongue
        body.tag = "body"
        # Lower cupped ridged clamshell grounded at Z=0
        _plate(
            body,
            [
                (-0.24, -0.18, 0.16),
                (0.24, -0.18, 0.16),
                (0.18, 0.22, 0.06),
                (-0.18, 0.22, 0.06),
            ],
            (0.0, 0.0, -0.06),
            p_main,
            p_dark,
        )
        for ox in (-0.14, 0.0, 0.14):
            body.limb([((ox, 0.18, 0.06), 0.032, 0.026), ((ox * 1.25, -0.18, 0.15), 0.028, 0.022)], p_dark, segs=5)
        # Upper hinged ridged clamshell arching cleanly above crown_z
        cz_up = hz + 0.17 * sz
        _plate(
            body,
            [
                (-0.24, -0.14, cz_up + 0.02),
                (0.24, -0.14, cz_up + 0.02),
                (0.18, 0.24, cz_up - 0.06),
                (-0.18, 0.24, cz_up - 0.06),
            ],
            (0.0, 0.0, 0.065),
            p_main,
            p_dark,
        )
        for ox in (-0.14, 0.0, 0.14):
            body.limb([((ox, 0.22, cz_up - 0.02), 0.032, 0.026), ((ox * 1.25, -0.14, cz_up + 0.06), 0.028, 0.022)], p_dark, segs=5)
        # Twin rear hinge ear-horns
        for side in (1, -1):
            body.cone((0.18 * side, 0.20, 0.22), (0.30 * side, 0.26, 0.30), 0.055, p_main, segs=6)
        if "clam_tongue" in feats:
            p_tongue = _pal_get(pal, "tongue", "hi", "_pink")
            tz0 = hz - 0.22 * sz
            _catmull_tube(
                body,
                [(0.0, hy - 0.02, tz0 + 0.02), (0.0, hy - 0.15, tz0 - 0.03), (0.0, hy - 0.22, max(0.06, tz0 - 0.11))],
                [(0.048, 0.024), (0.062, 0.024), (0.044, 0.018)],
                segs=8,
                samples=2,
                pal_fn=p_tongue,
                cap_end=p_tongue,
            )


def _build_seahorse(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Upright curved seahorse with tightly coiled spiral tail curled forward at Z=0, cream ridged belly & dorsal fin."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly")
    _nx, ny, nz = _neck_target(head_c, head_s)

    # Upright body curving down into tightly coiled spiral tail resting on Z=0
    ctrl = [
        (0.0, -0.08, 0.14),
        (0.0, -0.14, 0.07),
        (0.0, -0.04, 0.045),
        (0.0, 0.09, 0.09),
        (0.0, 0.10, 0.24),
        (0.0, 0.02, 0.38),
        (0.0, ny, nz),
    ]
    radii = [
        (0.022, 0.022),
        (0.036, 0.036),
        (0.056, 0.056),
        (body_r * 0.62, body_r * 0.60),
        (body_r * 0.96, body_r * 0.92),
        (body_r * 0.78, body_r * 0.74),
        (0.095, 0.088),
    ]
    segs = 12
    b_idx = _belly_idx(segs)
    _catmull_tube(
        body,
        ctrl,
        radii,
        segs=segs,
        samples=3,
        pal_fn=lambda k, i: p_hi if (i in b_idx and k >= 8) else p_main,
        tag_fn=lambda t: "tail" if t < 0.45 else "body",
        cap_start=p_dark,
        cap_end=p_main,
    )
    # Horizontal cream belly ridges along chest
    body.tag = "body"
    for rz in (0.24, 0.30, 0.36, 0.42):
        body.sphere((0.0, -body_r * 0.68, rz), body_r * 0.62, 0.036, 0.018, p_hi, segs=8, rings=3)
    # Delicate dorsal fan fin (plus spiky fin crests when dorsal_spikes in feats for Seadra)
    body.tag = "tail"
    _add_fin_blade(
        body,
        (0.0, body_r * 0.72, 0.38),
        (0.0, body_r + 0.26, 0.48),
        (0.0, body_r + 0.24, 0.22),
        (0.0, body_r * 0.74, 0.22),
        (0.016, 0.0, 0.0),
        p_hi,
        p_dark,
        p_dark,
        ray_count=4,
    )
    if "dorsal_spikes" in feats:
        for sz, dy in ((0.48, 0.28), (0.35, 0.32), (0.22, 0.28)):
            body.cone((0.0, body_r + 0.16, sz), (0.0, body_r + dy + 0.08, sz + 0.04), 0.024, p_dark, segs=5)


def _build_fish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Sleek horizontal goldfish with billowing veil pectoral & double caudal fins, koi patches & dorsal fin."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "main")
    hx, hy, hz = head_c
    _nx, ny, nz = _neck_target(head_c, head_s)

    # Horizontal sleek fish body lofted along +Y
    body.tag = "body"
    cz = max(0.32, hz - 0.12)
    segs = 14
    spine = [
        (ny, nz - 0.04, 0.095, 0.095),
        (0.00, cz + 0.02, body_r * 0.88, body_r * 1.04),
        (body_r * 0.72, cz, body_r * 0.74, body_r * 0.94),
        (body_r * 1.38, cz - 0.02, body_r * 0.36, body_r * 0.48),
    ]
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / segs), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / segs))) for i in range(segs)]
        for sy, sz, rx, rz in spine
    ]
    body.loft(rings, lambda k, i: p_dark if (k == 1 and i in (5, 6, 7, 8)) else p_main, cap_start=p_main, cap_end=p_dark)
    # Koi patch blotches on flanks
    for side in (1, -1):
        body.sphere((body_r * 0.78 * side, body_r * 0.35, cz + 0.04), 0.042, 0.095, 0.068, p_dark, segs=7, rings=3)
    # Flowing dorsal fin
    _add_fin_blade(
        body,
        (0.0, 0.02, cz + body_r * 0.92),
        (0.0, body_r * 0.62, cz + body_r + 0.24),
        (0.0, body_r * 1.15, cz + body_r * 0.68),
        (0.0, body_r * 0.95, cz + body_r * 0.46),
        (0.016, 0.0, 0.0),
        p_dark,
        p_hi,
        p_dark,
        ray_count=3,
    )
    # Long flowing billowing veil pectoral fins touching/supporting down near Z=0
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        _add_fin_blade(
            body,
            (body_r * 0.76 * side, -0.02, cz - 0.04),
            ((body_r + 0.28) * side, 0.08, 0.02),
            ((body_r + 0.20) * side, 0.28, 0.00),
            (body_r * 0.60 * side, 0.14, 0.04),
            (0.0, 0.014, 0.010),
            p_hi,
            p_dark,
            p_dark,
            ray_count=4,
        )
    # Huge double-lobed flowing veil caudal tail fin grounded cleanly down to Z=0
    body.tag = "tail"
    py = body_r * 1.38
    _add_fin_blade(
        body,
        (0.0, py, cz),
        (0.0, py + 0.36, cz + 0.28),
        (0.0, py + 0.42, cz - 0.02),
        (0.0, py + 0.14, cz - 0.04),
        (0.018, 0.0, 0.0),
        p_dark,
        p_hi,
        p_dark,
        ray_count=4,
    )
    _add_fin_blade(
        body,
        (0.0, py, cz - 0.04),
        (0.0, py + 0.38, cz - 0.06),
        (0.0, py + 0.32, 0.00),
        (0.0, py + 0.10, 0.02),
        (0.018, 0.0, 0.0),
        p_hi,
        p_dark,
        p_dark,
        ray_count=3,
    )


def _build_jellyfish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Domed blue jellyfish bell with glossy crimson ruby orbs clear of face + long trailing tentacles to Z=0."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_ruby = _pal_get(pal, "hi", "gem", "dark", "_red")
    p_horn = _pal_get(pal, "horn", "hi", "main")
    hx, hy, hz = head_c
    sx, sy, sz = head_s

    # Domed jellyfish bell enveloping upper/rear head cleanly without blocking Joe's face
    body.tag = "body"
    bell_c = (hx, hy + 0.10 * sy, hz + 0.04 * sz)
    body.sphere(bell_c, body_r * 1.18, body_r * 1.08, body_r * 1.14, p_main, segs=14, rings=7)
    # Scalloped lower bell skirt collar below chin
    skirt_z = hz - 0.22 * sz
    body.limb([((0.0, 0.02, skirt_z + 0.06), body_r * 0.88, body_r * 0.82), ((0.0, 0.02, skirt_z - 0.02), body_r * 0.72, body_r * 0.68)], p_dark, segs=12)

    # Glossy crimson ruby orbs embedded cleanly in upper/side bell (strictly clear of Joe's face!)
    body.tag = "head"
    body.sphere((hx, hy - 0.06 * sy, hz + 0.22 * sz), 0.068, 0.056, 0.068, p_ruby, segs=9, rings=5)
    for side in (1, -1):
        body.sphere((hx + 0.20 * sx * side, hy + 0.02 * sy, hz + 0.12 * sz), 0.064, 0.058, 0.064, p_ruby, segs=9, rings=5)

    # Long trailing whip tentacles hanging cleanly to Z=0
    n_tent = 8 if "horn" in feats else 6
    for i in range(n_tent):
        ang = -math.pi * 0.85 + math.pi * 1.70 * i / max(1, n_tent - 1)
        tx = math.cos(ang) * body_r * 0.68
        ty = 0.04 + math.sin(ang) * body_r * 0.56
        body.tag = "leg_l" if tx > 0.04 else ("leg_r" if tx < -0.04 else "tail")
        _catmull_tube(
            body,
            [
                (tx * 0.85, ty * 0.85, skirt_z),
                (tx * 1.15, ty * 1.15, skirt_z * 0.55),
                (tx * 1.32, ty * 1.30, 0.022),
            ],
            [(0.030, 0.030), (0.022, 0.022), (0.015, 0.015)],
            segs=6,
            samples=3,
            pal_fn=p_dark if i % 2 == 0 else p_horn,
            cap_end=p_dark,
        )


def _build_seal(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Horizontal sleek white pinniped seal curving up to Joe's head, broad flippers & split tail fluke at Z=0."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "main")
    _nx, ny, nz = _neck_target(head_c, head_s)

    # Sleek horizontal pinniped body grounded cleanly along Z=0.02..0.28 and curving up to Joe's head
    ctrl = [
        (0.0, body_r * 1.68, 0.075),
        (0.0, body_r * 0.96, 0.145),
        (0.0, 0.04, 0.175),
        (0.0, -body_r * 0.68, 0.235),
        (0.0, ny, nz),
    ]
    radii = [
        (0.055, 0.048),
        (body_r * 0.72, body_r * 0.66),
        (body_r * 0.96, body_r * 0.86),
        (body_r * 0.78, body_r * 0.74),
        (0.105, 0.095),
    ]
    _catmull_tube(
        body,
        ctrl,
        radii,
        segs=14,
        samples=3,
        pal_fn=p_main,
        tag_fn=lambda t: "tail" if t < 0.25 else "body",
        cap_start=p_main,
        cap_end=p_main,
    )
    # Broad flat front flippers resting cleanly at Z=0.02
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        _plate(
            body,
            [
                (body_r * 0.76 * side, -body_r * 0.45, 0.11),
                ((body_r + 0.26) * side, -body_r * 0.18, 0.025),
                ((body_r + 0.20) * side, body_r * 0.28, 0.015),
                (body_r * 0.72 * side, body_r * 0.14, 0.06),
            ],
            (0.0, 0.0, 0.028),
            p_main,
            p_hi,
        )
    # Wide split tail fluke fanning out at rear
    body.tag = "tail"
    ty0 = body_r * 1.66
    for side in (1, -1):
        _plate(
            body,
            [(0.0, ty0, 0.075), (0.18 * side, ty0 + 0.22, 0.10), (0.26 * side, ty0 + 0.24, 0.03), (0.04 * side, ty0 + 0.12, 0.04)],
            (0.0, 0.0, 0.022),
            p_main,
            p_dark,
        )


def _build_crab(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Wide flat orange crab carapace on 4 sideways spider-crab legs + twin pincers (king_claw oversizes left)."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "horn")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)

    # Wide flat rounded orange carapace + cream lower belly plate
    body.tag = "body"
    cz = max(0.24, nz - 0.04)
    body.sphere((0.0, 0.02, cz), body_r * 1.32, body_r * 1.02, body_r * 0.62, p_main, segs=14, rings=6)
    body.sphere((0.0, 0.00, cz - body_r * 0.26), body_r * 1.18, body_r * 0.92, body_r * 0.42, p_hi, segs=12, rings=4)
    _add_neck_collar(body, head_c, head_s, body_r, p_main, p_hi, p_hi, feats)

    # 4 articulated sideways spider-crab legs touching Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        for ly_off in (-0.06, 0.09):
            p0 = (body_r * 1.02 * side, ly_off, cz - 0.02)
            p1 = ((body_r + 0.16) * side, ly_off + 0.02, cz + 0.05)
            p2 = ((body_r + 0.24) * side, ly_off + 0.01, 0.01)
            body.limb([(p0, 0.028, 0.028), (p1, 0.024, 0.024), (p2, 0.010, 0.010)], p_dark, segs=6, cap_end=p_dark)

    # Twin big articulated pincers rising beside Joe's head
    is_king = "king_claw" in feats
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sc = 1.65 if (is_king and side == 1) else 1.0
        sh = (body_r * 1.05 * side, -0.02, cz + 0.02)
        el = ((body_r + 0.16) * side, -0.06, cz + 0.12)
        wr = ((body_r + 0.20 * sc) * side, -0.14, cz + 0.24 * min(sc, 1.35))
        body.limb([(sh, 0.030, 0.030), (el, 0.026, 0.026), (wr, 0.034 * sc, 0.034 * sc)], p_main, segs=7)
        # Articulated upper & lower crab claw jaws
        body.sphere(wr, 0.065 * sc, 0.072 * sc, 0.056 * sc, p_main, segs=9, rings=4)
        body.cone(wr, (wr[0] - 0.03 * side, wr[1] - 0.16 * sc, wr[2] + 0.09 * sc), 0.048 * sc, p_main, segs=6)
        body.cone(wr, (wr[0] - 0.02 * side, wr[1] - 0.15 * sc, wr[2] - 0.02 * sc), 0.038 * sc, p_hi, segs=6)

    if is_king:
        # Kingler jagged crown crest above crown_z
        body.tag = "head"
        crown_z = hz + 0.16 * sz
        for ox, oz in ((0.0, 0.18), (0.09, 0.14), (-0.09, 0.14)):
            body.cone((hx + ox * 0.6, hy + 0.02, crown_z), (hx + ox, hy + 0.02, crown_z + oz), 0.042, p_main, segs=5)


def _build_snorlax(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Massive wide pot-bellied bear body (body_r * 1.38 width), oval cream belly, thick arms & stubby feet."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly")
    p_horn = _pal_light_contrast(pal, "horn", "hi", "_white")
    _nx, ny, nz = _neck_target(head_c, head_s)

    # Massive wide pot-bellied torso
    hip_z = 0.22
    top_z = max(hip_z + 0.30, nz)
    mid_z = 0.5 * (hip_z + top_z)
    body.tag = "body"
    snor_sec = core.Sec(
        [
            (hip_z - 0.06, 0.02, body_r * 1.18, body_r * 1.06, body_r * 1.10),
            (mid_z - 0.04, 0.00, body_r * 1.38, body_r * 1.24, body_r * 1.22),
            (top_z - 0.10, -0.01, body_r * 1.02, body_r * 0.88, body_r * 0.92),
            (top_z, ny, max(0.11, body_r * 0.54), max(0.09, body_r * 0.46), max(0.10, body_r * 0.50)),
        ],
        pf=0.90,
        pb=1.0,
    )
    segs = 16
    b_idx = (-3, -2, -1, 0, 1, 2)
    body.loft(
        [snor_sec.ring(z, segs) for z in snor_sec.z],
        lambda k, i: p_hi if (i in b_idx and k < 3) else p_main,
        cap_start=p_dark,
        cap_end=p_main,
    )
    # Huge flush oval cream belly shield
    body.sphere((0.0, -body_r * 0.92, mid_z - 0.02), body_r * 0.96, body_r * 0.38, (top_z - hip_z) * 0.48, p_hi, segs=12, rings=5)
    _add_neck_collar(body, head_c, head_s, body_r * 0.92, p_main, p_dark, p_hi, feats)

    # Thick hanging clawed arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = (body_r * 1.02 * side, 0.0, top_z - 0.12)
        el = ((body_r * 1.38) * side, -0.02, mid_z - 0.02)
        wr = ((body_r * 1.34) * side, -0.10, hip_z + 0.06)
        body.limb([(sh, 0.095, 0.095), (el, 0.085, 0.085), (wr, 0.072, 0.072)], p_main, segs=8, cap_start=p_main, cap_end=p_main)
        _add_sculpted_hand(body, wr, side, 0.056, p_main, p_main, p_horn, is_heavy=True, has_claws=True)

    # Big wide cream-padded stubby feet grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = body_r * 0.78 * side
        body.limb([((fx * 0.85, 0.01, hip_z + 0.02), 0.105, 0.105), ((fx, -0.02, 0.07), 0.095, 0.105)], p_main, segs=9)
        _add_arched_paw(body, fx, -0.06, 0.165, 0.215, 0.072, p_hi, pal_claw=p_horn, claw_count=3)
        body.sphere((fx, -0.07, 0.052), 0.055, 0.045, 0.036, p_dark, segs=7, rings=3)


# --------------------------------------------------------------------------------------
# Main Creature Builder
# --------------------------------------------------------------------------------------
def build_gen1_creature(spec: dict):
    """Build and export one Gen 1 Copollamon creature GLB (and optional PNG preview) from a spec dict."""
    cid = spec["id"]
    title = spec.get("title", cid.capitalize())
    seed = int(spec.get("seed", sum(ord(c) for c in cid) * 17))
    btype = spec.get("body_type", "biped")
    feats = set(spec.get("features", []))
    pal = {"skin": joe_face.JOE_SKIN_HEX, **spec["palette"]}
    _ensure_pal_fallbacks(pal)
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw")
    p_leaf = _pal_get(pal, "leaf", "hi", "accent")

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
        "diglett": (0.0, -0.04, 0.54),
        "exeggutor": (0.0, -0.05, 0.68),
        "exeggcute": (0.0, -0.05, 0.25),
        "radish": (0.0, -0.05, 0.48),
        "pitcher": (0.0, -0.05, 0.66),
        "tangela": (0.0, -0.08, 0.44),
        "caterpillar": (0.0, -body_r * 1.10, 0.44),
        "cocoon": (0.0, -0.08, 0.56),
        "starfish": (0.0, -0.11, 0.48),
        "pokeball": (0.0, -0.16, 0.52),
        "magnet": (0.0, -0.16, 0.52),
        "porygon": (0.0, -0.06, 0.64),
        "bivalve": (0.0, -0.14, 0.46),
        "seahorse": (0.0, -0.06, 0.64),
        "fish": (0.0, -body_r * 1.05, 0.50),
        "jellyfish": (0.0, -0.14, 0.58),
        "seal": (0.0, -body_r * 1.15, 0.46),
        "crab": (0.0, -0.10, 0.44),
        "snorlax": (0.0, -0.12, 0.86),
    }
    head_c = tuple(spec.get("head_c", default_heads.get(btype, (0.0, -0.05, 0.72))))
    head_s = tuple(spec.get("head_s", (0.94, 0.90, 0.90)))
    raw_cm = spec.get("cowl_main", p_main)
    raw_ca = spec.get("cowl_accent", p_dark)
    cowl_main = raw_cm if (raw_cm is None or raw_cm in pal) else p_main
    cowl_accent = raw_ca if (raw_ca is None or raw_ca in pal) else p_dark

    col = core.reset_scene_state(pal, TAGS)
    mat_pal = core.make_palette_material(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=512)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    head_part, uv_fn = joe_face.build_joe_head_part(f"{title}_Head", head_c, head_s, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff")

    body = core.Part(f"{title}_Body")
    if cowl_main is not None:
        _add_sculpted_head_cowl(body, head_c, head_s, cowl_main, cowl_accent or cowl_main, cowl_extra=float(spec.get("cowl_extra", 0.022)))

    _add_head_features(body, pal, head_c, head_s, feats, btype=btype)

    neck_x, neck_y, neck_z = _neck_target(head_c, head_s)
    neck_rx = max(min(body_r * 0.56, 0.104 * head_s[0]), 0.070 * head_s[0])
    neck_ry = max(min(body_r * 0.50, 0.088 * head_s[1]), 0.060 * head_s[1])

    # ----------------------------------------------------------------------------------
    # Body architecture by body_type
    # ----------------------------------------------------------------------------------
    if btype == "quadruped":
        torso_z = min(0.36, max(0.24, head_c[2] - 0.14))
        y_chest = -body_r * 0.85
        y_mid = body_r * 0.30
        y_rump = body_r * 1.32
        body.tag = "body"
        # Sculpted athletic torso lofted along the spine (Y-axis) from chest to haunches
        segs = 12
        spine = [
            (y_chest - 0.06, torso_z + 0.02, body_r * 0.72, body_r * 0.70),
            (y_chest + 0.05, torso_z, body_r * 0.96, body_r * 0.92),
            (y_mid, torso_z, body_r * 0.78, body_r * 0.76),
            (y_rump - 0.06, torso_z + 0.01, body_r * 0.90, body_r * 0.86),
            (y_rump + 0.08, torso_z, body_r * 0.54, body_r * 0.50),
        ]
        rings = [
            [
                Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / segs), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / segs)))
                for i in range(segs)
            ]
            for sy, sz, rx, rz in spine
        ]
        # Underbelly faces sit near theta = -pi/2 (indices 0, 1, segs-2, segs-1)
        b_idx = _belly_idx(segs)
        body.loft(
            rings,
            (lambda _k, i: p_hi if i in b_idx else p_main) if "belly_plates" in feats else p_main,
            closed=True,
            cap_start=p_hi if "belly_plates" in feats else p_main,
            cap_end=p_main,
        )
        # Smooth 4-station neck collar bridging chest to Joe's head
        _add_neck_bridge(
            body,
            (0.0, y_chest + 0.02, torso_z + body_r * 0.38),
            body_r * 0.62,
            body_r * 0.58,
            head_c,
            head_s,
            p_main,
            pal_front=p_hi if "belly_plates" in feats else None,
            pal_accent=p_dark,
        )
        _add_back_and_special(
            body, pal, torso_z, torso_z + body_r * 0.82, body_r, feats,
            back_y=y_mid + 0.10, head_c=head_c, head_s=head_s, btype=btype,
        )
        _add_surface_accents(body, pal, btype, torso_z, torso_z + body_r * 0.82, body_r, feats, y_chest=y_chest, y_rump=y_rump)
        for tag, is_front, side, lx, ly in (
            ("arm_l", True, 1, body_r * 0.72, y_chest + 0.08),
            ("arm_r", True, -1, body_r * 0.72, y_chest + 0.08),
            ("leg_l", False, 1, body_r * 0.74, y_rump - 0.10),
            ("leg_r", False, -1, body_r * 0.74, y_rump - 0.10),
        ):
            _add_quad_leg_sculpted(body, is_front, side, tag, lx, ly, torso_z - 0.02, 0.068, p_main, p_dark, p_horn)
        _add_tail_features(body, pal, torso_z + 0.04, y_rump, feats)
        _add_wings(body, pal, torso_z + body_r * 0.72, body_r, feats)

    elif btype == "serpent":
        # Sinuous 2-loop coiled sea-serpent / dragon body from grounded outer coil up to poised arched neck
        r_coil = body_r * 0.72
        z_coil = max(0.145, r_coil + 0.006)
        ctrl = [
            (0.24, 0.56, z_coil + 0.02),
            (0.30, 0.24, z_coil),
            (0.04, 0.03, z_coil),
            (-0.24, 0.16, z_coil),
            (-0.26, 0.46, z_coil + 0.02),
            (0.02, 0.54, z_coil + 0.07),
            (0.20, 0.34, z_coil + 0.13),
            (0.03, 0.14, z_coil + 0.23),
            (-0.05, 0.08, 0.45),
            (0.00, -0.01, 0.58),
            (neck_x, neck_y, neck_z),
        ]
        radii = [
            (body_r * 0.24, body_r * 0.22),
            (r_coil * 0.72, r_coil * 0.70),
            (r_coil * 0.92, r_coil * 0.88),
            (r_coil * 1.02, r_coil * 0.98),
            (r_coil * 1.00, r_coil * 0.96),
            (r_coil * 0.96, r_coil * 0.92),
            (body_r * 0.86, body_r * 0.82),
            (body_r * 0.80, body_r * 0.76),
            (body_r * 0.74, body_r * 0.72),
            (neck_rx * 1.04, neck_ry * 1.04),
        ]
        segs = 12
        b_idx = _belly_idx(segs)

        def serp_pal(_k: int, i: int) -> str:
            if "belly_plates" in feats and i in b_idx:
                return p_hi
            return p_main

        pts, tans, _u, frames_v = _catmull_tube(
            body,
            ctrl,
            radii,
            segs=segs,
            samples=3,
            pal_fn=serp_pal,
            tag_fn=lambda t: "tail" if t < 0.35 else "body",
            cap_start=p_dark,
            cap_end=p_main,
        )
        # Sculpted dorsal spine crest fins pointing upward/back along the upper spine
        if "dorsal_spikes" in feats:
            body.tag = "body"
            for idx in range(6, len(pts) - 2, 2):
                p = pts[idx]
                tan = tans[idx]
                back_n = frames_v[idx]
                if back_n.y < 0.0:
                    back_n = -back_n
                # Keep dorsal fins pointing up & back, never downward through the ground coil
                dorsal_dir = Vector((back_n.x * 0.5, max(0.35, back_n.y), max(0.45, back_n.z))).normalized()
                r_loc = body_r * (0.35 + 0.48 * (1.0 - idx / len(pts)))
                base0 = p + dorsal_dir * (r_loc * 0.72) - tan * 0.03
                base1 = p + dorsal_dir * (r_loc * 0.72) + tan * 0.04
                tip = p + dorsal_dir * (r_loc + 0.14) + Vector((0.0, 0.03, 0.05))
                _plate(body, [base0, base1, tip], (0.016, 0.0, 0.0), p_hi if idx % 4 == 1 else p_dark, p_dark)

        # Flared Gyarados-style cheek side-fins on serpents with crown_fin + whiskers
        if "crown_fin" in feats and "whiskers" in feats:
            body.tag = "head"
            hx, hy, hz = head_c
            sx, sy, sz = head_s
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (hx + 0.14 * sx * side, hy + 0.04, hz + 0.02),
                        (hx + 0.30 * sx * side, hy + 0.10, hz + 0.14),
                        (hx + 0.28 * sx * side, hy + 0.12, hz - 0.02),
                        (hx + 0.20 * sx * side, hy + 0.08, hz - 0.08),
                    ],
                    (0.0, 0.018, 0.0),
                    p_hi,
                    p_dark,
                )

        # Sculpted caudal fin, Dragonair pearl orbs, or segmented serpent tail-tip accent flush on pts[0]
        body.tag = "tail"
        p0 = pts[0]
        t_dir = (pts[0] - pts[1]).normalized() if len(pts) > 1 else Vector((0.0, 1.0, 0.0))
        if "dragonair_pearls" in feats:
            p_orb = _pal_get(pal, "orb", "dark", "_blue")
            # Twin glossy sapphire pearls near tail tip + orb necklace beneath chin
            for dist, rad in ((0.03, body_r * 0.24), (0.09, body_r * 0.20)):
                cp = p0 + t_dir * dist
                body.sphere((cp.x, cp.y, cp.z), rad, rad, rad, p_orb, segs=9, rings=5)
            body.cone((p0 + t_dir * 0.09), (p0 + t_dir * 0.18), body_r * 0.15, p_main, segs=6)
            body.tag = "body"
            body.sphere((neck_x, neck_y - 0.095, neck_z - 0.05), 0.054, 0.050, 0.054, p_orb, segs=10, rings=5)
        elif "tail_fin" in feats:
            _add_fin_blade(
                body,
                (p0.x, p0.y - 0.02, p0.z),
                (p0.x + 0.04, p0.y + 0.24, p0.z + 0.28),
                (p0.x + 0.04, p0.y + 0.30, p0.z + 0.06),
                (p0.x + 0.02, p0.y + 0.14, p0.z + 0.02),
                (0.020, 0.0, 0.0),
                p_hi,
                p_dark,
                p_dark,
                ray_count=3,
            )
            _add_fin_blade(
                body,
                (p0.x, p0.y, p0.z),
                (p0.x + 0.03, p0.y + 0.26, p0.z + 0.04),
                (p0.x + 0.04, p0.y + 0.22, p0.z - 0.14),
                (p0.x + 0.02, p0.y + 0.10, p0.z - 0.04),
                (0.018, 0.0, 0.0),
                p_main,
                p_hi,
                p_dark,
                ray_count=2,
            )
        else:
            # Segmented rattle / pearl-tip serpent tail accent
            for dist, rad, pk in ((0.02, body_r * 0.28, p_hi), (0.06, body_r * 0.23, p_dark), (0.10, body_r * 0.18, p_hi)):
                cp = p0 + t_dir * dist
                body.sphere((cp.x, cp.y, cp.z), rad, rad, rad, pk, segs=7, rings=3)
            tip_end = p0 + t_dir * 0.17
            body.cone((p0 + t_dir * 0.10), tip_end, body_r * 0.15, p_hi, segs=6)

        _add_neck_collar(body, head_c, head_s, body_r, p_main, p_dark, p_hi, feats)
        if "cobra_hood" in feats or "neck_frill" in feats:
            body.tag = "body"
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (0.04 * side, 0.01, neck_z - 0.19),
                        (body_r * 1.55 * side, 0.04, neck_z - 0.04),
                        (body_r * 1.32 * side, 0.06, neck_z + 0.11),
                        (0.06 * side, 0.03, neck_z + 0.05),
                    ],
                    (0.0, 0.028, 0.0),
                    p_main if "cobra_hood" in feats else p_hi,
                    p_dark,
                )
            if "cobra_hood" in feats:
                # Scary Arbok cobra hood eyespots & markings on the front face of the hood
                for side in (1, -1):
                    body.sphere((body_r * 0.92 * side, 0.004, neck_z - 0.01), 0.058, 0.018, 0.072, p_hi, segs=9, rings=4)
                    body.sphere((body_r * 0.92 * side, -0.008, neck_z - 0.01), 0.028, 0.014, 0.038, p_dark, segs=7, rings=3)

    elif btype == "avian":
        hip_z = 0.25
        torso_top_z = max(hip_z + 0.28, neck_z - 0.02)
        body.tag = "body"
        avian_sec = core.Sec(
            [
                (hip_z - 0.04, 0.08, body_r * 0.56, body_r * 0.54, body_r * 0.62),
                (hip_z + 0.10, 0.04, body_r * 0.90, body_r * 0.88, body_r * 0.94),
                (hip_z + 0.24, 0.00, body_r * 0.84, body_r * 0.82, body_r * 0.84),
                (torso_top_z - 0.04, neck_y + 0.01, body_r * 0.60, body_r * 0.56, body_r * 0.60),
                (neck_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
            ],
            pf=0.92,
            pb=1.0,
        )
        segs = 14
        b_idx = _belly_idx(segs)
        body.loft(
            [avian_sec.ring(z, segs) for z in avian_sec.z],
            lambda k, i: p_hi if (i in b_idx and k < 3) else p_main,
            cap_start=p_dark,
            cap_end=p_main,
        )
        _add_neck_collar(body, head_c, head_s, body_r * 0.86, p_main, p_dark, p_hi, feats)
        _add_back_and_special(body, pal, hip_z + 0.16, torso_top_z, body_r * 0.88, feats, head_c=head_c, head_s=head_s, btype=btype)
        if "no_arms" not in feats:
            wing_feats = feats | ({"wings_bird"} if not (feats & {"wings_bat", "wings_flame", "wings_dragon", "spiky_wings", "wings_butterfly"}) else set())
            _add_wings(body, pal, torso_top_z - 0.02, body_r * 0.86, wing_feats)
        elif "triple_neck_heads" in feats:
            # Dodrio small twin black wing-plume tufts on flanks
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                _plate(
                    body,
                    [(body_r * 0.78 * side, 0.02, hip_z + 0.18), ((body_r + 0.12) * side, 0.08, hip_z + 0.24), ((body_r + 0.10) * side, 0.14, hip_z + 0.08)],
                    (0.0, 0.016, 0.0),
                    p_dark,
                    p_main,
                )
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            _add_avian_leg_sculpted(body, side, tag, body_r * 0.52, hip_z, p_dark, p_horn)
        if "ribbon_tail" in feats or "tail_flame" in feats:
            _add_tail_features(body, pal, hip_z + 0.04, body_r * 0.70, feats)
        else:
            # Layered 5-feather fanned tail plume with quill ribs
            body.tag = "tail"
            for idx, ang in enumerate((-0.44, -0.22, 0.0, 0.22, 0.44)):
                dx = math.sin(ang) * 0.20
                dy_ext = 0.42 if idx % 2 == 0 else 0.36
                dz_ext = 0.20 if idx % 2 == 0 else 0.15
                _plate(
                    body,
                    [
                        (0.0, 0.14, hip_z + 0.02),
                        (dx - 0.036, dy_ext, hip_z + dz_ext),
                        (dx + 0.036, dy_ext, hip_z + dz_ext),
                    ],
                    (0.0, 0.016, 0.0),
                    p_hi if idx % 2 == 0 else p_main,
                    p_dark,
                )
                body.limb([((0.0, 0.14, hip_z + 0.02), 0.008, 0.008), ((dx, dy_ext - 0.02, hip_z + dz_ext), 0.004, 0.004)], p_dark, segs=4)

    elif btype == "aquatic":
        if "tentacles" in feats:
            torso_z = 0.34
            body.tag = "body"
            aqua_sec = core.Sec(
                [
                    (0.24, 0.02, body_r * 0.82, body_r * 0.78, body_r * 0.84),
                    (0.38, 0.00, body_r * 1.02, body_r * 0.96, body_r * 1.02),
                    (max(0.46, neck_z - 0.02), neck_y, body_r * 0.74, body_r * 0.68, body_r * 0.76),
                    (max(0.48, neck_z), neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                ],
                pf=0.92,
                pb=1.0,
            )
            body.loft([aqua_sec.ring(z, 14) for z in aqua_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            _add_back_and_special(body, pal, torso_z, torso_z + 0.14, body_r * 0.95, feats, head_c=head_c, head_s=head_s, btype=btype)
            # Graceful multi-station grounded tentacles (no floating cubes!)
            for i in range(6):
                ang = -math.pi * 0.82 + math.pi * 1.64 * i / 5
                sx = math.cos(ang) * body_r * 0.72
                sy = math.sin(ang) * body_r * 0.65
                body.tag = "leg_l" if sx >= 0 else "leg_r"
                _catmull_tube(
                    body,
                    [
                        (sx * 0.75, sy * 0.75, 0.26),
                        (sx * 1.15, sy * 1.15, 0.14),
                        (sx * 1.40, sy * 1.35, 0.022),
                    ],
                    [(0.042, 0.042), (0.030, 0.030), (0.020, 0.020)],
                    segs=6,
                    samples=2,
                    pal_fn=p_main if i % 2 == 0 else p_dark,
                    cap_end=p_hi,
                )
        else:
            # Hydrodynamic swimmer resting on a sculpted ocean wave crest grounded at Z=0
            torso_z = min(0.38, max(0.28, head_c[2] - 0.14))
            body.tag = "body"
            segs = 14
            b_idx = _belly_idx(segs)
            swimmer_sec = core.Sec(
                [
                    (0.10, 0.10, body_r * 0.68, body_r * 0.64, body_r * 0.72),
                    (0.24, 0.04, body_r * 0.96, body_r * 0.92, body_r * 0.98),
                    (0.40, -0.02, body_r * 0.86, body_r * 0.82, body_r * 0.88),
                    (max(0.44, neck_z), neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                ],
                pf=0.90,
                pb=1.0,
            )
            body.loft(
                [swimmer_sec.ring(z, segs) for z in swimmer_sec.z],
                (lambda _k, i: p_hi if i in b_idx else p_main) if "belly_plates" in feats else p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
            # Grounded sculpted wave crest base (Z = 0.0 .. 0.12)
            body.tag = "root"
            wave_sec = core.Sec(
                [
                    (0.00, 0.02, body_r * 1.32, body_r * 1.24, body_r * 1.34),
                    (0.06, 0.03, body_r * 1.12, body_r * 1.06, body_r * 1.14),
                    (0.12, 0.06, body_r * 0.78, body_r * 0.74, body_r * 0.82),
                ],
                pf=0.95,
                pb=1.0,
            )
            body.loft([wave_sec.ring(z, 12) for z in wave_sec.z], lambda k, _i: p_hi if k == 1 else p_dark, cap_start=p_dark, cap_end=p_hi)

            _add_back_and_special(body, pal, torso_z, torso_z + body_r * 0.8, body_r * 0.92, feats, head_c=head_c, head_s=head_s, btype=btype)
            if neck_z >= 0.40:
                _add_neck_collar(body, head_c, head_s, body_r * 0.86, p_main, p_dark, p_hi, feats)
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                body.sphere((body_r * 0.78 * side, 0.01, torso_z - 0.02), 0.044, 0.046, 0.040, p_dark, segs=7, rings=4)
                _add_fin_blade(
                    body,
                    (body_r * 0.78 * side, -0.02, torso_z + 0.02),
                    ((body_r + 0.27) * side, 0.04, torso_z - 0.04),
                    ((body_r + 0.19) * side, 0.15, torso_z - 0.13),
                    (body_r * 0.72 * side, 0.10, torso_z - 0.10),
                    (0.0, 0.018, -0.008),
                    p_hi,
                    p_dark,
                    p_dark,
                    ray_count=3,
                )
            _add_tail_features(body, pal, 0.18, body_r * 0.95, feats | {"tail_fin"})
            _add_wings(body, pal, torso_z + body_r * 0.55, body_r * 0.9, feats)

    elif btype == "floating":
        if "orb_body" in feats:
            torso_z = max(0.38, head_c[2] - 0.06)
            body.tag = "body"
            # Crisp 16-sided orb loft (clean upper/lower hemisphere split for Voltorb/Electrode)
            orb_r = body_r * 1.12
            rings = []
            segs = 16
            for r_i in range(1, 7):
                phi = -math.pi / 2 + math.pi * r_i / 7
                cp, sp = math.cos(phi), math.sin(phi)
                rings.append([
                    Vector((orb_r * cp * math.cos(-math.pi / 2 + 2.0 * math.pi * s / segs), 0.03 + orb_r * cp * math.sin(-math.pi / 2 + 2.0 * math.pi * s / segs), torso_z + orb_r * sp))
                    for s in range(segs)
                ])
            has_split = not (feats & {"magnets", "gas_halo", "gas_mine", "twin_mine", "shell_back", "flower_back"})
            body.loft(
                rings,
                (lambda k, _i: p_hi if (has_split and k < 2) else p_main),
                cap_start=p_hi if has_split else p_main,
                cap_end=p_main,
            )
            _add_back_and_special(body, pal, torso_z, torso_z + orb_r, body_r, feats, head_c=head_c, head_s=head_s, btype=btype)
            _add_wings(body, pal, torso_z + orb_r * 0.55, body_r, feats)
            if "multi_heads" in feats and "twin_mine" not in feats:
                for side in (1, -1):
                    body.sphere((0.26 * side, 0.04, torso_z - 0.06), 0.14, 0.14, 0.14, p_dark, segs=10, rings=5)

        elif "star_points" in feats:
            torso_z = 0.48
            body.tag = "body"
            body.sphere((0.0, 0.03, torso_z), body_r, body_r * 0.72, body_r, p_main, segs=12, rings=6)
            _add_back_and_special(body, pal, torso_z, torso_z + body_r, body_r, feats, head_c=head_c, head_s=head_s, btype=btype)

        elif "gas_halo" in feats:
            # Ghostly floater (e.g., Haunter) with tapered spectral lower wisp
            torso_z = 0.44
            body.tag = "body"
            ghost_sec = core.Sec(
                [
                    (0.16, 0.08, 0.03, 0.03, 0.04),
                    (0.28, 0.04, body_r * 0.58, body_r * 0.52, body_r * 0.62),
                    (0.42, 0.01, body_r * 0.92, body_r * 0.84, body_r * 0.92),
                    (max(0.46, neck_z), neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                ],
                pf=0.90,
                pb=1.0,
            )
            body.loft([ghost_sec.ring(z, 12) for z in ghost_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            for ox, oz in ((0.08, 0.13), (-0.08, 0.13), (0.0, 0.10)):
                body.cone((ox * 0.6, 0.06, 0.24), (ox * 1.4, 0.14, oz), 0.042, p_dark, segs=5)
            _add_back_and_special(body, pal, torso_z, torso_z + body_r * 0.7, body_r, feats, head_c=head_c, head_s=head_s, btype=btype)
            _add_arms(body, pal, body_r * 0.92, torso_z + 0.02, feats)

        else:
            # Sleek tapered floater (Mewjoe, Zubatjoe, Golbatjoe, Venomothjoe, etc.)
            base_z = 0.26
            top_z = max(base_z + 0.18, neck_z)
            mid_z = 0.5 * (base_z + top_z)
            body.tag = "body"
            segs = 14
            b_idx = _belly_idx(segs)
            float_sec = core.Sec(
                [
                    (base_z, 0.03, body_r * 0.74, body_r * 0.70, body_r * 0.78),
                    (base_z + (top_z - base_z) * 0.34, 0.02, body_r * 0.94, body_r * 0.88, body_r * 0.96),
                    (base_z + (top_z - base_z) * 0.70, 0.00, body_r * 0.72, body_r * 0.66, body_r * 0.72),
                    (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                ],
                pf=0.90,
                pb=1.0,
            )
            body.loft(
                [float_sec.ring(z, segs) for z in float_sec.z],
                (lambda _k, i: p_hi if i in b_idx else p_main) if "belly_plates" in feats else p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
            if neck_z >= 0.38:
                _add_neck_collar(body, head_c, head_s, body_r * 0.88, p_main, p_dark, p_hi, feats)
            _add_back_and_special(body, pal, mid_z, top_z - 0.04, body_r, feats, head_c=head_c, head_s=head_s, btype=btype)

            if feats & {"wings_bat", "wings_bug", "wings_butterfly"}:
                _add_wings(body, pal, top_z - 0.06, body_r * 0.85, feats)
            else:
                _add_arms(body, pal, body_r * 0.78, base_z + (top_z - base_z) * 0.66, feats)

            # Tucked feline hind paws ONLY render when "mew_pose" in feats (never on bats, moths, ghosts, etc.)
            if "mew_pose" in feats:
                for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                    body.tag = tag
                    body.limb(
                        [
                            ((body_r * 0.56 * side, 0.02, base_z + 0.04), 0.050, 0.054),
                            ((body_r * 0.70 * side, -0.04, base_z - 0.04), 0.036, 0.040),
                            ((body_r * 0.64 * side, 0.01, base_z - 0.11), 0.026, 0.028),
                            ((body_r * 0.62 * side, -0.08, base_z - 0.13), 0.024, 0.024),
                        ],
                        p_main,
                        segs=7,
                        cap_start=p_main,
                        cap_end=p_main,
                    )
                    paw_c = (body_r * 0.62 * side, -0.10, base_z - 0.13)
                    body.sphere(paw_c, 0.028, 0.046, 0.022, p_hi, segs=6, rings=3)
                    for dx in (-0.014, 0.0, 0.014):
                        body.sphere((paw_c[0] + dx, paw_c[1] - 0.042, paw_c[2] - 0.004), 0.009, 0.014, 0.009, p_main, segs=5, rings=2)

            if "tail_long" in feats:
                # Iconic long sweeping S-curved whip tail rising gracefully behind Mewjoe
                body.tag = "tail"
                tail_tip = (-0.08, body_r + 0.12, base_z + 0.60)
                _catmull_tube(
                    body,
                    [
                        (0.0, body_r * 0.62, base_z + 0.05),
                        (0.06, body_r + 0.14, base_z + 0.02),
                        (0.14, body_r + 0.24, base_z + 0.18),
                        (0.06, body_r + 0.26, base_z + 0.38),
                        (-0.04, body_r + 0.18, base_z + 0.52),
                        tail_tip,
                    ],
                    [(0.040, 0.040), (0.028, 0.028), (0.022, 0.022), (0.020, 0.020), (0.028, 0.028), (0.036, 0.036)],
                    segs=7,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_dark,
                    cap_end=p_hi,
                )
                body.sphere((-0.06, body_r + 0.15, base_z + 0.56), 0.032, 0.032, 0.020, p_dark, segs=7, rings=3)
                body.sphere(tail_tip, 0.044, 0.044, 0.044, p_hi, segs=7, rings=4)
            elif feats & {"tail_spike", "tail_curly", "tail_fin", "bat_streamers"}:
                _add_tail_features(body, pal, base_z + 0.04, body_r * 0.85, feats)

    elif btype == "diglett":
        _build_diglett(body, pal, head_c, head_s, body_r, feats)

    elif btype == "exeggutor":
        _build_exeggutor(body, pal, head_c, head_s, body_r, feats)

    elif btype == "exeggcute":
        _build_exeggcute(body, pal, head_c, head_s, body_r, feats)

    elif btype == "radish":
        _build_radish(body, pal, head_c, head_s, body_r, feats)

    elif btype == "pitcher":
        _build_pitcher(body, pal, head_c, head_s, body_r, feats)

    elif btype == "tangela":
        _build_tangela(body, pal, head_c, head_s, body_r, feats)

    elif btype == "caterpillar":
        _build_caterpillar(body, pal, head_c, head_s, body_r, feats)

    elif btype == "cocoon":
        _build_cocoon(body, pal, head_c, head_s, body_r, feats)

    elif btype == "starfish":
        _build_starfish(body, pal, head_c, head_s, body_r, feats)

    elif btype == "pokeball":
        _build_pokeball(body, pal, head_c, head_s, body_r, feats)

    elif btype == "magnet":
        _build_magnet(body, pal, head_c, head_s, body_r, feats)

    elif btype == "porygon":
        _build_porygon(body, pal, head_c, head_s, body_r, feats)

    elif btype == "bivalve":
        _build_bivalve(body, pal, head_c, head_s, body_r, feats)

    elif btype == "seahorse":
        _build_seahorse(body, pal, head_c, head_s, body_r, feats)

    elif btype == "fish":
        _build_fish(body, pal, head_c, head_s, body_r, feats)

    elif btype == "jellyfish":
        _build_jellyfish(body, pal, head_c, head_s, body_r, feats)

    elif btype == "seal":
        _build_seal(body, pal, head_c, head_s, body_r, feats)

    elif btype == "crab":
        _build_crab(body, pal, head_c, head_s, body_r, feats)

    elif btype == "snorlax":
        _build_snorlax(body, pal, head_c, head_s, body_r, feats)

    elif btype == "blob":
        body.tag = "body"
        # Organic tiered ooze Sec body grounded at Z=0 with dripping puddle lobes
        blob_sec = core.Sec(
            [
                (0.00, 0.02, body_r * 1.48, body_r * 1.38, body_r * 1.48),
                (0.08, 0.03, body_r * 1.36, body_r * 1.26, body_r * 1.36),
                (0.22, 0.02, body_r * 1.12, body_r * 1.04, body_r * 1.14),
                (max(0.30, neck_z), neck_y, neck_rx, neck_ry, neck_ry * 1.05),
            ],
            pf=0.95,
            pb=1.0,
        )
        body.loft([blob_sec.ring(z, 14) for z in blob_sec.z], lambda k, _i: p_dark if k == 0 else p_main, cap_start=p_dark, cap_end=p_main)
        for a_deg in (15, 75, 135, 195, 255, 315):
            a = math.radians(a_deg)
            body.cone((math.cos(a) * body_r * 1.28, 0.02 + math.sin(a) * body_r * 1.18, 0.055), (math.cos(a) * body_r * 1.56, 0.02 + math.sin(a) * body_r * 1.46, 0.015), 0.068, p_dark, segs=6)
        _add_arms(body, pal, body_r * 1.05, 0.25, feats)

    elif btype in ("insect", "plant", "shell"):
        body.tag = "body"
        if "mound_base" in feats:
            # Grounded sculpted soil/chrysalis mound + smooth tapered trunk/body
            mound_sec = core.Sec(
                [
                    (0.00, 0.02, max(0.28, body_r * 1.32), max(0.26, body_r * 1.24), max(0.28, body_r * 1.32)),
                    (0.08, 0.02, max(0.22, body_r * 1.05), max(0.20, body_r * 0.98), max(0.22, body_r * 1.05)),
                    (0.14, 0.01, body_r * 0.80, body_r * 0.76, body_r * 0.80),
                ],
                pf=0.92,
                pb=1.0,
            )
            body.loft([mound_sec.ring(z, 12) for z in mound_sec.z], p_dark, cap_start=p_dark, cap_end=p_dark)
            trunk_top = max(0.42, neck_z)
            trunk_sec = core.Sec(
                [
                    (0.10, 0.00, body_r * 0.78, body_r * 0.74, body_r * 0.78),
                    (0.5 * (0.10 + trunk_top), 0.00, body_r * 0.72, body_r * 0.68, body_r * 0.72),
                    (trunk_top, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                ],
                pf=0.95,
                pb=1.0,
            )
            body.loft([trunk_sec.ring(z, 12) for z in trunk_sec.z], lambda k, _i: p_dark if (k % 2 == 1 and btype == "plant") else p_main, cap_start=p_main, cap_end=p_main)
            if "multi_heads" in feats:
                for side in (1, -1):
                    body.cone((0.18 * side, 0.08, 0.08), (0.18 * side, 0.08, 0.36), 0.088, p_main, segs=8, r_tip=0.082)
                    body.sphere((0.18 * side, 0.08, 0.38), 0.088, 0.088, 0.088, p_main, segs=8, rings=4)
            _add_back_and_special(body, pal, 0.28, trunk_top, body_r, feats, head_c=head_c, head_s=head_s, btype=btype)
        else:
            hip_z = 0.23
            top_z = max(hip_z + 0.20, neck_z)
            segs = 14
            b_idx = _belly_idx(segs)
            if btype == "insect":
                # Segmented thorax + pinched waist + lower abdomen
                ins_sec = core.Sec(
                    [
                        (hip_z - 0.04, 0.08, body_r * 0.72, body_r * 0.68, body_r * 0.78),
                        (hip_z + 0.07, 0.06, body_r * 0.96, body_r * 0.88, body_r * 1.02),
                        (hip_z + 0.16, 0.02, body_r * 0.68, body_r * 0.64, body_r * 0.70),
                        (hip_z + 0.25, 0.00, body_r * 0.86, body_r * 0.80, body_r * 0.88),
                        (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                    ],
                    pf=0.92,
                    pb=1.0,
                )
            else:
                ins_sec = core.Sec(
                    [
                        (hip_z - 0.04, 0.04, body_r * 0.80, body_r * 0.78, body_r * 0.84),
                        (0.5 * (hip_z + top_z), 0.02, body_r * 0.98, body_r * 0.94, body_r * 0.98),
                        (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                    ],
                    pf=0.92,
                    pb=1.0,
                )
            body.loft(
                [ins_sec.ring(z, segs) for z in ins_sec.z],
                (lambda _k, i: p_hi if i in b_idx else p_main) if "belly_plates" in feats else p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
            if btype == "insect" or neck_z >= 0.42:
                _add_neck_collar(body, head_c, head_s, body_r * 0.88, p_main, p_dark, p_hi, feats)
            _add_back_and_special(body, pal, 0.5 * (hip_z + top_z), top_z - 0.04, body_r, feats, head_c=head_c, head_s=head_s, btype=btype)
            _add_surface_accents(body, pal, btype, 0.5 * (hip_z + top_z), top_z - 0.04, body_r, feats)
            _add_wings(body, pal, top_z - 0.04, body_r * 0.86, feats)
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                _add_biped_leg_sculpted(body, side, tag, body_r * 0.68, hip_z, 0.056, 0.044, p_dark, p_dark, p_horn, claw_count=2, feats=feats)
            if btype == "insect":
                _add_arms(body, pal, body_r * 0.86, hip_z + (top_z - hip_z) * 0.68, feats)
            tail_set = {"tail_long", "tail_curly", "tail_flame", "tail_fin", "tail_spike", "tail_multi", "tail_leaf", "wasp_body", "shellder_tail", "nine_tails", "six_tails", "three_whip_tails", "fluffy_tail", "ribbon_tail", "bat_streamers"}
            if feats & tail_set:
                _add_tail_features(body, pal, hip_z + 0.04, body_r * 0.88, feats)

    else:
        # "biped" | "humanoid" — Athletic sculpted Sec torso + collar + articulated arms & legs
        hip_z = 0.27 if btype == "humanoid" else 0.24
        top_z = max(hip_z + 0.26, neck_z)
        waist_z = hip_z + (top_z - hip_z) * 0.34
        chest_z = hip_z + (top_z - hip_z) * 0.72
        sh_z = hip_z + (top_z - hip_z) * 0.90
        body.tag = "body"
        segs = 14
        b_idx = _belly_idx(segs)

        if "jynx_gown" in feats:
            # Sweeping flared crimson-red & gold Jynx ballgown grounded at Z=0
            gown_sec = core.Sec(
                [
                    (0.00, 0.02, body_r * 1.72, body_r * 1.60, body_r * 1.70),
                    (0.14, 0.02, body_r * 1.42, body_r * 1.32, body_r * 1.42),
                    (waist_z, 0.01, body_r * 0.84, body_r * 0.76, body_r * 0.82),
                    (chest_z, 0.00, body_r * 1.02, body_r * 0.86, body_r * 0.90),
                    (sh_z, -0.01, body_r * 0.84, body_r * 0.68, body_r * 0.74),
                    (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                ],
                pf=0.90,
                pb=1.0,
            )
            body.loft(
                [gown_sec.ring(z, segs) for z in gown_sec.z],
                lambda k, _i: p_hi if k == 0 else (p_hi if k == 3 else p_main),
                cap_start=p_main,
                cap_end=p_main,
            )
            # Golden scalloped ruffled hem trim around skirt base
            for i in range(10):
                a = 2.0 * math.pi * i / 10.0
                body.sphere((math.cos(a) * body_r * 1.62, 0.02 + math.sin(a) * body_r * 1.50, 0.036), 0.068, 0.068, 0.042, p_hi, segs=7, rings=3)
        else:
            if btype == "humanoid":
                torso_sec = core.Sec(
                    [
                        (hip_z - 0.04, 0.02, body_r * 0.72, body_r * 0.68, body_r * 0.74),
                        (waist_z, 0.01, body_r * 0.66, body_r * 0.62, body_r * 0.68),
                        (chest_z, 0.00, body_r * 1.04, body_r * 0.86, body_r * 0.92),
                        (sh_z, -0.01, body_r * 0.86, body_r * 0.70, body_r * 0.76),
                        (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                    ],
                    pf=0.88,
                    pb=1.0,
                )
            else:
                torso_sec = core.Sec(
                    [
                        (hip_z - 0.04, 0.02, body_r * 0.82, body_r * 0.78, body_r * 0.86),
                        (waist_z, 0.02, body_r * 0.98, body_r * 0.92, body_r * 0.98),
                        (chest_z, 0.00, body_r * 0.86, body_r * 0.78, body_r * 0.86),
                        (sh_z, -0.01, body_r * 0.70, body_r * 0.62, body_r * 0.68),
                        (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                    ],
                    pf=0.90,
                    pb=1.0,
                )

            is_drowzee = cid.startswith("drowzee")

            def biped_pal(k: int, i: int) -> str:
                if is_drowzee:
                    return p_dark if k <= 1 else p_main
                if "arms_four" in feats:
                    # Machamp-style dark wrestling trunks at hip + sculpted slate torso
                    return p_dark if k == 0 else p_main
                if "belly_plates" in feats and i in b_idx and k < 3:
                    return p_hi
                return p_main

            body.loft([torso_sec.ring(z, segs) for z in torso_sec.z], biped_pal, cap_start=p_dark, cap_end=p_main)

            # Championship belt band & buckle on Machamp (`arms_four`)
            if "arms_four" in feats:
                belt_sec = core.Sec(
                    [
                        (waist_z - 0.032, 0.01, body_r * 0.71, body_r * 0.68, body_r * 0.72),
                        (waist_z + 0.032, 0.01, body_r * 0.71, body_r * 0.68, body_r * 0.72),
                    ],
                    pf=0.88,
                    pb=1.0,
                )
                body.loft([belt_sec.ring(z, segs) for z in belt_sec.z], lambda _k, i: p_hi if i in b_idx else p_dark, cap_start=p_dark, cap_end=p_dark)

        _add_back_and_special(body, pal, waist_z + 0.06, chest_z + 0.06, body_r, feats, head_c=head_c, head_s=head_s, btype=btype)
        _add_surface_accents(body, pal, btype, waist_z + 0.06, chest_z + 0.06, body_r, feats)
        _add_neck_collar(body, head_c, head_s, body_r, p_main, p_dark, p_hi, feats)
        _add_arms(body, pal, body_r * (0.98 if btype == "humanoid" else 0.90), chest_z + 0.02, feats)
        if "stripe" in pal and "arms_claw" in feats:
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                body.limb(
                    [((body_r * 0.88 * side, -0.02, chest_z + 0.01), 0.020, 0.020), (((body_r + 0.12) * side, -0.05, chest_z - 0.07), 0.016, 0.016)],
                    "stripe",
                    segs=5,
                )
        if "jynx_gown" not in feats:
            leg_main = p_dark if cid.startswith("drowzee") else p_main
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                _add_biped_leg_sculpted(body, side, tag, body_r * 0.66, hip_z, 0.072, 0.056, leg_main, p_dark, p_horn, claw_count=3, feats=feats)
        tail_set = {"tail_long", "tail_curly", "tail_flame", "tail_fin", "tail_spike", "tail_multi", "tail_leaf", "wasp_body", "shellder_tail", "nine_tails", "six_tails", "three_whip_tails", "fluffy_tail", "ribbon_tail", "bat_streamers"}
        if feats & tail_set:
            _add_tail_features(body, pal, hip_z + 0.04, body_r * 0.88, feats)
        _add_wings(body, pal, chest_z + 0.06, body_r, feats)

    core.finalize(body, mat_pal, col, seed=seed + 1, jitter=0.025, shade_min=0.76)

    # ----------------------------------------------------------------------------------
    # 8-bone armature & tag skinning
    # ----------------------------------------------------------------------------------
    arm_z = head_c[2] - 0.24 if btype in ("biped", "humanoid", "avian", "snorlax", "porygon", "exeggutor", "pitcher") else 0.44
    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.02, 0.56)),
        ("Head", "Body", (0.0, -0.04, 0.56), (head_c[0], head_c[1], head_c[2] + 0.18)),
        ("Tail", "Body", (0.0, 0.18, 0.30), (0.0, 0.46, 0.40)),
        ("Arm.L", "Body", (body_r * 0.82, 0.0, arm_z), (body_r + 0.20, -0.10, arm_z - 0.08)),
        ("Arm.R", "Body", (-body_r * 0.82, 0.0, arm_z), (-body_r - 0.20, -0.10, arm_z - 0.08)),
        ("Leg.L", "Root", (body_r * 0.65, 0.0, 0.24), (body_r * 0.65, -0.02, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.65, 0.0, 0.24), (-body_r * 0.65, -0.02, 0.02)),
    ]
    arm = core.build_armature_from_spec(title, bones, col)
    core.skin_by_tags(arm, make_w_dict({"root": "Root", "body": "Body", "head": "Head", "tail": "Tail", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}))

    # ----------------------------------------------------------------------------------
    # Kinetic archetype-specific NLA choreography (Idle, Walk, Attack, Hit)
    # ----------------------------------------------------------------------------------
    is_winged = bool(feats & {"wings_bird", "wings_bat", "wings_bug", "wings_dragon", "wings_flame", "wings_butterfly", "spiky_wings", "wasp_body"}) or (btype == "avian" and "no_arms" not in feats)
    is_serpent = btype == "serpent"
    is_quad = btype in ("quadruped", "crab")
    is_float = btype in ("floating", "pokeball", "magnet")

    def idle(t: float):
        s = math.sin(2.0 * math.pi * t)
        c = math.cos(2.0 * math.pi * t)
        s2 = math.sin(4.0 * math.pi * t)
        c2 = math.cos(4.0 * math.pi * t)
        s_lag = math.sin(2.0 * math.pi * t - 0.65)
        c_lag = math.cos(2.0 * math.pi * t - 0.65)
        if is_winged:
            return (
                {
                    "Body": [((1, 0, 0), 4.5 * s + 1.5 * s2), ((0, 1, 0), 2.5 * c)],
                    "Head": [((1, 0, 0), -4.0 * s_lag), ((0, 0, 1), 4.5 * s)],
                    "Arm.L": [((0, 1, 0), 42.0 * s + 8.0 * s2), ((0, 0, 1), 8.0 * c_lag), ((1, 0, 0), -6.0 * s)],
                    "Arm.R": [((0, 1, 0), -42.0 * s - 8.0 * s2), ((0, 0, 1), -8.0 * c_lag), ((1, 0, 0), -6.0 * s)],
                    "Tail": [((1, 0, 0), 14.0 * c_lag), ((0, 0, 1), 8.0 * s_lag)],
                },
                (0.0, 0.0, 0.052 * (0.5 - 0.5 * c) if btype == "avian" or is_float else 0.024 * (0.5 - 0.5 * c)),
            )
        if is_serpent:
            w1 = math.sin(2.0 * math.pi * t)
            w2 = math.sin(2.0 * math.pi * t - 0.9)
            w3 = math.sin(2.0 * math.pi * t - 1.8)
            wt = math.sin(2.0 * math.pi * t + 1.1)
            return (
                {
                    "Root": [((0, 0, 1), 8.5 * w1), ((0, 1, 0), 4.5 * w1)],
                    "Body": [((0, 0, 1), 13.0 * w2), ((1, 0, 0), 5.5 * c)],
                    "Head": [((0, 0, 1), -12.0 * w3), ((1, 0, 0), 6.0 * w2), ((0, 1, 0), -4.0 * w1)],
                    "Tail": [((0, 0, 1), 22.0 * wt), ((0, 1, 0), -8.0 * wt), ((1, 0, 0), 6.0 * s2)],
                },
                (0.024 * w1, 0.0, 0.018 * (0.5 - 0.5 * c)),
            )
        if is_quad:
            return (
                {
                    "Body": [((1, 0, 0), 4.0 * s), ((0, 1, 0), 2.5 * c)],
                    "Head": [((1, 0, 0), 5.0 * c_lag), ((0, 1, 0), 6.0 * s), ((0, 0, 1), 5.0 * s_lag)],
                    "Arm.L": [((1, 0, 0), 3.0 * s)],
                    "Arm.R": [((1, 0, 0), -3.0 * s)],
                    "Tail": [((0, 0, 1), 22.0 * s2), ((1, 0, 0), 8.0 * s_lag)],
                },
                (0.0, 0.0, 0.016 * (0.5 - 0.5 * c2)),
            )
        if is_float:
            return (
                {
                    "Body": [((1, 0, 0), 6.5 * s), ((0, 1, 0), 5.0 * c), ((0, 0, 1), 4.0 * s2)],
                    "Head": [((1, 0, 0), -5.0 * s_lag), ((0, 0, 1), 7.5 * s), ((0, 1, 0), -4.0 * c)],
                    "Arm.L": [((1, 0, 0), 16.0 * s_lag), ((0, 1, 0), 10.0 * c)],
                    "Arm.R": [((1, 0, 0), -16.0 * s_lag), ((0, 1, 0), -10.0 * c)],
                    "Leg.L": [((1, 0, 0), 10.0 * s)],
                    "Leg.R": [((1, 0, 0), -10.0 * s)],
                    "Tail": [((0, 0, 1), 20.0 * s_lag), ((1, 0, 0), 12.0 * c_lag)],
                },
                (0.046 * s, 0.024 * s2, 0.056 * (0.5 - 0.5 * c)),
            )
        # Biped / humanoid / others: athletic breathing + weight shift + head look + tail sway
        return (
            {
                "Body": [((1, 0, 0), 4.2 * s), ((0, 0, 1), 4.5 * c), ((0, 1, 0), 2.5 * s)],
                "Head": [((1, 0, 0), 4.5 * s_lag), ((0, 0, 1), -4.5 * c), ((0, 1, 0), 3.0 * s)],
                "Arm.L": [((1, 0, 0), 9.0 * s_lag), ((0, 0, 1), 8.0 * s), ((0, 1, 0), 4.0 * c)],
                "Arm.R": [((1, 0, 0), -9.0 * s_lag), ((0, 0, 1), -8.0 * s), ((0, 1, 0), -4.0 * c)],
                "Tail": [((0, 0, 1), 16.0 * s_lag), ((1, 0, 0), 5.0 * c2)],
            },
            (0.012 * s, 0.0, 0.018 * (0.5 - 0.5 * c2)),
        )

    def walk(t: float):
        s = math.sin(2.0 * math.pi * t)
        c = math.cos(2.0 * math.pi * t)
        s2 = math.sin(4.0 * math.pi * t)
        c2 = math.cos(4.0 * math.pi * t)
        s_lag = math.sin(2.0 * math.pi * t - 0.55)
        if is_winged:
            return (
                {
                    "Body": [((1, 0, 0), 10.0 + 5.0 * c), ((0, 1, 0), 4.0 * s)],
                    "Head": [((1, 0, 0), -7.0 - 3.0 * c), ((0, 0, 1), -4.0 * s)],
                    "Arm.L": [((0, 1, 0), 64.0 * s), ((0, 0, 1), 14.0 * c), ((1, 0, 0), -10.0 * s_lag)],
                    "Arm.R": [((0, 1, 0), -64.0 * s), ((0, 0, 1), -14.0 * c), ((1, 0, 0), -10.0 * s_lag)],
                    "Leg.L": [((1, 0, 0), 18.0 * s)],
                    "Leg.R": [((1, 0, 0), -18.0 * s)],
                    "Tail": [((1, 0, 0), -14.0 * s_lag), ((0, 0, 1), 10.0 * c)],
                },
                (0.0, -0.024, 0.058 * (0.5 - 0.5 * c)),
            )
        if is_serpent:
            w1 = math.sin(2.0 * math.pi * t)
            w2 = math.sin(2.0 * math.pi * t - 1.0)
            w3 = math.sin(2.0 * math.pi * t - 2.0)
            wt = math.sin(2.0 * math.pi * t + 1.2)
            return (
                {
                    "Root": [((0, 0, 1), 17.0 * w1), ((0, 1, 0), 9.0 * w1)],
                    "Body": [((0, 0, 1), 24.0 * w2), ((1, 0, 0), 7.5 * c)],
                    "Head": [((0, 0, 1), -18.0 * w3), ((1, 0, 0), 7.0 + 3.0 * c)],
                    "Tail": [((0, 0, 1), 32.0 * wt), ((0, 1, 0), -12.0 * wt)],
                },
                (0.062 * w1, 0.0, 0.026 * abs(s)),
            )
        if is_quad:
            # Diagonal quadruped trot with spine flex, head bob, and tail whip
            return (
                {
                    "Body": [((0, 1, 0), 5.0 * s), ((1, 0, 0), 5.0 * c2), ((0, 0, 1), 6.0 * s)],
                    "Head": [((1, 0, 0), -5.0 * c2), ((0, 0, 1), -4.0 * s)],
                    "Arm.L": [((1, 0, 0), 30.0 * s)],
                    "Leg.R": [((1, 0, 0), 30.0 * s)],
                    "Arm.R": [((1, 0, 0), -30.0 * s)],
                    "Leg.L": [((1, 0, 0), -30.0 * s)],
                    "Tail": [((0, 0, 1), 22.0 * s_lag), ((1, 0, 0), 10.0 * c)],
                },
                (0.0, 0.0, 0.030 * abs(s)),
            )
        if is_float:
            return (
                {
                    "Body": [((1, 0, 0), 14.0 + 3.0 * c2), ((0, 1, 0), 8.0 * s)],
                    "Head": [((1, 0, 0), -10.0), ((0, 0, 1), -6.0 * s)],
                    "Arm.L": [((1, 0, 0), -24.0 * s_lag), ((0, 1, 0), 14.0 * c)],
                    "Arm.R": [((1, 0, 0), 24.0 * s_lag), ((0, 1, 0), -14.0 * c)],
                    "Leg.L": [((1, 0, 0), 14.0 * s)],
                    "Leg.R": [((1, 0, 0), -14.0 * s)],
                    "Tail": [((0, 0, 1), 24.0 * s_lag), ((1, 0, 0), 10.0 * c)],
                },
                (0.045 * s, -0.025, 0.050 * (0.5 - 0.5 * c)),
            )
        # Biped / humanoid athletic stride with hip/shoulder counter-twist & tail follow-through
        return (
            {
                "Body": [((0, 1, 0), 6.0 * s), ((0, 0, 1), 10.0 * s), ((1, 0, 0), 4.0 + 2.5 * c2)],
                "Head": [((0, 0, 1), -7.0 * s), ((1, 0, 0), -3.0 * c2)],
                "Leg.L": [((1, 0, 0), 30.0 * s)],
                "Leg.R": [((1, 0, 0), -30.0 * s)],
                "Arm.L": [((1, 0, 0), -28.0 * s_lag), ((0, 1, 0), 6.0 * c)],
                "Arm.R": [((1, 0, 0), 28.0 * s_lag), ((0, 1, 0), -6.0 * c)],
                "Tail": [((0, 0, 1), 22.0 * s_lag), ((1, 0, 0), 6.0 * s2)],
            },
            (0.015 * s, 0.0, 0.036 * abs(s)),
        )

    def attack(t: float):
        # Crisp 3-phase kinetic strike: coiled anticipation (0..0.24) -> explosive strike snap (0.24..0.44) -> follow-through & settle (0.44..1.0)
        if t < 0.24:
            wind = core.smooth(0.0, 0.24, t)
            strike = 0.0
            snap = 0.0
        elif t < 0.44:
            u = core.smooth(0.24, 0.44, t)
            wind = 1.0 - u
            strike = u
            snap = math.sin(u * math.pi)
        elif t < 0.58:
            u = core.smooth(0.44, 0.58, t)
            wind = 0.0
            strike = 1.0 - 0.12 * u
            snap = 0.0
        else:
            wind = 0.0
            strike = 0.88 * (1.0 - core.smooth(0.58, 1.0, t))
            snap = 0.0

        if is_winged:
            return (
                {
                    "Body": [((1, 0, 0), -18.0 * wind + 32.0 * strike)],
                    "Head": [((1, 0, 0), 10.0 * wind - 20.0 * strike)],
                    "Arm.L": [((0, 1, 0), -54.0 * wind + 74.0 * strike + 12.0 * snap), ((1, 0, 0), -36.0 * strike)],
                    "Arm.R": [((0, 1, 0), 54.0 * wind - 74.0 * strike - 12.0 * snap), ((1, 0, 0), -36.0 * strike)],
                    "Leg.L": [((1, 0, 0), 28.0 * strike)],
                    "Leg.R": [((1, 0, 0), 28.0 * strike)],
                    "Tail": [((1, 0, 0), -18.0 * wind + 24.0 * strike)],
                },
                (0.0, 0.10 * wind - 0.28 * strike, 0.09 * wind + 0.12 * strike),
            )
        if is_serpent:
            return (
                {
                    "Root": [((1, 0, 0), -16.0 * wind + 20.0 * strike)],
                    "Body": [((1, 0, 0), -22.0 * wind + 38.0 * strike), ((0, 0, 1), -16.0 * wind + 14.0 * strike)],
                    "Head": [((1, 0, 0), 18.0 * wind - 28.0 * strike)],
                    "Tail": [((0, 0, 1), 28.0 * wind - 24.0 * strike)],
                },
                (0.0, 0.12 * wind - 0.30 * strike, 0.04 * wind + 0.08 * strike),
            )
        if is_quad:
            return (
                {
                    "Body": [((1, 0, 0), -14.0 * wind + 28.0 * strike)],
                    "Head": [((1, 0, 0), 14.0 * wind - 20.0 * strike)],
                    "Arm.L": [((1, 0, 0), 26.0 * wind - 56.0 * strike - 10.0 * snap)],
                    "Arm.R": [((1, 0, 0), 26.0 * wind - 56.0 * strike - 10.0 * snap)],
                    "Leg.L": [((1, 0, 0), -22.0 * wind + 34.0 * strike)],
                    "Leg.R": [((1, 0, 0), -22.0 * wind + 34.0 * strike)],
                    "Tail": [((1, 0, 0), -16.0 * wind + 22.0 * strike)],
                },
                (0.0, 0.11 * wind - 0.28 * strike, -0.055 * wind + 0.13 * strike),
            )
        # Biped / humanoid / floating twisting wind-up punch/lunge with asymmetric strike snap
        return (
            {
                "Body": [((1, 0, 0), -16.0 * wind + 28.0 * strike), ((0, 0, 1), -24.0 * wind + 22.0 * strike)],
                "Head": [((1, 0, 0), 10.0 * wind - 16.0 * strike), ((0, 0, 1), 14.0 * wind - 14.0 * strike)],
                "Arm.L": [((1, 0, 0), 34.0 * wind - 74.0 * strike - 14.0 * snap), ((0, 1, 0), -20.0 * wind + 14.0 * strike)],
                "Arm.R": [((1, 0, 0), 22.0 * wind - 38.0 * strike), ((0, 1, 0), 18.0 * wind - 12.0 * strike)],
                "Leg.L": [((1, 0, 0), -14.0 * wind + 22.0 * strike)],
                "Leg.R": [((1, 0, 0), 14.0 * wind - 18.0 * strike)],
                "Tail": [((0, 0, 1), 20.0 * wind - 22.0 * strike)],
            },
            (0.0, 0.10 * wind - 0.27 * strike, 0.025 * wind + 0.090 * strike),
        )

    def hit(t: float):
        # Crisp impact snap (0..0.16) -> asymmetric stagger wobble (0.16..0.72) -> grounded recovery (0.72..1.0)
        if t < 0.16:
            recoil = core.smooth(0.0, 0.16, t)
            wobble = 0.0
        else:
            fade = 1.0 - core.smooth(0.16, 1.0, t)
            recoil = fade
            wobble = math.sin((t - 0.16) / 0.84 * math.pi * 3.0) * fade

        return (
            {
                "Body": [((1, 0, 0), -28.0 * recoil), ((0, 0, 1), 18.0 * wobble), ((0, 1, 0), 8.0 * wobble)],
                "Head": [((1, 0, 0), -20.0 * recoil), ((0, 1, 0), 14.0 * wobble), ((0, 0, 1), -10.0 * wobble)],
                "Arm.L": [((0, 1, 0), -40.0 * recoil), ((1, 0, 0), 24.0 * wobble)],
                "Arm.R": [((0, 1, 0), 40.0 * recoil), ((1, 0, 0), -24.0 * wobble)],
                "Tail": [((0, 0, 1), -24.0 * wobble), ((1, 0, 0), 14.0 * recoil)],
            },
            (0.036 * wobble, 0.18 * recoil, 0.030 * recoil),
        )

    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[{cid}] {total} tris | {len(arm.data.bones)} bones")

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in (("Idle", 2.4, idle), ("Walk", 0.85, walk), ("Attack", 0.95, attack), ("Hit", 0.65, hit)):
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
