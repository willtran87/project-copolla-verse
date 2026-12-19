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

from contextlib import contextmanager
import math
import os
import shutil
import sys
import tempfile
import time

import bpy
from mathutils import Matrix, Quaternion, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402

TAGS = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r", "fx_a", "fx_b"]

_FX_CTX: dict[str, tuple[str, tuple[float, float, float], tuple[float, float, float]]] = {}


def _merge_fx_rots(rots: dict, fx_rots: dict) -> dict:
    if not fx_rots:
        return rots
    out = dict(rots)
    out.update(fx_rots)
    return out


def _fx_motion(
    fx_kind: str,
    mode: str,
    t: float,
    wind: float = 0.0,
    strike: float = 0.0,
    snap: float = 0.0,
    recoil: float = 0.0,
    wobble: float = 0.0,
) -> tuple[dict, dict]:
    """Return `(fx_rots, fx_extras)` for `FxA`/`FxB` across Idle/Walk/Attack/Hit with seamless integer-harmonic loops."""
    tau = 2.0 * math.pi * t
    s1, c1 = math.sin(tau), math.cos(tau)
    s2, c2 = math.sin(2.0 * tau), math.cos(2.0 * tau)
    s3 = math.sin(3.0 * tau)
    s4 = math.sin(4.0 * tau)

    if fx_kind in ("flame", "tail_flame"):
        if mode == "idle":
            sya = 1.02 + 0.14 * s2 + 0.06 * s3
            rxa = 1.0 - 0.06 * s2
            syb = 1.02 + 0.14 * math.sin(2.0 * tau + 2.1) + 0.06 * math.sin(3.0 * tau + 1.2)
            rxb = 1.0 - 0.06 * math.sin(2.0 * tau + 2.1)
            return (
                {
                    "FxA": [((0, 1, 0), 11.0 * s2), ((1, 0, 0), 7.0 * c1)],
                    "FxB": [((0, 1, 0), -12.0 * math.sin(2.0 * tau + 1.6)), ((1, 0, 0), -8.0 * math.cos(tau + 1.0))],
                },
                {
                    "FxA": {"scale": (rxa, sya, rxa)},
                    "FxB": {"scale": (rxb, syb, rxb), "loc": (0.0, 0.0, 0.014 * (0.5 - 0.5 * c2))},
                },
            )
        if mode == "walk":
            sya = 1.04 + 0.15 * s2 + 0.06 * s4
            rxa = 1.0 - 0.07 * s2
            syb = 1.04 + 0.15 * math.sin(2.0 * tau + 1.9) + 0.06 * math.sin(4.0 * tau + 0.8)
            rxb = 1.0 - 0.07 * math.sin(2.0 * tau + 1.9)
            return (
                {
                    "FxA": [((1, 0, 0), -10.0 + 7.0 * s2), ((0, 1, 0), 14.0 * s2)],
                    "FxB": [((1, 0, 0), -10.0 - 7.0 * c2), ((0, 1, 0), -14.0 * math.sin(2.0 * tau + 1.5))],
                },
                {
                    "FxA": {"scale": (rxa, sya, rxa)},
                    "FxB": {"scale": (rxb, syb, rxb), "loc": (0.0, 0.0, 0.016 * (0.5 - 0.5 * c2))},
                },
            )
        if mode == "attack":
            sya = 1.0 - 0.12 * wind + 0.38 * strike + 0.14 * snap
            syb = 1.0 - 0.10 * wind + 0.44 * strike + 0.18 * snap
            rx = 1.0 - 0.06 * wind + 0.22 * strike
            return (
                {
                    "FxA": [((0, 1, 0), 15.0 * snap), ((1, 0, 0), -10.0 * wind + 14.0 * strike)],
                    "FxB": [((0, 1, 0), -16.0 * snap), ((1, 0, 0), -12.0 * wind + 18.0 * strike)],
                },
                {
                    "FxA": {"scale": (rx, sya, rx)},
                    "FxB": {"scale": (rx, syb, rx), "loc": (0.0, 0.0, 0.024 * strike)},
                },
            )
        # hit: sputter-shrink & recover
        sc = max(0.70, 1.0 - 0.28 * recoil)
        return (
            {
                "FxA": [((0, 1, 0), 16.0 * wobble)],
                "FxB": [((0, 1, 0), -16.0 * wobble)],
            },
            {
                "FxA": {"scale": (sc, sc, sc)},
                "FxB": {"scale": (sc, sc, sc)},
            },
        )

    if fx_kind == "gas":
        if mode == "idle":
            sa = 1.0 + 0.12 * s1
            sb = 1.0 - 0.12 * s1
            return (
                {
                    "FxA": [((0, 1, 0), 9.0 * s1), ((0, 0, 1), 8.0 * c1)],
                    "FxB": [((0, 1, 0), -9.0 * s1), ((0, 0, 1), -8.0 * c1)],
                },
                {
                    "FxA": {"scale": (sa, 1.0 + 0.08 * c2, sa), "loc": (0.0, 0.0, 0.015 * s1)},
                    "FxB": {"scale": (sb, 1.0 - 0.08 * c2, sb), "loc": (0.0, 0.0, -0.015 * s1)},
                },
            )
        if mode == "walk":
            sa = 1.0 + 0.14 * s2
            sb = 1.0 - 0.14 * s2
            return (
                {
                    "FxA": [((0, 1, 0), 12.0 * s1), ((0, 0, 1), 10.0 * s2)],
                    "FxB": [((0, 1, 0), -12.0 * s1), ((0, 0, 1), -10.0 * s2)],
                },
                {
                    "FxA": {"scale": (sa, sa, sa), "loc": (0.0, 0.0, 0.018 * s2)},
                    "FxB": {"scale": (sb, sb, sb), "loc": (0.0, 0.0, -0.018 * s2)},
                },
            )
        if mode == "attack":
            sc = 1.0 - 0.08 * wind + 0.28 * strike + 0.08 * snap
            return (
                {
                    "FxA": [((0, 1, 0), -14.0 * wind + 22.0 * strike), ((0, 0, 1), 16.0 * strike)],
                    "FxB": [((0, 1, 0), 14.0 * wind - 22.0 * strike), ((0, 0, 1), -16.0 * strike)],
                },
                {
                    "FxA": {"scale": (sc, sc, sc), "loc": (0.0, 0.0, 0.020 * strike)},
                    "FxB": {"scale": (sc, sc, sc), "loc": (0.0, 0.0, -0.014 * strike)},
                },
            )
        sc = 1.0 + 0.18 * recoil
        return (
            {
                "FxA": [((0, 1, 0), 22.0 * wobble), ((0, 0, 1), -14.0 * recoil)],
                "FxB": [((0, 1, 0), -22.0 * wobble), ((0, 0, 1), 14.0 * recoil)],
            },
            {
                "FxA": {"scale": (sc, 1.0 - 0.10 * recoil, sc)},
                "FxB": {"scale": (sc, 1.0 + 0.12 * recoil, sc)},
            },
        )

    if fx_kind == "electric":
        if mode == "idle":
            pa = 1.0 + 0.09 * s3 + 0.04 * s4
            pb = 1.0 + 0.09 * math.sin(3.0 * tau + 1.8) + 0.04 * math.sin(4.0 * tau + 0.9)
            return (
                {
                    "FxA": [((0, 1, 0), 5.5 * s3), ((0, 0, 1), 4.0 * s4)],
                    "FxB": [((0, 1, 0), -5.5 * math.sin(3.0 * tau + 1.5)), ((0, 0, 1), -4.0 * s3)],
                },
                {
                    "FxA": {"scale": (pa, pa, pa)},
                    "FxB": {"scale": (pb, pb, pb)},
                },
            )
        if mode == "walk":
            pa = 1.0 + 0.11 * s4
            pb = 1.0 - 0.11 * s4
            return (
                {
                    "FxA": [((0, 1, 0), 7.5 * s4), ((0, 0, 1), 5.5 * s3)],
                    "FxB": [((0, 1, 0), -7.5 * s4), ((0, 0, 1), -5.5 * s3)],
                },
                {
                    "FxA": {"scale": (pa, pa, pa)},
                    "FxB": {"scale": (pb, pb, pb)},
                },
            )
        if mode == "attack":
            sc = 1.0 - 0.06 * wind + 0.32 * strike + 0.14 * snap
            return (
                {
                    "FxA": [((0, 1, 0), 14.0 * snap), ((0, 0, 1), 10.0 * strike)],
                    "FxB": [((0, 1, 0), -14.0 * snap), ((0, 0, 1), -10.0 * strike)],
                },
                {
                    "FxA": {"scale": (sc, sc, sc)},
                    "FxB": {"scale": (sc, sc, sc)},
                },
            )
        sc = 1.0 - 0.16 * recoil + 0.10 * abs(wobble)
        return (
            {
                "FxA": [((0, 1, 0), 14.0 * wobble)],
                "FxB": [((0, 1, 0), -14.0 * wobble)],
            },
            {
                "FxA": {"scale": (sc, sc, sc)},
                "FxB": {"scale": (sc, sc, sc)},
            },
        )

    # Gems & pearls ("star_gem", "pearl", "head_gem")
    if mode in ("idle", "walk"):
        freq = 2.0 * tau if mode == "idle" else 3.0 * tau
        p = 1.0 + 0.09 * math.sin(freq)
        tilt = 5.0 * math.sin(tau)
        return (
            {
                "FxA": [((0, 0, 1), tilt), ((0, 1, 0), 0.7 * tilt)],
                "FxB": [((0, 0, 1), -tilt)],
            },
            {
                "FxA": {"scale": (p, p, p)},
                "FxB": {"scale": (p, p, p)},
            },
        )
    if mode == "attack":
        p = 1.0 - 0.05 * wind + 0.28 * strike + 0.12 * snap
        return (
            {
                "FxA": [((0, 1, 0), 14.0 * snap)],
                "FxB": [((0, 1, 0), -14.0 * snap)],
            },
            {
                "FxA": {"scale": (p, p, p)},
                "FxB": {"scale": (p, p, p)},
            },
        )
    p = max(0.80, 1.0 - 0.18 * recoil)
    return (
        {"FxA": [((0, 1, 0), 10.0 * wobble)], "FxB": []},
        {"FxA": {"scale": (p, p, p)}, "FxB": {"scale": (p, p, p)}},
    )


def make_w_dict(tag_to_bone: dict[str, str]):
    return {t: (lambda _co, b=b: {b: 1.0}) for t, b in tag_to_bone.items()}


@contextmanager
def _mat_slot(body: core.Part, kind: str | None):
    """Temporarily override `body.mat_kind` so generic palette keys get crisp PBR materials."""
    prev = body.mat_kind
    body.mat_kind = kind
    try:
        yield
    finally:
        body.mat_kind = prev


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


def _blend_hex(hex_a: str, hex_b: str, t: float) -> str:
    ha, hb = hex_a.lstrip("#"), hex_b.lstrip("#")
    if len(ha) != 6 or len(hb) != 6:
        return hex_a
    rgb = tuple(int(round(int(ha[i : i + 2], 16) * (1.0 - t) + int(hb[i : i + 2], 16) * t)) for i in (0, 2, 4))
    return f"#{rgb[0]:02x}{rgb[1]:02x}{rgb[2]:02x}"


def _ensure_pal_fallbacks(pal: dict[str, str]) -> None:
    """Register internal contrast-safe fallback swatches without overriding any spec palette keys."""
    pal.setdefault("_ink", "#1b1e28")
    pal.setdefault("_white", "#f6f5ef")
    pal.setdefault("_blue", "#3b82f6")
    pal.setdefault("_red", "#c93636")
    pal.setdefault("_gold", "#d89e18")
    pal.setdefault("_green", "#3fa34d")
    pal.setdefault("_pink", "#f28ca8")
    pal.setdefault("_flame_out", "#cc4622")
    pal.setdefault("_flame_in", "#e2ae3d")
    main_hex = pal.get("main", "#8c5a32")
    bark_hex = pal.get("bark", main_hex)
    pal.setdefault("_bark_soft", _blend_hex(main_hex, bark_hex, 0.24))
    pal.setdefault("_gas_soft", "#9ea384")
    hi_hex = pal.get("hi", "#f0ead8")
    pal.setdefault("_cream_sh", _blend_hex(hi_hex, "#8b7458", 0.20))
    dark_hex = pal.get("dark", "#8b5632")
    pal.setdefault("_shell_hi", _blend_hex(dark_hex, "#df9a6c", 0.26))


def _flame_pair(pal: dict[str, str]) -> tuple[str, str]:
    """Return layered rich flat-tone outer/inner flame keys (never white-hot cream)."""
    p_out = _pal_get(pal, "flame", "_flame_out")
    if "flame_in" in pal:
        p_in = "flame_in"
    elif "hi" in pal and _hex_lum(pal["hi"]) < 0.68:
        p_in = "hi"
    else:
        p_in = "_flame_in"
    return p_out, p_in


def _plate(body: core.Part, pts: list, offset: tuple[float, float, float] | Vector, pal_front: str, pal_back: str, bevel: float = 0.16):
    body.bevel_plate([Vector(p) for p in pts], Vector(offset), pal_front, pal_back, pal_rim=pal_back, bevel=bevel)


def _belly_idx(n: int, frac: float = 0.28) -> tuple[int, ...]:
    """Symmetric front-facing column indices around -Y (theta = -pi/2) for Sec.ring."""
    half = max(2, round(n * frac * 0.5))
    return tuple((i % n) for i in range(-half, half))


def _neck_target(
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
    head_radii: tuple[float, float, float] | None = None,
) -> tuple[float, float, float]:
    """Point cleanly inside Joe's lower jaw/cranium base so the neck collar bridges with zero gap."""
    hx, hy, hz = head_c
    if head_radii is not None:
        return (hx, hy + 0.08 * head_radii[1], hz - 0.72 * head_radii[2])
    _sx, sy, sz = head_s
    return (hx, hy + 0.015 * sy, hz - 0.155 * sz)


def _add_neck_collar(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
    body_r: float,
    pal_main: str,
    pal_accent: str,
    pal_hi: str,
    feats: set[str],
    face_mode: str = "cowl",
    head_radii: tuple[float, float, float] | None = None,
):
    """Smooth anatomical trapezius-to-neck collar ring sealing cleanly into the cowl base (skipped on sculpted heads)."""
    if face_mode == "sculpted":
        return
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    cy = hy + 0.014 * sy
    rx_base = max(min(body_r * 0.60, 0.116 * sx), 0.072 * sx)
    ry_base = max(min(body_r * 0.54, 0.098 * sy), 0.062 * sy)
    segs = 12

    z_sh = hz - 0.236 * sz
    z_bot = hz - 0.204 * sz
    z_mid = hz - 0.184 * sz
    z_lip = hz - 0.164 * sz
    z_top = hz - 0.140 * sz

    body.tag = "body"
    rings = []
    if body_r >= 0.16:
        rings.append(core.ellipse_ring(hx, cy + 0.008 * sy, z_sh, max(rx_base * 1.32, body_r * 0.58), max(ry_base * 1.20, body_r * 0.50), segs))
    rings.extend([
        core.ellipse_ring(hx, cy, z_bot, rx_base * 1.12, ry_base * 1.08, segs),
        core.ellipse_ring(hx, cy - 0.002 * sy, z_mid, rx_base * 1.10, ry_base * 1.08, segs),
        core.ellipse_ring(hx, cy - 0.003 * sy, z_lip, rx_base * 1.06, ry_base * 1.04, segs),
        core.ellipse_ring(hx, cy + 0.005 * sy, z_top, rx_base * 0.88, ry_base * 0.86, segs),
    ])

    def collar_pal(k: int, _i: int) -> str:
        lip_idx = len(rings) - 2
        return pal_accent if k == lip_idx else pal_main

    body.loft(rings, collar_pal, closed=True, cap_start=pal_main, cap_end=pal_main)


def _add_tapered_belly_patch(
    body: core.Part,
    z_bot: float,
    z_top: float,
    y_front_fn,
    w_mid: float,
    pal_belly: str,
    pal_rim: str | None = None,
    scute_lines: bool = False,
    pal_line: str | None = None,
    cy_center: float = 0.0,
    protrude: float = 0.016,
    embed: float = 0.024,
):
    """Sculpt a smooth tapered oval belly cushion (ZERO rectangular chest strips!) hugging the front torso."""
    if z_top <= z_bot + 0.04 or w_mid <= 0.03:
        return
    prev_tag = body.tag
    body.tag = "body"
    # 7 vertical stations from hip taper -> wide belly -> chest taper
    u_specs = (
        (0.02, 0.30, 0.002),
        (0.16, 0.72, 0.010),
        (0.36, 0.96, 0.015),
        (0.56, 1.00, 0.016),
        (0.76, 0.86, 0.013),
        (0.90, 0.58, 0.007),
        (0.98, 0.24, 0.001),
    )
    rings = []
    for u, wf, pf in u_specs:
        z_u = z_bot + (z_top - z_bot) * u
        yf = y_front_fn(z_u)
        w = max(0.018, w_mid * wf)
        out = protrude * (pf / 0.016)
        yf_out = yf - out
        yf_mid = yf - out * 0.55
        yf_in = yf + embed
        rings.append([
            Vector((-w * 0.84, yf_in, z_u)),
            Vector((-w, yf_mid, z_u)),
            Vector((-w * 0.52, yf_out, z_u)),
            Vector((0.0, yf_out - out * 0.22, z_u)),
            Vector((w * 0.52, yf_out, z_u)),
            Vector((w, yf_mid, z_u)),
            Vector((w * 0.84, yf_in, z_u)),
        ])
    rim_c = pal_rim or pal_belly
    body.loft(
        rings,
        lambda k, i: rim_c if (i in (0, 6) and k in (0, 6)) else pal_belly,
        closed=True,
        cap_start=pal_belly,
        cap_end=pal_belly,
    )
    body.tag = prev_tag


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
    head_radii: tuple[float, float, float] | None = None,
    face_mode: str = "cowl",
):
    """Loft a smooth 5-station anatomical collar bridging horizontal/forward bodies cleanly into Joe's head."""
    nx, ny, nz = _neck_target(head_c, head_s, head_radii=head_radii)
    bx, by, bz = base_center
    sx, sy, sz = head_s
    if head_radii is not None:
        top_rx = max(min(base_rx * 0.92, head_radii[0] * 0.58), 0.068 * sx)
        top_ry = max(min(base_ry * 0.92, head_radii[1] * 0.50), 0.060 * sy)
        lip_z = nz - 0.012
        top_z_nb = nz + 0.020
    else:
        top_rx = max(min(base_rx * 0.92, 0.104 * sx), 0.070 * sx)
        top_ry = max(min(base_ry * 0.92, 0.088 * sy), 0.060 * sy)
        lip_z = nz - 0.018 * sz
        top_z_nb = nz + 0.016 * sz
    mid_x = 0.5 * (bx + nx)
    mid_y = 0.5 * (by + ny)
    mid_z = 0.5 * (bz + lip_z) + 0.016
    rings = [
        core.ellipse_ring(bx, by + 0.01, bz - 0.01, base_rx * 1.12, base_ry * 1.10, segs),
        core.ellipse_ring(0.75 * bx + 0.25 * nx, 0.75 * by + 0.25 * ny, 0.72 * bz + 0.28 * lip_z + 0.012, 0.74 * base_rx + 0.26 * top_rx, 0.74 * base_ry + 0.26 * top_ry, segs),
        core.ellipse_ring(mid_x, mid_y, mid_z, 0.50 * base_rx + 0.50 * top_rx, 0.50 * base_ry + 0.50 * top_ry, segs),
        core.ellipse_ring(nx, ny - 0.004 * sy, lip_z, top_rx * 1.10, top_ry * 1.08, segs),
        core.ellipse_ring(nx, ny + 0.003 * sy, top_z_nb, top_rx * 0.88, top_ry * 0.86, segs),
    ]
    b_idx = _belly_idx(segs)
    acc = pal_accent or pal_main

    def pal_fn(k: int, i: int) -> str:
        if k == 3 and face_mode != "sculpted":
            return acc
        return pal_main

    body.loft(rings, pal_fn, closed=True, cap_start=pal_main, cap_end=pal_main)


def _catmull_tube(
    body: core.Part,
    ctrl_pts: list[tuple[float, float, float]],
    radii: list[tuple[float, float]],
    segs: int = 8,
    samples: int = 3,
    pal_fn=None,
    tag_fn=None,
    cap_start: str | None = None,
    cap_end: str | None = None,
    init_front: Vector = Vector((0.0, -1.0, 0.0)),
    pal_pos_fn=None,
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
        # Start at -pi/2 so index 0 aligns with +v (front belly) while winding outward
        ring_p = [
            p
            + u * (rx * math.cos(-math.pi / 2 - 2.0 * math.pi * s / segs))
            + (-v) * (ry * math.sin(-math.pi / 2 - 2.0 * math.pi * s / segs))
            for s in range(segs)
        ]
        rings_pos.append(ring_p)
        if tag_fn is not None:
            body.tag = tag_fn(t)
        vr.append([body.vert(co) for co in ring_p])

    if pal_pos_fn is not None:
        resolved_pal = lambda k, i: pal_pos_fn(k, i, pts[k], rings_pos[k][i])
    else:
        resolved_pal = pal_fn
    body.skin(vr, resolved_pal, closed=True)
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
    """Sculpted 14-seg arched paw/foot grounded at Z=0 with rounded toe knuckles and curved glossy claws."""
    foot_sec = core.Sec(
        [
            (0.000, cy + pl * 0.06, pw * 0.44, pl * 0.48, pl * 0.36),
            (ph * 0.34, cy - pl * 0.01, pw * 0.53, pl * 0.54, pl * 0.39),
            (ph * 0.70, cy + pl * 0.03, pw * 0.48, pl * 0.46, pl * 0.35),
            (ph * 0.98, cy + pl * 0.09, pw * 0.36, pl * 0.34, pl * 0.28),
        ],
        pf=0.88,
        pb=0.95,
    )
    rings = [[Vector((p.x + cx, p.y, p.z)) for p in foot_sec.ring(z, 10)] for z in foot_sec.z]
    body.loft(rings, pal_foot, closed=True, cap_start=pal_foot, cap_end=pal_foot)

    if claw_count > 0:
        offsets = [0.0] if claw_count == 1 else [(-pw * 0.30 + pw * 0.60 * i / (claw_count - 1)) for i in range(claw_count)]
        for dx in offsets:
            # Individual sculpted toe knuckle pad
            body.sphere((cx + dx * 0.88, cy - pl * 0.40, ph * 0.34), pw * 0.20, pl * 0.22, ph * 0.34, pal_foot, segs=7, rings=5)
            if pal_claw:
                c0 = (cx + dx * 0.92, cy - pl * 0.46, ph * 0.34)
                c1 = (cx + dx * 1.05, cy - pl * 0.62, ph * 0.30)
                c2 = (cx + dx * 1.13, cy - pl * 0.76, ph * 0.14)
                c3 = (cx + dx * 1.16, cy - pl * 0.84, 0.005)
                with _mat_slot(body, "gloss"):
                    body.limb(
                        [(c0, 0.016, 0.016), (c1, 0.013, 0.013), (c2, 0.008, 0.008), (c3, 0.003, 0.003)],
                        pal_claw,
                        segs=8,
                        cap_end=pal_claw,
                    )
    else:
        body.sphere((cx, cy - pl * 0.36, ph * 0.38), pw * 0.45, pl * 0.25, ph * 0.38, pal_foot, segs=8, rings=5)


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
    bprof: str = "",
    btype: str = "biped",
    pal_shackle: str | None = None,
    pal: dict[str, str] | None = None,
    cid: str = "",
):
    """Sculpted 14-seg blended hip -> thigh -> knee -> calf -> ankle cuff + arched grounded foot."""
    feats = feats or set()
    body.tag = tag
    is_meowth = cid.startswith("meowth")
    is_golduck = cid.startswith("golduck")
    if bprof == "biped_kaiju":
        kaiju_sc = 1.12 if cid.startswith(("nidoqueen", "nidoking")) else 1.0
        r_thigh *= 1.54 * kaiju_sc
        r_calf *= 1.36 * kaiju_sc
    elif cid.startswith("charmeleon"):
        r_thigh *= 1.38
        r_calf *= 1.18
    elif cid.startswith("wartortle"):
        r_thigh *= 1.24
        r_calf *= 1.14
    elif btype == "humanoid" and cid.startswith("mach"):
        r_thigh *= 1.44
        r_calf *= 1.24
    elif cid.startswith("machop"):
        r_thigh *= 1.28
        r_calf *= 1.16
    elif btype == "humanoid":
        r_thigh *= 1.16
        r_calf *= 1.12
    elif is_meowth:
        r_thigh *= 0.68
        r_calf *= 0.64
    elif bprof == "kabutops":
        r_thigh *= 0.90
        r_calf *= 0.76
    elif bprof == "biped_lean":
        r_thigh *= 0.90
        r_calf *= 0.88
    elif cid.startswith("poliwrath"):
        r_thigh *= 1.12
        r_calf *= 1.08
    elif bprof == "biped_puff":
        r_thigh *= 0.84
        r_calf *= 0.82

    kx = hip_x * (1.07 if bprof == "biped_kaiju" else (1.06 if bprof == "kabutops" else 1.04)) * side
    fx = hip_x * (1.09 if bprof == "biped_kaiju" else 1.06) * side
    knee_z = hip_z * (0.62 if bprof == "kabutops" else (0.58 if bprof == "biped_lean" else 0.56))
    calf_z = hip_z * (0.34 if bprof == "kabutops" else 0.30)

    if "wasp_body" in feats:
        # Sleek jointed thin black insect legs ending in pointed black tarsi (Beedrill, zero dino claws!)
        leg_b = pal_foot
        body.sphere((hip_x * 0.80 * side, 0.02, hip_z + 0.01), r_thigh * 0.72, r_thigh * 0.72, r_thigh * 0.72, leg_b, segs=7, rings=5)
        k_pt = (hip_x * 1.18 * side, -0.04, hip_z * 0.64)
        a_pt = (hip_x * 1.24 * side, 0.04, hip_z * 0.30)
        t_pt = (hip_x * 1.20 * side, -0.04, 0.006)
        body.limb(
            [
                ((hip_x * 0.84 * side, 0.02, hip_z + 0.01), r_thigh * 0.56, r_thigh * 0.56),
                (k_pt, r_thigh * 0.36, r_thigh * 0.36),
                (a_pt, r_calf * 0.34, r_calf * 0.34),
                (t_pt, 0.009, 0.009),
            ],
            leg_b,
            segs=7,
            cap_start=leg_b,
            cap_end=leg_b,
            smooth_path=False,
        )
        body.sphere(k_pt, r_thigh * 0.42, r_thigh * 0.42, r_thigh * 0.42, leg_b, segs=7, rings=5)
        return

    if "arms_leek" in feats or bprof == "biped_duck":
        # Farfetch'd / Psyduck: webbed orange/cream duck feet flat at Z=0 (NO dino claws!)
        p_duck = pal_claw or pal_foot
        if bprof == "biped_duck":
            p_duck = _pal_get(pal, "bill", "hi", "horn") if pal else pal_foot
            body.sphere((hip_x * 0.88 * side, 0.0, hip_z + 0.02), r_thigh * 0.95, r_thigh * 0.95, r_thigh * 0.95, pal_leg, segs=8, rings=5)
            a_pt = (hip_x * 1.04 * side, -0.02, 0.036)
            body.limb(
                [((hip_x * 0.90 * side, 0.0, hip_z + 0.01), r_thigh * 0.78, r_thigh * 0.78), (a_pt, r_calf * 0.56, r_calf * 0.56)],
                p_duck,
                segs=8,
                cap_start=pal_leg,
                cap_end=p_duck,
                smooth_path=False,
            )
        else:
            k_pt = (hip_x * 1.02 * side, 0.02, hip_z * 0.56)
            a_pt = (hip_x * 1.04 * side, 0.03, 0.042)
            body.limb(
                [
                    ((hip_x * 0.88 * side, 0.01, hip_z + 0.01), r_thigh * 0.62, r_thigh * 0.62),
                    (k_pt, r_calf * 0.48, r_calf * 0.48),
                    (a_pt, r_calf * 0.42, r_calf * 0.42),
                ],
                p_duck,
                segs=8,
                cap_start=p_duck,
                cap_end=p_duck,
                smooth_path=False,
            )
        # Sculpted webbed duck foot flat at Z=0
        fw_d = 0.082 if bprof == "biped_duck" else 0.072
        fl_d = 0.132 if bprof == "biped_duck" else 0.115
        _plate(
            body,
            [
                (a_pt[0], a_pt[1] + 0.028, 0.002),
                (a_pt[0] - fw_d, a_pt[1] - fl_d, 0.002),
                (a_pt[0], a_pt[1] - (fl_d + 0.024), 0.002),
                (a_pt[0] + fw_d, a_pt[1] - fl_d, 0.002),
            ],
            (0.0, 0.0, 0.024),
            p_duck,
            p_duck,
            bevel=0.14,
        )
        for ox_t in (-fw_d * 0.72, 0.0, fw_d * 0.72):
            body.limb(
                [((a_pt[0], a_pt[1] - 0.01, 0.022), 0.015, 0.014), ((a_pt[0] + ox_t, a_pt[1] - fl_d * 1.08, 0.010), 0.009, 0.009)],
                p_duck,
                segs=6,
                cap_end=p_duck,
            )
        return

    # Blended hip socket sphere sealing leg seamlessly into torso
    if not ("arms_boxing" in feats and btype == "humanoid"):
        body.sphere((hip_x * 0.86 * side, 0.01, hip_z + 0.01), r_thigh * 1.16, r_thigh * 1.20, r_thigh * 1.12, pal_leg, segs=8, rings=6)

    if "spring_limbs" in feats:
        # Hitmonlee spring-coiled leg: crisp accordion coil rings from hip to ankle + 3-clawed dark martial-arts foot
        body.limb(
            [((hip_x * 0.90 * side, 0.01, hip_z + 0.02), r_thigh * 1.05, r_thigh * 1.08), ((kx, -0.02, knee_z), r_thigh * 0.86, r_thigh * 0.86)],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
        )
        for i in range(8):
            frac = i / 7.0
            cz = (hip_z * 0.82) * (1.0 - frac) + 0.055 * frac
            rad = r_calf * (1.22 if i % 2 == 0 else 0.72)
            body.sphere((fx, -0.01, cz), rad, rad, 0.020, pal_leg if i % 2 == 0 else pal_foot, segs=10, rings=5)
    elif bprof == "kabutops":
        # Lean digitigrade mantis-raptor leg with forward thigh, backward hock, and slender shin
        body.limb(
            [
                ((hip_x * 0.90 * side, 0.01, hip_z + 0.02), r_thigh * 1.10, r_thigh * 1.18),
                ((kx, -0.075, knee_z), r_thigh * 0.76, r_thigh * 0.82),
                ((fx, 0.045, calf_z), r_calf * 0.92, r_calf * 0.96),
                ((fx, -0.010, 0.046), r_calf * 0.74, r_calf * 0.80),
            ],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
            cap_end=pal_foot,
            smooth_path=False,
        )
    elif bprof == "biped_ape_sphere":
        # Mankey / Primeape: shorter muscular bent monkey legs sprouting from round sphere + ankle shackles
        body.limb(
            [
                ((hip_x * 0.88 * side, 0.01, hip_z + 0.02), r_thigh * 0.96, r_thigh * 1.00),
                ((kx * 1.08, -0.055, hip_z * 0.56), r_thigh * 0.76, r_thigh * 0.80),
                ((fx * 1.06, 0.01, 0.048), r_calf * 0.74, r_calf * 0.82),
            ],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
            cap_end=pal_foot,
            smooth_path=False,
        )
    elif bprof == "biped_boulder":
        # Graveler: short stubby rocky legs tucked beneath boulder body
        body.limb(
            [
                ((hip_x * 0.86 * side, 0.02, hip_z + 0.02), r_thigh * 1.10, r_thigh * 1.14),
                ((fx, -0.01, 0.046), r_calf * 0.94, r_calf * 0.98),
            ],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
            cap_end=pal_foot,
            smooth_path=False,
        )
    else:
        knee_y = -0.048 if bprof == "biped_lean" else -0.035
        body.limb(
            [
                ((hip_x * 0.90 * side, 0.01, hip_z + 0.02), r_thigh * 1.08, r_thigh * 1.14),
                ((kx, knee_y, knee_z), r_thigh * 0.80, r_thigh * 0.86),
                ((fx, 0.01, calf_z), r_calf * 1.12, r_calf * 1.16),
                ((fx, -0.01, 0.048), r_calf * 0.82, r_calf * 0.94),
            ],
            pal_leg,
            segs=8,
            cap_start=pal_leg,
            cap_end=pal_foot,
            smooth_path=False,
        )
    # Beveled ankle cuff ring (or bold iron shackle for Primeape)
    if "shackles" in feats:
        p_shackle = pal_shackle or pal_foot
        with _mat_slot(body, "metal"):
            body.rounded_belt_or_collar((fx, -0.012, 0.062), r_calf * 1.46, r_calf * 1.50, 0.044, p_shackle, pal_trim=p_shackle, segs=12)
    else:
        body.limb(
            [
                ((fx, -0.01, 0.058), r_calf * 0.94, r_calf * 1.02),
                ((fx, -0.012, 0.048), r_calf * 1.04, r_calf * 1.10),
                ((fx, -0.015, 0.038), r_calf * 0.90, r_calf * 1.00),
            ],
            pal_foot,
            segs=8,
        )
    if "arms_boxing" in feats and btype == "humanoid":
        # Hitmonchan sleek crimson boxing boots (zero dino claws!)
        _add_arched_paw(body, fx, -0.052, max(0.094, r_calf * 1.76), max(0.156, r_calf * 2.48), 0.058, pal_foot, pal_claw=None, claw_count=0)
    elif "mime_suit" in feats:
        # Big curled-toe jester/clown shoes
        _add_arched_paw(body, fx, -0.06, 0.105, 0.165, 0.058, pal_foot, pal_claw=None, claw_count=0)
        _catmull_tube(
            body,
            [(fx, -0.13, 0.028), (fx, -0.20, 0.050), (fx, -0.22, 0.105)],
            [(0.034, 0.028), (0.024, 0.022), (0.014, 0.014)],
            segs=8,
            samples=3,
            pal_fn=pal_foot,
            cap_end=pal_foot,
        )
    elif is_golduck:
        # Golduck: cream-webbed 3-clawed swimmer flippers at Z=0
        p_web = _pal_get(pal, "bill", "hi", "horn") if pal else pal_foot
        _plate(
            body,
            [
                (fx, 0.010, 0.002),
                (fx - 0.090, -0.145, 0.002),
                (fx, -0.168, 0.002),
                (fx + 0.090, -0.145, 0.002),
            ],
            (0.0, 0.0, 0.022),
            p_web,
            p_web,
            bevel=0.14,
        )
        for ox_t in (-0.068, 0.0, 0.068):
            body.limb(
                [((fx, -0.02, 0.024), 0.017, 0.015), ((fx + ox_t, -0.155, 0.010), 0.010, 0.010)],
                pal_leg,
                segs=6,
                cap_end=pal_claw or p_web,
            )
    elif is_meowth:
        # Meowth: sleek dark brown feline hind socks & slim paws
        _add_arched_paw(body, fx, -0.044, max(0.062, r_calf * 1.68), max(0.118, r_calf * 2.52), 0.042, pal_foot, pal_claw=None, claw_count=0)
    elif bprof == "biped_kaiju":
        fw = max(0.132, r_calf * 1.96)
        fl = max(0.194, r_calf * 2.60)
        _add_arched_paw(body, fx, -0.058, fw, fl, 0.066, pal_foot, pal_claw=pal_claw, claw_count=3)
    elif bprof == "kabutops":
        _add_arched_paw(body, fx, -0.055, max(0.088, r_calf * 1.75), max(0.150, r_calf * 2.65), 0.052, pal_foot, pal_claw=pal_claw, claw_count=2)
    elif bprof == "biped_puff":
        fw = max(0.080, r_calf * 1.56)
        fl = max(0.128, r_calf * 1.96)
        puff_claws = 0 if not (feats & {"arms_claw"}) else claw_count
        _add_arched_paw(body, fx, -0.044, fw, fl, 0.048, pal_foot, pal_claw=pal_claw if puff_claws else None, claw_count=puff_claws)
    else:
        fw = max(0.084 if bprof == "biped_lean" else 0.092, r_calf * (1.62 if bprof == "biped_lean" else 1.72))
        fl = max(0.140 if bprof == "biped_lean" else 0.148, r_calf * (2.30 if bprof == "biped_lean" else 2.40))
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
    is_equine: bool = False,
    is_heavy: bool = False,
    has_hooves: bool = False,
    ankle_tufts: bool = False,
    tuft_pal: str | None = None,
    flame_tufts: tuple[str, str] | None = None,
):
    """Bent Catmull-Rom quadruped leg with blended shoulder/hip socket, ankle cuff, tufts/hooves & arched clawed paw."""
    body.tag = tag
    if is_heavy:
        r_top = max(r_top, 0.082)
    elif is_equine:
        r_top = min(r_top, 0.064)
    x0 = lx * 0.82 * side
    x1 = lx * 1.04 * side
    # Sculpted muscular haunch (hind) or scapular shoulder blade (front) blending torso cleanly into limb
    if not is_front:
        body.sphere(
            (x0 * 0.92, ly + 0.01, hip_z + 0.025),
            r_top * (1.42 if is_heavy else 1.32),
            r_top * (1.58 if is_equine else 1.48),
            r_top * (1.36 if is_equine else 1.28),
            pal_leg,
            segs=10,
            rings=6,
        )
    else:
        body.sphere(
            (x0 * 0.96, ly, hip_z + 0.010),
            r_top * 1.22,
            r_top * 1.34,
            r_top * (1.28 if is_equine else 1.18),
            pal_leg,
            segs=9,
            rings=6,
        )

    if is_equine:
        if is_front:
            pts = [
                ((x0, ly, hip_z), r_top * 1.08, r_top * 1.14),
                ((x1, ly + 0.032, hip_z * 0.64), r_top * 0.72, r_top * 0.76),
                ((x1, ly + 0.010, hip_z * 0.30), r_top * 0.56, r_top * 0.60),
                ((x1, ly - 0.014, 0.056), r_top * 0.54, r_top * 0.58),
            ]
            paw_y = ly - 0.038
        else:
            pts = [
                ((x0, ly, hip_z + 0.015), r_top * 1.22, r_top * 1.32),
                ((x1, ly - 0.055, hip_z * 0.66), r_top * 0.80, r_top * 0.88),
                ((x1, ly + 0.045, hip_z * 0.32), r_top * 0.54, r_top * 0.58),
                ((x1, ly - 0.010, 0.056), r_top * 0.54, r_top * 0.58),
            ]
            paw_y = ly - 0.036
    else:
        if is_front:
            pts = [
                ((x0, ly, hip_z), r_top * 1.06, r_top * 1.12),
                ((x1, ly + 0.042, hip_z * 0.60), r_top * 0.80, r_top * 0.84),
                ((x1, ly + 0.016, hip_z * 0.30), r_top * 0.72, r_top * 0.76),
                ((x1, ly - 0.015, 0.050), r_top * 0.70, r_top * 0.76),
            ]
            paw_y = ly - 0.042
        else:
            pts = [
                ((x0, ly, hip_z + 0.01), r_top * 1.20, r_top * 1.30),
                ((x1, ly - 0.055, hip_z * 0.64), r_top * 0.88, r_top * 0.94),
                ((x1, ly + 0.044, hip_z * 0.32), r_top * 0.68, r_top * 0.74),
                ((x1, ly - 0.012, 0.048), r_top * 0.68, r_top * 0.74),
            ]
            paw_y = ly - 0.040

    body.limb(pts, pal_leg, segs=8, cap_start=pal_leg, cap_end=pal_paw, smooth_path=False)
    # Ankle cuff
    cuff_r = r_top * (0.62 if is_equine else 0.76)
    body.limb(
        [((x1, paw_y + 0.025, 0.058), cuff_r, cuff_r * 1.05), ((x1, paw_y + 0.022, 0.038), cuff_r * 0.94, cuff_r)],
        pal_paw,
        segs=8,
    )

    if flame_tufts is not None:
        p_fl_out, p_fl_in = flame_tufts
        with _mat_slot(body, "emissive"):
            for i_f, (ox, oy_e, dz_e) in enumerate(((0.0, 0.09, 0.16), (0.026 * side, 0.07, 0.12), (-0.022 * side, 0.07, 0.11))):
                body.fur_plume(
                    (x1 + ox * 0.4, paw_y + 0.02, 0.062),
                    (x1 + ox * 0.8, paw_y + oy_e * 0.55, 0.062 + dz_e * 0.55),
                    (x1 + ox, paw_y + oy_e, 0.062 + dz_e),
                    0.050,
                    0.038,
                    p_fl_out if i_f % 2 == 0 else p_fl_in,
                    p_fl_in if i_f % 2 == 0 else p_fl_out,
                    segs=7,
                )
    elif ankle_tufts:
        p_t = tuft_pal or pal_paw
        with _mat_slot(body, "matte"):
            body.sphere((x1, paw_y + 0.026, 0.080), cuff_r * 1.48, cuff_r * 1.56, 0.054, p_t, segs=8, rings=5)
            body.sphere((x1, paw_y + 0.052, 0.145), cuff_r * 1.25, cuff_r * 1.38, 0.048, p_t, segs=8, rings=5)
            for i_t, (ox, oy_e, dz_e) in enumerate(((0.0, 0.125, 0.185), (0.038 * side, 0.095, 0.140), (-0.032 * side, 0.095, 0.135), (0.015 * side, 0.135, 0.220))):
                body.fur_plume(
                    (x1 + ox * 0.35, paw_y + 0.022, 0.068),
                    (x1 + ox * 0.75, paw_y + oy_e * 0.55, 0.068 + dz_e * 0.55),
                    (x1 + ox, paw_y + oy_e, 0.068 + dz_e),
                    0.072,
                    0.056,
                    p_t,
                    p_t,
                    segs=7,
                )

    if has_hooves:
        with _mat_slot(body, "gloss"):
            body.cone((x1, paw_y + 0.010, 0.048), (x1, paw_y - 0.008, 0.002), cuff_r * 1.18, pal_paw, segs=8, r_tip=cuff_r * 1.32)
            body.sphere((x1, paw_y - 0.006, 0.020), cuff_r * 1.16, cuff_r * 1.28, 0.020, pal_paw, segs=8, rings=4)
    else:
        pw = max(0.076 if is_equine else 0.084, r_top * (1.30 if is_equine else (1.50 if is_heavy else 1.42)))
        pl = max(0.108 if is_equine else 0.114, r_top * (1.72 if is_equine else (1.92 if is_heavy else 1.82)))
        _add_arched_paw(body, x1, paw_y, pw, pl, 0.048, pal_paw, pal_claw=pal_claw, claw_count=3)


def _add_avian_leg_sculpted(body: core.Part, side: int, tag: str, hip_x: float, hip_z: float, pal_leg: str, pal_claw: str):
    """Feathered 14-seg bird thigh -> slender backward-angled tarsus -> ankle cuff -> curved glossy talons."""
    body.tag = tag
    kx = hip_x * 1.05 * side
    body.sphere((hip_x * 0.84 * side, 0.02, hip_z), 0.062, 0.068, 0.058, pal_leg, segs=8, rings=5)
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
        smooth_path=False,
    )
    # Talon hub knuckle
    body.sphere((kx, -0.015, 0.024), 0.032, 0.036, 0.022, pal_leg, segs=8, rings=5)
    with _mat_slot(body, "gloss"):
        for ang in (-0.42, 0.0, 0.42):
            mx = kx + math.sin(ang) * 0.052
            my = -0.015 - math.cos(ang) * 0.052
            tx = kx + math.sin(ang) * 0.104
            ty = -0.015 - math.cos(ang) * 0.104
            body.limb(
                [((kx, -0.015, 0.024), 0.014, 0.014), ((mx, my, 0.024), 0.011, 0.011), ((tx, ty, 0.005), 0.004, 0.004)],
                pal_claw,
                segs=8,
                cap_end=pal_claw,
            )
        body.limb(
            [((kx, 0.005, 0.022), 0.013, 0.013), ((kx, 0.045, 0.018), 0.010, 0.010), ((kx, 0.084, 0.006), 0.004, 0.004)],
            pal_claw,
            segs=8,
            cap_end=pal_claw,
        )


# --------------------------------------------------------------------------------------
# Head, wings, tails, back/special details, and articulated arms
# --------------------------------------------------------------------------------------
def _add_crest_plumes(
    body: core.Part,
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
    pal_dark: str,
    pal_hi: str,
    tag: str = "head",
    plume_scale: float = 1.0,
):
    """Add bold, layered swept crest plumes to a head crown."""
    hx, hy, hz = head_c
    _sx, sy, sz = head_s
    crown_z = hz + 0.155 * sz
    prev_tag = body.tag
    body.tag = tag
    for idx, (dz, dy, w_pl, th_pl) in enumerate((
        (0.24, 0.10, 0.118, 0.056),
        (0.18, 0.18, 0.102, 0.048),
        (0.11, 0.24, 0.084, 0.040),
    )):
        sc = plume_scale
        p_main_c = pal_dark if idx % 2 else pal_hi
        p_tip_c = pal_hi if idx % 2 else pal_dark
        body.fur_plume(
            (hx, hy + 0.025 * sy, crown_z - 0.015 * sz),
            (hx, hy + (0.045 + dy * 0.55) * sc, crown_z + dz * 0.65 * sc),
            (hx, hy + (0.075 + dy) * sc, crown_z + dz * sc),
            w_pl * sc,
            th_pl * sc,
            p_main_c,
            p_tip_c,
            segs=8,
        )
        _plate(
            body,
            [
                (hx - 0.024 * sc, hy + 0.03 * sy, crown_z - 0.01 * sz),
                (hx + 0.024 * sc, hy + 0.03 * sy, crown_z - 0.01 * sz),
                (hx + 0.016 * sc, hy + (0.05 + dy * 0.65) * sc, crown_z + dz * 0.72 * sc),
                (hx, hy + (0.08 + dy) * sc, crown_z + dz * 1.04 * sc),
                (hx - 0.016 * sc, hy + (0.05 + dy * 0.65) * sc, crown_z + dz * 0.72 * sc),
            ],
            (0.0, 0.020 * sc, 0.0),
            p_tip_c,
            p_main_c,
        )
    body.tag = prev_tag


def _add_head_features(body: core.Part, pal: dict[str, str], head_c: tuple[float, float, float], head_s: tuple[float, float, float], feats: set[str], btype: str = "biped", cid: str = "", bprof: str = "", bone_tag: str = "head", face_mode: str = "cowl", head_radii: tuple[float, float, float] | None = None):
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "secondary", "main")
    p_hi = _pal_get(pal, "hi", "light", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw", "white", "hi")
    p_eye = _pal_get(pal, "inner", "accent", "dark")

    if head_radii is not None:
        rx_h, ry_h, rz_h = head_radii
        crown_z = hz + rz_h * 0.92
    else:
        rx_h, ry_h, rz_h = 0.145 * sx, 0.145 * sy, 0.165 * sz
        crown_z = hz + 0.16 * sz
    # Effective scale multipliers relative to canonical skull (0.145, 0.145, 0.165)
    ex_s = rx_h / 0.145
    ey_s = ry_h / 0.145
    ez_s = rz_h / 0.165
    body.tag = bone_tag

    if "horn" in feats and btype != "caterpillar" and not (btype == "bivalve" and "spiked_bivalve" in feats):
        if "shell_spiral" in feats:
            # Omastar: short spiked pale-blue crown crest horns on back/top of cowl (main shell spikes are on shell_spiral)
            with _mat_slot(body, "gloss"):
                for side in (1, -1):
                    body.cone(
                        (hx + 0.095 * sx * side, hy + 0.02 * sy, crown_z - 0.01 * sz),
                        (hx + 0.155 * sx * side, hy + 0.09 * sy, crown_z + 0.12 * sz),
                        0.032 * sx,
                        p_main,
                        segs=6,
                    )
        else:
            with _mat_slot(body, "gloss"):
                if bprof == "biped_kaiju":
                    # Bold forward-angled rhino/kaiju horn (Nidoking / Nidoqueen)
                    _catmull_tube(
                        body,
                        [
                            (hx, hy - 0.045 * sy, crown_z - 0.025 * sz),
                            (hx, hy - 0.145 * sy, crown_z + 0.055 * sz),
                            (hx, hy - 0.255 * sy, crown_z + 0.135 * sz),
                        ],
                        [(0.052 * sx, 0.050 * sy), (0.032 * sx, 0.030 * sy), (0.005 * sx, 0.005 * sy)],
                        segs=8,
                        samples=3,
                        pal_fn=p_horn,
                        cap_end=p_horn,
                    )
                elif bprof == "quad_equine":
                    # Spiraled faceted ivory unicorn horn (Rapidash / Ponyta)
                    is_rap = cid.startswith("rapidash")
                    _catmull_tube(
                        body,
                        [
                            (hx, hy - (0.045 if is_rap else 0.035) * sy, crown_z - 0.018 * sz),
                            (hx, hy - (0.125 if is_rap else 0.095) * sy, crown_z + (0.140 if is_rap else 0.125) * sz),
                            (hx, hy - (0.225 if is_rap else 0.165) * sy, crown_z + (0.310 if is_rap else 0.280) * sz),
                        ],
                        [
                            ((0.054 if is_rap else 0.044) * sx, (0.052 if is_rap else 0.044) * sy),
                            ((0.032 if is_rap else 0.026) * sx, (0.030 if is_rap else 0.026) * sy),
                            (0.005 * sx, 0.005 * sy),
                        ],
                        segs=6,
                        samples=4,
                        pal_fn=lambda k, _i: p_hi if k % 2 else p_horn,
                        cap_end=p_horn,
                    )
                else:
                    _catmull_tube(
                        body,
                        [
                            (hx, hy - 0.02 * sy, crown_z - 0.01),
                            (hx, hy - 0.07 * sy, crown_z + 0.11),
                            (hx, hy - 0.125 * sy, crown_z + 0.23),
                        ],
                        [(0.046 * sx, 0.046 * sy), (0.028 * sx, 0.028 * sy), (0.005 * sx, 0.005 * sy)],
                        segs=8,
                        samples=3,
                        pal_fn=p_horn,
                        cap_end=p_horn,
                    )

    if "horn_back" in feats:
        # Charmeleon's horned reptilian cranium: bold rearward-swept horn + subtle reptilian brow & lower snout strictly below Joe's chin
        _catmull_tube(
            body,
            [
                (hx, hy + 0.010 * ey_s, crown_z - 0.052 * ez_s),
                (hx, hy + 0.155 * ey_s, crown_z + 0.085 * ez_s),
                (hx, hy + 0.315 * ey_s, crown_z + 0.215 * ez_s),
            ],
            [(0.068 * ex_s, 0.058 * ey_s), (0.040 * ex_s, 0.034 * ey_s), (0.006 * ex_s, 0.006 * ey_s)],
            segs=8,
            samples=3,
            pal_fn=p_main,
            cap_start=p_main,
            cap_end=p_main,
        )
        if cid.startswith("charmeleon"):
            # Reptilian lower snout/jaw contour strictly below Joe's smile & chin line + sculpted brow ridge
            body.sphere((hx, hy - ry_h * 0.56, hz - rz_h * 0.72), rx_h * 0.70, ry_h * 0.52, rz_h * 0.24, p_main, segs=10, rings=5)
            _plate(
                body,
                [
                    (hx - rx_h * 0.62, hy - ry_h * 0.64, crown_z - 0.024 * ez_s),
                    (hx + rx_h * 0.62, hy - ry_h * 0.64, crown_z - 0.024 * ez_s),
                    (hx + rx_h * 0.44, hy + ry_h * 0.02, crown_z + 0.024 * ez_s),
                    (hx - rx_h * 0.44, hy + ry_h * 0.02, crown_z + 0.024 * ez_s),
                ],
                (0.0, 0.018 * ey_s, 0.018 * ez_s),
                p_main,
                p_dark,
                bevel=0.18,
            )

    if "twin_horns" in feats:
        with _mat_slot(body, "gloss"):
            if bprof == "avian_pterosaur":
                # Aerodactyl twin bold angular swept-back rock horns framing the head
                for side in (1, -1):
                    _plate(
                        body,
                        [
                            (hx + 0.055 * sx * side, hy - 0.025 * sy, crown_z - 0.015 * sz),
                            (hx + 0.130 * sx * side, hy + 0.035 * sy, crown_z - 0.035 * sz),
                            (hx + 0.240 * sx * side, hy + 0.340 * sy, crown_z + 0.275 * sz),
                            (hx + 0.135 * sx * side, hy + 0.205 * sy, crown_z + 0.205 * sz),
                        ],
                        (0.016 * side, 0.028 * sy, 0.0),
                        p_main,
                        p_dark,
                        bevel=0.20,
                    )
            else:
                for side in (1, -1):
                    body.limb(
                        [
                            ((hx + 0.10 * sx * side, hy + 0.01, crown_z - 0.01), 0.038 * sx, 0.038 * sx),
                            ((hx + 0.17 * sx * side, hy - 0.02, crown_z + 0.10), 0.025 * sx, 0.025 * sx),
                            ((hx + 0.21 * sx * side, hy - 0.06, crown_z + 0.21), 0.006 * sx, 0.006 * sx),
                        ],
                        p_horn,
                        segs=8,
                        cap_end=p_horn,
                    )

    if "ears_cat" in feats or ("mew_pose" in feats and "ears_tall" in feats):
        is_mew_ear = "mew_pose" in feats
        is_meowth_ear = cid.startswith("meowth")
        is_persian_ear = cid.startswith("persian")
        p_ear_tip = "_ink" if is_meowth_ear else p_main
        p_ear_back = "_ink" if (is_meowth_ear or is_persian_ear) else p_dark
        p_ear_in = _pal_get(pal, "hi", "main") if is_meowth_ear else (_pal_get(pal, "dark", "inner") if is_persian_ear else p_eye)
        for side in (1, -1):
            if is_meowth_ear or is_persian_ear:
                # Prominent pointed dark-backed feline ears with clean cream/tan inner hollow
                tip_x = 0.255 if is_meowth_ear else 0.225
                tip_z = 0.205 if is_meowth_ear else 0.165
                _plate(
                    body,
                    [
                        (hx + 0.042 * ex_s * side, hy - 0.005 * ey_s, crown_z - 0.012 * ez_s),
                        (hx + 0.175 * ex_s * side, hy + 0.025 * ey_s, crown_z - 0.068 * ez_s),
                        (hx + tip_x * ex_s * side, hy + 0.045 * ey_s, crown_z + tip_z * ez_s),
                    ],
                    (0.0, 0.042 * ey_s, 0.0),
                    p_ear_tip,
                    p_ear_back,
                    bevel=0.16,
                )
                _plate(
                    body,
                    [
                        (hx + 0.066 * ex_s * side, hy - 0.012 * ey_s, crown_z - 0.014 * ez_s),
                        (hx + 0.156 * ex_s * side, hy + 0.010 * ey_s, crown_z - 0.050 * ez_s),
                        (hx + (tip_x - 0.036) * ex_s * side, hy + 0.024 * ey_s, crown_z + (tip_z - 0.042) * ez_s),
                    ],
                    (0.0, 0.014 * ey_s, 0.0),
                    p_ear_in,
                    p_ear_back,
                    bevel=0.12,
                )
            else:
                base_c = (hx + (0.095 if is_mew_ear else 0.105) * ex_s * side, hy + 0.015 * ey_s, crown_z - 0.03 * ez_s)
                tip_c = (hx + (0.155 if is_mew_ear else 0.205) * ex_s * side, hy + 0.035 * ey_s, crown_z + (0.092 if is_mew_ear else 0.132) * ez_s)
                _plate(
                    body,
                    [
                        (hx + 0.048 * ex_s * side, hy - 0.005 * ey_s, crown_z - 0.008 * ez_s),
                        (hx + (0.144 if is_mew_ear else 0.155) * ex_s * side, hy + 0.020 * ey_s, crown_z - 0.055 * ez_s),
                        tip_c,
                    ],
                    (0.0, 0.040 * ey_s if is_mew_ear else 0.036 * ey_s, 0.0),
                    p_ear_tip,
                    p_ear_back,
                    bevel=0.20 if is_mew_ear else 0.15,
                )
                if not is_mew_ear:
                    body.cone((base_c[0], base_c[1] - 0.008 * ey_s, base_c[2] + 0.008 * ez_s), (tip_c[0] - 0.014 * ex_s * side, tip_c[1] - 0.008 * ey_s, tip_c[2] - 0.028 * ez_s), 0.026 * ex_s, p_ear_in, segs=6)

    elif "ears_tall" in feats:
        if bprof == "biped_kaiju" or cid.startswith("nido"):
            # Sharp swept-up & back cupped rabbit-rhino ears (Nidoking / Nidoqueen / Nidorina / NidoranF)
            is_kaiju_n = bprof == "biped_kaiju"
            ear_sc = 1.08 if is_kaiju_n else 1.04
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (hx + 0.088 * ex_s * side, hy + 0.01 * ey_s, crown_z - 0.04 * ez_s),
                        (hx + 0.215 * ex_s * ear_sc * side, hy + 0.04 * ey_s, crown_z + 0.02 * ez_s),
                        (hx + 0.285 * ex_s * ear_sc * side, hy + 0.11 * ey_s, crown_z + 0.22 * ez_s),
                        (hx + 0.225 * ex_s * ear_sc * side, hy + 0.12 * ey_s, crown_z + 0.29 * ez_s),
                        (hx + 0.155 * ex_s * ear_sc * side, hy + 0.08 * ey_s, crown_z + 0.23 * ez_s),
                        (hx + 0.095 * ex_s * side, hy + 0.03 * ey_s, crown_z + 0.09 * ez_s),
                    ],
                    (0.0, 0.032 * ey_s, 0.0),
                    p_main,
                    p_dark,
                    bevel=0.16,
                )
                _plate(
                    body,
                    [
                        (hx + 0.106 * ex_s * side, hy + 0.002 * ey_s, crown_z - 0.02 * ez_s),
                        (hx + 0.200 * ex_s * ear_sc * side, hy + 0.03 * ey_s, crown_z + 0.04 * ez_s),
                        (hx + 0.232 * ex_s * ear_sc * side, hy + 0.09 * ey_s, crown_z + 0.23 * ez_s),
                        (hx + 0.115 * ex_s * side, hy + 0.02 * ey_s, crown_z + 0.08 * ez_s),
                    ],
                    (0.0, 0.014 * ey_s, 0.0),
                    p_eye,
                    p_main,
                    bevel=0.12,
                )
                if is_kaiju_n:
                    # Subtle outer ear notch spike on Nidoqueen/Nidoking
                    body.cone(
                        (hx + 0.235 * ex_s * ear_sc * side, hy + 0.08 * ey_s, crown_z + 0.11 * ez_s),
                        (hx + 0.295 * ex_s * ear_sc * side, hy + 0.10 * ey_s, crown_z + 0.16 * ez_s),
                        0.022 * ex_s,
                        p_main,
                        segs=6,
                    )
        elif cid.startswith("clef"):
            # Clefable: tall fuller pink fairy ears with dark-brown dipped tips!
            p_clef_tip = _pal_get(pal, "inner", "dark")
            for side in (1, -1):
                _catmull_tube(
                    body,
                    [
                        (hx + 0.105 * ex_s * side, hy + 0.03 * ey_s, crown_z - 0.04 * ez_s),
                        (hx + 0.185 * ex_s * side, hy + 0.06 * ey_s, crown_z + 0.16 * ez_s),
                        (hx + 0.255 * ex_s * side, hy + 0.09 * ey_s, crown_z + 0.30 * ez_s),
                    ],
                    [(0.070 * ex_s, 0.050 * ey_s), (0.048 * ex_s, 0.038 * ey_s), (0.016 * ex_s, 0.014 * ey_s)],
                    segs=10,
                    samples=3,
                    pal_fn=lambda k, _i: p_clef_tip if k >= 4 else p_main,
                    cap_start=p_main,
                    cap_end=p_clef_tip,
                )
        elif cid.startswith("wigglytuff"):
            # Wigglytuff: iconic tall plump long pink bunny ears (~1.8x Jigglypuff) with dark inner ear groove
            for side in (1, -1):
                _catmull_tube(
                    body,
                    [
                        (hx + 0.095 * ex_s * side, hy + 0.02 * ey_s, crown_z - 0.04 * ez_s),
                        (hx + 0.138 * ex_s * side, hy + 0.04 * ey_s, crown_z + 0.16 * ez_s),
                        (hx + 0.162 * ex_s * side, hy + 0.05 * ey_s, crown_z + 0.34 * ez_s),
                        (hx + 0.148 * ex_s * side, hy + 0.06 * ey_s, crown_z + 0.41 * ez_s),
                    ],
                    [(0.066 * ex_s, 0.046 * ey_s), (0.064 * ex_s, 0.042 * ey_s), (0.046 * ex_s, 0.032 * ey_s), (0.018 * ex_s, 0.016 * ey_s)],
                    segs=10,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_main,
                    cap_end=p_main,
                )
                _catmull_tube(
                    body,
                    [
                        (hx + 0.098 * ex_s * side, hy - 0.008 * ey_s, crown_z - 0.01 * ez_s),
                        (hx + 0.136 * ex_s * side, hy + 0.004 * ey_s, crown_z + 0.16 * ez_s),
                        (hx + 0.156 * ex_s * side, hy + 0.016 * ey_s, crown_z + 0.33 * ez_s),
                    ],
                    [(0.034 * ex_s, 0.016 * ey_s), (0.032 * ex_s, 0.014 * ey_s), (0.016 * ex_s, 0.010 * ey_s)],
                    segs=8,
                    samples=3,
                    pal_fn=p_eye,
                    cap_start=p_eye,
                    cap_end=p_eye,
                )
        elif cid.startswith("kadabra"):
            # Kadabra: broad sculpted fox-like ears (deeply rooted in cranium) + crimson forehead star
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (hx + 0.046 * ex_s * side, hy + 0.015 * ey_s, crown_z - 0.115 * ez_s),
                        (hx + 0.112 * ex_s * side, hy + 0.035 * ey_s, crown_z - 0.130 * ez_s),
                        (hx + 0.245 * ex_s * side, hy + 0.10 * ey_s, crown_z + 0.24 * ez_s),
                        (hx + 0.125 * ex_s * side, hy + 0.03 * ey_s, crown_z + 0.11 * ez_s),
                    ],
                    (0.0, 0.026 * ey_s, 0.0),
                    p_main,
                    p_dark,
                    bevel=0.16,
                )
                body.cone((hx + 0.086 * ex_s * side, hy + 0.005 * ey_s, crown_z - 0.095 * ez_s), (hx + 0.215 * ex_s * side, hy + 0.07 * ey_s, crown_z + 0.19 * ez_s), 0.028 * ex_s, p_eye, segs=6)
            body.octa((hx, hy - ry_h * 0.78, crown_z - 0.022 * ez_s), 0.024 * sx, 0.012 * sy, 0.026 * sz, "_red")
        else:
            ear_w = 0.064 * ex_s if cid.startswith("zubat") else 0.054 * ex_s
            for side in (1, -1):
                body.cone((hx + 0.105 * ex_s * side, hy + 0.03 * ey_s, crown_z - 0.04 * ez_s), (hx + 0.225 * ex_s * side, hy + 0.09 * ey_s, crown_z + 0.25 * ez_s), ear_w, p_main, segs=10)
                body.cone((hx + 0.105 * ex_s * side, hy + 0.01 * ey_s, crown_z - 0.03 * ez_s), (hx + 0.205 * ex_s * side, hy + 0.06 * ey_s, crown_z + 0.21 * ez_s), ear_w * 0.60, p_eye, segs=8)

    if "ears_round" in feats:
        is_slow_ear = cid.startswith("slowpoke")
        is_rat_ear = cid.startswith(("rattata", "raticate"))
        is_dog_ear = cid.startswith(("growlithe", "arcanine"))
        for side in (1, -1):
            if is_slow_ear:
                body.sphere((hx + 0.145 * ex_s * side, hy + 0.02 * ey_s, crown_z - 0.02 * ez_s), 0.068 * ex_s, 0.034 * ey_s, 0.074 * ez_s, p_main, segs=10, rings=6)
                body.sphere((hx + 0.148 * ex_s * side, hy - 0.008 * ey_s, crown_z - 0.02 * ez_s), 0.040 * ex_s, 0.018 * ey_s, 0.044 * ez_s, p_hi, segs=8, rings=5)
            elif is_rat_ear:
                # Big cupped round rodent ears (Rattata / Raticate) tucked cleanly into skull with pale inner hollow
                er = 0.092 if cid.startswith("rattata") else 0.088
                ec_x = hx + 0.148 * ex_s * side
                ec_y = hy + 0.025 * ey_s
                ec_z = crown_z - 0.005 * ez_s
                body.sphere((ec_x, ec_y, ec_z), er * ex_s, 0.036 * ey_s, er * 1.04 * ez_s, p_main, segs=10, rings=6)
                body.sphere((ec_x + 0.004 * ex_s * side, ec_y - 0.018 * ey_s, ec_z), er * 0.64 * ex_s, 0.018 * ey_s, er * 0.68 * ez_s, p_eye, segs=9, rings=5)
            elif is_dog_ear:
                # Fuller alert rounded-pointed canine ears (Growlithe / Arcanine)
                ec_x = hx + 0.155 * ex_s * side
                ec_y = hy + 0.025 * ey_s
                ec_z = crown_z + 0.005 * ez_s
                body.sphere((ec_x, ec_y, ec_z), 0.078 * ex_s, 0.044 * ey_s, 0.092 * ez_s, p_main, segs=9, rings=5)
                body.sphere((ec_x, ec_y - 0.020 * ey_s, ec_z), 0.048 * ex_s, 0.022 * ey_s, 0.058 * ez_s, p_eye, segs=8, rings=5)
            else:
                body.sphere((hx + 0.145 * ex_s * side, hy + 0.02 * ey_s, crown_z - 0.02 * ez_s), 0.068 * ex_s, 0.044 * ey_s, 0.074 * ez_s, p_main, segs=8, rings=5)
                body.sphere((hx + 0.145 * ex_s * side, hy - 0.005 * ey_s, crown_z - 0.02 * ez_s), 0.040 * ex_s, 0.024 * ey_s, 0.044 * ez_s, p_eye, segs=8, rings=6)

    if "ears_fin" in feats:
        if bprof == "biped_puff" and face_mode == "flush":
            # Chansey's 3 rounded pink/dark-tipped hair lobes protruding cleanly from upper-outer sphere flanks
            for side in (1, -1):
                for dz_t, dx_t, w_t in ((0.08, 0.22, 0.040), (0.01, 0.26, 0.044), (-0.06, 0.23, 0.038)):
                    _catmull_tube(
                        body,
                        [
                            (hx + 0.18 * sx * side, hy + 0.02 * sy, hz + dz_t * sz),
                            (hx + (0.24 + dx_t * 0.5) * sx * side, hy + 0.03 * sy, hz + dz_t * sz),
                            (hx + (0.26 + dx_t) * sx * side, hy + 0.05 * sy, hz + (dz_t - 0.04) * sz),
                        ],
                        [(w_t, w_t), (w_t * 0.92, w_t * 0.92), (w_t * 0.56, w_t * 0.56)],
                        segs=7,
                        samples=2,
                        pal_fn=lambda k, _i: p_dark if k >= 2 else p_main,
                        cap_end=p_dark,
                    )
        elif btype == "serpent":
            # Dratini / Dragonair: sculpted feathered angel-wing ears sweeping back & up from curled temple roots
            is_dn = "dragonair_pearls" in feats
            for side in (1, -1):
                root_e = (hx + 0.132 * sx * side, hy + 0.015 * sy, hz + 0.01 * sz)
                body.sphere(root_e, 0.036 * sx, 0.028 * sy, 0.038 * sz, p_hi, segs=8, rings=5)
                if is_dn:
                    feather_specs = (
                        ((0.26, 0.14, 0.26), (0.31, 0.22, 0.31), 0.040),
                        ((0.30, 0.16, 0.14), (0.36, 0.24, 0.15), 0.038),
                        ((0.25, 0.15, 0.04), (0.30, 0.22, 0.02), 0.032),
                    )
                else:
                    feather_specs = (
                        ((0.23, 0.10, 0.18), (0.27, 0.17, 0.21), 0.044),
                        ((0.25, 0.12, 0.07), (0.29, 0.18, 0.06), 0.038),
                    )
                for (mx, my, mz), (tx_f, ty_f, tz_f), w_f in feather_specs:
                    _catmull_tube(
                        body,
                        [
                            root_e,
                            (hx + mx * sx * side, hy + my * sy, hz + mz * sz),
                            (hx + tx_f * sx * side, hy + ty_f * sy, hz + tz_f * sz),
                        ],
                        [(w_f * 0.65, w_f * 0.42), (w_f * 0.90, w_f * 0.48), (0.010, 0.008)],
                        segs=7,
                        samples=3,
                        pal_fn=p_hi,
                        cap_start=p_hi,
                        cap_end=p_hi,
                    )
        elif btype == "quadruped":
            # Vaporeon: tall swept triangular webbed gill-fin ears + top swept head crown fin
            for side in (1, -1):
                r_top = (hx + 0.125 * sx * side, hy + 0.02 * sy, hz + 0.075 * sz)
                r_bot = (hx + 0.130 * sx * side, hy + 0.03 * sy, hz - 0.055 * sz)
                t_up = (hx + 0.365 * sx * side, hy + 0.13 * sy, hz + 0.225 * sz)
                t_mid = (hx + 0.335 * sx * side, hy + 0.14 * sy, hz + 0.055 * sz)
                t_lo = (hx + 0.265 * sx * side, hy + 0.11 * sy, hz - 0.055 * sz)
                _plate(body, [r_top, t_up, t_mid, t_lo, r_bot], (0.0, 0.018 * sy, 0.0), p_hi, p_main, bevel=0.14)
                for pt_ray in (t_up, t_mid, t_lo):
                    body.limb(
                        [((hx + 0.125 * sx * side, hy + 0.02 * sy, hz + 0.01 * sz), 0.013, 0.013), (pt_ray, 0.006, 0.006)],
                        p_dark,
                        segs=6,
                        cap_end=p_dark,
                    )
            # Top triangular dorsal crown fin
            _plate(
                body,
                [
                    (hx - 0.018, hy - 0.03 * sy, crown_z - 0.02 * sz),
                    (hx - 0.018, hy + 0.09 * sy, crown_z + 0.02 * sz),
                    (hx - 0.012, hy + 0.22 * sy, crown_z + 0.22 * sz),
                    (hx - 0.014, hy + 0.06 * sy, crown_z + 0.18 * sz),
                ],
                (0.034, 0.0, 0.0),
                p_main,
                p_dark,
                bevel=0.16,
            )
        elif btype == "seahorse":
            # Horsea scalloped fanned cheek-fin / Seadra spiky multi-pronged dragon cheek-fins
            is_seadra = bool("dorsal_spikes" in feats or "crown_fin" in feats)
            for side in (1, -1):
                r_c = (hx + 0.125 * sx * side, hy + 0.02 * sy, hz + 0.01 * sz)
                if is_seadra:
                    for dz_f, dx_f, dy_f in ((0.14, 0.30, 0.12), (0.04, 0.34, 0.14), (-0.06, 0.27, 0.11)):
                        _plate(
                            body,
                            [
                                (r_c[0], r_c[1], r_c[2] + 0.028),
                                (hx + dx_f * sx * side, hy + dy_f * sy, hz + dz_f * sz),
                                (r_c[0], r_c[1], r_c[2] - 0.028),
                            ],
                            (0.0, 0.018 * sy, 0.0),
                            p_main,
                            p_hi,
                            bevel=0.14,
                        )
                else:
                    t1 = (hx + 0.28 * sx * side, hy + 0.10 * sy, hz + 0.13 * sz)
                    t2 = (hx + 0.31 * sx * side, hy + 0.12 * sy, hz + 0.02 * sz)
                    t3 = (hx + 0.25 * sx * side, hy + 0.10 * sy, hz - 0.07 * sz)
                    _plate(
                        body,
                        [(r_c[0], r_c[1], r_c[2] + 0.04), t1, t2, t3, (r_c[0], r_c[1], r_c[2] - 0.04)],
                        (0.0, 0.016 * sy, 0.0),
                        p_hi,
                        p_dark,
                        bevel=0.16,
                    )
                    for tp_r in (t1, t2, t3):
                        body.limb([(r_c, 0.010, 0.010), (tp_r, 0.004, 0.004)], p_dark, segs=6)
        elif cid.startswith("wartortle"):
            # Wartortle: graceful upward-swept pale ice-blue winged fur-ears with soft rounded feather lobes
            p_wing = _pal_get(pal, "wing", "hi")
            with _mat_slot(body, "matte"):
                for side in (1, -1):
                    ear_pts = [
                        Vector((hx + 0.125 * ex_s * side, hy + 0.015 * ey_s, hz + 0.045 * ez_s)),
                        Vector((hx + 0.215 * ex_s * side, hy + 0.065 * ey_s, hz + 0.245 * ez_s)),
                        Vector((hx + 0.295 * ex_s * side, hy + 0.105 * ey_s, hz + 0.320 * ez_s)),
                        Vector((hx + 0.330 * ex_s * side, hy + 0.130 * ey_s, hz + 0.240 * ez_s)),
                        Vector((hx + 0.285 * ex_s * side, hy + 0.115 * ey_s, hz + 0.180 * ez_s)),
                        Vector((hx + 0.315 * ex_s * side, hy + 0.125 * ey_s, hz + 0.120 * ez_s)),
                        Vector((hx + 0.255 * ex_s * side, hy + 0.095 * ey_s, hz + 0.045 * ez_s)),
                        Vector((hx + 0.130 * ex_s * side, hy + 0.035 * ey_s, hz - 0.035 * ez_s)),
                    ]
                    body.bevel_plate(ear_pts, Vector((0.0, 0.028 * ey_s, 0.0)), p_wing, p_hi, p_hi, bevel=0.26)
        else:
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (hx + 0.12 * ex_s * side, hy + 0.02 * ey_s, hz + 0.05 * ez_s),
                        (hx + 0.30 * ex_s * side, hy + 0.06 * ey_s, hz + 0.17 * ez_s),
                        (hx + 0.31 * ex_s * side, hy + 0.08 * ey_s, hz + 0.01 * ez_s),
                        (hx + 0.21 * ex_s * side, hy + 0.06 * ey_s, hz - 0.06 * ez_s),
                    ],
                    (0.0, 0.022 * ey_s, 0.0),
                    p_hi,
                    p_dark,
                )

    if "antennae" in feats:
        is_bfly_ant = cid.startswith("butterfree")
        for side in (1, -1):
            if is_bfly_ant:
                body.tail(
                    [
                        ((hx + 0.062 * ex_s * side, hy - 0.01 * ey_s, crown_z - 0.012 * ez_s), 0.012, 0.012),
                        ((hx + 0.115 * ex_s * side, hy - 0.05 * ey_s, crown_z + 0.115 * ez_s), 0.010, 0.010),
                        ((hx + 0.165 * ex_s * side, hy - 0.09 * ey_s, crown_z + 0.215 * ez_s), 0.008, 0.008),
                    ],
                    p_dark,
                    segs=8,
                    cap_end=p_dark,
                )
                body.sphere((hx + 0.170 * ex_s * side, hy - 0.095 * ey_s, crown_z + 0.225 * ez_s), 0.022, 0.018, 0.020, p_dark, segs=8, rings=6)
            else:
                body.tail(
                    [
                        ((hx + 0.068 * ex_s * side, hy + 0.01 * ey_s, crown_z - 0.008 * ez_s), 0.018, 0.018),
                        ((hx + 0.12 * ex_s * side, hy - 0.03 * ey_s, crown_z + 0.10 * ez_s), 0.014, 0.014),
                        ((hx + 0.16 * ex_s * side, hy - 0.07 * ey_s, crown_z + 0.18 * ez_s), 0.010, 0.010),
                    ],
                    p_dark,
                    segs=7,
                    cap_end=p_hi,
                )
                body.sphere((hx + 0.16 * ex_s * side, hy - 0.07 * ey_s, crown_z + 0.19 * ez_s), 0.027, 0.027, 0.027, p_hi, segs=8, rings=6)

    if "crest_feather" in feats:
        if cid.startswith("psyduck"):
            # Psyduck: 3 iconic splayed crisp black crown hairs sprouting cleanly from top of round yellow head
            p_hair_p = _pal_dark_contrast(pal, "inner", "_ink")
            body.tag = bone_tag
            with _mat_slot(body, "matte"):
                for ox_p, dy_p, dz_p in ((0.0, 0.01, 0.145), (-0.062, 0.025, 0.115), (0.062, 0.025, 0.115)):
                    _catmull_tube(
                        body,
                        [
                            (hx + ox_p * 0.18, hy + 0.005 * ey_s, crown_z - 0.018),
                            (hx + ox_p * 0.65, hy + dy_p * 0.5, crown_z + dz_p * 0.55),
                            (hx + ox_p, hy + dy_p, crown_z + dz_p),
                        ],
                        [(0.011, 0.011), (0.008, 0.008), (0.003, 0.003)],
                        segs=6,
                        samples=2,
                        pal_fn=p_hair_p,
                        cap_end=p_hair_p,
                    )
        elif cid.startswith("golduck"):
            # Golduck: 4 tall sharp swept blue aquatic kappa crown spikes
            body.tag = bone_tag
            for ox_g, dz_g, dy_g, w_g in (
                (0.0, 0.28, 0.08, 0.034),
                (0.105 * ex_s, 0.24, 0.09, 0.030),
                (-0.105 * ex_s, 0.24, 0.09, 0.030),
                (0.0, 0.19, 0.20, 0.028),
            ):
                _plate(
                    body,
                    [
                        (hx + ox_g * 0.42 - w_g, hy + 0.01 * ey_s, crown_z - 0.020),
                        (hx + ox_g * 0.42 + w_g, hy + 0.01 * ey_s, crown_z - 0.020),
                        (hx + ox_g * 1.12, hy + (0.04 + dy_g) * ey_s, crown_z + dz_g * ez_s),
                    ],
                    (0.0, 0.028 * ey_s, 0.0),
                    p_main,
                    p_dark,
                    bevel=0.14,
                )
        elif "mane_full" in feats:
            # Fuller sweeping layered cream head pompadour tuft (Arcanine / Growlithe)
            p_tuft = _pal_light_contrast(pal, "cream", "hi", "_white")
            body.tag = bone_tag
            with _mat_slot(body, "matte"):
                for ox, oy_o, oz_o, r_t in (
                    (0.0, 0.00, 0.06, 0.125),
                    (0.065 * sx, 0.04, 0.04, 0.095),
                    (-0.065 * sx, 0.04, 0.04, 0.095),
                    (0.0, 0.08, 0.10, 0.105),
                ):
                    body.sphere((hx + ox, hy + oy_o * sy, crown_z + oz_o * sz), r_t * 0.92 * sx, r_t * sy, r_t * 0.88 * sz, p_tuft, segs=8, rings=5)
                for ox, dy_p, dz_p, w_p in ((0.0, 0.18, 0.24, 0.135), (0.06 * sx, 0.16, 0.18, 0.095), (-0.06 * sx, 0.16, 0.18, 0.095)):
                    body.fur_plume(
                        (hx + ox * 0.4, hy + 0.01 * sy, crown_z + 0.01 * sz),
                        (hx + ox * 0.8, hy + dy_p * 0.5 * sy, crown_z + dz_p * 0.65 * sz),
                        (hx + ox, hy + dy_p * sy, crown_z + dz_p * sz),
                        w_p * sx,
                        0.085 * sy,
                        p_tuft,
                        p_tuft,
                        segs=8,
                    )
        elif cid.startswith("ninetales"):
            # Ninetales: sleek sweeping 5-plume cream-gold fox crest flowing gracefully back
            body.tag = bone_tag
            with _mat_slot(body, "matte"):
                for ox, dy_n, dz_n, w_n in (
                    (0.00, 0.28, 0.26, 0.075),
                    (0.055 * sx, 0.24, 0.21, 0.056),
                    (-0.055 * sx, 0.24, 0.21, 0.056),
                    (0.095 * sx, 0.20, 0.14, 0.044),
                    (-0.095 * sx, 0.20, 0.14, 0.044),
                ):
                    body.fur_plume(
                        (hx + ox * 0.35, hy + 0.01 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 0.75, hy + dy_n * 0.45 * sy, crown_z + dz_n * 0.68 * sz),
                        (hx + ox, hy + dy_n * sy, crown_z + dz_n * sz),
                        w_n * sx,
                        0.052 * sy,
                        p_hi,
                        p_main,
                        segs=8,
                    )
        elif btype == "quadruped" and "fluffy_tail" in feats:
            # Flareon: soft volumetric golden-yellow swept fur crown tuft (no thin red spikes!)
            body.tag = bone_tag
            with _mat_slot(body, "matte"):
                for ox, dz_f, dy_f, w_f in ((0.0, 0.22, 0.14, 0.11), (0.045 * sx, 0.16, 0.16, 0.08), (-0.045 * sx, 0.16, 0.16, 0.08)):
                    body.fur_plume(
                        (hx + ox * 0.4, hy - 0.01 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 0.8, hy + dy_f * 0.4 * sy, crown_z + dz_f * 0.65 * sz),
                        (hx + ox, hy + dy_f * sy, crown_z + dz_f * sz),
                        w_f * sx,
                        0.065 * sy,
                        p_hi,
                        p_hi,
                        segs=8,
                    )
        elif "spiky_wings" in feats:
            # Zapdos: tall dramatic jagged golden lightning crown spikes backed by dark tips
            body.tag = bone_tag
            for ox, dz, dy, w_sp, pal_sp in (
                (0.00, 0.30, 0.05, 0.044, p_hi),
                (0.078 * sx, 0.25, 0.08, 0.036, p_main),
                (-0.078 * sx, 0.25, 0.08, 0.036, p_main),
                (0.135 * sx, 0.18, 0.12, 0.030, p_hi),
                (-0.135 * sx, 0.18, 0.12, 0.030, p_hi),
            ):
                _plate(
                    body,
                    [
                        (hx + ox * 0.45 - w_sp, hy + 0.01 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 0.45 + w_sp, hy + 0.01 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 1.10, hy + (0.04 + dy) * sy, crown_z + dz * sz),
                    ],
                    (0.0, 0.026 * sy, 0.0),
                    pal_sp,
                    p_dark,
                    bevel=0.14,
                )
        elif "wings_flame" in feats:
            # Moltres: sweeping layered undulating crimson-orange & gold flame crown crest
            body.tag = bone_tag
            p_fl_c, p_fl_in_c = _flame_pair(pal)
            with _mat_slot(body, "emissive"):
                for ox, dy, dz, r_f, pal_c in (
                    (0.00, 0.22, 0.32, 0.036, p_fl_c),
                    (0.045 * sx, 0.26, 0.25, 0.028, p_fl_in_c),
                    (-0.045 * sx, 0.26, 0.25, 0.028, p_fl_in_c),
                    (0.00, 0.30, 0.18, 0.024, p_fl_c),
                ):
                    _catmull_tube(
                        body,
                        [
                            (hx + ox * 0.3, hy + 0.01 * sy, crown_z - 0.01 * sz),
                            (hx + ox * 0.7 - 0.015, hy + dy * 0.35 * sy, crown_z + dz * 0.45 * sz),
                            (hx + ox * 0.9 + 0.015, hy + dy * 0.75 * sy, crown_z + dz * 0.80 * sz),
                            (hx + ox, hy + dy * sy, crown_z + dz * sz),
                        ],
                        [(r_f, r_f), (r_f * 0.82, r_f * 0.82), (r_f * 0.48, r_f * 0.48), (0.005, 0.005)],
                        segs=7,
                        samples=3,
                        pal_fn=pal_c,
                        cap_end=p_fl_in_c,
                    )
        elif cid.startswith("fearow"):
            # Fearow: iconic jagged bright crimson-red 5-spike crown crest
            body.tag = bone_tag
            p_fcrest = _pal_get(pal, "crest", "flame", "dark")
            p_fcrest_dk = _pal_dark_contrast(pal, "dark", "crest")
            for ox, dy_c, dz_c, w_c in (
                (0.00, 0.04, 0.25, 0.032),
                (0.055 * ex_s, 0.09, 0.20, 0.026),
                (-0.055 * ex_s, 0.09, 0.20, 0.026),
                (0.00, 0.17, 0.18, 0.028),
                (0.085 * ex_s, 0.16, 0.13, 0.022),
                (-0.085 * ex_s, 0.16, 0.13, 0.022),
            ):
                _plate(
                    body,
                    [
                        (hx + ox * 0.45 - w_c, hy + 0.01 * ey_s, crown_z - 0.02 * ez_s),
                        (hx + ox * 0.45 + w_c, hy + 0.01 * ey_s, crown_z - 0.02 * ez_s),
                        (hx + ox, hy + (0.04 + dy_c) * ey_s, crown_z + dz_c * ez_s),
                    ],
                    (0.0, 0.028 * ey_s, 0.0),
                    p_fcrest,
                    p_fcrest_dk,
                    bevel=0.14,
                )
        elif cid.startswith("spearow"):
            # Spearow: spiky ruffled brown crown feathers & neck ruff
            body.tag = bone_tag
            for ox, dy_c, dz_c, w_c in (
                (0.00, 0.05, 0.17, 0.028),
                (0.070 * ex_s, 0.06, 0.14, 0.024),
                (-0.070 * ex_s, 0.06, 0.14, 0.024),
                (0.115 * ex_s, 0.09, 0.07, 0.022),
                (-0.115 * ex_s, 0.09, 0.07, 0.022),
            ):
                _plate(
                    body,
                    [
                        (hx + ox * 0.45 - w_c, hy + 0.01 * ey_s, crown_z - 0.02 * ez_s),
                        (hx + ox * 0.45 + w_c, hy + 0.01 * ey_s, crown_z - 0.02 * ez_s),
                        (hx + ox, hy + (0.03 + dy_c) * ey_s, crown_z + dz_c * ez_s),
                    ],
                    (0.0, 0.026 * ey_s, 0.0),
                    p_main,
                    p_dark,
                    bevel=0.14,
                )
        elif cid.startswith("venomoth"):
            # Venomoth: 3 sleek sculpted spiky lilac-lavender head crest plumes
            body.tag = bone_tag
            for ox, dy_c, dz_c, w_c in (
                (0.00, 0.06, 0.23, 0.036),
                (0.072 * ex_s, 0.07, 0.16, 0.028),
                (-0.072 * ex_s, 0.07, 0.16, 0.028),
            ):
                _plate(
                    body,
                    [
                        (hx + ox * 0.38 - w_c, hy + 0.01 * ey_s, crown_z - 0.02 * ez_s),
                        (hx + ox * 0.38 + w_c, hy + 0.01 * ey_s, crown_z - 0.02 * ez_s),
                        (hx + ox, hy + dy_c * ey_s, crown_z + dz_c * ez_s),
                    ],
                    (0.0, 0.028 * ey_s, 0.0),
                    p_main,
                    p_dark,
                    bevel=0.18,
                )
        else:
            if not ("hitmonchan_crest" in feats or (cid == "hitmonchanjoe" and "crest_feather" in feats)):
                _add_crest_plumes(body, head_c, head_s, p_dark, p_hi, tag=bone_tag, plume_scale=1.0)

    if "hitmonchan_crest" in feats or (cid == "hitmonchanjoe" and "crest_feather" in feats):
        # Hitmonchan: 5 sculpted faceted tan crown hair/feather points arching smoothly off top of crown (NO red dino pencils!)
        body.tag = bone_tag
        p_crest = p_hi
        with _mat_slot(body, "matte"):
            for ox, dz_c, dy_c, w_c in (
                (0.000, 0.145, 0.01, 0.028),
                (0.068 * sx, 0.125, 0.015, 0.025),
                (-0.068 * sx, 0.125, 0.015, 0.025),
                (0.125 * sx, 0.090, 0.025, 0.022),
                (-0.125 * sx, 0.090, 0.025, 0.022),
            ):
                _plate(
                    body,
                    [
                        (hx + ox * 0.55 - w_c, hy - 0.01 * sy, crown_z - 0.02 * sz),
                        (hx + ox * 0.55 + w_c, hy - 0.01 * sy, crown_z - 0.02 * sz),
                        (hx + ox * 1.04 + w_c * 0.55, hy + dy_c * sy, crown_z + dz_c * sz),
                        (hx + ox * 1.04 - w_c * 0.55, hy + dy_c * sy, crown_z + dz_c * sz),
                    ],
                    (0.0, 0.042 * sy, 0.0),
                    p_crest,
                    p_crest,
                    bevel=0.18,
                )

    if bprof == "kabutops":
        # Wide flat curved semicircular chestnut carapace crescent helmet/hood sweeping around crown & sides (100% clear of Joe's face)
        with _mat_slot(body, "gloss"):
            hood_z = hz + 0.170 * sz
            _plate(
                body,
                [
                    (hx - 0.125 * sx, hy - 0.165 * sy, hood_z - 0.004 * sz),
                    (hx, hy - 0.205 * sy, hood_z - 0.006 * sz),
                    (hx + 0.125 * sx, hy - 0.165 * sy, hood_z - 0.004 * sz),
                    (hx + 0.320 * sx, hy - 0.010 * sy, hood_z + 0.006 * sz),
                    (hx + 0.240 * sx, hy + 0.120 * sy, hood_z + 0.022 * sz),
                    (hx, hy + 0.130 * sy, hood_z + 0.032 * sz),
                    (hx - 0.240 * sx, hy + 0.120 * sy, hood_z + 0.022 * sz),
                    (hx - 0.320 * sx, hy - 0.010 * sy, hood_z + 0.006 * sz),
                ],
                (0.0, 0.010 * sy, 0.038 * sz),
                p_main,
                p_main,
                bevel=0.20,
            )
            # Swept sharp crescent rear tips + raised dorsal keel ridge
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (hx + 0.200 * sx * side, hy - 0.015 * sy, hood_z + 0.004 * sz),
                        (hx + 0.330 * sx * side, hy + 0.005 * sy, hood_z + 0.006 * sz),
                        (hx + 0.440 * sx * side, hy + 0.365 * sy, hood_z - 0.022 * sz),
                        (hx + 0.250 * sx * side, hy + 0.165 * sy, hood_z + 0.018 * sz),
                    ],
                    (0.0, 0.010 * sy, 0.028 * sz),
                    p_main,
                    p_main,
                    bevel=0.18,
                )
            body.limb(
                [
                    ((hx, hy - 0.155 * sy, hood_z + 0.032 * sz), 0.022 * sx, 0.018 * sz),
                    ((hx, hy + 0.020 * sy, hood_z + 0.068 * sz), 0.028 * sx, 0.024 * sz),
                    ((hx, hy + 0.145 * sy, hood_z + 0.050 * sz), 0.018 * sx, 0.016 * sz),
                ],
                p_dark,
                segs=7,
                cap_start=p_dark,
                cap_end=p_dark,
            )

    if "crown_fin" in feats and bprof != "kabutops":
        if cid.startswith("mach"):
            # Machop / Machoke / Machamp: chunky, low-profile swept-back 3-ridge bony skull crests (ZERO flat sticks!)
            is_machop = cid.startswith("machop")
            p_cr = p_horn if cid.startswith(("machoke", "machamp")) else p_hi
            for ox, tilt_x, h_off, w_r in (
                (0.0, 0.0, 0.068 if is_machop else 0.076, 0.036 if is_machop else 0.042),
                (0.062 * ex_s, 0.032 * ex_s, 0.050 if is_machop else 0.056, 0.028 if is_machop else 0.032),
                (-0.062 * ex_s, -0.032 * ex_s, 0.050 if is_machop else 0.056, 0.028 if is_machop else 0.032),
            ):
                _catmull_tube(
                    body,
                    [
                        (hx + ox * 0.75, hy - 0.055 * ey_s, crown_z - 0.024 * ez_s),
                        (hx + ox + tilt_x * 0.3, hy - 0.015 * ey_s, crown_z + h_off * 0.85 * ez_s),
                        (hx + ox + tilt_x * 0.7, hy + 0.075 * ey_s, crown_z + h_off * 0.78 * ez_s),
                        (hx + ox + tilt_x, hy + 0.165 * ey_s, crown_z - 0.005 * ez_s),
                    ],
                    [
                        (w_r * 0.75, 0.022 * ez_s),
                        (w_r, 0.034 * ez_s),
                        (w_r * 0.92, 0.030 * ez_s),
                        (w_r * 0.48, 0.016 * ez_s),
                    ],
                    segs=6,
                    samples=3,
                    pal_fn=p_cr,
                    cap_start=p_cr,
                    cap_end=p_cr,
                )
        elif btype == "serpent" and "whiskers" in feats:
            # Gyarados: bold sweeping 3-prong blue sea-serpent head crest
            for ox, dz, dy, w_b in ((0.0, 0.28, 0.09, 0.032), (0.125 * sx, 0.21, 0.10, 0.026), (-0.125 * sx, 0.21, 0.10, 0.026)):
                _plate(
                    body,
                    [
                        (hx + ox * 0.36 - w_b, hy + 0.01 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 0.36 + w_b, hy + 0.01 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 0.85 + w_b * 0.55, hy + (0.04 + dy * 0.55) * sy, crown_z + dz * 0.60 * sz),
                        (hx + ox * 1.15, hy + (0.07 + dy) * sy, crown_z + dz * sz),
                        (hx + ox * 0.85 - w_b * 0.55, hy + (0.04 + dy * 0.55) * sy, crown_z + dz * 0.60 * sz),
                    ],
                    (0.0, 0.030 * sy, 0.0),
                    p_main,
                    p_dark,
                    bevel=0.18,
                )
        else:
            for ox, dz, dy in ((0.0, 0.21, 0.06), (0.082 * sx, 0.14, 0.07), (-0.082 * sx, 0.14, 0.07)):
                _plate(
                    body,
                    [
                        (hx + ox * 0.36 - 0.028, hy + 0.015, crown_z - 0.015),
                        (hx + ox * 0.36 + 0.028, hy + 0.015, crown_z - 0.015),
                        (hx + ox * 0.90 + 0.016, hy + 0.04 + dy * 0.6, crown_z + dz * 0.65),
                        (hx + ox, hy + 0.05 + dy, crown_z + dz),
                        (hx + ox * 0.90 - 0.016, hy + 0.04 + dy * 0.6, crown_z + dz * 0.65),
                    ],
                    (0.0, 0.024, 0.0),
                    p_hi,
                    p_main,
                    bevel=0.14,
                )

    if "mustache_psychic" in feats:
        # Kadabra's long drooping golden mustache curving cleanly below Joe's smile
        for side in (1, -1):
            _catmull_tube(
                body,
                [
                    (hx + 0.036 * ex_s * side, hy - 0.120 * ey_s, hz - 0.096 * ez_s),
                    (hx + 0.115 * ex_s * side, hy - 0.148 * ey_s, hz - 0.165 * ez_s),
                    (hx + 0.170 * ex_s * side, hy - 0.142 * ey_s, hz - 0.265 * ez_s),
                    (hx + 0.195 * ex_s * side, hy - 0.118 * ey_s, hz - 0.365 * ez_s),
                ],
                [(0.018 * ex_s, 0.016 * ey_s), (0.022 * ex_s, 0.020 * ey_s), (0.015 * ex_s, 0.014 * ey_s), (0.005 * ex_s, 0.005 * ey_s)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_start=p_main,
                cap_end=p_horn,
            )

    if "whiskers" in feats and "mustache_psychic" not in feats:
        is_meowth_w = cid.startswith("meowth")
        for side in (1, -1):
            if btype == "serpent":
                # Gyarados long sweeping curved sea-serpent barbels
                _catmull_tube(
                    body,
                    [
                        (hx + 0.145 * ex_s * side, hy - 0.01 * ey_s, hz - 0.07 * ez_s),
                        (hx + 0.30 * ex_s * side, hy - 0.12 * ey_s, hz - 0.11 * ez_s),
                        (hx + 0.46 * ex_s * side, hy - 0.08 * ey_s, hz - 0.02 * ez_s),
                        (hx + 0.56 * ex_s * side, hy + 0.04 * ey_s, hz + 0.10 * ez_s),
                        (hx + 0.50 * ex_s * side, hy + 0.14 * ey_s, hz + 0.20 * ez_s),
                    ],
                    [(0.022, 0.022), (0.018, 0.018), (0.014, 0.014), (0.009, 0.009), (0.004, 0.004)],
                    segs=8,
                    samples=3,
                    pal_fn=p_hi,
                    cap_end=p_main,
                )
            elif is_meowth_w:
                # Meowth: 2 sharp slender dark cheek whiskers per side + 2 upper brow whiskers flanking koban coin
                for dz_w, tip_z_w in ((0.005, 0.042), (-0.046, -0.052)):
                    body.cone(
                        (hx + 0.145 * ex_s * side, hy - 0.03 * ey_s, hz + dz_w * ez_s),
                        (hx + 0.36 * ex_s * side, hy - 0.03 * ey_s, hz + tip_z_w * ez_s),
                        0.008,
                        p_dark,
                        segs=6,
                        r_tip=0.002,
                    )
                body.cone(
                    (hx + 0.068 * ex_s * side, hy - 0.04 * ey_s, crown_z - 0.01 * ez_s),
                    (hx + 0.108 * ex_s * side, hy - 0.05 * ey_s, crown_z + 0.155 * ez_s),
                    0.008,
                    p_dark,
                    segs=6,
                    r_tip=0.002,
                )
            elif cid.startswith("persian"):
                # Persian: 3 crisp delicate puma whiskers per side angling cleanly outward
                for iw, (z_o, tip_dz, tip_dy) in enumerate(((-0.022, 0.025, 0.01), (-0.050, -0.015, 0.00), (-0.078, -0.055, -0.01))):
                    body.cone(
                        (hx + 0.140 * ex_s * side, hy - 0.03 * ey_s, hz + z_o * ez_s),
                        (hx + (0.37 - iw * 0.02) * ex_s * side, hy - 0.02 * ey_s + tip_dy, hz + (z_o + tip_dz) * ez_s),
                        0.006,
                        p_horn,
                        segs=6,
                        r_tip=0.0018,
                    )
            elif cid.startswith("nidoranf"):
                # NidoranF: 2 short cute delicate cheek whiskers per side (NOT giant catfish tusks!)
                for z_o, tip_dz in ((-0.035, 0.012), (-0.070, -0.025)):
                    body.cone(
                        (hx + 0.140 * ex_s * side, hy - 0.025 * ey_s, hz + z_o * ez_s),
                        (hx + 0.255 * ex_s * side, hy - 0.02 * ey_s, hz + (z_o + tip_dz) * ez_s),
                        0.006,
                        p_horn,
                        segs=6,
                        r_tip=0.0018,
                    )
            elif cid.startswith(("rattata", "raticate")):
                is_rat_big = cid.startswith("raticate")
                n_w = 3
                w_len = 0.44 if is_rat_big else 0.34
                if is_rat_big:
                    # Raticate: 3 sculpted spiky cream/tan cheek fur tufts framing lower cheeks
                    for dz_t, dx_t in ((-0.065, 0.225), (-0.105, 0.245), (-0.145, 0.210)):
                        _plate(
                            body,
                            [
                                (hx + 0.115 * ex_s * side, hy - 0.050 * ey_s, hz + (dz_t + 0.022) * ez_s),
                                (hx + 0.115 * ex_s * side, hy - 0.045 * ey_s, hz + (dz_t - 0.022) * ez_s),
                                (hx + dx_t * ex_s * side, hy - 0.015 * ey_s, hz + (dz_t - 0.012) * ez_s),
                            ],
                            (0.0, 0.024 * ey_s, 0.0),
                            p_hi,
                            p_main,
                            bevel=0.14,
                        )
                for iw in range(n_w):
                    z_off = -0.038 - iw * 0.028
                    body.cone(
                        (hx + 0.136 * ex_s * side, hy - 0.030 * ey_s, hz + z_off * ez_s),
                        (hx + (w_len - iw * 0.025) * ex_s * side, hy + 0.015 * ey_s, hz + (z_off + 0.035 - iw * 0.035) * ez_s),
                        0.0065 if is_rat_big else 0.0055,
                        p_horn,
                        segs=6,
                        r_tip=0.0018,
                    )
            else:
                # Anchor whiskers cleanly on the outer cheek surface so they frame Joe's face
                _catmull_tube(
                    body,
                    [
                        (hx + 0.148 * ex_s * side, hy - 0.02 * ey_s, hz - 0.05 * ez_s),
                        (hx + 0.27 * ex_s * side, hy - 0.07 * ey_s, hz - 0.08 * ez_s),
                        (hx + 0.38 * ex_s * side, hy - 0.02 * ey_s, hz - 0.01 * ez_s),
                        (hx + 0.44 * ex_s * side, hy + 0.06 * ey_s, hz + 0.07 * ez_s),
                    ],
                    [(0.015, 0.015), (0.012, 0.012), (0.008, 0.008), (0.004, 0.004)],
                    segs=7,
                    samples=3,
                    pal_fn=p_horn,
                    cap_end=p_horn,
                )

    if "ice_crest" in feats:
        # Articuno bold sweeping 3-diamond royal ice crest
        with _mat_slot(body, "gloss"):
            for ox, oz, dy, w_d in (
                (0.0, 0.29, 0.05, 0.052),
                (0.115 * sx, 0.21, 0.08, 0.042),
                (-0.115 * sx, 0.21, 0.08, 0.042),
            ):
                _plate(
                    body,
                    [
                        (hx + ox * 0.42, hy + 0.005 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 0.80 + w_d, hy + (0.02 + dy * 0.5) * sy, crown_z + oz * 0.52 * sz),
                        (hx + ox * 1.15, hy + (0.04 + dy) * sy, crown_z + oz * sz),
                        (hx + ox * 0.80 - w_d, hy + (0.02 + dy * 0.5) * sy, crown_z + oz * 0.52 * sz),
                    ],
                    (0.0, 0.030 * sy, 0.0),
                    p_hi,
                    p_dark,
                    bevel=0.22,
                )

    if "short_bear_ears" in feats:
        for side in (1, -1):
            ex = hx + 0.13 * sx * side
            ey = hy + 0.03 * sy
            ez = crown_z - 0.01 * sz
            body.cone((ex, ey, ez), (ex + 0.06 * sx * side, ey + 0.02 * sy, ez + 0.11 * sz), 0.056 * sx, p_main, segs=8, r_tip=0.014 * sx)
            body.cone((ex, ey - 0.012 * sy, ez + 0.01 * sz), (ex + 0.045 * sx * side, ey + 0.005 * sy, ez + 0.085 * sz), 0.030 * sx, p_hi, segs=7, r_tip=0.009 * sx)

    if "skull_helmet" in feats:
        p_skull = _pal_get(pal, "skull", "horn", "hi", "_white")
        p_skull_sh = _pal_get(pal, "horn", "hi", p_skull)
        with _mat_slot(body, "gloss"):
            # Unmistakable beveled dinosaur-skull visor arching cleanly ABOVE Joe's eyebrows (z >= hz + 0.138 * sz)
            visor_z = hz + 0.148 * sz
            n_v = 17
            v_rings = []
            for dz, r_grow, yf in ((0.0, 0.038, -0.172), (0.024, 0.046, -0.165), (0.054, 0.048, -0.140), (0.092, 0.034, -0.065)):
                ring = []
                for i in range(n_v):
                    ang = math.radians(-18 + 216 * i / (n_v - 1))
                    p = joe_face.SKULL.pt(ang, 1.608 + dz * 1.1, grow=r_grow)
                    d = p - joe_face.CANON_CENTER
                    co = Vector((hx + d.x * sx, hy + d.y * sy, hz + d.z * sz))
                    if (n_v // 2 - 3) <= i <= (n_v // 2 + 3) and dz < 0.058:
                        co.y = min(co.y, hy + yf * sy)
                    ring.append(co)
                v_rings.append(ring)
            body.loft(v_rings, p_skull, closed=False)
            # Protruding beveled dinosaur upper-snout & arched brow bridge strictly above Joe's eyes
            _plate(
                body,
                [
                    (hx - 0.095 * sx, hy - 0.115 * sy, visor_z + 0.015 * sz),
                    (hx - 0.048 * sx, hy - 0.215 * sy, visor_z + 0.004 * sz),
                    (hx + 0.048 * sx, hy - 0.215 * sy, visor_z + 0.004 * sz),
                    (hx + 0.095 * sx, hy - 0.115 * sy, visor_z + 0.015 * sz),
                    (hx + 0.068 * sx, hy - 0.045 * sy, visor_z + 0.065 * sz),
                    (hx - 0.068 * sx, hy - 0.045 * sy, visor_z + 0.065 * sz),
                ],
                (0.0, 0.0, 0.032 * sz),
                p_skull,
                p_skull_sh,
                bevel=0.20,
            )
            # Sculpted brow-arch crests & nostril notches on snout bridge
            for side in (1, -1):
                body.sphere((hx + 0.034 * sx * side, hy - 0.195 * sy, visor_z + 0.022 * sz), 0.014 * sx, 0.012 * sy, 0.010 * sz, p_skull_sh, segs=6, rings=4)
                _plate(
                    body,
                    [
                        (hx + 0.025 * sx * side, hy - 0.155 * sy, visor_z + 0.010 * sz),
                        (hx + 0.138 * sx * side, hy - 0.132 * sy, visor_z - 0.006 * sz),
                        (hx + 0.165 * sx * side, hy - 0.040 * sy, visor_z + 0.018 * sz),
                        (hx + 0.055 * sx * side, hy - 0.070 * sy, visor_z + 0.046 * sz),
                    ],
                    (0.0, 0.024 * sy, 0.022 * sz),
                    p_skull,
                    p_skull_sh,
                    bevel=0.18,
                )
            # Snug contoured cheekbone/temple skull ridges tapering cleanly along temples (NO loose floating flat plates!)
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (hx + 0.125 * sx * side, hy + 0.005 * sy, hz + 0.01 * sz),
                        (hx + 0.155 * sx * side, hy + 0.035 * sy, hz + 0.09 * sz),
                        (hx + 0.140 * sx * side, hy + 0.055 * sy, hz + 0.16 * sz),
                        (hx + 0.110 * sx * side, hy + 0.025 * sy, hz + 0.08 * sz),
                    ],
                    (0.012 * side, 0.018 * sy, 0.0),
                    p_skull,
                    p_skull_sh,
                    bevel=0.20,
                )
                body.cone(
                    (hx + 0.095 * sx * side, hy + 0.06 * sy, crown_z + 0.02 * sz),
                    (hx + 0.195 * sx * side, hy + 0.23 * sy, crown_z + 0.12 * sz),
                    0.048 * sx,
                    p_skull,
                    segs=8,
                )

    if "stag_pincers" in feats:
        # Anchor directly into top of beetle dome when flush (Pinsir)
        base_z_p = crown_z - (0.025 if face_mode == "flush" else 0.01 * sz)
        base_x_p = 0.115 * sx if face_mode == "flush" else 0.10 * sx
        with _mat_slot(body, "gloss"):
            for side in (1, -1):
                pts_p = [
                    ((hx + base_x_p * side, hy + 0.01 * sy, base_z_p), 0.046 * sx, 0.042 * sy),
                    ((hx + 0.23 * sx * side, hy - 0.02 * sy, base_z_p + 0.15 * sz), 0.039 * sx, 0.035 * sy),
                    ((hx + 0.21 * sx * side, hy - 0.04 * sy, base_z_p + 0.33 * sz), 0.028 * sx, 0.026 * sy),
                    ((hx + 0.09 * sx * side, hy - 0.05 * sy, base_z_p + 0.44 * sz), 0.010 * sx, 0.010 * sy),
                ]
                body.limb(pts_p, p_horn, segs=8, cap_start=p_horn, cap_end=p_horn, smooth_path=False)
                # Inward-pointing serrated stag sawtooth spikes
                for f_z, f_x, r_sp in ((0.14, 0.21, 0.022), (0.23, 0.21, 0.020), (0.32, 0.17, 0.016)):
                    bx = hx + f_x * sx * side
                    bz = base_z_p + f_z * sz
                    body.cone((bx, hy - 0.03 * sy, bz), (bx - 0.082 * sx * side, hy - 0.04 * sy, bz + 0.02 * sz), r_sp * sx, p_horn, segs=8)

    if "koban_coin" in feats:
        p_coin = _pal_get(pal, "coin", "hi", "_gold")
        p_slit = _pal_dark_contrast(pal, "dark", "inner")
        cz_coin = hz + rz_h * 0.72
        cy_coin = hy - ry_h * 0.76
        with _mat_slot(body, "metal"):
            # Prominent beveled gold Koban coin
            body.sphere((hx, cy_coin, cz_coin), 0.060 * sx, 0.024 * sy, 0.080 * sz, p_coin, segs=14, rings=6)
            body.sphere((hx, cy_coin - 0.007 * sy, cz_coin), 0.048 * sx, 0.020 * sy, 0.064 * sz, p_coin, segs=14, rings=6)
        with _mat_slot(body, "matte"):
            body.box((hx, cy_coin - 0.023 * sy, cz_coin), 0.012 * sx, 0.008 * sy, 0.054 * sz, p_slit)
            for kz in (-0.016, 0.016):
                body.box((hx, cy_coin - 0.022 * sy, cz_coin + kz * sz), 0.054 * sx, 0.007 * sy, 0.007 * sz, p_slit)

    if "forehead_gem" in feats:
        p_gem = _pal_get(pal, "gem", "flame", "hi", "_red")
        cz_gem = hz + rz_h * 0.72
        cy_gem = hy - ry_h * 0.76
        if cid.startswith("persian"):
            body.sphere((hx, cy_gem + 0.004 * sy, cz_gem), 0.042 * sx, 0.018 * sy, 0.050 * sz, p_dark, segs=10, rings=5)
        body.tag = "fx_a"
        with _mat_slot(body, "emissive"):
            g_sc = 1.18 if cid.startswith("persian") else 1.0
            body.octa((hx, cy_gem, cz_gem), 0.032 * sx * g_sc, 0.020 * sy * g_sc, 0.040 * sz * g_sc, p_gem)
        body.tag = bone_tag
        _FX_CTX["head_gem"] = ("Head", (hx, cy_gem, cz_gem), (hx, cy_gem - 0.12, cz_gem))

    if "forehead_curl" in feats:
        if feats & {"six_tails", "tail_multi"}:
            # Vulpix: plush, curled 3-tuft chestnut-orange fox bangs sweeping smoothly forward and curling back
            for ox, oz, tilt, rad_c in ((0.0, 0.088, 0.0, 0.038), (0.064, 0.068, 0.038, 0.032), (-0.064, 0.068, -0.038, 0.032)):
                _catmull_tube(
                    body,
                    [
                        (hx + ox * 0.45 * sx, hy - 0.02 * sy, crown_z - 0.01 * sz),
                        (hx + ox * 0.85 * sx, hy - 0.115 * sy, crown_z + oz * 0.50 * sz),
                        (hx + (ox + tilt * 0.4) * sx, hy - 0.095 * sy, crown_z + oz * sz),
                        (hx + (ox + tilt) * sx, hy - 0.015 * sy, crown_z + (oz + 0.020) * sz),
                    ],
                    [(rad_c * sx, rad_c * sy), (rad_c * 0.96 * sx, rad_c * 0.96 * sy), (rad_c * 0.78 * sx, rad_c * 0.78 * sy), (rad_c * 0.45 * sx, rad_c * 0.45 * sy)],
                    segs=8,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_main,
                    cap_end=p_hi,
                )
                body.sphere((hx + (ox + tilt) * sx, hy - 0.012 * sy, crown_z + (oz + 0.016) * sz), rad_c * 0.70 * sx, rad_c * 0.70 * sy, rad_c * 0.70 * sz, p_hi, segs=8, rings=5)
        else:
            # Iconic Jigglypuff/Clefable/Wigglytuff crisp sculpted spiral forehead curl cleanly above brows
            _catmull_tube(
                body,
                [
                    (hx - 0.01 * sx, hy - 0.01 * sy, crown_z - 0.005 * sz),
                    (hx - 0.01 * sx, hy - 0.11 * sy, crown_z + 0.055 * sz),
                    (hx + 0.045 * sx, hy - 0.145 * sy, crown_z + 0.125 * sz),
                    (hx + 0.015 * sx, hy - 0.115 * sy, crown_z + 0.155 * sz),
                    (hx - 0.030 * sx, hy - 0.085 * sy, crown_z + 0.115 * sz),
                    (hx - 0.005 * sx, hy - 0.100 * sy, crown_z + 0.085 * sz),
                ],
                [
                    (0.048 * sx, 0.044 * sy),
                    (0.044 * sx, 0.040 * sy),
                    (0.036 * sx, 0.034 * sy),
                    (0.028 * sx, 0.026 * sy),
                    (0.020 * sx, 0.020 * sy),
                    (0.014 * sx, 0.014 * sy),
                ],
                segs=10,
                samples=3,
                pal_fn=p_main,
                cap_start=p_main,
                cap_end=p_hi,
            )
            body.sphere((hx - 0.005 * sx, hy - 0.100 * sy, crown_z + 0.085 * sz), 0.020 * sx, 0.020 * sy, 0.020 * sz, p_hi, segs=10, rings=6)

    if "haunter_hands" in feats:
        if bprof == "haunter_ghost":
            if face_mode == "flush":
                # Handled seamlessly inside unified Haunter ghost body builder (_haunter_geom)
                pass
            else:
                # Haunter's 3 pairs of huge razor-sharp swept-back triangular head spikes flaring cleanly out from head sides/back
                for side in (1, -1):
                    for idx, (bz_off, tip_x, tip_y, tip_z, top_z_b, bot_z_b) in enumerate((
                        (0.06, 0.45, 0.27, 0.24, 0.11, 0.01),
                        (-0.01, 0.51, 0.30, 0.05, 0.04, -0.06),
                        (-0.08, 0.39, 0.25, -0.12, -0.04, -0.13),
                    )):
                        _plate(
                            body,
                            [
                                (hx + 0.105 * sx * side, hy + 0.03 * sy, hz + top_z_b * sz),
                                (hx + tip_x * sx * side, hy + tip_y * sy, hz + tip_z * sz),
                                (hx + 0.115 * sx * side, hy + 0.08 * sy, hz + bot_z_b * sz),
                            ],
                            (0.0, 0.032 * sy, 0.0),
                            p_main if idx != 1 else p_dark,
                            p_dark if idx != 1 else p_main,
                            bevel=0.16,
                        )
        else:
            # Swept jagged rear ghost spikes fanning backward from Haunter's head
            for side in (1, -1):
                for idx, (ax, az, ay, rad) in enumerate(((0.14, 0.14, 0.22, 0.054), (0.20, 0.04, 0.24, 0.048), (0.16, -0.06, 0.20, 0.042))):
                    body.cone(
                        (hx + (0.08 + idx * 0.02) * sx * side, hy + 0.05 * sy, hz + az * 0.55 * sz),
                        (hx + ax * 1.48 * sx * side, hy + ay * sy, hz + az * 1.28 * sz),
                        rad * sx,
                        p_dark if idx % 2 else p_main,
                        segs=7,
                    )

    if "armor_rhino" in feats:
        # Overlapping angular jagged rocky brow & cheek armor plates framing Joe's face cleanly (Rhyhorn)
        with _mat_slot(body, "matte"):
            _plate(
                body,
                [
                    (hx - 0.135 * sx, hy - 0.045 * sy, crown_z - 0.015 * sz),
                    (hx + 0.135 * sx, hy - 0.045 * sy, crown_z - 0.015 * sz),
                    (hx + 0.110 * sx, hy + 0.045 * sy, crown_z + 0.065 * sz),
                    (hx - 0.110 * sx, hy + 0.045 * sy, crown_z + 0.065 * sz),
                ],
                (0.0, 0.040 * sy, 0.026 * sz),
                p_main,
                p_dark,
                bevel=0.16,
            )
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (hx + 0.145 * sx * side, hy - 0.01 * sy, hz - 0.08 * sz),
                        (hx + 0.225 * sx * side, hy + 0.06 * sy, hz - 0.01 * sz),
                        (hx + 0.210 * sx * side, hy + 0.09 * sy, hz + 0.14 * sz),
                        (hx + 0.130 * sx * side, hy + 0.04 * sy, hz + 0.11 * sz),
                    ],
                    (0.020 * side, 0.022 * sy, 0.0),
                    p_dark,
                    p_main,
                    bevel=0.14,
                )

    if "long_tongue" in feats:
        p_tongue = _pal_get(pal, "tongue", "main", "_pink")
        p_mouth = _pal_dark_contrast(pal, "dark", "inner")
        body.tag = bone_tag
        mouth_z = hz - 0.158 * sz
        with _mat_slot(body, "matte"):
            body.sphere((hx, hy - 0.102 * sy, mouth_z), 0.044 * sx, 0.014 * sy, 0.016 * sz, p_mouth, segs=8, rings=4)
        # Giant curled glossy pink tongue emerging directly from Joe's mouth
        with _mat_slot(body, "gloss"):
            _catmull_tube(
                body,
                [
                    (hx, hy - 0.098 * sy, mouth_z),
                    (hx, hy - 0.185 * sy, mouth_z - 0.028 * sz),
                    (hx, hy - 0.295 * sy, mouth_z - 0.115 * sz),
                    (hx, hy - 0.345 * sy, mouth_z - 0.215 * sz),
                    (hx, hy - 0.305 * sy, mouth_z - 0.270 * sz),
                    (hx, hy - 0.235 * sy, mouth_z - 0.235 * sz),
                ],
                [
                    (0.042 * sx, 0.015 * sz),
                    (0.056 * sx, 0.022 * sz),
                    (0.068 * sx, 0.025 * sz),
                    (0.064 * sx, 0.024 * sz),
                    (0.048 * sx, 0.020 * sz),
                    (0.028 * sx, 0.014 * sz),
                ],
                segs=10,
                samples=4,
                pal_fn=p_tongue,
                cap_start=p_tongue,
                cap_end=p_tongue,
            )

    if "jynx_gown" in feats:
        p_hair = _pal_get(pal, "hair", "hi", "_gold")
        # Gracefully draped sculpted golden blonde hair waves framing face & draping down shoulders/back
        with _mat_slot(body, "matte"):
            # Soft parted crown wave cap above forehead
            body.sphere((hx, hy + 0.03 * sy, crown_z + 0.02 * sz), 0.16 * sx, 0.14 * sy, 0.055 * sz, p_hair, segs=12, rings=5)
            for side in (1, -1):
                # Outer wide wavy draped hair locks framing temples -> billowing over shoulders
                wave_pts = [
                    (hx + 0.04 * sx * side, hy + 0.01 * sy, crown_z + 0.035 * sz),
                    (hx + 0.16 * sx * side, hy + 0.02 * sy, crown_z - 0.015 * sz),
                    (hx + 0.21 * sx * side, hy + 0.04 * sy, hz - 0.05 * sz),
                    (hx + 0.24 * sx * side, hy + 0.07 * sy, hz - 0.20 * sz),
                    (hx + 0.29 * sx * side, hy + 0.10 * sy, hz - 0.34 * sz),
                ]
                _catmull_tube(
                    body,
                    wave_pts,
                    [(0.052 * sx, 0.036 * sy), (0.068 * sx, 0.048 * sy), (0.074 * sx, 0.054 * sy), (0.082 * sx, 0.058 * sy), (0.048 * sx, 0.034 * sy)],
                    segs=10,
                    samples=3,
                    pal_fn=p_hair,
                    cap_end=p_hair,
                )
                # Sculpted flared hair-wave shoulder drape plate
                _plate(
                    body,
                    [
                        (hx + 0.13 * sx * side, hy + 0.04 * sy, hz - 0.02 * sz),
                        (hx + 0.24 * sx * side, hy + 0.05 * sy, hz - 0.12 * sz),
                        (hx + 0.31 * sx * side, hy + 0.11 * sy, hz - 0.35 * sz),
                        (hx + 0.16 * sx * side, hy + 0.12 * sy, hz - 0.33 * sz),
                    ],
                    (0.0, 0.028 * sy, 0.0),
                    p_hair,
                    p_hair,
                    bevel=0.18,
                )
            # Lush wide golden hair curtain down the back of head/shoulders
            _catmull_tube(
                body,
                [
                    (hx, hy + 0.06 * sy, crown_z + 0.02 * sz),
                    (hx, hy + 0.13 * sy, hz),
                    (hx, hy + 0.17 * sy, hz - 0.18 * sz),
                    (hx, hy + 0.20 * sy, hz - 0.34 * sz),
                ],
                [(0.14 * sx, 0.048 * sy), (0.19 * sx, 0.054 * sy), (0.23 * sx, 0.056 * sy), (0.20 * sx, 0.042 * sy)],
                segs=10,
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
                segs=8,
                samples=3,
                pal_fn=p_mime_horn,
                cap_end=p_mime_horn,
            )

    if "duck_bill" in feats:
        # Prominent rounded cream/gold duck bill strictly BELOW Joe's smile/chin (Psyduck / Golduck)
        p_bill = _pal_get(pal, "bill", "hi", "horn", "_gold")
        p_bill_dk = _pal_get(pal, "dark", "main")
        is_golduck = cid.startswith("golduck")
        bz = hz - rz_h * (0.64 if not is_golduck else 0.62)
        y_surf = hy - ry_h * 0.80
        bw = (0.080 if is_golduck else 0.136) * sx
        bl = (0.162 if is_golduck else 0.178) * sy
        with _mat_slot(body, "gloss"):
            if not is_golduck:
                # Psyduck: broad smooth rounded spatulate cream duck bill (12-seg multi-station loft)
                bill_stations = (
                    (0.028, 0.76, 0.024, 0.022),
                    (-bl * 0.25, 0.92, 0.022, 0.020),
                    (-bl * 0.58, 1.06, 0.019, 0.017),
                    (-bl * 0.86, 0.92, 0.014, 0.014),
                    (-bl * 1.04, 0.48, 0.009, 0.009),
                )
                bill_rings = []
                for y_off, w_s, z_hi, z_lo in bill_stations:
                    ring = []
                    for i_b in range(12):
                        th_b = 2.0 * math.pi * i_b / 12.0
                        cb, sb = math.cos(th_b), math.sin(th_b)
                        z_b = bz + (z_hi if sb >= 0 else z_lo) * sb
                        y_cur = y_surf + y_off - (0.016 if (i_b in (0, 6)) else 0.0) * 0.0
                        ring.append(Vector((hx + bw * w_s * cb, y_cur, z_b)))
                    bill_rings.append(ring)
                body.loft(bill_rings, p_bill, closed=True, cap_start=p_bill, cap_end=p_bill)
                for side in (1, -1):
                    body.sphere((hx + bw * 0.30 * side, y_surf - bl * 0.34, bz + 0.019), 0.009, 0.011, 0.006, p_bill_dk, segs=6, rings=4)
            else:
                bill_rings = [
                    [
                        Vector((hx - bw * 0.72, y_surf + 0.024, bz + 0.020)),
                        Vector((hx, y_surf + 0.010, bz + 0.028)),
                        Vector((hx + bw * 0.72, y_surf + 0.024, bz + 0.020)),
                        Vector((hx + bw * 0.68, y_surf + 0.024, bz - 0.018)),
                        Vector((hx, y_surf + 0.012, bz - 0.024)),
                        Vector((hx - bw * 0.68, y_surf + 0.024, bz - 0.018)),
                    ],
                    [
                        Vector((hx - bw * 0.94, y_surf - bl * 0.55, bz + 0.010)),
                        Vector((hx, y_surf - bl * 0.62, bz + 0.020)),
                        Vector((hx + bw * 0.94, y_surf - bl * 0.55, bz + 0.010)),
                        Vector((hx + bw * 0.88, y_surf - bl * 0.55, bz - 0.016)),
                        Vector((hx, y_surf - bl * 0.60, bz - 0.020)),
                        Vector((hx - bw * 0.88, y_surf - bl * 0.55, bz - 0.016)),
                    ],
                    [
                        Vector((hx - 0.026, y_surf - bl, bz + 0.002)),
                        Vector((hx, y_surf - bl * 1.06, bz + 0.007)),
                        Vector((hx + 0.026, y_surf - bl, bz + 0.002)),
                        Vector((hx + 0.020, y_surf - bl, bz - 0.012)),
                        Vector((hx, y_surf - bl * 1.01, bz - 0.014)),
                        Vector((hx - 0.020, y_surf - bl, bz - 0.012)),
                    ],
                ]
                body.loft(bill_rings, p_bill, closed=True, cap_start=p_bill, cap_end=p_bill)
                for side in (1, -1):
                    body.sphere((hx + bw * 0.32 * side, y_surf - bl * 0.42, bz + 0.019), 0.009, 0.011, 0.006, p_bill_dk, segs=6, rings=4)

    if bprof == "biped_kaiju" and (feats & {"nidoqueen_armor", "nidoking_armor"}):
        # Sculpted horned kaiju snout/jaw, sharp brow & cheek armor plates framing Joe's face cleanly (strictly below Joe's chin/smile line)
        p_jaw_k = _pal_light_contrast(pal, "cream", "hi", "_white") if "nidoqueen_armor" in feats else p_main
        jz_k = hz - rz_h * 0.75
        jy_k = hy - ry_h * 0.60
        body.sphere((hx, jy_k, jz_k), rx_h * 0.74, ry_h * 0.50, rz_h * 0.25, p_jaw_k, segs=10, rings=5)
        for side in (1, -1):
            # Sharp angular brow armor ridge
            _plate(
                body,
                [
                    (hx + rx_h * 0.42 * side, hy - ry_h * 0.66, crown_z - 0.02 * ez_s),
                    (hx + rx_h * 1.04 * side, hy - ry_h * 0.16, crown_z + 0.03 * ez_s),
                    (hx + rx_h * 0.88 * side, hy + ry_h * 0.26, crown_z + 0.05 * ez_s),
                    (hx + rx_h * 0.26 * side, hy - ry_h * 0.22, crown_z + 0.03 * ez_s),
                ],
                (0.016 * side, 0.016 * ey_s, 0.024 * ez_s),
                p_main,
                p_dark,
                bevel=0.18,
            )
            # Swept angular cheek armor crest flanking lower jaw
            _plate(
                body,
                [
                    (hx + rx_h * 0.84 * side, hy - ry_h * 0.34, hz - rz_h * 0.36),
                    (hx + rx_h * 1.18 * side, hy - ry_h * 0.02, hz - rz_h * 0.20),
                    (hx + rx_h * 1.02 * side, hy + ry_h * 0.22, hz - rz_h * 0.52),
                    (hx + rx_h * 0.72 * side, hy - ry_h * 0.28, hz - rz_h * 0.62),
                ],
                (0.014 * side, 0.012 * ey_s, 0.010 * ez_s),
                p_main,
                p_dark,
                bevel=0.16,
            )
            if "nidoking_armor" in feats:
                with _mat_slot(body, "gloss"):
                    body.cone((hx + rx_h * 0.54 * side, jy_k - 0.02, jz_k + 0.01), (hx + rx_h * 0.52 * side, jy_k - 0.05, jz_k + 0.052), 0.016 * sx, p_horn, segs=6)

    if "bird_beak" in feats:
        # Hooked raptor/sparrow beak cleanly BELOW Joe's chin/smile line (never occluding Joe's face!)
        p_beak = _pal_get(pal, "horn", "hi", "_gold")
        is_long = bprof == "avian_regal"
        bz = hz - rz_h * (0.72 if is_long else 0.64)
        y_surf = hy - ry_h * 0.78
        bl = (0.205 if is_long else 0.108) * sy
        bw = (0.042 if is_long else 0.044) * sx
        with _mat_slot(body, "gloss"):
            beak_rings = [
                [
                    Vector((hx - bw, y_surf + 0.026, bz)),
                    Vector((hx, y_surf + 0.028, bz + 0.022 * sz)),
                    Vector((hx + bw, y_surf + 0.026, bz)),
                    Vector((hx, y_surf + 0.022, bz - 0.022 * sz)),
                ],
                [
                    Vector((hx - bw * 0.56, y_surf - bl * 0.48, bz - 0.014)),
                    Vector((hx, y_surf - bl * 0.52, bz + 0.008 * sz)),
                    Vector((hx + bw * 0.56, y_surf - bl * 0.48, bz - 0.014)),
                    Vector((hx, y_surf - bl * 0.45, bz - 0.024 * sz)),
                ],
                [
                    Vector((hx - 0.005, y_surf - bl, bz - 0.052)),
                    Vector((hx, y_surf - bl * 1.04, bz - 0.040)),
                    Vector((hx + 0.005, y_surf - bl, bz - 0.052)),
                    Vector((hx, y_surf - bl * 0.96, bz - 0.056)),
                ],
            ]
            body.loft(beak_rings, p_beak, closed=True, cap_start=p_beak, cap_end=p_beak)

    if "pig_snout" in feats:
        # Rounded pink pig-snout button & nostrils cleanly below Joe's smile (Mankey / Primeape)
        p_snout = _pal_get(pal, "inner", "_pink", "hi")
        p_nos = _pal_dark_contrast(pal, "dark")
        if bprof == "biped_ape_sphere" and face_mode == "flush":
            br_ape = 0.21 if cid.startswith("mankey") else 0.26
            ape_c, ape_r, _, _, _ = _puff_flush_geom(br_ape, feats)
            sx_a, sy_a, sz_a = hx, ape_c[1] - ape_r[1] * 1.01, ape_c[2] - ape_r[2] * 0.22
            body.sphere((sx_a, sy_a, sz_a), 0.044 * sx, 0.026 * sy, 0.026 * sz, p_snout, segs=10, rings=6)
            for side in (1, -1):
                body.sphere((sx_a + 0.014 * sx * side, sy_a - 0.022 * sy, sz_a + 0.003), 0.008 * sx, 0.008 * sy, 0.010 * sz, p_nos, segs=6, rings=4)
            if cid.startswith("primeape"):
                vx, vy, vz = hx - 0.056 * sx, ape_c[1] - ape_r[1] * 0.99, ape_c[2] + ape_r[2] * 0.56
                for d_ang in ((-1, 1), (1, -1)):
                    _plate(
                        body,
                        [
                            (vx - 0.018 * sx, vy, vz + d_ang[0] * 0.018 * sz),
                            (vx - 0.009 * sx, vy, vz + d_ang[0] * 0.024 * sz),
                            (vx + 0.018 * sx, vy, vz + d_ang[1] * 0.018 * sz),
                            (vx + 0.009 * sx, vy, vz + d_ang[1] * 0.024 * sz),
                        ],
                        (0.0, 0.012 * sy, 0.0),
                        p_snout,
                        p_snout,
                        bevel=0.10,
                    )
        else:
            sz_p = hz - rz_h * 0.42
            sy_p = hy - ry_h * 0.92
            body.sphere((hx, sy_p, sz_p), 0.048 * sx, 0.030 * sy, 0.032 * sz, p_snout, segs=10, rings=6)
            for side in (1, -1):
                body.sphere((hx + 0.016 * sx * side, sy_p - 0.024 * sy, sz_p + 0.004), 0.008 * sx, 0.009 * sy, 0.011 * sz, p_nos, segs=6, rings=4)
            if cid.startswith("primeape"):
                vz = hz + rz_h * 0.72
                vy = hy - ry_h * 0.72
                _plate(
                    body,
                    [
                        (hx - 0.022 * sx, vy, vz + 0.022 * sz),
                        (hx - 0.012 * sx, vy, vz + 0.028 * sz),
                        (hx + 0.022 * sx, vy, vz - 0.022 * sz),
                        (hx + 0.012 * sx, vy, vz - 0.028 * sz),
                    ],
                    (0.0, 0.010 * sy, 0.0),
                    p_snout,
                    p_snout,
                    bevel=0.10,
                )
                _plate(
                    body,
                    [
                        (hx + 0.022 * sx, vy, vz + 0.022 * sz),
                        (hx + 0.012 * sx, vy, vz + 0.028 * sz),
                        (hx - 0.022 * sx, vy, vz - 0.022 * sz),
                        (hx - 0.012 * sx, vy, vz - 0.028 * sz),
                    ],
                    (0.0, 0.010 * sy, 0.0),
                    p_snout,
                    p_snout,
                    bevel=0.10,
                )

    if "hippo_jaw" in feats:
        # Broad rounded pale cream hippo/salamander lower jaw collar framing chin (Slowpoke / Slowbro) strictly clear of smile
        p_jaw = _pal_light_contrast(pal, "hi", "cream", "_white")
        jz = hz - rz_h * 0.72
        jy = hy - ry_h * 0.42
        body.sphere((hx, jy, jz), rx_h * 0.88, ry_h * 0.62, rz_h * 0.28, p_jaw, segs=12, rings=6)

    if "buck_teeth" in feats:
        # Twin crisp rodent incisors strictly below chin/lower jaw collar (Rattata / Raticate / NidoranF)
        p_tooth = _pal_light_contrast(pal, "horn", "hi", "_white")
        is_rat_tooth = cid.startswith(("rattata", "raticate"))
        tz = hz - rz_h * (0.74 if is_rat_tooth else 0.72)
        ty = hy - ry_h * (0.74 if is_rat_tooth else 0.70)
        tw = (0.024 if cid.startswith("raticate") else 0.020) * sx
        th = (0.042 if cid.startswith("raticate") else 0.034) * sz
        with _mat_slot(body, "gloss"):
            for side in (1, -1):
                body.box((hx + (0.020 if is_rat_tooth else 0.016) * sx * side, ty, tz), tw, 0.016 * sy, th, p_tooth)

    if "rock_brow" in feats:
        # Heavy faceted craggy rock brow & temple ridges framing Joe's face (Graveler)
        with _mat_slot(body, "matte"):
            _plate(
                body,
                [
                    (hx - 0.155 * ex_s, hy - ry_h * 0.62, crown_z - 0.015 * ez_s),
                    (hx, hy - ry_h * 0.78, crown_z - 0.025 * ez_s),
                    (hx + 0.155 * ex_s, hy - ry_h * 0.62, crown_z - 0.015 * ez_s),
                    (hx + 0.125 * ex_s, hy + ry_h * 0.20, crown_z + 0.065 * ez_s),
                    (hx - 0.125 * ex_s, hy + ry_h * 0.20, crown_z + 0.065 * ez_s),
                ],
                (0.0, 0.025 * ey_s, 0.034 * ez_s),
                p_main,
                p_dark,
                bevel=0.14,
            )
            for side in (1, -1):
                body.octa((hx + 0.145 * ex_s * side, hy + 0.04 * ey_s, hz + 0.09 * ez_s), 0.065 * ex_s, 0.070 * ey_s, 0.065 * ez_s, p_dark)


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
    """Sculpted beveled hydrodynamic fin blade with radiating fin-ray ridges."""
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
                ((rx, ry, rz), 0.012, 0.011),
                (((rx + end_x) * 0.5, (ry + end_y) * 0.5, (rz + end_z) * 0.5), 0.009, 0.008),
                ((end_x, end_y, end_z), 0.003, 0.003),
            ],
            pal_ridge,
            segs=8,
            cap_end=pal_ridge,
        )


def _add_wings(body: core.Part, pal: dict[str, str], body_top: float, body_r: float, feats: set[str], wing_scale: float = 1.0, bprof: str = ""):
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "wing", "hi", "light", "cream")
    p_flame = _pal_get(pal, "flame", "accent", "hi")

    if "wings_bird" in feats and "arms_leek" not in feats:
        ws = wing_scale
        is_regal = bprof == "avian_regal"
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sx, sy, sz = body_r * (0.64 if is_regal else 0.72) * side, 0.02, body_top * (0.86 if is_regal else 0.84)
            # True curved feathered raptor wing arc (smooth cambered shoulder -> wrist -> swept wingtip, NO bat-kite M-kink!)
            sh_m = ((body_r + 0.14 * ws) * side, -0.02, sz + (0.12 if is_regal else 0.09) * ws)
            wx = (body_r + (0.34 if is_regal else 0.30) * ws) * side
            wy = 0.03 * ws
            wz = sz + (0.28 if is_regal else 0.16) * ws
            tx = (body_r + (0.64 if is_regal else 0.56) * ws) * side
            ty = (0.18 if is_regal else 0.16) * ws
            tz = sz + (0.38 if is_regal else 0.18) * ws
            body.sphere((sx * 0.88, sy, sz), 0.072, 0.066, 0.064, p_main, segs=8, rings=5)
            _catmull_tube(
                body,
                [(sx, sy, sz), sh_m, (wx, wy, wz), (tx, ty, tz)],
                [(0.048, 0.044), (0.042, 0.038), (0.034, 0.030), (0.015, 0.014)],
                segs=8,
                samples=3,
                pal_fn=p_main if is_regal else p_hi,
                cap_start=p_main,
                cap_end=p_hi,
            )
            # Layered upper covert plumage body hugging the curved wing spar
            _plate(
                body,
                [
                    (sx, sy - 0.01, sz + 0.02),
                    sh_m,
                    (wx, wy, wz + 0.01),
                    (tx - 0.06 * ws * side, ty + 0.02, tz - 0.02 * ws),
                    (wx + 0.02 * ws * side, wy + 0.12 * ws, wz - 0.14 * ws),
                    (sx + 0.04 * side, sy + 0.12, sz - 0.12 * ws),
                ],
                (0.0, 0.026, -0.008),
                p_main if is_regal else p_hi,
                p_dark,
                bevel=0.18,
            )
            # Secondary covert feather tier overlapping mid-wing
            _plate(
                body,
                [
                    (sx + 0.02 * side, sy + 0.02, sz - 0.03),
                    (wx * 0.86, wy + 0.05, wz - 0.06 * ws),
                    (tx - 0.08 * ws * side, ty + 0.06, tz - 0.10 * ws),
                    ((body_r + 0.36 * ws) * side, 0.22 * ws, sz - 0.14 * ws),
                    (body_r * 0.78 * side, 0.16, sz - 0.16 * ws),
                ],
                (0.0, 0.024, -0.010),
                p_hi if is_regal else p_main,
                p_dark,
                bevel=0.16,
            )
            # 6 layered sweeping primary flight feathers with cream/pale tips
            for idx, (root_f, dx, dy, dz, fw) in enumerate((
                (0.88, 0.24, 0.08, 0.09, 0.046),
                (0.82, 0.22, 0.12, 0.01, 0.044),
                (0.74, 0.18, 0.15, -0.07, 0.042),
                (0.64, 0.14, 0.17, -0.14, 0.040),
                (0.52, 0.09, 0.18, -0.20, 0.038),
                (0.40, 0.04, 0.17, -0.24, 0.036),
            )):
                rx_f = sx + (tx - sx) * root_f
                ry_f = sy + (ty - sy) * root_f + 0.03
                rz_f = sz + (tz - sz) * root_f - 0.02 * ws
                tip_x = rx_f + dx * ws * side
                tip_y = ry_f + dy * ws
                tip_z = rz_f + dz * ws
                p_f = p_hi if idx < 3 else p_main
                _plate(
                    body,
                    [
                        (rx_f - 0.02 * side, ry_f - 0.01, rz_f + fw * 0.45),
                        (tip_x, tip_y, tip_z),
                        (tip_x - 0.03 * ws * side, tip_y + 0.03, tip_z - fw * 1.15 * ws),
                        (rx_f - 0.02 * side, ry_f + 0.03, rz_f - fw * 0.65),
                    ],
                    (0.0, 0.018, -0.005),
                    p_f,
                    p_dark,
                    bevel=0.16,
                )
            # 4 rounded secondary trailing feathers bridging cleanly back to torso
            for idx, frac in enumerate((0.20, 0.38, 0.54, 0.70)):
                fx0 = sx + (wx - sx) * frac
                fy0 = sy + (wy - sy) * frac + 0.07
                fz0 = sz + (wz - sz) * frac - 0.06 * ws
                _plate(
                    body,
                    [
                        (fx0 - 0.02 * side, fy0, fz0 + 0.02),
                        (fx0 + 0.11 * ws * side, fy0 + 0.10 * ws, fz0 - 0.08 * ws),
                        (fx0 + 0.03 * ws * side, fy0 + 0.14 * ws, fz0 - 0.19 * ws),
                        (fx0 - 0.03 * side, fy0 + 0.05, fz0 - 0.10 * ws),
                    ],
                    (0.0, 0.018, -0.006),
                    p_hi if idx % 2 == 0 else p_main,
                    p_dark,
                    bevel=0.15,
                )

    if "spiky_wings" in feats:
        # Zapdos: dramatic two-tier jagged yellow-on-black lightning wings seated solidly into shoulders
        ws = wing_scale
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            root_pt = (body_r * 0.62 * side, 0.03, body_top * 0.86)
            body.sphere((root_pt[0] * 0.86, root_pt[1], root_pt[2]), 0.072, 0.064, 0.064, p_main, segs=8, rings=5)
            for _layer_idx, (dy_off, dz_off, scale, l_pal, slot_k) in enumerate((
                (0.0, 0.0, 1.0, p_main, None),
                (0.048, -0.035, 0.94, p_dark, "matte"),
                (-0.024, 0.028, 0.66, p_hi, None),
            )):
                with _mat_slot(body, slot_k):
                    for dx, dz in ((0.44, 0.46), (0.72, 0.28), (0.68, 0.06), (0.50, -0.10), (0.34, -0.22)):
                        dx_s = dx * ws
                        dz_s = dz * (0.55 + 0.45 * ws)
                        _plate(
                            body,
                            [
                                (root_pt[0], root_pt[1] + dy_off, root_pt[2] + dz_off),
                                ((body_r + dx_s * 0.50 * scale) * side, 0.09 + dy_off, body_top + dz_s * 0.76 * scale + 0.08 + dz_off),
                                ((body_r + dx_s * scale) * side, 0.15 + dy_off, body_top + dz_s * scale + dz_off),
                                ((body_r + dx_s * 0.46 * scale) * side, 0.11 + dy_off, body_top + dz_s * 0.54 * scale - 0.05 + dz_off),
                            ],
                            (0.0, 0.020, 0.0),
                            l_pal,
                            p_dark,
                        )

    if "wings_butterfly" in feats:
        # Clean sculpted scalloped wing panels with integrated vein framing (ZERO floating thin matchstick black lines!)
        p_vein = _pal_dark_contrast(pal, "dark", "inner")
        is_bfly = ("wing" in pal and _hex_lum(pal["wing"]) >= 0.88)
        p_mem = "wing" if is_bfly else p_hi
        p_frame = p_vein if is_bfly else _pal_get(pal, "dark", "main")
        ws = 1.60 if bprof == "insect_butterfly" else wing_scale
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            rx0, ry0, rz0 = body_r * 0.42 * side, 0.05, body_top * 0.86

            def _wpt(dx: float, dy_s: float, dz: float) -> tuple[float, float, float]:
                return ((body_r + dx * ws) * side, ry0 + dy_s * ws, body_top + dz * ws)

            if is_bfly:
                # Butterfree: rounder soft-scalloped white butterfly wings with crisp integrated black stained-glass vein cells
                fore_outer = [
                    (rx0, ry0 + 0.004, rz0 + 0.03),
                    _wpt(0.08, 0.06, 0.24),
                    _wpt(0.22, 0.13, 0.39),
                    _wpt(0.38, 0.20, 0.45),
                    _wpt(0.51, 0.25, 0.41),
                    _wpt(0.59, 0.28, 0.29),
                    _wpt(0.58, 0.28, 0.14),
                    _wpt(0.50, 0.24, 0.03),
                    _wpt(0.35, 0.18, -0.02),
                    _wpt(0.16, 0.11, -0.02),
                ]
                _plate(body, fore_outer, (0.0, 0.015, 0.0), p_mem, p_vein, bevel=0.16)
                # Crisp dark outer rim & integrated stained-glass vein dividers flush on forewing surface
                for p_a, p_b, p_c in (
                    ((rx0 + 0.01 * side, ry0 + 0.001, rz0 + 0.03), _wpt(0.22, 0.125, 0.36), _wpt(0.38, 0.195, 0.44)),
                    ((rx0 + 0.01 * side, ry0 + 0.001, rz0 + 0.02), _wpt(0.28, 0.155, 0.24), _wpt(0.57, 0.270, 0.29)),
                    ((rx0 + 0.01 * side, ry0 + 0.001, rz0 + 0.01), _wpt(0.29, 0.160, 0.11), _wpt(0.57, 0.270, 0.14)),
                    ((rx0 + 0.01 * side, ry0 + 0.001, rz0), _wpt(0.26, 0.145, 0.03), _wpt(0.49, 0.235, 0.03)),
                    (_wpt(0.26, 0.148, 0.23), _wpt(0.39, 0.205, 0.33), _wpt(0.49, 0.242, 0.40)),
                ):
                    _plate(
                        body,
                        [
                            (p_a[0], p_a[1] - 0.002, p_a[2] + 0.008),
                            (p_b[0], p_b[1] - 0.004, p_b[2] + 0.010),
                            (p_c[0], p_c[1] - 0.004, p_c[2] + 0.007),
                            (p_c[0], p_c[1] - 0.004, p_c[2] - 0.007),
                            (p_b[0], p_b[1] - 0.004, p_b[2] - 0.010),
                            (p_a[0], p_a[1] - 0.002, p_a[2] - 0.008),
                        ],
                        (0.0, 0.016, 0.0),
                        p_vein,
                        p_vein,
                        bevel=0.10,
                    )
                for idx_r in range(0, len(fore_outer)):
                    p0_r, p1_r = fore_outer[idx_r], fore_outer[(idx_r + 1) % len(fore_outer)]
                    body.limb([((p0_r[0], p0_r[1] + 0.004, p0_r[2]), 0.013, 0.013), ((p1_r[0], p1_r[1] + 0.004, p1_r[2]), 0.013, 0.013)], p_vein, segs=6)

                hind_outer = [
                    (rx0, ry0 + 0.010, rz0 - 0.03),
                    _wpt(0.32, 0.180, -0.02),
                    _wpt(0.45, 0.235, -0.09),
                    _wpt(0.47, 0.245, -0.19),
                    _wpt(0.40, 0.220, -0.29),
                    _wpt(0.28, 0.180, -0.35),
                    _wpt(0.16, 0.140, -0.32),
                    _wpt(0.08, 0.100, -0.22),
                ]
                _plate(body, hind_outer, (0.0, 0.014, 0.0), p_mem, p_vein, bevel=0.16)
                for p_b, p_c in (
                    (_wpt(0.24, 0.150, -0.08), _wpt(0.44, 0.230, -0.10)),
                    (_wpt(0.24, 0.155, -0.18), _wpt(0.40, 0.215, -0.26)),
                    (_wpt(0.16, 0.130, -0.22), _wpt(0.27, 0.175, -0.33)),
                ):
                    _plate(
                        body,
                        [
                            (rx0 + 0.01 * side, ry0 + 0.006, rz0 - 0.035),
                            (p_b[0], p_b[1] - 0.003, p_b[2] + 0.008),
                            (p_c[0], p_c[1] - 0.003, p_c[2] + 0.006),
                            (p_c[0], p_c[1] - 0.003, p_c[2] - 0.006),
                            (p_b[0], p_b[1] - 0.003, p_b[2] - 0.008),
                        ],
                        (0.0, 0.015, 0.0),
                        p_vein,
                        p_vein,
                        bevel=0.10,
                    )
                for idx_r in range(0, len(hind_outer)):
                    p0_r, p1_r = hind_outer[idx_r], hind_outer[(idx_r + 1) % len(hind_outer)]
                    body.limb([((p0_r[0], p0_r[1] + 0.004, p0_r[2]), 0.012, 0.012), ((p1_r[0], p1_r[1] + 0.004, p1_r[2]), 0.012, 0.012)], p_vein, segs=6)
            else:
                # Venomoth: broader soft-scalloped lavender moth wings with soft lavender markings (no harsh straight bars!)
                fore_pts = [
                    (rx0, ry0, rz0 + 0.02),
                    _wpt(0.14, 0.08, 0.28),
                    _wpt(0.32, 0.14, 0.43),
                    _wpt(0.49, 0.19, 0.45),
                    _wpt(0.60, 0.23, 0.36),
                    _wpt(0.61, 0.24, 0.21),
                    _wpt(0.54, 0.21, 0.07),
                    _wpt(0.36, 0.15, -0.02),
                    _wpt(0.12, 0.08, -0.03),
                ]
                _plate(body, fore_pts, (0.0, 0.016, 0.0), p_mem, p_frame, bevel=0.20)
                # Subtle soft-scalloped lavender wing bands & spots on forewing surface
                p_band = _pal_get(pal, "main", "dark")
                for b_idx, (d_x, d_y, d_z, rx_s, rz_s, col_s) in enumerate((
                    (0.34, 0.135, 0.24, 0.068, 0.088, p_band),
                    (0.48, 0.180, 0.31, 0.048, 0.062, p_frame),
                    (0.44, 0.165, 0.15, 0.052, 0.068, p_band),
                )):
                    sp_c = _wpt(d_x, d_y, d_z)
                    body.sphere((sp_c[0], sp_c[1] - 0.008, sp_c[2]), rx_s, 0.010, rz_s, col_s, segs=10, rings=5)
                # Soft 3-scallop rounded lavender hindwing panel
                hind_pts = [
                    (rx0, ry0 + 0.01, rz0 - 0.03),
                    _wpt(0.34, 0.15, 0.00),
                    _wpt(0.48, 0.20, -0.08),
                    _wpt(0.46, 0.19, -0.17),
                    _wpt(0.38, 0.17, -0.22),
                    _wpt(0.41, 0.18, -0.29),
                    _wpt(0.28, 0.15, -0.35),
                    _wpt(0.20, 0.13, -0.39),
                    _wpt(0.10, 0.09, -0.26),
                ]
                _plate(body, hind_pts, (0.0, 0.015, 0.0), p_mem, p_frame, bevel=0.20)
                for d_x, d_y, d_z, rx_s, rz_s, col_s in (
                    (0.30, 0.145, -0.14, 0.054, 0.066, p_band),
                    (0.24, 0.125, -0.25, 0.042, 0.052, p_frame),
                ):
                    sp_c = _wpt(d_x, d_y, d_z)
                    body.sphere((sp_c[0], sp_c[1] - 0.007, sp_c[2]), rx_s, 0.009, rz_s, col_s, segs=9, rings=5)

    if "wasp_body" in feats:
        # Swept-back twin translucent white veined wasp wing pairs on upper thorax (Beedrill)
        p_vein = _pal_dark_contrast(pal, "dark")
        p_wing_w = _pal_get(pal, "wing", "_white", "hi")
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            rx0, ry0, rz0 = body_r * 0.50 * side, 0.08, body_top * 0.90
            with _mat_slot(body, "gloss"):
                _plate(
                    body,
                    [
                        (rx0, ry0, rz0),
                        ((body_r + 0.28) * side, ry0 + 0.24, body_top + 0.34),
                        ((body_r + 0.46) * side, ry0 + 0.30, body_top + 0.24),
                        ((body_r + 0.38) * side, ry0 + 0.28, body_top + 0.08),
                        ((body_r + 0.18) * side, ry0 + 0.18, body_top + 0.03),
                    ],
                    (0.0, 0.012, 0.0),
                    p_wing_w,
                    p_vein,
                    bevel=0.10,
                )
                _plate(
                    body,
                    [
                        (rx0, ry0 + 0.02, rz0 - 0.04),
                        ((body_r + 0.30) * side, ry0 + 0.24, body_top + 0.04),
                        ((body_r + 0.32) * side, ry0 + 0.26, body_top - 0.08),
                        ((body_r + 0.16) * side, ry0 + 0.18, body_top - 0.13),
                    ],
                    (0.0, 0.010, 0.0),
                    p_wing_w,
                    p_vein,
                    bevel=0.10,
                )
            for vx, vy, vz in (
                ((body_r + 0.42) * side, ry0 + 0.28, body_top + 0.23),
                ((body_r + 0.34) * side, ry0 + 0.26, body_top + 0.10),
                ((body_r + 0.28) * side, ry0 + 0.24, body_top - 0.05),
            ):
                body.limb([((rx0, ry0, rz0), 0.009, 0.009), ((vx, vy, vz), 0.004, 0.004)], p_vein, segs=6)

    if "wings_bat" in feats:
        is_puff_wing = bprof == "biped_puff"
        if is_puff_wing:
            # Clefable: fuller, wider, 3-lobed scalloped fairy wings clearly visible in front & 3/4 views
            p_wing_f = _pal_get(pal, "wing", "dark", "hi")
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                s_w = (body_r * 0.56 * side, body_r * 0.64, body_top * 0.88)
                _plate(
                    body,
                    [
                        s_w,
                        ((body_r + 0.22) * side, body_r * 0.72, body_top + 0.24),
                        ((body_r + 0.35) * side, body_r * 0.78, body_top + 0.14),
                        ((body_r + 0.22) * side, body_r * 0.78, body_top + 0.06),
                        ((body_r + 0.34) * side, body_r * 0.80, body_top - 0.02),
                        ((body_r + 0.20) * side, body_r * 0.78, body_top - 0.09),
                        ((body_r + 0.28) * side, body_r * 0.76, body_top - 0.17),
                        (body_r * 0.56 * side, body_r * 0.74, body_top - 0.17),
                    ],
                    (0.0, 0.030, 0.0),
                    p_wing_f,
                    p_dark,
                    bevel=0.18,
                )
        else:
            is_golbat = "bat_maw" in feats
            ws_b = 1.32 if is_golbat else 1.04
            p_wing_mem = _pal_get(pal, "wing", "inner", "dark")
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                s_v = (body_r * 0.68 * side, 0.04, body_top * (0.94 if is_golbat else 0.84))
                e_v = ((body_r + 0.22 * ws_b) * side, -0.02, body_top + (0.34 if is_golbat else 0.26))
                t_v = ((body_r + 0.58 * ws_b) * side, 0.18 * ws_b, body_top + (0.28 if is_golbat else 0.16))
                _catmull_tube(
                    body,
                    [s_v, ((s_v[0] + e_v[0]) * 0.5, -0.01, (s_v[2] + e_v[2]) * 0.5 - 0.04), e_v, t_v],
                    [(0.030, 0.028), (0.024, 0.022), (0.022, 0.020), (0.010, 0.010)],
                    segs=8,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_main,
                    cap_end=p_main,
                )
                with _mat_slot(body, "gloss"):
                    body.cone(e_v, ((body_r + 0.24 * ws_b) * side, -0.07, body_top + (0.40 if is_golbat else 0.31)), 0.014, _pal_get(pal, "horn", "hi", "_white"), segs=8)
                m1 = ((body_r + 0.44 * ws_b) * side, 0.20 * ws_b, body_top - 0.12 * ws_b)
                m2 = ((body_r + 0.27 * ws_b) * side, 0.17 * ws_b, body_top - 0.05 * ws_b)
                m3 = ((body_r + 0.10 * ws_b) * side, 0.14 * ws_b, body_top - 0.15 * ws_b)
                _plate(body, [s_v, e_v, m2, m3], (0.0, 0.020, 0.0), p_wing_mem, p_main, bevel=0.14)
                _plate(body, [e_v, t_v, m1, m2], (0.0, 0.018, 0.0), p_wing_mem, p_main, bevel=0.14)
                for rx, ry, rz in (m1, m2):
                    body.limb([(e_v, 0.010, 0.010), ((rx, ry, rz), 0.005, 0.005)], p_main, segs=7)

    if "wings_bug" in feats:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            root_pt = (body_r * 0.60 * side, 0.08, body_top * 0.88)
            with _mat_slot(body, "gloss"):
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
            body.limb([(root_pt, 0.016, 0.016), (((body_r + 0.46) * side, 0.20, body_top + 0.38), 0.010, 0.010)], p_dark, segs=8)
            body.limb([(root_pt, 0.011, 0.011), (((body_r + 0.48) * side, 0.23, body_top + 0.15), 0.006, 0.006)], p_dark, segs=8)
            with _mat_slot(body, "gloss"):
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
            body.limb([((body_r * 0.58 * side, 0.10, body_top * 0.80), 0.010, 0.010), (((body_r + 0.28) * side, 0.23, body_top - 0.18), 0.005, 0.005)], p_dark, segs=8)

    if "wings_dragon" in feats:
        ws = 1.65 if bprof == "avian_pterosaur" else wing_scale
        is_ptero = bprof == "avian_pterosaur"
        p_mem = p_hi if (is_ptero and "wing" in pal) else p_dark
        p_mem_back = p_dark if (is_ptero and "wing" in pal) else p_hi
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            s_v = (body_r * 0.68 * side, 0.02 if is_ptero else 0.05, body_top * 0.90)
            e_v = ((body_r + 0.27 * ws) * side, -0.04 if is_ptero else 0.01, body_top * (1.18 + 0.06 * (ws - 1.0)))
            t_v = ((body_r + 0.66 * ws) * side, 0.14 * ws, body_top * (1.32 + 0.10 * (ws - 1.0)))
            body.sphere(s_v, 0.052, 0.048, 0.048, p_main, segs=8, rings=5)
            body.limb([(s_v, 0.038, 0.036), (e_v, 0.030, 0.030), (t_v, 0.016, 0.016)], p_main, segs=8, cap_end=p_dark, smooth_path=False)
            with _mat_slot(body, "gloss"):
                claw_tip = ((body_r + 0.31 * ws) * side, -0.14 if is_ptero else -0.07, body_top * (1.28 + 0.06 * (ws - 1.0)))
                body.cone(e_v, claw_tip, 0.020 * (1.0 + 0.25 * (ws - 1.0)), _pal_get(pal, "horn", "hi", "_white"), segs=8)
            # Multi-panel angular scalloped leathery pterosaur/dragon wing membrane
            m1 = ((body_r + 0.52 * ws) * side, 0.18 * ws, body_top * 0.56)
            m2 = ((body_r + 0.32 * ws) * side, 0.15 * ws, body_top * 0.68)
            m3 = ((body_r + 0.12 * ws) * side, 0.14, body_top * 0.58)
            _plate(body, [s_v, e_v, m2, m3], (0.0, 0.024, 0.0), p_mem, p_mem_back, bevel=0.14)
            _plate(body, [e_v, t_v, m1, m2], (0.0, 0.022, 0.0), p_mem, p_mem_back, bevel=0.14)
            for rx, ry, rz in (m1, m2, m3):
                body.limb([(e_v, 0.014, 0.014), ((rx, ry, rz), 0.006, 0.006)], p_main, segs=8)

    if "wings_flame" in feats:
        # Moltres: curved golden wing spars trailing a broad continuous sheet of billowing crimson-orange & gold flame plumes
        ws = wing_scale
        p_fl_out, p_fl_in = _flame_pair(pal)
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            s_v = (body_r * 0.64 * side, 0.03, body_top * 0.88)
            m_v = ((body_r + 0.18 * ws) * side, 0.05, body_top * 1.12)
            e_v = ((body_r + 0.36 * ws) * side, 0.08, body_top * 1.32)
            t_v = ((body_r + 0.64 * ws) * side, 0.16 * ws, body_top * 1.44)
            body.sphere((s_v[0] * 0.86, s_v[1], s_v[2]), 0.076, 0.068, 0.068, p_main, segs=8, rings=5)
            _catmull_tube(
                body,
                [s_v, m_v, e_v, t_v],
                [(0.050, 0.044), (0.040, 0.034), (0.028, 0.024), (0.012, 0.012)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_start=p_main,
                cap_end=p_fl_out,
            )
            with _mat_slot(body, "emissive"):
                plumes = (
                    (0.14, 0.04, 0.24, 0.36, 0.095, p_fl_out),
                    (0.28, 0.09, 0.28, 0.44, 0.104, p_fl_in),
                    (0.42, 0.14, 0.31, 0.46, 0.106, p_fl_out),
                    (0.56, 0.19, 0.33, 0.40, 0.098, p_fl_in),
                    (0.70, 0.23, 0.32, 0.30, 0.086, p_fl_out),
                    (0.83, 0.25, 0.28, 0.20, 0.072, p_fl_in),
                    (0.95, 0.24, 0.22, 0.11, 0.054, p_fl_out),
                )
                for idx_f, (frac, dx_out, dy_b, dz_up, r_base, pal_f) in enumerate(plumes):
                    pts = [s_v, m_v, e_v, t_v]
                    seg_f = frac * 3.0
                    k_seg = min(2, int(seg_f))
                    u = seg_f - k_seg
                    p_a = pts[k_seg]
                    p_b = pts[k_seg + 1]
                    rx = p_a[0] * (1.0 - u) + p_b[0] * u
                    ry = p_a[1] * (1.0 - u) + p_b[1] * u
                    rz = p_a[2] * (1.0 - u) + p_b[2] * u
                    w_wave = 0.032 * (1 if idx_f % 2 == 0 else -1)
                    _catmull_tube(
                        body,
                        [
                            (rx, ry + 0.02, rz),
                            (rx + dx_out * 0.38 * ws * side, ry + dy_b * 0.40, rz + dz_up * 0.38 * ws + w_wave),
                            (rx + dx_out * 0.78 * ws * side, ry + dy_b * 0.78, rz + dz_up * 0.78 * ws - w_wave),
                            (rx + dx_out * ws * side, ry + dy_b, rz + dz_up * ws),
                        ],
                        [(r_base, r_base * 0.62), (r_base * 0.96, r_base * 0.54), (r_base * 0.64, r_base * 0.36), (0.010, 0.008)],
                        segs=7,
                        samples=3,
                        pal_fn=pal_f,
                        cap_start=p_fl_out,
                        cap_end=p_fl_in,
                    )


def _add_tail_features(body: core.Part, pal: dict[str, str], base_z: float, body_d: float, feats: set[str], bprof: str = "", cid: str = ""):
    if "no_tail" in feats:
        return
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly")
    p_flame = _pal_get(pal, "flame", "accent", "hi")
    body.tag = "tail"

    if "wasp_body" in feats:
        # Plump curved yellow/black striped wasp abdomen + sharp long glossy black stinger (Beedrill)
        p_stripe = _pal_dark_contrast(pal, "dark")
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.56, base_z + 0.05),
                (0.0, body_d + 0.14, base_z + 0.01),
                (0.0, body_d + 0.28, base_z - 0.05),
                (0.0, body_d + 0.40, base_z - 0.13),
                (0.0, body_d + 0.47, base_z - 0.19),
            ],
            [(0.058, 0.058), (0.145, 0.138), (0.160, 0.152), (0.108, 0.102), (0.042, 0.042)],
            segs=14,
            samples=3,
            pal_fn=lambda k, _i: p_stripe if (k % 3 == 1 or k >= 10) else p_main,
            cap_start=p_main,
            cap_end=p_stripe,
        )
        with _mat_slot(body, "gloss"):
            body.cone((0.0, body_d + 0.45, base_z - 0.17), (0.0, body_d + 0.68, base_z - 0.30), 0.048, p_stripe, segs=8)

    elif "shellder_tail" in feats:
        # Thick pink tail curving out-left + HUGE jagged spiral armored grey Shellder clamped firmly onto tail!
        p_shell = _pal_get(pal, "shell", "dark")
        p_rim = _pal_get(pal, "hi", "horn", "_white")
        p_eye = _pal_dark_contrast(pal, "dark")
        sh_c, sh_r, yaw_rad = _slowbro_shellder_geom(body_d, base_z - 0.04)
        fwd = Vector((math.sin(yaw_rad), -math.cos(yaw_rad), 0.0))
        back = Vector((-0.24 * math.sin(yaw_rad), 0.90, 0.36)).normalized()
        side_u = Vector((math.cos(yaw_rad), math.sin(yaw_rad), 0.0))
        up_v = Vector((0.0, 0.0, 1.0))

        # Thick muscular pink dino tail curving from rump directly INTO Shellder's wide biting jaws
        bite_pt = (sh_c[0] - side_u.x * 0.11 - fwd.x * 0.04, sh_c[1] - side_u.y * 0.11 - fwd.y * 0.04, sh_c[2] - 0.01)
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.62, base_z),
                (sh_c[0] * 0.42, body_d + 0.05, base_z + 0.01),
                bite_pt,
            ],
            [(0.092, 0.088), (0.076, 0.074), (0.064, 0.062)],
            segs=10,
            samples=3,
            pal_fn=p_main,
            cap_start=p_main,
            cap_end=p_main,
        )
        # Dark inner Shellder mantle/mouth gripping the pink tail (hosts Shellder's mini Joe face on +fwd)
        with _mat_slot(body, "matte"):
            body.sphere(sh_c, sh_r * 0.84, sh_r * 0.84, sh_r * 0.84, p_eye, segs=14, rings=8)
        # Massive multi-ringed spiral armored grey Shellder cone wrapping around the back & flaring wide at the jaw rim
        sh_v = Vector(sh_c)
        with _mat_slot(body, "gloss"):
            _catmull_tube(
                body,
                [
                    tuple(sh_v + back * 0.01),
                    tuple(sh_v + back * 0.14 + up_v * 0.02),
                    tuple(sh_v + back * 0.30 + up_v * 0.07),
                    tuple(sh_v + back * 0.46 + up_v * 0.14),
                    tuple(sh_v + back * 0.58 + up_v * 0.22),
                ],
                [(sh_r * 1.15, sh_r * 1.12), (sh_r * 1.24, sh_r * 1.20), (sh_r * 0.96, sh_r * 0.92), (sh_r * 0.56, sh_r * 0.54), (0.036, 0.036)],
                segs=14,
                samples=3,
                pal_fn=lambda k, _i: p_rim if k in (0, 4, 8) else p_shell,
                cap_start=p_rim,
                cap_end=p_shell,
                init_front=-back,
            )
            # Jagged Shellder spiral armor ridges & prominent curved ivory/grey horn spikes
            shell_mid = sh_v + back * 0.16 + up_v * 0.02
            for ang_d in (-135, -75, -15, 45, 110, 165):
                a = math.radians(ang_d)
                r_dir = (side_u * math.sin(a) + up_v * math.cos(a) + back * 0.22).normalized()
                b_pt = shell_mid + r_dir * (sh_r * 0.98)
                t_pt = shell_mid + r_dir * (sh_r * 1.72)
                body.cone(b_pt, t_pt, 0.042, p_shell if ang_d % 2 else p_rim, segs=8)
            # Upper/lower sharp white biting teeth on Shellder jaw rim clamping tail
            for tz_s in (1, -1):
                body.cone(
                    tuple(sh_v + fwd * (sh_r * 0.68) + up_v * (sh_r * 0.42 * tz_s) - side_u * (sh_r * 0.22)),
                    tuple(sh_v + fwd * (sh_r * 0.62) + up_v * (sh_r * 0.14 * tz_s) - side_u * (sh_r * 0.22)),
                    0.022,
                    p_rim,
                    segs=6,
                )

    elif "nine_tails" in feats:
        # 9 dramatically taller, wider, sweeping voluminous cream-gold flame-tipped tails (Ninetales)
        for i in range(9):
            tier = i % 2
            ang = -1.42 + 2.84 * i / 8.0
            sx_a, sy_a = math.sin(ang), math.cos(ang)
            reach = 0.64 if tier == 0 else 0.52
            lift = 0.62 if tier == 1 else 0.36
            y0 = body_d * 0.70
            ctrl = [
                (0.0, y0, base_z + 0.04),
                (sx_a * reach * 0.28, y0 + sy_a * reach * 0.32, base_z + lift * 0.14),
                (sx_a * reach * 0.68, y0 + sy_a * reach * 0.68, base_z + lift * 0.54),
                (sx_a * reach * 0.96, y0 + sy_a * reach * 0.92, base_z + lift * 0.92),
                (sx_a * reach * 1.02, y0 + sy_a * reach * 0.84, base_z + lift + 0.14),
                (sx_a * reach * 0.88, y0 + sy_a * reach * 0.68, base_z + lift + 0.20),
            ]
            rads = [
                (0.054, 0.052),
                (0.078, 0.074),
                (0.088, 0.082),
                (0.068, 0.064),
                (0.036, 0.034),
                (0.010, 0.010),
            ]
            base_pal = p_main if tier == 0 else p_hi
            _catmull_tube(
                body,
                ctrl,
                rads,
                segs=9,
                samples=3,
                pal_fn=lambda k, _i, bp=base_pal: p_flame if k >= 11 else bp,
                cap_end=p_flame,
            )
            tip_b = ctrl[-2]
            tip_m = (ctrl[-1][0] * 1.02, ctrl[-1][1] - 0.02, ctrl[-1][2] + 0.03)
            tip_e = (ctrl[-1][0] * 0.88, ctrl[-1][1] - 0.07, ctrl[-1][2] + 0.09)
            with _mat_slot(body, "emissive"):
                body.fur_plume(tip_b, tip_m, tip_e, 0.072, 0.058, p_flame, p_hi, segs=8)

    elif "six_tails" in feats:
        # 6 fuller, wide-fanned curled chestnut-orange fox tails with plush spiral curled tips (Vulpix)
        for i in range(6):
            ang = -1.24 + 2.48 * i / 5.0
            sx_a, sy_a = math.sin(ang), math.cos(ang)
            reach = 0.34 if i in (1, 2, 3, 4) else 0.36
            lift = 0.28 + (0.09 if i in (2, 3) else (0.04 if i in (1, 4) else 0.0))
            y0 = body_d * 0.68
            ctrl = [
                (0.0, y0, base_z + 0.03),
                (sx_a * reach * 0.30, y0 + sy_a * reach * 0.32, base_z + lift * 0.14),
                (sx_a * reach * 0.78, y0 + sy_a * reach * 0.76, base_z + lift * 0.62),
                (sx_a * reach * 1.02, y0 + sy_a * reach * 0.90, base_z + lift * 1.00),
                (sx_a * reach * 0.78, y0 + sy_a * reach * 0.64, base_z + lift + 0.08),
                (sx_a * reach * 0.62, y0 + sy_a * reach * 0.50, base_z + lift + 0.02),
            ]
            rads = [
                (0.044, 0.044),
                (0.060, 0.058),
                (0.068, 0.064),
                (0.056, 0.052),
                (0.034, 0.032),
                (0.014, 0.014),
            ]
            base_pal = p_main if i % 2 == 0 else p_flame
            _catmull_tube(
                body,
                ctrl,
                rads,
                segs=8,
                samples=3,
                pal_fn=lambda k, _i, bp=base_pal: p_hi if k >= 10 else bp,
                cap_end=p_hi,
            )
            body.sphere(ctrl[-2], 0.048, 0.046, 0.046, p_hi, segs=8, rings=5)

    elif "three_whip_tails" in feats:
        # 3 slender bull whip tails with bushy matte dark tufts (Tauros)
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
                segs=7,
                samples=3,
                pal_fn=p_main,
            )
            with _mat_slot(body, "matte"):
                body.sphere(tip, 0.044, 0.056, 0.044, p_dark, segs=8, rings=6)

    elif "fluffy_tail" in feats:
        # Big plush puffy/curled cream-tipped tail (volumetric billowing cloud plume when mane_full)
        with _mat_slot(body, "matte"):
            if "mane_full" in feats:
                p_mane = _pal_light_contrast(pal, "cream", "hi", "_white")
                is_arc = cid.startswith("arcanine")
                sc_t = 1.24 if is_arc else 1.04
                _catmull_tube(
                    body,
                    [
                        (0.0, body_d * 0.70, base_z + 0.02),
                        (0.0, body_d + 0.16 * sc_t, base_z + 0.12 * sc_t),
                        (0.0, body_d + 0.28 * sc_t, base_z + 0.28 * sc_t),
                        (0.0, body_d + 0.14 * sc_t, base_z + 0.44 * sc_t),
                    ],
                    [(0.078 * sc_t, 0.078 * sc_t), (0.115 * sc_t, 0.112 * sc_t), (0.132 * sc_t, 0.128 * sc_t), (0.095 * sc_t, 0.092 * sc_t)],
                    segs=9,
                    samples=3,
                    pal_fn=lambda k, _i: p_mane if k >= 3 else p_main,
                    cap_start=p_main,
                    cap_end=p_mane,
                )
                for ox, oy_o, oz_o, rx_o, ry_o, rz_o in (
                    (0.0, body_d + 0.26 * sc_t, base_z + 0.30 * sc_t, 0.142 * sc_t, 0.136 * sc_t, 0.132 * sc_t),
                    (0.08 * sc_t, body_d + 0.21 * sc_t, base_z + 0.38 * sc_t, 0.116 * sc_t, 0.112 * sc_t, 0.108 * sc_t),
                    (-0.08 * sc_t, body_d + 0.21 * sc_t, base_z + 0.38 * sc_t, 0.116 * sc_t, 0.112 * sc_t, 0.108 * sc_t),
                    (0.0, body_d + 0.14 * sc_t, base_z + 0.44 * sc_t, 0.128 * sc_t, 0.122 * sc_t, 0.116 * sc_t),
                ):
                    body.sphere((ox, oy_o, oz_o), rx_o, ry_o, rz_o, p_mane, segs=8, rings=5)
                for ox_p, dz_p in ((0.0, 0.0), (0.06 * sc_t, -0.04), (-0.06 * sc_t, -0.04)):
                    body.fur_plume(
                        (ox_p * 0.4, body_d + 0.15 * sc_t, base_z + (0.42 + dz_p) * sc_t),
                        (ox_p * 0.8, body_d + 0.06 * sc_t, base_z + (0.54 + dz_p) * sc_t),
                        (ox_p, body_d - 0.04 * sc_t, base_z + (0.58 + dz_p) * sc_t),
                        0.16 * sc_t,
                        0.13 * sc_t,
                        p_mane,
                        p_mane,
                        segs=8,
                    )
            elif cid.startswith("wartortle"):
                # Wartortle: bold curled wave-scroll pale-blue/white fluffy tail billowing high above shell!
                p_wave = _pal_light_contrast(pal, "tail", "hi", "cream", "_white")
                p_tint = _pal_get(pal, "wing", "hi", "main")
                _catmull_tube(
                    body,
                    [
                        (0.0, body_d * 0.72, base_z + 0.02),
                        (0.0, body_d + 0.18, base_z + 0.09),
                        (0.0, body_d + 0.31, base_z + 0.25),
                        (0.0, body_d + 0.22, base_z + 0.41),
                        (0.0, body_d + 0.07, base_z + 0.44),
                        (0.0, body_d + 0.05, base_z + 0.35),
                    ],
                    [(0.072, 0.072), (0.112, 0.112), (0.142, 0.138), (0.128, 0.126), (0.092, 0.090), (0.056, 0.056)],
                    segs=10,
                    samples=3,
                    pal_fn=lambda k, _i: p_wave if k >= 3 else p_tint,
                    cap_start=p_main,
                    cap_end=p_wave,
                )
                for ox_w, oy_w, oz_w, rx_w, ry_w, rz_w in (
                    (0.0, body_d + 0.24, base_z + 0.36, 0.126, 0.122, 0.118),
                    (0.068, body_d + 0.16, base_z + 0.41, 0.098, 0.096, 0.092),
                    (-0.068, body_d + 0.16, base_z + 0.41, 0.098, 0.096, 0.092),
                    (0.0, body_d + 0.06, base_z + 0.36, 0.088, 0.088, 0.084),
                ):
                    body.sphere((ox_w, oy_w, oz_w), rx_w, ry_w, rz_w, p_wave, segs=9, rings=6)
                body.fur_plume(
                    (0.0, body_d + 0.16, base_z + 0.40),
                    (0.0, body_d + 0.08, base_z + 0.48),
                    (0.0, body_d + 0.02, base_z + 0.40),
                    0.135,
                    0.105,
                    p_wave,
                    p_tint,
                    segs=8,
                )
            else:
                _catmull_tube(
                    body,
                    [
                        (0.0, body_d * 0.74, base_z + 0.02),
                        (0.0, body_d + 0.14, base_z + 0.10),
                        (0.0, body_d + 0.25, base_z + 0.26),
                        (0.0, body_d + 0.14, base_z + 0.37),
                    ],
                    [(0.066, 0.066), (0.098, 0.098), (0.114, 0.114), (0.074, 0.074)],
                    segs=8,
                    samples=3,
                    pal_fn=lambda k, _i: p_hi if k >= 5 else p_main,
                    cap_start=p_main,
                    cap_end=p_hi,
                )
                body.fur_plume(
                    (0.0, body_d + 0.14, base_z + 0.35),
                    (0.0, body_d + 0.10, base_z + 0.43),
                    (0.0, body_d + 0.04, base_z + 0.47),
                    0.14,
                    0.11,
                    p_hi,
                    p_hi,
                    segs=7,
                )

    elif "ribbon_tail" in feats:
        # Long graceful flowing sky-blue ribbon streamer tail sweeping down & forward-low (Articuno)
        _catmull_tube(
            body,
            [
                (0.0, body_d * 0.70, base_z + 0.02),
                (0.10, body_d + 0.34, base_z + 0.04),
                (0.18, body_d + 0.70, base_z - 0.04),
                (0.06, body_d + 0.94, base_z - 0.14),
                (-0.16, body_d + 0.78, base_z - 0.18),
                (-0.34, body_d + 0.44, base_z - 0.20),
            ],
            [(0.066, 0.022), (0.080, 0.018), (0.076, 0.016), (0.062, 0.014), (0.040, 0.012), (0.010, 0.006)],
            segs=8,
            samples=4,
            pal_fn=lambda k, _i: p_hi if k % 5 == 3 else p_main,
            cap_start=p_main,
            cap_end=p_hi,
        )

    elif "bat_streamers" in feats:
        # Twin crisp sweeping trailing blue tail-streamers (Zubat)
        for side in (1, -1):
            _catmull_tube(
                body,
                [
                    (0.025 * side, body_d * 0.55, base_z + 0.02),
                    (0.085 * side, body_d + 0.14, base_z - 0.10),
                    (0.145 * side, body_d + 0.24, base_z - 0.24),
                    (0.170 * side, body_d + 0.30, base_z - 0.30),
                ],
                [(0.028, 0.026), (0.022, 0.020), (0.014, 0.013), (0.004, 0.004)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_end=p_dark,
            )

    elif "tail_long" in feats:
        if bprof == "biped_kaiju":
            # Heavy thick muscular tapering kaiju tail (Nidoking, Nidoqueen, Kangaskhan, Electabuzz)
            is_nido_k = cid.startswith(("nidoqueen", "nidoking"))
            tip_pt = (0.0, body_d + (0.70 if is_nido_k else 0.65), base_z + (0.28 if is_nido_k else 0.25))
            r_tb = 0.184 if is_nido_k else 0.158
            pts_t, tans_t, _fu_t, _fv_t = _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.60, base_z - 0.01),
                    (0.02, body_d + 0.24, base_z - 0.02),
                    (-0.02, body_d + 0.50, base_z + 0.10),
                    tip_pt,
                ],
                [(r_tb, r_tb * 0.94), (r_tb * 0.72, r_tb * 0.68), (0.072 if is_nido_k else 0.064, 0.068 if is_nido_k else 0.060), (0.022 if is_nido_k else 0.018, 0.022 if is_nido_k else 0.018)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: p_hi if k >= 7 else p_main,
                cap_start=p_dark,
                cap_end=p_hi,
            )
            if feats & {"dorsal_spines", "dorsal_spikes"}:
                for idx_s in (2, 4, 6, 8):
                    if idx_s < len(pts_t):
                        p = pts_t[idx_s]
                        t_v = tans_t[idx_s]
                        r_off = (0.115 if is_nido_k else 0.095) - idx_s * 0.008
                        h_sp = (0.125 if is_nido_k else 0.105) - idx_s * 0.009
                        _plate(
                            body,
                            [
                                (p.x - 0.014, p.y - t_v.y * 0.045, p.z + r_off * 0.70),
                                (p.x - 0.014, p.y + t_v.y * 0.045, p.z + r_off * 0.70),
                                (p.x - 0.014, p.y + 0.07, p.z + r_off + h_sp),
                            ],
                            (0.028, 0.0, 0.0),
                            p_dark,
                            p_main,
                            bevel=0.14,
                        )
        elif bprof == "biped_puff":
            # Chunky tapering lizard tail (Lickitung)
            tip_pt = (0.0, body_d + 0.44, base_z + 0.16)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.72, base_z),
                    (0.02, body_d + 0.18, base_z + 0.02),
                    (-0.02, body_d + 0.34, base_z + 0.08),
                    tip_pt,
                ],
                [(0.096, 0.092), (0.070, 0.068), (0.042, 0.040), (0.018, 0.018)],
                segs=9,
                samples=3,
                pal_fn=p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
        elif cid.startswith("kadabra"):
            # Kadabra: iconic thick fox-like yellow tail with crisp brown stripe band
            tip_pt = (0.0, body_d + 0.56, base_z + 0.18)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.66, base_z - 0.01),
                    (0.03, body_d + 0.22, base_z + 0.01),
                    (-0.02, body_d + 0.44, base_z + 0.09),
                    tip_pt,
                ],
                [(0.134, 0.128), (0.118, 0.112), (0.078, 0.074), (0.024, 0.024)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: p_dark if k in (3, 4) else p_main,
                cap_start=p_main,
                cap_end=p_main,
            )
        else:
            is_slowpoke = "hippo_jaw" in feats and bprof == "quad_heavy"
            is_raticate = cid.startswith("raticate")
            tip_pt = (0.0, body_d + (0.58 if is_raticate else (0.50 if is_slowpoke else 0.44)), base_z + (0.36 if is_raticate else (0.24 if is_slowpoke else 0.32)))
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.74, base_z),
                    (0.04 if is_raticate else 0.03, body_d + (0.24 if is_raticate else 0.18), base_z + (0.08 if is_raticate else 0.04)),
                    (-0.04 if is_raticate else (-0.02 if is_slowpoke else -0.03), body_d + (0.44 if is_raticate else 0.34), base_z + (0.24 if is_raticate else (0.12 if is_slowpoke else 0.18))),
                    tip_pt,
                ],
                [(0.088 if is_slowpoke else (0.058 if is_raticate else 0.078), 0.084 if is_slowpoke else (0.056 if is_raticate else 0.076)), (0.070 if is_slowpoke else (0.042 if is_raticate else 0.052), 0.066 if is_slowpoke else (0.040 if is_raticate else 0.050)), (0.048 if is_slowpoke else (0.026 if is_raticate else 0.030), 0.044 if is_slowpoke else (0.024 if is_raticate else 0.028)), (0.024 if is_slowpoke else 0.010, 0.024 if is_slowpoke else 0.010)],
                segs=8,
                samples=3,
                pal_fn=lambda k, _i: p_hi if (k >= 7 or is_raticate) else p_main,
                cap_start=p_dark,
                cap_end=p_hi,
            )
            if is_slowpoke:
                body.sphere(tip_pt, 0.028, 0.034, 0.028, p_hi, segs=8, rings=5)

    elif "tail_curly" in feats:
        if cid.startswith("rattata"):
            # Rattata: tall sleek curled purple rat tail sweeping high & spiraling into a tight ring at the tip
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.70, base_z + 0.02),
                    (0.05, body_d + 0.18, base_z + 0.09),
                    (0.11, body_d + 0.28, base_z + 0.28),
                    (0.14, body_d + 0.18, base_z + 0.45),
                    (0.08, body_d + 0.05, base_z + 0.43),
                    (0.07, body_d + 0.09, base_z + 0.35),
                    (0.11, body_d + 0.16, base_z + 0.36),
                ],
                [(0.036, 0.036), (0.030, 0.030), (0.024, 0.024), (0.019, 0.019), (0.015, 0.015), (0.011, 0.011), (0.007, 0.007)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_start=p_main,
                cap_end=p_hi,
            )
        elif cid.startswith("persian"):
            # Persian: long graceful sweeping cream puma tail curving back and upward at the tip
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.68, base_z + 0.02),
                    (0.04, body_d + 0.20, base_z - 0.04),
                    (0.10, body_d + 0.42, base_z + 0.04),
                    (0.07, body_d + 0.56, base_z + 0.24),
                    (-0.02, body_d + 0.50, base_z + 0.40),
                    (-0.06, body_d + 0.38, base_z + 0.44),
                ],
                [(0.044, 0.044), (0.036, 0.036), (0.030, 0.030), (0.026, 0.026), (0.022, 0.022), (0.014, 0.014)],
                segs=9,
                samples=3,
                pal_fn=p_main,
                cap_start=p_main,
                cap_end=p_hi,
            )
        elif cid.startswith("meowth"):
            # Sleek slender cream tail rising and curling into tight dark brown tip spiral
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.72, base_z + 0.01),
                    (0.06, body_d + 0.19, base_z + 0.09),
                    (0.11, body_d + 0.27, base_z + 0.26),
                    (0.09, body_d + 0.17, base_z + 0.39),
                    (0.06, body_d + 0.09, base_z + 0.35),
                    (0.07, body_d + 0.12, base_z + 0.30),
                ],
                [(0.044, 0.044), (0.040, 0.040), (0.038, 0.038), (0.036, 0.036), (0.032, 0.032), (0.022, 0.022)],
                segs=9,
                samples=3,
                pal_fn=lambda k, _i: p_dark if k >= 10 else p_main,
                cap_start=p_main,
                cap_end=p_dark,
            )
            body.sphere((0.07, body_d + 0.13, base_z + 0.32), 0.036, 0.038, 0.036, p_dark, segs=8, rings=6)
        else:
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
            body.sphere((0.0, body_d + 0.04, base_z + 0.34), 0.052, 0.054, 0.048, p_hi, segs=8, rings=6)
            body.cone((0.0, body_d + 0.04, base_z + 0.36), (0.0, body_d - 0.02, base_z + 0.30), 0.026, p_dark, segs=7)

    elif "tail_flame" in feats:
        # Smooth tail + rich continuous sweeping flame plume (ZERO floating detached dot!)
        p_fl_out, p_fl_in = _flame_pair(pal)
        if "wings_flame" in feats:
            with _mat_slot(body, "emissive"):
                for idx_t, (dx_t, dy_len, dz_up, r_b, pal_t) in enumerate((
                    (0.00, 0.72, 0.40, 0.064, p_fl_out),
                    (0.08, 0.60, 0.28, 0.046, p_fl_in),
                    (-0.08, 0.60, 0.28, 0.046, p_fl_in),
                    (0.00, 0.52, 0.14, 0.040, p_fl_out),
                )):
                    _catmull_tube(
                        body,
                        [
                            (0.0, body_d * 0.68, base_z + 0.02),
                            (dx_t * 0.5, body_d + dy_len * 0.40, base_z + dz_up * 0.25),
                            (dx_t * 0.9, body_d + dy_len * 0.78, base_z + dz_up * 0.68),
                            (dx_t, body_d + dy_len, base_z + dz_up),
                        ],
                        [(r_b, r_b * 0.78), (r_b * 0.88, r_b * 0.68), (r_b * 0.50, r_b * 0.40), (0.008, 0.008)],
                        segs=7,
                        samples=3,
                        pal_fn=pal_t,
                        cap_start=p_fl_out,
                        cap_end=p_fl_in,
                    )
        else:
            is_chameleon = cid.startswith("charmeleon")
            t_pts = (
                [
                    (0.0, body_d * 0.72, base_z + 0.02),
                    (0.0, body_d + 0.24, base_z + 0.10),
                    (0.0, body_d + 0.39, base_z + 0.29),
                ]
                if is_chameleon
                else [
                    (0.0, body_d * 0.76, base_z + 0.03),
                    (0.0, body_d + 0.20, base_z + 0.10),
                    (0.0, body_d + 0.32, base_z + 0.25),
                ]
            )
            t_rads = (
                [(0.084, 0.082), (0.062, 0.060), (0.038, 0.038)]
                if is_chameleon
                else [(0.068, 0.068), (0.048, 0.048), (0.032, 0.032)]
            )
            _catmull_tube(
                body,
                t_pts,
                t_rads,
                segs=9 if is_chameleon else 8,
                samples=3,
                pal_fn=p_main,
                cap_end=p_fl_out,
            )
            fc = Vector(t_pts[-1])
            own_fx = not (feats & {"horse_flame", "wings_flame", "flames"})
            with _mat_slot(body, "emissive"):
                if "horse_flame" in feats:
                    for idx_h, (ox, dy_h, dz_h, r_h, pal_h) in enumerate((
                        (0.00, 0.56, 0.28, 0.098, p_fl_out),
                        (0.10, 0.48, 0.22, 0.076, p_fl_in),
                        (-0.10, 0.48, 0.22, 0.076, p_fl_in),
                        (0.06, 0.64, 0.12, 0.066, p_fl_out),
                        (-0.06, 0.64, 0.12, 0.066, p_fl_out),
                        (0.00, 0.42, 0.40, 0.068, p_fl_in),
                        (0.13, 0.34, 0.10, 0.054, p_fl_out),
                        (-0.13, 0.34, 0.10, 0.054, p_fl_out),
                    )):
                        body.tag = "fx_a" if idx_h % 2 == 0 else "fx_b"
                        _catmull_tube(
                            body,
                            [
                                (fc.x, fc.y - 0.02, fc.z),
                                (fc.x + ox * 0.6, fc.y + dy_h * 0.36, fc.z + dz_h * 0.48),
                                (fc.x + ox * 1.1, fc.y + dy_h * 0.72, fc.z + dz_h * 0.85),
                                (fc.x + ox * 0.8, fc.y + dy_h, fc.z + dz_h),
                            ],
                            [(r_h, r_h * 0.85), (r_h * 0.92, r_h * 0.75), (r_h * 0.54, r_h * 0.44), (0.008, 0.008)],
                            segs=7,
                            samples=3,
                            pal_fn=pal_h,
                            cap_start=p_fl_out,
                            cap_end=p_fl_in,
                        )
                else:
                    if own_fx:
                        body.tag = "fx_a"
                    fl_core = (0.056, 0.056, 0.086) if is_chameleon else (0.044, 0.044, 0.068)
                    body.sphere(fc + Vector((0.0, 0.01, 0.07 if is_chameleon else 0.06)), *fl_core, p_fl_in, segs=8, rings=6)
                    n_fl = 8 if is_chameleon else 6
                    for i in range(n_fl):
                        a = 2.0 * math.pi * i / n_fl
                        dx, dy = math.cos(a) * (0.066 if is_chameleon else 0.055), math.sin(a) * (0.052 if is_chameleon else 0.045)
                        h_t = (0.34 if i % 2 == 0 else 0.26) if is_chameleon else (0.26 if i % 2 == 0 else 0.20)
                        if own_fx:
                            body.tag = "fx_a" if i % 2 == 0 else "fx_b"
                        body.fur_plume(
                            fc + Vector((dx * 0.3, dy * 0.3, 0.0)),
                            fc + Vector((dx * 1.15, dy * 1.15 + 0.03, h_t * 0.55)),
                            fc + Vector((dx * 0.65, dy * 0.65 + 0.07, h_t)),
                            0.076 if is_chameleon else 0.064,
                            0.054 if is_chameleon else 0.046,
                            p_fl_out if i % 2 == 0 else p_fl_in,
                            p_fl_in if i % 2 == 0 else p_fl_out,
                            segs=8,
                        )
            body.tag = "tail"
            if own_fx:
                _FX_CTX["tail_flame"] = ("Tail", (fc.x, fc.y, fc.z), (fc.x, fc.y, fc.z + 0.18))

    elif "tail_fin" in feats:
        if cid.startswith("poliwag"):
            # Poliwag: rounded translucent pale-blue/white tadpole paddle fin around slender blue tail core
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.76, base_z + 0.02),
                    (0.0, body_d + 0.16, base_z + 0.04),
                    (0.0, body_d + 0.34, base_z + 0.06),
                ],
                [(0.036, 0.036), (0.024, 0.024), (0.012, 0.012)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_end=p_main,
            )
            p_fin_rim = _pal_get(pal, "horn", "hi")
            _plate(
                body,
                [
                    (-0.007, body_d + 0.08, base_z + 0.04),
                    (-0.007, body_d + 0.18, base_z + 0.15),
                    (-0.007, body_d + 0.36, base_z + 0.16),
                    (-0.007, body_d + 0.44, base_z + 0.06),
                    (-0.007, body_d + 0.36, base_z - 0.05),
                    (-0.007, body_d + 0.18, base_z - 0.05),
                ],
                (0.014, 0.0, 0.0),
                p_hi,
                p_fin_rim,
                bevel=0.20,
            )
        else:
            _add_fin_blade(
                body,
                (0.0, body_d * 0.78, base_z + 0.02),
                (0.0, body_d + 0.30, base_z + 0.25),
                (0.0, body_d + 0.30, base_z + 0.01),
                (0.0, body_d + 0.14, base_z - 0.02),
                (0.022, 0.0, 0.0),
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
                (0.020, 0.0, 0.0),
                p_dark,
                p_hi,
                p_dark,
                ray_count=2,
            )

    elif "tail_spike" in feats:
        if bprof == "avian_pterosaur":
            # Sleek long pterosaur tail ending in a sharp barbed arrow-head tip (Aerodactyl)
            t_end = (0.0, body_d + 0.46, base_z + 0.18)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.68, base_z + 0.02),
                    (0.0, body_d + 0.18, base_z + 0.04),
                    (0.0, body_d + 0.34, base_z + 0.11),
                    t_end,
                ],
                [(0.046, 0.044), (0.030, 0.028), (0.020, 0.018), (0.014, 0.012)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_start=p_main,
            )
            _plate(
                body,
                [
                    (0.0, t_end[1] - 0.02, t_end[2]),
                    (-0.095, t_end[1] + 0.04, t_end[2] - 0.02),
                    (0.0, t_end[1] + 0.18, t_end[2] + 0.07),
                    (0.095, t_end[1] + 0.04, t_end[2] - 0.02),
                ],
                (0.0, 0.0, 0.020),
                p_dark,
                p_hi,
                bevel=0.16,
            )
        elif bprof == "kabutops":
            # Sleek pointed mantis-raptor tail & dorsal-ventral tail fin (Kabutops)
            t_end = (0.0, body_d + 0.34, base_z + 0.12)
            _catmull_tube(
                body,
                [
                    (0.0, body_d * 0.64, base_z),
                    (0.0, body_d + 0.14, base_z + 0.03),
                    t_end,
                ],
                [(0.062, 0.056), (0.038, 0.034), (0.010, 0.010)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_start=p_dark,
                cap_end=p_dark,
            )
            _plate(
                body,
                [
                    (0.0, body_d + 0.16, base_z + 0.05),
                    (0.0, body_d + 0.34, base_z + 0.22),
                    (0.0, body_d + 0.42, base_z + 0.10),
                    (0.0, body_d + 0.24, base_z + 0.02),
                ],
                (0.018, 0.0, 0.0),
                p_dark,
                p_main,
                bevel=0.14,
            )
        elif "spiky_wings" in feats:
            # Zapdos: fanned jagged yellow-on-black lightning tail spikes
            for idx_z, (ang_z, len_z, dz_z, pal_z) in enumerate((
                (-0.55, 0.34, 0.04, p_main),
                (-0.28, 0.40, 0.07, p_hi),
                (0.00, 0.44, 0.09, p_main),
                (0.28, 0.40, 0.07, p_hi),
                (0.55, 0.34, 0.04, p_main),
            )):
                dx_z = math.sin(ang_z) * len_z
                dy_z = math.cos(ang_z) * len_z
                _plate(
                    body,
                    [
                        (-0.028, body_d * 0.72, base_z + 0.01),
                        (0.028, body_d * 0.72, base_z + 0.01),
                        (dx_z, body_d * 0.72 + dy_z, base_z + dz_z),
                    ],
                    (0.0, 0.0, 0.020),
                    pal_z,
                    p_dark,
                    bevel=0.12,
                )
        else:
            body.limb(
                [
                    ((0.0, body_d * 0.74, base_z + 0.02), 0.072, 0.072),
                    ((0.0, body_d * 0.84, base_z + 0.04), 0.066, 0.066),
                ],
                p_hi,
                segs=8,
            )
            body.cone((0.0, body_d * 0.80, base_z + 0.03), (0.0, body_d + 0.36, base_z + 0.16), 0.068, p_dark, segs=8)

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
                segs=8,
                samples=3,
                pal_fn=p_main if i % 2 == 0 else p_hi,
                cap_end=p_flame,
            )
            body.sphere(tip, 0.028, 0.028, 0.028, p_flame if i % 2 == 0 else p_hi, segs=7, rings=5)

    elif "tail_leaf" in feats:
        with _mat_slot(body, "matte"):
            _plate(
                body,
                [
                    (0.0, body_d * 0.76, base_z + 0.02),
                    (-0.15, body_d + 0.22, base_z + 0.16),
                    (0.0, body_d + 0.34, base_z + 0.26),
                    (0.15, body_d + 0.22, base_z + 0.16),
                ],
                (0.0, 0.022, 0.014),
                p_hi,
                p_dark,
            )
            body.limb(
                [((0.0, body_d * 0.76, base_z + 0.02), 0.014, 0.014), ((0.0, body_d + 0.32, base_z + 0.24), 0.006, 0.006)],
                p_dark,
                segs=8,
            )
    else:
        body.cone((0.0, body_d * 0.74, base_z), (0.0, body_d + 0.18, base_z + 0.06), 0.055, p_dark, segs=7)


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
    bprof: str = "",
    neck_pts: list[tuple[float, float, float]] | None = None,
    face_mode: str = "cowl",
    cid: str = "",
):
    p_main = _pal_get(pal, "main", "primary", "body")
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_leaf = _pal_get(pal, "leaf", "hi", "accent")
    by = back_y if back_y is not None else body_r * 0.76

    body.tag = "body"
    if "shell_back" in feats and bprof == "kabutops":
        # Sleek contoured dorsal carapace ridge + 3 rib-gill flank plates on each side
        with _mat_slot(body, "gloss"):
            _plate(
                body,
                [
                    (-body_r * 0.30, by * 0.62, torso_top_z + 0.02),
                    (body_r * 0.30, by * 0.62, torso_top_z + 0.02),
                    (body_r * 0.22, by * 0.86, torso_mid_z - 0.08),
                    (-body_r * 0.22, by * 0.86, torso_mid_z - 0.08),
                ],
                (0.0, 0.026, -0.012),
                p_dark,
                p_dark,
                bevel=0.18,
            )
            for side in (1, -1):
                for gz in (torso_mid_z + 0.08, torso_mid_z + 0.01, torso_mid_z - 0.06):
                    _plate(
                        body,
                        [
                            (body_r * 0.62 * side, -0.02, gz + 0.018),
                            (body_r * 0.86 * side, 0.06, gz + 0.008),
                            (body_r * 0.80 * side, 0.08, gz - 0.020),
                            (body_r * 0.58 * side, 0.00, gz - 0.012),
                        ],
                        (0.016 * side, 0.0, 0.0),
                        p_hi,
                        p_hi,
                        bevel=0.16,
                    )
    elif "shell_back" in feats and bprof != "quad_shell":
        is_wart = cid.startswith("wartortle")
        with _mat_slot(body, "gloss"):
            if is_wart:
                # Wartortle: rounded glossy mahogany carapace dome & continuous cream shell rim seated cleanly behind front torso
                sh_y = by * 0.72
                sh_c = Vector((0.0, sh_y, torso_mid_z + 0.008))
                body.sphere(sh_c, body_r * 1.12, body_r * 0.78, body_r * 1.06, p_dark, segs=14, rings=8)
                rim_tilt = Matrix.Rotation(math.radians(-6.0), 3, "X")
                rim_segs = 14
                rim_prof = (
                    (body_r * 0.94, body_r * 0.94, -body_r * 0.06),
                    (body_r * 1.10, body_r * 1.04, -body_r * 0.03),
                    (body_r * 1.16, body_r * 1.09, body_r * 0.04),
                    (body_r * 1.06, body_r * 1.00, body_r * 0.10),
                    (body_r * 0.92, body_r * 0.90, body_r * 0.07),
                )
                rim_rings = []
                for rx_r, rz_r, dy_r in rim_prof:
                    ring_r = []
                    for i in range(rim_segs):
                        a = 2.0 * math.pi * i / rim_segs
                        loc = Vector((rx_r * math.cos(a), dy_r, rz_r * math.sin(a)))
                        ring_r.append(Vector((0.0, body_r * 0.16, torso_mid_z + 0.008)) + rim_tilt @ loc)
                    rim_rings.append(ring_r)
                body.loft(rim_rings, p_hi, closed=True)
                p_sh_hi = "_shell_hi" if "_shell_hi" in pal else p_dark
                scutes_w = (
                    ((0.0, sh_y + body_r * 0.58, torso_mid_z + body_r * 0.54), body_r * 0.30, body_r * 0.22, (-0.48, 0.0, 0.0), p_sh_hi),
                    ((0.0, sh_y + body_r * 0.74, torso_mid_z + 0.01), body_r * 0.36, body_r * 0.30, (0.0, 0.0, 0.0), p_sh_hi),
                    ((0.0, sh_y + body_r * 0.58, torso_mid_z - body_r * 0.50), body_r * 0.30, body_r * 0.22, (0.48, 0.0, 0.0), p_sh_hi),
                    ((body_r * 0.54, sh_y + body_r * 0.44, torso_mid_z + body_r * 0.28), body_r * 0.24, body_r * 0.20, (-0.28, 0.0, 0.62), p_dark),
                    ((-body_r * 0.54, sh_y + body_r * 0.44, torso_mid_z + body_r * 0.28), body_r * 0.24, body_r * 0.20, (-0.28, 0.0, -0.62), p_dark),
                )
                for c_s, r_u, r_v, rot_e, pk in scutes_w:
                    rm_s = Matrix.Rotation(rot_e[2], 3, "Z") @ Matrix.Rotation(rot_e[1], 3, "Y") @ Matrix.Rotation(rot_e[0], 3, "X")
                    s_pts = [Vector(c_s) + rm_s @ Vector((r_u * math.cos(2 * math.pi * i / 6), 0.0, r_v * math.sin(2 * math.pi * i / 6))) for i in range(6)]
                    body.bevel_plate(s_pts, rm_s @ Vector((0.0, 0.036, 0.0)), pk, p_dark, p_dark, bevel=0.22)
            else:
                shell_sec = core.Sec(
                    [
                        (torso_mid_z - body_r * 0.88, by * 0.68 * 0.94, body_r * 0.90, body_r * 0.48, body_r * 0.82),
                        (torso_mid_z - body_r * 0.25, by * 0.68 * 1.00, body_r * 1.06, body_r * 0.56, body_r * 0.96),
                        (torso_mid_z + body_r * 0.25, by * 0.68 * 1.02, body_r * 1.04, body_r * 0.55, body_r * 0.94),
                        (torso_mid_z + body_r * 0.88, by * 0.68 * 0.94, body_r * 0.78, body_r * 0.42, body_r * 0.70),
                    ],
                    pf=0.95,
                    pb=1.0,
                )
                body.loft([shell_sec.ring(z, 12) for z in shell_sec.z], p_dark, cap_start=p_hi, cap_end=p_hi)
                rim_sec = core.Sec(
                    [
                        (torso_mid_z - body_r * 0.88, by * 0.68 * 0.94, body_r * 0.94, body_r * 0.50, body_r * 0.84),
                        (torso_mid_z - body_r * 0.76, by * 0.68 * 0.97, body_r * 0.98, body_r * 0.52, body_r * 0.88),
                    ],
                    pf=0.95,
                    pb=1.0,
                )
                body.loft([rim_sec.ring(z, 12) for z in rim_sec.z], p_hi)
                for sz in (torso_mid_z - body_r * 0.30, torso_mid_z + body_r * 0.22):
                    sc_y = by * 0.68 + body_r * 0.88
                    _plate(
                        body,
                        [
                            (-body_r * 0.42, sc_y, sz - 0.015),
                            (body_r * 0.42, sc_y, sz - 0.015),
                            (body_r * 0.34, sc_y - 0.04, sz + 0.020),
                            (-body_r * 0.34, sc_y - 0.04, sz + 0.020),
                        ],
                        (0.0, 0.024, 0.0),
                        p_hi,
                        p_dark,
                    )

    if "shell_spiral" in feats:
        # Ammonite spiral fossil shell mounted cleanly behind Joe's head/back (zero front clipping!)
        hy_s = head_c[1] if head_c is not None else -0.18
        sy_s = head_s[1] if head_s is not None else 0.84
        hz_s = head_c[2] if head_c is not None else 0.48
        r_sh = body_r * 0.94
        sh_y = max(by * 0.72, hy_s + 0.13 * sy_s + r_sh * 0.90)
        sh_z = max(torso_mid_z + 0.10, hz_s + 0.03)
        with _mat_slot(body, "gloss"):
            # Coiled ammonite outer whorl spiraling into lateral whorl hubs
            sp_ctrl = [
                (0.0, sh_y - r_sh * 0.48, sh_z - r_sh * 0.62),
                (0.0, sh_y - r_sh * 0.32, sh_z + r_sh * 0.52),
                (0.0, sh_y + r_sh * 0.34, sh_z + r_sh * 0.88),
                (0.0, sh_y + r_sh * 0.88, sh_z + r_sh * 0.18),
                (0.0, sh_y + r_sh * 0.46, sh_z - r_sh * 0.66),
                (0.0, sh_y - r_sh * 0.14, sh_z - r_sh * 0.44),
            ]
            sp_rads = [
                (r_sh * 0.74, r_sh * 0.56),
                (r_sh * 0.70, r_sh * 0.56),
                (r_sh * 0.64, r_sh * 0.54),
                (r_sh * 0.54, r_sh * 0.46),
                (r_sh * 0.42, r_sh * 0.36),
                (r_sh * 0.28, r_sh * 0.26),
            ]
            _catmull_tube(
                body,
                sp_ctrl,
                sp_rads,
                segs=12,
                samples=3,
                pal_fn=lambda k, _i: p_dark if k % 4 == 2 else p_hi,
                cap_start=p_dark,
                cap_end=p_hi,
                init_front=Vector((0.0, -1.0, 0.0)),
            )
            # Central fossil shell core + lateral recessed spiral whorls
            body.sphere((0.0, sh_y + r_sh * 0.14, sh_z + r_sh * 0.04), r_sh * 0.64, r_sh * 0.66, r_sh * 0.64, p_hi, segs=12, rings=6)
            for side in (1, -1):
                body.sphere((r_sh * 0.62 * side, sh_y + r_sh * 0.16, sh_z + r_sh * 0.04), r_sh * 0.16, r_sh * 0.28, r_sh * 0.28, p_dark, segs=8, rings=5)
                body.sphere((r_sh * 0.72 * side, sh_y + r_sh * 0.16, sh_z + r_sh * 0.04), r_sh * 0.08, r_sh * 0.14, r_sh * 0.14, p_hi, segs=8, rings=4)
            # Omastar conical spiral shell spikes along the dorsal crest
            if "dorsal_spikes" in feats:
                p_sp = _pal_get(pal, "horn", "hi", "_white")
                for sp_y, sp_z, dy_sp, dz_sp, r_sp in (
                    (sh_y - r_sh * 0.10, sh_z + r_sh * 0.80, -0.04, 0.19, 0.044),
                    (sh_y + r_sh * 0.42, sh_z + r_sh * 0.86, 0.08, 0.19, 0.046),
                    (sh_y + r_sh * 0.88, sh_z + r_sh * 0.44, 0.17, 0.12, 0.044),
                    (sh_y + r_sh * 0.94, sh_z - r_sh * 0.16, 0.19, -0.02, 0.038),
                ):
                    body.cone((0.0, sp_y, sp_z), (0.0, sp_y + dy_sp, sp_z + dz_sp), r_sp, p_sp, segs=8)

    if "bulb_back" in feats:
        # Ivysaur: taller fuller sculpted rose-pink flower bud with layered overlapping petal contours
        cy_b = by * 0.62
        with _mat_slot(body, "matte"):
            bulb_sec = core.Sec(
                [
                    (torso_top_z - 0.04, cy_b, body_r * 0.78, body_r * 0.76, body_r * 0.78),
                    (torso_top_z + 0.07, cy_b, body_r * 1.02, body_r * 1.00, body_r * 1.02),
                    (torso_top_z + 0.19, cy_b, body_r * 0.94, body_r * 0.92, body_r * 0.94),
                    (torso_top_z + 0.30, cy_b + 0.01, body_r * 0.56, body_r * 0.54, body_r * 0.56),
                    (torso_top_z + 0.38, cy_b + 0.02, body_r * 0.20, body_r * 0.20, body_r * 0.20),
                ],
                pf=0.92,
                pb=0.96,
            )
            body.loft([bulb_sec.ring(z, 12) for z in bulb_sec.z], p_leaf, cap_start=p_dark, cap_end=p_leaf)
            for i_p in range(4):
                ap = math.radians(i_p * 90 + 45)
                cp, sp = math.cos(ap), math.sin(ap)
                _plate(
                    body,
                    [
                        (cp * body_r * 0.68 - sp * 0.06, cy_b + sp * body_r * 0.68 + cp * 0.06, torso_top_z + 0.03),
                        (cp * body_r * 0.68 + sp * 0.06, cy_b + sp * body_r * 0.68 - cp * 0.06, torso_top_z + 0.03),
                        (cp * body_r * 0.88 + sp * 0.04, cy_b + sp * body_r * 0.88 - cp * 0.04, torso_top_z + 0.24),
                        (cp * body_r * 0.18, cy_b + sp * body_r * 0.18, torso_top_z + 0.42),
                        (cp * body_r * 0.88 - sp * 0.04, cy_b + sp * body_r * 0.88 + cp * 0.04, torso_top_z + 0.24),
                    ],
                    (cp * 0.022, sp * 0.022, 0.012),
                    p_leaf,
                    p_dark,
                    bevel=0.18,
                )
            body.cone((0.0, cy_b + 0.01, torso_top_z + 0.34), (0.0, cy_b + 0.03, torso_top_z + 0.48), 0.058, p_leaf, segs=8)

    if "flower_back" in feats:
        cx, cy, cz = 0.0, by * 0.55 if btype == "quadruped" else 0.02, torso_top_z + 0.06
        p_frond = p_dark if "bulb_back" in feats else p_leaf
        with _mat_slot(body, "matte"):
            if "bulb_back" in feats:
                # Ivysaur: 4 broad arched dark-green fern leaves fanning wide around its back
                p_vein_ivy = _pal_dark_contrast(pal, "inner", "dark")
                for a_deg in (42, 138, 222, 318):
                    a = math.radians(a_deg)
                    ca, sa = math.cos(a), math.sin(a)
                    px_s, py_s = -sa, ca
                    _plate(
                        body,
                        [
                            (cx + ca * 0.06, cy + sa * 0.06, cz),
                            (cx + ca * 0.22 + px_s * 0.11, cy + sa * 0.20 + py_s * 0.10, cz + 0.09),
                            (cx + ca * 0.38 + px_s * 0.12, cy + sa * 0.34 + py_s * 0.11, cz + 0.08),
                            (cx + ca * 0.49, cy + sa * 0.44, cz - 0.01),
                            (cx + ca * 0.38 - px_s * 0.12, cy + sa * 0.34 - py_s * 0.11, cz + 0.08),
                            (cx + ca * 0.22 - px_s * 0.11, cy + sa * 0.20 - py_s * 0.10, cz + 0.09),
                        ],
                        (0.0, 0.0, 0.028),
                        p_frond,
                        p_vein_ivy,
                        bevel=0.16,
                    )
                    body.limb(
                        [
                            ((cx + ca * 0.07, cy + sa * 0.07, cz + 0.015), 0.010, 0.010),
                            ((cx + ca * 0.28, cy + sa * 0.25, cz + 0.105), 0.008, 0.008),
                            ((cx + ca * 0.47, cy + sa * 0.42, cz + 0.005), 0.004, 0.004),
                        ],
                        p_vein_ivy,
                        segs=6,
                    )
            else:
                for i in range(5):
                    a = math.radians(i * 72 + 18)
                    ca, sa = math.cos(a), math.sin(a)
                    _plate(
                        body,
                        [
                            (cx, cy, cz),
                            (cx + ca * 0.19 - sa * 0.085, cy + sa * 0.17 + ca * 0.075, cz + 0.075),
                            (cx + ca * 0.37, cy + sa * 0.33, cz + 0.04),
                            (cx + ca * 0.19 + sa * 0.085, cy + sa * 0.17 - ca * 0.075, cz + 0.075),
                        ],
                        (0.0, 0.0, 0.026),
                        p_frond,
                        p_dark,
                    )
                body.sphere((cx, cy, cz + 0.045), 0.082, 0.082, 0.056, p_hi, segs=8, rings=5)

    if "mushroom_caps" in feats:
        hy_p = head_c[1] if head_c is not None else -0.12
        sy_p = head_s[1] if head_s is not None else 0.90
        m_y = max(by * 0.58, hy_p + 0.14 * sy_p + 0.10)
        m_z = torso_top_z + 0.02
        with _mat_slot(body, "matte"):
            for ox in (0.155, -0.155):
                body.cone((ox * 0.88, m_y, m_z - 0.05), (ox, m_y - 0.01, m_z + 0.10), 0.056, p_hi, segs=8, r_tip=0.044)
                body.sphere((ox, m_y - 0.01, m_z + 0.13), 0.158, 0.156, 0.112, p_dark, segs=12, rings=6)
                body.sphere((ox + 0.048 * (1 if ox > 0 else -1), m_y - 0.055, m_z + 0.195), 0.048, 0.048, 0.028, p_hi, segs=8, rings=5)
                body.sphere((ox - 0.048 * (1 if ox > 0 else -1), m_y + 0.040, m_z + 0.180), 0.038, 0.038, 0.022, p_hi, segs=7, rings=4)
                body.sphere((ox, m_y - 0.02, m_z + 0.232), 0.034, 0.034, 0.018, p_hi, segs=7, rings=4)

    if (feats & {"dorsal_spines", "dorsal_spikes"}) and btype != "serpent" and "quills_back" not in feats and "shell_spiral" not in feats:
        # Bold faceted dorsal spine ridge running from back of crown -> neck -> back
        if head_c is not None and head_s is not None:
            hx_d, hy_d, hz_d = head_c
            _sx_d, sy_d, sz_d = head_s
            body.tag = "head"
            for dy_h, dz_h, tip_y, tip_z, w_b in (
                (0.09 * sy_d, 0.13 * sz_d, 0.22 * sy_d, 0.21 * sz_d, 0.022),
                (0.12 * sy_d, 0.02 * sz_d, 0.25 * sy_d, 0.08 * sz_d, 0.022),
            ):
                _plate(
                    body,
                    [
                        (hx_d - w_b, hy_d + dy_h - 0.02, hz_d + dz_h - 0.025),
                        (hx_d - w_b, hy_d + dy_h + 0.02, hz_d + dz_h + 0.035),
                        (hx_d - w_b * 0.4, hy_d + tip_y, hz_d + tip_z),
                    ],
                    (w_b * 2.0, 0.0, 0.0),
                    p_dark,
                    p_main,
                    bevel=0.16,
                )
        body.tag = "body"
        span_d = max(0.20, torso_top_z - torso_mid_z + 0.14)
        is_nido_b = cid.startswith(("nidoqueen", "nidoking"))
        sp_scale = 1.38 if is_nido_b else 1.0
        for idx_sp, (frac_sp, y_scale, h_sp, z_lift) in enumerate((
            (0.95, 0.62, 0.125, 0.075),
            (0.72, 0.84, 0.145, 0.065),
            (0.46, 0.94, 0.155, 0.055),
            (0.18, 0.96, 0.135, 0.045),
        )):
            sz = (torso_mid_z - 0.12) + span_d * frac_sp
            sy_base = by * y_scale
            w_sp = 0.026 if is_nido_b else 0.022
            _plate(
                body,
                [
                    (-w_sp, sy_base - 0.025, sz + 0.052 if is_nido_b else sz + 0.045),
                    (-w_sp, sy_base - 0.015, sz - 0.048 if is_nido_b else sz - 0.042),
                    (-w_sp * 0.35, sy_base + h_sp * sp_scale, sz + z_lift * sp_scale),
                ],
                (w_sp * 2.0, 0.0, 0.0),
                p_dark if idx_sp % 2 == 0 else p_main,
                p_dark,
                bevel=0.16,
            )

    if "quills_back" in feats:
        # Dense overlapping shingled chestnut-brown quill carapace wrapping crown/head -> shoulders -> entire back (Sandslash)
        def _shingle_quill(base_pt: tuple[float, float, float], tip_pt: tuple[float, float, float], width: float, thick: float, pal_f: str, pal_b: str):
            bp = Vector(base_pt)
            tp = Vector(tip_pt)
            fwd = (tp - bp)
            if fwd.length < 1e-5:
                return
            fwd.normalize()
            side_v = fwd.cross(Vector((0.0, 0.0, 1.0)))
            if side_v.length < 1e-4:
                side_v = Vector((1.0, 0.0, 0.0))
            side_v.normalize()
            up_v = side_v.cross(fwd).normalized()
            mid1 = bp.lerp(tp, 0.38) + up_v * (thick * 0.65)
            mid2 = bp.lerp(tp, 0.72) + up_v * (thick * 0.32)
            rings = [
                [bp - side_v * (width * 0.42), bp + up_v * (thick * 0.7), bp + side_v * (width * 0.42), bp - up_v * (thick * 0.5)],
                [mid1 - side_v * (width * 0.58), mid1 + up_v * (thick * 0.9), mid1 + side_v * (width * 0.58), mid1 - up_v * (thick * 0.4)],
                [mid2 - side_v * (width * 0.34), mid2 + up_v * (thick * 0.55), mid2 + side_v * (width * 0.34), mid2 - up_v * (thick * 0.25)],
                [tp - side_v * 0.005, tp + up_v * 0.006, tp + side_v * 0.005, tp - up_v * 0.004],
            ]
            body.loft(rings, lambda k, _i: pal_b if k == 2 else pal_f, closed=True, cap_start=pal_b, cap_end=pal_f)

        with _mat_slot(body, "matte"):
            # 1) Crown & temple shingled hood quills framing Joe's face cleanly (on "head" bone)
            if head_c is not None and head_s is not None:
                hx_q, hy_q, hz_q = head_c
                sx_q, sy_q, sz_q = head_s
                cr_z = hz_q + 0.155 * sz_q
                body.tag = "head"
                for ox, oy_b, oz_b, tx_o, ty_o, tz_o, qw in (
                    (0.00, 0.02 * sy_q, 0.00, 0.00, 0.24 * sy_q, 0.17 * sz_q, 0.115),
                    (0.095 * sx_q, 0.02 * sy_q, -0.02 * sz_q, 0.22 * sx_q, 0.18 * sy_q, 0.13 * sz_q, 0.105),
                    (-0.095 * sx_q, 0.02 * sy_q, -0.02 * sz_q, -0.22 * sx_q, 0.18 * sy_q, 0.13 * sz_q, 0.105),
                    (0.135 * sx_q, 0.04 * sy_q, -0.09 * sz_q, 0.27 * sx_q, 0.16 * sy_q, -0.01 * sz_q, 0.098),
                    (-0.135 * sx_q, 0.04 * sy_q, -0.09 * sz_q, -0.27 * sx_q, 0.16 * sy_q, -0.01 * sz_q, 0.098),
                ):
                    _shingle_quill(
                        (hx_q + ox, hy_q + oy_b, cr_z + oz_b),
                        (hx_q + tx_o, hy_q + ty_o, cr_z + tz_o),
                        qw,
                        0.044,
                        p_dark,
                        p_dark,
                    )

            # 2) Broad overlapping shoulder & back carapace quills fanning outward & backward (on "body" bone)
            body.tag = "body"
            rows = (
                (torso_top_z + 0.05, (-0.17, -0.06, 0.06, 0.17), 0.29, 0.14, 0.125),
                (torso_mid_z + 0.09, (-0.22, -0.10, 0.0, 0.10, 0.22), 0.33, 0.09, 0.132),
                (torso_mid_z + 0.00, (-0.21, -0.09, 0.0, 0.09, 0.21), 0.34, 0.02, 0.128),
                (torso_mid_z - 0.08, (-0.17, -0.06, 0.06, 0.17), 0.30, -0.03, 0.118),
                (torso_mid_z - 0.16, (-0.11, 0.0, 0.11), 0.26, -0.08, 0.106),
            )
            for rz, xs, q_len, q_dz, qw in rows:
                for qx in xs:
                    ang_x = qx * 2.2
                    bx = qx * (body_r / 0.22)
                    by_q = body_r * 0.50 * math.cos(min(1.2, abs(ang_x) * 0.55))
                    out_x = qx * 1.18 * (body_r / 0.22)
                    _shingle_quill(
                        (bx, by_q, rz),
                        (bx + out_x * 0.68, by_q + q_len * 0.94, rz + q_dz),
                        qw,
                        0.052,
                        p_dark,
                        p_dark,
                    )

    if "armor_rhino" in feats:
        # Overlapping angular jagged rocky armor plates along Rhyhorn's back, flanks, and chest
        with _mat_slot(body, "matte"):
            # Dorsal jagged overlapping ridge plates
            for idx, (py_off, pw_p, ph_p) in enumerate(((-0.08, 0.15, 0.11), (0.08, 0.17, 0.12), (0.24, 0.14, 0.10))):
                _plate(
                    body,
                    [
                        (-pw_p, py_off - 0.07, torso_top_z - 0.02),
                        (pw_p, py_off - 0.07, torso_top_z - 0.02),
                        (pw_p * 0.78, py_off + 0.06, torso_top_z + 0.02),
                        (0.0, py_off + 0.11, torso_top_z + ph_p),
                        (-pw_p * 0.78, py_off + 0.06, torso_top_z + 0.02),
                    ],
                    (0.0, 0.024, 0.030),
                    p_dark if idx % 2 else p_main,
                    p_dark,
                    bevel=0.14,
                )
            # Flank & shoulder angular armor plates
            for side in (1, -1):
                for py_f, rz_f in ((-body_r * 0.45, torso_mid_z + 0.04), (body_r * 0.48, torso_mid_z + 0.03)):
                    _plate(
                        body,
                        [
                            (body_r * 0.96 * side, py_f - 0.10, rz_f + 0.10),
                            (body_r * 1.16 * side, py_f - 0.02, rz_f + 0.02),
                            (body_r * 1.08 * side, py_f + 0.12, rz_f - 0.08),
                            (body_r * 0.90 * side, py_f + 0.08, rz_f - 0.12),
                        ],
                        (0.028 * side, 0.0, 0.0),
                        p_dark,
                        p_main,
                        bevel=0.14,
                    )
            # Heavy jagged angular chest armor plate
            _plate(
                body,
                [
                    (-body_r * 0.56, -body_r * 0.76, torso_mid_z + 0.08),
                    (body_r * 0.56, -body_r * 0.76, torso_mid_z + 0.08),
                    (body_r * 0.42, -body_r * 0.96, torso_mid_z - 0.06),
                    (0.0, -body_r * 1.02, torso_mid_z - 0.14),
                    (-body_r * 0.42, -body_r * 0.96, torso_mid_z - 0.06),
                ],
                (0.0, -0.028, 0.0),
                p_dark,
                p_main,
                bevel=0.14,
            )

    if "mane_full" in feats:
        # Volumetric sculpted billowing cream lion mane wrapping cheeks/nape/shoulders/front chest bib (Arcanine / Growlithe)
        p_mane = _pal_light_contrast(pal, "cream", "hi", "_white")
        is_arc_m = cid.startswith("arcanine") or body_r >= 0.25
        if head_c is not None and head_s is not None:
            hx_m, hy_m, hz_m = head_c
            sx_m, sy_m, sz_m = head_s
            nx, ny, nz = _neck_target(head_c, head_s)
        else:
            hx_m, hy_m, hz_m = 0.0, -0.18, torso_top_z + 0.18
            sx_m, sy_m, sz_m = 0.9, 0.9, 0.9
            nx, ny, nz = 0.0, -0.16, torso_top_z + 0.04
        with _mat_slot(body, "matte"):
            # 1) Volumetric billowing cream chest & throat bib seated cleanly on front chest strictly below Joe's chin
            bib_z = min(torso_mid_z + 0.04, nz - 0.18 * sz_m)
            bib_y = ny + (0.04 if is_arc_m else 0.02)
            m_sc = 1.12 if is_arc_m else 1.00
            for ox, oy_o, oz_o, rx_o, ry_o, rz_o in (
                (0.00, -0.02, 0.00, body_r * 0.78 * m_sc, body_r * 0.30 * m_sc, body_r * 0.32 * m_sc),
                (0.00, -0.05, -0.10, body_r * 0.74 * m_sc, body_r * 0.34 * m_sc, body_r * 0.34 * m_sc),
                (0.00, -0.03, -0.20, body_r * 0.54 * m_sc, body_r * 0.28 * m_sc, body_r * 0.30 * m_sc),
                (body_r * 0.54 * m_sc, 0.05, -0.02, body_r * 0.48 * m_sc, body_r * 0.38 * m_sc, body_r * 0.38 * m_sc),
                (-body_r * 0.54 * m_sc, 0.05, -0.02, body_r * 0.48 * m_sc, body_r * 0.38 * m_sc, body_r * 0.38 * m_sc),
            ):
                body.sphere((nx + ox, bib_y + oy_o, bib_z + oz_o), rx_o, ry_o, rz_o, p_mane, segs=10, rings=6)
            # Layered cascading chest mane plumes sweeping cleanly down front chest
            for ox_c, dy_c, dz_c, w_c in ((0.0, -0.08, -0.26, 0.86), (0.08 * m_sc, -0.05, -0.21, 0.64), (-0.08 * m_sc, -0.05, -0.21, 0.64)):
                body.fur_plume(
                    (nx + ox_c * 0.5, bib_y - 0.01, bib_z - 0.04),
                    (nx + ox_c, bib_y + dy_c, bib_z + dz_c * 0.62),
                    (nx + ox_c * 0.7, bib_y + 0.03, bib_z + dz_c),
                    body_r * w_c * m_sc,
                    body_r * 0.36 * m_sc,
                    p_mane,
                    p_mane,
                    segs=8,
                )

            # 2) Lush volumetric cheek & temple ruff wrapping cleanly behind Joe's face (clear of face samples!)
            for side in (1, -1):
                for dx_o, dy_o, dz_o, rx_o, ry_o, rz_o in (
                    (0.175, 0.090, 0.090, 0.096, 0.086, 0.092),
                    (0.205, 0.085, 0.000, 0.106, 0.092, 0.098),
                    (0.175, 0.075, -0.085, 0.098, 0.088, 0.090),
                    (0.112, 0.135, 0.135, 0.098, 0.088, 0.086),
                ):
                    body.sphere(
                        (hx_m + dx_o * sx_m * side, hy_m + dy_o * sy_m, hz_m + dz_o * sz_m),
                        rx_o * sx_m,
                        ry_o * sy_m,
                        rz_o * sz_m,
                        p_mane,
                        segs=8,
                        rings=5,
                    )
                # Swept shoulder-mane locks flowing broadly over shoulders & withers
                body.fur_plume(
                    (hx_m + 0.15 * sx_m * side, hy_m + 0.06 * sy_m, hz_m - 0.04 * sz_m),
                    (nx + body_r * 0.86 * side * m_sc, ny + 0.16, nz - 0.05),
                    (nx + body_r * 0.72 * side * m_sc, ny + 0.34, torso_top_z - 0.01),
                    body_r * 0.68 * m_sc,
                    body_r * 0.52 * m_sc,
                    p_mane,
                    p_mane,
                    segs=8,
                )

            # 3) Billowing dorsal nape & withers cloud mane
            for ox, oy_n, dz_n, rad_n in (
                (0.00, 0.12, 0.12, body_r * 0.56 * m_sc),
                (0.00, 0.25, 0.04, body_r * 0.62 * m_sc),
                (0.10 * m_sc, 0.18, 0.07, body_r * 0.48 * m_sc),
                (-0.10 * m_sc, 0.18, 0.07, body_r * 0.48 * m_sc),
            ):
                body.sphere((nx + ox, ny + oy_n, nz + dz_n), rad_n, rad_n * 1.05, rad_n * 0.90, p_mane, segs=8, rings=5)

    if "nine_tails" in feats and head_c is not None and head_s is not None:
        # Ninetales: sleek sculpted cream-gold fox chest ruff flowing gracefully down front chest below chin
        nx_9, ny_9, nz_9 = _neck_target(head_c, head_s)
        with _mat_slot(body, "matte"):
            for ox_9, oy_9, oz_9, rx_9, ry_9, rz_9 in (
                (0.0, -0.05, -0.05, body_r * 0.68, body_r * 0.42, body_r * 0.42),
                (body_r * 0.42, 0.01, -0.03, body_r * 0.44, body_r * 0.36, body_r * 0.36),
                (-body_r * 0.42, 0.01, -0.03, body_r * 0.44, body_r * 0.36, body_r * 0.36),
            ):
                body.sphere((nx_9 + ox_9, ny_9 + oy_9, nz_9 + oz_9), rx_9, ry_9, rz_9, p_hi, segs=9, rings=5)
            for ox_p, dz_p, w_p in ((0.0, -0.24, 0.68), (0.07, -0.18, 0.46), (-0.07, -0.18, 0.46)):
                body.fur_plume(
                    (nx_9 + ox_p * 0.4, ny_9 - 0.04, nz_9 - 0.04),
                    (nx_9 + ox_p, ny_9 - 0.12, nz_9 + dz_p * 0.6),
                    (nx_9 + ox_p * 0.7, ny_9 - 0.04, nz_9 + dz_p),
                    body_r * w_p,
                    body_r * 0.38,
                    p_hi,
                    p_main,
                    segs=8,
                )

    if "neck_frill" in feats and btype != "serpent" and "mane_full" not in feats:
        # Lush layered matte fur mane/ruff anchored between neck collar and chest via sculpted fur plumes
        if head_c is not None and head_s is not None:
            nx, ny, nz = _neck_target(head_c, head_s)
        else:
            nx, ny, nz = 0.0, -0.04, torso_top_z + 0.06
        with _mat_slot(body, "matte"):
            if btype == "quadruped":
                if "ears_fin" in feats:
                    # Vaporeon: wide fluted cream-white aquatic mermaid collar flaring cleanly around lower neck/shoulders
                    with _mat_slot(body, "gloss"):
                        body.rounded_belt_or_collar((nx, ny + 0.02, nz - 0.045), body_r * 0.54, body_r * 0.46, 0.040, p_dark, pal_trim=p_hi, segs=12)
                        n_fl = 10
                        for i in range(n_fl):
                            a = math.radians(-145 + 290 * i / (n_fl - 1))
                            ca, sa = math.sin(a), -math.cos(a)
                            r_in = body_r * 0.44
                            r_out = body_r * 1.18
                            z_tip_off = -0.025 if sa < -0.25 else (0.025 if abs(ca) > 0.45 else 0.045)
                            _plate(
                                body,
                                [
                                    (nx + ca * r_in - sa * 0.026, ny + sa * r_in * 0.82 + ca * 0.020, nz - 0.055),
                                    (nx + ca * r_out - sa * 0.066, ny + sa * r_out * 0.82 + ca * 0.054, nz + z_tip_off),
                                    (nx + ca * (r_out * 1.06), ny + sa * (r_out * 0.88), nz + z_tip_off + 0.016),
                                    (nx + ca * r_out + sa * 0.066, ny + sa * r_out * 0.82 - ca * 0.054, nz + z_tip_off),
                                    (nx + ca * r_in + sa * 0.026, ny + sa * r_in * 0.82 - ca * 0.020, nz - 0.055),
                                ],
                                (0.0, 0.0, 0.018),
                                p_hi,
                                p_dark,
                                bevel=0.14,
                            )
                elif "electric_spikes" in feats:
                    # Jolteon: crisp white radial starburst spike collar hugging lower throat & shoulders STRICTLY below chin
                    sp_z = nz - 0.035
                    body.sphere((nx, ny + 0.02, sp_z - 0.03), body_r * 0.56, body_r * 0.48, 0.065, p_hi, segs=10, rings=5)
                    for i in range(11):
                        a = math.radians(-155 + 310 * i / 10.0)
                        ca, sa = math.sin(a), -math.cos(a)
                        is_front = sa < -0.25
                        len_sp = body_r * (1.28 if is_front else 1.15)
                        dz_sp = -0.17 if is_front else (-0.09 if abs(ca) > 0.5 else -0.02)
                        _plate(
                            body,
                            [
                                (nx + ca * body_r * 0.40 - sa * 0.034, ny + sa * body_r * 0.34 + ca * 0.028, sp_z + 0.01),
                                (nx + ca * body_r * 0.40 + sa * 0.034, ny + sa * body_r * 0.34 - ca * 0.028, sp_z + 0.01),
                                (nx + ca * len_sp, ny + sa * len_sp * 0.88, sp_z + dz_sp),
                            ],
                            (0.0, 0.018, 0.0),
                            p_hi,
                            p_hi,
                            bevel=0.14,
                        )
                elif "twin_horns" in feats or "three_whip_tails" in feats:
                    # Tauros: broad shaggy dark-brown bison bull mane wrapping front chest, humped shoulders & nape (clear of Joe's chin)
                    p_mane_t = p_dark
                    mane_z = nz - 0.09
                    for ox, oy_m, oz_m, rx_m, ry_m, rz_m in (
                        (0.0, -0.02, -0.03, body_r * 0.76, body_r * 0.50, 0.115),
                        (0.0, -0.05, -0.15, body_r * 0.56, body_r * 0.40, 0.110),
                        (body_r * 0.48, 0.06, 0.01, body_r * 0.56, body_r * 0.48, 0.125),
                        (-body_r * 0.48, 0.06, 0.01, body_r * 0.56, body_r * 0.48, 0.125),
                        (0.0, 0.14, 0.04, body_r * 0.76, body_r * 0.62, 0.140),
                        (0.0, 0.28, 0.00, body_r * 0.74, body_r * 0.58, 0.130),
                    ):
                        body.sphere((nx + ox, ny + oy_m, mane_z + oz_m), rx_m, ry_m, rz_m, p_mane_t, segs=10, rings=5)
                    for ox in (-0.07, 0.0, 0.07):
                        body.fur_plume(
                            (nx + ox * 0.6, ny - 0.02, mane_z - 0.04),
                            (nx + ox * 0.9, ny - 0.11, mane_z - 0.16),
                            (nx + ox * 0.5, ny - 0.06, mane_z - 0.27),
                            0.11,
                            0.07,
                            p_mane_t,
                            p_mane_t,
                            segs=8,
                        )
                else:
                    # Eevee / Flareon: volumetric plush soft faceted fur collar hugging lower throat, chest & nape (ZERO cheek thorns!)
                    col_z = nz - 0.045
                    for i in range(10):
                        a = math.radians(i * 36.0)
                        ca, sa = math.sin(a), -math.cos(a)
                        r_ring = body_r * 0.56
                        rad_p = body_r * (0.42 if sa < 0.2 else 0.36)
                        body.sphere(
                            (nx + ca * r_ring, ny + 0.02 + sa * r_ring * 0.84, col_z - 0.03 + 0.03 * sa),
                            rad_p,
                            rad_p * 0.90,
                            rad_p * 0.96,
                            p_hi,
                            segs=9,
                            rings=5,
                        )
                    # Soft swept rounded chest fluff plumes
                    for ox, dz_c, w_c in ((0.0, -0.18, 0.125), (0.07, -0.14, 0.095), (-0.07, -0.14, 0.095)):
                        body.fur_plume(
                            (nx + ox * 0.5, ny - 0.01, col_z - 0.02),
                            (nx + ox * 0.9, ny - 0.09, col_z + dz_c * 0.55),
                            (nx + ox * 0.6, ny - 0.04, col_z + dz_c),
                            w_c,
                            0.075,
                            p_hi,
                            p_hi,
                            segs=8,
                        )
            elif btype == "avian" and "ice_crest" in feats:
                # Articuno lush soft scalloped frost-blue breast plumage bib hugging front chest (ZERO cheek sticks!)
                body.sphere((nx, ny + 0.01, nz - 0.04), body_r * 0.48, body_r * 0.40, 0.052, p_hi, segs=12, rings=6)
                for ox, oy_m, oz_m, oy_e, oz_e, w_p in (
                    (0.000, -0.09, -0.13, -0.04, -0.27, 0.118),
                    (0.064, -0.07, -0.12, -0.02, -0.24, 0.092),
                    (-0.064, -0.07, -0.12, -0.02, -0.24, 0.092),
                    (0.102, -0.04, -0.10, 0.01, -0.18, 0.072),
                    (-0.102, -0.04, -0.10, 0.01, -0.18, 0.072),
                ):
                    body.fur_plume(
                        (nx + ox * 0.45, ny - 0.01, nz - 0.03),
                        (nx + ox * 0.85, ny + oy_m, nz + oz_m),
                        (nx + ox * 0.72, ny + oy_e, nz + oz_e),
                        w_p,
                        0.048,
                        p_hi,
                        p_hi,
                        segs=8,
                    )
            else:
                body.sphere((nx, ny + 0.02, nz - 0.03), body_r * 0.54, body_r * 0.44, 0.065, p_hi, segs=12, rings=6)
                for i in range(12):
                    a = math.radians(i * 30)
                    ca, sa = math.cos(a), math.sin(a)
                    p_ruff = p_hi if i % 2 == 0 else p_dark
                    body.fur_plume(
                        (nx + ca * body_r * 0.40, ny + sa * body_r * 0.34, nz - 0.02),
                        (nx + ca * (body_r * 0.62 + 0.04), ny + sa * (body_r * 0.54 + 0.04), nz),
                        (nx + ca * (body_r * 0.80 + 0.09), ny + sa * (body_r * 0.70 + 0.09), nz + 0.02),
                        0.072,
                        0.044,
                        p_ruff,
                        p_ruff,
                        segs=7,
                    )

    if "magnets" in feats:
        with _mat_slot(body, "metal"):
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                sx = (body_r + 0.06) * side
                body.box((sx, -0.02, torso_mid_z + 0.08), 0.12, 0.046, 0.044, p_hi)
                body.box((sx, -0.02, torso_mid_z - 0.06), 0.12, 0.046, 0.044, p_hi)
                body.box(((body_r + 0.01) * side, -0.02, torso_mid_z + 0.01), 0.046, 0.046, 0.18, p_hi)
                body.box(((body_r + 0.12) * side, -0.02, torso_mid_z + 0.08), 0.045, 0.048, 0.046, p_dark)
                body.box(((body_r + 0.12) * side, -0.02, torso_mid_z - 0.06), 0.045, 0.048, 0.046, p_dark)

    if "gas_mine" in feats:
        # Koffing/Weezing high-res cratered exhaust nozzles studded around the purple mine sphere
        p_crater = _pal_dark_contrast(pal, "dark", "inner")
        for a_deg, z_off in ((35, 0.08), (145, 0.08), (90, -0.10), (220, 0.02), (320, 0.02)):
            a = math.radians(a_deg)
            nx = math.cos(a) * (body_r * 0.88)
            ny = 0.03 + math.sin(a) * (body_r * 0.80)
            nz = torso_mid_z + z_off
            dir_v = Vector((nx, ny - 0.03, z_off)).normalized()
            p0 = Vector((nx, ny, nz))
            p1 = p0 + dir_v * 0.068
            body.limb([(p0, 0.048, 0.048), (p1, 0.058, 0.058)], p_main, segs=8, cap_end=p_crater)
            with _mat_slot(body, "emissive"):
                body.sphere(p1 + dir_v * 0.005, 0.034, 0.034, 0.022, p_crater, segs=8, rings=5)

    if "twin_mine" in feats:
        # Weezing: clear tubular gas-duct bridge + separated smaller orb + tiny third vestigial pod behind bridge
        p_crater = _pal_dark_contrast(pal, "dark", "inner")
        sec_c, sec_r = _twin_mine_geom(body_r, torso_mid_z)
        _catmull_tube(
            body,
            [
                (-body_r * 0.55, 0.03, torso_mid_z - 0.01),
                ((sec_c[0] - body_r * 0.35) * 0.55, 0.05, torso_mid_z - 0.03),
                (sec_c[0] + sec_r * 0.45, sec_c[1], sec_c[2]),
            ],
            [(body_r * 0.32, body_r * 0.32), (body_r * 0.28, body_r * 0.28), (sec_r * 0.38, sec_r * 0.38)],
            segs=10,
            samples=3,
            pal_fn=p_main,
        )
        body.sphere((-body_r * 0.82, 0.03, torso_mid_z - 0.02), body_r * 0.36, body_r * 0.36, body_r * 0.36, p_dark, segs=10, rings=5)
        body.sphere(sec_c, sec_r, sec_r, sec_r, p_main, segs=14, rings=7)
        for dx, dy, dz in ((-sec_r * 0.82, -0.02, 0.06), (0.0, 0.04, sec_r * 0.88), (-sec_r * 0.50, 0.06, -sec_r * 0.70)):
            p0 = Vector((sec_c[0] + dx, sec_c[1] + dy, sec_c[2] + dz))
            d_v = Vector((dx, dy, dz)).normalized()
            p1 = p0 + d_v * 0.050
            body.limb([(p0, 0.034, 0.034), (p1, 0.042, 0.042)], p_main, segs=8, cap_end=p_crater)
        pod_c = (-body_r * 0.84, 0.24, torso_mid_z - 0.16)
        body.limb([((-body_r * 0.76, 0.06, torso_mid_z - 0.04), 0.032, 0.032), (pod_c, 0.028, 0.028)], p_main, segs=7)
        body.sphere(pod_c, body_r * 0.32, body_r * 0.32, body_r * 0.32, p_main, segs=10, rings=5)
        body.sphere((pod_c[0], pod_c[1] + body_r * 0.28, pod_c[2]), body_r * 0.15, body_r * 0.10, body_r * 0.15, p_crater, segs=7, rings=4)

    if "gas_halo" in feats and bprof != "haunter_ghost":
        if feats & {"gas_mine", "twin_mine"}:
            # Soft muted olive-sage sulfur puffs drifting gently around Weezing/Koffing exhaust craters
            p_puff = "_gas_soft"
            with _mat_slot(body, "matte"):
                for idx, a_deg in enumerate((25, 145, 210, 325)):
                    a = math.radians(a_deg)
                    gx = math.cos(a) * (body_r * 1.18)
                    gz = torso_mid_z + 0.04 + math.sin(a) * (body_r * 1.05)
                    body.tag = "fx_a" if idx % 2 == 0 else "fx_b"
                    body.sphere((gx, 0.14, gz), 0.054, 0.048, 0.056, p_puff, segs=8, rings=5)
                    body.sphere((gx * 1.12, 0.18, gz + 0.035), 0.036, 0.034, 0.038, p_puff, segs=7, rings=4)
            body.tag = "body"
            _FX_CTX["gas"] = ("Body", (0.0, 0.14, torso_mid_z + 0.04), (0.0, 0.14, torso_mid_z + 0.20))
        else:
            p_wisp = _pal_get(pal, "inner", "hi", "main")
            with _mat_slot(body, "emissive"):
                for idx, a_deg in enumerate((25, 75, 125, 175, 225, 275, 325)):
                    a = math.radians(a_deg)
                    gx = math.cos(a) * (body_r * 0.96)
                    gz = torso_mid_z + 0.05 + math.sin(a) * (body_r * 0.92)
                    p_gas = p_dark if idx % 2 == 0 else p_hi
                    body.tag = "fx_a" if idx % 2 == 0 else "fx_b"
                    body.sphere((gx, 0.11, gz), 0.076, 0.066, 0.086, p_gas, segs=8, rings=6)
                    body.sphere((gx * 1.24, 0.17, gz + 0.04), 0.042, 0.038, 0.046, p_wisp, segs=7, rings=5)
            body.tag = "body"
            _FX_CTX["gas"] = ("Body", (0.0, 0.13, torso_mid_z + 0.05), (0.0, 0.13, torso_mid_z + 0.23))

    if "big_mushroom" in feats:
        # MASSIVE domed red-and-yellow spotted toadstool cap engulfing Parasect's back & towering cleanly over Joe's crown
        hy_m = head_c[1] if head_c is not None else -0.18
        hz_m = head_c[2] if head_c is not None else 0.44
        sy_m = head_s[1] if head_s is not None else 0.80
        cap_rx = body_r * 1.94
        cap_ry = body_r * 1.78
        cap_h = body_r * 1.74
        # Seat the giant toadstool dome over carapace & arching cleanly above Joe's head without clipping the front face
        cap_y = hy_m + 0.16 * sy_m + cap_ry * 0.56
        cap_base_z = max(torso_top_z - 0.08, hz_m - 0.02)
        cap_c = (0.0, cap_y, cap_base_z)
        with _mat_slot(body, "matte"):
            # Wide cream-tan gill base enveloping back/top of beetle shell
            body.sphere((0.0, cap_y - 0.04, cap_base_z - 0.03), cap_rx * 0.78, cap_ry * 0.72, cap_h * 0.32, p_hi, segs=12, rings=6)
            # Huge enveloping crimson-red spotted toadstool dome
            cap_sec = core.Sec(
                [
                    (cap_base_z - 0.09, cap_y + 0.03, cap_rx * 0.90, cap_ry * 0.86, cap_ry * 0.94),
                    (cap_base_z + cap_h * 0.12, cap_y + 0.01, cap_rx * 1.06, cap_ry * 1.00, cap_ry * 1.06),
                    (cap_base_z + cap_h * 0.48, cap_y + 0.00, cap_rx * 0.96, cap_ry * 0.92, cap_ry * 0.96),
                    (cap_base_z + cap_h * 0.80, cap_y + 0.01, cap_rx * 0.64, cap_ry * 0.62, cap_ry * 0.64),
                    (cap_base_z + cap_h, cap_y + 0.02, cap_rx * 0.24, cap_ry * 0.24, cap_ry * 0.24),
                ],
                pf=0.95,
                pb=1.0,
            )
            body.loft(
                [cap_sec.ring(z, 16) for z in cap_sec.z],
                lambda k, _i: p_hi if k == 0 else p_dark,
                cap_start=p_hi,
                cap_end=p_dark,
            )
            for sx_s, sy_s, sz_s, sr_s in (
                (0.0, -cap_ry * 0.84, cap_h * 0.56, 0.088),
                (cap_rx * 0.74, -cap_ry * 0.38, cap_h * 0.52, 0.082),
                (-cap_rx * 0.74, -cap_ry * 0.38, cap_h * 0.52, 0.082),
                (cap_rx * 0.84, cap_ry * 0.34, cap_h * 0.44, 0.074),
                (-cap_rx * 0.84, cap_ry * 0.34, cap_h * 0.44, 0.074),
                (cap_rx * 0.46, cap_ry * 0.70, cap_h * 0.56, 0.070),
                (-cap_rx * 0.46, cap_ry * 0.70, cap_h * 0.56, 0.070),
                (0.0, cap_ry * 0.04, cap_h * 0.96, 0.092),
            ):
                body.sphere((cap_c[0] + sx_s, cap_c[1] + sy_s, cap_base_z + sz_s), sr_s, sr_s, sr_s * 0.70, p_hi, segs=8, rings=5)

    if "horse_flame" in feats:
        # Rich layered flat-tone flame mane flowing from crown down entire arched equine neck & spine
        p_fl, p_fl_in = _flame_pair(pal)
        if head_c is not None and head_s is not None:
            hz_fl = head_c[2] + 0.15 * head_s[2]
            hy_fl = head_c[1] + 0.03 * head_s[1]
        else:
            hz_fl, hy_fl = torso_top_z + 0.20, -0.10
        with _mat_slot(body, "emissive"):
            if bprof == "quad_equine" and neck_pts:
                # Lush sweeping wind-blown roaring orange-gold flame mane torrent curving UP and BACK down crown, nape & spine
                n_pl = 16
                for i in range(n_pl):
                    frac = i / (n_pl - 1)
                    if frac < 0.24:
                        u = frac / 0.24
                        fy = hy_fl * (1.0 - u) + neck_pts[-1][1] * u
                        fz = hz_fl * (1.0 - u) + (neck_pts[-1][2] + 0.04) * u
                    elif frac < 0.76:
                        u = (frac - 0.24) / 0.52
                        idx_f = u * (len(neck_pts) - 1)
                        k0 = min(len(neck_pts) - 1, int(idx_f))
                        k1 = min(len(neck_pts) - 1, k0 + 1)
                        lf = idx_f - k0
                        p_a = neck_pts[len(neck_pts) - 1 - k0]
                        p_b = neck_pts[len(neck_pts) - 1 - k1]
                        fy = p_a[1] * (1.0 - lf) + p_b[1] * lf + 0.04
                        fz = p_a[2] * (1.0 - lf) + p_b[2] * lf + 0.03
                    else:
                        u = (frac - 0.76) / 0.24
                        fy = neck_pts[0][1] + u * 0.36
                        fz = neck_pts[0][2] + 0.03 - u * 0.02
                    body.tag = "fx_a" if i % 2 == 0 else "fx_b"
                    sweep_y = 0.40 - frac * 0.04
                    sweep_z = 0.26 - frac * 0.08
                    ox_w = 0.068 * (1 if i % 3 == 1 else (-1 if i % 3 == 2 else 0))
                    r_fl = 0.088 - frac * 0.016
                    _catmull_tube(
                        body,
                        [
                            (ox_w * 0.3, fy, fz - 0.02),
                            (ox_w * 0.7, fy + sweep_y * 0.34, fz + sweep_z * 0.55),
                            (ox_w * 1.0, fy + sweep_y * 0.72, fz + sweep_z * 0.90),
                            (ox_w * 0.6, fy + sweep_y, fz + sweep_z),
                        ],
                        [(r_fl, r_fl * 0.80), (r_fl * 0.92, r_fl * 0.74), (r_fl * 0.52, r_fl * 0.42), (0.008, 0.008)],
                        segs=7,
                        samples=3,
                        pal_fn=p_fl if i % 2 == 0 else p_fl_in,
                        cap_start=p_fl,
                        cap_end=p_fl_in,
                    )
                mane_y = neck_pts[len(neck_pts) // 2][1]
                mane_z = neck_pts[len(neck_pts) // 2][2]
            else:
                for i in range(7):
                    frac = i / 6.0
                    fy = hy_fl + frac * (by + 0.20)
                    fz = hz_fl * (1.0 - frac) + (torso_top_z + 0.04) * frac
                    body.tag = "fx_a" if i % 2 == 0 else "fx_b"
                    body.fur_plume(
                        (0.0, fy, fz - 0.02),
                        (0.0, fy + 0.05, fz + 0.10 - frac * 0.02),
                        (0.0, fy + 0.12, fz + 0.21 - frac * 0.04),
                        0.092 - frac * 0.020,
                        0.068 - frac * 0.015,
                        p_fl if i % 2 == 0 else p_fl_in,
                        p_fl_in if i % 2 == 0 else p_fl,
                        segs=8,
                    )
                mane_y = 0.5 * (hy_fl + by + 0.10)
                mane_z = 0.5 * (hz_fl + torso_top_z + 0.04)
            body.tag = "body"
            if bprof != "quad_equine" and "ankle_tufts" not in feats:
                for side in (1, -1):
                    for ly in (-body_r * 0.77, body_r * 1.22):
                        body.fur_plume(
                            (body_r * 0.76 * side, ly + 0.03, 0.07),
                            (body_r * 0.80 * side, ly + 0.07, 0.15),
                            (body_r * 0.86 * side, ly + 0.12, 0.22),
                            0.058,
                            0.048,
                            p_fl,
                            p_fl_in,
                            segs=7,
                        )
        _FX_CTX["flame"] = ("Body", (0.0, mane_y, mane_z), (0.0, mane_y, mane_z + 0.18))

    if "flames" in feats:
        p_fl_out, p_fl_in = _flame_pair(pal)
        with _mat_slot(body, "emissive"):
            for i, (oy, oz) in enumerate(((0.08, torso_top_z + 0.12), (0.18, torso_top_z + 0.04), (0.22, torso_mid_z))):
                body.tag = "fx_a" if i % 2 == 0 else "fx_b"
                body.fur_plume(
                    (0.0, oy, oz),
                    (0.0, oy + 0.05, oz + 0.12),
                    (0.0, oy + 0.12, oz + 0.24),
                    0.11 - i * 0.015,
                    0.075 - i * 0.01,
                    p_fl_in if i % 2 == 0 else p_fl_out,
                    p_fl_out if i % 2 == 0 else p_fl_in,
                    segs=8,
                )
        body.tag = "body"
        _FX_CTX["flame"] = ("Body", (0.0, 0.16, torso_top_z + 0.05), (0.0, 0.16, torso_top_z + 0.23))

    if "electric_spikes" in feats:
        p_spark = _pal_get(pal, "spark", "hi")
        if btype == "avian":
            # Zapdos: dramatic spiked golden neck/shoulder cape ruff framing chest & shoulders (ZERO waist toothpicks!)
            nx_e, ny_e, nz_e = _neck_target(head_c, head_s) if (head_c is not None and head_s is not None) else (0.0, -0.04, torso_top_z)
            for side in (1, -1):
                for rx_b, ry_b, rz_b, tx_e, ty_e, tz_e, p_ruff in (
                    (0.06, -0.03, -0.04, 0.24, -0.06, -0.14, p_hi),
                    (0.08, -0.01, -0.03, 0.30, 0.03, -0.07, p_main),
                    (0.07, 0.03, -0.02, 0.27, 0.14, 0.01, p_hi),
                    (0.05, 0.05, -0.01, 0.18, 0.22, 0.07, p_main),
                ):
                    _plate(
                        body,
                        [
                            (nx_e + rx_b * side, ny_e + ry_b, nz_e + rz_b + 0.03),
                            (nx_e + rx_b * side, ny_e + ry_b + 0.03, nz_e + rz_b - 0.03),
                            (nx_e + tx_e * side, ny_e + ty_e, nz_e + tz_e),
                        ],
                        (0.0, 0.018, 0.0),
                        p_ruff,
                        p_dark,
                        bevel=0.14,
                    )
            _plate(
                body,
                [
                    (nx_e - 0.055, ny_e - 0.03, nz_e - 0.03),
                    (nx_e + 0.055, ny_e - 0.03, nz_e - 0.03),
                    (nx_e, ny_e - 0.10, nz_e - 0.20),
                ],
                (0.0, 0.018, 0.0),
                p_hi,
                p_dark,
                bevel=0.14,
            )
            _FX_CTX["electric"] = ("Body", (0.0, ny_e, torso_top_z), (0.0, ny_e, torso_top_z + 0.18))
        elif btype == "quadruped":
            # Jolteon: crisp short spiky yellow rump & flank fur tufts hugging haunches (ZERO sideways toothpicks!)
            y_r = back_y if back_y is not None else (body_r * 1.15)
            with _mat_slot(body, "matte"):
                for s_idx, (ox, oy_r, oz_r, dx_t, dy_t, dz_t) in enumerate((
                    (0.00, y_r + 0.04, torso_top_z - 0.02, 0.00, 0.18, 0.11),
                    (body_r * 0.56, y_r, torso_top_z - 0.04, 0.07, 0.16, 0.08),
                    (-body_r * 0.56, y_r, torso_top_z - 0.04, -0.07, 0.16, 0.08),
                    (body_r * 0.68, y_r * 0.65, torso_mid_z + 0.04, 0.09, 0.14, 0.04),
                    (-body_r * 0.68, y_r * 0.65, torso_mid_z + 0.04, -0.09, 0.14, 0.04),
                )):
                    body.tag = "fx_a" if s_idx % 2 == 0 else "fx_b"
                    _plate(
                        body,
                        [
                            (ox - 0.036, oy_r - 0.02, oz_r + 0.028),
                            (ox + 0.036, oy_r - 0.02, oz_r - 0.028),
                            (ox + dx_t, oy_r + dy_t, oz_r + dz_t),
                        ],
                        (0.0, 0.022, 0.0),
                        p_main,
                        p_spark,
                        bevel=0.14,
                    )
            body.tag = "body"
            _FX_CTX["electric"] = ("Body", (0.0, y_r + 0.04, torso_top_z), (0.0, y_r + 0.18, torso_top_z + 0.12))
        else:
            # Electabuzz: fuzzy spiky cheek-tuft & shoulder fur puffs hugging contour (ZERO floating toothpicks!)
            with _mat_slot(body, "matte"):
                for side in (1, -1):
                    body.tag = "fx_a" if side > 0 else "fx_b"
                    for oz_s, dy_s, dx_s in ((torso_top_z - 0.03, 0.06, 0.07), (torso_top_z - 0.10, 0.08, 0.09)):
                        _plate(
                            body,
                            [
                                (body_r * 0.72 * side, 0.01, oz_s + 0.03),
                                (body_r * 0.74 * side, 0.03, oz_s - 0.03),
                                ((body_r * 0.86 + dx_s) * side, dy_s, oz_s + 0.02),
                            ],
                            (0.0, 0.018, 0.0),
                            p_main,
                            p_spark,
                            bevel=0.14,
                        )
                if head_c is not None and head_s is not None:
                    hx_e, hy_e, hz_e = head_c
                    sx_e, sy_e, sz_e = head_s
                    body.tag = "head"
                    for side in (1, -1):
                        _plate(
                            body,
                            [
                                (hx_e + 0.135 * sx_e * side, hy_e + 0.01 * sy_e, hz_e - 0.02 * sz_e),
                                (hx_e + 0.140 * sx_e * side, hy_e + 0.03 * sy_e, hz_e - 0.09 * sz_e),
                                (hx_e + 0.235 * sx_e * side, hy_e + 0.06 * sy_e, hz_e - 0.05 * sz_e),
                            ],
                            (0.0, 0.016, 0.0),
                            p_main,
                            p_spark,
                            bevel=0.14,
                        )
            body.tag = "body"
            _FX_CTX["electric"] = ("Body", (0.0, 0.04, torso_top_z - 0.04), (0.0, 0.04, torso_top_z + 0.14))

    if "poliwag_swirl" in feats:
        # Prominent centered white belly patch + crisp bold black Archimedean spiral swirl cleanly below Joe's chin
        p_disc = _pal_light_contrast(pal, "hi", "_white")
        p_swirl = _pal_dark_contrast(pal, "swirl", "horn", "dark")
        if bprof == "biped_puff" and face_mode == "flush":
            puff_c, puff_r, _fc, _fr, _fs = _puff_flush_geom(body_r, feats, cid=cid)
            sz = puff_c[2] - puff_r[2] * 0.36
            r_disc = body_r * 0.76
            rel_z = (sz - puff_c[2]) / puff_r[2]
            sy = puff_c[1] - puff_r[1] * math.sqrt(max(0.15, 1.0 - rel_z * rel_z))
        else:
            sy = -body_r * (1.06 if bprof == "biped_puff" else 0.84)
            sz = torso_mid_z - 0.01
            r_disc = body_r * (0.76 if bprof == "biped_puff" else 0.64)
        body.sphere((0.0, sy + 0.024, sz), r_disc, 0.052, r_disc * 0.86, p_disc, segs=16, rings=7)
        sw_pts = []
        steps = 36
        for k in range(steps):
            ang = 0.25 + 2.40 * 2.0 * math.pi * k / (steps - 1)
            rad = r_disc * 0.76 * (k / (steps - 1))
            sw_pts.append(((math.cos(ang) * rad, sy - 0.030, sz + math.sin(ang) * rad * 0.86), 0.013, 0.010))
        body.limb(sw_pts, p_swirl, segs=8, cap_start=p_swirl, cap_end=p_swirl)

    if "egg_pouch" in feats:
        # Chansey front belly pocket pouch cradling a glossy oval white egg cleanly below Joe's chin
        p_egg = _pal_light_contrast(pal, "hi", "horn", "_white")
        if bprof == "biped_puff" and face_mode == "flush":
            puff_c, puff_r, _fc, _fr, _fs = _puff_flush_geom(body_r, feats, cid=cid)
            pz = puff_c[2] - puff_r[2] * 0.45
            rel_z = (pz - puff_c[2]) / puff_r[2]
            py = puff_c[1] - puff_r[1] * math.sqrt(max(0.15, 1.0 - rel_z * rel_z))
        else:
            py = -body_r * (1.04 if bprof == "biped_puff" else 0.84)
            pz = torso_mid_z - 0.05
        with _mat_slot(body, "gloss"):
            body.sphere((0.0, py - 0.018, pz + 0.025), 0.068, 0.058, 0.082, p_egg, segs=12, rings=5)
        body.sphere((0.0, py - 0.008, pz - 0.028), 0.104, 0.074, 0.052, p_dark, segs=8, rings=6)

    if "baby_pouch" in feats:
        # Kangaskhan front pouch with miniature baby Joe peeking cleanly out below chest/waist
        hc_ref = head_c if head_c is not None else (0.0, -0.05, 0.82)
        hs_ref = head_s if head_s is not None else (0.94, 0.90, 0.90)
        baby_c, baby_s, py, pz = _kangaskhan_baby_head(body_r, hc_ref, hs_ref)
        body.tag = "body"
        body.sphere((0.0, py - 0.02, pz - 0.04), 0.138, 0.088, 0.072, p_hi, segs=8, rings=6)
        for s in (1, -1):
            body.cone((0.052 * s, baby_c[1] + 0.01, baby_c[2] + 0.082), (0.088 * s, baby_c[1] + 0.02, baby_c[2] + 0.142), 0.024, p_main, segs=8)
            body.sphere((0.078 * s, baby_c[1] - 0.032, baby_c[2] - 0.088), 0.022, 0.028, 0.018, p_main, segs=8, rings=4)

    if "mime_suit" in feats:
        # Crimson glossy spherical shoulder pauldrons & chest discs (Mr. Mime)
        p_btn = _pal_get(pal, "horn", "dark", "_pink")
        with _mat_slot(body, "gloss"):
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                body.sphere((body_r * 0.96 * side, 0.0, torso_top_z + 0.02), 0.080, 0.076, 0.080, p_btn, segs=8, rings=5)
            body.tag = "body"
            body.sphere((0.0, -body_r * 0.78, torso_mid_z + 0.02), 0.044, 0.022, 0.044, p_btn, segs=8, rings=6)
            body.sphere((0.0, -body_r * 0.76, torso_mid_z - 0.09), 0.036, 0.020, 0.036, p_btn, segs=8, rings=6)

    if "star_points" in feats:
        for i in range(5):
            a = math.radians(90 + i * 72)
            body.cone((0.0, 0.06, torso_mid_z + 0.06), (math.cos(a) * 0.42, 0.06, torso_mid_z + 0.06 + math.sin(a) * 0.42), 0.090, p_main if i % 2 == 0 else p_hi, segs=6)
        body.sphere((0.0, -0.05, torso_mid_z + 0.04), 0.075, 0.045, 0.075, p_dark, segs=8, rings=6)

    if "egg_cluster" in feats:
        with _mat_slot(body, "gloss"):
            for ox, oy, oz in ((0.20, -0.05, 0.13), (-0.20, -0.05, 0.13), (0.16, 0.15, 0.12), (-0.16, 0.15, 0.12), (0.0, 0.20, 0.15)):
                body.sphere((ox, oy, oz), 0.10, 0.10, 0.13, p_hi if ox >= 0 else p_main, segs=8, rings=5)

    if "palm_crown" in feats and btype != "exeggutor":
        cz = (head_c[2] + 0.16 * head_s[2]) if (head_c is not None and head_s is not None) else (torso_top_z + 0.16)
        with _mat_slot(body, "matte"):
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
                    (0.0, 0.0, 0.022),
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
    spine: list | None = None,
    bprof: str = "",
    torso_sec: core.Sec | None = None,
    face_mode: str = "cowl",
    cid: str = "",
):
    """Flush surface-hugging anatomical details (curved tiger stripes, contoured belly plates, beveled chitin ridges)."""
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    body.tag = "body"

    if btype == "quadruped" and y_chest is not None and y_rump is not None:
        if "bulb_back" in feats and "flower_back" in feats:
            # Ivysaur: iconic dark teal diamond-shaped spots on shoulders & haunches
            with _mat_slot(body, "matte"):
                for side in (1, -1):
                    for sy_sp, sz_sp, rx_sp in ((y_chest + body_r * 0.55, torso_mid_z + body_r * 0.35, 0.048), (y_rump - body_r * 0.52, torso_mid_z + body_r * 0.28, 0.054)):
                        body.octa((body_r * 0.94 * side, sy_sp, sz_sp), 0.024, rx_sp, rx_sp * 0.85, p_dark)
        if cid.startswith(("nidoranf", "nidorina")):
            # NidoranF / Nidorina: signature darker blue-teal spots on flanks & hindquarters
            with _mat_slot(body, "matte"):
                for side in (1, -1):
                    for sy_sp, sz_sp, rx_sp, rz_sp in (
                        (y_chest + (y_rump - y_chest) * 0.44, torso_mid_z + body_r * 0.32, 0.044, 0.036),
                        (y_rump - body_r * 0.36, torso_mid_z + body_r * 0.26, 0.056, 0.048),
                        (y_rump - body_r * 0.24, torso_mid_z - body_r * 0.14, 0.042, 0.036),
                    ):
                        body.sphere((body_r * 0.94 * side, sy_sp, sz_sp), 0.020, rx_sp, rz_sp, p_dark, segs=8, rings=5)
        if "tiger_stripes" in feats:
            # Crisp bold black tiger stripes wrapping smoothly across orange quadruped back, flanks & shoulders
            p_str = _pal_dark_contrast(pal, "dark")
            with _mat_slot(body, "matte"):
                for frac in (0.18, 0.38, 0.58, 0.78):
                    sy = y_chest + (y_rump - y_chest) * frac
                    if spine:
                        rx_b = body_r * (0.90 if abs(frac - 0.5) > 0.1 else 0.76)
                        rz_b = body_r * (0.86 if abs(frac - 0.5) > 0.1 else 0.74)
                        for k_s in range(len(spine) - 1):
                            if spine[k_s][0] <= sy <= spine[k_s + 1][0]:
                                t_s = (sy - spine[k_s][0]) / max(1e-5, spine[k_s + 1][0] - spine[k_s][0])
                                rx_b = spine[k_s][2] * (1.0 - t_s) + spine[k_s + 1][2] * t_s
                                rz_b = spine[k_s][3] * (1.0 - t_s) + spine[k_s + 1][3] * t_s
                                break
                    else:
                        rx_b = body_r * (0.86 if abs(frac - 0.5) < 0.1 else 0.90)
                        rz_b = rx_b
                    pts_s = []
                    for k in range(11):
                        ang = math.radians(-120 + 240 * k / 10.0)
                        tap = 0.52 + 0.48 * math.sin(math.pi * k / 10.0)
                        pts_s.append(((math.sin(ang) * rx_b * 1.02, sy, torso_mid_z + math.cos(ang) * rz_b * 1.02), 0.022 * tap, 0.022 * tap))
                    body.limb(pts_s, p_str, segs=8, cap_start=p_str, cap_end=p_str, smooth_path=False)

    elif btype in ("biped", "humanoid"):
        if "tiger_stripes" in feats:
            # Electabuzz-style sleek flush black lightning-bolt chest chevron & shoulder bands
            p_str = _pal_dark_contrast(pal, "dark")
            for bz, zig_a in ((torso_mid_z + 0.08, 0.028), (torso_mid_z - 0.04, 0.024)):
                pts_s = []
                for k in range(11):
                    ang = math.radians(-68 + 136 * k / 10.0)
                    zig = zig_a if k % 2 else -zig_a
                    tap = 0.65 + 0.35 * math.sin(math.pi * k / 10.0)
                    pts_s.append(((math.sin(ang) * body_r * 0.91, -math.cos(ang) * body_r * 0.87, bz + zig), 0.017 * tap, 0.017 * tap))
                body.limb(pts_s, p_str, segs=8, cap_start=p_str, cap_end=p_str, smooth_path=False)
            # Central vertical lightning bolt flash linking chest bands
            body.limb(
                [
                    ((0.02, -body_r * 0.87, torso_mid_z + 0.12), 0.016, 0.014),
                    ((-0.03, -body_r * 0.89, torso_mid_z + 0.02), 0.018, 0.014),
                    ((0.03, -body_r * 0.88, torso_mid_z - 0.08), 0.016, 0.014),
                ],
                p_str,
                segs=7,
                cap_start=p_str,
                cap_end=p_str,
                smooth_path=False,
            )

        if "nidoqueen_armor" in feats:
            # Nidoqueen: sleek tapered cream pectoral armor shields fitted cleanly to upper chest
            p_arm = _pal_light_contrast(pal, "cream", "hi", "_white")
            with _mat_slot(body, "matte"):
                for side in (1, -1):
                    _plate(
                        body,
                        [
                            (body_r * 0.08 * side, -body_r * 0.80, torso_top_z - 0.13),
                            (body_r * 0.60 * side, -body_r * 0.56, torso_top_z - 0.09),
                            (body_r * 0.64 * side, -body_r * 0.52, torso_top_z - 0.01),
                            (body_r * 0.14 * side, -body_r * 0.72, torso_top_z - 0.02),
                        ],
                        (0.0, -0.016, 0.0),
                        p_arm,
                        p_arm,
                        bevel=0.22,
                    )
        elif "nidoking_armor" in feats:
            # Nidoking: cream chest/abdominal panel seamlessly integrated via biped_pal (zero protruding sticker!)
            pass
        elif "kadabra_armor" in feats:
            # Kadabra: sleek fitted brown pectoral/shoulder armor breastplate + crisp crimson chevron belly waves
            p_arm = _pal_get(pal, "armor", "dark")
            p_wave = "_red"
            with _mat_slot(body, "matte"):
                _plate(
                    body,
                    [
                        (-body_r * 0.84, -body_r * 0.44, torso_top_z - 0.01),
                        (body_r * 0.84, -body_r * 0.44, torso_top_z - 0.01),
                        (body_r * 0.66, -body_r * 0.72, torso_mid_z + 0.05),
                        (0.0, -body_r * 0.84, torso_mid_z - 0.04),
                        (-body_r * 0.66, -body_r * 0.72, torso_mid_z + 0.05),
                    ],
                    (0.0, -0.026, 0.0),
                    p_arm,
                    p_dark,
                    bevel=0.22,
                )
                for side in (1, -1):
                    _plate(
                        body,
                        [
                            (body_r * 0.56 * side, -body_r * 0.20, torso_top_z + 0.01),
                            (body_r * 0.90 * side, -body_r * 0.08, torso_top_z - 0.03),
                            (body_r * 0.84 * side, body_r * 0.46, torso_top_z - 0.02),
                            (body_r * 0.50 * side, body_r * 0.44, torso_top_z + 0.02),
                        ],
                        (0.0, 0.0, 0.022),
                        p_arm,
                        p_dark,
                        bevel=0.18,
                    )
            for wz_k in (torso_mid_z - 0.08, torso_mid_z - 0.14):
                body.limb(
                    [
                        ((-body_r * 0.44, -body_r * 0.50, wz_k), 0.014, 0.014),
                        ((-body_r * 0.18, -body_r * 0.60, wz_k - 0.016), 0.014, 0.014),
                        ((0.0, -body_r * 0.62, wz_k + 0.012), 0.014, 0.014),
                        ((body_r * 0.18, -body_r * 0.60, wz_k - 0.016), 0.014, 0.014),
                        ((body_r * 0.44, -body_r * 0.50, wz_k), 0.014, 0.014),
                    ],
                    p_wave,
                    segs=6,
                    smooth_path=False,
                )
        elif "sandshrew_carapace" in feats:
            # Sandshrew: sculpted faceted yellow brick-scale armor plates across back/flanks (cream belly integrated via biped_pal)
            p_car = _pal_get(pal, "main")
            p_seam = _pal_get(pal, "dark")
            for r_i, (cz_r, w_r, ph_r) in enumerate((
                (torso_mid_z - 0.09, 0.90, 0.068),
                (torso_mid_z + 0.01, 0.92, 0.072),
                (torso_top_z - 0.04, 0.78, 0.062),
            )):
                n_tiles = 6
                ang_span = 196.0
                ang_step = ang_span / n_tiles
                ang_off = (ang_step * 0.45) if (r_i % 2 == 1) else 0.0
                for t_i in range(n_tiles):
                    a0 = math.radians(-98.0 + t_i * ang_step + ang_off * 0.4 + 4.0)
                    a1 = math.radians(-98.0 + (t_i + 1) * ang_step + ang_off * 0.4 - 4.0)
                    if abs(a0) > math.radians(104) and abs(a1) > math.radians(104):
                        continue
                    am = 0.5 * (a0 + a1)
                    nx_t, ny_t = math.sin(am), math.cos(am)
                    rad_t = body_r * w_r
                    cy_c = 0.02
                    _plate(
                        body,
                        [
                            (math.sin(a0) * rad_t, math.cos(a0) * rad_t + cy_c, cz_r - ph_r * 0.46),
                            (math.sin(a1) * rad_t, math.cos(a1) * rad_t + cy_c, cz_r - ph_r * 0.46),
                            (math.sin(a1) * rad_t * 0.97, math.cos(a1) * rad_t * 0.97 + cy_c, cz_r + ph_r * 0.46),
                            (math.sin(a0) * rad_t * 0.97, math.cos(a0) * rad_t * 0.97 + cy_c, cz_r + ph_r * 0.46),
                        ],
                        (nx_t * 0.022, ny_t * 0.022, 0.004),
                        p_car,
                        p_seam,
                        bevel=0.18,
                    )
        elif "belly_plates" in feats and bprof != "biped_puff" and "arms_four" not in feats and bprof != "kabutops" and "tiger_stripes" not in feats:
            z_b0 = float(torso_sec.z[0]) + 0.02 if torso_sec is not None else (torso_mid_z - 0.14)
            z_b1 = float(torso_sec.z[-2]) - 0.01 if (torso_sec is not None and len(torso_sec.z) >= 3) else torso_top_z
            if cid.startswith(("wartortle", "charmeleon", "sandslash", "slowbro")):
                # Seamlessly integrated directly into torso_sec loft panels via biped_pal (no clunky protruding front plate)
                pass
            else:
                _add_tapered_belly_patch(
                    body,
                    z_b0,
                    z_b1,
                    lambda z_u: torso_sec.front_y(0.0, z_u) if torso_sec is not None else -body_r * 0.80,
                    body_r * (0.64 if bprof == "biped_kaiju" else 0.56),
                    p_hi,
                    scute_lines=False,
                    pal_line=p_dark,
                )

        if "shaggy_ape" in feats:
            # Shaggy spherical furball tufts breaking up Mankey/Primeape silhouette (clear of front face/snout!)
            p_fur = _pal_get(pal, "main")
            with _mat_slot(body, "matte"):
                if bprof == "biped_ape_sphere":
                    for i in range(16):
                        a = math.radians(i * 22.5 + 11.25)
                        ca, sa = math.cos(a), math.sin(a)
                        if sa < -0.26 and abs(ca) < 0.74:
                            continue
                        fz = torso_mid_z + (0.11 if i % 3 == 0 else (-0.08 if i % 3 == 1 else 0.01))
                        body.fur_plume(
                            (ca * body_r * 0.94, sa * body_r * 0.86, fz),
                            (ca * body_r * 1.32, sa * body_r * 1.22, fz + 0.05),
                            (ca * body_r * 1.54, sa * body_r * 1.38, fz + 0.12),
                            0.112,
                            0.076,
                            p_fur,
                            p_hi,
                            segs=7,
                        )
                    for i in range(8):
                        a = math.radians(i * 45.0 + 22.5)
                        ca, sa = math.cos(a), math.sin(a)
                        if sa < -0.22 and abs(ca) < 0.76:
                            continue
                        body.fur_plume(
                            (ca * body_r * 0.78, sa * body_r * 0.72, torso_mid_z + body_r * 0.54),
                            (ca * body_r * 1.12, sa * body_r * 1.02, torso_mid_z + body_r * 0.78),
                            (ca * body_r * 1.30, sa * body_r * 1.16, torso_mid_z + body_r * 0.94),
                            0.094,
                            0.064,
                            p_fur,
                            p_hi,
                            segs=7,
                        )
                    # Top crown & under-chin shaggy fur spikes
                    for ox_f, dz_f in ((0.0, 1.0), (0.08, 0.92), (-0.08, 0.92)):
                        body.fur_plume(
                            (ox_f, 0.03, torso_mid_z + body_r * 0.92),
                            (ox_f * 1.3, 0.05, torso_mid_z + body_r * 1.24 * dz_f),
                            (ox_f * 1.6, 0.08, torso_mid_z + body_r * 1.42 * dz_f),
                            0.095,
                            0.064,
                            p_fur,
                            p_hi,
                            segs=7,
                        )
                elif cid.startswith("venonat"):
                    # Venonat: shaggier fuzzy deep-violet furball tufts erupting around entire outer sphere + tucked tan paws!
                    puff_c_v, puff_r_v, _fcv, _frv, _fsv = _puff_flush_geom(body_r, feats, cid=cid)
                    vx, vy, vz = puff_c_v
                    rx_v, ry_v, rz_v = puff_r_v
                    for ring_z, rad_sc, n_t, tilt_z in (
                        (-0.48, 0.88, 12, -0.06),
                        (-0.14, 0.99, 14, 0.02),
                        (0.24, 0.96, 12, 0.08),
                        (0.62, 0.76, 10, 0.14),
                    ):
                        for i_v in range(n_t):
                            a = math.radians(i_v * (360.0 / n_t) + ring_z * 28.0)
                            ca, sa = math.cos(a), math.sin(a)
                            # Keep front face completely clear of fur spikes
                            if sa < -0.24 and abs(ca) < 0.78:
                                continue
                            bx_v = vx + ca * rx_v * rad_sc * 0.86
                            by_v = vy + sa * ry_v * rad_sc * 0.86
                            bz_v = vz + ring_z * rz_v
                            body.fur_plume(
                                (bx_v, by_v, bz_v),
                                (bx_v + ca * 0.072, by_v + sa * 0.072, bz_v + tilt_z * 0.5),
                                (bx_v + ca * 0.145, by_v + sa * 0.145, bz_v + tilt_z),
                                0.078,
                                0.056,
                                p_fur,
                                p_main,
                                segs=6,
                            )
                    # Cute tucked 3-fingered tan/brown forepaws strictly below Joe's chin
                    p_paw_v = _pal_get(pal, "dark", "horn")
                    for side in (1, -1):
                        px_v = vx + rx_v * 0.44 * side
                        py_v = vy - ry_v * 0.84
                        pz_v = vz - rz_v * 0.52
                        body.sphere((px_v, py_v, pz_v), 0.044, 0.044, 0.036, p_paw_v, segs=8, rings=5)
                        for f_dx in (-0.016, 0.0, 0.016):
                            body.cone((px_v + f_dx, py_v - 0.02, pz_v), (px_v + f_dx * 1.2, py_v - 0.054, pz_v - 0.014), 0.012, p_paw_v, segs=6)
                else:
                    for i in range(10):
                        a = math.radians(i * 36.0 + 18.0)
                        ca, sa = math.cos(a), math.sin(a)
                        if abs(ca) < 0.35 and sa < -0.5:
                            continue
                        fz = torso_mid_z + (0.04 if i % 2 == 0 else -0.05)
                        body.fur_plume(
                            (ca * body_r * 0.78, sa * body_r * 0.72, fz),
                            (ca * body_r * 1.12, sa * body_r * 1.04, fz + 0.03),
                            (ca * body_r * 1.28, sa * body_r * 1.18, fz + 0.08),
                            0.095,
                            0.068,
                            p_fur,
                            p_hi,
                            segs=7,
                        )

        if "boulder_arms" in feats:
            # Craggy faceted granite rock plates over Graveler's boulder torso (clear of front face when flush!)
            with _mat_slot(body, "matte"):
                plates_b = (
                    (body_r * 0.92, -body_r * 0.16, torso_mid_z + 0.04, 0.11, 0.10, 0.10),
                    (-body_r * 0.92, -body_r * 0.16, torso_mid_z + 0.04, 0.11, 0.10, 0.10),
                    (0.0, body_r * 0.86, torso_mid_z + 0.08, 0.16, 0.10, 0.14),
                    (body_r * 0.52, body_r * 0.62, torso_top_z + 0.02, 0.12, 0.10, 0.10),
                    (-body_r * 0.52, body_r * 0.62, torso_top_z + 0.02, 0.12, 0.10, 0.10),
                ) if bprof == "biped_boulder" else (
                    (0.0, -body_r * 0.72, torso_mid_z + 0.04, 0.11, 0.06, 0.09),
                    (body_r * 0.62, -body_r * 0.36, torso_mid_z - 0.02, 0.10, 0.09, 0.09),
                    (-body_r * 0.62, -body_r * 0.36, torso_mid_z - 0.02, 0.10, 0.09, 0.09),
                    (0.0, body_r * 0.68, torso_mid_z + 0.06, 0.14, 0.08, 0.12),
                )
                for ox, oy_r, oz_r, sx_r, sy_r, sz_r in plates_b:
                    body.octa((ox, oy_r, oz_r), sx_r, sy_r, sz_r, p_dark if oy_r > 0 else p_hi)

    elif btype == "insect" and "mound_base" not in feats:
        # Glossy chitinous dorsal carapace ridge bands wrapping thorax & abdomen
        with _mat_slot(body, "gloss"):
            for frac in (0.25, 0.52, 0.78):
                cz = torso_mid_z + (torso_top_z - torso_mid_z) * (frac - 0.40)
                pts_c = [
                    ((math.sin(math.radians(-65 + 130 * k / 6.0)) * body_r * 0.86, math.cos(math.radians(-65 + 130 * k / 6.0)) * body_r * 0.84, cz), 0.016, 0.014)
                    for k in range(7)
                ]
                body.limb(pts_c, p_dark, segs=8, cap_start=p_dark, cap_end=p_dark, smooth_path=False)

    elif btype == "shell" and "mound_base" not in feats:
        # Glossy ribbed shell rim & dorsal ridge bands
        with _mat_slot(body, "gloss"):
            for frac in (0.25, 0.65):
                cz = torso_mid_z + (torso_top_z - torso_mid_z) * (frac - 0.35)
                pts_c = [
                    ((math.sin(math.radians(-65 + 130 * k / 6.0)) * body_r * 0.86, math.cos(math.radians(-65 + 130 * k / 6.0)) * body_r * 0.84, cz), 0.016, 0.014)
                    for k in range(7)
                ]
                body.limb(pts_c, p_hi, segs=8, cap_start=p_hi, cap_end=p_hi, smooth_path=False)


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
    """High-res sculpted wrist-cuffed hand with palm, opposable thumb, and 3 articulated finger/glossy claw tips."""
    wx, wy, wz = wr
    # 1) Beveled wrist cuff ring
    body.limb(
        [
            ((wx - 0.008 * side, wy + 0.014, wz + 0.006), radius * 1.14, radius * 1.14),
            ((wx, wy, wz), radius * 1.24, radius * 1.20),
            ((wx + 0.008 * side, wy - 0.012, wz - 0.006), radius * 1.05, radius * 1.05),
        ],
        pal_cuff,
        segs=8,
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
        segs=8,
        cap_start=pal_hand,
        cap_end=pal_hand,
        smooth_path=False,
    )
    # 3) Opposable thumb on inner (-side) palm edge
    th_base = (p1[0] - radius * 0.92 * side, p1[1] + radius * 0.10, p1[2] + radius * 0.24)
    th_mid = (p1[0] - radius * 1.26 * side, p1[1] - radius * 0.28, p1[2] + radius * 0.20)
    th_tip = (p1[0] - radius * 1.50 * side, p1[1] - radius * 0.60, p1[2] + radius * 0.10)
    body.limb(
        [(th_base, radius * 0.42, radius * 0.42), (th_mid, radius * 0.34, radius * 0.34)],
        pal_hand,
        segs=8,
        cap_end=pal_hand,
    )
    with _mat_slot(body, "gloss" if has_claws else None):
        body.limb(
            [(th_mid, radius * 0.32, radius * 0.32), (th_tip, radius * (0.09 if has_claws else 0.24), radius * (0.09 if has_claws else 0.24))],
            pal_tip if has_claws else pal_hand,
            segs=8,
            cap_end=pal_tip if has_claws else pal_hand,
        )
    # 4) Three articulated fingers (with glossy tapered claw tips when clawed or knuckle pads on heavy fists)
    for idx, off in enumerate((-0.68, 0.0, 0.68)):
        fx = p2[0] + off * radius * 0.68
        fy = p2[1] - radius * 0.15
        fz = p2[2] + (0.14 if idx == 1 else -0.06) * radius
        mid_f = (fx + 0.008 * side, fy - radius * 0.62, fz - radius * 0.26)
        tip_f = (fx + 0.012 * side, fy - radius * (1.20 if has_claws else 0.96), fz - radius * (0.58 if has_claws else 0.44))
        body.limb(
            [
                ((fx, fy, fz), radius * 0.36, radius * 0.36),
                (mid_f, radius * 0.30, radius * 0.30),
            ],
            pal_hand,
            segs=8,
            cap_end=pal_hand,
        )
        with _mat_slot(body, "gloss" if has_claws else None):
            body.limb(
                [
                    (mid_f, radius * 0.28, radius * 0.28),
                    (tip_f, radius * (0.08 if has_claws else 0.22), radius * (0.08 if has_claws else 0.22)),
                ],
                pal_tip if (has_claws or is_heavy) else pal_hand,
                segs=8,
                cap_end=pal_tip if (has_claws or is_heavy) else pal_hand,
            )


def _add_arms(body: core.Part, pal: dict[str, str], shoulder_x: float, shoulder_z: float, feats: set[str], bprof: str = "", btype: str = "", cid: str = ""):
    """2-segment 14-seg articulated arms with muscular deltoid sockets and sculpted hands/weapons."""
    if "no_arms" in feats:
        return
    p_main = _pal_get(pal, "main", "primary", "body")
    p_main = _pal_get(pal, "main", "primary", "body")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly", "main")
    p_horn = _pal_get(pal, "horn", "cream", "claw")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = (shoulder_x * 0.84 * side, 0.0, shoulder_z)

        if "haunter_hands" in feats:
            # Detached floating 3-fingered clawed ghost hands hovering cleanly beside torso (zero arm tubes!)
            is_hg = bprof == "haunter_ghost"
            wr = ((shoulder_x + (0.14 if is_hg else 0.19)) * side, -0.22 if is_hg else -0.15, shoulder_z - (0.04 if is_hg else 0.04))
            body.limb(
                [
                    ((wr[0] - 0.018 * side, wr[1] + 0.06, wr[2] + 0.01), 0.032 if is_hg else 0.026, 0.032 if is_hg else 0.026),
                    (wr, 0.058 if is_hg else 0.048, 0.054 if is_hg else 0.044),
                ],
                p_dark,
                segs=8,
                cap_start=p_dark,
            )
            _add_sculpted_hand(body, wr, side, 0.056 if is_hg else 0.044, p_dark, p_main, p_hi, is_heavy=is_hg, has_claws=True)

        elif "arms_lance" in feats:
            # Beedrill twin big glossy ivory cone lance-drills angled cleanly forward on slender jointed arms
            p_lance = _pal_light_contrast(pal, "horn", "hi", "_white")
            el = ((shoulder_x + 0.11) * side, -0.03, shoulder_z - 0.04)
            wr = ((shoulder_x + 0.14) * side, -0.15, shoulder_z - 0.03)
            body.sphere(sh, 0.044, 0.044, 0.044, p_main, segs=8, rings=6)
            body.limb([(sh, 0.034, 0.034), (el, 0.028, 0.028), (wr, 0.032, 0.032)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
            body.sphere(wr, 0.046, 0.046, 0.046, p_dark, segs=8, rings=6)
            with _mat_slot(body, "gloss"):
                body.cone(wr, ((shoulder_x + 0.12) * side, -0.50, shoulder_z - 0.11), 0.076, p_lance, segs=12)

        elif "arms_leek" in feats:
            # Farfetch'd plump layered feathered duck wing-arms holding a lush crisp green-and-white spring onion leek
            p_wing = _pal_get(pal, "wing", "hi", "main")
            p_leek = _pal_get(pal, "leek", "leaf", "hi", "_green")
            p_bulb = _pal_get(pal, "wing", "horn", "_white")
            el = ((shoulder_x + 0.15) * side, 0.00, shoulder_z - 0.01)
            wr = ((shoulder_x + 0.22) * side, -0.14, shoulder_z - 0.04)
            body.sphere(sh, 0.056, 0.052, 0.052, p_main, segs=8, rings=6)
            body.limb([(sh, 0.050, 0.044), (el, 0.044, 0.038), (wr, 0.034, 0.028)], p_main, segs=8, cap_start=p_main, cap_end=p_wing, smooth_path=False)
            # Layered scalloped wing plumage blades
            _plate(
                body,
                [
                    sh,
                    el,
                    ((shoulder_x + 0.26) * side, -0.08, shoulder_z - 0.02),
                    ((shoulder_x + 0.21) * side, 0.10, shoulder_z - 0.14),
                    (shoulder_x * 0.72 * side, 0.10, shoulder_z - 0.14),
                ],
                (0.0, 0.020, -0.008),
                p_main,
                p_wing,
                bevel=0.16,
            )
            for idx_f, dz_f in enumerate((-0.02, -0.055, -0.095)):
                _plate(
                    body,
                    [
                        ((shoulder_x + 0.14) * side, -0.01, shoulder_z - 0.02),
                        ((shoulder_x + 0.265 + idx_f * 0.010) * side, -0.05 + idx_f * 0.045, shoulder_z + dz_f),
                        ((shoulder_x + 0.17) * side, 0.05 + idx_f * 0.025, shoulder_z + dz_f - 0.045),
                    ],
                    (0.0, 0.014, 0.0),
                    p_wing if idx_f == 1 else p_main,
                    p_dark,
                    bevel=0.14,
                )
            if side == 1:
                b_pt = ((shoulder_x + 0.16) * side, -0.18, shoulder_z - 0.16)
                mid_l = ((shoulder_x + 0.23) * side, -0.22, shoulder_z + 0.08)
                t_pt = ((shoulder_x + 0.27) * side, -0.28, shoulder_z + 0.24)
                body.limb([(b_pt, 0.032, 0.032), (wr, 0.026, 0.026)], p_bulb, segs=8, cap_start=p_bulb)
                with _mat_slot(body, "matte"):
                    body.limb([(wr, 0.024, 0.024), (mid_l, 0.022, 0.022), (t_pt, 0.018, 0.018)], p_leek, segs=8, cap_end=p_leek)
                    for ox_l, dz_l, dy_l in ((-0.048, 0.16, -0.05), (0.0, 0.19, -0.03), (0.048, 0.15, -0.04)):
                        _plate(
                            body,
                            [
                                mid_l,
                                (t_pt[0] + ox_l * 0.4, t_pt[1] - 0.01, t_pt[2] + 0.02),
                                (t_pt[0] + ox_l, t_pt[1] + dy_l, t_pt[2] + dz_l),
                                (t_pt[0] + ox_l * 0.2, t_pt[1] + 0.03, t_pt[2] + dz_l * 0.55),
                            ],
                            (0.0, 0.014, 0.0),
                            p_leek,
                            p_dark,
                            bevel=0.14,
                        )

        elif "arms_pendulum" in feats:
            # Hypno arms + gleaming metallic swinging ring pendulum
            p_pend = _pal_get(pal, "hi", "horn", "_gold")
            el = ((shoulder_x + 0.11) * side, -0.01, shoulder_z - 0.07)
            wr = ((shoulder_x + 0.16) * side, -0.17, shoulder_z - 0.01)
            body.sphere(sh, 0.058, 0.056, 0.056, p_main, segs=8, rings=6)
            body.limb([(sh, 0.050, 0.050), (el, 0.042, 0.042), (wr, 0.038, 0.038)], p_main, segs=8, cap_start=p_main, cap_end=p_main, smooth_path=False)
            _add_sculpted_hand(body, wr, side, 0.035, p_hi, p_main, p_horn, is_heavy=False, has_claws=False)
            if side == 1:
                cord_bot = (wr[0] + 0.02, wr[1] - 0.04, wr[2] - 0.22)
                with _mat_slot(body, "metal"):
                    body.limb([((wr[0] + 0.01, wr[1] - 0.03, wr[2] - 0.01), 0.006, 0.006), (cord_bot, 0.006, 0.006)], p_pend, segs=8)
                    ring_pts = []
                    for k in range(21):
                        a = 2.0 * math.pi * k / 20.0
                        ring_pts.append(((cord_bot[0] + math.cos(a) * 0.054, cord_bot[1], cord_bot[2] - 0.054 + math.sin(a) * 0.054), 0.011, 0.011))
                    body.limb(ring_pts, p_pend, segs=7, smooth_path=False)

        elif "spring_limbs" in feats:
            # Hitmonlee spring-coiled brown arms
            el = ((shoulder_x + 0.11) * side, 0.01, shoulder_z - 0.05)
            wr = ((shoulder_x + 0.18) * side, -0.14, shoulder_z - 0.03)
            body.sphere(sh, 0.056, 0.054, 0.054, p_main, segs=8, rings=6)
            body.limb([(sh, 0.048, 0.048), (el, 0.038, 0.038)], p_main, segs=8, cap_start=p_main)
            for i in range(6):
                frac = i / 5.0
                px = el[0] * (1.0 - frac) + wr[0] * frac
                py = el[1] * (1.0 - frac) + wr[1] * frac
                pz = el[2] * (1.0 - frac) + wr[2] * frac
                rad = 0.045 if i % 2 == 0 else 0.028
                body.sphere((px, py, pz), rad, rad, rad, p_main if i % 2 == 0 else p_dark, segs=9, rings=5)
            _add_sculpted_hand(body, wr, side, 0.034, p_hi, p_main, p_horn, is_heavy=False, has_claws=False)

        elif "arms_boxing" in feats:
            is_chan = btype == "humanoid"
            is_wrath = cid.startswith("poliwrath")
            p_arm_b = p_hi if is_chan else p_main
            p_glove = _pal_get(pal, "glove") if "glove" in pal else (p_dark if is_chan else (p_hi if "poliwag_swirl" in feats else p_dark))
            p_cuff = p_horn if is_chan else (p_main if ("poliwag_swirl" in feats and "glove" not in pal) else p_hi)
            out_x = shoulder_x * (1.10 if is_wrath else (1.04 if bprof == "biped_puff" else 1.0))
            el = ((out_x + (0.11 if is_wrath else 0.08)) * side, -0.02 if is_wrath else 0.00, shoulder_z - (0.06 if is_wrath else 0.07))
            wr = ((out_x + (0.16 if is_wrath else 0.13)) * side, -0.17 if is_wrath else -0.15, shoulder_z - 0.01)
            body.sphere(sh, 0.082 if is_wrath else 0.066, 0.078 if is_wrath else 0.064, 0.078 if is_wrath else 0.064, p_main if is_chan else p_arm_b, segs=9, rings=6)
            r_arm = 0.064 if is_wrath else 0.050
            body.limb([(sh, r_arm, r_arm), (el, r_arm * 0.88, r_arm * 0.88), (wr, r_arm * 0.84, r_arm * 0.84)], p_arm_b, segs=9, cap_start=p_arm_b, smooth_path=False)
            body.limb([(wr, r_arm * 1.12, r_arm * 1.12), (((out_x + (0.17 if is_wrath else 0.14)) * side, -0.19 if is_wrath else -0.17, shoulder_z - 0.01), r_arm * 1.06, r_arm * 1.06)], p_cuff, segs=9)
            glove_c = ((out_x + (0.18 if is_wrath else 0.15)) * side, -0.24 if is_wrath else -0.22, shoulder_z - 0.01)
            g_r = 0.112 if is_wrath else 0.098
            body.limb(
                [
                    (((out_x + (0.17 if is_wrath else 0.14)) * side, -0.19 if is_wrath else -0.17, shoulder_z - 0.01), g_r * 0.72, g_r * 0.68),
                    (glove_c, g_r, g_r * 0.92),
                    (((out_x + (0.19 if is_wrath else 0.16)) * side, -0.31 if is_wrath else -0.29, shoulder_z - 0.02), g_r * 0.74, g_r * 0.66),
                ],
                p_glove,
                segs=11,
                cap_start=p_glove,
                cap_end=p_glove,
                smooth_path=False,
            )
            # Chunky sculpted boxing mitten thumb & wrist cuff
            body.sphere(((out_x + (0.11 if is_wrath else 0.09)) * side, -0.24 if is_wrath else -0.22, shoulder_z + 0.045), g_r * 0.42, g_r * 0.56, g_r * 0.42, p_glove, segs=8, rings=6)

        elif "arms_pincer" in feats:
            is_paras_p = cid.startswith("parasjoe")
            el = ((shoulder_x + 0.12) * side, -0.02, shoulder_z + 0.02)
            wr = ((shoulder_x + 0.18) * side, -0.14, shoulder_z + 0.08)
            body.sphere(sh, 0.060, 0.058, 0.058, p_main, segs=8, rings=6)
            body.limb([(sh, 0.052, 0.052), (el, 0.045, 0.045), (wr, 0.048, 0.048)], p_main, segs=8, cap_start=p_main, smooth_path=False)
            body.limb([(el, 0.052, 0.052), (wr, 0.056, 0.056)], p_main if is_paras_p else p_dark, segs=8)
            with _mat_slot(body, "gloss"):
                body.cone(wr, ((shoulder_x + 0.28) * side, -0.28, shoulder_z + 0.16), 0.060 if is_paras_p else 0.056, p_main if is_paras_p else p_hi, segs=8)
                body.cone(wr, ((shoulder_x + 0.25) * side, -0.28, shoulder_z + 0.04), 0.046 if is_paras_p else 0.044, p_main if is_paras_p else p_dark, segs=8)
                body.cone(((shoulder_x + 0.22) * side, -0.20, shoulder_z + 0.12), ((shoulder_x + 0.21) * side, -0.21, shoulder_z + 0.08), 0.015, p_horn, segs=8)

        elif "arms_scythe" in feats or bprof == "kabutops":
            if bprof == "kabutops":
                # Sleek armored mantis upper arm + MASSIVE sweeping curved glossy ivory scythe blade replacing forearm
                el = ((shoulder_x + 0.08) * side, 0.03, shoulder_z - 0.09)
                wr = ((shoulder_x + 0.13) * side, -0.07, shoulder_z - 0.12)
                body.sphere(sh, 0.048, 0.046, 0.046, p_main, segs=8, rings=6)
                body.limb([(sh, 0.038, 0.038), (el, 0.030, 0.030), (wr, 0.034, 0.034)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                body.sphere(wr, 0.044, 0.044, 0.044, p_dark, segs=8, rings=6)
                with _mat_slot(body, "gloss"):
                    # Double-faceted sweeping scythe curve with beveled ridge spine
                    scythe_rings = [
                        [
                            (wr[0] - 0.014 * side, wr[1] + 0.01, wr[2] + 0.025),
                            (wr[0] + 0.018 * side, wr[1] - 0.02, wr[2] + 0.032),
                            (wr[0] + 0.014 * side, wr[1] - 0.04, wr[2] - 0.025),
                            (wr[0] - 0.016 * side, wr[1] - 0.01, wr[2] - 0.022),
                        ],
                        [
                            ((shoulder_x + 0.17) * side, -0.18, shoulder_z - 0.10),
                            ((shoulder_x + 0.22) * side, -0.22, shoulder_z - 0.08),
                            ((shoulder_x + 0.19) * side, -0.25, shoulder_z - 0.17),
                            ((shoulder_x + 0.15) * side, -0.20, shoulder_z - 0.16),
                        ],
                        [
                            ((shoulder_x + 0.15) * side, -0.35, shoulder_z - 0.22),
                            ((shoulder_x + 0.19) * side, -0.38, shoulder_z - 0.21),
                            ((shoulder_x + 0.15) * side, -0.41, shoulder_z - 0.30),
                            ((shoulder_x + 0.13) * side, -0.36, shoulder_z - 0.28),
                        ],
                        [
                            ((shoulder_x + 0.09) * side, -0.46, shoulder_z - 0.38),
                            ((shoulder_x + 0.11) * side, -0.47, shoulder_z - 0.38),
                            ((shoulder_x + 0.09) * side, -0.48, shoulder_z - 0.42),
                            ((shoulder_x + 0.08) * side, -0.46, shoulder_z - 0.40),
                        ],
                    ]
                    body.loft(scythe_rings, lambda k, i: p_dark if i == 0 else p_horn, closed=True, cap_start=p_dark, cap_end=p_horn)
            else:
                el = ((shoulder_x + 0.12) * side, -0.02, shoulder_z + 0.02)
                wr = ((shoulder_x + 0.18) * side, -0.12, shoulder_z - 0.04)
                body.sphere(sh, 0.056, 0.054, 0.054, p_main, segs=8, rings=6)
                body.limb([(sh, 0.048, 0.048), (el, 0.042, 0.042), (wr, 0.040, 0.040)], p_main, segs=8, cap_start=p_main, smooth_path=False)
                body.sphere(wr, 0.046, 0.046, 0.046, p_dark, segs=8, rings=6)
                with _mat_slot(body, "gloss"):
                    _plate(
                        body,
                        [
                            wr,
                            ((shoulder_x + 0.27) * side, -0.22, shoulder_z - 0.10),
                            ((shoulder_x + 0.22) * side, -0.37, shoulder_z - 0.25),
                            ((shoulder_x + 0.16) * side, -0.20, shoulder_z - 0.16),
                        ],
                        (0.018 * side, 0.0, 0.0),
                        p_horn,
                        p_dark,
                    )

        elif "sandslash_claws" in feats:
            # Heroic bent combat arm + ENORMOUS sweeping curved glossy ivory twin digging claws on each forearm (Sandslash)
            el = ((shoulder_x + 0.07) * side, 0.02, shoulder_z - 0.09)
            wr = ((shoulder_x + 0.11) * side, -0.11, shoulder_z - 0.14)
            body.sphere(sh, 0.056, 0.054, 0.054, p_main, segs=8, rings=6)
            body.limb(
                [
                    (sh, 0.048, 0.048),
                    (((sh[0] + el[0]) * 0.5, 0.01, (sh[2] + el[2]) * 0.5), 0.042, 0.042),
                    (el, 0.044, 0.044),
                    (wr, 0.042, 0.042),
                ],
                p_main,
                segs=8,
                cap_start=p_main,
                cap_end=p_main,
                smooth_path=False,
            )
            body.sphere(wr, 0.046, 0.050, 0.042, p_main, segs=8, rings=5)
            with _mat_slot(body, "gloss"):
                for off_x, len_m in ((-0.024, 1.00), (0.024, 0.92)):
                    cb = (wr[0] + off_x * side, wr[1] - 0.02, wr[2] - 0.01)
                    _catmull_tube(
                        body,
                        [
                            cb,
                            (cb[0] + 0.010 * side, cb[1] - 0.10 * len_m, cb[2] - 0.02),
                            (cb[0] + 0.004 * side, cb[1] - 0.21 * len_m, cb[2] - 0.09),
                            (cb[0] - 0.012 * side, cb[1] - 0.27 * len_m, cb[2] - 0.18),
                        ],
                        [(0.022, 0.030), (0.018, 0.026), (0.011, 0.016), (0.003, 0.004)],
                        segs=6,
                        samples=3,
                        pal_fn=p_horn,
                        cap_start=p_horn,
                        cap_end=p_horn,
                    )

        elif "arms_spoon" in feats:
            p_armor = _pal_get(pal, "armor", "dark")
            p_spoon = _pal_get(pal, "spoon", "hi", "_white")
            with _mat_slot(body, "matte"):
                body.sphere((shoulder_x * 0.90 * side, 0.0, shoulder_z + 0.015), 0.088, 0.082, 0.082, p_armor, segs=9, rings=6)
            el = ((shoulder_x + 0.12) * side, 0.00, shoulder_z - 0.08)
            wr = ((shoulder_x + 0.16) * side, -0.16, shoulder_z - 0.02)
            body.limb([(sh, 0.056, 0.056), (el, 0.048, 0.048), (wr, 0.044, 0.044)], p_main, segs=9, cap_start=p_armor, cap_end=p_armor, smooth_path=False)
            with _mat_slot(body, "matte"):
                body.rounded_belt_or_collar(wr, 0.048, 0.048, 0.030, p_armor, pal_trim=p_armor, segs=10)
            _add_sculpted_hand(body, wr, side, 0.038, p_armor, p_main, p_horn, is_heavy=False, has_claws=False)
            if side == 1:
                with _mat_slot(body, "metal"):
                    spoon_mid = ((shoulder_x + 0.21) * side, -0.25, shoulder_z + 0.09)
                    spoon_top = ((shoulder_x + 0.24) * side, -0.32, shoulder_z + 0.20)
                    body.limb([(wr, 0.015, 0.015), (spoon_mid, 0.013, 0.013), (spoon_top, 0.016, 0.016)], p_spoon, segs=8)
                    body.sphere(((shoulder_x + 0.245) * side, -0.33, shoulder_z + 0.240), 0.056, 0.026, 0.068, p_spoon, segs=12, rings=6)

        elif "bone_club" in feats:
            el = ((shoulder_x + 0.10) * side, 0.00, shoulder_z - 0.07)
            wr = ((shoulder_x + 0.15) * side, -0.14, shoulder_z - 0.03)
            body.sphere(sh, 0.058, 0.056, 0.056, p_main, segs=8, rings=6)
            body.limb([(sh, 0.050, 0.050), (el, 0.042, 0.042), (wr, 0.040, 0.040)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
            _add_sculpted_hand(body, wr, side, 0.035, p_hi, p_dark, p_horn, is_heavy=False, has_claws=True)
            if side == 1:
                with _mat_slot(body, "gloss"):
                    b_bot = ((shoulder_x + 0.12) * side, -0.10, shoulder_z - 0.11)
                    b_top = ((shoulder_x + 0.22) * side, -0.29, shoulder_z + 0.17)
                    body.cone(b_bot, b_top, 0.022, p_horn, segs=8, r_tip=0.022)
                    for ox in (-0.022, 0.022):
                        body.sphere((b_top[0] + ox, b_top[1], b_top[2] + 0.01), 0.029, 0.029, 0.029, p_horn, segs=7, rings=5)
                        body.sphere((b_bot[0] + ox, b_bot[1], b_bot[2] - 0.01), 0.025, 0.025, 0.025, p_horn, segs=7, rings=5)

        elif "boulder_arms" in feats:
            # Graveler: 2 large wide outer rocky boulder arms + 2 folded inner chest arms & fists well below Joe's chin
            with _mat_slot(body, "matte"):
                body.sphere((shoulder_x * 0.86 * side, 0.0, shoulder_z + 0.02), 0.092, 0.088, 0.088, p_main, segs=8, rings=6)
                el_out = ((shoulder_x + 0.18) * side, -0.02, shoulder_z + 0.04)
                wr_out = ((shoulder_x + 0.30) * side, -0.15, shoulder_z - 0.04)
                body.limb([(sh, 0.076, 0.076), (el_out, 0.068, 0.068), (wr_out, 0.058, 0.058)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                _add_sculpted_hand(body, wr_out, side, 0.056, p_hi, p_dark, p_horn, is_heavy=True, has_claws=False)

                # Inner folded boulder arms & chunky chest fists cleanly in front of lower boulder belly well below Joe's chin (z <= 0.24)
                in_sh = (shoulder_x * 0.72 * side, -0.18, shoulder_z - 0.21)
                in_el = (shoulder_x * 0.66 * side, -0.31, shoulder_z - 0.30)
                in_wr = (shoulder_x * 0.34 * side, -0.38, shoulder_z - 0.28)
                body.limb([(in_sh, 0.056, 0.056), (in_el, 0.050, 0.050), (in_wr, 0.046, 0.046)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                body.sphere(in_wr, 0.058, 0.052, 0.052, p_hi, segs=8, rings=6)
                body.octa((in_wr[0] - 0.015 * side, in_wr[1] - 0.025, in_wr[2]), 0.046, 0.040, 0.044, p_dark)

        elif "arms_four" in feats:
            # Machamp: 4 dynamic posed muscular arms with broad rounded deltoid caps
            arm_segs = 14
            body.sphere((shoulder_x * 0.88 * side, -0.01, shoulder_z + 0.01), 0.110, 0.102, 0.102, p_main, segs=10, rings=6)
            if side == 1:
                el1 = ((shoulder_x + 0.18) * side, -0.05, shoulder_z - 0.11)
                wr1 = ((shoulder_x + 0.28) * side, -0.25, shoulder_z - 0.14)
            else:
                el1 = ((shoulder_x + 0.20) * side, 0.01, shoulder_z - 0.09)
                wr1 = ((shoulder_x + 0.12) * side, -0.24, shoulder_z - 0.04)
            body.limb([(sh, 0.086, 0.086), (el1, 0.074, 0.074), (wr1, 0.062, 0.062)], p_main, segs=arm_segs, cap_start=p_main, cap_end=p_dark, smooth_path=False)
            _add_sculpted_hand(body, wr1, side, 0.060, p_hi, p_main, p_horn, is_heavy=True, has_claws=False)

            up_root = (shoulder_x * 0.56 * side, 0.05, shoulder_z + 0.05)
            up_sh = (shoulder_x * 0.92 * side, 0.06, shoulder_z + 0.11)
            body.sphere((shoulder_x * 0.70 * side, 0.06, shoulder_z + 0.08), 0.098, 0.092, 0.088, p_main, segs=10, rings=6)
            body.sphere(up_sh, 0.108, 0.100, 0.100, p_main, segs=10, rings=6)
            up_el = ((shoulder_x + 0.26) * side, 0.02, shoulder_z + 0.18)
            up_wr = ((shoulder_x + 0.22) * side, -0.09, shoulder_z + 0.37)
            body.limb([(up_root, 0.084, 0.084), (up_sh, 0.086, 0.086), (up_el, 0.074, 0.074), (up_wr, 0.062, 0.062)], p_main, segs=arm_segs, cap_start=p_main, cap_end=p_dark, smooth_path=False)
            _add_sculpted_hand(body, up_wr, side, 0.058, p_hi, p_main, p_horn, is_heavy=True, has_claws=False)

        else:
            if bprof == "biped_duck":
                # Psyduck: plump yellow arms raised to clutch both temples of aching head (clear of face!)
                sh_d = (shoulder_x * 0.88 * side, -0.01, shoulder_z)
                el_d = ((shoulder_x + 0.14) * side, -0.03, shoulder_z + 0.10)
                wr_d = ((shoulder_x * 0.88 + 0.03) * side, -0.06, shoulder_z + 0.24)
                body.sphere(sh_d, 0.058, 0.054, 0.054, p_main, segs=8, rings=5)
                body.limb([(sh_d, 0.052, 0.046), (el_d, 0.046, 0.038), (wr_d, 0.038, 0.028)], p_main, segs=8, cap_start=p_main, cap_end=p_main, smooth_path=False)
                for f_off in (-0.016, 0.0, 0.016):
                    body.cone((wr_d[0], wr_d[1] + f_off, wr_d[2]), (wr_d[0] - 0.034 * side, wr_d[1] + f_off - 0.010, wr_d[2] + 0.032), 0.015, p_main, segs=6, r_tip=0.004)
            elif cid.startswith("golduck"):
                # Golduck: athletic swimmer forearms + crisp cream-webbed 3-clawed flippers
                el = ((shoulder_x * 1.08 + 0.07) * side, 0.02, shoulder_z - 0.10)
                wr = ((shoulder_x * 1.12 + 0.07) * side, -0.14, shoulder_z - 0.14)
                body.sphere(sh, 0.062, 0.058, 0.058, p_main, segs=9, rings=6)
                body.limb([(sh, 0.052, 0.052), (el, 0.044, 0.044), (wr, 0.038, 0.036)], p_main, segs=9, cap_start=p_main, cap_end=p_main, smooth_path=False)
                p_web = _pal_get(pal, "horn", "bill", "hi")
                _plate(
                    body,
                    [
                        (wr[0] - 0.015 * side, wr[1] + 0.01, wr[2] + 0.018),
                        (wr[0] + 0.052 * side, wr[1] - 0.078, wr[2] - 0.016),
                        (wr[0] + 0.010 * side, wr[1] - 0.092, wr[2] - 0.040),
                        (wr[0] - 0.034 * side, wr[1] - 0.076, wr[2] - 0.024),
                    ],
                    (0.0, 0.0, 0.010),
                    p_web,
                    p_main,
                    bevel=0.14,
                )
                with _mat_slot(body, "gloss"):
                    for f_dx, f_dz in ((-0.026, -0.020), (0.008, -0.036), (0.044, -0.014)):
                        body.cone((wr[0] + f_dx * 0.4 * side, wr[1] - 0.02, wr[2] + f_dz * 0.4), (wr[0] + f_dx * 1.45 * side, wr[1] - 0.115, wr[2] + f_dz * 1.25), 0.012, p_web, segs=6)
            elif bprof == "biped_ape_sphere":
                # Mankey / Primeape: feisty bent monkey arms with bold iron shackles & rounded brown fighting mitts
                sh_a = (shoulder_x * 0.88 * side, 0.0, shoulder_z)
                el_a = ((shoulder_x + 0.11) * side, -0.01, shoulder_z + 0.03)
                wr_a = ((shoulder_x + 0.14) * side, -0.11, shoulder_z + 0.15)
                body.sphere(sh_a, 0.054, 0.052, 0.052, p_main, segs=8, rings=6)
                body.limb([(sh_a, 0.046, 0.046), (el_a, 0.040, 0.040), (wr_a, 0.036, 0.036)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                if "shackles" in feats:
                    p_shackle = _pal_dark_contrast(pal, "shackle", "dark")
                    with _mat_slot(body, "metal"):
                        body.rounded_belt_or_collar(wr_a, 0.052, 0.052, 0.038, p_shackle, pal_trim=p_shackle, segs=12)
                    mitt_c = (wr_a[0] + 0.008 * side, wr_a[1] - 0.020, wr_a[2] + 0.038)
                    body.sphere(mitt_c, 0.050, 0.052, 0.050, p_dark, segs=9, rings=6)
                    body.sphere((mitt_c[0] - 0.032 * side, mitt_c[1] - 0.015, mitt_c[2] - 0.010), 0.022, 0.022, 0.022, p_dark, segs=7, rings=5)
                else:
                    _add_sculpted_hand(body, wr_a, side, 0.036, p_dark, p_dark, p_horn, is_heavy=False, has_claws=False)
            elif bprof == "biped_puff":
                # Cute short expressive smooth puffball arms anchored cleanly on outer sphere flanks
                sh_p = (shoulder_x * 0.88 * side, -0.02, shoulder_z)
                el = ((shoulder_x * 1.04 + 0.04) * side, -0.06, shoulder_z - 0.05)
                wr = ((shoulder_x * 1.08 + 0.07) * side, -0.13, shoulder_z - 0.09)
                body.sphere(sh_p, 0.050, 0.048, 0.048, p_main, segs=10, rings=6)
                body.limb([(sh_p, 0.044, 0.044), (el, 0.038, 0.038), (wr, 0.034, 0.034)], p_main, segs=10, cap_start=p_main, cap_end=p_main, smooth_path=False)
                body.sphere(wr, 0.040, 0.046, 0.038, p_main, segs=10, rings=6)
            elif bprof == "biped_lean":
                # Natural heroic bent-elbow combat pose angled slightly downward & forward
                el = ((shoulder_x * 1.06 + 0.06) * side, 0.03, shoulder_z - 0.10)
                wr = ((shoulder_x * 1.08 + 0.05) * side, -0.11, shoulder_z - 0.16)
                body.sphere(sh, 0.054, 0.052, 0.052, p_main, segs=8, rings=6)
                body.limb([(sh, 0.048, 0.048), (el, 0.040, 0.040), (wr, 0.034, 0.034)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                _add_sculpted_hand(body, wr, side, 0.035, p_hi, p_dark, p_horn, is_heavy=False, has_claws=("arms_claw" in feats))
            elif bprof == "biped_kaiju":
                # Muscular heroic bent-elbow combat pose angled slightly downward & forward
                el = ((shoulder_x * 1.06 + 0.08) * side, 0.03, shoulder_z - 0.11)
                wr = ((shoulder_x * 1.10 + 0.07) * side, -0.13, shoulder_z - 0.17)
                body.sphere(sh, 0.090, 0.086, 0.086, p_main, segs=9, rings=6)
                body.limb([(sh, 0.078, 0.074), (el, 0.064, 0.062), (wr, 0.052, 0.050)], p_main, segs=9, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                _add_sculpted_hand(body, wr, side, 0.048, p_hi, p_dark, p_horn, is_heavy=True, has_claws=("arms_claw" in feats))
            elif cid.startswith("meowth"):
                # Sleeker slender cream feline arms + slim dark brown cat paws
                el = ((shoulder_x * 1.04 + 0.04) * side, 0.01, shoulder_z - 0.08)
                wr = ((shoulder_x * 1.02 + 0.04) * side, -0.11, shoulder_z - 0.15)
                body.sphere(sh, 0.044, 0.042, 0.042, p_main, segs=8, rings=6)
                body.limb([(sh, 0.036, 0.036), (el, 0.030, 0.030), (wr, 0.025, 0.025)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                _add_sculpted_hand(body, wr, side, 0.028, p_dark, p_dark, p_horn, is_heavy=False, has_claws=False)
            elif cid.startswith("machoke"):
                # Machoke: clean muscular deltoids, sculpted biceps/forearms & bold crimson Machoke arm stripes!
                el = ((shoulder_x * 1.08 + 0.10) * side, 0.01, shoulder_z - 0.11)
                wr = ((shoulder_x * 1.10 + 0.09) * side, -0.14, shoulder_z - 0.17)
                body.sphere((shoulder_x * 0.92 * side, -0.01, shoulder_z + 0.01), 0.098, 0.092, 0.092, p_main, segs=10, rings=6)
                body.limb([(sh, 0.078, 0.078), (el, 0.066, 0.066), (wr, 0.056, 0.054)], p_main, segs=10, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                if "stripe" in pal:
                    # Dual sculpted crimson arm stripes embedded cleanly along outer-front deltoid -> bicep -> forearm
                    for dy_s, dx_f in ((-0.026, 0.90), (0.014, 1.00)):
                        body.limb(
                            [
                                ((sh[0] + 0.066 * dx_f * side, sh[1] + dy_s, sh[2] + 0.022), 0.016, 0.016),
                                ((el[0] + 0.056 * dx_f * side, el[1] + dy_s, el[2] + 0.008), 0.016, 0.016),
                                ((wr[0] + 0.046 * dx_f * side, wr[1] + dy_s, wr[2] + 0.008), 0.013, 0.013),
                            ],
                            "stripe",
                            segs=7,
                            cap_start="stripe",
                            cap_end="stripe",
                        )
                _add_sculpted_hand(body, wr, side, 0.054, p_hi, p_main, p_horn, is_heavy=True, has_claws=False)
            elif cid.startswith("machop"):
                # Machop: clean athletic sculpted shoulders, lean muscular arms & 5-finger hands
                el = ((shoulder_x * 1.06 + 0.07) * side, 0.01, shoulder_z - 0.09)
                wr = ((shoulder_x * 1.08 + 0.06) * side, -0.12, shoulder_z - 0.15)
                body.sphere((shoulder_x * 0.90 * side, -0.01, shoulder_z + 0.01), 0.072, 0.068, 0.068, p_main, segs=9, rings=6)
                body.limb([(sh, 0.060, 0.060), (el, 0.050, 0.050), (wr, 0.042, 0.042)], p_main, segs=9, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                _add_sculpted_hand(body, wr, side, 0.042, p_hi, p_main, p_horn, is_heavy=False, has_claws=False)
            elif cid.startswith("charmeleon"):
                # Broader arched red lizard shoulders & sturdy clawed forelimbs
                el = ((shoulder_x * 1.06 + 0.06) * side, 0.02, shoulder_z - 0.10)
                wr = ((shoulder_x * 1.06 + 0.06) * side, -0.13, shoulder_z - 0.16)
                body.sphere(sh, 0.074, 0.070, 0.070, p_main, segs=9, rings=6)
                body.limb([(sh, 0.062, 0.060), (el, 0.050, 0.048), (wr, 0.042, 0.040)], p_main, segs=9, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                _add_sculpted_hand(body, wr, side, 0.040, p_main, p_dark, p_horn, is_heavy=False, has_claws=True)
            else:
                el = ((shoulder_x * 1.05 + 0.05) * side, 0.02, shoulder_z - 0.09)
                wr = ((shoulder_x * 1.06 + 0.04) * side, -0.10, shoulder_z - 0.15)
                body.sphere(sh, 0.062, 0.060, 0.060, p_main, segs=8, rings=6)
                body.limb([(sh, 0.056, 0.054), (el, 0.046, 0.046), (wr, 0.038, 0.038)], p_main, segs=8, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                if "shackles" in feats:
                    p_shackle = _pal_dark_contrast(pal, "shackle", "dark")
                    with _mat_slot(body, "matte"):
                        body.rounded_belt_or_collar(wr, 0.048, 0.048, 0.028, p_shackle, pal_trim=p_shackle, segs=10)
                _add_sculpted_hand(body, wr, side, 0.036, p_hi, p_dark, p_horn, is_heavy=False, has_claws=("arms_claw" in feats))


# --------------------------------------------------------------------------------------
# Specialized Canonical Gen 1 Body Builders & Shared Geometry Contracts
# --------------------------------------------------------------------------------------
def _pokeball_geom(body_r: float, head_c: tuple[float, float, float]) -> tuple[tuple[float, float, float], float]:
    orb_r = body_r * 1.18
    torso_z = max(orb_r + 0.02, head_c[2] - 0.04)
    return (0.0, 0.04, torso_z), orb_r


def _magnet_geom(body_r: float, head_c: tuple[float, float, float], feats: set[str]) -> tuple[tuple[float, float, float], float]:
    is_trio = bool(feats & {"triple_magnet", "multi_heads"})
    torso_z = head_c[2] - 0.01 if is_trio else max(0.38, head_c[2] - 0.04)
    r_sph = body_r * (0.93 if is_trio else 1.05)
    return (0.0, 0.04, torso_z), r_sph


def _orb_body_geom(body_r: float, head_c: tuple[float, float, float]) -> tuple[tuple[float, float, float], float]:
    torso_z = max(0.38, head_c[2] - 0.06)
    orb_r = body_r * 1.12
    return (0.0, 0.03, torso_z), orb_r


def _twin_mine_geom(body_r: float, torso_z: float) -> tuple[tuple[float, float, float], float]:
    sec_r = body_r * 0.72
    sec_c = (-body_r * 1.50, 0.04, torso_z - 0.05)
    return sec_c, sec_r


def _slowbro_shellder_geom(body_d: float, hip_z: float = 0.28) -> tuple[tuple[float, float, float], float, float]:
    """Return `(shellder_center, shellder_radius, yaw_rad)` for Slowbro's huge tail-clamped Shellder."""
    base_z = hip_z + 0.06
    sh_c = ((body_d / 0.88) * 1.38, body_d + 0.18, base_z + 0.09)
    sh_r = 0.195
    yaw_rad = math.radians(42.0)
    return sh_c, sh_r, yaw_rad


def _radish_bulb_geom(body_r: float) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
    """Unified single-sphere bulb center & radii for Oddish/Gloom/Vileplume."""
    return (0.0, 0.01, 0.16 + body_r * 1.02), (body_r * 1.15, body_r * 1.08, body_r * 1.10)


def _puff_flush_geom(
    body_r: float,
    feats: set[str],
    cid: str = "",
) -> tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], tuple[float, float]]:
    """Return `(puff_c, puff_r, face_c, face_r, face_scale)` for unified single-sphere flush puffballs."""
    if "shaggy_ape" in feats and "no_arms" not in feats:
        # Mankey / Primeape: plump round shaggy pig-monkey sphere raised cleanly on muscular legs
        puff_c = (0.0, 0.01, 0.23 + body_r * 0.96)
        puff_r = (body_r * 1.24, body_r * 1.12, body_r * 1.10)
        return puff_c, puff_r, puff_c, puff_r, (0.70, 0.68)
    if "boulder_arms" in feats:
        # Graveler: chunky wide craggy granite boulder sphere
        puff_c = (0.0, 0.01, 0.14 + body_r * 1.02)
        puff_r = (body_r * 1.22, body_r * 1.12, body_r * 1.06)
        return puff_c, puff_r, puff_c, puff_r, (0.72, 0.68)
    if cid.startswith("wigglytuff"):
        puff_c = (0.0, 0.01, 0.10 + body_r * 1.26)
        puff_r = (body_r * 1.06, body_r * 0.98, body_r * 1.40)
        face_c = (0.0, puff_c[1], puff_c[2] + puff_r[2] * 0.30)
        face_r = (puff_r[0] * 0.92, puff_r[1] * 0.99, puff_r[2] * 0.66)
        return puff_c, puff_r, face_c, face_r, (0.64, 0.54)
    puff_c = (0.0, 0.01, 0.12 + body_r * 1.08)
    if cid.startswith("poliwrath"):
        puff_r = (body_r * 1.24, body_r * 1.08, body_r * 1.12)
    else:
        puff_r = (body_r * 1.14, body_r * 1.06, body_r * 1.16)
    if "poliwag_swirl" in feats:
        face_c = (0.0, puff_c[1], puff_c[2] + puff_r[2] * 0.34)
        face_r = (puff_r[0] * 0.88, puff_r[1] * 0.99, puff_r[2] * 0.64)
        face_scale = (0.60, 0.50)
    elif feats & {"egg_pouch", "belly_plates"}:
        face_c = (0.0, puff_c[1], puff_c[2] + puff_r[2] * 0.26)
        face_r = (puff_r[0] * 0.94, puff_r[1] * 0.99, puff_r[2] * 0.72)
        face_scale = (0.64, 0.54)
    else:
        face_c = puff_c
        face_r = puff_r
        face_scale = (0.76, 0.74)
    return puff_c, puff_r, face_c, face_r, face_scale


def _kabuto_flush_face_geom(body_r: float) -> tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float]]:
    """Return `(face_center, face_radii, face_scale)` tucked cleanly under Kabuto's front visor arch."""
    return (0.0, -body_r * 0.66, 0.205), (0.140, 0.130, 0.102), (0.72, 0.68)


def _kangaskhan_baby_head(
    body_r: float,
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
) -> tuple[tuple[float, float, float], tuple[float, float, float], float, float]:
    """Return Kangaskhan pouch baby Joe (head_center, head_scale, pouch_y, pouch_z)."""
    hip_z = 0.28
    _nx, _ny, nz = _neck_target(head_c, head_s)
    top_z = max(hip_z + 0.34, nz)
    pz = hip_z + (top_z - hip_z) * 0.30
    py = -body_r * 0.95
    baby_c = (0.0, py - 0.062, pz + 0.072)
    baby_s = (0.44, 0.42, 0.44)
    return (baby_c, baby_s, py, pz)


def _bivalve_core_geom(body_r: float, head_c: tuple[float, float, float], feats: set[str]) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
    if "spiked_bivalve" in feats:
        cz = max(0.35, head_c[2] - 0.12)
        return (0.0, 0.04, cz), (body_r * 0.80, body_r * 0.76, body_r * 0.96)
    cz = max(0.32, head_c[2] - 0.16)
    return (0.0, 0.04, cz), (body_r * 0.94, body_r * 0.86, body_r * 0.88)


def _haunter_geom(body_r: float) -> tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], tuple[float, float]]:
    """Return `(body_c, body_r_xyz, face_c, face_r_xyz, face_scale)` for unified Haunter ghost body."""
    body_c = (0.0, 0.02, 0.48)
    body_rx = body_r * 1.24
    body_ry = body_r * 1.04
    body_rz = body_r * 0.96
    face_c = (0.0, 0.02, 0.49)
    face_r = (body_rx * 0.96, body_ry * 0.98, body_rz * 0.94)
    return body_c, (body_rx, body_ry, body_rz), face_c, face_r, (0.72, 0.70)


def _jellyfish_bell_geom(
    body_r: float,
    head_c: tuple[float, float, float],
    feats: set[str],
) -> tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], tuple[float, float, float], tuple[float, float], bool]:
    """Return `(bell_c, bell_r_xyz, face_c, face_r_xyz, face_scale, is_cruel)` for unified jellyfish dome."""
    is_cruel = bool("horn" in feats or body_r >= 0.26)
    bell_rx = body_r * (1.28 if is_cruel else 1.14)
    bell_ry = body_r * (1.14 if is_cruel else 1.04)
    bell_rz = body_r * (0.98 if is_cruel else 1.24)
    bell_c = (0.0, 0.03, max(0.56, head_c[2]) if not is_cruel else max(0.58, head_c[2]))
    face_c = (0.0, bell_c[1] - (0.016 if is_cruel else 0.0), bell_c[2] - bell_rz * (0.18 if is_cruel else 0.18))
    face_r = (bell_rx * (0.96 if is_cruel else 0.92), bell_ry * (1.07 if is_cruel else 0.98), bell_rz * (0.84 if is_cruel else 0.76))
    face_scale = (0.62, 0.58) if is_cruel else (0.68, 0.64)
    return bell_c, (bell_rx, bell_ry, bell_rz), face_c, face_r, face_scale, is_cruel


def _tangela_core_geom(body_r: float, head_c: tuple[float, float, float]) -> tuple[tuple[float, float, float], tuple[float, float, float]]:
    cz = max(0.35, head_c[2] - 0.05)
    return (0.0, 0.04, cz), (body_r * 0.92, body_r * 0.88, body_r * 0.92)


def _pitcher_flush_geom(body_r: float, feats: set[str]):
    """Return `(pitch_c, pitch_r, lip_z, face_c, face_r, face_scale, is_vic)` for Victreebel/Weepinbell."""
    is_vic = bool("tail_leaf" in feats or body_r >= 0.26)
    if is_vic:
        pitch_c = (0.0, 0.02, 0.42)
        pitch_r = (body_r * 1.08, body_r * 1.04, 0.31)
        lip_z = 0.65
        face_c = (0.0, pitch_c[1] - 0.012, 0.53)
        face_r = (pitch_r[0] * 0.94, pitch_r[1] * 0.96, 0.175)
        return pitch_c, pitch_r, lip_z, face_c, face_r, (0.66, 0.60), True
    # Weepinbell: Joe's flush face on upper golden bell dome cleanly ABOVE a forward-angled gaping oval pitcher mouth!
    pitch_c = (0.0, 0.02, 0.39)
    pitch_r = (body_r * 1.02, body_r * 1.00, 0.27)
    lip_z = pitch_c[2] + pitch_r[2] - 0.02
    face_c = (0.0, pitch_c[1] - 0.010, 0.49)
    face_r = (pitch_r[0] * 0.94, pitch_r[1] * 0.96, 0.165)
    return pitch_c, pitch_r, lip_z, face_c, face_r, (0.64, 0.58), False


def _blob_flush_geom(body_r: float):
    """Return `(dome_c, dome_r, face_c, face_r, face_scale)` for Grimer/Muk flush sludge mounds."""
    is_muk = body_r >= 0.25
    dome_c = (0.0, 0.01, 0.14 + body_r * (0.56 if is_muk else 0.52))
    dome_r = (body_r * 1.18, body_r * 1.08, body_r * 0.94)
    face_c = (0.0, dome_c[1], dome_c[2] + dome_r[2] * 0.15)
    face_r = (dome_r[0] * 0.96, dome_r[1] * 0.98, dome_r[2] * 0.82)
    return dome_c, dome_r, face_c, face_r, (0.68, 0.64)


def _spring_torso_flush_geom(body_r: float, head_c: tuple[float, float, float], head_s: tuple[float, float, float]):
    """Return `(crown_z, face_c, face_r, face_scale)` for Hitmonlee's headless almond torso."""
    crown_z = max(0.86, head_c[2] + 0.12 * head_s[2])
    face_c = (0.0, 0.00, 0.70)
    face_r = (body_r * 1.04, body_r * 0.90, 0.20)
    return crown_z, face_c, face_r, (0.68, 0.64)


def _stag_torso_flush_geom(body_r: float, head_c: tuple[float, float, float], head_s: tuple[float, float, float]):
    """Return `(crown_z, face_c, face_r, face_scale)` for Pinsir's wide armored beetle dome."""
    crown_z = max(0.70, head_c[2] + 0.07 * head_s[2])
    face_c = (0.0, -0.01, 0.53)
    face_r = (body_r * 1.06, body_r * 0.94, 0.205)
    return crown_z, face_c, face_r, (0.66, 0.60)


def _cocoon_flush_geom(body_r: float, feats: set[str]):
    """Return `(face_c, face_r, face_scale, is_kakuna)` for Metapod/Kakuna flush pupae."""
    is_kakuna = bool(feats & {"wasp_body", "tail_spike"})
    if is_kakuna:
        return (0.0, -0.02, 0.68), (body_r * 0.88, body_r * 0.84, 0.150), (0.64, 0.58), True
    return (0.0, -0.04, 0.50), (body_r * 0.84, body_r * 0.82, 0.145), (0.64, 0.60), False


def _diglett_flush_geom(body_r: float) -> tuple[tuple[float, float, float], tuple[float, float, float], tuple[float, float]]:
    """Return `(face_c, face_r, face_scale)` for short, plump, rounded-dome Diglett/Dugtrio moles."""
    rx = max(0.155, body_r * 0.80)
    ry = max(0.148, body_r * 0.76)
    rz = max(0.160, body_r * 0.82)
    face_c = (0.0, 0.01, 0.22)
    return face_c, (rx, ry, rz), (0.72, 0.66)


def _exeggutor_sub_heads(
    head_c: tuple[float, float, float],
    head_s: tuple[float, float, float],
) -> tuple[tuple[int, str, tuple[float, float, float], tuple[float, float, float]], ...]:
    """Return left & right coconut heads (index, bone_tag, head_center, head_scale) for Exeggutor's triad."""
    hx, hy, hz = head_c
    return (
        (1, "arm_l", (hx + 0.195, hy + 0.068, hz - 0.024), (0.66, 0.64, 0.66)),
        (2, "arm_r", (hx - 0.195, hy + 0.068, hz - 0.024), (0.66, 0.64, 0.66)),
    )


def _exeggcute_eggs() -> tuple[tuple[str, tuple[float, float, float], tuple[float, float, float], bool, bool], ...]:
    """Return `(tag, center, radius_xyz, has_face, is_cracked_yolk)` for Exeggcute's 6-egg cluster (all 6 Joe-faced)."""
    return (
        ("body", (0.00, -0.09, 0.145), (0.114, 0.106, 0.155), True, False),
        ("arm_l", (0.235, -0.06, 0.135), (0.102, 0.098, 0.140), True, False),
        ("arm_r", (-0.235, -0.06, 0.135), (0.102, 0.098, 0.140), True, False),
        ("leg_l", (0.145, 0.115, 0.255), (0.102, 0.098, 0.140), True, False),
        ("leg_r", (-0.145, 0.115, 0.255), (0.102, 0.098, 0.140), True, False),
        ("tail", (0.00, 0.145, 0.370), (0.110, 0.104, 0.145), True, True),
    )


def _dugtrio_sub_heads() -> tuple[tuple[int, str, tuple[float, float, float], tuple[float, float, float]], ...]:
    """Return staggered flanking plump mole domes (index, bone_tag, dome_center, dome_radii) for Dugtriojoe."""
    return (
        (1, "arm_l", (0.245, -0.045, 0.205), (0.156, 0.146, 0.175)),
        (2, "arm_r", (-0.248, -0.018, 0.258), (0.164, 0.154, 0.192)),
    )


def _multi_neck_sub_heads(
    feats: set[str],
) -> tuple[tuple[int, str, tuple[float, float, float], tuple[float, float, float], tuple[float, float, float]], ...]:
    """Return flanking heads (index, bone_tag, head_center, head_scale, neck_base) for Doduojoe/Dodriojoe."""
    if "triple_neck_heads" in feats:
        return (
            (1, "arm_l", (0.265, -0.06, 0.76), (0.64, 0.62, 0.64), (0.095, -0.03, 0.46)),
            (2, "arm_r", (-0.265, -0.06, 0.78), (0.64, 0.62, 0.64), (-0.095, -0.03, 0.46)),
        )
    if "multi_neck_heads" in feats:
        return (
            (1, "arm_r", (-0.155, -0.04, 0.75), (0.70, 0.68, 0.70), (-0.065, -0.03, 0.45)),
        )
    return ()


def _build_diglett(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Rugged multi-layered rock-soil mound + short, plump, rounded-dome brown mole(s) with flush Joe faces."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "horn", "main")
    is_trio = "multi_heads" in feats

    # Rugged rocky matte dirt & stone mound base at Z=0
    body.tag = "root"
    mw = 0.50 if is_trio else max(0.28, body_r * 1.42)
    md = 0.34 if is_trio else max(0.26, body_r * 1.30)
    mound_y = -0.01 if is_trio else 0.02
    with _mat_slot(body, "matte"):
        mound_sec = core.Sec(
            [
                (0.00, mound_y, mw, md, mw),
                (0.06, mound_y, mw * 0.86, md * 0.84, mw * 0.86),
                (0.12, mound_y - 0.01, mw * 0.66, md * 0.64, mw * 0.66),
            ],
            pf=0.90,
            pb=0.98,
        )
        body.loft([mound_sec.ring(z, 12) for z in mound_sec.z], p_dark, cap_start=p_dark, cap_end=p_dark)
        n_clods = 16 if is_trio else 10
        for i in range(n_clods):
            a = 2.0 * math.pi * i / n_clods + 0.20
            r_scale = 0.72 + 0.16 * (i % 3) * 0.5
            cx = math.cos(a) * mw * r_scale
            cy = mound_y + math.sin(a) * md * r_scale
            clod_r = 0.072 if i % 2 == 0 else 0.054
            body.octa((cx, cy, 0.048 + 0.024 * (i % 2)), clod_r, clod_r * 0.88, clod_r * 0.76, p_dark)

    def add_plump_mole_dome(tag: str, ctr: tuple[float, float, float], rads: tuple[float, float, float]):
        mx, my, mz = ctr
        rx, ry, rz = rads
        body.tag = tag
        z_bot = 0.04
        mole_sec = core.Sec(
            [
                (z_bot, my, rx * 1.04, ry * 1.02, ry * 1.04),
                (mz - rz * 0.35, my, rx * 1.02, ry * 1.00, ry * 1.02),
                (mz, my, rx, ry, ry * 1.02),
                (mz + rz * 0.56, my + 0.004, rx * 0.82, ry * 0.80, ry * 0.82),
                (mz + rz * 0.86, my + 0.008, rx * 0.50, ry * 0.48, ry * 0.50),
                (mz + rz * 1.00, my + 0.010, rx * 0.20, ry * 0.20, ry * 0.20),
            ],
            pf=0.96,
            pb=1.0,
        )
        body.loft(
            [[Vector((p.x + mx, p.y, p.z)) for p in mole_sec.ring(z, 16)] for z in mole_sec.z],
            lambda k, _i: p_hi if k >= 4 else p_main,
            cap_start=p_main,
            cap_end=p_hi,
        )

    fc, fr, _fs = _diglett_flush_geom(body_r)
    if is_trio:
        fc = (0.0, 0.015, 0.248)
        fr = (fr[0] * 1.04, fr[1] * 1.02, fr[2] * 1.10)
    add_plump_mole_dome("body", fc, fr)

    if is_trio:
        for _idx, sub_tag, sub_c, sub_r in _dugtrio_sub_heads():
            add_plump_mole_dome(sub_tag, sub_c, sub_r)


def _build_exeggutor(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Tall gracefully tapered palm trunk + flared palm roots + 3 nestled Joe coconuts + 7-frond tropical canopy."""
    p_trunk = _pal_get(pal, "main", "bark", "primary")
    p_bark_soft = "_bark_soft"
    p_leaf = _pal_get(pal, "leaf", "dark", "_green")
    p_leaf_dk = _pal_get(pal, "dark", "leaf", "_green")
    p_toe = _pal_get(pal, "hi", "horn", "main")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)

    hip_z = 0.22
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.165 * side
        body.sphere((lx * 0.78, 0.01, hip_z + 0.02), 0.118, 0.118, 0.106, p_trunk, segs=8, rings=5)
        body.limb(
            [((lx * 0.78, 0.01, hip_z + 0.02), 0.116, 0.118), ((lx, -0.02, 0.055), 0.098, 0.104)],
            p_trunk,
            segs=8,
            cap_start=p_trunk,
            cap_end=p_trunk,
        )
        _add_arched_paw(body, lx, -0.058, 0.148, 0.184, 0.060, p_trunk, pal_claw=p_toe, claw_count=2)

    body.tag = "body"
    trunk_top = max(hip_z + 0.38, nz - 0.024)
    n_seg = 9
    rings = []
    for k in range(n_seg + 1):
        t = k / n_seg
        z = (hip_z - 0.07) * (1.0 - t) + trunk_top * t
        if k == n_seg:
            rx_s = max(0.112, body_r * 0.64)
            ry_s = max(0.096, body_r * 0.56)
        else:
            taper = 1.28 * (1.0 - t) + 0.78 * t - 0.10 * math.sin(math.pi * t)
            r_seg = body_r * taper + (0.012 if k % 2 else 0.0)
            rx_s = r_seg
            ry_s = r_seg * 0.94
        y_off = 0.02 * (1.0 - t) + ny * t - 0.015 * math.sin(math.pi * t)
        rings.append(core.ellipse_ring(0.0, y_off, z, rx_s, ry_s, 16))
    with _mat_slot(body, "matte"):
        body.loft(rings, lambda k, _i: p_bark_soft if k % 2 == 0 else p_trunk, cap_start=p_bark_soft, cap_end=p_trunk)

    for _idx, sub_tag, sub_c, sub_s in _exeggutor_sub_heads(head_c, head_s):
        body.tag = sub_tag
        snx, sny, snz = _neck_target(sub_c, sub_s)
        body.limb(
            [
                ((0.04 * (1 if sub_tag == "arm_l" else -1), ny + 0.03, trunk_top - 0.06), 0.102, 0.096),
                ((snx, sny + 0.01, snz + 0.01), 0.082, 0.078),
            ],
            p_trunk,
            segs=8,
            cap_start=p_trunk,
            cap_end=p_trunk,
        )

    # Lush sweeping 7-frond arched low-poly tropical palm canopy above all 3 coconut heads
    body.tag = "head"
    cz_crown = hz + 0.155 * sz
    with _mat_slot(body, "matte"):
        for i in range(7):
            a = math.radians(i * (360.0 / 7.0) + 12.0)
            ca, sa = math.cos(a), math.sin(a)
            p_f = p_leaf if i % 2 == 0 else p_leaf_dk
            root_f = (hx + ca * 0.03, hy + 0.03 + sa * 0.03, cz_crown)
            mid1 = (hx + ca * 0.20, hy + 0.03 + sa * 0.20, cz_crown + 0.16)
            mid2 = (hx + ca * 0.42, hy + 0.03 + sa * 0.42, cz_crown + 0.17)
            tip_f = (hx + ca * 0.64, hy + 0.03 + sa * 0.64, cz_crown - 0.01)
            _plate(
                body,
                [
                    root_f,
                    (mid1[0] - sa * 0.105, mid1[1] + ca * 0.105, mid1[2]),
                    (mid2[0] - sa * 0.095, mid2[1] + ca * 0.095, mid2[2]),
                    (mid2[0] + sa * 0.095, mid2[1] - ca * 0.095, mid2[2]),
                    (mid1[0] + sa * 0.105, mid1[1] - ca * 0.105, mid1[2]),
                ],
                (0.0, 0.0, 0.024),
                p_f,
                p_leaf_dk,
                bevel=0.16,
            )
            _plate(
                body,
                [
                    (mid2[0] - sa * 0.095, mid2[1] + ca * 0.095, mid2[2]),
                    tip_f,
                    (mid2[0] + sa * 0.095, mid2[1] - ca * 0.095, mid2[2]),
                ],
                (0.0, 0.0, 0.020),
                p_f,
                p_leaf_dk,
                bevel=0.14,
            )
            body.limb([(root_f, 0.016, 0.016), (mid1, 0.014, 0.014), (mid2, 0.011, 0.011), (tip_f, 0.005, 0.005)], p_leaf_dk, segs=6)
        body.cone((hx, hy + 0.03, cz_crown), (hx, hy + 0.05, cz_crown + 0.26), 0.068, p_leaf, segs=7)


def _build_exeggcute(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Tight expressive cluster of 6 faceted glossy eggs (ALL 6 carry mini flush Joe faces + 1 cracked yolk egg)."""
    p_main = _pal_get(pal, "main", "primary")
    p_hi = _pal_get(pal, "hi", "horn", "main")
    p_crack = _pal_dark_contrast(pal, "dark", "inner")
    p_yolk = _pal_get(pal, "_gold", "hi")

    for idx, (tag, ctr, rads, _has_face, is_cracked) in enumerate(_exeggcute_eggs()):
        ex, ey, ez = ctr
        rx, ry, rz = rads
        body.tag = tag
        egg_pal = p_main if idx in (0, 2, 3) else p_hi
        with _mat_slot(body, "gloss"):
            if is_cracked:
                # Lower cracked shell cup + jagged crown rim + exposed golden yolk dome (intact front wall holds mini Joe face!)
                bot_sec = core.Sec(
                    [
                        (ez - rz * 0.96, ey, rx * 0.56, ry * 0.56, ry * 0.56),
                        (ez - rz * 0.30, ey, rx * 0.98, ry * 0.98, ry * 0.98),
                        (ez + rz * 0.22, ey, rx * 1.00, ry * 1.00, ry * 1.00),
                    ],
                    pf=0.95,
                    pb=1.0,
                )
                body.loft(
                    [[Vector((p.x + ex, p.y, p.z)) for p in bot_sec.ring(z, 12)] for z in bot_sec.z],
                    egg_pal,
                    cap_start=egg_pal,
                    cap_end=p_crack,
                )
                # Cracked zigzag rim teeth above the face window
                for k in range(6):
                    a = math.radians(k * 60 + 15)
                    body.cone(
                        (ex + math.cos(a) * rx * 0.88, ey + math.sin(a) * ry * 0.88, ez + rz * 0.20),
                        (ex + math.cos(a) * rx * 0.92, ey + math.sin(a) * ry * 0.92, ez + rz * 0.48),
                        0.028,
                        egg_pal,
                        segs=4,
                    )
                with _mat_slot(body, "matte"):
                    body.sphere((ex, ey, ez + rz * 0.30), rx * 0.68, ry * 0.68, rz * 0.50, p_yolk, segs=10, rings=5)
            else:
                egg_sec = core.Sec(
                    [
                        (ez - rz * 0.96, ey, rx * 0.52, ry * 0.52, ry * 0.52),
                        (ez - rz * 0.32, ey, rx * 0.98, ry * 0.98, ry * 0.98),
                        (ez + rz * 0.18, ey, rx * 0.94, ry * 0.94, ry * 0.94),
                        (ez + rz * 0.72, ey, rx * 0.66, ry * 0.66, ry * 0.66),
                        (ez + rz * 0.98, ey, rx * 0.22, ry * 0.22, ry * 0.22),
                    ],
                    pf=0.95,
                    pb=1.0,
                )
                body.loft(
                    [[Vector((p.x + ex, p.y, p.z)) for p in egg_sec.ring(z, 12)] for z in egg_sec.z],
                    egg_pal,
                    cap_start=egg_pal,
                    cap_end=egg_pal,
                )
        # Subtle crack lines on outer side/top flanks (strictly clear of all 6 front Joe faces)
        if idx in (1, 2, 3, 4):
            sx_c = 1.0 if ex >= 0 else -1.0
            body.limb(
                [
                    ((ex + 0.088 * sx_c, ey - 0.01, ez - 0.04), 0.006, 0.006),
                    ((ex + 0.095 * sx_c, ey + 0.02, ez - 0.01), 0.006, 0.006),
                    ((ex + 0.082 * sx_c, ey + 0.05, ez + 0.02), 0.006, 0.006),
                ],
                p_crack,
                segs=5,
                smooth_path=False,
            )


def _build_radish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str], face_mode: str = "flush"):
    """Unified single-sphere indigo bulb body on 2 stubby oval feet + Oddish/Gloom/Vileplume crown."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "horn", "_white")
    p_leaf = _pal_get(pal, "leaf", "_green", "dark")
    p_flower = _pal_get(pal, "flower", "leaf", "hi", "dark")

    hip_z = 0.14
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = body_r * 0.54 * side
        body.limb([((fx * 0.85, 0.01, hip_z + 0.04), 0.056, 0.056), ((fx, -0.02, 0.04), 0.048, 0.054)], p_main, segs=8)
        _add_arched_paw(body, fx, -0.05, 0.095, 0.140, 0.050, p_main, pal_claw=None, claw_count=0)

    body.tag = "body"
    if face_mode == "flush":
        bulb_c, bulb_r = _radish_bulb_geom(body_r)
        body.sphere(bulb_c, bulb_r[0], bulb_r[1], bulb_r[2], p_main, segs=16, rings=10)
        if feats & {"gloom_bud", "rafflesia_cap"}:
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                body.limb(
                    [
                        ((bulb_r[0] * 0.82 * side, 0.0, bulb_c[2] + 0.02), 0.042, 0.042),
                        ((bulb_r[0] * 1.24 * side, -0.08, bulb_c[2] - 0.06), 0.028, 0.028),
                    ],
                    p_main,
                    segs=8,
                    cap_end=p_main,
                )
        hx, hy, cz = 0.0, bulb_c[1], bulb_c[2] + bulb_r[2] - 0.015
        sy = 1.0
    else:
        hx, hy, hz = head_c
        sx, sy, sz = head_s
        _nx, ny, nz = _neck_target(head_c, head_s)
        mid_z = 0.5 * (hip_z + nz)
        bulb_sec = core.Sec(
            [
                (hip_z - 0.03, 0.02, body_r * 0.78, body_r * 0.74, body_r * 0.80),
                (mid_z - 0.03, 0.01, body_r * 1.05, body_r * 0.99, body_r * 1.05),
                (mid_z + 0.03, 0.00, body_r * 1.04, body_r * 0.98, body_r * 1.04),
                (max(mid_z + 0.08, nz), ny, max(0.08, body_r * 0.65), max(0.07, body_r * 0.60), max(0.08, body_r * 0.65)),
            ],
            pf=0.95,
            pb=1.0,
        )
        body.loft([bulb_sec.ring(z, 12) for z in bulb_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
        _add_neck_collar(body, head_c, head_s, body_r, p_main, p_dark, p_hi, feats)
        if feats & {"gloom_bud", "rafflesia_cap"}:
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                body.limb(
                    [((body_r * 0.88 * side, 0.0, mid_z + 0.04), 0.042, 0.042), ((body_r * 1.32 * side, -0.08, mid_z - 0.04), 0.028, 0.028)],
                    p_main,
                    segs=8,
                    cap_end=p_main,
                )
        cz = hz + 0.16 * sz

    body.tag = "head"
    if "rafflesia_cap" in feats:
        # MASSIVE sculpted crimson-and-white-spotted Rafflesia bloom wider than body with thick plump petals & central russet ring
        p_spot = _pal_light_contrast(pal, "hi", "horn", "_white")
        p_center = _pal_get(pal, "center", "dark", "hi")
        cap_y = hy + 0.025 * sy
        cap_z = cz + 0.016
        with _mat_slot(body, "matte"):
            for i in range(5):
                a = math.radians(i * 72 + 18)
                ca, sa = math.cos(a), math.sin(a)
                ra, ta = Vector((ca, sa, 0.0)), Vector((-sa, ca, 0.0))
                ctr_c = Vector((hx, cap_y, cap_z))
                petal_rings = []
                for r_d, z_d, w_d, th_d in (
                    (0.06, 0.008, 0.105, 0.036),
                    (0.26, 0.095, 0.260, 0.048),
                    (0.50, 0.075, 0.248, 0.042),
                    (0.66, -0.015, 0.138, 0.024),
                ):
                    p_mid = ctr_c + ra * r_d + Vector((0.0, 0.0, z_d))
                    petal_rings.append([
                        p_mid - ta * w_d + Vector((0.0, 0.0, th_d * 0.2)),
                        p_mid + Vector((0.0, 0.0, th_d)),
                        p_mid + ta * w_d + Vector((0.0, 0.0, th_d * 0.2)),
                        p_mid - Vector((0.0, 0.0, th_d * 0.7)),
                    ])
                body.loft(petal_rings, lambda k, _j: p_dark if k == 3 else p_flower, closed=True, cap_start=p_flower, cap_end=p_dark)
                body.sphere((hx + ca * 0.39, cap_y + sa * 0.36, cap_z + 0.114), 0.072, 0.068, 0.026, p_spot, segs=8, rings=4)
                body.sphere((hx + ca * 0.23 - sa * 0.12, cap_y + sa * 0.22 + ca * 0.11, cap_z + 0.118), 0.046, 0.044, 0.020, p_spot, segs=7, rings=4)
                body.sphere((hx + ca * 0.49 + sa * 0.11, cap_y + sa * 0.46 - ca * 0.10, cap_z + 0.090), 0.040, 0.038, 0.018, p_spot, segs=7, rings=4)
            body.sphere((hx, cap_y, cap_z + 0.105), 0.182, 0.172, 0.108, p_center, segs=14, rings=6)
            body.sphere((hx, cap_y, cap_z + 0.165), 0.112, 0.106, 0.060, p_hi, segs=12, rings=5)

    elif "gloom_bud" in feats:
        # Sharper spotted brick-red 4-lobed flower bulb + 4 broad drooping rust-orange petals + cute pale drool bead below chin corner
        p_lobe = _pal_get(pal, "flower", "hi", "dark")
        p_droop = _pal_get(pal, "hi", "flower", "leaf")
        p_spot_g = _pal_get(pal, "horn", "_white")
        with _mat_slot(body, "matte"):
            for i in range(4):
                a = math.radians(i * 90 + 45)
                ca, sa = math.cos(a), math.sin(a)
                ra, ta = Vector((ca, sa, 0.0)), Vector((-sa, ca, 0.0))
                # Large plump brick-red flower bulb lobe with cream spots
                lobe_c = (hx + ca * 0.145, hy + 0.02 + sa * 0.135, cz + 0.125)
                body.sphere(lobe_c, 0.135, 0.128, 0.118, p_lobe, segs=10, rings=6)
                body.sphere((lobe_c[0] + ca * 0.085, lobe_c[1] + sa * 0.080, lobe_c[2] + 0.028), 0.032, 0.030, 0.024, p_spot_g, segs=7, rings=4)
                body.sphere((lobe_c[0] - sa * 0.065, lobe_c[1] + ca * 0.060, lobe_c[2] + 0.055), 0.026, 0.024, 0.020, p_spot_g, segs=7, rings=4)
                # Broad drooping arched orange-rust petal curving gracefully outward & downward
                ctr_g = Vector((hx, hy + 0.02, cz + 0.01))
                p_rings = []
                for r_d, z_d, w_d, th_d in (
                    (0.04, 0.01, 0.055, 0.022),
                    (0.18, 0.06, 0.105, 0.026),
                    (0.32, 0.01, 0.085, 0.022),
                    (0.42, -0.10, 0.026, 0.012),
                ):
                    pm = ctr_g + ra * r_d + Vector((0.0, 0.0, z_d))
                    p_rings.append([
                        pm - ta * w_d + Vector((0.0, 0.0, th_d * 0.2)),
                        pm + Vector((0.0, 0.0, th_d)),
                        pm + ta * w_d + Vector((0.0, 0.0, th_d * 0.2)),
                        pm - Vector((0.0, 0.0, th_d * 0.6)),
                    ])
                body.loft(p_rings, lambda k, _j: p_flower if k >= 2 else p_droop, closed=True, cap_start=p_droop, cap_end=p_flower)
            body.sphere((hx, hy + 0.02, cz + 0.175), 0.095, 0.092, 0.072, p_hi, segs=10, rings=6)
        if face_mode == "flush":
            # Cute glossy pale drool bead strictly below corner of Joe's lower lip (clear of 0.46..0.77 face band)
            bulb_c_g, bulb_r_g = _radish_bulb_geom(body_r)
            dr_x = 0.058
            dr_z = bulb_c_g[2] - bulb_r_g[2] * 0.54
            dr_y = bulb_c_g[1] - bulb_r_g[1] * math.sqrt(max(0.15, 1.0 - 0.54 * 0.54)) - 0.014
            with _mat_slot(body, "gloss"):
                body.sphere((dr_x, dr_y, dr_z), 0.018, 0.016, 0.032, p_spot_g, segs=8, rings=5)
                body.sphere((dr_x, dr_y - 0.004, dr_z - 0.030), 0.022, 0.020, 0.024, p_spot_g, segs=8, rings=5)

    else:
        # Oddish: 5 taller, broader, gracefully curved veined green leaves fanning dynamically from crown
        with _mat_slot(body, "matte"):
            for i in range(5):
                a = math.radians(i * 72 + 12)
                ca, sa = math.cos(a), math.sin(a)
                ra, ta = Vector((ca, sa, 0.0)), Vector((-sa, ca, 0.0))
                spread = 0.11 if i == 0 else 0.34
                tip_z = cz + (0.48 if i == 0 else 0.40)
                ctr_o = Vector((hx, hy + 0.02, cz - 0.01))
                leaf_rings = []
                for frac_l, z_l, w_l, th_l in (
                    (0.05, 0.02, 0.038, 0.014),
                    (0.42, (tip_z - cz) * 0.52, 0.115, 0.018),
                    (0.76, (tip_z - cz) * 0.86, 0.088, 0.014),
                    (1.00, tip_z - cz, 0.012, 0.006),
                ):
                    pm = ctr_o + ra * (spread * frac_l) + Vector((0.0, 0.0, z_l))
                    leaf_rings.append([
                        pm - ta * w_l,
                        pm + Vector((0.0, 0.0, th_l)),
                        pm + ta * w_l,
                        pm - Vector((0.0, 0.0, th_l * 0.6)),
                    ])
                body.loft(leaf_rings, p_leaf, closed=True, cap_start=p_dark, cap_end=p_leaf)
                body.limb(
                    [
                        ((hx + ca * 0.02, hy + 0.02 + sa * 0.02, cz + 0.01), 0.013, 0.013),
                        ((hx + ca * spread * 0.48, hy + 0.02 + sa * spread * 0.48, cz + (tip_z - cz) * 0.52 + 0.012), 0.010, 0.010),
                        ((hx + ca * spread * 0.94, hy + 0.02 + sa * spread * 0.94, tip_z - 0.01), 0.004, 0.004),
                    ],
                    p_dark,
                    segs=6,
                )


def _build_pitcher(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str], head_radii: tuple[float, float, float] | None = None):
    """Bellsprout (wavy vine stem + root feet + leaf arms + bell head) or Weepinbell/Victreebel (pitcher_lid)."""
    p_main = _pal_get(pal, "main", "primary")
    p_leaf = _pal_get(pal, "leaf", "dark", "_green")
    p_dark = _pal_get(pal, "dark", "leaf", "main")
    p_hi = _pal_get(pal, "hi", "main")
    p_lip = _pal_get(pal, "lip", "inner", "_pink")
    p_spot = _pal_get(pal, "spot", "hi", "leaf")
    p_stem = _pal_get(pal, "stem", "horn", "dark")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    nx, ny, nz = _neck_target(head_c, head_s, head_radii=head_radii)

    if "pitcher_lid" in feats:
        # Victreebel / Weepinbell: bulbous spotted pitcher-plant gourd + forward/upward-angled pink mouth + drooping leaves + curling vine stem
        pitch_c, pitch_r, lip_z, face_c_p, face_r_p, _fs_p, is_vic = _pitcher_flush_geom(body_r, feats)
        fc_y, fc_z = face_c_p[1], face_c_p[2]
        fr_x, fr_y, fr_z = face_r_p
        s_mid = math.sqrt(max(0.1, 1.0 - 0.70 * 0.70))
        body.tag = "body"
        bot_z = 0.09 if is_vic else 0.11
        if is_vic:
            pitch_sec = core.Sec(
                [
                    (bot_z, 0.04, body_r * 0.48, body_r * 0.46, body_r * 0.50),
                    (bot_z + 0.11, 0.02, body_r * 1.04, body_r * 1.00, body_r * 1.06),
                    (fc_z - fr_z * 0.70, fc_y, fr_x * 0.98, fr_y * 0.98, fr_y * 1.04),
                    (fc_z, fc_y, fr_x, fr_y, fr_y * 1.06),
                    (fc_z + fr_z * 0.72, fc_y + 0.01, fr_x * s_mid, fr_y * s_mid, fr_y * s_mid * 1.06),
                    (fc_z + fr_z * 1.02, fc_y + 0.03, fr_x * 0.38, fr_y * 0.38, fr_y * 0.42),
                ],
                pf=0.98,
                pb=1.0,
            )
        else:
            pitch_sec = core.Sec(
                [
                    (bot_z, 0.03, body_r * 0.44, body_r * 0.42, body_r * 0.46),
                    (bot_z + 0.11, 0.01, body_r * 1.00, body_r * 0.96, body_r * 1.02),
                    (fc_z - fr_z * 0.70, fc_y, fr_x * 0.98, fr_y * 0.98, fr_y * 1.02),
                    (fc_z, fc_y, fr_x, fr_y, fr_y * 1.04),
                    (fc_z + fr_z * 0.72, fc_y + 0.01, fr_x * s_mid, fr_y * s_mid, fr_y * s_mid * 1.04),
                    (fc_z + fr_z * 1.02, fc_y + 0.03, fr_x * 0.34, fr_y * 0.34, fr_y * 0.38),
                ],
                pf=0.98,
                pb=1.0,
            )
        body.loft([pitch_sec.ring(z, 16) for z in pitch_sec.z], p_main, cap_start=p_main, cap_end=p_main)
        # Golden-olive botanical pitcher spots on bell body
        with _mat_slot(body, "matte"):
            spot_pts = (
                (body_r * 0.72, fc_y - body_r * 0.56, bot_z + 0.12, 0.030),
                (-body_r * 0.70, fc_y - body_r * 0.58, bot_z + 0.14, 0.028),
                (body_r * 0.36, fc_y - body_r * 0.84, bot_z + 0.09, 0.024),
                (-body_r * 0.32, fc_y - body_r * 0.82, bot_z + 0.11, 0.022),
                (body_r * 0.92, fc_y + 0.04, fc_z + 0.04, 0.028),
                (-body_r * 0.92, fc_y + 0.04, fc_z + 0.04, 0.028),
            ) if is_vic else (
                (0.0, fc_y - fr_y * 0.44, fc_z + fr_z * 0.84, 0.022),
                (body_r * 0.34, fc_y - fr_y * 0.48, fc_z + fr_z * 0.76, 0.018),
                (-body_r * 0.34, fc_y - fr_y * 0.48, fc_z + fr_z * 0.76, 0.018),
                (body_r * 0.88, fc_y + 0.04, fc_z - 0.04, 0.026),
                (-body_r * 0.88, fc_y + 0.04, fc_z - 0.04, 0.026),
            )
            for sp_x, sp_y, sp_z, sp_r in spot_pts:
                body.sphere((sp_x, sp_y, sp_z), sp_r, sp_r * 0.85, sp_r, p_spot, segs=7, rings=4)

        if is_vic:
            # Victreebel: forward/upward-angled (~22 deg) gaping pink-lipped pitcher mouth cleanly BELOW Joe's chin + deep throat + 2 sharp white fangs!
            mouth_c = Vector((0.0, fc_y - fr_y * 0.88, bot_z + 0.165))
            n_m = Vector((0.0, -0.92, 0.38)).normalized()
            u_m = Vector((1.0, 0.0, 0.0))
            v_m = n_m.cross(u_m).normalized()
            rx_m = body_r * 0.72
            ry_m = body_r * 0.58
            with _mat_slot(body, "matte"):
                lip_rings = [
                    core.axis_ring(mouth_c - n_m * 0.042, u_m, v_m, rx_m * 0.80, ry_m * 0.78, 18),
                    core.axis_ring(mouth_c + n_m * 0.005, u_m, v_m, rx_m * 1.14, ry_m * 1.10, 18),
                    core.axis_ring(mouth_c + n_m * 0.042, u_m, v_m, rx_m * 1.08, ry_m * 1.04, 18),
                    core.axis_ring(mouth_c + n_m * 0.048, u_m, v_m, rx_m * 0.76, ry_m * 0.72, 18),
                ]
                body.loft(lip_rings, p_lip, closed=True, cap_start=p_main, cap_end="_ink")
                # Deep dark mouth throat bowl inside the tilted rim
                throat_ring = core.axis_ring(mouth_c + n_m * 0.024, u_m, v_m, rx_m * 0.72, ry_m * 0.68, 14)
                throat_bot = core.axis_ring(mouth_c - n_m * 0.036, u_m, v_m, rx_m * 0.42, ry_m * 0.40, 14)
                body.loft([throat_bot, throat_ring], "_ink", closed=True, cap_start="_ink", cap_end="_ink")
                p_fang = _pal_light_contrast(pal, "_white", "hi")
                with _mat_slot(body, "gloss"):
                    for side in (1, -1):
                        f_base = mouth_c + u_m * (rx_m * 0.48 * side) + v_m * (ry_m * 0.72) + n_m * 0.026
                        f_tip = f_base - v_m * 0.070 + n_m * 0.014
                        body.cone(f_base, f_tip, 0.024, p_fang, segs=6)
        else:
            # Weepinbell: prominent forward-angled gaping oval pink-lipped pitcher mouth cleanly BELOW Joe's chin!
            mouth_c = Vector((0.0, fc_y - fr_y * 0.90, bot_z + 0.145))
            n_m = Vector((0.0, -0.92, -0.38)).normalized()
            u_m = Vector((1.0, 0.0, 0.0))
            v_m = n_m.cross(u_m).normalized()
            rx_m = body_r * 0.56
            ry_m = body_r * 0.48
            with _mat_slot(body, "matte"):
                lip_rings = [
                    core.axis_ring(mouth_c - n_m * 0.040, u_m, v_m, rx_m * 0.78, ry_m * 0.76, 16),
                    core.axis_ring(mouth_c + n_m * 0.005, u_m, v_m, rx_m * 1.12, ry_m * 1.10, 16),
                    core.axis_ring(mouth_c + n_m * 0.042, u_m, v_m, rx_m * 1.04, ry_m * 1.02, 16),
                    core.axis_ring(mouth_c + n_m * 0.046, u_m, v_m, rx_m * 0.72, ry_m * 0.70, 16),
                ]
                body.loft(lip_rings, p_lip, closed=True, cap_start=p_main, cap_end="_ink")
                throat_ring = core.axis_ring(mouth_c + n_m * 0.026, u_m, v_m, rx_m * 0.68, ry_m * 0.66, 12)
                throat_back = core.axis_ring(mouth_c - n_m * 0.028, u_m, v_m, rx_m * 0.40, ry_m * 0.38, 12)
                body.loft([throat_back, throat_ring], "_ink", closed=True, cap_start="_ink", cap_end="_ink")

        # Curling brown vine stem + leaf tip (Victreebel) or trailing curling vine
        body.tag = "tail"
        with _mat_slot(body, "matte"):
            vine_pts = [
                (0.0, 0.10, bot_z + 0.06),
                (0.09, 0.24, bot_z + 0.01),
                (0.22, 0.38, bot_z + 0.06),
                (0.16, 0.48, bot_z + 0.22),
                (-0.02, 0.46, bot_z + 0.36),
            ]
            _catmull_tube(
                body,
                vine_pts,
                [(0.034, 0.034), (0.026, 0.026), (0.022, 0.022), (0.018, 0.018), (0.012, 0.012)],
                segs=8,
                samples=3,
                pal_fn=p_stem,
                cap_end=p_dark,
            )
            if "tail_leaf" in feats:
                vt = vine_pts[-1]
                _plate(
                    body,
                    [
                        vt,
                        (vt[0] - 0.09, vt[1] + 0.08, vt[2] + 0.08),
                        (vt[0] - 0.04, vt[1] + 0.17, vt[2] + 0.19),
                        (vt[0] + 0.08, vt[1] + 0.09, vt[2] + 0.08),
                    ],
                    (0.0, 0.016, 0.0),
                    p_leaf,
                    p_dark,
                    bevel=0.14,
                )
            # Broad drooping veined green side leaves (natural botanical arch!)
            arm_z = fc_z - (0.02 if is_vic else 0.08)
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                sh_l = (body_r * 0.94 * side, 0.01, arm_z)
                mid_l = ((body_r + 0.18) * side, -0.02, arm_z + 0.06)
                tip_l = ((body_r + 0.36) * side, 0.04, arm_z - 0.10)
                _plate(
                    body,
                    [
                        sh_l,
                        ((body_r + 0.14) * side, -0.06, arm_z + 0.11),
                        ((body_r + 0.27) * side, -0.03, arm_z + 0.04),
                        tip_l,
                        ((body_r + 0.22) * side, 0.08, arm_z - 0.14),
                        ((body_r + 0.11) * side, 0.06, arm_z - 0.10),
                    ],
                    (0.0, 0.020, 0.0),
                    p_leaf,
                    p_dark,
                    bevel=0.16,
                )
                body.limb([(sh_l, 0.012, 0.012), (mid_l, 0.009, 0.009), (tip_l, 0.004, 0.004)], p_dark, segs=6)
            # Head crown detail: Victreebel overhanging veined leaf lid; Weepinbell curved brown hanging vine hook!
            body.tag = "head"
            if is_vic:
                lid_stem_b = (0.0, fc_y + body_r * 0.72, lip_z + 0.02)
                lid_stem_t = (0.0, fc_y + body_r * 0.26, lip_z + 0.19)
                _catmull_tube(
                    body,
                    [lid_stem_b, (0.0, fc_y + body_r * 0.56, lip_z + 0.14), lid_stem_t],
                    [(0.026, 0.026), (0.020, 0.020), (0.016, 0.016)],
                    segs=7,
                    samples=2,
                    pal_fn=p_stem,
                )
                lid_tip = (0.0, fc_y - body_r * 1.10, lip_z + 0.04)
                _plate(
                    body,
                    [
                        lid_stem_t,
                        (body_r * 0.96, fc_y + 0.04, lip_z + 0.17),
                        (body_r * 0.74, fc_y - body_r * 0.64, lip_z + 0.11),
                        lid_tip,
                        (-body_r * 0.74, fc_y - body_r * 0.64, lip_z + 0.11),
                        (-body_r * 0.96, fc_y + 0.04, lip_z + 0.17),
                    ],
                    (0.0, 0.0, 0.026),
                    p_leaf,
                    p_dark,
                    bevel=0.18,
                )
                body.limb([(lid_stem_t, 0.013, 0.013), ((0.0, fc_y - body_r * 0.30, lip_z + 0.16), 0.009, 0.009), (lid_tip, 0.004, 0.004)], p_dark, segs=6)
            else:
                # Weepinbell iconic curved brown hook stem rising from top back of bell dome
                hook_z = fc_z + fr_z * 0.96
                _catmull_tube(
                    body,
                    [
                        (0.0, fc_y + 0.04, hook_z - 0.01),
                        (0.0, fc_y + 0.06, hook_z + 0.11),
                        (0.0, fc_y + 0.14, hook_z + 0.20),
                        (0.0, fc_y + 0.26, hook_z + 0.16),
                    ],
                    [(0.028, 0.028), (0.022, 0.022), (0.016, 0.016), (0.007, 0.007)],
                    segs=7,
                    samples=3,
                    pal_fn=p_stem,
                    cap_end=p_dark,
                )
    else:
        # Bellsprout: S-curving vine stem + root feet + drooping veined leaf arms + angled trumpet pink-lipped pitcher mouth below Joe's chin!
        with _mat_slot(body, "matte"):
            body.tag = "root"
            body.sphere((0.0, 0.02, 0.07), 0.052, 0.052, 0.048, p_main, segs=8, rings=6)
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                body.tag = tag
                _catmull_tube(
                    body,
                    [(0.02 * side, 0.02, 0.06), (0.11 * side, -0.02, 0.028), (0.19 * side, -0.08, 0.014)],
                    [(0.026, 0.026), (0.020, 0.020), (0.012, 0.012)],
                    segs=7,
                    samples=3,
                    pal_fn=p_main,
                    cap_end=p_dark,
                )
                _catmull_tube(
                    body,
                    [(0.09 * side, 0.00, 0.03), (0.15 * side, 0.07, 0.014)],
                    [(0.018, 0.018), (0.010, 0.010)],
                    segs=8,
                    samples=3,
                    pal_fn=p_main,
                    cap_end=p_dark,
                )
            body.tag = "body"
            stem_pts = [
                (0.0, 0.02, 0.07),
                (0.055, 0.06, 0.20),
                (-0.055, 0.03, 0.34),
                (0.025, 0.00, 0.46),
                (nx, ny, nz + 0.01),
            ]
            _catmull_tube(
                body,
                stem_pts,
                [(0.042, 0.042), (0.038, 0.038), (0.035, 0.035), (0.038, 0.038), (0.048, 0.048)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_end=p_hi,
            )
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                az = 0.28 + 0.04 * (1 if side > 0 else -1)
                tip_b = (0.33 * side, -0.02, az - 0.06)
                _plate(
                    body,
                    [
                        (0.02 * side, 0.03, az),
                        (0.13 * side, -0.01, az + 0.09),
                        (0.24 * side, -0.02, az + 0.05),
                        tip_b,
                        (0.22 * side, 0.03, az - 0.08),
                        (0.11 * side, 0.03, az - 0.06),
                    ],
                    (0.0, 0.018, 0.0),
                    p_leaf,
                    p_dark,
                    bevel=0.14,
                )
                body.limb([((0.03 * side, 0.02, az), 0.009, 0.009), ((0.18 * side, 0.00, az), 0.007, 0.007), (tip_b, 0.003, 0.003)], p_dark, segs=6)
            # Neat forward-angled trumpet pitcher bell mouth below Joe's chin!
            body.tag = "head"
            rz_b = head_radii[2] if head_radii is not None else 0.16 * sz
            ry_b = head_radii[1] if head_radii is not None else 0.16 * sy
            spout_b = Vector((hx, hy - ry_b * 0.68, hz - rz_b * 0.70))
            spout_m = Vector((hx, hy - ry_b * 1.12, hz - rz_b * 0.76))
            spout_t = Vector((hx, hy - ry_b * 1.44, hz - rz_b * 0.80))
            n_sp = (spout_t - spout_b).normalized()
            u_sp = Vector((1.0, 0.0, 0.0))
            v_sp = n_sp.cross(u_sp).normalized()
            bell_rings = [
                core.axis_ring(spout_b, u_sp, v_sp, 0.058 * sx, 0.046 * sz, 14),
                core.axis_ring(spout_m, u_sp, v_sp, 0.050 * sx, 0.042 * sz, 14),
                core.axis_ring(spout_t - n_sp * 0.014, u_sp, v_sp, 0.072 * sx, 0.060 * sz, 14),
                core.axis_ring(spout_t, u_sp, v_sp, 0.076 * sx, 0.064 * sz, 14),
                core.axis_ring(spout_t + n_sp * 0.010, u_sp, v_sp, 0.050 * sx, 0.040 * sz, 14),
            ]
            body.loft(bell_rings, lambda k, _i: p_lip if k >= 2 else p_hi, closed=True, cap_start=p_hi, cap_end="_ink")
            body.sphere((spout_t.x, spout_t.y + 0.008, spout_t.z), 0.044 * sx, 0.020 * sy, 0.034 * sz, "_ink", segs=10, rings=5)


def _build_tangela(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Dense layered curved matte-blue vine tangle framing a shadowed dark charcoal flush Joe face + red boots at Z=0."""
    p_main = _pal_get(pal, "main", "primary")
    p_hi = _pal_get(pal, "hi", "main")
    p_vine_dk = "flame" if ("flame" in pal and _hex_lum(pal["flame"]) < 0.35) else p_main
    p_core = "_ink"
    p_shoe = _pal_get(pal, "shoe", "dark", "_red")
    p_sole = _pal_light_contrast(pal, "horn", "_white")
    (cx, cy, cz), (rx_c, ry_c, rz_c) = _tangela_core_geom(body_r, head_c)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = body_r * 0.54 * side
        body.limb([((fx * 0.84, 0.02, 0.16), 0.040, 0.040), ((fx, -0.02, 0.055), 0.038, 0.042)], p_main, segs=8)
        _add_arched_paw(body, fx, -0.06, 0.106, 0.165, 0.060, p_shoe, pal_claw=None, claw_count=0)
        with _mat_slot(body, "matte"):
            body.box((fx, -0.06, 0.008), 0.100, 0.155, 0.016, p_sole)

    # Deep shadowy dark charcoal-black inner sphere core (hosts the flush Joe face) + lush organic vine coils
    with _mat_slot(body, "matte"):
        body.tag = "body"
        body.sphere((cx, cy, cz), rx_c * 0.99, ry_c * 0.99, rz_c * 0.99, p_core, segs=16, rings=8)

        excl_rx = rx_c * 0.64
        excl_rz = rz_c * 0.62

        def _push_clear(vx: float, vy: float, vz: float, r_surf: float) -> tuple[float, float, float]:
            if vy < cy - ry_c * 0.12:
                dx = vx - cx
                dz = vz - cz
                ell = math.sqrt((dx / excl_rx) ** 2 + (dz / excl_rz) ** 2)
                if ell < 1.06:
                    ang_e = math.atan2(dz / excl_rz, dx / excl_rx) if ell > 1e-4 else 1.57
                    vx = cx + math.cos(ang_e) * excl_rx * 1.10
                    vz = cz + math.sin(ang_e) * excl_rz * 1.10
                    dv = Vector((vx - cx, vy - cy, vz - cz))
                    if dv.length > 1e-5:
                        dv = dv.normalized() * r_surf
                        vx, vy, vz = cx + dv.x, cy + dv.y, cz + dv.z
            return (vx, vy, vz)

        vine_pals = (p_main, p_hi, p_vine_dk)
        for layer, r_mult, n_vines, rad_v in ((0, 1.03, 18, 0.025), (1, 1.12, 12, 0.021)):
            r_v = body_r * r_mult
            for i in range(n_vines):
                az0 = -math.pi * 0.16 + math.pi * 1.32 * (i / max(1, n_vines - 1))
                tilt = math.sin(i * 1.7 + layer) * 0.55
                pts_v = []
                for k in range(7):
                    u = k / 6.0
                    el = -math.pi * 0.46 + math.pi * 0.92 * u
                    az = az0 + math.sin(u * math.pi * 1.5 + i) * 0.45 + tilt * (u - 0.5)
                    wiggle = 1.0 + 0.05 * math.sin(u * math.pi * 3.0 + i)
                    vx = cx + math.cos(az) * math.cos(el) * r_v * wiggle
                    vy = cy + math.sin(az) * math.cos(el) * r_v * wiggle
                    vz = cz + math.sin(el) * r_v * 0.98 * wiggle
                    pts_v.append(_push_clear(vx, vy, vz, r_v))
                _catmull_tube(
                    body,
                    pts_v,
                    [(rad_v * 0.85, rad_v * 0.85)] + [(rad_v, rad_v)] * (len(pts_v) - 2) + [(rad_v * 0.80, rad_v * 0.80)],
                    segs=7,
                    samples=3,
                    pal_fn=vine_pals[(i + layer) % 3],
                    cap_start=p_vine_dk,
                    cap_end=p_hi,
                )

        for side in (1, -1):
            _catmull_tube(
                body,
                [
                    (cx + rx_c * 0.52 * side, cy - ry_c * 0.68, cz - rz_c * 0.68),
                    (cx + rx_c * 0.86 * side, cy - ry_c * 0.64, cz - rz_c * 0.16),
                    (cx + rx_c * 0.82 * side, cy - ry_c * 0.68, cz + rz_c * 0.36),
                    (cx + rx_c * 0.36 * side, cy - ry_c * 0.72, cz + rz_c * 0.76),
                    (cx - rx_c * 0.14 * side, cy - ry_c * 0.66, cz + rz_c * 0.86),
                ],
                [(0.024, 0.024), (0.028, 0.028), (0.027, 0.027), (0.025, 0.025), (0.020, 0.020)],
                segs=7,
                samples=3,
                pal_fn=p_hi if side > 0 else p_main,
                cap_start=p_main,
                cap_end=p_hi,
            )
            _catmull_tube(
                body,
                [
                    (cx + rx_c * 0.96 * side, cy - ry_c * 0.32, cz - rz_c * 0.56),
                    (cx + rx_c * 1.10 * side, cy - ry_c * 0.38, cz + rz_c * 0.05),
                    (cx + rx_c * 0.92 * side, cy - ry_c * 0.48, cz + rz_c * 0.58),
                    (cx + rx_c * 0.45 * side, cy - ry_c * 0.42, cz + rz_c * 0.98),
                ],
                [(0.022, 0.022), (0.026, 0.026), (0.024, 0.024), (0.018, 0.018)],
                segs=7,
                samples=3,
                pal_fn=p_main if side > 0 else p_vine_dk,
                cap_start=p_vine_dk,
                cap_end=p_main,
            )
        for idx_b, (z_off, y_off, pal_b) in enumerate((
            (-0.68, -0.74, p_hi),
            (-0.84, -0.62, p_main),
            (-0.96, -0.44, p_vine_dk),
        )):
            wave = 0.08 * (1 if idx_b % 2 == 0 else -1)
            _catmull_tube(
                body,
                [
                    (cx - rx_c * 0.88, cy + ry_c * (y_off + 0.24), cz + rz_c * (z_off + 0.14)),
                    (cx - rx_c * 0.42, cy + ry_c * y_off, cz + rz_c * (z_off - wave)),
                    (cx, cy + ry_c * (y_off - 0.06), cz + rz_c * (z_off + wave)),
                    (cx + rx_c * 0.42, cy + ry_c * y_off, cz + rz_c * (z_off - wave)),
                    (cx + rx_c * 0.88, cy + ry_c * (y_off + 0.24), cz + rz_c * (z_off + 0.14)),
                ],
                [(0.021, 0.021), (0.026, 0.026), (0.027, 0.027), (0.026, 0.026), (0.021, 0.021)],
                segs=7,
                samples=3,
                pal_fn=pal_b,
                cap_start=p_vine_dk,
                cap_end=p_hi,
            )


def _build_caterpillar(
    body: core.Part,
    pal: dict[str, str],
    head_c,
    head_s,
    body_r: float,
    feats: set[str],
    face_mode: str = "cowl",
    head_radii: tuple[float, float, float] | None = None,
):
    """Arched S-curved plump green caterpillar with smooth ringed yellow belly, side eye-spots, prolegs & bold red Y-horn."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "main")
    p_belly = _pal_get(pal, "hi", "horn", "_gold")
    p_horn_red = _pal_get(pal, "flame", "dark", "_red")
    hx, hy, hz = head_c
    sx, sy, sz = head_s

    # Bold bright-red Y-shaped osmeterium antenna cleanly above brows
    body.tag = "head"
    cz_h = hz + (head_radii[2] * 0.84 if head_radii is not None else 0.150 * sz)
    with _mat_slot(body, "gloss"):
        _catmull_tube(
            body,
            [
                (hx, hy - 0.015 * sy, cz_h - 0.01),
                (hx, hy - 0.055 * sy, cz_h + 0.06),
                (hx, hy - 0.085 * sy, cz_h + 0.125),
            ],
            [(0.032, 0.030), (0.028, 0.026), (0.026, 0.024)],
            segs=8,
            samples=2,
            pal_fn=p_horn_red,
            cap_start=p_horn_red,
        )
        for side in (1, -1):
            _catmull_tube(
                body,
                [
                    (hx, hy - 0.080 * sy, cz_h + 0.115),
                    (hx + 0.070 * sx * side, hy - 0.110 * sy, cz_h + 0.195),
                    (hx + 0.135 * sx * side, hy - 0.125 * sy, cz_h + 0.265),
                ],
                [(0.026, 0.024), (0.024, 0.022), (0.016, 0.016)],
                segs=8,
                samples=3,
                pal_fn=p_horn_red,
                cap_end=p_horn_red,
            )
            body.sphere((hx + 0.140 * sx * side, hy - 0.128 * sy, cz_h + 0.270), 0.022, 0.020, 0.022, p_horn_red, segs=8, rings=5)

    # Smooth S-curved segmented caterpillar body with integrated smooth ringed yellow belly
    _add_neck_bridge(body, (0.0, -0.11, 0.28), body_r * 0.74, body_r * 0.70, head_c, head_s, p_main, pal_front=p_belly, head_radii=head_radii, face_mode=face_mode)
    _add_neck_collar(body, head_c, head_s, body_r * 0.84, p_main, p_main, p_belly, feats, face_mode=face_mode, head_radii=head_radii)
    cat_ctrl = [
        (0.0, -0.12, 0.265),
        (0.0, -0.02, 0.215),
        (0.0, 0.08, 0.175),
        (0.0, 0.18, 0.160),
        (0.0, 0.28, 0.150),
        (0.0, 0.38, 0.152),
        (0.0, 0.48, 0.162),
        (0.0, 0.58, 0.185),
        (0.0, 0.67, 0.218),
        (0.0, 0.75, 0.258),
    ]
    cat_rads = [
        (0.162, 0.154),
        (0.148, 0.140),
        (0.180, 0.170),
        (0.154, 0.146),
        (0.172, 0.162),
        (0.144, 0.138),
        (0.154, 0.146),
        (0.122, 0.116),
        (0.112, 0.106),
        (0.076, 0.074),
    ]
    belly_dir = Vector((0.0, -0.34, -0.94)).normalized()

    def _cat_pal(k: int, _i: int, center: Vector, pos: Vector) -> str:
        d = (pos - center).normalized()
        if d.dot(belly_dir) > 0.22:
            return p_belly
        if k in (4, 10, 16, 22) and abs(d.x) < 0.85:
            return p_dark
        return p_main

    _catmull_tube(
        body,
        cat_ctrl,
        cat_rads,
        segs=14,
        samples=3,
        tag_fn=lambda t: "tail" if t > 0.68 else "body",
        cap_start=p_main,
        cap_end=p_belly,
        pal_pos_fn=_cat_pal,
    )
    for idx, (sy_pos, sz_pos, r_seg, is_tail) in enumerate((
        (0.08, 0.175, 0.176, False),
        (0.28, 0.150, 0.168, False),
        (0.48, 0.162, 0.150, False),
        (0.64, 0.205, 0.112, True),
    )):
        body.tag = "tail" if is_tail else "body"
        for side in (1, -1):
            body.sphere((r_seg * 0.94 * side, sy_pos, sz_pos + 0.022), 0.024, 0.044, 0.040, p_belly, segs=8, rings=5)
            body.sphere((r_seg * 0.98 * side, sy_pos, sz_pos + 0.022), 0.014, 0.022, 0.020, p_dark, segs=6, rings=4)
            if idx in (0, 1, 2):
                body.tag = "leg_l" if side > 0 else "leg_r"
                body.limb(
                    [((r_seg * 0.56 * side, sy_pos, sz_pos - 0.06), 0.036, 0.036), ((r_seg * 0.64 * side, sy_pos - 0.01, 0.022), 0.028, 0.030)],
                    p_main,
                    segs=7,
                    cap_end=p_belly,
                )
    body.tag = "tail"
    body.cone((0.0, 0.74, 0.258), (0.0, 0.90, 0.39), 0.056, p_belly, segs=8)


def _build_cocoon(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str], face_mode: str = "flush"):
    """True curved crescent green chrysalis (Metapod) or taller sleek golden armored pupa with folded arm plates (Kakuna)."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "horn", "main")
    face_c, face_r, _fs_c, is_kakuna = _cocoon_flush_geom(body_r, feats)

    with _mat_slot(body, "gloss"):
        body.tag = "body"
        if is_kakuna:
            fc_y, fc_z = face_c[1], face_c[2]
            fr_x, fr_y, fr_z = face_r
            s_mid = math.sqrt(max(0.1, 1.0 - 0.72 * 0.72))
            # Taller sleek golden armored pupa dome & tapered segmented lower abdomen
            pupa_sec = core.Sec(
                [
                    (0.02, 0.06, 0.022, 0.022, 0.026),
                    (0.14, 0.04, body_r * 0.54, body_r * 0.48, body_r * 0.56),
                    (0.28, 0.01, body_r * 0.86, body_r * 0.74, body_r * 0.84),
                    (0.42, -0.01, body_r * 1.02, body_r * 0.88, body_r * 0.96),
                    (0.53, -0.01, body_r * 1.00, body_r * 0.86, body_r * 0.92),
                    (fc_z - fr_z * 0.72, fc_y, fr_x * s_mid, fr_y * s_mid, fr_y * s_mid * 1.04),
                    (fc_z, fc_y, fr_x, fr_y, fr_y * 1.02),
                    (fc_z + fr_z * 0.72, fc_y, fr_x * s_mid, fr_y * s_mid, fr_y * s_mid * 1.04),
                    (fc_z + fr_z * 1.04, fc_y + 0.02, fr_x * 0.32, fr_y * 0.32, fr_y * 0.38),
                ],
                pf=0.92,
                pb=1.0,
            )
            body.loft(
                [pupa_sec.ring(z, 14) for z in pupa_sec.z],
                lambda k, _i: p_hi if k in (2, 4, 6) else p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
            # Subtle golden pupa armor ring seam lines on lower abdomen
            for az_k, ar_k in ((0.14, 0.54), (0.24, 0.76), (0.34, 0.92)):
                pts_a = [
                    ((math.sin(math.radians(-110 + 220 * k / 10.0)) * body_r * ar_k, 0.02 - math.cos(math.radians(-110 + 220 * k / 10.0)) * body_r * ar_k * 0.84, az_k), 0.006, 0.006)
                    for k in range(11)
                ]
                body.limb(pts_a, p_dark, segs=6, cap_start=p_dark, cap_end=p_dark, smooth_path=False)
            # Sleek beveled golden collar tie-neck & folded triangular arm shield plates hugging chest cleanly
            body.rounded_belt_or_collar((0.0, -0.005, 0.52), body_r * 1.04, body_r * 0.90, 0.032, p_main, pal_trim=p_dark, segs=14)
            _plate(
                body,
                [
                    (-0.044, fc_y - fr_y * 0.72, fc_z - fr_z * 0.72),
                    (0.044, fc_y - fr_y * 0.72, fc_z - fr_z * 0.72),
                    (0.0, fc_y - fr_y * 0.84, fc_z - fr_z * 1.15),
                ],
                (0.0, 0.036, 0.0),
                p_hi,
                p_dark,
                bevel=0.16,
            )
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                _plate(
                    body,
                    [
                        (body_r * 0.86 * side, -body_r * 0.30, 0.51),
                        (body_r * 1.12 * side, -body_r * 0.44, 0.42),
                        (body_r * 0.92 * side, -body_r * 0.54, 0.28),
                        (0.014 * side, -body_r * 0.92, 0.20),
                        (0.014 * side, -body_r * 0.86, 0.38),
                    ],
                    (0.0, 0.032, 0.0),
                    p_hi,
                    p_dark,
                    bevel=0.18,
                )
            # Sleek domed helmet brow framing top of Joe's flush face
            body.tag = "head"
            _plate(
                body,
                [
                    (-fr_x * 0.84, fc_y - fr_y * 0.55, fc_z + fr_z * 0.62),
                    (0.0, fc_y - fr_y * 0.78, fc_z + fr_z * 0.72),
                    (fr_x * 0.84, fc_y - fr_y * 0.55, fc_z + fr_z * 0.62),
                    (fr_x * 0.52, fc_y + 0.04, fc_z + fr_z * 1.06),
                    (-fr_x * 0.52, fc_y + 0.04, fc_z + fr_z * 1.06),
                ],
                (0.0, 0.024, 0.020),
                p_main,
                p_dark,
                bevel=0.18,
            )
        else:
            # Metapod: sharper crescent chrysalis bend with forward-curled tail, faceted armor ridge & prow strictly below Joe's chin
            fc_y, fc_z = face_c[1], face_c[2]
            fr_x, fr_y, fr_z = face_r
            s_mid = math.sqrt(max(0.1, 1.0 - 0.72 * 0.72))
            meta_sec = core.Sec(
                [
                    (0.15, 0.09, body_r * 0.62, body_r * 0.60, body_r * 0.70),
                    (0.28, 0.04, body_r * 0.88, body_r * 0.82, body_r * 0.94),
                    (fc_z - fr_z * 0.72, fc_y + 0.01, fr_x * s_mid * 1.04, fr_y * s_mid, fr_y * 1.06),
                    (fc_z, fc_y, fr_x, fr_y, fr_y * 1.08),
                    (fc_z + fr_z * 0.72, fc_y + 0.03, fr_x * s_mid, fr_y * s_mid, fr_y * 0.96),
                    (fc_z + fr_z * 1.02, fc_y + 0.12, fr_x * 0.34, fr_y * 0.32, fr_y * 0.52),
                ],
                pf=0.88,
                pb=0.98,
            )
            body.loft([meta_sec.ring(z, 14) for z in meta_sec.z], lambda k, _i: p_hi if k == 2 else p_main, cap_start=p_dark, cap_end=p_main)
            # Sharper curved crescent lower abdomen sweeping forward & upward
            _catmull_tube(
                body,
                [
                    (0.0, 0.07, 0.22),
                    (0.04, 0.01, 0.13),
                    (0.10, -0.10, 0.075),
                    (0.16, -0.22, 0.075),
                    (0.20, -0.31, 0.135),
                ],
                [
                    (body_r * 0.74, body_r * 0.72),
                    (body_r * 0.62, body_r * 0.60),
                    (body_r * 0.48, body_r * 0.46),
                    (body_r * 0.32, body_r * 0.30),
                    (0.016, 0.016),
                ],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: p_dark if k % 3 == 1 else p_main,
                cap_start=p_dark,
                cap_end=p_hi,
            )
            # Sculpted faceted dorsal & flank chrysalis armor plates
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (fr_x * 0.74 * side, fc_y - fr_y * 0.20, fc_z - fr_z * 0.45),
                        (fr_x * 1.04 * side, fc_y + 0.06, fc_z - fr_z * 0.55),
                        (fr_x * 0.98 * side, fc_y + 0.16, fc_z + fr_z * 0.18),
                        (fr_x * 0.72 * side, fc_y + 0.04, fc_z + fr_z * 0.32),
                    ],
                    (0.018 * side, 0.0, 0.0),
                    p_hi,
                    p_dark,
                    bevel=0.14,
                )
            # Sharp forward-jutting faceted chrysalis prow keel strictly below Joe's chin
            _plate(
                body,
                [
                    (-0.052, fc_y - fr_y * 0.58, fc_z - fr_z * 0.74),
                    (0.052, fc_y - fr_y * 0.58, fc_z - fr_z * 0.74),
                    (0.0, fc_y - fr_y * 1.48, fc_z - fr_z * 0.88),
                    (0.0, fc_y - fr_y * 0.62, fc_z - fr_z * 1.38),
                ],
                (0.0, 0.044, 0.0),
                p_hi,
                p_dark,
                bevel=0.14,
            )
            # Sharper crescent top peak & faceted dorsal armor ridge
            body.tag = "head"
            _catmull_tube(
                body,
                [
                    (0.0, fc_y + 0.06, fc_z + fr_z * 0.74),
                    (-0.03, fc_y + 0.16, fc_z + fr_z * 1.28),
                    (-0.07, fc_y + 0.29, fc_z + fr_z * 1.78),
                ],
                [(fr_x * 0.50, fr_y * 0.60), (fr_x * 0.28, fr_y * 0.36), (0.016, 0.022)],
                segs=8,
                samples=3,
                pal_fn=p_main,
                cap_start=p_main,
                cap_end=p_hi,
            )
            _plate(
                body,
                [
                    (0.0, fc_y + fr_y * 0.64, fc_z + fr_z * 0.44),
                    (0.0, fc_y + fr_y * 1.44, fc_z + fr_z * 0.14),
                    (0.0, fc_y + fr_y * 1.20, fc_z - fr_z * 0.46),
                    (0.0, fc_y + fr_y * 0.52, fc_z - fr_z * 0.34),
                ],
                (0.028, 0.0, 0.0),
                p_hi,
                p_dark,
                bevel=0.14,
            )


def _build_starfish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Thick beveled 5-arm (Staryu) / 10-arm offset double-star (Starmie) with octagonal gold bezel & glowing ruby core gem."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "main")
    p_gold = _pal_get(pal, "hi", "_gold")
    p_gem = _pal_get(pal, "gem", "dark", "_red")
    p_layer2 = _pal_get(pal, "layer2", "dark", "main")

    def add_star_layer(cy: float, cz: float, r_arm: float, thick: float, ang_off: float, pal_star: str, pal_ridge: str, use_limb_tags: bool):
        for i in range(5):
            a = math.radians(90 + ang_off + i * 72)
            ca, sa = math.cos(a), math.sin(a)
            px, pz = -sa, ca
            if use_limb_tags:
                body.tag = {1: "arm_l", 2: "leg_l", 3: "leg_r", 4: "arm_r"}.get(i, "body")
            else:
                body.tag = "body"
            # Beveled 4-station faceted diamond-ridge star arm
            pts_arm = [
                (
                    Vector((px * 0.088, cy, cz + pz * 0.088)),
                    Vector((0.0, cy - thick, cz)),
                    Vector((-px * 0.088, cy, cz - pz * 0.088)),
                    Vector((0.0, cy + thick, cz)),
                ),
                (
                    Vector((ca * r_arm * 0.34 + px * 0.072, cy, cz + sa * r_arm * 0.34 + pz * 0.072)),
                    Vector((ca * r_arm * 0.34, cy - thick * 0.88, cz + sa * r_arm * 0.34)),
                    Vector((ca * r_arm * 0.34 - px * 0.072, cy, cz + sa * r_arm * 0.34 - pz * 0.072)),
                    Vector((ca * r_arm * 0.34, cy + thick * 0.88, cz + sa * r_arm * 0.34)),
                ),
                (
                    Vector((ca * r_arm * 0.70 + px * 0.044, cy, cz + sa * r_arm * 0.70 + pz * 0.044)),
                    Vector((ca * r_arm * 0.70, cy - thick * 0.56, cz + sa * r_arm * 0.70)),
                    Vector((ca * r_arm * 0.70 - px * 0.044, cy, cz + sa * r_arm * 0.70 - pz * 0.044)),
                    Vector((ca * r_arm * 0.70, cy + thick * 0.56, cz + sa * r_arm * 0.70)),
                ),
                (
                    Vector((ca * r_arm + px * 0.012, cy, cz + sa * r_arm + pz * 0.012)),
                    Vector((ca * r_arm, cy - 0.014, cz + sa * r_arm)),
                    Vector((ca * r_arm - px * 0.012, cy, cz + sa * r_arm - pz * 0.012)),
                    Vector((ca * r_arm, cy + 0.014, cz + sa * r_arm)),
                ),
            ]
            body.loft(
                pts_arm,
                lambda k, j: pal_ridge if (k >= 2 and j in (0, 3)) else pal_star,
                closed=True,
                cap_end=pal_star,
            )

    cz = 0.38
    cy = 0.04
    body.tag = "body"
    body.sphere((0.0, cy, cz), 0.165, 0.112, 0.165, p_main, segs=12, rings=6)
    add_star_layer(cy, cz, 0.44, 0.095, 0.0, p_main, p_dark, use_limb_tags=True)

    is_double = "double_star" in feats
    if is_double:
        add_star_layer(cy + 0.095, cz, 0.46, 0.086, 36.0, p_layer2, p_dark, use_limb_tags=False)
        body.tag = "body"
        body.sphere((0.0, cy + 0.12, cz), 0.125, 0.075, 0.125, p_layer2, segs=10, rings=5)

    # Bold octagonal gold bezel crown framing Joe's flush face + ruby gem clasp on the bezel
    body.tag = "body"
    gem_y = cy - 0.068
    bezel_segs = 8
    bezel_rings = [
        [
            Vector((math.cos(math.pi / 8 + 2.0 * math.pi * s / bezel_segs) * r_b, gem_y + y_off, cz + math.sin(math.pi / 8 + 2.0 * math.pi * s / bezel_segs) * r_b))
            for s in range(bezel_segs)
        ]
        for r_b, y_off in ((0.172, 0.032), (0.184, -0.018), (0.158, -0.068), (0.124, -0.062), (0.096, -0.038))
    ]
    with _mat_slot(body, "metal"):
        body.loft(bezel_rings, p_gold, closed=True, cap_start=p_gold, cap_end=p_gold)
        if is_double:
            # Starmie's iconic gold tiara crown prongs around the outer bezel
            for ang_d in (0, 60, 120, 180, 240, 300):
                a = math.radians(ang_d + 30)
                body.cone(
                    (math.cos(a) * 0.168, gem_y - 0.012, cz + math.sin(a) * 0.168),
                    (math.cos(a) * 0.214, gem_y - 0.022, cz + math.sin(a) * 0.214),
                    0.026,
                    p_gold,
                    segs=6,
                )

    # Faceted glowing crimson ruby medallion clasp below Joe's chin (plus top ruby stud on Starmie)
    body.tag = "fx_a"
    ruby_pos = (0.0, -0.108, cz - 0.152)
    with _mat_slot(body, "emissive"):
        body.octa(ruby_pos, 0.054, 0.036, 0.056, p_gem)
    with _mat_slot(body, "gloss"):
        body.octa((0.0, -0.120, cz - 0.152), 0.034, 0.024, 0.036, p_gem)
    if is_double:
        with _mat_slot(body, "emissive"):
            body.octa((0.0, -0.102, cz + 0.158), 0.034, 0.024, 0.038, p_gem)
    body.tag = "body"
    _FX_CTX["star_gem"] = ("Body", ruby_pos, (0.0, -0.22, cz - 0.152))


def _build_pokeball(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Clean faceted Pokeball sphere with crisp recessed black equator band (hosts flush Joe face on front -Y)."""
    p_main = _pal_get(pal, "main", "primary")
    p_hi = _pal_get(pal, "hi", "_white")
    p_seam = _pal_dark_contrast(pal, "band", "seam", "black", "dark")
    top_pal = p_hi if "invert_ball" in feats else p_main
    bot_pal = p_main if "invert_ball" in feats else p_hi

    (cx, cy, torso_z), orb_r = _pokeball_geom(body_r, head_c)
    body.tag = "body"

    segs = 16
    lats = (-0.42, -0.30, -0.17, -0.045, 0.045, 0.17, 0.30, 0.42)
    n_rings = len(lats)
    rings = []
    ring_pals = []
    for lat in lats:
        phi = lat * math.pi
        is_seam = abs(lat) <= 0.05
        r_cur = orb_r * (0.975 if is_seam else 1.0)
        cp, sp = math.cos(phi), math.sin(phi)
        rings.append([
            Vector((cx + r_cur * cp * math.cos(-math.pi / 2 + 2.0 * math.pi * s / segs), cy + r_cur * cp * math.sin(-math.pi / 2 + 2.0 * math.pi * s / segs), torso_z + r_cur * sp))
            for s in range(segs)
        ])
        ring_pals.append("seam" if is_seam else ("bot" if lat < 0.0 else "top"))

    vr = [[body.vert(p) for p in r] for r in rings]
    for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
        is_seam_band = ring_pals[k] == "seam" and ring_pals[k + 1] == "seam"
        if is_seam_band:
            p_band = p_seam
            slot_k = "matte"
        else:
            p_band = bot_pal if k < (n_rings // 2 - 1) else top_pal
            slot_k = "gloss"
        with _mat_slot(body, slot_k):
            for i in range(segs):
                j = (i + 1) % segs
                body.face((a[i], a[j], b[j], b[i]), p_band)
    with _mat_slot(body, "gloss"):
        body.fan(vr[0][::-1], Vector((cx, cy, torso_z - orb_r)), bot_pal)
        body.fan(vr[-1], Vector((cx, cy, torso_z + orb_r)), top_pal)


def _magneton_sub_heads() -> tuple[tuple[int, str, tuple[float, float, float], tuple[float, float, float], tuple[float, float, float]], ...]:
    """Return lower Magneton spheres & Joe heads (index, bone_tag, head_center, head_scale, sphere_center)."""
    return (
        (1, "leg_l", (0.265, -0.09, 0.35), (0.62, 0.60, 0.62), (0.265, 0.06, 0.34)),
        (2, "leg_r", (-0.265, -0.09, 0.35), (0.62, 0.60, 0.62), (-0.265, 0.06, 0.34)),
    )


def _build_magnet(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Crisp metallic spheres, distinct beveled horseshoe U-magnets with red/blue tips & cross-slot screws."""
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
        # Crisp rectangular-section beveled U-magnet hugging the sphere and extending outward with red/blue pole tips
        u_pts = [
            Vector(((r_sph + 0.145) * side, -0.01, 0.082)),
            Vector(((r_sph + 0.045) * side, -0.01, 0.082)),
            Vector(((r_sph - 0.015) * side, -0.01, 0.036)),
            Vector(((r_sph - 0.015) * side, -0.01, -0.036)),
            Vector(((r_sph + 0.045) * side, -0.01, -0.082)),
            Vector(((r_sph + 0.145) * side, -0.01, -0.082)),
        ]
        t_pts = [c_vec + rot @ p for p in u_pts]
        with _mat_slot(body, "metal"):
            # Rectangular 4-sided faceted U-tube so horseshoe looks crisp and forged
            rings = []
            for idx_p, pt in enumerate(t_pts):
                if idx_p == 0:
                    tan = (t_pts[1] - pt).normalized()
                elif idx_p == len(t_pts) - 1:
                    tan = (pt - t_pts[-2]).normalized()
                else:
                    tan = (t_pts[idx_p + 1] - t_pts[idx_p - 1]).normalized()
                u_ax = Vector((0.0, 1.0, 0.0))
                v_ax = tan.cross(u_ax).normalized()
                hw, hh = 0.022, 0.022
                rings.append([
                    pt - u_ax * hw - v_ax * hh,
                    pt + u_ax * hw - v_ax * hh,
                    pt + u_ax * hw + v_ax * hh,
                    pt - u_ax * hw + v_ax * hh,
                ])
            body.loft(
                rings,
                lambda k, _i: p_red if k == 0 else (p_blue if k == len(rings) - 2 else p_screw),
                closed=True,
                cap_start=p_red,
                cap_end=p_blue,
            )

    def add_screw(cx: float, cy: float, cz: float, dir_z: float, tag: str = "body"):
        body.tag = tag
        with _mat_slot(body, "metal"):
            body.limb([((cx, cy, cz), 0.024, 0.024), ((cx, cy, cz + dir_z * 0.052), 0.022, 0.022)], p_screw, segs=8)
            cap_z = cz + dir_z * 0.064
            body.sphere((cx, cy, cap_z), 0.058, 0.058, 0.028, p_screw, segs=12, rings=6)
        # Genuine "+" cross-slot on the screw head
        with _mat_slot(body, "matte"):
            body.box((cx, cy, cap_z + dir_z * 0.020), 0.078, 0.013, 0.013, p_slot)
            body.box((cx, cy, cap_z + dir_z * 0.020), 0.013, 0.078, 0.013, p_slot)

    is_trio = bool(feats & {"triple_magnet", "multi_heads"})
    (cx0, cy, torso_z), r_sph = _magnet_geom(body_r, head_c, feats)

    body.tag = "body"
    with _mat_slot(body, "metal"):
        body.sphere((cx0, cy, torso_z), r_sph, r_sph, r_sph, p_main, segs=14, rings=7)
    add_screw(cx0, cy, torso_z + r_sph * 0.90, 1.0, tag="body")
    if not is_trio:
        add_screw(cx0, cy, torso_z - r_sph * 0.90, -1.0, tag="body")
        add_horseshoe(cx0, cy, torso_z, r_sph, 1, tag="arm_l")
        add_horseshoe(cx0, cy, torso_z, r_sph, -1, tag="arm_r")
    else:
        add_horseshoe(cx0, cy, torso_z, r_sph, 1, ang_z=0.35, tag="arm_l")
        add_horseshoe(cx0, cy, torso_z, r_sph, -1, ang_z=-0.35, tag="arm_r")
        r_sub = body_r * 0.83
        sub_list = _magneton_sub_heads()
        body.tag = "body"
        with _mat_slot(body, "metal"):
            body.limb([(sub_list[0][4], 0.048, 0.048), (sub_list[1][4], 0.048, 0.048)], p_slot, segs=8)
        for _idx, tag, _sub_c, _sub_s, (sx, sy, sz) in sub_list:
            side = 1 if sx >= 0.0 else -1
            body.tag = "body"
            with _mat_slot(body, "metal"):
                body.limb([((cx0, cy, torso_z), 0.055, 0.055), ((sx, sy, sz), 0.055, 0.055)], p_slot, segs=8)
                body.tag = tag
                body.sphere((sx, sy, sz), r_sub, r_sub, r_sub, p_main, segs=14, rings=7)
            add_screw(sx, sy, sz - r_sub * 0.88, -1.0, tag=tag)
            add_horseshoe(sx, sy, sz, r_sub, side, ang_z=-0.25 * side, tag=tag)
            add_horseshoe(sx, sy, sz, r_sub, -side, ang_z=0.72 * side, tag=tag)


def _build_porygon(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Iconic low-poly origami polygon duck: angular pink torso with flush cyan chest wedge, side pontoon feet & tail."""
    p_main = _pal_get(pal, "main", "primary")
    p_cyan = _pal_get(pal, "dark", "hi", "_blue")
    p_hi = _pal_get(pal, "hi", "dark", "_blue")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)

    body.tag = "head"
    head_prism = [
        [
            Vector((hx - 0.135 * sx, hy - 0.008 * sy, hz - 0.14 * sz)),
            Vector((hx + 0.135 * sx, hy - 0.008 * sy, hz - 0.14 * sz)),
            Vector((hx + 0.155 * sx, hy + 0.095 * sy, hz - 0.13 * sz)),
            Vector((hx + 0.072 * sx, hy + 0.185 * sy, hz - 0.11 * sz)),
            Vector((hx - 0.072 * sx, hy + 0.185 * sy, hz - 0.11 * sz)),
            Vector((hx - 0.155 * sx, hy + 0.095 * sy, hz - 0.13 * sz)),
        ],
        [
            Vector((hx - 0.165 * sx, hy - 0.005 * sy, hz + 0.03 * sz)),
            Vector((hx + 0.165 * sx, hy - 0.005 * sy, hz + 0.03 * sz)),
            Vector((hx + 0.190 * sx, hy + 0.115 * sy, hz + 0.03 * sz)),
            Vector((hx + 0.088 * sx, hy + 0.225 * sy, hz + 0.03 * sz)),
            Vector((hx - 0.088 * sx, hy + 0.225 * sy, hz + 0.03 * sz)),
            Vector((hx - 0.190 * sx, hy + 0.115 * sy, hz + 0.03 * sz)),
        ],
        [
            Vector((hx - 0.140 * sx, hy - 0.018 * sy, hz + 0.175 * sz)),
            Vector((hx + 0.140 * sx, hy - 0.018 * sy, hz + 0.175 * sz)),
            Vector((hx + 0.165 * sx, hy + 0.105 * sy, hz + 0.175 * sz)),
            Vector((hx + 0.078 * sx, hy + 0.205 * sy, hz + 0.175 * sz)),
            Vector((hx - 0.078 * sx, hy + 0.205 * sy, hz + 0.175 * sz)),
            Vector((hx - 0.165 * sx, hy + 0.105 * sy, hz + 0.175 * sz)),
        ],
        [
            Vector((hx - 0.072 * sx, hy - 0.052 * sy, hz + 0.248 * sz)),
            Vector((hx + 0.072 * sx, hy - 0.052 * sy, hz + 0.248 * sz)),
            Vector((hx + 0.095 * sx, hy + 0.080 * sy, hz + 0.248 * sz)),
            Vector((hx + 0.048 * sx, hy + 0.155 * sy, hz + 0.248 * sz)),
            Vector((hx - 0.048 * sx, hy + 0.155 * sy, hz + 0.248 * sz)),
            Vector((hx - 0.095 * sx, hy + 0.080 * sy, hz + 0.248 * sz)),
        ],
    ]
    body.loft(head_prism, p_main, closed=True, cap_start=p_main, cap_end=p_main)

    body.tag = "body"
    hip_z = 0.12
    top_z = max(hip_z + 0.24, nz - 0.025 * sz)
    mid_z = hip_z + (top_z - hip_z) * 0.44
    pory_rings = [
        [
            Vector((-body_r * 0.40, -body_r * 0.42, hip_z)),
            Vector((0.0, -body_r * 0.68, hip_z + 0.01)),
            Vector((body_r * 0.40, -body_r * 0.42, hip_z)),
            Vector((body_r * 0.64, 0.08, hip_z + 0.02)),
            Vector((body_r * 0.42, body_r * 0.78, hip_z + 0.06)),
            Vector((0.0, body_r * 0.92, hip_z + 0.08)),
            Vector((-body_r * 0.42, body_r * 0.78, hip_z + 0.06)),
            Vector((-body_r * 0.64, 0.08, hip_z + 0.02)),
        ],
        [
            Vector((-body_r * 0.64, -body_r * 0.54, mid_z)),
            Vector((0.0, -body_r * 1.08, mid_z - 0.02)),
            Vector((body_r * 0.64, -body_r * 0.54, mid_z)),
            Vector((body_r * 0.82, 0.08, mid_z)),
            Vector((body_r * 0.56, body_r * 0.92, mid_z + 0.04)),
            Vector((0.0, body_r * 1.06, mid_z + 0.06)),
            Vector((-body_r * 0.56, body_r * 0.92, mid_z + 0.04)),
            Vector((-body_r * 0.82, 0.08, mid_z)),
        ],
        [
            Vector((-body_r * 0.48, -body_r * 0.36, top_z - 0.04)),
            Vector((0.0, -body_r * 0.54, top_z - 0.03)),
            Vector((body_r * 0.48, -body_r * 0.36, top_z - 0.04)),
            Vector((body_r * 0.60, 0.06, top_z - 0.02)),
            Vector((body_r * 0.44, body_r * 0.64, top_z)),
            Vector((0.0, body_r * 0.74, top_z + 0.01)),
            Vector((-body_r * 0.44, body_r * 0.64, top_z)),
            Vector((-body_r * 0.60, 0.06, top_z - 0.02)),
        ],
        [
            Vector((-0.070, ny - 0.042, top_z + 0.038)),
            Vector((0.0, ny - 0.056, top_z + 0.038)),
            Vector((0.070, ny - 0.042, top_z + 0.038)),
            Vector((0.096, ny, top_z + 0.038)),
            Vector((0.068, ny + 0.072, top_z + 0.038)),
            Vector((0.0, ny + 0.088, top_z + 0.038)),
            Vector((-0.068, ny + 0.072, top_z + 0.038)),
            Vector((-0.096, ny, top_z + 0.038)),
        ],
    ]

    def _pory_pal(k: int, i: int) -> str:
        if k in (0, 1) and i in (0, 1):
            return p_cyan if k == 0 else p_hi
        return p_main

    body.loft(pory_rings, _pory_pal, closed=True, cap_start=p_cyan, cap_end=p_main)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        x_in = body_r * 0.56 * side
        x_mid = body_r * 0.96 * side
        x_out = body_r * 1.12 * side
        pontoon_rings = [
            [
                Vector((x_in, -0.22, 0.004)),
                Vector((x_out * 0.90, -0.18, 0.004)),
                Vector((x_out, 0.16, 0.004)),
                Vector((x_in, 0.18, 0.004)),
            ],
            [
                Vector((x_in, -0.12, 0.14)),
                Vector((x_out * 0.96, -0.06, 0.15)),
                Vector((x_out * 0.96, 0.20, 0.18)),
                Vector((x_in, 0.19, 0.16)),
            ],
            [
                Vector((x_in * 0.92, -0.02, 0.24)),
                Vector((x_mid * 0.96, 0.04, 0.25)),
                Vector((x_mid * 0.94, 0.17, 0.27)),
                Vector((x_in * 0.92, 0.15, 0.26)),
            ],
        ]
        body.loft(pontoon_rings, lambda k, _i: p_hi if k == 0 else p_cyan, closed=True, cap_start=p_cyan, cap_end=p_hi)

    body.tag = "tail"
    tail_rings = [
        [
            Vector((-0.054, body_r * 0.66, hip_z + 0.05)),
            Vector((0.054, body_r * 0.66, hip_z + 0.05)),
            Vector((0.044, body_r * 0.74, hip_z + 0.18)),
            Vector((-0.044, body_r * 0.74, hip_z + 0.18)),
        ],
        [
            Vector((-0.034, body_r + 0.16, hip_z + 0.24)),
            Vector((0.034, body_r + 0.16, hip_z + 0.24)),
            Vector((0.026, body_r + 0.11, hip_z + 0.34)),
            Vector((-0.026, body_r + 0.11, hip_z + 0.34)),
        ],
        [
            Vector((-0.010, body_r + 0.28, hip_z + 0.45)),
            Vector((0.010, body_r + 0.28, hip_z + 0.45)),
            Vector((0.008, body_r + 0.24, hip_z + 0.50)),
            Vector((-0.008, body_r + 0.24, hip_z + 0.50)),
        ],
    ]
    body.loft(tail_rings, lambda k, _i: p_hi if k == 1 else p_cyan, closed=True, cap_start=p_cyan, cap_end=p_hi)


def _build_bivalve(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Dramatic hinged faceted shells framing a flush recessed Joe face (Shellder tongue; Cloyster armored spikes + horn)."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "horn", "_white")
    p_horn = _pal_light_contrast(pal, "horn", "hi", "_white")
    p_core = _pal_dark_contrast(pal, "dark", "inner")
    (core_x, core_y, core_z), (core_rx, core_ry, core_rz) = _bivalve_core_geom(body_r, head_c, feats)

    if "spiked_bivalve" in feats:
        # Cloyster: dark pearl core + thick solid cupped double-walled violet outer/inner bivalve shells meeting solidly at bottom & back
        body.tag = "body"
        with _mat_slot(body, "gloss"):
            body.sphere((core_x, core_y, core_z), core_rx, core_ry, core_rz, p_core, segs=14, rings=8)

        def _build_cloyster_valve(tag: str, side: int) -> None:
            body.tag = tag
            z_levels = (
                (0.025, core_y + core_ry * 0.70, 0.065, core_y - 0.01, 0.044, 0.004),
                (0.115, core_y + core_ry * 1.12, 0.220, core_y - 0.05, 0.048, 0.012),
                (core_z - 0.04, core_y + core_ry * 1.24, 0.340, core_y - 0.08, 0.052, 0.016),
                (core_z + 0.11, core_y + core_ry * 1.18, 0.335, core_y - 0.07, 0.048, 0.016),
                (core_z + 0.23, core_y + core_ry * 0.96, 0.235, core_y - 0.03, 0.042, 0.010),
                (core_z + 0.31, core_y + core_ry * 0.68, 0.095, core_y + 0.04, 0.034, 0.004),
            )
            u_vals = (0.0, 0.32, 0.68, 1.0)
            rings = []
            for k_z, (zv, y_bk, x_out, y_fr, thick, sc_amp) in enumerate(z_levels):
                outer_pts = []
                inner_pts = []
                scallop = sc_amp * (1.0 if k_z % 2 == 0 else -0.6)
                for u in u_vals:
                    ang = u * math.pi * 0.92
                    x_edge = 0.005 if k_z == 0 else 0.14
                    px = (-0.018 * (1.0 - u) + math.sin(ang) * x_out + u * x_edge) * side
                    py = y_bk * (1.0 - u) + (y_fr - scallop) * u + (0.04 if 0.2 < u < 0.8 else 0.0)
                    in_x = px - side * thick * (0.35 + 0.65 * math.sin(ang))
                    in_y = py - thick * (0.80 * (1.0 - u) + 0.15 * u)
                    in_z = zv + (thick * 0.55 if k_z == 0 else (-thick * 0.45 if k_z == len(z_levels) - 1 else 0.0))
                    outer_pts.append(Vector((px, py, zv)))
                    inner_pts.append(Vector((in_x, in_y, in_z)))
                ring = outer_pts + list(reversed(inner_pts))
                if side < 0:
                    ring = list(reversed(ring))
                rings.append(ring)

            def _c_pal(_k: int, i: int) -> str:
                n_u = len(u_vals)
                if side > 0:
                    return p_main if i < n_u else p_dark
                return p_main if i >= n_u else p_dark

            with _mat_slot(body, "gloss"):
                body.loft(rings, _c_pal, closed=True, cap_start=p_dark, cap_end=p_dark)
                spike_specs = (
                    ((0.18 * side, core_y + 0.03, core_z + 0.22), (0.44 * side, core_y - 0.02, core_z + 0.36), 0.056),
                    ((0.29 * side, core_y + 0.05, core_z + 0.07), (0.56 * side, core_y + 0.02, core_z + 0.10), 0.058),
                    ((0.28 * side, core_y + 0.06, core_z - 0.11), (0.50 * side, core_y + 0.04, core_z - 0.18), 0.052),
                    ((0.16 * side, core_y + 0.14, core_z - 0.23), (0.28 * side, core_y + 0.16, core_z - 0.34), 0.042),
                    ((0.18 * side, core_y + 0.20, core_z + 0.13), (0.32 * side, core_y + 0.34, core_z + 0.21), 0.044),
                    ((0.19 * side, core_y + 0.22, core_z - 0.04), (0.34 * side, core_y + 0.37, core_z - 0.04), 0.044),
                )
                for b_pt, t_pt, r_sp in spike_specs:
                    body.cone(b_pt, t_pt, r_sp, p_horn, segs=8)

        _build_cloyster_valve("arm_l", 1)
        _build_cloyster_valve("arm_r", -1)
        body.tag = "body"
        with _mat_slot(body, "gloss"):
            body.sphere((0.0, core_y + 0.12, 0.08), 0.13, 0.10, 0.06, p_dark, segs=10, rings=5)
        body.tag = "head"
        with _mat_slot(body, "gloss"):
            body.cone((core_x, core_y + 0.01, core_z + core_rz * 0.78), (core_x, core_y - 0.05, core_z + core_rz + 0.26), 0.058, p_horn, segs=8)
    else:
        # Shellder: shadowed pearl core hosting flush Joe face + cupped fluted top/bottom clam shells + pink tongue
        body.tag = "body"
        with _mat_slot(body, "gloss"):
            body.sphere((core_x, core_y, core_z), core_rx, core_ry, core_rz, p_core, segs=14, rings=7)

        def _build_shellder_valve(tag: str, sign_z: float) -> None:
            body.tag = tag
            y_hinge = core_y + core_ry * 0.94
            stations = [
                (y_hinge, -0.010, 0.14, 0.025, 0.034, 0.004),
                (0.11, core_rz * 0.94 + 0.025, 0.24, 0.072, 0.038, 0.012),
                (-0.02, core_rz * 1.08 + 0.055, 0.28, 0.096, 0.040, 0.016),
                (-0.14, core_rz * 0.95 + 0.042, 0.26, 0.088, 0.038, 0.016),
                (-0.22, core_rz * 0.72 + 0.018, 0.22, 0.068, 0.032, 0.012),
            ]
            u_vals = (-1.0, -0.52, 0.0, 0.52, 1.0)
            rings = []
            for y_m, z_off, hw, cup, thick, flute in stations:
                outer_pts = []
                inner_pts = []
                for u in u_vals:
                    x = u * hw
                    rib = flute * math.cos(u * math.pi * 2.0)
                    z_out = core_z + sign_z * (z_off - cup * (u * u) + rib)
                    z_in = core_z + sign_z * (z_off - cup * (u * u) - thick)
                    if sign_z < 0:
                        z_out = max(0.02, z_out)
                        z_in = max(z_out + thick * 0.7, z_in)
                    outer_pts.append(Vector((x, y_m, z_out)))
                    inner_pts.append(Vector((x * 0.90, y_m + 0.012, z_in)))
                ring = outer_pts + list(reversed(inner_pts))
                if sign_z < 0:
                    ring = list(reversed(ring))
                rings.append(ring)

            def valve_pal(_k: int, i: int) -> str:
                n_u = len(u_vals)
                if sign_z > 0:
                    return p_main if i < n_u else p_dark
                return p_main if i >= n_u else p_dark

            body.loft(rings, valve_pal, closed=True, cap_start=p_dark, cap_end=p_dark)
            if sign_z > 0:
                for side in (1, -1):
                    body.cone(
                        (0.18 * side, -0.06, core_z + core_rz * 0.88),
                        (0.28 * side, -0.10, core_z + core_rz * 1.38),
                        0.044,
                        p_main,
                        segs=7,
                        r_tip=0.014,
                    )

        with _mat_slot(body, "gloss"):
            _build_shellder_valve("arm_l", +1.0)
            _build_shellder_valve("arm_r", -1.0)
            body.tag = "body"
            for side in (1, -1):
                body.cone(
                    (0.12 * side, core_y + core_ry * 0.76, core_z),
                    (0.28 * side, core_y + core_ry * 1.18, core_z + 0.06),
                    0.056,
                    p_main,
                    segs=7,
                )
        if "clam_tongue" in feats:
            p_tongue = _pal_get(pal, "tongue", "hi", "_pink")
            body.tag = "head"
            tz0 = core_z - core_rz * 0.65
            ty0 = core_y - core_ry * 0.78
            with _mat_slot(body, "gloss"):
                _catmull_tube(
                    body,
                    [(0.0, ty0 + 0.02, tz0 + 0.02), (0.0, ty0 - 0.14, tz0 - 0.03), (0.0, ty0 - 0.22, max(0.06, tz0 - 0.11))],
                    [(0.046, 0.022), (0.060, 0.024), (0.042, 0.018)],
                    segs=8,
                    samples=3,
                    pal_fn=p_tongue,
                    cap_end=p_tongue,
                )


def _build_seahorse(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Upright curved seahorse with tightly coiled spiral tail at Z=0, smooth flush chest belly & curved dorsal fins."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly")
    p_horn = _pal_get(pal, "horn", "hi", "main")
    _nx, ny, nz = _neck_target(head_c, head_s)
    is_seadra = "dorsal_spikes" in feats

    ctrl = [
        (0.0, -0.09, 0.165),
        (0.0, -0.155, 0.085),
        (0.0, -0.055, 0.045),
        (0.0, 0.085, 0.090),
        (0.0, 0.105, 0.240),
        (0.0, 0.020, 0.380),
        (0.0, ny, nz),
    ]
    radii = [
        (0.020, 0.020),
        (0.036, 0.036),
        (0.056, 0.056),
        (body_r * 0.64, body_r * 0.62),
        (body_r * 0.96, body_r * 0.92),
        (body_r * 0.78, body_r * 0.74),
        (0.095, 0.088),
    ]
    segs = 14
    front_dir = Vector((0.0, -0.96, -0.28)).normalized()

    def _seahorse_pal(k: int, _i: int, center: Vector, pos: Vector) -> str:
        if k >= 10:
            v = pos - center
            if v.length > 1e-6 and v.normalized().dot(front_dir) > 0.36:
                return p_hi
        return p_main

    _catmull_tube(
        body,
        ctrl,
        radii,
        segs=segs,
        samples=3,
        pal_fn=p_main,
        pal_pos_fn=_seahorse_pal,
        tag_fn=lambda t: "tail" if t < 0.45 else "body",
        cap_start=p_dark,
        cap_end=p_main,
    )
    # Tight inner curl tip nested inside spiral tail loop
    body.tag = "tail"
    body.sphere((0.0, -0.075, 0.135), 0.032, 0.032, 0.032, p_main, segs=8, rings=5)

    # Flush dorsal fin (Horsea cute scalloped fan; Seadra twin swept spiky wing-fins)
    if is_seadra:
        for z0, z1, y_out, n_sp in ((0.30, 0.48, body_r + 0.28, 3), (0.14, 0.29, body_r + 0.22, 2)):
            for side in (1, -1):
                sx_off = 0.014 * side
                _add_fin_blade(
                    body,
                    (sx_off, body_r * 0.74, z1 - 0.02),
                    (sx_off * 1.4, y_out, z1 + 0.05),
                    (sx_off * 1.2, y_out * 0.90, z0),
                    (sx_off, body_r * 0.76, z0 + 0.02),
                    (0.010 * side, 0.0, 0.0),
                    p_hi,
                    p_dark,
                    p_dark,
                    ray_count=n_sp,
                )
            with _mat_slot(body, "gloss"):
                for sp in range(n_sp):
                    frac = sp / max(1, n_sp - 1)
                    sz = z1 - (z1 - z0) * 0.75 * frac
                    body.cone((0.0, body_r + 0.14, sz), (0.0, y_out + 0.10, sz + 0.045), 0.024, p_horn, segs=7)
    else:
        _add_fin_blade(
            body,
            (0.0, body_r * 0.72, 0.40),
            (0.0, body_r + 0.24, 0.48),
            (0.0, body_r + 0.22, 0.21),
            (0.0, body_r * 0.74, 0.22),
            (0.016, 0.0, 0.0),
            p_hi,
            p_dark,
            p_dark,
            ray_count=4,
        )


def _build_fish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Sleek 18-seg goldfish with billowing beveled veil pectoral & double caudal fins, koi patches & dorsal fin."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "main")
    hx, hy, hz = head_c
    _nx, ny, nz = _neck_target(head_c, head_s)

    body.tag = "body"
    cz = max(0.32, hz - 0.11)
    is_seaking = "crown_fin" in feats
    segs = 16
    spine = [
        (ny, nz - 0.035, 0.092, 0.092),
        (-0.04, cz + 0.015, body_r * 0.88, body_r * 1.00),
        (body_r * 0.42, cz + 0.02, body_r * 0.94, body_r * 1.08),
        (body_r * 0.92, cz, body_r * 0.72, body_r * 0.92),
        (body_r * 1.38, cz - 0.02, body_r * 0.32, body_r * 0.46),
    ]
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / segs), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / segs))) for i in range(segs)]
        for sy, sz, rx, rz in spine
    ]

    def _fish_pal(k: int, i: int) -> str:
        if is_seaking:
            if k in (1, 2) and i in (6, 7, 8, 9, 10):
                return p_dark
            if k == 2 and i in (1, 2, 14, 15):
                return p_hi
            return p_main
        if (k == 2 and i in (6, 7, 8, 9, 10)) or (k == 4 and i in (5, 6, 7, 8, 9, 10, 11)):
            return p_dark
        return p_main

    with _mat_slot(body, "gloss"):
        body.loft(rings, _fish_pal, cap_start=p_main, cap_end=p_dark)

    # Tall scalloped ruffled dorsal fin
    d_base_y = 0.04
    d_top_z = cz + body_r + (0.24 if is_seaking else 0.20)
    d_rings = []
    for k, (yc, zc, hw, tilt) in enumerate(
        [
            (d_base_y + 0.02, cz + body_r * 0.88, 0.014, 0.0),
            (d_base_y + body_r * 0.44, cz + body_r * 1.05, 0.012, 0.018),
            (d_base_y + body_r * 0.72, d_top_z - 0.04, 0.009, 0.028),
            (d_base_y + body_r * 0.96, d_top_z, 0.006, 0.012),
        ]
    ):
        len_y = body_r * (0.94 - 0.14 * k)
        d_rings.append(
            [
                Vector((0.0, yc, zc)),
                Vector((hw, yc + len_y * 0.35, zc + 0.02 + tilt)),
                Vector((0.0, yc + len_y, zc - 0.03 + tilt)),
                Vector((-hw, yc + len_y * 0.35, zc + 0.02 + tilt)),
            ]
        )
    body.loft(d_rings, lambda k, _i: p_dark if k <= 1 else p_hi, cap_start=p_dark, cap_end=p_hi)

    # Gracefully curved scalloped ruffled veil pectoral fins draping outward & gently downward
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        fin_rings = []
        p_stations = [
            (body_r * 0.78 * side, -0.02, cz - 0.04, 0.055, 0.022),
            ((body_r + 0.11) * side, 0.07, cz - 0.08, 0.100, 0.036),
            ((body_r + 0.21) * side, 0.17, cz - 0.13, 0.145, 0.046),
            ((body_r + 0.29) * side, 0.29, cz - 0.16, 0.165, 0.034),
        ]
        for st_idx, (fx, fy, fz, chord, z_drape) in enumerate(p_stations):
            wave = 0.018 * math.sin(st_idx * 1.15)
            fin_rings.append(
                [
                    Vector((fx, fy - chord * 0.42, fz + z_drape * 0.45 + wave)),
                    Vector((fx, fy + chord * 0.06, fz + z_drape * 0.70 + wave)),
                    Vector((fx, fy + chord * 0.58, fz - z_drape * 0.65 - wave * 0.5)),
                    Vector((fx, fy + chord * 0.06, fz - z_drape * 0.50 + wave)),
                ]
            )
        with _mat_slot(body, "gloss"):
            body.loft(fin_rings, lambda k, _i: p_dark if k >= 2 else p_hi, cap_start=p_hi, cap_end=p_dark)

    # Billowing flowing multi-lobed princess koi caudal tail
    body.tag = "tail"
    py = body_r * 1.38
    for lobe_side, z_tilt, y_ext, span_z in ((1, 0.18, 0.44, 0.14), (-1, 0.18, 0.44, 0.14), (0, -0.05, 0.40, 0.12)):
        lx_tip = 0.15 * lobe_side
        t_rings = []
        for k, (yt, zt, xt, ch) in enumerate(
            [
                (py, cz - 0.01, lx_tip * 0.12, 0.055),
                (py + y_ext * 0.36, cz + z_tilt * 0.45, lx_tip * 0.45, span_z * 0.72),
                (py + y_ext * 0.74, cz + z_tilt * 0.92, lx_tip * 0.82, span_z * 0.98),
                (py + y_ext, cz + z_tilt * 1.05, lx_tip, span_z * 0.75),
            ]
        ):
            th_t = 0.012 * (1.0 - 0.55 * (k / 3.0))
            t_rings.append(
                [
                    Vector((xt, yt, zt + ch * 0.65)),
                    Vector((xt + th_t, yt + 0.02, zt)),
                    Vector((xt, yt, zt - ch * 0.55)),
                    Vector((xt - th_t, yt + 0.02, zt)),
                ]
            )
        with _mat_slot(body, "gloss"):
            body.loft(
                t_rings,
                lambda k, _i: (p_dark if is_seaking else p_hi) if k >= 2 else (p_hi if is_seaking else p_dark),
                cap_start=p_dark,
                cap_end=p_dark,
            )


def _build_jellyfish(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Unified bulbous jellyfish dome with flush Joe face + seated ruby crystal domes + wavy curled tentacles."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_ruby = _pal_get(pal, "gem", "hi", "dark", "_red")
    p_horn = _pal_get(pal, "horn", "hi", "main")
    bell_c, (bell_rx, bell_ry, bell_rz), _fc, _fr, _fs, is_cruel = _jellyfish_bell_geom(body_r, head_c, feats)
    bx, by, bz = bell_c

    body.tag = "head"
    with _mat_slot(body, "gloss"):
        if is_cruel:
            bell_sec = core.Sec(
                [
                    (bz - bell_rz * 0.68, by + 0.01, bell_rx * 0.96, bell_ry * 0.92, bell_ry * 0.94),
                    (bz - bell_rz * 0.22, by, bell_rx * 1.18, bell_ry * 1.04, bell_ry * 1.06),
                    (bz + bell_rz * 0.18, by + 0.01, bell_rx * 1.02, bell_ry * 0.96, bell_ry * 0.98),
                    (bz + bell_rz * 0.62, by + 0.02, bell_rx * 0.78, bell_ry * 0.76, bell_ry * 0.78),
                    (bz + bell_rz * 0.94, by + 0.03, bell_rx * 0.34, bell_ry * 0.36, bell_ry * 0.36),
                ],
                pf=0.96,
                pb=1.0,
            )
            body.loft([bell_sec.ring(z, 16) for z in bell_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            for side in (1, -1):
                body.sphere(
                    (bx + bell_rx * 0.98 * side, by + 0.05, bz - bell_rz * 0.34),
                    body_r * 0.36,
                    body_r * 0.24,
                    body_r * 0.14,
                    p_main,
                    segs=10,
                    rings=5,
                )
            body.sphere((bx, by - bell_ry * 0.76, bz + bell_rz * 0.44), body_r * 0.21, body_r * 0.16, body_r * 0.22, p_ruby, segs=10, rings=6)
            for side in (1, -1):
                c_pos = (bx + bell_rx * 0.56 * side, by - bell_ry * 0.24, bz + bell_rz * 0.54)
                body.sphere(c_pos, body_r * 0.54, body_r * 0.48, body_r * 0.46, p_ruby, segs=12, rings=6)
                body.octa((c_pos[0] + 0.02 * side, c_pos[1] - body_r * 0.14, c_pos[2] + body_r * 0.10), body_r * 0.34, body_r * 0.32, body_r * 0.30, p_ruby)
            for side in (1, -1):
                _catmull_tube(
                    body,
                    [
                        (0.055 * side, by - bell_ry * 0.76, bz - bell_rz * 0.58),
                        (0.088 * side, by - bell_ry * 0.92, bz - bell_rz * 0.88),
                        (0.036 * side, by - bell_ry * 0.78, bz - bell_rz * 1.22),
                    ],
                    [(0.026, 0.026), (0.022, 0.022), (0.009, 0.009)],
                    segs=7,
                    samples=3,
                    pal_fn=p_main,
                    cap_end=p_horn,
                )
        else:
            bell_sec = core.Sec(
                [
                    (bz - bell_rz * 0.90, by + 0.02, bell_rx * 0.96, bell_ry * 0.92, bell_ry * 0.94),
                    (bz - bell_rz * 0.62, by, bell_rx * 0.94, bell_ry * 0.92, bell_ry * 0.94),
                    (bz - bell_rz * 0.08, by, bell_rx * 1.02, bell_ry * 1.00, bell_ry * 1.02),
                    (bz + bell_rz * 0.48, by + 0.01, bell_rx * 0.88, bell_ry * 0.86, bell_ry * 0.88),
                    (bz + bell_rz * 0.92, by + 0.02, bell_rx * 0.36, bell_ry * 0.38, bell_ry * 0.38),
                ],
                pf=0.95,
                pb=1.0,
            )
            body.loft([bell_sec.ring(z, 16) for z in bell_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            body.sphere((bx, by - bell_ry * 0.78, bz + bell_rz * 0.40), body_r * 0.24, body_r * 0.18, body_r * 0.24, p_ruby, segs=10, rings=6)
            for side in (1, -1):
                c_pos = (bx + bell_rx * 0.68 * side, by - bell_ry * 0.24, bz + bell_rz * 0.36)
                body.sphere(c_pos, body_r * 0.50, body_r * 0.48, body_r * 0.52, p_ruby, segs=12, rings=6)
                body.octa((c_pos[0] + 0.02 * side, c_pos[1] - body_r * 0.12, c_pos[2] + body_r * 0.08), body_r * 0.32, body_r * 0.32, body_r * 0.34, p_ruby)

    body.tag = "body"
    skirt_z = bz - bell_rz * 0.86
    body.sphere((bx, by + 0.02, skirt_z + 0.03), body_r * 0.76, body_r * 0.70, body_r * 0.42, p_dark, segs=12, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        _catmull_tube(
            body,
            [
                (bx + body_r * 0.45 * side, by - 0.02, skirt_z),
                (bx + body_r * 1.05 * side, by + 0.06, skirt_z * 0.56),
                (bx + body_r * 1.56 * side, by + 0.16, 0.08),
                (bx + body_r * 1.92 * side, by + 0.08, 0.15),
                (bx + body_r * 1.84 * side, by - 0.04, 0.29),
            ],
            [(0.026, 0.026), (0.022, 0.022), (0.020, 0.020), (0.024, 0.024), (0.015, 0.015)],
            segs=7,
            samples=3,
            pal_fn=p_horn if is_cruel else p_dark,
            cap_end=p_horn,
        )

    n_inner = 6 if is_cruel else 4
    for i in range(n_inner):
        ang = -math.pi * 0.72 + math.pi * 1.44 * i / max(1, n_inner - 1)
        tx = math.cos(ang) * body_r * 0.56
        ty = by + 0.03 + math.sin(ang) * body_r * 0.46
        wave = 0.06 * (1 if i % 2 == 0 else -1)
        body.tag = "leg_l" if tx > 0.03 else ("leg_r" if tx < -0.03 else "tail")
        _catmull_tube(
            body,
            [
                (bx + tx * 0.75, ty, skirt_z),
                (bx + tx * 1.12 + wave, ty + 0.05, skirt_z * 0.62),
                (bx + tx * 1.24 - wave, ty + 0.10, skirt_z * 0.28),
                (bx + tx * 1.38 + wave * 0.5, ty + 0.14, 0.028),
            ],
            [(0.024, 0.024), (0.020, 0.020), (0.016, 0.016), (0.012, 0.012)],
            segs=7,
            samples=3,
            pal_fn=p_dark if i % 2 == 0 else p_horn,
            cap_end=p_dark,
        )


def _build_seal(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Sleek continuous arched pinniped seal/manatee curving gracefully to wide flared dual-lobe tail fluke."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "main")
    p_horn = _pal_get(pal, "horn", "hi", "main")
    hx, hy, hz = head_c
    _nx, ny, nz = _neck_target(head_c, head_s)
    is_dewgong = body_r >= 0.25

    ctrl = [
        (0.0, body_r * (1.88 if is_dewgong else 1.70), 0.072),
        (0.0, body_r * (1.10 if is_dewgong else 0.96), 0.145),
        (0.0, 0.04, 0.178),
        (0.0, -body_r * 0.66, 0.250),
        (0.0, ny, nz),
    ]
    radii = [
        (0.052, 0.046),
        (body_r * 0.70, body_r * 0.64),
        (body_r * 0.96, body_r * 0.86),
        (body_r * 0.82, body_r * 0.78),
        (0.112, 0.102),
    ]
    _catmull_tube(
        body,
        ctrl,
        radii,
        segs=14,
        samples=3,
        pal_fn=p_main,
        tag_fn=lambda t: "tail" if t < 0.24 else "body",
        cap_start=p_main,
        cap_end=p_main,
    )
    # Sculpted curved multi-station teardrop paddle flippers (NOT thin flat pencils!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        fl_rings = []
        stations = [
            (body_r * 0.74 * side, -body_r * 0.44, 0.135, 0.058, 0.032),
            ((body_r + 0.12) * side, -body_r * 0.22, 0.068, 0.072, 0.025),
            ((body_r + 0.24) * side, 0.04, 0.032, 0.078, 0.017),
            ((body_r + 0.29) * side, 0.22, 0.024, 0.042, 0.009),
        ]
        for fx, fy, fz, cy_h, th in stations:
            fl_rings.append(
                [
                    Vector((fx, fy - cy_h * 0.62, fz + 0.004)),
                    Vector((fx, fy + cy_h * 0.04, fz + th)),
                    Vector((fx, fy + cy_h * 0.72, fz - 0.006)),
                    Vector((fx, fy + cy_h * 0.04, fz - th)),
                ]
            )
        body.loft(fl_rings, p_main, cap_start=p_main, cap_end=p_hi)

    # Wide gracefully flared dual-lobe aquatic tail fluke
    body.tag = "tail"
    ty0 = body_r * (1.86 if is_dewgong else 1.68)
    for side in (1, -1):
        fluke_rings = []
        for fx, fy, fz, ch, th in (
            (0.02 * side, ty0 - 0.02, 0.072, 0.056, 0.026),
            (0.11 * side, ty0 + 0.12, 0.066, 0.088, 0.020),
            (0.22 * side, ty0 + 0.25, 0.058, 0.092, 0.012),
            (0.29 * side, ty0 + 0.30, 0.050, 0.042, 0.006),
        ):
            fluke_rings.append(
                [
                    Vector((fx, fy - ch * 0.45, fz)),
                    Vector((fx, fy + ch * 0.05, fz + th)),
                    Vector((fx, fy + ch * 0.62, fz)),
                    Vector((fx, fy + ch * 0.05, fz - th)),
                ]
            )
        body.loft(fluke_rings, lambda k, _i: p_dark if k >= 2 else p_main, cap_start=p_main, cap_end=p_dark)

    # Twin small upward lower ivory tusks framing chin cleanly
    body.tag = "head"
    with _mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((hx + 0.042 * side, hy - 0.105, hz - 0.118), (hx + 0.052 * side, hy - 0.122, hz - 0.072), 0.016, p_horn, segs=6)


def _build_crab(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Broad smooth two-tone coral & cream crab carapace dome, 4 splayed jointed crab legs & curved pincer claws."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "horn")
    p_horn = _pal_get(pal, "horn", "hi", "main")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)
    is_king = "king_claw" in feats

    body.tag = "body"
    cz = max(0.24, nz - 0.04)
    rx_c, ry_c, rz_c = body_r * 1.36, body_r * 1.04, body_r * 0.68
    crab_sec = core.Sec(
        [
            (cz - rz_c * 0.84, 0.02, rx_c * 0.54, ry_c * 0.54, ry_c * 0.54),
            (cz - rz_c * 0.38, 0.01, rx_c * 0.90, ry_c * 0.88, ry_c * 0.90),
            (cz + rz_c * 0.04, 0.01, rx_c, ry_c, ry_c * 1.02),
            (cz + rz_c * 0.52, 0.00, rx_c * 0.82, ry_c * 0.80, ry_c * 0.84),
            (cz + rz_c * 0.94, ny * 0.5, rx_c * 0.42, ry_c * 0.42, ry_c * 0.44),
        ],
        pf=0.92,
        pb=1.0,
    )
    with _mat_slot(body, "gloss"):
        body.loft([crab_sec.ring(z, 16) for z in crab_sec.z], lambda k, _i: p_hi if k <= 1 else p_main, cap_start=p_hi, cap_end=p_main)
        # Cute small cheek fangs at lower rim (away from eyes)
        for side in (1, -1):
            body.cone((0.068 * side, -ry_c * 0.78, cz - rz_c * 0.14), (0.088 * side, -ry_c * 0.90, cz + 0.01), 0.018, p_horn, segs=6)

    # 4 splayed jointed crab legs grounded cleanly at Z=0.015
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        for ly_off, s_reach in ((-0.07, 1.0), (0.09, 1.04)):
            p0 = (rx_c * 0.82 * side, ly_off, cz - 0.02)
            p1 = ((rx_c + 0.14 * s_reach) * side, ly_off + 0.02, cz + 0.05)
            p2 = ((rx_c + 0.22 * s_reach) * side, ly_off + 0.01, 0.015)
            body.limb([(p0, 0.028, 0.028), (p1, 0.023, 0.023), (p2, 0.010, 0.010)], p_dark, segs=7, cap_end=p_dark, smooth_path=False)

    # Muscular arm stalks + bold curved crab pincers (1.65x giant left pincer on Kingler)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sc = 1.65 if (is_king and side == 1) else 1.0
        sh = (rx_c * 0.84 * side, -0.02, cz + 0.02)
        el = ((rx_c + 0.14) * side, -0.07, cz + 0.11)
        wr = ((rx_c + 0.18 * sc) * side, -0.15, cz + 0.22 * min(sc, 1.35))
        body.limb([(sh, 0.030, 0.030), (el, 0.026, 0.026), (wr, 0.034 * sc, 0.034 * sc)], p_main, segs=8, smooth_path=False)
        with _mat_slot(body, "gloss"):
            body.sphere(wr, 0.064 * sc, 0.072 * sc, 0.056 * sc, p_main, segs=9, rings=5)
            # Curved upper crab dactyl & lower fixed pincer thumb
            up_pts = [
                (wr, 0.044 * sc, 0.044 * sc),
                ((wr[0] - 0.01 * side, wr[1] - 0.10 * sc, wr[2] + 0.08 * sc), 0.038 * sc, 0.038 * sc),
                ((wr[0] - 0.045 * side, wr[1] - 0.19 * sc, wr[2] + 0.04 * sc), 0.012 * sc, 0.012 * sc),
            ]
            lo_pts = [
                (wr, 0.036 * sc, 0.036 * sc),
                ((wr[0] - 0.01 * side, wr[1] - 0.09 * sc, wr[2] - 0.025 * sc), 0.030 * sc, 0.030 * sc),
                ((wr[0] - 0.04 * side, wr[1] - 0.17 * sc, wr[2] + 0.005 * sc), 0.010 * sc, 0.010 * sc),
            ]
            body.limb(up_pts, p_main, segs=7, cap_end=p_main, smooth_path=False)
            body.limb(lo_pts, p_hi, segs=7, cap_end=p_hi, smooth_path=False)

    if is_king:
        body.tag = "head"
        crown_z = hz + 0.15 * sz
        with _mat_slot(body, "gloss"):
            for ox, oy_c, oz, rad_c in ((0.0, 0.02, 0.21, 0.044), (0.085, 0.02, 0.16, 0.038), (-0.085, 0.02, 0.16, 0.038), (0.145, 0.03, 0.11, 0.030), (-0.145, 0.03, 0.11, 0.030)):
                body.cone((hx + ox * 0.58, hy + oy_c, crown_z), (hx + ox, hy + oy_c, crown_z + oz), rad_c, p_main, segs=7)


def _build_snorlax(body: core.Part, pal: dict[str, str], head_c, head_s, body_r: float, feats: set[str]):
    """Unified plump pear-shaped bear body: continuous rounded shoulders -> clawed arms, huge cream belly, seated 3-toed paws."""
    p_main = _pal_get(pal, "main", "primary")
    p_dark = _pal_get(pal, "dark", "accent", "main")
    p_hi = _pal_get(pal, "hi", "cream", "belly")
    p_horn = _pal_light_contrast(pal, "horn", "hi", "_white")
    hx, hy, hz = head_c
    sx, sy, sz = head_s
    _nx, ny, nz = _neck_target(head_c, head_s)

    hip_z = 0.16
    top_z = max(hip_z + 0.38, nz - 0.015 * sz)
    span = top_z - hip_z
    body.tag = "body"
    snor_sec = core.Sec(
        [
            (0.06, 0.02, body_r * 0.96, body_r * 0.88, body_r * 0.94),
            (hip_z + span * 0.14, 0.00, body_r * 1.32, body_r * 1.18, body_r * 1.18),
            (hip_z + span * 0.42, -0.02, body_r * 1.30, body_r * 1.16, body_r * 1.14),
            (hip_z + span * 0.68, -0.04, body_r * 1.12, body_r * 0.98, body_r * 0.98),
            (hip_z + span * 0.84, -0.05, body_r * 0.90, body_r * 0.72, body_r * 0.76),
            (hip_z + span * 0.93, 0.5 * (-0.05 + ny), body_r * 0.68, body_r * 0.48, body_r * 0.54),
            (top_z, ny, max(0.14, 0.162 * sx), max(0.12, 0.142 * sy), max(0.13, 0.152 * sy)),
        ],
        pf=0.90,
        pb=1.0,
    )
    segs = 16
    wide_belly = (13, 14, 15, 0, 1, 2)
    mid_belly = (14, 15, 0, 1)
    top_belly = (15, 0)

    def snor_pal(k: int, i: int) -> str:
        if k in (0, 1, 2) and i in wide_belly:
            return p_hi
        if k == 3 and i in mid_belly:
            return p_hi
        if k == 4 and i in top_belly:
            return p_hi
        return p_main

    body.loft([snor_sec.ring(z, segs) for z in snor_sec.z], snor_pal, cap_start=p_main, cap_end=p_main)

    mid_z = 0.5 * (hip_z + top_z)
    sh_z = hip_z + span * 0.76
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = (body_r * 0.84 * side, -0.01, sh_z)
        el = (body_r * 1.18 * side, -0.04, mid_z + 0.02)
        wr = (body_r * 1.24 * side, -0.14, hip_z + 0.12)
        _catmull_tube(
            body,
            [sh, el, wr],
            [(0.105, 0.102), (0.092, 0.090), (0.072, 0.070)],
            segs=9,
            samples=3,
            pal_fn=p_main,
            cap_start=p_main,
            cap_end=p_main,
        )
        body.sphere(wr, 0.074, 0.078, 0.068, p_main, segs=8, rings=5)
        with _mat_slot(body, "gloss"):
            for c_i in range(4):
                off = -0.036 + 0.024 * c_i
                body.cone(
                    (wr[0] + off * 0.7 + 0.022 * side, wr[1] - 0.055, wr[2] - 0.022),
                    (wr[0] + off + 0.038 * side, wr[1] - 0.105, wr[2] - 0.055),
                    0.013,
                    p_horn,
                    segs=6,
                )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = body_r * 0.82 * side
        fy_hip = -body_r * 0.36
        body.sphere((fx * 0.88, fy_hip + 0.06, 0.13), 0.128, 0.128, 0.112, p_main, segs=10, rings=6)
        paw_c = (fx, fy_hip - 0.11, 0.105)
        body.sphere(paw_c, 0.128, 0.112, 0.116, p_hi, segs=12, rings=6)
        body.sphere((fx, fy_hip - 0.12, 0.048), 0.112, 0.124, 0.048, p_hi, segs=10, rings=5)
        body.sphere((paw_c[0] + 0.012 * side, paw_c[1] - 0.088, paw_c[2] - 0.010), 0.068, 0.032, 0.064, p_dark, segs=10, rings=5)
        with _mat_slot(body, "gloss"):
            for ang in (-0.38, 0.0, 0.38):
                cx_t = paw_c[0] + math.sin(ang) * 0.095 + 0.018 * side
                cy_t = paw_c[1] - 0.055
                cz_t = paw_c[2] + math.cos(ang) * 0.092
                body.cone((cx_t, cy_t, cz_t), (cx_t + math.sin(ang) * 0.025, cy_t - 0.058, cz_t + 0.042), 0.024, p_horn, segs=7)


# --------------------------------------------------------------------------------------
# Main Creature Builder
_HEAD_SHAPES: dict[str, tuple[float, float, float]] = {
    "wide_dino": (0.220, 0.214, 0.172),
    "round_puff": (0.195, 0.188, 0.182),
    "sleek_fox": (0.184, 0.205, 0.166),
    "equine": (0.168, 0.232, 0.176),
    "avian": (0.168, 0.192, 0.166),
    "serpent": (0.196, 0.212, 0.156),
    "bug_oval": (0.176, 0.176, 0.164),
    "muscular_rep": (0.192, 0.188, 0.182),
    "bulbous": (0.202, 0.202, 0.176),
    "default": (0.186, 0.186, 0.172),
}


def _infer_head_shape(cid: str, btype: str, bprof: str, feats: set[str]) -> str:
    if cid.startswith(("rapidash", "ponyta")) or bprof == "quad_equine":
        return "equine"
    if (
        cid.startswith((
            "ivysaur", "venusaur", "charmeleon", "charizard", "wartortle", "blastoise",
            "nidoqueen", "nidoking", "golduck", "slowpoke", "slowbro", "snorlax",
            "rhydon", "kangaskhan", "lickitung", "cubone", "marowak",
        ))
        or bprof in ("biped_kaiju", "biped_dino")
    ):
        return "wide_dino"
    if cid.startswith(("machop", "machoke", "machamp", "hitmon")):
        return "muscular_rep"
    if cid.startswith(("ekans", "arbok")) or btype == "serpent":
        return "serpent"
    if btype == "avian" or bprof.startswith("avian"):
        return "avian"
    if cid.startswith((
        "vulpix", "ninetales", "meowth", "persian", "growlithe", "arcanine",
        "kadabra", "alakazam", "abra", "rattata", "raticate", "nidoran", "nidorin",
        "sandshrew", "sandslash", "eevee", "jolteon", "flareon", "vaporeon",
    )):
        return "sleek_fox"
    if btype in ("insect", "caterpillar") or cid.startswith((
        "caterpie", "butterfree", "weedle", "beedrill", "paras", "parasect",
        "venonat", "venomoth", "pinsir", "scyther",
    )):
        return "bug_oval"
    if cid.startswith(("clef", "jiggly", "wiggly", "poli", "psyduck", "chansey", "mr")) or bprof in ("biped_puff", "biped_duck"):
        return "round_puff"
    if btype == "pitcher" or cid.startswith("bellsprout"):
        return "bulbous"
    return "default"


def _sculpted_head_geom(
    head_s: tuple[float, float, float],
    shape_spec,
    cid: str,
    btype: str,
    bprof: str,
    feats: set[str],
) -> tuple[tuple[float, float, float], tuple[float, float]]:
    if isinstance(shape_spec, (tuple, list)) and len(shape_spec) == 3:
        base = tuple(float(v) for v in shape_spec)
    else:
        key = str(shape_spec) if shape_spec in _HEAD_SHAPES else _infer_head_shape(cid, btype, bprof, feats)
        base = _HEAD_SHAPES[key]
    rx = base[0] * head_s[0]
    ry = base[1] * head_s[1]
    rz = base[2] * head_s[2]
    fs_z = 0.78
    target_w = 0.92 * rz * math.sin(math.radians(44.0 * fs_z))
    ratio_x = min(0.86, max(-0.86, target_w / max(rx, 1e-4)))
    fs_x = max(0.46, min(0.84, math.degrees(math.asin(ratio_x)) / 42.0))
    return (rx, ry, rz), (fs_x, fs_z)


# --------------------------------------------------------------------------------------
def _quad_geom(bprof: str, body_r: float, head_c: tuple[float, float, float], cid: str = "") -> dict[str, float]:
    """Return consistent quadruped spine & leg placement metrics for geometry and armature."""
    if bprof == "quad_equine":
        w_eq = 1.30 if cid.startswith("rapidash") else (1.20 if cid.startswith("ponyta") else 1.0)
        return {
            "torso_z": min(0.46, max(0.41, head_c[2] - 0.28)),
            "y_chest": -body_r * 1.02,
            "y_mid": body_r * 0.42,
            "y_rump": body_r * 1.88,
            "leg_xf": body_r * 0.60 * w_eq,
            "leg_xr": body_r * 0.64 * (1.08 if cid.startswith(("rapidash", "ponyta")) else 1.0),
        }
    if bprof == "quad_heavy":
        return {
            "torso_z": min(0.32, max(0.24, head_c[2] - 0.16)),
            "y_chest": -body_r * 0.96,
            "y_mid": body_r * 0.40,
            "y_rump": body_r * 1.76,
            "leg_xf": body_r * 0.80,
            "leg_xr": body_r * 0.84,
        }
    if bprof == "quad_shell":
        return {
            "torso_z": 0.16,
            "y_chest": -body_r * 0.68,
            "y_mid": 0.04,
            "y_rump": body_r * 0.90,
            "leg_xf": body_r * 0.72,
            "leg_xr": body_r * 0.76,
        }
    return {
        "torso_z": min(0.31, max(0.23, head_c[2] - 0.15)),
        "y_chest": -body_r * 0.94,
        "y_mid": body_r * 0.38,
        "y_rump": body_r * 1.72,
        "leg_xf": body_r * 0.68,
        "leg_xr": body_r * 0.72,
    }


def build_gen1_creature(spec: dict):
    """Build and export one Gen 1 Copollamon creature GLB (and optional PNG preview) from a spec dict."""
    cid = spec["id"]
    title = spec.get("title", cid.capitalize())
    seed = int(spec.get("seed", sum(ord(c) for c in cid) * 17))
    btype = spec.get("body_type", "biped")
    bprof = spec.get("body_profile", "")
    feats = set(spec.get("features", []))
    pal = {"skin": joe_face.JOE_SKIN_HEX, **spec["palette"]}
    _ensure_pal_fallbacks(pal)
    p_main = _pal_get(pal, "main", "primary", "body")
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
        "exeggutor": (0.0, -0.05, 1.02),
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
    profile_heads = {
        "quad_equine": (0.0, -body_r * 1.18, 0.72),
        "quad_heavy": (0.0, -body_r * 1.08, 0.48),
        "quad_shell": (0.0, -body_r * 0.92, 0.24),
        "biped_kaiju": (0.0, -0.05, 0.48 + body_h * 0.54 + 0.14),
        "biped_lean": (0.0, -0.05, 0.46 + body_h * 0.50 + 0.14),
        "biped_puff": (0.0, -0.06, 0.34 + body_h * 0.44 + 0.10),
        "kabutops": (0.0, -0.06, 0.85),
        "haunter_ghost": (0.0, -0.14, 0.54),
        "avian_regal": (0.0, -0.06, 0.80),
        "avian_pterosaur": (0.0, -0.08, 0.74),
    }
    head_c = tuple(spec.get("head_c", profile_heads.get(bprof, default_heads.get(btype, (0.0, -0.05, 0.72)))))
    head_s = tuple(spec.get("head_s", (0.94, 0.90, 0.90)))
    raw_cm = spec.get("cowl_main", p_main)
    raw_ca = spec.get("cowl_accent", p_dark)
    cowl_main = raw_cm if (raw_cm is None or raw_cm in pal) else p_main
    cowl_accent = raw_ca if (raw_ca is None or raw_ca in pal) else p_dark

    _FX_CTX.clear()
    col = core.reset_scene_state(pal, TAGS)
    mat_pal = core.make_pbr_materials(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=512)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    default_face_mode = "sculpted"
    if (
        btype in ("starfish", "pokeball", "magnet", "exeggcute", "bivalve", "tangela", "radish", "jellyfish", "blob", "cocoon", "diglett")
        or (btype == "pitcher" and "pitcher_lid" in feats)
        or ("orb_body" in feats)
        or ("spring_limbs" in feats)
        or ("stag_pincers" in feats)
        or bprof in ("biped_puff", "biped_ape_sphere", "biped_boulder", "quad_shell", "haunter_ghost")
    ):
        default_face_mode = "flush"
    face_mode = spec.get("face_mode", default_face_mode)
    head_radii, sculpted_fscale = _sculpted_head_geom(head_s, spec.get("head_shape"), cid, btype, bprof, feats)
    active_head_radii = head_radii if face_mode == "sculpted" else None

    body = core.Part(f"{title}_Body")

    if face_mode == "none":
        pass
    elif face_mode == "flush":
        flush_protrude = 0.008
        if btype == "starfish":
            flush_c = (0.0, 0.04, 0.38)
            flush_r = (0.142, 0.136, 0.148)
            flush_scale = (0.86, 0.86)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.010
        elif btype == "pokeball":
            flush_c, r_pb = _pokeball_geom(body_r, head_c)
            flush_r = (r_pb, r_pb, r_pb)
            flush_scale = (0.76, 0.76)
            flush_rim = None
            flush_tag = "body"
        elif btype == "magnet":
            flush_c, r_mg = _magnet_geom(body_r, head_c, feats)
            flush_r = (r_mg, r_mg, r_mg)
            flush_scale = (0.76, 0.76)
            flush_rim = cowl_accent
            flush_tag = "body"
        elif "orb_body" in feats:
            flush_c, r_ob = _orb_body_geom(body_r, head_c)
            flush_r = (r_ob, r_ob, r_ob)
            flush_scale = (0.78, 0.78)
            flush_rim = cowl_accent
            flush_tag = "body"
        elif btype == "bivalve":
            flush_c, flush_r = _bivalve_core_geom(body_r, head_c, feats)
            flush_scale = (0.74, 0.74)
            flush_rim = cowl_accent
            flush_tag = "body"
        elif btype == "tangela":
            flush_c, flush_r = _tangela_core_geom(body_r, head_c)
            flush_scale = (0.70, 0.68)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.010
        elif btype == "jellyfish":
            _bc, _br, flush_c, flush_r, flush_scale, _is_cr = _jellyfish_bell_geom(body_r, head_c, feats)
            flush_rim = None
            flush_tag = "head"
            flush_protrude = 0.015 if _is_cr else 0.010
        elif bprof == "haunter_ghost":
            _hc, _hr, flush_c, flush_r, flush_scale = _haunter_geom(body_r)
            flush_rim = None
            flush_tag = "head"
            flush_protrude = 0.010
        elif btype == "radish":
            flush_c, flush_r = _radish_bulb_geom(body_r)
            flush_scale = (0.76, 0.76)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.009
        elif bprof in ("biped_puff", "biped_ape_sphere", "biped_boulder"):
            _pc, _pr, flush_c, flush_r, flush_scale = _puff_flush_geom(body_r, feats, cid=cid)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.010
        elif bprof == "quad_shell":
            flush_c, flush_r, flush_scale = _kabuto_flush_face_geom(body_r)
            flush_rim = None
            flush_tag = "head"
            flush_protrude = 0.009
        elif btype == "exeggcute":
            _tag0, flush_c, flush_r, _hf0, _ck0 = _exeggcute_eggs()[0]
            flush_scale = (0.74, 0.74)
            flush_rim = None
            flush_tag = "body"
        elif btype == "pitcher" and "pitcher_lid" in feats:
            _pc, _pr, _lz, flush_c, flush_r, flush_scale, _iv = _pitcher_flush_geom(body_r, feats)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.011
        elif btype == "blob":
            _dc, _dr, flush_c, flush_r, flush_scale = _blob_flush_geom(body_r)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.011
        elif "spring_limbs" in feats:
            _cz_sp, flush_c, flush_r, flush_scale = _spring_torso_flush_geom(body_r, head_c, head_s)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.010
        elif "stag_pincers" in feats:
            _cz_st, flush_c, flush_r, flush_scale = _stag_torso_flush_geom(body_r, head_c, head_s)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.011
        elif btype == "cocoon":
            flush_c, flush_r, flush_scale, _ik = _cocoon_flush_geom(body_r, feats)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.011
        elif btype == "diglett":
            flush_c, flush_r, flush_scale = _diglett_flush_geom(body_r)
            if "multi_heads" in feats:
                flush_c = (0.0, 0.015, 0.248)
                flush_r = (flush_r[0] * 1.04, flush_r[1] * 1.02, flush_r[2] * 1.10)
            flush_rim = None
            flush_tag = "body"
            flush_protrude = 0.010
        elif "bat_maw" in feats:
            flush_c = (0.0, 0.0, 0.585)
            flush_r = (body_r * 0.90, body_r * 0.78, 0.195)
            flush_scale = (0.58, 0.52)
            flush_rim = None
            flush_tag = "head"
            flush_protrude = 0.012
        else:
            flush_c = head_c
            flush_r = (0.16 * head_s[0], 0.15 * head_s[1], 0.17 * head_s[2])
            flush_scale = (0.78, 0.78)
            flush_rim = cowl_accent
            flush_tag = "head"

        head_part, uv_fn = joe_face.build_flush_face_plate(
            f"{title}_Head",
            flush_c,
            flush_r,
            face_scale=flush_scale,
            bone_tag=flush_tag,
            rim_part=body if flush_rim is not None else None,
            rim_pal=flush_rim,
            rim_width=0.018,
            protrude=flush_protrude,
        )
        core.finalize(head_part, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if btype == "magnet" and "triple_magnet" in feats:
            r_sub = body_r * 0.83
            for idx, sub_tag, _sub_c, _sub_s, sph_c in _magneton_sub_heads():
                sub_head_part, sub_uv_fn = joe_face.build_flush_face_plate(
                    f"{title}_Head_{idx}",
                    sph_c,
                    (r_sub, r_sub, r_sub),
                    face_scale=(0.74, 0.74),
                    bone_tag=sub_tag,
                    rim_part=body,
                    rim_pal=cowl_accent,
                    rim_width=0.015,
                    protrude=0.008,
                )
                core.finalize(sub_head_part, mat_face, col, seed=seed + 10 + idx, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if "orb_body" in feats and "twin_mine" in feats:
            ob_c, _ = _orb_body_geom(body_r, head_c)
            sec_c, sec_r = _twin_mine_geom(body_r, ob_c[2])
            sub_head_part, sub_uv_fn = joe_face.build_flush_face_plate(
                f"{title}_Head_1",
                sec_c,
                (sec_r, sec_r, sec_r),
                face_scale=(0.74, 0.74),
                bone_tag="body",
                rim_part=body,
                rim_pal=cowl_accent,
                rim_width=0.015,
                protrude=0.008,
            )
            core.finalize(sub_head_part, mat_face, col, seed=seed + 11, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if btype == "exeggcute":
            for idx, (sub_tag, ctr, rads, has_face, is_cracked) in enumerate(_exeggcute_eggs()[1:], start=1):
                if not has_face:
                    continue
                if is_cracked:
                    egg_fc = (ctr[0], ctr[1], ctr[2] - rads[2] * 0.16)
                    egg_fr = (rads[0], rads[1], rads[2] * 0.76)
                    egg_fs = (0.70, 0.64)
                else:
                    egg_fc = ctr
                    egg_fr = rads
                    egg_fs = (0.72, 0.70)
                sub_head_part, sub_uv_fn = joe_face.build_flush_face_plate(
                    f"{title}_Head_{idx}",
                    egg_fc,
                    egg_fr,
                    face_scale=egg_fs,
                    bone_tag=sub_tag,
                    rim_part=None,
                    rim_pal=None,
                    protrude=0.008,
                )
                core.finalize(sub_head_part, mat_face, col, seed=seed + 10 + idx, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if btype == "diglett" and "multi_heads" in feats:
            for idx, sub_tag, sub_c, sub_r in _dugtrio_sub_heads():
                sub_head_part, sub_uv_fn = joe_face.build_flush_face_plate(
                    f"{title}_Head_{idx}",
                    sub_c,
                    sub_r,
                    face_scale=(0.72, 0.66),
                    bone_tag=sub_tag,
                    rim_part=None,
                    rim_pal=None,
                    protrude=0.010,
                )
                core.finalize(sub_head_part, mat_face, col, seed=seed + 10 + idx, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
    elif face_mode == "sculpted":
        sculpt_pal = cowl_main if cowl_main is not None else p_main
        with _mat_slot(body, "matte"):
            head_part, uv_fn = joe_face.build_sculpted_head_with_face(
                body,
                f"{title}_Head",
                head_c,
                head_radii,
                sculpt_pal,
                pal_rim=None,
                face_scale=sculpted_fscale,
                tag="head",
                protrude=0.008,
                mat_kind="matte",
            )
        core.finalize(head_part, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        # Optional sculpted sub-heads (Exeggutor / Multi-bird / Magneton / Dugtrio / Kangaskhan baby)
        if btype == "diglett" and "multi_heads" in feats:
            for idx, sub_tag, sub_c, sub_s in _dugtrio_sub_heads():
                sub_rad, sub_fs = _sculpted_head_geom(sub_s, spec.get("head_shape"), cid, btype, bprof, feats)
                with _mat_slot(body, "matte"):
                    sub_head_part, sub_uv_fn = joe_face.build_sculpted_head_with_face(
                        body, f"{title}_Head_{idx}", sub_c, sub_rad, sculpt_pal,
                        pal_rim=None, face_scale=sub_fs, tag=sub_tag, protrude=0.008, mat_kind="matte",
                    )
                core.finalize(sub_head_part, mat_face, col, seed=seed + 10 + idx, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if btype == "avian" and (feats & {"multi_neck_heads", "triple_neck_heads"}):
            for idx, sub_tag, sub_c, sub_s, _base_pt in _multi_neck_sub_heads(feats):
                sub_rad, sub_fs = _sculpted_head_geom(sub_s, "avian", cid, btype, bprof, feats)
                with _mat_slot(body, "matte"):
                    sub_head_part, sub_uv_fn = joe_face.build_sculpted_head_with_face(
                        body, f"{title}_Head_{idx}", sub_c, sub_rad, sculpt_pal,
                        pal_rim=None, face_scale=sub_fs, tag=sub_tag, protrude=0.008, mat_kind="matte",
                    )
                core.finalize(sub_head_part, mat_face, col, seed=seed + 10 + idx, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
                if "crest_feather" in feats:
                    _add_crest_plumes(body, sub_c, sub_s, p_dark, p_hi, tag=sub_tag, plume_scale=0.82)

        if btype == "exeggutor":
            for idx, sub_tag, sub_c, sub_s in _exeggutor_sub_heads(head_c, head_s):
                sub_rad, sub_fs = _sculpted_head_geom(sub_s, "round_puff", cid, btype, bprof, feats)
                with _mat_slot(body, "matte"):
                    sub_head_part, sub_uv_fn = joe_face.build_sculpted_head_with_face(
                        body, f"{title}_Head_{idx}", sub_c, sub_rad, sculpt_pal,
                        pal_rim=None, face_scale=sub_fs, tag=sub_tag, protrude=0.008, mat_kind="matte",
                    )
                core.finalize(sub_head_part, mat_face, col, seed=seed + 10 + idx, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if btype == "magnet" and "triple_magnet" in feats:
            for idx, sub_tag, sub_c, sub_s, _sph_c in _magneton_sub_heads():
                sub_rad, sub_fs = _sculpted_head_geom(sub_s, "round_puff", cid, btype, bprof, feats)
                with _mat_slot(body, "matte"):
                    sub_head_part, sub_uv_fn = joe_face.build_sculpted_head_with_face(
                        body, f"{title}_Head_{idx}", sub_c, sub_rad, sculpt_pal,
                        pal_rim=None, face_scale=sub_fs, tag=sub_tag, protrude=0.008, mat_kind="matte",
                    )
                core.finalize(sub_head_part, mat_face, col, seed=seed + 10 + idx, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if "baby_pouch" in feats:
            baby_c, baby_s, _py, _pz = _kangaskhan_baby_head(body_r, head_c, head_s)
            sub_rad, sub_fs = _sculpted_head_geom(baby_s, "wide_dino", cid, btype, bprof, feats)
            with _mat_slot(body, "matte"):
                sub_head_part, sub_uv_fn = joe_face.build_sculpted_head_with_face(
                    body, f"{title}_Head_1", baby_c, sub_rad, sculpt_pal,
                    pal_rim=None, face_scale=sub_fs, tag="body", protrude=0.008, mat_kind="matte",
                )
            core.finalize(sub_head_part, mat_face, col, seed=seed + 11, uv_fn=sub_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
    else:
        head_part, uv_fn = joe_face.build_joe_head_part(f"{title}_Head", head_c, head_s, bone_tag="head")
        core.finalize(head_part, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)

        if cowl_main is not None:
            joe_face.build_smooth_head_cowl(
                body,
                head_c,
                head_s,
                cowl_main,
                cowl_accent or cowl_main,
                cowl_extra=float(spec.get("cowl_extra", 0.022)),
                tag="head",
                lower_jaw=True,
            )

        if btype == "diglett" and "multi_heads" in feats:
            for idx, sub_tag, sub_c, sub_s in _dugtrio_sub_heads():
                sub_head_part, sub_uv_fn = joe_face.build_joe_head_part(
                    f"{title}_Head_{idx}", sub_c, sub_s, bone_tag=sub_tag
                )
                core.finalize(
                    sub_head_part,
                    mat_face,
                    col,
                    seed=seed + 10 + idx,
                    uv_fn=sub_uv_fn,
                    jitter=0.015,
                    shade_min=0.84,
                    base_override="#ffffff",
                    smooth_angle=44.0,
                )
                if cowl_main is not None:
                    joe_face.build_smooth_head_cowl(
                        body,
                        sub_c,
                        sub_s,
                        cowl_main,
                        cowl_accent or cowl_main,
                        cowl_extra=float(spec.get("cowl_extra", 0.022)),
                        tag=sub_tag,
                        lower_jaw=True,
                    )

        if btype == "avian" and (feats & {"multi_neck_heads", "triple_neck_heads"}):
            for idx, sub_tag, sub_c, sub_s, _base_pt in _multi_neck_sub_heads(feats):
                sub_head_part, sub_uv_fn = joe_face.build_joe_head_part(
                    f"{title}_Head_{idx}", sub_c, sub_s, bone_tag=sub_tag
                )
                core.finalize(
                    sub_head_part,
                    mat_face,
                    col,
                    seed=seed + 10 + idx,
                    uv_fn=sub_uv_fn,
                    jitter=0.015,
                    shade_min=0.84,
                    base_override="#ffffff",
                    smooth_angle=44.0,
                )
                if cowl_main is not None:
                    joe_face.build_smooth_head_cowl(
                        body,
                        sub_c,
                        sub_s,
                        cowl_main,
                        cowl_accent or cowl_main,
                        cowl_extra=float(spec.get("cowl_extra", 0.022)),
                        tag=sub_tag,
                        lower_jaw=True,
                    )
                if "crest_feather" in feats:
                    _add_crest_plumes(body, sub_c, sub_s, p_dark, p_hi, tag=sub_tag, plume_scale=0.82)

        if btype == "exeggutor":
            for idx, sub_tag, sub_c, sub_s in _exeggutor_sub_heads(head_c, head_s):
                sub_head_part, sub_uv_fn = joe_face.build_joe_head_part(
                    f"{title}_Head_{idx}", sub_c, sub_s, bone_tag=sub_tag
                )
                core.finalize(
                    sub_head_part,
                    mat_face,
                    col,
                    seed=seed + 10 + idx,
                    uv_fn=sub_uv_fn,
                    jitter=0.015,
                    shade_min=0.84,
                    base_override="#ffffff",
                    smooth_angle=44.0,
                )
                if cowl_main is not None:
                    joe_face.build_smooth_head_cowl(
                        body,
                        sub_c,
                        sub_s,
                        cowl_main,
                        cowl_accent or cowl_main,
                        cowl_extra=float(spec.get("cowl_extra", 0.022)),
                        tag=sub_tag,
                        lower_jaw=True,
                    )

        if btype == "magnet" and "triple_magnet" in feats:
            for idx, sub_tag, sub_c, sub_s, _sph_c in _magneton_sub_heads():
                sub_head_part, sub_uv_fn = joe_face.build_joe_head_part(
                    f"{title}_Head_{idx}", sub_c, sub_s, bone_tag=sub_tag
                )
                core.finalize(
                    sub_head_part,
                    mat_face,
                    col,
                    seed=seed + 10 + idx,
                    uv_fn=sub_uv_fn,
                    jitter=0.015,
                    shade_min=0.84,
                    base_override="#ffffff",
                    smooth_angle=44.0,
                )
                if cowl_main is not None:
                    joe_face.build_smooth_head_cowl(
                        body,
                        sub_c,
                        sub_s,
                        cowl_main,
                        cowl_accent or cowl_main,
                        cowl_extra=float(spec.get("cowl_extra", 0.022)),
                        tag=sub_tag,
                        lower_jaw=True,
                    )

        if "baby_pouch" in feats:
            baby_c, baby_s, _py, _pz = _kangaskhan_baby_head(body_r, head_c, head_s)
            sub_head_part, sub_uv_fn = joe_face.build_joe_head_part(
                f"{title}_Head_1", baby_c, baby_s, bone_tag="body"
            )
            core.finalize(
                sub_head_part,
                mat_face,
                col,
                seed=seed + 11,
                uv_fn=sub_uv_fn,
                jitter=0.015,
                shade_min=0.84,
                base_override="#ffffff",
                smooth_angle=44.0,
            )
            if cowl_main is not None:
                joe_face.build_smooth_head_cowl(
                    body,
                    baby_c,
                    baby_s,
                    cowl_main,
                    cowl_accent or cowl_main,
                    cowl_extra=0.020,
                    tag="body",
                    lower_jaw=True,
                )

    if face_mode != "none" and "shellder_tail" in feats:
        hip_z_sh = 0.28
        sh_c, sh_r, yaw_sh = _slowbro_shellder_geom(body_r * 0.88, hip_z_sh)
        p_sh_rim = _pal_get(pal, "hi", "horn", "_white")
        sh_rim_part = core.Part(f"{title}_Shellder_Rim")
        sh_face_part, sh_uv_fn = joe_face.build_flush_face_plate(
            f"{title}_Head_Shellder",
            sh_c,
            (sh_r, sh_r, sh_r),
            face_scale=(0.80, 0.80),
            bone_tag="tail",
            rim_part=sh_rim_part,
            rim_pal=p_sh_rim,
            rim_width=0.014,
            protrude=0.009,
        )
        sh_face_ob = core.finalize(sh_face_part, mat_face, col, seed=seed + 15, uv_fn=sh_uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
        sh_rim_ob = core.finalize(sh_rim_part, mat_pal, col, seed=seed + 16, jitter=0.015, shade_min=0.78, smooth_angle=44.0)
        sh_v = Vector(sh_c)
        rot_sh = Matrix.Translation(sh_v) @ Matrix.Rotation(yaw_sh, 4, "Z") @ Matrix.Translation(-sh_v)
        sh_face_ob.data.transform(rot_sh)
        sh_face_ob.data.update()
        sh_rim_ob.data.transform(rot_sh)
        sh_rim_ob.data.update()

    if bprof in ("biped_puff", "biped_ape_sphere", "biped_boulder") and face_mode == "flush":
        puff_c_hf, puff_r_hf, _fc_hf, _fr_hf, _fs_hf = _puff_flush_geom(body_r, feats, cid=cid)
        feat_hc = (0.0, puff_c_hf[1], puff_c_hf[2] + puff_r_hf[2] - 0.018 - 0.16 * head_s[2])
        _add_head_features(body, pal, feat_hc, head_s, feats, btype=btype, cid=cid, bprof=bprof, bone_tag="body", face_mode=face_mode, head_radii=active_head_radii)
    elif "stag_pincers" in feats and face_mode == "flush":
        crown_st, face_st, _fr_st, _fs_st = _stag_torso_flush_geom(body_r, head_c, head_s)
        feat_hc = (0.0, face_st[1], crown_st - 0.16 * head_s[2])
        _add_head_features(body, pal, feat_hc, head_s, feats, btype=btype, cid=cid, bprof=bprof, bone_tag="body", face_mode=face_mode, head_radii=active_head_radii)
    elif face_mode == "flush" and (btype in ("blob", "cocoon") or "spring_limbs" in feats or (btype == "pitcher" and "pitcher_lid" in feats)):
        _add_head_features(body, pal, head_c, head_s, feats, btype=btype, cid=cid, bprof=bprof, bone_tag="body", face_mode=face_mode, head_radii=active_head_radii)
    else:
        _add_head_features(body, pal, head_c, head_s, feats, btype=btype, cid=cid, bprof=bprof, face_mode=face_mode, head_radii=active_head_radii)

    neck_x, neck_y, neck_z = _neck_target(head_c, head_s, head_radii=active_head_radii)
    if active_head_radii is not None:
        neck_rx = max(min(body_r * 0.56, active_head_radii[0] * 0.58), 0.068 * head_s[0])
        neck_ry = max(min(body_r * 0.52, active_head_radii[1] * 0.50), 0.060 * head_s[1])
    else:
        neck_rx = max(min(body_r * 0.56, 0.104 * head_s[0]), 0.070 * head_s[0])
        neck_ry = max(min(body_r * 0.50, 0.088 * head_s[1]), 0.060 * head_s[1])

    # ----------------------------------------------------------------------------------
    # Body architecture by body_type & body_profile
    # ----------------------------------------------------------------------------------
    if btype == "quadruped":
        qg = _quad_geom(bprof, body_r, head_c, cid=cid)
        torso_z = qg["torso_z"]
        y_chest = qg["y_chest"]
        y_mid = qg["y_mid"]
        y_rump = qg["y_rump"]
        leg_xf = qg["leg_xf"]
        leg_xr = qg["leg_xr"]
        body.tag = "body"

        if bprof == "quad_shell":
            # Kabuto: smooth rounded horseshoe-crab carapace dome (NO flat bucket lid!), sharp rim skirt, visor arch & flush recessed face
            hx_k, hy_k, hz_k = head_c
            sx_k, sy_k, sz_k = head_s
            is_flush_k = face_mode == "flush"
            shell_peak = max(0.48, hz_k + 0.21 * sz_k) if not is_flush_k else max(0.48, body_r * 1.85)
            rim_z = 0.088
            segs = 16
            front_reach = max(abs(hy_k) + 0.14 * sy_k, body_r * 1.38) if not is_flush_k else body_r * 1.38
            shell_sec = core.Sec(
                [
                    (rim_z, 0.03, body_r * 1.52, front_reach, body_r * 1.52),
                    (rim_z + (shell_peak - rim_z) * 0.34, 0.02, body_r * 1.44, front_reach * 0.97, body_r * 1.44),
                    (rim_z + (shell_peak - rim_z) * 0.68, 0.02, body_r * 1.16, front_reach * 0.84, body_r * 1.20),
                    (rim_z + (shell_peak - rim_z) * 0.90, 0.03, body_r * 0.64, body_r * 0.72, body_r * 0.76),
                    (shell_peak, 0.04, body_r * 0.20, body_r * 0.26, body_r * 0.28),
                ],
                pf=0.95,
                pb=1.0,
            )
            z_bay = 0.278

            def _kab_ring(sec_obj: core.Sec, z_val: float):
                ring = sec_obj.ring(z_val, segs)
                if is_flush_k and z_val < z_bay:
                    out = []
                    for i_r, pt in enumerate(ring):
                        th_r = -math.pi / 2 + 2.0 * math.pi * i_r / segs
                        front_arch = max(0.0, (-math.sin(th_r) - 0.22) / 0.78)
                        if front_arch > 0.0:
                            pt = Vector((pt.x, pt.y, max(pt.z, z_val + (z_bay - z_val) * (front_arch ** 0.75))))
                        out.append(pt)
                    return out
                return ring

            with _mat_slot(body, "gloss"):
                body.loft([_kab_ring(shell_sec, z) for z in shell_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
                rim_skirt = core.Sec(
                    [
                        (rim_z - 0.018, 0.03, body_r * 1.58, front_reach * 1.03, body_r * 1.58),
                        (rim_z + 0.018, 0.03, body_r * 1.52, front_reach, body_r * 1.52),
                    ],
                    pf=0.95,
                    pb=1.0,
                )
                body.loft([_kab_ring(rim_skirt, z) for z in rim_skirt.z], p_dark)
                if not is_flush_k:
                    _plate(
                        body,
                        [
                            (-0.15 * sx_k, hy_k + 0.03 * sy_k, hz_k + 0.145 * sz_k),
                            (0.15 * sx_k, hy_k + 0.03 * sy_k, hz_k + 0.145 * sz_k),
                            (0.10 * sx_k, hy_k - 0.145 * sy_k, hz_k + 0.142 * sz_k),
                            (-0.10 * sx_k, hy_k - 0.145 * sy_k, hz_k + 0.142 * sz_k),
                        ],
                        (0.0, 0.025 * sy_k, 0.048 * sz_k),
                        p_main,
                        p_dark,
                        bevel=0.20,
                    )
                brow_y = -front_reach * 0.46 if is_flush_k else (hy_k + 0.01 * sy_k)
                brow_z = z_bay + 0.085 if is_flush_k else (hz_k + 0.16 * sz_k)
                body.limb(
                    [
                        ((0.0, brow_y, brow_z), 0.022, 0.018),
                        ((0.0, 0.04, shell_peak + 0.008), 0.030, 0.024),
                        ((0.0, body_r * 1.24, rim_z + 0.06), 0.022, 0.020),
                    ],
                    p_dark,
                    segs=7,
                    cap_start=p_dark,
                    cap_end=p_dark,
                )
                eye_y = -body_r * 0.42 if is_flush_k else (hy_k + 0.08 * sy_k)
                eye_z = shell_peak - 0.055 if is_flush_k else (shell_peak - 0.04)
                for side in (1, -1):
                    body.sphere((body_r * 0.56 * side, eye_y, eye_z), 0.028, 0.030, 0.020, p_hi, segs=8, rings=5)
            # Dark ventral underside plate + inner shadow cavity lining + recessed head dome
            with _mat_slot(body, "matte"):
                body.sphere((0.0, 0.06, rim_z - 0.006), body_r * 1.28, body_r * 1.18, 0.050, p_dark, segs=12, rings=5)
                if is_flush_k:
                    body.sphere((0.0, 0.02, rim_z + 0.12), body_r * 1.22, body_r * 1.06, 0.155, p_dark, segs=12, rings=6)
                    kab_fc, kab_fr, _kab_fs = _kabuto_flush_face_geom(body_r)
                    body.tag = "head"
                    body.sphere((kab_fc[0], kab_fc[1] + 0.008, kab_fc[2]), kab_fr[0], kab_fr[1], kab_fr[2], p_dark, segs=16, rings=10)
                    body.tag = "body"
                else:
                    body.sphere((hx_k, hy_k + 0.06 * sy_k, hz_k), 0.148 * sx_k, 0.125 * sy_k, 0.125 * sz_k, p_dark, segs=10, rings=5)
            # 4 tiny dark tucked claws peeking gently underneath the carapace rim
            for tag, lx_c, ly_c, side in (
                ("arm_l", leg_xf * 0.85, y_chest + 0.06, 1),
                ("arm_r", leg_xf * 0.85, y_chest + 0.06, -1),
                ("leg_l", leg_xr * 0.90, y_rump - 0.10, 1),
                ("leg_r", leg_xr * 0.90, y_rump - 0.10, -1),
            ):
                body.tag = tag
                cx_c = lx_c * side
                body.limb(
                    [((cx_c * 0.82, ly_c, rim_z - 0.01), 0.024, 0.024), ((cx_c, ly_c - 0.03, 0.045), 0.020, 0.020), ((cx_c * 1.02, ly_c - 0.08, 0.012), 0.012, 0.010)],
                    p_dark,
                    segs=7,
                    cap_start=p_dark,
                    cap_end=p_horn,
                    smooth_path=False,
                )
        else:
            segs = 12
            if bprof == "quad_equine":
                # Athletic tall equine/feline chest with smooth rounded sternum prow, tucked waist & muscular haunches
                is_persian = cid.startswith("persian")
                is_rapidash = cid.startswith("rapidash")
                w_eq = 1.40 if is_rapidash else (1.18 if cid.startswith("ponyta") else (0.98 if is_persian else 1.0))
                rz_cap = min(0.19 if is_rapidash else 0.18, body_r * (0.64 if is_persian else 0.72))
                spine = (
                    [
                        (y_chest - 0.10, torso_z - 0.015, body_r * 0.22, rz_cap * 0.28),
                        (y_chest - 0.03, torso_z + 0.005, body_r * 0.72, rz_cap * 0.82),
                        (y_chest + 0.07, torso_z + 0.012, body_r * 0.84, rz_cap * 0.96),
                        (y_chest + (y_mid - y_chest) * 0.56, torso_z + 0.018, body_r * 0.68, rz_cap * 0.78),
                        (y_mid + 0.05, torso_z + 0.025, body_r * 0.58, rz_cap * 0.68),
                        (y_rump - 0.05, torso_z + 0.034, body_r * 0.82, rz_cap * 0.94),
                        (y_rump + 0.09, torso_z + 0.010, body_r * 0.46, rz_cap * 0.54),
                    ]
                    if is_persian
                    else [
                        (y_chest - 0.11, torso_z - 0.005, body_r * 0.20 * w_eq, rz_cap * 0.26),
                        (y_chest - 0.05, torso_z + 0.015, body_r * 0.68 * w_eq, rz_cap * 0.80),
                        (y_chest + 0.06, torso_z + 0.015, body_r * 0.84 * w_eq, rz_cap * 0.98),
                        (y_chest + (y_mid - y_chest) * 0.54, torso_z + 0.005, body_r * 0.78 * (1.12 if w_eq > 1.0 else 1.0), rz_cap * 0.86),
                        (y_mid + 0.04, torso_z - 0.005, body_r * 0.66 * (1.08 if w_eq > 1.0 else 1.0), rz_cap * 0.72),
                        (y_rump - 0.06, torso_z + 0.015, body_r * 0.86 * (1.06 if w_eq > 1.0 else 1.0), rz_cap * 0.92),
                        (y_rump + 0.08, torso_z, body_r * 0.50, rz_cap * 0.56),
                    ]
                )
            elif bprof == "quad_heavy":
                # Broad heavy horizontal quadruped stance (Ivysaur, Nidorina, Arcanine, Slowpoke, Rhyhorn, Raticate)
                is_ratc = cid.startswith("raticate")
                spine = (
                    [
                        (y_chest - body_r * 0.36, torso_z - body_r * 0.04, body_r * 0.22, body_r * 0.22),
                        (y_chest - body_r * 0.08, torso_z + 0.005, body_r * 0.86, body_r * 0.82),
                        (y_chest + body_r * 0.24, torso_z + 0.032, body_r * 1.04, body_r * 0.98),
                        (y_chest + (y_mid - y_chest) * 0.55, torso_z + 0.048, body_r * 1.12, body_r * 1.08),
                        (y_mid + body_r * 0.22, torso_z + 0.042, body_r * 1.14, body_r * 1.08),
                        (y_rump - body_r * 0.22, torso_z + 0.022, body_r * 1.06, body_r * 0.98),
                        (y_rump + body_r * 0.36, torso_z - body_r * 0.04, body_r * 0.56, body_r * 0.50),
                    ]
                    if is_ratc
                    else [
                        (y_chest - body_r * 0.42, torso_z - body_r * 0.05, body_r * 0.22, body_r * 0.22),
                        (y_chest - body_r * 0.10, torso_z + 0.015, body_r * 0.94, body_r * 0.86),
                        (y_chest + body_r * 0.26, torso_z + 0.025, body_r * 1.12, body_r * 1.00),
                        (y_chest + (y_mid - y_chest) * 0.55, torso_z + 0.015, body_r * 1.08, body_r * 0.96),
                        (y_mid + body_r * 0.22, torso_z + 0.005, body_r * 1.04, body_r * 0.92),
                        (y_rump - body_r * 0.24, torso_z + 0.020, body_r * 1.08, body_r * 0.96),
                        (y_rump + body_r * 0.36, torso_z - body_r * 0.04, body_r * 0.58, body_r * 0.52),
                    ]
                )
            else:
                # Sleek horizontal/crouched small/medium quadruped (Rattata, Nidoran, Vulpix, Growlithe)
                is_rat_s = cid.startswith("rattata")
                spine = (
                    [
                        (y_chest - body_r * 0.36, torso_z - body_r * 0.08, body_r * 0.18, body_r * 0.18),
                        (y_chest - body_r * 0.08, torso_z - 0.010, body_r * 0.64, body_r * 0.62),
                        (y_chest + body_r * 0.24, torso_z + 0.018, body_r * 0.78, body_r * 0.78),
                        (y_chest + (y_mid - y_chest) * 0.54, torso_z + 0.042, body_r * 0.86, body_r * 0.88),
                        (y_mid + body_r * 0.22, torso_z + 0.046, body_r * 0.88, body_r * 0.90),
                        (y_rump - body_r * 0.22, torso_z + 0.028, body_r * 0.86, body_r * 0.84),
                        (y_rump + body_r * 0.36, torso_z - body_r * 0.02, body_r * 0.46, body_r * 0.44),
                    ]
                    if is_rat_s
                    else [
                        (y_chest - body_r * 0.42, torso_z - body_r * 0.04, body_r * 0.20, body_r * 0.22),
                        (y_chest - body_r * 0.10, torso_z + 0.018, body_r * 0.80, body_r * 0.76),
                        (y_chest + body_r * 0.24, torso_z + 0.022, body_r * 0.98, body_r * 0.90),
                        (y_chest + (y_mid - y_chest) * 0.54, torso_z + 0.008, body_r * 0.90, body_r * 0.84),
                        (y_mid + body_r * 0.20, torso_z - 0.005, body_r * 0.78, body_r * 0.74),
                        (y_rump - body_r * 0.24, torso_z + 0.018, body_r * 0.92, body_r * 0.86),
                        (y_rump + body_r * 0.36, torso_z - body_r * 0.03, body_r * 0.52, body_r * 0.48),
                    ]
                )
            rings = [
                [
                    Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / segs), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / segs)))
                    for i in range(segs)
                ]
                for sy, sz, rx, rz in spine
            ]
            b_idx = _belly_idx(segs)
            is_rodent_belly = cid.startswith(("rattata", "raticate"))
            q_belly_cols = _belly_idx(segs, 0.34) if is_rodent_belly else ()

            def quad_pal(k: int, i: int) -> str:
                if is_rodent_belly and k in (0, 1, 2, 3, 4) and i in q_belly_cols:
                    return p_hi
                return p_main

            body.loft(
                rings,
                quad_pal if is_rodent_belly else p_main,
                closed=True,
                cap_start=p_hi if is_rodent_belly else p_main,
                cap_end=p_main,
            )

            neck_pts_q = None
            if bprof == "quad_equine":
                # Graceful raised arched equine/feline neck bridge connecting cleanly to head_c
                b_n = (0.0, y_chest + 0.04, torso_z + min(0.10, body_r * 0.36))
                t_n = (neck_x, neck_y + 0.015 * head_s[1], neck_z + 0.010)
                m1 = (0.0, 0.68 * b_n[1] + 0.32 * t_n[1] + 0.02, 0.64 * b_n[2] + 0.36 * t_n[2] + 0.01)
                m2 = (0.0, 0.32 * b_n[1] + 0.68 * t_n[1] + 0.03, 0.30 * b_n[2] + 0.70 * t_n[2] + 0.01)
                neck_pts_q = [b_n, m1, m2, t_n]
                _catmull_tube(
                    body,
                    neck_pts_q,
                    [
                        (min(body_r * 0.58, 0.145), min(body_r * 0.58, 0.145)),
                        (min(body_r * 0.48, 0.120), min(body_r * 0.48, 0.120)),
                        (neck_rx * 1.08, neck_ry * 1.06),
                        (neck_rx * 0.98, neck_ry * 0.96),
                    ],
                    segs=10,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_main,
                    cap_end=p_main,
                )
                _add_neck_collar(body, head_c, head_s, body_r * 0.86, p_main, cowl_accent or p_main, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            else:
                # Forward-angled anatomical quadruped neck bridging cleanly from horizontal shoulders into sculpted head
                b_n = (0.0, y_chest + body_r * 0.06, torso_z + body_r * 0.16)
                t_n = (neck_x, neck_y + 0.015 * head_s[1], neck_z + 0.014)
                m_n = (0.0, 0.48 * b_n[1] + 0.52 * t_n[1] + 0.015, 0.46 * b_n[2] + 0.54 * t_n[2] + 0.010)
                neck_pts_q = [b_n, m_n, t_n]
                _catmull_tube(
                    body,
                    neck_pts_q,
                    [
                        (body_r * (0.74 if bprof == "quad_heavy" else 0.64), body_r * (0.68 if bprof == "quad_heavy" else 0.58)),
                        (0.5 * (body_r * 0.68 + neck_rx), 0.5 * (body_r * 0.60 + neck_ry)),
                        (neck_rx * 1.02, neck_ry * 0.98),
                    ],
                    segs=10,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_main,
                    cap_end=p_main,
                )
                _add_neck_collar(body, head_c, head_s, body_r * 0.86, p_main, p_dark, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            if "belly_plates" in feats and not is_rodent_belly:
                # Smooth tapered quadruped chest/underside belly cushion (ZERO sharp column strip!)
                body.sphere((0.0, y_chest + 0.05, torso_z - body_r * 0.42), body_r * 0.52, body_r * 0.56, body_r * 0.36, p_hi, segs=10, rings=5)
                body.sphere((0.0, y_mid, torso_z - body_r * 0.56), body_r * 0.58, (y_rump - y_chest) * 0.44, body_r * 0.34, p_hi, segs=10, rings=5)

            _add_back_and_special(
                body, pal, torso_z, torso_z + body_r * 0.82, body_r, feats,
                back_y=y_mid + 0.10, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof, neck_pts=neck_pts_q, cid=cid,
            )
            _add_surface_accents(body, pal, btype, torso_z, torso_z + body_r * 0.82, body_r, feats, y_chest=y_chest, y_rump=y_rump, spine=spine, bprof=bprof, cid=cid)
            has_hooves = bprof == "quad_equine" and bool(feats & {"horse_flame", "three_whip_tails"})
            fl_pair = _flame_pair(pal) if "horse_flame" in feats else None
            tuft_on = "ankle_tufts" in feats
            tuft_pal = _pal_light_contrast(pal, "cream", "hi", "_white") if tuft_on else None
            leg_yf = y_chest + body_r * 0.36
            leg_yr = y_rump - body_r * 0.42
            for tag, is_front, side, lx, ly in (
                ("arm_l", True, 1, leg_xf, leg_yf),
                ("arm_r", True, -1, leg_xf, leg_yf),
                ("leg_l", False, 1, leg_xr, leg_yr),
                ("leg_r", False, -1, leg_xr, leg_yr),
            ):
                _add_quad_leg_sculpted(
                    body, is_front, side, tag, lx, ly, torso_z - 0.02, 0.068,
                    p_main, p_dark, p_horn,
                    is_equine=(bprof == "quad_equine"),
                    is_heavy=(bprof == "quad_heavy"),
                    has_hooves=has_hooves,
                    ankle_tufts=tuft_on,
                    tuft_pal=tuft_pal,
                    flame_tufts=fl_pair,
                )
            _add_tail_features(body, pal, torso_z + 0.04, y_rump + body_r * 0.16, feats, bprof=bprof, cid=cid)
            _add_wings(body, pal, torso_z + body_r * 0.72, body_r, feats, bprof=bprof)

    elif btype == "serpent":
        # Tall proud rising sea-serpent / dragon S-curve above a sleek grounded coil loop (longer S-coil on Ekans!)
        is_ekans = cid.startswith("ekans")
        r_coil = body_r * 0.60
        z_coil = max(0.125, r_coil + 0.005)
        rise = max(0.24, neck_z - z_coil)
        if is_ekans:
            # Ekans: sleeker taller 2-tier stacked spiral purple snake coils + crisp yellow neck collar band + raised rattle!
            z_coil2 = z_coil + r_coil * 1.48
            ctrl = [
                (0.24, 0.72, z_coil + 0.18),
                (0.32, 0.42, z_coil + 0.01),
                (0.14, 0.12, z_coil),
                (-0.22, 0.14, z_coil),
                (-0.30, 0.42, z_coil + 0.01),
                (-0.08, 0.56, z_coil + 0.04),
                (0.20, 0.46, z_coil2),
                (0.12, 0.22, z_coil2 + 0.02),
                (-0.14, 0.24, z_coil2 + 0.04),
                (-0.08, 0.36, z_coil2 + 0.08),
                (0.06, 0.20, z_coil2 + rise * 0.44),
                (-0.02, 0.08, z_coil2 + rise * 0.70),
                (0.00, 0.00, z_coil2 + rise * 0.88),
                (neck_x, neck_y, neck_z),
            ]
            radii = [
                (body_r * 0.20, body_r * 0.19),
                (r_coil * 0.68, r_coil * 0.66),
                (r_coil * 0.92, r_coil * 0.88),
                (r_coil * 1.00, r_coil * 0.96),
                (r_coil * 1.02, r_coil * 0.98),
                (r_coil * 0.96, r_coil * 0.92),
                (r_coil * 0.90, r_coil * 0.86),
                (r_coil * 0.86, r_coil * 0.82),
                (r_coil * 0.82, r_coil * 0.78),
                (body_r * 0.72, body_r * 0.68),
                (body_r * 0.62, body_r * 0.58),
                (body_r * 0.52, body_r * 0.50),
                (body_r * 0.46, body_r * 0.45),
                (neck_rx * 0.94, neck_ry * 0.94),
            ]
        else:
            ctrl = [
                (0.22, 0.58, z_coil + 0.05),
                (0.28, 0.34, z_coil),
                (0.10, 0.14, z_coil),
                (-0.18, 0.20, z_coil + 0.01),
                (-0.20, 0.42, z_coil + 0.05),
                (0.02, 0.45, z_coil + rise * 0.24),
                (0.04, 0.28, z_coil + rise * 0.46),
                (0.00, 0.14, z_coil + rise * 0.66),
                (0.00, 0.04, z_coil + rise * 0.82),
                (0.00, -0.02, z_coil + rise * 0.93),
                (neck_x, neck_y, neck_z),
            ]
            radii = [
                (body_r * 0.20, body_r * 0.18),
                (r_coil * 0.72, r_coil * 0.70),
                (r_coil * 0.94, r_coil * 0.90),
                (r_coil * 1.02, r_coil * 0.98),
                (r_coil * 0.98, r_coil * 0.94),
                (r_coil * 0.92, r_coil * 0.88),
                (body_r * 0.82, body_r * 0.78),
                (body_r * 0.76, body_r * 0.72),
                (body_r * 0.66, body_r * 0.62),
                (body_r * 0.54, body_r * 0.52),
                (neck_rx * 0.96, neck_ry * 0.96),
            ]
        segs = 12
        belly_ref = Vector((0.0, -0.84, -0.54)).normalized()
        is_arbok = "cobra_hood" in feats

        def serp_pal_pos(k: int, _i: int, center: Vector, pos: Vector) -> str:
            if is_ekans and center.z >= z_coil2 + rise * 0.56 and center.z <= z_coil2 + rise * 0.72:
                return p_hi
            if "belly_plates" in feats and not is_arbok and (pos - center).normalized().dot(belly_ref) > 0.34:
                return p_hi
            return p_main

        pts, tans, frames_u, frames_v = _catmull_tube(
            body,
            ctrl,
            radii,
            segs=segs,
            samples=3,
            tag_fn=lambda t: "tail" if t < 0.35 else "body",
            cap_start=p_dark,
            cap_end=p_main,
            pal_pos_fn=serp_pal_pos,
        )
        # Flush segmented cream belly scute cushions strictly on Gyarados rising front chest (Arbok uses dark-purple banded scutes below hood!)
        if "belly_plates" in feats and "dorsal_spikes" in feats and not is_arbok:
            body.tag = "body"
            m_pts = len(pts)
            for idx in range(int(m_pts * 0.58), m_pts - 2, 2):
                p = pts[idx]
                if p.z <= z_coil + 0.22:
                    continue
                t_norm = idx / max(1, m_pts - 1)
                rf = t_norm * (len(radii) - 1)
                r0 = min(len(radii) - 1, int(rf))
                r1 = min(len(radii) - 1, r0 + 1)
                frac = rf - r0
                r_loc = radii[r0][1] * (1.0 - frac) + radii[r1][1] * frac
                w_loc = radii[r0][0] * (1.0 - frac) + radii[r1][0] * frac
                body.sphere((p.x, p.y - r_loc * 0.88, p.z), w_loc * 0.56, 0.022, 0.024, p_hi, segs=8, rings=4)

        if "dorsal_spikes" in feats:
            # Dorsal fins strictly along the +Y/+Z outer rear spine ridge (NEVER poking into -Y front chest/throat!)
            body.tag = "body"
            m_pts = len(pts)
            for s_i, idx in enumerate((14, 17, 20, 23, 26)):
                if idx >= m_pts - 1:
                    continue
                p = pts[idx]
                tan = tans[idx]
                t_norm = idx / max(1, m_pts - 1)
                rf = t_norm * (len(radii) - 1)
                r0 = min(len(radii) - 1, int(rf))
                r1 = min(len(radii) - 1, r0 + 1)
                frac = rf - r0
                r_loc = radii[r0][1] * (1.0 - frac) + radii[r1][1] * frac
                dorsal_dir = Vector((0.0, 0.88, 0.48)).normalized()
                base_c = p + dorsal_dir * (r_loc * 0.82)
                spike_h = 0.21 if s_i % 2 == 0 else 0.16
                fin_pal = p_hi if s_i % 2 == 0 else p_main
                b0 = base_c - tan * 0.036
                b1 = base_c + tan * 0.042
                tip_main = base_c + dorsal_dir * spike_h + Vector((0.0, 0.02, 0.04))
                tip_sub = base_c + dorsal_dir * (spike_h * 0.68) - tan * 0.038 + Vector((0.0, 0.02, 0.02))
                _plate(body, [b0, b1, tip_main, tip_sub], (0.014, 0.0, 0.0), fin_pal, p_dark, bevel=0.14)

        if "crown_fin" in feats and "whiskers" in feats:
            # Gyarados larger flared cream/blue cheek fins (multi-spiked fanned lateral fins)
            body.tag = "head"
            hx, hy, hz = head_c
            sx, sy, sz = head_s
            for side in (1, -1):
                for dz_f, dy_f, rx_f, p_f in (
                    (0.18, 0.09, 0.36, p_hi),
                    (0.03, 0.12, 0.39, p_main),
                    (-0.10, 0.10, 0.30, p_hi),
                ):
                    _plate(
                        body,
                        [
                            (hx + 0.135 * sx * side, hy + 0.03 * sy, hz + dz_f * 0.25 * sz),
                            (hx + rx_f * sx * side, hy + dy_f * sy, hz + dz_f * sz),
                            (hx + (rx_f * 0.72) * sx * side, hy + (dy_f + 0.03) * sy, hz + (dz_f - 0.09) * sz),
                        ],
                        (0.0, 0.022, 0.0),
                        p_f,
                        p_dark,
                    )

        body.tag = "tail"
        p0 = pts[0]
        t_dir = (pts[0] - pts[1]).normalized() if len(pts) > 1 else Vector((0.0, 1.0, 0.0))
        if "dragonair_pearls" in feats:
            p_orb = _pal_get(pal, "orb", "dark", "_blue")
            with _mat_slot(body, "emissive"):
                for dist, rad in ((0.03, body_r * 0.24), (0.09, body_r * 0.20)):
                    cp = p0 + t_dir * dist
                    body.sphere((cp.x, cp.y, cp.z), rad, rad, rad, p_orb, segs=8, rings=5)
            body.cone((p0 + t_dir * 0.09), (p0 + t_dir * 0.18), body_r * 0.15, p_main, segs=7)
            orb_z = neck_z - 0.115
            orb_p = min(pts, key=lambda q: abs(q.z - orb_z))
            orb_c = (orb_p.x, orb_p.y - body_r * 0.58, orb_z)
            body.tag = "fx_a"
            with _mat_slot(body, "emissive"):
                body.sphere(orb_c, 0.052, 0.048, 0.052, p_orb, segs=12, rings=6)
            body.tag = "body"
            _FX_CTX["pearl"] = ("Body", orb_c, (orb_c[0], orb_c[1] - 0.12, orb_c[2]))
        elif "tail_fin" in feats:
            # Grand flared aquatic tail fan (upper, middle, lower fanned blades with fin rays)
            _add_fin_blade(
                body,
                (p0.x, p0.y - 0.02, p0.z),
                (p0.x + 0.06, p0.y + 0.28, p0.z + 0.34),
                (p0.x + 0.06, p0.y + 0.36, p0.z + 0.08),
                (p0.x + 0.02, p0.y + 0.15, p0.z + 0.02),
                (0.024, 0.0, 0.0),
                p_hi,
                p_dark,
                p_dark,
                ray_count=4,
            )
            _add_fin_blade(
                body,
                (p0.x, p0.y, p0.z),
                (p0.x + 0.05, p0.y + 0.34, p0.z + 0.06),
                (p0.x + 0.05, p0.y + 0.28, p0.z - 0.18),
                (p0.x + 0.02, p0.y + 0.12, p0.z - 0.04),
                (0.022, 0.0, 0.0),
                p_main,
                p_hi,
                p_dark,
                ray_count=3,
            )
            _add_fin_blade(
                body,
                (p0.x, p0.y, p0.z),
                (p0.x - 0.04, p0.y + 0.26, p0.z + 0.18),
                (p0.x - 0.05, p0.y + 0.28, p0.z - 0.04),
                (p0.x - 0.02, p0.y + 0.12, p0.z - 0.02),
                (0.020, 0.0, 0.0),
                p_hi,
                p_dark,
                p_dark,
                ray_count=2,
            )
        else:
            p_rattle = p_horn if is_ekans else p_hi
            for dist, rad, pk in (
                (0.02, body_r * 0.28, p_rattle),
                (0.06, body_r * 0.25, p_dark),
                (0.10, body_r * 0.22, p_rattle),
                (0.14, body_r * 0.17, p_dark),
            ):
                cp = p0 + t_dir * dist
                body.sphere((cp.x, cp.y, cp.z), rad, rad, rad, pk, segs=9, rings=6)
            tip_end = p0 + t_dir * 0.20
            body.cone((p0 + t_dir * 0.14), tip_end, body_r * 0.13, p_rattle, segs=7)

        _add_neck_collar(body, head_c, head_s, body_r, p_main, p_dark, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
        if "cobra_hood" in feats:
            # Arbok: wide angular flared purple cobra hood + bold red/black/yellow cobra eyespot mask pattern
            body.tag = "body"
            cz_top = head_c[2] + 0.17 * head_s[2]
            hood_rows = (
                (neck_z - 0.36, 0.06, body_r * 0.90, 0.03),
                (neck_z - 0.24, 0.04, body_r * 1.72, -0.01),
                (neck_z - 0.11, 0.01, body_r * 2.46, -0.04),
                (neck_z + 0.02, 0.01, body_r * 2.52, -0.05),
                (neck_z + 0.11, 0.02, body_r * 2.04, -0.02),
                (cz_top - 0.04, 0.04, body_r * 1.38, 0.02),
                (cz_top + 0.01, 0.06, body_r * 0.78, 0.05),
            )
            hood_rings = []
            for hz_r, y_ctr, w_r, y_curl in hood_rows:
                hood_rings.append([
                    Vector((-w_r, y_curl, hz_r)),
                    Vector((-w_r * 0.56, y_ctr - 0.01, hz_r)),
                    Vector((0.0, y_ctr + 0.01, hz_r)),
                    Vector((w_r * 0.56, y_ctr - 0.01, hz_r)),
                    Vector((w_r, y_curl, hz_r)),
                    Vector((w_r * 0.58, y_ctr + 0.056, hz_r)),
                    Vector((0.0, y_ctr + 0.068, hz_r)),
                    Vector((-w_r * 0.58, y_ctr + 0.056, hz_r)),
                ])
            body.loft(hood_rings, p_main, closed=True, cap_start=p_main, cap_end=p_main)
            p_eye_red = _pal_get(pal, "flame", "dark")
            # Bold dark purple-black hood mask background & angled slanted cobra eyespots
            _plate(
                body,
                [
                    (-body_r * 1.68, -0.016, neck_z - 0.04),
                    (-body_r * 0.78, -0.026, neck_z + 0.05),
                    (0.0, -0.032, neck_z - 0.04),
                    (body_r * 0.78, -0.026, neck_z + 0.05),
                    (body_r * 1.68, -0.016, neck_z - 0.04),
                    (body_r * 1.24, -0.020, neck_z - 0.18),
                    (0.0, -0.056, neck_z - 0.25),
                    (-body_r * 1.24, -0.020, neck_z - 0.18),
                ],
                (0.0, 0.016, 0.0),
                p_dark,
                p_dark,
                bevel=0.16,
            )
            for side in (1, -1):
                ex = body_r * 1.22 * side
                ez = neck_z - 0.06
                _plate(
                    body,
                    [
                        (ex - 0.088 * side, -0.030, ez + 0.068),
                        (ex + 0.085 * side, -0.024, ez + 0.095),
                        (ex + 0.098 * side, -0.022, ez - 0.028),
                        (ex - 0.052 * side, -0.032, ez - 0.055),
                    ],
                    (0.0, 0.010, 0.0),
                    p_hi,
                    p_dark,
                    bevel=0.18,
                )
                _plate(
                    body,
                    [
                        (ex - 0.054 * side, -0.035, ez + 0.042),
                        (ex + 0.056 * side, -0.030, ez + 0.062),
                        (ex + 0.064 * side, -0.028, ez - 0.014),
                        (ex - 0.032 * side, -0.037, ez - 0.034),
                    ],
                    (0.0, 0.008, 0.0),
                    p_eye_red,
                    p_dark,
                    bevel=0.16,
                )
                body.sphere((ex - 0.012 * side, -0.038, ez + 0.012), 0.022, 0.010, 0.030, p_dark, segs=8, rings=5)
            # Crisp dark purple grimace chevron & subtle horizontal coil markings below hood
            body.limb(
                [
                    ((-body_r * 0.68, -0.054, neck_z - 0.22), 0.016, 0.012),
                    ((-body_r * 0.26, -0.072, neck_z - 0.20), 0.018, 0.012),
                    ((0.0, -body_r * 0.42, neck_z - 0.25), 0.020, 0.012),
                    ((body_r * 0.26, -0.072, neck_z - 0.20), 0.018, 0.012),
                    ((body_r * 0.68, -0.054, neck_z - 0.22), 0.016, 0.012),
                ],
                p_dark,
                segs=7,
                cap_start=p_dark,
                cap_end=p_dark,
                smooth_path=False,
            )
        elif "neck_frill" in feats:
            body.tag = "body"
            for side in (1, -1):
                _plate(
                    body,
                    [
                        (0.04 * side, 0.01, neck_z - 0.19),
                        (body_r * 1.58 * side, 0.04, neck_z - 0.04),
                        (body_r * 1.34 * side, 0.06, neck_z + 0.11),
                        (0.06 * side, 0.03, neck_z + 0.05),
                    ],
                    (0.0, 0.030, 0.0),
                    p_hi,
                    p_dark,
                )

    elif btype == "avian":
        hip_z = 0.28 if bprof == "avian_regal" else (0.26 if bprof == "avian_pterosaur" else 0.25)
        is_multi_neck = bool(feats & {"multi_neck_heads", "triple_neck_heads"})
        segs = 12
        b_idx = _belly_idx(segs)
        body.tag = "body"
        if is_multi_neck:
            torso_top_z = hip_z + 0.28
            avian_sec = core.Sec(
                [
                    (hip_z - 0.04, 0.05, body_r * 0.62, body_r * 0.60, body_r * 0.68),
                    (hip_z + 0.12, 0.02, body_r * 1.02, body_r * 0.98, body_r * 1.04),
                    (hip_z + 0.23, 0.00, body_r * 0.88, body_r * 0.84, body_r * 0.90),
                    (hip_z + 0.30, -0.01, body_r * 0.52, body_r * 0.48, body_r * 0.54),
                ],
                pf=0.92,
                pb=1.0,
            )
            body.loft(
                [avian_sec.ring(z, segs) for z in avian_sec.z],
                lambda k, i: p_hi if (i in b_idx and k < 3) else p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
            primary_base = (0.065, -0.03, 0.45) if "multi_neck_heads" in feats else (0.0, -0.02, 0.48)
            neck_specs = [("head", primary_base, head_c, head_s)]
            for _idx, sub_tag, sub_c, sub_s, base_pt in _multi_neck_sub_heads(feats):
                neck_specs.append((sub_tag, base_pt, sub_c, sub_s))
            for n_tag, base_pt, target_c, target_s in neck_specs:
                body.tag = n_tag
                bx, by, bz = base_pt
                tx = target_c[0]
                ty = target_c[1] + 0.025 * target_s[1]
                tz = target_c[2] - 0.145 * target_s[2]
                out_dir = 1.0 if tx > 0.01 else (-1.0 if tx < -0.01 else 0.0)
                mid_pt = (0.5 * (bx + tx) + 0.04 * out_dir, 0.5 * (by + ty) - 0.02, 0.5 * (bz + tz))
                _catmull_tube(
                    body,
                    [base_pt, mid_pt, (tx, ty, tz)],
                    [(0.056, 0.054), (0.044, 0.044), (0.042, 0.040)],
                    segs=10,
                    samples=4,
                    pal_fn=p_main,
                )
        else:
            torso_top_z = hip_z + 0.28 if bprof == "avian_regal" else max(hip_z + 0.28, neck_z - 0.02)
            if bprof == "avian_regal":
                # Fearow: forward-angled raptor body + fluffy cream shoulder ruff + long graceful S-curving neck!
                avian_sec = core.Sec(
                    [
                        (hip_z - 0.04, 0.14, body_r * 0.48, body_r * 0.50, body_r * 0.56),
                        (hip_z + 0.11, 0.06, body_r * 0.80, body_r * 0.86, body_r * 0.82),
                        (hip_z + 0.23, -0.02, body_r * 0.82, body_r * 0.88, body_r * 0.80),
                        (torso_top_z + 0.02, -0.01, body_r * 0.52, body_r * 0.52, body_r * 0.54),
                    ],
                    pf=0.86,
                    pb=1.0,
                )
                body.loft(
                    [avian_sec.ring(z, segs) for z in avian_sec.z],
                    p_main,
                    cap_start=p_dark,
                    cap_end=p_main,
                )
                # Ruffled spiky beige/cream shoulder collar plumage around upper chest/withers
                ruff_z = torso_top_z + 0.01
                for i_r in range(10):
                    a_r = math.radians(-155 + 310 * i_r / 9.0)
                    ca_r, sa_r = math.sin(a_r), -math.cos(a_r)
                    _plate(
                        body,
                        [
                            (ca_r * body_r * 0.46 - sa_r * 0.036, sa_r * body_r * 0.42 + ca_r * 0.028, ruff_z + 0.02),
                            (ca_r * body_r * 0.46 + sa_r * 0.036, sa_r * body_r * 0.42 - ca_r * 0.028, ruff_z + 0.02),
                            (ca_r * body_r * 1.12, sa_r * body_r * 0.96, ruff_z - (0.14 if sa_r < -0.2 else 0.04)),
                        ],
                        (0.0, 0.020, 0.0),
                        p_hi,
                        p_main,
                        bevel=0.14,
                    )
                # Long graceful S-curving brown raptor neck bridging chest up & forward to head_c
                _catmull_tube(
                    body,
                    [
                        (0.0, -0.01, torso_top_z - 0.01),
                        (0.0, 0.02, torso_top_z + 0.14),
                        (0.0, -0.06, 0.5 * (torso_top_z + neck_z) + 0.10),
                        (neck_x, neck_y + 0.02, neck_z - 0.01),
                    ],
                    [
                        (body_r * 0.44, body_r * 0.42),
                        (body_r * 0.32, body_r * 0.32),
                        (neck_rx * 0.92, neck_ry * 0.90),
                        (neck_rx * 0.96, neck_ry * 0.94),
                    ],
                    segs=10,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_main,
                    cap_end=p_main,
                )
            elif bprof == "avian_pterosaur":
                # Forward-leaning soaring pterosaur torso & neck with lean angular keel chest (Aerodactyl)
                avian_sec = core.Sec(
                    [
                        (hip_z - 0.04, 0.17, body_r * 0.44, body_r * 0.48, body_r * 0.56),
                        (hip_z + 0.11, 0.07, body_r * 0.66, body_r * 0.76, body_r * 0.72),
                        (hip_z + 0.25, -0.02, body_r * 0.68, body_r * 0.78, body_r * 0.68),
                        (torso_top_z - 0.04, neck_y + 0.01, body_r * 0.48, body_r * 0.50, body_r * 0.50),
                        (neck_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                    ],
                    pf=0.82,
                    pb=1.0,
                )
                body.loft(
                    [avian_sec.ring(z, segs) for z in avian_sec.z],
                    p_main,
                    cap_start=p_dark,
                    cap_end=p_main,
                )
            else:
                # Forward-angled compact bird torso with swept chest prow (Spearow / Pidgey / birds)
                is_spearow = cid.startswith("spearow")
                w_sp = 1.14 if is_spearow else 1.0
                avian_sec = core.Sec(
                    [
                        (hip_z - 0.04, 0.14, body_r * 0.54 * w_sp, body_r * 0.56 * w_sp, body_r * 0.62),
                        (hip_z + 0.10, 0.04, body_r * 0.90 * w_sp, body_r * 0.96 * w_sp, body_r * 0.90),
                        (hip_z + 0.24, -0.04, body_r * 0.84 * w_sp, body_r * 0.92 * w_sp, body_r * 0.82),
                        (torso_top_z - 0.04, neck_y + 0.01, body_r * 0.58, body_r * 0.56, body_r * 0.58),
                        (neck_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                    ],
                    pf=0.88,
                    pb=1.0,
                )
                sp_cols = _belly_idx(segs, 0.36) if is_spearow else ()

                def avian_pal(k: int, i: int) -> str:
                    if is_spearow and k in (0, 1, 2) and i in sp_cols:
                        return p_hi
                    return p_main

                body.loft(
                    [avian_sec.ring(z, segs) for z in avian_sec.z],
                    avian_pal if is_spearow else p_main,
                    cap_start=p_dark,
                    cap_end=p_main,
                )
                if is_spearow:
                    # Ruffled layered cream raptor chest-ruff feathers under throat
                    ruff_z_s = torso_top_z - 0.03
                    for i_r in range(7):
                        a_r = math.radians(-84 + 168 * i_r / 6.0)
                        ca_r, sa_r = math.sin(a_r), -math.cos(a_r)
                        _plate(
                            body,
                            [
                                (ca_r * body_r * 0.44 - sa_r * 0.028, sa_r * body_r * 0.44 + ca_r * 0.022, ruff_z_s + 0.02),
                                (ca_r * body_r * 0.44 + sa_r * 0.028, sa_r * body_r * 0.44 - ca_r * 0.022, ruff_z_s + 0.02),
                                (ca_r * body_r * 0.96, sa_r * body_r * 0.92, ruff_z_s - 0.09),
                            ],
                            (0.0, -0.016, 0.0),
                            p_hi,
                            p_main,
                            bevel=0.14,
                        )
            if p_hi != p_main and not cid.startswith("spearow"):
                _add_tapered_belly_patch(body, hip_z + 0.02, torso_top_z - 0.02, lambda z_u, s=avian_sec: s.front_y(0.0, z_u), body_r * 0.56, p_hi)
            _add_neck_collar(body, head_c, head_s, body_r * 0.86, p_main, p_dark, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
        _add_back_and_special(body, pal, hip_z + 0.16, torso_top_z, body_r * 0.88, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)
        wing_scale_av = 1.52 if bprof == "avian_regal" else (1.65 if bprof == "avian_pterosaur" else (0.88 if cid.startswith("spearow") else 1.18))
        if "no_arms" not in feats:
            wing_feats = feats | ({"wings_bird"} if not (feats & {"wings_bat", "wings_flame", "wings_dragon", "spiky_wings", "wings_butterfly"}) else set())
            _add_wings(body, pal, torso_top_z - 0.02, body_r * 0.86, wing_feats, wing_scale=wing_scale_av, bprof=bprof)
        elif "triple_neck_heads" in feats:
            body.tag = "body"
            for side in (1, -1):
                _plate(
                    body,
                    [(body_r * 0.78 * side, 0.02, hip_z + 0.18), ((body_r + 0.12) * side, 0.08, hip_z + 0.24), ((body_r + 0.10) * side, 0.14, hip_z + 0.08)],
                    (0.0, 0.018, 0.0),
                    p_dark,
                    p_main,
                )
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            _add_avian_leg_sculpted(body, side, tag, body_r * 0.52, hip_z, p_dark, p_horn)
        if "ribbon_tail" in feats or "tail_flame" in feats or bprof == "avian_pterosaur":
            tail_feats_av = feats | ({"tail_spike"} if bprof == "avian_pterosaur" else set())
            _add_tail_features(body, pal, hip_z + 0.04, body_r * 0.70, tail_feats_av, bprof=bprof)
        else:
            body.tag = "tail"
            for idx, ang in enumerate((-0.44, -0.22, 0.0, 0.22, 0.44)):
                dx = math.sin(ang) * 0.20
                dy_ext = 0.42 if idx % 2 == 0 else 0.36
                dz_ext = 0.20 if idx % 2 == 0 else 0.15
                _plate(
                    body,
                    [
                        (0.0, 0.14, hip_z + 0.02),
                        (dx - 0.038, dy_ext, hip_z + dz_ext),
                        (dx + 0.038, dy_ext, hip_z + dz_ext),
                    ],
                    (0.0, 0.018, 0.0),
                    p_hi if idx % 2 == 0 else p_main,
                    p_dark,
                )
                body.limb([((0.0, 0.14, hip_z + 0.02), 0.008, 0.008), ((dx, dy_ext - 0.02, hip_z + dz_ext), 0.004, 0.004)], p_dark, segs=6)

    elif btype == "aquatic":
        if "tentacles" in feats:
            # Lower blue mantle seated strictly BELOW Joe's chin + wavy curled tentacles underneath
            top_z = max(0.24, neck_z + 0.008)
            torso_z = 0.25
            body.tag = "body"
            aqua_sec = core.Sec(
                [
                    (0.14, 0.02, body_r * 0.78, body_r * 0.74, body_r * 0.80),
                    (0.24, -0.02, body_r * 1.02, body_r * 0.96, body_r * 1.00),
                    (max(0.28, top_z - 0.04), neck_y + 0.02, body_r * 0.76, body_r * 0.68, body_r * 0.74),
                    (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.04),
                ],
                pf=0.92,
                pb=1.0,
            )
            body.loft([aqua_sec.ring(z, 12) for z in aqua_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            _add_neck_collar(body, head_c, head_s, body_r * 0.84, p_main, p_main, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            _add_back_and_special(body, pal, torso_z, top_z + 0.08, body_r * 0.95, feats, head_c=head_c, head_s=head_s, btype=btype)
            for i in range(6):
                ang = -math.pi * 0.86 + math.pi * 1.72 * i / 5.0
                sx = math.sin(ang) * body_r * 0.78
                sy = -math.cos(ang) * body_r * 0.68
                body.tag = "leg_l" if sx >= 0 else "leg_r"
                _catmull_tube(
                    body,
                    [
                        (sx * 0.70, sy * 0.70, 0.19),
                        (sx * 1.18, sy * 1.16, 0.11),
                        (sx * 1.44, sy * 1.42, 0.022),
                        (sx * 1.56, sy * 1.54, 0.056),
                    ],
                    [(0.042, 0.042), (0.032, 0.032), (0.020, 0.020), (0.012, 0.012)],
                    segs=7,
                    samples=3,
                    pal_fn=p_main,
                    cap_end=p_main,
                )
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                _catmull_tube(
                    body,
                    [
                        (body_r * 0.76 * side, -body_r * 0.42, 0.22),
                        ((body_r + 0.13) * side, -body_r * 0.72, 0.16),
                        ((body_r + 0.19) * side, -body_r * 0.92, 0.22),
                    ],
                    [(0.038, 0.038), (0.028, 0.028), (0.014, 0.014)],
                    segs=7,
                    samples=3,
                    pal_fn=p_main,
                    cap_end=p_main,
                )
        else:
            torso_z = min(0.38, max(0.28, head_c[2] - 0.14))
            body.tag = "body"
            segs = 12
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
                p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
            if "belly_plates" in feats and p_hi != p_main:
                _add_tapered_belly_patch(body, 0.12, 0.40, lambda z_u, s=swimmer_sec: s.front_y(0.0, z_u), body_r * 0.56, p_hi)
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
            with _mat_slot(body, "gloss"):
                body.loft([wave_sec.ring(z, 12) for z in wave_sec.z], lambda k, _i: p_hi if k == 1 else p_dark, cap_start=p_dark, cap_end=p_hi)

            _add_back_and_special(body, pal, torso_z, torso_z + body_r * 0.8, body_r * 0.92, feats, head_c=head_c, head_s=head_s, btype=btype)
            if neck_z >= 0.40:
                _add_neck_collar(body, head_c, head_s, body_r * 0.86, p_main, p_dark, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                body.sphere((body_r * 0.78 * side, 0.01, torso_z - 0.02), 0.044, 0.046, 0.040, p_dark, segs=8, rings=6)
                _add_fin_blade(
                    body,
                    (body_r * 0.78 * side, -0.02, torso_z + 0.02),
                    ((body_r + 0.27) * side, 0.04, torso_z - 0.04),
                    ((body_r + 0.19) * side, 0.15, torso_z - 0.13),
                    (body_r * 0.72 * side, 0.10, torso_z - 0.10),
                    (0.0, 0.020, -0.008),
                    p_hi,
                    p_dark,
                    p_dark,
                    ray_count=3,
                )
            _add_tail_features(body, pal, 0.18, body_r * 0.95, feats | {"tail_fin"})
            _add_wings(body, pal, torso_z + body_r * 0.55, body_r * 0.9, feats)

    elif btype == "floating" and bprof != "insect_butterfly":
        if "orb_body" in feats:
            (ob_x, ob_y, torso_z), orb_r = _orb_body_geom(body_r, head_c)
            body.tag = "body"
            rings = []
            segs = 14
            for r_i in range(1, 7):
                phi = -math.pi / 2 + math.pi * r_i / 7
                cp, sp = math.cos(phi), math.sin(phi)
                rings.append([
                    Vector((ob_x + orb_r * cp * math.cos(-math.pi / 2 + 2.0 * math.pi * s / segs), ob_y + orb_r * cp * math.sin(-math.pi / 2 + 2.0 * math.pi * s / segs), torso_z + orb_r * sp))
                    for s in range(segs)
                ])
            has_split = not (feats & {"magnets", "gas_halo", "gas_mine", "twin_mine", "shell_back", "flower_back"})
            body.loft(
                rings,
                (lambda k, _i: p_hi if (has_split and k < 2) else p_main),
                cap_start=p_hi if has_split else p_main,
                cap_end=p_main,
            )
            _add_back_and_special(body, pal, torso_z, torso_z + orb_r, body_r, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)
            _add_wings(body, pal, torso_z + orb_r * 0.55, body_r, feats, bprof=bprof)
            if "multi_heads" in feats and "twin_mine" not in feats:
                for side in (1, -1):
                    body.sphere((0.26 * side, 0.04, torso_z - 0.06), 0.14, 0.14, 0.14, p_dark, segs=12, rings=5)

        elif "star_points" in feats:
            torso_z = 0.48
            body.tag = "body"
            body.sphere((0.0, 0.03, torso_z), body_r, body_r * 0.72, body_r, p_main, segs=12, rings=6)
            _add_back_and_special(body, pal, torso_z, torso_z + body_r, body_r, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)

        elif bprof == "haunter_ghost":
            # Haunter: single continuous spiky purple floating ghost head-body + 3 pairs of broad swept horns + ragged tail
            hc_g, (hrx, hry, hrz), _fc, _fr, _fs = _haunter_geom(body_r)
            gx, gy, gz = hc_g
            body.tag = "head"
            ghost_sec = core.Sec(
                [
                    (0.18, gy + 0.16, hrx * 0.24, hry * 0.22, hry * 0.26),
                    (0.28, gy + 0.08, hrx * 0.64, hry * 0.56, hry * 0.62),
                    (0.39, gy + 0.01, hrx * 0.98, hry * 0.92, hry * 0.96),
                    (gz, gy, hrx, hry, hry),
                    (gz + hrz * 0.54, gy + 0.01, hrx * 0.88, hry * 0.84, hry * 0.88),
                    (gz + hrz * 0.88, gy + 0.02, hrx * 0.52, hry * 0.50, hry * 0.52),
                    (gz + hrz * 1.02, gy + 0.03, hrx * 0.18, hry * 0.18, hry * 0.20),
                ],
                pf=0.96,
                pb=1.0,
            )
            body.loft([ghost_sec.ring(z, 16) for z in ghost_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            for side in (1, -1):
                horn_specs = (
                    (
                        (gx + hrx * 0.46 * side, gy + 0.04, gz + hrz * 0.48),
                        (gx + hrx * 0.88 * side, gy + 0.18, gz + hrz * 0.90),
                        (gx + hrx * 1.24 * side, gy + 0.36, gz + hrz * 1.32),
                        0.082,
                        p_main,
                    ),
                    (
                        (gx + hrx * 0.74 * side, gy + 0.07, gz + hrz * 0.16),
                        (gx + hrx * 1.26 * side, gy + 0.24, gz + hrz * 0.38),
                        (gx + hrx * 1.72 * side, gy + 0.46, gz + hrz * 0.56),
                        0.076,
                        p_main,
                    ),
                    (
                        (gx + hrx * 0.70 * side, gy + 0.11, gz - hrz * 0.14),
                        (gx + hrx * 1.16 * side, gy + 0.28, gz - hrz * 0.16),
                        (gx + hrx * 1.54 * side, gy + 0.48, gz - hrz * 0.22),
                        0.066,
                        p_dark,
                    ),
                )
                for p0_h, p1_h, p2_h, r_h, p_col in horn_specs:
                    _catmull_tube(
                        body,
                        [p0_h, p1_h, p2_h],
                        [(r_h, r_h * 0.74), (r_h * 0.56, r_h * 0.44), (0.008, 0.008)],
                        segs=7,
                        samples=3,
                        pal_fn=p_col,
                        cap_start=p_main,
                        cap_end=p_dark,
                    )
            body.tag = "tail"
            for tx_s, ty_s, tz_s, r_t, p_tcol in (
                (0.0, 0.22, 0.06, 0.062, p_dark),
                (0.14, 0.20, 0.11, 0.048, p_main),
                (-0.14, 0.20, 0.11, 0.048, p_main),
                (0.08, 0.24, 0.08, 0.042, p_dark),
                (-0.08, 0.24, 0.08, 0.042, p_dark),
            ):
                _catmull_tube(
                    body,
                    [(tx_s * 0.45, gy + 0.12, 0.26), (tx_s * 0.80, gy + ty_s * 0.65, 0.17), (tx_s, gy + ty_s, tz_s)],
                    [(r_t, r_t * 0.75), (r_t * 0.60, r_t * 0.48), (0.007, 0.007)],
                    segs=6,
                    samples=3,
                    pal_fn=p_tcol,
                    cap_end=p_dark,
                )
            body.tag = "body"
            _add_arms(body, pal, hrx * 1.06, gz - 0.10, feats, bprof=bprof)

        elif "gas_halo" in feats:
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
                body.cone((ox * 0.6, 0.06, 0.24), (ox * 1.4, 0.14, oz), 0.042, p_dark, segs=7)
            _add_back_and_special(body, pal, torso_z, torso_z + body_r * 0.7, body_r, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)
            _add_arms(body, pal, body_r * 0.92, torso_z + 0.02, feats, bprof=bprof)

        elif "bat_maw" in feats:
            # Golbat: iconic giant navy bat orb dominated by a bold wide-open fanged maw strictly below Joe's chin
            p_mouth = _pal_dark_contrast(pal, "mouth", "dark")
            p_tongue = _pal_get(pal, "tongue", "hi", "flame")
            p_fang = _pal_light_contrast(pal, "horn", "_white")
            body.tag = "head"
            # Upper navy brow dome housing flush Joe face
            body.sphere((0.0, 0.0, 0.585), body_r * 0.90, body_r * 0.78, 0.195, p_main, segs=16, rings=8)
            # Lower navy chin arch & side cheeks framing a deep wide-open maw strictly below z=0.46
            body.sphere((0.0, -0.02, 0.205), body_r * 0.86, body_r * 0.74, 0.088, p_main, segs=14, rings=7)
            for side in (1, -1):
                body.sphere((body_r * 0.80 * side, 0.02, 0.365), body_r * 0.24, body_r * 0.52, 0.175, p_main, segs=10, rings=6)
            # Solid rear bat shell & wide visible maroon inner maw cavity + prominent pink curled tongue
            body.sphere((0.0, 0.105, 0.375), body_r * 0.88, body_r * 0.44, 0.215, p_main, segs=14, rings=7)
            body.sphere((0.0, 0.015, 0.345), body_r * 0.76, body_r * 0.28, 0.165, p_mouth, segs=12, rings=6)
            with _mat_slot(body, "matte"):
                body.sphere((0.0, -0.075, 0.265), body_r * 0.52, body_r * 0.44, 0.042, p_tongue, segs=10, rings=5)
                body.sphere((0.0, -0.135, 0.252), body_r * 0.42, body_r * 0.32, 0.036, p_tongue, segs=9, rings=5)
            # 4 signature bold glossy white Golbat fangs (2 upper strictly below chin, 2 lower)
            with _mat_slot(body, "gloss"):
                for side in (1, -1):
                    body.cone((body_r * 0.48 * side, -body_r * 0.62, 0.455), (body_r * 0.42 * side, -body_r * 0.68, 0.315), 0.042, p_fang, segs=8)
                    body.cone((body_r * 0.44 * side, -body_r * 0.60, 0.235), (body_r * 0.39 * side, -body_r * 0.66, 0.355), 0.036, p_fang, segs=8)
            body.tag = "body"
            _add_wings(body, pal, 0.48, body_r * 0.90, feats, bprof=bprof)
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                body.tag = tag
                body.limb([((body_r * 0.44 * side, 0.02, 0.20), 0.034, 0.032), ((body_r * 0.50 * side, -0.02, 0.12), 0.028, 0.026)], p_dark, segs=7, cap_start=p_main, cap_end=p_dark)
                body.sphere((body_r * 0.50 * side, -0.04, 0.11), 0.032, 0.046, 0.024, p_dark, segs=7, rings=4)

        else:
            base_z = 0.26
            top_z = max(base_z + 0.18, neck_z)
            mid_z = 0.5 * (base_z + top_z)
            body.tag = "body"
            segs = 12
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
                p_main,
                cap_start=p_dark,
                cap_end=p_main,
            )
            if "belly_plates" in feats and p_hi != p_main:
                _add_tapered_belly_patch(body, base_z + 0.03, top_z - 0.03, lambda z_u, s=float_sec: s.front_y(0.0, z_u), body_r * 0.54, p_hi)
            if neck_z >= 0.38:
                _add_neck_collar(body, head_c, head_s, body_r * 0.88, p_main, p_dark, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            _add_back_and_special(body, pal, mid_z, top_z - 0.04, body_r, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)

            if feats & {"wings_bat", "wings_bug", "wings_butterfly"}:
                _add_wings(body, pal, top_z - 0.06, body_r * 0.85, feats, bprof=bprof)
            elif "mew_pose" in feats:
                # Petite tapered forepaws curving gently forward on Mew's chest
                arm_z_m = base_z + (top_z - base_z) * 0.68
                for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                    body.tag = tag
                    sh = (body_r * 0.64 * side, -0.02, arm_z_m)
                    mid_a = (body_r * 0.78 * side, -0.09, arm_z_m - 0.03)
                    wr = (body_r * 0.44 * side, -0.15, arm_z_m - 0.05)
                    _catmull_tube(
                        body,
                        [sh, mid_a, wr],
                        [(0.026, 0.026), (0.020, 0.020), (0.014, 0.014)],
                        segs=8,
                        samples=3,
                        pal_fn=p_main,
                        cap_start=p_main,
                        cap_end=p_main,
                    )
                    for f_off in (-0.010, 0.0, 0.010):
                        body.cone(
                            (wr[0] + f_off * 0.5, wr[1], wr[2]),
                            (wr[0] + f_off - 0.008 * side, wr[1] - 0.024, wr[2] - 0.008),
                            0.008,
                            p_main,
                            segs=6,
                            r_tip=0.003,
                        )
            else:
                _add_arms(body, pal, body_r * 0.78, base_z + (top_z - base_z) * 0.66, feats, bprof=bprof)

            if "mew_pose" in feats:
                # Plump pink feline thighs tapering smoothly down into Mew's long rounded-oval hovering hind feet
                for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                    body.tag = tag
                    body.sphere((body_r * 0.50 * side, 0.02, base_z + 0.02), 0.064, 0.068, 0.068, p_main, segs=10, rings=6)
                    _catmull_tube(
                        body,
                        [
                            (body_r * 0.52 * side, 0.02, base_z + 0.02),
                            (body_r * 0.64 * side, 0.00, base_z - 0.04),
                            (body_r * 0.62 * side, -0.04, base_z - 0.12),
                            (body_r * 0.60 * side, -0.09, base_z - 0.18),
                        ],
                        [(0.058, 0.060), (0.044, 0.046), (0.030, 0.034), (0.030, 0.046)],
                        segs=8,
                        samples=3,
                        pal_fn=p_main,
                        cap_start=p_main,
                        cap_end=p_main,
                    )
                    paw_c = (body_r * 0.60 * side, -0.115, base_z - 0.195)
                    body.sphere(paw_c, 0.034, 0.068, 0.032, p_main, segs=10, rings=6)
                    body.sphere((paw_c[0], paw_c[1] - 0.012, paw_c[2] - 0.010), 0.022, 0.040, 0.014, p_hi, segs=8, rings=5)

            if "tail_long" in feats:
                body.tag = "tail"
                if "mew_pose" in feats:
                    # Long sinuous pink tail sweeping in an S-loop and widening cleanly into a flat-oval cat-tip!
                    _catmull_tube(
                        body,
                        [
                            (0.0, body_r * 0.60, base_z + 0.04),
                            (0.06, body_r + 0.14, base_z - 0.01),
                            (0.16, body_r + 0.28, base_z + 0.15),
                            (0.13, body_r + 0.34, base_z + 0.36),
                            (0.00, body_r + 0.26, base_z + 0.52),
                            (-0.08, body_r + 0.17, base_z + 0.60),
                            (-0.14, body_r + 0.11, base_z + 0.65),
                            (-0.19, body_r + 0.06, base_z + 0.68),
                        ],
                        [
                            (0.026, 0.026),
                            (0.018, 0.018),
                            (0.014, 0.014),
                            (0.013, 0.013),
                            (0.015, 0.015),
                            (0.032, 0.018),
                            (0.050, 0.020),
                            (0.016, 0.010),
                        ],
                        segs=8,
                        samples=4,
                        pal_fn=p_main,
                        cap_start=p_dark,
                        cap_end=p_main,
                    )
                else:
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
                        segs=8,
                        samples=3,
                        pal_fn=p_main,
                        cap_start=p_dark,
                        cap_end=p_hi,
                    )
                    body.sphere((-0.06, body_r + 0.15, base_z + 0.56), 0.032, 0.032, 0.020, p_dark, segs=8, rings=5)
                    body.sphere(tail_tip, 0.044, 0.044, 0.044, p_hi, segs=8, rings=6)
            elif feats & {"tail_spike", "tail_curly", "tail_fin", "bat_streamers"}:
                _add_tail_features(body, pal, base_z + 0.04, body_r * 0.85, feats, bprof=bprof)

    elif btype == "diglett":
        _build_diglett(body, pal, head_c, head_s, body_r, feats)

    elif btype == "exeggutor":
        _build_exeggutor(body, pal, head_c, head_s, body_r, feats)

    elif btype == "exeggcute":
        _build_exeggcute(body, pal, head_c, head_s, body_r, feats)

    elif btype == "radish":
        _build_radish(body, pal, head_c, head_s, body_r, feats, face_mode=face_mode)

    elif btype == "pitcher":
        _build_pitcher(body, pal, head_c, head_s, body_r, feats, head_radii=active_head_radii)

    elif btype == "tangela":
        _build_tangela(body, pal, head_c, head_s, body_r, feats)

    elif btype == "caterpillar":
        _build_caterpillar(body, pal, head_c, head_s, body_r, feats, face_mode=face_mode, head_radii=active_head_radii)

    elif btype == "cocoon":
        _build_cocoon(body, pal, head_c, head_s, body_r, feats, face_mode=face_mode)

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
        # Organic undulating molten lavender-purple sludge mound (wavy Z=0 puddle + rounded asymmetrical dome + flush face wall)
        dome_c, dome_r, face_c_b, face_r_b, _fs_b = _blob_flush_geom(body_r)
        fc_y, fc_z = face_c_b[1], face_c_b[2]
        fr_x, fr_y, fr_z = face_r_b
        s_mid = math.sqrt(max(0.1, 1.0 - 0.70 * 0.70))
        segs_b = 16
        with _mat_slot(body, "gloss"):
            z_low = max(0.11, fc_z - fr_z * 0.82)
            z_mid = max(z_low + 0.03, fc_z - fr_z * 0.56)
            s_mid_lo = math.sqrt(max(0.18, 1.0 - 0.56 * 0.56))
            blob_sec = core.Sec(
                [
                    (0.00, 0.03, body_r * 1.56, body_r * 1.42, body_r * 1.56),
                    (z_low * 0.52, 0.025, body_r * 1.32, body_r * 1.22, body_r * 1.34),
                    (z_low, 0.02, body_r * 1.16, body_r * 1.06, body_r * 1.16),
                    (z_mid, fc_y, fr_x * s_mid_lo, fr_y * s_mid_lo, fr_y * s_mid_lo * 1.06),
                    (fc_z, fc_y, fr_x, fr_y, fr_y * 1.04),
                    (fc_z + fr_z * 0.70, fc_y, fr_x * s_mid, fr_y * s_mid, fr_y * s_mid * 1.02),
                    (fc_z + fr_z * 0.98, fc_y + 0.02, fr_x * 0.30, fr_y * 0.28, fr_y * 0.32),
                ],
                pf=0.98,
                pb=1.0,
            )
            blob_rings = []
            for k_r, z_r in enumerate(blob_sec.z):
                ring = blob_sec.ring(z_r, segs_b)
                if k_r <= 1:
                    amp = 0.16 if k_r == 0 else 0.09
                    mod_ring = []
                    for i_r, pt in enumerate(ring):
                        th = -math.pi / 2 + 2.0 * math.pi * i_r / segs_b
                        w = 1.0 + amp * math.sin(3.0 * th + 0.7) + (amp * 0.55) * math.cos(5.0 * th - 0.4)
                        mod_ring.append(Vector((pt.x * w, (pt.y - 0.02) * w + 0.02, pt.z)))
                    ring = mod_ring
                blob_rings.append(ring)
            body.loft(blob_rings, lambda k, _i: p_dark if k == 0 else p_main, cap_start=p_dark, cap_end=p_main)
            # Asymmetric rounded glossy sludge folds & crown-back lumps (clear of front face)
            for bx_l, by_l, bz_l, rx_l, ry_l, rz_l, p_l in (
                (body_r * 0.46, body_r * 0.58, fc_z + fr_z * 0.44, body_r * 0.58, body_r * 0.56, body_r * 0.48, p_main),
                (-body_r * 0.52, body_r * 0.48, fc_z + 0.02, body_r * 0.56, body_r * 0.54, body_r * 0.44, p_dark),
                (body_r * 0.92, 0.08, 0.11, body_r * 0.48, body_r * 0.46, 0.09, p_dark),
                (-body_r * 0.95, 0.12, 0.10, body_r * 0.50, body_r * 0.46, 0.09, p_main),
            ):
                body.sphere((bx_l, by_l, bz_l), rx_l, ry_l, rz_l, p_l, segs=10, rings=5)
            # Thick oozing melting sludge arms with 3 dripping rounded fingers
            sh_z_bl = fc_z - 0.02
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                sh_b = (fr_x * 0.88 * side, fc_y, sh_z_bl)
                el_b = ((fr_x + 0.14) * side, fc_y - 0.06, sh_z_bl + 0.03)
                wr_b = ((fr_x + 0.22) * side, fc_y - 0.16, sh_z_bl - 0.02)
                _catmull_tube(
                    body,
                    [sh_b, el_b, wr_b],
                    [(0.072, 0.068), (0.066, 0.060), (0.056, 0.050)],
                    segs=8,
                    samples=3,
                    pal_fn=p_main,
                    cap_start=p_main,
                    cap_end=p_main,
                )
                for f_off in (-0.034, 0.0, 0.034):
                    body.sphere(
                        (wr_b[0] + f_off * 0.8 + 0.03 * side, wr_b[1] - 0.05, wr_b[2] - 0.015),
                        0.026,
                        0.042,
                        0.024,
                        p_dark if f_off == 0 else p_main,
                        segs=7,
                        rings=5,
                    )

    elif btype in ("insect", "plant", "shell") or bprof == "insect_butterfly":
        body.tag = "body"
        if "mound_base" in feats:
            with _mat_slot(body, "matte"):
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
                    body.sphere((0.18 * side, 0.08, 0.38), 0.088, 0.088, 0.088, p_main, segs=8, rings=5)
            _add_back_and_special(body, pal, 0.28, trunk_top, body_r, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)
        elif bprof == "insect_butterfly":
            # Butterfree / Venomoth: plump cute oval bug torso + tiny cute rounded stubby oval feet + huge 4-panel wings (ZERO chin-clipping collar!)
            hip_z = 0.14
            top_z = max(hip_z + 0.24, min(neck_z - 0.008, head_c[2] - 0.165 * head_s[2]))
            ins_sec = core.Sec(
                [
                    (hip_z - 0.04, 0.05, body_r * 0.68, body_r * 0.66, body_r * 0.70),
                    (hip_z + 0.06, 0.04, body_r * 1.04, body_r * 0.98, body_r * 1.04),
                    (hip_z + (top_z - hip_z) * 0.56, 0.01, body_r * 0.94, body_r * 0.88, body_r * 0.94),
                    (top_z, neck_y + 0.014 * head_s[1], max(neck_rx * 0.96, body_r * 0.52), max(neck_ry * 0.90, body_r * 0.46), max(neck_ry * 0.96, body_r * 0.50)),
                ],
                pf=0.92,
                pb=1.0,
            )
            body.loft([ins_sec.ring(z, 12) for z in ins_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            _add_back_and_special(body, pal, 0.5 * (hip_z + top_z), top_z - 0.04, body_r, feats, head_c=head_c, head_s=head_s, btype="insect", bprof=bprof)
            _add_wings(body, pal, top_z - 0.04, body_r * 0.86, feats, wing_scale=1.65, bprof=bprof)
            # Tiny cute rounded stubby oval feet (NO clawed humanoid knees/legs!)
            is_bfly_f = cid.startswith("butterfree")
            foot_pal = p_hi if is_bfly_f else (_pal_get(pal, "hi", "wing", "dark") if _hex_lum(pal.get("hi", "#888888")) < 0.82 else p_dark)
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                body.tag = tag
                fx = body_r * 0.48 * side
                body.sphere((fx, -0.02, 0.085), 0.036, 0.036, 0.048, p_main, segs=8, rings=5)
                body.sphere((fx, -0.06, 0.042), 0.052 if is_bfly_f else 0.048, 0.082 if is_bfly_f else 0.072, 0.044 if is_bfly_f else 0.040, foot_pal, segs=9, rings=5)
            # Cute tucked rounded forepaws on front chest
            body.tag = "body"
            for side in (1, -1):
                body.sphere((body_r * 0.48 * side, -body_r * 0.88, hip_z + (top_z - hip_z) * 0.62), 0.038 if is_bfly_f else 0.034, 0.050 if is_bfly_f else 0.042, 0.034 if is_bfly_f else 0.028, foot_pal, segs=8, rings=5)
            if cid.startswith("venomoth"):
                # Venomoth: segmented striped lavender & dark-lavender moth abdomen extending back & down
                body.tag = "tail"
                _catmull_tube(
                    body,
                    [
                        (0.0, 0.04, hip_z + 0.06),
                        (0.0, 0.13, hip_z - 0.01),
                        (0.0, 0.22, hip_z - 0.08),
                        (0.0, 0.29, hip_z - 0.11),
                    ],
                    [(body_r * 0.62, body_r * 0.62), (body_r * 0.56, body_r * 0.54), (body_r * 0.44, body_r * 0.42), (0.018, 0.018)],
                    segs=10,
                    samples=3,
                    pal_fn=lambda k, _i: p_dark if k % 2 == 1 else p_main,
                    cap_end=p_dark,
                )
        elif feats & {"big_mushroom", "mushroom_caps"}:
            # Paras / Parasect: low wide segmented orange-tan crab-beetle body + 6 jointed crab legs + twin pincer foreclaws
            hip_z = 0.16
            top_z = max(hip_z + 0.18, neck_z)
            crab_sec = core.Sec(
                [
                    (hip_z - 0.03, 0.06, body_r * 0.90, body_r * 0.78, body_r * 0.96),
                    (hip_z + 0.07, 0.03, body_r * 1.12, body_r * 0.96, body_r * 1.14),
                    (top_z - 0.04, neck_y + 0.04, body_r * 0.88, body_r * 0.76, body_r * 0.92),
                    (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                ],
                pf=0.92,
                pb=1.0,
            )
            body.loft([crab_sec.ring(z, 12) for z in crab_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            _add_neck_collar(body, head_c, head_s, body_r * 0.84, p_main, p_main, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            _add_back_and_special(body, pal, 0.5 * (hip_z + top_z), top_z - 0.02, body_r, feats, back_y=body_r * 0.96, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)
            # 6 sculpted jointed crab/insect legs (3 per side splayed gracefully to Z=0)
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                body.tag = tag
                for y_off, out_x, kn_z, tip_y in ((-0.08, 0.22, 0.22, -0.14), (0.04, 0.25, 0.23, 0.02), (0.16, 0.22, 0.21, 0.18)):
                    p0 = (body_r * 0.92 * side, y_off, hip_z + 0.05)
                    p1 = ((body_r + out_x * 0.65) * side, y_off + tip_y * 0.35, kn_z)
                    p2 = ((body_r + out_x) * side, y_off + tip_y, 0.008)
                    body.limb([(p0, 0.028, 0.028), (p1, 0.022, 0.022), (p2, 0.008, 0.008)], p_main, segs=7, cap_start=p_main, cap_end=p_dark, smooth_path=False)
                    body.sphere(p1, 0.026, 0.026, 0.026, p_main, segs=7, rings=5)
            # Twin curved spiky pincer foreclaws
            is_sect = "big_mushroom" in feats
            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                sh_c = (body_r * 0.86 * side, -body_r * 0.44, hip_z + 0.12)
                el_c = ((body_r + 0.14) * side, -body_r * 0.78, hip_z + 0.10)
                wr_c = ((body_r + 0.16) * side, -body_r * 1.12, hip_z + 0.14)
                body.limb([(sh_c, 0.040, 0.040), (el_c, 0.048, 0.044), (wr_c, 0.052, 0.046)], p_main, segs=8, cap_start=p_main, cap_end=p_main, smooth_path=False)
                _plate(
                    body,
                    [
                        (wr_c[0], wr_c[1] + 0.03, wr_c[2] + 0.04),
                        (wr_c[0] + 0.06 * side, wr_c[1] - 0.12, wr_c[2] + 0.05),
                        (wr_c[0] - 0.05 * side, wr_c[1] - (0.24 if is_sect else 0.18), wr_c[2] + 0.01),
                        (wr_c[0] - 0.03 * side, wr_c[1] - 0.08, wr_c[2] - 0.04),
                    ],
                    (0.0, 0.0, 0.026),
                    p_main,
                    p_hi if is_sect else p_main,
                    bevel=0.16,
                )
                body.cone(
                    (wr_c[0] - 0.02 * side, wr_c[1] - 0.04, wr_c[2] - 0.02),
                    (wr_c[0] - 0.09 * side, wr_c[1] - (0.16 if is_sect else 0.12), wr_c[2] - 0.05),
                    0.026,
                    p_hi if is_sect else p_horn,
                    segs=7,
                )
        elif "stag_pincers" in feats and face_mode == "flush":
            # Pinsir: ONE wide plump armored brown oval stag-beetle body with flush Joe face + muscular clawed arms + beetle legs
            crown_st, face_st, face_r_st, _fs_st = _stag_torso_flush_geom(body_r, head_c, head_s)
            hip_z = 0.22
            fc_y, fc_z = face_st[1], face_st[2]
            fr_x, fr_y, fr_z = face_r_st
            s_mid = math.sqrt(max(0.1, 1.0 - 0.72 * 0.72))
            pin_sec = core.Sec(
                [
                    (hip_z - 0.03, 0.02, body_r * 0.88, body_r * 0.84, body_r * 0.90),
                    (hip_z + 0.09, 0.00, body_r * 1.10, body_r * 0.98, body_r * 1.06),
                    (fc_z - fr_z * 0.68, fc_y, fr_x * 1.02, fr_y * 0.96, fr_y * 1.02),
                    (fc_z, fc_y, fr_x, fr_y, fr_y * 1.04),
                    (fc_z + fr_z * 0.72, fc_y, fr_x * s_mid, fr_y * s_mid, fr_y * s_mid * 1.04),
                    (crown_st, fc_y + 0.01, fr_x * 0.30, fr_y * 0.28, fr_y * 0.32),
                ],
                pf=0.94,
                pb=1.0,
            )
            body.loft([pin_sec.ring(z, 16) for z in pin_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            # Subtle flush beetle abdominal seam lines on lower back (zero floating hoop)
            for bz_p in (hip_z + 0.05, hip_z + 0.13):
                pts_b = [
                    ((math.sin(math.radians(-55 + 110 * k / 8.0)) * body_r * 0.96, math.cos(math.radians(-55 + 110 * k / 8.0)) * body_r * 0.98, bz_p), 0.010, 0.010)
                    for k in range(9)
                ]
                body.limb(pts_b, p_dark, segs=6, cap_start=p_dark, cap_end=p_dark, smooth_path=False)
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                _add_biped_leg_sculpted(body, side, tag, body_r * 0.72, hip_z, 0.066, 0.052, p_main, p_dark, p_horn, claw_count=2, feats=feats, bprof=bprof)
            _add_arms(body, pal, body_r * 1.02, 0.46, feats, bprof=bprof)
        else:
            hip_z = 0.23
            top_z = max(hip_z + 0.20, neck_z)
            segs = 12
            b_idx = _belly_idx(segs)
            if btype == "insect":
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
            with _mat_slot(body, "gloss" if btype == "shell" else None):
                body.loft(
                    [ins_sec.ring(z, segs) for z in ins_sec.z],
                    p_main,
                    cap_start=p_dark,
                    cap_end=p_main,
                )
                if "belly_plates" in feats and p_hi != p_main:
                    _add_tapered_belly_patch(body, hip_z, top_z - 0.02, lambda z_u, s=ins_sec: s.front_y(0.0, z_u), body_r * 0.58, p_hi)
            if btype == "insect" or neck_z >= 0.42:
                _add_neck_collar(body, head_c, head_s, body_r * 0.88, p_main, p_dark, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            _add_back_and_special(body, pal, 0.5 * (hip_z + top_z), top_z - 0.04, body_r, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof)
            if "wasp_body" not in feats:
                _add_surface_accents(body, pal, btype, 0.5 * (hip_z + top_z), top_z - 0.04, body_r, feats, bprof=bprof)
            _add_wings(body, pal, top_z - 0.04, body_r * 0.86, feats, bprof=bprof)
            for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                _add_biped_leg_sculpted(body, side, tag, body_r * 0.68, hip_z, 0.056, 0.044, p_dark, p_dark, p_horn, claw_count=2, feats=feats, bprof=bprof)
            if btype == "insect":
                _add_arms(body, pal, body_r * 0.86, hip_z + (top_z - hip_z) * 0.68, feats, bprof=bprof)
            tail_set = {"tail_long", "tail_curly", "tail_flame", "tail_fin", "tail_spike", "tail_multi", "tail_leaf", "wasp_body", "shellder_tail", "nine_tails", "six_tails", "three_whip_tails", "fluffy_tail", "ribbon_tail", "bat_streamers"}
            if feats & tail_set:
                _add_tail_features(body, pal, hip_z + 0.04, body_r * 0.88, feats, bprof=bprof, cid=cid)

    else:
        # "biped" | "humanoid" — Profile-driven silhouettes (biped_kaiju, biped_lean, biped_puff, kabutops, biped_small/humanoid)
        if bprof in ("biped_puff", "biped_ape_sphere", "biped_boulder") and face_mode == "flush":
            puff_c, puff_r, face_c_p, face_r_p, _fs_p = _puff_flush_geom(body_r, feats, cid=cid)
            if bprof == "biped_ape_sphere":
                hip_z = max(0.16, puff_c[2] - puff_r[2] * 0.72)
            elif bprof == "biped_boulder":
                hip_z = max(0.12, puff_c[2] - puff_r[2] * 0.66)
            else:
                hip_z = 0.14
            top_z = puff_c[2] + puff_r[2]
            waist_z = puff_c[2] - puff_r[2] * 0.30
            chest_z = puff_c[2] + puff_r[2] * 0.20
            body.tag = "body"
            torso_sec = None
            if feats & {"poliwag_swirl", "egg_pouch", "belly_plates"}:
                is_wiggly = cid.startswith("wigglytuff")
                wig_cols = _belly_idx(14, 0.42) if is_wiggly else ()
                wig_top = (13, 0)
                puff_rows = []
                for uz in (-0.99, -0.86, -0.58, -0.28, -0.06, 0.26, 0.56, 0.78, 0.94, 0.995):
                    z_u = puff_c[2] + uz * puff_r[2]
                    s_xy = math.sqrt(max(0.008, 1.0 - uz * uz))
                    rx_u = puff_r[0] * s_xy
                    ryb_u = puff_r[1] * s_xy
                    f_u = math.sqrt(max(0.04, 1.0 - ((uz - 0.26) / 0.72) ** 2)) if -0.18 <= uz <= 0.80 else s_xy
                    if uz < -0.18:
                        ryf_u = puff_r[1] * s_xy * (0.98 if uz < -0.45 else 0.94)
                    elif uz <= 0.72:
                        ryf_u = face_r_p[1] * f_u
                    else:
                        ryf_u = puff_r[1] * s_xy
                    puff_rows.append((z_u, puff_c[1], rx_u, ryf_u, ryb_u))
                puff_sec = core.Sec(puff_rows, pf=0.96, pb=1.0)

                def puff_pal(k: int, i: int) -> str:
                    if is_wiggly:
                        if k in (1, 2, 3) and i in wig_cols:
                            return p_hi
                        if k == 4 and i in wig_top:
                            return p_hi
                    return p_main

                body.loft([puff_sec.ring(z, 14) for z in puff_sec.z], puff_pal if is_wiggly else p_main, cap_start=p_main, cap_end=p_main)
            else:
                segs_p, rings_p = (12, 7) if bprof == "biped_boulder" else (14, 9)
                with _mat_slot(body, "matte" if bprof == "biped_boulder" else None):
                    body.sphere(puff_c, puff_r[0], puff_r[1], puff_r[2], p_main, segs=segs_p, rings=rings_p)
            puff_mid_z = puff_c[2]
            puff_top_z = puff_c[2] + puff_r[2] * 0.65
            _add_back_and_special(body, pal, puff_mid_z, puff_top_z, body_r, feats, back_y=puff_c[1] + puff_r[1] * 0.86, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof, face_mode=face_mode, cid=cid)
            _add_surface_accents(body, pal, btype, puff_mid_z, puff_top_z, body_r, feats, bprof=bprof, face_mode=face_mode, cid=cid)
            sh_x_b = puff_r[0] * (1.06 if cid.startswith("poliwrath") else (0.96 if bprof in ("biped_ape_sphere", "biped_boulder") else 0.98))
            if bprof == "biped_ape_sphere":
                sh_z_b = puff_c[2] + puff_r[2] * 0.14
            elif bprof == "biped_boulder":
                sh_z_b = puff_c[2] + puff_r[2] * 0.22
            else:
                sh_z_b = puff_c[2] - puff_r[2] * (0.14 if (feats & {"poliwag_swirl", "egg_pouch"}) else 0.06)
            _add_arms(body, pal, sh_x_b, sh_z_b, feats, bprof=bprof, btype=btype, cid=cid)
            if cid.startswith(("jigglypuff", "wigglytuff", "clefable", "poliwag")):
                leg_foot = p_main
            elif cid.startswith(("poliwhirl", "poliwrath")):
                leg_foot = p_horn
            else:
                leg_foot = p_dark
            leg_x_b = body_r * (0.66 if bprof == "biped_boulder" else (0.62 if bprof == "biped_ape_sphere" else 0.56))
            with _mat_slot(body, "matte" if bprof == "biped_boulder" else None):
                p_shk = _pal_dark_contrast(pal, "shackle", "dark") if "shackles" in feats else None
                for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                    _add_biped_leg_sculpted(body, side, tag, leg_x_b, hip_z, 0.068, 0.052, p_main, leg_foot, p_horn, claw_count=0, feats=feats, bprof=bprof, pal_shackle=p_shk, pal=pal, cid=cid)
            tail_set = {"tail_long", "tail_curly", "tail_flame", "tail_fin", "tail_spike", "tail_multi", "tail_leaf", "wasp_body", "shellder_tail", "nine_tails", "six_tails", "three_whip_tails", "fluffy_tail", "ribbon_tail", "bat_streamers"}
            if feats & tail_set:
                _add_tail_features(body, pal, puff_c[2] - puff_r[2] * 0.42, puff_r[1] * 0.92, feats, bprof=bprof, cid=cid)
            _add_wings(body, pal, puff_c[2] + puff_r[2] * 0.25, puff_r[0] * 0.92, feats, bprof=bprof)
        else:
            if bprof == "biped_puff":
                hip_z = 0.16
                top_z = max(hip_z + 0.20, min(neck_z + 0.012 * head_s[2], head_c[2] - 0.145 * head_s[2]))
            elif bprof == "kabutops":
                hip_z = 0.30
                top_z = max(hip_z + 0.32, neck_z)
            elif bprof == "biped_kaiju":
                hip_z = 0.28
                top_z = max(hip_z + 0.34, neck_z)
            elif bprof == "biped_lean":
                hip_z = 0.28
                top_z = max(hip_z + 0.30, neck_z)
            else:
                hip_z = 0.34 if btype == "humanoid" else 0.24
                top_z = max(hip_z + (0.34 if btype == "humanoid" else 0.28), neck_z)
            span = top_z - hip_z
            waist_z = hip_z + span * 0.28
            chest_z = hip_z + span * 0.60
            up_chest_z = hip_z + span * 0.78
            sh_z = hip_z + span * 0.90
            body.tag = "body"
            segs = 12
            b_idx = _belly_idx(segs)
            torso_sec = None

            if "jynx_gown" in feats:
                segs_j = 16
                gown_sec = core.Sec(
                    [
                        (0.00, 0.02, body_r * 1.72, body_r * 1.56, body_r * 1.66),
                        (0.09, 0.02, body_r * 1.54, body_r * 1.40, body_r * 1.50),
                        (0.20, 0.015, body_r * 1.24, body_r * 1.14, body_r * 1.24),
                        (waist_z, 0.01, body_r * 0.80, body_r * 0.72, body_r * 0.78),
                        (chest_z, 0.00, body_r * 1.00, body_r * 0.84, body_r * 0.88),
                        (sh_z, -0.01, body_r * 0.82, body_r * 0.66, body_r * 0.72),
                        (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                    ],
                    pf=0.90,
                    pb=1.0,
                )
                gown_rings = [gown_sec.ring(z, segs_j) for z in gown_sec.z]
                # Crisp scalloped ruffle hem on bottom ring (NO floating spheres!)
                for i_h, v in enumerate(gown_rings[0]):
                    scallop = 0.032 if (i_h % 2 == 0) else 0.0
                    v.z = 0.0 + scallop
                    v.x *= 1.04 if (i_h % 2 == 0) else 0.96
                    v.y *= 1.04 if (i_h % 2 == 0) else 0.96
                with _mat_slot(body, "matte"):
                    body.loft(
                        gown_rings,
                        lambda k, _i: p_hi if k in (0, 4) else p_main,
                        cap_start=p_main,
                        cap_end=p_main,
                    )
            elif "spring_limbs" in feats and face_mode == "flush":
                # Hitmonlee: tall headless oval tan almond torso housing Joe's flush face in upper chest
                crown_sp, face_sp, face_r_sp, _fs_sp = _spring_torso_flush_geom(body_r, head_c, head_s)
                hip_z = 0.34
                top_z = crown_sp
                waist_z = hip_z + 0.14
                chest_z = face_sp[2]
                s_mid_sp = math.sqrt(max(0.12, 1.0 - 0.68 * 0.68))
                sp_sec = core.Sec(
                    [
                        (hip_z - 0.03, 0.01, body_r * 0.76, body_r * 0.70, body_r * 0.74),
                        (waist_z, 0.005, body_r * 1.02, body_r * 0.90, body_r * 0.94),
                        (chest_z - face_r_sp[2] * 0.68, face_sp[1], face_r_sp[0] * 0.98, face_r_sp[1] * 0.94, face_r_sp[1] * 0.98),
                        (chest_z, face_sp[1], face_r_sp[0], face_r_sp[1], face_r_sp[1] * 1.04),
                        (chest_z + face_r_sp[2] * 0.68, face_sp[1], face_r_sp[0] * s_mid_sp, face_r_sp[1] * s_mid_sp, face_r_sp[1] * s_mid_sp * 1.04),
                        (crown_sp, face_sp[1] + 0.01, face_r_sp[0] * 0.34, face_r_sp[1] * 0.32, face_r_sp[1] * 0.34),
                    ],
                    pf=0.96,
                    pb=1.0,
                )
                body.loft([sp_sec.ring(z, 16) for z in sp_sec.z], p_main, cap_start=p_dark, cap_end=p_main)
            else:
                if btype == "humanoid":
                    is_mach = cid.startswith("mach")
                    c_w = body_r * (1.18 if is_mach else 1.08)
                    uc_rx, uc_ryf, uc_ryb = body_r * (1.10 if is_mach else 0.94), body_r * (0.92 if is_mach else 0.78), body_r * (0.96 if is_mach else 0.84)
                    torso_sec = core.Sec(
                        [
                            (hip_z - 0.04, 0.02, body_r * (0.78 if is_mach else 0.68), body_r * (0.72 if is_mach else 0.64), body_r * (0.78 if is_mach else 0.70)),
                            (waist_z, 0.01, body_r * (0.68 if is_mach else 0.56), body_r * (0.64 if is_mach else 0.52), body_r * (0.68 if is_mach else 0.58)),
                            (chest_z, -0.005, c_w, body_r * (0.96 if is_mach else 0.88), body_r * (1.00 if is_mach else 0.92)),
                            (up_chest_z, -0.01, uc_rx, uc_ryf, uc_ryb),
                            (sh_z, -0.01 * 0.5 + neck_y * 0.5, neck_rx + (uc_rx - neck_rx) * 0.44, neck_ry + (uc_ryf - neck_ry) * 0.44, neck_ry * 1.05 + (uc_ryb - neck_ry * 1.05) * 0.44),
                            (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                        ],
                        pf=0.88 if is_mach else 0.86,
                        pb=1.0,
                    )
                elif bprof == "biped_duck":
                    # Psyduck: plump pear-shaped rounded yellow duck torso (wide round belly tapering into shoulders)
                    uc_rx, uc_ryf, uc_ryb = body_r * 0.86, body_r * 0.78, body_r * 0.82
                    torso_sec = core.Sec(
                        [
                            (hip_z - 0.05, 0.03, body_r * 0.96, body_r * 0.90, body_r * 0.98),
                            (waist_z, 0.02, body_r * 1.18, body_r * 1.12, body_r * 1.18),
                            (chest_z, 0.01, body_r * 1.08, body_r * 1.00, body_r * 1.08),
                            (up_chest_z, -0.005, uc_rx, uc_ryf, uc_ryb),
                            (sh_z, -0.005 * 0.5 + neck_y * 0.5, neck_rx + (uc_rx - neck_rx) * 0.44, neck_ry + (uc_ryf - neck_ry) * 0.44, neck_ry * 1.05 + (uc_ryb - neck_ry * 1.05) * 0.44),
                            (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                        ],
                        pf=0.92,
                        pb=1.0,
                    )
                elif bprof == "biped_kaiju":
                    is_nido_t = cid.startswith(("nidoqueen", "nidoking"))
                    uc_rx = body_r * (0.94 if is_nido_t else 0.88)
                    uc_ryf = body_r * (0.78 if is_nido_t else 0.72)
                    uc_ryb = body_r * (0.82 if is_nido_t else 0.78)
                    nk_rx, nk_ry = neck_rx * 1.08, neck_ry * 1.06
                    torso_sec = core.Sec(
                        (
                            [
                                (hip_z - 0.04, 0.03, body_r * 1.06, body_r * 0.94, body_r * 1.00),
                                (waist_z, 0.02, body_r * 0.98, body_r * 0.88, body_r * 0.94),
                                (chest_z, 0.00, body_r * 1.02, body_r * 0.88, body_r * 0.94),
                                (up_chest_z, -0.01, uc_rx, uc_ryf, uc_ryb),
                                (sh_z, -0.01 * 0.5 + neck_y * 0.5, nk_rx + (uc_rx - nk_rx) * 0.44, nk_ry + (uc_ryf - nk_ry) * 0.44, nk_ry * 1.06 + (uc_ryb - nk_ry * 1.06) * 0.44),
                                (top_z, neck_y, nk_rx, nk_ry, nk_ry * 1.06),
                            ]
                            if is_nido_t
                            else [
                                (hip_z - 0.04, 0.03, body_r * 0.98, body_r * 0.90, body_r * 0.96),
                                (waist_z, 0.02, body_r * 1.10, body_r * 0.98, body_r * 1.04),
                                (chest_z, 0.00, body_r * 1.06, body_r * 0.90, body_r * 0.96),
                                (up_chest_z, -0.01, uc_rx, uc_ryf, uc_ryb),
                                (sh_z, -0.01 * 0.5 + neck_y * 0.5, nk_rx + (uc_rx - nk_rx) * 0.44, nk_ry + (uc_ryf - nk_ry) * 0.44, nk_ry * 1.06 + (uc_ryb - nk_ry * 1.06) * 0.44),
                                (top_z, neck_y, nk_rx, nk_ry, nk_ry * 1.06),
                            ]
                        ),
                        pf=0.88,
                        pb=1.0,
                    )
                elif bprof == "kabutops":
                    uc_rx, uc_ryf, uc_ryb = body_r * 0.72, body_r * 0.58, body_r * 0.64
                    torso_sec = core.Sec(
                        [
                            (hip_z - 0.04, 0.03, body_r * 0.68, body_r * 0.62, body_r * 0.68),
                            (waist_z, 0.02, body_r * 0.54, body_r * 0.50, body_r * 0.56),
                            (chest_z, -0.01, body_r * 0.88, body_r * 0.72, body_r * 0.78),
                            (up_chest_z, -0.015, uc_rx, uc_ryf, uc_ryb),
                            (sh_z, -0.015 * 0.5 + neck_y * 0.5, neck_rx + (uc_rx - neck_rx) * 0.44, neck_ry + (uc_ryf - neck_ry) * 0.44, neck_ry * 1.05 + (uc_ryb - neck_ry * 1.05) * 0.44),
                            (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                        ],
                        pf=0.84,
                        pb=1.0,
                    )
                elif bprof == "biped_lean":
                    uc_rx, uc_ryf, uc_ryb = body_r * 0.76, body_r * 0.66, body_r * 0.72
                    torso_sec = core.Sec(
                        [
                            (hip_z - 0.03, 0.03, body_r * 0.70, body_r * 0.66, body_r * 0.72),
                            (waist_z, 0.015, body_r * 0.66, body_r * 0.62, body_r * 0.68),
                            (chest_z, -0.005, body_r * 0.88, body_r * 0.78, body_r * 0.82),
                            (up_chest_z, -0.020, uc_rx, uc_ryf, uc_ryb),
                            (sh_z, -0.02 * 0.5 + neck_y * 0.5, neck_rx + (uc_rx - neck_rx) * 0.44, neck_ry + (uc_ryf - neck_ry) * 0.44, neck_ry * 1.05 + (uc_ryb - neck_ry * 1.05) * 0.44),
                            (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                        ],
                        pf=0.88,
                        pb=1.0,
                    )
                elif bprof == "biped_puff":
                    # Continuous plump round/pear puffball body merging seamlessly under Joe's jaw/cowl (Lickitung)
                    up_rx = max(body_r * 0.56, 0.135 * head_s[0])
                    up_ry = min(body_r * 0.54, 0.118 * head_s[1])
                    cy_top = head_c[1] + 0.022 * head_s[1]
                    torso_sec = core.Sec(
                        [
                            (hip_z - 0.04, 0.02, body_r * 0.92, body_r * 0.90, body_r * 0.92),
                            (hip_z + span * 0.30, 0.01, body_r * 1.14, body_r * 1.10, body_r * 1.12),
                            (hip_z + span * 0.62, 0.00, body_r * 1.06, body_r * 0.98, body_r * 1.02),
                            (hip_z + span * 0.86, cy_top * 0.70, body_r * 0.82, body_r * 0.74, body_r * 0.78),
                            (top_z, cy_top, up_rx, up_ry, up_ry * 1.06),
                        ],
                        pf=0.88,
                        pb=1.0,
                    )
                else:
                    is_chameleon = cid.startswith("charmeleon")
                    is_wart = cid.startswith("wartortle")
                    is_meowth_t = cid.startswith("meowth")
                    uc_rx = body_r * (0.94 if is_chameleon else (0.84 if is_wart else (0.64 if is_meowth_t else 0.76)))
                    uc_ryf = body_r * (0.76 if is_chameleon else (0.74 if is_wart else (0.58 if is_meowth_t else 0.68)))
                    uc_ryb = body_r * (0.80 if is_chameleon else (0.78 if is_wart else (0.64 if is_meowth_t else 0.74)))
                    torso_sec = core.Sec(
                        (
                            [
                                (hip_z - 0.04, 0.02, body_r * 0.78, body_r * 0.74, body_r * 0.80),
                                (waist_z, 0.01, body_r * 0.86, body_r * 0.80, body_r * 0.86),
                                (chest_z, 0.00, body_r * 0.76, body_r * 0.70, body_r * 0.76),
                                (up_chest_z, -0.005, uc_rx, uc_ryf, uc_ryb),
                                (sh_z, -0.005 * 0.5 + neck_y * 0.5, neck_rx + (uc_rx - neck_rx) * 0.44, neck_ry + (uc_ryf - neck_ry) * 0.44, neck_ry * 1.05 + (uc_ryb - neck_ry * 1.05) * 0.44),
                                (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                            ]
                            if is_meowth_t
                            else [
                                (hip_z - 0.04, 0.02, body_r * (0.92 if (is_chameleon or is_wart) else 0.82), body_r * (0.86 if is_wart else 0.78), body_r * (0.92 if is_wart else 0.86)),
                                (waist_z, 0.02, body_r * (1.08 if is_wart else (0.98 if is_chameleon else 0.92)), body_r * (0.96 if is_wart else 0.86), body_r * (1.02 if is_wart else 0.92)),
                                (chest_z, 0.005, body_r * (1.06 if is_chameleon else (1.02 if is_wart else 0.88)), body_r * (0.90 if (is_chameleon or is_wart) else 0.80), body_r * (0.94 if (is_chameleon or is_wart) else 0.88)),
                                (up_chest_z, -0.005, uc_rx, uc_ryf, uc_ryb),
                                (sh_z, -0.005 * 0.5 + neck_y * 0.5, neck_rx + (uc_rx - neck_rx) * 0.44, neck_ry + (uc_ryf - neck_ry) * 0.44, neck_ry * 1.05 + (uc_ryb - neck_ry * 1.05) * 0.44),
                                (top_z, neck_y, neck_rx, neck_ry, neck_ry * 1.05),
                            ]
                        ),
                        pf=0.90,
                        pb=1.0,
                    )

                is_drowzee = cid.startswith("drowzee")
                is_wart_pal = cid.startswith("wartortle")
                is_nidoq_pal = cid.startswith("nidoqueen")
                is_nidok_pal = cid.startswith("nidoking")
                is_belly_loft = cid.startswith(("charmeleon", "sandshrew", "sandslash", "nidoking", "slowbro"))
                has_champ_belt = "arms_four" in feats or cid.startswith("machoke")
                belly_frac = 0.28 if (is_nidoq_pal or is_nidok_pal) else 0.36
                wart_wide = _belly_idx(segs, belly_frac) if (is_wart_pal or is_nidoq_pal or is_belly_loft) else ()
                wart_top = (segs - 1, 0)

                def biped_pal(k: int, i: int) -> str:
                    if is_wart_pal or is_belly_loft:
                        if k in (0, 1, 2) and i in wart_wide:
                            return p_hi
                        if k == 3 and i in wart_top:
                            return p_hi
                        return p_main
                    if is_nidoq_pal:
                        if k in (0, 1) and i in wart_wide:
                            return p_hi
                        if k == 2 and i in wart_top:
                            return p_hi
                        return p_main
                    if is_drowzee:
                        return p_dark if k <= 1 else p_main
                    if has_champ_belt:
                        return p_dark if k == 0 else p_main
                    return p_main

                cap_bot_pal = "_cream_sh" if ((is_wart_pal or is_nidoq_pal or is_belly_loft) and "_cream_sh" in pal) else p_dark
                with _mat_slot(body, "matte" if "boulder_arms" in feats else None):
                    body.loft([torso_sec.ring(z, segs) for z in torso_sec.z], biped_pal, cap_start=cap_bot_pal, cap_end=p_main)

                # Muscular sculpted V-taper pectoral chest pads & championship belt on Machop/Machoke/Machamp
                if cid.startswith("mach") or "arms_four" in feats:
                    for side in (1, -1):
                        _plate(
                            body,
                            [
                                (body_r * 0.06 * side, -body_r * 0.90, chest_z - 0.045),
                                (body_r * 0.84 * side, -body_r * 0.54, chest_z - 0.015),
                                (body_r * 0.90 * side, -body_r * 0.50, up_chest_z + 0.025),
                                (body_r * 0.12 * side, -body_r * 0.80, up_chest_z + 0.015),
                            ],
                            (0.0, -0.020, 0.0),
                            p_main,
                            p_main,
                            bevel=0.26,
                        )
                if has_champ_belt:
                    with _mat_slot(body, "matte"):
                        body.rounded_belt_or_collar((0.0, 0.01, waist_z), body_r * 0.70, body_r * 0.64, 0.072, p_dark, pal_trim=p_dark, segs=12)
                    with _mat_slot(body, "metal"):
                        by_b = -body_r * 0.65
                        body.bevel_plate(
                            [
                                (-0.088, by_b, waist_z - 0.044),
                                (0.088, by_b, waist_z - 0.044),
                                (0.100, by_b + 0.008, waist_z),
                                (0.088, by_b, waist_z + 0.044),
                                (-0.088, by_b, waist_z + 0.044),
                                (-0.100, by_b + 0.008, waist_z),
                            ],
                            (0.0, -0.024, 0.0),
                            p_hi,
                            p_dark,
                            pal_rim=p_hi,
                            bevel=0.26,
                        )
                        body.sphere((0.0, by_b - 0.026, waist_z), 0.038, 0.016, 0.028, p_hi, segs=8, rings=6)

            # Hitmonchan: armored lavender-pink shoulder epaulets, waist belt & pleated boxer kilt
            if btype == "humanoid" and "arms_boxing" in feats:
                with _mat_slot(body, "matte"):
                    for side in (1, -1):
                        body.sphere((body_r * 0.92 * side, -0.01, sh_z - 0.01), body_r * 0.34, body_r * 0.42, body_r * 0.24, p_main, segs=8, rings=5)
                    body.rounded_belt_or_collar((0.0, 0.01, waist_z), body_r * 0.64, body_r * 0.60, 0.052, p_dark, pal_trim=p_hi, segs=14)
                    kilt_sec = core.Sec(
                        [
                            (hip_z - 0.08, 0.02, body_r * 1.26, body_r * 1.10, body_r * 1.14),
                            (hip_z + 0.03, 0.015, body_r * 1.18, body_r * 0.98, body_r * 1.04),
                            (waist_z - 0.01, 0.01, body_r * 0.94, body_r * 0.78, body_r * 0.86),
                        ],
                        pf=0.96,
                        pb=1.0,
                    )
                    kilt_rings = [kilt_sec.ring(z, 16) for z in kilt_sec.z]
                    for i_p, v_p in enumerate(kilt_rings[0]):
                        if i_p % 2 == 0:
                            v_p.x *= 1.08
                            v_p.y *= 1.08
                    body.loft(kilt_rings, p_main, cap_start=p_main, cap_end=p_main)

            puff_mid_z = hip_z + span * 0.45 if bprof == "biped_puff" else waist_z + 0.06
            puff_top_z = hip_z + span * 0.72 if bprof == "biped_puff" else up_chest_z
            _add_back_and_special(body, pal, puff_mid_z, puff_top_z, body_r, feats, head_c=head_c, head_s=head_s, btype=btype, bprof=bprof, face_mode=face_mode, cid=cid)
            _add_surface_accents(body, pal, btype, puff_mid_z, puff_top_z, body_r, feats, bprof=bprof, torso_sec=torso_sec, face_mode=face_mode, cid=cid)
            if bprof != "biped_puff" and not ("spring_limbs" in feats and face_mode == "flush"):
                _add_neck_collar(body, head_c, head_s, body_r, p_main, p_dark, p_hi, feats, face_mode=face_mode, head_radii=active_head_radii)
            sh_x_b = body_r * (0.98 if ("spring_limbs" in feats and face_mode == "flush") else (1.04 if cid.startswith("mach") else (1.02 if cid.startswith("charmeleon") else (1.00 if bprof == "biped_kaiju" else (0.96 if btype == "humanoid" else (0.98 if bprof in ("biped_puff", "biped_duck") else (0.90 if cid.startswith("wartortle") else (0.82 if bprof == "kabutops" else 0.84))))))))
            if "spring_limbs" in feats and face_mode == "flush":
                sh_z_b = 0.66
            elif bprof == "biped_puff":
                sh_z_b = puff_mid_z + 0.04
            elif "arms_four" in feats:
                sh_z_b = hip_z + span * 0.62
            else:
                sh_z_b = hip_z + span * 0.66
            _add_arms(body, pal, sh_x_b, sh_z_b, feats, bprof=bprof, btype=btype, cid=cid)
            if "jynx_gown" not in feats:
                if btype == "humanoid" and "arms_boxing" in feats:
                    leg_main, leg_foot = p_hi, p_dark
                elif "arms_leek" in feats:
                    leg_main, leg_foot = p_horn, p_horn
                elif cid.startswith("drowzee"):
                    leg_main, leg_foot = p_dark, p_dark
                else:
                    leg_main = p_main
                    leg_foot = p_horn if (bprof == "biped_puff" and (cid.startswith("poliwhirl") or cid.startswith("poliwrath"))) else p_dark
                leg_x_b = body_r * (0.68 if ("spring_limbs" in feats and face_mode == "flush") else (0.78 if bprof == "biped_kaiju" else (0.74 if cid.startswith("mach") else (0.60 if bprof == "biped_puff" else (0.64 if bprof == "kabutops" else (0.62 if bprof == "biped_lean" else 0.66))))))
                with _mat_slot(body, "matte" if "boulder_arms" in feats else None):
                    p_shk = _pal_dark_contrast(pal, "shackle", "dark") if "shackles" in feats else None
                    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
                        _add_biped_leg_sculpted(body, side, tag, leg_x_b, hip_z, 0.072, 0.056, leg_main, leg_foot, p_horn, claw_count=3, feats=feats, bprof=bprof, btype=btype, pal_shackle=p_shk, pal=pal, cid=cid)
            tail_set = {"tail_long", "tail_curly", "tail_flame", "tail_fin", "tail_spike", "tail_multi", "tail_leaf", "wasp_body", "shellder_tail", "nine_tails", "six_tails", "three_whip_tails", "fluffy_tail", "ribbon_tail", "bat_streamers"}
            if feats & tail_set:
                _add_tail_features(body, pal, hip_z + 0.04, body_r * 0.88, feats, bprof=bprof, cid=cid)
            _add_wings(body, pal, chest_z + 0.06, body_r, feats, bprof=bprof)

    core.finalize(
        body,
        mat_pal,
        col,
        seed=seed + 1,
        jitter=0.009 if bprof == "biped_puff" else 0.025,
        shade_min=0.76,
        smooth_angle=44.0
    )

    # ----------------------------------------------------------------------------------
    # 8-bone armature & tag skinning (anatomically accurate bone pivots per archetype)
    # ----------------------------------------------------------------------------------
    arm_z = head_c[2] - 0.24 if btype in ("biped", "humanoid", "avian", "snorlax", "porygon", "exeggutor", "pitcher") else 0.44
    if btype == "diglett" and "multi_heads" in feats:
        sub_heads = {tag: sub_c for _idx, tag, sub_c, _sub_s in _dugtrio_sub_heads()}
        c_l = sub_heads["arm_l"]
        c_r = sub_heads["arm_r"]
        c_main = _diglett_flush_geom(body_r)[0] if face_mode == "flush" else head_c
        bones = [
            ("Root", None, (0.0, 0.0, 0.03), (0.0, 0.0, 0.10)),
            ("Body", "Root", (c_main[0], c_main[1], 0.08), (c_main[0], c_main[1], c_main[2] - 0.04)),
            ("Head", "Body", (c_main[0], c_main[1], c_main[2] - 0.04), (c_main[0], c_main[1], c_main[2] + 0.16)),
            ("Tail", "Body", (0.0, 0.18, 0.20), (0.0, 0.42, 0.28)),
            ("Arm.L", "Root", (c_l[0], c_l[1], 0.07), (c_l[0], c_l[1], c_l[2] + 0.15)),
            ("Arm.R", "Root", (c_r[0], c_r[1], 0.07), (c_r[0], c_r[1], c_r[2] + 0.15)),
            ("Leg.L", "Root", (body_r * 0.65, 0.0, 0.12), (body_r * 0.65, -0.02, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.65, 0.0, 0.12), (-body_r * 0.65, -0.02, 0.02)),
        ]
    elif btype == "diglett":
        c_main = _diglett_flush_geom(body_r)[0] if face_mode == "flush" else head_c
        bones = [
            ("Root", None, (0.0, 0.0, 0.03), (0.0, 0.0, 0.10)),
            ("Body", "Root", (c_main[0], c_main[1], 0.06), (c_main[0], c_main[1], c_main[2] - 0.04)),
            ("Head", "Body", (c_main[0], c_main[1], c_main[2] - 0.04), (c_main[0], c_main[1], c_main[2] + 0.16)),
            ("Tail", "Body", (0.0, 0.14, 0.18), (0.0, 0.34, 0.24)),
            ("Arm.L", "Body", (body_r * 0.72, 0.0, 0.20), (body_r + 0.14, -0.06, 0.18)),
            ("Arm.R", "Body", (-body_r * 0.72, 0.0, 0.20), (-body_r - 0.14, -0.06, 0.18)),
            ("Leg.L", "Root", (body_r * 0.65, 0.0, 0.10), (body_r * 0.65, -0.02, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.65, 0.0, 0.10), (-body_r * 0.65, -0.02, 0.02)),
        ]
    elif btype == "avian" and (feats & {"multi_neck_heads", "triple_neck_heads"}):
        sub_map = {tag: (sub_c, base_pt) for _idx, tag, sub_c, _sub_s, base_pt in _multi_neck_sub_heads(feats)}
        primary_base = (0.065, -0.03, 0.45) if "multi_neck_heads" in feats else (0.0, -0.02, 0.48)
        l_c, l_base = sub_map.get("arm_l", ((body_r * 0.82, 0.0, arm_z), (body_r + 0.20, -0.10, arm_z - 0.08)))
        r_c, r_base = sub_map.get("arm_r", ((-body_r * 0.82, 0.0, arm_z), (-body_r - 0.20, -0.10, arm_z - 0.08)))
        l_tip = (l_c[0], l_c[1], l_c[2] + 0.16) if "arm_l" in sub_map else l_base
        r_tip = (r_c[0], r_c[1], r_c[2] + 0.16) if "arm_r" in sub_map else r_base
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.28)),
            ("Body", "Root", (0.0, 0.0, 0.28), (0.0, -0.02, 0.48)),
            ("Head", "Body", primary_base, (head_c[0], head_c[1], head_c[2] + 0.16)),
            ("Tail", "Body", (0.0, 0.16, 0.30), (0.0, 0.44, 0.38)),
            ("Arm.L", "Body", l_base if "arm_l" in sub_map else l_c, l_tip),
            ("Arm.R", "Body", r_base if "arm_r" in sub_map else r_c, r_tip),
            ("Leg.L", "Root", (body_r * 0.52, 0.0, 0.25), (body_r * 0.52, -0.02, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.52, 0.0, 0.25), (-body_r * 0.52, -0.02, 0.02)),
        ]
    elif btype == "exeggutor":
        hip_z_ex = 0.24
        trunk_top_ex = max(hip_z_ex + 0.38, neck_z + 0.015)
        sub_ex = {tag: sub_c for _idx, tag, sub_c, _sub_s in _exeggutor_sub_heads(head_c, head_s)}
        cl_ex, cr_ex = sub_ex["arm_l"], sub_ex["arm_r"]
        bones = [
            ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z_ex)),
            ("Body", "Root", (0.0, 0.0, hip_z_ex), (0.0, neck_y, trunk_top_ex)),
            ("Head", "Body", (0.0, neck_y, trunk_top_ex), (head_c[0], head_c[1], head_c[2] + 0.18)),
            ("Tail", "Body", (0.0, 0.14, hip_z_ex + 0.06), (0.0, 0.36, hip_z_ex + 0.14)),
            ("Arm.L", "Body", (0.04, neck_y + 0.02, trunk_top_ex - 0.05), (cl_ex[0], cl_ex[1], cl_ex[2] + 0.14)),
            ("Arm.R", "Body", (-0.04, neck_y + 0.02, trunk_top_ex - 0.05), (cr_ex[0], cr_ex[1], cr_ex[2] + 0.14)),
            ("Leg.L", "Root", (0.155, 0.0, hip_z_ex), (0.155, -0.02, 0.02)),
            ("Leg.R", "Root", (-0.155, 0.0, hip_z_ex), (-0.155, -0.02, 0.02)),
        ]
    elif btype == "exeggcute":
        e_map = {tag: ctr for tag, ctr, _rads, _hf, _ck in _exeggcute_eggs()}
        bones = [
            ("Root", None, (0.0, 0.02, 0.02), (0.0, 0.02, 0.12)),
            ("Body", "Root", (e_map["body"][0], e_map["body"][1], 0.04), (e_map["body"][0], e_map["body"][1], 0.28)),
            ("Head", "Body", (e_map["body"][0], e_map["body"][1], 0.20), (e_map["body"][0], e_map["body"][1], 0.34)),
            ("Tail", "Root", (e_map["tail"][0], e_map["tail"][1], 0.22), (e_map["tail"][0], e_map["tail"][1], 0.46)),
            ("Arm.L", "Root", (e_map["arm_l"][0], e_map["arm_l"][1], 0.04), (e_map["arm_l"][0], e_map["arm_l"][1], 0.24)),
            ("Arm.R", "Root", (e_map["arm_r"][0], e_map["arm_r"][1], 0.04), (e_map["arm_r"][0], e_map["arm_r"][1], 0.24)),
            ("Leg.L", "Root", (e_map["leg_l"][0], e_map["leg_l"][1], 0.14), (e_map["leg_l"][0], e_map["leg_l"][1], 0.38)),
            ("Leg.R", "Root", (e_map["leg_r"][0], e_map["leg_r"][1], 0.14), (e_map["leg_r"][0], e_map["leg_r"][1], 0.38)),
        ]
    elif btype == "magnet" and "triple_magnet" in feats:
        (cx0, cy0, tz0), r_mg = _magnet_geom(body_r, head_c, feats)
        sub_map = {tag: sph_c for _idx, tag, _sub_c, _sub_s, sph_c in _magneton_sub_heads()}
        sl = sub_map["leg_l"]
        sr = sub_map["leg_r"]
        bones = [
            ("Root", None, (0.0, cy0, tz0 - 0.22), (0.0, cy0, tz0)),
            ("Body", "Root", (0.0, cy0, tz0), (0.0, cy0, tz0 + 0.20)),
            ("Head", "Body", (0.0, cy0 - 0.04, tz0 + 0.06), (head_c[0], head_c[1], head_c[2] + 0.16)),
            ("Tail", "Body", (0.0, cy0 + 0.14, tz0), (0.0, cy0 + 0.34, tz0)),
            ("Arm.L", "Body", (r_mg, cy0, tz0), (r_mg + 0.18, cy0, tz0 + 0.04)),
            ("Arm.R", "Body", (-r_mg, cy0, tz0), (-r_mg - 0.18, cy0, tz0 + 0.04)),
            ("Leg.L", "Body", sl, (sl[0], sl[1], sl[2] + 0.16)),
            ("Leg.R", "Body", sr, (sr[0], sr[1], sr[2] + 0.16)),
        ]
    elif btype in ("pokeball", "magnet") or "orb_body" in feats:
        if btype == "pokeball":
            (ox, oy, oz), r_orb = _pokeball_geom(body_r, head_c)
        elif btype == "magnet":
            (ox, oy, oz), r_orb = _magnet_geom(body_r, head_c, feats)
        else:
            (ox, oy, oz), r_orb = _orb_body_geom(body_r, head_c)
        bones = [
            ("Root", None, (ox, oy, max(0.08, oz - 0.24)), (ox, oy, oz)),
            ("Body", "Root", (ox, oy, oz), (ox, oy, oz + 0.22)),
            ("Head", "Body", (ox, oy - 0.04, oz + 0.06), (head_c[0], head_c[1], head_c[2] + 0.18)),
            ("Tail", "Body", (ox, oy + r_orb * 0.8, oz), (ox, oy + r_orb + 0.18, oz)),
            ("Arm.L", "Body", (ox + r_orb, oy, oz), (ox + r_orb + 0.18, oy, oz)),
            ("Arm.R", "Body", (ox - r_orb, oy, oz), (ox - r_orb - 0.18, oy, oz)),
            ("Leg.L", "Root", (ox + body_r * 0.55, oy, oz - r_orb * 0.6), (ox + body_r * 0.55, oy, 0.02)),
            ("Leg.R", "Root", (ox - body_r * 0.55, oy, oz - r_orb * 0.6), (ox - body_r * 0.55, oy, 0.02)),
        ]
    elif btype == "quadruped":
        qg = _quad_geom(bprof, body_r, head_c, cid=cid)
        torso_z_q = qg["torso_z"]
        y_chest_q = qg["y_chest"]
        y_rump_q = qg["y_rump"]
        leg_xf_q = qg["leg_xf"]
        leg_xr_q = qg["leg_xr"]
        if bprof == "quad_shell":
            if face_mode == "flush":
                kab_fc, _kab_fr, _kab_fs = _kabuto_flush_face_geom(body_r)
                head_c_q = kab_fc
            else:
                head_c_q = head_c
            bones = [
                ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.14)),
                ("Body", "Root", (0.0, 0.02, 0.14), (0.0, head_c_q[1] + 0.06, max(0.24, head_c_q[2]))),
                ("Head", "Body", (head_c_q[0], head_c_q[1] + 0.04, max(0.10, head_c_q[2] - 0.04)), (head_c_q[0], head_c_q[1], head_c_q[2] + 0.14)),
                ("Tail", "Body", (0.0, body_r * 0.85, 0.14), (0.0, body_r * 1.30, 0.10)),
                ("Arm.L", "Root", (leg_xf_q * 0.85, y_chest_q + 0.06, 0.08), (leg_xf_q * 0.85, y_chest_q - 0.02, 0.015)),
                ("Arm.R", "Root", (-leg_xf_q * 0.85, y_chest_q + 0.06, 0.08), (-leg_xf_q * 0.85, y_chest_q - 0.02, 0.015)),
                ("Leg.L", "Root", (leg_xr_q * 0.90, y_rump_q - 0.10, 0.08), (leg_xr_q * 0.90, y_rump_q - 0.18, 0.015)),
                ("Leg.R", "Root", (-leg_xr_q * 0.90, y_rump_q - 0.10, 0.08), (-leg_xr_q * 0.90, y_rump_q - 0.18, 0.015)),
            ]
        else:
            head_base_q = (neck_x, neck_y, neck_z - 0.02)
            leg_yf_q = y_chest_q + body_r * 0.36
            leg_yr_q = y_rump_q - body_r * 0.42
            bones = [
                ("Root", None, (0.0, 0.02, max(0.14, torso_z_q * 0.45)), (0.0, 0.02, torso_z_q)),
                ("Body", "Root", (0.0, 0.02, torso_z_q), (0.0, y_chest_q + 0.02, torso_z_q + body_r * 0.24)),
                ("Head", "Body", head_base_q, (head_c[0], head_c[1], head_c[2] + 0.16)),
                ("Tail", "Body", (0.0, y_rump_q + body_r * 0.16, torso_z_q + 0.04), (0.0, y_rump_q + body_r * 0.16 + 0.30, torso_z_q + 0.14)),
                ("Arm.L", "Root", (leg_xf_q, leg_yf_q, torso_z_q - 0.02), (leg_xf_q, leg_yf_q - 0.04, 0.02)),
                ("Arm.R", "Root", (-leg_xf_q, leg_yf_q, torso_z_q - 0.02), (-leg_xf_q, leg_yf_q - 0.04, 0.02)),
                ("Leg.L", "Root", (leg_xr_q, leg_yr_q, torso_z_q - 0.02), (leg_xr_q, leg_yr_q - 0.02, 0.02)),
                ("Leg.R", "Root", (-leg_xr_q, leg_yr_q, torso_z_q - 0.02), (-leg_xr_q, leg_yr_q - 0.02, 0.02)),
            ]
    elif btype == "serpent":
        r_coil_s = body_r * 0.60
        z_coil_s = max(0.130, r_coil_s + 0.006)
        bones = [
            ("Root", None, (0.0, 0.24, z_coil_s), (0.02, 0.14, z_coil_s + 0.22)),
            ("Body", "Root", (0.02, 0.14, z_coil_s + 0.22), (neck_x, neck_y, neck_z)),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.18)),
            ("Tail", "Root", (0.0, 0.36, z_coil_s + 0.02), (0.22, 0.58, z_coil_s + 0.05)),
            ("Arm.L", "Body", (body_r * 0.72, 0.0, z_coil_s + 0.34), (body_r + 0.18, -0.06, z_coil_s + 0.30)),
            ("Arm.R", "Body", (-body_r * 0.72, 0.0, z_coil_s + 0.34), (-body_r - 0.18, -0.06, z_coil_s + 0.30)),
            ("Leg.L", "Root", (0.24, 0.20, z_coil_s), (0.24, 0.20, 0.02)),
            ("Leg.R", "Root", (-0.24, 0.20, z_coil_s), (-0.24, 0.20, 0.02)),
        ]
    elif btype == "snorlax":
        hip_z_sn = 0.16
        top_z_sn = max(hip_z_sn + 0.38, neck_z + 0.02 * head_s[2])
        sh_z_sn = hip_z_sn + (top_z_sn - hip_z_sn) * 0.76
        bones = [
            ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z_sn)),
            ("Body", "Root", (0.0, 0.0, hip_z_sn), (0.0, neck_y, top_z_sn)),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.18)),
            ("Tail", "Body", (0.0, body_r * 1.10, hip_z_sn + 0.10), (0.0, body_r * 1.35, hip_z_sn + 0.18)),
            ("Arm.L", "Body", (body_r * 0.84, -0.01, sh_z_sn), (body_r * 1.24, -0.14, hip_z_sn + 0.12)),
            ("Arm.R", "Body", (-body_r * 0.84, -0.01, sh_z_sn), (-body_r * 1.24, -0.14, hip_z_sn + 0.12)),
            ("Leg.L", "Root", (body_r * 0.76, -body_r * 0.30, hip_z_sn), (body_r * 0.82, -body_r * 0.46, 0.04)),
            ("Leg.R", "Root", (-body_r * 0.76, -body_r * 0.30, hip_z_sn), (-body_r * 0.82, -body_r * 0.46, 0.04)),
        ]
    elif btype == "porygon":
        hip_z_p = 0.14
        top_z_p = max(hip_z_p + 0.26, neck_z)
        bones = [
            ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z_p + 0.04)),
            ("Body", "Root", (0.0, 0.02, hip_z_p + 0.04), (neck_x, neck_y, top_z_p)),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.18)),
            ("Tail", "Body", (0.0, body_r * 0.70, hip_z_p + 0.12), (0.0, body_r + 0.28, hip_z_p + 0.46)),
            ("Arm.L", "Body", (body_r * 0.65, 0.0, top_z_p - 0.06), (body_r * 0.90, -0.06, top_z_p - 0.14)),
            ("Arm.R", "Body", (-body_r * 0.65, 0.0, top_z_p - 0.06), (-body_r * 0.90, -0.06, top_z_p - 0.14)),
            ("Leg.L", "Root", (body_r * 0.76, 0.04, 0.22), (body_r * 0.98, -0.04, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.76, 0.04, 0.22), (-body_r * 0.98, -0.04, 0.02)),
        ]
    elif btype == "avian":
        hip_z_av = 0.28 if bprof == "avian_regal" else (0.26 if bprof == "avian_pterosaur" else 0.25)
        top_z_av = max(hip_z_av + (0.32 if bprof == "avian_regal" else 0.28), neck_z - 0.02)
        wing_z_av = top_z_av * 0.86
        wing_span_av = 0.62 if bprof in ("avian_regal", "avian_pterosaur") else 0.44
        bones = [
            ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z_av)),
            ("Body", "Root", (0.0, 0.04, hip_z_av), (neck_x, neck_y, top_z_av)),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.18)),
            ("Tail", "Body", (0.0, 0.14, hip_z_av + 0.04), (0.0, 0.48, hip_z_av + 0.16)),
            ("Arm.L", "Body", (body_r * 0.72, 0.04, wing_z_av), (body_r + wing_span_av, 0.10, top_z_av * 1.06)),
            ("Arm.R", "Body", (-body_r * 0.72, 0.04, wing_z_av), (-body_r - wing_span_av, 0.10, top_z_av * 1.06)),
            ("Leg.L", "Root", (body_r * 0.52, 0.0, hip_z_av), (body_r * 0.52, -0.02, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.52, 0.0, hip_z_av), (-body_r * 0.52, -0.02, 0.02)),
        ]
    elif btype == "caterpillar":
        bones = [
            ("Root", None, (0.0, 0.16, 0.08), (0.0, 0.16, 0.16)),
            ("Body", "Root", (0.0, 0.10, 0.16), (neck_x, neck_y, neck_z)),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.16)),
            ("Tail", "Root", (0.0, 0.35, 0.15), (0.0, 0.70, 0.22)),
            ("Arm.L", "Body", (body_r * 0.65, -0.02, 0.18), (body_r * 0.85, -0.08, 0.16)),
            ("Arm.R", "Body", (-body_r * 0.65, -0.02, 0.18), (-body_r * 0.85, -0.08, 0.16)),
            ("Leg.L", "Root", (body_r * 0.62, 0.18, 0.12), (body_r * 0.66, 0.18, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.62, 0.18, 0.12), (-body_r * 0.66, 0.18, 0.02)),
        ]
    elif btype == "starfish":
        cz_st, cy_st = 0.38, 0.04
        bones = [
            ("Root", None, (0.0, cy_st, 0.14), (0.0, cy_st, cz_st)),
            ("Body", "Root", (0.0, cy_st, cz_st), (0.0, cy_st, cz_st + 0.26)),
            ("Head", "Body", (0.0, cy_st, cz_st + 0.14), (0.0, cy_st, cz_st + 0.42)),
            ("Tail", "Body", (0.0, cy_st + 0.10, cz_st), (0.0, cy_st + 0.28, cz_st)),
            ("Arm.L", "Body", (0.12, cy_st, cz_st + 0.04), (0.40, cy_st, cz_st + 0.12)),
            ("Arm.R", "Body", (-0.12, cy_st, cz_st + 0.04), (-0.40, cy_st, cz_st + 0.12)),
            ("Leg.L", "Body", (0.08, cy_st, cz_st - 0.10), (0.26, cy_st, cz_st - 0.34)),
            ("Leg.R", "Body", (-0.08, cy_st, cz_st - 0.10), (-0.26, cy_st, cz_st - 0.34)),
        ]
    elif btype == "bivalve":
        (bc_x, bc_y, bc_z), _ = _bivalve_core_geom(body_r, head_c, feats)
        if "spiked_bivalve" in feats:
            arm_l_b = ((0.14, 0.10, bc_z), (0.34, 0.02, bc_z + 0.10))
            arm_r_b = ((-0.14, 0.10, bc_z), (-0.34, 0.02, bc_z + 0.10))
        else:
            arm_l_b = ((0.0, 0.22, bc_z), (0.0, -0.14, bc_z + 0.22))
            arm_r_b = ((0.0, 0.22, bc_z), (0.0, -0.16, bc_z - 0.22))
        bones = [
            ("Root", None, (0.0, bc_y, 0.08), (0.0, bc_y, bc_z)),
            ("Body", "Root", (0.0, bc_y, bc_z), (0.0, bc_y, bc_z + 0.22)),
            ("Head", "Body", (bc_x, bc_y - 0.04, bc_z), (bc_x, bc_y - 0.08, bc_z + 0.24)),
            ("Tail", "Body", (0.0, bc_y + 0.16, bc_z), (0.0, bc_y + 0.34, bc_z)),
            ("Arm.L", "Body", arm_l_b[0], arm_l_b[1]),
            ("Arm.R", "Body", arm_r_b[0], arm_r_b[1]),
            ("Leg.L", "Root", (body_r * 0.65, 0.0, 0.16), (body_r * 0.65, -0.02, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.65, 0.0, 0.16), (-body_r * 0.65, -0.02, 0.02)),
        ]
    elif btype == "crab":
        cz_cr = max(0.24, neck_z - 0.04)
        bones = [
            ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, cz_cr)),
            ("Body", "Root", (0.0, 0.02, cz_cr), (0.0, neck_y, cz_cr + 0.18)),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.16)),
            ("Tail", "Body", (0.0, 0.16, cz_cr), (0.0, 0.34, cz_cr)),
            ("Arm.L", "Body", (body_r * 1.05, -0.02, cz_cr + 0.02), (body_r + 0.24, -0.16, cz_cr + 0.22)),
            ("Arm.R", "Body", (-body_r * 1.05, -0.02, cz_cr + 0.02), (-body_r - 0.24, -0.16, cz_cr + 0.22)),
            ("Leg.L", "Root", (body_r * 1.02, 0.02, cz_cr - 0.02), (body_r + 0.24, 0.02, 0.02)),
            ("Leg.R", "Root", (-body_r * 1.02, 0.02, cz_cr - 0.02), (-body_r - 0.24, 0.02, 0.02)),
        ]
    elif btype == "jellyfish":
        bell_c_j, (_jrx, _jry, jrz), _fc, _fr, _fs, _ic = _jellyfish_bell_geom(body_r, head_c, feats)
        skirt_j = bell_c_j[2] - jrz * 0.86
        bones = [
            ("Root", None, (0.0, bell_c_j[1], 0.14), (0.0, bell_c_j[1], skirt_j)),
            ("Body", "Root", (0.0, bell_c_j[1], skirt_j), (0.0, bell_c_j[1], bell_c_j[2] - 0.06)),
            ("Head", "Body", (0.0, bell_c_j[1], bell_c_j[2] - 0.06), (0.0, bell_c_j[1], bell_c_j[2] + jrz)),
            ("Tail", "Body", (0.0, bell_c_j[1] + 0.08, skirt_j), (0.0, bell_c_j[1] + 0.24, 0.06)),
            ("Arm.L", "Body", (body_r * 0.45, bell_c_j[1], skirt_j), (body_r * 1.80, bell_c_j[1] + 0.08, 0.18)),
            ("Arm.R", "Body", (-body_r * 0.45, bell_c_j[1], skirt_j), (-body_r * 1.80, bell_c_j[1] + 0.08, 0.18)),
            ("Leg.L", "Body", (body_r * 0.40, bell_c_j[1], skirt_j), (body_r * 0.72, bell_c_j[1] + 0.08, 0.04)),
            ("Leg.R", "Body", (-body_r * 0.40, bell_c_j[1], skirt_j), (-body_r * 0.72, bell_c_j[1] + 0.08, 0.04)),
        ]
    elif btype in ("aquatic", "fish", "seahorse", "seal"):
        cz_sw = max(0.28, head_c[2] - 0.12)
        bones = [
            ("Root", None, (0.0, 0.04, 0.12), (0.0, 0.04, cz_sw)),
            ("Body", "Root", (0.0, 0.04, cz_sw), (neck_x, neck_y, max(cz_sw + 0.12, neck_z))),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.16)),
            ("Tail", "Body", (0.0, body_r * 0.90, cz_sw * 0.72), (0.0, body_r * 1.65 + 0.20, cz_sw * 0.72)),
            ("Arm.L", "Body", (body_r * 0.78, 0.0, cz_sw - 0.02), (body_r + 0.26, 0.06, cz_sw - 0.04)),
            ("Arm.R", "Body", (-body_r * 0.78, 0.0, cz_sw - 0.02), (-body_r - 0.26, 0.06, cz_sw - 0.04)),
            ("Leg.L", "Root", (body_r * 0.62, 0.04, 0.22), (body_r * 0.78, 0.04, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.62, 0.04, 0.22), (-body_r * 0.78, 0.04, 0.02)),
        ]
    elif bprof == "haunter_ghost":
        hc_g, (hrx_g, _hry_g, hrz_g), _fc_g, _fr_g, _fs_g = _haunter_geom(body_r)
        bones = [
            ("Root", None, (0.0, hc_g[1], 0.14), (0.0, hc_g[1], 0.26)),
            ("Body", "Root", (0.0, hc_g[1], 0.26), (0.0, hc_g[1], hc_g[2] - 0.12)),
            ("Head", "Body", (0.0, hc_g[1], hc_g[2] - 0.12), (0.0, hc_g[1], hc_g[2] + hrz_g)),
            ("Tail", "Head", (0.0, hc_g[1] + 0.12, 0.26), (0.0, hc_g[1] + 0.34, 0.08)),
            ("Arm.L", "Body", (hrx_g * 1.06 + 0.20, -0.15, hc_g[2] - 0.10), (hrx_g * 1.06 + 0.32, -0.26, hc_g[2] - 0.14)),
            ("Arm.R", "Body", (-hrx_g * 1.06 - 0.20, -0.15, hc_g[2] - 0.10), (-hrx_g * 1.06 - 0.32, -0.26, hc_g[2] - 0.14)),
            ("Leg.L", "Root", (body_r * 0.55, 0.06, 0.22), (body_r * 0.62, 0.10, 0.10)),
            ("Leg.R", "Root", (-body_r * 0.55, 0.06, 0.22), (-body_r * 0.62, 0.10, 0.10)),
        ]
    elif bprof == "insect_butterfly":
        hip_z_ib = 0.14
        top_z_ib = max(hip_z_ib + 0.24, neck_z)
        wing_z_ib = top_z_ib - 0.04
        bones = [
            ("Root", None, (0.0, 0.02, 0.08), (0.0, 0.02, hip_z_ib)),
            ("Body", "Root", (0.0, 0.02, hip_z_ib), (0.0, neck_y, top_z_ib)),
            ("Head", "Body", (neck_x, neck_y, neck_z), (head_c[0], head_c[1], head_c[2] + 0.18)),
            ("Tail", "Body", (0.0, body_r * 0.75, hip_z_ib + 0.04), (0.0, body_r + 0.26, hip_z_ib + 0.12)),
            ("Arm.L", "Body", (body_r * 0.56, 0.08, wing_z_ib), (body_r + 0.74, 0.16, wing_z_ib + 0.26)),
            ("Arm.R", "Body", (-body_r * 0.56, 0.08, wing_z_ib), (-body_r - 0.74, 0.16, wing_z_ib + 0.26)),
            ("Leg.L", "Root", (body_r * 0.48, -0.02, 0.10), (body_r * 0.48, -0.06, 0.02)),
            ("Leg.R", "Root", (-body_r * 0.48, -0.02, 0.10), (-body_r * 0.48, -0.06, 0.02)),
        ]
    else:
        if btype == "radish" and face_mode == "flush":
            bulb_c_g, bulb_r_g = _radish_bulb_geom(body_r)
            hip_z_g = 0.14
            top_z_g = bulb_c_g[2] + bulb_r_g[2] - 0.015
            chest_z_g = bulb_c_g[2] + bulb_r_g[2] * 0.45
            sh_x_g = bulb_r_g[0] * 0.84
            leg_x_g = body_r * 0.54
            arm_z_g = bulb_c_g[2] + 0.02
            head_pv = (0.0, bulb_c_g[1], top_z_g - 0.02)
            head_tip_g = (0.0, bulb_c_g[1], top_z_g + 0.24)
            tail_y_g = bulb_r_g[1]
        elif bprof in ("biped_puff", "biped_ape_sphere", "biped_boulder") and face_mode == "flush":
            puff_c_g, puff_r_g, _fc_g, _fr_g, _fs_g = _puff_flush_geom(body_r, feats, cid=cid)
            if bprof == "biped_ape_sphere":
                hip_z_g = max(0.16, puff_c_g[2] - puff_r_g[2] * 0.72)
                arm_z_g = puff_c_g[2] + puff_r_g[2] * 0.14
            elif bprof == "biped_boulder":
                hip_z_g = max(0.12, puff_c_g[2] - puff_r_g[2] * 0.66)
                arm_z_g = puff_c_g[2] + puff_r_g[2] * 0.22
            else:
                hip_z_g = 0.14
                arm_z_g = puff_c_g[2] - puff_r_g[2] * (0.14 if (feats & {"poliwag_swirl", "egg_pouch"}) else 0.06)
            top_z_g = puff_c_g[2] + puff_r_g[2]
            chest_z_g = puff_c_g[2] + puff_r_g[2] * 0.45
            sh_x_g = puff_r_g[0] * (0.96 if bprof in ("biped_ape_sphere", "biped_boulder") else 0.98)
            leg_x_g = body_r * (0.66 if bprof == "biped_boulder" else (0.62 if bprof == "biped_ape_sphere" else 0.56))
            head_pv = (0.0, puff_c_g[1], puff_c_g[2] + puff_r_g[2] * 0.55)
            head_tip_g = (0.0, puff_c_g[1], top_z_g + 0.12)
            tail_y_g = puff_r_g[1] * 0.90
        elif bprof == "biped_puff":
            hip_z_g = 0.16
            top_z_g = max(hip_z_g + 0.20, min(neck_z + 0.012 * head_s[2], head_c[2] - 0.145 * head_s[2]))
            chest_z_g = hip_z_g + (top_z_g - hip_z_g) * 0.56
            sh_x_g = body_r * 0.98
            leg_x_g = body_r * 0.60
            arm_z_g = hip_z_g + (top_z_g - hip_z_g) * 0.54
            head_pv = (0.0, head_c[1] + 0.022 * head_s[1], top_z_g)
            head_tip_g = (head_c[0], head_c[1], head_c[2] + 0.18)
            tail_y_g = body_r * 0.88
        elif bprof in ("biped_kaiju", "biped_lean", "kabutops"):
            hip_z_g = 0.30 if bprof == "kabutops" else 0.28
            top_z_g = max(hip_z_g + (0.34 if bprof == "biped_kaiju" else (0.32 if bprof == "kabutops" else 0.30)), neck_z)
            span_g = top_z_g - hip_z_g
            chest_z_g = hip_z_g + span_g * 0.60
            sh_x_g = body_r * (0.96 if bprof == "biped_kaiju" else (0.82 if bprof == "kabutops" else 0.84))
            leg_x_g = body_r * (0.76 if bprof == "biped_kaiju" else (0.64 if bprof == "kabutops" else 0.62))
            arm_z_g = hip_z_g + span_g * 0.66
            head_pv = (neck_x, neck_y, neck_z)
            head_tip_g = (head_c[0], head_c[1], head_c[2] + 0.18)
            tail_y_g = body_r * 0.88
        elif btype == "pitcher" and "pitcher_lid" in feats and face_mode == "flush":
            pitch_c_g, pitch_r_g, lip_z_g, _fc_p, _fr_p, _fs_p, _iv_p = _pitcher_flush_geom(body_r, feats)
            hip_z_g = pitch_c_g[2] - pitch_r_g[2]
            top_z_g = lip_z_g
            chest_z_g = pitch_c_g[2] + 0.04
            sh_x_g = pitch_r_g[0] * 0.88
            leg_x_g = body_r * 0.54
            arm_z_g = pitch_c_g[2] + 0.02
            head_pv = (0.0, pitch_c_g[1], lip_z_g - 0.03)
            head_tip_g = (0.0, pitch_c_g[1], lip_z_g + 0.18)
            tail_y_g = pitch_r_g[1]
        elif btype == "blob" and face_mode == "flush":
            dome_c_g, dome_r_g, _fc_bl, _fr_bl, _fs_bl = _blob_flush_geom(body_r)
            hip_z_g = 0.08
            top_z_g = dome_c_g[2] + dome_r_g[2]
            chest_z_g = dome_c_g[2]
            sh_x_g = dome_r_g[0] * 0.90
            leg_x_g = body_r * 0.62
            arm_z_g = dome_c_g[2] - dome_r_g[2] * 0.12
            head_pv = (0.0, dome_c_g[1], dome_c_g[2] + dome_r_g[2] * 0.35)
            head_tip_g = (0.0, dome_c_g[1], top_z_g + 0.08)
            tail_y_g = dome_r_g[1] * 0.90
        elif "spring_limbs" in feats and face_mode == "flush":
            crown_sp_g, face_sp_g, _fr_sp, _fs_sp = _spring_torso_flush_geom(body_r, head_c, head_s)
            hip_z_g = 0.34
            top_z_g = crown_sp_g
            chest_z_g = face_sp_g[2]
            sh_x_g = body_r * 0.98
            leg_x_g = body_r * 0.68
            arm_z_g = 0.66
            head_pv = (0.0, face_sp_g[1], face_sp_g[2])
            head_tip_g = (0.0, face_sp_g[1], crown_sp_g + 0.08)
            tail_y_g = body_r * 0.88
        elif "stag_pincers" in feats and face_mode == "flush":
            crown_st_g, face_st_g, _fr_st, _fs_st = _stag_torso_flush_geom(body_r, head_c, head_s)
            hip_z_g = 0.22
            top_z_g = crown_st_g
            chest_z_g = face_st_g[2]
            sh_x_g = body_r * 1.02
            leg_x_g = body_r * 0.72
            arm_z_g = 0.46
            head_pv = (0.0, face_st_g[1], crown_st_g - 0.06)
            head_tip_g = (0.0, face_st_g[1], crown_st_g + 0.20)
            tail_y_g = body_r * 0.90
        elif btype == "cocoon" and face_mode == "flush":
            face_cc_g, face_r_cc_g, _fs_cc, is_kak_g = _cocoon_flush_geom(body_r, feats)
            hip_z_g = 0.06
            top_z_g = face_cc_g[2] + (0.34 if is_kak_g else 0.32)
            chest_z_g = face_cc_g[2]
            sh_x_g = face_r_cc_g[0] * 0.80
            leg_x_g = body_r * 0.56
            arm_z_g = face_cc_g[2] - 0.06
            head_pv = (0.0, face_cc_g[1], face_cc_g[2] + 0.08)
            head_tip_g = (0.0, face_cc_g[1], top_z_g + 0.10)
            tail_y_g = body_r * 0.90
        else:
            hip_z_g = 0.34 if btype == "humanoid" else (0.14 if btype == "radish" else 0.24)
            top_z_g = max(hip_z_g + (0.34 if btype == "humanoid" else 0.28), neck_z)
            span_g = top_z_g - hip_z_g
            chest_z_g = hip_z_g + span_g * 0.60
            sh_x_g = body_r * (0.96 if btype == "humanoid" else 0.84)
            leg_x_g = body_r * (0.54 if btype == "radish" else 0.66)
            arm_z_g = hip_z_g + span_g * (0.62 if "arms_four" in feats else 0.66)
            head_pv = (neck_x, neck_y, neck_z)
            head_tip_g = (head_c[0], head_c[1], head_c[2] + 0.18)
            tail_y_g = body_r * 0.88
        bones = [
            ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z_g)),
            ("Body", "Root", (0.0, 0.0, hip_z_g), (0.0, head_pv[1], chest_z_g)),
            ("Head", "Body", head_pv, head_tip_g),
            ("Tail", "Body", (0.0, tail_y_g * 0.85, hip_z_g + 0.04), (0.0, tail_y_g + 0.28, hip_z_g + 0.18)),
            ("Arm.L", "Body", (sh_x_g, 0.0, arm_z_g), (sh_x_g + 0.20, -0.10, arm_z_g - 0.08)),
            ("Arm.R", "Body", (-sh_x_g, 0.0, arm_z_g), (-sh_x_g - 0.20, -0.10, arm_z_g - 0.08)),
            ("Leg.L", "Root", (leg_x_g, 0.0, hip_z_g), (leg_x_g, -0.02, 0.02)),
            ("Leg.R", "Root", (-leg_x_g, 0.0, hip_z_g), (-leg_x_g, -0.02, 0.02)),
        ]
    has_fx = bool(_FX_CTX)
    fx_kind = ""
    if has_fx:
        fx_order = ("flame", "tail_flame", "gas", "electric", "star_gem", "pearl", "head_gem")
        fx_kind = next((k for k in fx_order if k in _FX_CTX), next(iter(_FX_CTX)))
        fx_parent, fx_head, fx_tail = _FX_CTX[fx_kind]
        bones.append(("FxA", fx_parent, fx_head, fx_tail))
        bones.append(("FxB", fx_parent, fx_head, fx_tail))
    arm = core.build_armature_from_spec(title, bones, col)
    tag_map = {"root": "Root", "body": "Body", "head": "Head", "tail": "Tail", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}
    if has_fx:
        tag_map["fx_a"] = "FxA"
        tag_map["fx_b"] = "FxB"
    core.skin_by_tags(arm, make_w_dict(tag_map))

    # ----------------------------------------------------------------------------------
    # Kinetic archetype-specific NLA choreography (Idle, Walk, Attack, Hit)
    # ----------------------------------------------------------------------------------
    is_winged = bool(feats & {"wings_bird", "wings_bat", "wings_bug", "wings_dragon", "wings_flame", "wings_butterfly", "spiky_wings", "wasp_body"}) or (btype == "avian" and "no_arms" not in feats)
    is_serpent = btype == "serpent"
    is_crab = btype == "crab"
    is_quad = btype == "quadruped"
    is_starfish = btype == "starfish"
    is_bivalve = btype == "bivalve"
    is_cocoon = btype == "cocoon"
    is_plant = btype in ("radish", "pitcher", "exeggutor", "exeggcute", "tangela")
    is_orb = btype in ("pokeball", "magnet") or ("orb_body" in feats)
    is_swim = btype in ("aquatic", "fish", "seahorse", "seal", "jellyfish")
    is_float = btype == "floating" and not is_orb and not is_winged
    is_diglett = btype == "diglett"
    is_dodo = btype == "avian" and bool(feats & {"multi_neck_heads", "triple_neck_heads"})
    is_quad_shell = bprof == "quad_shell"
    is_puff = bprof in ("biped_puff", "biped_ape_sphere", "biped_boulder")
    is_butterfly = bprof == "insect_butterfly"

    def _merge_extras(base_extras: dict | None, fx_extras: dict | None) -> dict:
        if not base_extras and not fx_extras:
            return {}
        out = {k: dict(v) for k, v in (base_extras or {}).items()}
        for k, v in (fx_extras or {}).items():
            if k in out:
                out[k].update(v)
            else:
                out[k] = dict(v)
        return out

    def _idle_base(t: float):
        s = math.sin(2.0 * math.pi * t)
        c = math.cos(2.0 * math.pi * t)
        s2 = math.sin(4.0 * math.pi * t)
        c2 = math.cos(4.0 * math.pi * t)
        s4 = math.sin(8.0 * math.pi * t)
        s_lag = math.sin(2.0 * math.pi * t - 0.65)
        c_lag = math.cos(2.0 * math.pi * t - 0.65)
        s_lag2 = math.sin(2.0 * math.pi * t - 1.40)
        if is_dodo:
            return (
                {
                    "Body": [((1, 0, 0), 4.0 * s), ((0, 1, 0), 3.0 * c)],
                    "Head": [((1, 0, 0), 11.0 * s_lag), ((0, 0, 1), 6.5 * s), ((0, 1, 0), 4.0 * c)],
                    "Arm.L": [((1, 0, 0), 12.0 * c_lag), ((0, 1, 0), -5.0 * s), ((0, 0, 1), 7.5 * s_lag)],
                    "Arm.R": [((1, 0, 0), -11.5 * s_lag2), ((0, 1, 0), 5.0 * c), ((0, 0, 1), -7.5 * c_lag)],
                    "Tail": [((1, 0, 0), 12.0 * c_lag), ((0, 0, 1), 8.0 * s_lag)],
                },
                (0.0, 0.0, 0.018 * (0.5 - 0.5 * c2)),
                {},
            )
        if is_diglett:
            return (
                {
                    "Body": [((1, 0, 0), 5.5 * s), ((0, 1, 0), 4.5 * c)],
                    "Head": [((1, 0, 0), 6.0 * s_lag), ((0, 0, 1), 6.5 * s)],
                    "Arm.L": [((1, 0, 0), 7.5 * c_lag), ((0, 1, 0), -5.5 * s), ((0, 0, 1), 7.0 * s_lag)],
                    "Arm.R": [((1, 0, 0), -7.0 * s_lag2), ((0, 1, 0), 5.5 * c), ((0, 0, 1), -7.0 * c_lag)],
                },
                (0.0, 0.0, 0.016 * (0.5 - 0.5 * c2)),
                {
                    "Body": {"loc": (0.0, 0.0, 0.042 * (0.5 - 0.5 * c))},
                    "Arm.L": {"loc": (0.0, 0.0, 0.048 * (0.5 - 0.5 * math.cos(2.0 * math.pi * t - 1.1)))},
                    "Arm.R": {"loc": (0.0, 0.0, 0.048 * (0.5 - 0.5 * math.cos(2.0 * math.pi * t - 2.2)))},
                },
            )
        if is_starfish:
            return (
                {
                    "Body": [((0, 1, 0), 6.0 * s), ((1, 0, 0), 5.0 * c), ((0, 0, 1), 5.5 * s2)],
                    "Arm.L": [((0, 1, 0), 7.0 * s_lag)],
                    "Arm.R": [((0, 1, 0), -7.0 * s_lag)],
                    "Leg.L": [((0, 1, 0), -5.0 * c_lag)],
                    "Leg.R": [((0, 1, 0), 5.0 * c_lag)],
                },
                (0.022 * s, 0.0, 0.046 * (0.5 - 0.5 * c)),
                {},
            )
        if is_bivalve:
            return (
                {
                    "Body": [((1, 0, 0), 4.5 * s), ((0, 1, 0), 4.0 * c)],
                    "Head": [((1, 0, 0), 5.5 * s_lag), ((0, 0, 1), 5.0 * s)],
                    "Arm.L": [((1, 0, 0) if "spiked_bivalve" not in feats else (0, 0, 1), 9.5 * (0.5 - 0.5 * c))],
                    "Arm.R": [((1, 0, 0) if "spiked_bivalve" not in feats else (0, 0, 1), -9.5 * (0.5 - 0.5 * c))],
                },
                (0.0, 0.0, 0.028 * (0.5 - 0.5 * c)),
                {},
            )
        if is_crab:
            return (
                {
                    "Body": [((0, 1, 0), 5.5 * s), ((1, 0, 0), 4.0 * c2)],
                    "Head": [((0, 0, 1), 6.5 * s), ((1, 0, 0), 4.5 * c)],
                    "Arm.L": [((1, 0, 0), 14.0 * s_lag), ((0, 0, 1), 8.0 * c)],
                    "Arm.R": [((1, 0, 0), -14.0 * s_lag), ((0, 0, 1), -8.0 * c)],
                },
                (0.028 * s, 0.0, 0.016 * (0.5 - 0.5 * c2)),
                {},
            )
        if is_cocoon:
            return (
                {
                    "Body": [((0, 0, 1), 2.8 * s4), ((1, 0, 0), 3.0 * s + 1.5 * s4)],
                    "Head": [((1, 0, 0), -2.5 * s + 2.0 * s4), ((0, 0, 1), -3.0 * s4)],
                    "Arm.L": [((1, 0, 0), 3.5 * s4)],
                    "Arm.R": [((1, 0, 0), -3.5 * s4)],
                },
                (0.005 * s4, 0.0, 0.010 * (0.5 - 0.5 * c2)),
                {},
            )
        if is_plant:
            return (
                {
                    "Body": [((0, 1, 0), 7.5 * s), ((1, 0, 0), 5.5 * c2)],
                    "Head": [((0, 1, 0), -6.5 * s_lag), ((1, 0, 0), 6.0 * s), ((0, 0, 1), 6.5 * s_lag)],
                    "Arm.L": [((0, 1, 0), 10.0 * s_lag), ((1, 0, 0), 8.0 * c2)],
                    "Arm.R": [((0, 1, 0), -10.0 * s_lag), ((1, 0, 0), -8.0 * c2)],
                    "Tail": [((0, 0, 1), 16.0 * s_lag), ((1, 0, 0), 8.0 * s2)],
                },
                (0.014 * s, 0.0, 0.022 * (0.5 - 0.5 * c2)),
                {},
            )
        if is_orb:
            return (
                {
                    "Body": [((1, 0, 0), 7.5 * s), ((0, 1, 0), 6.5 * c), ((0, 0, 1), 6.0 * s2)],
                    "Head": [((1, 0, 0), -5.0 * s_lag), ((0, 0, 1), 7.0 * s)],
                    "Arm.L": [((0, 1, 0), 22.0 * s_lag), ((0, 0, 1), 12.0 * c)],
                    "Arm.R": [((0, 1, 0), -22.0 * s_lag), ((0, 0, 1), -12.0 * c)],
                    "Leg.L": [((1, 0, 0), 12.0 * s), ((0, 1, 0), 8.0 * c)],
                    "Leg.R": [((1, 0, 0), -12.0 * s), ((0, 1, 0), -8.0 * c)],
                },
                (0.038 * s, 0.020 * s2, 0.058 * (0.5 - 0.5 * c)),
                {},
            )
        if is_swim:
            return (
                {
                    "Body": [((0, 0, 1), 8.0 * s), ((0, 1, 0), 5.0 * c), ((1, 0, 0), 4.0 * s2)],
                    "Head": [((0, 0, 1), -6.5 * s_lag), ((1, 0, 0), 5.0 * c)],
                    "Arm.L": [((0, 1, 0), 20.0 * s_lag), ((0, 0, 1), 4.0 * c)],
                    "Arm.R": [((0, 1, 0), -20.0 * s_lag), ((0, 0, 1), -4.0 * c)],
                    "Leg.L": [((1, 0, 0), 14.0 * s_lag)],
                    "Leg.R": [((1, 0, 0), -14.0 * s_lag)],
                    "Tail": [((0, 0, 1), 24.0 * s_lag), ((1, 0, 0), 8.0 * c_lag)],
                },
                (0.026 * s, 0.0, 0.034 * (0.5 - 0.5 * c)),
                {},
            )
        if is_winged:
            return (
                {
                    "Body": [((1, 0, 0), 4.5 * s + 1.5 * s2), ((0, 1, 0), 2.5 * c)],
                    "Head": [((1, 0, 0), -4.0 * s_lag), ((0, 0, 1), 4.5 * s)],
                    "Arm.L": [((0, 1, 0), 42.0 * s + 8.0 * s2), ((0, 0, 1), 8.0 * c_lag), ((1, 0, 0), -6.0 * s)],
                    "Arm.R": [((0, 1, 0), -42.0 * s - 8.0 * s2), ((0, 0, 1), -8.0 * c_lag), ((1, 0, 0), -6.0 * s)],
                    "Tail": [((1, 0, 0), 14.0 * c_lag), ((0, 0, 1), 8.0 * s_lag)],
                },
                (0.0, 0.0, 0.052 * (0.5 - 0.5 * c) if btype == "avian" or btype == "floating" else 0.024 * (0.5 - 0.5 * c)),
                {},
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
                {},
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
                {},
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
                {},
            )
        # Biped / humanoid: athletic breathing + weight shift + head look + tail sway
        hd_amp = 0.55 if is_puff else 1.0
        return (
            {
                "Body": [((1, 0, 0), 4.2 * s), ((0, 0, 1), 4.5 * c), ((0, 1, 0), 2.5 * s)],
                "Head": [((1, 0, 0), 4.5 * hd_amp * s_lag), ((0, 0, 1), -4.5 * hd_amp * c), ((0, 1, 0), 3.0 * hd_amp * s)],
                "Arm.L": [((1, 0, 0), 9.0 * s_lag), ((0, 0, 1), 8.0 * s), ((0, 1, 0), 4.0 * c)],
                "Arm.R": [((1, 0, 0), -9.0 * s_lag), ((0, 0, 1), -8.0 * s), ((0, 1, 0), -4.0 * c)],
                "Tail": [((0, 0, 1), 16.0 * s_lag), ((1, 0, 0), 5.0 * c2)],
            },
            (0.012 * s, 0.0, 0.018 * (0.5 - 0.5 * c2)),
            {},
        )

    def _walk_base(t: float):
        s = math.sin(2.0 * math.pi * t)
        c = math.cos(2.0 * math.pi * t)
        s2 = math.sin(4.0 * math.pi * t)
        c2 = math.cos(4.0 * math.pi * t)
        s_lag = math.sin(2.0 * math.pi * t - 0.55)
        s_lag2 = math.sin(2.0 * math.pi * t - 1.35)
        if is_dodo:
            return (
                {
                    "Body": [((1, 0, 0), 6.0 + 3.5 * c2), ((0, 1, 0), 5.0 * s)],
                    "Head": [((1, 0, 0), 14.0 * s_lag), ((0, 0, 1), -5.0 * s)],
                    "Arm.L": [((1, 0, 0), 15.0 * c2), ((0, 1, 0), -5.0 * s), ((0, 0, 1), 5.0 * c)],
                    "Arm.R": [((1, 0, 0), -14.5 * s_lag2), ((0, 1, 0), 5.0 * s), ((0, 0, 1), -5.0 * c)],
                    "Leg.L": [((1, 0, 0), 34.0 * s)],
                    "Leg.R": [((1, 0, 0), -34.0 * s)],
                    "Tail": [((1, 0, 0), -12.0 * s_lag), ((0, 0, 1), 10.0 * c)],
                },
                (0.016 * s, 0.0, 0.036 * abs(s)),
                {},
            )
        if is_diglett:
            return (
                {
                    "Body": [((1, 0, 0), 8.0 * s), ((0, 1, 0), 7.5 * c)],
                    "Head": [((1, 0, 0), 6.0 * c2), ((0, 0, 1), -5.5 * s)],
                    "Arm.L": [((1, 0, 0), 10.0 * s_lag), ((0, 1, 0), -8.0 * s)],
                    "Arm.R": [((1, 0, 0), -10.0 * s_lag2), ((0, 1, 0), 8.0 * s)],
                },
                (0.016 * s, 0.0, 0.022 * abs(s)),
                {
                    "Body": {"loc": (0.0, 0.0, 0.055 * (0.5 - 0.5 * c2))},
                    "Arm.L": {"loc": (0.0, 0.0, 0.060 * (0.5 - 0.5 * math.cos(4.0 * math.pi * t - 1.2)))},
                    "Arm.R": {"loc": (0.0, 0.0, 0.060 * (0.5 - 0.5 * math.cos(4.0 * math.pi * t - 2.4)))},
                },
            )
        if is_starfish:
            return (
                {
                    "Body": [((1, 0, 0), 12.0 + 4.0 * c2), ((0, 1, 0), 10.0 * s), ((0, 0, 1), 8.0 * c)],
                    "Arm.L": [((0, 1, 0), 14.0 * s_lag)],
                    "Arm.R": [((0, 1, 0), -14.0 * s_lag)],
                    "Leg.L": [((0, 1, 0), -12.0 * s_lag)],
                    "Leg.R": [((0, 1, 0), 12.0 * s_lag)],
                },
                (0.036 * s, -0.022, 0.052 * (0.5 - 0.5 * c)),
                {},
            )
        if is_bivalve:
            return (
                {
                    "Body": [((1, 0, 0), 10.0 * c2), ((0, 1, 0), 7.0 * s)],
                    "Head": [((1, 0, 0), -6.0 * c2)],
                    "Arm.L": [((1, 0, 0) if "spiked_bivalve" not in feats else (0, 0, 1), 16.0 * abs(s))],
                    "Arm.R": [((1, 0, 0) if "spiked_bivalve" not in feats else (0, 0, 1), -16.0 * abs(s))],
                },
                (0.022 * s, 0.0, 0.048 * abs(s)),
                {},
            )
        if is_crab:
            return (
                {
                    "Body": [((0, 1, 0), 8.0 * s), ((1, 0, 0), 6.0 * c2), ((0, 0, 1), 7.0 * s)],
                    "Head": [((0, 0, 1), -6.0 * s)],
                    "Arm.L": [((1, 0, 0), 18.0 * s_lag), ((0, 1, 0), 8.0 * c)],
                    "Arm.R": [((1, 0, 0), -18.0 * s_lag), ((0, 1, 0), -8.0 * c)],
                    "Leg.L": [((0, 1, 0), 22.0 * s), ((0, 0, 1), 12.0 * c)],
                    "Leg.R": [((0, 1, 0), 22.0 * s), ((0, 0, 1), -12.0 * c)],
                },
                (0.054 * s, 0.0, 0.034 * abs(s2)),
                {},
            )
        if is_cocoon:
            return (
                {
                    "Body": [((1, 0, 0), 12.0 * s + 4.0 * c2), ((0, 1, 0), 6.0 * c)],
                    "Head": [((1, 0, 0), -8.0 * s)],
                    "Arm.L": [((1, 0, 0), 8.0 * c)],
                    "Arm.R": [((1, 0, 0), -8.0 * c)],
                },
                (0.0, -0.018 * abs(s), 0.038 * abs(s)),
                {},
            )
        if is_plant:
            return (
                {
                    "Body": [((0, 1, 0), 10.0 * s), ((1, 0, 0), 8.0 * c2), ((0, 0, 1), 8.0 * s)],
                    "Head": [((0, 1, 0), -8.0 * s), ((1, 0, 0), 8.0 * s_lag)],
                    "Arm.L": [((1, 0, 0), 22.0 * s_lag), ((0, 1, 0), 12.0 * c)],
                    "Arm.R": [((1, 0, 0), -22.0 * s_lag), ((0, 1, 0), -12.0 * c)],
                    "Leg.L": [((1, 0, 0), 32.0 * s)],
                    "Leg.R": [((1, 0, 0), -32.0 * s)],
                    "Tail": [((0, 0, 1), 20.0 * s_lag), ((1, 0, 0), 10.0 * c2)],
                },
                (0.020 * s, 0.0, 0.036 * abs(s)),
                {},
            )
        if is_orb:
            return (
                {
                    "Body": [((1, 0, 0), 16.0 + 4.0 * c2), ((0, 1, 0), 10.0 * s), ((0, 0, 1), 8.0 * c)],
                    "Head": [((1, 0, 0), -10.0), ((0, 0, 1), -6.0 * s)],
                    "Arm.L": [((0, 1, 0), 32.0 * s_lag), ((0, 0, 1), 16.0 * c)],
                    "Arm.R": [((0, 1, 0), -32.0 * s_lag), ((0, 0, 1), -16.0 * c)],
                    "Leg.L": [((1, 0, 0), 18.0 * s), ((0, 1, 0), 10.0 * c)],
                    "Leg.R": [((1, 0, 0), -18.0 * s), ((0, 1, 0), -10.0 * c)],
                },
                (0.045 * s, -0.028, 0.056 * (0.5 - 0.5 * c)),
                {},
            )
        if is_swim:
            return (
                {
                    "Body": [((0, 0, 1), 16.0 * s), ((1, 0, 0), 10.0 + 3.0 * c2), ((0, 1, 0), 8.0 * c)],
                    "Head": [((0, 0, 1), -12.0 * s_lag), ((1, 0, 0), -6.0)],
                    "Arm.L": [((0, 1, 0), 36.0 * s_lag), ((0, 0, 1), 18.0 * c)],
                    "Arm.R": [((0, 1, 0), -36.0 * s_lag), ((0, 0, 1), -18.0 * c)],
                    "Leg.L": [((1, 0, 0), 20.0 * s_lag)],
                    "Leg.R": [((1, 0, 0), -20.0 * s_lag)],
                    "Tail": [((0, 0, 1), 36.0 * s_lag), ((1, 0, 0), 12.0 * c)],
                },
                (0.044 * s, -0.024, 0.042 * (0.5 - 0.5 * c)),
                {},
            )
        if is_winged:
            leg_sw = 6.0 if is_butterfly else 18.0
            return (
                {
                    "Body": [((1, 0, 0), 10.0 + 5.0 * c), ((0, 1, 0), 4.0 * s)],
                    "Head": [((1, 0, 0), -7.0 - 3.0 * c), ((0, 0, 1), -4.0 * s)],
                    "Arm.L": [((0, 1, 0), 64.0 * s), ((0, 0, 1), 14.0 * c), ((1, 0, 0), -10.0 * s_lag)],
                    "Arm.R": [((0, 1, 0), -64.0 * s), ((0, 0, 1), -14.0 * c), ((1, 0, 0), -10.0 * s_lag)],
                    "Leg.L": [((1, 0, 0), leg_sw * s)],
                    "Leg.R": [((1, 0, 0), -leg_sw * s)],
                    "Tail": [((1, 0, 0), -14.0 * s_lag), ((0, 0, 1), 10.0 * c)],
                },
                (0.0, -0.024, 0.058 * (0.5 - 0.5 * c)),
                {},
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
                {},
            )
        if is_quad:
            q_sw = 14.0 if is_quad_shell else 30.0
            return (
                {
                    "Body": [((0, 1, 0), (8.0 if is_quad_shell else 5.0) * s), ((1, 0, 0), 5.0 * c2), ((0, 0, 1), 6.0 * s)],
                    "Head": [((1, 0, 0), -5.0 * c2), ((0, 0, 1), -4.0 * s)],
                    "Arm.L": [((1, 0, 0), q_sw * s)],
                    "Leg.R": [((1, 0, 0), q_sw * s)],
                    "Arm.R": [((1, 0, 0), -q_sw * s)],
                    "Leg.L": [((1, 0, 0), -q_sw * s)],
                    "Tail": [((0, 0, 1), 22.0 * s_lag), ((1, 0, 0), 10.0 * c)],
                },
                (0.0, 0.0, (0.016 if is_quad_shell else 0.030) * abs(s)),
                {},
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
                {},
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
            {},
        )

    def _attack_base(t: float):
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

        if is_dodo:
            # Staggered triple-peck flurry (>=35 deg strike arcs!)
            p_h = math.sin(core.smooth(0.20, 0.48, t) * math.pi)
            p_l = math.sin(core.smooth(0.32, 0.60, t) * math.pi)
            p_r = math.sin(core.smooth(0.44, 0.72, t) * math.pi)
            return (
                {
                    "Body": [((1, 0, 0), -14.0 * wind + 26.0 * strike)],
                    "Head": [((1, 0, 0), -18.0 * wind + 44.0 * p_h)],
                    "Arm.L": [((1, 0, 0), -18.0 * wind + 46.0 * p_l), ((0, 1, 0), -8.0 * p_l)],
                    "Arm.R": [((1, 0, 0), -18.0 * wind + 46.0 * p_r), ((0, 1, 0), 8.0 * p_r)],
                    "Leg.L": [((1, 0, 0), -12.0 * wind + 20.0 * strike)],
                    "Leg.R": [((1, 0, 0), 12.0 * wind - 18.0 * strike)],
                    "Tail": [((1, 0, 0), -16.0 * wind + 22.0 * strike)],
                },
                (0.0, 0.09 * wind - 0.25 * strike, 0.024 * strike),
                {},
            )
        if is_diglett:
            # Snappy ground-plunge strike (>=30 deg active bone rotation + dirt pop)
            return (
                {
                    "Body": [((1, 0, 0), -16.0 * wind + 36.0 * strike + 6.0 * snap)],
                    "Head": [((1, 0, 0), 10.0 * wind - 18.0 * strike)],
                    "Arm.L": [((1, 0, 0), -16.0 * wind + 34.0 * strike + 6.0 * snap), ((0, 1, 0), -8.0 * strike)],
                    "Arm.R": [((1, 0, 0), -16.0 * wind + 38.0 * strike + 6.0 * snap), ((0, 1, 0), 8.0 * strike)],
                },
                (0.0, 0.08 * wind - 0.20 * strike, 0.024 * strike),
                {
                    "Body": {"loc": (0.0, 0.0, -0.02 * wind + 0.085 * strike)},
                    "Arm.L": {"loc": (0.0, 0.0, -0.02 * wind + 0.075 * strike)},
                    "Arm.R": {"loc": (0.0, 0.0, -0.02 * wind + 0.075 * strike)},
                },
            )
        if is_starfish:
            # Mystical wind-up -> rapid high-speed 720-deg star-spin shuriken attack!
            spin_u = core.smooth(0.18, 0.78, t)
            return (
                {
                    "Body": [((0, 1, 0), 720.0 * spin_u), ((1, 0, 0), -14.0 * wind + 18.0 * strike)],
                    "Arm.L": [((0, 1, 0), 18.0 * snap)],
                    "Arm.R": [((0, 1, 0), -18.0 * snap)],
                },
                (0.0, 0.12 * wind - 0.34 * strike, 0.06 * wind + 0.12 * strike),
                {},
            )
        if is_bivalve:
            # Wind-up wide open -> snapping shell-clamp attack!
            ax_clamp = (1, 0, 0) if "spiked_bivalve" not in feats else (0, 0, 1)
            return (
                {
                    "Body": [((1, 0, 0), -16.0 * wind + 28.0 * strike)],
                    "Head": [((1, 0, 0), 12.0 * wind - 22.0 * strike)],
                    "Arm.L": [(ax_clamp, 40.0 * wind - 28.0 * strike - 8.0 * snap)],
                    "Arm.R": [(ax_clamp, -40.0 * wind + 28.0 * strike + 8.0 * snap)],
                },
                (0.0, 0.10 * wind - 0.26 * strike, 0.04 * strike),
                {},
            )
        if is_crab:
            # Oversized claw smash attack (negative X winds up/back, positive X smashes forward)
            return (
                {
                    "Body": [((1, 0, 0), -16.0 * wind + 28.0 * strike), ((0, 0, 1), 24.0 * wind - 22.0 * strike)],
                    "Head": [((1, 0, 0), 10.0 * wind - 16.0 * strike)],
                    "Arm.L": [((1, 0, 0), -38.0 * wind + 64.0 * strike + 12.0 * snap), ((0, 1, 0), -18.0 * wind + 16.0 * strike)],
                    "Arm.R": [((1, 0, 0), -22.0 * wind + 38.0 * strike), ((0, 1, 0), 14.0 * wind - 10.0 * strike)],
                    "Leg.L": [((0, 1, 0), -16.0 * wind + 20.0 * strike)],
                    "Leg.R": [((0, 1, 0), 16.0 * wind - 20.0 * strike)],
                },
                (-0.04 * wind + 0.04 * strike, 0.10 * wind - 0.26 * strike, 0.05 * wind + 0.04 * strike),
                {},
            )
        if is_cocoon:
            # Tense harden brace -> explosive headbutt lunge!
            return (
                {
                    "Body": [((1, 0, 0), -22.0 * wind + 38.0 * strike + 6.0 * snap)],
                    "Head": [((1, 0, 0), 12.0 * wind - 26.0 * strike)],
                    "Arm.L": [((1, 0, 0), -14.0 * wind + 24.0 * strike)],
                    "Arm.R": [((1, 0, 0), -14.0 * wind + 24.0 * strike)],
                },
                (0.0, 0.12 * wind - 0.28 * strike, 0.03 * wind + 0.08 * strike),
                {},
            )
        if is_plant:
            # Crown / frond whip forward!
            return (
                {
                    "Body": [((1, 0, 0), -20.0 * wind + 34.0 * strike + 6.0 * snap), ((0, 0, 1), -14.0 * wind + 14.0 * strike)],
                    "Head": [((1, 0, 0), -12.0 * wind + 28.0 * strike + 10.0 * snap)],
                    "Arm.L": [((1, 0, 0), -24.0 * wind + 44.0 * strike + 8.0 * snap)],
                    "Arm.R": [((1, 0, 0), -24.0 * wind + 44.0 * strike + 8.0 * snap)],
                    "Tail": [((0, 0, 1), 24.0 * wind - 26.0 * strike)],
                },
                (0.0, 0.10 * wind - 0.26 * strike, 0.03 * wind + 0.08 * strike),
                {},
            )
        if is_orb:
            # Rapid spin-discharge attack!
            spin_u = core.smooth(0.18, 0.78, t)
            return (
                {
                    "Body": [((0, 0, 1), 720.0 * spin_u), ((1, 0, 0), -14.0 * wind + 20.0 * strike)],
                    "Arm.L": [((0, 1, 0), -34.0 * wind + 48.0 * strike + 12.0 * snap)],
                    "Arm.R": [((0, 1, 0), 34.0 * wind - 48.0 * strike - 12.0 * snap)],
                    "Leg.L": [((1, 0, 0), -22.0 * wind + 32.0 * strike)],
                    "Leg.R": [((1, 0, 0), 22.0 * wind - 32.0 * strike)],
                },
                (0.0, 0.10 * wind - 0.28 * strike, 0.04 * wind + 0.09 * strike),
                {},
            )
        if is_swim:
            # Coiled fin-brace -> rapid forward dart-lunge attack!
            return (
                {
                    "Body": [((1, 0, 0), -16.0 * wind + 32.0 * strike + 6.0 * snap), ((0, 0, 1), -14.0 * wind + 12.0 * strike)],
                    "Head": [((1, 0, 0), 12.0 * wind - 22.0 * strike)],
                    "Arm.L": [((0, 1, 0), -24.0 * wind + 36.0 * strike), ((0, 0, 1), 16.0 * wind - 26.0 * strike)],
                    "Arm.R": [((0, 1, 0), 24.0 * wind - 36.0 * strike), ((0, 0, 1), -16.0 * wind + 26.0 * strike)],
                    "Tail": [((0, 0, 1), 34.0 * wind - 38.0 * strike)],
                },
                (0.0, 0.12 * wind - 0.30 * strike, 0.02 * wind + 0.06 * strike),
                {},
            )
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
                {},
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
                {},
            )
        if is_quad:
            return (
                {
                    "Body": [((1, 0, 0), -14.0 * wind + 28.0 * strike)],
                    "Head": [((1, 0, 0), (8.0 if is_quad_shell else 14.0) * wind - (12.0 if is_quad_shell else 20.0) * strike)],
                    "Arm.L": [((1, 0, 0), (14.0 if is_quad_shell else 26.0) * wind - (28.0 if is_quad_shell else 56.0) * strike - 10.0 * snap)],
                    "Arm.R": [((1, 0, 0), (14.0 if is_quad_shell else 26.0) * wind - (28.0 if is_quad_shell else 56.0) * strike - 10.0 * snap)],
                    "Leg.L": [((1, 0, 0), (-12.0 if is_quad_shell else -22.0) * wind + (20.0 if is_quad_shell else 34.0) * strike)],
                    "Leg.R": [((1, 0, 0), (-12.0 if is_quad_shell else -22.0) * wind + (20.0 if is_quad_shell else 34.0) * strike)],
                    "Tail": [((1, 0, 0), -16.0 * wind + 22.0 * strike)],
                },
                (0.0, 0.11 * wind - 0.28 * strike, (-0.025 if is_quad_shell else -0.055) * wind + (0.07 if is_quad_shell else 0.13) * strike),
                {},
            )
        # Biped / humanoid / floating twisting wind-up punch/lunge with forward strike drive
        return (
            {
                "Body": [((1, 0, 0), -16.0 * wind + 28.0 * strike), ((0, 0, 1), 24.0 * wind - 22.0 * strike)],
                "Head": [((1, 0, 0), 10.0 * wind - 16.0 * strike), ((0, 0, 1), -14.0 * wind + 14.0 * strike)],
                "Arm.L": [
                    ((1, 0, 0), 22.0 * wind - 44.0 * strike - 10.0 * snap),
                    ((0, 0, 1), 20.0 * wind - 38.0 * strike),
                    ((0, 1, 0), -14.0 * wind + 10.0 * strike),
                ],
                "Arm.R": [
                    ((1, 0, 0), 14.0 * wind - 22.0 * strike),
                    ((0, 0, 1), -12.0 * wind + 16.0 * strike),
                    ((0, 1, 0), 12.0 * wind - 8.0 * strike),
                ],
                "Leg.L": [((1, 0, 0), -14.0 * wind + 22.0 * strike)],
                "Leg.R": [((1, 0, 0), 14.0 * wind - 18.0 * strike)],
                "Tail": [((0, 0, 1), -20.0 * wind + 22.0 * strike)],
            },
            (0.0, 0.10 * wind - 0.27 * strike, 0.025 * wind + 0.090 * strike),
            {},
        )

    def _hit_base(t: float):
        # Crisp impact snap (0..0.16) -> asymmetric stagger wobble (0.16..0.72) -> grounded recovery (0.72..1.0)
        if t < 0.16:
            recoil = core.smooth(0.0, 0.16, t)
            wobble = 0.0
        else:
            fade = 1.0 - core.smooth(0.16, 1.0, t)
            recoil = fade
            wobble = math.sin((t - 0.16) / 0.84 * math.pi * 3.0) * fade

        if is_dodo:
            return (
                {
                    "Body": [((1, 0, 0), -24.0 * recoil), ((0, 1, 0), 8.0 * wobble)],
                    "Head": [((1, 0, 0), -20.0 * recoil), ((0, 0, 1), -12.0 * wobble)],
                    "Arm.L": [((1, 0, 0), -22.0 * recoil), ((0, 1, 0), -12.0 * wobble)],
                    "Arm.R": [((1, 0, 0), -22.0 * recoil), ((0, 1, 0), 12.0 * wobble)],
                    "Tail": [((1, 0, 0), 14.0 * recoil), ((0, 0, 1), -12.0 * wobble)],
                },
                (0.024 * wobble, 0.14 * recoil, 0.015 * recoil),
                {},
            )
        if is_diglett:
            return (
                {
                    "Body": [((1, 0, 0), -22.0 * recoil), ((0, 1, 0), 8.0 * wobble)],
                    "Head": [((1, 0, 0), -14.0 * recoil), ((0, 0, 1), -10.0 * wobble)],
                    "Arm.L": [((1, 0, 0), -20.0 * recoil), ((0, 1, 0), -10.0 * wobble)],
                    "Arm.R": [((1, 0, 0), -20.0 * recoil), ((0, 1, 0), 10.0 * wobble)],
                },
                (0.018 * wobble, 0.09 * recoil, -0.020 * recoil),
                {
                    "Body": {"loc": (0.0, 0.0, -0.055 * recoil)},
                    "Arm.L": {"loc": (0.0, 0.0, -0.045 * recoil)},
                    "Arm.R": {"loc": (0.0, 0.0, -0.045 * recoil)},
                },
            )
        if is_bivalve:
            ax_clamp = (1, 0, 0) if "spiked_bivalve" not in feats else (0, 0, 1)
            return (
                {
                    "Body": [((1, 0, 0), -26.0 * recoil), ((0, 1, 0), 10.0 * wobble)],
                    "Head": [((1, 0, 0), -18.0 * recoil), ((0, 0, 1), -12.0 * wobble)],
                    "Arm.L": [(ax_clamp, 26.0 * recoil - 10.0 * wobble)],
                    "Arm.R": [(ax_clamp, -26.0 * recoil + 10.0 * wobble)],
                },
                (0.032 * wobble, 0.16 * recoil, 0.020 * recoil),
                {},
            )
        if is_starfish or is_orb:
            return (
                {
                    "Body": [((1, 0, 0), -30.0 * recoil), ((0, 1, 0), 18.0 * wobble), ((0, 0, 1), 16.0 * wobble)],
                    "Arm.L": [((0, 1, 0), -32.0 * recoil)],
                    "Arm.R": [((0, 1, 0), 32.0 * recoil)],
                    "Leg.L": [((1, 0, 0), 20.0 * recoil)],
                    "Leg.R": [((1, 0, 0), -20.0 * recoil)],
                },
                (0.042 * wobble, 0.19 * recoil, 0.036 * recoil),
                {},
            )
        return (
            {
                "Body": [((1, 0, 0), -28.0 * recoil), ((0, 0, 1), 18.0 * wobble), ((0, 1, 0), 8.0 * wobble)],
                "Head": [((1, 0, 0), -20.0 * recoil), ((0, 1, 0), 14.0 * wobble), ((0, 0, 1), -10.0 * wobble)],
                "Arm.L": [((0, 1, 0), -40.0 * recoil), ((1, 0, 0), 24.0 * wobble)],
                "Arm.R": [((0, 1, 0), 40.0 * recoil), ((1, 0, 0), -24.0 * wobble)],
                "Tail": [((0, 0, 1), -24.0 * wobble), ((1, 0, 0), 14.0 * recoil)],
            },
            (0.036 * wobble, 0.18 * recoil, 0.030 * recoil),
            {},
        )

    def idle(t: float):
        rots, root_off, base_extras = _idle_base(t)
        if not has_fx:
            return (rots, root_off, base_extras) if base_extras else (rots, root_off)
        fx_rots, fx_extras = _fx_motion(fx_kind, "idle", t)
        return _merge_fx_rots(rots, fx_rots), root_off, _merge_extras(base_extras, fx_extras)

    def walk(t: float):
        rots, root_off, base_extras = _walk_base(t)
        if not has_fx:
            return (rots, root_off, base_extras) if base_extras else (rots, root_off)
        fx_rots, fx_extras = _fx_motion(fx_kind, "walk", t)
        return _merge_fx_rots(rots, fx_rots), root_off, _merge_extras(base_extras, fx_extras)

    def attack(t: float):
        rots, root_off, base_extras = _attack_base(t)
        if not has_fx:
            return (rots, root_off, base_extras) if base_extras else (rots, root_off)
        if t < 0.24:
            wind, strike, snap = core.smooth(0.0, 0.24, t), 0.0, 0.0
        elif t < 0.44:
            u = core.smooth(0.24, 0.44, t)
            wind, strike, snap = 1.0 - u, u, math.sin(u * math.pi)
        elif t < 0.58:
            wind, strike, snap = 0.0, 1.0 - 0.12 * core.smooth(0.44, 0.58, t), 0.0
        else:
            wind, strike, snap = 0.0, 0.88 * (1.0 - core.smooth(0.58, 1.0, t)), 0.0
        fx_rots, fx_extras = _fx_motion(fx_kind, "attack", t, wind=wind, strike=strike, snap=snap)
        return _merge_fx_rots(rots, fx_rots), root_off, _merge_extras(base_extras, fx_extras)

    def hit(t: float):
        rots, root_off, base_extras = _hit_base(t)
        if not has_fx:
            return (rots, root_off, base_extras) if base_extras else (rots, root_off)
        if t < 0.16:
            recoil, wobble = core.smooth(0.0, 0.16, t), 0.0
        else:
            fade = 1.0 - core.smooth(0.16, 1.0, t)
            recoil = fade
            wobble = math.sin((t - 0.16) / 0.84 * math.pi * 3.0) * fade
        fx_rots, fx_extras = _fx_motion(fx_kind, "hit", t, recoil=recoil, wobble=wobble)
        return _merge_fx_rots(rots, fx_rots), root_off, _merge_extras(base_extras, fx_extras)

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
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    tmp_glb = os.path.join(tempfile.gettempdir(), f"agy_{cid}_{os.getpid()}.glb")
    try:
        core.export_model(arm, core.OBJECTS, None, tmp_glb)
        for attempt in range(12):
            try:
                os.replace(tmp_glb, glb_path)
                break
            except (OSError, PermissionError):
                if attempt == 11:
                    shutil.copyfile(tmp_glb, glb_path)
                    break
                time.sleep(0.35 * (attempt + 1))
    finally:
        if os.path.exists(tmp_glb):
            try:
                os.remove(tmp_glb)
            except OSError:
                pass

    if spec.get("preview"):
        preview_path = os.path.join(core.PREVIEW_DIR, f"{cid}.png")
        if btype == "radish" and face_mode == "flush":
            preview_face_target = _radish_bulb_geom(body_r)[0]
        elif bprof in ("biped_puff", "biped_ape_sphere", "biped_boulder") and face_mode == "flush":
            preview_face_target = _puff_flush_geom(body_r, feats, cid=cid)[2]
        elif bprof == "quad_shell" and face_mode == "flush":
            preview_face_target = _kabuto_flush_face_geom(body_r)[0]
        elif btype == "jellyfish" and face_mode == "flush":
            preview_face_target = _jellyfish_bell_geom(body_r, head_c, feats)[2]
        elif bprof == "haunter_ghost" and face_mode == "flush":
            preview_face_target = _haunter_geom(body_r)[2]
        elif btype == "pitcher" and "pitcher_lid" in feats and face_mode == "flush":
            preview_face_target = _pitcher_flush_geom(body_r, feats)[3]
        elif btype == "blob" and face_mode == "flush":
            preview_face_target = _blob_flush_geom(body_r)[2]
        elif "spring_limbs" in feats and face_mode == "flush":
            preview_face_target = _spring_torso_flush_geom(body_r, head_c, head_s)[1]
        elif "stag_pincers" in feats and face_mode == "flush":
            preview_face_target = _stag_torso_flush_geom(body_r, head_c, head_s)[1]
        elif btype == "cocoon" and face_mode == "flush":
            preview_face_target = _cocoon_flush_geom(body_r, feats)[0]
        elif btype == "diglett" and face_mode == "flush":
            preview_face_target = (0.0, 0.015, 0.248) if "multi_heads" in feats else _diglett_flush_geom(body_r)[0]
        elif "bat_maw" in feats and face_mode == "flush":
            preview_face_target = (0.0, 0.0, 0.585)
        elif is_dodo:
            preview_face_target = (0.0, head_c[1], head_c[2] - (0.03 if "multi_neck_heads" in feats else 0.06))
        elif btype == "magnet" and "triple_magnet" in feats:
            preview_face_target = (0.0, -0.10, 0.52)
        elif btype == "exeggcute":
            preview_face_target = (0.0, -0.02, 0.24)
        elif "baby_pouch" in feats:
            preview_face_target = (0.0, -0.18, 0.64)
        elif "twin_mine" in feats:
            preview_face_target = (-body_r * 0.72, -0.12, head_c[2] - 0.06)
        else:
            preview_face_target = head_c
        os.makedirs(os.path.dirname(preview_path), exist_ok=True)
        tmp_preview = os.path.join(tempfile.gettempdir(), f"agy_prev_{cid}_{os.getpid()}.png")
        try:
            core.render_preview_sheet(
                tmp_preview,
                target_z=float(spec.get("target_z", 0.50)),
                ortho_scale=float(spec.get("ortho_scale", 1.45)),
                face_target=preview_face_target,
                face_ortho=float(spec.get("face_ortho", 0.52)),
            )
            for attempt in range(12):
                try:
                    os.replace(tmp_preview, preview_path)
                    break
                except (OSError, PermissionError):
                    if attempt == 11:
                        shutil.copyfile(tmp_preview, preview_path)
                        break
                    time.sleep(0.35 * (attempt + 1))
        finally:
            if os.path.exists(tmp_preview):
                try:
                    os.remove(tmp_preview)
                except OSError:
                    pass
