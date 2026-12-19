"""Dedicated high-detail low-poly Gen 1 Copollamon builders for #081-#151 (Batches 4-6).

Each builder uses `blender.core`, `blender.joe_face`, and the standard 8/10-bone armature +
4-clip NLA export (`Idle`, `Walk`, `Attack`, `Hit`) so every late-dex species has authentic
Gen-1 silhouette fidelity, crisp faceted low-poly detail, seamless part joins, zero chest strips,
and lively bone actuation.
"""

from __future__ import annotations

from contextlib import contextmanager
import math
import os
import sys
import time

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core, joe_face  # noqa: E402
from blender.gen1_archetypes import build_gen1_creature as _fallback_build_gen1  # noqa: E402

TAGS = ["root", "body", "head", "tail", "arm_l", "arm_r", "leg_l", "leg_r", "fx_a", "fx_b"]

_FX_CTX: dict[str, tuple[str, tuple[float, float, float], tuple[float, float, float]]] = {}


def make_w_dict(tag_to_bone: dict[str, str]):
    return {t: (lambda _co, b=b: {b: 1.0}) for t, b in tag_to_bone.items()}


@contextmanager
def mat_slot(body: core.Part, kind: str | None):
    prev = body.mat_kind
    if kind is not None:
        body.mat_kind = kind
    try:
        yield
    finally:
        body.mat_kind = prev


def pal_get(pal: dict[str, str], *keys: str, default: str = "main") -> str:
    for k in keys:
        if k in pal:
            return k
    return default if default in pal else next(iter(pal))


def _register_fx(kind: str, parent_bone: str, head: tuple[float, float, float], tail: tuple[float, float, float]) -> None:
    _FX_CTX[kind] = (parent_bone, head, tail)


# --------------------------------------------------------------------------------------
# Scene setup, Joe face/cowl/flush placement, 8/10-bone NLA animation, and GLB export
# --------------------------------------------------------------------------------------
def setup_late_creature(
    spec: dict,
    pal_extra: dict[str, str] | None = None,
    face_mode: str = "cowl",
    head_c: tuple[float, float, float] = (0.0, -0.05, 0.72),
    head_s: tuple[float, float, float] = (0.84, 0.82, 0.82),
    cowl_main: str | None = "main",
    cowl_accent: str | None = "dark",
    cowl_extra: float = 0.022,
    lower_jaw: bool = True,
    flush_c: tuple[float, float, float] | None = None,
    flush_r: tuple[float, float, float] | None = None,
    flush_scale: tuple[float, float] = (0.78, 0.78),
    flush_tag: str = "head",
    flush_rim: str | None = None,
    flush_rim_width: float = 0.018,
    flush_protrude: float = 0.010,
    sculpt_c: tuple[float, float, float] | None = None,
    sculpt_r: tuple[float, float, float] | None = None,
    sculpt_main: str = "main",
    sculpt_rim: str | None = None,
    sculpt_scale: tuple[float, float] = (0.78, 0.74),
    sculpt_tag: str = "head",
    sculpt_segs: int = 12,
    sculpt_rings: int = 8,
    sculpt_rim_width: float = 0.014,
    sculpt_protrude: float = 0.009,
    sculpt_mat: str = "matte",
    extra_cowl_heads: list[tuple[str, tuple[float, float, float], tuple[float, float, float], float]] | None = None,
    extra_flush_heads: list[tuple[str, tuple[float, float, float], tuple[float, float, float], tuple[float, float], str | None, float]] | None = None,
    extra_sculpted_heads: list[tuple[str, tuple[float, float, float], tuple[float, float, float], str, str | None, tuple[float, float]]] | None = None,
):
    """Reset scene, build PBR materials, build Joe face(s) (`sculpted`, `flush`, or `cowl`), and return `(col, mat_pal, body, pal)`."""
    cid = spec["id"]
    title = spec.get("title", cid.capitalize())
    seed = int(spec.get("seed", sum(ord(c) for c in cid) * 17))

    pal = {"skin": joe_face.JOE_SKIN_HEX, **spec.get("palette", {})}
    if pal_extra:
        for k, v in pal_extra.items():
            pal.setdefault(k, v)
    pal.setdefault("_white", "#f8fafc")
    pal.setdefault("_ink", "#14161e")

    _FX_CTX.clear()
    col = core.reset_scene_state(pal, TAGS)
    mat_pal = core.make_pbr_materials(f"Mat_{title}")
    face_img = joe_face.build_face_texture(size=512)
    mat_face = core.make_face_material(face_img, f"Mat_{title}_Face")

    body = core.Part(f"{title}_Body")

    if face_mode == "sculpted":
        sc = sculpt_c or head_c
        sr = sculpt_r or (0.155, 0.145, 0.135)
        hp, uv_fn = joe_face.build_sculpted_head_with_face(
            body,
            f"{title}_Head",
            sc,
            sr,
            sculpt_main,
            pal_rim=sculpt_rim,
            face_scale=sculpt_scale,
            tag=sculpt_tag,
            segs=sculpt_segs,
            rings=sculpt_rings,
            rim_width=sculpt_rim_width,
            protrude=sculpt_protrude,
            mat_kind=sculpt_mat,
        )
        core.finalize(hp, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
        if extra_sculpted_heads:
            for idx, (e_tag, e_c, e_r, e_main, e_rim, e_fs) in enumerate(extra_sculpted_heads, start=1):
                shp, suv = joe_face.build_sculpted_head_with_face(
                    body,
                    f"{title}_Head_{idx}",
                    e_c,
                    e_r,
                    e_main,
                    pal_rim=e_rim,
                    face_scale=e_fs,
                    tag=e_tag,
                    segs=sculpt_segs,
                    rings=sculpt_rings,
                    rim_width=sculpt_rim_width * 0.85,
                    protrude=sculpt_protrude,
                    mat_kind=sculpt_mat,
                )
                core.finalize(shp, mat_face, col, seed=seed + 10 + idx, uv_fn=suv, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
    elif face_mode == "flush":
        fc = flush_c or head_c
        fr = flush_r or (0.17, 0.16, 0.18)
        hp, uv_fn = joe_face.build_flush_face_plate(
            f"{title}_Head",
            fc,
            fr,
            face_scale=flush_scale,
            bone_tag=flush_tag,
            rim_part=body if flush_rim else None,
            rim_pal=flush_rim,
            rim_width=flush_rim_width,
            protrude=flush_protrude,
        )
        core.finalize(hp, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
        if extra_flush_heads:
            for idx, (tag, e_c, e_r, e_fs, e_rim, e_prot) in enumerate(extra_flush_heads, start=1):
                shp, suv = joe_face.build_flush_face_plate(
                    f"{title}_Head_{idx}",
                    e_c,
                    e_r,
                    face_scale=e_fs,
                    bone_tag=tag,
                    rim_part=body if e_rim else None,
                    rim_pal=e_rim,
                    rim_width=flush_rim_width * 0.85,
                    protrude=e_prot,
                )
                core.finalize(shp, mat_face, col, seed=seed + 10 + idx, uv_fn=suv, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
    elif face_mode != "none":
        hp, uv_fn = joe_face.build_joe_head_part(f"{title}_Head", head_c, head_s, bone_tag="head")
        core.finalize(hp, mat_face, col, seed=seed, uv_fn=uv_fn, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
        if cowl_main is not None:
            joe_face.build_smooth_head_cowl(
                body,
                head_c,
                head_s,
                cowl_main,
                cowl_accent or cowl_main,
                cowl_extra=cowl_extra,
                tag="head",
                lower_jaw=lower_jaw,
            )
        if extra_cowl_heads:
            for idx, (tag, e_c, e_s, e_pitch) in enumerate(extra_cowl_heads, start=1):
                shp, suv = joe_face.build_joe_head_part(f"{title}_Head_{idx}", e_c, e_s, pitch_deg=e_pitch, bone_tag=tag)
                core.finalize(shp, mat_face, col, seed=seed + 10 + idx, uv_fn=suv, jitter=0.015, shade_min=0.84, base_override="#ffffff", smooth_angle=44.0)
                if cowl_main is not None:
                    joe_face.build_smooth_head_cowl(
                        body,
                        e_c,
                        e_s,
                        cowl_main,
                        cowl_accent or cowl_main,
                        cowl_extra=cowl_extra,
                        tag=tag,
                        lower_jaw=lower_jaw,
                    )

    return col, mat_pal, body, pal


def _fx_motion(fx_kind: str, mode: str, t: float, wind: float = 0.0, strike: float = 0.0, snap: float = 0.0, recoil: float = 0.0, wobble: float = 0.0):
    tau = 2.0 * math.pi * t
    s1, c1 = math.sin(tau), math.cos(tau)
    s2, c2 = math.sin(2.0 * tau), math.cos(2.0 * tau)
    s3 = math.sin(3.0 * tau)
    if fx_kind in ("flame", "tail_flame"):
        if mode == "idle":
            sya = 1.02 + 0.14 * s2 + 0.06 * s3
            rxa = 1.0 - 0.06 * s2
            syb = 1.02 + 0.14 * math.sin(2.0 * tau + 2.1)
            rxb = 1.0 - 0.06 * math.sin(2.0 * tau + 2.1)
            return (
                {"FxA": [((0, 1, 0), 11.0 * s2), ((1, 0, 0), 7.0 * c1)], "FxB": [((0, 1, 0), -12.0 * math.sin(2.0 * tau + 1.6)), ((1, 0, 0), -8.0 * math.cos(tau + 1.0))]},
                {"FxA": {"scale": (rxa, sya, rxa)}, "FxB": {"scale": (rxb, syb, rxb), "loc": (0.0, 0.0, 0.014 * (0.5 - 0.5 * c2))}},
            )
        if mode == "walk":
            sya = 1.04 + 0.15 * s2
            rxa = 1.0 - 0.07 * s2
            return (
                {"FxA": [((1, 0, 0), -10.0 + 7.0 * s2), ((0, 1, 0), 14.0 * s2)], "FxB": [((1, 0, 0), -10.0 - 7.0 * c2), ((0, 1, 0), -14.0 * math.sin(2.0 * tau + 1.5))]},
                {"FxA": {"scale": (rxa, sya, rxa)}, "FxB": {"scale": (rxa, sya, rxa), "loc": (0.0, 0.0, 0.016 * (0.5 - 0.5 * c2))}},
            )
        if mode == "attack":
            sya = 1.0 - 0.10 * wind + 0.40 * strike + 0.14 * snap
            rx = 1.0 - 0.05 * wind + 0.20 * strike
            return (
                {"FxA": [((0, 1, 0), 15.0 * snap), ((1, 0, 0), -10.0 * wind + 14.0 * strike)], "FxB": [((0, 1, 0), -16.0 * snap), ((1, 0, 0), -12.0 * wind + 18.0 * strike)]},
                {"FxA": {"scale": (rx, sya, rx)}, "FxB": {"scale": (rx, sya, rx), "loc": (0.0, 0.0, 0.022 * strike)}},
            )
        sc = max(0.72, 1.0 - 0.26 * recoil)
        return ({"FxA": [((0, 1, 0), 16.0 * wobble)], "FxB": [((0, 1, 0), -16.0 * wobble)]}, {"FxA": {"scale": (sc, sc, sc)}, "FxB": {"scale": (sc, sc, sc)}})

    if fx_kind == "gas":
        if mode == "idle":
            sa, sb = 1.0 + 0.12 * s1, 1.0 - 0.12 * s1
            return (
                {"FxA": [((0, 1, 0), 10.0 * s1), ((0, 0, 1), 8.0 * c1)], "FxB": [((0, 1, 0), -10.0 * s1), ((0, 0, 1), -8.0 * c1)]},
                {"FxA": {"scale": (sa, 1.0 + 0.08 * c2, sa), "loc": (0.0, 0.0, 0.015 * s1)}, "FxB": {"scale": (sb, 1.0 - 0.08 * c2, sb), "loc": (0.0, 0.0, -0.015 * s1)}},
            )
        if mode == "walk":
            sa, sb = 1.0 + 0.14 * s2, 1.0 - 0.14 * s2
            return (
                {"FxA": [((0, 1, 0), 12.0 * s1), ((0, 0, 1), 10.0 * s2)], "FxB": [((0, 1, 0), -12.0 * s1), ((0, 0, 1), -10.0 * s2)]},
                {"FxA": {"scale": (sa, sa, sa), "loc": (0.0, 0.0, 0.018 * s2)}, "FxB": {"scale": (sb, sb, sb), "loc": (0.0, 0.0, -0.018 * s2)}},
            )
        if mode == "attack":
            sc = 1.0 - 0.08 * wind + 0.28 * strike + 0.08 * snap
            return (
                {"FxA": [((0, 1, 0), -14.0 * wind + 22.0 * strike), ((0, 0, 1), 16.0 * strike)], "FxB": [((0, 1, 0), 14.0 * wind - 22.0 * strike), ((0, 0, 1), -16.0 * strike)]},
                {"FxA": {"scale": (sc, sc, sc), "loc": (0.0, 0.0, 0.020 * strike)}, "FxB": {"scale": (sc, sc, sc), "loc": (0.0, 0.0, -0.014 * strike)}},
            )
        sc = 1.0 + 0.18 * recoil
        return (
            {"FxA": [((0, 1, 0), 22.0 * wobble), ((0, 0, 1), -14.0 * recoil)], "FxB": [((0, 1, 0), -22.0 * wobble), ((0, 0, 1), 14.0 * recoil)]},
            {"FxA": {"scale": (sc, sc, sc)}, "FxB": {"scale": (sc, sc, sc)}},
        )

    # electric / orb / gem / pendulum
    if mode == "idle":
        s_p = 1.0 + 0.10 * s2
        return (
            {"FxA": [((0, 1, 0), 14.0 * s1), ((1, 0, 0), 6.0 * c2)], "FxB": [((0, 1, 0), -14.0 * s1), ((1, 0, 0), -6.0 * c2)]},
            {"FxA": {"scale": (s_p, s_p, s_p)}, "FxB": {"scale": (s_p, s_p, s_p)}},
        )
    if mode == "walk":
        s_p = 1.0 + 0.12 * s2
        return (
            {"FxA": [((0, 1, 0), 18.0 * s1)], "FxB": [((0, 1, 0), -18.0 * s1)]},
            {"FxA": {"scale": (s_p, s_p, s_p)}, "FxB": {"scale": (s_p, s_p, s_p)}},
        )
    if mode == "attack":
        s_p = 1.0 + 0.28 * strike + 0.12 * snap
        return (
            {"FxA": [((0, 1, 0), 32.0 * strike), ((1, 0, 0), 18.0 * snap)], "FxB": [((0, 1, 0), -32.0 * strike), ((1, 0, 0), -18.0 * snap)]},
            {"FxA": {"scale": (s_p, s_p, s_p)}, "FxB": {"scale": (s_p, s_p, s_p)}},
        )
    sc = max(0.82, 1.0 - 0.16 * recoil)
    return ({"FxA": [((0, 1, 0), 20.0 * wobble)], "FxB": [((0, 1, 0), -20.0 * wobble)]}, {"FxA": {"scale": (sc, sc, sc)}, "FxB": {"scale": (sc, sc, sc)}})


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


def _curve_arc_weight_fn(pts: list[Vector], seam_idx: int, half_w: float, b_lo: str = "Tail", b_hi: str = "Body"):
    """Return a vertex weight fn blending smoothly along polyline arc-length around pts[seam_idx]."""
    cum = [0.0]
    for i in range(1, len(pts)):
        cum.append(cum[-1] + (pts[i] - pts[i - 1]).length)
    s_seam = cum[max(0, min(len(cum) - 1, seam_idx))]

    def _w(co: Vector) -> dict[str, float]:
        best_s = cum[0]
        best_d2 = float("inf")
        for i in range(len(pts) - 1):
            a = pts[i]
            ab = pts[i + 1] - a
            ab2 = ab.length_squared
            t = 0.0 if ab2 < 1e-12 else max(0.0, min(1.0, (co - a).dot(ab) / ab2))
            proj = a + ab * t
            d2 = (co - proj).length_squared
            if d2 < best_d2:
                best_d2 = d2
                best_s = cum[i] + t * (cum[i + 1] - cum[i])
        f = core.smooth(s_seam - half_w, s_seam + half_w, best_s)
        return {b_lo: 1.0 - f, b_hi: f}

    return _w


def _radial_seam_weight_fns(p_seam: Vector, half_w: float, b_a: str = "Body", b_b: str = "Tail"):
    """Return (w_a, w_b) blending symmetrically across a spherical zone around p_seam (C0-continuous, spiral-safe)."""
    def _w_a(co: Vector) -> dict[str, float]:
        f = 0.5 * (1.0 - core.smooth(0.0, half_w, (co - p_seam).length))
        return {b_a: 1.0 - f, b_b: f}

    def _w_b(co: Vector) -> dict[str, float]:
        f = 0.5 * (1.0 - core.smooth(0.0, half_w, (co - p_seam).length))
        return {b_b: 1.0 - f, b_a: f}

    return _w_a, _w_b


def finish_late_creature(
    spec: dict,
    col,
    mat_pal,
    body: core.Part,
    bones: list[tuple[str, str | None, tuple, tuple]],
    anim_kind: str = "biped",
    face_target: tuple[float, float, float] | None = None,
    hover_z: float = 0.0,
    weight_overrides: dict | None = None,
):
    """Finalize body mesh, build 8/10-bone rig, bake 4 NLA clips, export GLB, and render preview."""
    cid = spec["id"]
    title = spec.get("title", cid.capitalize())
    seed = int(spec.get("seed", sum(ord(c) for c in cid) * 17))
    core.finalize(body, mat_pal, col, seed=seed + 1, jitter=0.022, shade_min=0.76, smooth_angle=44.0)

    has_fx = bool(_FX_CTX)
    fx_kind = ""
    full_bones = list(bones)
    if has_fx:
        fx_kind = next(iter(_FX_CTX))
        fx_parent, fx_head, fx_tail = _FX_CTX[fx_kind]
        full_bones.append(("FxA", fx_parent, fx_head, fx_tail))
        full_bones.append(("FxB", fx_parent, fx_head, fx_tail))

    arm = core.build_armature_from_spec(title, full_bones, col)
    tag_map = {"root": "Root", "body": "Body", "head": "Head", "tail": "Tail", "arm_l": "Arm.L", "arm_r": "Arm.R", "leg_l": "Leg.L", "leg_r": "Leg.R"}
    if has_fx:
        tag_map["fx_a"] = "FxA"
        tag_map["fx_b"] = "FxB"
    w_map = make_w_dict(tag_map)
    if weight_overrides:
        w_map.update(weight_overrides)
    core.skin_by_tags(arm, w_map)

    def _idle_base(t: float):
        s = math.sin(2.0 * math.pi * t)
        c = math.cos(2.0 * math.pi * t)
        s2 = math.sin(4.0 * math.pi * t)
        c2 = math.cos(4.0 * math.pi * t)
        sl = math.sin(2.0 * math.pi * t - 0.65)
        cl = math.cos(2.0 * math.pi * t - 0.65)
        sl2 = math.sin(2.0 * math.pi * t - 1.35)
        if anim_kind == "winged":
            return (
                {
                    "Body": [((1, 0, 0), 5.0 * s + 1.5 * s2), ((0, 1, 0), 3.0 * c)],
                    "Head": [((1, 0, 0), -4.5 * sl), ((0, 0, 1), 5.0 * s)],
                    "Arm.L": [((0, 1, 0), 36.0 * s + 7.0 * s2), ((0, 0, 1), 10.0 * cl), ((1, 0, 0), -6.0 * s)],
                    "Arm.R": [((0, 1, 0), -36.0 * s - 7.0 * s2), ((0, 0, 1), -10.0 * cl), ((1, 0, 0), -6.0 * s)],
                    "Tail": [((1, 0, 0), 14.0 * cl), ((0, 0, 1), 9.0 * sl)],
                },
                (0.0, 0.0, 0.048 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "serpent":
            w1, w2, w3, wt = s, sl, math.sin(2.0 * math.pi * t - 1.4), math.sin(2.0 * math.pi * t + 1.1)
            return (
                {
                    "Root": [((0, 0, 1), 9.0 * w1), ((0, 1, 0), 4.5 * w1)],
                    "Body": [((0, 0, 1), 14.0 * w2), ((1, 0, 0), 6.0 * c)],
                    "Head": [((0, 0, 1), -12.0 * w3), ((1, 0, 0), 6.5 * w2), ((0, 1, 0), -4.0 * w1)],
                    "Tail": [((0, 0, 1), 22.0 * wt), ((0, 1, 0), -8.0 * wt), ((1, 0, 0), 6.0 * s2)],
                },
                (0.024 * w1, 0.0, 0.018 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "dodo":
            return (
                {
                    "Body": [((1, 0, 0), 4.5 * s), ((0, 1, 0), 3.0 * c)],
                    "Head": [((1, 0, 0), 11.5 * sl), ((0, 0, 1), 6.5 * s), ((0, 1, 0), 4.0 * c)],
                    "Arm.L": [((1, 0, 0), 12.5 * cl), ((0, 1, 0), -5.5 * s), ((0, 0, 1), 8.0 * sl)],
                    "Arm.R": [((1, 0, 0), -12.0 * sl2), ((0, 1, 0), 5.5 * c), ((0, 0, 1), -8.0 * cl)],
                    "Tail": [((1, 0, 0), 12.0 * cl), ((0, 0, 1), 8.0 * sl)],
                },
                (0.0, 0.0, 0.018 * (0.5 - 0.5 * c2)),
                {},
            )
        if anim_kind == "crab":
            return (
                {
                    "Body": [((0, 1, 0), 5.5 * s), ((1, 0, 0), 4.5 * c2)],
                    "Head": [((0, 0, 1), 6.0 * s), ((1, 0, 0), 4.5 * c)],
                    "Arm.L": [((1, 0, 0), 16.0 * sl), ((0, 0, 1), 9.0 * c)],
                    "Arm.R": [((1, 0, 0), -14.0 * sl), ((0, 0, 1), -8.0 * c)],
                },
                (0.028 * s, 0.0, 0.016 * (0.5 - 0.5 * c2)),
                {},
            )
        if anim_kind == "starfish":
            return (
                {
                    "Body": [((0, 1, 0), 6.5 * s), ((1, 0, 0), 5.0 * c), ((0, 0, 1), 6.0 * s2)],
                    "Arm.L": [((0, 1, 0), 8.0 * sl)],
                    "Arm.R": [((0, 1, 0), -8.0 * sl)],
                    "Leg.L": [((0, 1, 0), -6.0 * cl)],
                    "Leg.R": [((0, 1, 0), 6.0 * cl)],
                },
                (0.024 * s, 0.0, 0.048 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "bivalve":
            return (
                {
                    "Body": [((1, 0, 0), 5.0 * s), ((0, 1, 0), 4.0 * c)],
                    "Head": [((1, 0, 0), 5.5 * sl), ((0, 0, 1), 5.0 * s)],
                    "Arm.L": [((0, 0, 1), 10.0 * (0.5 - 0.5 * c))],
                    "Arm.R": [((0, 0, 1), -10.0 * (0.5 - 0.5 * c))],
                },
                (0.0, 0.0, 0.030 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "swim":
            return (
                {
                    "Body": [((0, 0, 1), 8.5 * s), ((0, 1, 0), 5.0 * c), ((1, 0, 0), 4.5 * s2)],
                    "Head": [((0, 0, 1), -6.5 * sl), ((1, 0, 0), 5.0 * c)],
                    "Arm.L": [((0, 1, 0), 22.0 * sl), ((0, 0, 1), 5.0 * c)],
                    "Arm.R": [((0, 1, 0), -22.0 * sl), ((0, 0, 1), -5.0 * c)],
                    "Leg.L": [((1, 0, 0), 14.0 * sl)],
                    "Leg.R": [((1, 0, 0), -14.0 * sl)],
                    "Tail": [((0, 0, 1), 26.0 * sl), ((1, 0, 0), 9.0 * cl)],
                },
                (0.026 * s, 0.0, 0.036 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "quad":
            return (
                {
                    "Body": [((1, 0, 0), 4.0 * s), ((0, 1, 0), 2.5 * c)],
                    "Head": [((1, 0, 0), 5.5 * cl), ((0, 1, 0), 5.5 * s), ((0, 0, 1), 5.0 * sl)],
                    "Arm.L": [((1, 0, 0), 3.5 * s)],
                    "Arm.R": [((1, 0, 0), -3.5 * s)],
                    "Tail": [((0, 0, 1), 22.0 * s2), ((1, 0, 0), 8.5 * sl)],
                },
                (0.0, 0.0, 0.016 * (0.5 - 0.5 * c2)),
                {},
            )
        if anim_kind in ("orb", "float", "hover"):
            return (
                {
                    "Body": [((1, 0, 0), 7.5 * s), ((0, 1, 0), 6.0 * c), ((0, 0, 1), 5.5 * s2)],
                    "Head": [((1, 0, 0), -5.5 * sl), ((0, 0, 1), 7.5 * s), ((0, 1, 0), -4.0 * c)],
                    "Arm.L": [((0, 1, 0), 20.0 * sl), ((1, 0, 0), 14.0 * c)],
                    "Arm.R": [((0, 1, 0), -20.0 * sl), ((1, 0, 0), -14.0 * c)],
                    "Leg.L": [((1, 0, 0), 12.0 * s)],
                    "Leg.R": [((1, 0, 0), -12.0 * s)],
                    "Tail": [((0, 0, 1), 22.0 * sl), ((1, 0, 0), 12.0 * cl)],
                },
                (0.034 * s, 0.016 * s2, 0.056 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "plant":
            return (
                {
                    "Body": [((0, 1, 0), 7.5 * s), ((1, 0, 0), 5.5 * c2)],
                    "Head": [((0, 1, 0), -6.0 * sl), ((1, 0, 0), 6.0 * s), ((0, 0, 1), 6.5 * sl)],
                    "Arm.L": [((0, 1, 0), 11.0 * sl), ((1, 0, 0), 8.0 * c2)],
                    "Arm.R": [((0, 1, 0), -11.0 * sl), ((1, 0, 0), -8.0 * c2)],
                    "Tail": [((0, 0, 1), 16.0 * sl), ((1, 0, 0), 8.0 * s2)],
                },
                (0.014 * s, 0.0, 0.022 * (0.5 - 0.5 * c2)),
                {},
            )
        # biped / humanoid
        return (
            {
                "Body": [((1, 0, 0), 4.5 * s), ((0, 0, 1), 5.0 * c), ((0, 1, 0), 2.5 * s)],
                "Head": [((1, 0, 0), 4.5 * sl), ((0, 0, 1), -4.5 * c), ((0, 1, 0), 3.0 * s)],
                "Arm.L": [((1, 0, 0), 10.0 * sl), ((0, 0, 1), 8.0 * s), ((0, 1, 0), 4.5 * c)],
                "Arm.R": [((1, 0, 0), -10.0 * sl), ((0, 0, 1), -8.0 * s), ((0, 1, 0), -4.5 * c)],
                "Tail": [((0, 0, 1), 16.0 * sl), ((1, 0, 0), 5.5 * c2)],
            },
            (0.012 * s, 0.0, 0.018 * (0.5 - 0.5 * c2)),
            {},
        )

    def _walk_base(t: float):
        s = math.sin(2.0 * math.pi * t)
        c = math.cos(2.0 * math.pi * t)
        s2 = math.sin(4.0 * math.pi * t)
        c2 = math.cos(4.0 * math.pi * t)
        sl = math.sin(2.0 * math.pi * t - 0.55)
        sl2 = math.sin(2.0 * math.pi * t - 1.35)
        if anim_kind == "winged":
            return (
                {
                    "Body": [((1, 0, 0), 10.0 + 5.0 * c), ((0, 1, 0), 4.0 * s)],
                    "Head": [((1, 0, 0), -7.0 - 3.0 * c), ((0, 0, 1), -4.0 * s)],
                    "Arm.L": [((0, 1, 0), 56.0 * s), ((0, 0, 1), 14.0 * c), ((1, 0, 0), -10.0 * sl)],
                    "Arm.R": [((0, 1, 0), -56.0 * s), ((0, 0, 1), -14.0 * c), ((1, 0, 0), -10.0 * sl)],
                    "Leg.L": [((1, 0, 0), 18.0 * s)],
                    "Leg.R": [((1, 0, 0), -18.0 * s)],
                    "Tail": [((1, 0, 0), -14.0 * sl), ((0, 0, 1), 10.0 * c)],
                },
                (0.0, -0.024, 0.056 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "serpent":
            w1, w2, w3, wt = s, math.sin(2.0 * math.pi * t - 1.0), math.sin(2.0 * math.pi * t - 2.0), math.sin(2.0 * math.pi * t + 1.2)
            return (
                {
                    "Root": [((0, 0, 1), 17.0 * w1), ((0, 1, 0), 9.0 * w1)],
                    "Body": [((0, 0, 1), 24.0 * w2), ((1, 0, 0), 7.5 * c)],
                    "Head": [((0, 0, 1), -18.0 * w3), ((1, 0, 0), 7.0 + 3.0 * c)],
                    "Tail": [((0, 0, 1), 32.0 * wt), ((0, 1, 0), -12.0 * wt)],
                },
                (0.060 * w1, 0.0, 0.026 * abs(s)),
                {},
            )
        if anim_kind == "dodo":
            return (
                {
                    "Body": [((1, 0, 0), 6.0 + 3.5 * c2), ((0, 1, 0), 5.0 * s)],
                    "Head": [((1, 0, 0), 14.0 * sl), ((0, 0, 1), -5.0 * s)],
                    "Arm.L": [((1, 0, 0), 15.0 * c2), ((0, 1, 0), -5.0 * s), ((0, 0, 1), 5.0 * c)],
                    "Arm.R": [((1, 0, 0), -14.5 * sl2), ((0, 1, 0), 5.0 * s), ((0, 0, 1), -5.0 * c)],
                    "Leg.L": [((1, 0, 0), 34.0 * s)],
                    "Leg.R": [((1, 0, 0), -34.0 * s)],
                    "Tail": [((1, 0, 0), -12.0 * sl), ((0, 0, 1), 10.0 * c)],
                },
                (0.016 * s, 0.0, 0.036 * abs(s)),
                {},
            )
        if anim_kind == "crab":
            return (
                {
                    "Body": [((0, 1, 0), 8.0 * s), ((1, 0, 0), 6.0 * c2), ((0, 0, 1), 7.0 * s)],
                    "Head": [((0, 0, 1), -6.0 * s)],
                    "Arm.L": [((1, 0, 0), 18.0 * sl), ((0, 1, 0), 8.0 * c)],
                    "Arm.R": [((1, 0, 0), -18.0 * sl), ((0, 1, 0), -8.0 * c)],
                    "Leg.L": [((0, 1, 0), 22.0 * s), ((0, 0, 1), 12.0 * c)],
                    "Leg.R": [((0, 1, 0), 22.0 * s), ((0, 0, 1), -12.0 * c)],
                },
                (0.052 * s, 0.0, 0.034 * abs(s2)),
                {},
            )
        if anim_kind == "starfish":
            return (
                {
                    "Body": [((1, 0, 0), 12.0 + 4.0 * c2), ((0, 1, 0), 10.0 * s), ((0, 0, 1), 8.0 * c)],
                    "Arm.L": [((0, 1, 0), 14.0 * sl)],
                    "Arm.R": [((0, 1, 0), -14.0 * sl)],
                    "Leg.L": [((0, 1, 0), -12.0 * sl)],
                    "Leg.R": [((0, 1, 0), 12.0 * sl)],
                },
                (0.036 * s, -0.022, 0.052 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "bivalve":
            return (
                {
                    "Body": [((1, 0, 0), 10.0 * c2), ((0, 1, 0), 7.0 * s)],
                    "Head": [((1, 0, 0), -6.0 * c2)],
                    "Arm.L": [((0, 0, 1), 16.0 * abs(s))],
                    "Arm.R": [((0, 0, 1), -16.0 * abs(s))],
                },
                (0.022 * s, 0.0, 0.048 * abs(s)),
                {},
            )
        if anim_kind == "swim":
            return (
                {
                    "Body": [((0, 0, 1), 16.0 * s), ((1, 0, 0), 10.0 + 3.0 * c2), ((0, 1, 0), 8.0 * c)],
                    "Head": [((0, 0, 1), -12.0 * sl), ((1, 0, 0), -6.0)],
                    "Arm.L": [((0, 1, 0), 34.0 * sl), ((0, 0, 1), 18.0 * c)],
                    "Arm.R": [((0, 1, 0), -34.0 * sl), ((0, 0, 1), -18.0 * c)],
                    "Leg.L": [((1, 0, 0), 20.0 * sl)],
                    "Leg.R": [((1, 0, 0), -20.0 * sl)],
                    "Tail": [((0, 0, 1), 36.0 * sl), ((1, 0, 0), 12.0 * c)],
                },
                (0.042 * s, -0.022, 0.042 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "quad":
            return (
                {
                    "Body": [((0, 1, 0), 5.0 * s), ((1, 0, 0), 5.0 * c2), ((0, 0, 1), 6.0 * s)],
                    "Head": [((1, 0, 0), -5.0 * c2), ((0, 0, 1), -4.0 * s)],
                    "Arm.L": [((1, 0, 0), 28.0 * s)],
                    "Leg.R": [((1, 0, 0), 28.0 * s)],
                    "Arm.R": [((1, 0, 0), -28.0 * s)],
                    "Leg.L": [((1, 0, 0), -28.0 * s)],
                    "Tail": [((0, 0, 1), 22.0 * sl), ((1, 0, 0), 10.0 * c)],
                },
                (0.0, 0.0, 0.030 * abs(s)),
                {},
            )
        if anim_kind in ("orb", "float", "hover"):
            return (
                {
                    "Body": [((1, 0, 0), 14.0 + 3.0 * c2), ((0, 1, 0), 9.0 * s)],
                    "Head": [((1, 0, 0), -10.0), ((0, 0, 1), -6.0 * s)],
                    "Arm.L": [((0, 1, 0), 28.0 * sl), ((1, 0, 0), -20.0 * c)],
                    "Arm.R": [((0, 1, 0), -28.0 * sl), ((1, 0, 0), 20.0 * c)],
                    "Leg.L": [((1, 0, 0), 16.0 * s)],
                    "Leg.R": [((1, 0, 0), -16.0 * s)],
                    "Tail": [((0, 0, 1), 26.0 * sl), ((1, 0, 0), 10.0 * c)],
                },
                (0.044 * s, -0.024, 0.052 * (0.5 - 0.5 * c)),
                {},
            )
        if anim_kind == "plant":
            return (
                {
                    "Body": [((0, 1, 0), 10.0 * s), ((1, 0, 0), 8.0 * c2), ((0, 0, 1), 8.0 * s)],
                    "Head": [((0, 1, 0), -8.0 * s), ((1, 0, 0), 8.0 * sl)],
                    "Arm.L": [((1, 0, 0), 22.0 * sl), ((0, 1, 0), 12.0 * c)],
                    "Arm.R": [((1, 0, 0), -22.0 * sl), ((0, 1, 0), -12.0 * c)],
                    "Leg.L": [((1, 0, 0), 30.0 * s)],
                    "Leg.R": [((1, 0, 0), -30.0 * s)],
                    "Tail": [((0, 0, 1), 20.0 * sl), ((1, 0, 0), 10.0 * c2)],
                },
                (0.020 * s, 0.0, 0.036 * abs(s)),
                {},
            )
        return (
            {
                "Body": [((0, 1, 0), 6.0 * s), ((0, 0, 1), 10.0 * s), ((1, 0, 0), 4.0 + 2.5 * c2)],
                "Head": [((0, 0, 1), -7.0 * s), ((1, 0, 0), -3.0 * c2)],
                "Leg.L": [((1, 0, 0), 30.0 * s)],
                "Leg.R": [((1, 0, 0), -30.0 * s)],
                "Arm.L": [((1, 0, 0), -28.0 * sl), ((0, 1, 0), 6.0 * c)],
                "Arm.R": [((1, 0, 0), 28.0 * sl), ((0, 1, 0), -6.0 * c)],
                "Tail": [((0, 0, 1), 22.0 * sl), ((1, 0, 0), 6.0 * s2)],
            },
            (0.015 * s, 0.0, 0.036 * abs(s)),
            {},
        )

    def _attack_base(t: float):
        if t < 0.24:
            wind, strike, snap = core.smooth(0.0, 0.24, t), 0.0, 0.0
        elif t < 0.44:
            u = core.smooth(0.24, 0.44, t)
            wind, strike, snap = 1.0 - u, u, math.sin(u * math.pi)
        elif t < 0.58:
            wind, strike, snap = 0.0, 1.0 - 0.12 * core.smooth(0.44, 0.58, t), 0.0
        else:
            wind, strike, snap = 0.0, 0.88 * (1.0 - core.smooth(0.58, 1.0, t)), 0.0

        if anim_kind == "winged":
            return (
                {
                    "Body": [((1, 0, 0), -18.0 * wind + 32.0 * strike)],
                    "Head": [((1, 0, 0), 10.0 * wind - 20.0 * strike)],
                    "Arm.L": [((0, 1, 0), -50.0 * wind + 68.0 * strike + 12.0 * snap), ((1, 0, 0), -34.0 * strike)],
                    "Arm.R": [((0, 1, 0), 50.0 * wind - 68.0 * strike - 12.0 * snap), ((1, 0, 0), -34.0 * strike)],
                    "Leg.L": [((1, 0, 0), 28.0 * strike)],
                    "Leg.R": [((1, 0, 0), 28.0 * strike)],
                    "Tail": [((1, 0, 0), -18.0 * wind + 24.0 * strike)],
                },
                (0.0, 0.10 * wind - 0.28 * strike, 0.09 * wind + 0.12 * strike),
                {},
            )
        if anim_kind == "serpent":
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
        if anim_kind == "dodo":
            ph = math.sin(core.smooth(0.20, 0.48, t) * math.pi)
            pl = math.sin(core.smooth(0.32, 0.60, t) * math.pi)
            pr = math.sin(core.smooth(0.44, 0.72, t) * math.pi)
            return (
                {
                    "Body": [((1, 0, 0), -14.0 * wind + 26.0 * strike)],
                    "Head": [((1, 0, 0), -18.0 * wind + 44.0 * ph)],
                    "Arm.L": [((1, 0, 0), -18.0 * wind + 46.0 * pl), ((0, 1, 0), -8.0 * pl)],
                    "Arm.R": [((1, 0, 0), -18.0 * wind + 46.0 * pr), ((0, 1, 0), 8.0 * pr)],
                    "Leg.L": [((1, 0, 0), -12.0 * wind + 20.0 * strike)],
                    "Leg.R": [((1, 0, 0), 12.0 * wind - 18.0 * strike)],
                    "Tail": [((1, 0, 0), -16.0 * wind + 22.0 * strike)],
                },
                (0.0, 0.09 * wind - 0.25 * strike, 0.024 * strike),
                {},
            )
        if anim_kind == "crab":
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
        if anim_kind == "starfish":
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
        if anim_kind == "bivalve":
            return (
                {
                    "Body": [((1, 0, 0), -16.0 * wind + 28.0 * strike)],
                    "Head": [((1, 0, 0), 12.0 * wind - 22.0 * strike)],
                    "Arm.L": [((0, 0, 1), 36.0 * wind - 24.0 * strike - 8.0 * snap)],
                    "Arm.R": [((0, 0, 1), -36.0 * wind + 24.0 * strike + 8.0 * snap)],
                },
                (0.0, 0.10 * wind - 0.26 * strike, 0.04 * strike),
                {},
            )
        if anim_kind == "swim":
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
        if anim_kind == "quad":
            return (
                {
                    "Body": [((1, 0, 0), -14.0 * wind + 28.0 * strike)],
                    "Head": [((1, 0, 0), 14.0 * wind - 20.0 * strike)],
                    "Arm.L": [((1, 0, 0), 26.0 * wind - 54.0 * strike - 10.0 * snap)],
                    "Arm.R": [((1, 0, 0), 26.0 * wind - 54.0 * strike - 10.0 * snap)],
                    "Leg.L": [((1, 0, 0), -22.0 * wind + 34.0 * strike)],
                    "Leg.R": [((1, 0, 0), -22.0 * wind + 34.0 * strike)],
                    "Tail": [((1, 0, 0), -16.0 * wind + 22.0 * strike)],
                },
                (0.0, 0.11 * wind - 0.28 * strike, -0.055 * wind + 0.13 * strike),
                {},
            )
        if anim_kind == "orb":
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
        return (
            {
                "Body": [((1, 0, 0), -16.0 * wind + 28.0 * strike), ((0, 0, 1), 24.0 * wind - 22.0 * strike)],
                "Head": [((1, 0, 0), 10.0 * wind - 16.0 * strike), ((0, 0, 1), -14.0 * wind + 14.0 * strike)],
                "Arm.L": [((1, 0, 0), 22.0 * wind - 44.0 * strike - 10.0 * snap), ((0, 0, 1), 20.0 * wind - 38.0 * strike), ((0, 1, 0), -14.0 * wind + 10.0 * strike)],
                "Arm.R": [((1, 0, 0), 14.0 * wind - 22.0 * strike), ((0, 0, 1), -12.0 * wind + 16.0 * strike), ((0, 1, 0), 12.0 * wind - 8.0 * strike)],
                "Leg.L": [((1, 0, 0), -14.0 * wind + 22.0 * strike)],
                "Leg.R": [((1, 0, 0), 14.0 * wind - 18.0 * strike)],
                "Tail": [((0, 0, 1), -20.0 * wind + 22.0 * strike)],
            },
            (0.0, 0.10 * wind - 0.27 * strike, 0.025 * wind + 0.090 * strike),
            {},
        )

    def _hit_base(t: float):
        if t < 0.16:
            recoil, wobble = core.smooth(0.0, 0.16, t), 0.0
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
            {},
        )

    def _wrap(fn, mode):
        def _sample(t: float):
            rots, roff, bex = fn(t)
            if hover_z != 0.0:
                roff = (roff[0], roff[1], roff[2] + hover_z * 0.0)
            if not has_fx:
                return (rots, roff, bex) if bex else (rots, roff)
            if mode == "attack":
                if t < 0.24:
                    w, st, sn = core.smooth(0.0, 0.24, t), 0.0, 0.0
                elif t < 0.44:
                    u = core.smooth(0.24, 0.44, t)
                    w, st, sn = 1.0 - u, u, math.sin(u * math.pi)
                elif t < 0.58:
                    w, st, sn = 0.0, 1.0 - 0.12 * core.smooth(0.44, 0.58, t), 0.0
                else:
                    w, st, sn = 0.0, 0.88 * (1.0 - core.smooth(0.58, 1.0, t)), 0.0
                fx_r, fx_e = _fx_motion(fx_kind, "attack", t, wind=w, strike=st, snap=sn)
            elif mode == "hit":
                if t < 0.16:
                    rc, wb = core.smooth(0.0, 0.16, t), 0.0
                else:
                    fd = 1.0 - core.smooth(0.16, 1.0, t)
                    rc, wb = fd, math.sin((t - 0.16) / 0.84 * math.pi * 3.0) * fd
                fx_r, fx_e = _fx_motion(fx_kind, "hit", t, recoil=rc, wobble=wb)
            else:
                fx_r, fx_e = _fx_motion(fx_kind, mode, t)
            merged_r = dict(rots)
            merged_r.update(fx_r)
            return merged_r, roff, _merge_extras(bex, fx_e)

        return _sample

    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[{cid}:custom_late] {total} tris | {len(arm.data.bones)} bones")

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn, mode in (
        ("Idle", 2.4, _idle_base, "idle"),
        ("Walk", 0.85, _walk_base, "walk"),
        ("Attack", 0.95, _attack_base, "attack"),
        ("Hit", 0.65, _hit_base, "hit"),
    ):
        act, frames = core.bake_clip(arm, cname, secs, _wrap(fn, mode), root_bone="Root")
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)

    glb_path = os.path.join(core.PUBLIC_MODELS_DIR, "creatures", f"{cid}.glb")
    for attempt in range(4):
        try:
            core.export_model(arm, core.OBJECTS, None, glb_path)
            break
        except (OSError, RuntimeError):
            if attempt == 3:
                raise
            time.sleep(0.15 * (attempt + 1))

    if spec.get("preview"):
        preview_path = os.path.join(core.PREVIEW_DIR, f"{cid}.png")
        ft = face_target or spec.get("head_c", (0.0, -0.05, 0.72))
        for attempt in range(6):
            try:
                if os.path.exists(preview_path):
                    try:
                        os.remove(preview_path)
                    except OSError:
                        pass
                core.render_preview_sheet(
                    preview_path,
                    target_z=float(spec.get("target_z", 0.50)),
                    ortho_scale=float(spec.get("ortho_scale", 1.50)),
                    face_target=ft,
                    face_ortho=float(spec.get("face_ortho", 0.54)),
                )
                break
            except (OSError, RuntimeError):
                if attempt == 5:
                    raise
                time.sleep(0.35 * (attempt + 1))


# --------------------------------------------------------------------------------------
# Shared organic sculpting primitives
# --------------------------------------------------------------------------------------
def catmull_tube(
    part: core.Part,
    ctrl: list,
    radii: list,
    segs: int = 10,
    samples: int = 3,
    pal_fn=None,
    tag_fn=None,
    cap_start: str | None = None,
    cap_end: str | None = None,
    pal_pos_fn=None,
    up_hint: Vector = Vector((0.0, 0.0, 1.0)),
):
    pts = core.catmull([Vector(p) for p in ctrl], samples=samples)
    rv = core.catmull([Vector((r[0], r[1], 0.0)) if isinstance(r, (tuple, list)) else Vector((r, r, 0.0)) for r in radii], samples=samples)
    m = len(pts)
    rings = []
    tans = []
    prev_u = None
    for i, (p, r) in enumerate(zip(pts, rv)):
        tan = (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)])
        if tan.length < 1e-6:
            tan = Vector((0, 0, 1))
        else:
            tan.normalize()
        tans.append(tan)
        if prev_u is None:
            u, v = core.ortho_frame(tan, up_hint)
        else:
            u = (prev_u - tan * prev_u.dot(tan))
            if u.length < 1e-4:
                u, v = core.ortho_frame(tan, up_hint)
            else:
                u.normalize()
                v = tan.cross(u).normalized()
        prev_u = u
        rings.append(core.axis_ring(p, u, v, max(1e-4, r.x), max(1e-4, r.y), segs))

    prev_tag = part.tag
    vr = []
    for i, r in enumerate(rings):
        if tag_fn is not None:
            part.tag = tag_fn(i / max(1, m - 1))
        vr.append([part.vert(p) for p in r])
    part.tag = prev_tag

    if pal_pos_fn is not None:
        for k, (a, b) in enumerate(zip(vr[:-1], vr[1:])):
            c_mid = (pts[k] + pts[k + 1]) * 0.5
            for i in range(segs):
                j = (i + 1) % segs
                p_mid = (rings[k][i] + rings[k][j] + rings[k + 1][i] + rings[k + 1][j]) * 0.25
                part.face((a[i], a[j], b[j], b[i]), pal_pos_fn(k, i, c_mid, p_mid))
    else:
        part.skin(vr, pal_fn or "main", closed=True)

    if cap_start:
        part.face(vr[0][::-1], cap_start)
    if cap_end:
        part.face(vr[-1], cap_end)
    return pts, tans


def curved_blade(
    part: core.Part,
    base,
    mid,
    tip,
    w_base: float,
    w_mid: float,
    thick: float,
    pal_top: str,
    pal_bot: str | None = None,
    up_hint: Vector = Vector((0, 0, 1)),
):
    pal_bot = pal_bot or pal_top
    b, m, t = Vector(base), Vector(mid), Vector(tip)
    ctrl = m * 2.0 - (b + t) * 0.5
    pts = [b * ((1.0 - s) ** 2) + ctrl * (2.0 * (1.0 - s) * s) + t * (s * s) for s in (0.0, 0.24, 0.50, 0.76, 1.0)]
    widths = [w_base, w_base * 0.45 + w_mid * 0.62, w_mid, w_mid * 0.62, max(0.005, w_mid * 0.09)]
    thicks = [thick, thick * 0.90, thick * 0.74, thick * 0.46, max(0.003, thick * 0.14)]
    rings = []
    for i, p in enumerate(pts):
        tan = pts[min(i + 1, 4)] - pts[max(i - 1, 0)]
        u, v = core.ortho_frame(tan, up_hint)
        hw, ht = widths[i] * 0.5, thicks[i] * 0.5
        rings.append([
            p + u * hw - v * (ht * 0.08),
            p + u * (hw * 0.42) + v * (ht * 0.48),
            p + v * (ht * 0.96),
            p - u * (hw * 0.42) + v * (ht * 0.48),
            p - u * hw - v * (ht * 0.08),
            p - v * (ht * 0.66),
        ])
    vr = part.loft(rings, lambda _k, idx: pal_top if idx in (0, 1, 2, 3) else pal_bot, cap_start=pal_bot)
    tan_end = (t - pts[-2]).normalized() if (t - pts[-2]).length > 1e-5 else (t - b).normalized()
    part.fan(vr[-1], t + tan_end * max(0.004, w_mid * 0.05), pal_top)


def arched_bird_wing(
    part: core.Part,
    side: int,
    tag: str,
    shoulder: tuple[float, float, float],
    elbow: tuple[float, float, float],
    wrist: tuple[float, float, float],
    tip: tuple[float, float, float],
    feather_specs: list[tuple[float, float, float, float, float]],
    pal_covert: str,
    pal_flight: str,
    pal_accent: str | None = None,
    thick: float = 0.022,
):
    """Build a dynamic swept-upward & angled-backward avian wing with layered primary/secondary feathers (zero T-pose)."""
    part.tag = tag
    sh = Vector((shoulder[0] * side, shoulder[1], shoulder[2]))
    el = Vector((elbow[0] * side, elbow[1], elbow[2]))
    wr = Vector((wrist[0] * side, wrist[1], wrist[2]))
    tp = Vector((tip[0] * side, tip[1], tip[2]))
    part.sphere(sh, 0.046, 0.046, 0.044, pal_covert, segs=8, rings=5)
    catmull_tube(
        part,
        [sh, el, wr, tp],
        [(0.042, 0.036), (0.034, 0.030), (0.028, 0.024), (0.012, 0.012)],
        segs=7,
        samples=2,
        pal_fn=pal_covert,
        cap_start=pal_covert,
        cap_end=pal_flight,
    )
    spar_pts = core.catmull([sh, el, wr, tp], samples=4)
    n_sp = len(spar_pts)
    for t_u, f_len, f_back, f_drop, f_w in feather_specs:
        idx = min(n_sp - 1, max(0, int(round(t_u * (n_sp - 1)))))
        b = spar_pts[idx]
        m = b + Vector((f_len * 0.50 * side, f_back * 0.52, f_drop * 0.45))
        t = b + Vector((f_len * side, f_back, f_drop))
        pal_f = pal_accent if (pal_accent and t_u > 0.72) else pal_flight
        curved_blade(part, b, m, t, f_w * 1.15, f_w * 1.32, max(0.024, thick), pal_covert if t_u < 0.35 else pal_f, pal_f, up_hint=Vector((0.0, 0.88, 0.42)))


def bat_wing(
    part: core.Part,
    side: int,
    tag: str,
    shoulder: tuple[float, float, float],
    elbow: tuple[float, float, float],
    tip: tuple[float, float, float],
    bottom_pts: list[tuple[float, float, float]],
    pal_strut: str,
    pal_mem: str,
    pal_mem_back: str | None = None,
    thumb_claw: bool = True,
):
    """Build a swept arched pterosaur/dragon wing with shoulder cap, thumb claw, finger spars, and beveled membrane."""
    part.tag = tag
    sh = Vector((shoulder[0] * side, shoulder[1], shoulder[2]))
    el = Vector((elbow[0] * side, elbow[1], elbow[2]))
    tp = Vector((tip[0] * side, tip[1], tip[2]))
    part.sphere(sh, 0.044, 0.044, 0.042, pal_strut, segs=8, rings=5)
    part.limb([(sh, 0.036, 0.034), (el, 0.028, 0.028), (tp, 0.015, 0.015)], pal_strut, segs=7, cap_start=pal_strut, cap_end=pal_strut)
    if thumb_claw:
        part.cone(el, el + Vector((0.01 * side, -0.03, 0.045)), 0.018, pal_strut, segs=6, r_tip=0.004)
    mem_pts = [sh, el, tp, *[Vector((p[0] * side, p[1], p[2])) for p in bottom_pts]]
    # Ensure consistent -Y front-facing winding regardless of side (+/-1) so bevel_plate
    # keeps pal_mem on the front (-Y) and centers symmetrically around finger ribs.
    ctr = sum(mem_pts, Vector((0.0, 0.0, 0.0))) / len(mem_pts)
    nrm = Vector((0.0, 0.0, 0.0))
    for i in range(len(mem_pts)):
        nrm += (mem_pts[i] - ctr).cross(mem_pts[(i + 1) % len(mem_pts)] - ctr)
    nrm = nrm.normalized() if nrm.length > 1e-6 else Vector((0.0, -1.0, 0.0))
    if nrm.y > 0:
        mem_pts = mem_pts[::-1]
        nrm = -nrm
    mem_thick = 0.016
    mem_pts_front = [p + nrm * (mem_thick * 0.5) for p in mem_pts]
    part.bevel_plate(mem_pts_front, mem_thick, pal_mem, pal_mem_back or pal_mem, pal_strut, bevel=0.16)
    for b_p in bottom_pts[:-1]:
        bv = Vector((b_p[0] * side, b_p[1], b_p[2]))
        part.limb([(el, 0.017, 0.017), (bv, 0.011, 0.011)], pal_strut, segs=6, cap_start=pal_strut, cap_end=pal_strut)


def layered_flame(
    part: core.Part,
    base,
    height: float,
    radius: float,
    pal_out: str,
    pal_in: str,
    tilt: tuple[float, float, float] = (0.0, 0.16, 1.0),
    tag: str | None = None,
):
    prev_kind = part.mat_kind
    prev_tag = part.tag
    part.mat_kind = "emissive"
    if tag:
        part.tag = tag
    b = Vector(base)
    tv = Vector(tilt).normalized()
    u, v = core.ortho_frame(tv, Vector((0, -1, 0)))
    # Inner flame core
    core_pts = [
        b,
        b + tv * (height * 0.25),
        b + tv * (height * 0.56),
        b + tv * (height * 0.84),
    ]
    catmull_tube(
        part,
        core_pts,
        [(radius * 0.42, radius * 0.42), (radius * 0.54, radius * 0.50), (radius * 0.30, radius * 0.28), (radius * 0.08, radius * 0.08)],
        segs=7,
        samples=2,
        pal_fn=pal_in,
        cap_start=pal_in,
        cap_end=pal_in,
    )
    # 6 swirling outer tongues
    for idx, ang in enumerate((0.0, 1.05, -1.05, 2.1, -2.1, 3.14)):
        dir_r = u * math.cos(ang) + v * math.sin(ang)
        dir_m = u * math.cos(ang + 0.35) + v * math.sin(ang + 0.35)
        h_mul = 1.05 if idx == 0 else (0.86 - 0.06 * (idx % 3))
        pb = b + dir_r * (radius * 0.24)
        pm = b + tv * (height * 0.48 * h_mul) + dir_m * (radius * 0.62)
        pt = b + tv * (height * h_mul) + dir_m * (radius * 0.14)
        curved_blade(part, pb, pm, pt, radius * 0.56, radius * 0.62, radius * 0.20, pal_out, pal_in, up_hint=dir_r)
    part.mat_kind = prev_kind
    part.tag = prev_tag


def arched_paw(
    part: core.Part,
    cx: float,
    cy: float,
    z0: float,
    w: float,
    l: float,
    h: float,
    pal_paw: str,
    pal_claw: str | None = None,
    claw_count: int = 3,
    claw_len: float = 0.042,
    claw_r: float = 0.013,
    toe_pal: str | None = None,
):
    rx, ry = w * 0.5, l * 0.5
    r0 = core.ellipse_ring(cx, cy, z0, rx * 0.90, ry * 0.92, 10)
    r1 = core.ellipse_ring(cx, cy - ry * 0.04, z0 + h * 0.36, rx * 1.02, ry * 1.04, 10)
    r2 = core.ellipse_ring(cx, cy - ry * 0.02, z0 + h * 0.74, rx * 0.86, ry * 0.84, 10)
    r3 = core.ellipse_ring(cx, cy + ry * 0.04, z0 + h, rx * 0.56, ry * 0.54, 10)
    part.loft([r0, r1, r2, r3], pal_paw, cap_start=pal_paw, cap_end=pal_paw)
    if claw_count > 0:
        span = w * 0.62
        with mat_slot(part, None):
            for i in range(claw_count):
                frac = 0.0 if claw_count == 1 else -0.5 + i / (claw_count - 1)
                dx = frac * span
                yaw = frac * 0.34
                toe_y = cy - ry * 0.84 + abs(frac) * ry * 0.22
                part.sphere((cx + dx, toe_y, z0 + h * 0.34), rx * 0.28, ry * 0.27, h * 0.34, toe_pal or pal_paw, segs=6, rings=4)
                if pal_claw:
                    with mat_slot(part, "gloss"):
                        sin_y, cos_y = math.sin(yaw), math.cos(yaw)
                        base = Vector((cx + dx, toe_y - ry * 0.14, z0 + h * 0.32))
                        mid = Vector((cx + dx + sin_y * claw_len * 0.25, toe_y - ry * 0.14 - cos_y * claw_len * 0.52, z0 + h * 0.24))
                        tip = Vector((cx + dx + sin_y * claw_len * 0.45, toe_y - ry * 0.14 - cos_y * claw_len, z0 + 0.005))
                        part.limb([(base, claw_r, claw_r), (mid, claw_r * 0.65, claw_r * 0.60), (tip, 0.003, 0.003)], pal_claw, segs=5, cap_start=pal_claw, cap_end=pal_claw)


def neck_bridge(part: core.Part, b_pt, b_rx: float, b_ry: float, head_c, head_s, pal_main: str, pal_front: str | None = None, segs: int = 10, head_r: tuple[float, float, float] | None = None):
    part.tag = "body"
    hx, hy, hz = head_c
    if head_r is not None:
        t_pt = (hx, hy + 0.10 * head_r[1], hz - 0.48 * head_r[2])
        t_rx = max(0.068, min(head_r[0] * 0.72, max(head_r[0] * 0.56, b_rx * 0.68)))
        t_ry = max(0.062, min(head_r[1] * 0.72, max(head_r[1] * 0.56, b_ry * 0.68)))
    else:
        sx, sy, sz = head_s
        t_pt = (hx, hy + 0.015 * sy, hz - 0.145 * sz)
        t_rx, t_ry = max(0.068 * sx, b_rx * 0.68), max(0.062 * sy, b_ry * 0.68)
    m_pt = (0.5 * (b_pt[0] + t_pt[0]), 0.5 * (b_pt[1] + t_pt[1]) + 0.01, 0.5 * (b_pt[2] + t_pt[2]))
    front_idx = core.ring_front_set(segs, 1)
    catmull_tube(
        part,
        [b_pt, m_pt, t_pt],
        [(b_rx, b_ry), ((b_rx + t_rx) * 0.52, (b_ry + t_ry) * 0.52), (t_rx, t_ry)],
        segs=segs,
        samples=2,
        pal_fn=(lambda _k, i: pal_front if (pal_front and i in front_idx) else pal_main),
        cap_start=pal_main,
        cap_end=pal_main,
        up_hint=Vector((1.0, 0.0, 0.0)),
    )


def biped_leg(part: core.Part, side: int, tag: str, hip_x: float, hip_z: float, r_hip: float, r_ank: float, pal_leg: str, pal_foot: str, pal_claw: str | None = None, claw_count: int = 3, foot_size=(0.11, 0.15, 0.056)):
    part.tag = tag
    fx = hip_x * 1.06 * side
    part.sphere((hip_x * 0.88 * side, 0.015, hip_z), r_hip * 1.12, r_hip * 1.16, r_hip * 1.06, pal_leg, segs=8, rings=5)
    mid_z = hip_z * 0.52
    part.limb(
        [
            ((hip_x * 0.92 * side, 0.015, hip_z), r_hip * 1.06, r_hip * 1.12),
            ((hip_x * 1.02 * side, -0.032, mid_z), (r_hip + r_ank) * 0.52, (r_hip + r_ank) * 0.56),
            ((fx, 0.008, foot_size[2] * 0.68), r_ank * 0.94, r_ank * 1.04),
        ],
        pal_leg,
        segs=8,
        cap_start=pal_leg,
        cap_end=pal_foot,
    )
    arched_paw(part, fx, -0.048, 0.0, foot_size[0], foot_size[1], foot_size[2], pal_foot, pal_claw=pal_claw, claw_count=claw_count)


def quad_leg(part: core.Part, is_front: bool, side: int, tag: str, lx: float, ly: float, top_z: float, r_top: float, r_bot: float, pal_leg: str, pal_foot: str, pal_claw: str | None = None, claw_count: int = 3, hoof: bool = False):
    part.tag = tag
    sx = lx * side
    part.sphere((sx * 0.86, ly, top_z), r_top * 1.12, r_top * 1.16, r_top * 1.06, pal_leg, segs=8, rings=5)
    if is_front:
        pts = [((sx * 0.90, ly, top_z), r_top * 1.04, r_top * 1.12), ((sx * 1.01, ly + 0.030, top_z * 0.56), r_top * 0.84, r_top * 0.90), ((sx, ly - 0.010, 0.036), r_bot, r_bot * 1.06)]
    else:
        pts = [((sx * 0.90, ly, top_z), r_top * 1.12, r_top * 1.22), ((sx * 1.02, ly - 0.038, top_z * 0.60), r_top * 0.88, r_top * 0.96), ((sx * 1.01, ly + 0.026, top_z * 0.28), r_bot * 1.04, r_bot * 1.08), ((sx, ly - 0.010, 0.036), r_bot, r_bot * 1.06)]
    part.limb(pts, pal_leg, segs=8, cap_start=pal_leg, cap_end=pal_foot)
    if hoof:
        with mat_slot(part, "gloss"):
            part.cone((sx, ly - 0.010, 0.048), (sx, ly - 0.014, 0.0), (r_bot * 1.08, r_bot * 1.18), pal_foot, segs=8, r_tip=r_bot * 1.26)
    else:
        arched_paw(part, sx, ly - 0.036, 0.0, max(0.082, r_bot * 1.55), max(0.110, r_bot * 1.85), 0.044, pal_foot, pal_claw=pal_claw, claw_count=claw_count)


def fluffy_collar(part: core.Part, center, rx: float, ry: float, pal_main: str, pal_tip: str | None = None, plumes: int = 10, plume_len: float = 0.14, flare: float = 1.0, droop: float = -0.05, tag: str = "body"):
    part.tag = tag
    c = Vector(center)
    with mat_slot(part, "matte"):
        part.rounded_belt_or_collar(c, rx * 0.86, ry * 0.86, plume_len * 0.55, pal_main, pal_tip, segs=12)
        for i in range(plumes):
            ang = -math.pi / 2 + 2.0 * math.pi * i / plumes
            dir_v = Vector((math.cos(ang), math.sin(ang), 0.0))
            b = c + Vector((dir_v.x * rx * 0.65, dir_v.y * ry * 0.65, 0.01))
            m = c + Vector((dir_v.x * (rx + plume_len * 0.55 * flare), dir_v.y * (ry + plume_len * 0.55 * flare), droop * 0.5))
            t = c + Vector((dir_v.x * (rx + plume_len * flare), dir_v.y * (ry + plume_len * flare), droop))
            part.fur_plume(b, m, t, plume_len * 0.72, plume_len * 0.44, pal_main, pal_tip or pal_main, segs=5)


def horseshoe_magnet(part: core.Part, center, side: int, scale: float, pal_steel: str, pal_red: str, pal_blue: str, yaw_deg: float = 0.0, pitch_deg: float = 0.0):
    """Build a crisp chamfered rectangular-bar U-shaped horseshoe magnet with bold red/blue pole tips."""
    c = Vector(center)
    rot = Euler((math.radians(pitch_deg), 0.0, math.radians(yaw_deg)), "XYZ").to_matrix()
    r_arc = 0.102 * scale
    arm_len = 0.092 * scale
    hw = 0.031 * scale
    hd = 0.022 * scale
    ch = 0.26

    pts = []
    for i in range(7):
        ang = -math.pi / 2 + math.pi * i / 6.0
        pts.append(Vector((math.cos(ang) * r_arc * side, 0.0, math.sin(ang) * r_arc)))
    pts_full = (
        [Vector((-arm_len * side, 0.0, -r_arc)), Vector((-arm_len * 0.32 * side, 0.0, -r_arc))]
        + pts
        + [Vector((-arm_len * 0.32 * side, 0.0, r_arc)), Vector((-arm_len * side, 0.0, r_arc))]
    )
    ctrl = [c + rot @ p for p in pts_full]
    up_v = (rot @ Vector((0.0, 1.0, 0.0))).normalized()

    # Chamfered rectangular bar cross-section (CCW in ortho_frame (u, v))
    sec_pts = [
        (hw, hd * (1.0 - ch)),
        (hw * (1.0 - ch), hd),
        (-hw * (1.0 - ch), hd),
        (-hw, hd * (1.0 - ch)),
        (-hw, -hd * (1.0 - ch)),
        (-hw * (1.0 - ch), -hd),
        (hw * (1.0 - ch), -hd),
        (hw, -hd * (1.0 - ch)),
    ]
    rings = []
    n_c = len(ctrl)
    for idx, p in enumerate(ctrl):
        tan = (ctrl[min(idx + 1, n_c - 1)] - ctrl[max(idx - 1, 0)]).normalized()
        u, v = core.ortho_frame(tan, up_v)
        rings.append([p + u * ux + v * vx for ux, vx in sec_pts])

    with mat_slot(part, "metal"):
        part.loft(
            rings,
            lambda k, _i: pal_red if k <= 1 else (pal_blue if k >= n_c - 3 else pal_steel),
            closed=True,
            cap_start=pal_red,
            cap_end=pal_blue,
        )


def cross_screw(part: core.Part, base, tip, r_head: float, pal_steel: str, pal_cross: str = "steel_dk"):
    """Build a bold threaded Phillips (+) screw with domed beveled head and 3D cross slot boss."""
    b = Vector(base)
    t = Vector(tip)
    axis = (t - b).normalized()
    u, v = core.ortho_frame(axis, Vector((0.0, -1.0, 0.0)))
    shaft_len = (t - b).length
    with mat_slot(part, "metal"):
        # Threaded shaft with 2 machined thread collars
        part.cone(b, t, r_head * 0.34, pal_cross, segs=8, r_tip=r_head * 0.34)
        for frac in (0.35, 0.68):
            p_r = b + axis * (shaft_len * frac)
            part.cone(p_r - axis * (r_head * 0.09), p_r + axis * (r_head * 0.09), r_head * 0.45, pal_steel, segs=8, r_tip=r_head * 0.45)
        # Beveled domed mushroom screw head
        head_r0 = t
        head_r1 = t + axis * (r_head * 0.32)
        head_r2 = t + axis * (r_head * 0.64)
        head_top = t + axis * (r_head * 0.72)
        rings = [
            core.axis_ring(head_r0, u, v, r_head * 0.88, r_head * 0.88, 12),
            core.axis_ring(head_r1, u, v, r_head * 1.04, r_head * 1.04, 12),
            core.axis_ring(head_r2, u, v, r_head * 0.76, r_head * 0.76, 12),
        ]
        vr = part.loft(rings, pal_steel, closed=True, cap_start=pal_cross)
        part.fan(vr[-1], head_top, pal_steel)
        # Bold 3D Phillips (+) cross bars cleanly seated on the screw crown
        c_x = head_top - axis * (r_head * 0.02)
        bar_l = r_head * 0.56
        bar_w = r_head * 0.14
        bar_h = r_head * 0.18
        for d_long, d_wide in ((u, v), (v, u)):
            pts_bar = [
                c_x - d_long * bar_l - d_wide * bar_w,
                c_x + d_long * bar_l - d_wide * bar_w,
                c_x + d_long * bar_l + d_wide * bar_w,
                c_x - d_long * bar_l + d_wide * bar_w,
            ]
            part.plate(pts_bar, axis * bar_h, pal_cross, pal_cross)


def spring_coil_limb(
    part: core.Part,
    ctrl: list,
    r_core: float,
    r_rib: float,
    n_ribs: int,
    pal_core: str,
    pal_rib: str,
    segs: int = 8,
):
    """Build a Hitmonlee-style ribbed spring-coiled extendable limb with distinct accordion coil bands."""
    pts = core.catmull([Vector(p) for p in ctrl], samples=max(2, n_ribs // 2))
    catmull_tube(part, ctrl, [(r_core, r_core)] * len(ctrl), segs=segs, samples=3, pal_fn=pal_core, cap_start=pal_core, cap_end=pal_core)
    if len(pts) < 2:
        return
    for i in range(n_ribs):
        u = (i + 0.5) / n_ribs
        fidx = u * (len(pts) - 1)
        idx0 = min(len(pts) - 2, int(fidx))
        frac = fidx - idx0
        p = pts[idx0] * (1.0 - frac) + pts[idx0 + 1] * frac
        tan = (pts[idx0 + 1] - pts[idx0]).normalized()
        u_v, v_v = core.ortho_frame(tan, Vector((0, 0, 1)))
        hw = 0.012
        r_mid = r_rib
        r_edge = r_core * 1.04
        rings = [
            core.axis_ring(p - tan * hw, u_v, v_v, r_edge, r_edge, segs),
            core.axis_ring(p, u_v, v_v, r_mid, r_mid, segs),
            core.axis_ring(p + tan * hw, u_v, v_v, r_edge, r_edge, segs),
        ]
        part.loft(rings, pal_rib, closed=True)


def sculpt_beak_ridge(
    part: core.Part,
    head_c: tuple[float, float, float],
    head_r: tuple[float, float, float],
    length: float,
    width: float,
    pal_beak: str,
    drop_z: float = 0.035,
    pal_under: str | None = None,
):
    """Build a crisp low-poly avian/reptile beak or snout strictly below Joe's chin/smile line."""
    hx, hy, hz = head_c
    rx, ry, rz = head_r
    base = Vector((hx, hy - ry * 0.72, hz - rz * 0.62))
    mid = Vector((hx, hy - ry * 0.85 - length * 0.55, hz - rz * 0.68 - drop_z * 0.45))
    tip = Vector((hx, hy - ry * 0.90 - length, hz - rz * 0.72 - drop_z))
    curved_blade(part, base, mid, tip, width, width * 0.65, width * 0.55, pal_beak, pal_under or pal_beak, up_hint=Vector((0, 0, 1)))


def spiral_ammonite_shell(part: core.Part, center, radius: float, pal_shell: str, pal_ridge: str, spikes: int = 0, pal_spike: str | None = None):
    """Build a large, vividly spiraled ammonite shell (~70% of Omanyte/Omastar volume) with optional conical spikes."""
    c = Vector(center)
    ctrl = []
    rads = []
    n_pts = 20
    for i in range(n_pts):
        t = i / (n_pts - 1)
        ang = -0.35 + t * 5.15
        rad_spiral = radius * (0.14 + 0.78 * (t ** 0.94))
        tube_r = radius * (0.14 + 0.44 * (t ** 0.88))
        pt = c + Vector((0.0, math.cos(ang) * rad_spiral, math.sin(ang) * rad_spiral))
        pt.z = max(pt.z, tube_r * 1.12 + 0.02)
        ctrl.append(pt)
        # Much wider laterally (rads[1] aligns with up_hint=X) so the shell cradles dramatically over and behind the head
        rads.append((tube_r * 1.02, tube_r * 1.68))
    with mat_slot(part, "gloss"):
        catmull_tube(
            part,
            ctrl,
            rads,
            segs=16,
            samples=2,
            pal_fn=lambda k, _i: pal_ridge if k % 3 == 0 else pal_shell,
            cap_start=pal_ridge,
            cap_end=pal_shell,
            up_hint=Vector((1, 0, 0)),
        )
        # Vivid 3D raised spiral whorl coil on both flanks so the ammonite spiral reads immediately
        for side in (1, -1):
            part.sphere((c.x + radius * 0.44 * side, c.y + radius * 0.04, c.z), radius * 0.30, radius * 0.58, radius * 0.58, pal_shell, segs=12, rings=6)
            w_ctrl = []
            w_rads = []
            for j in range(14):
                u = j / 13.0
                a_w = 0.2 + u * 8.2
                rw = radius * (0.08 + 0.46 * u)
                w_ctrl.append(c + Vector((radius * (0.62 + 0.12 * u) * side, math.cos(a_w) * rw, math.sin(a_w) * rw)))
                tr_w = radius * (0.050 + 0.048 * u)
                w_rads.append((tr_w, tr_w))
            catmull_tube(part, w_ctrl, w_rads, segs=6, samples=1, pal_fn=pal_ridge, cap_start=pal_ridge, cap_end=pal_ridge, up_hint=Vector((side, 0, 0)))

        if spikes > 0 and pal_spike:
            for k in range(spikes):
                frac = 0.36 + 0.60 * (k / max(1, spikes - 1))
                idx = min(len(ctrl) - 1, int(frac * (len(ctrl) - 1)))
                p = ctrl[idx]
                dir_out = (p - c).normalized()
                if p.z < c.z - radius * 0.24:
                    continue
                # Bold dorsal conical spike + staggered lateral spikes for authentic Omastar silhouette
                part.cone(p + dir_out * (rads[idx][0] * 0.65), p + dir_out * (rads[idx][0] * 2.25), radius * 0.20, pal_spike, segs=8)
                if k % 2 == 1:
                    for side in (1, -1):
                        d_lat = (dir_out + Vector((0.52 * side, 0.0, 0.16))).normalized()
                        part.cone(p + d_lat * (rads[idx][1] * 0.60), p + d_lat * (rads[idx][1] * 1.45), radius * 0.16, pal_spike, segs=7)


def bevel_star(part: core.Part, center, r_outer: float, r_inner: float, thick: float, points: int, rot_deg: float, pal_front: str, pal_back: str, pal_rim: str):
    c = Vector(center)
    pts_front = []
    pts_back = []
    r0 = math.radians(rot_deg)
    for i in range(points * 2):
        ang = r0 + math.pi * i / points
        r = r_outer if i % 2 == 0 else r_inner
        pts_front.append(c + Vector((math.sin(ang) * r, -thick * 0.5, math.cos(ang) * r)))
        pts_back.append(c + Vector((math.sin(ang) * r, thick * 0.5, math.cos(ang) * r)))
    # Crisp pyramid faces from front & back apexes so every arm has a bold 3D ridge
    apex_f = part.vert(c + Vector((0.0, -thick * 1.15, 0.0)))
    apex_b = part.vert(c + Vector((0.0, thick * 1.15, 0.0)))
    vf = [part.vert(p) for p in pts_front]
    vb = [part.vert(p) for p in pts_back]
    n = len(vf)
    for i in range(n):
        j = (i + 1) % n
        part.face((vf[i], vf[j], apex_f), pal_front)
        part.face((vb[j], vb[i], apex_b), pal_back)
        part.face((vf[i], vb[i], vb[j], vf[j]), pal_rim)


# ======================================================================================
# SECTION A: Winged Icons, Serpents/Dragons, Multi-Birds & Magnets (12 species)
# ======================================================================================
def build_articunojoe(spec: dict):
    head_c = (0.0, -0.10, 0.80)
    head_r = (0.152, 0.146, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ice_crest": "#1d4ed8", "frost": "#e4f4ff", "claw": "#334155", "beak": "#94a3b8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Tall 3-plume sapphire royal head crest rooted deeply in head + crisp raptor beak ridge strictly below chin
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.sphere((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.68), 0.066, 0.068, 0.055, "ice_crest", segs=8, rings=4)
        for ang_x, tilt_y, h_c, w_c in ((0.0, 0.22, 0.44, 0.105), (0.125, 0.28, 0.36, 0.088), (-0.125, 0.28, 0.36, 0.088)):
            b = (ang_x * 0.45, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.50)
            m = (ang_x * 1.15, head_c[1] + tilt_y * 0.52, head_c[2] + head_r[2] * 0.60 + h_c * 0.55)
            t = (ang_x * 1.75, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.65 + h_c)
            curved_blade(body, b, m, t, w_c * 0.90, w_c * 1.18, 0.032, "ice_crest", "wing", up_hint=Vector((0, -1, 0)))
        sculpt_beak_ridge(body, head_c, head_r, 0.082, 0.050, "beak", drop_z=0.042, pal_under="dark")

    # Sleeker soaring avian torso + clean layered icy crystal breast plumage
    body.tag = "body"
    hip_z, top_z = 0.28, 0.67
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.14, 0.13, 0.15),
            (hip_z + 0.12, 0.01, 0.22, 0.20, 0.20),
            (hip_z + 0.26, -0.05, 0.21, 0.19, 0.18),
            (top_z, -0.09, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], lambda _k, i: "frost" if i in (0, 1, 10, 11) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.105, 0.095, head_c, (1, 1, 1), "main", pal_front="frost", head_r=head_r)
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.075, 0.49), 0.188, 0.175, 0.175, "frost", segs=12, rings=6)
        # Strictly symmetric layered frost-white chest plumage plumes
        for x_off, z_top, z_bot, y_mid, w_p in (
            (0.0, 0.59, 0.45, -0.255, 0.088),
            (0.068, 0.57, 0.43, -0.240, 0.078),
            (-0.068, 0.57, 0.43, -0.240, 0.078),
            (0.042, 0.49, 0.34, -0.255, 0.080),
            (-0.042, 0.49, 0.34, -0.255, 0.080),
            (0.106, 0.48, 0.35, -0.220, 0.072),
            (-0.106, 0.48, 0.35, -0.220, 0.072),
            (0.0, 0.41, 0.27, -0.235, 0.082),
        ):
            b = (x_off * 0.85, -0.15, z_top)
            m = (x_off * 1.05, y_mid, (z_top + z_bot) * 0.5)
            t = (x_off * 1.15, -0.18, z_bot)
            curved_blade(body, b, m, t, w_p, w_p * 1.12, 0.026, "frost", "frost", up_hint=Vector((0, -1, 0.25)))

    # Majestic sweeping layered glacial-blue multi-tiered wings seated cleanly in torso sockets
    feathers = [
        (0.14, 0.28, 0.18, -0.22, 0.16),
        (0.28, 0.38, 0.24, -0.20, 0.16),
        (0.42, 0.48, 0.28, -0.14, 0.16),
        (0.56, 0.56, 0.30, -0.08, 0.15),
        (0.70, 0.60, 0.30, 0.00, 0.14),
        (0.84, 0.58, 0.28, 0.08, 0.12),
        (0.96, 0.48, 0.24, 0.16, 0.10),
    ]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.16 * side, 0.0, 0.58), 0.068, 0.064, 0.064, "main", segs=8, rings=5)
        sh_w = (0.17, 0.0, 0.58)
        el_w = (0.48, 0.06, 0.77)
        wr_w = (0.82, 0.14, 0.92)
        tp_w = (1.16, 0.24, 1.04)
        arched_bird_wing(
            body,
            side,
            tag,
            shoulder=sh_w,
            elbow=el_w,
            wrist=wr_w,
            tip=tp_w,
            feather_specs=feathers,
            pal_covert="main",
            pal_flight="wing",
            pal_accent="frost",
        )
        # Upper covert tier of glacial-blue feathers for rich multi-tiered wing depth
        spar_c = core.catmull(
            [
                Vector((sh_w[0] * side, sh_w[1], sh_w[2])),
                Vector((el_w[0] * side, el_w[1], el_w[2])),
                Vector((wr_w[0] * side, wr_w[1], wr_w[2])),
                Vector((tp_w[0] * side, tp_w[1], tp_w[2])),
            ],
            samples=4,
        )
        for t_u, f_len, f_back, f_drop, f_w in (
            (0.18, 0.18, 0.12, -0.06, 0.11),
            (0.38, 0.24, 0.16, -0.04, 0.12),
            (0.58, 0.26, 0.16, 0.02, 0.11),
            (0.78, 0.24, 0.14, 0.08, 0.10),
        ):
            idx_c = min(len(spar_c) - 1, int(round(t_u * (len(spar_c) - 1))))
            b = spar_c[idx_c] + Vector((0.0, -0.012, 0.016))
            m = b + Vector((f_len * 0.5 * side, f_back * 0.5, f_drop * 0.5 + 0.03))
            t = b + Vector((f_len * side, f_back, f_drop + 0.04))
            curved_blade(body, b, m, t, f_w, f_w * 1.18, 0.024, "main", "frost", up_hint=Vector((0.0, 0.85, 0.52)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.11 * side, 0.0, hip_z), 0.068, 0.068, 0.066, "main", segs=8, rings=4)
        biped_leg(body, side, tag, 0.11, hip_z, 0.048, 0.028, "dark", "dark", pal_claw="claw", claw_count=3, foot_size=(0.095, 0.138, 0.044))

    # Signature long, flowing, ribbon-like sapphire streamer tail
    body.tag = "tail"
    tail_ctrl = [
        (0.0, 0.14, 0.30),
        (0.22, 0.44, 0.16),
        (0.56, 0.66, 0.18),
        (0.72, 0.46, 0.42),
        (0.56, 0.18, 0.70),
        (0.22, 0.16, 0.90),
        (-0.18, 0.36, 0.92),
        (-0.46, 0.54, 0.78),
        (-0.58, 0.48, 0.58),
    ]
    catmull_tube(
        body,
        tail_ctrl,
        [(0.125, 0.024), (0.175, 0.020), (0.190, 0.018), (0.180, 0.016), (0.160, 0.015), (0.135, 0.014), (0.105, 0.012), (0.065, 0.010), (0.018, 0.008)],
        segs=8,
        samples=3,
        pal_fn=lambda k, _i: "ice_crest" if k >= 12 else ("wing" if k >= 5 else "main"),
        cap_start="main",
        cap_end="frost",
        up_hint=Vector((0, 0, 1)),
    )

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.15, 0.30), (0.46, 0.48, 0.46)),
        ("Arm.L", "Body", (0.17, 0.0, 0.58), (0.88, 0.22, 0.92)),
        ("Arm.R", "Body", (-0.17, 0.0, 0.58), (-0.88, 0.22, 0.92)),
        ("Leg.L", "Root", (0.11, 0.0, hip_z), (0.11, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, hip_z), (-0.11, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_zapdosjoe(spec: dict):
    head_c = (0.0, -0.10, 0.80)
    head_r = (0.152, 0.146, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#d99b16", "pitch": "#111827"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Fierce spiky electric crown-tuft feathers rooted deeply in head + sharp long golden beak below chin
    body.tag = "head"
    body.sphere((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.62), 0.072, 0.074, 0.058, "main", segs=8, rings=4)
    for ang_deg, h_sp, b_sp, pal_sp in (
        (0, 0.34, 0.062, "hi"),
        (-24, 0.38, 0.062, "main"),
        (24, 0.38, 0.062, "main"),
        (-50, 0.32, 0.056, "hi"),
        (50, 0.32, 0.056, "hi"),
        (-74, 0.24, 0.048, "main"),
        (74, 0.24, 0.048, "main"),
    ):
        a = math.radians(ang_deg)
        p0 = (math.sin(a) * 0.045, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.64)
        p1 = (math.sin(a) * (0.09 + h_sp), head_c[1] + 0.17, head_c[2] + head_r[2] * 0.68 + math.cos(a) * h_sp)
        body.cone(p0, p1, b_sp, pal_sp, segs=5)
    # Secondary rear crown lightning spikes for dense 3D silhouette
    for ang_deg, h_sp in ((-16, 0.26), (16, 0.26), (0, 0.22)):
        a = math.radians(ang_deg)
        p0 = (math.sin(a) * 0.04, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.42)
        p1 = (math.sin(a) * (0.06 + h_sp * 0.8), head_c[1] + 0.24, head_c[2] + head_r[2] * 0.48 + h_sp * 0.55)
        body.cone(p0, p1, 0.046, "main", segs=5)
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.152, 0.058, "horn", drop_z=0.044, pal_under="dark")

    # Sleeker electric raptor torso + two-tiered jagged electric starburst collar ruff
    body.tag = "body"
    hip_z, top_z = 0.28, 0.67
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.14, 0.13, 0.15),
            (hip_z + 0.14, 0.01, 0.22, 0.20, 0.20),
            (hip_z + 0.28, -0.05, 0.20, 0.18, 0.18),
            (top_z, -0.09, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.105, 0.095, head_c, (1, 1, 1), "main", head_r=head_r)
    for i in range(16):
        ang = -math.pi / 2 + 2.0 * math.pi * i / 16
        p0 = Vector((math.cos(ang) * 0.11, -0.06 + math.sin(ang) * 0.095, 0.61))
        p1 = Vector((math.cos(ang) * (0.38 if i % 2 == 0 else 0.31), -0.08 + math.sin(ang) * 0.27, 0.56 if i % 2 == 0 else 0.47))
        body.cone(p0, p1, 0.054 if i % 2 == 0 else 0.044, "hi" if i % 2 == 0 else "main", segs=5)
    # Inner chest lightning-spike tier
    for x_off, z_t, y_m, z_b in ((0.0, 0.58, -0.25, 0.44), (0.08, 0.56, -0.23, 0.43), (-0.08, 0.56, -0.23, 0.43)):
        body.cone((x_off, -0.14, z_t), (x_off * 1.25, y_m, z_b), 0.044, "hi", segs=4)

    # HUGE, jagged, multi-tiered electric-yellow & jet-black lightning-bolt wings fanning wide from torso sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.16 * side, 0.0, 0.58), 0.072, 0.068, 0.068, "main", segs=8, rings=5)
        body.tag = tag
        sh = Vector((0.17 * side, 0.0, 0.58))
        el = Vector((0.52 * side, 0.06, 0.74))
        wr = Vector((0.92 * side, 0.14, 0.89))
        tp = Vector((1.34 * side, 0.24, 1.02))
        body.sphere(sh, 0.060, 0.058, 0.056, "main", segs=8, rings=5)
        catmull_tube(
            body,
            [sh, el, wr, tp],
            [(0.054, 0.048), (0.044, 0.038), (0.034, 0.028), (0.014, 0.014)],
            segs=7,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        spar = core.catmull([sh, el, wr, tp], samples=4)
        # Tier 1 (lower/rear): jet-black jagged lightning-bolt primary feathers
        for t_u, dx_f, dy_f, dz_f, rad_f in (
            (0.14, 0.36, 0.22, -0.38, 0.135),
            (0.28, 0.48, 0.25, -0.32, 0.140),
            (0.42, 0.58, 0.27, -0.22, 0.142),
            (0.56, 0.66, 0.28, -0.10, 0.138),
            (0.70, 0.72, 0.28, 0.04, 0.130),
            (0.84, 0.74, 0.26, 0.16, 0.118),
            (0.96, 0.64, 0.22, 0.24, 0.095),
        ):
            idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
            b = spar[idx] + Vector((0.0, 0.042, -0.042))
            tip = b + Vector((dx_f * side, dy_f, dz_f))
            body.cone(b, tip, (rad_f, 0.032), "pitch", segs=4)
        # Tier 2 (mid): electric-yellow jagged lightning-bolt primary feathers
        for t_u, dx_f, dy_f, dz_f, rad_f in (
            (0.12, 0.32, 0.18, -0.30, 0.128),
            (0.26, 0.44, 0.21, -0.22, 0.134),
            (0.40, 0.54, 0.23, -0.12, 0.136),
            (0.54, 0.62, 0.24, 0.00, 0.132),
            (0.68, 0.68, 0.24, 0.12, 0.124),
            (0.82, 0.70, 0.22, 0.24, 0.112),
            (0.98, 0.56, 0.18, 0.32, 0.090),
        ):
            idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
            b = spar[idx]
            tip = b + Vector((dx_f * side, dy_f, dz_f))
            body.cone(b, tip, (rad_f, 0.032), "main", segs=4)
        # Tier 3 (upper covert): crisp bright-gold jagged covert spikes
        for t_u, dx_f, dy_f, dz_f in (
            (0.18, 0.20, 0.10, -0.12),
            (0.36, 0.26, 0.12, -0.05),
            (0.54, 0.28, 0.13, 0.04),
            (0.72, 0.26, 0.12, 0.12),
            (0.88, 0.22, 0.10, 0.18),
        ):
            idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
            b = spar[idx] + Vector((0.0, -0.015, 0.022))
            tip = b + Vector((dx_f * side, dy_f, dz_f))
            body.cone(b, tip, (0.095, 0.024), "hi", segs=4)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.115 * side, 0.0, hip_z), 0.072, 0.072, 0.068, "main", segs=8, rings=4)
        biped_leg(body, side, tag, 0.115, hip_z, 0.050, 0.030, "horn", "horn", pal_claw="dark", claw_count=3, foot_size=(0.105, 0.148, 0.044))

    # Jagged layered lightning tail feathers
    body.tag = "tail"
    body.sphere((0.0, 0.15, 0.31), 0.064, 0.060, 0.056, "main", segs=8, rings=4)
    for ang_deg, len_t, pal_t, z_off in (
        (-44, 0.46, "main", 0.04),
        (-28, 0.56, "pitch", -0.02),
        (-12, 0.60, "main", 0.05),
        (0, 0.58, "hi", 0.08),
        (12, 0.60, "main", 0.05),
        (28, 0.56, "pitch", -0.02),
        (44, 0.46, "main", 0.04),
    ):
        a = math.radians(ang_deg)
        p0 = (math.sin(a) * 0.05, 0.15, 0.31)
        p1 = (math.sin(a) * 0.32, 0.15 + math.cos(a) * len_t, 0.36 + z_off + abs(ang_deg) * 0.002)
        body.cone(p0, p1, (0.068, 0.028), pal_t, segs=4)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.32), (0.0, 0.62, 0.38)),
        ("Arm.L", "Body", (0.17, 0.0, 0.58), (1.08, 0.20, 0.90)),
        ("Arm.R", "Body", (-0.17, 0.0, 0.58), (-1.08, 0.20, 0.90)),
        ("Leg.L", "Root", (0.115, 0.0, hip_z), (0.115, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.115, 0.0, hip_z), (-0.115, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_moltresjoe(spec: dict):
    head_c = (0.0, -0.10, 0.80)
    head_r = (0.150, 0.145, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"flame": "#e03e1a", "flame_in": "#fbbf24", "claw": "#b45309"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    _register_fx("flame", "Tail", (0.0, 0.16, 0.31), (0.0, 0.68, 0.52))

    # Dramatic swept blazing orange-and-gold flame head crest rooted deeply in head + slender beak below chin
    body.tag = "head"
    with mat_slot(body, "emissive"):
        body.sphere((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.66), 0.068, 0.072, 0.056, "flame", segs=8, rings=4)
        for dx, tilt_y, h_f, w_f, p_top, p_bot in (
            (0.0, 0.32, 0.46, 0.108, "flame", "flame_in"),
            (0.068, 0.34, 0.36, 0.086, "flame_in", "flame"),
            (-0.068, 0.34, 0.36, 0.086, "flame_in", "flame"),
            (0.122, 0.36, 0.26, 0.070, "flame", "flame_in"),
            (-0.122, 0.36, 0.26, 0.070, "flame", "flame_in"),
        ):
            curved_blade(
                body,
                (dx * 0.45, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.50),
                (dx * 1.10, head_c[1] + tilt_y * 0.52, head_c[2] + head_r[2] * 0.58 + h_f * 0.56),
                (dx * 1.55, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.64 + h_f),
                w_f * 0.90,
                w_f * 1.14,
                0.030,
                p_top,
                p_bot,
                up_hint=Vector((0, -1, 0)),
            )
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.132, 0.046, "horn", drop_z=0.042, pal_under="dark")

    # Sleek golden-ochre heron body
    body.tag = "body"
    hip_z, top_z = 0.28, 0.67
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.14, 0.13, 0.15),
            (hip_z + 0.14, 0.01, 0.21, 0.19, 0.19),
            (hip_z + 0.28, -0.05, 0.18, 0.17, 0.18),
            (top_z, -0.09, 0.105, 0.095, 0.105),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.10, 0.09, head_c, (1, 1, 1), "main", head_r=head_r)

    # HUGE multi-layered fiery flame-feathered wings fanning wide from torso sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((0.16 * side, 0.0, 0.58))
        body.sphere(sh, 0.068, 0.064, 0.064, "main", segs=8, rings=5)
        body.tag = tag
        el = Vector((0.52 * side, 0.06, 0.76))
        wr = Vector((0.88 * side, 0.14, 0.92))
        tp = Vector((1.28 * side, 0.24, 1.08))
        body.sphere(sh, 0.054, 0.052, 0.050, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr, tp], [(0.048, 0.042), (0.038, 0.032), (0.030, 0.026), (0.014, 0.014)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="flame")
        spar = core.catmull([sh, el, wr, tp], samples=4)
        with mat_slot(body, "emissive"):
            # Primary outer sweeping flame feathers
            for t_u, fl, fb, fd, fw in (
                (0.10, 0.24, 0.22, -0.22, 0.18),
                (0.22, 0.34, 0.28, -0.18, 0.20),
                (0.36, 0.44, 0.32, -0.10, 0.21),
                (0.50, 0.52, 0.34, 0.00, 0.21),
                (0.64, 0.56, 0.32, 0.10, 0.20),
                (0.78, 0.56, 0.30, 0.20, 0.18),
                (0.90, 0.50, 0.26, 0.28, 0.15),
                (0.98, 0.42, 0.22, 0.34, 0.12),
            ):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx]
                m = b + Vector((fl * 0.52 * side, fb * 0.52, fd * 0.42 + 0.06))
                t = b + Vector((fl * side, fb, fd + 0.10))
                curved_blade(body, b, m, t, fw * 1.16, fw * 1.42, 0.034, "flame", "flame_in", up_hint=Vector((0.0, 0.88, 0.42)))
            # Mid-layer bright gold-orange flame tongues
            for t_u, fl, fb, fd, fw in (
                (0.18, 0.18, 0.12, 0.24, 0.12),
                (0.34, 0.22, 0.14, 0.30, 0.14),
                (0.52, 0.24, 0.14, 0.34, 0.14),
                (0.68, 0.24, 0.14, 0.34, 0.13),
                (0.84, 0.22, 0.12, 0.28, 0.12),
                (0.94, 0.18, 0.10, 0.22, 0.10),
            ):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.012, 0.016))
                m = b + Vector((fl * 0.5 * side, fb * 0.5, fd * 0.55))
                t = b + Vector((fl * side, fb, fd))
                curved_blade(body, b, m, t, fw, fw * 1.24, 0.028, "flame_in", "flame", up_hint=Vector((0.0, -0.8, 0.6)))
        # Upper covert feathers bridging golden shoulder into flame wing
        for t_u, fl, fb, fd, fw in (
            (0.14, 0.18, 0.12, -0.04, 0.11),
            (0.36, 0.24, 0.16, 0.02, 0.12),
            (0.58, 0.24, 0.16, 0.08, 0.11),
        ):
            idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
            b = spar[idx] + Vector((0.0, -0.01, 0.022))
            m = b + Vector((fl * 0.5 * side, fb * 0.5, fd * 0.5 + 0.04))
            t = b + Vector((fl * side, fb, fd + 0.06))
            curved_blade(body, b, m, t, fw, fw * 1.15, 0.024, "main", "flame", up_hint=Vector((0.0, 0.85, 0.5)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.105 * side, 0.0, hip_z), 0.066, 0.066, 0.064, "main", segs=8, rings=4)
        biped_leg(body, side, tag, 0.105, hip_z, 0.046, 0.028, "horn", "horn", pal_claw="claw", claw_count=3, foot_size=(0.095, 0.135, 0.042))

    # Flowing blazing phoenix flame-tail with layered undulating fire plumes
    body.tag = "tail"
    with mat_slot(body, "emissive"):
        for dx, dz_off, len_f, w_f, b_tag, p_top, p_bot in (
            (0.0, 0.10, 0.96, 0.22, "fx_a", "flame", "flame_in"),
            (0.18, 0.16, 0.86, 0.19, "fx_b", "flame", "flame_in"),
            (-0.18, 0.16, 0.86, 0.19, "fx_a", "flame", "flame_in"),
            (0.08, 0.24, 0.68, 0.15, "fx_b", "flame_in", "flame"),
            (-0.08, 0.24, 0.68, 0.15, "fx_a", "flame_in", "flame"),
            (0.11, -0.02, 0.64, 0.16, "tail", "flame", "flame_in"),
            (-0.11, -0.02, 0.64, 0.16, "tail", "flame", "flame_in"),
        ):
            body.tag = b_tag
            b = Vector((dx * 0.35, 0.16, 0.31))
            m = Vector((dx * 1.15, 0.16 + len_f * 0.50, 0.36 + dz_off + 0.16))
            t = Vector((dx * 1.70, 0.16 + len_f, 0.52 + dz_off * 2.0))
            curved_blade(body, b, m, t, w_f * 1.15, w_f * 1.40, 0.034, p_top, p_bot, up_hint=Vector((0.55 if dx >= 0 else -0.55, 0.2, 0.8)))

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.31), (0.0, 0.66, 0.48)),
        ("Arm.L", "Body", (0.16, 0.0, 0.58), (0.94, 0.22, 0.90)),
        ("Arm.R", "Body", (-0.16, 0.0, 0.58), (-0.94, 0.22, 0.90)),
        ("Leg.L", "Root", (0.105, 0.0, hip_z), (0.105, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.0, hip_z), (-0.105, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_aerodactyljoe(spec: dict):
    head_c = (0.0, -0.24, 0.73)
    head_r = (0.150, 0.165, 0.125)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#ece6dc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
    )
    # Dramatic angular crested dino-skull & twin swept horns rooted deeply in head + brow ridges
    body.tag = "head"
    hy, hz = head_c[1], head_c[2]
    for side in (1, -1):
        curved_blade(
            body,
            (0.068 * side, hy - 0.02, hz + head_r[2] * 0.32),
            (0.128 * side, hy + 0.24, hz + head_r[2] * 0.68 + 0.08),
            (0.185 * side, hy + 0.54, hz + head_r[2] * 0.72 + 0.14),
            0.078,
            0.062,
            0.026,
            "main",
            "dark",
            up_hint=Vector((0, -0.35, 0.94)),
        )
        # Angular prehistoric brow ridge above Joe's face (strictly clear of face)
        curved_blade(
            body,
            (0.022 * side, hy - head_r[1] * 0.80, hz + head_r[2] * 0.60),
            (0.078 * side, hy - head_r[1] * 0.62, hz + head_r[2] * 0.76),
            (0.118 * side, hy - head_r[1] * 0.18, hz + head_r[2] * 0.70),
            0.036,
            0.028,
            0.016,
            "dark",
            "main",
            up_hint=Vector((0, -0.3, 0.95)),
        )
    curved_blade(
        body,
        (0.0, hy + 0.02, hz + head_r[2] * 0.55),
        (0.0, hy + 0.24, hz + head_r[2] * 0.84 + 0.06),
        (0.0, hy + 0.44, hz + head_r[2] * 0.78 + 0.08),
        0.056,
        0.044,
        0.022,
        "dark",
        "main",
        up_hint=Vector((0, -0.3, 0.95)),
    )
    # Long jagged toothy prehistoric pterosaur jaw/snout strictly below Joe's chin (zero face clip)
    jaw_rings = [
        [
            Vector((-0.102, hy - 0.05, hz - 0.056)),
            Vector((0.102, hy - 0.05, hz - 0.056)),
            Vector((0.110, hy - 0.04, hz - 0.108)),
            Vector((0.0, hy - 0.04, hz - 0.150)),
            Vector((-0.110, hy - 0.04, hz - 0.108)),
        ],
        [
            Vector((-0.078, hy - 0.21, hz - 0.068)),
            Vector((0.078, hy - 0.21, hz - 0.068)),
            Vector((0.084, hy - 0.20, hz - 0.118)),
            Vector((0.0, hy - 0.20, hz - 0.148)),
            Vector((-0.084, hy - 0.20, hz - 0.118)),
        ],
        [
            Vector((-0.048, hy - 0.37, hz - 0.080)),
            Vector((0.048, hy - 0.37, hz - 0.080)),
            Vector((0.052, hy - 0.36, hz - 0.118)),
            Vector((0.0, hy - 0.36, hz - 0.136)),
            Vector((-0.052, hy - 0.36, hz - 0.118)),
        ],
        [
            Vector((-0.016, hy - 0.52, hz - 0.092)),
            Vector((0.016, hy - 0.52, hz - 0.092)),
            Vector((0.018, hy - 0.51, hz - 0.114)),
            Vector((0.0, hy - 0.51, hz - 0.124)),
            Vector((-0.018, hy - 0.51, hz - 0.114)),
        ],
    ]
    body.loft(jaw_rings, lambda k, i: "dark" if i in (2, 3, 4) else "main", cap_start="main", cap_end="main")
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            for dy_t, dx_t, h_t in ((0.13, 0.072, 0.036), (0.23, 0.056, 0.036), (0.33, 0.040, 0.032), (0.43, 0.024, 0.026)):
                body.cone((dx_t * side, hy - dy_t, hz - 0.074), (dx_t * 0.92 * side, hy - dy_t - 0.014, hz - 0.074 + h_t), 0.013, "claw", segs=4)

    # Stronger muscular forward-leaning lavender dinosaur torso
    body.tag = "body"
    hip_z, top_z = 0.25, 0.62
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.11, 0.145, 0.135, 0.155),
            (hip_z + 0.12, 0.02, 0.215, 0.195, 0.205),
            (hip_z + 0.25, -0.09, 0.205, 0.190, 0.185),
            (top_z, -0.18, 0.112, 0.105, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.17, top_z - 0.02), 0.105, 0.100, head_c, (1, 1, 1), "main", head_r=head_r)

    # Huge wide angular violet-membrane pterosaur wings with wing-claws cleanly seated in torso sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.155 * side, -0.05, 0.54), 0.068, 0.068, 0.068, "dark", segs=8, rings=5)
        bat_wing(
            body,
            side,
            tag,
            shoulder=(0.16, -0.05, 0.54),
            elbow=(0.58, 0.05, 0.88),
            tip=(1.56, 0.24, 1.16),
            bottom_pts=[
                (1.26, 0.26, 0.72),
                (1.06, 0.26, 0.40),
                (0.82, 0.22, 0.54),
                (0.62, 0.18, 0.32),
                (0.41, 0.14, 0.46),
                (0.23, 0.08, 0.28),
            ],
            pal_strut="main",
            pal_mem="wing",
            pal_mem_back="dark",
            thumb_claw=True,
        )

    # Muscular dinosaur thighs + clawed 3-toed hind legs
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.125 * side, 0.04, hip_z + 0.02), 0.086, 0.095, 0.092, "main", segs=8, rings=5)
        biped_leg(body, side, tag, 0.135, hip_z, 0.062, 0.034, "main", "dark", pal_claw="claw", claw_count=3, foot_size=(0.115, 0.160, 0.048))

    # Long sweeping dinosaur tail with bold barbed arrow-tip readable in 3/4 view
    body.tag = "tail"
    t_pts = [(0.0, 0.17, 0.27), (0.0, 0.50, 0.23), (0.0, 0.86, 0.36), (0.0, 1.16, 0.60)]
    catmull_tube(body, t_pts, [(0.072, 0.068), (0.050, 0.048), (0.035, 0.033), (0.022, 0.022)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
    body.bevel_plate(
        [(0.0, 1.08, 0.55), (0.28, 1.02, 0.48), (0.0, 1.44, 0.78), (-0.28, 1.02, 0.48)],
        0.040,
        "main",
        "dark",
        "dark",
        bevel=0.18,
    )

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.18, top_z)),
        ("Head", "Body", (0.0, -0.18, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.27), (0.0, 1.04, 0.54)),
        ("Arm.L", "Body", (0.16, -0.05, 0.54), (1.22, 0.24, 1.00)),
        ("Arm.R", "Body", (-0.16, -0.05, 0.54), (-1.22, 0.24, 1.00)),
        ("Leg.L", "Root", (0.13, 0.0, hip_z), (0.13, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.0, hip_z), (-0.13, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_farfetchdjoe(spec: dict):
    head_c = (0.0, -0.09, 0.66)
    head_r = (0.154, 0.148, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f59e0b", "leaf": "#65a30d", "vmark": "#1a1a20"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # Bold black V-crest mark cleanly above Joe's eyes + 3-feather duck crest + amber duck bill below chin
    body.tag = "head"
    for side in (1, -1):
        v_b = Vector((0.0, head_c[1] - head_r[1] * 0.96, head_c[2] + head_r[2] * 0.42))
        v_m = Vector((0.040 * side, head_c[1] - head_r[1] * 0.86, head_c[2] + head_r[2] * 0.66))
        v_t = Vector((0.078 * side, head_c[1] - head_r[1] * 0.62, head_c[2] + head_r[2] * 0.88))
        catmull_tube(body, [v_b, v_m, v_t], [(0.015, 0.012), (0.015, 0.012), (0.011, 0.009)], segs=6, samples=1, pal_fn="vmark", cap_start="vmark", cap_end="vmark")
    for dx, tilt_y, h_c in ((0.0, 0.10, 0.195), (0.042, 0.14, 0.165), (-0.042, 0.14, 0.165)):
        curved_blade(body, (dx * 0.55, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.62), (dx, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.78 + h_c * 0.55), (dx * 1.2, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.78 + h_c), 0.034, 0.040, 0.018, "main", "dark")
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.098, 0.082, "horn", drop_z=0.018)

    # Plumper wild-duck oval torso with wider crisp cream belly
    body.tag = "body"
    hip_z, top_z = 0.20, 0.54
    segs = 14
    duck_sec = core.Sec(
        [
            (hip_z - 0.03, 0.05, 0.175, 0.165, 0.185),
            (hip_z + 0.11, 0.01, 0.255, 0.245, 0.245),
            (hip_z + 0.24, -0.04, 0.215, 0.205, 0.205),
            (top_z, -0.08, 0.115, 0.108, 0.115),
        ],
        pf=0.90,
        pb=1.0,
    )
    front_i = {0, 1, 12, 13}
    body.loft([duck_sec.ring(z, segs) for z in duck_sec.z], lambda k, i: "hi" if (i in front_i and k >= 0) else "main", cap_start="hi", cap_end="main")
    neck_bridge(body, (0.0, -0.07, top_z - 0.02), 0.108, 0.102, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Swept layered duck wing-arms (left wing clasping thicker detailed green-and-white leek stalk)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.205 * side, -0.02, 0.46))
        el = Vector((0.30 * side, -0.07, 0.40))
        wr = Vector((0.26 * side, -0.18, 0.35))
        body.sphere(sh, 0.048, 0.048, 0.044, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.046, 0.036), (0.044, 0.032), (0.036, 0.026)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        for f_off, fl in ((0.0, 0.165), (0.046, 0.145), (-0.046, 0.145)):
            curved_blade(body, el + Vector((0, 0, f_off * 0.4)), el + Vector((0.06 * side, 0.04, f_off - 0.02)), el + Vector((fl * 0.55 * side, 0.12, f_off - 0.05)), 0.058, 0.068, 0.024, "main", "dark", up_hint=Vector((0.0, 0.90, 0.40)))

    # Thicker detailed spring-onion leek tucked cleanly under left wing (white bulb base -> green stalk -> broad twin blades)
    body.tag = "arm_l"
    stalk_b = Vector((0.23, -0.15, 0.12))
    stalk_m = Vector((0.27, -0.18, 0.37))
    stalk_t = Vector((0.34, -0.22, 0.62))
    body.sphere(stalk_b + Vector((0.0, 0.0, 0.02)), 0.044, 0.044, 0.052, "hi", segs=8, rings=5)
    catmull_tube(
        body,
        [stalk_b, stalk_m, stalk_t],
        [(0.040, 0.040), (0.036, 0.036), (0.033, 0.033)],
        segs=8,
        samples=2,
        pal_fn=lambda k, _i: "hi" if k <= 1 else "leaf",
        cap_start="hi",
        cap_end="leaf",
    )
    with mat_slot(body, "matte"):
        for dx_l, dz_l, w_l in ((-0.065, 0.27, 0.068), (0.015, 0.31, 0.074), (0.095, 0.26, 0.064)):
            curved_blade(body, stalk_t - Vector((0, 0, 0.05)), stalk_t + Vector((dx_l * 0.6, -0.02, dz_l * 0.5)), stalk_t + Vector((dx_l, -0.04, dz_l)), w_l * 0.78, w_l, 0.022, "leaf", "leaf", up_hint=Vector((0.0, 0.90, 0.40)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.11 * side
        body.limb([((lx * 0.9, 0.0, hip_z), 0.038, 0.038), ((lx, 0.00, 0.015), 0.026, 0.026)], "horn", segs=7, cap_start="horn", cap_end="horn")
        body.sphere((lx, 0.00, 0.028), 0.032, 0.034, 0.028, "horn", segs=8, rings=5)
        body.bevel_plate([(lx - 0.024, 0.042, 0.0), (lx + 0.024, 0.042, 0.0), (lx + 0.072, -0.105, 0.0), (lx, -0.135, 0.0), (lx - 0.072, -0.105, 0.0)], (0.0, 0.0, 0.034), "horn", "horn", "horn", bevel=0.22)

    body.tag = "tail"
    for dx, dz_t in ((0.0, 0.04), (0.055, 0.01), (-0.055, 0.01)):
        curved_blade(body, (dx * 0.4, 0.18, 0.22), (dx, 0.30, 0.25 + dz_t), (dx * 1.4, 0.40, 0.28 + dz_t), 0.042, 0.048, 0.018, "main", "dark")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.22), (0.0, 0.40, 0.28)),
        ("Arm.L", "Body", (0.20, -0.02, 0.46), (0.28, -0.19, 0.40)),
        ("Arm.R", "Body", (-0.20, -0.02, 0.46), (-0.28, -0.19, 0.40)),
        ("Leg.L", "Root", (0.11, 0.0, hip_z), (0.11, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, hip_z), (-0.11, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_gyaradosjoe(spec: dict):
    head_c = (0.0, -0.16, 1.02)
    head_r = (0.186, 0.176, 0.146)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crest": "#1e56b8", "crimson": "#d92b3a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # HUGE dramatic 3-point royal-blue head crest + swept dragon brow/cheek fins + long sweeping golden-cream & blue barbels
    body.tag = "head"
    for dx, dz_off, dy_off, w0, w1 in (
        (0.0, 0.44, 0.22, 0.080, 0.098),
        (0.195, 0.34, 0.22, 0.068, 0.084),
        (-0.195, 0.34, 0.22, 0.068, 0.084),
    ):
        curved_blade(
            body,
            (dx * 0.36, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.68),
            (dx * 0.92, head_c[1] + dy_off * 0.55, head_c[2] + head_r[2] * 0.74 + dz_off * 0.56),
            (dx * 1.42, head_c[1] + dy_off, head_c[2] + head_r[2] * 0.76 + dz_off),
            w0,
            w1,
            0.026,
            "crest",
            "dark",
        )

    # Swept sculpted fierce dragon brow plates & crimson-rimmed wide armored jaw (strictly below chin, zero face clip!)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Fierce swept upper brow horn-ridge
            curved_blade(
                body,
                (0.05 * side, head_c[1] - head_r[1] * 0.72, head_c[2] + head_r[2] * 0.44),
                (0.15 * side, head_c[1] - head_r[1] * 0.60, head_c[2] + head_r[2] * 0.80),
                (0.26 * side, head_c[1] - 0.01, head_c[2] + head_r[2] * 1.12),
                0.048,
                0.062,
                0.026,
                "dark",
                "crest",
                up_hint=Vector((0, -1, 0.3)),
            )
            # Swept-back fanned cheek fins
            for f_dz, f_span in ((-0.02, 0.42), (0.06, 0.46)):
                curved_blade(
                    body,
                    (0.158 * side, head_c[1] + 0.02, head_c[2] + f_dz),
                    (0.30 * side, head_c[1] + 0.12, head_c[2] + f_dz + 0.05),
                    (f_span * side, head_c[1] + 0.26, head_c[2] + f_dz + 0.10),
                    0.058,
                    0.078,
                    0.018,
                    "hi",
                    "crest",
                    up_hint=Vector((0, 1, 0)),
                )

        # Wide armored lower dragon jaw with fierce crimson inner-mouth rim & cream under-jaw (strictly below chin)
        jaw_arc = [
            (0.165, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.66),
            (0.130, head_c[1] - 0.13, head_c[2] - head_r[2] * 0.92),
            (0.000, head_c[1] - 0.20, head_c[2] - head_r[2] * 1.04),
            (-0.130, head_c[1] - 0.13, head_c[2] - head_r[2] * 0.92),
            (-0.165, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.66),
        ]
        catmull_tube(
            body,
            jaw_arc,
            [(0.048, 0.042), (0.052, 0.040), (0.050, 0.036), (0.052, 0.040), (0.048, 0.042)],
            segs=8,
            samples=2,
            pal_fn=lambda k, i: "crimson" if i in (0, 1, 7) else ("hi" if (2 <= k <= 6 and i in (3, 4, 5)) else "main"),
            cap_start="main",
            cap_end="main",
            up_hint=Vector((0, 0, 1)),
        )
        # Crimson armored cheek-jaw side plates
        for side in (1, -1):
            curved_blade(
                body,
                (0.140 * side, head_c[1] + 0.01, head_c[2] - head_r[2] * 0.56),
                (0.155 * side, head_c[1] - 0.09, head_c[2] - head_r[2] * 0.72),
                (0.110 * side, head_c[1] - 0.16, head_c[2] - head_r[2] * 0.88),
                0.034,
                0.042,
                0.018,
                "crimson",
                "dark",
                up_hint=Vector((side, 0, 0.4)),
            )
        # Ivory fangs at lower jaw corners + long sweeping golden-cream & blue barbels/whiskers
        for side in (1, -1):
            with mat_slot(body, "gloss"):
                body.cone((0.105 * side, head_c[1] - 0.14, head_c[2] - head_r[2] * 0.82), (0.110 * side, head_c[1] - 0.16, head_c[2] - head_r[2] * 0.30), 0.022, "horn", segs=6)
                body.cone((0.052 * side, head_c[1] - 0.18, head_c[2] - head_r[2] * 0.94), (0.054 * side, head_c[1] - 0.19, head_c[2] - head_r[2] * 0.56), 0.015, "horn", segs=5)
            catmull_tube(
                body,
                [
                    (0.148 * side, head_c[1] - 0.09, head_c[2] - head_r[2] * 0.78),
                    (0.31 * side, head_c[1] - 0.22, head_c[2] - 0.16),
                    (0.45 * side, head_c[1] - 0.14, head_c[2] - 0.40),
                    (0.35 * side, head_c[1] - 0.06, head_c[2] - 0.62),
                    (0.22 * side, head_c[1] - 0.16, head_c[2] - 0.58),
                ],
                [(0.028, 0.028), (0.022, 0.022), (0.016, 0.016), (0.011, 0.011), (0.005, 0.005)],
                segs=6,
                samples=2,
                pal_fn=lambda k, _i: "main" if k <= 2 else "hi",
                cap_start="main",
                cap_end="hi",
            )

    # Thick powerful undulating armored serpentine coils with segmented cream underbelly plates
    z_c = 0.14
    ctrl = [
        (0.52, 0.74, z_c + 0.09),
        (0.44, 0.42, z_c + 0.01),
        (0.16, 0.16, z_c),
        (-0.24, 0.24, z_c + 0.02),
        (-0.28, 0.58, z_c + 0.09),
        (0.02, 0.64, 0.36),
        (0.05, 0.38, 0.56),
        (0.00, 0.14, 0.74),
        (0.00, -0.04, 0.86),
        (0.00, -0.14, 0.94),
    ]
    rads = [
        (0.052, 0.052),
        (0.118, 0.115),
        (0.156, 0.148),
        (0.172, 0.160),
        (0.176, 0.164),
        (0.168, 0.156),
        (0.156, 0.145),
        (0.140, 0.132),
        (0.122, 0.116),
        (0.102, 0.098),
    ]
    belly_dir = Vector((0.0, -0.82, -0.57)).normalized()

    # Segmented cream underbelly scute plates integrated cleanly along chest & coils
    def gyar_scute_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_dir) > 0.20 or (center.z > 0.44 and nrm.y < -0.32):
            return "dark" if (k % 3 == 0 and nrm.dot(belly_dir) < 0.35) else "hi"
        return "main"

    pts, tans = catmull_tube(
        body,
        ctrl,
        rads,
        segs=14,
        samples=3,
        tag_fn=lambda t: "tail" if t < 0.36 else "body",
        cap_start="dark",
        cap_end="main",
        pal_pos_fn=gyar_scute_pal,
    )

    # Crisp white dorsal fin-plates strictly along +Y/+Z outer spine (deeply seated into spine, clear of lower coils)
    for idx in (8, 12, 16, 20, 24):
        if idx < len(pts) - 1:
            body.tag = "tail" if idx < 11 else "body"
            p = pts[idx]
            for dz_b, len_b in ((0.0, 0.40), (0.09, 0.30)):
                curved_blade(
                    body,
                    (p.x, p.y + 0.07, p.z + 0.03 + dz_b * 0.4),
                    (p.x, p.y + 0.27, p.z + 0.15 + dz_b),
                    (p.x, p.y + len_b + 0.09, p.z + 0.28 + dz_b * 1.3),
                    0.078,
                    0.104,
                    0.020,
                    "horn",
                    "dark",
                    up_hint=Vector((1, 0, 0)),
                )

    # Broad flaring royal-blue sea-dragon tail fin at tail tip
    body.tag = "tail"
    t0 = Vector(ctrl[0])
    for dz_f, dy_f, w_f in ((0.16, 0.24, 0.075), (0.05, 0.32, 0.092), (-0.05, 0.32, 0.092), (-0.15, 0.24, 0.075)):
        curved_blade(body, t0 - Vector((0.03, 0.02, 0.0)), t0 + Vector((0.12, dy_f * 0.55, dz_f * 0.55)), t0 + Vector((0.24, dy_f, dz_f)), w_f, w_f * 1.32, 0.018, "crest", "hi")

    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.36)
    p_seam = tuple(pts[seam_i])
    w_seam = _curve_arc_weight_fn(pts, seam_i, half_w=0.22, b_lo="Tail", b_hi="Body")

    bones = [
        ("Root", None, (0.0, 0.30, z_c), (0.02, 0.20, 0.36)),
        ("Body", "Root", p_seam, (0.0, -0.14, 0.92)),
        ("Head", "Body", (0.0, -0.14, 0.92), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.14, 0.0, 0.65), (0.28, -0.05, 0.62)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.65), (-0.28, -0.05, 0.62)),
        ("Leg.L", "Root", (0.22, 0.24, z_c), (0.22, 0.24, 0.02)),
        ("Leg.R", "Root", (-0.22, 0.24, z_c), (-0.22, 0.24, 0.02)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="serpent",
        face_target=head_c,
        weight_overrides={"body": w_seam, "tail": w_seam},
    )


def build_dratinijoe(spec: dict):
    head_c = (0.0, -0.09, 0.80)
    head_r = (0.156, 0.150, 0.134)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Larger swept white cheek wing-fins + subtle rounded snout below chin + white forehead pearl
    body.tag = "head"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.56, head_c[2] - head_r[2] * 0.74), 0.068, 0.044, 0.026, "hi", segs=10, rings=6)
    body.sphere((0.0, head_c[1] - head_r[1] * 0.78, head_c[2] + head_r[2] * 0.78), 0.024, 0.017, 0.024, "hi", segs=8, rings=5)
    for side in (1, -1):
        body.sphere((0.130 * side, head_c[1] + 0.02, head_c[2] + 0.01), 0.036, 0.032, 0.044, "hi", segs=8, rings=5)
        for idx, (dz, span, tilt_y) in enumerate(((0.058, 0.27, 0.08), (-0.002, 0.205, 0.09), (-0.056, 0.145, 0.09))):
            curved_blade(body, (0.128 * side, head_c[1] + 0.02, head_c[2] + dz), ((0.145 + span * 0.55) * side, head_c[1] + tilt_y * 0.6, head_c[2] + dz + 0.07), ((0.145 + span) * side, head_c[1] + tilt_y + 0.02, head_c[2] + dz + 0.10 - idx * 0.014), 0.054, 0.070, 0.016, "hi", "hi", up_hint=Vector((0, 1, 0)))

    # Graceful S-coiled serpentine sky-blue dragon resting in a broad ground coil with continuous white underbelly
    z_c = 0.098
    ctrl = [
        (0.28, 0.52, z_c + 0.02),
        (0.32, 0.20, z_c),
        (0.06, -0.02, z_c),
        (-0.24, 0.10, z_c + 0.01),
        (-0.24, 0.42, z_c + 0.03),
        (-0.02, 0.44, 0.22),
        (0.00, 0.24, 0.42),
        (0.00, 0.04, 0.58),
        (0.00, -0.06, 0.72),
    ]
    rads = [0.022, 0.064, 0.094, 0.104, 0.104, 0.100, 0.092, 0.082, 0.072]

    def drat_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        t_up = core.smooth(0.16, 0.44, center.z)
        b_dir = Vector((0.0, -0.56 - 0.44 * t_up, -0.83 * (1.0 - t_up))).normalized()
        if nrm.dot(b_dir) > 0.30:
            return "hi"
        return "main"

    pts, _ = catmull_tube(body, ctrl, rads, segs=12, samples=4, tag_fn=lambda t: "tail" if t < 0.36 else "body", cap_start="main", cap_end="main", pal_pos_fn=drat_pal)
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.36)
    p_seam = tuple(pts[seam_i])
    w_seam = _curve_arc_weight_fn(pts, seam_i, half_w=0.18, b_lo="Tail", b_hi="Body")

    bones = [
        ("Root", None, (0.0, 0.18, z_c), (0.0, 0.18, 0.26)),
        ("Body", "Root", p_seam, (0.0, -0.06, 0.72)),
        ("Head", "Body", (0.0, -0.06, 0.72), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.10, 0.0, 0.50), (0.20, -0.04, 0.48)),
        ("Arm.R", "Body", (-0.10, 0.0, 0.50), (-0.20, -0.04, 0.48)),
        ("Leg.L", "Root", (0.16, 0.12, z_c), (0.16, 0.12, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.12, z_c), (-0.16, 0.12, 0.02)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="serpent",
        face_target=head_c,
        weight_overrides={"body": w_seam, "tail": w_seam},
    )


def build_dragonairjoe(spec: dict):
    head_c = (0.0, -0.09, 0.98)
    head_r = (0.150, 0.144, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"orb": "#2b6ed8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )

    # Ivory forehead horn + subtle rounded snout below chin + sweeping feathered angelic wing-ears
    body.tag = "head"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.54, head_c[2] - head_r[2] * 0.76), 0.060, 0.042, 0.025, "hi", segs=10, rings=6)
    body.sphere((0.0, head_c[1] - 0.052, head_c[2] + head_r[2] * 0.70), 0.032, 0.032, 0.016, "hi", segs=8, rings=4)
    with mat_slot(body, "gloss"):
        body.cone((0.0, head_c[1] - 0.048, head_c[2] + head_r[2] * 0.70), (0.0, head_c[1] - 0.145, head_c[2] + head_r[2] * 0.70 + 0.20), 0.027, "horn", segs=8)
    for side in (1, -1):
        body.sphere((0.114 * side, head_c[1] + 0.02, head_c[2] + 0.02), 0.042, 0.036, 0.052, "hi", segs=9, rings=5)
        for idx, (dz, span, tilt_y, w0, w1) in enumerate((
            (0.115, 0.43, 0.10, 0.064, 0.088),
            (0.038, 0.34, 0.11, 0.062, 0.084),
            (-0.032, 0.25, 0.11, 0.054, 0.072),
            (-0.090, 0.16, 0.10, 0.042, 0.054),
        )):
            curved_blade(
                body,
                (0.114 * side, head_c[1] + 0.02, head_c[2] + dz),
                ((0.142 + span * 0.55) * side, head_c[1] + tilt_y * 0.6, head_c[2] + dz + 0.095),
                ((0.142 + span) * side, head_c[1] + tilt_y + 0.02, head_c[2] + dz + 0.175 - idx * 0.018),
                w0,
                w1,
                0.018,
                "hi",
                "hi",
                up_hint=Vector((0, 1, 0)),
            )

    # Taller graceful S-coiled cerulean dragon resting in a broad ground coil with continuous white underbelly
    z_c = 0.105
    ctrl = [
        (0.40, 0.70, z_c + 0.20),
        (0.42, 0.34, z_c),
        (0.08, 0.02, z_c),
        (-0.32, 0.16, z_c + 0.01),
        (-0.30, 0.54, z_c + 0.05),
        (-0.02, 0.58, 0.30),
        (0.02, 0.34, 0.54),
        (0.00, 0.12, 0.74),
        (0.00, -0.02, 0.86),
        (0.00, -0.085, 0.94),
    ]
    rads = [0.024, 0.068, 0.098, 0.116, 0.116, 0.108, 0.096, 0.084, 0.074, 0.068]

    def dair_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        t_up = core.smooth(0.18, 0.48, center.z)
        b_dir = Vector((0.0, -0.56 - 0.44 * t_up, -0.83 * (1.0 - t_up))).normalized()
        if nrm.dot(b_dir) > 0.30:
            return "hi"
        return "main"

    pts, _ = catmull_tube(body, ctrl, rads, segs=14, samples=5, tag_fn=lambda t: "tail" if t < 0.38 else "body", cap_start="main", cap_end="main", pal_pos_fn=dair_pal)
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) >= 0.38)
    p_seam = tuple(pts[seam_i])
    w_seam = _curve_arc_weight_fn(pts, seam_i, half_w=0.22, b_lo="Tail", b_hi="Body")

    # 3 gleaming glossy sapphire crystal pearls with white bezel collar: throat orb on body, twin tail-tip pearls on tail
    body.tag = "body"
    body.sphere((0.0, -0.035, 0.76), 0.072, 0.062, 0.072, "hi", segs=12, rings=6)
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.064, 0.76), 0.064, 0.062, 0.064, "orb", segs=12, rings=7)
        body.tag = "tail"
        body.sphere((0.40, 0.70, z_c + 0.20), 0.056, 0.056, 0.056, "orb", segs=12, rings=7)
        body.sphere((0.41, 0.52, z_c + 0.09), 0.048, 0.048, 0.048, "orb", segs=10, rings=6)
    body.tag = "tail"
    body.sphere((0.405, 0.61, z_c + 0.145), 0.044, 0.044, 0.044, "hi", segs=9, rings=5)

    bones = [
        ("Root", None, (0.0, 0.24, z_c), (0.0, 0.22, 0.32)),
        ("Body", "Root", p_seam, (0.0, -0.08, 0.91)),
        ("Head", "Body", (0.0, -0.08, 0.91), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", p_seam, ctrl[0]),
        ("Arm.L", "Body", (0.10, 0.0, 0.64), (0.20, -0.04, 0.62)),
        ("Arm.R", "Body", (-0.10, 0.0, 0.64), (-0.20, -0.04, 0.62)),
        ("Leg.L", "Root", (0.18, 0.16, z_c), (0.18, 0.16, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.16, z_c), (-0.18, 0.16, 0.02)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="serpent",
        face_target=head_c,
        weight_overrides={"body": w_seam, "tail": w_seam},
    )


def build_doduo_family_late(spec: dict):
    is_dodrio = spec["id"] == "dodriojoe"
    # Tall long-legged ostrich/kiwi silhouette: plump round furry globe body, arched slender necks, crisp beaks
    if is_dodrio:
        hip_z, body_cz, body_r = 0.66, 0.90, 0.305
        head_c = (0.0, -0.11, 1.66)
        head_r = (0.172, 0.160, 0.152)
        extras = [
            ("arm_l", (0.39, -0.14, 1.48), (0.162, 0.150, 0.142), "main", None, (0.88, 0.84)),
            ("arm_r", (-0.39, -0.14, 1.48), (0.162, 0.150, 0.142), "main", None, (0.88, 0.84)),
        ]
    else:
        hip_z, body_cz, body_r = 0.54, 0.76, 0.285
        head_c = (0.185, -0.10, 1.38)
        head_r = (0.158, 0.148, 0.140)
        extras = [("arm_l", (-0.185, -0.10, 1.20), head_r, "main", None, (0.88, 0.84))]

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#e2e8f0", "tail_plume": "#f0a4a0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.88, 0.84),
        extra_sculpted_heads=extras,
    )
    # Crown feather plumes (Dodrio only) + prominent forward-angled sculpted bird beak strictly below chin on each head
    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        if is_dodrio:
            for side_p in (1, -1):
                p0 = (hc[0] + 0.022 * side_p, hc[1] + 0.01, hc[2] + hr[2] * 0.58)
                p1 = (hc[0] + 0.115 * side_p, hc[1] + 0.09, hc[2] + hr[2] * 0.82 + 0.16)
                p2 = (hc[0] + 0.195 * side_p, hc[1] + 0.18, hc[2] + hr[2] * 0.84 + 0.28)
                curved_blade(body, p0, p1, p2, 0.054, 0.068, 0.024, "dark", "dark")
        with mat_slot(body, "gloss"):
            # Upper + lower bird beak projecting cleanly forward below Joe's chin
            sculpt_beak_ridge(body, hc, hr, 0.185 if is_dodrio else 0.168, 0.074 if is_dodrio else 0.068, "horn", drop_z=0.028 if is_dodrio else 0.024, pal_under="hi")
            sculpt_beak_ridge(body, (hc[0], hc[1] + 0.01, hc[2] - 0.020), hr, 0.135 if is_dodrio else 0.122, 0.054 if is_dodrio else 0.050, "hi", drop_z=0.032 if is_dodrio else 0.028, pal_under="horn")

    # Plump round furry kiwi/ostrich globe body with layered feather tufts
    body.tag = "body"
    segs_b = 16
    ost_sec = core.Sec(
        [
            (body_cz - body_r * 0.96, 0.04, body_r * 0.56, body_r * 0.62, body_r * 0.66),
            (body_cz - body_r * 0.62, 0.02, body_r * 0.94, body_r * 1.00, body_r * 1.04),
            (body_cz - body_r * 0.16, 0.00, body_r * 1.12, body_r * 1.16, body_r * 1.20),
            (body_cz + body_r * 0.30, -0.01, body_r * 1.06, body_r * 1.10, body_r * 1.14),
            (body_cz + body_r * 0.70, -0.03, body_r * 0.74, body_r * 0.78, body_r * 0.82),
            (body_cz + body_r * 0.96, -0.04, body_r * 0.32, body_r * 0.34, body_r * 0.36),
        ],
        pf=0.94,
        pb=1.0,
    )
    ost_rings = [ost_sec.ring(z, segs_b) for z in ost_sec.z]
    for i, v in enumerate(ost_rings[1]):
        v.z += 0.026 * (1.0 if i % 2 == 0 else -1.0)
    with mat_slot(body, "matte"):
        body.loft(ost_rings, lambda k, _i: ("dark" if (is_dodrio and k == 0) else "main"), cap_start="dark" if is_dodrio else "main", cap_end="main")
        for i in range(12):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 12.0
            body.fur_plume(
                (math.cos(ang) * body_r * 0.86, 0.01 + math.sin(ang) * body_r * 0.90, body_cz - body_r * 0.10),
                (math.cos(ang) * body_r * 1.12, 0.01 + math.sin(ang) * body_r * 1.14, body_cz - body_r * 0.34),
                (math.cos(ang) * body_r * 0.98, 0.01 + math.sin(ang) * body_r * 1.02, body_cz - body_r * 0.62),
                0.095, 0.058, "main", "dark" if is_dodrio else "main", segs=5,
            )
        for i in range(8):
            ang = -math.pi / 2 + 2.0 * math.pi * (i + 0.5) / 8.0
            body.fur_plume(
                (math.cos(ang) * body_r * 0.68, 0.02 + math.sin(ang) * body_r * 0.72, body_cz - body_r * 0.52),
                (math.cos(ang) * body_r * 0.88, 0.02 + math.sin(ang) * body_r * 0.92, body_cz - body_r * 0.74),
                (math.cos(ang) * body_r * 0.76, 0.02 + math.sin(ang) * body_r * 0.80, body_cz - body_r * 0.94),
                0.085, 0.050, "dark" if is_dodrio else "main", "dark" if is_dodrio else "main", segs=5,
            )

    body.tag = "tail"
    with mat_slot(body, "matte"):
        if is_dodrio:
            for ang, tilt_z in ((-0.52, 0.22), (0.0, 0.36), (0.52, 0.22)):
                p0 = Vector((math.sin(ang) * 0.06, 0.23, body_cz + 0.02))
                p1 = Vector((math.sin(ang) * 0.26, 0.52, body_cz + tilt_z * 0.55))
                p2 = Vector((math.sin(ang) * 0.44, 0.78, body_cz + tilt_z))
                curved_blade(body, p0, p1, p2, 0.145, 0.265, 0.036, "hi", "wing", up_hint=Vector((0.0, 0.45, 0.88)))
        else:
            for ang, tilt_z in ((-0.44, 0.20), (0.0, 0.30), (0.44, 0.20)):
                p0 = (math.sin(ang) * 0.04, 0.22, body_cz + 0.02)
                p1 = (math.sin(ang) * 0.18, 0.44, body_cz + tilt_z * 0.55)
                p2 = (math.sin(ang) * 0.28, 0.64, body_cz + tilt_z)
                curved_blade(body, p0, p1, p2, 0.110, 0.165, 0.032, "hi", "wing", up_hint=Vector((0.0, 0.5, 0.85)))

    # Long slender S-curved necks rising from fluffy shoulder sockets to each Joe head
    neck_specs = [("head", head_c)] + [(t, ec) for t, ec, _, _, _, _ in extras]
    top_z = body_cz + body_r * 0.72
    neck_pal = "dark" if is_dodrio else "wing"
    for n_tag, hc in neck_specs:
        bx = 0.095 * (1 if hc[0] > 0.01 else (-1 if hc[0] < -0.01 else 0)) if is_dodrio else 0.092 * (1 if hc[0] > 0.01 else (-1 if hc[0] < -0.01 else 0))
        body.tag = "body"
        body.sphere((bx, -0.03, top_z - 0.02), 0.115 if is_dodrio else 0.110, 0.110 if is_dodrio else 0.106, 0.092 if is_dodrio else 0.090, "dark" if is_dodrio else "main", segs=9, rings=5)
        body.tag = n_tag
        base_n = (bx, -0.03, top_z - 0.01)
        c1 = (bx * 1.25 + hc[0] * 0.14, 0.065, top_z + (hc[2] - top_z) * 0.34)
        c2 = (hc[0] * 0.92, -0.045, top_z + (hc[2] - top_z) * 0.70)
        top_n = (hc[0], hc[1] + 0.012, hc[2] - (0.075 if is_dodrio else 0.072))
        if is_dodrio:
            rad_n = [(0.088, 0.088), (0.068, 0.068), (0.062, 0.062), (0.074, 0.074)]
            body.sphere((hc[0], hc[1] + 0.01, hc[2] - 0.085), 0.092, 0.088, 0.072, "main", segs=9, rings=4)
        else:
            rad_n = [(0.082, 0.082), (0.062, 0.062), (0.056, 0.056), (0.068, 0.068)]
            body.sphere((hc[0], hc[1] + 0.01, hc[2] - 0.074), 0.082, 0.078, 0.064, "main", segs=9, rings=4)
        catmull_tube(
            body,
            [base_n, c1, c2, top_n],
            rad_n,
            segs=10,
            samples=3,
            pal_fn=(lambda k, _i: "dark" if (is_dodrio and k <= 2) else neck_pal) if is_dodrio else neck_pal,
            cap_start="dark" if is_dodrio else neck_pal,
            cap_end=neck_pal,
        )

    # Sturdy muscular bird thighs + slender tan shins + splayed 3-toed feet with rear hallux
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.138 * side
        body.sphere((lx, 0.01, hip_z + 0.05), 0.132 if is_dodrio else 0.134, 0.132 if is_dodrio else 0.134, 0.138 if is_dodrio else 0.140, "dark" if is_dodrio else "main", segs=9, rings=5)
        knee = (lx * 1.05, 0.095, hip_z * 0.54)
        ankle = (lx * 1.05, -0.025, 0.044)
        catmull_tube(
            body,
            [(lx, 0.01, hip_z + 0.02), knee, ankle],
            [(0.086, 0.086), (0.056, 0.056), (0.048, 0.048)] if is_dodrio else [(0.084, 0.084), (0.054, 0.054), (0.046, 0.046)],
            segs=8,
            samples=3,
            pal_fn="hi",
            cap_start="hi",
            cap_end="hi",
        )
        body.sphere(knee, 0.064 if is_dodrio else 0.062, 0.064 if is_dodrio else 0.062, 0.064 if is_dodrio else 0.062, "hi", segs=8, rings=4)
        arched_paw(body, lx * 1.05, -0.090, 0.0, 0.190 if is_dodrio else 0.185, 0.255 if is_dodrio else 0.250, 0.068 if is_dodrio else 0.066, "hi", pal_claw="claw", claw_count=3, claw_len=0.082, claw_r=0.024 if is_dodrio else 0.023)
        body.cone((lx * 1.05, 0.025, 0.036), (lx * 1.05, 0.125, 0.018), 0.024, "hi", segs=6, r_tip=0.008)

    h_top = head_c[2]
    if is_dodrio:
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.20)),
            ("Head", "Body", (0.0, -0.04, body_cz + 0.20), (0.0, -0.10, h_top + 0.13)),
            ("Tail", "Body", (0.0, 0.18, body_cz - 0.04), (0.0, 0.50, body_cz + 0.12)),
            ("Arm.L", "Body", (0.09, -0.04, body_cz + 0.20), (0.32, -0.13, 1.65)),
            ("Arm.R", "Body", (-0.09, -0.04, body_cz + 0.20), (-0.32, -0.13, 1.65)),
            ("Leg.L", "Root", (0.11, 0.0, hip_z), (0.11, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.11, 0.0, hip_z), (-0.11, 0.0, 0.02)),
        ]
    else:
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.18)),
            ("Head", "Body", (0.08, -0.03, body_cz + 0.18), (0.185, -0.10, 1.52)),
            ("Tail", "Body", (0.0, 0.18, body_cz - 0.04), (0.0, 0.42, body_cz + 0.12)),
            ("Arm.L", "Body", (-0.08, -0.03, body_cz + 0.18), (-0.185, -0.10, 1.34)),
            ("Arm.R", "Body", (-0.12, 0.0, body_cz - 0.10), (-0.22, 0.0, body_cz - 0.12)),
            ("Leg.L", "Root", (0.11, 0.0, hip_z), (0.11, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.11, 0.0, hip_z), (-0.11, 0.0, 0.02)),
        ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="dodo", face_target=(0.0, -0.10, 1.68 if is_dodrio else 1.36))


def _steel_orb_with_bevel(body: core.Part, center: tuple[float, float, float], r: float, pal_main: str = "main", pal_dk: str = "steel_dk"):
    """Build a crisp metallic orb with machined beveled steel crown/base collar rings."""
    cx, cy, cz = center
    segs = 14
    with mat_slot(body, "metal"):
        body.sphere(center, r, r, r, pal_main, segs=segs, rings=8)
        # Sharp machined bevel seam collars on upper & lower caps (clear of front face)
        for z_off, rad_mul in ((0.76, 0.68), (-0.76, 0.68)):
            zc = cz + r * z_off
            rc = r * rad_mul
            r_in = rc * 0.90
            rings = [
                core.ellipse_ring(cx, cy, zc - 0.008, r_in, r_in, segs),
                core.ellipse_ring(cx, cy, zc, rc * 1.03, rc * 1.03, segs),
                core.ellipse_ring(cx, cy, zc + 0.008, r_in, r_in, segs),
            ]
            body.loft(rings, pal_dk, closed=True)


def build_magnemite_late(spec: dict):
    c = (0.0, -0.02, 0.48)
    r = 0.21
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"steel_dk": "#5e7288"},
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=(0.76, 0.76),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_rim_width=0.022,
        flush_protrude=0.016,
    )
    body.tag = "body"
    _steel_orb_with_bevel(body, c, r)
    # Bold top Phillips screw + two front-angled lower Phillips screws clear of Joe's face
    cross_screw(body, (0.0, -0.02, c[2] + r * 0.88), (0.0, -0.02, c[2] + r + 0.068), 0.062, "horn")
    for sx_s in (-0.115, 0.115):
        cross_screw(
            body,
            (sx_s, -0.115, c[2] - r * 0.68),
            (sx_s * 1.32, -0.175, c[2] - r - 0.015),
            0.044,
            "horn",
        )

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        horseshoe_magnet(body, (c[0] + (r + 0.065) * side, c[1], c[2] + 0.02), side, 1.18, "horn", "hi", "dark")

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, c[2])),
        ("Body", "Root", (0.0, -0.02, c[2]), (0.0, -0.02, c[2] + 0.24)),
        ("Head", "Body", (0.0, -0.05, c[2]), (0.0, -0.05, c[2] + 0.20)),
        ("Tail", "Body", (0.0, 0.16, c[2]), (0.0, 0.34, c[2])),
        ("Arm.L", "Body", (r, -0.02, c[2]), (r + 0.20, -0.02, c[2] + 0.04)),
        ("Arm.R", "Body", (-r, -0.02, c[2]), (-r - 0.20, -0.02, c[2] + 0.04)),
        ("Leg.L", "Root", (0.12, 0.0, 0.22), (0.12, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.22), (-0.12, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


def build_magneton_late(spec: dict):
    # Tightly-clustered triangular 3-orb Magneton (top crown + 2 closely nestled lower orbs)
    c_top = (0.0, -0.03, 0.635)
    c_l = (0.174, -0.02, 0.355)
    c_r = (-0.174, -0.02, 0.355)
    r_top = 0.195
    r_sub = 0.180
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"steel_dk": "#50647a"},
        face_mode="flush",
        flush_c=c_top,
        flush_r=(r_top, r_top, r_top),
        flush_scale=(0.76, 0.76),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_rim_width=0.020,
        flush_protrude=0.016,
        extra_flush_heads=[
            ("leg_l", c_l, (r_sub, r_sub, r_sub), (0.76, 0.76), "steel_dk", 0.014),
            ("leg_r", c_r, (r_sub, r_sub, r_sub), (0.76, 0.76), "steel_dk", 0.014),
        ],
    )
    with mat_slot(body, "metal"):
        body.tag = "body"
        _steel_orb_with_bevel(body, c_top, r_top)
        # Machined magnetic coupling links + central steel collar rings joining all 3 spheres
        for p_a, p_b, rad_l in ((c_top, c_l, 0.092), (c_top, c_r, 0.092), (c_l, c_r, 0.082)):
            va, vb = Vector(p_a), Vector(p_b)
            vm = (va + vb) * 0.5
            d_ab = (vb - va).normalized()
            body.limb([(p_a, rad_l, rad_l), (p_b, rad_l, rad_l)], "steel_dk", segs=10)
            body.limb([(tuple(vm - d_ab * 0.022), rad_l * 1.18, rad_l * 1.18), (tuple(vm + d_ab * 0.022), rad_l * 1.18, rad_l * 1.18)], "horn", segs=10)
        body.tag = "leg_l"
        _steel_orb_with_bevel(body, c_l, r_sub)
        body.tag = "leg_r"
        _steel_orb_with_bevel(body, c_r, r_sub)

    body.tag = "body"
    cross_screw(body, (0.0, -0.03, c_top[2] + r_top * 0.88), (0.0, -0.03, c_top[2] + r_top + 0.072), 0.066, "horn")
    for side_s in (1, -1):
        cross_screw(
            body,
            (0.115 * side_s, -0.08, c_top[2] + r_top * 0.62),
            (0.165 * side_s, -0.11, c_top[2] + r_top * 0.92),
            0.038,
            "horn",
        )
    for tag, ctr, r_u, side_s in (("arm_l", c_top, r_top, 1), ("arm_r", c_top, r_top, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_u + 0.048) * side_s, ctr[1], ctr[2] + 0.04), side_s, 1.10, "horn", "hi", "dark", pitch_deg=24 * side_s)

    # Outer & lower magnets + bold Phillips screws on the 2 clustered lower spheres
    for tag, ctr, side_s in (("leg_l", c_l, 1), ("leg_r", c_r, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_sub + 0.050) * side_s, ctr[1], ctr[2] - 0.01), side_s, 1.06, "horn", "hi", "dark", pitch_deg=-14 * side_s)
        horseshoe_magnet(body, (ctr[0] - 0.04 * side_s, ctr[1] + 0.03, ctr[2] - r_sub - 0.025), side_s, 0.96, "horn", "hi", "dark", yaw_deg=-12 * side_s, pitch_deg=76 * side_s)
        cross_screw(body, (ctr[0] + 0.115 * side_s, ctr[1] - 0.075, ctr[2] - r_sub * 0.66), (ctr[0] + 0.165 * side_s, ctr[1] - 0.115, ctr[2] - r_sub - 0.024), 0.048, "horn")

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, 0.42)),
        ("Body", "Root", (0.0, -0.02, 0.42), c_top),
        ("Head", "Body", c_top, (0.0, -0.03, c_top[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.48), (0.0, 0.34, 0.48)),
        ("Arm.L", "Body", (r_top, -0.03, c_top[2]), (r_top + 0.18, -0.03, c_top[2] + 0.06)),
        ("Arm.R", "Body", (-r_top, -0.03, c_top[2]), (-r_top - 0.18, -0.03, c_top[2] + 0.06)),
        ("Leg.L", "Body", c_l, (c_l[0], c_l[1], c_l[2] + 0.18)),
        ("Leg.R", "Body", c_r, (c_r[0], c_r[1], c_r[2] + 0.18)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.06, 0.48))


# ======================================================================================
# SECTION B: Marine, Fossils, Bivalves, Seals & Sludge (18 species)
# ======================================================================================
def build_ammonite_late(spec: dict):
    is_omastar = spec["id"] == "omastarjoe"
    head_c = (0.0, -0.28, 0.27) if is_omastar else (0.0, -0.26, 0.25)
    head_r = (0.148, 0.138, 0.120)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"shell": "#e2d6b6", "ridge": "#a88a5e"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.78),
    )
    # HUGE, WIDE vividly spiraled cream ammonite shell curving over/behind the blue face & 10 curling tentacles
    body.tag = "body"
    sh_c = (0.0, 0.16, 0.64 if is_omastar else 0.59)
    spiral_ammonite_shell(
        body,
        sh_c,
        radius=0.38 if is_omastar else 0.35,
        pal_shell="hi",
        pal_ridge="dark",
        spikes=8 if is_omastar else 0,
        pal_spike="horn",
    )
    # Organic blue collar/mantle linking tucked head cleanly under the shell lip
    body.sphere((0.0, -0.11, 0.25), 0.21, 0.19, 0.16, "main", segs=12, rings=6)
    if is_omastar:
        # Sharp ivory beak ring cleanly BELOW Joe's chin/smile line
        body.tag = "head"
        with mat_slot(body, "gloss"):
            bc = (0.0, head_c[1] - 0.112, head_c[2] - head_r[2] * 0.92)
            body.sphere(bc, 0.064, 0.044, 0.042, "horn", segs=8, rings=5)
            body.cone((bc[0], bc[1] - 0.028, bc[2] + 0.012), (bc[0], bc[1] - 0.062, bc[2] - 0.008), 0.026, "dark", segs=6)

    # 10 curling sky-blue tentacles (2 graceful outward-curling cheek tentacles + 4 side waving + 4 grounded)
    tent_specs = [
        ("arm_l", (0.14, -0.22, 0.22), (0.29, -0.27, 0.24), (0.34, -0.23, 0.38)),
        ("arm_r", (-0.14, -0.22, 0.22), (-0.29, -0.27, 0.24), (-0.34, -0.23, 0.38)),
        ("arm_l", (0.16, -0.18, 0.17), (0.33, -0.28, 0.11), (0.44, -0.34, 0.19)),
        ("arm_l", (0.18, -0.05, 0.16), (0.36, -0.08, 0.08), (0.45, -0.12, 0.15)),
        ("arm_r", (-0.16, -0.18, 0.17), (-0.33, -0.28, 0.11), (-0.44, -0.34, 0.19)),
        ("arm_r", (-0.18, -0.05, 0.16), (-0.36, -0.08, 0.08), (-0.45, -0.12, 0.15)),
        ("leg_l", (0.09, -0.14, 0.16), (0.14, -0.32, 0.035), (0.16, -0.40, 0.075)),
        ("leg_l", (0.11, 0.03, 0.17), (0.29, 0.15, 0.035), (0.38, 0.22, 0.075)),
        ("leg_r", (-0.09, -0.14, 0.16), (-0.14, -0.32, 0.035), (-0.16, -0.40, 0.075)),
        ("leg_r", (-0.11, 0.03, 0.17), (-0.29, 0.15, 0.035), (-0.38, 0.22, 0.075)),
    ]
    for t_tag, p0, p1, p2 in tent_specs:
        body.tag = t_tag
        catmull_tube(body, [p0, p1, p2], [(0.044, 0.040), (0.032, 0.030), (0.012, 0.012)], segs=7, samples=3, pal_fn="main", cap_start="main", cap_end="main")

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.0, 0.24), (0.0, 0.08, 0.58)),
        ("Head", "Body", (0.0, -0.14, 0.26), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.44), (0.0, 0.52, 0.56)),
        ("Arm.L", "Body", (0.16, -0.14, 0.20), (0.40, -0.28, 0.24)),
        ("Arm.R", "Body", (-0.16, -0.14, 0.20), (-0.40, -0.28, 0.24)),
        ("Leg.L", "Body", (0.11, -0.04, 0.16), (0.22, -0.16, 0.04)),
        ("Leg.R", "Body", (-0.11, -0.04, 0.16), (-0.22, -0.16, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_kabuto_late(spec: dict):
    flush_c = (0.0, -0.205, 0.205)
    flush_r = (0.25, 0.19, 0.165)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"body_dk": "#3b281e", "navy": "#1b2a4e", "shell_dk": "#6e4322", "leg": "#b98a52"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.80, 0.78),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.009,
    )
    # Compact taller domed glossy amber horseshoe-crab shell with clean front face recess
    body.tag = "body"
    R, RYF, RYB, CY = 0.38, 0.36, 0.38, 0.04
    rim_z, dome_h = 0.120, 0.39
    segs = 18
    keys = [(rim_z - 0.028, CY, R * 0.96, RYF * 0.96, RYB * 0.96), (rim_z - 0.004, CY, R * 1.03, RYF * 1.03, RYB * 1.03)]
    for deg in (0, 16, 32, 48, 62, 74, 84):
        a = math.radians(deg)
        keys.append((rim_z + dome_h * math.sin(a), CY, R * math.cos(a), RYF * math.cos(a), RYB * math.cos(a)))
    top_z = rim_z + dome_h + 0.015
    keys.append((top_z, CY, 0.035, 0.035, 0.035))
    shell_sec = core.Sec(keys, pf=0.92, pb=0.96)
    z_bay = 0.335

    def _kab_ring(zv):
        ring = shell_sec.ring(zv, segs)
        if zv < z_bay:
            out = []
            for idx, pt in enumerate(ring):
                th = -math.pi / 2 + 2.0 * math.pi * idx / segs
                fa = max(0.0, (-math.sin(th) - 0.10) / 0.90)
                if fa > 0.0:
                    pt = Vector((pt.x, pt.y, max(pt.z, zv + (z_bay - zv) * (fa ** 0.7))))
                out.append(pt)
            return out
        return ring

    with mat_slot(body, "gloss"):
        body.loft([_kab_ring(z) for z in shell_sec.z], lambda k, _i: "shell_dk" if k <= 1 else "main", cap_start="dark", cap_end="main")
        # Raised dorsal keel + two small dark eye pits like the ref carapace
        keel = []
        for yy in (-0.18, -0.03, 0.12, 0.26, 0.37):
            keel.append(((0.0, yy, b6b_dome_z(shell_sec, 0.0, yy, rim_z, top_z) + 0.004), 0.018, 0.015))
        body.limb(keel, "shell_dk", segs=6, cap_start="shell_dk", cap_end="shell_dk", smooth_path=True)
        for side in (1, -1):
            ex, ey = 0.16 * side, -0.02
            ez = b6b_dome_z(shell_sec, ex, ey, rim_z, top_z)
            body.sphere((ex, ey, ez - 0.002), 0.034, 0.025, 0.014, "dark", segs=8, rings=4)

    with mat_slot(body, "matte"):
        # recessed dark/navy underside framing the face
        body.sphere((0.0, CY, rim_z + 0.005), R * 1.02, RYF * 0.98, 0.075, "navy", segs=14, rings=5)
        body.tag = "head"
        body.sphere((flush_c[0], flush_c[1] + 0.01, flush_c[2]), flush_r[0], flush_r[1], flush_r[2], "body_dk", segs=14, rings=8)
        body.sphere((0.0, 0.0, 0.16), 0.38, 0.27, 0.085, "body_dk", segs=14, rings=7)
        body.tag = "body"

    for tag, side in (("arm_l", 1), ("arm_r", -1), ("leg_l", 1), ("leg_r", -1)):
        body.tag = tag
        if tag.startswith("arm"):
            # big golden crescent pincers curling out and up from under the shell front
            catmull_tube(
                body,
                [(0.17 * side, -0.27, 0.085), (0.31 * side, -0.38, 0.050), (0.42 * side, -0.35, 0.095), (0.45 * side, -0.25, 0.175)],
                [(0.040, 0.034), (0.046, 0.030), (0.036, 0.024), (0.006, 0.006)],
                segs=7,
                samples=3,
                pal_fn="hi",
                cap_start="hi",
                cap_end="hi",
                up_hint=Vector((0, 0, 1)),
            )
        else:
            for k, (ly, lx) in enumerate(((-0.06, 0.37), (0.12, 0.40), (0.28, 0.35))):
                body.limb(
                    [((lx * 0.78 * side, ly, rim_z + 0.01), 0.030, 0.030), ((lx * side, ly - 0.02, 0.060), 0.024, 0.024), ((lx * 1.10 * side, ly - 0.05, 0.012), 0.016, 0.014)],
                    "leg",
                    segs=6,
                    cap_start="leg",
                    cap_end="dark",
                )

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.14)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, -0.10, 0.30)),
        ("Head", "Body", (0.0, -0.16, 0.18), (0.0, -0.22, 0.34)),
        ("Tail", "Body", (0.0, 0.24, 0.14), (0.0, 0.40, 0.12)),
        ("Arm.L", "Body", (0.20, -0.22, 0.10), (0.44, -0.34, 0.14)),
        ("Arm.R", "Body", (-0.20, -0.22, 0.10), (-0.44, -0.34, 0.14)),
        ("Leg.L", "Body", (0.28, 0.12, 0.10), (0.38, 0.12, 0.02)),
        ("Leg.R", "Body", (-0.28, 0.12, 0.10), (-0.38, 0.12, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=flush_c)


def build_kabutops_late(spec: dict):
    head_c = (0.0, -0.15, 0.84)
    head_r = (0.168, 0.150, 0.118)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"scythe": "#f3edd8", "claw": "#f3edd8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    # Seamless crescent carapace helmet wrapping around Joe's face
    body.tag = "head"
    with mat_slot(body, "gloss"):
        hz, hy = head_c[2], head_c[1]
        visor_rings = [
            [
                Vector((0.0, hy - 0.172, hz + 0.036)),
                Vector((0.172, hy - 0.090, hz + 0.024)),
                Vector((0.265, hy + 0.045, hz + 0.045)),
                Vector((0.185, hy + 0.185, hz + 0.070)),
                Vector((0.0, hy + 0.155, hz + 0.065)),
                Vector((-0.185, hy + 0.185, hz + 0.070)),
                Vector((-0.265, hy + 0.045, hz + 0.045)),
                Vector((-0.172, hy - 0.090, hz + 0.024)),
            ],
            [
                Vector((0.0, hy - 0.185, hz + 0.076)),
                Vector((0.205, hy - 0.075, hz + 0.072)),
                Vector((0.345, hy + 0.075, hz + 0.115)),
                Vector((0.220, hy + 0.210, hz + 0.140)),
                Vector((0.0, hy + 0.135, hz + 0.115)),
                Vector((-0.220, hy + 0.210, hz + 0.140)),
                Vector((-0.345, hy + 0.075, hz + 0.115)),
                Vector((-0.205, hy - 0.075, hz + 0.072)),
            ],
            [
                Vector((0.0, hy - 0.115, hz + 0.105)),
                Vector((0.14, hy - 0.045, hz + 0.122)),
                Vector((0.24, hy + 0.080, hz + 0.158)),
                Vector((0.14, hy + 0.165, hz + 0.170)),
                Vector((0.0, hy + 0.100, hz + 0.155)),
                Vector((-0.14, hy + 0.165, hz + 0.170)),
                Vector((-0.24, hy + 0.080, hz + 0.158)),
                Vector((-0.14, hy - 0.045, hz + 0.122)),
            ],
            [
                Vector((0.0, hy - 0.035, hz + 0.146)),
                Vector((0.07, hy + 0.015, hz + 0.154)),
                Vector((0.11, hy + 0.075, hz + 0.172)),
                Vector((0.06, hy + 0.115, hz + 0.175)),
                Vector((0.0, hy + 0.085, hz + 0.170)),
                Vector((-0.06, hy + 0.115, hz + 0.175)),
                Vector((-0.11, hy + 0.075, hz + 0.172)),
                Vector((-0.07, hy + 0.015, hz + 0.154)),
            ],
        ]
        body.loft(visor_rings, "main", cap_start="dark", cap_end="main")
        # Wide sweeping crescent-blade side horns
        for side in (1, -1):
            curved_blade(
                body,
                (0.15 * side, hy - 0.02, hz + 0.05),
                (0.32 * side, hy + 0.14, hz + 0.14),
                (0.46 * side, hy + 0.32, hz + 0.27),
                0.135,
                0.145,
                0.046,
                "main",
                "dark",
                up_hint=Vector((0, 0, 1)),
            )

    # Broader hunched dark-armored predatory shoulders + smooth integrated segmented cream torso plates
    body.tag = "body"
    hip_z, top_z = 0.28, 0.72
    segs = 12
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.06, 0.15, 0.13, 0.15),
            (hip_z + 0.10, 0.03, 0.135, 0.125, 0.13),
            (hip_z + 0.20, -0.01, 0.19, 0.155, 0.16),
            (hip_z + 0.29, -0.035, 0.255, 0.195, 0.19),
            (top_z - 0.06, -0.08, 0.23, 0.18, 0.18),
            (top_z, -0.11, 0.12, 0.10, 0.11),
        ],
        pf=0.88,
        pb=1.0,
    )
    front_i = {0, 1, 10, 11}
    body.loft([torso.ring(z, segs) for z in torso.z], lambda k, i: "hi" if (i in front_i and k >= 1) else "dark", cap_start="dark", cap_end="dark")
    neck_bridge(body, (0.0, -0.10, top_z - 0.02), 0.11, 0.10, head_c, (1, 1, 1), "dark", pal_front="hi", head_r=head_r)
    with mat_slot(body, "gloss"):
        body.sphere((0.0, 0.07, 0.54), 0.22, 0.14, 0.20, "dark", segs=12, rings=7)
        for sz in (0.44, 0.54, 0.64):
            body.cone((0.0, 0.16, sz), (0.0, 0.29, sz + 0.08), 0.032, "main", segs=6)

    # Broader dark-armored shoulders + sharper curved ivory scythe blades
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.23 * side, -0.04, 0.65))
        el = Vector((0.36 * side, -0.10, 0.55))
        wr = Vector((0.34 * side, -0.25, 0.63))
        body.sphere(sh + Vector((0.0, 0.0, 0.015)), 0.082, 0.072, 0.066, "dark", segs=9, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.048, 0.046), (0.040, 0.038), (0.036, 0.034)], segs=8, samples=2, pal_fn="main", cap_start="dark", cap_end="dark")
        with mat_slot(body, "gloss"):
            curved_blade(
                body,
                wr,
                wr + Vector((0.07 * side, -0.26, -0.04)),
                wr + Vector((-0.02 * side, -0.48, -0.50)),
                0.118,
                0.158,
                0.056,
                "scythe",
                "horn",
                up_hint=Vector((side, 0, 0)),
            )

    # Stronger raptor thighs & calves
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = 0.148 * side
        body.sphere((fx * 0.90, 0.01, hip_z + 0.02), 0.094, 0.100, 0.096, "main", segs=8, rings=5)
        body.limb(
            [
                ((fx * 0.92, 0.01, hip_z + 0.01), 0.088, 0.094),
                ((fx * 1.04, -0.05, hip_z * 0.52), 0.054, 0.058),
                ((fx, 0.01, 0.038), 0.040, 0.044),
            ],
            "dark",
            segs=8,
            cap_start="main",
            cap_end="dark",
        )
        arched_paw(body, fx, -0.048, 0.0, 0.115, 0.170, 0.052, "main", pal_claw="horn", claw_count=2)

    body.tag = "tail"
    catmull_tube(body, [(0.0, 0.14, 0.30), (0.0, 0.38, 0.25), (0.0, 0.64, 0.32)], [(0.064, 0.060), (0.042, 0.040), (0.010, 0.010)], segs=7, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark")

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.10, top_z)),
        ("Head", "Body", (0.0, -0.10, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.30), (0.0, 0.58, 0.32)),
        ("Arm.L", "Body", (0.20, -0.04, 0.65), (0.29, -0.25, 0.60)),
        ("Arm.R", "Body", (-0.20, -0.04, 0.65), (-0.29, -0.25, 0.60)),
        ("Leg.L", "Root", (0.135, 0.0, hip_z), (0.135, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.135, 0.0, hip_z), (-0.135, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_crab_late(spec: dict):
    is_kingler = spec["id"] == "kinglerjoe"
    rx = 0.38 if is_kingler else 0.33
    ry = 0.29 if is_kingler else 0.25
    rz = 0.275 if is_kingler else 0.235
    cz = 0.37 if is_kingler else 0.32
    flush_c = (0.0, -0.012, cz + rz * 0.05)
    flush_r = (rx * 0.90, ry * 0.98, rz * 0.90)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"shell": "#e86c36"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    # Fuller rounded two-tone orange-over-cream crab carapace + notched cream lower jaw teeth clear of chin
    body.tag = "body"
    with mat_slot(body, "gloss"):
        crab_sec = core.Sec(
            [
                (cz - rz * 0.94, 0.010, rx * 0.68, ry * 0.68, ry * 0.74),
                (cz - rz * 0.56, 0.006, rx * 0.94, ry * 0.88, ry * 0.96),
                (cz - rz * 0.14, 0.004, rx * 1.04, ry * 0.96, ry * 1.06),
                (cz + rz * 0.24, 0.006, rx * 0.98, ry * 0.92, ry * 1.02),
                (cz + rz * 0.62, 0.012, rx * 0.76, ry * 0.72, ry * 0.80),
                (cz + rz * 0.88, 0.018, rx * 0.44, ry * 0.42, ry * 0.48),
                (cz + rz * 1.02, 0.022, rx * 0.16, ry * 0.16, ry * 0.20),
            ],
            pf=0.92,
            pb=1.0,
        )
        # Cream lower shell (k <= 2) under vibrant orange upper dome (k >= 3), strictly left-right symmetric
        body.loft([crab_sec.ring(z, 16) for z in crab_sec.z], lambda k, _i: "hi" if k <= 2 else "main", cap_start="hi", cap_end="main")
        # Notched cream jaw teeth along lower front carapace strictly below Joe's chin
        for tx in (-rx * 0.54, -rx * 0.36, rx * 0.36, rx * 0.54):
            body.cone((tx, -ry * 0.80, cz - rz * 0.64), (tx, -ry * 0.84, cz - rz * 0.44), 0.024, "hi", segs=5)
        # Symmetric lateral carapace spikes on both Krabby & Kingler
        for side in (1, -1):
            body.cone((rx * 0.86 * side, 0.0, cz + 0.03), ((rx + 0.11) * side, 0.04, cz + 0.10), 0.048, "main", segs=6)
            body.cone((rx * 0.74 * side, 0.10, cz + 0.07), ((rx + 0.07) * side, 0.16, cz + 0.14), 0.040, "main", segs=6)
        if is_kingler:
            # Prominent 4-point dorsal crown spikes rooted cleanly into upper shell (strictly symmetric)
            for ang_deg, h_sp, rad_sp in ((-38, 0.18, 0.046), (-14, 0.24, 0.052), (14, 0.24, 0.052), (38, 0.18, 0.046)):
                a = math.radians(ang_deg)
                body.cone(
                    (math.sin(a) * 0.16, -0.02, cz + rz * 0.68),
                    (math.sin(a) * 0.26, 0.03, cz + rz * 0.68 + h_sp),
                    rad_sp,
                    "main",
                    segs=6,
                )

    # 4 thicker jointed segmented crab legs cleanly seated into carapace sockets, grounded at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        for y_off, tip_y in ((-0.10, -0.16), (0.11, 0.17)):
            body.tag = "body"
            sock = (rx * 0.78 * side, y_off, cz - 0.06)
            body.sphere(sock, 0.072, 0.072, 0.068, "hi", segs=8, rings=5)
            body.tag = tag
            p0 = (rx * 0.80 * side, y_off, cz - 0.06)
            p1 = ((rx + 0.14) * side, y_off + tip_y * 0.35, cz + 0.07)
            p2 = ((rx + 0.24) * side, y_off + tip_y * 0.72, cz * 0.48)
            p3 = ((rx + 0.28) * side, y_off + tip_y, 0.016)
            body.limb(
                [(p0, 0.062, 0.062), (p1, 0.054, 0.054), (p2, 0.042, 0.042), (p3, 0.022, 0.020)],
                "main",
                segs=8,
                cap_start="main",
                cap_end="dark",
            )
            body.sphere(p1, 0.058, 0.058, 0.058, "hi", segs=8, rings=5)
            body.sphere(p2, 0.046, 0.046, 0.046, "hi", segs=8, rings=5)

    # Raised muscular arm stalks + pincer claws (Kingler: massive giant jagged RIGHT crusher claw on side=-1 vs compact LEFT pincer on side=1)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        sh = Vector((rx * 0.78 * side, -0.02, cz + 0.03))
        body.sphere(sh, 0.072, 0.072, 0.068, "main", segs=8, rings=5)

        body.tag = tag
        is_crusher = is_kingler and side == -1
        sc = 2.32 if is_crusher else (0.92 if is_kingler else 1.22)
        el = Vector(((rx + 0.18) * side, -0.08, cz + 0.15))
        wr = Vector(((rx + 0.24) * side, -0.18, cz + 0.26 * min(1.48, sc)))
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.056, 0.056), (0.052, 0.052), (0.054 * sc, 0.052 * sc)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        with mat_slot(body, "gloss"):
            palm_c = wr + Vector((0.0, -0.04, 0.068 * sc))
            body.sphere(palm_c, 0.092 * sc, 0.086 * sc, 0.108 * sc, "main", segs=10, rings=6)
            if is_crusher:
                # Jagged outer crusher ridges rooted cleanly into Kingler's giant right crusher claw
                for kz in (-0.09, 0.01, 0.10):
                    body.cone(palm_c + Vector((-0.072 * sc, 0.02, kz)), palm_c + Vector((-0.135 * sc, 0.04, kz + 0.045)), 0.046, "main", segs=6)
            for j_s, j_len in ((1, 0.18 * sc), (-1, 0.14 * sc)):
                jb = wr + Vector((0.032 * j_s * side, -0.06, 0.105 * sc))
                jm = jb + Vector((0.052 * j_s * side, -0.075, j_len * 0.55))
                jt = jb + Vector((-0.024 * j_s * side, -0.108, j_len))
                curved_blade(body, jb, jm, jt, 0.068 * sc, 0.078 * sc, 0.048 * sc, "main", "hi", up_hint=Vector((0, -1, 0)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.78, -0.02, cz + 0.03), (rx + 0.25, -0.20, cz + 0.34)),
        ("Arm.R", "Body", (-rx * 0.78, -0.02, cz + 0.03), (-rx - 0.25, -0.20, cz + (0.44 if is_kingler else 0.34))),
        ("Leg.L", "Root", (rx * 0.80, 0.0, cz - 0.06), (rx + 0.26, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.80, 0.0, cz - 0.06), (-rx - 0.26, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


def build_seahorse_late(spec: dict):
    is_seadra = spec["id"] == "seadrajoe"
    head_c = (0.0, -0.09, 0.70 if is_seadra else 0.65)
    head_r = (0.162, 0.154, 0.138) if is_seadra else (0.156, 0.148, 0.134)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    # Tubular protruding seahorse snout cleanly below Joe's chin
    body.tag = "head"
    if is_seadra:
        snout_b = (0.0, head_c[1] - head_r[1] * 0.62, head_c[2] - head_r[2] * 0.78)
        snout_m = (0.0, head_c[1] - head_r[1] * 1.68, head_c[2] - head_r[2] * 0.68)
        snout_t = (0.0, head_c[1] - head_r[1] * 2.75, head_c[2] - head_r[2] * 0.52)
        catmull_tube(body, [snout_b, snout_m, snout_t], [(0.044, 0.042), (0.026, 0.026), (0.048, 0.046)], segs=12, samples=3, pal_fn="main", cap_start="main", cap_end="dark")
    else:
        snout_b = (0.0, head_c[1] - head_r[1] * 0.68, head_c[2] - head_r[2] * 0.78)
        snout_m = (0.0, head_c[1] - head_r[1] * 1.48, head_c[2] - head_r[2] * 0.70)
        snout_t = (0.0, head_c[1] - head_r[1] * 2.25, head_c[2] - head_r[2] * 0.60)
        catmull_tube(body, [snout_b, snout_m, snout_t], [(0.042, 0.040), (0.025, 0.025), (0.044, 0.042)], segs=12, samples=3, pal_fn="main", cap_start="main", cap_end="dark")

    # Sculpted swept-back cheek/crown fin-frills (Horsea) or fierce swept coral crown spines (Seadra)
    for side in (1, -1):
        if is_seadra:
            # Swept, sharp coral cheek/jaw spines curving backward & outward
            for dz_f, len_f, w_f, y_sweep, z_lift in (
                (0.075, 0.24, 0.068, 0.28, 0.10),
                (0.005, 0.28, 0.076, 0.32, 0.02),
                (-0.065, 0.21, 0.058, 0.26, -0.06),
            ):
                curved_blade(
                    body,
                    (0.095 * side, head_c[1] + 0.03, head_c[2] + dz_f),
                    ((0.11 + len_f * 0.45) * side, head_c[1] + 0.03 + y_sweep * 0.55, head_c[2] + dz_f + z_lift * 0.55),
                    ((0.11 + len_f) * side, head_c[1] + 0.03 + y_sweep, head_c[2] + dz_f + z_lift),
                    w_f,
                    w_f * 1.35,
                    0.022,
                    "main",
                    "dark",
                    up_hint=Vector((0.0, 0.65, 0.76)),
                )
        else:
            # Smooth sculpted swept-back ear/cheek fin-frills (no spiky pins)
            body.tag = "head"
            cf_root = [
                (0.105 * side, head_c[1] + 0.01, head_c[2] + 0.055),
                (0.115 * side, head_c[1] + 0.02, head_c[2] + 0.015),
                (0.112 * side, head_c[1] + 0.02, head_c[2] - 0.025),
                (0.100 * side, head_c[1] + 0.01, head_c[2] - 0.060),
            ]
            cf_tip = [
                (0.185 * side, head_c[1] + 0.16, head_c[2] + 0.095),
                (0.205 * side, head_c[1] + 0.19, head_c[2] + 0.030),
                (0.195 * side, head_c[1] + 0.18, head_c[2] - 0.035),
                (0.165 * side, head_c[1] + 0.14, head_c[2] - 0.085),
            ]
            b5b_ribbon_fin(body, cf_root, cf_tip, Vector((0.35 * side, 0.78, 0.52)), 0.016, lambda r, _j: "dark" if r == 0 else "main", "dark", rows=2, wave=0.010, scallop=0.14, rise=0.0)

    if is_seadra:
        # Swept-back sculpted coral crown spines on top/back of head
        for ang_deg, h_s, w_c, y_back in ((-34, 0.27, 0.064, 0.26), (0, 0.25, 0.056, 0.24), (34, 0.27, 0.064, 0.26)):
            a = math.radians(ang_deg)
            curved_blade(
                body,
                (math.sin(a) * 0.045, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.56),
                (math.sin(a) * 0.115, head_c[1] + 0.02 + y_back * 0.52, head_c[2] + head_r[2] * 0.68 + h_s * 0.58),
                (math.sin(a) * 0.185, head_c[1] + 0.02 + y_back, head_c[2] + head_r[2] * 0.72 + h_s),
                w_c,
                w_c * 1.35,
                0.022,
                "main",
                "dark",
                up_hint=Vector((0, -1, 0.25)),
            )
            if ang_deg != 0:
                curved_blade(
                    body,
                    (math.sin(a) * 0.088, head_c[1] + 0.09, head_c[2] + head_r[2] * 0.64 + h_s * 0.34),
                    (math.sin(a) * 0.165, head_c[1] + 0.09 + y_back * 0.42, head_c[2] + head_r[2] * 0.68 + h_s * 0.58),
                    (math.sin(a) * 0.235, head_c[1] + 0.09 + y_back * 0.78, head_c[2] + head_r[2] * 0.70 + h_s * 0.70),
                    0.042,
                    0.054,
                    0.017,
                    "main",
                    "dark",
                    up_hint=Vector((0, -1, 0.25)),
                )
    else:
        # Smooth sculpted dorsal head crest fin on Horsea
        c_root = [(0.0, head_c[1] + 0.02 + 0.03 * i, head_c[2] + head_r[2] * 0.72 - 0.04 * i) for i in range(4)]
        c_tip = [(0.0, head_c[1] + 0.14 + 0.03 * i, head_c[2] + head_r[2] * 1.35 - 0.06 * i) for i in range(4)]
        b5b_ribbon_fin(body, c_root, c_tip, Vector((1, 0, 0)), 0.018, lambda r, _j: "dark" if r == 0 else "main", "dark", rows=2, wave=0.0, scallop=0.14, rise=0.0)

    # Fuller, curvier S-shaped seahorse torso + plump tightly curled spiral tail
    if is_seadra:
        ctrl = [
            (0.0, -0.07, head_c[2] - 0.09),
            (0.0, -0.10, 0.48),
            (0.0, -0.05, 0.31),
            (0.0, 0.09, 0.16),
            (0.0, 0.26, 0.12),
            (0.0, 0.39, 0.20),
            (0.0, 0.37, 0.32),
            (0.0, 0.26, 0.34),
            (0.0, 0.21, 0.24),
            (0.0, 0.27, 0.19),
        ]
        rads = [0.105, 0.158, 0.168, 0.124, 0.088, 0.066, 0.048, 0.036, 0.026, 0.018]
    else:
        ctrl = [
            (0.0, -0.07, head_c[2] - 0.09),
            (0.0, -0.10, 0.47),
            (0.0, -0.05, 0.31),
            (0.0, 0.09, 0.17),
            (0.0, 0.25, 0.13),
            (0.0, 0.37, 0.21),
            (0.0, 0.35, 0.32),
            (0.0, 0.24, 0.32),
            (0.0, 0.22, 0.23),
        ]
        rads = [0.098, 0.146, 0.156, 0.114, 0.082, 0.062, 0.046, 0.034, 0.024]

    pts, _ = catmull_tube(
        body,
        ctrl,
        rads,
        segs=16,
        samples=3,
        tag_fn=lambda t: "tail" if t > 0.52 else "body",
        cap_start="main",
        cap_end="main",
        pal_fn="main",
        up_hint=Vector((1, 0, 0)),
    )
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.52)
    p_seam = tuple(pts[seam_i])
    w_body, w_tail = _radial_seam_weight_fns(pts[seam_i], half_w=0.26, b_a="Body", b_b="Tail")

    # Smooth strictly symmetric ribbed pale-cream belly scales/scutes on both Horsea and Seadra
    body.tag = "body"
    belly_plates = (
        (
            (0.53, -0.205, 0.088, 0.026),
            (0.46, -0.235, 0.112, 0.030),
            (0.39, -0.225, 0.122, 0.032),
            (0.32, -0.195, 0.116, 0.030),
            (0.25, -0.142, 0.098, 0.026),
            (0.205, -0.098, 0.080, 0.022),
        )
        if is_seadra
        else (
            (0.51, -0.195, 0.082, 0.024),
            (0.44, -0.222, 0.104, 0.028),
            (0.37, -0.214, 0.114, 0.030),
            (0.30, -0.184, 0.108, 0.028),
            (0.23, -0.132, 0.090, 0.024),
            (0.195, -0.092, 0.074, 0.020),
        )
    )
    for pz, py, prx, prz in belly_plates:
        body.sphere((0.0, py, pz), prx, 0.048, prz, "hi", segs=12, rings=6)
        body.sphere((0.0, py + 0.004, pz - prz * 0.85), prx * 0.92, 0.044, 0.010, "dark", segs=12, rings=4)

    # Dorsal wing-fin (wider graceful scalloped wing-fin on Horsea; broad dramatically fanned spiky wing-fins on Seadra)
    if is_seadra:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            f_root = [(0.048 * side, 0.00 + 0.020 * i, 0.54 - 0.052 * i) for i in range(5)]
            f_tip = [(0.45 * side, 0.34 + 0.04 * i, 0.72 - 0.12 * i) for i in range(5)]
            b5b_ribbon_fin(body, f_root, f_tip, Vector((0, 0.82, 0.56)), 0.020, lambda r, _j, _c=0: "hi" if r >= 1 else "main", "dark", rows=3, wave=0.024, scallop=0.40, rise=0.0)
            for r_pt, t_pt in ((f_root[0], f_tip[0]), (f_root[2], f_tip[2]), (f_root[4], f_tip[4])):
                body.limb([(r_pt, 0.018, 0.018), (t_pt, 0.006, 0.006)], "dark", segs=6)
    else:
        body.tag = "body"
        catmull_tube(
            body,
            [(0.0, 0.01, 0.49), (0.0, 0.045, 0.39), (0.0, 0.105, 0.29)],
            [(0.036, 0.036), (0.034, 0.034), (0.030, 0.030)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            d_root = [(0.018 * side, -0.025 + 0.022 * i, 0.49 - 0.048 * i) for i in range(5)]
            d_tip = [(0.195 * side, 0.32 + 0.025 * i, 0.56 - 0.068 * i) for i in range(5)]
            b5b_ribbon_fin(body, d_root, d_tip, Vector((0.38 * side, 0.88, 0.25)), 0.016, lambda r, _j: "main" if r == 0 else "hi", "dark", rows=3, wave=0.018, scallop=0.22, rise=0.0)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.06, head_c[2] - 0.09)),
        ("Head", "Body", (0.0, -0.06, head_c[2] - 0.09), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, (0.0, 0.36, 0.21)),
        ("Arm.L", "Body", (0.03, 0.05, 0.42), (0.32, 0.28, 0.44)),
        ("Arm.R", "Body", (-0.03, 0.05, 0.42), (-0.32, 0.28, 0.44)),
        ("Leg.L", "Root", (0.10, 0.0, 0.20), (0.10, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.20), (-0.10, 0.0, 0.04)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="swim",
        face_target=head_c,
        weight_overrides={"body": w_body, "tail": w_tail},
    )


def build_koi_late(spec: dict):
    is_seaking = spec["id"] == "seakingjoe"
    z_lift = 0.045
    head_c = (0.0, -0.22, 0.48 + z_lift)
    head_r = (0.155, 0.150, 0.135) if is_seaking else (0.148, 0.142, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # Bold sculpted ivory forehead horn (deeply rooted inside cranium)
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.sphere((0.0, head_c[1] - 0.015, head_c[2] + head_r[2] * 0.56), 0.044 if is_seaking else 0.036, 0.044 if is_seaking else 0.036, 0.036, "horn", segs=8, rings=4)
        if is_seaking:
            # Larger sculpted spiral king-koi horn
            h0 = Vector((0.0, head_c[1] - 0.015, head_c[2] + head_r[2] * 0.54))
            h1 = Vector((0.0, head_c[1] - 0.055, head_c[2] + head_r[2] * 0.78 + 0.08))
            h2 = Vector((0.0, head_c[1] - 0.105, head_c[2] + head_r[2] * 0.84 + 0.17))
            h3 = Vector((0.0, head_c[1] - 0.145, head_c[2] + head_r[2] * 0.86 + 0.25))
            catmull_tube(body, [h0, h1, h2, h3], [(0.042, 0.042), (0.030, 0.030), (0.017, 0.017), (0.004, 0.004)], segs=8, samples=2, pal_fn="horn", cap_start="horn", cap_end="horn")
            # Sculpted spiral ridge collars around the horn
            for t_r, rad_r in ((0.22, 0.040), (0.44, 0.032), (0.66, 0.023)):
                p_r = h0.lerp(h3, t_r)
                body.sphere((p_r.x, p_r.y, p_r.z), rad_r, rad_r * 0.92, rad_r * 0.65, "horn", segs=8, rings=4)
        else:
            # Gleaming ivory forehead horn rooted deeply in head
            h0 = Vector((0.0, head_c[1] - 0.015, head_c[2] + head_r[2] * 0.56))
            h1 = Vector((0.0, head_c[1] - 0.065, head_c[2] + head_r[2] * 0.78 + 0.08))
            h2 = Vector((0.0, head_c[1] - 0.115, head_c[2] + head_r[2] * 0.82 + 0.17))
            catmull_tube(body, [h0, h1, h2], [(0.034, 0.034), (0.021, 0.021), (0.004, 0.004)], segs=8, samples=2, pal_fn="horn", cap_start="horn", cap_end="horn")

    # Streamlined plump koi torso with strictly symmetric calico markings
    body.tag = "body"
    r_b = 0.265 if is_seaking else 0.238
    ctrl_fish = [(0.0, -0.21, 0.48 + z_lift), (0.0, -0.02, 0.45 + z_lift), (0.0, 0.18, 0.43 + z_lift), (0.0, 0.36, 0.42 + z_lift)]
    rads_fish = [(0.150, 0.140), (r_b, r_b * 1.05), (r_b * 0.78, r_b * 0.85), (0.068, 0.088)]

    def koi_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        ax = abs(nrm.x)
        if is_seaking:
            # Strictly symmetric orange-red + ink-black calico saddle/flanks + crisp white belly
            if nrm.z < -0.32:
                return "hi"
            if (-0.08 < center.y < 0.14 and nrm.z > 0.10) or (0.14 <= center.y < 0.28 and ax > 0.55 and nrm.z > -0.12) or (center.y >= 0.28 and nrm.z > 0.0):
                return "dark"
            return "main"
        # Goldeen: snow-white with strictly symmetric vivid-vermilion brow/dorsal/tail saddle
        if nrm.z > 0.20 or (center.y > 0.04 and nrm.z > -0.14) or (center.y < -0.10 and nrm.z > 0.04) or (ax > 0.78 and -0.02 < center.y < 0.14 and nrm.z > -0.05):
            return "dark"
        return "main"

    catmull_tube(body, ctrl_fish, rads_fish, segs=16, samples=3, cap_start="main", cap_end="dark", pal_pos_fn=koi_pal, up_hint=Vector((0, 0, 1)))

    # Wide billowing ribbon dorsal veil (scalloped, rippled, strictly symmetric)
    fin_trim = "dark"

    def fin_pal(seed: int, spots: bool):
        def _p(r, j, _cols=0):
            if is_seaking:
                return "dark" if (spots and r >= 2 and (j * 5 + r * 3 + seed) % 7 == 0) or (r == 4 and j % 3 == 0) else "hi"
            # Goldeen: snow-white bridal veil with vivid vermilion calico wash near root & scalloped edge
            return "dark" if (r == 0 and (j + seed) % 3 != 1) or (r == 1 and (j + seed) % 4 == 0) or (r >= 3 and j % 5 == 0) else "main"
        return _p

    body.tag = "body"
    d_root = [(0.0, -0.08 + 0.046 * i, 0.60 + z_lift - 0.010 * i) for i in range(8)]
    d_tip = [(0.0, -0.01 + 0.062 * i, 1.03 + z_lift - 0.04 * abs(i - 2.4)) for i in range(8)]
    b5b_ribbon_fin(body, d_root, d_tip, Vector((1, 0, 0)), 0.018, fin_pal(1, True), fin_trim, rows=5, wave=0.048, scallop=0.22, rise=0.0)

    # Giant billowing pectoral ribbon fins sweeping out/back like a royal gown (deeply rooted)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        p_root = [(r_b * 0.78 * side, -0.10 + 0.030 * i, 0.49 + z_lift - 0.022 * i) for i in range(7)]
        p_tip = [((r_b + 0.43 - 0.03 * abs(i - 3)) * side, 0.03 + 0.064 * i, 0.28 + z_lift - 0.048 * i + 0.02 * (i == 0)) for i in range(7)]
        b5b_ribbon_fin(body, p_root, p_tip, Vector((0, 0, 1)), 0.016, fin_pal(2, True), fin_trim, rows=5, wave=0.044, scallop=0.20, rise=0.0)
        # small pelvic fin (deeply rooted)
        body.tag = "leg_l" if side == 1 else "leg_r"
        v_root = [(0.09 * side, 0.02 + 0.03 * i, 0.29 + z_lift - 0.01 * i) for i in range(5)]
        v_tip = [(0.26 * side, 0.13 + 0.05 * i, 0.07 + z_lift + 0.015 * abs(i - 2)) for i in range(5)]
        b5b_ribbon_fin(body, v_root, v_tip, Vector((0, 0, 1)), 0.014, fin_pal(5, False), fin_trim, rows=3, wave=0.026, scallop=0.16, rise=0.0)

    # Sweeping royal-gown double tail fins (four layered ruffled sheets, deeply rooted & strictly symmetric)
    body.tag = "tail"
    for side in (1, -1):
        for lay, (xo, zlo, zhi, ln) in enumerate(((0.06, 0.10 + z_lift, 0.90 + z_lift, 0.46), (0.15, 0.08 + z_lift, 0.72 + z_lift, 0.56))):
            t_root = [(0.0, 0.30 + 0.004 * i, 0.35 + z_lift + 0.024 * i) for i in range(5)]
            t_tip = [(side * (xo + 0.19 + 0.05 * math.sin(i * 1.3)), 0.34 + ln * (0.78 + 0.22 * math.cos((i / 4.0) * math.pi)), zlo + (zhi - zlo) * (i / 4.0)) for i in range(5)]
            b5b_ribbon_fin(body, t_root, t_tip, Vector((1, 0, 0)), 0.016, fin_pal(7 + lay, True), fin_trim, rows=6, wave=0.058, scallop=0.24, rise=0.0)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14 + z_lift), (0.0, 0.02, 0.44 + z_lift)),
        ("Body", "Root", (0.0, 0.02, 0.44 + z_lift), (0.0, -0.16, 0.47 + z_lift)),
        ("Head", "Body", (0.0, -0.16, 0.47 + z_lift), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.34, 0.42 + z_lift), (0.0, 0.72, 0.44 + z_lift)),
        ("Arm.L", "Body", (r_b * 0.84, -0.05, 0.42 + z_lift), (r_b + 0.30, 0.06, 0.36 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.84, -0.05, 0.42 + z_lift), (-r_b - 0.30, 0.06, 0.36 + z_lift)),
        ("Leg.L", "Root", (0.12, 0.04, 0.26 + z_lift), (0.14, 0.04, 0.06 + z_lift)),
        ("Leg.R", "Root", (-0.12, 0.04, 0.26 + z_lift), (-0.14, 0.04, 0.06 + z_lift)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_starfish_late(spec: dict):
    is_starmie = spec["id"] == "starmiejoe"
    cz = 0.51 if is_starmie else 0.48
    flush_c = (0.0, -0.035, cz)
    flush_r = (0.175, 0.145, 0.175)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"gem": "#c4243e", "layer2": "#542a8c"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.84, 0.84),
        flush_tag="body",
        flush_rim="hi",
        flush_rim_width=0.024,
        flush_protrude=0.015,
    )

    body.tag = "body"
    bevel_star(body, (0.0, 0.04, cz), 0.54 if is_starmie else 0.51, 0.172 if is_starmie else 0.195, 0.145 if is_starmie else 0.15, 5, 0.0, "main", "main", "hi" if not is_starmie else "main")
    if is_starmie:
        body.tag = "tail"
        bevel_star(body, (0.0, 0.14, cz), 0.51, 0.168, 0.125, 5, 36.0, "layer2", "layer2", "layer2")

    # Golden central medallion + radiating golden star-mount straps clear of Joe's face
    body.tag = "body"
    with mat_slot(body, "metal"):
        body.sphere((0.0, -0.02, cz), 0.192 if is_starmie else 0.188, 0.148, 0.192 if is_starmie else 0.188, "hi", segs=12, rings=8)
        bezel_f = [Vector((0.184 * math.cos(2 * math.pi * i / 8), -0.084, cz + 0.184 * math.sin(2 * math.pi * i / 8))) for i in range(8)]
        bezel_b = [Vector((0.228 * math.cos(2 * math.pi * i / 8), 0.018, cz + 0.228 * math.sin(2 * math.pi * i / 8))) for i in range(8)]
        body.loft([bezel_f, bezel_b], "hi", closed=True)
        n_prongs = 8 if is_starmie else 5
        for p_i in range(n_prongs):
            ang = 2.0 * math.pi * (p_i + (0.5 if is_starmie else 0.0)) / n_prongs
            sx_p, sz_p = math.sin(ang), math.cos(ang)
            body.limb(
                [
                    ((sx_p * 0.175, -0.01, cz + sz_p * 0.175), 0.028, 0.022),
                    ((sx_p * (0.295 if is_starmie else 0.275), 0.01, cz + sz_p * (0.295 if is_starmie else 0.275)), 0.022, 0.016),
                ],
                "hi",
                segs=6,
                cap_start="hi",
                cap_end="hi",
            )
        # Golden bezel seat for the ruby gem
        gem_c = (0.0, -0.092, cz - 0.192)
        body.sphere((gem_c[0], gem_c[1] + 0.014, gem_c[2]), 0.056, 0.036, 0.056, "hi", segs=8, rings=5)
    with mat_slot(body, "emissive"):
        body.tag = "body"
        body.sphere(gem_c, 0.044, 0.034, 0.044, "gem", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, cz)),
        ("Body", "Root", (0.0, 0.04, cz), (0.0, 0.04, cz + 0.26)),
        ("Head", "Body", (0.0, 0.04, cz + 0.14), (0.0, 0.04, cz + 0.42)),
        ("Tail", "Body", (0.0, 0.12, cz), (0.0, 0.30, cz)),
        ("Arm.L", "Body", (0.14, 0.04, cz + 0.04), (0.44, 0.04, cz + 0.12)),
        ("Arm.R", "Body", (-0.14, 0.04, cz + 0.04), (-0.44, 0.04, cz + 0.12)),
        ("Leg.L", "Body", (0.08, 0.04, cz - 0.10), (0.28, 0.04, cz - 0.38)),
        ("Leg.R", "Body", (-0.08, 0.04, cz - 0.10), (-0.28, 0.04, cz - 0.38)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="starfish", face_target=(0.0, -0.12, cz))


def build_bivalve_late(spec: dict):
    is_cloyster = spec["id"] == "cloysterjoe"
    cz = 0.56 if is_cloyster else 0.44
    pearl_r = 0.195 if is_cloyster else 0.175
    flush_c = (0.0, -0.06, cz)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=flush_c,
        flush_r=(pearl_r, pearl_r, pearl_r),
        flush_scale=(0.82, 0.82),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.016,
    )
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.sphere(flush_c, pearl_r, pearl_r, pearl_r, "dark", segs=16, rings=10)

    if is_cloyster:
        # Thick, heavy, heavily grooved violet-indigo armored outer bivalve shell + ribbed slate-grey inner chamber + bold conical horns
        with mat_slot(body, "gloss"):
            body.tag = "head"
            # Sharp crown horn rooted deeply in top of pearl/inner chamber (cleanly above Joe's brow)
            body.sphere((0.0, flush_c[1] + 0.01, cz + pearl_r * 0.72), 0.068, 0.068, 0.056, "horn", segs=8, rings=4)
            catmull_tube(
                body,
                [
                    (0.0, flush_c[1] - 0.02, cz + pearl_r * 0.72),
                    (0.0, flush_c[1] - 0.12, cz + pearl_r + 0.10),
                    (0.0, flush_c[1] - 0.22, cz + pearl_r + 0.26),
                ],
                [(0.064, 0.064), (0.040, 0.040), (0.006, 0.006)],
                segs=7,
                samples=2,
                pal_fn="horn",
                cap_start="horn",
                cap_end="horn",
            )

            # Rear armored hinge carapace & clasp behind the inner pearl
            body.tag = "body"
            body.sphere((0.0, 0.18, cz), 0.25, 0.20, 0.35, "main", segs=12, rings=7)
            body.sphere((0.0, 0.24, cz), 0.16, 0.15, 0.24, "hi", segs=10, rings=5)

            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                # Ribbed slate-grey inner shell chamber framing Joe's face cleanly without clipping
                inner_pal = "inner" if "inner" in pal else "dark"
                mantle_pts = [
                    (0.06 * side, 0.08, cz + 0.35),
                    (0.24 * side, -0.02, cz + 0.27),
                    (0.32 * side, -0.06, cz + 0.10),
                    (0.30 * side, -0.05, cz - 0.10),
                    (0.22 * side, -0.01, cz - 0.27),
                    (0.05 * side, 0.08, cz - 0.36),
                    (0.11 * side, 0.18, cz - 0.18),
                    (0.13 * side, 0.20, cz + 0.18),
                ]
                body.bevel_plate(mantle_pts, (0.042 * side, 0.025, 0.0), inner_pal, inner_pal, "dark", bevel=0.22)
                # Fluted slate-grey inner chamber ribs around the pearl
                for rz_in in (-0.22, -0.11, 0.0, 0.11, 0.22):
                    body.cone((0.13 * side, 0.12, cz + rz_in * 0.72), (0.28 * side, -0.02, cz + rz_in), 0.030, inner_pal, segs=5)

                # Thick, heavy, heavily grooved violet-indigo armored outer bivalve shell wing
                outer_pts = [
                    (0.08 * side, 0.04, cz + 0.45),
                    (0.33 * side, -0.05, cz + 0.37),
                    (0.45 * side, -0.09, cz + 0.14),
                    (0.43 * side, -0.07, cz - 0.12),
                    (0.32 * side, -0.01, cz - 0.35),
                    (0.07 * side, 0.10, cz - 0.45),
                    (0.17 * side, 0.25, cz - 0.20),
                    (0.19 * side, 0.27, cz + 0.20),
                ]
                body.bevel_plate(outer_pts, (0.088 * side, 0.06, 0.0), "main", "main", "hi", bevel=0.24)
                # Heavy armored dorsal shell dome + deep radial armor grooves/ribs
                body.sphere((0.24 * side, 0.10, cz), 0.18, 0.22, 0.37, "main", segs=12, rings=7)
                for rz_off, y_off in ((-0.26, 0.04), (-0.13, 0.00), (0.0, -0.02), (0.13, 0.00), (0.26, 0.04)):
                    body.cone((0.17 * side, 0.16, cz + rz_off * 0.55), (0.43 * side, -0.06 + y_off, cz + rz_off), 0.044, "hi", segs=5)
                    body.cone((0.19 * side, 0.14, cz + rz_off * 0.55 + 0.04), (0.40 * side, -0.04 + y_off, cz + rz_off + 0.04), 0.026, "dark", segs=4)

                # Bold, thick conical ivory/purple shell horns rooted in heavy armored sockets (replacing thin straight sticks)
                horn_specs = [
                    ((0.12 * side, 0.07, cz + 0.40), (0.25 * side, 0.15, cz + 0.62), 0.086),
                    ((0.28 * side, 0.01, cz + 0.33), (0.64 * side, -0.08, cz + 0.60), 0.108),
                    ((0.37 * side, -0.02, cz + 0.15), (0.66 * side, -0.07, cz + 0.25), 0.094),
                    ((0.39 * side, 0.00, cz - 0.05), (0.65 * side, -0.03, cz - 0.12), 0.092),
                    ((0.32 * side, 0.03, cz - 0.24), (0.56 * side, 0.02, cz - 0.43), 0.086),
                    ((0.15 * side, 0.07, cz - 0.37), (0.30 * side, 0.06, cz - 0.56), 0.076),
                ]
                for b_pt, t_pt, r_sp in horn_specs:
                    b_v = Vector(b_pt)
                    t_v = Vector(t_pt)
                    m_v = b_v.lerp(t_v, 0.26)
                    # Heavy purple/violet armored horn socket collar + thick conical ivory tip
                    body.cone(b_v, m_v + (t_v - b_v).normalized() * 0.04, r_sp, "main", segs=7)
                    body.cone(m_v, t_v, (r_sp * 0.80, 0.008), "horn", segs=7)
                # Secondary outer dorsal shell horns on the rear carapace
                for b_pt, t_pt, r_sp in (
                    ((0.28 * side, 0.20, cz + 0.18), (0.48 * side, 0.34, cz + 0.32), 0.074),
                    ((0.28 * side, 0.20, cz - 0.16), (0.48 * side, 0.34, cz - 0.28), 0.070),
                ):
                    body.cone(b_pt, t_pt, (r_sp, 0.008), "horn", segs=6)
    else:
        # Shellder: sharper ridged violet upper & lower bivalve shells + upper horns + bold flat lolling pink tongue below chin
        with mat_slot(body, "gloss"):
            # Upper ridged dome shell with fluted scalloped front lip
            body.tag = "arm_l"
            up_sec = core.Sec(
                [
                    (cz + 0.105, -0.03, 0.29, 0.28, 0.27),
                    (cz + 0.185, 0.01, 0.26, 0.24, 0.24),
                    (cz + 0.26, 0.05, 0.16, 0.15, 0.15),
                ],
                pf=0.90,
                pb=1.0,
            )
            up_rings = [up_sec.ring(z, 14) for z in up_sec.z]
            for i, v in enumerate(up_rings[0]):
                if i % 2 == 0:
                    v.z -= 0.015
                    v.x *= 1.04
                    v.y *= 1.04
            body.loft(up_rings, lambda k, i: "hi" if (k == 1 and i % 3 == 0) else "main", cap_start="dark", cap_end="main")
            # Sharp dorsal shell ridges & twin upper shell horns
            for rx_r in (-0.10, 0.0, 0.10):
                body.cone((rx_r, 0.06, cz + 0.24), (rx_r * 1.4, -0.22, cz + 0.13), 0.028, "hi", segs=5)
            for side in (1, -1):
                body.cone((0.18 * side, 0.05, cz + 0.21), (0.31 * side, 0.12, cz + 0.37), 0.048, "main", segs=6)
            # Rear spiral hinge knob
            body.tag = "body"
            body.sphere((0.0, 0.25, cz + 0.02), 0.12, 0.11, 0.13, "main", segs=10, rings=5)

            # Lower ridged bivalve shell with flared lateral wings
            body.tag = "arm_r"
            lo_sec = core.Sec(
                [
                    (cz - 0.27, 0.04, 0.17, 0.16, 0.16),
                    (cz - 0.19, 0.00, 0.26, 0.25, 0.24),
                    (cz - 0.115, -0.03, 0.28, 0.26, 0.26),
                ],
                pf=0.90,
                pb=1.0,
            )
            lo_rings = [lo_sec.ring(z, 14) for z in lo_sec.z]
            for i, v in enumerate(lo_rings[-1]):
                if i % 2 == 0:
                    v.z += 0.010
                    v.x *= 1.04
            body.loft(lo_rings, "main", cap_start="main", cap_end="dark")
            for side in (1, -1):
                body.cone((0.18 * side, 0.08, cz - 0.145), (0.30 * side, 0.18, cz - 0.22), 0.036, "main", segs=6)

            # Bold wide lolling pink tongue strictly below Joe's chin
            body.tag = "body"
            tongue_pal = "tongue" if "tongue" in pal else "hi"
            catmull_tube(
                body,
                [(0.0, -0.10, cz - 0.15), (0.0, -0.25, cz - 0.21), (0.0, -0.37, cz - 0.31)],
                [(0.076, 0.028), (0.088, 0.024), (0.068, 0.016)],
                segs=10,
                samples=2,
                pal_fn=tongue_pal,
                cap_start=tongue_pal,
                cap_end=tongue_pal,
            )
            body.sphere((0.0, -0.37, cz - 0.31), 0.068, 0.032, 0.018, tongue_pal, segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, cz)),
        ("Body", "Root", (0.0, 0.02, cz), (0.0, 0.02, cz + 0.22)),
        ("Head", "Body", (0.0, -0.06, cz), (0.0, -0.10, cz + 0.20)),
        ("Tail", "Body", (0.0, 0.18, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (0.14, 0.04, cz), (0.38, -0.04, cz + 0.12)),
        ("Arm.R", "Body", (-0.14, 0.04, cz), (-0.38, -0.04, cz + 0.12)),
        ("Leg.L", "Root", (0.14, 0.0, 0.16), (0.14, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.16), (-0.14, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="bivalve", face_target=flush_c)


def build_seal_late(spec: dict):
    is_dewgong = spec["id"] == "dewgongjoe"
    z_lift = 0.085 if is_dewgong else 0.045
    head_c = (0.0, -0.34, (0.49 if is_dewgong else 0.43) + z_lift)
    head_r = (0.155, 0.148, 0.128) if is_dewgong else (0.154, 0.146, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tongue": "#ea6d98", "snow": "#f5f8fc", "snow_sh": "#dce7f3"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="snow",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
    )
    body.tag = "head"
    # Cute snowy-white snout pad strictly below chin + tiny upward fangs + sharper forehead horn
    snout_pal = "hi" if not is_dewgong else "snow"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.66, head_c[2] - head_r[2] * 0.62), 0.076, 0.054, 0.035, snout_pal, segs=10, rings=5)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone(
                (0.042 * side, head_c[1] - head_r[1] * 0.76, head_c[2] - head_r[2] * 0.74),
                (0.046 * side, head_c[1] - head_r[1] * 0.84, head_c[2] - head_r[2] * 0.74 + (0.038 if not is_dewgong else -0.030)),
                0.014,
                "horn",
                segs=5,
            )
        if not is_dewgong:
            body.sphere((0.0, head_c[1] - head_r[1] * 0.88, head_c[2] - head_r[2] * 0.90), 0.030, 0.024, 0.015, "tongue", segs=8, rings=4)
        if is_dewgong:
            body.cone(
                (0.0, head_c[1] - 0.025, head_c[2] + head_r[2] * 0.56),
                (0.0, head_c[1] - 0.135, head_c[2] + head_r[2] * 0.72 + 0.26),
                0.048,
                "horn",
                segs=8,
            )
        else:
            body.cone(
                (0.0, head_c[1] - 0.032, head_c[2] + head_r[2] * 0.76),
                (0.0, head_c[1] - 0.12, head_c[2] + head_r[2] * 0.76 + 0.195),
                0.034,
                "horn",
                segs=7,
            )

    # Plumper snowy-white seal/manatee (Seel) or graceful S-arched sea-lion (Dewgong)
    if is_dewgong:
        ctrl = [
            (0.0, head_c[1] + 0.035, head_c[2] - 0.065),
            (0.0, -0.25, 0.34 + z_lift),
            (0.0, -0.06, 0.20 + z_lift),
            (0.0, 0.18, 0.145 + z_lift),
            (0.0, 0.44, 0.195 + z_lift),
            (0.0, 0.64, 0.36 + z_lift),
            (0.0, 0.70, 0.50 + z_lift),
        ]
        r_b = 0.245
        rads = [
            (0.112, 0.108),
            (r_b * 0.80, r_b * 0.76),
            (r_b, r_b * 0.88),
            (r_b * 0.80, r_b * 0.74),
            (r_b * 0.48, r_b * 0.44),
            (0.092, 0.072),
            (0.066, 0.048),
        ]
    else:
        ctrl = [
            (0.0, head_c[1] + 0.035, head_c[2] - 0.075),
            (0.0, -0.22, 0.29 + z_lift),
            (0.0, -0.02, 0.175 + z_lift),
            (0.0, 0.25, 0.140 + z_lift),
            (0.0, 0.52, 0.22 + z_lift),
            (0.0, 0.72, 0.36 + z_lift),
        ]
        r_b = 0.232
        rads = [(0.110, 0.106), (r_b * 0.88, r_b * 0.82), (r_b, r_b * 0.88), (r_b * 0.76, r_b * 0.70), (r_b * 0.42, r_b * 0.40), (0.066, 0.048)]

    def seal_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.z < -0.18 or (center.y < -0.02 and nrm.y < -0.25):
            return "snow"
        if nrm.z > 0.45 and center.y > 0.15:
            return "snow_sh" if is_dewgong else "snow"
        return "snow"

    pts, _ = catmull_tube(body, ctrl, rads, segs=16 if is_dewgong else 14, samples=3, tag_fn=lambda t: "tail" if t > 0.60 else "body", cap_start="snow", cap_end="snow_sh", pal_pos_fn=seal_pal, up_hint=Vector((1, 0, 0)))
    seam_i = next(i for i in range(len(pts)) if i / max(1, len(pts) - 1) > 0.60)
    p_seam = tuple(pts[seam_i])
    w_body, w_tail = _radial_seam_weight_fns(pts[seam_i], half_w=0.22, b_a="Body", b_b="Tail")

    # Graceful S-arched long sleek flippers (Dewgong) or plump paddle flippers (Seel)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        if is_dewgong:
            b = Vector((r_b * 0.62 * side, -0.14, 0.17 + z_lift))
            m = Vector(((r_b + 0.21) * side, -0.18, 0.09 + z_lift))
            t = Vector(((r_b + 0.46) * side, -0.02, 0.015 + z_lift))
            curved_blade(body, b, m, t, 0.145, 0.195, 0.042, "snow", "snow_sh", up_hint=Vector((0.0, -0.65, 0.75)))
        else:
            b = Vector((r_b * 0.78 * side, -0.15, 0.16 + z_lift))
            m = Vector(((r_b + 0.15) * side, -0.20, 0.09 + z_lift))
            t = Vector(((r_b + 0.28) * side, -0.14, 0.02 + z_lift))
            curved_blade(body, b, m, t, 0.145, 0.180, 0.046, "snow", "snow_sh", up_hint=Vector((0.0, -0.7, 0.7)))

    # Lush broad flowing dual-lobed mermaid tail fluke (Dewgong) or plump 2-lobed fluke (Seel)
    body.tag = "tail"
    t_tip = Vector(ctrl[-1])
    if is_dewgong:
        for side in (1, -1):
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.20 * side, 0.08, 0.09)),
                t_tip + Vector((0.38 * side, 0.16, 0.14)),
                0.155,
                0.220,
                0.028,
                "snow",
                "snow_sh",
                up_hint=Vector((0, -0.5, 1)),
            )
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.10 * side, 0.11, 0.11)),
                t_tip + Vector((0.18 * side, 0.22, 0.18)),
                0.125,
                0.165,
                0.024,
                "snow_sh",
                "snow",
                up_hint=Vector((0, -0.5, 1)),
            )
    else:
        for side in (1, -1):
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.12 * side, 0.12, 0.08)),
                t_tip + Vector((0.23 * side, 0.22, 0.14)),
                0.110,
                0.165,
                0.028,
                "snow",
                "snow_sh",
                up_hint=Vector((0, -0.5, 1)),
            )

    bones = [
        ("Root", None, (0.0, 0.04, 0.10 + z_lift), (0.0, -0.10, 0.22 + z_lift)),
        ("Body", "Root", (0.0, -0.10, 0.22 + z_lift), (0.0, head_c[1] + 0.035, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, head_c[1] + 0.035, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", p_seam, t_tip),
        ("Arm.L", "Body", (r_b * 0.80, -0.14, 0.16 + z_lift), (r_b + 0.32, -0.10, 0.02 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.80, -0.14, 0.16 + z_lift), (-r_b - 0.32, -0.10, 0.02 + z_lift)),
        ("Leg.L", "Root", (0.12, 0.24, 0.14 + z_lift), (0.12, 0.24, 0.02 + z_lift)),
        ("Leg.R", "Root", (-0.12, 0.24, 0.14 + z_lift), (-0.12, 0.24, 0.02 + z_lift)),
    ]
    finish_late_creature(
        spec,
        col,
        mat_pal,
        body,
        bones,
        anim_kind="swim",
        face_target=head_c,
        weight_overrides={"body": w_body, "tail": w_tail},
    )


def build_sludge_late(spec: dict):
    # v6: thick oozing dripping sludge-wave skirts, heavy slumped shoulders, thick melting arms with lumpy fingers,
    # organic puddle base. Joe's flush face window stays completely clear (nothing in front of it).
    is_muk = spec["id"] == "mukjoe"
    r = 0.36 if is_muk else 0.23
    fc = (0.0, -0.145 if is_muk else -0.130, 0.55 if is_muk else 0.42)
    fr = (r * 0.88, r * 0.78, r * 0.76)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.76, 0.74) if is_muk else (0.80, 0.78),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.017,
    )
    body.tag = "body"
    segs = 24
    ph = 1.1 if is_muk else 0.65

    def wave(th, k=1.0):
        return 0.55 * math.sin(3 * th + ph * k) + 0.35 * math.cos(5 * th - 0.5) + 0.25 * math.sin(7 * th + 1.2)

    def wring(z, cy, rx, ry, amp, k=1.0, front_damp=1.0, dz=0.0):
        pts = []
        for i in range(segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            fd = 1.0 - (1.0 - front_damp) * max(0.0, -math.sin(th)) ** 2
            w = 1.0 + amp * fd * wave(th, k)
            pts.append(Vector((math.cos(th) * rx * w, cy + math.sin(th) * ry * w, max(0.0, z + dz * math.sin(5 * th + k)))))
        return pts

    with mat_slot(body, "gloss"):
        # Organic lobed puddle base spreading around the feet
        pud = [
            wring(0.0, 0.04, r * 2.75, r * 2.55, 0.26, 0.4),
            wring(0.030, 0.04, r * 2.70, r * 2.50, 0.24, 0.5),
            wring(0.075, 0.035, r * 2.22, r * 2.05, 0.20, 0.7),
        ]
        body.loft(pud, lambda k, i: "dark" if (k == 0 or i % 6 == 0) else "main", cap_start="dark", cap_end="main")

        # Taller rising molten sludge body: wide flaring ooze skirt rising into slumped shoulders and tall back-slumped crown
        body_rings = []
        keys = [
            (0.05, 0.035, r * 2.10, r * 1.90, 0.22, 0.8, 0.8, 0.014),
            (0.16, 0.025, r * 1.75, r * 1.56, 0.16, 1.0, 0.6, 0.016),
            (0.29, 0.010, r * 1.42, r * 1.24, 0.10, 1.3, 0.4, 0.0),
            (fc[2] - fr[2] * 0.34, fc[1] + 0.075, fr[0] * 1.28, fr[1] * 1.02, 0.05, 1.4, 0.0, 0.0),
            (fc[2] + fr[2] * 0.32, fc[1] + 0.085, fr[0] * 1.30, fr[1] * 1.02, 0.05, 1.6, 0.0, 0.0),
            (fc[2] + fr[2] * 0.78, fc[1] + 0.105, fr[0] * 1.12, fr[1] * 1.08, 0.06, 1.8, 0.0, 0.0),
            (fc[2] + fr[2] * 1.10, fc[1] + 0.175, fr[0] * 0.80, fr[1] * 0.88, 0.06, 2.0, 0.0, 0.0),
            (fc[2] + fr[2] * 1.28, fc[1] + 0.240, fr[0] * 0.40, fr[1] * 0.46, 0.05, 2.2, 0.0, 0.0),
        ]
        for z, cy, rx, ry, amp, k, fd, dz in keys:
            body_rings.append(wring(z, cy, rx, ry, amp, k, front_damp=fd, dz=dz))
        body.loft(body_rings, lambda k, i: "dark" if (k == 0 and i % 4 == 0) else "main", cap_start="main", cap_end="main")

        # Dripping sludge-wave skirt lobes (thick scalloped curtains) + hanging drips, all below Joe's face window
        n_lobes = 10 if is_muk else 8
        for j in range(n_lobes):
            th = -math.pi / 2 + 2.0 * math.pi * (j + 0.5) / n_lobes
            rr = r * (1.72 + 0.20 * math.sin(3 * th + ph))
            lx, ly = math.cos(th) * rr, 0.02 + math.sin(th) * rr * 0.92
            lz = 0.105 + 0.015 * math.sin(2 * th)
            sz = r * (0.62 + 0.12 * math.cos(4 * th + ph))
            body.sphere((lx, ly, lz), sz, sz * 0.95, 0.088 if is_muk else 0.070, "main" if j % 2 else "hi", segs=9, rings=5)
            body.cone(
                (lx * 1.04, ly * 1.02, lz - 0.01),
                (lx * 1.05, ly * 1.03, 0.012),
                (sz * 0.34, sz * 0.30), "dark" if j % 3 == 0 else "main", segs=6, r_tip=0.010,
            )

        # Slumped shoulder blobs fused into the upper body (kept beside, never in front of, Joe's face)
        for side in (1, -1):
            body.sphere((side * (fr[0] * 1.30 + 0.02), fc[1] + 0.10, fc[2] - 0.02), r * 0.60, r * 0.58, r * 0.50, "main", segs=10, rings=6)
            body.sphere((side * (fr[0] * 1.42 + 0.05), fc[1] + 0.13, fc[2] - 0.16), r * 0.52, r * 0.50, r * 0.42, "dark" if side > 0 else "main", segs=9, rings=5)
        # Back-slump lumps and bubbling ooze blobs on the crown
        for bx, by, bz, rx, ry, rz, p_k in (
            (r * 0.28, fc[1] + r * 1.25, fc[2] + fr[2] * 0.52, r * 0.62, r * 0.58, r * 0.46, "hi"),
            (-r * 0.46, fc[1] + r * 1.10, fc[2] + fr[2] * 0.15, r * 0.56, r * 0.52, r * 0.44, "main"),
            (r * 0.10, fc[1] + r * 1.55, fc[2] - fr[2] * 0.35, r * 0.74, r * 0.62, r * 0.52, "dark"),
            (-r * 0.30, fc[1] + r * 0.70, fc[2] + fr[2] * 1.02, r * 0.38, r * 0.36, r * 0.30, "hi"),
        ):
            body.sphere((bx, by, bz), rx, ry, rz, p_k, segs=10, rings=5)

        # Massive reaching dripping sludge arms with chunky 3-fingered hands + hanging drips
        arm_r = 0.145 if is_muk else 0.102
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sh = (side * (fr[0] * 1.18), fc[1] + 0.06, fc[2] - 0.02)
            el = (side * (fr[0] * 1.55 + 0.12), fc[1] - 0.14, fc[2] - 0.06)
            wr = (side * (fr[0] * 1.62 + 0.22), fc[1] - (0.42 if is_muk else 0.28), fc[2] - (0.14 if is_muk else 0.10))
            catmull_tube(
                body, [sh, el, wr],
                [(arm_r * 1.25, arm_r * 1.12), (arm_r * 1.08, arm_r * 0.96), (arm_r * 0.98, arm_r * 0.84)],
                segs=10, samples=3, pal_fn="main", cap_start="main", cap_end="main",
            )
            body.sphere(el, arm_r * 1.16, arm_r * 1.08, arm_r * 1.02, "hi" if side > 0 else "main", segs=9, rings=5)
            # Chunky reaching palm + 3 thick melting sludge fingers + hanging ooze drips
            body.sphere((wr[0], wr[1] - arm_r * 0.42, wr[2] - 0.005), arm_r * 1.12, arm_r * 1.06, arm_r * 0.76, "main", segs=9, rings=5)
            for f_i, f_off in enumerate((-1.0, 0.0, 1.0)):
                fx = wr[0] + f_off * arm_r * 0.68
                fy = wr[1] - arm_r * (1.35 + 0.22 * (1.0 - abs(f_off)))
                body.sphere((fx, fy, wr[2] - 0.015), arm_r * 0.34, arm_r * 0.54, arm_r * 0.34, "dark" if f_i == 1 else "main", segs=7, rings=4)
            body.cone((el[0], el[1] - 0.01, el[2] - arm_r * 0.55), (el[0], el[1] - 0.02, 0.04), (arm_r * 0.55, arm_r * 0.48), "dark", segs=6, r_tip=0.012)
            body.cone((wr[0], wr[1] - 0.02, wr[2] - arm_r * 0.45), (wr[0], wr[1] - 0.03, 0.015), (arm_r * 0.42, arm_r * 0.36), "main", segs=6, r_tip=0.010)

    arm_reach = 0.30 if is_muk else 0.20
    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.20)),
        ("Body", "Root", (0.0, 0.0, 0.20), (0.0, fc[1], fc[2] + 0.16)),
        ("Head", "Body", (0.0, fc[1], fc[2]), (0.0, fc[1], fc[2] + fr[2])),
        ("Tail", "Body", (0.0, r * 0.85, 0.14), (0.0, r * 1.45, 0.16)),
        ("Arm.L", "Body", (fr[0] * 1.22, fc[1] + 0.06, fc[2] - 0.02), (fr[0] * 1.30 + 0.20, fc[1] - arm_reach, 0.10)),
        ("Arm.R", "Body", (-fr[0] * 1.22, fc[1] + 0.06, fc[2] - 0.02), (-fr[0] * 1.30 - 0.20, fc[1] - arm_reach, 0.10)),
        ("Leg.L", "Root", (r * 0.72, 0.0, 0.14), (r * 0.72, 0.0, 0.02)),
        ("Leg.R", "Root", (-r * 0.72, 0.0, 0.14), (-r * 0.72, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=fc)


# ======================================================================================
# SECTION C: Exeggcute/Exeggutor, Koffing/Weezing, Kangaskhan, Eeveelutions & Quadrupeds (11 species)
# ======================================================================================
def build_exeggcute_late(spec: dict):
    # 6 multi-Joe pink eggs in a tightly clustered 2-row nest (staggered heights, touching solidly = 0 floating clusters)
    # with one prominent cracked front-right egg showing glossy golden yolk!
    eggs = [
        ("body", (0.00, -0.14, 0.17), (0.138, 0.132, 0.172), True, False),
        ("arm_l", (0.22, -0.09, 0.18), (0.132, 0.128, 0.165), True, False),
        ("arm_r", (-0.21, -0.10, 0.20), (0.136, 0.132, 0.172), True, True),
        ("leg_l", (0.17, 0.13, 0.27), (0.130, 0.126, 0.162), True, False),
        ("leg_r", (-0.17, 0.13, 0.26), (0.130, 0.126, 0.162), True, False),
        ("tail", (0.00, 0.10, 0.30), (0.134, 0.130, 0.168), True, False),
    ]
    _, c0, r0, _, _ = eggs[0]
    extra_f = []
    for tag, ctr, rads, has_f, is_crk in eggs[1:]:
        if not has_f:
            continue
        if is_crk:
            extra_f.append((tag, (ctr[0], ctr[1], ctr[2] - rads[2] * 0.16), (rads[0], rads[1], rads[2] * 0.78), (0.72, 0.66), None, 0.009))
        else:
            extra_f.append((tag, ctr, rads, (0.76, 0.74), None, 0.009))

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"yolk": "#facc15"},
        face_mode="flush",
        flush_c=c0,
        flush_r=r0,
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.009,
        extra_flush_heads=extra_f,
    )
    with mat_slot(body, "gloss"):
        for tag, ctr, (rx, ry, rz), _hf, is_crk in eggs:
            body.tag = tag
            if not is_crk:
                body.sphere(ctr, rx, ry, rz, "main", segs=14, rings=8)
            else:
                # Prominent cracked front egg with jagged rim & glossy golden yolk dome!
                cz_b = ctr[2] - rz * 0.16
                crk_sec = core.Sec(
                    [
                        (ctr[2] - rz, ctr[1], rx * 0.25, ry * 0.25, ry * 0.25),
                        (ctr[2] - rz * 0.55, ctr[1], rx * 0.88, ry * 0.88, ry * 0.88),
                        (cz_b, ctr[1], rx, ry, ry),
                        (ctr[2] + rz * 0.36, ctr[1], rx * 0.88, ry * 0.88, ry * 0.88),
                    ],
                    pf=0.96,
                    pb=1.0,
                )
                rings = [crk_sec.ring(z, 12) for z in crk_sec.z]
                for ring in rings:
                    for v in ring:
                        v.x += ctr[0]
                for i, v in enumerate(rings[-1]):
                    v.z += 0.034 if (i % 2 == 0) else -0.016
                body.loft(rings, "main", cap_start="main", cap_end="dark")
                body.sphere((ctr[0], ctr[1], ctr[2] + rz * 0.26), rx * 0.64, ry * 0.64, rz * 0.28, "yolk", segs=10, rings=5)

    e_map = {t: c for t, c, _, _, _ in eggs}
    bones = [
        ("Root", None, (0.0, 0.02, 0.04), (0.0, 0.02, 0.14)),
        ("Body", "Root", (e_map["body"][0], e_map["body"][1], 0.04), (e_map["body"][0], e_map["body"][1], 0.32)),
        ("Head", "Body", (e_map["body"][0], e_map["body"][1], 0.20), (e_map["body"][0], e_map["body"][1], 0.38)),
        ("Tail", "Root", (e_map["tail"][0], e_map["tail"][1], 0.16), (e_map["tail"][0], e_map["tail"][1], 0.44)),
        ("Arm.L", "Root", (e_map["arm_l"][0], e_map["arm_l"][1], 0.04), (e_map["arm_l"][0], e_map["arm_l"][1], 0.30)),
        ("Arm.R", "Root", (e_map["arm_r"][0], e_map["arm_r"][1], 0.04), (e_map["arm_r"][0], e_map["arm_r"][1], 0.30)),
        ("Leg.L", "Root", (e_map["leg_l"][0], e_map["leg_l"][1], 0.12), (e_map["leg_l"][0], e_map["leg_l"][1], 0.38)),
        ("Leg.R", "Root", (e_map["leg_r"][0], e_map["leg_r"][1], 0.12), (e_map["leg_r"][0], e_map["leg_r"][1], 0.38)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.02, 0.24))


def build_exeggutor_late(spec: dict):
    head_c = (0.0, -0.13, 1.03)
    head_r = (0.178, 0.170, 0.170)
    c_l = (0.27, -0.06, 0.98)
    c_r = (-0.27, -0.06, 0.98)
    sub_r = (0.166, 0.158, 0.160)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"bark": "#b89358", "leaf": "#3da844", "claw": "#f5f2e8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.80),
        extra_sculpted_heads=[
            ("arm_l", c_l, sub_r, "main", None, (0.82, 0.80)),
            ("arm_r", c_r, sub_r, "main", None, (0.82, 0.80)),
        ],
    )
    # Thick sturdy textured palm-tree trunk with stepped bark rings & root flare
    body.tag = "body"
    hip_z = 0.25
    top_z = 0.89
    trunk_keys = [
        (hip_z - 0.03, 0.02, 0.300, 0.265, 0.285),
        (hip_z + 0.08, 0.012, 0.295, 0.262, 0.280),
        (hip_z + 0.14, 0.008, 0.248, 0.222, 0.238),
        (hip_z + 0.18, 0.006, 0.276, 0.245, 0.264),
        (hip_z + 0.30, 0.002, 0.232, 0.208, 0.224),
        (hip_z + 0.34, 0.000, 0.258, 0.232, 0.248),
        (hip_z + 0.46, -0.006, 0.214, 0.194, 0.208),
        (hip_z + 0.50, -0.010, 0.238, 0.214, 0.228),
        (hip_z + 0.60, -0.018, 0.196, 0.180, 0.190),
        (top_z, -0.03, 0.206, 0.190, 0.200),
    ]
    trunk = core.Sec(trunk_keys, pf=0.92, pb=1.0)
    with mat_slot(body, "matte"):
        body.loft([trunk.ring(z, 16) for z in trunk.z], lambda k, _i: "bark" if k % 2 == 1 else "main", cap_start="main", cap_end="main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.205, hip_z + 0.03, 0.112, 0.084, "main", "main", pal_claw="claw", claw_count=2, foot_size=(0.165, 0.210, 0.070))

    # Coconut collar bowls seating all 3 large plump coconut heads tightly into the palm crown
    body.tag = "head"
    body.sphere((0.0, -0.04, 0.92), 0.206, 0.196, 0.120, "bark", segs=10, rings=5)
    for t_h, ch in (("arm_l", c_l), ("arm_r", c_r)):
        body.tag = t_h
        body.limb([((0.095 * (1 if t_h == "arm_l" else -1), -0.02, 0.85), 0.098, 0.098), ((ch[0], ch[1] + 0.02, ch[2] - 0.075), 0.114, 0.114)], "bark", segs=8)

    # Lush broad arching 6-frond tropical emerald palm canopy (arranged cleanly above & clear of all 3 faces!)
    body.tag = "head"
    with mat_slot(body, "matte"):
        crown_pt = Vector((0.0, 0.03, 1.24))
        body.sphere(crown_pt, 0.185, 0.185, 0.105, "dark", segs=10, rings=5)
        frond_angles_deg = (-140.0, -40.0, 5.0, 55.0, 125.0, 175.0)
        for deg in frond_angles_deg:
            ang = math.radians(deg)
            dx, dy = math.cos(ang), math.sin(ang)
            b = crown_pt + Vector((dx * 0.05, dy * 0.05, 0.02))
            m = crown_pt + Vector((dx * 0.52, dy * 0.52, 0.34))
            t = crown_pt + Vector((dx * 1.04, dy * 1.04, 0.02 if dy < 0 else -0.06))
            curved_blade(body, b, m, t, 0.245, 0.340, 0.038, "leaf", "dark", up_hint=Vector((0, 0, 1)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.03, top_z)),
        ("Head", "Body", (0.0, -0.03, top_z), (0.0, -0.11, 1.28)),
        ("Tail", "Body", (0.0, 0.15, 0.28), (0.0, 0.38, 0.34)),
        ("Arm.L", "Body", (0.08, -0.02, 0.84), (c_l[0], c_l[1], c_l[2] + 0.16)),
        ("Arm.R", "Body", (-0.08, -0.02, 0.84), (c_r[0], c_r[1], c_r[2] + 0.16)),
        ("Leg.L", "Root", (0.195, 0.0, hip_z), (0.205, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.195, 0.0, hip_z), (-0.205, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.06, 0.98))


def build_koffing_family_late(spec: dict):
    is_weezing = spec["id"] == "weezingjoe"
    r1 = 0.31 if not is_weezing else 0.28
    c1 = (0.16, -0.04, 0.50) if is_weezing else (0.0, -0.02, 0.50)
    c2 = (-0.23, -0.02, 0.44)
    r2 = 0.215
    extra_f = [("head", c2, (r2, r2, r2), (0.64, 0.60), None, 0.010)] if is_weezing else None

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"gas": "#ede6a4", "skull": "#f2ebc2"},
        face_mode="flush",
        flush_c=c1,
        flush_r=(r1, r1, r1),
        flush_scale=(0.64, 0.60) if is_weezing else (0.62, 0.58),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.010,
        extra_flush_heads=extra_f,
    )
    _register_fx("gas", "Body", (0.0, 0.0, 0.48), (0.0, 0.22, 0.58))

    def _add_skull_crossbones(ctr: tuple[float, float, float], rad: float, scale: float):
        sk_c = Vector((ctr[0], ctr[1] - rad * 0.83, ctr[2] - rad * 0.53))
        body.sphere(sk_c, 0.048 * scale, 0.026 * scale, 0.040 * scale, "skull", segs=12, rings=7)
        body.sphere(sk_c + Vector((0.0, -0.004 * scale, -0.024 * scale)), 0.028 * scale, 0.018 * scale, 0.020 * scale, "skull", segs=10, rings=5)
        for ex_s in (-0.017 * scale, 0.017 * scale):
            body.sphere(sk_c + Vector((ex_s, -0.022 * scale, 0.003 * scale)), 0.012 * scale, 0.009 * scale, 0.012 * scale, "dark", segs=8, rings=4)
        for rot_z in (28.0, -28.0):
            ang = math.radians(rot_z)
            dx_b, dz_b = math.cos(ang) * 0.068 * scale, math.sin(ang) * 0.068 * scale
            p_a = sk_c + Vector((-dx_b, -0.002 * scale, -0.040 * scale - dz_b))
            p_b = sk_c + Vector((dx_b, -0.002 * scale, -0.040 * scale + dz_b))
            body.limb([(p_a, 0.011 * scale, 0.010 * scale), (p_b, 0.011 * scale, 0.010 * scale)], "skull", segs=8, cap_start="skull", cap_end="skull")
            for end_p in (p_a, p_b):
                body.sphere(end_p, 0.015 * scale, 0.012 * scale, 0.015 * scale, "skull", segs=8, rings=5)

    body.tag = "body"
    body.sphere(c1, r1, r1, r1, "main", segs=22, rings=14)
    _add_skull_crossbones(c1, r1, 1.05 if not is_weezing else 0.96)

    if is_weezing:
        # Thick smooth organic fleshy-purple bridge + twin mine + rear gas bud
        mid_b = ((c1[0] + c2[0]) * 0.5, (c1[1] + c2[1]) * 0.5 + 0.02, (c1[2] + c2[2]) * 0.5)
        catmull_tube(body, [c1, mid_b, c2], [(0.16, 0.16), (0.125, 0.125), (0.145, 0.145)], segs=14, samples=3, pal_fn="main")
        body.tag = "head"
        body.sphere(c2, r2, r2, r2, "main", segs=18, rings=12)
        _add_skull_crossbones(c2, r2, 0.78)
        body.tag = "body"
        catmull_tube(body, [mid_b, (-0.04, 0.16, 0.43), (-0.04, 0.30, 0.40)], [(0.095, 0.095), (0.072, 0.072), (0.078, 0.078)], segs=12, samples=2, pal_fn="main")
        body.tag = "tail"
        body.sphere((-0.04, 0.33, 0.40), 0.105, 0.105, 0.105, "main", segs=14, rings=9)

    # Chunky beveled crater gas-vent nozzles solidly embedded into the sphere(s)
    nozzle_groups = [
        ("body", c1, r1, [(0.74, 0.08, 0.68), (0.10, 0.35, 0.92), (0.76, -0.06, -0.64), (0.12, 0.84, 0.42), (0.48, 0.72, -0.36)] if is_weezing else [(0.72, 0.10, 0.68), (-0.72, 0.10, 0.68), (0.68, -0.10, -0.62), (-0.68, -0.10, -0.62), (0.0, 0.86, 0.42), (0.0, 0.78, -0.52)]),
    ]
    if is_weezing:
        nozzle_groups.append(("head", c2, r2, [(-0.74, 0.08, 0.66), (-0.72, -0.08, -0.66), (-0.42, 0.76, 0.38), (-0.18, 0.40, 0.88)]))
        nozzle_groups.append(("tail", (-0.04, 0.33, 0.40), 0.105, [(0.0, 0.96, 0.25)]))

    for tag, ctr, rad, nozzle_dirs in nozzle_groups:
        body.tag = tag
        vc = Vector(ctr)
        n_scale = min(1.0, rad / 0.24)
        for dx, dy, dz in nozzle_dirs:
            d = Vector((dx, dy, dz)).normalized()
            u, v = core.ortho_frame(d, Vector((0, 0, 1)))
            p_base = vc + d * (rad * 0.86)
            p_mid = vc + d * (rad * 1.14)
            p_rim = vc + d * (rad * 1.24)
            p_in = vc + d * (rad * 1.02)
            r_b = core.axis_ring(p_base, u, v, 0.068 * n_scale, 0.068 * n_scale, 12)
            r_m = core.axis_ring(p_mid, u, v, 0.062 * n_scale, 0.062 * n_scale, 12)
            r_o = core.axis_ring(p_rim, u, v, 0.056 * n_scale, 0.056 * n_scale, 12)
            r_i = core.axis_ring(p_rim - d * 0.005, u, v, 0.034 * n_scale, 0.034 * n_scale, 12)
            vr = body.loft([r_b, r_m, r_o, r_i], lambda k, _i: "main" if k <= 1 else "dark", closed=True)
            body.fan(vr[-1], p_in, "dark", flip=True)

    # Soft rounded pale-cream-yellow matte gas puffs (2 cohesive floating clouds on fx_a / fx_b)
    clouds = (
        ("fx_a", (c1[0] + r1 + 0.13, 0.05, c1[2] + 0.19), 0.104),
        ("fx_b", (c2[0] - r2 - 0.12 if is_weezing else -r1 - 0.13, 0.06, 0.56 if is_weezing else 0.45), 0.100),
    )
    for g_tag, (gx, gy, gz), gr in clouds:
        body.tag = g_tag
        body.sphere((gx, gy, gz), gr, gr * 0.92, gr * 0.95, "gas", segs=12, rings=8)
        for ox, oy, oz, om in (
            (0.58, 0.14, 0.42, 0.74),
            (-0.48, -0.10, -0.36, 0.70),
            (0.16, 0.44, -0.34, 0.64),
            (0.45, 0.28, -0.45, 0.58),
        ):
            body.sphere((gx + ox * gr, gy + oy * gr, gz + oz * gr), gr * om, gr * om * 0.92, gr * om * 0.95, "gas", segs=10, rings=7)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (c1[0], c1[1], c1[2] + 0.18)),
        ("Head", "Body", (c2[0], c2[1], c2[2] - 0.06) if is_weezing else (0.0, -0.04, 0.54), (c2[0], c2[1], c2[2] + 0.16) if is_weezing else (0.0, -0.04, 0.72)),
        ("Tail", "Body", (0.0, 0.25, 0.40), (0.0, 0.41, 0.40)),
        ("Arm.L", "Body", (c1[0] + r1, 0.0, c1[2]), (c1[0] + r1 + 0.16, 0.0, c1[2] + 0.08)),
        ("Arm.R", "Body", (-r1, 0.0, 0.46), (-r1 - 0.16, 0.0, 0.54)),
        ("Leg.L", "Root", (0.14, 0.0, 0.24), (0.14, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.24), (-0.14, 0.0, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.04, 0.48))


def build_kangaskhan_late(spec: dict):
    head_c = (0.0, -0.10, 0.92)
    head_r = (0.165, 0.152, 0.134)
    baby_c = (0.0, -0.265, 0.525)
    baby_r = (0.102, 0.092, 0.088)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f5eedc", "baby_fur": "#b8b0cc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
        extra_sculpted_heads=[("body", baby_c, baby_r, "baby_fur", None, (0.80, 0.78))],
    )
    # Broad sculpted ear-flaps deeply rooted in head + wide dark cranial armor cap
    body.tag = "head"
    for side in (1, -1):
        curved_blade(
            body,
            (0.095 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.55),
            (0.185 * side, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.76 + 0.055),
            (0.265 * side, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.76 + 0.095),
            0.068,
            0.082,
            0.024,
            "hi",
            "main",
            up_hint=Vector((0, -1, 0.25)),
        )
    body.sphere((0.0, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.76), 0.146, 0.136, 0.062, "dark", segs=12, rings=5)

    # Heavy broad-shouldered armored dino mother torso with CLEAN FLUSH INTEGRATED cream belly panel
    body.tag = "body"
    hip_z, top_z = 0.25, 0.78
    segs = 16
    torso = core.Sec(
        [
            (hip_z - 0.05, 0.04, 0.275, 0.25, 0.27),
            (hip_z + 0.11, 0.005, 0.34, 0.315, 0.315),
            (hip_z + 0.24, -0.015, 0.32, 0.30, 0.30),
            (hip_z + 0.36, -0.025, 0.285, 0.255, 0.26),
            (top_z - 0.06, -0.055, 0.225, 0.195, 0.205),
            (top_z, -0.08, 0.125, 0.115, 0.125),
        ],
        pf=0.90,
        pb=1.0,
    )
    wide_i = {0, 1, 2, 13, 14, 15}
    narrow_i = {0, 1, 14, 15}

    def kang_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in wide_i:
            return "hi"
        if k in (0, 3) and i in narrow_i:
            return "hi"
        return "main"

    body.loft([torso.ring(z, segs) for z in torso.z], kang_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.07, top_z - 0.02), 0.115, 0.105, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Prominent open 3D marsupial pouch pocket cradling baby Joey
    pouch_rings = [
        [
            Vector((-0.10, -0.22, 0.265)),
            Vector((0.0, -0.29, 0.255)),
            Vector((0.10, -0.22, 0.265)),
            Vector((0.09, -0.17, 0.275)),
            Vector((-0.09, -0.17, 0.275)),
        ],
        [
            Vector((-0.175, -0.24, 0.355)),
            Vector((0.0, -0.365, 0.345)),
            Vector((0.175, -0.24, 0.355)),
            Vector((0.14, -0.19, 0.365)),
            Vector((-0.14, -0.19, 0.365)),
        ],
        [
            Vector((-0.175, -0.23, 0.445)),
            Vector((0.0, -0.355, 0.435)),
            Vector((0.175, -0.23, 0.445)),
            Vector((0.13, -0.21, 0.455)),
            Vector((-0.13, -0.21, 0.455)),
        ],
    ]
    body.loft(pouch_rings, lambda k, i: "dark" if (k == 2 and i in (3, 4)) else "hi", cap_start="hi", cap_end="dark")
    pouch_rim = [
        (-0.170, -0.225, 0.445),
        (-0.110, -0.320, 0.435),
        (0.0, -0.355, 0.430),
        (0.110, -0.320, 0.435),
        (0.170, -0.225, 0.445),
    ]
    catmull_tube(body, pouch_rim, [(0.016, 0.016), (0.022, 0.020), (0.024, 0.020), (0.022, 0.020), (0.016, 0.016)], segs=7, samples=2, pal_fn="hi", cap_start="hi", cap_end="hi")
    # Baby Joey's purple torso tucked in pouch, tiny ears, brow cap & attached arms + paws resting on the pouch rim
    body.sphere((baby_c[0], baby_c[1] + 0.01, 0.445), 0.076, 0.058, 0.060, "baby_fur", segs=8, rings=5)
    body.sphere((baby_c[0], baby_c[1] + 0.022, baby_c[2] + baby_r[2] * 0.84), 0.078, 0.068, 0.030, "dark", segs=8, rings=4)
    for side in (1, -1):
        body.cone((0.072 * side, baby_c[1] + 0.01, baby_c[2] + baby_r[2] * 0.62), (0.122 * side, baby_c[1] + 0.03, baby_c[2] + baby_r[2] * 0.62 + 0.058), 0.026, "hi", segs=5)
        b_sh = Vector((0.060 * side, baby_c[1] - 0.01, 0.462))
        b_el = Vector((0.082 * side, baby_c[1] - 0.048, 0.458))
        b_wr = Vector((0.094 * side, -0.330, 0.448))
        catmull_tube(body, [b_sh, b_el, b_wr], [(0.022, 0.020), (0.019, 0.017), (0.018, 0.016)], segs=6, samples=2, pal_fn="baby_fur", cap_start="baby_fur", cap_end="baby_fur")
        body.sculpted_claw_hand(b_wr, Vector((0.15 * side, -0.95, -0.25)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.020, "baby_fur", "horn", fingers=3)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.21 * side, -0.02, 0.67))
        el = Vector((0.35 * side, -0.10, 0.54))
        wr = Vector((0.32 * side, -0.22, 0.44))
        # Smooth contoured shoulder armor plate wrapping over upper arm without boxy back overhang
        pauldron_rings = [
            [Vector((0.16 * side, -0.07, 0.72)), Vector((0.18 * side, -0.09, 0.66)), Vector((0.18 * side, 0.06, 0.66)), Vector((0.16 * side, 0.04, 0.72))],
            [Vector((0.25 * side, -0.09, 0.72)), Vector((0.26 * side, -0.11, 0.63)), Vector((0.26 * side, 0.08, 0.63)), Vector((0.25 * side, 0.06, 0.72))],
            [Vector((0.30 * side, -0.07, 0.64)), Vector((0.31 * side, -0.09, 0.57)), Vector((0.31 * side, 0.06, 0.57)), Vector((0.30 * side, 0.04, 0.64))],
        ]
        body.loft(pauldron_rings, "main", cap_start="main", cap_end="main")
        catmull_tube(body, [sh, el, wr], [(0.064, 0.060), (0.056, 0.052), (0.048, 0.044)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0.0, -1.0, -0.2)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.046, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.20, hip_z, 0.090, 0.065, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.14, 0.19, 0.062))

    body.tag = "body"
    for sy, sz in ((0.20, 0.44), (0.16, 0.58), (0.09, 0.70)):
        body.cone((0.0, sy, sz), (0.0, sy + 0.14, sz + 0.06), 0.034, "dark", segs=6)
    body.tag = "tail"
    catmull_tube(
        body,
        [(0.0, 0.22, 0.24), (0.0, 0.44, 0.19), (0.0, 0.66, 0.24), (0.0, 0.84, 0.34)],
        [(0.115, 0.110), (0.082, 0.078), (0.048, 0.046), (0.016, 0.016)],
        segs=8,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="main",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.07, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.24), (0.0, 0.84, 0.34)),
        ("Arm.L", "Body", (0.24, -0.02, 0.68), (0.32, -0.22, 0.44)),
        ("Arm.R", "Body", (-0.24, -0.02, 0.68), (-0.32, -0.22, 0.44)),
        ("Leg.L", "Root", (0.20, 0.0, hip_z), (0.20, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.20, 0.0, hip_z), (-0.20, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.18, 0.66))


def build_eeveelution_late(spec: dict):
    cid = spec["id"]
    head_c = (0.0, -0.37, 0.56)
    head_r = (0.146, 0.140, 0.118) if cid == "eeveejoe" else (0.142, 0.136, 0.116)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "claw": "#f5eedc",
            "inner": "#5a371d",
            **({"fin": "#f5d76e", "inner": "#1e5a9e"} if cid == "vaporeonjoe" else {"inner": "#24262e"} if cid == "jolteonjoe" else {"inner": "#2b1812"} if cid == "flareonjoe" else {}),
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    hz = head_c[2] + head_r[2] * 0.74
    # Ears per Eeveelution
    body.tag = "head"
    if cid == "vaporeonjoe":
        for side in (1, -1):
            # Broad golden-yellow webbed fin-ears & central head crest rooted deeply in head
            curved_blade(
                body,
                (0.075 * side, head_c[1] + 0.02, head_c[2] + 0.02),
                (0.28 * side, head_c[1] + 0.09, head_c[2] + 0.14),
                (0.49 * side, head_c[1] + 0.17, head_c[2] + 0.26),
                0.115,
                0.160,
                0.018,
                "fin",
                "main",
                up_hint=Vector((0.0, 0.88, 0.42)),
            )
            body.limb([((0.075 * side, head_c[1] + 0.02, head_c[2] + 0.05), 0.018, 0.018), ((0.28 * side, head_c[1] + 0.10, head_c[2] + 0.19), 0.013, 0.013), ((0.49 * side, head_c[1] + 0.17, head_c[2] + 0.28), 0.006, 0.006)], "dark", segs=5)
            body.limb([((0.075 * side, head_c[1] + 0.02, head_c[2] - 0.01), 0.015, 0.015), ((0.29 * side, head_c[1] + 0.09, head_c[2] + 0.07), 0.010, 0.010), ((0.49 * side, head_c[1] + 0.16, head_c[2] + 0.19), 0.005, 0.005)], "dark", segs=5)
        curved_blade(body, (0.0, head_c[1] - 0.01, hz - 0.05), (0.0, head_c[1] + 0.08, hz + 0.15), (0.0, head_c[1] + 0.18, hz + 0.34), 0.056, 0.072, 0.020, "fin", "dark", up_hint=Vector((1, 0, 0)))
    elif cid == "jolteonjoe":
        for side in (1, -1):
            b6a_fox_ear(body, (0.080, head_c[1] + 0.03, hz - 0.03), side, 0.45, 0.132, 0.15, 0.07, "main", "inner", bow=0.025)
            # Jagged outer-edge lightning-bolt ear spikes rooted inside the ear blade
            for t_e, sp_l, sp_w in ((0.44, 0.11, 0.030), (0.72, 0.09, 0.024)):
                eb = Vector(((0.080 + 0.15 * t_e + 0.03) * side, head_c[1] + 0.03 + 0.07 * t_e, hz - 0.03 + 0.45 * t_e))
                et = eb + Vector((sp_l * side, 0.04, sp_l * 0.55))
                body.cone(eb, et, sp_w, "main", segs=4)
        # Sharper layered spiky cheek-bolt hackles flaring behind cheeks
        for side in (1, -1):
            for dz, dy_o, ln in ((-0.045, 0.01, 0.17), (0.005, 0.02, 0.21), (0.055, 0.02, 0.20), (0.105, 0.03, 0.16)):
                body.cone((0.115 * side, head_c[1] + dy_o, head_c[2] + dz), (0.31 * side, head_c[1] + 0.12 + dz * 0.2, head_c[2] + dz - 0.01 + ln * 0.34), (0.040, 0.012), "main", segs=4)
    elif cid == "flareonjoe":
        for side in (1, -1):
            b6a_fox_ear(body, (0.084, head_c[1] + 0.03, hz - 0.035), side, 0.33, 0.135, 0.14, 0.05, "main", "inner", bow=0.035)
        with mat_slot(body, "matte"):
            body.sphere((0.0, head_c[1] + 0.01, hz - 0.01), 0.075, 0.085, 0.055, "hi", segs=10, rings=5)
            body.fur_plume((0.0, head_c[1] - 0.01, hz), (0.03, head_c[1] - 0.08, hz + 0.11), (0.11, head_c[1] - 0.04, hz + 0.21), 0.15, 0.11, "hi", "hi", segs=5)
            body.fur_plume((0.0, head_c[1] - 0.01, hz), (-0.04, head_c[1] - 0.06, hz + 0.10), (-0.11, head_c[1] + 0.01, hz + 0.19), 0.14, 0.10, "hi", "hi", segs=5)
            body.fur_plume((0.0, head_c[1] + 0.03, hz - 0.01), (-0.02, head_c[1] + 0.11, hz + 0.10), (-0.06, head_c[1] + 0.20, hz + 0.16), 0.14, 0.10, "hi", "hi", segs=5)
    elif cid == "eeveejoe":
        for side in (1, -1):
            b6a_fox_ear(body, (0.082, head_c[1] + 0.025, hz - 0.032), side, 0.37, 0.142, 0.165, 0.055, "main", "inner", bow=0.036)
        # Eevee soft layered head-top fur tuft
        with mat_slot(body, "matte"):
            for dx, dy, ln in ((0.0, 0.03, 0.11), (0.048, 0.05, 0.095), (-0.048, 0.05, 0.095)):
                body.cone((dx, head_c[1] + dy, hz - 0.015), (dx * 1.5, head_c[1] + dy + 0.055, hz + ln), (0.040, 0.013), "main", segs=5)

    # BROADER GROUNDED FOX TORSO + arched neck
    body.tag = "body"
    torso_z = 0.31
    body_r = 0.215 if cid == "eeveejoe" else 0.220
    y_chest, y_rump = -0.19, 0.25
    spine = [
        (y_chest - 0.11, torso_z + 0.07, body_r * 0.58, body_r * 0.52),
        (y_chest, torso_z + 0.03, body_r * 1.18, body_r * 1.00),
        (-0.05, torso_z + 0.00, body_r * 1.04, body_r * 0.88),
        (0.08, torso_z + 0.00, body_r * 0.98, body_r * 0.82),
        (y_rump - 0.04, torso_z + 0.01, body_r * 1.14, body_r * 0.94),
        (y_rump + 0.08, torso_z - 0.01, body_r * 0.84, body_r * 0.70),
        (y_rump + 0.14, torso_z - 0.03, body_r * 0.42, body_r * 0.34),
    ]
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / 12), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / 12))) for i in range(12)]
        for sy, sz, rx, rz in spine
    ]
    body.loft(rings, "main", cap_start="main", cap_end="main")
    neck_b = (0.0, y_chest - 0.02, torso_z + body_r * 0.50)
    neck_bridge(body, neck_b, body_r * 0.68, body_r * 0.60, head_c, (1, 1, 1), "main", pal_front="hi" if cid == "eeveejoe" else None, head_r=head_r)

    # Fuller sculpted ruff / collar wrapping radially around neck & chest (strictly below chin)
    collar_c = (0.0, -0.24, 0.45)
    if cid == "vaporeonjoe":
        with mat_slot(body, "gloss"):
            body.sphere((0.0, collar_c[1], collar_c[2] - 0.01), 0.16, 0.13, 0.055, "hi", segs=12, rings=5)
            for i in range(16):
                ang = -math.pi / 2 + 2.0 * math.pi * i / 16
                c_a, s_a = math.cos(ang), math.sin(ang)
                p_in = Vector((c_a * 0.09, collar_c[1] + s_a * 0.08, collar_c[2] + 0.01))
                p_mid = Vector((c_a * 0.27, collar_c[1] + s_a * 0.22, collar_c[2] + 0.03))
                p_out = Vector((c_a * 0.42, collar_c[1] + s_a * 0.33, collar_c[2] + (0.06 if i % 2 == 0 else -0.04)))
                curved_blade(body, p_in, p_mid, p_out, 0.098, 0.138, 0.018, "hi", "main", up_hint=Vector((0, 0, 1)))
    elif cid == "jolteonjoe":
        # Sculpted snow-white collar core + two-tiered jagged lightning-bolt neck ruff
        body.sphere((0.0, collar_c[1], collar_c[2] - 0.01), 0.155, 0.130, 0.065, "hi", segs=12, rings=5)
        for i in range(16):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 16
            c_a, s_a = math.cos(ang), math.sin(ang)
            is_long = (i % 2 == 0)
            r_out = 0.41 if is_long else 0.32
            z_out = -0.10 if (is_long and s_a < 0.0) else (-0.05 if is_long else -0.09)
            p_in = Vector((c_a * 0.095, collar_c[1] + s_a * 0.085, collar_c[2] + 0.01))
            p_mid = Vector((c_a * 0.25, collar_c[1] + s_a * 0.20, collar_c[2] - 0.02))
            p_out = Vector((c_a * r_out, collar_c[1] + s_a * (r_out * 0.80), collar_c[2] + z_out))
            curved_blade(body, p_in, p_mid, p_out, 0.068 if is_long else 0.054, 0.086 if is_long else 0.068, 0.018, "hi", "hi", up_hint=Vector((0, 0, 1)))
        for i in range(12):
            ang2 = -math.pi / 2 + math.pi / 12 + 2.0 * math.pi * i / 12
            c_b, s_b = math.cos(ang2), math.sin(ang2)
            body.cone(
                Vector((c_b * 0.105, collar_c[1] + s_b * 0.095, collar_c[2] + 0.02)),
                Vector((c_b * 0.29, collar_c[1] + s_b * 0.23, collar_c[2] - 0.03)),
                0.044,
                "hi",
                segs=4,
            )
        # Sleek swept yellow lightning-blade tufts along shoulders, spine, and haunches
        for side in (1, -1):
            for dy_t, dz_t, len_h in ((-0.06, 0.14, 0.25), (0.04, 0.16, 0.29), (0.14, 0.14, 0.31)):
                p0 = Vector((body_r * 0.36 * side, dy_t, torso_z + dz_t))
                p1 = Vector(((body_r * 0.36 + len_h * 0.32) * side, dy_t + len_h * 0.40, torso_z + dz_t + len_h * 0.32))
                p2 = Vector(((body_r * 0.36 + len_h * 0.64) * side, dy_t + len_h * 0.82, torso_z + dz_t + len_h * 0.54))
                curved_blade(body, p0, p1, p2, 0.048, 0.062, 0.016, "main", "main", up_hint=Vector((0.2 * side, 0.0, 1.0)))
        for dy_t, ln in ((-0.10, 0.21), (0.0, 0.25), (0.10, 0.28), (0.20, 0.29)):
            body.cone((0.0, dy_t, torso_z + body_r * 0.76), (0.0, dy_t + ln * 0.68, torso_z + body_r * 0.76 + ln), (0.056, 0.010), "main", segs=4)
    elif cid == "flareonjoe":
        with mat_slot(body, "matte"):
            body.sphere((0.0, collar_c[1] - 0.02, collar_c[2] - 0.02), 0.225, 0.185, 0.135, "hi", segs=12, rings=6)
            for i in range(12):
                ang = -math.pi / 2 + 2.0 * math.pi * i / 12
                c_a, s_a = math.cos(ang), math.sin(ang)
                p0 = Vector((c_a * 0.12, collar_c[1] + s_a * 0.10, collar_c[2] + 0.01))
                p1 = Vector((c_a * 0.26, collar_c[1] + s_a * 0.20, collar_c[2] - 0.05))
                p2 = Vector((c_a * 0.30, collar_c[1] + s_a * 0.22, collar_c[2] - 0.15))
                body.fur_plume(p0, p1, p2, 0.105, 0.074, "hi", "hi", segs=5)
            for i in range(10):
                ang = -math.pi / 2 + math.pi / 10 + 2.0 * math.pi * i / 10
                c_a, s_a = math.cos(ang), math.sin(ang)
                p0 = Vector((c_a * 0.10, collar_c[1] + s_a * 0.09, collar_c[2] + 0.04))
                p1 = Vector((c_a * 0.21, collar_c[1] + s_a * 0.16, collar_c[2] + 0.01))
                p2 = Vector((c_a * 0.24, collar_c[1] + s_a * 0.19, collar_c[2] - 0.07))
                body.fur_plume(p0, p1, p2, 0.088, 0.062, "hi", "hi", segs=5)
            body.fur_plume((0.0, -0.32, 0.36), (0.0, -0.42, 0.27), (0.0, -0.36, 0.14), 0.17, 0.12, "hi", "hi", segs=5)
    elif cid == "eeveejoe":
        with mat_slot(body, "matte"):
            # Lush cloud-like cream neck ruff collar (two staggered tiers + fluffy chest bib)
            body.sphere((0.0, collar_c[1] - 0.03, collar_c[2] - 0.03), 0.22, 0.18, 0.135, "hi", segs=12, rings=6)
            for i in range(12):
                ang = -math.pi / 2 + 2.0 * math.pi * i / 12
                c_a, s_a = math.cos(ang), math.sin(ang)
                p0 = Vector((c_a * 0.12, collar_c[1] + s_a * 0.10, collar_c[2] + 0.01))
                p1 = Vector((c_a * 0.25, collar_c[1] + s_a * 0.19, collar_c[2] - 0.05))
                p2 = Vector((c_a * 0.28, collar_c[1] + s_a * 0.21, collar_c[2] - 0.14))
                body.fur_plume(p0, p1, p2, 0.102, 0.072, "hi", "hi", segs=6)
            for i in range(10):
                ang = -math.pi / 2 + math.pi / 10 + 2.0 * math.pi * i / 10
                c_a, s_a = math.cos(ang), math.sin(ang)
                p0 = Vector((c_a * 0.10, collar_c[1] + s_a * 0.09, collar_c[2] + 0.035))
                p1 = Vector((c_a * 0.20, collar_c[1] + s_a * 0.15, collar_c[2] + 0.005))
                p2 = Vector((c_a * 0.23, collar_c[1] + s_a * 0.17, collar_c[2] - 0.07))
                body.fur_plume(p0, p1, p2, 0.086, 0.060, "hi", "hi", segs=5)
            body.fur_plume((0.0, -0.31, 0.36), (0.0, -0.41, 0.27), (0.0, -0.35, 0.14), 0.17, 0.12, "hi", "hi", segs=6)

    # Broader grounded quadruped stance
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.86, y_chest + 0.05),
        ("arm_r", True, -1, body_r * 0.86, y_chest + 0.05),
        ("leg_l", False, 1, body_r * 0.90, y_rump - 0.05),
        ("leg_r", False, -1, body_r * 0.90, y_rump - 0.05),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.060, 0.034, "main", "main", pal_claw="claw", claw_count=3)
        if cid == "jolteonjoe":
            body.tag = tag
            body.cone((lx * side, ly + 0.01, 0.14), (lx * side * 1.04, ly + 0.11, 0.21), 0.028, "main", segs=4)

    t0 = (0.0, y_rump + 0.08, torso_z - 0.01)
    if cid == "vaporeonjoe":
        # Spiky navy-blue dorsal spine ridge down its back (tagged body so spines ride rigidly with torso)
        body.tag = "body"
        for k, dy_s in enumerate((-0.14, -0.06, 0.02, 0.10, 0.18, 0.26)):
            ln = 0.145 - 0.008 * k
            body.cone((0.0, dy_s, torso_z + body_r * 0.72), (0.0, dy_s + 0.09, torso_z + body_r * 0.84 + ln), (0.050, 0.014), "dark", segs=4)
        body.tag = "tail"
        # Long sweeping arched mer-whale tail with wide forked tail-fluke
        tail_ctrl = [t0, (0.0, 0.46, 0.26), (0.0, 0.68, 0.20), (0.0, 0.86, 0.32), (0.0, 0.92, 0.50)]
        catmull_tube(
            body,
            tail_ctrl,
            [(0.105, 0.096), (0.082, 0.074), (0.062, 0.058), (0.044, 0.042), (0.028, 0.026)],
            segs=10,
            samples=3,
            pal_fn="main",
            cap_start="main",
            cap_end="dark",
        )
        tail_pts = core.catmull([Vector(p) for p in tail_ctrl], samples=3)
        for k, idx in enumerate((2, 4, 6, 8, 10)):
            bp = tail_pts[idx]
            body.cone(bp - Vector((0.0, 0.0, 0.01)), bp + Vector((0.0, 0.05, 0.12 - 0.010 * k)), (0.038, 0.012), "dark", segs=4)
        fb = Vector((0.0, 0.92, 0.50))
        for side in (1, -1):
            curved_blade(body, fb, fb + Vector((0.18 * side, 0.03, 0.09)), fb + Vector((0.36 * side, -0.02, 0.16)), 0.115, 0.185, 0.022, "main", "dark", up_hint=Vector((0.3 * side, 0.2, 1.0)))
    elif cid == "jolteonjoe":
        body.tag = "tail"
        body.sphere((0.0, y_rump + 0.07, torso_z), 0.092, 0.105, 0.088, "main", segs=10, rings=5)
        for ang_deg, len_j, z_boost in ((-48, 0.38, 0.04), (-26, 0.50, 0.12), (0, 0.54, 0.18), (26, 0.50, 0.12), (48, 0.38, 0.04)):
            a = math.radians(ang_deg)
            body.cone((0.0, y_rump + 0.06, torso_z), (math.sin(a) * 0.30, y_rump + len_j, torso_z + 0.14 + z_boost), 0.058, "main", segs=4)
        for ang_deg, len_j, z_boost in ((-36, 0.42, 0.22), (-14, 0.48, 0.28), (14, 0.48, 0.28), (36, 0.42, 0.22), (-54, 0.32, -0.02), (54, 0.32, -0.02)):
            a = math.radians(ang_deg)
            body.cone((0.0, y_rump + 0.06, torso_z + 0.02), (math.sin(a) * 0.28, y_rump + len_j, torso_z + 0.12 + z_boost), 0.048, "main", segs=4)
    elif cid == "flareonjoe":
        body.tag = "tail"
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [t0, (0.0, 0.46, 0.40), (0.0, 0.64, 0.60), (0.0, 0.56, 0.84)],
                [(0.105, 0.105), (0.235, 0.220), (0.265, 0.240), (0.110, 0.110)],
                segs=12,
                samples=3,
                pal_fn="hi",
                cap_start="main",
                cap_end="hi",
            )
            body.fur_plume((0.0, 0.56, 0.66), (0.04, 0.66, 0.88), (0.0, 0.52, 1.02), 0.25, 0.18, "hi", "hi", segs=5)
            body.fur_plume((0.0, 0.52, 0.54), (0.16, 0.64, 0.72), (0.22, 0.56, 0.88), 0.19, 0.14, "hi", "hi", segs=5)
            body.fur_plume((0.0, 0.52, 0.54), (-0.16, 0.64, 0.72), (-0.22, 0.56, 0.88), 0.19, 0.14, "hi", "hi", segs=5)
            body.fur_plume((0.0, 0.50, 0.62), (0.0, 0.40, 0.82), (0.0, 0.28, 0.92), 0.18, 0.13, "hi", "hi", segs=5)
    elif cid == "eeveejoe":
        body.tag = "tail"
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [t0, (0.0, 0.46, 0.39), (0.0, 0.63, 0.59), (0.0, 0.54, 0.77)],
                [(0.078, 0.074), (0.172, 0.162), (0.194, 0.180), (0.070, 0.066)],
                segs=12,
                samples=3,
                pal_fn=lambda k, _i: "hi" if k >= 6 else "main",
                cap_start="main",
                cap_end="hi",
            )
            # Plush jagged cream brush-tail tip tufts
            body.fur_plume((0.0, 0.59, 0.62), (0.0, 0.64, 0.80), (0.0, 0.52, 0.94), 0.16, 0.11, "hi", "hi", segs=5)
            for side in (1, -1):
                body.fur_plume((0.04 * side, 0.58, 0.59), (0.13 * side, 0.63, 0.74), (0.16 * side, 0.56, 0.86), 0.13, 0.09, "hi", "hi", segs=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), neck_b),
        ("Head", "Body", neck_b, (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", t0, (0.0, 0.72, 0.32) if cid == "vaporeonjoe" else (0.0, 0.58, 0.54)),
        ("Arm.L", "Root", (body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.74, y_chest + 0.05, torso_z - 0.02), (-body_r * 0.74, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (body_r * 0.80, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.80, y_rump - 0.05, torso_z - 0.02), (-body_r * 0.80, y_rump - 0.08, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_tauros_late(spec: dict):
    head_c = (0.0, -0.46, 0.46)
    head_r = (0.158, 0.148, 0.130)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"mane": "#5e4028", "stud": "#94a3b8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    # Bold sweeping curved metallic silver-grey bull horns + 3 distinct spaced grey forehead studs + bull muzzle
    body.tag = "head"
    with mat_slot(body, "metal"):
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    (0.11 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.62),
                    (0.30 * side, head_c[1] - 0.06, head_c[2] + head_r[2] * 0.68 + 0.08),
                    (0.34 * side, head_c[1] - 0.24, head_c[2] + head_r[2] * 0.68 + 0.26),
                    (0.24 * side, head_c[1] - 0.30, head_c[2] + head_r[2] * 0.68 + 0.36),
                ],
                [(0.052, 0.052), (0.038, 0.038), (0.022, 0.022), (0.008, 0.008)],
                segs=8,
                samples=2,
                pal_fn="horn",
                cap_start="horn",
                cap_end="horn",
            )
            # Horn collar ring
            body.sphere((0.14 * side, head_c[1] + 0.00, head_c[2] + head_r[2] * 0.64), 0.058, 0.048, 0.058, "stud", segs=8, rings=5)
        # 3 distinct spaced grey metallic forehead studs cleanly above Joe's brow
        for s_z, s_y, s_r in ((0.64, -0.92, 0.024), (0.86, -0.76, 0.020), (1.02, -0.52, 0.016)):
            body.sphere((0.0, head_c[1] + head_r[1] * s_y, head_c[2] + head_r[2] * s_z), s_r, s_r * 0.72, s_r, "stud", segs=8, rings=5)
    with mat_slot(body, "matte"):
        for dx, dz_p in ((0.0, 0.03), (0.065, 0.01), (-0.065, 0.01)):
            body.fur_plume((dx * 0.5, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.82), (dx, head_c[1] - 0.02, head_c[2] + head_r[2] * 0.82 + 0.08 + dz_p), (dx * 1.1, head_c[1] - 0.08, head_c[2] + head_r[2] * 0.82 + 0.04 + dz_p), 0.080, 0.062, "mane", "mane", segs=5)
        body.sphere((0.0, head_c[1] - head_r[1] * 0.74, head_c[2] - head_r[2] * 0.70), 0.068, 0.054, 0.036, "main", segs=10, rings=5)

    # Broader muscular horizontal bull torso + fuller shaggy dark-brown neck/shoulder mane
    body.tag = "body"
    torso_z = 0.35
    y_chest, y_mid, y_rump = -0.28, 0.04, 0.36
    spine = [
        (y_chest - 0.10, torso_z + 0.04, 0.22, 0.20),
        (y_chest + 0.02, torso_z + 0.06, 0.34, 0.28),
        (y_mid, torso_z + 0.01, 0.23, 0.21),
        (y_rump - 0.04, torso_z + 0.02, 0.255, 0.230),
        (y_rump + 0.10, torso_z + 0.01, 0.14, 0.12),
    ]
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / 12), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / 12))) for i in range(12)]
        for sy, sz, rx, rz in spine
    ]
    body.loft(rings, "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, y_chest, torso_z + 0.10), 0.19, 0.18, head_c, (1, 1, 1), "mane", head_r=head_r)
    with mat_slot(body, "matte"):
        # Shaggy shoulder/neck mane wrapping behind the head & over broad bull shoulders
        body.sphere((0.0, y_chest + 0.01, torso_z + 0.07), 0.35, 0.26, 0.27, "mane", segs=12, rings=7)
        for i in range(14):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 14
            p0 = Vector((math.cos(ang) * 0.24, y_chest + 0.02 + math.sin(ang) * 0.16, torso_z + 0.08))
            p1 = Vector((math.cos(ang) * 0.39, y_chest + 0.00 + math.sin(ang) * 0.22, torso_z - 0.12))
            body.cone(p0, p1, 0.072, "mane", segs=6)
        body.fur_plume((0.0, y_chest - 0.20, torso_z - 0.01), (0.0, y_chest - 0.30, torso_z - 0.10), (0.0, y_chest - 0.24, torso_z - 0.22), 0.17, 0.12, "mane", "mane", segs=6)

    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.21, y_chest + 0.06),
        ("arm_r", True, -1, 0.21, y_chest + 0.06),
        ("leg_l", False, 1, 0.18, y_rump - 0.06),
        ("leg_r", False, -1, 0.18, y_rump - 0.06),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.074, 0.042, "main", "dark", hoof=True)

    # 3 distinct dynamically S-curving whip tails with full bushy tufted tips
    body.tag = "tail"
    for side_t, mid_x, arc_x, arc_z in ((-1, -0.20, -0.32, 0.68), (0, 0.06, 0.00, 0.82), (1, 0.22, 0.34, 0.58)):
        pts_t = [
            (0.0, y_rump + 0.08, torso_z + 0.06),
            (mid_x, y_rump + 0.26, torso_z + 0.20),
            (arc_x * 1.15, y_rump + 0.44, arc_z * 0.85),
            (arc_x, y_rump + 0.50, arc_z),
        ]
        catmull_tube(body, pts_t, [(0.024, 0.024), (0.017, 0.017), (0.014, 0.014), (0.012, 0.012)], segs=6, samples=2, pal_fn="mane", cap_start="main", cap_end="mane")
        tip_p = Vector((arc_x, y_rump + 0.50, arc_z))
        body.sphere(tip_p + Vector((0.0, 0.03, 0.04)), 0.048, 0.056, 0.056, "mane", segs=7, rings=5)
        body.fur_plume(pts_t[-2], pts_t[-1], (arc_x * 0.92, y_rump + 0.58, arc_z + 0.13), 0.105, 0.076, "mane", "stud", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.16), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), (0.0, y_chest, torso_z + 0.08)),
        ("Head", "Body", (0.0, y_chest, torso_z + 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.08, torso_z + 0.06), (0.0, y_rump + 0.44, 0.66)),
        ("Arm.L", "Root", (0.17, y_chest + 0.06, torso_z - 0.02), (0.17, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-0.17, y_chest + 0.06, torso_z - 0.02), (-0.17, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (0.16, y_rump - 0.06, torso_z - 0.02), (0.16, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-0.16, y_rump - 0.06, torso_z - 0.02), (-0.16, y_rump - 0.08, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_rhyhorn_late(spec: dict):
    head_c = (0.0, -0.45, 0.36)
    head_r = (0.172, 0.158, 0.136)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"rock": "#8893a0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
        sculpt_segs=8,
        sculpt_rings=6,
    )
    body.tag = "head"
    with mat_slot(body, "gloss"):
        # Bigger curved stone-ivory rhino horn sweeping forward-up from brow
        catmull_tube(
            body,
            [
                (0.0, head_c[1] - 0.02, head_c[2] + head_r[2] * 0.72),
                (0.0, head_c[1] - 0.14, head_c[2] + head_r[2] * 0.72 + 0.12),
                (0.0, head_c[1] - 0.22, head_c[2] + head_r[2] * 0.72 + 0.28),
            ],
            [(0.060, 0.056), (0.042, 0.038), (0.008, 0.008)],
            segs=7,
            samples=2,
            pal_fn="horn",
            cap_start="horn",
            cap_end="horn",
        )
    # Angular faceted stone helmet crest & swept stone cheek/ear plates framing Joe's face
    with mat_slot(body, "matte"):
        body.bevel_plate(
            [
                (-0.14, head_c[1] - 0.04, head_c[2] + 0.10),
                (0.14, head_c[1] - 0.04, head_c[2] + 0.10),
                (0.22, head_c[1] + 0.12, head_c[2] + 0.18),
                (-0.22, head_c[1] + 0.12, head_c[2] + 0.18),
            ],
            (0.0, 0.02, 0.055),
            "hi",
            "dark",
            "dark",
            bevel=0.20,
        )
        for side in (1, -1):
            body.bevel_plate(
                [
                    (0.105 * side, head_c[1] - 0.02, head_c[2] + 0.07),
                    (0.26 * side, head_c[1] + 0.08, head_c[2] + 0.20),
                    (0.21 * side, head_c[1] + 0.15, head_c[2] - 0.01),
                    (0.13 * side, head_c[1] + 0.04, head_c[2] - 0.07),
                ],
                (0.034 * side, 0.015, 0.0),
                "hi",
                "dark",
                "main",
                bevel=0.18,
            )
            body.cone((0.16 * side, head_c[1] + 0.03, head_c[2] + 0.09), (0.28 * side, head_c[1] + 0.13, head_c[2] + 0.26), 0.056, "hi", segs=5)

    # HEAVY HORIZONTAL FACETED ROCKY RHINOCEROS with bold overlapping grey armor plates
    body.tag = "body"
    torso_z = 0.29
    y_chest, y_mid, y_rump = -0.24, 0.04, 0.32
    with mat_slot(body, "matte"):
        spine = [
            (y_chest - 0.12, torso_z + 0.02, 0.23, 0.19),
            (y_chest + 0.04, torso_z + 0.04, 0.36, 0.27),
            (y_mid, torso_z + 0.03, 0.38, 0.28),
            (y_rump - 0.04, torso_z + 0.01, 0.33, 0.25),
            (y_rump + 0.12, torso_z - 0.01, 0.18, 0.15),
        ]
        rings = []
        for k_s, (sy, sz, rx, rz) in enumerate(spine):
            row = []
            for i in range(10):
                th = -math.pi / 2 + 2.0 * math.pi * i / 10
                ang_bump = 1.14 if (k_s in (1, 2, 3) and i in (3, 5, 7)) else (0.94 if (k_s == 2 and i in (4, 6)) else 1.0)
                row.append(Vector((rx * ang_bump * math.cos(th), sy, sz + rz * ang_bump * math.sin(th))))
            rings.append(row)
        body.loft(rings, lambda k, i: "hi" if (k in (1, 3) and 2 <= i <= 7) else ("dark" if i in (0, 9) else "main"), cap_start="dark", cap_end="main")

        # Bold overlapping faceted dorsal & flank armor plates + rhino spine horns
        for dy_sp, h_sp in ((y_chest + 0.04, 0.18), (y_mid + 0.02, 0.21), (y_rump - 0.06, 0.16)):
            body.cone((0.0, dy_sp, torso_z + 0.26), (0.0, dy_sp + 0.07, torso_z + 0.26 + h_sp), 0.082, "hi", segs=4)
        for side in (1, -1):
            for dy_f, rx_f, pz_f in ((y_chest + 0.02, 0.32, 0.13), (y_mid, 0.34, 0.15), (y_rump - 0.04, 0.29, 0.12)):
                body.cone((rx_f * 0.72 * side, dy_f, torso_z + pz_f), (rx_f * 1.20 * side, dy_f + 0.05, torso_z + pz_f + 0.05), (0.115, 0.155), "hi", segs=4)
        neck_bridge(body, (0.0, y_chest, torso_z + 0.06), 0.18, 0.16, head_c, (1, 1, 1), "main", head_r=head_r)
    # Sculpted faceted angular rhino snout plate strictly below Joe's chin
    body.tag = "head"
    curved_blade(
        body,
        (0.0, head_c[1] - head_r[1] * 0.48, head_c[2] - head_r[2] * 0.78),
        (0.0, head_c[1] - head_r[1] * 0.92, head_c[2] - head_r[2] * 0.84),
        (0.0, head_c[1] - head_r[1] * 1.24, head_c[2] - head_r[2] * 0.72),
        0.16,
        0.12,
        0.055,
        "hi",
        "dark",
        up_hint=Vector((0, 0, 1)),
    )

    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.21, y_chest + 0.05),
        ("arm_r", True, -1, 0.21, y_chest + 0.05),
        ("leg_l", False, 1, 0.20, y_rump - 0.04),
        ("leg_r", False, -1, 0.20, y_rump - 0.04),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.02, 0.095, 0.072, "main", "dark", pal_claw="horn", claw_count=2)

    body.tag = "tail"
    body.cone((0.0, y_rump - 0.04, torso_z + 0.02), (0.0, y_rump + 0.30, torso_z + 0.13), 0.064, "main", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), (0.0, y_chest, torso_z + 0.05)),
        ("Head", "Body", (0.0, y_chest, torso_z + 0.05), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.00, torso_z + 0.03), (0.0, y_rump + 0.30, torso_z + 0.13)),
        ("Arm.L", "Root", (0.19, y_chest + 0.05, torso_z - 0.02), (0.19, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-0.19, y_chest + 0.05, torso_z - 0.02), (-0.19, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (0.18, y_rump - 0.04, torso_z - 0.02), (0.18, y_rump - 0.06, 0.02)),
        ("Leg.R", "Root", (-0.18, y_rump - 0.04, torso_z - 0.02), (-0.18, y_rump - 0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# ======================================================================================
# SECTION D: Snorlax, Pinsir, Electabuzz, Jynx, Mr. Mime, Porygon, Tangela, Chansey,
#            Hitmons, Lickitung, Cubone/Marowak, Drowzee/Hypno, Mew, Haunter, Voltorb (19)
# ======================================================================================
def build_snorlax_late(spec: dict):
    head_c = (0.0, -0.09, 0.87)
    head_r = (0.218, 0.194, 0.172)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "main": "#2f5f76",
            "dark": "#1f4254",
            "hi": "#f4ebd2",
            "claw": "#fbf6e8",
            "pad": "#804e30",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="hi",
        sculpt_scale=(0.74, 0.70),
    )
    # Iconic Snorlax head: broad-based triangular bear ears, brow peak, plush cream jowls & twin upturned lower fangs
    body.tag = "head"
    for side in (1, -1):
        e_base = (0.100 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.20)
        e_tip = (0.252 * side, head_c[1] + 0.048, head_c[2] + head_r[2] * 0.76 + 0.180)
        body.cone(e_base, e_tip, 0.106, "main", segs=7)
        body.cone(
            (0.115 * side, head_c[1] + 0.042, head_c[2] + head_r[2] * 0.28),
            (0.232 * side, head_c[1] + 0.066, head_c[2] + head_r[2] * 0.72 + 0.140),
            0.076,
            "dark",
            segs=7,
        )
        body.sphere((0.158 * side, head_c[1] - 0.044, head_c[2] - 0.056), 0.078, 0.066, 0.068, "hi", segs=8, rings=5)
        # Cute upturned white lower fang-nibs cleanly along the lower cream chin rim
        fang_base = (0.078 * side, head_c[1] - head_r[1] * 0.80, head_c[2] - head_r[2] * 0.80)
        fang_tip = (0.082 * side, head_c[1] - head_r[1] * 0.90, head_c[2] - head_r[2] * 0.65)
        body.cone(fang_base, fang_tip, 0.020, "claw", segs=5)
    body.cone(
        (0.0, head_c[1] - head_r[1] * 0.45, head_c[2] + head_r[2] * 0.96),
        (0.0, head_c[1] - head_r[1] * 0.78, head_c[2] + head_r[2] * 0.79),
        0.056,
        "main",
        segs=6,
    )

    # Colossal 8-ring 28-seg plush pear-bellied blue-teal bear titan with ultra-smooth symmetric cream belly dome
    body.tag = "body"
    hip_z, top_z = 0.14, 0.78
    segs = 28
    sn_sec = core.Sec(
        [
            (hip_z - 0.08, 0.04, 0.36, 0.33, 0.34),
            (hip_z + 0.02, 0.01, 0.49, 0.48, 0.42),
            (hip_z + 0.15, -0.02, 0.525, 0.52, 0.44),
            (hip_z + 0.28, -0.03, 0.495, 0.485, 0.42),
            (hip_z + 0.40, -0.04, 0.435, 0.405, 0.38),
            (hip_z + 0.50, -0.05, 0.365, 0.315, 0.33),
            (hip_z + 0.58, -0.07, 0.285, 0.242, 0.26),
            (top_z, -0.08, 0.212, 0.180, 0.200),
        ],
        pf=0.93,
        pb=1.0,
    )
    wide_bell = core.ring_front_set(segs, 6)   # 12/28 quads (widest plush belly)
    mid_bell = core.ring_front_set(segs, 5)    # 10/28 quads (smooth chest curve)
    top_bell = core.ring_front_set(segs, 4)    # 8/28 quads (rounded upper/lower ends)

    def snor_pal(k: int, i: int) -> str:
        if k in (1, 2, 3) and i in wide_bell:
            return "hi"
        if k == 4 and i in mid_bell:
            return "hi"
        if k in (0, 5) and i in top_bell:
            return "hi"
        return "main"

    body.loft([sn_sec.ring(z, segs) for z in sn_sec.z], snor_pal, cap_start="main", cap_end="main")
    body.sphere((0.0, 0.16, 0.55), 0.33, 0.23, 0.20, "main", segs=12, rings=6)
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.200, 0.178, head_c, (1, 1, 1), "main", pal_front="main", head_r=head_r)

    # Plump, chunky, shorter bear arms with broad paws & 5 bold white bear claws clearing belly cleanly!
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.44 * side, -0.02, 0.56))
        el = Vector((0.60 * side, -0.09, 0.45))
        wr = Vector((0.60 * side, -0.20, 0.33))
        body.sphere((0.35 * side, -0.01, 0.59), 0.138, 0.128, 0.122, "main", segs=10, rings=6)
        body.sphere(sh, 0.126, 0.120, 0.118, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [sh, el, wr],
            [(0.118, 0.112), (0.106, 0.100), (0.092, 0.088)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        paw_c = wr + Vector((0.016 * side, -0.044, -0.042))
        body.sphere(paw_c, 0.094, 0.086, 0.078, "main", segs=10, rings=6)
        for fi in range(5):
            t_ang = (fi - 2.0) * 0.35
            cx_dir = Vector((0.10 * side + math.sin(t_ang) * 0.50 * side, -0.72 - math.cos(t_ang) * 0.22, -0.58)).normalized()
            c_base = paw_c + cx_dir * 0.062
            c_tip = c_base + cx_dir * 0.068
            body.cone(c_base, c_tip, 0.021, "claw", segs=5)

    # Giant forward-planted iconic cream bear feet with bold sculpted warm-brown sole pad + 3 big white claws!
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = 0.315 * side
        body.sphere((fx * 0.86, -0.07, hip_z + 0.02), 0.132, 0.126, 0.114, "main", segs=10, rings=6)
        catmull_tube(
            body,
            [(fx * 0.86, -0.07, hip_z + 0.02), (fx * 0.96, -0.17, 0.11), (fx, -0.24, 0.06)],
            [(0.130, 0.122), (0.116, 0.112), (0.108, 0.106)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        body.sphere((fx, -0.22, 0.088), 0.112, 0.102, 0.078, "main", segs=10, rings=5)
        arched_paw(body, fx, -0.27, 0.0, 0.252, 0.268, 0.144, "hi", pal_claw="claw", claw_count=3, claw_len=0.068, claw_r=0.026)
        # Bold, unmistakable large warm-brown circular center paw pad + 3 toe pads visible on front sole!
        body.sphere((fx, -0.378, 0.056), 0.082, 0.048, 0.062, "pad", segs=12, rings=6)
        for tx_off, ty_off, tz_off in ((-0.060, -0.396, 0.094), (0.0, -0.408, 0.102), (0.060, -0.396, 0.094)):
            body.sphere((fx + tx_off, ty_off, tz_off), 0.025, 0.022, 0.023, "pad", segs=7, rings=4)

    body.tag = "tail"
    body.sphere((0.0, 0.42, 0.21), 0.090, 0.086, 0.078, "main", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.40, 0.21), (0.0, 0.50, 0.25)),
        ("Arm.L", "Body", (0.43, -0.02, 0.56), (0.60, -0.20, 0.33)),
        ("Arm.R", "Body", (-0.43, -0.02, 0.56), (-0.60, -0.20, 0.33)),
        ("Leg.L", "Root", (0.30, -0.11, hip_z), (0.315, -0.27, 0.05)),
        ("Leg.R", "Root", (-0.30, -0.11, hip_z), (-0.315, -0.27, 0.05)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_pinsir_late(spec: dict):
    fc = (0.0, -0.03, 0.56)
    fr = (0.34, 0.27, 0.32)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"horn": "#f2eee4"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.68),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    # Broader rugged chitinous brown beetle carapace with crisp armor seams
    body.tag = "body"
    hip_z = 0.20
    crown_z = fc[2] + fr[2]
    pin_sec = core.Sec(
        [
            (hip_z - 0.03, 0.02, 0.26, 0.23, 0.25),
            (hip_z + 0.10, 0.00, 0.35, 0.28, 0.30),
            (fc[2] - 0.12, fc[1], fr[0] * 1.07, fr[1] * 0.96, fr[1] * 1.06),
            (fc[2], fc[1], fr[0] * 1.03, fr[1], fr[1] * 1.05),
            (fc[2] + fr[2] * 0.70, fc[1], fr[0] * 0.80, fr[1] * 0.74, fr[1] * 0.76),
            (crown_z, fc[1] + 0.01, fr[0] * 0.48, fr[1] * 0.40, fr[1] * 0.42),
        ],
        pf=0.94,
        pb=1.0,
    )
    body.loft([pin_sec.ring(z, 16) for z in pin_sec.z], lambda k, _i: "dark" if k in (1, 2) else "main", cap_start="dark", cap_end="main")
    # Crisp dorsal elytra wing-case seam & segmented chitinous armor bands
    body.cone((0.0, fc[1] + fr[1] * 0.92, crown_z - 0.04), (0.0, 0.27, hip_z + 0.02), 0.032, "dark", segs=6)
    for side in (1, -1):
        # Overlapping dorsal beetle carapace plates
        body.sphere((0.12 * side, 0.13, fc[2] + 0.02), 0.16, 0.14, 0.22, "main", segs=10, rings=5)
        # Crisp segmented abdominal armor seam ribs cleanly intersecting carapace surface
        for z_seam, y_in, y_out, x_out in ((hip_z + 0.06, -0.21, -0.06, 0.34), (hip_z + 0.12, -0.23, -0.06, 0.36)):
            body.cone((0.06 * side, y_in, z_seam), (x_out * side, y_out, z_seam + 0.02), 0.022, "dark", segs=5)

    # Menacing vertical toothed mouth slit cleanly below Joe's chin (zero face clip!)
    mz = fc[2] - 0.245
    my = fc[1] - fr[1] * 0.92
    body.sphere((0.0, my + 0.01, mz), 0.102, 0.040, 0.094, "inner", segs=12, rings=6)
    for side in (1, -1):
        body.cone((0.092 * side, my + 0.005, mz - 0.085), (0.092 * side, my + 0.005, mz + 0.085), 0.024, "dark", segs=5)
    with mat_slot(body, "gloss"):
        for tz_off in (-0.064, -0.032, 0.0, 0.032, 0.064):
            for side in (1, -1):
                body.cone(
                    (0.086 * side, my - 0.012, mz + tz_off),
                    (0.005 * side, my - 0.036, mz + tz_off),
                    0.021,
                    "horn",
                    segs=5,
                )

    # Massive, dramatic, thick ivory stag-beetle pincers lined with sharp inward-facing sawtooth barbs rooted in head sockets
    body.tag = "body"
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            # Armored brown pincer socket collar rooted deeply into head crown
            body.sphere((0.16 * side, -0.01, crown_z - 0.07), 0.132, 0.118, 0.105, "dark", segs=10, rings=5)
            pts_p = [
                (0.16 * side, -0.01, crown_z - 0.10),
                (0.38 * side, -0.04, crown_z + 0.20),
                (0.39 * side, -0.11, crown_z + 0.52),
                (0.13 * side, -0.17, crown_z + 0.78),
            ]
            catmull_tube(
                body,
                pts_p,
                [(0.134, 0.112), (0.116, 0.096), (0.086, 0.070), (0.016, 0.016)],
                segs=9,
                samples=4,
                pal_fn="horn",
                cap_start="horn",
                cap_end="horn",
            )
            # Sharp inward-facing sawtooth barbs lining the pincer inner edge
            for dz_s, dx_s, dy_s, rad_s in (
                (0.08, 0.30, -0.03, 0.054),
                (0.20, 0.36, -0.05, 0.050),
                (0.32, 0.38, -0.08, 0.046),
                (0.44, 0.36, -0.10, 0.042),
                (0.56, 0.30, -0.13, 0.036),
                (0.67, 0.22, -0.15, 0.030),
            ):
                b = Vector((dx_s * side, dy_s, crown_z + dz_s))
                body.cone(b, b + Vector((-0.165 * side, -0.025, 0.020)), rad_s, "horn", segs=6)
            # Outer dorsal chitinous spur ridges
            for dz_o, dx_o in ((0.22, 0.41), (0.44, 0.42)):
                b = Vector((dx_o * side, -0.06, crown_z + dz_o))
                body.cone(b, b + Vector((0.095 * side, 0.0, 0.028)), 0.034, "horn", segs=6)

    # Muscular clawed arms seated in armored shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.33 * side, -0.02, 0.50), 0.122, 0.108, 0.102, "dark", segs=8, rings=5)
        body.tag = tag
        sh = Vector((0.35 * side, -0.02, 0.50))
        el = Vector((0.50 * side, -0.10, 0.45))
        wr = Vector((0.46 * side, -0.26, 0.48))
        body.sphere(sh, 0.114, 0.098, 0.094, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.078, 0.074), (0.064, 0.060), (0.054, 0.050)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sphere(el, 0.072, 0.068, 0.068, "dark", segs=8, rings=4)
        body.sculpted_claw_hand(wr, Vector((0, -1, 0.1)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.058, "main", "horn", fingers=3)

    # Armored legs seated in hip sockets
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.21 * side, 0.0, hip_z), 0.110, 0.105, 0.098, "dark", segs=8, rings=4)
        biped_leg(body, side, tag, 0.22, hip_z, 0.100, 0.072, "main", "dark", pal_claw="horn", claw_count=2, foot_size=(0.145, 0.185, 0.062))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, crown_z - 0.10)),
        ("Head", "Body", (0.0, -0.02, crown_z - 0.10), (0.0, -0.06, crown_z + 0.44)),
        ("Tail", "Body", (0.0, 0.24, 0.28), (0.0, 0.42, 0.32)),
        ("Arm.L", "Body", (0.31, -0.02, 0.48), (0.41, -0.23, 0.46)),
        ("Arm.R", "Body", (-0.31, -0.02, 0.48), (-0.41, -0.23, 0.46)),
        ("Leg.L", "Root", (0.21, 0.0, hip_z), (0.21, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.21, 0.0, hip_z), (-0.21, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.06, fc[2] + 0.14))


def build_electabuzz_late(spec: dict):
    head_c = (0.0, -0.08, 0.86)
    head_r = (0.162, 0.148, 0.132)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"spark": "#fde047", "claw": "#ede8d8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    hx, hy, hz = head_c

    # Fierce yeti-oni head: twin bulbous black-tipped antennae rooted deeply in head sockets, ear horns, shaggy cheek fur tufts, brow bolts
    body.tag = "head"
    for side in (1, -1):
        # Deep head socket collar for antenna
        body.sphere((0.060 * side, hy + 0.01, hz + head_r[2] * 0.74), 0.042, 0.042, 0.036, "dark", segs=8, rings=4)
        ant_tip_z = hz + head_r[2] * 0.80 + 0.255
        catmull_tube(
            body,
            [
                (0.060 * side, hy + 0.01, hz + head_r[2] * 0.76),
                (0.125 * side, hy + 0.03, hz + head_r[2] * 0.80 + 0.12),
                (0.150 * side, hy + 0.05, ant_tip_z),
            ],
            [(0.028, 0.028), (0.022, 0.022), (0.020, 0.020)],
            segs=7, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark",
        )
        # Electric spark collar ring + bulbous black-tipped antenna club
        with mat_slot(body, "emissive"):
            body.sphere((0.146 * side, hy + 0.048, ant_tip_z - 0.042), 0.030, 0.030, 0.020, "spark", segs=8, rings=4)
        body.sphere((0.152 * side, hy + 0.05, ant_tip_z + 0.008), 0.052, 0.052, 0.054, "dark", segs=9, rings=6)
        # Tall pointed ear horns & swept crown spikes
        body.cone((0.028 * side, hy + 0.03, hz + head_r[2] * 0.86), (0.036 * side, hy + 0.05, hz + head_r[2] * 0.86 + 0.26), 0.038, "main", segs=5)
        body.cone((0.085 * side, hy + 0.05, hz + head_r[2] * 0.62), (0.16 * side, hy + 0.10, hz + head_r[2] * 0.62 + 0.14), 0.038, "main", segs=5)
        # Shaggy yellow cheek fur tufts (4 swept spikes per side)
        body.cone((0.130 * side, hy + 0.00, hz - 0.015), (0.295 * side, hy + 0.05, hz + 0.015), 0.060, "main", segs=5)
        body.cone((0.125 * side, hy + 0.02, hz - 0.055), (0.260 * side, hy + 0.07, hz - 0.110), 0.048, "main", segs=5)
        body.cone((0.115 * side, hy + 0.03, hz + 0.045), (0.230 * side, hy + 0.08, hz + 0.135), 0.042, "main", segs=5)
        body.cone((0.110 * side, hy - 0.01, hz - 0.085), (0.215 * side, hy + 0.04, hz - 0.165), 0.038, "hi", segs=5)
        # Bold black angry-brow bolt above the eyes
        curved_blade(
            body,
            (0.0, hy - head_r[1] * 0.70, hz + head_r[2] * 0.66),
            (0.060 * side, hy - head_r[1] * 0.45, hz + head_r[2] * 0.88),
            (0.125 * side, hy - 0.02, hz + head_r[2] * 1.00),
            0.034, 0.038, 0.014, "dark", "dark",
            up_hint=Vector((0, -1, 0.5)),
        )
    for k in range(3):
        body.cone((0.0, hy + 0.06 + 0.035 * k, hz + head_r[2] * (0.80 - 0.12 * k)), (0.0, hy + 0.10 + 0.07 * k, hz + head_r[2] * (0.80 - 0.12 * k) + 0.16 - 0.03 * k), 0.036, "main", segs=5)

    # Broad-shouldered, fierce, athletic electric yeti-oni torso
    body.tag = "body"
    hip_z, top_z = 0.26, 0.72
    segs = 16
    eb_sec = core.Sec(
        [
            (hip_z - 0.06, 0.03, 0.20, 0.19, 0.21),
            (hip_z + 0.06, 0.02, 0.275, 0.250, 0.26),
            (hip_z + 0.18, 0.00, 0.295, 0.262, 0.265),
            (hip_z + 0.30, -0.01, 0.300, 0.245, 0.248),
            (top_z - 0.10, -0.03, 0.255, 0.205, 0.210),
            (top_z - 0.03, -0.06, 0.155, 0.132, 0.142),
            (top_z, -0.06, 0.102, 0.095, 0.100),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([eb_sec.ring(z, segs) for z in eb_sec.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.06, top_z - 0.02), 0.115, 0.105, head_c, (1, 1, 1), "main", head_r=head_r)

    # Shaggy yellow chest fur tufts
    for side in (1, -1):
        body.cone((0.065 * side, -0.20, 0.61), (0.140 * side, -0.28, 0.54), 0.044, "hi", segs=5)
        body.cone((0.140 * side, -0.18, 0.63), (0.220 * side, -0.24, 0.57), 0.040, "main", segs=5)
    body.cone((0.0, -0.22, 0.58), (0.0, -0.31, 0.50), 0.048, "hi", segs=5)

    # Strictly symmetric jagged black lightning tiger-stripes on front & back torso
    for front_flag in (True, False):
        # Center V-bolt chest/back crest
        center_v = [(0.0, 0.665), (0.065, 0.595), (0.020, 0.530), (0.085, 0.455), (0.0, 0.365), (-0.085, 0.455), (-0.020, 0.530), (-0.065, 0.595)]
        b5b_electa_bolt(body, eb_sec, center_v, front_flag, 0.015)
        # Symmetric left & right jagged tiger-stripe bands
        for side in (1, -1):
            upper_stripe = [(0.11 * side, 0.665), (0.22 * side, 0.630), (0.16 * side, 0.560), (0.25 * side, 0.525), (0.12 * side, 0.585)]
            lower_stripe = [(0.09 * side, 0.430), (0.22 * side, 0.400), (0.15 * side, 0.330), (0.23 * side, 0.290), (0.08 * side, 0.345)]
            b5b_electa_bolt(body, eb_sec, upper_stripe, front_flag, 0.015)
            b5b_electa_bolt(body, eb_sec, lower_stripe, front_flag, 0.015)

    # Broad spiky shoulders, symmetric chevron tiger-stripes, and clawed fighter hands
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.235 * side, 0.0, 0.63), 0.104, 0.096, 0.094, "main", segs=8, rings=5)
        body.tag = tag
        sh = Vector((0.225 * side, 0.0, 0.63))
        el = Vector((0.405 * side, -0.07, 0.50))
        wr = Vector((0.355 * side, -0.25, 0.43))
        body.sphere(sh, 0.092, 0.086, 0.084, "main", segs=8, rings=5)
        # Shoulder black tiger-stripe collar + shaggy shoulder fur spikes
        body.cone(sh + Vector((0.02 * side, -0.04, 0.04)), sh + Vector((0.12 * side, 0.02, 0.06)), 0.046, "dark", segs=5)
        body.cone(sh + Vector((0.03 * side, 0.0, 0.05)), sh + Vector((0.17 * side, 0.03, 0.16)), 0.048, "main", segs=5)
        body.cone(sh + Vector((0.04 * side, 0.03, 0.0)), sh + Vector((0.19 * side, 0.12, 0.05)), 0.042, "main", segs=5)
        catmull_tube(
            body, [sh, el, wr],
            [(0.078, 0.076), (0.068, 0.066), (0.062, 0.060)],
            segs=8, samples=4, pal_fn=b5b_electa_chevron(8, 4), cap_start="main", cap_end="main",
        )
        body.sphere(el, 0.072, 0.070, 0.068, "main", segs=8, rings=5)
        # Clawed fighter hands
        body.sculpted_claw_hand(wr, Vector((0, -1, 0.05)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.068, "main", "horn", fingers=3)

    # Thick legs with symmetric chevron tiger-stripes + big three-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx_ = 0.165 * side
        body.sphere((hx_ * 0.92, 0.0, hip_z + 0.01), 0.100, 0.100, 0.095, "main", segs=8, rings=5)
        catmull_tube(
            body,
            [(hx_ * 0.92, 0.0, hip_z), (hx_ * 1.08, -0.03, 0.15), (hx_ * 1.04, -0.03, 0.07)],
            [(0.096, 0.098), (0.080, 0.082), (0.066, 0.070)],
            segs=8, samples=4, pal_fn=b5b_electa_chevron(8, 4, 1), cap_start="main", cap_end="main",
        )
        arched_paw(body, hx_ * 1.04, -0.06, 0.0, 0.152, 0.194, 0.064, "main", pal_claw="horn", claw_count=3, claw_len=0.064, claw_r=0.017)

    # Long striped electric tiger tail ending in a jagged forked bolt tip
    body.tag = "tail"
    body.sphere((0.0, 0.20, 0.30), 0.078, 0.074, 0.070, "main", segs=8, rings=4)
    catmull_tube(
        body,
        [(0.0, 0.20, 0.30), (0.0, 0.44, 0.28), (0.0, 0.66, 0.41), (0.0, 0.74, 0.62), (0.0, 0.64, 0.82)],
        [(0.072, 0.068), (0.058, 0.056), (0.050, 0.048), (0.042, 0.040), (0.028, 0.028)],
        segs=8, samples=4,
        pal_fn=lambda k, _i: "dark" if k % 3 == 1 else "main",
        cap_start="main", cap_end="dark",
    )
    body.cone((0.0, 0.64, 0.82), (0.055, 0.56, 0.98), 0.044, "main", segs=5)
    body.cone((0.0, 0.64, 0.82), (-0.050, 0.72, 0.95), 0.036, "dark", segs=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.20, 0.30), (0.0, 0.74, 0.62)),
        ("Arm.L", "Body", (0.225, 0.0, 0.63), (0.355, -0.29, 0.43)),
        ("Arm.R", "Body", (-0.225, 0.0, 0.63), (-0.355, -0.29, 0.43)),
        ("Leg.L", "Root", (0.165, 0.0, hip_z), (0.17, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.165, 0.0, hip_z), (-0.17, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_jynx_late(spec: dict):
    head_c = (0.0, -0.07, 0.84)
    head_r = (0.150, 0.142, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"hair": "#f4d248", "gown": "#d63648", "white": "#f8fafc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="dark",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Fuller flowing golden hair waves hugging the purple head & shoulders (no top spike, no stiff side rods)
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.062 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.72), 0.108, 0.120, 0.054, "hair", segs=10, rings=5)
        body.sphere((0.0, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.66), 0.150, 0.138, 0.064, "hair", segs=12, rings=6)
        # Sculpted flowing side hair curtains hugging head & shoulders
        for side in (1, -1):
            hair_rings = [
                [
                    Vector((0.055 * side, head_c[1] - 0.06, head_c[2] + head_r[2] * 0.76)),
                    Vector((0.125 * side, head_c[1] - 0.02, head_c[2] + head_r[2] * 0.68)),
                    Vector((0.135 * side, head_c[1] + 0.09, head_c[2] + head_r[2] * 0.64)),
                    Vector((0.065 * side, head_c[1] + 0.12, head_c[2] + head_r[2] * 0.72)),
                ],
                [
                    Vector((0.135 * side, head_c[1] - 0.07, head_c[2] + 0.02)),
                    Vector((0.205 * side, head_c[1] - 0.02, head_c[2] + 0.01)),
                    Vector((0.205 * side, head_c[1] + 0.11, head_c[2] + 0.01)),
                    Vector((0.135 * side, head_c[1] + 0.13, head_c[2] + 0.02)),
                ],
                [
                    Vector((0.160 * side, head_c[1] - 0.05, 0.66)),
                    Vector((0.245 * side, head_c[1] + 0.00, 0.65)),
                    Vector((0.245 * side, head_c[1] + 0.13, 0.65)),
                    Vector((0.160 * side, head_c[1] + 0.14, 0.66)),
                ],
                [
                    Vector((0.175 * side, head_c[1] - 0.03, 0.50)),
                    Vector((0.265 * side, head_c[1] + 0.02, 0.48)),
                    Vector((0.265 * side, head_c[1] + 0.13, 0.48)),
                    Vector((0.175 * side, head_c[1] + 0.14, 0.50)),
                ],
                [
                    Vector((0.155 * side, head_c[1] + 0.00, 0.39)),
                    Vector((0.215 * side, head_c[1] + 0.04, 0.37)),
                    Vector((0.215 * side, head_c[1] + 0.11, 0.37)),
                    Vector((0.155 * side, head_c[1] + 0.11, 0.39)),
                ],
            ]
            body.loft(hair_rings, "hair", cap_start="hair", cap_end="hair")
        # Full flowing back hair curtain
        back_hair = [
            [
                Vector((-0.11, head_c[1] + 0.08, head_c[2] + head_r[2] * 0.72)),
                Vector((0.11, head_c[1] + 0.08, head_c[2] + head_r[2] * 0.72)),
                Vector((0.10, head_c[1] + 0.15, head_c[2] + head_r[2] * 0.66)),
                Vector((-0.10, head_c[1] + 0.15, head_c[2] + head_r[2] * 0.66)),
            ],
            [
                Vector((-0.19, head_c[1] + 0.11, 0.68)),
                Vector((0.19, head_c[1] + 0.11, 0.68)),
                Vector((0.18, head_c[1] + 0.21, 0.68)),
                Vector((-0.18, head_c[1] + 0.21, 0.68)),
            ],
            [
                Vector((-0.23, head_c[1] + 0.13, 0.48)),
                Vector((0.23, head_c[1] + 0.13, 0.48)),
                Vector((0.22, head_c[1] + 0.24, 0.48)),
                Vector((-0.22, head_c[1] + 0.24, 0.48)),
            ],
            [
                Vector((-0.18, head_c[1] + 0.16, 0.33)),
                Vector((0.18, head_c[1] + 0.16, 0.33)),
                Vector((0.17, head_c[1] + 0.23, 0.33)),
                Vector((-0.17, head_c[1] + 0.23, 0.33)),
            ],
        ]
        body.loft(back_hair, "hair", cap_start="hair", cap_end="hair")

    # Contoured crimson & white ruffled opera gown (less traffic-cone)
    body.tag = "body"
    hip_z, top_z = 0.24, 0.71
    segs = 24
    gown_sec = core.Sec(
        [
            (0.01, 0.02, 0.42, 0.38, 0.40),
            (0.14, 0.02, 0.33, 0.30, 0.31),
            (0.28, 0.01, 0.21, 0.19, 0.20),
            (0.42, 0.00, 0.155, 0.140, 0.150),
            (0.55, -0.01, 0.245, 0.205, 0.215),
            (0.65, -0.02, 0.20, 0.16, 0.17),
            (top_z, -0.05, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    g_rings = [gown_sec.ring(z, segs) for z in gown_sec.z]
    for i, v in enumerate(g_rings[0]):
        wave = 0.036 * math.sin(7.0 * 2.0 * math.pi * i / segs)
        v.z = max(0.008, 0.025 + wave)
        fl = 1.0 + 0.12 * math.cos(7.0 * 2.0 * math.pi * i / segs)
        v.x *= fl
        v.y *= fl
    for i, v in enumerate(g_rings[1]):
        fl = 1.0 + 0.07 * math.cos(7.0 * 2.0 * math.pi * i / segs)
        v.x *= fl
        v.y *= fl
    with mat_slot(body, "matte"):
        body.loft(
            g_rings,
            lambda k, i: ("hi" if (k == 4 and i in (0, 1, 22, 23)) else ("white" if k == 0 else "main")),
            cap_start="main",
            cap_end="main",
        )
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "dark", head_r=head_r)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.20 * side, -0.01, 0.62))
        el = Vector((0.33 * side, -0.08, 0.52))
        wr = Vector((0.38 * side, -0.22, 0.56))
        body.sphere(sh, 0.060, 0.060, 0.056, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el], [(0.056, 0.054), (0.072, 0.068)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        catmull_tube(body, [el, wr], [(0.044, 0.042), (0.036, 0.036)], segs=8, samples=2, pal_fn="white", cap_start="white", cap_end="dark")
        body.sculpted_claw_hand(wr, Vector((0.2 * side, -1, 0.1)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.050, "dark", "dark", fingers=5)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.18 * side, 0.0, 0.022), 0.060, 0.060, 0.014, "dark", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.24), (0.0, 0.34, 0.24)),
        ("Arm.L", "Body", (0.20, -0.01, 0.62), (0.28, -0.18, 0.44)),
        ("Arm.R", "Body", (-0.20, -0.01, 0.62), (-0.28, -0.18, 0.44)),
        ("Leg.L", "Root", (0.18, 0.0, 0.16), (0.18, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.0, 0.16), (-0.18, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_mrmime_late(spec: dict):
    head_c = (0.0, -0.07, 0.82)
    head_r = (0.146, 0.138, 0.126)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"horn": "#e45276"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    # Chunky 3D faceted curved blue clown hair puffs framing both temples
    body.tag = "head"
    for side in (1, -1):
        h_pts = [
            Vector((0.105 * side, head_c[1] + 0.01, head_c[2] + 0.045)),
            Vector((0.185 * side, head_c[1] + 0.015, head_c[2] + 0.135)),
            Vector((0.265 * side, head_c[1] + 0.025, head_c[2] + 0.195)),
            Vector((0.355 * side, head_c[1] + 0.040, head_c[2] + 0.125)),
        ]
        catmull_tube(
            body,
            h_pts,
            [(0.068, 0.064), (0.088, 0.078), (0.082, 0.072), (0.036, 0.034)],
            segs=8,
            samples=2,
            pal_fn="dark",
            cap_start="dark",
            cap_end="dark",
        )
        # Upper jester puff lobe for classic Mr. Mime silhouette
        body.sphere((0.255 * side, head_c[1] + 0.022, head_c[2] + 0.215), 0.062, 0.058, 0.062, "dark", segs=8, rings=6)
        body.sphere((0.355 * side, head_c[1] + 0.040, head_c[2] + 0.125), 0.042, 0.038, 0.040, "dark", segs=8, rings=5)

    # Rounded plump clown-mime torso with flush integrated pink chest emblem
    body.tag = "body"
    hip_z, top_z = 0.33, 0.68
    segs = 16
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.02, 0.16, 0.15, 0.16),
            (hip_z + 0.08, 0.00, 0.20, 0.19, 0.19),
            (hip_z + 0.19, -0.01, 0.22, 0.20, 0.20),
            (hip_z + 0.28, -0.02, 0.18, 0.16, 0.17),
            (top_z, -0.05, 0.09, 0.085, 0.09),
        ],
        pf=0.92,
        pb=1.0,
    )
    body.loft([torso.ring(z, segs) for z in torso.z], "hi", cap_start="hi", cap_end="hi")
    body.sphere((0.0, -0.195, hip_z + 0.19), 0.068, 0.034, 0.068, "horn", segs=14, rings=8)
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.085, 0.08, head_c, (1, 1, 1), "main", head_r=head_r)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.15 * side, 0.0, hip_z), 0.088, 0.086, 0.086, "horn", segs=14, rings=8)
        lx = 0.15 * side
        body.limb([((lx, 0.0, hip_z - 0.04), 0.044, 0.044), ((lx, -0.02, 0.19), 0.038, 0.038), ((lx, 0.0, 0.048), 0.036, 0.036)], "main", segs=8)
        # Rounded curled navy clown shoes
        body.sphere((lx, -0.048, 0.046), 0.058, 0.096, 0.044, "dark", segs=12, rings=7)
        curl_pts = [
            Vector((lx, -0.115, 0.044)),
            Vector((lx, -0.168, 0.062)),
            Vector((lx, -0.184, 0.105)),
            Vector((lx, -0.155, 0.125)),
        ]
        catmull_tube(body, curl_pts, [(0.038, 0.036), (0.030, 0.028), (0.022, 0.022), (0.016, 0.016)], segs=8, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark")
        body.sphere((lx, -0.155, 0.125), 0.022, 0.022, 0.022, "dark", segs=8, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.22 * side, 0.0, 0.62))
        el = Vector((0.35 * side, -0.06, 0.54))
        wr = Vector((0.34 * side, -0.20, 0.68 if side == 1 else 0.58))
        body.sphere(sh, 0.086, 0.084, 0.084, "horn", segs=14, rings=8)
        catmull_tube(body, [sh, el, wr], [(0.038, 0.038), (0.034, 0.034), (0.034, 0.034)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="hi")
        # Sculpted white mime mittens/palms with rounded fingers (no sharp claws)
        palm_c = wr + Vector((0.0, -0.022, 0.010))
        body.sphere(palm_c, 0.062, 0.034, 0.064, "hi", segs=12, rings=7)
        # Thumb lobe
        th_p0 = palm_c + Vector((-0.042 * side, -0.005, 0.018))
        th_p1 = palm_c + Vector((-0.072 * side, -0.015, 0.048))
        catmull_tube(body, [th_p0, th_p1], [(0.022, 0.020), (0.018, 0.018)], segs=7, samples=1, pal_fn="hi", cap_start="hi", cap_end="hi")
        body.sphere(th_p1, 0.022, 0.020, 0.022, "hi", segs=8, rings=5)
        # 4 rounded mitten fingers fanning upward/outward
        for f_ang in (-0.42, -0.14, 0.14, 0.42):
            fx = math.sin(f_ang) * 0.052 + 0.010 * side
            fz = math.cos(f_ang) * 0.052
            f_p0 = palm_c + Vector((fx * 0.65, -0.005, fz * 0.65))
            f_p1 = palm_c + Vector((fx * 1.35, -0.016, fz * 1.35))
            catmull_tube(body, [f_p0, f_p1], [(0.018, 0.017), (0.015, 0.015)], segs=7, samples=1, pal_fn="hi", cap_start="hi", cap_end="hi")
            body.sphere(f_p1, 0.019, 0.018, 0.019, "hi", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.36), (0.0, 0.28, 0.36)),
        ("Arm.L", "Body", (0.21, 0.0, 0.62), (0.30, -0.22, 0.62)),
        ("Arm.R", "Body", (-0.21, 0.0, 0.62), (-0.30, -0.22, 0.62)),
        ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.14, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.14, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_porygon_late(spec: dict):
    # Faceted geometric low-poly prism (~600-800 tris): unified coral-pink head + cyan beak, angular cyan chest prism, tapered feet, upward tail
    head_c = (0.0, -0.12, 0.61)
    head_r = (0.165, 0.160, 0.136)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=(0.0, -0.145, 0.62),
        flush_r=(0.145, 0.125, 0.120),
        flush_scale=(0.82, 0.78),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.016,
    )
    body.tag = "head"
    with mat_slot(body, "gloss"):
        hz, hy = head_c[2], head_c[1]
        prism_rings = [
            [Vector((-0.07, hy - 0.09, hz - 0.12)), Vector((0.0, hy - 0.10, hz - 0.12)), Vector((0.07, hy - 0.09, hz - 0.12)), Vector((0.15, hy - 0.03, hz - 0.11)), Vector((0.17, hy + 0.06, hz - 0.10)), Vector((0.12, hy + 0.16, hz - 0.08)), Vector((0.0, hy + 0.21, hz - 0.06)), Vector((-0.12, hy + 0.16, hz - 0.08)), Vector((-0.17, hy + 0.06, hz - 0.10)), Vector((-0.15, hy - 0.03, hz - 0.11))],
            [Vector((-0.10, hy - 0.11, hz - 0.05)), Vector((0.0, hy - 0.115, hz - 0.05)), Vector((0.10, hy - 0.11, hz - 0.05)), Vector((0.19, hy - 0.04, hz - 0.04)), Vector((0.21, hy + 0.08, hz - 0.02)), Vector((0.15, hy + 0.19, hz + 0.00)), Vector((0.0, hy + 0.24, hz + 0.02)), Vector((-0.15, hy + 0.19, hz + 0.00)), Vector((-0.21, hy + 0.08, hz - 0.02)), Vector((-0.19, hy - 0.04, hz - 0.04))],
            [Vector((-0.11, hy - 0.115, hz + 0.02)), Vector((0.0, hy - 0.12, hz + 0.02)), Vector((0.11, hy - 0.115, hz + 0.02)), Vector((0.21, hy - 0.03, hz + 0.03)), Vector((0.22, hy + 0.09, hz + 0.05)), Vector((0.15, hy + 0.20, hz + 0.07)), Vector((0.0, hy + 0.25, hz + 0.09)), Vector((-0.15, hy + 0.20, hz + 0.07)), Vector((-0.22, hy + 0.09, hz + 0.05)), Vector((-0.21, hy - 0.03, hz + 0.03))],
            [Vector((-0.10, hy - 0.10, hz + 0.09)), Vector((0.0, hy - 0.11, hz + 0.09)), Vector((0.10, hy - 0.10, hz + 0.09)), Vector((0.18, hy - 0.01, hz + 0.10)), Vector((0.19, hy + 0.10, hz + 0.12)), Vector((0.13, hy + 0.19, hz + 0.14)), Vector((0.0, hy + 0.23, hz + 0.15)), Vector((-0.13, hy + 0.19, hz + 0.14)), Vector((-0.19, hy + 0.10, hz + 0.12)), Vector((-0.18, hy - 0.01, hz + 0.10))],
            [Vector((-0.07, hy - 0.08, hz + 0.14)), Vector((0.0, hy - 0.09, hz + 0.14)), Vector((0.07, hy - 0.08, hz + 0.14)), Vector((0.13, hy + 0.02, hz + 0.15)), Vector((0.13, hy + 0.11, hz + 0.16)), Vector((0.09, hy + 0.17, hz + 0.17)), Vector((0.0, hy + 0.19, hz + 0.18)), Vector((-0.09, hy + 0.17, hz + 0.17)), Vector((-0.13, hy + 0.11, hz + 0.16)), Vector((-0.13, hy + 0.02, hz + 0.15))],
            [Vector((-0.04, hy - 0.04, hz + 0.17)), Vector((0.0, hy - 0.05, hz + 0.17)), Vector((0.04, hy - 0.04, hz + 0.17)), Vector((0.07, hy + 0.03, hz + 0.18)), Vector((0.07, hy + 0.09, hz + 0.185)), Vector((0.05, hy + 0.13, hz + 0.19)), Vector((0.0, hy + 0.15, hz + 0.195)), Vector((-0.05, hy + 0.13, hz + 0.19)), Vector((-0.07, hy + 0.09, hz + 0.185)), Vector((-0.07, hy + 0.03, hz + 0.18))],
        ]
        body.loft(prism_rings, lambda k, _i: "hi" if k == 5 else "main", cap_start="main", cap_end="hi")
        # Integrated angular cyan duck-bill prism anchored directly under Joe's chin (no vertical L-bracket!)
        b_base = [
            Vector((-0.085, hy - 0.10, hz - 0.092)),
            Vector((0.0, hy - 0.11, hz - 0.088)),
            Vector((0.085, hy - 0.10, hz - 0.092)),
            Vector((0.100, hy - 0.09, hz - 0.125)),
            Vector((0.0, hy - 0.09, hz - 0.158)),
            Vector((-0.100, hy - 0.09, hz - 0.125)),
        ]
        b_m1 = [
            Vector((-0.072, hy - 0.18, hz - 0.082)),
            Vector((0.0, hy - 0.19, hz - 0.078)),
            Vector((0.072, hy - 0.18, hz - 0.082)),
            Vector((0.084, hy - 0.17, hz - 0.116)),
            Vector((0.0, hy - 0.17, hz - 0.146)),
            Vector((-0.084, hy - 0.17, hz - 0.116)),
        ]
        b_m2 = [
            Vector((-0.054, hy - 0.26, hz - 0.094)),
            Vector((0.0, hy - 0.27, hz - 0.090)),
            Vector((0.054, hy - 0.26, hz - 0.094)),
            Vector((0.062, hy - 0.25, hz - 0.122)),
            Vector((0.0, hy - 0.25, hz - 0.145)),
            Vector((-0.062, hy - 0.25, hz - 0.122)),
        ]
        b_tip = [
            Vector((-0.028, hy - 0.35, hz - 0.104)),
            Vector((0.0, hy - 0.36, hz - 0.102)),
            Vector((0.028, hy - 0.35, hz - 0.104)),
            Vector((0.034, hy - 0.34, hz - 0.128)),
            Vector((0.0, hy - 0.34, hz - 0.144)),
            Vector((-0.034, hy - 0.34, hz - 0.128)),
        ]
        body.loft([b_base, b_m1, b_m2, b_tip], "dark", cap_start="dark", cap_end="hi")

    # Faceted trapezoidal torso + integrated angular cyan chest prism
    body.tag = "body"
    hip_z, top_z = 0.16, 0.48
    with mat_slot(body, "gloss"):
        body_rings = [
            [Vector((-0.12, -0.14, hip_z)), Vector((0.0, -0.19, hip_z)), Vector((0.12, -0.14, hip_z)), Vector((0.19, 0.00, hip_z)), Vector((0.17, 0.13, hip_z)), Vector((0.09, 0.22, hip_z)), Vector((-0.09, 0.22, hip_z)), Vector((-0.17, 0.13, hip_z)), Vector((-0.19, 0.00, hip_z))],
            [Vector((-0.15, -0.17, hip_z + 0.06)), Vector((0.0, -0.24, hip_z + 0.06)), Vector((0.15, -0.17, hip_z + 0.06)), Vector((0.23, 0.00, hip_z + 0.06)), Vector((0.20, 0.15, hip_z + 0.06)), Vector((0.12, 0.25, hip_z + 0.06)), Vector((-0.12, 0.25, hip_z + 0.06)), Vector((-0.20, 0.15, hip_z + 0.06)), Vector((-0.23, 0.00, hip_z + 0.06))],
            [Vector((-0.16, -0.18, hip_z + 0.13)), Vector((0.0, -0.26, hip_z + 0.13)), Vector((0.16, -0.18, hip_z + 0.13)), Vector((0.24, 0.00, hip_z + 0.13)), Vector((0.21, 0.16, hip_z + 0.13)), Vector((0.12, 0.25, hip_z + 0.13)), Vector((-0.12, 0.25, hip_z + 0.13)), Vector((-0.21, 0.16, hip_z + 0.13)), Vector((-0.24, 0.00, hip_z + 0.13))],
            [Vector((-0.14, -0.16, hip_z + 0.20)), Vector((0.0, -0.23, hip_z + 0.20)), Vector((0.14, -0.16, hip_z + 0.20)), Vector((0.21, 0.00, hip_z + 0.20)), Vector((0.18, 0.14, hip_z + 0.20)), Vector((0.10, 0.22, hip_z + 0.20)), Vector((-0.10, 0.22, hip_z + 0.20)), Vector((-0.18, 0.14, hip_z + 0.20)), Vector((-0.21, 0.00, hip_z + 0.20))],
            [Vector((-0.11, -0.13, top_z - 0.05)), Vector((0.0, -0.18, top_z - 0.05)), Vector((0.11, -0.13, top_z - 0.05)), Vector((0.16, 0.00, top_z - 0.05)), Vector((0.14, 0.11, top_z - 0.05)), Vector((0.08, 0.17, top_z - 0.05)), Vector((-0.08, 0.17, top_z - 0.05)), Vector((-0.14, 0.11, top_z - 0.05)), Vector((-0.16, 0.00, top_z - 0.05))],
            [Vector((-0.08, -0.10, top_z)), Vector((0.0, -0.13, top_z)), Vector((0.08, -0.10, top_z)), Vector((0.12, 0.00, top_z)), Vector((0.11, 0.09, top_z)), Vector((0.06, 0.14, top_z)), Vector((-0.06, 0.14, top_z)), Vector((-0.11, 0.09, top_z)), Vector((-0.12, 0.00, top_z))],
        ]
        body.loft(body_rings, lambda _k, i: "dark" if i in (0, 1) else "main", cap_start="main", cap_end="main")
        # Faceted geometric flank/shoulder armor plates for crisp low-poly silhouette (~600+ tris)
        for side in (1, -1):
            body.bevel_plate(
                [
                    (0.16 * side, -0.08, hip_z + 0.16),
                    (0.22 * side, 0.02, hip_z + 0.14),
                    (0.19 * side, 0.12, hip_z + 0.22),
                    (0.13 * side, 0.00, hip_z + 0.26),
                ],
                (0.03 * side, 0.0, 0.01),
                "main",
                "hi",
                "main",
                bevel=0.18,
            )
        # Clean neck prism
        body.loft([
            [Vector((-0.07, -0.11, top_z - 0.02)), Vector((0.07, -0.11, top_z - 0.02)), Vector((0.09, 0.02, top_z - 0.02)), Vector((-0.09, 0.02, top_z - 0.02))],
            [Vector((-0.07, -0.13, head_c[2] - 0.06)), Vector((0.07, -0.13, head_c[2] - 0.06)), Vector((0.09, 0.00, head_c[2] - 0.06)), Vector((-0.09, 0.00, head_c[2] - 0.06))],
        ], "main", cap_start="main", cap_end="main")

        # Tapered angular cyan geometric feet (beveled 6-sided prisms)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            lx = 0.22 * side
            body.loft([
                [Vector((lx * 0.78, -0.28, 0.0)), Vector((lx * 1.0, -0.31, 0.0)), Vector((lx * 1.24, -0.26, 0.0)), Vector((lx * 1.26, 0.16, 0.0)), Vector((lx * 0.76, 0.16, 0.0))],
                [Vector((lx * 0.76, -0.24, 0.06)), Vector((lx * 1.0, -0.27, 0.06)), Vector((lx * 1.22, -0.22, 0.06)), Vector((lx * 1.22, 0.15, 0.06)), Vector((lx * 0.75, 0.15, 0.06))],
                [Vector((lx * 0.75, -0.19, 0.13)), Vector((lx * 0.98, -0.21, 0.13)), Vector((lx * 1.16, -0.17, 0.13)), Vector((lx * 1.16, 0.14, 0.13)), Vector((lx * 0.74, 0.14, 0.13))],
                [Vector((lx * 0.74, -0.14, 0.22)), Vector((lx * 0.92, -0.15, 0.21)), Vector((lx * 1.08, -0.13, 0.20)), Vector((lx * 1.06, 0.12, 0.20)), Vector((lx * 0.72, 0.12, 0.22))],
            ], "dark", cap_start="hi", cap_end="hi")

        # Upward-angled polygonal cyan tail prism
        body.tag = "tail"
        body.loft([
            [Vector((-0.068, 0.17, 0.20)), Vector((0.0, 0.15, 0.21)), Vector((0.068, 0.17, 0.20)), Vector((0.068, 0.27, 0.26)), Vector((-0.068, 0.27, 0.26))],
            [Vector((-0.054, 0.25, 0.36)), Vector((0.0, 0.23, 0.37)), Vector((0.054, 0.25, 0.36)), Vector((0.054, 0.33, 0.40)), Vector((-0.054, 0.33, 0.40))],
            [Vector((-0.038, 0.34, 0.54)), Vector((0.0, 0.32, 0.55)), Vector((0.038, 0.34, 0.54)), Vector((0.038, 0.41, 0.56)), Vector((-0.038, 0.41, 0.56))],
            [Vector((-0.020, 0.44, 0.75)), Vector((0.0, 0.43, 0.76)), Vector((0.020, 0.44, 0.75)), Vector((0.020, 0.49, 0.73)), Vector((-0.020, 0.49, 0.73))],
        ], "dark", cap_start="dark", cap_end="hi")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.04, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.22), (0.0, 0.44, 0.70)),
        ("Arm.L", "Body", (0.16, 0.0, 0.36), (0.24, -0.04, 0.32)),
        ("Arm.R", "Body", (-0.16, 0.0, 0.36), (-0.24, -0.04, 0.32)),
        ("Leg.L", "Root", (0.18, 0.0, 0.18), (0.23, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.0, 0.18), (-0.23, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_tangela_late(spec: dict):
    c = (0.0, 0.0, 0.45)
    r = 0.27
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"shoe": "#ef4444"},
        face_mode="flush",
        flush_c=(0.0, -0.06, c[2]),
        flush_r=(0.20, 0.19, 0.20),
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.012,
    )
    # Deep charcoal inner core sphere (NEVER red!)
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere(c, r * 0.84, r * 0.84, r * 0.84, "dark", segs=14, rings=8)

    # Richer, thicker smoothly looping cobalt-blue tangled vines wrapping around the shadow core
    with mat_slot(body, "matte"):
        for idx in range(32):
            phi0 = -1.28 + 2.56 * (idx / 31.0)
            th0 = idx * 2.39996
            ctrl = []
            for s_k in range(7):
                t = s_k / 6.0
                th = th0 + t * 3.4 + 0.38 * math.sin(idx + t * 3.2)
                ph = max(-1.36, min(1.36, phi0 + 0.36 * math.sin(t * math.pi * 1.4 + idx)))
                vx = math.sin(th) * math.cos(ph)
                vy = -math.cos(th) * math.cos(ph)
                vz = math.sin(ph)
                # Push vines strictly clear of Joe's front face window (-Y)
                if vy < -0.34 and abs(vx) < 0.70 and abs(vz) < 0.70:
                    vy = -0.34
                rad_w = r * (1.02 + 0.16 * math.sin(t * math.pi * 2.0 + idx))
                ctrl.append((c[0] + vx * rad_w, c[1] + vy * rad_w, c[2] + vz * rad_w))
            v_pal = "main" if idx % 2 == 0 else "hi"
            catmull_tube(body, ctrl, [(0.048, 0.048)] * 7, segs=7, samples=3, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

        # 8 soft curled vine loops framing silhouette sides/crown (no stiff straight spikes!)
        for side in (1, -1):
            for dz_t, dy_t, sx_t in ((0.18, 0.02, 0.34), (0.04, -0.02, 0.37), (-0.10, 0.04, 0.34), (0.25, 0.10, 0.22)):
                v0 = (sx_t * 0.65 * side, dy_t, c[2] + dz_t * 0.8)
                v1 = (sx_t * side, dy_t - 0.02, c[2] + dz_t + 0.04)
                v2 = (sx_t * 0.96 * side, dy_t + 0.06, c[2] + dz_t - 0.03)
                v3 = (sx_t * 0.76 * side, dy_t + 0.09, c[2] + dz_t - 0.08)
                catmull_tube(body, [v0, v1, v2, v3], [(0.042, 0.042), (0.038, 0.038), (0.032, 0.032), (0.024, 0.024)], segs=7, samples=3, pal_fn="hi", cap_start="main", cap_end="hi")

    # Brighter prominent red sneaker-boots rooted cleanly at base
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.145 * side
        body.limb([((lx, 0.0, 0.23), 0.042, 0.042), ((lx, -0.02, 0.065), 0.040, 0.040)], "shoe", segs=8)
        body.sphere((lx, -0.075, 0.058), 0.076, 0.124, 0.058, "shoe", segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, 0.0, 0.56)),
        ("Head", "Body", (0.0, -0.06, 0.45), (0.0, -0.06, 0.67)),
        ("Tail", "Body", (0.0, 0.20, 0.40), (0.0, 0.36, 0.44)),
        ("Arm.L", "Body", (0.20, 0.0, 0.45), (0.36, -0.04, 0.46)),
        ("Arm.R", "Body", (-0.20, 0.0, 0.45), (-0.36, -0.04, 0.46)),
        ("Leg.L", "Root", (0.145, 0.0, 0.22), (0.145, -0.075, 0.02)),
        ("Leg.R", "Root", (-0.145, 0.0, 0.22), (-0.145, -0.075, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.10, c[2]))


def build_chansey_late(spec: dict):
    c = (0.0, 0.02, 0.44)
    rx, ry, rz = 0.34, 0.31, 0.37
    fc = (0.0, 0.014, 0.53)
    fr = (0.362, 0.338, 0.365)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"egg": "#faf0e6"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.68, 0.64),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    # Wide, smooth, super-plump pastel-pink egg silhouette with rounded dome crown (no pointy cap!)
    body.tag = "body"
    segs = 20
    egg_sec = core.Sec(
        [
            (0.07, 0.03, 0.27, 0.25, 0.26),
            (0.20, 0.015, 0.37, 0.34, 0.35),
            (0.37, 0.014, 0.375, 0.335, 0.36),
            (0.54, 0.016, 0.335, 0.315, 0.325),
            (0.69, 0.022, 0.255, 0.242, 0.248),
            (0.77, 0.028, 0.185, 0.175, 0.180),
            (0.83, 0.032, 0.110, 0.105, 0.108),
        ],
        pf=0.95,
        pb=1.0,
    )
    pouch_i = {0, 1, 18, 19}
    vr_egg = body.loft([egg_sec.ring(z, segs) for z in egg_sec.z], lambda k, i: "dark" if (k == 0 and i in pouch_i) else "main", cap_start="main")
    body.fan(vr_egg[-1], Vector((0.0, 0.034, 0.855)), "main")

    # Prominent deep-pink front belly pouch cradling a glossy white egg cleanly below Joe's chin
    pouch_rings = [
        [
            Vector((-0.145, -0.268, 0.280)),
            Vector((-0.082, -0.382, 0.205)),
            Vector((0.0, -0.412, 0.178)),
            Vector((0.082, -0.382, 0.205)),
            Vector((0.145, -0.268, 0.280)),
            Vector((0.085, -0.300, 0.264)),
            Vector((0.0, -0.318, 0.250)),
            Vector((-0.085, -0.300, 0.264)),
        ],
        [
            Vector((-0.160, -0.252, 0.282)),
            Vector((-0.095, -0.372, 0.165)),
            Vector((0.0, -0.402, 0.128)),
            Vector((0.095, -0.372, 0.165)),
            Vector((0.160, -0.252, 0.282)),
            Vector((0.092, -0.282, 0.266)),
            Vector((0.0, -0.298, 0.252)),
            Vector((-0.092, -0.282, 0.266)),
        ],
        [
            Vector((-0.125, -0.255, 0.185)),
            Vector((-0.068, -0.325, 0.130)),
            Vector((0.0, -0.348, 0.110)),
            Vector((0.068, -0.325, 0.130)),
            Vector((0.125, -0.255, 0.185)),
            Vector((0.070, -0.268, 0.185)),
            Vector((0.0, -0.278, 0.178)),
            Vector((-0.070, -0.268, 0.185)),
        ],
    ]
    body.loft(pouch_rings, "dark", cap_start="dark", cap_end="dark")
    pouch_arc = [
        (-0.155, -0.265, 0.282),
        (-0.095, -0.372, 0.208),
        (0.0, -0.402, 0.180),
        (0.095, -0.372, 0.208),
        (0.155, -0.265, 0.282),
    ]
    catmull_tube(body, pouch_arc, [(0.024, 0.024), (0.030, 0.028), (0.032, 0.030), (0.030, 0.028), (0.024, 0.024)], segs=8, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark")
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.298, 0.268), 0.115, 0.105, 0.132, "egg", segs=14, rings=9)

    # Soft rounded drooping 3-lobe pink-tipped ear-tufts deeply rooted on the sides of the head
    for side in (1, -1):
        for dz_t, dy_t, len_t, drop_z, rad_t in (
            (0.17, 0.025, 0.20, -0.05, 0.044),
            (0.08, 0.040, 0.23, -0.10, 0.048),
            (-0.01, 0.055, 0.20, -0.14, 0.044),
        ):
            p0 = Vector((rx * 0.62 * side, dy_t, c[2] + dz_t))
            p1 = Vector(((rx * 0.90 + len_t * 0.42) * side, dy_t + 0.015, c[2] + dz_t + drop_z * 0.20))
            p2 = Vector(((rx * 0.96 + len_t * 0.78) * side, dy_t + 0.03, c[2] + dz_t + drop_z * 0.65))
            p3 = Vector(((rx * 0.98 + len_t) * side, dy_t + 0.04, c[2] + dz_t + drop_z))
            catmull_tube(
                body,
                [p0, p1, p2, p3],
                [(rad_t * 1.15, rad_t * 0.68), (rad_t * 1.10, rad_t * 0.65), (rad_t * 0.92, rad_t * 0.58), (rad_t * 0.72, rad_t * 0.52)],
                segs=10,
                samples=2,
                pal_fn=lambda k, _i: "dark" if k >= 4 else "main",
                cap_start="main",
                cap_end="dark",
            )
            body.sphere(p3, rad_t * 0.75, rad_t * 0.58, rad_t * 0.58, "dark", segs=10, rings=6)

    # Cute stubby seated pink arms, tail & wide magenta feet
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        catmull_tube(
            body,
            [(rx * 0.78 * side, -0.12, 0.42), (rx * 0.98 * side, -0.19, 0.39), (rx * 0.90 * side, -0.27, 0.35)],
            [(0.056, 0.048), (0.052, 0.044), (0.038, 0.034)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.185 * side, -0.11, 0.058), 0.095, 0.130, 0.058, "dark", segs=10, rings=5)
    body.tag = "tail"
    body.cone((0.0, 0.26, 0.20), (0.0, 0.44, 0.26), 0.075, "main", segs=8)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.0, 0.24), (0.0, 0.0, 0.68)),
        ("Head", "Body", (0.0, -0.02, 0.52), (0.0, -0.04, 0.78)),
        ("Tail", "Body", (0.0, 0.26, 0.20), (0.0, 0.44, 0.26)),
        ("Arm.L", "Body", (rx * 0.92, -0.08, 0.42), (rx + 0.12, -0.14, 0.42)),
        ("Arm.R", "Body", (-rx * 0.92, -0.08, 0.42), (-rx - 0.12, -0.14, 0.42)),
        ("Leg.L", "Root", (0.18, -0.06, 0.14), (0.18, -0.10, 0.02)),
        ("Leg.R", "Root", (-0.18, -0.06, 0.14), (-0.18, -0.10, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.22, 0.52))


def build_hitmonlee_late(spec: dict):
    fc = (0.0, -0.02, 0.72)
    fr = (0.180, 0.170, 0.265)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.84, 0.80),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.018,
    )
    # Authentic Gen-1 pointed almond-shaped martial-arts torso (narrow waist, broad chest, pointed almond crown)
    body.tag = "body"
    hip_z = 0.44
    hl_sec = core.Sec(
        [
            (hip_z - 0.03, 0.01, 0.115, 0.110, 0.115),
            (hip_z + 0.12, 0.00, 0.172, 0.162, 0.168),
            (fc[2], fc[1], fr[0], fr[1], fr[1] * 1.02),
            (fc[2] + fr[2] * 0.65, fc[1], fr[0] * 0.56, fr[1] * 0.56, fr[1] * 0.60),
            (fc[2] + fr[2] * 0.96, fc[1] + 0.01, 0.068, 0.068, 0.072),
            (fc[2] + fr[2] * 1.14, fc[1] + 0.01, 0.020, 0.020, 0.020),
        ],
        pf=0.95,
        pb=1.0,
    )
    body.loft([hl_sec.ring(z, 16) for z in hl_sec.z], "main", cap_start="dark", cap_end="main")
    # Sleek brow-hood arch framing Joe's face cleanly above eyes (zero face clip, strictly symmetric)
    for side in (1, -1):
        curved_blade(
            body,
            (0.0, fc[1] - fr[1] * 0.72, fc[2] + fr[2] * 0.50),
            (0.088 * side, fc[1] - fr[1] * 0.62, fc[2] + fr[2] * 0.44),
            (0.145 * side, fc[1] - fr[1] * 0.30, fc[2] + fr[2] * 0.22),
            0.032,
            0.028,
            0.016,
            "main",
            "main",
            up_hint=Vector((0, -0.4, 0.92)),
        )

    def _spring_limb(ctrl, r_base: float, n_ribs: int, segs: int = 10):
        """Continuous watertight accordion-ringed limb alternating cream (hi) and tan (main) segments."""
        n_pts = n_ribs * 2 + 1
        raw = core.catmull([Vector(p) for p in ctrl], samples=max(4, n_ribs))
        pts = []
        for idx in range(n_pts):
            u = idx / max(1, n_pts - 1)
            fidx = u * (len(raw) - 1)
            i0 = min(len(raw) - 2, int(fidx))
            frac = fidx - i0
            pts.append(raw[i0] * (1.0 - frac) + raw[i0 + 1] * frac)
        rings = []
        prev_u = None
        for idx, p in enumerate(pts):
            tan = (pts[min(idx + 1, len(pts) - 1)] - pts[max(idx - 1, 0)])
            tan = tan.normalized() if tan.length > 1e-6 else Vector((0, 0, 1))
            if prev_u is None:
                u_v, v_v = core.ortho_frame(tan, Vector((0, 0, 1)))
            else:
                u_v = prev_u - tan * prev_u.dot(tan)
                if u_v.length < 1e-4:
                    u_v, v_v = core.ortho_frame(tan, Vector((0, 0, 1)))
                else:
                    u_v.normalize()
                    v_v = tan.cross(u_v).normalized()
            prev_u = u_v
            rad = r_base * (1.26 if idx % 2 == 1 else 0.82)
            rings.append(core.axis_ring(p, u_v, v_v, rad, rad, segs))
        body.loft(rings, lambda k, _i: "hi" if (k % 2 == 0) else "main", cap_start="main", cap_end="main")

    # Crisp athletic guard arms with tightly coiled alternating cream/tan accordion rings + shoulder sockets
    body.tag = "body"
    body.sphere((0.165, 0.0, 0.70), 0.056, 0.056, 0.056, "main", segs=8, rings=4)
    body.sphere((-0.165, 0.0, 0.70), 0.056, 0.056, 0.056, "main", segs=8, rings=4)
    body.tag = "arm_l"
    _spring_limb([(0.165, 0.0, 0.70), (0.31, -0.09, 0.62), (0.25, -0.26, 0.78)], 0.044, 14)
    body.sculpted_claw_hand(Vector((0.25, -0.26, 0.78)), Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((1, 0, 0)), 0.048, "main", "main", fingers=3)

    body.tag = "arm_r"
    _spring_limb([(-0.165, 0.0, 0.70), (-0.31, 0.03, 0.62), (-0.28, -0.19, 0.56)], 0.044, 14)
    body.sculpted_claw_hand(Vector((-0.28, -0.19, 0.56)), Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((-1, 0, 0)), 0.048, "main", "main", fingers=3)

    # Planted right spring-coil leg + dynamic forward-kicking left spring-coil leg (zero clipping)
    body.tag = "body"
    rx = -0.135
    body.sphere((-0.118, -0.01, hip_z + 0.02), 0.068, 0.068, 0.068, "main", segs=8, rings=4)
    body.sphere((0.118, -0.01, hip_z + 0.02), 0.068, 0.068, 0.068, "main", segs=8, rings=4)
    body.tag = "leg_r"
    _spring_limb([(-0.118, -0.01, hip_z + 0.02), (rx * 1.05, -0.05, 0.25), (rx, 0.01, 0.06)], 0.056, 16)
    body.sphere((rx, 0.04, 0.042), 0.038, 0.036, 0.032, "hi", segs=7, rings=4)
    arched_paw(body, rx, -0.05, 0.0, 0.135, 0.180, 0.058, "main", pal_claw="horn", claw_count=3)

    body.tag = "leg_l"
    l_hip = (0.118, -0.01, hip_z + 0.02)
    l_knee = (0.29, -0.14, 0.48)
    l_ank = (0.48, -0.25, 0.60)
    _spring_limb([l_hip, l_knee, l_ank], 0.056, 16)
    body.sphere((l_ank[0] - 0.02, l_ank[1] + 0.03, l_ank[2] - 0.01), 0.036, 0.034, 0.030, "hi", segs=7, rings=4)
    arched_paw(body, l_ank[0] + 0.03, l_ank[1] - 0.06, l_ank[2] - 0.04, 0.130, 0.175, 0.056, "main", pal_claw="horn", claw_count=3)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, fc[2] + 0.16)),
        ("Head", "Body", (0.0, -0.02, fc[2]), (0.0, -0.02, fc[2] + fr[2])),
        ("Tail", "Body", (0.0, 0.18, 0.48), (0.0, 0.34, 0.50)),
        ("Arm.L", "Body", (0.18, 0.0, 0.70), (0.26, -0.26, 0.78)),
        ("Arm.R", "Body", (-0.18, 0.0, 0.70), (-0.28, -0.19, 0.56)),
        ("Leg.L", "Root", l_hip, (l_ank[0] + 0.03, l_ank[1] - 0.06, l_ank[2] - 0.02)),
        ("Leg.R", "Root", (rx, 0.0, hip_z), (rx, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=fc)


def build_hitmonchan_late(spec: dict):
    head_c = (0.0, -0.07, 0.85)
    head_r = (0.150, 0.142, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"lav": "#c8c2d8", "tan": "#b9a58f", "belt": "#1e293b", "lace": "#ece8f4"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="tan",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # 5 sculpted 3D faceted crown hair-helmet ridges rooted deep in cranium
    body.tag = "head"
    for ang_deg, h_p in ((-48, 0.165), (-24, 0.205), (0, 0.225), (24, 0.205), (48, 0.165)):
        a = math.radians(ang_deg)
        b = (math.sin(a) * 0.062, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.48)
        m = (math.sin(a) * 0.115, head_c[1] + 0.032, head_c[2] + head_r[2] * 0.68 + h_p * 0.50)
        t = (math.sin(a) * 0.155, head_c[1] + 0.060, head_c[2] + head_r[2] * 0.68 + h_p)
        catmull_tube(
            body,
            [b, m, t],
            [(0.048, 0.042), (0.038, 0.032), (0.024, 0.018)],
            segs=6,
            samples=2,
            pal_fn="tan",
            cap_start="tan",
            cap_end="tan",
        )

    # Broad armored lavender-tan pleated boxing tunic + dark waist belt + tailored pleated skirt-kilt
    body.tag = "body"
    hip_z, top_z = 0.34, 0.70
    tunic = core.Sec(
        [
            (hip_z - 0.12, 0.02, 0.275, 0.245, 0.255),
            (hip_z + 0.04, 0.01, 0.138, 0.128, 0.138),
            (hip_z + 0.16, 0.00, 0.215, 0.185, 0.195),
            (top_z - 0.06, -0.02, 0.220, 0.180, 0.190),
            (top_z, -0.05, 0.108, 0.098, 0.108),
        ],
        pf=0.90,
        pb=1.0,
    )
    t_rings = [tunic.ring(z, 24) for z in tunic.z]
    for i, v in enumerate(t_rings[0]):
        fl = 1.14 if i % 2 == 0 else 0.88
        v.x *= fl
        v.y *= fl
    with mat_slot(body, "matte"):
        body.loft(t_rings, lambda k, _i: "belt" if k == 1 else "lav", cap_start="lav", cap_end="lav")
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.100, 0.094, head_c, (1, 1, 1), "tan", head_r=head_r)

    # Strictly L/R symmetric boxing guard arms + flared shoulder pauldrons + BIG glossy crimson boxing gloves
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        # Flared, contoured 3D deltoid pauldron curving smoothly over shoulder socket
        p_rings = [
            [
                Vector((0.12 * side, -0.07, 0.69)),
                Vector((0.14 * side, -0.10, 0.64)),
                Vector((0.14 * side, 0.08, 0.64)),
                Vector((0.12 * side, 0.05, 0.69)),
            ],
            [
                Vector((0.23 * side, -0.10, 0.71)),
                Vector((0.24 * side, -0.13, 0.63)),
                Vector((0.24 * side, 0.11, 0.63)),
                Vector((0.23 * side, 0.08, 0.71)),
            ],
            [
                Vector((0.34 * side, -0.08, 0.63)),
                Vector((0.35 * side, -0.11, 0.54)),
                Vector((0.35 * side, 0.09, 0.54)),
                Vector((0.34 * side, 0.06, 0.63)),
            ],
        ]
        body.loft(p_rings, "tan", cap_start="tan", cap_end="tan")
        body.tag = tag
        sh = Vector((0.19 * side, -0.01, 0.63))
        el = Vector((0.31 * side, -0.14, 0.50))
        wr = Vector((0.25 * side, -0.35, 0.60))
        catmull_tube(body, [sh, el, wr], [(0.054, 0.054), (0.048, 0.048), (0.046, 0.046)], segs=8, samples=2, pal_fn="tan", cap_start="tan", cap_end="dark")
        with mat_slot(body, "gloss"):
            gc = wr + Vector((0.0, -0.065, 0.015))
            body.sphere(wr + Vector((0.0, -0.01, 0.0)), 0.058, 0.056, 0.056, "dark", segs=10, rings=5)
            body.sphere(gc, 0.118, 0.136, 0.110, "dark", segs=12, rings=7)
            body.sphere(gc + Vector((-0.082 * side, 0.01, 0.036)), 0.054, 0.066, 0.050, "dark", segs=8, rings=5)

    # Tan legs + laced lavender-gray boxing boots (clear of kilt interior!)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.135, hip_z - 0.02, 0.052, 0.040, "tan", "lav", claw_count=0, foot_size=(0.115, 0.170, 0.058))
        body.tag = tag
        body.sphere((0.135 * side, -0.02, 0.085), 0.054, 0.056, 0.042, "lav", segs=8, rings=4)
        body.sphere((0.135 * side, -0.065, 0.075), 0.022, 0.016, 0.032, "lace", segs=6, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.36), (0.0, 0.30, 0.36)),
        ("Arm.L", "Body", (0.19, -0.01, 0.63), (0.25, -0.35, 0.60)),
        ("Arm.R", "Body", (-0.19, -0.01, 0.63), (-0.25, -0.35, 0.60)),
        ("Leg.L", "Root", (0.135, 0.0, hip_z - 0.02), (0.135, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.135, 0.0, hip_z - 0.02), (-0.135, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_lickitung_late(spec: dict):
    head_c = (0.0, -0.08, 0.67)
    head_r = (0.168, 0.158, 0.136)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tongue": "#eb5e88"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Plump round pink dino body with seamlessly INTEGRATED cream belly chevrons (no protruding stickers!)
    body.tag = "body"
    hip_z, top_z = 0.20, 0.56
    segs = 16
    lk_sec = core.Sec(
        [
            (hip_z - 0.04, 0.03, 0.25, 0.23, 0.25),
            (hip_z + 0.04, 0.015, 0.295, 0.275, 0.285),
            (hip_z + 0.11, 0.005, 0.315, 0.295, 0.300),
            (hip_z + 0.18, 0.000, 0.310, 0.290, 0.295),
            (hip_z + 0.25, -0.005, 0.285, 0.265, 0.275),
            (hip_z + 0.31, -0.018, 0.235, 0.220, 0.230),
            (top_z, -0.06, 0.145, 0.135, 0.145),
        ],
        pf=0.92,
        pb=1.0,
    )
    lk_rings = [lk_sec.ring(z, segs) for z in lk_sec.z]
    front_wide = {0, 1, 2, 14, 15}
    front_wide_q = {0, 1, 2, 13, 14, 15}
    front_mid_q = {0, 1, 14, 15}
    # Slight U-chevron dip at center front (-Y) so the integrated cream bands arc upward like Lickitung's chevrons
    for k_r in (1, 2, 3, 4, 5):
        for i, v in enumerate(lk_rings[k_r]):
            if i in front_wide:
                v.z -= 0.022 if i == 0 else (0.012 if i in (1, 15) else 0.0)
    body.loft(
        lk_rings,
        lambda k, i: "hi" if ((k in (1, 3, 5) and i in front_wide_q) or (k == 0 and i in front_mid_q)) else "main",
        cap_start="main",
        cap_end="main",
    )
    neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.13, 0.12, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Thick sculpted 3D rolling pink tongue rooted right under Joe's lower lip/chin, curving out & forward clear of chest/belly
    with mat_slot(body, "gloss"):
        body.tag = "head"
        t_pal = "tongue" if "tongue" in pal else "dark"
        catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.80, head_c[2] - head_r[2] * 0.72),
                (0.0, head_c[1] - 0.30, head_c[2] - 0.15),
                (0.0, head_c[1] - 0.43, 0.38),
                (0.0, head_c[1] - 0.52, 0.22),
                (0.0, head_c[1] - 0.66, 0.16),
            ],
            [(0.072, 0.036), (0.118, 0.046), (0.142, 0.048), (0.132, 0.044), (0.084, 0.032)],
            segs=12,
            samples=3,
            pal_fn=t_pal,
            cap_start=t_pal,
            cap_end=t_pal,
        )
        body.sphere((0.0, head_c[1] - 0.68, 0.175), 0.084, 0.052, 0.036, t_pal, segs=10, rings=5)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.26 * side, -0.02, 0.44))
        el = Vector((0.36 * side, -0.10, 0.38))
        wr = Vector((0.32 * side, -0.19, 0.33))
        body.sphere(sh, 0.064, 0.064, 0.060, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.054, 0.052), (0.048, 0.046), (0.044, 0.042)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.040, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.175, hip_z, 0.072, 0.054, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.125, 0.165, 0.056))

    # Heavy lizard tail
    body.tag = "tail"
    catmull_tube(body, [(0.0, 0.22, 0.22), (0.0, 0.50, 0.26), (0.0, 0.78, 0.40)], [(0.160, 0.145), (0.115, 0.105), (0.042, 0.040)], segs=10, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.22), (0.0, 0.72, 0.36)),
        ("Arm.L", "Body", (0.26, -0.02, 0.44), (0.32, -0.19, 0.33)),
        ("Arm.R", "Body", (-0.26, -0.02, 0.44), (-0.32, -0.19, 0.33)),
        ("Leg.L", "Root", (0.175, 0.0, hip_z), (0.175, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.175, 0.0, hip_z), (-0.175, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.18, 0.60))


def build_cubone_family_late(spec: dict):
    is_marowak = spec["id"] == "marowakjoe"
    head_c = (0.0, -0.08, 0.82 if is_marowak else 0.70)
    head_r = (0.162, 0.154, 0.138) if is_marowak else (0.168, 0.160, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"skull": "#f5efe4"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="skull",
        sculpt_rim="horn",
        sculpt_scale=(0.74, 0.70),
        sculpt_mat="gloss",
    )
    # Cubone: iconic oversized bone-white skull helmet with prominent brow ridges, cheek flanges & tiny back spikes
    # Marowak: sleeker, fiercer fused bone-skull warrior head with swept pointed skull-horns rooted cleanly in skull
    body.tag = "head"
    hc_v = Vector(head_c)
    rx, ry, rz = head_r
    with mat_slot(body, "gloss"):
        # Sculpted overhanging dinosaur skull brow visor + central brow ridge
        brow_fwd = 1.04 if is_marowak else 0.98
        brow_top = 1.24 if is_marowak else 1.18
        body.bevel_plate(
            [
                (hc_v.x - rx * (1.00 if is_marowak else 1.08), hc_v.y - ry * 0.42, hc_v.z + rz * 0.50),
                (hc_v.x, hc_v.y - ry * brow_fwd, hc_v.z + rz * 0.46),
                (hc_v.x + rx * (1.00 if is_marowak else 1.08), hc_v.y - ry * 0.42, hc_v.z + rz * 0.50),
                (hc_v.x + rx * 0.88, hc_v.y + ry * 0.54, hc_v.z + rz * 1.08),
                (hc_v.x, hc_v.y - ry * 0.30, hc_v.z + rz * brow_top),
                (hc_v.x - rx * 0.88, hc_v.y + ry * 0.54, hc_v.z + rz * 1.08),
            ],
            (0.0, 0.018, 0.040 if not is_marowak else 0.036),
            "skull",
            "horn",
            "skull",
            bevel=0.18,
        )
        # Flared cheekbone skull flanges + horns (Marowak) or tiny back spikes (Cubone) framing Joe's face
        cheek_flare = 1.22 if is_marowak else 1.32
        for side in (1, -1):
            body.bevel_plate(
                [
                    (hc_v.x + rx * 0.84 * side, hc_v.y - ry * 0.45, hc_v.z + rz * 0.46),
                    (hc_v.x + rx * cheek_flare * side, hc_v.y - ry * 0.14, hc_v.z - rz * 0.48),
                    (hc_v.x + rx * 0.88 * side, hc_v.y + ry * 0.70, hc_v.z - rz * 0.42),
                    (hc_v.x + rx * 0.96 * side, hc_v.y + ry * 0.62, hc_v.z + rz * 0.64),
                ],
                (0.034 * side, 0.0, 0.0),
                "skull",
                "horn",
                "skull",
                bevel=0.16,
            )
            if is_marowak:
                # Swept pointed warrior skull-horns rooted cleanly in skull
                catmull_tube(
                    body,
                    [
                        (hc_v.x + rx * 0.58 * side, hc_v.y + ry * 0.18, hc_v.z + rz * 0.76),
                        (hc_v.x + rx * 0.96 * side, hc_v.y + ry * 0.78, hc_v.z + rz * 1.48),
                        (hc_v.x + rx * 1.24 * side, hc_v.y + ry * 1.34, hc_v.z + rz * 2.15),
                    ],
                    [(0.052, 0.048), (0.034, 0.032), (0.008, 0.008)],
                    segs=7,
                    samples=2,
                    pal_fn="horn",
                    cap_start="skull",
                    cap_end="horn",
                )
            else:
                # Tiny back spikes on Cubone's skull helmet
                body.cone(
                    (hc_v.x + rx * 0.54 * side, hc_v.y + ry * 0.48, hc_v.z + rz * 0.74),
                    (hc_v.x + rx * 0.78 * side, hc_v.y + ry * 0.92, hc_v.z + rz * 1.12),
                    0.036,
                    "skull",
                    segs=6,
                )
                body.cone(
                    (hc_v.x + rx * 0.46 * side, hc_v.y + ry * 0.72, hc_v.z + rz * 0.22),
                    (hc_v.x + rx * 0.66 * side, hc_v.y + ry * 1.10, hc_v.z + rz * 0.36),
                    0.028,
                    "skull",
                    segs=6,
                )
            # Small skull fang tooth at lower cheek rim (clear of face!)
            body.cone((hc_v.x + 0.090 * side, hc_v.y - ry * 0.68, hc_v.z - rz * 0.52), (hc_v.x + 0.090 * side, hc_v.y - ry * 0.74, hc_v.z - rz * 0.92), 0.024, "horn", segs=5)
        if not is_marowak:
            # Central tiny back crest spike on Cubone's skull
            body.cone(
                (hc_v.x, hc_v.y + ry * 0.58, hc_v.z + rz * 0.78),
                (hc_v.x, hc_v.y + ry * 1.04, hc_v.z + rz * 1.16),
                0.036,
                "skull",
                segs=6,
            )
        # Sculpted bone nasal snout strictly below Joe's chin
        sn_len = 0.145 if is_marowak else 0.105
        curved_blade(
            body,
            (hc_v.x, hc_v.y - ry * 0.62, hc_v.z - rz * 0.72),
            (hc_v.x, hc_v.y - ry * 0.85 - sn_len * 0.5, hc_v.z - rz * 0.86),
            (hc_v.x, hc_v.y - ry * 0.95 - sn_len, hc_v.z - rz * 0.96),
            0.088 if is_marowak else 0.102,
            0.068 if is_marowak else 0.084,
            0.044,
            "skull",
            "horn",
            up_hint=Vector((0, 0, 1)),
        )

    # Strictly symmetric cream belly/chest on plump cinnamon Cubone or athletic warm-brown Marowak
    body.tag = "body"
    hip_z = 0.24 if is_marowak else 0.20
    top_z = 0.68 if is_marowak else 0.54
    r_b = 0.255 if is_marowak else 0.245
    segs = 16
    if is_marowak:
        dino = core.Sec(
            [
                (hip_z - 0.03, 0.03, r_b * 0.86, r_b * 0.80, r_b * 0.84),
                (hip_z + 0.10, 0.01, r_b * 1.02, r_b * 0.92, r_b * 0.96),
                (hip_z + 0.23, -0.01, r_b * 0.98, r_b * 0.88, r_b * 0.92),
                (top_z - 0.10, -0.02, r_b * 0.92, r_b * 0.80, r_b * 0.84),
                (top_z, -0.05, 0.115, 0.105, 0.115),
            ],
            pf=0.92,
            pb=1.0,
        )
    else:
        dino = core.Sec(
            [
                (hip_z - 0.03, 0.03, r_b * 0.92, r_b * 0.86, r_b * 0.90),
                (hip_z + 0.09, 0.01, r_b * 1.12, r_b * 1.02, r_b * 1.04),
                (hip_z + 0.19, 0.00, r_b * 1.06, r_b * 0.96, r_b * 0.98),
                (top_z - 0.09, -0.02, r_b * 0.88, r_b * 0.78, r_b * 0.82),
                (top_z, -0.05, 0.115, 0.105, 0.115),
            ],
            pf=0.92,
            pb=1.0,
        )
    wide_i = {0, 1, 14, 15}
    narrow_i = {0, 15}

    def cub_pal(k: int, i: int) -> str:
        if is_marowak:
            if k in (1, 2) and i in wide_i:
                return "hi"
            if k in (0, 3) and i in narrow_i:
                return "hi"
            return "main"
        if k in (1, 2) and i in wide_i:
            return "hi"
        if k == 0 and i in narrow_i:
            return "hi"
        return "main"

    body.loft([dino.ring(z, segs) for z in dino.z], cub_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", pal_front=None, head_r=head_r)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((r_b * 0.84 * side, -0.01, top_z - 0.085), 0.072, 0.068, 0.068, "main", segs=8, rings=5)
        body.tag = tag
        sh = Vector((r_b * 0.80 * side, -0.01, top_z - 0.085))
        el = Vector(((r_b + 0.09) * side, -0.09, top_z - 0.18))
        wr = Vector(((r_b + 0.07) * side, -0.20, top_z - 0.14 if side == 1 else top_z - 0.24))
        body.sphere(sh, 0.052, 0.050, 0.048, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.044, 0.042), (0.038, 0.036), (0.034, 0.032)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.032, "main", "horn", fingers=3)

    # Chunky double-knuckle bone club (larger dramatic twin-knuckle warrior club on Marowak) gripped cleanly in left hand
    body.tag = "arm_l"
    with mat_slot(body, "gloss"):
        wr_l = Vector((r_b + 0.07, -0.20, top_z - 0.14))
        c_end = wr_l + (Vector((0.07, -0.28, 0.34)) if is_marowak else Vector((0.06, -0.23, 0.26)))
        c_bot = wr_l + (Vector((-0.04, 0.10, -0.11)) if is_marowak else Vector((-0.03, 0.08, -0.09)))
        c_mid = (c_end + c_bot) * 0.5
        r_shaft = 0.034 if is_marowak else 0.032
        catmull_tube(
            body,
            [c_bot, c_mid, c_end],
            [(r_shaft * 1.15, r_shaft * 1.15), (r_shaft * 0.88, r_shaft * 0.88), (r_shaft * 1.25, r_shaft * 1.25)],
            segs=8,
            samples=2,
            pal_fn="horn",
            cap_start="horn",
            cap_end="horn",
        )
        r_kn_top = 0.056 if is_marowak else 0.048
        r_kn_bot = 0.044 if is_marowak else 0.038
        for pt_kn, r_kn in ((c_end, r_kn_top), (c_bot, r_kn_bot)):
            for kn_dx, kn_dz in ((0.034, 0.028), (-0.034, -0.018)):
                body.sphere(pt_kn + Vector((kn_dx, 0.0, kn_dz)), r_kn, r_kn, r_kn, "horn", segs=8, rings=5)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.155, hip_z, 0.072, 0.054, "main", "main", pal_claw="horn", claw_count=2, foot_size=(0.125, 0.165, 0.056))

    body.tag = "tail"
    tail_pts = (
        [(0.0, 0.20, hip_z + 0.02), (0.0, 0.46, hip_z - 0.01), (0.0, 0.70, hip_z + 0.16)]
        if is_marowak
        else [(0.0, 0.20, hip_z + 0.02), (0.0, 0.42, hip_z), (0.0, 0.60, hip_z + 0.13)]
    )
    catmull_tube(body, tail_pts, [(0.090, 0.086), (0.058, 0.054), (0.016, 0.016)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
    # Dorsal tail spikes (bolder warrior ridge on Marowak)
    for sp_y, sp_z, sp_h in ((0.36, hip_z + 0.05, 0.085), (0.50, hip_z + 0.09, 0.075)):
        body.cone((0.0, sp_y, sp_z), (0.0, sp_y + 0.04, sp_z + sp_h * (1.30 if is_marowak else 0.85)), 0.030, "horn", segs=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.02), (0.0, 0.56, hip_z + 0.12)),
        ("Arm.L", "Body", (r_b * 0.84, -0.01, top_z - 0.085), (r_b + 0.07, -0.20, top_z - 0.14)),
        ("Arm.R", "Body", (-r_b * 0.84, -0.01, top_z - 0.085), (-r_b - 0.07, -0.20, top_z - 0.24)),
        ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.14, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.14, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_drowzee_family_late(spec: dict):
    is_hypno = spec["id"] == "hypnojoe"
    head_c = (0.0, -0.09, 0.95 if is_hypno else 0.74)
    head_r = (0.158, 0.148, 0.136) if is_hypno else (0.168, 0.158, 0.138)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"silver": "#e2e8f0", "fur_ruff": "#f8fafc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    hip_z = 0.34 if is_hypno else 0.22
    top_z = 0.78 if is_hypno else 0.61
    r_b = 0.215 if is_hypno else 0.305
    pend_top_tup = (r_b + 0.16, -0.34, top_z + 0.01)
    if is_hypno:
        _register_fx("orb", "Arm.L", pend_top_tup, (pend_top_tup[0], pend_top_tup[1], pend_top_tup[2] - 0.35))

    body.tag = "head"
    if is_hypno:
        # Larger pointed triangular ears (proper wide ear cones, not thin spikes)
        for side in (1, -1):
            body.cone(
                (0.110 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.62),
                (0.240 * side, head_c[1] + 0.08, head_c[2] + head_r[2] * 0.62 + 0.25),
                (0.068, 0.044),
                "main",
                segs=6,
            )
        # Curved yellow tapir nose lifted & angled forward cleanly ABOVE the white fur collar (zero clipping!)
        catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.68, head_c[2] - head_r[2] * 0.68),
                (0.0, head_c[1] - head_r[1] * 1.45, head_c[2] - head_r[2] * 0.72),
                (0.0, head_c[1] - head_r[1] * 1.90, head_c[2] - head_r[2] * 0.94),
            ],
            [(0.044, 0.038), (0.034, 0.030), (0.018, 0.016)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
    else:
        # Short rounded-triangular tapir ears
        for side in (1, -1):
            body.cone(
                (0.118 * side, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.62),
                (0.192 * side, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.62 + 0.078),
                (0.062, 0.042),
                "main",
                segs=6,
            )
        # Curved yellow tapir trunk right below Joe's chin curving forward cleanly clear of the chest
        t_pts = [
            (0.0, head_c[1] - head_r[1] * 0.72, head_c[2] - head_r[2] * 0.80),
            (0.0, head_c[1] - head_r[1] * 1.58, head_c[2] - head_r[2] * 0.82),
            (0.0, head_c[1] - head_r[1] * 2.14, head_c[2] - head_r[2] * 1.04),
            (0.0, head_c[1] - head_r[1] * 2.04, head_c[2] - head_r[2] * 1.46),
        ]
        catmull_tube(
            body,
            t_pts,
            [(0.072, 0.060), (0.068, 0.058), (0.056, 0.050), (0.044, 0.040)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    # Hunched two-tone pear-shaped tapir Drowzee OR leaner lanky yellow Hypno + fuller white furry ruff
    body.tag = "body"
    segs = 20
    if is_hypno:
        t_sec = core.Sec(
            [
                (hip_z - 0.03, 0.02, r_b * 0.76, r_b * 0.72, r_b * 0.76),
                (hip_z + 0.12, 0.01, r_b * 0.88, r_b * 0.84, r_b * 0.86),
                (hip_z + 0.25, 0.00, r_b * 1.02, r_b * 0.88, r_b * 0.90),
                (hip_z + 0.35, -0.02, r_b * 0.96, r_b * 0.82, r_b * 0.84),
                (top_z, -0.06, 0.125, 0.110, 0.118),
            ],
            pf=0.92,
            pb=1.0,
        )
    else:
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.04, r_b * 0.72, r_b * 0.70, r_b * 0.74),
                (hip_z + 0.03, 0.03, r_b * 1.02, r_b * 0.98, r_b * 1.02),
                (hip_z + 0.13, 0.01, r_b * 1.12, r_b * 1.06, r_b * 1.10),
                (hip_z + 0.23, -0.01, r_b * 1.00, r_b * 0.94, r_b * 0.98),
                (hip_z + 0.32, -0.03, r_b * 0.78, r_b * 0.74, r_b * 0.78),
                (top_z, -0.07, 0.130, 0.118, 0.126),
            ],
            pf=0.92,
            pb=1.0,
        )
    rings = [t_sec.ring(z, segs) for z in t_sec.z]
    if not is_hypno:
        for i, v in enumerate(rings[2]):
            v.z += 0.038 * math.sin(5.0 * 2.0 * math.pi * i / segs)
        for i, v in enumerate(rings[3]):
            v.z += 0.024 * math.sin(5.0 * 2.0 * math.pi * i / segs)
    body.loft(rings, lambda k, _i: ("dark" if (not is_hypno and k <= 2) else "main"), cap_start="dark" if not is_hypno else "main", cap_end="main")
    neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.110, 0.095, head_c, (1, 1, 1), "main", head_r=head_r)

    if is_hypno:
        # Fuller two-tier white furry neck ruff that frames shoulders cleanly well below the lifted nose
        fluffy_collar(body, (0.0, -0.05, top_z - 0.015), 0.160, 0.150, "hi", "hi", plumes=22, plume_len=0.160, flare=1.18, droop=-0.060)
        fluffy_collar(body, (0.0, -0.05, top_z - 0.065), 0.175, 0.162, "hi", "hi", plumes=18, plume_len=0.130, flare=1.08, droop=-0.095)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((r_b * 0.78 * side, -0.02, top_z - 0.085), 0.082, 0.078, 0.078, "main", segs=8, rings=5)
        body.tag = tag
        sh = Vector((r_b * 0.74 * side, -0.02, top_z - 0.085))
        if is_hypno:
            el = Vector(((r_b + 0.15) * side, -0.10, top_z - 0.10))
            wr = Vector(((r_b + 0.16 if side == 1 else r_b + 0.13) * side, -0.34 if side == 1 else -0.24, top_z + 0.01 if side == 1 else top_z + 0.08))
        else:
            el = Vector(((r_b + 0.08) * side, -0.14, top_z - 0.06 if side == 1 else top_z + 0.02))
            wr = Vector(((r_b + 0.12) * side, -0.31 if side == 1 else -0.24, top_z + 0.04 if side == 1 else top_z + 0.18))
        body.sphere(sh, 0.064 if is_hypno else 0.072, 0.060 if is_hypno else 0.068, 0.060 if is_hypno else 0.068, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.054, 0.052) if is_hypno else (0.068, 0.062), (0.048, 0.046) if is_hypno else (0.058, 0.054), (0.040, 0.038) if is_hypno else (0.046, 0.044)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.046, "main", "main", fingers=3)

    if is_hypno:
        # Clear held silver ring pendulum (taut cord + beveled silver ring with open center)
        body.tag = "fx_a"
        with mat_slot(body, "metal"):
            pend_top = Vector(pend_top_tup)
            pend_ring = pend_top + Vector((0.025, -0.02, -0.31))
            body.limb([(pend_top, 0.010, 0.010), (pend_ring + Vector((0, 0, 0.100)), 0.010, 0.010)], "silver", segs=6)
            r_out = 0.100
            r_in = 0.058
            fwd_n = Vector((0.36, -0.93, 0.0)).normalized()
            side_n = Vector((0.93, 0.36, 0.0)).normalized()
            up_n = Vector((0.0, 0.0, 1.0))
            t_ring = []
            for th_i in range(4):
                a_t = 2.0 * math.pi * th_i / 4.0
                r_mid = 0.5 * (r_out + r_in)
                dr = 0.5 * (r_out - r_in)
                dz = 0.018
                off_r = dr * math.cos(a_t)
                off_y = dz * math.sin(a_t)
                t_ring.append((r_mid + off_r, off_y))
            ring_verts = []
            for seg_i in range(16):
                phi = 2.0 * math.pi * seg_i / 16.0
                rad_dir = side_n * math.cos(phi) + up_n * math.sin(phi)
                ring_verts.append([pend_ring + rad_dir * rr + fwd_n * yy for rr, yy in t_ring])
            vr_p = [[body.vert(p) for p in r] for r in ring_verts]
            for seg_i in range(16):
                seg_j = (seg_i + 1) % 16
                for k_i in range(4):
                    k_j = (k_i + 1) % 4
                    body.face((vr_p[seg_i][k_i], vr_p[seg_j][k_i], vr_p[seg_j][k_j], vr_p[seg_i][k_j]), "silver")

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        leg_col = "main" if is_hypno else "dark"
        biped_leg(
            body,
            side,
            tag,
            0.175 if is_hypno else 0.165,
            hip_z,
            0.078 if is_hypno else 0.072,
            0.056 if is_hypno else 0.054,
            leg_col,
            leg_col,
            claw_count=3 if is_hypno else 2,
            pal_claw="main" if not is_hypno else "hi",
            foot_size=(0.130, 0.175, 0.056),
        )

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.04), (0.0, 0.34, hip_z + 0.08)),
        ("Arm.L", "Body", (r_b * 0.78, -0.02, top_z - 0.085), (r_b + 0.15, -0.32, top_z - 0.01)),
        ("Arm.R", "Body", (-r_b * 0.78, -0.02, top_z - 0.085), (-r_b - 0.12, -0.22, top_z + 0.05)),
        ("Leg.L", "Root", (0.175 if is_hypno else 0.165, 0.0, hip_z), (0.175 if is_hypno else 0.165, -0.04, 0.02)),
        ("Leg.R", "Root", (-(0.175 if is_hypno else 0.165), 0.0, hip_z), (-(0.175 if is_hypno else 0.165), -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_mew_late(spec: dict):
    head_c = (0.0, -0.13, 0.68)
    head_r = (0.152, 0.142, 0.122)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    # Sleek triangular cat ears (deeply rooted inside cranium)
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.070 * side, head_c[1] + 0.012, head_c[2] + head_r[2] * 0.38), (0.172 * side, head_c[1] + 0.040, head_c[2] + head_r[2] * 0.74 + 0.155), 0.052, "main", segs=6)

    # Sleek arched feline S-curve pink torso
    body.tag = "body"
    hip_z, top_z = 0.35, 0.59
    mew_sec = core.Sec(
        [
            (hip_z - 0.04, 0.05, 0.125, 0.12, 0.125),
            (hip_z + 0.07, 0.01, 0.155, 0.145, 0.155),
            (top_z - 0.06, -0.05, 0.118, 0.112, 0.118),
            (top_z, -0.09, 0.084, 0.08, 0.084),
        ],
        pf=0.94,
        pb=1.0,
    )
    body.loft([mew_sec.ring(z, 12) for z in mew_sec.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.080, 0.075, head_c, (1, 1, 1), "main", head_r=head_r)

    # Cute small forepaws tucked at chest
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        catmull_tube(body, [(0.10 * side, -0.06, 0.52), (0.14 * side, -0.15, 0.46), (0.09 * side, -0.21, 0.44)], [(0.028, 0.028), (0.023, 0.023), (0.020, 0.020)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    # Plump thighs + BIG elongated oval Mew hind paws angled gracefully down-forward
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.125 * side, 0.03, 0.35), 0.092, 0.092, 0.098, "main", segs=9, rings=6)
        catmull_tube(body, [(0.125 * side, 0.03, 0.33), (0.16 * side, -0.02, 0.20), (0.145 * side, -0.09, 0.12)], [(0.064, 0.062), (0.042, 0.040), (0.050, 0.046)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        catmull_tube(
            body,
            [(0.145 * side, -0.05, 0.15), (0.15 * side, -0.14, 0.095), (0.15 * side, -0.25, 0.045)],
            [(0.066, 0.048), (0.084, 0.056), (0.060, 0.038)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        for tx_o in (-0.028, 0.0, 0.028):
            body.sphere((0.15 * side + tx_o, -0.28, 0.042), 0.019, 0.028, 0.017, "main", segs=6, rings=4)

    # Long S-curving slender pink tail looping wide and ending in an elongated oval paddle tip
    body.tag = "tail"
    t_ctrl = [(0.0, 0.15, 0.34), (0.12, 0.42, 0.30), (0.24, 0.62, 0.56), (0.10, 0.54, 0.90), (-0.12, 0.32, 1.12), (-0.28, 0.08, 1.14)]
    catmull_tube(body, t_ctrl, [(0.030, 0.030), (0.022, 0.022), (0.018, 0.018), (0.020, 0.020), (0.026, 0.024), (0.044, 0.034)], segs=8, samples=3, pal_fn="main", cap_start="main", cap_end="main")
    curved_blade(body, t_ctrl[-2], t_ctrl[-1], (-0.36, -0.06, 1.10), 0.062, 0.115, 0.034, "main", "main", up_hint=Vector((0, 0, 1)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.15, 0.34), (0.12, 0.48, 0.82)),
        ("Arm.L", "Body", (0.10, -0.06, 0.52), (0.09, -0.21, 0.44)),
        ("Arm.R", "Body", (-0.10, -0.06, 0.52), (-0.09, -0.21, 0.44)),
        ("Leg.L", "Root", (0.12, 0.03, 0.35), (0.14, -0.18, 0.06)),
        ("Leg.R", "Root", (-0.12, 0.03, 0.35), (-0.14, -0.18, 0.06)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="hover", face_target=head_c)


def build_haunter_late(spec: dict):
    # v7: swept-back sharp ghostly purple twin head horns/fins (no radial starburst),
    # jagged menacing lower jaw rim below chin, and 2 wider floating 3-fingered clawed hands.
    hc = (0.0, -0.02, 0.56)
    hr = (0.23, 0.21, 0.21)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=hc,
        flush_r=hr,
        flush_scale=(0.82, 0.80),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.014,
    )
    body.tag = "head"
    body.sphere(hc, hr[0], hr[1], hr[2], "main", segs=18, rings=12)
    for side in (1, -1):
        # 3 pairs of bold sweeping swept-back jagged ghost spikes rooted deeply in skull
        for dz_s, dx_b, dx_t, dy_t, dz_t, w_b in (
            (0.11, 0.08, 0.26, 0.38, 0.40, 0.082),
            (0.02, 0.10, 0.31, 0.42, 0.18, 0.074),
            (-0.08, 0.09, 0.25, 0.37, -0.05, 0.064),
        ):
            curved_blade(
                body,
                (dx_b * side, hc[1] + 0.02, hc[2] + dz_s),
                ((dx_b + dx_t) * 0.52 * side, hc[1] + dy_t * 0.52, hc[2] + (dz_s + dz_t) * 0.54),
                (dx_t * side, hc[1] + dy_t, hc[2] + dz_t),
                w_b,
                w_b * 1.30,
                0.046,
                "main" if dz_s >= 0 else "dark",
                "dark",
                up_hint=Vector((0, 0, 1)),
            )

    # Fierce jagged shadowy grin cleanly below Joe's face (zero face clip)
    jm_y = hc[1] - hr[1] * 0.76
    jm_z = hc[2] - hr[2] * 0.74
    body.sphere((0.0, jm_y + 0.015, jm_z - 0.005), 0.115, 0.040, 0.028, "dark", segs=10, rings=5)
    for dx_j, dz_j, h_t in ((0.0, -0.022, 0.044), (0.042, -0.014, 0.048), (-0.042, -0.014, 0.048), (0.082, 0.002, 0.042), (-0.082, 0.002, 0.042), (0.112, 0.018, 0.036), (-0.112, 0.018, 0.036)):
        body.cone(
            (dx_j, jm_y + 0.01, jm_z + dz_j - 0.022),
            (dx_j * 1.04, jm_y - 0.022, jm_z + dz_j + h_t),
            0.022,
            "dark",
            segs=4,
        )

    # Sweeping tapered ghostly wisp-tail rooted deeply inside lower head
    body.tag = "tail"
    catmull_tube(
        body,
        [(0.0, 0.02, 0.48), (0.0, 0.14, 0.31), (0.0, 0.28, 0.15), (0.0, 0.40, 0.06)],
        [(0.170, 0.150), (0.125, 0.110), (0.068, 0.058), (0.014, 0.014)],
        segs=10,
        samples=3,
        pal_fn="main",
        cap_start="main",
        cap_end="dark",
    )
    for dx_w, dy_w, dz_w, rw in (
        (0.0, 0.38, 0.04, 0.072),
        (0.11, 0.31, 0.08, 0.068),
        (-0.11, 0.31, 0.08, 0.068),
        (0.18, 0.24, 0.14, 0.054),
        (-0.18, 0.24, 0.14, 0.054),
    ):
        body.cone((dx_w * 0.35, 0.10, 0.35), (dx_w, dy_w, dz_w), (rw, rw * 1.25), "dark" if dx_w != 0 else "main", segs=6)

    # Two larger expressive floating 3-fingered clawed purple hands (keep floating cluster count == 2!)
    for side, tag, dz_h, dy_h in ((1, "arm_l", 0.02, -0.34), (-1, "arm_r", -0.04, -0.32)):
        body.tag = tag
        wr = Vector((0.44 * side, dy_h, 0.46 + dz_h))
        body.sculpted_claw_hand(wr, Vector((-0.18 * side, -1.0, 0.10 * side)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.155, "main", "hi", fingers=3)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.0, 0.30), (0.0, -0.02, 0.46)),
        ("Head", "Body", (0.0, -0.02, 0.46), (0.0, -0.02, hc[2] + hr[2])),
        ("Tail", "Head", (0.0, 0.12, 0.34), (0.0, 0.28, 0.10)),
        ("Arm.L", "Body", (0.32, -0.22, 0.44), (0.48, -0.34, 0.44)),
        ("Arm.R", "Body", (-0.32, -0.22, 0.44), (-0.48, -0.34, 0.44)),
        ("Leg.L", "Root", (0.14, 0.06, 0.22), (0.14, 0.08, 0.08)),
        ("Leg.R", "Root", (-0.14, 0.06, 0.22), (-0.14, 0.08, 0.08)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=hc)


def build_voltorb_family_late(spec: dict):
    is_elec = spec["id"] == "electrodejoe"
    r = 0.34 if is_elec else 0.30
    c = (0.0, 0.0, 0.48)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=(0.82, 0.82),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.014,
    )
    body.tag = "body"
    segs = 22
    top_p, bot_p = ("hi", "main") if is_elec else ("main", "hi")

    def _lat_rings(lats):
        out = []
        for phi, rm in lats:
            cp, sp = math.cos(phi), math.sin(phi)
            r_xy = max(0.015, r * cp * rm)
            out.append([Vector((r_xy * math.cos(2 * math.pi * i / segs), r_xy * math.sin(2 * math.pi * i / segs), c[2] + r * sp)) for i in range(segs)])
        return out

    # Lower & upper glossy Pokeball hemispheres
    bot_rings = _lat_rings([
        (-math.pi * 0.45, 1.0),
        (-math.pi * 0.34, 1.0),
        (-math.pi * 0.20, 1.0),
        (-math.pi * 0.07, 1.0),
        (-math.pi * 0.022, 1.0),
    ])
    top_rings = _lat_rings([
        (math.pi * 0.022, 1.0),
        (math.pi * 0.07, 1.0),
        (math.pi * 0.20, 1.0),
        (math.pi * 0.34, 1.0),
        (math.pi * 0.45, 1.0),
    ])
    with mat_slot(body, "gloss"):
        body.loft(bot_rings, bot_p, cap_start=bot_p, cap_end=None)
        body.loft(top_rings, top_p, cap_start=None, cap_end=top_p)

    # Crisp machined metallic Pokeball equatorial seam ring
    seam_rings = _lat_rings([
        (-math.pi * 0.022, 1.0),
        (-math.pi * 0.014, 0.968),
        (math.pi * 0.014, 0.968),
        (math.pi * 0.022, 1.0),
    ])
    with mat_slot(body, "metal"):
        body.loft(seam_rings, "dark", closed=False)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, c[2])),
        ("Body", "Root", (0.0, 0.0, c[2]), (0.0, 0.0, c[2] + 0.22)),
        ("Head", "Body", (0.0, -0.04, c[2] + 0.06), (0.0, -0.04, c[2] + 0.24)),
        ("Tail", "Body", (0.0, r * 0.8, c[2]), (0.0, r + 0.16, c[2])),
        ("Arm.L", "Body", (r, 0.0, c[2]), (r + 0.16, 0.0, c[2])),
        ("Arm.R", "Body", (-r, 0.0, c[2]), (-r - 0.16, 0.0, c[2])),
        ("Leg.L", "Root", (0.12, 0.0, 0.22), (0.12, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.22), (-0.12, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.16, c[2]))


# ======================================================================================
# Dispatch Registry (All 60 Batch 4-6 Copollamons #081-#151)
# ======================================================================================
CUSTOM_LATE_BUILDERS = {
    # Batch 4 (#081-#103)
    "magnemitejoe": build_magnemite_late,
    "magnetonjoe": build_magneton_late,
    "farfetchdjoe": build_farfetchdjoe,
    "doduojoe": build_doduo_family_late,
    "dodriojoe": build_doduo_family_late,
    "seeljoe": build_seal_late,
    "dewgongjoe": build_seal_late,
    "grimerjoe": build_sludge_late,
    "mukjoe": build_sludge_late,
    "shellderjoe": build_bivalve_late,
    "cloysterjoe": build_bivalve_late,
    "haunterjoe": build_haunter_late,
    "drowzeejoe": build_drowzee_family_late,
    "hypnojoe": build_drowzee_family_late,
    "krabbyjoe": build_crab_late,
    "kinglerjoe": build_crab_late,
    "voltorbjoe": build_voltorb_family_late,
    "electrodejoe": build_voltorb_family_late,
    "exeggcutejoe": build_exeggcute_late,
    "exeggutorjoe": build_exeggutor_late,
    # Batch 5 (#104-#125)
    "cubonejoe": build_cubone_family_late,
    "marowakjoe": build_cubone_family_late,
    "hitmonleejoe": build_hitmonlee_late,
    "hitmonchanjoe": build_hitmonchan_late,
    "lickitungjoe": build_lickitung_late,
    "koffingjoe": build_koffing_family_late,
    "weezingjoe": build_koffing_family_late,
    "rhyhornjoe": build_rhyhorn_late,
    "chanseyjoe": build_chansey_late,
    "tangelajoe": build_tangela_late,
    "kangaskhanjoe": build_kangaskhan_late,
    "horseajoe": build_seahorse_late,
    "seadrajoe": build_seahorse_late,
    "goldeenjoe": build_koi_late,
    "seakingjoe": build_koi_late,
    "staryujoe": build_starfish_late,
    "starmiejoe": build_starfish_late,
    "mrmimejoe": build_mrmime_late,
    "jynxjoe": build_jynx_late,
    "electabuzzjoe": build_electabuzz_late,
    # Batch 6 (#127-#151)
    "pinsirjoe": build_pinsir_late,
    "taurosjoe": build_tauros_late,
    "gyaradosjoe": build_gyaradosjoe,
    "eeveejoe": build_eeveelution_late,
    "vaporeonjoe": build_eeveelution_late,
    "jolteonjoe": build_eeveelution_late,
    "flareonjoe": build_eeveelution_late,
    "porygonjoe": build_porygon_late,
    "omanytejoe": build_ammonite_late,
    "omastarjoe": build_ammonite_late,
    "kabutojoe": build_kabuto_late,
    "kabutopsjoe": build_kabutops_late,
    "aerodactyljoe": build_aerodactyljoe,
    "snorlaxjoe": build_snorlax_late,
    "articunojoe": build_articunojoe,
    "zapdosjoe": build_zapdosjoe,
    "moltresjoe": build_moltresjoe,
    "dratinijoe": build_dratinijoe,
    "dragonairjoe": build_dragonairjoe,
    "mewjoe": build_mew_late,
}


def b5b_electa_surf_y(sec, x: float, z: float, front: bool, grow: float = 0.0) -> float:
    """Torso surface Y at (x, z) on the front (-Y) or back (+Y) half of a core.Sec torso."""
    cy, rx, ryf, ryb = sec.at(z, grow)
    p = sec.pf if front else sec.pb
    c = min(1.0, abs(x) / max(1e-6, rx)) ** (1.0 / p)
    s = math.sqrt(max(0.0, 1.0 - c * c)) ** p
    return cy - ryf * s if front else cy + ryb * s


def b5b_electa_bolt(part: core.Part, sec, pts_xz, front: bool, out: float, sink: float = 0.006):
    """Raised black lightning-bolt plate hugging the torso surface (edges subdivided + projected)."""
    path = []
    n = len(pts_xz)
    for i in range(n):
        a, b = Vector(pts_xz[i]), Vector(pts_xz[(i + 1) % n])
        for k in range(3):
            q = a.lerp(b, k / 3.0)
            path.append((q.x, q.y))
    pts3 = []
    for x, z in path:
        y = b5b_electa_surf_y(sec, x, z, front, grow=-sink)
        pts3.append((x, y, z))
    ext = (0.0, -out if front else out, 0.0)
    part.bevel_plate(pts3, ext, "dark", "dark", "dark", bevel=0.0)


def b5b_electa_chevron(segs: int, period: int = 4, phase: int = 0):
    half = segs // 2

    def _pal(k, i):
        j = core.ring_sym_dist(i, segs)
        return "dark" if (k + j + phase) % period == 0 else "main"

    return _pal


def b5b_ribbon_fin(
    part: core.Part,
    root_pts,
    tip_pts,
    wave_hint: Vector,
    thick: float,
    pal_fn,
    pal_rim: str,
    rows: int = 4,
    wave: float = 0.03,
    scallop: float = 0.18,
    rise: float = 0.0,
):
    """Closed, rippled, scalloped ribbon-fin sheet from a root polyline to a tip polyline (flat-shaded facets)."""
    def _resample(pts, sub=2):
        v = [Vector(p) for p in pts]
        out = []
        for a, b in zip(v[:-1], v[1:]):
            for k in range(sub):
                out.append(a.lerp(b, k / sub))
        out.append(v[-1])
        return out

    rp = _resample(root_pts)
    tp = _resample(tip_pts)
    cols = len(rp)
    grid = []
    for r in range(rows + 1):
        s = r / rows
        row = []
        for j in range(cols):
            tj = rp[j] + (tp[j] - rp[j]) * (1.0 - scallop * (0.5 - 0.5 * math.cos(j * math.pi * 2.0 / 3.0)))
            p = rp[j].lerp(tj, s)
            # along-sheet normal for ripple + thickness
            across = (rp[min(j + 1, cols - 1)] - rp[max(j - 1, 0)])
            along = tj - rp[j]
            n = across.cross(along)
            if n.length < 1e-6:
                n = Vector(wave_hint)
            n.normalize()
            ph = math.sin(s * math.pi * 1.3 + j * 0.62) * wave * (s ** 1.1)
            p = p + n * ph + Vector((0.0, 0.0, rise)) * s * s
            row.append((p, n))
        grid.append(row)
    th = thick * 0.5
    top = [[part.vert(p + n * th * (1.0 - 0.55 * (r / rows))) for (p, n) in row] for r, row in enumerate(grid)]
    bot = [[part.vert(p - n * th * (1.0 - 0.55 * (r / rows))) for (p, n) in row] for r, row in enumerate(grid)]
    for r in range(rows):
        for j in range(cols - 1):
            pal = pal_fn(r, j)
            part.face((top[r][j], top[r][j + 1], top[r + 1][j + 1], top[r + 1][j]), pal)
            part.face((bot[r][j], bot[r + 1][j], bot[r + 1][j + 1], bot[r][j + 1]), pal)
    for j in range(cols - 1):
        part.face((top[rows][j], top[rows][j + 1], bot[rows][j + 1], bot[rows][j]), pal_rim)
        part.face((top[0][j], bot[0][j], bot[0][j + 1], top[0][j + 1]), pal_rim)
    for r in range(rows):
        part.face((top[r][0], top[r + 1][0], bot[r + 1][0], bot[r][0]), pal_rim)
        part.face((top[r][cols - 1], bot[r][cols - 1], bot[r + 1][cols - 1], top[r + 1][cols - 1]), pal_rim)


def b6a_fox_ear(part: core.Part, base, side: int, height: float, width: float, lean_x: float, lean_y: float, pal_out: str, pal_in: str | None = None, bow: float = 0.0):
    """Crisp tall pointed fox/rabbit ear: outer blade + darker inset inner blade facing forward."""
    b = Vector((base[0] * side, base[1], base[2]))
    t = b + Vector((lean_x * side, lean_y, height))
    m = b + Vector((lean_x * 0.38 * side + bow * side, lean_y * 0.45, height * 0.52))
    hint = Vector((0.0, 1.0, 0.25))
    curved_blade(part, b, m, t, width * 0.86, width, 0.030, pal_out, pal_out, up_hint=hint)
    if pal_in:
        off = Vector((0.0, -0.016, 0.0))
        b2 = b + off + Vector((0.0, 0.0, height * 0.06))
        m2 = m + off + Vector((0.0, 0.0, height * 0.02))
        t2 = b2 + (t - b2) * 0.80 + off
        curved_blade(part, b2, m2, t2, width * 0.56, width * 0.66, 0.022, pal_in, pal_in, up_hint=hint)


def b6a_fur_ruff(part: core.Part, center, rx: float, ry: float, rows: list, pal_main: str, pal_tip: str | None = None, tag: str = "body"):
    """Layered fluffy fur ruff. rows = [(count, plume_len, width, z_off, droop, ang_off, front_boost)]; plumes radiate and droop, front ones longer."""
    part.tag = tag
    c = Vector(center)
    with mat_slot(part, "matte"):
        part.rounded_belt_or_collar(c + Vector((0.0, 0.0, 0.01)), rx * 0.80, ry * 0.80, 0.10, pal_main, pal_main, segs=12)
        for count, plume_len, width, z_off, droop, ang_off, boost in rows:
            for i in range(count):
                ang = -math.pi / 2 + ang_off + 2.0 * math.pi * i / count
                dv = Vector((math.cos(ang), math.sin(ang), 0.0))
                ln = plume_len * (1.0 + boost * max(0.0, -dv.y) - 0.30 * max(0.0, dv.y))
                dr = droop * (1.0 + 0.8 * max(0.0, -dv.y))
                b = c + Vector((dv.x * rx * 0.62, dv.y * ry * 0.62, z_off))
                m = c + Vector((dv.x * (rx + ln * 0.50), dv.y * (ry + ln * 0.50), z_off + dr * 0.35))
                t = c + Vector((dv.x * (rx + ln), dv.y * (ry + ln), z_off + dr))
                part.fur_plume(b, m, t, width, width * 0.62, pal_main, pal_tip or pal_main, segs=5)


def b6a_spike_ruff(part: core.Part, center, rx: float, ry: float, rows: list, pal_main: str, tag: str = "body"):
    """Radiating lightning-spike ruff. rows = [(count, length, r_base, z_off, droop, ang_off, front_boost)]."""
    part.tag = tag
    c = Vector(center)
    for count, length, r_base, z_off, droop, ang_off, boost in rows:
        for i in range(count):
            ang = -math.pi / 2 + ang_off + 2.0 * math.pi * i / count
            dv = Vector((math.cos(ang), math.sin(ang), 0.0))
            alt = 1.0 if i % 2 == 0 else 0.68
            ln = length * alt * (1.0 + boost * max(0.0, -dv.y) - 0.28 * max(0.0, dv.y))
            b = c + Vector((dv.x * rx, dv.y * ry, z_off))
            t = c + Vector((dv.x * (rx + ln), dv.y * (ry + ln), z_off + droop * (1.0 + 0.6 * max(0.0, -dv.y)) * alt))
            part.cone(b, t, (r_base, r_base * 0.55), pal_main, segs=4, up_hint=Vector((0, 0, 1)))


def b6a_pleat_fin_collar(part: core.Part, center, rx: float, ry: float, pal_top: str, pal_bot: str, n: int = 18, tag: str = "body"):
    """Pleated white mermaid-fin collar: two rows of alternating scalloped fan blades, drooping cleanly below chin in front."""
    part.tag = tag
    c = Vector(center)
    part.rounded_belt_or_collar(c + Vector((0.0, 0.0, -0.01)), rx * 0.80, ry * 0.80, 0.10, pal_top, pal_top, segs=12)
    for row, (cnt, reach, w0, w1, rise) in enumerate(((n, 0.20, 0.100, 0.128, -0.02), (n // 2 + 2, 0.15, 0.115, 0.140, 0.04))):
        for i in range(cnt):
            ang = -math.pi / 2 + (0.0 if row == 0 else math.pi / cnt) + 2.0 * math.pi * i / cnt
            dv = Vector((math.cos(ang), math.sin(ang), 0.0))
            front = max(0.0, -dv.y)
            if row == 1 and front > 0.35:
                continue
            pleat = 1.0 if i % 2 == 0 else 0.74
            b = c + Vector((dv.x * rx * 0.70, dv.y * ry * 0.70, rise + 0.005 - 0.045 * front))
            ln = reach * pleat * (1.0 + 0.12 * front)
            lift = (0.060 + 0.06 * max(0.0, dv.y)) * (1.0 if row == 0 else 1.4) - 0.11 * front
            t = c + Vector((dv.x * (rx + ln), dv.y * (ry + ln), rise + lift - (0.02 if pleat < 1.0 else 0.0)))
            m = (b + t) * 0.5 + Vector((0.0, 0.0, 0.008 - 0.03 * front))
            curved_blade(part, b, m, t, w0, w1, 0.016, pal_top, pal_bot, up_hint=Vector((0, 0, 1)))


def b6b_dome_z(sec, x: float, y: float, z_lo: float, z_hi: float) -> float:
    """Highest z at which (x, y) is still inside the loft section `sec` (used to seat details on a dome)."""
    best = z_lo
    for i in range(161):
        z = z_lo + (z_hi - z_lo) * i / 160.0
        cy, rx, ryf, ryb = sec.at(z)
        ry = ryf if y < cy else ryb
        if rx > 1e-6 and ry > 1e-6 and (x / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
            best = z
    return best


def b5b_beasts_whip_tail(part: core.Part, base, c1, c2, tip, r0: float, r1: float, pal: str, pal_tuft: str, tuft_len: float = 0.15):
    """Braided S-curve whip tail (cubic bezier, beaded radii) ending in a fluffy slate tuft."""
    b, p1, p2, e = Vector(base), Vector(c1), Vector(c2), Vector(tip)
    n = 10
    pts, rads = [], []
    for i in range(n + 1):
        t = i / n
        q = b * ((1 - t) ** 3) + p1 * (3 * (1 - t) ** 2 * t) + p2 * (3 * (1 - t) * t * t) + e * (t**3)
        pts.append(q)
        r = r0 + (r1 - r0) * t
        r *= 1.0 if i % 2 == 0 else 0.74
        rads.append((r, r))
    catmull_tube(part, pts, rads, segs=6, samples=1, pal_fn=pal, cap_start=pal, cap_end=pal)
    tan = (pts[-1] - pts[-3]).normalized()
    for sd in (-1.0, 0.0, 1.0):
        side = Vector((tan.y, -tan.x, 0.0))
        if side.length < 1e-4:
            side = Vector((1.0, 0.0, 0.0))
        side.normalize()
        base_p = pts[-1] - tan * 0.012
        mid_p = pts[-1] + tan * (tuft_len * 0.5) + side * (sd * 0.030)
        tip_p = pts[-1] + tan * tuft_len + side * (sd * 0.050) + Vector((0, 0, 0.018))
        part.fur_plume(base_p, mid_p, tip_p, 0.060, 0.046, pal_tuft, pal_tuft, segs=5)


_V15_OVERRIDES_CACHE: dict | None = None


def _get_v15_overrides() -> dict:
    global _V15_OVERRIDES_CACHE
    if _V15_OVERRIDES_CACHE is None:
        merged: dict = {}
        try:
            from blender import gen1_custom_late_v15a

            merged.update(getattr(gen1_custom_late_v15a, "V15A_BUILDERS", {}))
        except Exception:
            pass
        try:
            from blender import gen1_custom_late_v15b

            merged.update(getattr(gen1_custom_late_v15b, "V15B_BUILDERS", {}))
        except Exception:
            pass
        try:
            from blender import gen1_late_overhaul_a

            merged.update(getattr(gen1_late_overhaul_a, "OVERHAUL_A_BUILDERS", {}))
        except Exception:
            pass
        try:
            from blender import gen1_late_overhaul_b

            merged.update(getattr(gen1_late_overhaul_b, "OVERHAUL_B_BUILDERS", {}))
        except Exception:
            pass
        _V15_OVERRIDES_CACHE = merged
    return _V15_OVERRIDES_CACHE


def build_late_creature(spec: dict):
    """Dispatch a Batch 4-6 spec to its dedicated high-detail builder, falling back cleanly if needed."""
    sid = spec.get("id")
    builder = _get_v15_overrides().get(sid) or CUSTOM_LATE_BUILDERS.get(sid)
    if builder is not None:
        return builder(spec)
    return _fallback_build_gen1(spec)
