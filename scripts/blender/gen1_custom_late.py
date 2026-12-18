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


def finish_late_creature(
    spec: dict,
    col,
    mat_pal,
    body: core.Part,
    bones: list[tuple[str, str | None, tuple, tuple]],
    anim_kind: str = "biped",
    face_target: tuple[float, float, float] | None = None,
    hover_z: float = 0.0,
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
    core.skin_by_tags(arm, make_w_dict(tag_map))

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
    part.bevel_plate(mem_pts, 0.018, pal_mem, pal_mem_back or pal_mem, pal_strut, bevel=0.16)
    for b_p in bottom_pts[:-1]:
        bv = Vector((b_p[0] * side, b_p[1], b_p[2]))
        part.limb([(el, 0.014, 0.014), (bv, 0.008, 0.008)], pal_strut, segs=5, cap_start=pal_strut, cap_end=pal_strut)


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
    front_idx = {0, 1, segs - 1}
    catmull_tube(
        part,
        [b_pt, m_pt, t_pt],
        [(b_rx, b_ry), ((b_rx + t_rx) * 0.52, (b_ry + t_ry) * 0.52), (t_rx, t_ry)],
        segs=segs,
        samples=2,
        pal_fn=(lambda _k, i: pal_front if (pal_front and i in front_idx) else pal_main),
        cap_start=pal_main,
        cap_end=pal_main,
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
    c = Vector(center)
    rot = Euler((math.radians(pitch_deg), 0.0, math.radians(yaw_deg)), "XYZ").to_matrix()
    r_arc = 0.088 * scale
    arm_len = 0.072 * scale
    thick = 0.028 * scale
    pts = []
    for i in range(7):
        ang = -math.pi / 2 + math.pi * i / 6.0
        pts.append(Vector((math.cos(ang) * r_arc * side, 0.0, math.sin(ang) * r_arc)))
    pts_full = [Vector((-0.02 * side, 0.0, -r_arc))] + pts + [Vector((-0.02 * side, 0.0, r_arc))]
    ctrl = [c + rot @ p for p in pts_full]
    with mat_slot(part, "metal"):
        catmull_tube(
            part,
            ctrl,
            [(thick, thick)] * len(ctrl),
            segs=8,
            samples=2,
            pal_fn=lambda k, _i: pal_red if k < 3 else (pal_blue if k >= len(ctrl) * 2 - 5 else pal_steel),
            cap_start=pal_red,
            cap_end=pal_blue,
        )
        # Tip caps for crisp painted magnet poles
        for z_s, pal_p in ((-1, pal_red), (1, pal_blue)):
            p0 = c + rot @ Vector((0.0 * side, 0.0, z_s * r_arc))
            p1 = c + rot @ Vector((-arm_len * side, 0.0, z_s * r_arc))
            part.cone(p0, p1, thick * 1.04, pal_p, segs=8, r_tip=thick * 1.02)


def cross_screw(part: core.Part, base, tip, r_head: float, pal_steel: str):
    with mat_slot(part, "metal"):
        part.cone(base, tip, r_head * 0.36, pal_steel, segs=8, r_tip=r_head * 0.36)
        b = Vector(tip)
        t_dir = (b - Vector(base)).normalized()
        part.cone(b, b + t_dir * (r_head * 0.72), r_head * 0.96, pal_steel, segs=10, r_tip=r_head * 0.80)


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
    """Build a large, richly ribbed spiral ammonite shell (~70% of Omanyte/Omastar volume) with optional spikes."""
    c = Vector(center)
    ctrl = []
    rads = []
    n_pts = 18
    for i in range(n_pts):
        t = i / (n_pts - 1)
        ang = -0.55 + t * 5.65
        rad_spiral = radius * (0.14 + 0.82 * (t ** 0.95))
        tube_r = radius * (0.13 + 0.42 * (t ** 0.90))
        ctrl.append(c + Vector((0.0, math.cos(ang) * rad_spiral, math.sin(ang) * rad_spiral)))
        rads.append((tube_r * 1.12, tube_r * 0.98))
    with mat_slot(part, "gloss"):
        catmull_tube(
            part,
            ctrl,
            rads,
            segs=12,
            samples=2,
            pal_fn=lambda k, _i: pal_ridge if k % 3 == 0 else pal_shell,
            cap_start=pal_ridge,
            cap_end=pal_shell,
            up_hint=Vector((1, 0, 0)),
        )
        # Sculpted spiral whorl boss plates on both flanks
        for side in (1, -1):
            part.sphere((c.x + radius * 0.36 * side, c.y + radius * 0.04, c.z), radius * 0.24, radius * 0.58, radius * 0.58, pal_ridge, segs=10, rings=6)
            part.sphere((c.x + radius * 0.46 * side, c.y + radius * 0.04, c.z), radius * 0.14, radius * 0.32, radius * 0.32, pal_shell, segs=8, rings=4)
        if spikes > 0 and pal_spike:
            for k in range(spikes):
                frac = 0.44 + 0.52 * (k / max(1, spikes - 1))
                idx = min(len(ctrl) - 1, int(frac * (len(ctrl) - 1)))
                p = ctrl[idx]
                dir_out = (p - c).normalized()
                if p.z < c.z - radius * 0.20:
                    continue
                part.cone(p + dir_out * (rads[idx][0] * 0.65), p + dir_out * (rads[idx][0] * 1.95), radius * 0.15, pal_spike, segs=7)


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
    head_r = (0.148, 0.144, 0.126)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"ice_crest": "#9ad4ff", "frost": "#e4f4ff", "claw": "#334155", "beak": "#94a3b8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # 3-prong crystalline ice crown crest + crisp raptor beak ridge below chin
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for ang_x, tilt_y, h_c, w_c in ((0.0, 0.14, 0.23, 0.044), (0.070, 0.18, 0.18, 0.036), (-0.070, 0.18, 0.18, 0.036)):
            b = (ang_x * 0.7, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.80)
            m = (ang_x * 1.15, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.80 + h_c * 0.55)
            t = (ang_x * 1.5, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.80 + h_c)
            curved_blade(body, b, m, t, w_c * 0.85, w_c, 0.022, "ice_crest", "dark", up_hint=Vector((0, -1, 0)))
        sculpt_beak_ridge(body, head_c, head_r, 0.075, 0.052, "beak", drop_z=0.032, pal_under="dark")

    # Forward-angled soaring avian torso + frosted pale-blue chest plumage (no strips)
    body.tag = "body"
    hip_z, top_z = 0.28, 0.66
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.15, 0.14, 0.16),
            (hip_z + 0.12, 0.01, 0.23, 0.22, 0.21),
            (hip_z + 0.26, -0.05, 0.21, 0.20, 0.19),
            (top_z, -0.09, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], lambda _k, i: "frost" if i in (0, 1, 11) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", pal_front="frost", head_r=head_r)
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.08, 0.48), 0.195, 0.190, 0.160, "frost", segs=12, rings=6)

    # Swept arched multi-feather ice wings (NO T-pose!)
    feathers = [
        (0.18, 0.20, 0.16, -0.18, 0.12),
        (0.32, 0.26, 0.20, -0.16, 0.12),
        (0.46, 0.34, 0.22, -0.12, 0.12),
        (0.60, 0.40, 0.24, -0.08, 0.11),
        (0.74, 0.44, 0.24, -0.02, 0.10),
        (0.88, 0.42, 0.22, 0.05, 0.09),
        (1.00, 0.34, 0.20, 0.12, 0.07),
    ]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        arched_bird_wing(
            body,
            side,
            tag,
            shoulder=(0.17, 0.0, 0.58),
            elbow=(0.34, 0.07, 0.70),
            wrist=(0.54, 0.14, 0.84),
            tip=(0.72, 0.22, 0.90),
            feather_specs=feathers,
            pal_covert="main",
            pal_flight="wing",
            pal_accent="frost",
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.11, hip_z, 0.044, 0.026, "dark", "dark", pal_claw="claw", claw_count=3, foot_size=(0.09, 0.13, 0.040))

    # Long sinuous undulating ribbon tail
    body.tag = "tail"
    tail_ctrl = [(0.0, 0.16, 0.30), (0.04, 0.40, 0.24), (0.14, 0.64, 0.28), (0.02, 0.86, 0.42), (-0.10, 1.04, 0.56), (-0.02, 1.20, 0.68)]
    catmull_tube(
        body,
        tail_ctrl,
        [(0.068, 0.030), (0.078, 0.024), (0.074, 0.020), (0.062, 0.016), (0.046, 0.012), (0.012, 0.008)],
        segs=8,
        samples=3,
        pal_fn=lambda k, _i: "wing" if k >= 6 else "main",
        cap_start="main",
        cap_end="wing",
    )

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.30), (0.0, 0.60, 0.36)),
        ("Arm.L", "Body", (0.17, 0.0, 0.58), (0.72, 0.22, 0.90)),
        ("Arm.R", "Body", (-0.17, 0.0, 0.58), (-0.72, 0.22, 0.90)),
        ("Leg.L", "Root", (0.11, 0.0, hip_z), (0.11, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, hip_z), (-0.11, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_zapdosjoe(spec: dict):
    head_c = (0.0, -0.10, 0.80)
    head_r = (0.148, 0.144, 0.126)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#d99b16"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # Jagged electric crown spikes + sharp amber raptor beak below chin
    body.tag = "head"
    for ang_deg, h_sp, b_sp in ((-38, 0.22, 0.042), (-14, 0.26, 0.044), (14, 0.26, 0.044), (38, 0.22, 0.042), (0, 0.21, 0.038)):
        a = math.radians(ang_deg)
        p0 = (math.sin(a) * 0.055, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.75)
        p1 = (math.sin(a) * (0.06 + h_sp), head_c[1] + 0.14, head_c[2] + head_r[2] * 0.75 + math.cos(a) * h_sp)
        body.cone(p0, p1, b_sp, "main", segs=5)
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.095, 0.054, "horn", drop_z=0.034, pal_under="dark")

    # Forward-angled soaring electric bird torso + spiky starburst collar ruff below chin
    body.tag = "body"
    hip_z, top_z = 0.28, 0.66
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.15, 0.14, 0.16),
            (hip_z + 0.14, 0.01, 0.23, 0.21, 0.22),
            (hip_z + 0.28, -0.05, 0.20, 0.18, 0.19),
            (top_z, -0.09, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", head_r=head_r)
    for i in range(10):
        ang = -math.pi / 2 + 2.0 * math.pi * i / 10
        p0 = Vector((math.cos(ang) * 0.12, -0.05 + math.sin(ang) * 0.11, 0.61))
        p1 = Vector((math.cos(ang) * 0.26, -0.06 + math.sin(ang) * 0.22, 0.56 if i % 2 == 0 else 0.51))
        body.cone(p0, p1, 0.042, "dark" if i % 2 == 1 else "main", segs=5)

    # Swept 2-tier spiky lightning wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.17 * side, 0.0, 0.58))
        el = Vector((0.36 * side, 0.07, 0.72))
        wr = Vector((0.56 * side, 0.14, 0.85))
        tp = Vector((0.78 * side, 0.24, 0.94))
        body.sphere(sh, 0.046, 0.046, 0.044, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr, tp], [(0.042, 0.036), (0.034, 0.028), (0.026, 0.022), (0.012, 0.012)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        spar = core.catmull([sh, el, wr, tp], samples=4)
        for pal_t, z_off, y_off, sc_l in (("main", 0.0, 0.0, 1.0), ("dark", -0.04, 0.03, 0.84)):
            for t_u, dx_f, dy_f, dz_f in ((0.22, 0.20, 0.16, -0.20), (0.40, 0.30, 0.20, -0.14), (0.58, 0.38, 0.22, -0.06), (0.76, 0.44, 0.24, 0.04), (0.94, 0.46, 0.22, 0.14)):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, y_off, z_off))
                m = b + Vector((dx_f * 0.50 * sc_l * side, dy_f * 0.50 * sc_l, dz_f * 0.50 * sc_l))
                tip = b + Vector((dx_f * sc_l * side, dy_f * sc_l, dz_f * sc_l))
                curved_blade(body, b, m, tip, 0.095, 0.115, 0.022, pal_t, pal_t, up_hint=Vector((0.0, 0.88, 0.42)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.11, hip_z, 0.042, 0.026, "horn", "horn", pal_claw="dark", claw_count=3, foot_size=(0.09, 0.13, 0.038))

    body.tag = "tail"
    for ang_deg, len_t, pal_t in ((-26, 0.38, "main"), (-9, 0.44, "dark"), (9, 0.44, "main"), (26, 0.38, "dark")):
        a = math.radians(ang_deg)
        p0 = (math.sin(a) * 0.05, 0.16, 0.32)
        p1 = (math.sin(a) * 0.22, 0.16 + math.cos(a) * len_t, 0.36 + abs(ang_deg) * 0.002)
        body.cone(p0, p1, (0.052, 0.026), pal_t, segs=5)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.32), (0.0, 0.54, 0.38)),
        ("Arm.L", "Body", (0.17, 0.0, 0.58), (0.78, 0.24, 0.94)),
        ("Arm.R", "Body", (-0.17, 0.0, 0.58), (-0.78, 0.24, 0.94)),
        ("Leg.L", "Root", (0.11, 0.0, hip_z), (0.11, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.11, 0.0, hip_z), (-0.11, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_moltresjoe(spec: dict):
    head_c = (0.0, -0.10, 0.80)
    head_r = (0.146, 0.142, 0.124)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"flame": "#df4620", "flame_in": "#f7cf46", "claw": "#b45309"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    _register_fx("flame", "Tail", (0.0, 0.18, 0.32), (0.0, 0.58, 0.48))

    # Blazing flame head crown + sharp beak below chin
    body.tag = "head"
    with mat_slot(body, "emissive"):
        for dx, tilt_y, h_f, w_f in ((0.0, 0.20, 0.26, 0.070), (0.055, 0.24, 0.20, 0.056), (-0.055, 0.24, 0.20, 0.056)):
            curved_blade(body, (dx * 0.6, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.80), (dx * 1.1, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.80 + h_f * 0.55), (dx * 1.3, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.80 + h_f), w_f * 0.8, w_f, 0.024, "flame", "flame_in", up_hint=Vector((0, -1, 0)))
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.088, 0.050, "horn", drop_z=0.032, pal_under="dark")

    # Forward-angled soaring golden-tan avian body
    body.tag = "body"
    hip_z, top_z = 0.28, 0.66
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.14, 0.13, 0.15),
            (hip_z + 0.14, 0.01, 0.21, 0.20, 0.21),
            (hip_z + 0.28, -0.05, 0.18, 0.17, 0.18),
            (top_z, -0.09, 0.10, 0.095, 0.10),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.095, 0.09, head_c, (1, 1, 1), "main", head_r=head_r)

    # Swept arched blazing flame wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.16 * side, 0.0, 0.58))
        el = Vector((0.36 * side, 0.07, 0.72))
        wr = Vector((0.56 * side, 0.14, 0.85))
        tp = Vector((0.76 * side, 0.24, 0.94))
        body.sphere(sh, 0.044, 0.044, 0.042, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr, tp], [(0.040, 0.034), (0.032, 0.028), (0.024, 0.020), (0.012, 0.012)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="flame")
        spar = core.catmull([sh, el, wr, tp], samples=4)
        with mat_slot(body, "emissive"):
            for t_u, fl, fb, fd, fw in (
                (0.20, 0.18, 0.18, -0.14, 0.13),
                (0.36, 0.26, 0.22, -0.10, 0.14),
                (0.52, 0.34, 0.24, -0.04, 0.14),
                (0.68, 0.40, 0.24, 0.04, 0.13),
                (0.84, 0.42, 0.22, 0.12, 0.11),
                (0.98, 0.36, 0.20, 0.20, 0.09),
            ):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx]
                m = b + Vector((fl * 0.52 * side, fb * 0.52, fd * 0.42 + 0.04))
                t = b + Vector((fl * side, fb, fd + 0.06))
                curved_blade(body, b, m, t, fw * 1.10, fw * 1.28, 0.028, "flame", "flame_in", up_hint=Vector((0.0, 0.88, 0.42)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.105, hip_z, 0.042, 0.025, "horn", "horn", pal_claw="claw", claw_count=3, foot_size=(0.088, 0.125, 0.038))

    body.tag = "tail"
    with mat_slot(body, "emissive"):
        for dx, dz_off, len_f, w_f, b_tag in (
            (0.0, 0.02, 0.58, 0.14, "fx_a"),
            (0.08, 0.06, 0.48, 0.12, "fx_b"),
            (-0.08, 0.06, 0.48, 0.12, "fx_a"),
            (0.0, -0.02, 0.40, 0.11, "tail"),
        ):
            body.tag = b_tag
            b = Vector((dx * 0.4, 0.16, 0.31))
            m = Vector((dx * 1.1, 0.16 + len_f * 0.52, 0.34 + dz_off + 0.08))
            t = Vector((dx * 1.4, 0.16 + len_f, 0.42 + dz_off * 1.8))
            curved_blade(body, b, m, t, w_f * 1.05, w_f * 1.25, 0.030, "flame", "flame_in", up_hint=Vector((0.55 if dx >= 0 else -0.55, 0.2, 0.8)))

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.31), (0.0, 0.58, 0.40)),
        ("Arm.L", "Body", (0.16, 0.0, 0.58), (0.76, 0.24, 0.94)),
        ("Arm.R", "Body", (-0.16, 0.0, 0.58), (-0.76, 0.24, 0.94)),
        ("Leg.L", "Root", (0.105, 0.0, hip_z), (0.105, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.105, 0.0, hip_z), (-0.105, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_aerodactyljoe(spec: dict):
    head_c = (0.0, -0.20, 0.70)
    head_r = (0.155, 0.165, 0.125)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#ece6dc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.74, 0.72),
    )
    # Swept twin prehistoric cranial horns + angular pterosaur lower jaw snout + dorsal crest
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.08 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.72), (0.18 * side, head_c[1] + 0.28, head_c[2] + head_r[2] * 0.72 + 0.18), 0.046, "main", segs=6)
    body.cone((0.0, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.72), (0.0, head_c[1] + 0.26, head_c[2] + head_r[2] * 0.72 + 0.12), 0.038, "dark", segs=6)
    sculpt_beak_ridge(body, head_c, head_r, 0.105, 0.068, "main", drop_z=0.026, pal_under="dark")

    # Forward-angled soaring pterosaur torso
    body.tag = "body"
    hip_z, top_z = 0.26, 0.60
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.10, 0.14, 0.13, 0.15),
            (hip_z + 0.12, 0.02, 0.21, 0.19, 0.20),
            (hip_z + 0.24, -0.07, 0.19, 0.18, 0.18),
            (top_z, -0.15, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.14, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", head_r=head_r)

    # Swept arched pterosaur bat-wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        bat_wing(
            body,
            side,
            tag,
            shoulder=(0.16, -0.03, 0.54),
            elbow=(0.38, 0.07, 0.72),
            tip=(0.86, 0.26, 0.90),
            bottom_pts=[(0.66, 0.26, 0.52), (0.44, 0.20, 0.44), (0.22, 0.12, 0.36)],
            pal_strut="main",
            pal_mem="wing",
            pal_mem_back="dark",
            thumb_claw=True,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.12, hip_z, 0.048, 0.028, "main", "dark", pal_claw="claw", claw_count=3, foot_size=(0.095, 0.135, 0.042))

    body.tag = "tail"
    t_pts = [(0.0, 0.18, 0.28), (0.0, 0.40, 0.22), (0.0, 0.64, 0.24), (0.0, 0.86, 0.32)]
    catmull_tube(body, t_pts, [(0.056, 0.052), (0.040, 0.038), (0.026, 0.024), (0.016, 0.016)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
    body.bevel_plate(
        [(0.0, 0.82, 0.31), (0.10, 0.84, 0.32), (0.0, 1.00, 0.36), (-0.10, 0.84, 0.32)],
        0.022,
        "main",
        "dark",
        "dark",
        bevel=0.18,
    )

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.15, top_z)),
        ("Head", "Body", (0.0, -0.15, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.28), (0.0, 0.86, 0.32)),
        ("Arm.L", "Body", (0.16, -0.03, 0.54), (0.86, 0.26, 0.90)),
        ("Arm.R", "Body", (-0.16, -0.03, 0.54), (-0.86, 0.26, 0.90)),
        ("Leg.L", "Root", (0.12, 0.0, hip_z), (0.12, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, hip_z), (-0.12, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_farfetchdjoe(spec: dict):
    head_c = (0.0, -0.09, 0.66)
    head_r = (0.148, 0.142, 0.126)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f59e0b", "leaf": "#65a30d"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # 3-feather duck crest + amber duck bill ridge below chin
    body.tag = "head"
    for dx, tilt_y, h_c in ((0.0, 0.10, 0.16), (0.036, 0.14, 0.13), (-0.036, 0.14, 0.13)):
        curved_blade(body, (dx * 0.6, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.84), (dx, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.84 + h_c * 0.55), (dx * 1.2, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.84 + h_c), 0.030, 0.034, 0.016, "main", "dark")
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.085, 0.068, "horn", drop_z=0.016)

    # Forward-angled plump wild-duck oval torso with cream breast
    body.tag = "body"
    hip_z, top_z = 0.20, 0.53
    segs = 12
    duck_sec = core.Sec(
        [
            (hip_z - 0.03, 0.05, 0.15, 0.14, 0.16),
            (hip_z + 0.12, 0.01, 0.22, 0.21, 0.21),
            (hip_z + 0.24, -0.04, 0.19, 0.18, 0.18),
            (top_z, -0.08, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    front_i = {0, 1, 11}
    body.loft([duck_sec.ring(z, segs) for z in duck_sec.z], lambda k, i: "hi" if (i in front_i and k >= 1) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.07, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Swept layered duck wing-arms (left arm holding crisp spring-onion leek diagonally)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.18 * side, -0.02, 0.46))
        el = Vector((0.28 * side, -0.06, 0.40))
        wr = Vector((0.25 * side, -0.16, 0.35))
        body.sphere(sh, 0.045, 0.045, 0.042, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.044, 0.034), (0.042, 0.030), (0.034, 0.024)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        for f_off, fl in ((0.0, 0.15), (0.045, 0.13), (-0.045, 0.13)):
            curved_blade(body, el + Vector((0, 0, f_off * 0.4)), el + Vector((0.06 * side, 0.04, f_off - 0.02)), el + Vector((fl * 0.55 * side, 0.12, f_off - 0.05)), 0.054, 0.064, 0.022, "main", "dark", up_hint=Vector((0.0, 0.90, 0.40)))

    body.tag = "arm_l"
    stalk_b = Vector((0.24, -0.17, 0.14))
    stalk_m = Vector((0.28, -0.20, 0.38))
    stalk_t = Vector((0.35, -0.23, 0.62))
    catmull_tube(
        body,
        [stalk_b, stalk_m, stalk_t],
        [(0.032, 0.032), (0.030, 0.030), (0.027, 0.027)],
        segs=8,
        samples=2,
        pal_fn=lambda k, _i: "hi" if k <= 1 else "leaf",
        cap_start="hi",
        cap_end="leaf",
    )
    with mat_slot(body, "matte"):
        for dx_l, dz_l in ((-0.05, 0.24), (0.02, 0.28), (0.08, 0.23)):
            curved_blade(body, stalk_t - Vector((0, 0, 0.04)), stalk_t + Vector((dx_l * 0.6, -0.02, dz_l * 0.5)), stalk_t + Vector((dx_l, -0.04, dz_l)), 0.044, 0.056, 0.018, "leaf", "leaf", up_hint=Vector((0.0, 0.90, 0.40)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.10 * side
        body.limb([((lx * 0.9, 0.0, hip_z), 0.036, 0.036), ((lx, 0.01, 0.04), 0.024, 0.024)], "horn", segs=7, cap_start="horn", cap_end="horn")
        body.bevel_plate([(lx, 0.02, 0.0), (lx + 0.065, -0.10, 0.0), (lx, -0.125, 0.0), (lx - 0.065, -0.10, 0.0)], (0.0, 0.0, 0.028), "horn", "horn", "horn", bevel=0.22)

    body.tag = "tail"
    for dx, dz_t in ((0.0, 0.04), (0.05, 0.01), (-0.05, 0.01)):
        curved_blade(body, (dx * 0.4, 0.16, 0.22), (dx, 0.28, 0.25 + dz_t), (dx * 1.4, 0.38, 0.28 + dz_t), 0.038, 0.042, 0.016, "main", "dark")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.22), (0.0, 0.38, 0.28)),
        ("Arm.L", "Body", (0.18, -0.02, 0.46), (0.28, -0.19, 0.40)),
        ("Arm.R", "Body", (-0.18, -0.02, 0.46), (-0.28, -0.19, 0.40)),
        ("Leg.L", "Root", (0.10, 0.0, hip_z), (0.10, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.10, 0.0, hip_z), (-0.10, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_gyaradosjoe(spec: dict):
    head_c = (0.0, -0.16, 1.00)
    head_r = (0.175, 0.165, 0.135)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crest": "#2d7ad8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.74, 0.72),
    )
    # Wide 3-fin dragon head crest + wide sculpted dragon jaw/snout framing Joe's face + twin tan-gold barbels
    body.tag = "head"
    for dx, dz_off, len_c in ((0.0, 0.28, 0.16), (0.14, 0.20, 0.14), (-0.14, 0.20, 0.14)):
        curved_blade(body, (dx * 0.45, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.78), (dx * 0.95, head_c[1] + 0.08, head_c[2] + head_r[2] * 0.78 + dz_off * 0.55), (dx * 1.25, head_c[1] + 0.16, head_c[2] + head_r[2] * 0.78 + dz_off), 0.048, 0.058, 0.022, "main", "dark")

    # Wide sculpted blue dragon jaw/snout framing below chin & flaring cheeks (never blocking eyes!)
    with mat_slot(body, "matte"):
        body.bevel_plate(
            [
                (-0.14, head_c[1] - 0.08, head_c[2] - 0.075),
                (-0.08, head_c[1] - 0.22, head_c[2] - 0.105),
                (0.08, head_c[1] - 0.22, head_c[2] - 0.105),
                (0.14, head_c[1] - 0.08, head_c[2] - 0.075),
                (0.12, head_c[1] + 0.04, head_c[2] - 0.065),
                (-0.12, head_c[1] + 0.04, head_c[2] - 0.065),
            ],
            (0.0, 0.0, -0.045),
            "main",
            "hi",
            "hi",
            bevel=0.20,
        )
        # Ivory fangs at jaw corners + wide brow/cheek ridges
        for side in (1, -1):
            with mat_slot(body, "gloss"):
                body.cone((0.085 * side, head_c[1] - 0.19, head_c[2] - 0.085), (0.092 * side, head_c[1] - 0.20, head_c[2] - 0.025), 0.018, "horn", segs=6)
            # Swept-back fanned cheek fins
            for f_dz in (-0.01, 0.06):
                curved_blade(body, (0.145 * side, head_c[1] + 0.02, head_c[2] + f_dz), (0.27 * side, head_c[1] + 0.11, head_c[2] + f_dz + 0.04), (0.36 * side, head_c[1] + 0.22, head_c[2] + f_dz + 0.08), 0.048, 0.064, 0.018, "hi", "main", up_hint=Vector((0, 1, 0)))
            # Twin long tan-gold whisker barbels sweeping cleanly out from lower jaw flanks
            catmull_tube(
                body,
                [(0.13 * side, head_c[1] - 0.12, head_c[2] - 0.09), (0.25 * side, head_c[1] - 0.20, head_c[2] - 0.17), (0.34 * side, head_c[1] - 0.14, head_c[2] - 0.34), (0.28 * side, head_c[1] - 0.10, head_c[2] - 0.46)],
                [(0.020, 0.020), (0.016, 0.016), (0.011, 0.011), (0.004, 0.004)],
                segs=6,
                samples=2,
                pal_fn="hi",
                cap_start="hi",
                cap_end="hi",
            )

    # Towering dramatic multi-arch rearing sea-serpent spine with segmented cream underbelly plates
    z_c = 0.13
    ctrl = [
        (0.28, 0.78, z_c + 0.04),
        (0.36, 0.48, z_c),
        (0.14, 0.20, z_c),
        (-0.22, 0.26, z_c + 0.02),
        (-0.26, 0.56, z_c + 0.08),
        (0.02, 0.62, 0.34),
        (0.05, 0.38, 0.54),
        (0.00, 0.14, 0.72),
        (0.00, -0.04, 0.84),
        (0.00, -0.14, 0.92),
    ]
    rads = [
        (0.045, 0.045),
        (0.105, 0.105),
        (0.140, 0.135),
        (0.155, 0.145),
        (0.160, 0.150),
        (0.155, 0.145),
        (0.145, 0.135),
        (0.132, 0.125),
        (0.115, 0.110),
        (0.095, 0.092),
    ]
    belly_dir = Vector((0.0, -0.82, -0.57)).normalized()

    def gyar_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_dir) > 0.30 or (center.z > 0.52 and nrm.y < -0.45):
            return "dark" if (k % 3 == 0 and nrm.y < -0.82 and center.z > 0.45) else "hi"
        return "main"

    pts, tans = catmull_tube(
        body,
        ctrl,
        rads,
        segs=12,
        samples=3,
        tag_fn=lambda t: "tail" if t < 0.36 else "body",
        cap_start="dark",
        cap_end="main",
        pal_pos_fn=gyar_pal,
    )
    # Sharp multi-prong white dorsal blades strictly along +Y/+Z outer spine
    for idx in (8, 12, 16, 20, 24):
        if idx < len(pts) - 1:
            body.tag = "tail" if idx < 11 else "body"
            p = pts[idx]
            for dz_b, len_b in ((0.0, 0.30), (0.07, 0.22)):
                curved_blade(body, (p.x, p.y + 0.09, p.z + 0.04 + dz_b * 0.4), (p.x, p.y + 0.24, p.z + 0.11 + dz_b), (p.x, p.y + len_b + 0.06, p.z + 0.20 + dz_b * 1.3), 0.065, 0.088, 0.020, "horn", "dark", up_hint=Vector((1, 0, 0)))

    # Broad fanned Gyarados tail fin at tail tip
    body.tag = "tail"
    t0 = Vector(ctrl[0])
    for dz_f, dy_f in ((0.09, 0.16), (0.0, 0.20), (-0.07, 0.16)):
        curved_blade(body, t0, t0 + Vector((0.06, dy_f * 0.55, dz_f * 0.55)), t0 + Vector((0.12, dy_f, dz_f)), 0.058, 0.080, 0.018, "main", "hi")

    bones = [
        ("Root", None, (0.0, 0.30, z_c), (0.02, 0.20, 0.36)),
        ("Body", "Root", (0.02, 0.20, 0.36), (0.0, -0.14, 0.92)),
        ("Head", "Body", (0.0, -0.14, 0.92), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", (0.0, 0.42, z_c + 0.02), ctrl[0]),
        ("Arm.L", "Body", (0.14, 0.0, 0.65), (0.28, -0.05, 0.62)),
        ("Arm.R", "Body", (-0.14, 0.0, 0.65), (-0.28, -0.05, 0.62)),
        ("Leg.L", "Root", (0.22, 0.24, z_c), (0.22, 0.24, 0.02)),
        ("Leg.R", "Root", (-0.22, 0.24, z_c), (-0.22, 0.24, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


def build_dratinijoe(spec: dict):
    head_c = (0.0, -0.10, 0.68)
    head_r = (0.150, 0.145, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # Rounded white snout bump below Joe's chin + swept angel-wing ears
    body.tag = "head"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.62, head_c[2] - head_r[2] * 0.56), 0.062, 0.044, 0.032, "hi", segs=10, rings=6)
    for side in (1, -1):
        for idx, (dz, span, tilt_y) in enumerate(((0.03, 0.16, 0.08), (-0.01, 0.13, 0.09), (-0.045, 0.10, 0.09))):
            curved_blade(body, (0.12 * side, head_c[1] + 0.02, head_c[2] + dz), ((0.13 + span * 0.55) * side, head_c[1] + tilt_y * 0.6, head_c[2] + dz + 0.03), ((0.13 + span) * side, head_c[1] + tilt_y + 0.02, head_c[2] + dz + 0.04 - idx * 0.01), 0.040, 0.048, 0.016, "hi", "main", up_hint=Vector((0, 1, 0)))

    # Cute smooth coiled sea-snake body with white ventral belly STRICTLY facing -Y front
    z_c = 0.105
    ctrl = [
        (0.22, 0.44, z_c + 0.02),
        (0.26, 0.20, z_c),
        (0.06, 0.05, z_c),
        (-0.18, 0.12, z_c + 0.01),
        (-0.18, 0.34, z_c + 0.04),
        (0.00, 0.34, 0.26),
        (0.00, 0.14, 0.40),
        (0.00, -0.02, 0.50),
        (0.00, -0.09, 0.60),
    ]
    rads = [0.028, 0.068, 0.092, 0.102, 0.102, 0.098, 0.092, 0.082, 0.072]
    belly_ref = Vector((0.0, -0.82, -0.57)).normalized()

    def drat_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_ref) > 0.34 or (center.z > 0.34 and nrm.y < -0.45):
            return "hi"
        return "main"

    catmull_tube(body, ctrl, rads, segs=12, samples=3, tag_fn=lambda t: "tail" if t < 0.35 else "body", cap_start="main", cap_end="main", pal_pos_fn=drat_pal)

    bones = [
        ("Root", None, (0.0, 0.18, z_c), (0.0, 0.14, 0.26)),
        ("Body", "Root", (0.0, 0.14, 0.26), (0.0, -0.09, 0.60)),
        ("Head", "Body", (0.0, -0.09, 0.60), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", (0.0, 0.24, z_c), ctrl[0]),
        ("Arm.L", "Body", (0.10, 0.0, 0.44), (0.20, -0.04, 0.42)),
        ("Arm.R", "Body", (-0.10, 0.0, 0.44), (-0.20, -0.04, 0.42)),
        ("Leg.L", "Root", (0.16, 0.12, z_c), (0.16, 0.12, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.12, z_c), (-0.16, 0.12, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


def build_dragonairjoe(spec: dict):
    head_c = (0.0, -0.10, 0.84)
    head_r = (0.145, 0.140, 0.124)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"orb": "#2b6ed8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    _register_fx("orb", "Body", (0.0, -0.02, 0.62), (0.0, -0.10, 0.62))

    # Ivory forehead horn + rounded white snout bump + large multi-feather angel-wing ears
    body.tag = "head"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.62, head_c[2] - head_r[2] * 0.56), 0.060, 0.042, 0.030, "hi", segs=10, rings=6)
    with mat_slot(body, "gloss"):
        body.cone((0.0, head_c[1] - 0.05, head_c[2] + head_r[2] * 0.76), (0.0, head_c[1] - 0.12, head_c[2] + head_r[2] * 0.76 + 0.13), 0.022, "horn", segs=7)
    for side in (1, -1):
        for idx, (dz, span, tilt_y) in enumerate(((0.05, 0.22, 0.10), (0.00, 0.18, 0.11), (-0.045, 0.13, 0.10))):
            curved_blade(body, (0.115 * side, head_c[1] + 0.02, head_c[2] + dz), ((0.13 + span * 0.55) * side, head_c[1] + tilt_y * 0.6, head_c[2] + dz + 0.04), ((0.13 + span) * side, head_c[1] + tilt_y + 0.02, head_c[2] + dz + 0.06 - idx * 0.015), 0.046, 0.058, 0.018, "hi", "main", up_hint=Vector((0, 1, 0)))

    # Graceful S-coiled cerulean dragon with front-facing white belly
    z_c = 0.11
    ctrl = [
        (0.24, 0.56, z_c + 0.04),
        (0.30, 0.30, z_c),
        (0.08, 0.10, z_c),
        (-0.20, 0.18, z_c + 0.01),
        (-0.20, 0.44, z_c + 0.05),
        (0.02, 0.46, 0.30),
        (0.03, 0.24, 0.48),
        (0.00, 0.08, 0.62),
        (0.00, -0.04, 0.72),
        (0.00, -0.09, 0.76),
    ]
    rads = [0.026, 0.068, 0.095, 0.110, 0.112, 0.108, 0.098, 0.086, 0.074, 0.066]
    belly_ref = Vector((0.0, -0.82, -0.57)).normalized()

    def dair_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_ref) > 0.34 or (center.z > 0.42 and nrm.y < -0.45):
            return "hi"
        return "main"

    catmull_tube(body, ctrl, rads, segs=12, samples=3, tag_fn=lambda t: "tail" if t < 0.36 else "body", cap_start="main", cap_end="main", pal_pos_fn=dair_pal)

    # 3 luminous sapphire pearl orbs: 1 at chest, 2 at tail tip
    with mat_slot(body, "emissive"):
        body.tag = "fx_a"
        body.sphere((0.0, 0.00, 0.62), 0.046, 0.044, 0.046, "orb", segs=10, rings=6)
        body.tag = "fx_b"
        body.sphere((0.24, 0.56, z_c + 0.04), 0.034, 0.034, 0.034, "orb", segs=9, rings=5)
        body.sphere((0.27, 0.46, z_c + 0.02), 0.030, 0.030, 0.030, "orb", segs=9, rings=5)

    bones = [
        ("Root", None, (0.0, 0.22, z_c), (0.02, 0.16, 0.30)),
        ("Body", "Root", (0.02, 0.16, 0.30), (0.0, -0.09, 0.76)),
        ("Head", "Body", (0.0, -0.09, 0.76), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", (0.0, 0.32, z_c), ctrl[0]),
        ("Arm.L", "Body", (0.10, 0.0, 0.56), (0.20, -0.04, 0.54)),
        ("Arm.R", "Body", (-0.10, 0.0, 0.56), (-0.20, -0.04, 0.54)),
        ("Leg.L", "Root", (0.18, 0.16, z_c), (0.18, 0.16, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.16, z_c), (-0.18, 0.16, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


def build_doduo_family_late(spec: dict):
    is_dodrio = spec["id"] == "dodriojoe"
    head_c = (0.0, -0.04, 0.94) if is_dodrio else (0.155, -0.06, 0.78)
    head_r = (0.118, 0.114, 0.104)
    if is_dodrio:
        extras = [
            ("arm_l", (0.22, -0.08, 0.82), (0.114, 0.110, 0.100), "main", "dark", (0.76, 0.72)),
            ("arm_r", (-0.22, -0.08, 0.82), (0.114, 0.110, 0.100), "main", "dark", (0.76, 0.72)),
        ]
    else:
        extras = [("arm_l", (-0.155, -0.06, 0.78), head_r, "main", "dark", (0.76, 0.72))]

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#e2e8f0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
        extra_sculpted_heads=extras,
    )
    # Crown feather plumes + crisp beak ridge on each kiwi head
    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        for side_p in (1, -1):
            p0 = (hc[0] + 0.025 * side_p, hc[1] + 0.02, hc[2] + hr[2] * 0.82)
            p1 = (hc[0] + 0.065 * side_p, hc[1] + 0.06, hc[2] + hr[2] * 0.82 + 0.10)
            p2 = (hc[0] + 0.095 * side_p, hc[1] + 0.11, hc[2] + hr[2] * 0.82 + 0.16)
            curved_blade(body, p0, p1, p2, 0.026, 0.032, 0.012, "dark" if is_dodrio else "main", "main")
        with mat_slot(body, "gloss"):
            sculpt_beak_ridge(body, hc, hr, 0.072, 0.044, "horn", drop_z=0.018)

    # Plump fuzzy ostrich ball torso (with Dodrio dark feathered collar & fanned tail plumes)
    body.tag = "body"
    hip_z = 0.34 if is_dodrio else 0.28
    body_r = 0.25 if is_dodrio else 0.21
    body_cz = 0.43 if is_dodrio else 0.38
    body.sphere((0.0, 0.02, body_cz), body_r * 1.04, body_r * 1.16, body_r * 0.94, "main", segs=14, rings=8)
    if is_dodrio:
        body.sphere((0.0, -0.02, body_cz + 0.16), 0.18, 0.16, 0.08, "dark", segs=12, rings=5)
        body.tag = "tail"
        for ang in (-0.48, 0.0, 0.48):
            p0 = (math.sin(ang) * 0.06, 0.22, body_cz + 0.02)
            p1 = (math.sin(ang) * 0.16, 0.38, body_cz + 0.10)
            p2 = (math.sin(ang) * 0.26, 0.52, body_cz + 0.20)
            curved_blade(body, p0, p1, p2, 0.085, 0.105, 0.024, "wing", "main", up_hint=Vector((0.0, 0.5, 0.85)))

    neck_color = "main"
    if is_dodrio:
        neck_specs = [
            ("head", (0.0, -0.04, body_cz + 0.16), head_c, (0.0, -0.05, 0.78)),
            ("arm_l", (0.09, -0.05, body_cz + 0.14), (0.22, -0.08, 0.82), (0.18, -0.09, 0.68)),
            ("arm_r", (-0.09, -0.05, body_cz + 0.14), (-0.22, -0.08, 0.82), (-0.18, -0.09, 0.68)),
        ]
    else:
        neck_specs = [
            ("head", (0.07, -0.04, 0.46), head_c, (0.13, -0.08, 0.63)),
            ("arm_l", (-0.07, -0.04, 0.46), (-0.155, -0.06, 0.78), (-0.13, -0.08, 0.63)),
        ]
    for n_tag, base_n, hc, mid_n in neck_specs:
        body.tag = n_tag
        top_n = (hc[0], hc[1] + 0.01, hc[2] - 0.05)
        catmull_tube(body, [base_n, mid_n, top_n], [(0.052, 0.052), (0.040, 0.040), (0.044, 0.044)], segs=8, samples=2, pal_fn=neck_color, cap_start=neck_color, cap_end=neck_color)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.12 * side
        body.sphere((lx * 0.9, 0.0, hip_z + 0.03), 0.068, 0.072, 0.076, "main", segs=8, rings=5)
        body.limb([((lx, 0.0, hip_z), 0.046, 0.046), ((lx, 0.02, 0.14), 0.026, 0.026), ((lx, -0.01, 0.03), 0.024, 0.024)], "hi", segs=7, cap_start="hi", cap_end="hi")
        arched_paw(body, lx, -0.045, 0.0, 0.095, 0.135, 0.038, "hi", pal_claw="claw", claw_count=3)

    if is_dodrio:
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, 0.50)),
            ("Head", "Body", (0.0, -0.04, 0.50), (0.0, -0.04, 1.06)),
            ("Tail", "Body", (0.0, 0.18, 0.36), (0.0, 0.44, 0.48)),
            ("Arm.L", "Body", (0.09, -0.05, 0.48), (0.22, -0.08, 0.94)),
            ("Arm.R", "Body", (-0.09, -0.05, 0.48), (-0.22, -0.08, 0.94)),
            ("Leg.L", "Root", (0.12, 0.0, hip_z), (0.12, -0.04, 0.02)),
            ("Leg.R", "Root", (-0.12, 0.0, hip_z), (-0.12, -0.04, 0.02)),
        ]
    else:
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, 0.46)),
            ("Head", "Body", (0.07, -0.04, 0.46), (0.155, -0.06, 0.90)),
            ("Tail", "Body", (0.0, 0.18, 0.34), (0.0, 0.36, 0.38)),
            ("Arm.L", "Body", (-0.07, -0.04, 0.46), (-0.155, -0.06, 0.90)),
            ("Arm.R", "Body", (-0.12, 0.0, 0.36), (-0.22, 0.0, 0.34)),
            ("Leg.L", "Root", (0.12, 0.0, hip_z), (0.12, -0.04, 0.02)),
            ("Leg.R", "Root", (-0.12, 0.0, hip_z), (-0.12, -0.04, 0.02)),
        ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="dodo", face_target=(0.0, -0.05, 0.86 if is_dodrio else 0.78))


def build_magnemite_late(spec: dict):
    c = (0.0, -0.02, 0.48)
    r = 0.21
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"steel_dk": "#64748b"},
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=(0.80, 0.80),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_protrude=0.009,
    )
    body.tag = "body"
    with mat_slot(body, "metal"):
        body.sphere(c, r, r, r, "main", segs=16, rings=10)
    cross_screw(body, (0.0, -0.02, c[2] + r * 0.88), (0.0, -0.02, c[2] + r + 0.06), 0.054, "horn")
    for sx_s in (-0.09, 0.09):
        cross_screw(body, (sx_s, -0.10, c[2] - r * 0.72), (sx_s * 1.3, -0.14, c[2] - r - 0.02), 0.036, "horn")

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        horseshoe_magnet(body, (c[0] + (r + 0.05) * side, c[1], c[2] + 0.02), side, 1.05, "horn", "hi", "dark")

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, c[2])),
        ("Body", "Root", (0.0, -0.02, c[2]), (0.0, -0.02, c[2] + 0.24)),
        ("Head", "Body", (0.0, -0.05, c[2]), (0.0, -0.05, c[2] + 0.20)),
        ("Tail", "Body", (0.0, 0.16, c[2]), (0.0, 0.34, c[2])),
        ("Arm.L", "Body", (r, -0.02, c[2]), (r + 0.18, -0.02, c[2] + 0.04)),
        ("Arm.R", "Body", (-r, -0.02, c[2]), (-r - 0.18, -0.02, c[2] + 0.04)),
        ("Leg.L", "Root", (0.12, 0.0, 0.22), (0.12, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.22), (-0.12, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=c)


def build_magneton_late(spec: dict):
    # Tall triangular 3-sphere cluster (1 top crown + 2 bottom side-by-side)
    c_top = (0.0, -0.04, 0.68)
    c_l = (0.20, -0.02, 0.34)
    c_r = (-0.20, -0.02, 0.34)
    r_top = 0.20
    r_sub = 0.185
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"steel_dk": "#475569"},
        face_mode="flush",
        flush_c=c_top,
        flush_r=(r_top, r_top, r_top),
        flush_scale=(0.80, 0.80),
        flush_tag="body",
        flush_rim="steel_dk",
        flush_protrude=0.009,
        extra_flush_heads=[
            ("leg_l", c_l, (r_sub, r_sub, r_sub), (0.78, 0.78), "steel_dk", 0.009),
            ("leg_r", c_r, (r_sub, r_sub, r_sub), (0.78, 0.78), "steel_dk", 0.009),
        ],
    )
    with mat_slot(body, "metal"):
        body.tag = "body"
        body.sphere(c_top, r_top, r_top, r_top, "main", segs=16, rings=10)
        # Structural steel links joining the 3 units cleanly
        body.limb([(c_top, 0.07, 0.07), (c_l, 0.07, 0.07)], "steel_dk", segs=8)
        body.limb([(c_top, 0.07, 0.07), (c_r, 0.07, 0.07)], "steel_dk", segs=8)
        body.limb([(c_l, 0.06, 0.06), (c_r, 0.06, 0.06)], "steel_dk", segs=8)
        body.tag = "leg_l"
        body.sphere(c_l, r_sub, r_sub, r_sub, "main", segs=14, rings=9)
        body.tag = "leg_r"
        body.sphere(c_r, r_sub, r_sub, r_sub, "main", segs=14, rings=9)

    body.tag = "body"
    cross_screw(body, (0.0, -0.04, c_top[2] + r_top * 0.88), (0.0, -0.04, c_top[2] + r_top + 0.065), 0.056, "horn")
    for tag, ctr, r_u, side_s in (("arm_l", c_top, r_top, 1), ("arm_r", c_top, r_top, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_u + 0.04) * side_s, ctr[1], ctr[2] + 0.02), side_s, 1.0, "horn", "hi", "dark")

    # Outer magnets & screws on the 2 lower spheres
    for tag, ctr, side_s in (("leg_l", c_l, 1), ("leg_r", c_r, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_sub + 0.04) * side_s, ctr[1], ctr[2] - 0.02), side_s, 0.96, "horn", "hi", "dark", pitch_deg=-18 * side_s)
        horseshoe_magnet(body, (ctr[0], ctr[1] + 0.04, ctr[2] - r_sub - 0.02), side_s, 0.82, "horn", "hi", "dark", pitch_deg=65)
        cross_screw(body, (ctr[0] + 0.08 * side_s, ctr[1] - 0.04, ctr[2] + r_sub * 0.72), (ctr[0] + 0.14 * side_s, ctr[1] - 0.06, ctr[2] + r_sub + 0.04), 0.040, "horn")

    bones = [
        ("Root", None, (0.0, -0.02, 0.14), (0.0, -0.02, 0.44)),
        ("Body", "Root", (0.0, -0.02, 0.44), c_top),
        ("Head", "Body", c_top, (0.0, -0.04, c_top[2] + 0.22)),
        ("Tail", "Body", (0.0, 0.16, 0.50), (0.0, 0.34, 0.50)),
        ("Arm.L", "Body", (r_top, -0.04, c_top[2]), (r_top + 0.18, -0.04, c_top[2] + 0.04)),
        ("Arm.R", "Body", (-r_top, -0.04, c_top[2]), (-r_top - 0.18, -0.04, c_top[2] + 0.04)),
        ("Leg.L", "Body", c_l, (c_l[0], c_l[1], c_l[2] + 0.18)),
        ("Leg.R", "Body", c_r, (c_r[0], c_r[1], c_r[2] + 0.18)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.06, 0.50))


# ======================================================================================
# SECTION B: Marine, Fossils, Bivalves, Seals & Sludge (18 species)
# ======================================================================================
def build_ammonite_late(spec: dict):
    is_omastar = spec["id"] == "omastarjoe"
    head_c = (0.0, -0.22, 0.27) if is_omastar else (0.0, -0.20, 0.25)
    head_r = (0.145, 0.135, 0.118)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"shell": "#e2d6b6", "ridge": "#a88a5e"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # HUGE creamy-beige ridged spiral ammonite shell (~70% of volume) perched low OVER/behind tucked head
    body.tag = "body"
    sh_c = (0.0, 0.11, 0.44 if is_omastar else 0.40)
    spiral_ammonite_shell(
        body,
        sh_c,
        radius=0.37 if is_omastar else 0.34,
        pal_shell="hi",
        pal_ridge="dark",
        spikes=7 if is_omastar else 0,
        pal_spike="horn",
    )
    # Organic blue collar/mantle linking tucked head cleanly under the shell lip
    body.sphere((0.0, -0.10, 0.22), 0.19, 0.17, 0.12, "main", segs=12, rings=6)
    if is_omastar:
        # Ivory jaw-beak detail cleanly below Joe's chin/smile
        body.tag = "head"
        with mat_slot(body, "gloss"):
            body.sphere((0.0, head_c[1] - 0.105, head_c[2] - 0.088), 0.056, 0.042, 0.036, "horn", segs=8, rings=5)
            body.box((0.0, head_c[1] - 0.132, head_c[2] - 0.088), 0.052, 0.018, 0.014, "dark")

    # 10 wiggly sky-blue tentacles (2 raised upper flanking tentacles + 4 side waving + 4 grounded)
    tent_specs = [
        ("arm_l", (0.14, -0.22, 0.25), (0.26, -0.26, 0.34), (0.24, -0.24, 0.47)),
        ("arm_r", (-0.14, -0.22, 0.25), (-0.26, -0.26, 0.34), (-0.24, -0.24, 0.47)),
        ("arm_l", (0.16, -0.18, 0.18), (0.31, -0.27, 0.12), (0.41, -0.34, 0.18)),
        ("arm_l", (0.18, -0.05, 0.16), (0.34, -0.08, 0.08), (0.42, -0.12, 0.14)),
        ("arm_r", (-0.16, -0.18, 0.18), (-0.31, -0.27, 0.12), (-0.41, -0.34, 0.18)),
        ("arm_r", (-0.18, -0.05, 0.16), (-0.34, -0.08, 0.08), (-0.42, -0.12, 0.14)),
        ("leg_l", (0.09, -0.18, 0.14), (0.13, -0.30, 0.03), (0.14, -0.38, 0.07)),
        ("leg_l", (0.15, 0.08, 0.14), (0.27, 0.15, 0.03), (0.35, 0.22, 0.07)),
        ("leg_r", (-0.09, -0.18, 0.14), (-0.13, -0.30, 0.03), (-0.14, -0.38, 0.07)),
        ("leg_r", (-0.15, 0.08, 0.14), (-0.27, 0.15, 0.03), (-0.35, 0.22, 0.07)),
    ]
    for t_tag, p0, p1, p2 in tent_specs:
        body.tag = t_tag
        catmull_tube(body, [p0, p1, p2], [(0.042, 0.038), (0.030, 0.028), (0.012, 0.012)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.24)),
        ("Body", "Root", (0.0, 0.0, 0.24), (0.0, 0.08, 0.56)),
        ("Head", "Body", (0.0, -0.14, 0.25), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.42), (0.0, 0.48, 0.52)),
        ("Arm.L", "Body", (0.16, -0.14, 0.20), (0.38, -0.28, 0.22)),
        ("Arm.R", "Body", (-0.16, -0.14, 0.20), (-0.38, -0.28, 0.22)),
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.20, -0.16, 0.04)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.20, -0.16, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_kabuto_late(spec: dict):
    flush_c = (0.0, -0.20, 0.20)
    flush_r = (0.22, 0.18, 0.15)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.72),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.009,
    )
    # Domed chestnut-brown horseshoe-crab carapace
    body.tag = "body"
    body_r = 0.26
    rim_z = 0.085
    peak_z = 0.47
    segs = 16
    shell_sec = core.Sec(
        [
            (rim_z, 0.03, body_r * 1.50, body_r * 1.38, body_r * 1.50),
            (rim_z + 0.12, 0.02, body_r * 1.42, body_r * 1.32, body_r * 1.42),
            (rim_z + 0.24, 0.02, body_r * 1.12, body_r * 1.06, body_r * 1.14),
            (rim_z + 0.33, 0.03, body_r * 0.62, body_r * 0.66, body_r * 0.72),
            (peak_z, 0.04, 0.06, 0.07, 0.07),
        ],
        pf=0.95,
        pb=1.0,
    )
    z_bay = 0.285

    def _kab_ring(sec_o, zv):
        ring = sec_o.ring(zv, segs)
        if zv < z_bay:
            out = []
            for idx, pt in enumerate(ring):
                th = -math.pi / 2 + 2.0 * math.pi * idx / segs
                fa = max(0.0, (-math.sin(th) - 0.20) / 0.80)
                if fa > 0.0:
                    pt = Vector((pt.x, pt.y, max(pt.z, zv + (z_bay - zv) * (fa ** 0.75))))
                out.append(pt)
            return out
        return ring

    with mat_slot(body, "gloss"):
        body.loft([_kab_ring(shell_sec, z) for z in shell_sec.z], "main", cap_start="dark", cap_end="main")
        # Dorsal center keel & glowing amber eyes on carapace
        body.limb([((0.0, -0.18, z_bay + 0.06), 0.022, 0.018), ((0.0, 0.04, peak_z + 0.006), 0.028, 0.022), ((0.0, body_r * 1.24, rim_z + 0.06), 0.022, 0.020)], "dark", segs=7)
        for side in (1, -1):
            body.sphere((0.14 * side, -0.12, peak_z - 0.055), 0.028, 0.030, 0.020, "hi", segs=8, rings=5)

    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.05, rim_z + 0.02), body_r * 1.24, body_r * 1.16, 0.08, "dark", segs=12, rings=5)
        body.tag = "head"
        body.sphere((flush_c[0], flush_c[1] + 0.01, flush_c[2]), flush_r[0], flush_r[1], flush_r[2], "dark", segs=14, rings=8)

    for tag, lx, ly, side in (("arm_l", 0.22, -0.12, 1), ("arm_r", 0.22, -0.12, -1), ("leg_l", 0.24, 0.14, 1), ("leg_r", 0.24, 0.14, -1)):
        body.tag = tag
        cx = lx * side
        body.limb([((cx * 0.80, ly, rim_z), 0.024, 0.024), ((cx, ly - 0.04, 0.045), 0.020, 0.020), ((cx * 1.02, ly - 0.09, 0.012), 0.011, 0.010)], "dark", segs=7, cap_start="dark", cap_end="horn")

    bones = [
        ("Root", None, (0.0, 0.02, 0.06), (0.0, 0.02, 0.14)),
        ("Body", "Root", (0.0, 0.02, 0.14), (0.0, -0.10, 0.28)),
        ("Head", "Body", (0.0, -0.16, 0.18), (0.0, -0.20, 0.34)),
        ("Tail", "Body", (0.0, 0.20, 0.14), (0.0, 0.36, 0.12)),
        ("Arm.L", "Root", (0.20, -0.12, 0.08), (0.22, -0.20, 0.02)),
        ("Arm.R", "Root", (-0.20, -0.12, 0.08), (-0.22, -0.20, 0.02)),
        ("Leg.L", "Root", (0.22, 0.14, 0.08), (0.24, 0.06, 0.02)),
        ("Leg.R", "Root", (-0.22, 0.14, 0.08), (-0.24, 0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=flush_c)


def build_kabutops_late(spec: dict):
    head_c = (0.0, -0.11, 0.85)
    head_r = (0.155, 0.145, 0.118)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"scythe": "#f3edd8", "claw": "#f3edd8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # Wide flat semicircular scythe-headed brown fossil shield crest sweeping cleanly above/behind Joe's face
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.bevel_plate(
            [
                (-0.37, head_c[1] + 0.16, head_c[2] + 0.14),
                (-0.22, head_c[1] - 0.06, head_c[2] + 0.065),
                (0.0, head_c[1] - 0.16, head_c[2] + 0.052),
                (0.22, head_c[1] - 0.06, head_c[2] + 0.065),
                (0.37, head_c[1] + 0.16, head_c[2] + 0.14),
                (0.22, head_c[1] + 0.24, head_c[2] + 0.19),
                (0.0, head_c[1] + 0.16, head_c[2] + 0.21),
                (-0.22, head_c[1] + 0.24, head_c[2] + 0.19),
            ],
            (0.0, 0.02, 0.044),
            "main",
            "main",
            "dark",
            bevel=0.20,
        )
        # Central raised crest keel + two swept-back crescent wing tips
        body.sphere((0.0, head_c[1] + 0.02, head_c[2] + 0.105), 0.14, 0.17, 0.075, "main", segs=10, rings=5)
        for side in (1, -1):
            curved_blade(
                body,
                (0.16 * side, head_c[1] - 0.02, head_c[2] + 0.07),
                (0.29 * side, head_c[1] + 0.12, head_c[2] + 0.13),
                (0.38 * side, head_c[1] + 0.28, head_c[2] + 0.19),
                0.085,
                0.095,
                0.028,
                "main",
                "dark",
                up_hint=Vector((0, 0, 1)),
            )

    # Hunched predatory segmented chitin torso + cream chest plates
    body.tag = "body"
    hip_z, top_z = 0.28, 0.72
    segs = 12
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.06, 0.14, 0.13, 0.15),
            (hip_z + 0.12, 0.03, 0.12, 0.11, 0.13),
            (hip_z + 0.28, -0.02, 0.21, 0.17, 0.18),
            (top_z - 0.06, -0.06, 0.18, 0.15, 0.16),
            (top_z, -0.09, 0.10, 0.09, 0.10),
        ],
        pf=0.88,
        pb=1.0,
    )
    front_i = {0, 1, 11}
    body.loft([torso.ring(z, segs) for z in torso.z], lambda k, i: "hi" if (i in front_i and k >= 1) else "main", cap_start="dark", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.10, 0.09, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)
    with mat_slot(body, "gloss"):
        body.sphere((0.0, 0.08, 0.54), 0.18, 0.12, 0.19, "main", segs=12, rings=7)
        for sz in (0.44, 0.54, 0.64):
            body.cone((0.0, 0.16, sz), (0.0, 0.27, sz + 0.07), 0.028, "dark", segs=6)

    # Twin deadly curved razor ivory scythe forearms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.18 * side, -0.03, 0.64))
        el = Vector((0.30 * side, -0.09, 0.54))
        wr = Vector((0.28 * side, -0.23, 0.58))
        body.sphere(sh, 0.048, 0.048, 0.046, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.042, 0.040), (0.036, 0.034), (0.032, 0.030)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="dark")
        with mat_slot(body, "gloss"):
            curved_blade(body, wr, wr + Vector((0.03 * side, -0.18, -0.06)), wr + Vector((-0.02 * side, -0.34, -0.32)), 0.056, 0.076, 0.024, "scythe", "horn", up_hint=Vector((side, 0, 0)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.13, hip_z, 0.052, 0.034, "main", "dark", pal_claw="horn", claw_count=2, foot_size=(0.095, 0.145, 0.046))

    body.tag = "tail"
    catmull_tube(body, [(0.0, 0.14, 0.30), (0.0, 0.34, 0.27), (0.0, 0.54, 0.32)], [(0.056, 0.052), (0.038, 0.036), (0.010, 0.010)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="dark")

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.14, 0.30), (0.0, 0.54, 0.32)),
        ("Arm.L", "Body", (0.18, -0.03, 0.64), (0.28, -0.23, 0.58)),
        ("Arm.R", "Body", (-0.18, -0.03, 0.64), (-0.28, -0.23, 0.58)),
        ("Leg.L", "Root", (0.13, 0.0, hip_z), (0.13, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.0, hip_z), (-0.13, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_crab_late(spec: dict):
    is_kingler = spec["id"] == "kinglerjoe"
    rx = 0.35 if is_kingler else 0.29
    ry = 0.24 if is_kingler else 0.20
    rz = 0.19 if is_kingler else 0.16
    cz = 0.34 if is_kingler else 0.29
    flush_c = (0.0, -ry * 0.12, cz)
    flush_r = (rx * 0.96, ry * 0.94, rz * 0.94)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"shell": "#e86c36"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.72),
        flush_tag="head",
        flush_rim="hi",
        flush_protrude=0.011,
    )
    # Chunky spiky broad orange-and-cream crab carapace (width >> height)
    body.tag = "body"
    with mat_slot(body, "gloss"):
        crab_sec = core.Sec(
            [
                (cz - rz * 0.92, 0.0, rx * 0.76, ry * 0.76, ry * 0.80),
                (cz - rz * 0.20, -0.01, rx * 1.05, ry * 1.02, ry * 1.04),
                (cz + rz * 0.22, -0.01, rx * 1.00, ry * 0.96, ry * 1.00),
                (cz + rz * 0.72, 0.01, rx * 0.68, ry * 0.66, ry * 0.70),
                (cz + rz * 0.98, 0.02, rx * 0.24, ry * 0.24, ry * 0.26),
            ],
            pf=0.92,
            pb=1.0,
        )
        body.loft([crab_sec.ring(z, 14) for z in crab_sec.z], lambda k, _i: "hi" if k == 0 else "main", cap_start="hi", cap_end="main")
        # Carapace lateral spiky horns on both Krabby & Kingler + 5-point crown on Kingler
        for side in (1, -1):
            body.cone((rx * 0.92 * side, 0.0, cz + 0.02), ((rx + 0.10) * side, 0.04, cz + 0.08), 0.042, "main", segs=6)
            body.cone((rx * 0.78 * side, 0.08, cz + 0.06), ((rx + 0.06) * side, 0.14, cz + 0.12), 0.036, "main", segs=6)
        if is_kingler:
            body.tag = "head"
            for ang_deg, h_sp in ((-40, 0.13), (-20, 0.16), (0, 0.20), (20, 0.16), (40, 0.13)):
                a = math.radians(ang_deg)
                body.cone((math.sin(a) * 0.16, -0.05, cz + rz * 0.72), (math.sin(a) * 0.25, -0.01, cz + rz * 0.72 + h_sp), 0.042, "main", segs=6)

    # 4 splayed articulated crab legs grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        for y_off, tip_y in ((-0.08, -0.15), (0.10, 0.16)):
            p0 = (rx * 0.88 * side, y_off, cz - 0.03)
            p1 = ((rx + 0.16) * side, y_off + tip_y * 0.4, cz + 0.05)
            p2 = ((rx + 0.24) * side, y_off + tip_y, 0.010)
            body.limb([(p0, 0.032, 0.032), (p1, 0.028, 0.028), (p2, 0.010, 0.010)], "main", segs=7, cap_start="main", cap_end="dark")
            body.sphere(p1, 0.032, 0.032, 0.032, "main", segs=7, rings=5)

    # Raised muscular arm stalks + bold curved pincer claws (Kingler gets COLOSSAL asymmetric left crusher claw!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sc = 1.92 if (is_kingler and side == 1) else (0.88 if is_kingler else 1.05)
        sh = Vector((rx * 0.84 * side, -0.02, cz + 0.03))
        el = Vector(((rx + 0.15) * side, -0.08, cz + 0.12))
        wr = Vector(((rx + 0.18) * side, -0.18, cz + 0.24 * min(1.45, sc)))
        catmull_tube(body, [sh, el, wr], [(0.036, 0.036), (0.034, 0.034), (0.044 * sc, 0.042 * sc)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        with mat_slot(body, "gloss"):
            body.sphere(wr + Vector((0.0, -0.03, 0.06 * sc)), 0.074 * sc, 0.066 * sc, 0.090 * sc, "main", segs=10, rings=6)
            for j_s, j_len in ((1, 0.15 * sc), (-1, 0.115 * sc)):
                jb = wr + Vector((0.026 * j_s * side, -0.05, 0.10 * sc))
                jm = jb + Vector((0.038 * j_s * side, -0.06, j_len * 0.55))
                jt = jb + Vector((-0.018 * j_s * side, -0.09, j_len))
                curved_blade(body, jb, jm, jt, 0.056 * sc, 0.064 * sc, 0.038 * sc, "main", "hi", up_hint=Vector((0, -1, 0)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.84, -0.02, cz + 0.03), (rx + 0.22, -0.20, cz + 0.36)),
        ("Arm.R", "Body", (-rx * 0.84, -0.02, cz + 0.03), (-rx - 0.22, -0.20, cz + 0.30)),
        ("Leg.L", "Root", (rx * 0.88, 0.0, cz - 0.03), (rx + 0.24, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.88, 0.0, cz - 0.03), (-rx - 0.24, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


def build_seahorse_late(spec: dict):
    is_seadra = spec["id"] == "seadrajoe"
    head_c = (0.0, -0.08, 0.66 if is_seadra else 0.60)
    head_r = (0.142, 0.136, 0.120) if is_seadra else (0.136, 0.130, 0.116)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="hi",
        sculpt_scale=(0.76, 0.72),
    )
    # Long tubular seahorse snout cleanly below Joe's chin + ear fins + Seadra crown spikes
    body.tag = "head"
    snout_b = (0.0, head_c[1] - head_r[1] * 0.65, head_c[2] - head_r[2] * 0.62)
    snout_m = (0.0, head_c[1] - head_r[1] * 1.15, head_c[2] - head_r[2] * 0.72)
    snout_t = (0.0, head_c[1] - head_r[1] * 1.85, head_c[2] - head_r[2] * 0.82)
    catmull_tube(body, [snout_b, snout_m, snout_t], [(0.042, 0.038), (0.026, 0.026), (0.032, 0.032)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="dark")

    for side in (1, -1):
        for dz_f in ((0.05, 0.0, -0.04) if is_seadra else (0.0,)):
            curved_blade(
                body,
                (0.11 * side, head_c[1] + 0.03, head_c[2] + dz_f),
                (0.22 * side, head_c[1] + 0.08, head_c[2] + dz_f + 0.03),
                (0.30 * side, head_c[1] + 0.15, head_c[2] + dz_f + 0.05),
                0.044,
                0.056,
                0.015,
                "hi",
                "main",
                up_hint=Vector((0.0, 0.88, 0.42)),
            )
    if is_seadra:
        for ang_deg in (-34, 0, 34):
            a = math.radians(ang_deg)
            body.cone((math.sin(a) * 0.06, head_c[1] + 0.04, head_c[2] + head_r[2] * 0.76), (math.sin(a) * 0.13, head_c[1] + 0.14, head_c[2] + head_r[2] * 0.76 + 0.16), 0.028, "dark", segs=6)

    # True S-curved seahorse torso + tightly coiled spiral tail + puffed segmented cream belly
    ctrl = [
        (0.0, -0.07, head_c[2] - 0.09),
        (0.0, -0.01, 0.43),
        (0.0, 0.01, 0.29),
        (0.0, 0.09, 0.16),
        (0.0, 0.23, 0.10),
        (0.0, 0.35, 0.16),
        (0.0, 0.33, 0.27),
        (0.0, 0.22, 0.29),
        (0.0, 0.20, 0.21),
    ]
    rads = [0.074, 0.118, 0.145, 0.112, 0.072, 0.050, 0.036, 0.024, 0.016]
    if is_seadra:
        rads = [r * 1.12 for r in rads]

    def sh_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if center.z > 0.18 and nrm.y < -0.32:
            return "dark" if (k % 3 == 0 and nrm.y < -0.80) else "hi"
        return "main"

    catmull_tube(
        body,
        ctrl,
        rads,
        segs=12,
        samples=3,
        tag_fn=lambda t: "tail" if t > 0.52 else "body",
        cap_start="main",
        cap_end="main",
        pal_pos_fn=sh_pal,
        up_hint=Vector((1, 0, 0)),
    )
    # Puffed segmented cream belly ribs along chest S-curve
    body.tag = "body"
    for bz, by, brx in ((0.44, -0.075, 0.090), (0.35, -0.095, 0.112), (0.26, -0.085, 0.104)):
        body.sphere((0.0, by, bz), brx, 0.032, 0.030, "hi", segs=10, rings=5)

    # Dorsal wing-fin (wide fanned fin on Horsea; twin spiky wing-fins on Seadra)
    if is_seadra:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            for dz_s, len_s in ((0.09, 0.24), (0.0, 0.28), (-0.08, 0.22)):
                curved_blade(
                    body,
                    (0.07 * side, 0.11, 0.38 + dz_s),
                    (0.20 * side, 0.22, 0.42 + dz_s * 1.2),
                    (0.32 * side, 0.32, 0.46 + dz_s * 1.4),
                    0.046,
                    0.064,
                    0.016,
                    "hi",
                    "dark",
                    up_hint=Vector((0.0, 0.88, 0.42)),
                )
    else:
        body.tag = "tail"
        for dz_s, dy_s in ((0.07, 0.18), (0.0, 0.21), (-0.07, 0.17)):
            curved_blade(body, (0.0, 0.12, 0.36 + dz_s), (0.0, 0.24, 0.39 + dz_s), (0.0, 0.31 + dy_s * 0.4, 0.41 + dz_s), 0.046, 0.058, 0.016, "hi", "dark", up_hint=Vector((1, 0, 0)))

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.06, head_c[2] - 0.09)),
        ("Head", "Body", (0.0, -0.06, head_c[2] - 0.09), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.09, 0.16), (0.0, 0.35, 0.20)),
        ("Arm.L", "Body", (0.10, 0.10, 0.38), (0.30, 0.26, 0.44)),
        ("Arm.R", "Body", (-0.10, 0.10, 0.38), (-0.30, 0.26, 0.44)),
        ("Leg.L", "Root", (0.10, 0.0, 0.20), (0.10, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.20), (-0.10, 0.0, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_koi_late(spec: dict):
    is_seaking = spec["id"] == "seakingjoe"
    head_c = (0.0, -0.22, 0.48)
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
    # Ivory forehead horn
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.cone((0.0, head_c[1] - 0.02, head_c[2] + head_r[2] * 0.76), (0.0, head_c[1] - 0.10, head_c[2] + head_r[2] * 0.76 + (0.18 if is_seaking else 0.14)), 0.034 if is_seaking else 0.028, "horn", segs=7)

    # Streamlined plump koi torso
    body.tag = "body"
    r_b = 0.23 if is_seaking else 0.21
    ctrl_fish = [(0.0, -0.21, 0.48), (0.0, -0.02, 0.45), (0.0, 0.18, 0.43), (0.0, 0.36, 0.42)]
    rads_fish = [(0.145, 0.135), (r_b, r_b * 1.04), (r_b * 0.76, r_b * 0.84), (0.06, 0.08)]

    def koi_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if is_seaking:
            if abs(center.y) < 0.10 and nrm.z > 0.22:
                return "dark"
            if nrm.z < -0.38:
                return "hi"
            return "main"
        if nrm.z > 0.30 or (center.y > 0.06 and nrm.z > 0.0):
            return "dark"
        return "main"

    catmull_tube(body, ctrl_fish, rads_fish, segs=12, samples=2, cap_start="main", cap_end="dark", pal_pos_fn=koi_pal, up_hint=Vector((0, 0, 1)))

    # Tall scalloped dorsal fin
    fin_top = "dark" if not is_seaking else "hi"
    fin_trim = "main" if not is_seaking else "dark"
    for dy, dz in ((-0.02, 0.16), (0.08, 0.21), (0.18, 0.17)):
        curved_blade(body, (0.0, 0.02 + dy * 0.5, 0.58), (0.0, 0.08 + dy, 0.70 + dz * 0.4), (0.0, 0.16 + dy, 0.70 + dz), 0.060, 0.078, 0.016, fin_top, fin_trim, up_hint=Vector((1, 0, 0)))

    # Huge sweeping ruffled veil pectoral fins
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((r_b * 0.82 * side, -0.05, 0.42))
        for f_dz, f_dy, f_len in ((0.04, 0.04, 0.30), (-0.02, 0.08, 0.32), (-0.08, 0.12, 0.26)):
            curved_blade(
                body,
                sh,
                sh + Vector((f_len * 0.55 * side, f_dy * 0.6, f_dz - 0.04)),
                sh + Vector((f_len * side, f_dy + 0.08, f_dz - 0.08)),
                0.066,
                0.090,
                0.016,
                fin_top,
                fin_trim,
                up_hint=Vector((0.0, 0.88, 0.42)),
            )

    # HUGE billowing multi-lobed princess koi veil tail
    body.tag = "tail"
    t_b = Vector((0.0, 0.35, 0.42))
    for dx_l, dz_l, len_l, w_l in ((0.11, 0.20, 0.42, 0.13), (-0.11, 0.20, 0.42, 0.13), (0.13, -0.14, 0.36, 0.12), (-0.13, -0.14, 0.36, 0.12), (0.0, 0.02, 0.32, 0.10)):
        curved_blade(body, t_b, t_b + Vector((dx_l * 0.6, len_l * 0.55, dz_l * 0.55)), t_b + Vector((dx_l * 1.25, len_l, dz_l * 1.2)), w_l * 0.78, w_l * 1.08, 0.016, fin_top, fin_trim, up_hint=Vector((0, 0, 1)))

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, 0.44)),
        ("Body", "Root", (0.0, 0.02, 0.44), (0.0, -0.16, 0.47)),
        ("Head", "Body", (0.0, -0.16, 0.47), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.34, 0.42), (0.0, 0.72, 0.44)),
        ("Arm.L", "Body", (r_b * 0.84, -0.05, 0.42), (r_b + 0.30, 0.06, 0.36)),
        ("Arm.R", "Body", (-r_b * 0.84, -0.05, 0.42), (-r_b - 0.30, 0.06, 0.36)),
        ("Leg.L", "Root", (0.12, 0.04, 0.26), (0.14, 0.04, 0.06)),
        ("Leg.R", "Root", (-0.12, 0.04, 0.26), (-0.14, 0.04, 0.06)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_starfish_late(spec: dict):
    is_starmie = spec["id"] == "starmiejoe"
    cz = 0.48
    flush_c = (0.0, -0.035, cz)
    flush_r = (0.175, 0.145, 0.175)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"gem": "#c4243e", "layer2": "#542a8c"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.86, 0.86),
        flush_tag="body",
        flush_rim="hi",
        flush_rim_width=0.022,
        flush_protrude=0.014,
    )
    _register_fx("star_gem", "Body", (0.0, -0.14, cz), (0.0, -0.24, cz))

    body.tag = "body"
    bevel_star(body, (0.0, 0.04, cz), 0.50 if is_starmie else 0.48, 0.21, 0.14, 5, 0.0, "main", "main", "hi")
    if is_starmie:
        body.tag = "tail"
        bevel_star(body, (0.0, 0.13, cz), 0.47, 0.20, 0.12, 5, 36.0, "layer2", "layer2", "main")

    body.tag = "body"
    with mat_slot(body, "metal"):
        body.sphere((0.0, -0.02, cz), 0.185, 0.145, 0.185, "hi", segs=12, rings=8)
        bezel_f = [Vector((0.175 * math.cos(2 * math.pi * i / 8), -0.080, cz + 0.175 * math.sin(2 * math.pi * i / 8))) for i in range(8)]
        bezel_b = [Vector((0.215 * math.cos(2 * math.pi * i / 8), 0.015, cz + 0.215 * math.sin(2 * math.pi * i / 8))) for i in range(8)]
        body.loft([bezel_f, bezel_b], "hi", closed=True)
    with mat_slot(body, "emissive"):
        body.tag = "fx_a"
        body.sphere((0.0, -0.10, cz - 0.18), 0.036, 0.030, 0.036, "gem", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, cz)),
        ("Body", "Root", (0.0, 0.04, cz), (0.0, 0.04, cz + 0.26)),
        ("Head", "Body", (0.0, 0.04, cz + 0.14), (0.0, 0.04, cz + 0.42)),
        ("Tail", "Body", (0.0, 0.12, cz), (0.0, 0.30, cz)),
        ("Arm.L", "Body", (0.14, 0.04, cz + 0.04), (0.42, 0.04, cz + 0.12)),
        ("Arm.R", "Body", (-0.14, 0.04, cz + 0.04), (-0.42, 0.04, cz + 0.12)),
        ("Leg.L", "Body", (0.08, 0.04, cz - 0.10), (0.26, 0.04, cz - 0.36)),
        ("Leg.R", "Body", (-0.08, 0.04, cz - 0.10), (-0.26, 0.04, cz - 0.36)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="starfish", face_target=(0.0, -0.12, cz))


def build_bivalve_late(spec: dict):
    is_cloyster = spec["id"] == "cloysterjoe"
    cz = 0.50 if is_cloyster else 0.44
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
        flush_protrude=0.011,
    )
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.sphere(flush_c, pearl_r, pearl_r, pearl_r, "dark", segs=16, rings=10)

    if is_cloyster:
        # GIGANTIC jagged layered armored purple bivalve outer shell + ridged dark inner mantle + prominent sharp curved white spikes
        with mat_slot(body, "gloss"):
            body.tag = "head"
            # Forehead pale ivory/silver horn jutting forward-up over Joe's brow
            body.cone((0.0, flush_c[1] - 0.06, cz + pearl_r * 0.82), (0.0, flush_c[1] - 0.24, cz + pearl_r + 0.24), 0.055, "horn", segs=8)

            # Rear armored hinge carapace behind the inner pearl
            body.tag = "body"
            body.sphere((0.0, 0.18, cz), 0.24, 0.18, 0.34, "main", segs=12, rings=7)

            for side, tag in ((1, "arm_l"), (-1, "arm_r")):
                body.tag = tag
                # Dark ridged inner wavy mantle lining framing the pearl
                mantle_pts = [
                    (0.06 * side, 0.08, cz + 0.34),
                    (0.24 * side, -0.02, cz + 0.26),
                    (0.31 * side, -0.06, cz + 0.10),
                    (0.29 * side, -0.05, cz - 0.10),
                    (0.22 * side, -0.01, cz - 0.26),
                    (0.05 * side, 0.08, cz - 0.35),
                    (0.10 * side, 0.18, cz - 0.18),
                    (0.12 * side, 0.20, cz + 0.18),
                ]
                body.bevel_plate(mantle_pts, (0.036 * side, 0.02, 0.0), "dark", "dark", "hi", bevel=0.22)

                # Giant flared layered armored purple bivalve outer shell wing
                outer_pts = [
                    (0.09 * side, 0.05, cz + 0.42),
                    (0.31 * side, -0.04, cz + 0.34),
                    (0.41 * side, -0.08, cz + 0.14),
                    (0.40 * side, -0.06, cz - 0.12),
                    (0.30 * side, -0.01, cz - 0.32),
                    (0.08 * side, 0.10, cz - 0.42),
                    (0.16 * side, 0.24, cz - 0.20),
                    (0.18 * side, 0.26, cz + 0.20),
                ]
                body.bevel_plate(outer_pts, (0.065 * side, 0.05, 0.0), "main", "main", "hi", bevel=0.24)
                # Secondary overlapping dorsal armor ridge layer
                body.sphere((0.23 * side, 0.09, cz), 0.16, 0.20, 0.36, "main", segs=12, rings=7)

                # Prominent curved sharp white shell spikes (2 huge upper-diagonal horns + 4 outer radial spikes!)
                spike_specs = [
                    ((0.28 * side, 0.02, cz + 0.30), (0.50 * side, -0.04, cz + 0.48), (0.64 * side, -0.08, cz + 0.56), 0.058),
                    ((0.36 * side, -0.02, cz + 0.14), (0.52 * side, -0.05, cz + 0.19), (0.62 * side, -0.06, cz + 0.22), 0.050),
                    ((0.38 * side, 0.00, cz - 0.05), (0.52 * side, -0.02, cz - 0.08), (0.60 * side, -0.02, cz - 0.11), 0.048),
                    ((0.30 * side, 0.03, cz - 0.24), (0.43 * side, 0.02, cz - 0.33), (0.50 * side, 0.02, cz - 0.40), 0.044),
                    ((0.15 * side, 0.08, cz + 0.36), (0.24 * side, 0.12, cz + 0.48), (0.29 * side, 0.16, cz + 0.54), 0.042),
                ]
                for b_pt, m_pt, t_pt, r_sp in spike_specs:
                    catmull_tube(body, [b_pt, m_pt, t_pt], [(r_sp, r_sp), (r_sp * 0.62, r_sp * 0.62), (0.006, 0.006)], segs=7, samples=2, pal_fn="horn", cap_start="horn", cap_end="horn")
    else:
        # Shellder: cupped upper & lower purple bivalve valves + upper horns + bold lolling pink tongue!
        with mat_slot(body, "gloss"):
            body.tag = "arm_l"
            body.sphere((0.0, 0.04, cz + 0.14), 0.27, 0.26, 0.13, "main", segs=12, rings=6)
            for side in (1, -1):
                body.cone((0.18 * side, 0.06, cz + 0.20), (0.29 * side, 0.12, cz + 0.33), 0.044, "main", segs=6)
            body.tag = "arm_r"
            body.sphere((0.0, 0.04, cz - 0.14), 0.27, 0.26, 0.13, "main", segs=12, rings=6)
            body.tag = "body"
            tongue_pal = "tongue" if "tongue" in pal else "hi"
            catmull_tube(
                body,
                [(0.0, -0.10, cz - 0.12), (0.0, -0.23, cz - 0.17), (0.0, -0.33, cz - 0.25)],
                [(0.066, 0.026), (0.062, 0.022), (0.046, 0.015)],
                segs=8,
                samples=2,
                pal_fn=tongue_pal,
                cap_start=tongue_pal,
                cap_end=tongue_pal,
            )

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
    head_c = (0.0, -0.32, 0.44 if is_dewgong else 0.40)
    head_r = (0.155, 0.148, 0.128) if is_dewgong else (0.150, 0.144, 0.126)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
    )
    body.tag = "head"
    # Subtle seal snout bump below chin + glossy ivory forehead horn
    body.sphere((0.0, head_c[1] - head_r[1] * 0.62, head_c[2] - head_r[2] * 0.56), 0.056, 0.042, 0.030, "main", segs=10, rings=5)
    with mat_slot(body, "gloss"):
        body.cone((0.0, head_c[1] - 0.03, head_c[2] + head_r[2] * 0.76), (0.0, head_c[1] - 0.09, head_c[2] + head_r[2] * 0.76 + (0.16 if is_dewgong else 0.11)), 0.028, "horn", segs=7)

    # Long graceful HORIZONTAL undulating sea-lion torso (length >> height!)
    ctrl = [
        (0.0, head_c[1] + 0.04, head_c[2] - 0.08),
        (0.0, -0.18, 0.27),
        (0.0, 0.04, 0.18),
        (0.0, 0.28, 0.14),
        (0.0, 0.52, 0.18),
        (0.0, 0.70, 0.34 if is_dewgong else 0.29),
    ]
    r_b = 0.24 if is_dewgong else 0.20
    rads = [(0.115, 0.110), (r_b * 0.90, r_b * 0.84), (r_b, r_b * 0.88), (r_b * 0.78, r_b * 0.72), (r_b * 0.44, r_b * 0.42), (0.06, 0.04)]
    catmull_tube(body, ctrl, rads, segs=12, samples=3, tag_fn=lambda t: "tail" if t > 0.60 else "body", cap_start="main", cap_end="main", up_hint=Vector((1, 0, 0)))

    # Sweeping fanned front paddle flippers
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        b = Vector((r_b * 0.80 * side, -0.14, 0.16))
        m = Vector(((r_b + 0.14) * side, -0.18, 0.09))
        t = Vector(((r_b + 0.26) * side, -0.12, 0.02))
        curved_blade(body, b, m, t, 0.12, 0.15, 0.048, "main", "dark", up_hint=Vector((0.0, -0.7, 0.7)))

    # Broad forked aquatic tail fluke
    body.tag = "tail"
    t_tip = Vector(ctrl[-1])
    for side in (1, -1):
        curved_blade(body, t_tip, t_tip + Vector((0.12 * side, 0.12, 0.08)), t_tip + Vector((0.24 * side, 0.22, 0.15)), 0.085, 0.120, 0.024, "main", "dark", up_hint=Vector((0, -0.5, 1)))

    bones = [
        ("Root", None, (0.0, 0.04, 0.10), (0.0, -0.10, 0.22)),
        ("Body", "Root", (0.0, -0.10, 0.22), (0.0, head_c[1] + 0.04, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, head_c[1] + 0.04, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.28, 0.14), t_tip),
        ("Arm.L", "Body", (r_b * 0.80, -0.14, 0.16), (r_b + 0.26, -0.12, 0.03)),
        ("Arm.R", "Body", (-r_b * 0.80, -0.14, 0.16), (-r_b - 0.26, -0.12, 0.03)),
        ("Leg.L", "Root", (0.12, 0.24, 0.14), (0.12, 0.24, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.24, 0.14), (-0.12, 0.24, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


def build_sludge_late(spec: dict):
    is_muk = spec["id"] == "mukjoe"
    r = 0.29 if is_muk else 0.24
    fc = (0.0, -0.10, 0.34 if is_muk else 0.32)
    fr = (r * 0.94, r * 0.84, r * 0.84)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.80, 0.78),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.011,
    )
    body.tag = "body"
    with mat_slot(body, "gloss"):
        segs = 16
        sludge_sec = core.Sec(
            [
                (0.00, 0.04, r * 1.85, r * 1.56, r * 1.72),
                (0.08, 0.02, r * 1.52, r * 1.32, r * 1.46),
                (0.18, -0.02, r * 1.18, r * 1.04, r * 1.16),
                (fc[2], fc[1], fr[0] * 1.04, fr[1], fr[1] * 1.08),
                (fc[2] + fr[2] * 0.74, fc[1] + 0.04, fr[0] * 0.74, fr[1] * 0.70, fr[1] * 0.76),
                (fc[2] + fr[2] * 1.06, fc[1] + 0.08, fr[0] * 0.34, fr[1] * 0.28, fr[1] * 0.32),
            ],
            pf=0.98,
            pb=1.0,
        )
        rings = []
        for k, z_r in enumerate(sludge_sec.z):
            ring = sludge_sec.ring(z_r, segs)
            if k <= 1:
                amp = 0.20 if k == 0 else 0.11
                ring = [
                    Vector((
                        pt.x * (1.0 + amp * math.sin(3 * (-math.pi / 2 + 2 * math.pi * i / segs) + 0.7)),
                        (pt.y - 0.02) * (1.0 + amp * math.cos(5 * (-math.pi / 2 + 2 * math.pi * i / segs) - 0.4)) + 0.02,
                        pt.z,
                    ))
                    for i, pt in enumerate(ring)
                ]
            rings.append(ring)
        body.loft(rings, lambda k, _i: "dark" if k == 0 else "main", cap_start="dark", cap_end="main")
        # Wide sculpted overhanging sludge brow & asymmetrical cresting sludge wave piles
        body.sphere((0.0, fc[1] - fr[1] * 0.28, fc[2] + fr[2] * 0.68), fr[0] * 0.88, fr[1] * 0.56, fr[2] * 0.32, "main", segs=12, rings=6)
        for bx, by, bz, rx, ry, rz, p_k in (
            (r * 0.54, r * 0.58, fc[2] + fr[2] * 0.48, r * 0.64, r * 0.60, r * 0.48, "main"),
            (-r * 0.58, r * 0.52, fc[2] + 0.06, r * 0.60, r * 0.56, r * 0.44, "dark"),
            (r * 1.12, 0.10, 0.10, r * 0.56, r * 0.48, 0.09, "dark"),
            (-r * 1.14, 0.12, 0.10, r * 0.58, r * 0.48, 0.09, "main"),
        ):
            body.sphere((bx, by, bz), rx, ry, rz, p_k, segs=10, rings=5)

        # Dripping forward-reaching 3-fingered sludge arms
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            sh = (fr[0] * 0.86 * side, fc[1], fc[2] - 0.02)
            el = ((fr[0] + 0.15) * side, fc[1] - 0.10, fc[2] + 0.04)
            wr = ((fr[0] + 0.25) * side, fc[1] - 0.22, fc[2] - 0.01)
            catmull_tube(body, [sh, el, wr], [(0.074, 0.070), (0.066, 0.060), (0.058, 0.050)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
            for f_off in (-0.034, 0.0, 0.034):
                body.sphere((wr[0] + f_off * 0.8 + 0.03 * side, wr[1] - 0.05, wr[2] - 0.02), 0.028, 0.046, 0.022, "dark" if f_off == 0 else "main", segs=7, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, 0.20)),
        ("Body", "Root", (0.0, 0.0, 0.20), (0.0, fc[1], fc[2] + 0.16)),
        ("Head", "Body", (0.0, fc[1], fc[2]), (0.0, fc[1], fc[2] + fr[2])),
        ("Tail", "Body", (0.0, r * 0.85, 0.14), (0.0, r * 1.45, 0.16)),
        ("Arm.L", "Body", (fr[0] * 0.86, fc[1], fc[2] - 0.02), (fr[0] + 0.25, fc[1] - 0.22, fc[2] - 0.01)),
        ("Arm.R", "Body", (-fr[0] * 0.86, fc[1], fc[2] - 0.02), (-fr[0] - 0.25, fc[1] - 0.22, fc[2] - 0.01)),
        ("Leg.L", "Root", (r * 0.72, 0.0, 0.14), (r * 0.72, 0.0, 0.02)),
        ("Leg.R", "Root", (-r * 0.72, 0.0, 0.14), (-r * 0.72, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=fc)


# ======================================================================================
# SECTION C: Exeggcute/Exeggutor, Koffing/Weezing, Kangaskhan, Eeveelutions & Quadrupeds (11 species)
# ======================================================================================
def build_exeggcute_late(spec: dict):
    # 6 LARGER tightly grouped pink eggs (5 visible Joe faces + 1 cracked-top egg)
    eggs = [
        ("body", (0.00, -0.14, 0.19), (0.140, 0.135, 0.175), True, False),
        ("arm_l", (0.25, -0.05, 0.18), (0.132, 0.128, 0.165), True, False),
        ("arm_r", (-0.25, -0.05, 0.18), (0.132, 0.128, 0.165), True, False),
        ("leg_l", (0.18, 0.16, 0.22), (0.128, 0.124, 0.160), True, False),
        ("leg_r", (-0.18, 0.16, 0.22), (0.128, 0.124, 0.160), True, False),
        ("tail", (0.00, 0.14, 0.34), (0.136, 0.132, 0.170), True, True),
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
                # Cracked open top egg with jagged rim & warm golden yolk dome!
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
                for i, v in enumerate(rings[-1]):
                    v.z += 0.032 if (i % 2 == 0) else -0.016
                body.loft(rings, "main", cap_start="main", cap_end="dark")
                body.sphere((ctr[0], ctr[1], ctr[2] + rz * 0.26), rx * 0.62, ry * 0.62, rz * 0.26, "yolk", segs=10, rings=5)

    e_map = {t: c for t, c, _, _, _ in eggs}
    bones = [
        ("Root", None, (0.0, 0.02, 0.04), (0.0, 0.02, 0.14)),
        ("Body", "Root", (e_map["body"][0], e_map["body"][1], 0.04), (e_map["body"][0], e_map["body"][1], 0.32)),
        ("Head", "Body", (e_map["body"][0], e_map["body"][1], 0.20), (e_map["body"][0], e_map["body"][1], 0.38)),
        ("Tail", "Root", (e_map["tail"][0], e_map["tail"][1], 0.22), (e_map["tail"][0], e_map["tail"][1], 0.50)),
        ("Arm.L", "Root", (e_map["arm_l"][0], e_map["arm_l"][1], 0.04), (e_map["arm_l"][0], e_map["arm_l"][1], 0.30)),
        ("Arm.R", "Root", (e_map["arm_r"][0], e_map["arm_r"][1], 0.04), (e_map["arm_r"][0], e_map["arm_r"][1], 0.30)),
        ("Leg.L", "Root", (e_map["leg_l"][0], e_map["leg_l"][1], 0.10), (e_map["leg_l"][0], e_map["leg_l"][1], 0.36)),
        ("Leg.R", "Root", (e_map["leg_r"][0], e_map["leg_r"][1], 0.10), (e_map["leg_r"][0], e_map["leg_r"][1], 0.36)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.02, 0.24))


def build_exeggutor_late(spec: dict):
    head_c = (0.0, -0.10, 0.99)
    head_r = (0.145, 0.140, 0.142)
    c_l = (0.22, -0.04, 0.95)
    c_r = (-0.22, -0.04, 0.95)
    sub_r = (0.135, 0.130, 0.132)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"bark": "#b89358", "leaf": "#3da844", "claw": "#f5f2e8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="bark",
        sculpt_scale=(0.80, 0.78),
        extra_sculpted_heads=[
            ("arm_l", c_l, sub_r, "main", "bark", (0.78, 0.76)),
            ("arm_r", c_r, sub_r, "main", "bark", (0.78, 0.76)),
        ],
    )
    # Ringed warm khaki-tan palm trunk flaring into wide thighs
    body.tag = "body"
    hip_z = 0.22
    top_z = 0.88
    trunk = core.Sec(
        [
            (hip_z - 0.04, 0.02, 0.24, 0.22, 0.24),
            (hip_z + 0.10, 0.01, 0.23, 0.21, 0.23),
            (hip_z + 0.24, 0.00, 0.20, 0.19, 0.20),
            (hip_z + 0.38, -0.01, 0.17, 0.16, 0.17),
            (hip_z + 0.52, -0.02, 0.15, 0.14, 0.15),
            (top_z, -0.03, 0.16, 0.15, 0.16),
        ],
        pf=0.92,
        pb=1.0,
    )
    with mat_slot(body, "matte"):
        body.loft([trunk.ring(z, 12) for z in trunk.z], lambda k, _i: "bark" if k % 2 == 1 else "main", cap_start="main", cap_end="main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.16, hip_z + 0.04, 0.095, 0.068, "main", "main", pal_claw="claw", claw_count=2, foot_size=(0.13, 0.17, 0.056))

    # Coconut collar bowls seating all 3 large coconut heads tightly into the palm crown
    body.tag = "head"
    body.sphere((0.0, -0.03, 0.90), 0.16, 0.16, 0.11, "bark", segs=10, rings=5)
    for t_h, ch in (("arm_l", c_l), ("arm_r", c_r)):
        body.tag = t_h
        body.limb([((0.07 * (1 if t_h == "arm_l" else -1), -0.02, 0.84), 0.075, 0.075), ((ch[0], ch[1] + 0.02, ch[2] - 0.07), 0.090, 0.090)], "bark", segs=8)

    # 7 lush arching 3D green palm fronds radiating over the 3 large coconut heads
    body.tag = "head"
    with mat_slot(body, "matte"):
        crown_pt = Vector((0.0, 0.01, 1.13))
        body.sphere(crown_pt, 0.13, 0.13, 0.08, "dark", segs=10, rings=5)
        for idx in range(7):
            ang = -math.pi * 0.82 + 2.0 * math.pi * idx / 7.0
            dx, dy = math.cos(ang), math.sin(ang)
            b = crown_pt + Vector((dx * 0.06, dy * 0.06, 0.02))
            m = crown_pt + Vector((dx * 0.34, dy * 0.34, 0.21))
            t = crown_pt + Vector((dx * 0.66, dy * 0.66, -0.04))
            curved_blade(body, b, m, t, 0.12, 0.175, 0.028, "leaf", "dark", up_hint=Vector((0, 0, 1)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.03, top_z)),
        ("Head", "Body", (0.0, -0.03, top_z), (0.0, -0.10, 1.24)),
        ("Tail", "Body", (0.0, 0.15, 0.28), (0.0, 0.38, 0.34)),
        ("Arm.L", "Body", (0.07, -0.02, 0.84), (c_l[0], c_l[1], c_l[2] + 0.14)),
        ("Arm.R", "Body", (-0.07, -0.02, 0.84), (c_r[0], c_r[1], c_r[2] + 0.14)),
        ("Leg.L", "Root", (0.16, 0.0, hip_z), (0.16, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.0, hip_z), (-0.16, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.06, 0.96))


def build_koffing_family_late(spec: dict):
    is_weezing = spec["id"] == "weezingjoe"
    r1 = 0.25 if not is_weezing else 0.24
    c1 = (0.14, -0.04, 0.50) if is_weezing else (0.0, -0.02, 0.48)
    c2 = (-0.21, -0.01, 0.44)
    r2 = 0.185
    extra_f = [("head", c2, (r2, r2, r2), (0.76, 0.76), None, 0.009)] if is_weezing else None

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"gas": "#cbb24a", "skull": "#d9ca7a"},
        face_mode="flush",
        flush_c=c1,
        flush_r=(r1, r1, r1),
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.009,
        extra_flush_heads=extra_f,
    )
    _register_fx("gas", "Body", (0.0, 0.0, 0.46), (0.0, 0.20, 0.56))

    body.tag = "body"
    body.sphere(c1, r1, r1, r1, "main", segs=16, rings=10)
    # Inlaid cream skull-and-crossbones badge on lower belly (clear of Joe's smile)
    sk_c = Vector((c1[0], c1[1] - r1 * 0.82, c1[2] - r1 * 0.68))
    body.sphere(sk_c, 0.042, 0.022, 0.036, "skull", segs=8, rings=5)
    for rot_z in (35.0, -35.0):
        body.box(sk_c + Vector((0.0, -0.004, -0.030)), 0.090, 0.018, 0.015, "skull", rot_euler=(0.0, math.radians(rot_z), 0.0))

    if is_weezing:
        # Thick toxic bridge + joined twin sphere + vestigial back sphere
        body.limb([(c1, 0.11, 0.11), (c2, 0.10, 0.10)], "main", segs=10)
        body.tag = "head"
        body.sphere(c2, r2, r2, r2, "main", segs=14, rings=9)
        body.tag = "tail"
        body.sphere((-0.02, 0.22, 0.38), 0.11, 0.11, 0.11, "dark", segs=10, rings=6)

    # Raised crater exhaust nozzles
    for tag, ctr, rad, nozzle_dirs in (
        ("body", c1, r1, [(0.65, 0.15, 0.72), (-0.45, 0.42, 0.78), (0.58, -0.18, -0.68), (-0.52, 0.55, -0.45)]),
        ("head", c2, r2, [(-0.70, 0.12, 0.68), (-0.64, -0.15, -0.65)]) if is_weezing else ("body", c1, r1, []),
    ):
        body.tag = tag
        for dx, dy, dz in nozzle_dirs:
            d = Vector((dx, dy, dz)).normalized()
            vc = Vector(ctr)
            body.cone(vc + d * (rad * 0.84), vc + d * (rad * 1.18), 0.048, "dark", segs=8, r_tip=0.036)

    # Billowing toxic yellow-green gas plumes around FxA / FxB
    with mat_slot(body, "emissive"):
        for g_tag, gx, gy, gz, gr in (
            ("fx_a", c1[0] + r1 + 0.10, 0.04, c1[2] + 0.18, 0.095),
            ("fx_a", c1[0] + r1 + 0.16, 0.10, c1[2] + 0.08, 0.070),
            ("fx_b", c2[0] - r2 - 0.08 if is_weezing else -r1 - 0.10, 0.06, 0.56, 0.092),
            ("fx_b", 0.04, 0.24, 0.72, 0.075),
        ):
            body.tag = g_tag
            body.sphere((gx, gy, gz), gr, gr * 0.92, gr * 0.95, "gas", segs=9, rings=6)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (c1[0], c1[1], c1[2] + 0.18)),
        ("Head", "Body", (c2[0], c2[1], c2[2] - 0.06) if is_weezing else (0.0, -0.04, 0.54), (c2[0], c2[1], c2[2] + 0.16) if is_weezing else (0.0, -0.04, 0.72)),
        ("Tail", "Body", (0.0, 0.18, 0.42), (0.0, 0.36, 0.42)),
        ("Arm.L", "Body", (c1[0] + r1, 0.0, c1[2]), (c1[0] + r1 + 0.16, 0.0, c1[2] + 0.08)),
        ("Arm.R", "Body", (-r1, 0.0, 0.46), (-r1 - 0.16, 0.0, 0.54)),
        ("Leg.L", "Root", (0.14, 0.0, 0.24), (0.14, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.24), (-0.14, 0.0, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="orb", face_target=(0.0, -0.04, 0.48))


def build_kangaskhan_late(spec: dict):
    head_c = (0.0, -0.10, 0.92)
    head_r = (0.160, 0.150, 0.132)
    baby_c = (0.0, -0.26, 0.49)
    baby_r = (0.094, 0.088, 0.082)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f5eedc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
        extra_sculpted_heads=[("body", baby_c, baby_r, "main", "dark", (0.76, 0.74))],
    )
    # Rounded bear/dino ears + dark cranial armor cap
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.12 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.72), (0.20 * side, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.72 + 0.12), 0.046, "dark", segs=7, r_tip=0.022)
    body.sphere((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.78), 0.13, 0.12, 0.055, "dark", segs=10, rings=5)

    # Heavy muscular armored dino mother torso + smooth cream belly & pouch
    body.tag = "body"
    hip_z, top_z = 0.26, 0.78
    segs = 12
    torso = core.Sec(
        [
            (hip_z - 0.05, 0.04, 0.27, 0.25, 0.27),
            (hip_z + 0.14, 0.01, 0.32, 0.30, 0.30),
            (hip_z + 0.34, -0.02, 0.27, 0.24, 0.25),
            (top_z - 0.06, -0.06, 0.20, 0.18, 0.19),
            (top_z, -0.08, 0.12, 0.11, 0.12),
        ],
        pf=0.90,
        pb=1.0,
    )
    front_i = {0, 1, 11}
    body.loft([torso.ring(z, segs) for z in torso.z], lambda _k, i: "hi" if i in front_i else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.07, top_z - 0.02), 0.11, 0.10, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Belly pouch rim cradling baby Joe cleanly
    body.sphere((0.0, -0.26, 0.35), 0.16, 0.08, 0.11, "hi", segs=10, rings=5)
    body.sphere((0.0, -0.25, 0.41), 0.11, 0.06, 0.05, "dark", segs=10, rings=4)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.22 * side, -0.02, 0.68))
        el = Vector((0.35 * side, -0.10, 0.54))
        wr = Vector((0.32 * side, -0.22, 0.44))
        body.sphere(sh + Vector((0.0, 0.0, 0.015)), 0.078, 0.074, 0.064, "dark", segs=9, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.064, 0.060), (0.056, 0.052), (0.048, 0.044)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0.0, -1.0, -0.2)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.046, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.20, hip_z, 0.090, 0.065, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.14, 0.19, 0.062))

    body.tag = "body"
    for sz in (0.44, 0.58, 0.70):
        body.cone((0.0, 0.22, sz), (0.0, 0.34, sz + 0.06), 0.032, "dark", segs=6)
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
    head_c = (0.0, -0.34, 0.46)
    head_r = (0.146, 0.140, 0.118) if cid == "eeveejoe" else (0.142, 0.136, 0.116)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f5eedc", "inner": "#5a371d"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    # Ears per Eeveelution
    body.tag = "head"
    if cid == "vaporeonjoe":
        for side in (1, -1):
            curved_blade(
                body,
                (0.11 * side, head_c[1] + 0.02, head_c[2] + 0.02),
                (0.24 * side, head_c[1] + 0.08, head_c[2] + 0.08),
                (0.32 * side, head_c[1] + 0.16, head_c[2] + 0.16),
                0.058,
                0.072,
                0.018,
                "hi",
                "main",
                up_hint=Vector((0.0, 0.88, 0.42)),
            )
        curved_blade(body, (0.0, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.80), (0.0, head_c[1] + 0.09, head_c[2] + head_r[2] * 0.80 + 0.10), (0.0, head_c[1] + 0.19, head_c[2] + head_r[2] * 0.80 + 0.16), 0.036, 0.046, 0.016, "hi", "dark", up_hint=Vector((1, 0, 0)))
    elif cid == "jolteonjoe":
        for side in (1, -1):
            body.cone((0.09 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.74), (0.19 * side, head_c[1] + 0.08, head_c[2] + head_r[2] * 0.74 + 0.22), (0.054, 0.024), "main", segs=6)
            body.cone((0.09 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.74), (0.17 * side, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.74 + 0.18), (0.032, 0.014), "inner", segs=5)
    else:
        for side in (1, -1):
            curved_blade(
                body,
                (0.085 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.74),
                (0.16 * side, head_c[1] + 0.07, head_c[2] + head_r[2] * 0.74 + 0.12),
                (0.20 * side, head_c[1] + 0.12, head_c[2] + head_r[2] * 0.74 + 0.22),
                0.056,
                0.068,
                0.020,
                "main",
                "inner",
                up_hint=Vector((0.0, 0.88, 0.42)),
            )
        if cid == "flareonjoe":
            with mat_slot(body, "matte"):
                body.fur_plume((0.0, head_c[1] - 0.04, head_c[2] + head_r[2] * 0.80), (0.04, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.80 + 0.11), (0.07, head_c[1] + 0.10, head_c[2] + head_r[2] * 0.80 + 0.15), 0.085, 0.060, "hi", "hi", segs=6)

    # LITHE HORIZONTAL QUADRUPED FOX TORSO (length > height!) + arched fox neck
    body.tag = "body"
    torso_z = 0.25
    body_r = 0.185 if cid == "eeveejoe" else 0.195
    y_chest, y_mid, y_rump = -0.22, 0.02, 0.26
    spine = [
        (y_chest - 0.09, torso_z + 0.02, body_r * 0.42, body_r * 0.44),
        (y_chest, torso_z + 0.02, body_r * 0.86, body_r * 0.80),
        (y_mid, torso_z, body_r * 0.70, body_r * 0.68),
        (y_rump - 0.02, torso_z + 0.015, body_r * 0.88, body_r * 0.82),
        (y_rump + 0.10, torso_z, body_r * 0.46, body_r * 0.44),
    ]
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / 12), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / 12))) for i in range(12)]
        for sy, sz, rx, rz in spine
    ]
    body.loft(rings, "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, y_chest - 0.01, torso_z + body_r * 0.36), body_r * 0.54, body_r * 0.52, head_c, (1, 1, 1), "main", pal_front="hi" if cid == "eeveejoe" else None, head_r=head_r)

    # Signature Eeveelution collar ruffs (strictly below chin!)
    collar_c = (0.0, -0.26, 0.34)
    if cid == "vaporeonjoe":
        for i in range(10):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 10
            b = Vector((collar_c[0] + math.cos(ang) * 0.09, collar_c[1] + math.sin(ang) * 0.08, collar_c[2]))
            t = Vector((collar_c[0] + math.cos(ang) * 0.22, collar_c[1] + math.sin(ang) * 0.19, collar_c[2] + (0.03 if math.sin(ang) > 0 else -0.02)))
            curved_blade(body, b, (b + t) * 0.5, t, 0.064, 0.084, 0.018, "hi", "main")
    elif cid == "jolteonjoe":
        for i in range(10):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 10
            b = Vector((collar_c[0] + math.cos(ang) * 0.09, collar_c[1] + math.sin(ang) * 0.08, collar_c[2]))
            t = Vector((collar_c[0] + math.cos(ang) * 0.23, collar_c[1] + math.sin(ang) * 0.19, collar_c[2] - 0.04))
            body.cone(b, t, 0.042, "hi", segs=5)
        for side in (1, -1):
            for dy_t, dz_t in ((0.08, 0.04), (0.16, 0.06), (0.24, 0.02)):
                body.cone((body_r * 0.56 * side, dy_t, torso_z + dz_t), ((body_r + 0.065) * side, dy_t + 0.10, torso_z + dz_t + 0.04), 0.036, "main", segs=5)
    elif cid == "flareonjoe":
        fluffy_collar(body, collar_c, 0.13, 0.12, "hi", "hi", plumes=12, plume_len=0.16, flare=1.15, droop=-0.05)
    else:
        fluffy_collar(body, collar_c, 0.12, 0.11, "hi", "hi", plumes=10, plume_len=0.13, flare=1.05, droop=-0.05)

    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.62, y_chest + 0.05),
        ("arm_r", True, -1, body_r * 0.62, y_chest + 0.05),
        ("leg_l", False, 1, body_r * 0.66, y_rump - 0.05),
        ("leg_r", False, -1, body_r * 0.66, y_rump - 0.05),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.054, 0.034, "main", "main", pal_claw="claw", claw_count=3)

    body.tag = "tail"
    if cid == "vaporeonjoe":
        for dy_s in (-0.04, 0.08, 0.20):
            body.cone((0.0, dy_s, torso_z + body_r * 0.70), (0.0, dy_s + 0.06, torso_z + body_r * 1.15), 0.028, "dark", segs=5)
        catmull_tube(body, [(0.0, y_rump + 0.07, torso_z + 0.04), (0.0, 0.48, 0.28), (0.04, 0.66, 0.40), (0.0, 0.78, 0.56)], [(0.085, 0.082), (0.062, 0.060), (0.044, 0.042), (0.024, 0.022)], segs=9, samples=2, pal_fn="main", cap_start="main", cap_end="dark")
        for side in (1, -1):
            curved_blade(body, (0.0, 0.78, 0.56), (0.11 * side, 0.84, 0.65), (0.20 * side, 0.90, 0.72), 0.075, 0.095, 0.022, "hi", "dark")
    elif cid == "jolteonjoe":
        for ang_deg in (-22, 0, 22):
            a = math.radians(ang_deg)
            body.cone((0.0, y_rump + 0.06, torso_z + 0.04), (math.sin(a) * 0.14, y_rump + 0.28, torso_z + 0.14 + abs(ang_deg) * 0.002), 0.044, "main", segs=5)
    elif cid == "flareonjoe":
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [(0.0, y_rump + 0.06, torso_z + 0.04), (0.0, 0.44, 0.36), (0.0, 0.58, 0.52), (0.0, 0.52, 0.66)],
                [(0.07, 0.07), (0.15, 0.14), (0.18, 0.16), (0.06, 0.06)],
                segs=10,
                samples=3,
                pal_fn="hi",
                cap_start="main",
                cap_end="hi",
            )
            body.fur_plume((0.0, 0.52, 0.56), (0.06, 0.58, 0.70), (0.02, 0.48, 0.78), 0.18, 0.14, "hi", "hi", segs=6)
    else:
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [(0.0, y_rump + 0.06, torso_z + 0.04), (0.0, 0.42, 0.34), (0.0, 0.54, 0.50), (0.0, 0.48, 0.62)],
                [(0.062, 0.060), (0.125, 0.120), (0.140, 0.132), (0.048, 0.046)],
                segs=10,
                samples=3,
                pal_fn=lambda k, _i: "hi" if k >= 6 else "main",
                cap_start="main",
                cap_end="hi",
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), (0.0, y_chest - 0.01, torso_z + body_r * 0.36)),
        ("Head", "Body", (0.0, y_chest - 0.01, torso_z + body_r * 0.36), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.06, torso_z + 0.04), (0.0, 0.56, 0.50)),
        ("Arm.L", "Root", (body_r * 0.62, y_chest + 0.05, torso_z - 0.01), (body_r * 0.62, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-body_r * 0.62, y_chest + 0.05, torso_z - 0.01), (-body_r * 0.62, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (body_r * 0.66, y_rump - 0.05, torso_z - 0.01), (body_r * 0.66, y_rump - 0.08, 0.02)),
        ("Leg.R", "Root", (-body_r * 0.66, y_rump - 0.05, torso_z - 0.01), (-body_r * 0.66, y_rump - 0.08, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def build_tauros_late(spec: dict):
    head_c = (0.0, -0.45, 0.44)
    head_r = (0.160, 0.150, 0.132)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"mane": "#5e4028"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="mane",
        sculpt_scale=(0.76, 0.72),
    )
    # Curved metallic silver-grey bull horns + shaggy brow mane + bull muzzle bump below chin
    body.tag = "head"
    with mat_slot(body, "metal"):
        for side in (1, -1):
            catmull_tube(
                body,
                [(0.11 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.68), (0.25 * side, head_c[1] - 0.08, head_c[2] + head_r[2] * 0.68 + 0.08), (0.27 * side, head_c[1] - 0.22, head_c[2] + head_r[2] * 0.68 + 0.20)],
                [(0.036, 0.036), (0.026, 0.026), (0.008, 0.008)],
                segs=7,
                samples=2,
                pal_fn="horn",
                cap_start="horn",
                cap_end="horn",
            )
    with mat_slot(body, "matte"):
        for dx, dz_p in ((0.0, 0.04), (0.06, 0.02), (-0.06, 0.02)):
            body.fur_plume((dx * 0.6, head_c[1] - 0.02, head_c[2] + head_r[2] * 0.80), (dx, head_c[1] - 0.09, head_c[2] + head_r[2] * 0.80 + 0.07 + dz_p), (dx * 1.1, head_c[1] - 0.14, head_c[2] + head_r[2] * 0.80 + 0.04 + dz_p), 0.085, 0.065, "mane", "mane", segs=5)
        body.sphere((0.0, head_c[1] - head_r[1] * 0.72, head_c[2] - head_r[2] * 0.64), 0.064, 0.050, 0.038, "mane", segs=10, rings=5)

    # TRUE MASSIVE HORIZONTAL MUSCULAR BULL TORSO (length >> height!) + huge shaggy shoulder hump/mane
    body.tag = "body"
    torso_z = 0.34
    y_chest, y_mid, y_rump = -0.30, 0.02, 0.34
    spine = [
        (y_chest - 0.10, torso_z + 0.03, 0.18, 0.17),
        (y_chest + 0.02, torso_z + 0.04, 0.28, 0.26),
        (y_mid, torso_z, 0.20, 0.19),
        (y_rump - 0.04, torso_z + 0.01, 0.24, 0.22),
        (y_rump + 0.10, torso_z, 0.13, 0.12),
    ]
    rings = [
        [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / 12), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / 12))) for i in range(12)]
        for sy, sz, rx, rz in spine
    ]
    body.loft(rings, "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, y_chest, torso_z + 0.08), 0.16, 0.15, head_c, (1, 1, 1), "mane", head_r=head_r)
    with mat_slot(body, "matte"):
        body.sphere((0.0, y_chest - 0.02, torso_z + 0.04), 0.29, 0.25, 0.22, "mane", segs=12, rings=7)
        for i in range(10):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 10
            p0 = Vector((math.cos(ang) * 0.20, y_chest - 0.02 + math.sin(ang) * 0.16, torso_z + 0.05))
            p1 = Vector((math.cos(ang) * 0.31, y_chest - 0.04 + math.sin(ang) * 0.22, torso_z - 0.08))
            body.cone(p0, p1, 0.056, "mane", segs=6)

    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.17, y_chest + 0.06),
        ("arm_r", True, -1, 0.17, y_chest + 0.06),
        ("leg_l", False, 1, 0.16, y_rump - 0.06),
        ("leg_r", False, -1, 0.16, y_rump - 0.06),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.02, 0.068, 0.040, "main", "dark", hoof=True)

    # 3 distinct whipping tails with fluffy tufted tips
    body.tag = "tail"
    for side_t, arc_x, arc_z in ((-1, -0.24, 0.62), (0, 0.0, 0.70), (1, 0.24, 0.62)):
        pts_t = [(0.0, y_rump + 0.08, torso_z + 0.06), (arc_x * 0.55, y_rump + 0.28, torso_z + 0.22), (arc_x, y_rump + 0.44, arc_z)]
        catmull_tube(body, pts_t, [(0.022, 0.022), (0.015, 0.015), (0.012, 0.012)], segs=6, samples=2, pal_fn="mane", cap_start="main", cap_end="mane")
        body.sphere(pts_t[-1], 0.044, 0.050, 0.044, "mane", segs=7, rings=5)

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
    head_c = (0.0, -0.44, 0.34)
    head_r = (0.158, 0.150, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"rock": "#8893a0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
        sculpt_segs=8,
        sculpt_rings=6,
    )
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.cone((0.0, head_c[1] - 0.04, head_c[2] + head_r[2] * 0.72), (0.0, head_c[1] - 0.16, head_c[2] + head_r[2] * 0.72 + 0.16), 0.038, "horn", segs=7)
    for side in (1, -1):
        body.bevel_plate([(0.11 * side, head_c[1] + 0.02, head_c[2] + 0.06), (0.22 * side, head_c[1] + 0.10, head_c[2] + 0.16), (0.10 * side, head_c[1] + 0.10, head_c[2] + 0.13)], 0.026, "main", "dark", "dark", bevel=0.18)

    # HEAVY HORIZONTAL FACETED ROCKY RHINOCEROS (length >> height!)
    body.tag = "body"
    torso_z = 0.27
    y_chest, y_mid, y_rump = -0.26, 0.04, 0.32
    with mat_slot(body, "matte"):
        spine = [
            (y_chest - 0.09, torso_z, 0.18, 0.17),
            (y_chest + 0.04, torso_z + 0.01, 0.26, 0.22),
            (y_mid, torso_z, 0.27, 0.22),
            (y_rump - 0.04, torso_z, 0.25, 0.21),
            (y_rump + 0.09, torso_z - 0.01, 0.16, 0.14),
        ]
        rings = [
            [Vector((rx * math.cos(-math.pi / 2 + 2.0 * math.pi * i / 8), sy, sz + rz * math.sin(-math.pi / 2 + 2.0 * math.pi * i / 8))) for i in range(8)]
            for sy, sz, rx, rz in spine
        ]
        body.loft(rings, "main", cap_start="dark", cap_end="main")
        # Faceted angular rock armor saddle & flank plates
        body.bevel_plate(
            [(-0.16, y_chest + 0.04, torso_z + 0.17), (0.16, y_chest + 0.04, torso_z + 0.17), (0.17, y_rump - 0.02, torso_z + 0.16), (-0.17, y_rump - 0.02, torso_z + 0.16)],
            (0.0, 0.0, 0.055),
            "hi",
            "dark",
            "hi",
            bevel=0.16,
        )
        for side in (1, -1):
            body.bevel_plate(
                [(0.23 * side, y_chest + 0.02, torso_z + 0.10), (0.27 * side, y_chest + 0.04, torso_z - 0.08), (0.25 * side, y_rump - 0.02, torso_z - 0.06), (0.21 * side, y_rump - 0.04, torso_z + 0.12)],
                (0.045 * side, 0.0, 0.0),
                "main",
                "dark",
                "main",
                bevel=0.15,
            )
        neck_bridge(body, (0.0, y_chest, torso_z + 0.04), 0.15, 0.14, head_c, (1, 1, 1), "main", head_r=head_r)

    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.17, y_chest + 0.06),
        ("arm_r", True, -1, 0.17, y_chest + 0.06),
        ("leg_l", False, 1, 0.17, y_rump - 0.04),
        ("leg_r", False, -1, 0.17, y_rump - 0.04),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.02, 0.072, 0.056, "main", "dark", pal_claw="horn", claw_count=2)

    body.tag = "tail"
    body.cone((0.0, y_rump + 0.08, torso_z + 0.03), (0.0, y_rump + 0.28, torso_z + 0.12), 0.054, "main", segs=7)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), (0.0, y_chest, torso_z + 0.04)),
        ("Head", "Body", (0.0, y_chest, torso_z + 0.04), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.08, torso_z + 0.03), (0.0, y_rump + 0.28, torso_z + 0.12)),
        ("Arm.L", "Root", (0.17, y_chest + 0.06, torso_z - 0.02), (0.17, y_chest + 0.02, 0.02)),
        ("Arm.R", "Root", (-0.17, y_chest + 0.06, torso_z - 0.02), (-0.17, y_chest + 0.02, 0.02)),
        ("Leg.L", "Root", (0.17, y_rump - 0.04, torso_z - 0.02), (0.17, y_rump - 0.06, 0.02)),
        ("Leg.R", "Root", (-0.17, y_rump - 0.04, torso_z - 0.02), (-0.17, y_rump - 0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


# ======================================================================================
# SECTION D: Snorlax, Pinsir, Electabuzz, Jynx, Mr. Mime, Porygon, Tangela, Chansey,
#            Hitmons, Lickitung, Cubone/Marowak, Drowzee/Hypno, Mew, Haunter, Voltorb (19)
# ======================================================================================
def build_snorlax_late(spec: dict):
    head_c = (0.0, -0.11, 0.84)
    head_r = (0.185, 0.168, 0.146)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f5ecd4"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="hi",
        sculpt_scale=(0.76, 0.72),
    )
    # Cat-ear hood on Snorlax
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.125 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.72), (0.19 * side, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.72 + 0.16), 0.064, "main", segs=7)

    # Smooth massive plump pear-shaped teal-slate bear torso + huge rounded cream belly
    body.tag = "body"
    hip_z, top_z = 0.16, 0.72
    segs = 16
    sn_sec = core.Sec(
        [
            (hip_z - 0.08, 0.03, 0.32, 0.29, 0.31),
            (hip_z + 0.14, 0.01, 0.42, 0.38, 0.38),
            (hip_z + 0.30, -0.01, 0.39, 0.35, 0.36),
            (hip_z + 0.44, -0.03, 0.31, 0.28, 0.30),
            (top_z, -0.08, 0.18, 0.16, 0.18),
        ],
        pf=0.92,
        pb=1.0,
    )
    front_i = {0, 1, 2, 14, 15}
    body.loft([sn_sec.ring(z, segs) for z in sn_sec.z], lambda k, i: "hi" if (i in front_i and 0 <= k <= 3) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.16, 0.15, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)
    body.sphere((0.0, -0.17, 0.39), 0.31, 0.25, 0.25, "hi", segs=16, rings=10)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.30 * side, -0.02, 0.60))
        el = Vector((0.41 * side, -0.08, 0.44))
        wr = Vector((0.37 * side, -0.16, 0.28))
        body.sphere(sh, 0.095, 0.095, 0.092, "main", segs=10, rings=6)
        catmull_tube(body, [sh, el, wr], [(0.090, 0.085), (0.082, 0.078), (0.072, 0.068)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((-0.15 * side, -0.7, -0.6)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.062, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        fx = 0.26 * side
        body.sphere((fx * 0.88, -0.06, hip_z + 0.02), 0.105, 0.105, 0.095, "main", segs=9, rings=5)
        catmull_tube(
            body,
            [(fx * 0.88, -0.06, hip_z + 0.02), (fx * 0.96, -0.14, 0.11), (fx, -0.20, 0.05)],
            [(0.105, 0.100), (0.095, 0.092), (0.088, 0.088)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        arched_paw(body, fx, -0.22, 0.0, 0.19, 0.20, 0.105, "hi", pal_claw="horn", claw_count=3, claw_len=0.044, claw_r=0.015)
        body.sphere((fx, -0.23, 0.045), 0.065, 0.045, 0.048, "dark", segs=8, rings=4)

    body.tag = "tail"
    body.sphere((0.0, 0.36, 0.22), 0.08, 0.08, 0.07, "main", segs=8, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.08, top_z)),
        ("Head", "Body", (0.0, -0.08, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.34, 0.22), (0.0, 0.44, 0.26)),
        ("Arm.L", "Body", (0.30, -0.02, 0.60), (0.37, -0.16, 0.28)),
        ("Arm.R", "Body", (-0.30, -0.02, 0.60), (-0.37, -0.16, 0.28)),
        ("Leg.L", "Root", (0.26, -0.10, hip_z), (0.26, -0.22, 0.04)),
        ("Leg.R", "Root", (-0.26, -0.10, hip_z), (-0.26, -0.22, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_pinsir_late(spec: dict):
    fc = (0.0, -0.03, 0.54)
    fr = (0.29, 0.25, 0.31)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"horn": "#f2eee4"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.011,
    )
    # Chunky brown armored stag-beetle body
    body.tag = "body"
    hip_z = 0.20
    crown_z = fc[2] + fr[2]
    pin_sec = core.Sec(
        [
            (hip_z - 0.03, 0.02, 0.23, 0.20, 0.22),
            (hip_z + 0.10, 0.00, 0.29, 0.25, 0.27),
            (fc[2] - 0.12, fc[1], fr[0] * 1.02, fr[1] * 0.98, fr[1] * 1.04),
            (fc[2], fc[1], fr[0], fr[1], fr[1] * 1.04),
            (fc[2] + fr[2] * 0.70, fc[1], fr[0] * 0.70, fr[1] * 0.69, fr[1] * 0.72),
            (crown_z, fc[1] + 0.01, fr[0] * 0.34, fr[1] * 0.30, fr[1] * 0.34),
        ],
        pf=0.94,
        pb=1.0,
    )
    body.loft([pin_sec.ring(z, 16) for z in pin_sec.z], lambda k, _i: "dark" if k in (1, 2) else "main", cap_start="dark", cap_end="main")

    # White vertical toothed stag-beetle mouth crest cleanly below Joe's smile
    body.sphere((0.0, fc[1] - fr[1] * 0.88, fc[2] - 0.145), 0.068, 0.028, 0.072, "inner", segs=10, rings=5)
    with mat_slot(body, "gloss"):
        for tz_off in (-0.036, -0.012, 0.012, 0.036):
            for side in (1, -1):
                body.box((0.022 * side, fc[1] - fr[1] * 0.96, fc[2] - 0.145 + tz_off), 0.034, 0.018, 0.014, "horn")

    # COLOSSAL jagged inward-toothed stag pincer horns (larger than torso!)
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            pts_p = [
                (0.11 * side, -0.01, crown_z - 0.05),
                (0.28 * side, -0.04, crown_z + 0.16),
                (0.30 * side, -0.09, crown_z + 0.38),
                (0.16 * side, -0.14, crown_z + 0.56),
            ]
            catmull_tube(body, pts_p, [(0.072, 0.064), (0.068, 0.056), (0.052, 0.042), (0.012, 0.012)], segs=8, samples=2, pal_fn="horn", cap_start="horn", cap_end="horn")
            # Bold inward sawtooth spikes + outer spurs
            for dz_s, dx_s, rad_s in ((0.10, 0.24, 0.032), (0.23, 0.28, 0.030), (0.36, 0.27, 0.026), (0.47, 0.21, 0.022)):
                b = Vector((dx_s * side, -0.06, crown_z + dz_s))
                body.cone(b, b + Vector((-0.095 * side, -0.02, 0.015)), rad_s, "horn", segs=6)
            for dz_o, dx_o in ((0.18, 0.31), (0.34, 0.32)):
                b = Vector((dx_o * side, -0.05, crown_z + dz_o))
                body.cone(b, b + Vector((0.065 * side, 0.0, 0.02)), 0.024, "horn", segs=6)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.26 * side, -0.02, 0.46))
        el = Vector((0.39 * side, -0.10, 0.42))
        wr = Vector((0.36 * side, -0.22, 0.44))
        body.sphere(sh, 0.062, 0.062, 0.058, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.048, 0.046), (0.040, 0.038), (0.036, 0.034)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0.1)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.038, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.19, hip_z, 0.072, 0.052, "main", "dark", pal_claw="horn", claw_count=2, foot_size=(0.125, 0.165, 0.054))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, crown_z - 0.10)),
        ("Head", "Body", (0.0, -0.02, crown_z - 0.10), (0.0, -0.06, crown_z + 0.40)),
        ("Tail", "Body", (0.0, 0.24, 0.28), (0.0, 0.42, 0.32)),
        ("Arm.L", "Body", (0.26, -0.02, 0.46), (0.36, -0.22, 0.44)),
        ("Arm.R", "Body", (-0.26, -0.02, 0.46), (-0.36, -0.22, 0.44)),
        ("Leg.L", "Root", (0.19, 0.0, hip_z), (0.19, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.19, 0.0, hip_z), (-0.19, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.06, fc[2] + 0.14))


def build_electabuzz_late(spec: dict):
    head_c = (0.0, -0.08, 0.84)
    head_r = (0.154, 0.144, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"spark": "#fde047", "claw": "#ede8d8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    _register_fx("electric", "Head", (0.0, 0.0, head_c[2] + 0.12), (0.0, 0.0, head_c[2] + 0.32))

    # Twin curved antennae with glowing tips + spiky feline cheek/crown tufts
    body.tag = "head"
    for side in (1, -1):
        catmull_tube(body, [(0.06 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.78), (0.11 * side, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.78 + 0.11), (0.15 * side, head_c[1] + 0.08, head_c[2] + head_r[2] * 0.78 + 0.19)], [(0.020, 0.020), (0.015, 0.015), (0.012, 0.012)], segs=7, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark")
        with mat_slot(body, "emissive"):
            body.tag = "fx_a" if side == 1 else "fx_b"
            body.sphere((0.15 * side, head_c[1] + 0.08, head_c[2] + head_r[2] * 0.78 + 0.20), 0.032, 0.032, 0.032, "spark", segs=8, rings=5)
        body.tag = "head"
        body.cone((0.13 * side, head_c[1] + 0.01, head_c[2] + 0.03), (0.22 * side, head_c[1] + 0.07, head_c[2] + 0.09), 0.044, "main", segs=5)

    # Athletic torso with clean flush black tiger-bolt bands
    body.tag = "body"
    hip_z, top_z = 0.26, 0.71
    segs = 14
    eb_sec = core.Sec(
        [
            (hip_z - 0.04, 0.03, 0.21, 0.19, 0.21),
            (hip_z + 0.10, 0.01, 0.25, 0.23, 0.24),
            (hip_z + 0.22, 0.00, 0.24, 0.22, 0.23),
            (hip_z + 0.34, -0.01, 0.22, 0.20, 0.21),
            (top_z - 0.06, -0.03, 0.18, 0.16, 0.17),
            (top_z, -0.06, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([eb_sec.ring(z, segs) for z in eb_sec.z], lambda k, i: "dark" if (k in (1, 3) and i in (0, 1, 2, 12, 13)) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.11, 0.10, head_c, (1, 1, 1), "main", head_r=head_r)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.21 * side, -0.01, 0.64))
        el = Vector((0.32 * side, -0.07, 0.50))
        wr = Vector((0.29 * side, -0.18, 0.40))
        body.sphere(sh, 0.068, 0.066, 0.064, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.056, 0.054), (0.048, 0.046), (0.044, 0.042)], segs=8, samples=2, pal_fn=lambda k, _i: "dark" if k in (2, 4) else "main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, -0.2)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.042, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.14, hip_z, 0.064, 0.048, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.11, 0.15, 0.048))

    body.tag = "tail"
    catmull_tube(
        body,
        [(0.0, 0.20, 0.28), (0.0, 0.44, 0.34), (0.0, 0.64, 0.52), (0.0, 0.70, 0.72)],
        [(0.058, 0.056), (0.046, 0.044), (0.038, 0.036), (0.022, 0.022)],
        segs=8,
        samples=2,
        pal_fn=lambda k, _i: "dark" if k % 2 == 1 else "main",
        cap_start="main",
        cap_end="dark",
    )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.20, 0.28), (0.0, 0.70, 0.72)),
        ("Arm.L", "Body", (0.21, -0.01, 0.64), (0.29, -0.18, 0.40)),
        ("Arm.R", "Body", (-0.21, -0.01, 0.64), (-0.29, -0.18, 0.40)),
        ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.14, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.14, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_jynx_late(spec: dict):
    head_c = (0.0, -0.07, 0.84)
    head_r = (0.148, 0.140, 0.126)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"hair": "#f4d248", "gown": "#d63648"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="dark",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.74),
    )
    # Rich flowing sculpted golden blonde hair locks framing Joe's face & cascading over shoulders
    body.tag = "head"
    hc_v = Vector(head_c)
    with mat_slot(body, "matte"):
        body.sphere((0.0, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.76), 0.155, 0.145, 0.088, "hair", segs=12, rings=6)
        for side in (1, -1):
            for dy_l, dx_w, z_end, w_l in ((-0.02, 0.17, 0.58, 0.085), (0.01, 0.18, 0.54, 0.095), (0.08, 0.20, 0.48, 0.105), (0.14, 0.14, 0.46, 0.110)):
                path = [
                    (0.06 * side, head_c[1] + dy_l * 0.4, head_c[2] + head_r[2] * 0.88),
                    (dx_w * 0.85 * side, head_c[1] + dy_l, head_c[2]),
                    (dx_w * side, head_c[1] + dy_l + 0.04, z_end + 0.10),
                    (dx_w * 1.10 * side, head_c[1] + dy_l + 0.06, z_end),
                ]
                body.lock(path, w_l, 0.048, hc_v, pal="hair", samples=2, root=0.72, tip_pow=1.35)
        body.lock([(0.0, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.88), (0.0, head_c[1] + 0.15, head_c[2]), (0.0, head_c[1] + 0.19, 0.48)], 0.16, 0.055, hc_v, pal="hair", samples=2, root=0.75, tip_pow=1.3)

    body.tag = "body"
    hip_z, top_z = 0.24, 0.71
    segs = 16
    gown_sec = core.Sec(
        [
            (0.00, 0.02, 0.40, 0.36, 0.38),
            (0.11, 0.02, 0.35, 0.32, 0.34),
            (0.24, 0.01, 0.27, 0.25, 0.27),
            (0.38, 0.00, 0.18, 0.16, 0.18),
            (0.54, -0.01, 0.24, 0.20, 0.21),
            (0.65, -0.02, 0.20, 0.16, 0.17),
            (top_z, -0.05, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    g_rings = [gown_sec.ring(z, segs) for z in gown_sec.z]
    for i, v in enumerate(g_rings[0]):
        sc = 0.032 if (i % 2 == 0) else 0.0
        v.z = sc
        v.x *= 1.05 if (i % 2 == 0) else 0.96
        v.y *= 1.05 if (i % 2 == 0) else 0.96
    with mat_slot(body, "matte"):
        body.loft(g_rings, lambda k, _i: "hi" if k in (0, 4) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "dark", head_r=head_r)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.19 * side, -0.01, 0.62))
        el = Vector((0.29 * side, -0.06, 0.50))
        wr = Vector((0.26 * side, -0.17, 0.44))
        body.sphere(sh, 0.056, 0.056, 0.052, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el], [(0.052, 0.050), (0.064, 0.062)], segs=8, samples=2, pal_fn=lambda k, _i: "hi" if k == 2 else "main", cap_start="main", cap_end="hi")
        catmull_tube(body, [el, wr], [(0.034, 0.034), (0.030, 0.030)], segs=7, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.036, "dark", "dark", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.16 * side, 0.0, 0.06), 0.08, 0.08, 0.05, "main", segs=8, rings=4)

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.24), (0.0, 0.34, 0.24)),
        ("Arm.L", "Body", (0.19, -0.01, 0.62), (0.26, -0.17, 0.44)),
        ("Arm.R", "Body", (-0.19, -0.01, 0.62), (-0.26, -0.17, 0.44)),
        ("Leg.L", "Root", (0.16, 0.0, 0.16), (0.16, 0.0, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.0, 0.16), (-0.16, 0.0, 0.02)),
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
        sculpt_rim="horn",
        sculpt_scale=(0.76, 0.72),
    )
    body.tag = "head"
    for side in (1, -1):
        catmull_tube(
            body,
            [(0.11 * side, head_c[1] + 0.01, head_c[2] + 0.06), (0.22 * side, head_c[1] + 0.02, head_c[2] + 0.16), (0.30 * side, head_c[1] + 0.04, head_c[2] + 0.12)],
            [(0.056, 0.052), (0.048, 0.044), (0.014, 0.014)],
            segs=8,
            samples=2,
            pal_fn="horn",
            cap_start="horn",
            cap_end="horn",
        )

    body.tag = "body"
    hip_z, top_z = 0.34, 0.68
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.02, 0.14, 0.13, 0.14),
            (hip_z + 0.10, 0.00, 0.12, 0.11, 0.12),
            (hip_z + 0.22, -0.01, 0.19, 0.16, 0.17),
            (top_z, -0.05, 0.09, 0.085, 0.09),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "hi", cap_start="hi", cap_end="hi")
    body.sphere((0.0, -0.15, 0.54), 0.072, 0.024, 0.072, "horn", segs=10, rings=5)
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.085, 0.08, head_c, (1, 1, 1), "main", head_r=head_r)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.14 * side, 0.0, hip_z), 0.082, 0.080, 0.080, "horn", segs=10, rings=6)
        lx = 0.14 * side
        body.limb([((lx, 0.0, hip_z - 0.04), 0.042, 0.042), ((lx, -0.02, 0.18), 0.036, 0.036), ((lx, 0.0, 0.04), 0.034, 0.034)], "main", segs=8)
        body.sphere((lx, -0.05, 0.036), 0.054, 0.095, 0.040, "dark", segs=8, rings=5)
        body.cone((lx, -0.13, 0.036), (lx, -0.19, 0.095), 0.026, "dark", segs=6)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.21 * side, 0.0, 0.62))
        el = Vector((0.32 * side, -0.08, 0.54))
        wr = Vector((0.30 * side, -0.22, 0.62))
        body.sphere(sh, 0.078, 0.076, 0.076, "horn", segs=10, rings=6)
        catmull_tube(body, [sh, el, wr], [(0.036, 0.036), (0.032, 0.032), (0.030, 0.030)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="hi")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0.1)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.042, "hi", "hi", fingers=3)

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
    # Crisp origami polygon duck: angular pink faceted prism head + sharp cyan beak ridge + trapezoid torso + cyan chest/feet/tail
    head_c = (0.0, -0.10, 0.56)
    head_r = (0.145, 0.140, 0.122)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=(0.0, -0.11, 0.57),
        flush_r=(0.138, 0.122, 0.118),
        flush_scale=(0.82, 0.78),
        flush_tag="head",
        flush_rim="main",
        flush_protrude=0.010,
    )
    # Angular pink faceted prism head (6-sided origami loft) + sharp cyan origami beak ridge
    body.tag = "head"
    with mat_slot(body, "gloss"):
        hz = head_c[2]
        hy = head_c[1]
        prism_rings = [
            [Vector((-0.11, hy - 0.10, hz - 0.10)), Vector((0.11, hy - 0.10, hz - 0.10)), Vector((0.15, hy + 0.02, hz - 0.09)), Vector((0.10, hy + 0.14, hz - 0.07)), Vector((-0.10, hy + 0.14, hz - 0.07)), Vector((-0.15, hy + 0.02, hz - 0.09))],
            [Vector((-0.12, hy - 0.12, hz + 0.01)), Vector((0.12, hy - 0.12, hz + 0.01)), Vector((0.17, hy + 0.02, hz + 0.01)), Vector((0.12, hy + 0.16, hz + 0.02)), Vector((-0.12, hy + 0.16, hz + 0.02)), Vector((-0.17, hy + 0.02, hz + 0.01))],
            [Vector((-0.09, hy - 0.09, hz + 0.11)), Vector((0.09, hy - 0.09, hz + 0.11)), Vector((0.13, hy + 0.03, hz + 0.13)), Vector((0.08, hy + 0.14, hz + 0.14)), Vector((-0.08, hy + 0.14, hz + 0.14)), Vector((-0.13, hy + 0.03, hz + 0.13))],
        ]
        body.loft(prism_rings, "main", cap_start="main", cap_end="main")
        # Sharp cyan origami beak ridge jutting forward-down cleanly below Joe's smile
        body.bevel_plate(
            [(-0.075, hy - 0.10, hz - 0.065), (0.075, hy - 0.10, hz - 0.065), (0.042, hy - 0.25, hz - 0.125), (-0.042, hy - 0.25, hz - 0.125)],
            (0.0, 0.0, -0.042),
            "dark",
            "hi",
            "dark",
            bevel=0.12,
        )

    # Angular pink trapezoid origami torso + sharp cyan geometric chest wedge
    body.tag = "body"
    hip_z, top_z = 0.16, 0.46
    with mat_slot(body, "gloss"):
        body_rings = [
            [Vector((-0.14, -0.10, hip_z)), Vector((0.14, -0.10, hip_z)), Vector((0.19, 0.05, hip_z)), Vector((0.13, 0.20, hip_z)), Vector((-0.13, 0.20, hip_z)), Vector((-0.19, 0.05, hip_z))],
            [Vector((-0.18, -0.14, hip_z + 0.14)), Vector((0.18, -0.14, hip_z + 0.14)), Vector((0.23, 0.03, hip_z + 0.14)), Vector((0.15, 0.21, hip_z + 0.14)), Vector((-0.15, 0.21, hip_z + 0.14)), Vector((-0.23, 0.03, hip_z + 0.14))],
            [Vector((-0.10, -0.10, top_z)), Vector((0.10, -0.10, top_z)), Vector((0.13, 0.02, top_z)), Vector((0.09, 0.14, top_z)), Vector((-0.09, 0.14, top_z)), Vector((-0.13, 0.02, top_z))],
        ]
        body.loft(body_rings, lambda _k, i: "dark" if i == 0 else "main", cap_start="main", cap_end="main")
        # Faceted cyan geometric chest crystal protruding forward
        body.bevel_plate(
            [(-0.14, -0.13, hip_z + 0.04), (0.14, -0.13, hip_z + 0.04), (0.16, -0.13, hip_z + 0.16), (0.0, -0.13, top_z - 0.02), (-0.16, -0.13, hip_z + 0.16)],
            (0.0, -0.07, 0.0),
            "dark",
            "dark",
            "hi",
            bevel=0.18,
        )
        # Angular faceted neck prism
        body.loft([
            [Vector((-0.08, -0.11, top_z - 0.02)), Vector((0.08, -0.11, top_z - 0.02)), Vector((0.09, 0.02, top_z - 0.02)), Vector((-0.09, 0.02, top_z - 0.02))],
            [Vector((-0.08, -0.13, head_c[2] - 0.06)), Vector((0.08, -0.13, head_c[2] - 0.06)), Vector((0.09, 0.00, head_c[2] - 0.06)), Vector((-0.09, 0.00, head_c[2] - 0.06))],
        ], "main", cap_start="main", cap_end="main")

        # Angular cyan origami pontoon feet (blocky faceted polygon shoes)
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            lx = 0.22 * side
            body.bevel_plate(
                [(lx * 0.72, -0.13, 0.21), (lx * 1.18, -0.19, 0.0), (lx * 1.18, 0.18, 0.0), (lx * 0.72, 0.15, 0.22)],
                (0.065 * side, 0.0, 0.0),
                "dark",
                "hi",
                "dark",
                bevel=0.10,
            )

        # Raised angular cyan origami tail prism
        body.tag = "tail"
        body.bevel_plate([(-0.045, 0.16, 0.22), (0.045, 0.16, 0.22), (0.028, 0.42, 0.62), (-0.028, 0.42, 0.62)], (0.0, 0.08, -0.04), "dark", "hi", "dark", bevel=0.10)

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.04, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.22), (0.0, 0.42, 0.62)),
        ("Arm.L", "Body", (0.16, 0.0, 0.36), (0.24, -0.04, 0.32)),
        ("Arm.R", "Body", (-0.16, 0.0, 0.36), (-0.24, -0.04, 0.32)),
        ("Leg.L", "Root", (0.18, 0.0, 0.18), (0.22, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.0, 0.18), (-0.22, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_tangela_late(spec: dict):
    c = (0.0, 0.0, 0.44)
    r = 0.26
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"shoe": "#d94136"},
        face_mode="flush",
        flush_c=(0.0, -0.06, c[2]),
        flush_r=(0.20, 0.19, 0.20),
        flush_scale=(0.74, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.011,
    )
    # Deep charcoal inner core sphere (NEVER red!)
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere(c, r * 0.86, r * 0.86, r * 0.86, "dark", segs=14, rings=8)

    # Lush woven nest of 24 undulating 3D cobalt-blue vines framing an open oval window around Joe's face
    with mat_slot(body, "matte"):
        for idx in range(24):
            phi0 = -1.25 + 2.50 * (idx / 23.0)
            th0 = idx * 2.39996
            ctrl = []
            for s_k in range(5):
                t = s_k / 4.0
                th = th0 + t * 2.6 + 0.35 * math.sin(idx + t * 3.0)
                ph = max(-1.35, min(1.35, phi0 + 0.35 * math.sin(t * math.pi + idx)))
                vx = math.sin(th) * math.cos(ph)
                vy = -math.cos(th) * math.cos(ph)
                vz = math.sin(ph)
                # Push vines clear of Joe's front face window (-Y, |x|<0.15, |z-0.44|<0.16)
                if vy < -0.35 and abs(vx) < 0.62 and abs(vz) < 0.62:
                    vy = -0.35
                rad_w = r * (0.98 + 0.12 * ((idx + s_k) % 2))
                ctrl.append((c[0] + vx * rad_w, c[1] + vy * rad_w, c[2] + vz * rad_w))
            v_pal = "main" if idx % 2 == 0 else "hi"
            catmull_tube(body, ctrl, [(0.028, 0.028)] * 5, segs=6, samples=2, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

    # Crisp red boots peeking cleanly underneath
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.13 * side
        body.limb([((lx, 0.0, 0.22), 0.036, 0.036), ((lx, -0.02, 0.06), 0.034, 0.034)], "shoe", segs=8)
        body.sphere((lx, -0.06, 0.048), 0.058, 0.095, 0.048, "shoe", segs=9, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, 0.0, 0.56)),
        ("Head", "Body", (0.0, -0.06, 0.44), (0.0, -0.06, 0.66)),
        ("Tail", "Body", (0.0, 0.20, 0.40), (0.0, 0.36, 0.44)),
        ("Arm.L", "Body", (0.20, 0.0, 0.44), (0.34, -0.04, 0.46)),
        ("Arm.R", "Body", (-0.20, 0.0, 0.44), (-0.34, -0.04, 0.46)),
        ("Leg.L", "Root", (0.13, 0.0, 0.22), (0.13, -0.06, 0.02)),
        ("Leg.R", "Root", (-0.13, 0.0, 0.22), (-0.13, -0.06, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.10, c[2]))


def build_chansey_late(spec: dict):
    c = (0.0, 0.02, 0.44)
    rx, ry, rz = 0.33, 0.30, 0.35
    fc = (0.0, 0.02, 0.50)
    fr = (0.315, 0.295, 0.34)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"egg": "#faf0e6"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.68, 0.64),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.014,
    )
    # Smooth plump joyful pink egg body (segs=16, rings=10)
    body.tag = "body"
    body.sphere(c, rx, ry, rz, "main", segs=16, rings=10)
    # Tidy dark-pink belly pouch holding a glossy cream-white egg clearly below Joe's chin
    body.sphere((0.0, -0.21, 0.22), 0.15, 0.11, 0.095, "dark", segs=12, rings=6)
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.24, 0.26), 0.088, 0.082, 0.098, "hi", segs=12, rings=7)

    # 3 soft rounded pink hair/ear tufts per side
    for side in (1, -1):
        for dz_t, dy_t, len_t in ((0.18, 0.02, 0.18), (0.06, 0.04, 0.20), (-0.06, 0.06, 0.16)):
            catmull_tube(
                body,
                [(rx * 0.78 * side, dy_t, c[2] + dz_t), ((rx + len_t * 0.55) * side, dy_t + 0.03, c[2] + dz_t * 1.15), ((rx + len_t) * side, dy_t + 0.06, c[2] + dz_t * 1.25 - 0.04)],
                [(0.048, 0.046), (0.040, 0.038), (0.026, 0.026)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "dark" if k >= 3 else "main",
                cap_start="main",
                cap_end="dark",
            )

    # Cute stubby arms, tail & rounded dark-pink feet
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((rx * 0.96 * side, -0.10, 0.42), 0.072, 0.095, 0.056, "main", segs=8, rings=5)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.18 * side, -0.10, 0.06), 0.088, 0.125, 0.058, "dark", segs=10, rings=5)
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
    fc = (0.0, -0.02, 0.64)
    fr = (0.21, 0.19, 0.26)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.82, 0.78),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.010,
    )
    # Almond tan torso with rounded browless cranium
    body.tag = "body"
    hip_z = 0.36
    hl_sec = core.Sec(
        [
            (hip_z - 0.03, 0.01, 0.15, 0.14, 0.15),
            (hip_z + 0.12, 0.00, 0.21, 0.19, 0.20),
            (fc[2], fc[1], fr[0], fr[1], fr[1] * 1.04),
            (fc[2] + fr[2] * 0.70, fc[1], fr[0] * 0.68, fr[1] * 0.68, fr[1] * 0.72),
            (fc[2] + fr[2] * 0.98, fc[1] + 0.01, 0.07, 0.07, 0.07),
        ],
        pf=0.95,
        pb=1.0,
    )
    body.loft([hl_sec.ring(z, 16) for z in hl_sec.z], "main", cap_start="dark", cap_end="main")

    # Ribbed spring-coiled extendable arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.19 * side, 0.0, 0.62))
        el = Vector((0.32 * side, -0.10, 0.56))
        wr = Vector((0.28 * side, -0.24, 0.68 if side == 1 else 0.48))
        spring_coil_limb(body, [sh, el, wr], 0.034, 0.050, 7, "main", "hi")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.042, "main", "main", fingers=3)

    # Ribbed spring-coiled extendable legs + 3-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.15 * side
        spring_coil_limb(
            body,
            [(lx * 0.85, 0.0, hip_z), (lx * 1.08, -0.05, 0.21), (lx, 0.01, 0.06)],
            0.042,
            0.060,
            6,
            "main",
            "hi",
        )
        arched_paw(body, lx, -0.05, 0.0, 0.115, 0.155, 0.050, "main", pal_claw="horn", claw_count=3)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, fc[2] + 0.16)),
        ("Head", "Body", (0.0, -0.02, fc[2]), (0.0, -0.02, fc[2] + fr[2])),
        ("Tail", "Body", (0.0, 0.18, 0.40), (0.0, 0.34, 0.42)),
        ("Arm.L", "Body", (0.19, 0.0, 0.62), (0.28, -0.24, 0.68)),
        ("Arm.R", "Body", (-0.19, 0.0, 0.62), (-0.28, -0.24, 0.48)),
        ("Leg.L", "Root", (0.15, 0.0, hip_z), (0.15, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.15, 0.0, hip_z), (-0.15, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=fc)


def build_hitmonchan_late(spec: dict):
    head_c = (0.0, -0.07, 0.84)
    head_r = (0.145, 0.138, 0.124)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tunic": "#e2a6c4", "belt": "#1e293b"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="horn",
        sculpt_rim="tunic",
        sculpt_scale=(0.76, 0.72),
    )
    # 5 sculpted tan crown fins
    body.tag = "head"
    for ang_deg, h_p in ((-38, 0.14), (-19, 0.17), (0, 0.19), (19, 0.17), (38, 0.14)):
        a = math.radians(ang_deg)
        body.cone((math.sin(a) * 0.065, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.78), (math.sin(a) * 0.13, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.78 + h_p), 0.036, "horn", segs=6)

    # Pink pleated boxer tunic + crisp dark belt + flared pleated kilt skirt
    body.tag = "body"
    hip_z, top_z = 0.34, 0.70
    tunic = core.Sec(
        [
            (hip_z - 0.09, 0.02, 0.25, 0.23, 0.24),
            (hip_z + 0.04, 0.01, 0.14, 0.13, 0.14),
            (hip_z + 0.16, 0.00, 0.19, 0.16, 0.17),
            (top_z - 0.06, -0.02, 0.18, 0.15, 0.16),
            (top_z, -0.05, 0.10, 0.09, 0.10),
        ],
        pf=0.90,
        pb=1.0,
    )
    t_rings = [tunic.ring(z, 16) for z in tunic.z]
    for i, v in enumerate(t_rings[0]):
        fl = 1.12 if i % 2 == 0 else 0.90
        v.x *= fl
        v.y *= fl
    body.loft(t_rings, lambda k, _i: "belt" if k == 1 else "tunic", cap_start="tunic", cap_end="tunic")
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.095, 0.09, head_c, (1, 1, 1), "horn", head_r=head_r)

    # Raised boxing guard arms + shoulder armor spike pauldrons + BIG crimson boxing gloves
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.20 * side, -0.01, 0.64))
        el = Vector((0.29 * side, -0.10, 0.50))
        wr = Vector((0.23 * side, -0.26, 0.64 if side == 1 else 0.58))
        # Swept shoulder armor pauldron with upward outer spike flange
        body.bevel_plate(
            [(0.12 * side, -0.05, 0.68), (0.28 * side, -0.02, 0.72), (0.31 * side, 0.08, 0.65), (0.14 * side, 0.08, 0.64)],
            (0.0, 0.0, 0.045),
            "horn",
            "tunic",
            "horn",
            bevel=0.18,
        )
        body.cone((0.26 * side, 0.0, 0.70), (0.34 * side, 0.02, 0.78), 0.036, "horn", segs=6)
        catmull_tube(body, [sh, el, wr], [(0.042, 0.042), (0.038, 0.038), (0.036, 0.036)], segs=7, samples=2, pal_fn="horn", cap_start="horn", cap_end="dark")
        with mat_slot(body, "gloss"):
            body.sphere(wr + Vector((0.0, -0.04, 0.02)), 0.088, 0.098, 0.082, "dark", segs=10, rings=6)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.12, hip_z, 0.044, 0.034, "horn", "tunic", claw_count=0, foot_size=(0.10, 0.145, 0.048))

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.36), (0.0, 0.30, 0.36)),
        ("Arm.L", "Body", (0.20, -0.01, 0.64), (0.23, -0.26, 0.64)),
        ("Arm.R", "Body", (-0.20, -0.01, 0.64), (-0.23, -0.26, 0.58)),
        ("Leg.L", "Root", (0.12, 0.0, hip_z), (0.12, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, hip_z), (-0.12, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_lickitung_late(spec: dict):
    head_c = (0.0, -0.08, 0.66)
    head_r = (0.165, 0.155, 0.135)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tongue": "#eb5e88"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
    )
    # Plump round pink dino body + cream belly crescent plates
    body.tag = "body"
    hip_z, top_z = 0.20, 0.55
    segs = 14
    lk_sec = core.Sec(
        [
            (hip_z - 0.04, 0.03, 0.24, 0.22, 0.24),
            (hip_z + 0.10, 0.01, 0.30, 0.28, 0.29),
            (hip_z + 0.24, -0.01, 0.27, 0.25, 0.26),
            (top_z, -0.06, 0.14, 0.13, 0.14),
        ],
        pf=0.92,
        pb=1.0,
    )
    front_i = {0, 1, 13}
    body.loft([lk_sec.ring(z, segs) for z in lk_sec.z], lambda k, i: "hi" if (k in (1, 2) and i in front_i) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.13, 0.12, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)
    # Cream belly crescent plates
    for cz_p, rx_p in ((0.41, 0.17), (0.31, 0.21)):
        body.sphere((0.0, -0.18, cz_p), rx_p, 0.10, 0.038, "hi", segs=12, rings=5)

    # HUGE long curling glossy pink tongue sweeping prominently forward & curving up!
    with mat_slot(body, "gloss"):
        body.tag = "head"
        t_pal = "tongue" if "tongue" in pal else "dark"
        catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.60, head_c[2] - head_r[2] * 0.68),
                (0.02, head_c[1] - 0.22, head_c[2] - 0.18),
                (0.05, head_c[1] - 0.38, head_c[2] - 0.25),
                (0.06, head_c[1] - 0.48, head_c[2] - 0.16),
                (0.04, head_c[1] - 0.44, head_c[2] - 0.04),
            ],
            [(0.068, 0.028), (0.080, 0.026), (0.076, 0.022), (0.060, 0.018), (0.034, 0.012)],
            segs=9,
            samples=3,
            pal_fn=t_pal,
            cap_start=t_pal,
            cap_end=t_pal,
        )

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.25 * side, -0.02, 0.44))
        el = Vector((0.34 * side, -0.10, 0.38))
        wr = Vector((0.30 * side, -0.19, 0.33))
        body.sphere(sh, 0.060, 0.060, 0.056, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.052, 0.050), (0.046, 0.044), (0.042, 0.040)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.038, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.17, hip_z, 0.068, 0.052, "main", "main", pal_claw="horn", claw_count=3, foot_size=(0.12, 0.16, 0.054))

    body.tag = "tail"
    catmull_tube(body, [(0.0, 0.22, 0.22), (0.0, 0.44, 0.25), (0.0, 0.64, 0.34)], [(0.115, 0.105), (0.085, 0.078), (0.032, 0.030)], segs=9, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.22, 0.22), (0.0, 0.64, 0.34)),
        ("Arm.L", "Body", (0.25, -0.02, 0.44), (0.30, -0.19, 0.33)),
        ("Arm.R", "Body", (-0.25, -0.02, 0.44), (-0.30, -0.19, 0.33)),
        ("Leg.L", "Root", (0.17, 0.0, hip_z), (0.17, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.17, 0.0, hip_z), (-0.17, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.18, 0.60))


def build_cubone_family_late(spec: dict):
    is_marowak = spec["id"] == "marowakjoe"
    head_c = (0.0, -0.08, 0.80 if is_marowak else 0.70)
    head_r = (0.162, 0.154, 0.136) if is_marowak else (0.158, 0.150, 0.132)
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
    # Dramatic low-poly ivory dinosaur skull helmet framing Joe's face naturally
    body.tag = "head"
    hc_v = Vector(head_c)
    rx, ry, rz = head_r
    with mat_slot(body, "gloss"):
        # Sculpted overhanging dinosaur skull brow visor + central nasal ridge
        body.bevel_plate(
            [
                (hc_v.x - rx * 0.92, hc_v.y - ry * 0.45, hc_v.z + rz * 0.56),
                (hc_v.x, hc_v.y - ry * 0.92, hc_v.z + rz * 0.52),
                (hc_v.x + rx * 0.92, hc_v.y - ry * 0.45, hc_v.z + rz * 0.56),
                (hc_v.x + rx * 0.80, hc_v.y + ry * 0.45, hc_v.z + rz * 1.05),
                (hc_v.x, hc_v.y - ry * 0.35, hc_v.z + rz * 1.15),
                (hc_v.x - rx * 0.80, hc_v.y + ry * 0.45, hc_v.z + rz * 1.05),
            ],
            (0.0, 0.015, 0.030),
            "skull",
            "horn",
            "skull",
            bevel=0.18,
        )
        # Flared cheekbone wings + twin swept skull horns + temporal fangs
        for side in (1, -1):
            body.bevel_plate(
                [
                    (hc_v.x + rx * 0.85 * side, hc_v.y - ry * 0.42, hc_v.z + rz * 0.42),
                    (hc_v.x + rx * 1.18 * side, hc_v.y - ry * 0.12, hc_v.z - rz * 0.48),
                    (hc_v.x + rx * 0.82 * side, hc_v.y + ry * 0.62, hc_v.z - rz * 0.42),
                    (hc_v.x + rx * 0.92 * side, hc_v.y + ry * 0.55, hc_v.z + rz * 0.58),
                ],
                (0.025 * side, 0.0, 0.0),
                "skull",
                "horn",
                "skull",
                bevel=0.16,
            )
            body.cone(
                (hc_v.x + rx * 0.65 * side, hc_v.y + ry * 0.20, hc_v.z + rz * 0.82),
                (hc_v.x + rx * 1.15 * side, hc_v.y + ry * 1.05, hc_v.z + rz * (1.85 if is_marowak else 1.65)),
                0.042,
                "horn",
                segs=7,
            )
            # Small skull fang tooth at lower cheek rim (clear of face!)
            body.cone((hc_v.x + 0.088 * side, hc_v.y - ry * 0.68, hc_v.z - rz * 0.52), (hc_v.x + 0.088 * side, hc_v.y - ry * 0.72, hc_v.z - rz * 0.88), 0.022, "horn", segs=5)

    # Smooth tan dino torso + flush cream belly
    body.tag = "body"
    hip_z = 0.24 if is_marowak else 0.20
    top_z = 0.66 if is_marowak else 0.55
    r_b = 0.22 if is_marowak else 0.20
    segs = 12
    dino = core.Sec(
        [
            (hip_z - 0.03, 0.03, r_b * 0.88, r_b * 0.82, r_b * 0.88),
            (hip_z + 0.12, 0.01, r_b * 1.04, r_b * 0.94, r_b * 0.98),
            (top_z - 0.10, -0.02, r_b * 0.88, r_b * 0.78, r_b * 0.82),
            (top_z, -0.05, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    front_i = {0, 1, 11}
    body.loft([dino.ring(z, segs) for z in dino.z], lambda _k, i: "hi" if i in front_i else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((r_b * 0.92 * side, -0.01, top_z - 0.08))
        el = Vector(((r_b + 0.09) * side, -0.09, top_z - 0.18))
        wr = Vector(((r_b + 0.07) * side, -0.20, top_z - 0.14 if side == 1 else top_z - 0.24))
        body.sphere(sh, 0.052, 0.050, 0.048, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.044, 0.042), (0.038, 0.036), (0.034, 0.032)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.032, "main", "horn", fingers=3)

    body.tag = "arm_l"
    with mat_slot(body, "gloss"):
        wr_l = Vector((r_b + 0.07, -0.20, top_z - 0.14))
        c_end = wr_l + Vector((0.05, -0.22, 0.24))
        c_bot = wr_l + Vector((-0.02, 0.06, -0.06))
        body.cone(c_bot, c_end, 0.024, "horn", segs=8, r_tip=0.028)
        for kn_dx, kn_dz in ((0.024, 0.024), (-0.024, -0.012)):
            body.sphere(c_end + Vector((kn_dx, 0.0, kn_dz)), 0.034, 0.034, 0.034, "horn", segs=7, rings=5)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.14, hip_z, 0.062, 0.046, "main", "main", pal_claw="horn", claw_count=2, foot_size=(0.105, 0.145, 0.048))

    body.tag = "tail"
    catmull_tube(body, [(0.0, 0.18, hip_z + 0.02), (0.0, 0.38, hip_z), (0.0, 0.56, hip_z + 0.12)], [(0.075, 0.072), (0.052, 0.048), (0.014, 0.014)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.02), (0.0, 0.56, hip_z + 0.12)),
        ("Arm.L", "Body", (r_b * 0.92, -0.01, top_z - 0.08), (r_b + 0.07, -0.20, top_z - 0.14)),
        ("Arm.R", "Body", (-r_b * 0.92, -0.01, top_z - 0.08), (-r_b - 0.07, -0.20, top_z - 0.24)),
        ("Leg.L", "Root", (0.14, 0.0, hip_z), (0.14, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, hip_z), (-0.14, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_drowzee_family_late(spec: dict):
    is_hypno = spec["id"] == "hypnojoe"
    head_c = (0.0, -0.08, 0.85 if is_hypno else 0.72)
    head_r = (0.150, 0.142, 0.128) if is_hypno else (0.162, 0.152, 0.135)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"silver": "#e2e8f0", "fur_ruff": "#f8fafc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.72),
    )
    if is_hypno:
        _register_fx("orb", "Arm.L", (0.28, -0.26, 0.62), (0.28, -0.26, 0.34))

    body.tag = "head"
    if is_hypno:
        for side in (1, -1):
            body.cone((0.10 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.72), (0.20 * side, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.72 + 0.21), 0.046, "main", segs=7)
        # Subtle tapir nose ridge below Joe's chin
        body.sphere((0.0, head_c[1] - head_r[1] * 0.68, head_c[2] - head_r[2] * 0.54), 0.048, 0.052, 0.030, "main", segs=10, rings=5)
    else:
        for side in (1, -1):
            body.sphere((0.14 * side, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.72), 0.056, 0.036, 0.058, "dark", segs=8, rings=5)
        # Prominent downward-curving ribbed tapir trunk snout cleanly below Joe's smile
        catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.65, head_c[2] - head_r[2] * 0.62),
                (0.0, head_c[1] - head_r[1] * 1.15, head_c[2] - head_r[2] * 0.74),
                (0.0, head_c[1] - head_r[1] * 1.38, head_c[2] - head_r[2] * 1.12),
                (0.0, head_c[1] - head_r[1] * 1.24, head_c[2] - head_r[2] * 1.46),
            ],
            [(0.052, 0.044), (0.048, 0.042), (0.044, 0.040), (0.038, 0.036)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    # Chubby pear-shaped Drowzee (wavy yellow/brown split) OR sleek golden Hypno + thick fluffy white neck ruff
    body.tag = "body"
    hip_z = 0.28 if is_hypno else 0.22
    top_z = 0.71 if is_hypno else 0.59
    r_b = 0.22 if is_hypno else 0.245
    segs = 14
    t_sec = core.Sec(
        [
            (hip_z - 0.03, 0.02, r_b * 0.92, r_b * 0.88, r_b * 0.92),
            (hip_z + 0.12, 0.01, r_b * 1.08, r_b * 1.02, r_b * 1.06),
            (hip_z + 0.24, 0.00, r_b * 0.94, r_b * 0.88, r_b * 0.92),
            (top_z, -0.05, 0.11, 0.10, 0.11),
        ],
        pf=0.92,
        pb=1.0,
    )
    rings = [t_sec.ring(z, segs) for z in t_sec.z]
    if not is_hypno:
        for i, v in enumerate(rings[1]):
            v.z += 0.028 * math.sin(4.0 * 2.0 * math.pi * i / segs)
    body.loft(rings, lambda k, _i: ("dark" if (not is_hypno and k == 0) else "main"), cap_start="dark" if not is_hypno else "main", cap_end="main")
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", head_r=head_r)

    if is_hypno:
        fluffy_collar(body, (0.0, -0.05, top_z - 0.01), 0.15, 0.14, "hi", "hi", plumes=14, plume_len=0.16, flare=1.12, droop=-0.04)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((r_b * 0.88 * side, -0.01, top_z - 0.08))
        el = Vector(((r_b + 0.10) * side, -0.09, top_z - 0.14))
        wr = Vector(((r_b + 0.06) * side, -0.24, top_z - 0.08 if (is_hypno and side == 1) else top_z - 0.16))
        body.sphere(sh, 0.054, 0.052, 0.050, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.046, 0.044), (0.040, 0.038), (0.034, 0.032)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.034, "main", "main", fingers=3)

    if is_hypno:
        body.tag = "fx_a"
        with mat_slot(body, "metal"):
            pend_top = Vector((r_b + 0.06, -0.26, top_z - 0.10))
            pend_ring = pend_top + Vector((0.0, 0.0, -0.24))
            body.limb([(pend_top, 0.007, 0.007), (pend_ring + Vector((0, 0, 0.055)), 0.007, 0.007)], "silver", segs=5)
            r_pts = [pend_ring + Vector((0.058 * math.cos(2 * math.pi * i / 10), 0.0, 0.058 * math.sin(2 * math.pi * i / 10))) for i in range(10)]
            r_pts.append(r_pts[0])
            catmull_tube(body, r_pts, [(0.016, 0.016)] * len(r_pts), segs=6, samples=1, pal_fn="silver")

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        leg_col = "main" if is_hypno else "dark"
        biped_leg(body, side, tag, 0.145, hip_z, 0.062, 0.046, leg_col, leg_col, claw_count=2, pal_claw="hi" if is_hypno else "main", foot_size=(0.11, 0.15, 0.048))

    bones = [
        ("Root", None, (0.0, 0.02, 0.10), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, hip_z + 0.04), (0.0, 0.34, hip_z + 0.08)),
        ("Arm.L", "Body", (r_b * 0.88, -0.01, top_z - 0.08), (r_b + 0.06, -0.24, top_z - 0.08)),
        ("Arm.R", "Body", (-r_b * 0.88, -0.01, top_z - 0.08), (-r_b - 0.06, -0.24, top_z - 0.16)),
        ("Leg.L", "Root", (0.145, 0.0, hip_z), (0.145, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.145, 0.0, hip_z), (-0.145, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_mew_late(spec: dict):
    head_c = (0.0, -0.11, 0.68)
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
    # Sleek triangular cat ears
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.105 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.74), (0.165 * side, head_c[1] + 0.04, head_c[2] + head_r[2] * 0.74 + 0.14), 0.046, "main", segs=6)

    # Hovering curled mid-air pink feline torso
    body.tag = "body"
    hip_z, top_z = 0.36, 0.59
    mew_sec = core.Sec(
        [
            (hip_z - 0.04, 0.04, 0.125, 0.12, 0.125),
            (hip_z + 0.07, 0.01, 0.155, 0.145, 0.155),
            (top_z - 0.06, -0.04, 0.12, 0.115, 0.12),
            (top_z, -0.07, 0.085, 0.08, 0.085),
        ],
        pf=0.94,
        pb=1.0,
    )
    body.loft([mew_sec.ring(z, 12) for z in mew_sec.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.06, top_z - 0.02), 0.080, 0.075, head_c, (1, 1, 1), "main", head_r=head_r)

    # Cute small forepaws tucked at chest
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        catmull_tube(body, [(0.10 * side, -0.04, 0.52), (0.14 * side, -0.13, 0.46), (0.09 * side, -0.19, 0.44)], [(0.028, 0.028), (0.023, 0.023), (0.020, 0.020)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")

    # Plump thighs + HUGE elongated oval hind feet angled downward-forward (hovering!)
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.12 * side, 0.02, 0.36), 0.082, 0.082, 0.088, "main", segs=9, rings=6)
        catmull_tube(body, [(0.12 * side, 0.02, 0.34), (0.15 * side, -0.03, 0.21), (0.13 * side, -0.09, 0.14)], [(0.058, 0.056), (0.038, 0.038), (0.044, 0.040)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        # Huge oval feline hind feet angled down
        catmull_tube(
            body,
            [(0.13 * side, -0.06, 0.16), (0.13 * side, -0.12, 0.11), (0.13 * side, -0.18, 0.07)],
            [(0.054, 0.042), (0.064, 0.044), (0.046, 0.032)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    # Long S-curving pink tail rising up and curling gracefully with bulbous pink tip
    body.tag = "tail"
    t_ctrl = [(0.0, 0.15, 0.36), (0.06, 0.36, 0.32), (0.12, 0.50, 0.54), (0.04, 0.44, 0.80), (-0.08, 0.28, 0.98), (-0.14, 0.14, 1.02)]
    catmull_tube(body, t_ctrl, [(0.028, 0.028), (0.022, 0.022), (0.020, 0.020), (0.022, 0.022), (0.030, 0.028), (0.046, 0.042)], segs=8, samples=3, pal_fn="main", cap_start="main", cap_end="main")
    body.sphere(t_ctrl[-1], 0.052, 0.068, 0.048, "main", segs=9, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.18), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.15, 0.36), (0.0, 0.44, 0.78)),
        ("Arm.L", "Body", (0.10, -0.04, 0.52), (0.09, -0.19, 0.44)),
        ("Arm.R", "Body", (-0.10, -0.04, 0.52), (-0.09, -0.19, 0.44)),
        ("Leg.L", "Root", (0.12, 0.02, 0.36), (0.13, -0.18, 0.07)),
        ("Leg.R", "Root", (-0.12, 0.02, 0.36), (-0.13, -0.18, 0.07)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="hover", face_target=head_c)


def build_haunter_late(spec: dict):
    hc = (0.0, -0.02, 0.56)
    hr = (0.24, 0.22, 0.24)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=hc,
        flush_r=hr,
        flush_scale=(0.82, 0.80),
        flush_tag="head",
        flush_rim=None,
        flush_protrude=0.011,
    )
    # Wide spiky indigo ghost head-body + 3 pairs of dramatic swept-back ear spikes
    body.tag = "head"
    body.sphere(hc, hr[0], hr[1], hr[2], "main", segs=16, rings=10)
    for side in (1, -1):
        for dz_s, dy_s, len_s in ((0.14, 0.10, 0.28), (0.04, 0.14, 0.30), (-0.06, 0.16, 0.24)):
            body.cone((0.17 * side, 0.02, hc[2] + dz_s), ((0.17 + len_s * 0.72) * side, dy_s + 0.18, hc[2] + dz_s + 0.04), 0.056, "main", segs=6)

    # Jagged multi-prong spectral wisp tail
    body.tag = "tail"
    for dx_w, dz_w in ((0.0, -0.34), (0.09, -0.28), (-0.09, -0.28)):
        body.cone((dx_w * 0.5, 0.08, 0.38), (dx_w, 0.26, 0.38 + dz_w), 0.068, "dark" if dx_w != 0 else "main", segs=6)

    # Hovering 3-fingered spectral claw hands floating in front
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        wr = Vector((0.32 * side, -0.22, 0.46))
        body.sculpted_claw_hand(wr, Vector((-0.20 * side, -1.0, 0.0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.064, "main", "hi", fingers=3)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.0, 0.30), (0.0, -0.02, 0.46)),
        ("Head", "Body", (0.0, -0.02, 0.46), (0.0, -0.02, hc[2] + hr[2])),
        ("Tail", "Head", (0.0, 0.12, 0.34), (0.0, 0.28, 0.10)),
        ("Arm.L", "Body", (0.30, -0.18, 0.44), (0.42, -0.28, 0.44)),
        ("Arm.R", "Body", (-0.30, -0.18, 0.44), (-0.42, -0.28, 0.44)),
        ("Leg.L", "Root", (0.14, 0.06, 0.22), (0.14, 0.08, 0.08)),
        ("Leg.R", "Root", (-0.14, 0.06, 0.22), (-0.14, 0.08, 0.08)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="float", face_target=hc)


def build_voltorb_family_late(spec: dict):
    is_elec = spec["id"] == "electrodejoe"
    r = 0.25 if is_elec else 0.23
    c = (0.0, 0.0, 0.50)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="flush",
        flush_c=c,
        flush_r=(r, r, r),
        flush_scale=(0.78, 0.78),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.008,
    )
    body.tag = "body"
    segs = 18
    rings = []
    for k in range(11):
        phi = -math.pi / 2 + math.pi * k / 10.0
        cp, sp = math.cos(phi), math.sin(phi)
        r_xy = max(0.015, r * cp)
        rings.append([Vector((r_xy * math.cos(2 * math.pi * i / segs), r_xy * math.sin(2 * math.pi * i / segs), c[2] + r * sp)) for i in range(segs)])
    top_p, bot_p = ("hi", "main") if is_elec else ("main", "hi")
    body.loft(rings, lambda k, _i: "dark" if k == 4 else (top_p if k >= 5 else bot_p), cap_start=bot_p, cap_end=top_p)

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


def build_late_creature(spec: dict):
    """Dispatch a Batch 4-6 spec to its dedicated high-detail builder, falling back cleanly if needed."""
    builder = CUSTOM_LATE_BUILDERS.get(spec.get("id"))
    if builder is not None:
        return builder(spec)
    return _fallback_build_gen1(spec)
