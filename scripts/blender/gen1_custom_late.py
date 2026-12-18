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
        ang = -0.60 + t * 5.85
        rad_spiral = radius * (0.14 + 0.84 * (t ** 0.94))
        tube_r = radius * (0.14 + 0.48 * (t ** 0.88))
        ctrl.append(c + Vector((0.0, math.cos(ang) * rad_spiral, math.sin(ang) * rad_spiral)))
        # Wider laterally so the spiraled shell cradles visibly around the head from front & 3/4 views
        rads.append((tube_r * 1.24, tube_r * 1.02))
    with mat_slot(part, "gloss"):
        catmull_tube(
            part,
            ctrl,
            rads,
            segs=14,
            samples=2,
            pal_fn=lambda k, _i: pal_ridge if k % 3 == 0 else pal_shell,
            cap_start=pal_ridge,
            cap_end=pal_shell,
            up_hint=Vector((1, 0, 0)),
        )
        # Vivid 3D raised spiral whorl coil on both flanks so the ammonite spiral reads immediately
        for side in (1, -1):
            part.sphere((c.x + radius * 0.34 * side, c.y + radius * 0.04, c.z), radius * 0.24, radius * 0.56, radius * 0.56, pal_shell, segs=12, rings=6)
            w_ctrl = []
            w_rads = []
            for j in range(14):
                u = j / 13.0
                a_w = 0.2 + u * 8.2
                rw = radius * (0.08 + 0.46 * u)
                w_ctrl.append(c + Vector((radius * (0.48 + 0.10 * u) * side, math.cos(a_w) * rw, math.sin(a_w) * rw)))
                tr_w = radius * (0.045 + 0.045 * u)
                w_rads.append((tr_w, tr_w))
            catmull_tube(part, w_ctrl, w_rads, segs=6, samples=1, pal_fn=pal_ridge, cap_start=pal_ridge, cap_end=pal_ridge, up_hint=Vector((side, 0, 0)))

        if spikes > 0 and pal_spike:
            for k in range(spikes):
                frac = 0.40 + 0.56 * (k / max(1, spikes - 1))
                idx = min(len(ctrl) - 1, int(frac * (len(ctrl) - 1)))
                p = ctrl[idx]
                dir_out = (p - c).normalized()
                if p.z < c.z - radius * 0.22:
                    continue
                # Center dorsal conical spike + staggered lateral spikes for authentic Omastar silhouette
                part.cone(p + dir_out * (rads[idx][1] * 0.68), p + dir_out * (rads[idx][1] * 2.10), radius * 0.16, pal_spike, segs=7)
                if k % 2 == 1:
                    for side in (1, -1):
                        d_lat = (dir_out + Vector((0.48 * side, 0.0, 0.18))).normalized()
                        part.cone(p + d_lat * (rads[idx][0] * 0.62), p + d_lat * (rads[idx][0] * 1.72), radius * 0.13, pal_spike, segs=6)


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
        pal_extra={"ice_crest": "#2a6cc4", "frost": "#e4f4ff", "claw": "#334155", "beak": "#94a3b8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Bold icy 3-crest crown + crisp raptor beak ridge strictly below chin
    body.tag = "head"
    with mat_slot(body, "gloss"):
        for ang_x, tilt_y, h_c, w_c in ((0.0, 0.16, 0.30, 0.082), (0.098, 0.22, 0.25, 0.068), (-0.098, 0.22, 0.25, 0.068)):
            b = (ang_x * 0.60, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.78)
            m = (ang_x * 1.18, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.78 + h_c * 0.55)
            t = (ang_x * 1.65, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.78 + h_c)
            curved_blade(body, b, m, t, w_c * 0.92, w_c * 1.15, 0.030, "ice_crest", "dark", up_hint=Vector((0, -1, 0)))
        sculpt_beak_ridge(body, head_c, head_r, 0.072, 0.050, "beak", drop_z=0.040, pal_under="dark")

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
    body.loft([torso.ring(z, 12) for z in torso.z], lambda _k, i: "frost" if i in (0, 1, 11) else "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.105, 0.095, head_c, (1, 1, 1), "main", pal_front="frost", head_r=head_r)
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.09, 0.50), 0.195, 0.185, 0.180, "frost", segs=12, rings=6)
        for px, pz, pw, plen in (
            (0.0, 0.60, 0.13, 0.25),
            (0.080, 0.57, 0.10, 0.20),
            (-0.080, 0.57, 0.10, 0.20),
            (0.0, 0.44, 0.12, 0.18),
        ):
            curved_blade(body, (px, -0.21, pz), (px * 1.06, -0.25, pz - plen * 0.5), (px * 0.70, -0.20, pz - plen), pw * 0.85, pw, 0.022, "frost", "wing", up_hint=Vector((0, -1, 0)))

    # Majestic broader sweeping arched multi-feather ice wings
    feathers = [
        (0.18, 0.28, 0.18, -0.22, 0.15),
        (0.34, 0.38, 0.24, -0.20, 0.15),
        (0.50, 0.48, 0.28, -0.14, 0.15),
        (0.66, 0.56, 0.30, -0.08, 0.14),
        (0.82, 0.60, 0.30, 0.00, 0.13),
        (0.98, 0.58, 0.28, 0.08, 0.11),
        (1.14, 0.48, 0.24, 0.16, 0.09),
    ]
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        arched_bird_wing(
            body,
            side,
            tag,
            shoulder=(0.17, 0.0, 0.58),
            elbow=(0.46, 0.06, 0.76),
            wrist=(0.78, 0.14, 0.90),
            tip=(1.12, 0.24, 1.02),
            feather_specs=feathers,
            pal_covert="main",
            pal_flight="wing",
            pal_accent="frost",
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.11, hip_z, 0.044, 0.026, "dark", "dark", pal_claw="claw", claw_count=3, foot_size=(0.09, 0.13, 0.040))

    # Sweeping curling glacier ribbon tail looping dramatically into view
    body.tag = "tail"
    tail_ctrl = [
        (0.0, 0.15, 0.30),
        (0.18, 0.44, 0.18),
        (0.46, 0.58, 0.24),
        (0.52, 0.34, 0.48),
        (0.28, 0.14, 0.72),
        (-0.08, 0.26, 0.86),
        (-0.34, 0.46, 0.76),
    ]
    catmull_tube(
        body,
        tail_ctrl,
        [(0.10, 0.032), (0.125, 0.028), (0.135, 0.024), (0.120, 0.020), (0.096, 0.016), (0.066, 0.012), (0.018, 0.008)],
        segs=8,
        samples=3,
        pal_fn=lambda k, _i: "wing" if k >= 7 else "main",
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
        pal_extra={"claw": "#d99b16"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Jagged electric crown spikes + sharp amber raptor beak strictly below chin
    body.tag = "head"
    for ang_deg, h_sp, b_sp in ((-52, 0.28, 0.054), (-22, 0.33, 0.058), (22, 0.33, 0.058), (52, 0.28, 0.054), (0, 0.28, 0.052)):
        a = math.radians(ang_deg)
        p0 = (math.sin(a) * 0.055, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.75)
        p1 = (math.sin(a) * (0.08 + h_sp), head_c[1] + 0.14, head_c[2] + head_r[2] * 0.75 + math.cos(a) * h_sp)
        body.cone(p0, p1, b_sp, "main", segs=5)
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.138, 0.056, "horn", drop_z=0.042, pal_under="dark")

    # Sleeker electric raptor torso + clean yellow starburst collar ruff
    body.tag = "body"
    hip_z, top_z = 0.28, 0.67
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.08, 0.14, 0.13, 0.15),
            (hip_z + 0.14, 0.01, 0.22, 0.20, 0.20),
            (hip_z + 0.28, -0.05, 0.19, 0.18, 0.18),
            (top_z, -0.09, 0.11, 0.10, 0.11),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.105, 0.095, head_c, (1, 1, 1), "main", head_r=head_r)
    for i in range(14):
        ang = -math.pi / 2 + 2.0 * math.pi * i / 14
        p0 = Vector((math.cos(ang) * 0.12, -0.06 + math.sin(ang) * 0.10, 0.61))
        p1 = Vector((math.cos(ang) * 0.36, -0.08 + math.sin(ang) * 0.26, 0.56 if i % 2 == 0 else 0.48))
        body.cone(p0, p1, 0.052, "main", segs=5)

    # Majestic broader razor-sharp double-tier yellow/black jagged thunder-wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.17 * side, 0.0, 0.58))
        el = Vector((0.50 * side, 0.06, 0.72))
        wr = Vector((0.86 * side, 0.14, 0.86))
        tp = Vector((1.24 * side, 0.24, 0.98))
        body.sphere(sh, 0.052, 0.052, 0.050, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr, tp], [(0.048, 0.042), (0.038, 0.032), (0.030, 0.026), (0.012, 0.012)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        spar = core.catmull([sh, el, wr, tp], samples=4)
        for t_u, dx_f, dy_f, dz_f in ((0.18, 0.30, 0.20, -0.30), (0.36, 0.44, 0.24, -0.22), (0.54, 0.54, 0.26, -0.10), (0.72, 0.60, 0.26, 0.04), (0.90, 0.62, 0.24, 0.18)):
            idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
            b = spar[idx] + Vector((0.0, 0.045, -0.045))
            m = b + Vector((dx_f * 0.50 * side, dy_f * 0.50, dz_f * 0.50))
            tip = b + Vector((dx_f * side, dy_f, dz_f))
            curved_blade(body, b, m, tip, 0.135, 0.160, 0.026, "dark", "dark", up_hint=Vector((0.0, 0.88, 0.42)))
        for t_u, dx_f, dy_f, dz_f in ((0.16, 0.28, 0.16, -0.24), (0.34, 0.40, 0.20, -0.15), (0.52, 0.50, 0.22, -0.05), (0.70, 0.56, 0.22, 0.07), (0.88, 0.58, 0.20, 0.20), (1.0, 0.44, 0.18, 0.26)):
            idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
            b = spar[idx]
            m = b + Vector((dx_f * 0.50 * side, dy_f * 0.50, dz_f * 0.50))
            tip = b + Vector((dx_f * side, dy_f, dz_f))
            curved_blade(body, b, m, tip, 0.125, 0.150, 0.028, "main", "hi", up_hint=Vector((0.0, 0.88, 0.42)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.115, hip_z, 0.044, 0.028, "horn", "horn", pal_claw="dark", claw_count=3, foot_size=(0.095, 0.138, 0.040))

    body.tag = "tail"
    for ang_deg, len_t, pal_t in ((-34, 0.44, "main"), (-12, 0.52, "dark"), (12, 0.52, "main"), (34, 0.44, "dark")):
        a = math.radians(ang_deg)
        p0 = (math.sin(a) * 0.05, 0.16, 0.32)
        p1 = (math.sin(a) * 0.26, 0.16 + math.cos(a) * len_t, 0.36 + abs(ang_deg) * 0.002)
        body.cone(p0, p1, (0.058, 0.030), pal_t, segs=5)

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.09, top_z)),
        ("Head", "Body", (0.0, -0.09, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.32), (0.0, 0.58, 0.38)),
        ("Arm.L", "Body", (0.17, 0.0, 0.58), (1.02, 0.20, 0.88)),
        ("Arm.R", "Body", (-0.17, 0.0, 0.58), (-1.02, 0.20, 0.88)),
        ("Leg.L", "Root", (0.115, 0.0, hip_z), (0.115, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.115, 0.0, hip_z), (-0.115, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c)


def build_moltresjoe(spec: dict):
    head_c = (0.0, -0.10, 0.80)
    head_r = (0.150, 0.145, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"flame": "#df4620", "flame_in": "#f7cf46", "claw": "#b45309"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    _register_fx("flame", "Tail", (0.0, 0.16, 0.31), (0.0, 0.68, 0.52))

    # Taller blazing flame head crown + sharp beak strictly below chin
    body.tag = "head"
    with mat_slot(body, "emissive"):
        for dx, tilt_y, h_f, w_f in ((0.0, 0.24, 0.38, 0.092), (0.075, 0.28, 0.28, 0.072), (-0.075, 0.28, 0.28, 0.072)):
            curved_blade(body, (dx * 0.6, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.78), (dx * 1.1, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.78 + h_f * 0.55), (dx * 1.4, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.78 + h_f), w_f * 0.88, w_f * 1.06, 0.028, "flame", "flame_in", up_hint=Vector((0, -1, 0)))
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.118, 0.048, "horn", drop_z=0.040, pal_under="dark")

    # Sleeker golden-tan raptor body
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

    # Majestic broader blazing multi-layered flame wings
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.16 * side, 0.0, 0.58))
        el = Vector((0.48 * side, 0.06, 0.74))
        wr = Vector((0.82 * side, 0.14, 0.88))
        tp = Vector((1.16 * side, 0.22, 1.00))
        body.sphere(sh, 0.050, 0.050, 0.048, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr, tp], [(0.046, 0.040), (0.036, 0.030), (0.028, 0.024), (0.012, 0.012)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="flame")
        spar = core.catmull([sh, el, wr, tp], samples=4)
        with mat_slot(body, "emissive"):
            for t_u, fl, fb, fd, fw in (
                (0.14, 0.26, 0.24, -0.18, 0.17),
                (0.30, 0.36, 0.28, -0.12, 0.19),
                (0.46, 0.46, 0.30, -0.02, 0.19),
                (0.62, 0.52, 0.30, 0.08, 0.18),
                (0.78, 0.54, 0.28, 0.18, 0.16),
                (0.94, 0.48, 0.24, 0.28, 0.13),
            ):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx]
                m = b + Vector((fl * 0.52 * side, fb * 0.52, fd * 0.42 + 0.05))
                t = b + Vector((fl * side, fb, fd + 0.08))
                curved_blade(body, b, m, t, fw * 1.15, fw * 1.38, 0.032, "flame", "flame_in", up_hint=Vector((0.0, 0.88, 0.42)))
            for t_u, fl, fb, fd, fw in ((0.22, 0.16, 0.10, 0.24, 0.11), (0.46, 0.20, 0.12, 0.30, 0.12), (0.70, 0.22, 0.12, 0.30, 0.12), (0.90, 0.20, 0.10, 0.24, 0.10)):
                idx = min(len(spar) - 1, int(round(t_u * (len(spar) - 1))))
                b = spar[idx] + Vector((0.0, -0.01, 0.015))
                m = b + Vector((fl * 0.5 * side, fb * 0.5, fd * 0.55))
                t = b + Vector((fl * side, fb, fd))
                curved_blade(body, b, m, t, fw, fw * 1.20, 0.028, "flame_in", "flame", up_hint=Vector((0.0, -0.8, 0.6)))

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.105, hip_z, 0.042, 0.025, "horn", "horn", pal_claw="claw", claw_count=3, foot_size=(0.088, 0.125, 0.038))

    # Richer fiery tail plumes flaring boldly upward/outward
    body.tag = "tail"
    with mat_slot(body, "emissive"):
        for dx, dz_off, len_f, w_f, b_tag in (
            (0.0, 0.06, 0.74, 0.18, "fx_a"),
            (0.14, 0.12, 0.64, 0.16, "fx_b"),
            (-0.14, 0.12, 0.64, 0.16, "fx_a"),
            (0.08, -0.02, 0.52, 0.14, "tail"),
            (-0.08, -0.02, 0.52, 0.14, "tail"),
        ):
            body.tag = b_tag
            b = Vector((dx * 0.4, 0.16, 0.31))
            m = Vector((dx * 1.15, 0.16 + len_f * 0.52, 0.36 + dz_off + 0.12))
            t = Vector((dx * 1.65, 0.16 + len_f, 0.48 + dz_off * 2.0))
            curved_blade(body, b, m, t, w_f * 1.12, w_f * 1.36, 0.032, "flame", "flame_in", up_hint=Vector((0.55 if dx >= 0 else -0.55, 0.2, 0.8)))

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
    head_c = (0.0, -0.20, 0.70)
    head_r = (0.158, 0.168, 0.128)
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
    # Fiercer angular swept-back dual head crests + stronger reptilian jaw below chin
    body.tag = "head"
    for side in (1, -1):
        curved_blade(
            body,
            (0.080 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.68),
            (0.165 * side, head_c[1] + 0.22, head_c[2] + head_r[2] * 0.75 + 0.16),
            (0.250 * side, head_c[1] + 0.44, head_c[2] + head_r[2] * 0.75 + 0.30),
            0.090,
            0.070,
            0.030,
            "main",
            "dark",
            up_hint=Vector((0, -1, 0)),
        )
    sculpt_beak_ridge(body, head_c, head_r, 0.26, 0.130, "main", drop_z=0.048, pal_under="dark")
    for side in (1, -1):
        for dy_t in (0.08, 0.16):
            body.cone((0.036 * side, head_c[1] - head_r[1] * 0.85 - dy_t, head_c[2] - head_r[2] * 0.68), (0.028 * side, head_c[1] - head_r[1] * 0.85 - dy_t, head_c[2] - head_r[2] * 0.68 + 0.038), 0.014, "claw", segs=4)

    # Forward-angled soaring pterosaur torso
    body.tag = "body"
    hip_z, top_z = 0.26, 0.61
    torso = core.Sec(
        [
            (hip_z - 0.04, 0.10, 0.14, 0.13, 0.15),
            (hip_z + 0.12, 0.02, 0.20, 0.18, 0.19),
            (hip_z + 0.24, -0.07, 0.19, 0.18, 0.17),
            (top_z, -0.15, 0.105, 0.095, 0.105),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([torso.ring(z, 12) for z in torso.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.14, top_z - 0.02), 0.10, 0.095, head_c, (1, 1, 1), "main", head_r=head_r)

    # Wider jagged purple bat-wings with wing claws (preserving bat_wing winding symmetry)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        bat_wing(
            body,
            side,
            tag,
            shoulder=(0.15, -0.03, 0.54),
            elbow=(0.50, 0.06, 0.80),
            tip=(1.34, 0.28, 1.06),
            bottom_pts=[
                (1.08, 0.28, 0.68),
                (0.94, 0.28, 0.42),
                (0.74, 0.24, 0.52),
                (0.58, 0.20, 0.34),
                (0.38, 0.16, 0.44),
                (0.22, 0.10, 0.28),
            ],
            pal_strut="main",
            pal_mem="wing",
            pal_mem_back="dark",
            thumb_claw=True,
        )

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.125, hip_z, 0.056, 0.032, "main", "dark", pal_claw="claw", claw_count=3, foot_size=(0.108, 0.150, 0.046))

    # Sleek tail + bold barbed arrow tip
    body.tag = "tail"
    t_pts = [(0.0, 0.18, 0.28), (0.0, 0.46, 0.22), (0.0, 0.76, 0.26), (0.0, 1.04, 0.38)]
    catmull_tube(body, t_pts, [(0.062, 0.058), (0.044, 0.042), (0.030, 0.028), (0.018, 0.018)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
    body.bevel_plate(
        [(0.0, 0.98, 0.36), (0.21, 0.93, 0.34), (0.0, 1.30, 0.48), (-0.21, 0.93, 0.34)],
        0.032,
        "main",
        "dark",
        "dark",
        bevel=0.18,
    )

    bones = [
        ("Root", None, (0.0, 0.04, 0.14), (0.0, 0.04, hip_z)),
        ("Body", "Root", (0.0, 0.04, hip_z), (0.0, -0.15, top_z)),
        ("Head", "Body", (0.0, -0.15, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.18, 0.28), (0.0, 0.98, 0.36)),
        ("Arm.L", "Body", (0.16, -0.03, 0.54), (1.14, 0.26, 0.96)),
        ("Arm.R", "Body", (-0.16, -0.03, 0.54), (-1.14, 0.26, 0.96)),
        ("Leg.L", "Root", (0.12, 0.0, hip_z), (0.12, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.12, 0.0, hip_z), (-0.12, -0.04, 0.02)),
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
    for dx, tilt_y, h_c in ((0.0, 0.10, 0.175), (0.040, 0.14, 0.145), (-0.040, 0.14, 0.145)):
        curved_blade(body, (dx * 0.6, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.84), (dx, head_c[1] + tilt_y * 0.5, head_c[2] + head_r[2] * 0.84 + h_c * 0.55), (dx * 1.2, head_c[1] + tilt_y, head_c[2] + head_r[2] * 0.84 + h_c), 0.032, 0.038, 0.018, "main", "dark")
    with mat_slot(body, "gloss"):
        sculpt_beak_ridge(body, head_c, head_r, 0.092, 0.076, "horn", drop_z=0.018)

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
    front_i = {0, 1, 2, 12, 13}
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
        body.limb([((lx * 0.9, 0.0, hip_z), 0.038, 0.038), ((lx, 0.01, 0.04), 0.026, 0.026)], "horn", segs=7, cap_start="horn", cap_end="horn")
        body.bevel_plate([(lx, 0.02, 0.0), (lx + 0.070, -0.105, 0.0), (lx, -0.132, 0.0), (lx - 0.070, -0.105, 0.0)], (0.0, 0.0, 0.030), "horn", "horn", "horn", bevel=0.22)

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
    head_c = (0.0, -0.16, 1.00)
    head_r = (0.182, 0.172, 0.142)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"crest": "#2d7ad8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Sharp 3-point blue dragon crest + swept dragon brow/cheek fins + long flowing cream barbels
    body.tag = "head"
    for dx, dz_off, len_c in ((0.0, 0.34, 0.19), (0.155, 0.24, 0.16), (-0.155, 0.24, 0.16)):
        curved_blade(body, (dx * 0.42, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.76), (dx * 0.98, head_c[1] + 0.09, head_c[2] + head_r[2] * 0.76 + dz_off * 0.55), (dx * 1.32, head_c[1] + 0.18, head_c[2] + head_r[2] * 0.76 + dz_off), 0.056, 0.068, 0.024, "main", "dark")

    # Swept sculpted fierce dragon brow plates & tucked U-curved lower dragon snout/jaw (strictly below chin, zero boxy shelf)
    with mat_slot(body, "matte"):
        for side in (1, -1):
            # Fierce swept upper brow horn-ridge
            curved_blade(
                body,
                (0.05 * side, head_c[1] - head_r[1] * 0.72, head_c[2] + head_r[2] * 0.42),
                (0.14 * side, head_c[1] - head_r[1] * 0.62, head_c[2] + head_r[2] * 0.76),
                (0.24 * side, head_c[1] - 0.02, head_c[2] + head_r[2] * 1.05),
                0.044,
                0.056,
                0.024,
                "dark",
                "main",
                up_hint=Vector((0, -1, 0.3)),
            )
            # Swept-back fanned cheek fins
            for f_dz in (-0.01, 0.06):
                curved_blade(body, (0.155 * side, head_c[1] + 0.02, head_c[2] + f_dz), (0.29 * side, head_c[1] + 0.11, head_c[2] + f_dz + 0.04), (0.40 * side, head_c[1] + 0.24, head_c[2] + f_dz + 0.08), 0.054, 0.072, 0.018, "hi", "main", up_hint=Vector((0, 1, 0)))

        # Sleek contoured U-arc lower dragon jaw wrapping snugly UNDER Joe's chin (clean cream under-jaw, tapered forward)
        jaw_arc = [
            (0.145, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.68),
            (0.115, head_c[1] - 0.11, head_c[2] - head_r[2] * 0.90),
            (0.000, head_c[1] - 0.17, head_c[2] - head_r[2] * 1.02),
            (-0.115, head_c[1] - 0.11, head_c[2] - head_r[2] * 0.90),
            (-0.145, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.68),
        ]
        catmull_tube(
            body,
            jaw_arc,
            [(0.042, 0.038), (0.044, 0.036), (0.042, 0.032), (0.044, 0.036), (0.042, 0.038)],
            segs=8,
            samples=2,
            pal_fn=lambda k, i: "hi" if (2 <= k <= 6 and i in (1, 2, 3)) else "main",
            cap_start="main",
            cap_end="main",
            up_hint=Vector((0, 0, 1)),
        )
        # Ivory fangs at lower jaw corners + longer graceful curling cream barbels
        for side in (1, -1):
            with mat_slot(body, "gloss"):
                body.cone((0.092 * side, head_c[1] - 0.13, head_c[2] - head_r[2] * 0.80), (0.098 * side, head_c[1] - 0.14, head_c[2] - head_r[2] * 0.34), 0.020, "horn", segs=6)
            catmull_tube(
                body,
                [
                    (0.135 * side, head_c[1] - 0.09, head_c[2] - head_r[2] * 0.78),
                    (0.27 * side, head_c[1] - 0.19, head_c[2] - 0.18),
                    (0.39 * side, head_c[1] - 0.12, head_c[2] - 0.38),
                    (0.31 * side, head_c[1] - 0.07, head_c[2] - 0.54),
                    (0.21 * side, head_c[1] - 0.14, head_c[2] - 0.50),
                ],
                [(0.024, 0.024), (0.019, 0.019), (0.015, 0.015), (0.010, 0.010), (0.005, 0.005)],
                segs=6,
                samples=2,
                pal_fn="hi",
                cap_start="hi",
                cap_end="hi",
            )

    # Towering dramatic multi-arch rearing sea-serpent spine with clean segmented cream belly plates
    z_c = 0.13
    ctrl = [
        (0.48, 0.72, z_c + 0.08),
        (0.42, 0.42, z_c + 0.01),
        (0.16, 0.18, z_c),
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
        if nrm.dot(belly_dir) > 0.26 or (center.z > 0.50 and nrm.y < -0.40):
            return "hi"
        return "main"

    # Richer segmented cream belly scute bands integrated cleanly along chest & coils
    def gyar_scute_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_dir) > 0.22 or (center.z > 0.46 and nrm.y < -0.34):
            return "hi"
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

    # Sharper multi-prong razor white dorsal blades strictly along +Y/+Z outer spine (clear of lower coils)
    for idx in (11, 15, 19, 23):
        if idx < len(pts) - 1:
            body.tag = "tail" if idx < 11 else "body"
            p = pts[idx]
            for dz_b, len_b in ((0.0, 0.38), (0.09, 0.28)):
                curved_blade(body, (p.x, p.y + 0.09, p.z + 0.04 + dz_b * 0.4), (p.x, p.y + 0.26, p.z + 0.14 + dz_b), (p.x, p.y + len_b + 0.08, p.z + 0.26 + dz_b * 1.3), 0.074, 0.098, 0.020, "horn", "dark", up_hint=Vector((1, 0, 0)))

    # Broad fanned Gyarados tail fin at tail tip
    body.tag = "tail"
    t0 = Vector(ctrl[0])
    for dz_f, dy_f in ((0.11, 0.18), (0.0, 0.24), (-0.09, 0.18)):
        curved_blade(body, t0, t0 + Vector((0.10, dy_f * 0.55, dz_f * 0.55)), t0 + Vector((0.20, dy_f, dz_f)), 0.064, 0.088, 0.018, "main", "hi")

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
    head_c = (0.0, -0.10, 0.84)
    head_r = (0.158, 0.152, 0.136)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # Cute curled wing-ears + rounded white snout below chin + white forehead pearl
    body.tag = "head"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.72, head_c[2] - head_r[2] * 0.74), 0.072, 0.056, 0.036, "hi", segs=10, rings=6)
    body.sphere((0.0, head_c[1] - head_r[1] * 0.80, head_c[2] + head_r[2] * 0.78), 0.024, 0.017, 0.024, "hi", segs=8, rings=5)
    for side in (1, -1):
        body.sphere((0.132 * side, head_c[1] + 0.02, head_c[2] + 0.01), 0.036, 0.032, 0.044, "hi", segs=8, rings=5)
        for idx, (dz, span, tilt_y) in enumerate(((0.052, 0.22, 0.08), (-0.002, 0.170, 0.09), (-0.050, 0.125, 0.09))):
            curved_blade(body, (0.130 * side, head_c[1] + 0.02, head_c[2] + dz), ((0.145 + span * 0.55) * side, head_c[1] + tilt_y * 0.6, head_c[2] + dz + 0.06), ((0.145 + span) * side, head_c[1] + tilt_y + 0.02, head_c[2] + dz + 0.085 - idx * 0.012), 0.048, 0.062, 0.016, "hi", "hi", up_hint=Vector((0, 1, 0)))

    # Graceful taller serpentine sky-blue body with clean cream underbelly
    z_c = 0.105
    ctrl = [
        (0.24, 0.50, z_c + 0.02),
        (0.28, 0.22, z_c),
        (0.06, 0.04, z_c),
        (-0.20, 0.12, z_c + 0.01),
        (-0.20, 0.38, z_c + 0.04),
        (0.00, 0.36, 0.30),
        (0.00, 0.16, 0.48),
        (0.00, -0.02, 0.64),
        (0.00, -0.09, 0.76),
    ]
    rads = [0.026, 0.068, 0.096, 0.106, 0.106, 0.102, 0.094, 0.084, 0.074]
    belly_ref = Vector((0.0, -0.82, -0.57)).normalized()

    def drat_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_ref) > 0.30 or (center.z > 0.36 and nrm.y < -0.40):
            return "hi"
        return "main"

    catmull_tube(body, ctrl, rads, segs=12, samples=4, tag_fn=lambda t: "tail" if t < 0.35 else "body", cap_start="main", cap_end="main", pal_pos_fn=drat_pal)

    bones = [
        ("Root", None, (0.0, 0.18, z_c), (0.0, 0.14, 0.30)),
        ("Body", "Root", (0.0, 0.14, 0.30), (0.0, -0.09, 0.76)),
        ("Head", "Body", (0.0, -0.09, 0.76), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", (0.0, 0.24, z_c), ctrl[0]),
        ("Arm.L", "Body", (0.10, 0.0, 0.54), (0.20, -0.04, 0.52)),
        ("Arm.R", "Body", (-0.10, 0.0, 0.54), (-0.20, -0.04, 0.52)),
        ("Leg.L", "Root", (0.16, 0.12, z_c), (0.16, 0.12, 0.02)),
        ("Leg.R", "Root", (-0.16, 0.12, z_c), (-0.16, 0.12, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


def build_dragonairjoe(spec: dict):
    head_c = (0.0, -0.10, 1.02)
    head_r = (0.152, 0.146, 0.130)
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

    # Ivory forehead horn + subtle white snout contour below chin + taller sweeping feathered wing-ears
    body.tag = "head"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.70, head_c[2] - head_r[2] * 0.76), 0.064, 0.050, 0.032, "hi", segs=10, rings=6)
    with mat_slot(body, "gloss"):
        body.cone((0.0, head_c[1] - 0.05, head_c[2] + head_r[2] * 0.76), (0.0, head_c[1] - 0.14, head_c[2] + head_r[2] * 0.76 + 0.19), 0.026, "horn", segs=7)
    for side in (1, -1):
        body.sphere((0.126 * side, head_c[1] + 0.02, head_c[2] + 0.02), 0.038, 0.034, 0.048, "hi", segs=8, rings=5)
        for idx, (dz, span, tilt_y) in enumerate(((0.10, 0.35, 0.10), (0.025, 0.27, 0.11), (-0.045, 0.20, 0.11))):
            curved_blade(body, (0.124 * side, head_c[1] + 0.02, head_c[2] + dz), ((0.145 + span * 0.55) * side, head_c[1] + tilt_y * 0.6, head_c[2] + dz + 0.08), ((0.145 + span) * side, head_c[1] + tilt_y + 0.02, head_c[2] + dz + 0.15 - idx * 0.015), 0.058, 0.078, 0.018, "hi", "hi", up_hint=Vector((0, 1, 0)))

    # Taller graceful S-coiled cerulean dragon with crisp front-facing cream underbelly
    z_c = 0.11
    ctrl = [
        (0.36, 0.68, z_c + 0.18),
        (0.38, 0.34, z_c),
        (0.08, 0.06, z_c),
        (-0.28, 0.18, z_c + 0.01),
        (-0.28, 0.52, z_c + 0.06),
        (0.04, 0.52, 0.38),
        (0.04, 0.26, 0.60),
        (0.00, 0.08, 0.78),
        (0.00, -0.04, 0.89),
        (0.00, -0.09, 0.95),
    ]
    rads = [0.024, 0.068, 0.098, 0.116, 0.116, 0.108, 0.098, 0.086, 0.074, 0.066]
    belly_ref = Vector((0.0, -0.82, -0.57)).normalized()

    def dair_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.dot(belly_ref) > 0.30 or (center.z > 0.44 and nrm.y < -0.40):
            return "hi"
        return "main"

    catmull_tube(body, ctrl, rads, segs=12, samples=4, tag_fn=lambda t: "tail" if t < 0.36 else "body", cap_start="main", cap_end="main", pal_pos_fn=dair_pal)

    # 3 luminous glowing sapphire crystal orbs with white bezel collars: throat rigidly weighted to body, twin tail orbs rigidly to tail
    body.tag = "body"
    body.sphere((0.0, -0.045, 0.77), 0.070, 0.060, 0.070, "hi", segs=10, rings=6)
    with mat_slot(body, "emissive"):
        body.sphere((0.0, -0.068, 0.77), 0.062, 0.060, 0.062, "orb", segs=10, rings=6)
        body.tag = "tail"
        body.sphere((0.36, 0.68, z_c + 0.18), 0.052, 0.052, 0.052, "orb", segs=9, rings=5)
        body.sphere((0.37, 0.52, z_c + 0.08), 0.044, 0.044, 0.044, "orb", segs=9, rings=5)

    bones = [
        ("Root", None, (0.0, 0.22, z_c), (0.02, 0.16, 0.36)),
        ("Body", "Root", (0.02, 0.16, 0.36), (0.0, -0.09, 0.94)),
        ("Head", "Body", (0.0, -0.09, 0.94), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Root", (0.0, 0.32, z_c), ctrl[0]),
        ("Arm.L", "Body", (0.10, 0.0, 0.68), (0.20, -0.04, 0.66)),
        ("Arm.R", "Body", (-0.10, 0.0, 0.68), (-0.20, -0.04, 0.66)),
        ("Leg.L", "Root", (0.18, 0.16, z_c), (0.18, 0.16, 0.02)),
        ("Leg.R", "Root", (-0.18, 0.16, z_c), (-0.18, 0.16, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="serpent", face_target=head_c)


def build_doduo_family_late(spec: dict):
    is_dodrio = spec["id"] == "dodriojoe"
    # v6: tall long-legged ostrich silhouette (long spindly tan legs, plump feathery body, long S-curved necks)
    if is_dodrio:
        hip_z, body_cz, body_r = 0.66, 0.89, 0.295
        head_c = (0.0, -0.10, 1.66)
        head_r = (0.142, 0.132, 0.126)
        extras = [
            ("arm_l", (0.33, -0.13, 1.50), (0.134, 0.124, 0.118), "main", None, (0.86, 0.82)),
            ("arm_r", (-0.33, -0.13, 1.50), (0.134, 0.124, 0.118), "main", None, (0.86, 0.82)),
        ]
    else:
        hip_z, body_cz, body_r = 0.52, 0.73, 0.265
        head_c = (0.18, -0.10, 1.32)
        head_r = (0.146, 0.136, 0.128)
        extras = [("arm_l", (-0.18, -0.10, 1.14), head_r, "main", None, (0.86, 0.82))]

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#e2e8f0", "tail_plume": "#f0a4a0"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.86, 0.82),
        extra_sculpted_heads=extras,
    )
    # Crown feather plumes (Dodrio only) + crisp beak strictly below chin on each head
    head_list = [("head", head_c, head_r)] + [(t, ec, er) for t, ec, er, _, _, _ in extras]
    for h_tag, hc, hr in head_list:
        body.tag = h_tag
        if is_dodrio:
            for side_p in (1, -1):
                p0 = (hc[0] + 0.022 * side_p, hc[1] + 0.02, hc[2] + hr[2] * 0.82)
                p1 = (hc[0] + 0.088 * side_p, hc[1] + 0.09, hc[2] + hr[2] * 0.82 + 0.14)
                p2 = (hc[0] + 0.140 * side_p, hc[1] + 0.17, hc[2] + hr[2] * 0.82 + 0.22)
                curved_blade(body, p0, p1, p2, 0.038, 0.048, 0.018, "dark", "dark")
        with mat_slot(body, "gloss"):
            sculpt_beak_ridge(body, hc, hr, 0.115 if is_dodrio else 0.105, 0.046, "horn", drop_z=0.034)

    # Plump feathery brown ostrich body (egg shaped) with dark lower plumage on Dodrio
    body.tag = "body"
    segs_b = 16
    ost_sec = core.Sec(
        [
            (body_cz - body_r * 0.98, 0.05, body_r * 0.62, body_r * 0.70, body_r * 0.74),
            (body_cz - body_r * 0.40, 0.03, body_r * 1.04, body_r * 1.12, body_r * 1.16),
            (body_cz + body_r * 0.16, 0.00, body_r * 1.10, body_r * 1.16, body_r * 1.20),
            (body_cz + body_r * 0.70, -0.03, body_r * 0.74, body_r * 0.78, body_r * 0.82),
            (body_cz + body_r * 0.98, -0.04, body_r * 0.30, body_r * 0.32, body_r * 0.34),
        ],
        pf=0.92,
        pb=1.0,
    )
    ost_rings = [ost_sec.ring(z, segs_b) for z in ost_sec.z]
    for i, v in enumerate(ost_rings[1]):
        v.z += 0.030 * (1.0 if i % 2 == 0 else -1.0)
    with mat_slot(body, "matte"):
        body.loft(ost_rings, lambda k, _i: ("dark" if (is_dodrio and k == 0) else "main"), cap_start="dark" if is_dodrio else "main", cap_end="main")
        for i in range(10):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 10.0
            body.fur_plume(
                (math.cos(ang) * body_r * 0.88, 0.02 + math.sin(ang) * body_r * 0.92, body_cz - 0.04),
                (math.cos(ang) * body_r * 1.08, 0.02 + math.sin(ang) * body_r * 1.12, body_cz - 0.12),
                (math.cos(ang) * body_r * 0.98, 0.02 + math.sin(ang) * body_r * 1.04, body_cz - 0.20),
                0.090, 0.055, "main", "dark" if is_dodrio else "main", segs=5,
            )

    body.tag = "tail"
    with mat_slot(body, "matte"):
        if is_dodrio:
            for ang, tilt_z in ((-0.46, 0.16), (0.0, 0.26), (0.46, 0.16)):
                p0 = Vector((math.sin(ang) * 0.05, 0.24, body_cz + 0.01))
                p1 = Vector((math.sin(ang) * 0.20, 0.46, body_cz + tilt_z * 0.52))
                p2 = Vector((math.sin(ang) * 0.34, 0.66, body_cz + tilt_z))
                curved_blade(body, p0, p1, p2, 0.120, 0.210, 0.028, "tail_plume", "hi", up_hint=Vector((0.0, 0.45, 0.88)))
        else:
            for ang, tilt_z in ((-0.36, 0.14), (0.0, 0.20), (0.36, 0.14)):
                p0 = (math.sin(ang) * 0.04, 0.20, body_cz + 0.02)
                p1 = (math.sin(ang) * 0.13, 0.35, body_cz + tilt_z * 0.55)
                p2 = (math.sin(ang) * 0.20, 0.47, body_cz + tilt_z)
                curved_blade(body, p0, p1, p2, 0.078, 0.105, 0.026, "hi", "wing", up_hint=Vector((0.0, 0.5, 0.85)))

    # Long slender curved necks rising from fluffy shoulder sockets to each Joe head (black plumage on Dodrio)
    neck_specs = [("head", head_c)] + [(t, ec) for t, ec, _, _, _, _ in extras]
    top_z = body_cz + body_r * 0.70
    neck_pal = "dark" if is_dodrio else "wing"
    for n_tag, hc in neck_specs:
        bx = 0.085 * (1 if hc[0] > 0.01 else (-1 if hc[0] < -0.01 else 0))
        body.tag = "body"
        body.sphere((bx, -0.03, top_z - 0.02), 0.095, 0.092, 0.078, "dark" if is_dodrio else "main", segs=9, rings=5)
        body.tag = n_tag
        base_n = (bx, -0.03, top_z - 0.01)
        c1 = (bx * 1.25 + hc[0] * 0.12, 0.050, top_z + (hc[2] - top_z) * 0.32)
        c2 = (hc[0] * 0.92, -0.040, top_z + (hc[2] - top_z) * 0.68)
        top_n = (hc[0], hc[1] + 0.012, hc[2] - 0.062)
        catmull_tube(
            body,
            [base_n, c1, c2, top_n],
            [(0.066, 0.066), (0.050, 0.050), (0.045, 0.045), (0.052, 0.052)],
            segs=10,
            samples=3,
            pal_fn=(lambda k, _i: "dark" if (is_dodrio and k <= 2) else neck_pal) if is_dodrio else neck_pal,
            cap_start="dark" if is_dodrio else neck_pal,
            cap_end=neck_pal,
        )

    # Athletic angled ostrich legs with clear ankle/hock joints & 3-toed talons
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.132 * side
        body.sphere((lx, 0.01, hip_z + 0.05), 0.118, 0.118, 0.125, "dark" if is_dodrio else "main", segs=9, rings=5)
        knee = (lx * 1.04, 0.085, hip_z * 0.54)
        ankle = (lx * 1.04, -0.025, 0.042)
        catmull_tube(
            body,
            [(lx, 0.01, hip_z + 0.03), knee, ankle],
            [(0.076, 0.076), (0.048, 0.048), (0.040, 0.040)],
            segs=8,
            samples=3,
            pal_fn="hi",
            cap_start="hi",
            cap_end="hi",
        )
        body.sphere(knee, 0.056, 0.058, 0.058, "hi", segs=8, rings=4)
        arched_paw(body, lx * 1.04, -0.085, 0.0, 0.15, 0.22, 0.062, "hi", pal_claw="claw", claw_count=3, claw_len=0.072, claw_r=0.020)

    h_top = head_c[2]
    if is_dodrio:
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.20)),
            ("Head", "Body", (0.0, -0.04, body_cz + 0.20), (0.0, -0.10, h_top + 0.13)),
            ("Tail", "Body", (0.0, 0.18, body_cz - 0.04), (0.0, 0.50, body_cz + 0.12)),
            ("Arm.L", "Body", (0.09, -0.04, body_cz + 0.20), (0.31, -0.13, 1.63)),
            ("Arm.R", "Body", (-0.09, -0.04, body_cz + 0.20), (-0.31, -0.13, 1.63)),
            ("Leg.L", "Root", (0.105, 0.0, hip_z), (0.105, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.105, 0.0, hip_z), (-0.105, 0.0, 0.02)),
        ]
    else:
        bones = [
            ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
            ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, body_cz + 0.18)),
            ("Head", "Body", (0.08, -0.03, body_cz + 0.18), (0.17, -0.10, 1.45)),
            ("Tail", "Body", (0.0, 0.18, body_cz - 0.04), (0.0, 0.38, body_cz + 0.10)),
            ("Arm.L", "Body", (-0.08, -0.03, body_cz + 0.18), (-0.17, -0.10, 1.27)),
            ("Arm.R", "Body", (-0.12, 0.0, body_cz - 0.10), (-0.22, 0.0, body_cz - 0.12)),
            ("Leg.L", "Root", (0.105, 0.0, hip_z), (0.105, 0.0, 0.02)),
            ("Leg.R", "Root", (-0.105, 0.0, hip_z), (-0.105, 0.0, 0.02)),
        ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="dodo", face_target=(0.0, -0.10, 1.64 if is_dodrio else 1.30))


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
        flush_protrude=0.011,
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
        flush_protrude=0.011,
        extra_flush_heads=[
            ("leg_l", c_l, (r_sub, r_sub, r_sub), (0.76, 0.76), "steel_dk", 0.011),
            ("leg_r", c_r, (r_sub, r_sub, r_sub), (0.76, 0.76), "steel_dk", 0.011),
        ],
    )
    with mat_slot(body, "metal"):
        body.tag = "body"
        _steel_orb_with_bevel(body, c_top, r_top)
        body.limb([(c_top, 0.088, 0.088), (c_l, 0.088, 0.088)], "steel_dk", segs=8)
        body.limb([(c_top, 0.088, 0.088), (c_r, 0.088, 0.088)], "steel_dk", segs=8)
        body.limb([(c_l, 0.078, 0.078), (c_r, 0.078, 0.078)], "steel_dk", segs=8)
        body.tag = "leg_l"
        _steel_orb_with_bevel(body, c_l, r_sub)
        body.tag = "leg_r"
        _steel_orb_with_bevel(body, c_r, r_sub)

    body.tag = "body"
    cross_screw(body, (0.0, -0.03, c_top[2] + r_top * 0.88), (0.0, -0.03, c_top[2] + r_top + 0.070), 0.062, "horn")
    for tag, ctr, r_u, side_s in (("arm_l", c_top, r_top, 1), ("arm_r", c_top, r_top, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_u + 0.048) * side_s, ctr[1], ctr[2] + 0.05), side_s, 1.08, "horn", "hi", "dark", pitch_deg=26 * side_s)

    # Outer & lower magnets + bold Phillips screws on the 2 clustered lower spheres
    for tag, ctr, side_s in (("leg_l", c_l, 1), ("leg_r", c_r, -1)):
        body.tag = tag
        horseshoe_magnet(body, (ctr[0] + (r_sub + 0.050) * side_s, ctr[1], ctr[2] - 0.01), side_s, 1.04, "horn", "hi", "dark", pitch_deg=-14 * side_s)
        horseshoe_magnet(body, (ctr[0] - 0.04 * side_s, ctr[1] + 0.04, ctr[2] - r_sub - 0.025), side_s, 0.90, "horn", "hi", "dark", pitch_deg=72 * side_s)
        cross_screw(body, (ctr[0] + 0.12 * side_s, ctr[1] - 0.05, ctr[2] - r_sub * 0.65), (ctr[0] + 0.17 * side_s, ctr[1] - 0.08, ctr[2] - r_sub - 0.025), 0.044, "horn")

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
    # HUGE vividly spiraled cream ammonite shell behind/above the blue face & 10 curling tentacles
    body.tag = "body"
    sh_c = (0.0, 0.24, 0.64 if is_omastar else 0.59)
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
    body.sphere((0.0, -0.10, 0.26), 0.20, 0.18, 0.16, "main", segs=12, rings=6)
    if is_omastar:
        # Sharp ivory beak ring cleanly BELOW Joe's chin/smile line
        body.tag = "head"
        with mat_slot(body, "gloss"):
            bc = (0.0, head_c[1] - 0.108, head_c[2] - head_r[2] * 0.94)
            body.sphere(bc, 0.056, 0.040, 0.036, "horn", segs=8, rings=5)
            body.cone((bc[0], bc[1] - 0.025, bc[2] + 0.012), (bc[0], bc[1] - 0.055, bc[2] - 0.008), 0.024, "dark", segs=6)

    # 10 curling sky-blue tentacles (2 raised curved flanking tentacles + 4 side waving + 4 grounded)
    tent_specs = [
        ("arm_l", (0.14, -0.22, 0.25), (0.28, -0.26, 0.36), (0.26, -0.22, 0.52)),
        ("arm_r", (-0.14, -0.22, 0.25), (-0.28, -0.26, 0.36), (-0.26, -0.22, 0.52)),
        ("arm_l", (0.16, -0.18, 0.18), (0.33, -0.28, 0.12), (0.44, -0.34, 0.21)),
        ("arm_l", (0.18, -0.05, 0.16), (0.36, -0.08, 0.08), (0.45, -0.12, 0.16)),
        ("arm_r", (-0.16, -0.18, 0.18), (-0.33, -0.28, 0.12), (-0.44, -0.34, 0.21)),
        ("arm_r", (-0.18, -0.05, 0.16), (-0.36, -0.08, 0.08), (-0.45, -0.12, 0.16)),
        ("leg_l", (0.09, -0.18, 0.14), (0.14, -0.32, 0.03), (0.16, -0.40, 0.08)),
        ("leg_l", (0.15, 0.08, 0.14), (0.29, 0.15, 0.03), (0.38, 0.22, 0.08)),
        ("leg_r", (-0.09, -0.18, 0.14), (-0.14, -0.32, 0.03), (-0.16, -0.40, 0.08)),
        ("leg_r", (-0.15, 0.08, 0.14), (-0.29, 0.15, 0.03), (-0.38, 0.22, 0.08)),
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
        ("Leg.L", "Root", (0.12, 0.0, 0.14), (0.22, -0.16, 0.04)),
        ("Leg.R", "Root", (-0.12, 0.0, 0.14), (-0.22, -0.16, 0.04)),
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
        ("Arm.L", "Root", (0.20, -0.22, 0.10), (0.44, -0.34, 0.14)),
        ("Arm.R", "Root", (-0.20, -0.22, 0.10), (-0.44, -0.34, 0.14)),
        ("Leg.L", "Root", (0.28, 0.12, 0.10), (0.38, 0.12, 0.02)),
        ("Leg.R", "Root", (-0.28, 0.12, 0.10), (-0.38, 0.12, 0.02)),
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
    # Fierce fossil mantis: wide crescent-blade armored head crest (swept back, no vertical center spike!)
    body.tag = "head"
    with mat_slot(body, "gloss"):
        hz, hy = head_c[2], head_c[1]
        visor_rings = [
            [
                Vector((0.0, hy - 0.155, hz + 0.055)),
                Vector((0.165, hy - 0.095, hz + 0.038)),
                Vector((0.26, hy + 0.040, hz + 0.055)),
                Vector((0.18, hy + 0.185, hz + 0.080)),
                Vector((0.0, hy + 0.155, hz + 0.072)),
                Vector((-0.18, hy + 0.185, hz + 0.080)),
                Vector((-0.26, hy + 0.040, hz + 0.055)),
                Vector((-0.165, hy - 0.095, hz + 0.038)),
            ],
            [
                Vector((0.0, hy - 0.172, hz + 0.086)),
                Vector((0.20, hy - 0.080, hz + 0.080)),
                Vector((0.34, hy + 0.070, hz + 0.120)),
                Vector((0.22, hy + 0.210, hz + 0.145)),
                Vector((0.0, hy + 0.135, hz + 0.120)),
                Vector((-0.22, hy + 0.210, hz + 0.145)),
                Vector((-0.34, hy + 0.070, hz + 0.120)),
                Vector((-0.20, hy - 0.080, hz + 0.080)),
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
                (0.15 * side, hy - 0.02, hz + 0.06),
                (0.32 * side, hy + 0.14, hz + 0.15),
                (0.46 * side, hy + 0.32, hz + 0.28),
                0.135,
                0.145,
                0.044,
                "main",
                "dark",
                up_hint=Vector((0, 0, 1)),
            )

    # Broader hunched dark-armored predatory shoulders + ribbed cream chest carapace
    body.tag = "body"
    hip_z, top_z = 0.28, 0.72
    segs = 12
    torso = core.Sec(
        [
            (hip_z - 0.03, 0.06, 0.15, 0.13, 0.15),
            (hip_z + 0.12, 0.03, 0.14, 0.12, 0.13),
            (hip_z + 0.28, -0.03, 0.26, 0.19, 0.19),
            (top_z - 0.06, -0.08, 0.23, 0.18, 0.18),
            (top_z, -0.11, 0.12, 0.10, 0.11),
        ],
        pf=0.88,
        pb=1.0,
    )
    front_i = {0, 1, 11}
    body.loft([torso.ring(z, segs) for z in torso.z], lambda k, i: "hi" if (i in front_i and k >= 1) else "dark", cap_start="dark", cap_end="dark")
    # Ribbed chest carapace plates
    for rz, rw in ((0.44, 0.14), (0.54, 0.18), (0.63, 0.17)):
        body.sphere((0.0, -0.15, rz), rw, 0.068, 0.040, "hi", segs=10, rings=5)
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
                0.105,
                0.142,
                0.042,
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
    rx = 0.39 if is_kingler else 0.33
    ry = 0.27 if is_kingler else 0.23
    rz = 0.24 if is_kingler else 0.20
    cz = 0.37 if is_kingler else 0.31
    flush_c = (0.0, -0.012, cz + rz * 0.06)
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
    # Thicker segmented orange-and-cream crab carapace (width >> height) + notched cream lower jaw teeth clear of chin
    body.tag = "body"
    with mat_slot(body, "gloss"):
        crab_sec = core.Sec(
            [
                (cz - rz * 0.94, 0.010, rx * 0.78, ry * 0.76, ry * 0.84),
                (cz - rz * 0.22, 0.005, rx * 1.05, ry * 0.94, ry * 1.06),
                (cz + rz * 0.22, 0.005, rx * 0.99, ry * 0.92, ry * 1.02),
                (cz + rz * 0.72, 0.014, rx * 0.68, ry * 0.64, ry * 0.72),
                (cz + rz * 0.98, 0.022, rx * 0.24, ry * 0.24, ry * 0.28),
            ],
            pf=0.92,
            pb=1.0,
        )
        body.loft([crab_sec.ring(z, 14) for z in crab_sec.z], lambda k, _i: "hi" if k == 0 else "main", cap_start="hi", cap_end="main")
        # Notched cream jaw teeth along lower front carapace strictly below Joe's chin
        for tx in (-rx * 0.54, -rx * 0.36, rx * 0.36, rx * 0.54):
            body.cone((tx, -ry * 0.80, cz - rz * 0.62), (tx, -ry * 0.83, cz - rz * 0.44), 0.022, "hi", segs=5)
        # Carapace lateral spiky horns on both Krabby & Kingler + bold 5-point crown on Kingler (bound rigidly with Body)
        for side in (1, -1):
            body.cone((rx * 0.92 * side, 0.0, cz + 0.02), ((rx + 0.11) * side, 0.04, cz + 0.09), 0.046, "main", segs=6)
            body.cone((rx * 0.78 * side, 0.08, cz + 0.06), ((rx + 0.07) * side, 0.14, cz + 0.13), 0.038, "main", segs=6)
        if is_kingler:
            body.tag = "body"
            for ang_deg, h_sp in ((-44, 0.15), (-22, 0.19), (0, 0.24), (22, 0.19), (44, 0.15)):
                a = math.radians(ang_deg)
                body.cone((math.sin(a) * 0.17, -0.04, cz + rz * 0.74), (math.sin(a) * 0.27, 0.00, cz + rz * 0.74 + h_sp), 0.046, "main", segs=6)

    # 4 thicker segmented articulated crab legs grounded cleanly at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        for y_off, tip_y in ((-0.09, -0.15), (0.11, 0.16)):
            p0 = (rx * 0.86 * side, y_off, cz - 0.03)
            p1 = ((rx + 0.18) * side, y_off + tip_y * 0.4, cz + 0.08)
            p2 = ((rx + 0.27) * side, y_off + tip_y, 0.018)
            body.limb([(p0, 0.056, 0.056), (p1, 0.048, 0.048), (p2, 0.024, 0.022)], "main", segs=8, cap_start="main", cap_end="dark")
            body.sphere(p1, 0.054, 0.054, 0.054, "hi", segs=8, rings=5)

    # Raised muscular arm stalks + bold curved pincer claws (Kingler gets TRULY MASSIVE jagged crusher claw!)
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sc = 2.40 if (is_kingler and side == 1) else (0.95 if is_kingler else 1.18)
        sh = Vector((rx * 0.84 * side, -0.02, cz + 0.03))
        el = Vector(((rx + 0.17) * side, -0.08, cz + 0.15))
        wr = Vector(((rx + 0.21) * side, -0.18, cz + 0.25 * min(1.50, sc)))
        catmull_tube(body, [sh, el, wr], [(0.052, 0.052), (0.048, 0.048), (0.052 * sc, 0.050 * sc)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        with mat_slot(body, "gloss"):
            palm_c = wr + Vector((0.0, -0.04, 0.068 * sc))
            body.sphere(palm_c, 0.088 * sc, 0.082 * sc, 0.104 * sc, "main", segs=10, rings=6)
            if is_kingler and side == 1:
                # Jagged ridges along Kingler's colossal crusher claw
                for kz in (-0.08, 0.02, 0.10):
                    body.cone(palm_c + Vector((0.082, 0.02, kz)), palm_c + Vector((0.18, 0.04, kz + 0.05)), 0.042, "main", segs=6)
            for j_s, j_len in ((1, 0.17 * sc), (-1, 0.13 * sc)):
                jb = wr + Vector((0.030 * j_s * side, -0.06, 0.105 * sc))
                jm = jb + Vector((0.048 * j_s * side, -0.075, j_len * 0.55))
                jt = jb + Vector((-0.022 * j_s * side, -0.105, j_len))
                curved_blade(body, jb, jm, jt, 0.066 * sc, 0.076 * sc, 0.046 * sc, "main", "hi", up_hint=Vector((0, -1, 0)))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, cz)),
        ("Body", "Root", (0.0, 0.0, cz), (0.0, -0.02, cz + 0.14)),
        ("Head", "Body", (0.0, -0.04, cz), (0.0, -0.10, cz + 0.14)),
        ("Tail", "Body", (0.0, 0.16, cz), (0.0, 0.34, cz)),
        ("Arm.L", "Body", (rx * 0.84, -0.02, cz + 0.03), (rx + 0.24, -0.20, cz + 0.40)),
        ("Arm.R", "Body", (-rx * 0.84, -0.02, cz + 0.03), (-rx - 0.24, -0.20, cz + 0.32)),
        ("Leg.L", "Root", (rx * 0.88, 0.0, cz - 0.03), (rx + 0.25, 0.0, 0.02)),
        ("Leg.R", "Root", (-rx * 0.88, 0.0, cz - 0.03), (-rx - 0.25, 0.0, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="crab", face_target=flush_c)


def build_seahorse_late(spec: dict):
    is_seadra = spec["id"] == "seadrajoe"
    head_c = (0.0, -0.09, 0.69 if is_seadra else 0.63)
    head_r = (0.148, 0.142, 0.126) if is_seadra else (0.142, 0.136, 0.122)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.82, 0.78),
    )
    # Prominent flared tubular seahorse snout angled strictly BELOW Joe's chin
    body.tag = "head"
    snout_b = (0.0, head_c[1] - head_r[1] * 0.54, head_c[2] - head_r[2] * 0.94)
    snout_m = (0.0, head_c[1] - head_r[1] * 1.38, head_c[2] - head_r[2] * 1.02)
    snout_t = (0.0, head_c[1] - head_r[1] * 2.30, head_c[2] - head_r[2] * 1.08)
    catmull_tube(body, [snout_b, snout_m, snout_t], [(0.044, 0.040), (0.030, 0.028), (0.052, 0.048)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="dark")

    # Cheek spikes/fins (Horsea gets 3 crisp fins per side; Seadra gets 3 sweeping spiky cheek fins + 3 head crown spikes)
    for side in (1, -1):
        if is_seadra:
            for dz_f, len_f in ((0.07, 0.25), (0.0, 0.28), (-0.07, 0.22)):
                curved_blade(
                    body,
                    (0.115 * side, head_c[1] + 0.03, head_c[2] + dz_f),
                    ((0.13 + len_f * 0.55) * side, head_c[1] + 0.10, head_c[2] + dz_f + 0.04),
                    ((0.13 + len_f) * side, head_c[1] + 0.19, head_c[2] + dz_f + 0.06),
                    0.056,
                    0.074,
                    0.018,
                    "main",
                    "dark",
                    up_hint=Vector((0.0, 0.88, 0.42)),
                )
        else:
            for dz_f, tilt_z in ((0.06, 0.10), (0.0, 0.01), (-0.06, -0.07)):
                curved_blade(
                    body,
                    (0.115 * side, head_c[1] + 0.03, head_c[2] + dz_f),
                    (0.195 * side, head_c[1] + 0.08, head_c[2] + dz_f + tilt_z * 0.5),
                    (0.265 * side, head_c[1] + 0.13, head_c[2] + dz_f + tilt_z),
                    0.042,
                    0.048,
                    0.016,
                    "main",
                    "dark",
                    up_hint=Vector((0.0, 0.85, 0.50)),
                )
    if is_seadra:
        for ang_deg in (-36, 0, 36):
            a = math.radians(ang_deg)
            body.cone((math.sin(a) * 0.06, head_c[1] + 0.04, head_c[2] + head_r[2] * 0.76), (math.sin(a) * 0.16, head_c[1] + 0.16, head_c[2] + head_r[2] * 0.76 + 0.22), 0.036, "main", segs=6)

    # Fuller rounded seahorse S-curve torso + tightly coiled spiral tail with crisp cream belly ridges
    ctrl = [
        (0.0, -0.07, head_c[2] - 0.10),
        (0.0, -0.06, 0.44),
        (0.0, -0.03, 0.29),
        (0.0, 0.08, 0.16),
        (0.0, 0.22, 0.11),
        (0.0, 0.33, 0.17),
        (0.0, 0.30, 0.27),
        (0.0, 0.20, 0.27),
        (0.0, 0.19, 0.20),
    ]
    rads = [0.088, 0.158, 0.186, 0.132, 0.082, 0.056, 0.040, 0.026, 0.018]
    if is_seadra:
        rads = [r * 1.12 for r in rads]

    def sh_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if center.z > 0.18 and center.y < 0.08 and nrm.y < -0.22:
            return "main" if (k % 3 == 0 and center.z < 0.48) else "hi"
        return "main"

    catmull_tube(
        body,
        ctrl,
        rads,
        segs=14,
        samples=3,
        tag_fn=lambda t: "tail" if t > 0.52 else "body",
        cap_start="main",
        cap_end="main",
        pal_pos_fn=sh_pal,
        up_hint=Vector((1, 0, 0)),
    )

    # Dorsal wing-fin (wide fanned cream fin on Horsea; sweeping spiky fan wing-fins on Seadra)
    if is_seadra:
        for side, tag in ((1, "arm_l"), (-1, "arm_r")):
            body.tag = tag
            f_root = [(0.04 * side, 0.07 + 0.02 * i, 0.48 - 0.045 * i) for i in range(5)]
            f_tip = [(0.34 * side, 0.32 + 0.04 * i, 0.62 - 0.10 * i) for i in range(5)]
            b5b_ribbon_fin(body, f_root, f_tip, Vector((0, 0.85, 0.5)), 0.016, lambda r, _j, _c=0: "hi" if r >= 1 else "main", "dark", rows=3, wave=0.020, scallop=0.22, rise=0.0)
    else:
        body.tag = "tail"
        d_root = [(0.0, 0.12 + 0.01 * i, 0.44 - 0.04 * i) for i in range(5)]
        d_tip = [(0.0, 0.36 + 0.02 * i, 0.50 - 0.06 * i) for i in range(5)]
        b5b_ribbon_fin(body, d_root, d_tip, Vector((1, 0, 0)), 0.016, lambda _r, _j: "hi", "dark", rows=3, wave=0.018, scallop=0.16, rise=0.0)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.0, 0.32)),
        ("Body", "Root", (0.0, 0.0, 0.32), (0.0, -0.06, head_c[2] - 0.09)),
        ("Head", "Body", (0.0, -0.06, head_c[2] - 0.09), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.09, 0.16), (0.0, 0.35, 0.20)),
        ("Arm.L", "Body", (0.10, 0.10, 0.38), (0.32, 0.28, 0.44)),
        ("Arm.R", "Body", (-0.10, 0.10, 0.38), (-0.32, 0.28, 0.44)),
        ("Leg.L", "Root", (0.10, 0.0, 0.20), (0.10, 0.0, 0.04)),
        ("Leg.R", "Root", (-0.10, 0.0, 0.20), (-0.10, 0.0, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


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
    # Bold ivory forehead horn
    body.tag = "head"
    with mat_slot(body, "gloss"):
        body.cone(
            (0.0, head_c[1] - 0.02, head_c[2] + head_r[2] * 0.74),
            (0.0, head_c[1] - 0.11, head_c[2] + head_r[2] * 0.74 + (0.21 if is_seaking else 0.16)),
            0.038 if is_seaking else 0.032,
            "horn",
            segs=7,
        )

    # Streamlined plump koi torso with bold calico markings
    body.tag = "body"
    r_b = 0.255 if is_seaking else 0.235
    ctrl_fish = [(0.0, -0.21, 0.48 + z_lift), (0.0, -0.02, 0.45 + z_lift), (0.0, 0.18, 0.43 + z_lift), (0.0, 0.36, 0.42 + z_lift)]
    rads_fish = [(0.148, 0.138), (r_b, r_b * 1.04), (r_b * 0.76, r_b * 0.84), (0.065, 0.085)]

    def koi_pal(k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if is_seaking:
            # Seaking bold orange-red + black saddle/flank calico + crisp white belly
            if nrm.z < -0.34:
                return "hi"
            if (-0.06 < center.y < 0.16 and nrm.z > 0.12) or (center.y > 0.18 and k % 2 == 0 and nrm.z > -0.10):
                return "dark"
            return "main"
        # Goldeen pearl-white with vivid orange calico brow/dorsal/tail saddle
        if nrm.z > 0.22 or (center.y > 0.02 and nrm.z > -0.10) or (center.y < -0.10 and nrm.z > 0.05):
            return "dark"
        return "main"

    catmull_tube(body, ctrl_fish, rads_fish, segs=14, samples=2, cap_start="main", cap_end="dark", pal_pos_fn=koi_pal, up_hint=Vector((0, 0, 1)))

    # Wide billowing ribbon dorsal veil (scalloped, rippled, rooted along the spine)
    fin_top = "main" if not is_seaking else "hi"
    fin_trim = "dark" if not is_seaking else "dark"
    fin_acc = "dark"

    def fin_pal(seed: int, spots: bool):
        def _p(r, j, _cols=0):
            if is_seaking:
                return "dark" if (spots and r >= 1 and (j * 5 + r * 3 + seed) % 7 == 0) else "hi"
            # goldeen: pearl white veil washed with orange calico patches near the root
            return "dark" if (r == 0 and (j + seed) % 3 != 1) or (r == 1 and (j + seed) % 4 == 0) else "main"
        return _p

    body.tag = "body"
    d_root = [(0.0, -0.06 + 0.044 * i, 0.64 + z_lift - 0.010 * i) for i in range(8)]
    d_tip = [(0.0, 0.00 + 0.058 * i, 1.00 + z_lift - 0.04 * abs(i - 2.4)) for i in range(8)]
    b5b_ribbon_fin(body, d_root, d_tip, Vector((1, 0, 0)), 0.018, fin_pal(1, True), fin_trim, rows=4, wave=0.045, scallop=0.20, rise=0.0)

    # Giant billowing pectoral ribbon fins sweeping out/back like a royal gown
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        p_root = [(r_b * 0.86 * side, -0.10 + 0.030 * i, 0.50 + z_lift - 0.024 * i) for i in range(7)]
        p_tip = [((r_b + 0.40 - 0.03 * abs(i - 3)) * side, 0.02 + 0.060 * i, 0.30 + z_lift - 0.050 * i + 0.02 * (i == 0)) for i in range(7)]
        b5b_ribbon_fin(body, p_root, p_tip, Vector((0, 0, 1)), 0.016, fin_pal(2 + side, True), fin_trim, rows=4, wave=0.040, scallop=0.18, rise=0.0)
        # small pelvic fin
        body.tag = "leg_l" if side == 1 else "leg_r"
        v_root = [(0.10 * side, 0.02 + 0.03 * i, 0.27 + z_lift - 0.01 * i) for i in range(5)]
        v_tip = [(0.25 * side, 0.12 + 0.05 * i, 0.08 + z_lift + 0.015 * abs(i - 2)) for i in range(5)]
        b5b_ribbon_fin(body, v_root, v_tip, Vector((0, 0, 1)), 0.014, fin_pal(5 + side, False), fin_trim, rows=3, wave=0.025, scallop=0.16, rise=0.0)

    # Sweeping royal-gown double tail fins (four layered ruffled sheets, long and trailing)
    body.tag = "tail"
    for side in (1, -1):
        for lay, (xo, zlo, zhi, ln) in enumerate(((0.06, 0.12 + z_lift, 0.88 + z_lift, 0.42), (0.14, 0.10 + z_lift, 0.70 + z_lift, 0.52))):
            t_root = [(0.0, 0.32 + 0.003 * i, 0.36 + z_lift + 0.022 * i) for i in range(5)]
            t_tip = [(side * (xo + 0.17 + 0.05 * math.sin(i * 1.3)), 0.34 + ln * (0.78 + 0.22 * math.cos((i / 4.0) * math.pi)), zlo + (zhi - zlo) * (i / 4.0)) for i in range(5)]
            b5b_ribbon_fin(body, t_root, t_tip, Vector((1, 0, 0)), 0.016, fin_pal(7 + lay + side, True), fin_trim, rows=5, wave=0.055, scallop=0.22, rise=0.0)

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

                # Giant flared layered armored purple bivalve outer shell wing with sharp radial ridges
                outer_pts = [
                    (0.08 * side, 0.04, cz + 0.44),
                    (0.32 * side, -0.05, cz + 0.36),
                    (0.43 * side, -0.09, cz + 0.14),
                    (0.42 * side, -0.07, cz - 0.12),
                    (0.31 * side, -0.01, cz - 0.34),
                    (0.07 * side, 0.10, cz - 0.44),
                    (0.16 * side, 0.24, cz - 0.20),
                    (0.18 * side, 0.26, cz + 0.20),
                ]
                body.bevel_plate(outer_pts, (0.070 * side, 0.05, 0.0), "main", "main", "hi", bevel=0.22)
                # Secondary overlapping dorsal armor ridge layer + sharp fluted shell ribs
                body.sphere((0.23 * side, 0.09, cz), 0.16, 0.20, 0.36, "main", segs=12, rings=7)
                for rz_off in (-0.18, 0.0, 0.18):
                    body.cone((0.18 * side, 0.14, cz + rz_off * 0.6), (0.40 * side, -0.05, cz + rz_off), 0.036, "hi", segs=5)

                # Fuller radial sharp white armor spikes framing the entire bivalve perimeter
                spike_specs = [
                    ((0.12 * side, 0.07, cz + 0.39), (0.20 * side, 0.11, cz + 0.52), (0.26 * side, 0.16, cz + 0.60), 0.048),
                    ((0.27 * side, 0.01, cz + 0.32), (0.50 * side, -0.05, cz + 0.51), (0.67 * side, -0.09, cz + 0.61), 0.064),
                    ((0.36 * side, -0.02, cz + 0.15), (0.54 * side, -0.06, cz + 0.21), (0.66 * side, -0.08, cz + 0.25), 0.054),
                    ((0.38 * side, 0.00, cz - 0.04), (0.54 * side, -0.03, cz - 0.07), (0.64 * side, -0.03, cz - 0.11), 0.052),
                    ((0.31 * side, 0.03, cz - 0.23), (0.46 * side, 0.02, cz - 0.34), (0.55 * side, 0.02, cz - 0.43), 0.048),
                    ((0.15 * side, 0.07, cz - 0.36), (0.24 * side, 0.06, cz - 0.48), (0.29 * side, 0.06, cz - 0.55), 0.042),
                ]
                for b_pt, m_pt, t_pt, r_sp in spike_specs:
                    catmull_tube(body, [b_pt, m_pt, t_pt], [(r_sp, r_sp), (r_sp * 0.62, r_sp * 0.62), (0.006, 0.006)], segs=7, samples=2, pal_fn="horn", cap_start="horn", cap_end="horn")
    else:
        # Shellder: sharper ridged violet upper & lower bivalve shells + upper horns + bold flat lolling pink tongue below chin
        with mat_slot(body, "gloss"):
            # Upper ridged dome shell with fluted scalloped front lip
            body.tag = "arm_l"
            up_sec = core.Sec(
                [
                    (cz + 0.08, -0.03, 0.29, 0.28, 0.27),
                    (cz + 0.17, 0.01, 0.26, 0.24, 0.24),
                    (cz + 0.25, 0.05, 0.16, 0.15, 0.15),
                ],
                pf=0.90,
                pb=1.0,
            )
            up_rings = [up_sec.ring(z, 14) for z in up_sec.z]
            for i, v in enumerate(up_rings[0]):
                if i % 2 == 0:
                    v.z -= 0.022
                    v.x *= 1.04
                    v.y *= 1.04
            body.loft(up_rings, lambda k, i: "hi" if (k == 1 and i % 3 == 0) else "main", cap_start="dark", cap_end="main")
            # Sharp dorsal shell ridges & twin upper shell horns
            for rx_r in (-0.10, 0.0, 0.10):
                body.cone((rx_r, 0.06, cz + 0.23), (rx_r * 1.4, -0.22, cz + 0.11), 0.028, "hi", segs=5)
            for side in (1, -1):
                body.cone((0.18 * side, 0.05, cz + 0.20), (0.31 * side, 0.12, cz + 0.36), 0.048, "main", segs=6)
            # Rear spiral hinge knob
            body.tag = "body"
            body.sphere((0.0, 0.25, cz + 0.02), 0.12, 0.11, 0.13, "main", segs=10, rings=5)

            # Lower ridged bivalve shell with flared lateral wings
            body.tag = "arm_r"
            lo_sec = core.Sec(
                [
                    (cz - 0.25, 0.04, 0.17, 0.16, 0.16),
                    (cz - 0.17, 0.00, 0.26, 0.25, 0.24),
                    (cz - 0.09, -0.03, 0.28, 0.26, 0.26),
                ],
                pf=0.90,
                pb=1.0,
            )
            lo_rings = [lo_sec.ring(z, 14) for z in lo_sec.z]
            for i, v in enumerate(lo_rings[-1]):
                if i % 2 == 0:
                    v.z += 0.018
                    v.x *= 1.04
            body.loft(lo_rings, "main", cap_start="main", cap_end="dark")
            for side in (1, -1):
                body.cone((0.18 * side, 0.08, cz - 0.12), (0.30 * side, 0.18, cz - 0.20), 0.036, "main", segs=6)

            # Bold wide lolling pink tongue strictly below Joe's chin
            body.tag = "body"
            tongue_pal = "tongue" if "tongue" in pal else "hi"
            catmull_tube(
                body,
                [(0.0, -0.10, cz - 0.13), (0.0, -0.25, cz - 0.19), (0.0, -0.37, cz - 0.29)],
                [(0.076, 0.028), (0.088, 0.024), (0.068, 0.016)],
                segs=10,
                samples=2,
                pal_fn=tongue_pal,
                cap_start=tongue_pal,
                cap_end=tongue_pal,
            )
            body.sphere((0.0, -0.37, cz - 0.29), 0.068, 0.032, 0.018, tongue_pal, segs=10, rings=5)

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
    head_r = (0.155, 0.148, 0.128) if is_dewgong else (0.150, 0.144, 0.126)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tongue": "#ea6d98"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.78, 0.74),
    )
    body.tag = "head"
    # Warm cream (Seel) or ice-white snout pad strictly below chin + tusks + bolder white horn
    snout_pal = "hi" if not is_dewgong else "main"
    body.sphere((0.0, head_c[1] - head_r[1] * 0.64, head_c[2] - head_r[2] * 0.62), 0.066, 0.048, 0.032, snout_pal, segs=10, rings=5)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone(
                (0.038 * side, head_c[1] - head_r[1] * 0.72, head_c[2] - head_r[2] * 0.74),
                (0.042 * side, head_c[1] - head_r[1] * 0.78, head_c[2] - head_r[2] * 0.74 + (0.034 if not is_dewgong else -0.028)),
                0.014,
                "horn",
                segs=5,
            )
        if not is_dewgong:
            body.sphere((0.0, head_c[1] - head_r[1] * 0.84, head_c[2] - head_r[2] * 0.90), 0.028, 0.024, 0.015, "tongue", segs=8, rings=4)
        body.cone(
            (0.0, head_c[1] - 0.030, head_c[2] + head_r[2] * 0.74),
            (0.0, head_c[1] - 0.11, head_c[2] + head_r[2] * 0.74 + (0.22 if is_dewgong else 0.165)),
            0.042 if is_dewgong else 0.036,
            "horn",
            segs=7,
        )

    # Sleeker curved sea-lion neck & arched body with crisp cool pearl-blue/silver-white shading contrast
    ctrl = [
        (0.0, head_c[1] + 0.035, head_c[2] - 0.075),
        (0.0, -0.22, 0.29 + z_lift),
        (0.0, -0.02, 0.175 + z_lift),
        (0.0, 0.25, 0.135 + z_lift),
        (0.0, 0.52, 0.21 + z_lift),
        (0.0, 0.73, (0.42 if is_dewgong else 0.36) + z_lift),
    ]
    r_b = 0.245 if is_dewgong else 0.205
    rads = [(0.106, 0.102), (r_b * 0.84, r_b * 0.78), (r_b, r_b * 0.86), (r_b * 0.74, r_b * 0.68), (r_b * 0.40, r_b * 0.38), (0.064, 0.046)]

    def seal_pal(_k, _i, center: Vector, pos: Vector) -> str:
        nrm = (pos - center).normalized()
        if nrm.z < -0.15 or (center.y < -0.02 and nrm.y < -0.28):
            return "hi"
        if nrm.z > 0.55 and center.y > 0.25:
            return "dark" if is_dewgong else "main"
        return "main"

    catmull_tube(body, ctrl, rads, segs=14, samples=3, tag_fn=lambda t: "tail" if t > 0.60 else "body", cap_start="main", cap_end="dark", pal_pos_fn=seal_pal, up_hint=Vector((1, 0, 0)))

    # Sweeping fanned front paddle flippers with cool-blue shading contrast
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        b = Vector((r_b * 0.78 * side, -0.15, 0.16 + z_lift))
        m = Vector(((r_b + 0.17) * side, -0.19, 0.09 + z_lift))
        t = Vector(((r_b + 0.33) * side, -0.12, 0.02 + z_lift))
        curved_blade(body, b, m, t, 0.145, 0.200, 0.048, "main", "dark", up_hint=Vector((0.0, -0.7, 0.7)))

    # Wider scalloped multi-lobed aquatic flipper tail
    body.tag = "tail"
    t_tip = Vector(ctrl[-1])
    for side in (1, -1):
        for dy_f, dz_f, w_f, p_top in ((0.24, 0.22, 0.155, "main"), (0.29, 0.11, 0.135, "hi"), (0.27, 0.00, 0.110, "main")):
            curved_blade(
                body,
                t_tip,
                t_tip + Vector((0.16 * side, dy_f * 0.55, dz_f * 0.55)),
                t_tip + Vector((0.33 * side, dy_f, dz_f)),
                w_f * 0.80,
                w_f * 1.06,
                0.026,
                p_top,
                "dark",
                up_hint=Vector((0, -0.5, 1)),
            )

    bones = [
        ("Root", None, (0.0, 0.04, 0.10 + z_lift), (0.0, -0.10, 0.22 + z_lift)),
        ("Body", "Root", (0.0, -0.10, 0.22 + z_lift), (0.0, head_c[1] + 0.035, head_c[2] - 0.08)),
        ("Head", "Body", (0.0, head_c[1] + 0.035, head_c[2] - 0.08), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.28, 0.14 + z_lift), t_tip),
        ("Arm.L", "Body", (r_b * 0.80, -0.14, 0.16 + z_lift), (r_b + 0.28, -0.12, 0.03 + z_lift)),
        ("Arm.R", "Body", (-r_b * 0.80, -0.14, 0.16 + z_lift), (-r_b - 0.28, -0.12, 0.03 + z_lift)),
        ("Leg.L", "Root", (0.12, 0.24, 0.14 + z_lift), (0.12, 0.24, 0.02 + z_lift)),
        ("Leg.R", "Root", (-0.12, 0.24, 0.14 + z_lift), (-0.12, 0.24, 0.02 + z_lift)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="swim", face_target=head_c)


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
    head_c = (0.0, -0.11, 1.02)
    head_r = (0.172, 0.164, 0.164)
    c_l = (0.26, -0.05, 0.97)
    c_r = (-0.26, -0.05, 0.97)
    sub_r = (0.158, 0.150, 0.152)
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
            ("arm_l", c_l, sub_r, "main", None, (0.80, 0.78)),
            ("arm_r", c_r, sub_r, "main", None, (0.80, 0.78)),
        ],
    )
    # Majestic segmented palm trunk with distinct stepped bark segment rings
    body.tag = "body"
    hip_z = 0.25
    top_z = 0.88
    trunk_keys = [
        (hip_z - 0.02, 0.02, 0.275, 0.245, 0.260),
        (hip_z + 0.08, 0.012, 0.280, 0.248, 0.265),
        (hip_z + 0.14, 0.008, 0.235, 0.212, 0.228),
        (hip_z + 0.17, 0.006, 0.262, 0.232, 0.250),
        (hip_z + 0.29, 0.002, 0.220, 0.198, 0.214),
        (hip_z + 0.32, 0.000, 0.246, 0.220, 0.236),
        (hip_z + 0.44, -0.005, 0.205, 0.185, 0.198),
        (hip_z + 0.47, -0.008, 0.228, 0.205, 0.218),
        (hip_z + 0.58, -0.018, 0.188, 0.172, 0.182),
        (top_z, -0.03, 0.196, 0.180, 0.192),
    ]
    trunk = core.Sec(trunk_keys, pf=0.92, pb=1.0)
    with mat_slot(body, "matte"):
        body.loft([trunk.ring(z, 14) for z in trunk.z], lambda k, _i: "bark" if k % 2 == 1 else "main", cap_start="main", cap_end="main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.195, hip_z + 0.03, 0.105, 0.078, "main", "main", pal_claw="claw", claw_count=2, foot_size=(0.150, 0.190, 0.064))

    # Coconut collar bowls seating all 3 large expressive coconut heads tightly into the palm crown
    body.tag = "head"
    body.sphere((0.0, -0.03, 0.91), 0.198, 0.188, 0.115, "bark", segs=10, rings=5)
    for t_h, ch in (("arm_l", c_l), ("arm_r", c_r)):
        body.tag = t_h
        body.limb([((0.09 * (1 if t_h == "arm_l" else -1), -0.02, 0.84), 0.090, 0.090), ((ch[0], ch[1] + 0.02, ch[2] - 0.07), 0.106, 0.106)], "bark", segs=8)

    # 14 broader gracefully arching palm fronds cascading over all 3 large coconut heads (clear of faces!)
    body.tag = "head"
    with mat_slot(body, "matte"):
        crown_pt = Vector((0.0, 0.02, 1.21))
        body.sphere(crown_pt, 0.175, 0.175, 0.10, "dark", segs=10, rings=5)
        for idx in range(9):
            ang = -math.pi * 0.88 + 2.0 * math.pi * idx / 9.0
            dx, dy = math.cos(ang), math.sin(ang)
            b = crown_pt + Vector((dx * 0.06, dy * 0.06, 0.02))
            m = crown_pt + Vector((dx * 0.48, dy * 0.48, 0.28))
            t = crown_pt + Vector((dx * 0.96, dy * 0.96, -0.08))
            curved_blade(body, b, m, t, 0.205, 0.280, 0.032, "leaf", "dark", up_hint=Vector((0, 0, 1)))
        for idx in range(5):
            ang = -math.pi * 0.72 + 2.0 * math.pi * idx / 5.0
            dx, dy = math.cos(ang), math.sin(ang)
            b = crown_pt + Vector((dx * 0.04, dy * 0.04, 0.05))
            m = crown_pt + Vector((dx * 0.28, dy * 0.28, 0.35))
            t = crown_pt + Vector((dx * 0.62, dy * 0.62, 0.28))
            curved_blade(body, b, m, t, 0.145, 0.205, 0.026, "leaf", "dark", up_hint=Vector((0, 0, 1)))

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
    r1 = 0.25 if not is_weezing else 0.24
    c1 = (0.14, -0.04, 0.50) if is_weezing else (0.0, -0.02, 0.48)
    c2 = (-0.21, -0.01, 0.44)
    r2 = 0.185
    extra_f = [("head", c2, (r2, r2, r2), (0.76, 0.76), None, 0.010)] if is_weezing else None

    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"gas": "#d4cf4a", "skull": "#e2d692"},
        face_mode="flush",
        flush_c=c1,
        flush_r=(r1, r1, r1),
        flush_scale=(0.76, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.010,
        extra_flush_heads=extra_f,
    )
    _register_fx("gas", "Body", (0.0, 0.0, 0.46), (0.0, 0.20, 0.56))

    body.tag = "body"
    body.sphere(c1, r1, r1, r1, "main", segs=16, rings=10)
    # Clean integrated skull-and-crossbones emblem hugging lower front sphere (clear of Joe's smile)
    sk_c = Vector((c1[0], c1[1] - r1 * 0.80, c1[2] - r1 * 0.72))
    body.sphere(sk_c, 0.046, 0.024, 0.038, "skull", segs=10, rings=6)
    for ex_s in (-0.016, 0.016):
        body.sphere(sk_c + Vector((ex_s, -0.020, 0.004)), 0.011, 0.008, 0.011, "dark", segs=6, rings=4)
    for rot_z in (32.0, -32.0):
        ang = math.radians(rot_z)
        dx_b, dz_b = math.cos(ang) * 0.056, math.sin(ang) * 0.056
        p_a = sk_c + Vector((-dx_b, -0.004, -0.034 - dz_b))
        p_b = sk_c + Vector((dx_b, -0.004, -0.034 + dz_b))
        body.limb([(p_a, 0.010, 0.009), (p_b, 0.010, 0.009)], "skull", segs=6, cap_start="skull", cap_end="skull")
        for end_p in (p_a, p_b):
            body.sphere(end_p, 0.014, 0.011, 0.014, "skull", segs=6, rings=4)

    if is_weezing:
        # Thick toxic bridge + joined twin sphere + vestigial back sphere
        body.limb([(c1, 0.12, 0.12), (c2, 0.105, 0.105)], "main", segs=10)
        body.tag = "head"
        body.sphere(c2, r2, r2, r2, "main", segs=14, rings=9)
        # Small oval ring emblem below secondary sphere face
        sk2 = Vector((c2[0], c2[1] - r2 * 0.80, c2[2] - r2 * 0.72))
        body.sphere(sk2, 0.034, 0.018, 0.026, "skull", segs=8, rings=5)
        body.sphere(sk2 + Vector((0.0, -0.014, 0.0)), 0.016, 0.010, 0.012, "dark", segs=6, rings=4)
        body.tag = "tail"
        body.limb([(c2, 0.052, 0.052), ((-0.02, 0.22, 0.38), 0.055, 0.055)], "dark", segs=7)
        body.sphere((-0.02, 0.22, 0.38), 0.115, 0.115, 0.115, "dark", segs=10, rings=6)

    # Bolder hollow-rimmed volcano crater exhaust vents
    for tag, ctr, rad, nozzle_dirs in (
        ("body", c1, r1, [(0.68, 0.14, 0.72), (-0.42, 0.40, 0.80), (0.60, -0.16, -0.68), (-0.50, 0.55, -0.45), (0.05, 0.82, 0.40)]),
        ("head", c2, r2, [(-0.72, 0.10, 0.68), (-0.66, -0.14, -0.65), (-0.55, 0.65, 0.35)]) if is_weezing else ("body", c1, r1, []),
    ):
        body.tag = tag
        vc = Vector(ctr)
        for dx, dy, dz in nozzle_dirs:
            d = Vector((dx, dy, dz)).normalized()
            u, v = core.ortho_frame(d, Vector((0, 0, 1)))
            p_base = vc + d * (rad * 0.84)
            p_rim = vc + d * (rad * 1.24)
            p_in = vc + d * (rad * 1.04)
            r_b = core.axis_ring(p_base, u, v, 0.058, 0.058, 8)
            r_o = core.axis_ring(p_rim, u, v, 0.048, 0.048, 8)
            r_i = core.axis_ring(p_rim - d * 0.004, u, v, 0.028, 0.028, 8)
            vr = body.loft([r_b, r_o, r_i], lambda k, _i: "main" if k == 0 else "dark", closed=True)
            body.fan(vr[-1], p_in, "dark", flip=True)

    # Billowing clumped toxic yellow-green gas clouds on FxA / FxB
    with mat_slot(body, "emissive"):
        clouds = (
            ("fx_a", (c1[0] + r1 + 0.11, 0.04, c1[2] + 0.18), 0.095),
            ("fx_a", (c1[0] + r1 + 0.18, 0.12, c1[2] + 0.08), 0.072),
            ("fx_b", (c2[0] - r2 - 0.10 if is_weezing else -r1 - 0.11, 0.06, 0.57), 0.095),
            ("fx_b", (0.04, 0.25, 0.74), 0.078),
        )
        for g_tag, (gx, gy, gz), gr in clouds:
            body.tag = g_tag
            body.sphere((gx, gy, gz), gr, gr * 0.92, gr * 0.95, "gas", segs=9, rings=6)
            for ox, oy, oz, om in ((0.55, 0.15, 0.45, 0.72), (-0.50, -0.10, -0.35, 0.68), (0.15, 0.45, -0.35, 0.62)):
                body.sphere((gx + ox * gr, gy + oy * gr, gz + oz * gr), gr * om, gr * om * 0.92, gr * om * 0.95, "gas", segs=7, rings=5)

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
    baby_c = (0.0, -0.255, 0.51)
    baby_r = (0.094, 0.086, 0.082)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"claw": "#f5eedc", "baby_fur": "#b8b0cc"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim="dark",
        sculpt_scale=(0.76, 0.72),
        extra_sculpted_heads=[("body", baby_c, baby_r, "baby_fur", None, (0.78, 0.76))],
    )
    # Rounded bear/dino ears + dark cranial armor cap
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.12 * side, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.72), (0.21 * side, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.72 + 0.13), 0.048, "hi", segs=7, r_tip=0.022)
    body.sphere((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.78), 0.132, 0.122, 0.055, "dark", segs=10, rings=5)

    # Heavy muscular armored dino mother torso with CLEAN FLUSH INTEGRATED cream belly panel
    body.tag = "body"
    hip_z, top_z = 0.25, 0.78
    segs = 16
    torso = core.Sec(
        [
            (hip_z - 0.05, 0.04, 0.27, 0.25, 0.27),
            (hip_z + 0.11, 0.005, 0.33, 0.31, 0.31),
            (hip_z + 0.24, -0.015, 0.31, 0.295, 0.295),
            (hip_z + 0.36, -0.025, 0.265, 0.245, 0.25),
            (top_z - 0.06, -0.06, 0.20, 0.18, 0.19),
            (top_z, -0.08, 0.12, 0.11, 0.12),
        ],
        pf=0.90,
        pb=1.0,
    )
    wide_i = {0, 1, 2, 14, 15}
    narrow_i = {0, 1, 15}

    def kang_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in wide_i:
            return "hi"
        if k in (0, 3) and i in narrow_i:
            return "hi"
        return "main"

    body.loft([torso.ring(z, segs) for z in torso.z], kang_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.07, top_z - 0.02), 0.11, 0.10, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Flush integrated crescent pouch lip (light main tan, not dark mustache!) hugging belly contour cleanly below baby Joe
    pouch_arc = [
        (-0.155, -0.225, 0.44),
        (-0.105, -0.270, 0.39),
        (0.0, -0.292, 0.365),
        (0.105, -0.270, 0.39),
        (0.155, -0.225, 0.44),
    ]
    catmull_tube(body, pouch_arc, [(0.015, 0.015), (0.020, 0.018), (0.022, 0.018), (0.020, 0.018), (0.015, 0.015)], segs=7, samples=2, pal_fn="main", cap_start="hi", cap_end="hi")
    # Baby Joe's tiny ears, raised dark brow cap (clear of baby eyes!) & little hands gripping pouch rim
    body.sphere((baby_c[0], baby_c[1] + 0.022, baby_c[2] + baby_r[2] * 0.86), 0.072, 0.064, 0.028, "dark", segs=8, rings=4)
    for side in (1, -1):
        body.cone((0.068 * side, baby_c[1] + 0.01, baby_c[2] + baby_r[2] * 0.65), (0.115 * side, baby_c[1] + 0.03, baby_c[2] + baby_r[2] * 0.65 + 0.055), 0.024, "hi", segs=5)
        body.sphere((0.088 * side, -0.285, 0.415), 0.028, 0.032, 0.022, "baby_fur", segs=6, rings=4)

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
        pal_extra={"claw": "#f5eedc", "inner": "#5a371d", **({"fin": "#efe3a8", "inner": "#1e5a9e"} if cid == "vaporeonjoe" else {})},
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
            # Big swept webbed cream fin-ears with dark blue spine ribs
            curved_blade(
                body,
                (0.10 * side, head_c[1] + 0.03, head_c[2] + 0.03),
                (0.27 * side, head_c[1] + 0.09, head_c[2] + 0.13),
                (0.43 * side, head_c[1] + 0.17, head_c[2] + 0.24),
                0.105,
                0.150,
                0.016,
                "fin",
                "main",
                up_hint=Vector((0.0, 0.88, 0.42)),
            )
            body.limb([((0.11 * side, head_c[1] + 0.03, head_c[2] + 0.06), 0.017, 0.017), ((0.27 * side, head_c[1] + 0.10, head_c[2] + 0.19), 0.013, 0.013), ((0.43 * side, head_c[1] + 0.17, head_c[2] + 0.26), 0.007, 0.007)], "dark", segs=5)
            body.limb([((0.10 * side, head_c[1] + 0.03, head_c[2] + 0.00), 0.014, 0.014), ((0.28 * side, head_c[1] + 0.09, head_c[2] + 0.06), 0.010, 0.010), ((0.43 * side, head_c[1] + 0.16, head_c[2] + 0.18), 0.006, 0.006)], "dark", segs=5)
        curved_blade(body, (0.0, head_c[1] + 0.01, hz - 0.02), (0.0, head_c[1] + 0.07, hz + 0.12), (0.0, head_c[1] + 0.14, hz + 0.27), 0.046, 0.058, 0.020, "dark", "main", up_hint=Vector((1, 0, 0)))
    elif cid == "jolteonjoe":
        for side in (1, -1):
            b6a_fox_ear(body, (0.085, head_c[1] + 0.03, hz - 0.02), side, 0.36, 0.115, 0.12, 0.05, "main", "inner", bow=0.03)
        # spiky head hackles flaring behind the cheeks
        for side in (1, -1):
            for dz, ln in ((-0.03, 0.14), (0.03, 0.16), (0.09, 0.14)):
                body.cone((0.12 * side, head_c[1] + 0.02, head_c[2] + dz), (0.27 * side, head_c[1] + 0.10 + dz * 0.2, head_c[2] + dz - 0.02 + ln * 0.3), (0.040, 0.020), "main", segs=4)
    else:
        for side in (1, -1):
            b6a_fox_ear(body, (0.085, head_c[1] + 0.03, hz - 0.02), side, 0.32 if cid == "eeveejoe" else 0.30, 0.125, 0.15, 0.05, "main", "inner", bow=0.03)
        if cid == "flareonjoe":
            with mat_slot(body, "matte"):
                body.fur_plume((0.0, head_c[1] - 0.02, hz), (0.02, head_c[1] - 0.10, hz + 0.10), (0.10, head_c[1] - 0.06, hz + 0.20), 0.15, 0.11, "hi", "hi", segs=6)
                body.fur_plume((0.0, head_c[1] + 0.02, hz - 0.01), (-0.04, head_c[1] + 0.10, hz + 0.09), (-0.10, head_c[1] + 0.18, hz + 0.14), 0.13, 0.10, "hi", "hi", segs=6)
        else:
            # Eevee head-top tuft spikes
            with mat_slot(body, "matte"):
                for dx, dy, ln in ((0.0, 0.03, 0.10), (0.05, 0.05, 0.09), (-0.05, 0.05, 0.09)):
                    body.cone((dx, head_c[1] + dy, hz - 0.01), (dx * 1.6, head_c[1] + dy + 0.05, hz + ln), (0.038, 0.012), "main", segs=4)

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
            for i in range(16):
                ang = -math.pi / 2 + 2.0 * math.pi * i / 16
                c_a, s_a = math.cos(ang), math.sin(ang)
                p_in = Vector((c_a * 0.12, collar_c[1] + s_a * 0.10, collar_c[2] + 0.02))
                p_mid = Vector((c_a * 0.24, collar_c[1] + s_a * 0.20, collar_c[2] + 0.04))
                p_out = Vector((c_a * 0.34, collar_c[1] + s_a * 0.28, collar_c[2] + (0.06 if i % 2 == 0 else -0.02)))
                curved_blade(body, p_in, p_mid, p_out, 0.072, 0.095, 0.018, "hi", "main", up_hint=Vector((0, 0, 1)))
    elif cid == "jolteonjoe":
        for i in range(14):
            ang = -math.pi / 2 + 2.0 * math.pi * i / 14
            c_a, s_a = math.cos(ang), math.sin(ang)
            p0 = Vector((c_a * 0.11, collar_c[1] + s_a * 0.10, collar_c[2] + 0.01))
            p1 = Vector((c_a * 0.31, collar_c[1] + s_a * 0.25, collar_c[2] - 0.05))
            body.cone(p0, p1, 0.055, "hi", segs=5)
        for side in (1, -1):
            for dy_t, dz_t, len_h in ((-0.06, 0.15, 0.18), (0.04, 0.17, 0.22), (0.14, 0.15, 0.24)):
                body.cone((body_r * 0.36 * side, dy_t, torso_z + dz_t), ((body_r * 0.36 + len_h * 0.60) * side, dy_t + len_h * 0.78, torso_z + dz_t + len_h * 0.58), 0.056, "main", segs=4)
        for dy_t, ln in ((-0.10, 0.16), (0.0, 0.19), (0.10, 0.21), (0.20, 0.22)):
            body.cone((0.0, dy_t, torso_z + body_r * 0.76), (0.0, dy_t + ln * 0.62, torso_z + body_r * 0.76 + ln), (0.054, 0.014), "main", segs=4)
    else:
        with mat_slot(body, "matte"):
            body.sphere((0.0, collar_c[1] - 0.03, collar_c[2] - 0.03), 0.21, 0.17, 0.13, "hi", segs=12, rings=6)
            for i in range(12):
                ang = -math.pi / 2 + 2.0 * math.pi * i / 12
                c_a, s_a = math.cos(ang), math.sin(ang)
                p0 = Vector((c_a * 0.12, collar_c[1] + s_a * 0.10, collar_c[2] + 0.01))
                p1 = Vector((c_a * 0.24, collar_c[1] + s_a * 0.18, collar_c[2] - 0.05))
                p2 = Vector((c_a * 0.27, collar_c[1] + s_a * 0.20, collar_c[2] - 0.14))
                body.fur_plume(p0, p1, p2, 0.095, 0.068, "hi", "hi", segs=6)
            body.fur_plume((0.0, -0.31, 0.36), (0.0, -0.40, 0.27), (0.0, -0.35, 0.14), 0.16, 0.11, "hi", "hi", segs=6)

    # Broader grounded quadruped stance
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, body_r * 0.86, y_chest + 0.05),
        ("arm_r", True, -1, body_r * 0.86, y_chest + 0.05),
        ("leg_l", False, 1, body_r * 0.90, y_rump - 0.05),
        ("leg_r", False, -1, body_r * 0.90, y_rump - 0.05),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, torso_z - 0.01, 0.060, 0.034, "main", "main", pal_claw="claw", claw_count=3)

    body.tag = "tail"
    t0 = (0.0, y_rump + 0.08, torso_z - 0.01)
    if cid == "vaporeonjoe":
        # Dorsal fin ridge from nape to tail
        for k, dy_s in enumerate((-0.14, -0.06, 0.02, 0.10, 0.18, 0.26)):
            ln = 0.11 - 0.006 * k
            body.cone((0.0, dy_s, torso_z + body_r * 0.84), (0.0, dy_s + 0.07, torso_z + body_r * 0.84 + ln), (0.040, 0.012), "dark", segs=4)
        # Long sweeping arched dolphin tail with fluke
        tail_ctrl = [t0, (0.0, 0.46, 0.27), (0.07, 0.68, 0.21), (0.19, 0.84, 0.30), (0.20, 0.90, 0.47)]
        catmull_tube(
            body,
            tail_ctrl,
            [(0.100, 0.092), (0.078, 0.070), (0.058, 0.054), (0.040, 0.038), (0.026, 0.024)],
            segs=9,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="dark",
        )
        for k, (px, py, pz) in enumerate(((0.0, 0.50, 0.335), (0.04, 0.60, 0.295), (0.10, 0.72, 0.26), (0.18, 0.84, 0.35))):
            body.cone((px, py, pz - 0.02), (px, py + 0.05, pz + 0.07 - 0.008 * k), (0.032, 0.010), "dark", segs=4)
        fb = Vector((0.20, 0.90, 0.47))
        for side in (1, -1):
            curved_blade(body, fb, fb + Vector((0.13 * side, 0.01, 0.08)), fb + Vector((0.25 * side, -0.03, 0.15)), 0.085, 0.140, 0.020, "main", "dark", up_hint=Vector((0.4 * side, 0.2, 1.0)))
        curved_blade(body, fb, fb + Vector((0.0, 0.00, 0.09)), fb + Vector((0.0, 0.0, 0.19)), 0.07, 0.10, 0.018, "main", "dark", up_hint=Vector((0, 1, 0)))
    elif cid == "jolteonjoe":
        for ang_deg, len_j in ((-38, 0.34), (-18, 0.46), (0, 0.40), (18, 0.46), (38, 0.34)):
            a = math.radians(ang_deg)
            body.cone((0.0, y_rump + 0.06, torso_z + 0.0), (math.sin(a) * 0.26, y_rump + len_j, torso_z + 0.14 + (0.10 if abs(ang_deg) < 20 else 0.04)), 0.054, "main", segs=4)
    elif cid == "flareonjoe":
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [t0, (0.0, 0.46, 0.40), (0.0, 0.62, 0.58), (0.0, 0.54, 0.80)],
                [(0.090, 0.090), (0.205, 0.195), (0.235, 0.215), (0.085, 0.085)],
                segs=12,
                samples=3,
                pal_fn="hi",
                cap_start="main",
                cap_end="hi",
            )
            body.fur_plume((0.0, 0.56, 0.66), (0.10, 0.64, 0.84), (0.02, 0.50, 0.96), 0.24, 0.17, "hi", "hi", segs=6)
    else:
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [t0, (0.0, 0.46, 0.38), (0.0, 0.62, 0.57), (0.0, 0.53, 0.74)],
                [(0.072, 0.070), (0.160, 0.150), (0.182, 0.170), (0.064, 0.060)],
                segs=12,
                samples=3,
                pal_fn=lambda k, _i: "hi" if k >= 6 else "main",
                cap_start="main",
                cap_end="hi",
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), neck_b),
        ("Head", "Body", neck_b, (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", t0, (0.0, 0.58, 0.54)),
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
        body.loft(rings, lambda k, i: "hi" if (k in (1, 3) and 2 <= i <= 8) else ("dark" if i in (0, 1, 9) else "main"), cap_start="dark", cap_end="main")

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
    body.cone((0.0, y_rump + 0.08, torso_z + 0.03), (0.0, y_rump + 0.30, torso_z + 0.13), 0.058, "main", segs=6)

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, torso_z)),
        ("Body", "Root", (0.0, 0.02, torso_z), (0.0, y_chest, torso_z + 0.05)),
        ("Head", "Body", (0.0, y_chest, torso_z + 0.05), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, y_rump + 0.08, torso_z + 0.03), (0.0, y_rump + 0.30, torso_z + 0.13)),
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

    # Smooth massive plump pear-shaped teal-slate bear torso with BROAD SEAMLESSLY INTEGRATED cream belly
    body.tag = "body"
    hip_z, top_z = 0.14, 0.74
    segs = 20
    sn_sec = core.Sec(
        [
            (hip_z - 0.08, 0.03, 0.31, 0.28, 0.30),
            (hip_z + 0.08, 0.00, 0.42, 0.41, 0.38),
            (hip_z + 0.24, -0.02, 0.43, 0.43, 0.39),
            (hip_z + 0.40, -0.03, 0.37, 0.36, 0.35),
            (hip_z + 0.51, -0.05, 0.29, 0.26, 0.27),
            (top_z, -0.08, 0.17, 0.15, 0.17),
        ],
        pf=0.92,
        pb=1.0,
    )
    wide_bell = {0, 1, 2, 3, 17, 18, 19}
    mid_bell = {0, 1, 2, 18, 19}
    top_bell = {0, 1, 19}

    def snor_pal(k: int, i: int) -> str:
        if k in (1, 2) and i in wide_bell:
            return "hi"
        if k == 3 and i in mid_bell:
            return "hi"
        if k == 0 and i in top_bell:
            return "hi"
        return "main"

    body.loft([sn_sec.ring(z, segs) for z in sn_sec.z], snor_pal, cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.08, top_z - 0.02), 0.16, 0.15, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.35 * side, -0.02, 0.56))
        el = Vector((0.51 * side, -0.05, 0.41))
        wr = Vector((0.50 * side, -0.13, 0.25))
        # Smooth deltoid blend from upper shoulder slope into shoulder joint
        body.sphere((0.28 * side, -0.02, 0.59), 0.105, 0.100, 0.095, "main", segs=10, rings=6)
        body.sphere(sh, 0.098, 0.096, 0.096, "main", segs=10, rings=6)
        catmull_tube(body, [sh, el, wr], [(0.088, 0.084), (0.078, 0.074), (0.066, 0.062)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0.08 * side, -0.65, -0.75)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.060, "main", "horn", fingers=3)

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
        ("Arm.L", "Body", (0.35, -0.02, 0.56), (0.50, -0.13, 0.25)),
        ("Arm.R", "Body", (-0.35, -0.02, 0.56), (-0.50, -0.13, 0.25)),
        ("Leg.L", "Root", (0.26, -0.10, hip_z), (0.26, -0.22, 0.04)),
        ("Leg.R", "Root", (-0.26, -0.10, hip_z), (-0.26, -0.22, 0.04)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=head_c)


def build_pinsir_late(spec: dict):
    fc = (0.0, -0.03, 0.56)
    fr = (0.31, 0.26, 0.32)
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
    # Chunky brown segmented armored stag-beetle body
    body.tag = "body"
    hip_z = 0.20
    crown_z = fc[2] + fr[2]
    pin_sec = core.Sec(
        [
            (hip_z - 0.03, 0.02, 0.24, 0.21, 0.23),
            (hip_z + 0.10, 0.00, 0.31, 0.26, 0.28),
            (fc[2] - 0.12, fc[1], fr[0] * 1.02, fr[1] * 0.98, fr[1] * 1.04),
            (fc[2], fc[1], fr[0], fr[1], fr[1] * 1.04),
            (fc[2] + fr[2] * 0.70, fc[1], fr[0] * 0.70, fr[1] * 0.69, fr[1] * 0.72),
            (crown_z, fc[1] + 0.01, fr[0] * 0.34, fr[1] * 0.30, fr[1] * 0.34),
        ],
        pf=0.94,
        pb=1.0,
    )
    body.loft([pin_sec.ring(z, 16) for z in pin_sec.z], lambda k, _i: "dark" if k in (1, 2) else "main", cap_start="dark", cap_end="main")

    # Crisp vertical-teeth oral grille cleanly below Joe's chin
    mz = fc[2] - 0.238
    my = fc[1] - fr[1] * 0.90
    body.sphere((0.0, my + 0.01, mz), 0.086, 0.034, 0.076, "inner", segs=12, rings=6)
    with mat_slot(body, "gloss"):
        for tz_off in (-0.048, -0.018, 0.012, 0.042):
            for side in (1, -1):
                body.cone(
                    (0.068 * side, my - 0.012, mz + tz_off),
                    (0.008 * side, my - 0.030, mz + tz_off),
                    0.019,
                    "horn",
                    segs=5,
                )

    # Sleeker menacing inward-toothed stag-beetle pincers (weighted to body for single beetle shell)
    body.tag = "body"
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            pts_p = [
                (0.14 * side, -0.01, crown_z - 0.09),
                (0.32 * side, -0.04, crown_z + 0.18),
                (0.34 * side, -0.10, crown_z + 0.46),
                (0.14 * side, -0.16, crown_z + 0.68),
            ]
            catmull_tube(body, pts_p, [(0.096, 0.082), (0.086, 0.072), (0.064, 0.054), (0.014, 0.014)], segs=8, samples=2, pal_fn="horn", cap_start="horn", cap_end="horn")
            # Prominent menacing inward sawtooth spikes + outer spurs
            for dz_s, dx_s, dy_s, rad_s in (
                (0.11, 0.27, -0.03, 0.044),
                (0.26, 0.31, -0.06, 0.040),
                (0.42, 0.31, -0.09, 0.034),
                (0.56, 0.24, -0.13, 0.028),
            ):
                b = Vector((dx_s * side, dy_s, crown_z + dz_s))
                body.cone(b, b + Vector((-0.135 * side, -0.02, 0.02)), rad_s, "horn", segs=6)
            for dz_o, dx_o in ((0.20, 0.35), (0.39, 0.36)):
                b = Vector((dx_o * side, -0.06, crown_z + dz_o))
                body.cone(b, b + Vector((0.082 * side, 0.0, 0.022)), 0.028, "horn", segs=6)

    # Broader armored stag-beetle shoulders & thicker arms/legs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.32 * side, -0.02, 0.50))
        el = Vector((0.46 * side, -0.10, 0.45))
        wr = Vector((0.42 * side, -0.25, 0.48))
        body.sphere(sh, 0.096, 0.088, 0.086, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.070, 0.066), (0.058, 0.054), (0.050, 0.046)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0.1)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.052, "main", "horn", fingers=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.21, hip_z, 0.092, 0.068, "main", "dark", pal_claw="horn", claw_count=2, foot_size=(0.14, 0.18, 0.060))

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, crown_z - 0.10)),
        ("Head", "Body", (0.0, -0.02, crown_z - 0.10), (0.0, -0.06, crown_z + 0.44)),
        ("Tail", "Body", (0.0, 0.24, 0.28), (0.0, 0.42, 0.32)),
        ("Arm.L", "Body", (0.28, -0.02, 0.48), (0.38, -0.23, 0.46)),
        ("Arm.R", "Body", (-0.28, -0.02, 0.48), (-0.38, -0.23, 0.46)),
        ("Leg.L", "Root", (0.20, 0.0, hip_z), (0.20, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.20, 0.0, hip_z), (-0.20, -0.04, 0.02)),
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

    # Spiky feline head: twin bulb antennae (rigged solidly to Head), tall ear horns, crest spikes, cheek tufts, angry brow bolts
    body.tag = "head"
    for side in (1, -1):
        ant_tip_z = hz + head_r[2] * 0.80 + 0.252
        catmull_tube(
            body,
            [
                (0.060 * side, hy + 0.01, hz + head_r[2] * 0.80),
                (0.125 * side, hy + 0.03, hz + head_r[2] * 0.80 + 0.12),
                (0.150 * side, hy + 0.05, ant_tip_z),
            ],
            [(0.026, 0.026), (0.020, 0.020), (0.018, 0.018)],
            segs=7, samples=2, pal_fn="dark", cap_start="dark", cap_end="dark",
        )
        body.sphere(
            (0.146 * side, hy + 0.048, hz + head_r[2] * 0.80 + 0.214),
            0.025, 0.025, 0.018, "dark", segs=8, rings=4,
        )
        with mat_slot(body, "emissive"):
            body.sphere((0.150 * side, hy + 0.05, hz + head_r[2] * 0.80 + 0.250), 0.046, 0.046, 0.046, "spark", segs=9, rings=6)
        # tall pointed ear horns (inner pair) and swept crest spikes behind them
        body.cone((0.028 * side, hy + 0.03, hz + head_r[2] * 0.86), (0.036 * side, hy + 0.05, hz + head_r[2] * 0.86 + 0.25), 0.036, "main", segs=5)
        body.cone((0.085 * side, hy + 0.05, hz + head_r[2] * 0.62), (0.15 * side, hy + 0.10, hz + head_r[2] * 0.62 + 0.13), 0.036, "main", segs=5)
        # wide feline cheek tufts (three swept spikes)
        body.cone((0.130 * side, hy + 0.00, hz - 0.015), (0.285 * side, hy + 0.05, hz + 0.01), 0.058, "main", segs=5)
        body.cone((0.125 * side, hy + 0.02, hz - 0.060), (0.245 * side, hy + 0.07, hz - 0.115), 0.046, "main", segs=5)
        body.cone((0.115 * side, hy + 0.03, hz + 0.045), (0.220 * side, hy + 0.08, hz + 0.130), 0.040, "main", segs=5)
        # bold black angry-brow bolt above the eyes
        curved_blade(
            body,
            (0.0, hy - head_r[1] * 0.70, hz + head_r[2] * 0.66),
            (0.060 * side, hy - head_r[1] * 0.45, hz + head_r[2] * 0.88),
            (0.125 * side, hy - 0.02, hz + head_r[2] * 1.00),
            0.032, 0.036, 0.014, "dark", "dark",
            up_hint=Vector((0, -1, 0.5)),
        )
    for k in range(3):
        body.cone((0.0, hy + 0.06 + 0.035 * k, hz + head_r[2] * (0.80 - 0.12 * k)), (0.0, hy + 0.10 + 0.07 * k, hz + head_r[2] * (0.80 - 0.12 * k) + 0.15 - 0.03 * k), 0.034, "main", segs=5)

    # Athletic stocky torso (egg-shaped chest + belly)
    body.tag = "body"
    hip_z, top_z = 0.26, 0.72
    segs = 16
    eb_sec = core.Sec(
        [
            (hip_z - 0.06, 0.03, 0.20, 0.19, 0.21),
            (hip_z + 0.06, 0.02, 0.27, 0.250, 0.26),
            (hip_z + 0.18, 0.00, 0.285, 0.262, 0.265),
            (hip_z + 0.30, -0.01, 0.275, 0.240, 0.245),
            (top_z - 0.10, -0.03, 0.235, 0.200, 0.205),
            (top_z - 0.03, -0.06, 0.150, 0.130, 0.140),
            (top_z, -0.06, 0.100, 0.095, 0.100),
        ],
        pf=0.90,
        pb=1.0,
    )
    body.loft([eb_sec.ring(z, segs) for z in eb_sec.z], "main", cap_start="main", cap_end="main")
    neck_bridge(body, (0.0, -0.06, top_z - 0.02), 0.115, 0.105, head_c, (1, 1, 1), "main", head_r=head_r)

    # Bold jagged lightning bolts hugging the front & back torso
    bolt = [(-0.17, 0.675), (0.115, 0.675), (0.035, 0.535), (0.165, 0.535), (-0.075, 0.265), (-0.010, 0.445), (-0.150, 0.445)]
    b5b_electa_bolt(body, eb_sec, bolt, True, 0.016)
    b5b_electa_bolt(body, eb_sec, [(-x, z) for x, z in bolt], False, 0.016)

    # Heavy arms: spiky shoulders, chevron lightning stripes, big fists
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.255 * side, 0.0, 0.64))
        el = Vector((0.385 * side, -0.07, 0.50))
        wr = Vector((0.34 * side, -0.24, 0.43))
        body.sphere(sh, 0.088, 0.084, 0.080, "main", segs=8, rings=5)
        body.cone(sh + Vector((0.03 * side, 0.0, 0.05)), sh + Vector((0.15 * side, 0.03, 0.14)), 0.046, "main", segs=5)
        body.cone(sh + Vector((0.04 * side, 0.03, 0.0)), sh + Vector((0.17 * side, 0.12, 0.04)), 0.040, "main", segs=5)
        catmull_tube(
            body, [sh, el, wr],
            [(0.074, 0.072), (0.066, 0.064), (0.060, 0.058)],
            segs=8, samples=4, pal_fn=b5b_electa_chevron(8, 4), cap_start="main", cap_end="main",
        )
        body.sphere(el, 0.070, 0.068, 0.066, "main", segs=8, rings=5)
        fist = wr + Vector((0.0, -0.04, 0.0))
        body.sphere(fist, 0.074, 0.070, 0.066, "main", segs=8, rings=5)
        for kn in (-1, 0, 1):
            body.sphere(fist + Vector((0.034 * kn + 0.0 * side, -0.052, 0.012)), 0.027, 0.027, 0.030, "main", segs=6, rings=4)
        body.sphere(fist + Vector((-0.050 * side, -0.030, 0.034)), 0.026, 0.030, 0.026, "main", segs=6, rings=4)

    # Thick legs with chevron stripes + big three-clawed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        hx_ = 0.165 * side
        body.sphere((hx_ * 0.92, 0.0, hip_z + 0.01), 0.100, 0.100, 0.095, "main", segs=8, rings=5)
        catmull_tube(
            body,
            [(hx_ * 0.92, 0.0, hip_z), (hx_ * 1.08, -0.03, 0.15), (hx_ * 1.04, -0.03, 0.07)],
            [(0.092, 0.095), (0.078, 0.080), (0.064, 0.068)],
            segs=8, samples=4, pal_fn=b5b_electa_chevron(8, 4, 1), cap_start="main", cap_end="main",
        )
        arched_paw(body, hx_ * 1.04, -0.06, 0.0, 0.150, 0.190, 0.062, "main", pal_claw="horn", claw_count=3, claw_len=0.060, claw_r=0.016)

    # Striped electrified tiger tail ending in a jagged bolt tip
    body.tag = "tail"
    catmull_tube(
        body,
        [(0.0, 0.20, 0.30), (0.0, 0.42, 0.28), (0.0, 0.62, 0.40), (0.0, 0.70, 0.60), (0.0, 0.62, 0.78)],
        [(0.070, 0.066), (0.056, 0.054), (0.048, 0.046), (0.042, 0.040), (0.026, 0.026)],
        segs=8, samples=3,
        pal_fn=lambda k, _i: "dark" if k % 3 == 1 else "main",
        cap_start="main", cap_end="dark",
    )
    body.cone((0.0, 0.62, 0.78), (0.045, 0.56, 0.93), 0.040, "main", segs=5)
    body.cone((0.0, 0.62, 0.78), (-0.04, 0.70, 0.90), 0.034, "dark", segs=5)

    bones = [
        ("Root", None, (0.0, 0.02, 0.12), (0.0, 0.02, hip_z)),
        ("Body", "Root", (0.0, 0.02, hip_z), (0.0, -0.06, top_z)),
        ("Head", "Body", (0.0, -0.06, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.20, 0.30), (0.0, 0.70, 0.60)),
        ("Arm.L", "Body", (0.255, 0.0, 0.64), (0.34, -0.28, 0.43)),
        ("Arm.R", "Body", (-0.255, 0.0, 0.64), (-0.34, -0.28, 0.43)),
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
    # Flowing layered golden-blonde hair waves framing face & shoulders
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            body.sphere((0.068 * side, head_c[1] + 0.015, head_c[2] + head_r[2] * 0.78), 0.112, 0.124, 0.058, "hair", segs=10, rings=5)
        body.sphere((0.0, head_c[1] + 0.05, head_c[2] + head_r[2] * 0.68), 0.152, 0.140, 0.066, "hair", segs=12, rings=6)
        for side in (1, -1):
            for dy_l, dx_mid, dx_end, z_end, w_l in (
                (-0.048, 0.185, 0.245, 0.44, 0.125),
                (0.012, 0.215, 0.285, 0.38, 0.140),
                (0.080, 0.195, 0.260, 0.33, 0.140),
            ):
                p0 = (0.048 * side, head_c[1] + dy_l * 0.4, head_c[2] + head_r[2] * 0.76)
                p1 = (dx_mid * side, head_c[1] + dy_l, head_c[2] + 0.02)
                p2 = (dx_end * side, head_c[1] + dy_l + 0.05, z_end)
                curved_blade(body, p0, p1, p2, w_l * 0.82, w_l, 0.038, "hair", "hair", up_hint=Vector((side * 0.8, 0.4, 0.2)))
        curved_blade(
            body,
            (0.0, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.70),
            (0.0, head_c[1] + 0.20, head_c[2] - 0.02),
            (0.0, head_c[1] + 0.27, 0.32),
            0.24,
            0.30,
            0.042,
            "hair",
            "hair",
            up_hint=Vector((0, 1, 0)),
        )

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
            lambda k, i: ("hi" if (k == 4 and i in (0, 1, 2, 22, 23)) else ("white" if k == 0 else "main")),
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
    # Dark-blue jagged jester hair-horns framing both temples
    body.tag = "head"
    for side in (1, -1):
        curved_blade(
            body,
            (0.10 * side, head_c[1] + 0.01, head_c[2] + 0.05),
            (0.24 * side, head_c[1] + 0.02, head_c[2] + 0.18),
            (0.35 * side, head_c[1] + 0.05, head_c[2] + 0.11),
            0.095,
            0.120,
            0.042,
            "dark",
            "dark",
            up_hint=Vector((0, 1, 0)),
        )
        body.cone((0.18 * side, head_c[1] + 0.02, head_c[2] + 0.11), (0.28 * side, head_c[1] + 0.04, head_c[2] + 0.25), 0.044, "dark", segs=5)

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
    body.sphere((0.0, -0.195, hip_z + 0.19), 0.068, 0.028, 0.068, "horn", segs=10, rings=6)
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.085, 0.08, head_c, (1, 1, 1), "main", head_r=head_r)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        body.sphere((0.15 * side, 0.0, hip_z), 0.088, 0.086, 0.086, "horn", segs=10, rings=6)
        lx = 0.15 * side
        body.limb([((lx, 0.0, hip_z - 0.04), 0.044, 0.044), ((lx, -0.02, 0.19), 0.038, 0.038), ((lx, 0.0, 0.048), 0.036, 0.036)], "main", segs=8)
        body.sphere((lx, -0.05, 0.044), 0.056, 0.098, 0.040, "dark", segs=8, rings=5)
        body.cone((lx, -0.13, 0.044), (lx, -0.20, 0.105), 0.028, "dark", segs=6)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.22 * side, 0.0, 0.62))
        el = Vector((0.35 * side, -0.06, 0.54))
        wr = Vector((0.34 * side, -0.20, 0.68 if side == 1 else 0.58))
        body.sphere(sh, 0.086, 0.084, 0.084, "horn", segs=10, rings=6)
        catmull_tube(body, [sh, el, wr], [(0.038, 0.038), (0.034, 0.034), (0.034, 0.034)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="hi")
        # Big expressive white mime gloves
        body.sphere(wr, 0.058, 0.050, 0.058, "hi", segs=9, rings=5)
        body.sculpted_claw_hand(wr + Vector((0, -0.03, 0)), Vector((0, -1, 0.1)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.060, "hi", "hi", fingers=4)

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
    # Razor-sharp faceted geometric low-poly prism: pink/cyan duck-like head, trapezoidal chest, triangular tail, angular prism feet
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
        flush_protrude=0.011,
    )
    body.tag = "head"
    with mat_slot(body, "gloss"):
        hz, hy = head_c[2], head_c[1]
        prism_rings = [
            [Vector((-0.11, hy - 0.12, hz - 0.11)), Vector((0.11, hy - 0.12, hz - 0.11)), Vector((0.20, hy + 0.03, hz - 0.09)), Vector((0.13, hy + 0.21, hz - 0.05)), Vector((-0.13, hy + 0.21, hz - 0.05)), Vector((-0.20, hy + 0.03, hz - 0.09))],
            [Vector((-0.12, hy - 0.14, hz + 0.02)), Vector((0.12, hy - 0.14, hz + 0.02)), Vector((0.22, hy + 0.04, hz + 0.03)), Vector((0.14, hy + 0.24, hz + 0.06)), Vector((-0.14, hy + 0.24, hz + 0.06)), Vector((-0.22, hy + 0.04, hz + 0.03))],
            [Vector((-0.07, hy - 0.08, hz + 0.14)), Vector((0.07, hy - 0.08, hz + 0.14)), Vector((0.13, hy + 0.05, hz + 0.16)), Vector((0.08, hy + 0.19, hz + 0.19)), Vector((-0.08, hy + 0.19, hz + 0.19)), Vector((-0.13, hy + 0.05, hz + 0.16))],
        ]
        body.loft(prism_rings, "main", cap_start="main", cap_end="hi")
        # Bold wide angular cyan duck-bill prism anchored cleanly below Joe's chin
        b_base = [
            Vector((-0.092, hy - 0.07, hz - 0.095)),
            Vector((0.092, hy - 0.07, hz - 0.095)),
            Vector((0.108, hy - 0.07, hz - 0.138)),
            Vector((0.0, hy - 0.07, hz - 0.182)),
            Vector((-0.108, hy - 0.07, hz - 0.138)),
        ]
        b_tip = [
            Vector((-0.034, hy - 0.34, hz - 0.132)),
            Vector((0.034, hy - 0.34, hz - 0.132)),
            Vector((0.042, hy - 0.33, hz - 0.160)),
            Vector((0.0, hy - 0.32, hz - 0.182)),
            Vector((-0.042, hy - 0.33, hz - 0.160)),
        ]
        body.loft([b_base, b_tip], "dark", cap_start="dark", cap_end="hi")

    # Trapezoidal geometric chest + sharp cyan chest prow
    body.tag = "body"
    hip_z, top_z = 0.16, 0.48
    with mat_slot(body, "gloss"):
        body_rings = [
            [Vector((-0.16, -0.10, hip_z)), Vector((0.16, -0.10, hip_z)), Vector((0.21, 0.06, hip_z)), Vector((0.14, 0.24, hip_z)), Vector((-0.14, 0.24, hip_z)), Vector((-0.21, 0.06, hip_z))],
            [Vector((-0.20, -0.15, hip_z + 0.16)), Vector((0.20, -0.15, hip_z + 0.16)), Vector((0.25, 0.04, hip_z + 0.16)), Vector((0.16, 0.25, hip_z + 0.16)), Vector((-0.16, 0.25, hip_z + 0.16)), Vector((-0.25, 0.04, hip_z + 0.16))],
            [Vector((-0.10, -0.11, top_z)), Vector((0.10, -0.11, top_z)), Vector((0.14, 0.03, top_z)), Vector((0.09, 0.16, top_z)), Vector((-0.09, 0.16, top_z)), Vector((-0.14, 0.03, top_z))],
        ]
        body.loft(body_rings, lambda _k, i: "dark" if i == 0 else "main", cap_start="main", cap_end="main")
        body.bevel_plate(
            [(-0.18, -0.14, hip_z + 0.02), (0.18, -0.14, hip_z + 0.02), (0.0, -0.13, top_z + 0.01)],
            (0.0, -0.12, 0.0),
            "dark",
            "dark",
            "hi",
            bevel=0.18,
        )
        body.loft([
            [Vector((-0.08, -0.11, top_z - 0.02)), Vector((0.08, -0.11, top_z - 0.02)), Vector((0.09, 0.02, top_z - 0.02)), Vector((-0.09, 0.02, top_z - 0.02))],
            [Vector((-0.08, -0.13, head_c[2] - 0.06)), Vector((0.08, -0.13, head_c[2] - 0.06)), Vector((0.09, 0.00, head_c[2] - 0.06)), Vector((-0.09, 0.00, head_c[2] - 0.06))],
        ], "main", cap_start="main", cap_end="main")

        # Chunky angular cyan prism feet
        for side, tag in ((1, "leg_l"), (-1, "leg_r")):
            body.tag = tag
            lx = 0.23 * side
            body.loft([
                [Vector((lx * 0.78, -0.26, 0.0)), Vector((lx * 1.28, -0.26, 0.0)), Vector((lx * 1.24, 0.18, 0.0)), Vector((lx * 0.76, 0.18, 0.0))],
                [Vector((lx * 0.74, -0.16, 0.22)), Vector((lx * 1.12, -0.16, 0.20)), Vector((lx * 1.10, 0.14, 0.20)), Vector((lx * 0.72, 0.14, 0.22))],
            ], "dark", cap_start="hi", cap_end="hi")

        # Crisp triangular cyan tail prism
        body.tag = "tail"
        body.loft([
            [Vector((-0.065, 0.18, 0.20)), Vector((0.065, 0.18, 0.20)), Vector((0.065, 0.28, 0.26)), Vector((-0.065, 0.28, 0.26))],
            [Vector((-0.022, 0.44, 0.74)), Vector((0.022, 0.44, 0.74)), Vector((0.022, 0.50, 0.72)), Vector((-0.022, 0.50, 0.72))],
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
        pal_extra={"shoe": "#e24636"},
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

    # Thicker, wilder S-looping cobalt-blue vines + curling outward vine tips framing Joe's face window cleanly
    with mat_slot(body, "matte"):
        for idx in range(36):
            phi0 = -1.32 + 2.64 * (idx / 35.0)
            th0 = idx * 2.39996
            ctrl = []
            for s_k in range(5):
                t = s_k / 4.0
                th = th0 + t * 3.1 + 0.45 * math.sin(idx + t * 3.4)
                ph = max(-1.38, min(1.38, phi0 + 0.42 * math.sin(t * math.pi + idx)))
                vx = math.sin(th) * math.cos(ph)
                vy = -math.cos(th) * math.cos(ph)
                vz = math.sin(ph)
                # Push vines strictly clear of Joe's front face window (-Y)
                if vy < -0.32 and abs(vx) < 0.68 and abs(vz) < 0.68:
                    vy = -0.32
                rad_w = r * (1.03 + 0.18 * ((idx + s_k) % 2))
                ctrl.append((c[0] + vx * rad_w, c[1] + vy * rad_w, c[2] + vz * rad_w))
            v_pal = "main" if idx % 2 == 0 else "hi"
            catmull_tube(body, ctrl, [(0.041, 0.041)] * 5, segs=6, samples=2, pal_fn=v_pal, cap_start=v_pal, cap_end=v_pal)

        # 8 lively curling vine tips flaring gently around silhouette sides/crown (clear of face!)
        for side in (1, -1):
            for dz_t, dy_t, sx_t in ((0.18, 0.02, 0.34), (0.04, -0.02, 0.38), (-0.10, 0.04, 0.35), (0.26, 0.12, 0.22)):
                v0 = (sx_t * 0.65 * side, dy_t, c[2] + dz_t * 0.8)
                v1 = (sx_t * side, dy_t - 0.02, c[2] + dz_t + 0.04)
                v2 = ((sx_t + 0.07) * side, dy_t + 0.04, c[2] + dz_t - 0.04)
                catmull_tube(body, [v0, v1, v2], [(0.036, 0.036), (0.032, 0.032), (0.018, 0.018)], segs=6, samples=2, pal_fn="hi", cap_start="main", cap_end="hi")

    # Crisp red sneakers peeking cleanly underneath
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        lx = 0.14 * side
        body.limb([((lx, 0.0, 0.22), 0.038, 0.038), ((lx, -0.02, 0.06), 0.036, 0.036)], "shoe", segs=8)
        body.sphere((lx, -0.07, 0.052), 0.068, 0.112, 0.054, "shoe", segs=10, rings=5)

    bones = [
        ("Root", None, (0.0, 0.0, 0.10), (0.0, 0.0, 0.26)),
        ("Body", "Root", (0.0, 0.0, 0.26), (0.0, 0.0, 0.56)),
        ("Head", "Body", (0.0, -0.06, 0.45), (0.0, -0.06, 0.67)),
        ("Tail", "Body", (0.0, 0.20, 0.40), (0.0, 0.36, 0.44)),
        ("Arm.L", "Body", (0.20, 0.0, 0.45), (0.36, -0.04, 0.46)),
        ("Arm.R", "Body", (-0.20, 0.0, 0.45), (-0.36, -0.04, 0.46)),
        ("Leg.L", "Root", (0.14, 0.0, 0.22), (0.14, -0.07, 0.02)),
        ("Leg.R", "Root", (-0.14, 0.0, 0.22), (-0.14, -0.07, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="plant", face_target=(0.0, -0.10, c[2]))


def build_chansey_late(spec: dict):
    c = (0.0, 0.02, 0.44)
    rx, ry, rz = 0.34, 0.31, 0.37
    fc = (0.0, 0.014, 0.53)
    fr = (0.332, 0.316, 0.360)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"egg": "#faf0e6"},
        face_mode="flush",
        flush_c=fc,
        flush_r=fr,
        flush_scale=(0.68, 0.64),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.011,
    )
    # Smooth plump egg-shaped pastel-pink oval
    body.tag = "body"
    segs = 20
    egg_sec = core.Sec(
        [
            (0.07, 0.03, 0.25, 0.23, 0.24),
            (0.20, 0.015, 0.35, 0.32, 0.33),
            (0.37, 0.014, 0.355, 0.315, 0.34),
            (0.54, 0.016, 0.315, 0.298, 0.308),
            (0.70, 0.024, 0.225, 0.215, 0.220),
            (0.81, 0.032, 0.105, 0.102, 0.105),
        ],
        pf=0.95,
        pb=1.0,
    )
    pouch_i = {0, 1, 19}
    body.loft([egg_sec.ring(z, segs) for z in egg_sec.z], lambda k, i: "dark" if (k == 0 and i in pouch_i) else "main", cap_start="main", cap_end="main")

    # Flush contoured pouch pocket rim cradling a crisp glossy white egg cleanly below Joe's chin
    pouch_arc = [
        (-0.138, -0.250, 0.26),
        (-0.088, -0.302, 0.19),
        (0.0, -0.320, 0.165),
        (0.088, -0.302, 0.19),
        (0.138, -0.250, 0.26),
    ]
    catmull_tube(body, pouch_arc, [(0.024, 0.020), (0.030, 0.024), (0.032, 0.024), (0.030, 0.024), (0.024, 0.020)], segs=8, samples=2, pal_fn="dark", cap_start="main", cap_end="main")
    with mat_slot(body, "gloss"):
        body.sphere((0.0, -0.272, 0.245), 0.096, 0.086, 0.108, "egg", segs=12, rings=8)

    # 3 soft drooping pink hair-tuft frills per side (smooth curved teardrop lobes, not spiky ribs)
    for side in (1, -1):
        for dz_t, dy_t, len_t, drop_z, w_t in (
            (0.19, 0.03, 0.17, -0.05, 0.085),
            (0.10, 0.05, 0.19, -0.08, 0.095),
            (0.01, 0.07, 0.16, -0.10, 0.080),
        ):
            p0 = Vector((rx * 0.72 * side, dy_t, c[2] + dz_t))
            p1 = Vector(((rx * 0.92 + len_t * 0.52) * side, dy_t + 0.02, c[2] + dz_t + drop_z * 0.35))
            p2 = Vector(((rx * 0.95 + len_t) * side, dy_t + 0.04, c[2] + dz_t + drop_z))
            curved_blade(body, p0, p1, p2, w_t, w_t * 0.65, 0.036, "main", "dark", up_hint=Vector((0, 1, 0)))

    # Cute stubby arms, tail & rounded dark-pink feet
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        body.sphere((rx * 0.94 * side, -0.12, 0.41), 0.068, 0.095, 0.054, "main", segs=8, rings=5)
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
    fc = (0.0, -0.02, 0.74)
    fr = (0.195, 0.185, 0.275)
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
    # Sleeker almond tan torso with rounded browless cranium
    body.tag = "body"
    hip_z = 0.44
    hl_sec = core.Sec(
        [
            (hip_z - 0.03, 0.01, 0.135, 0.128, 0.135),
            (hip_z + 0.13, 0.00, 0.195, 0.182, 0.190),
            (fc[2], fc[1], fr[0], fr[1], fr[1] * 1.02),
            (fc[2] + fr[2] * 0.72, fc[1], fr[0] * 0.66, fr[1] * 0.66, fr[1] * 0.70),
            (fc[2] + fr[2] * 0.99, fc[1] + 0.01, 0.062, 0.062, 0.062),
        ],
        pf=0.95,
        pb=1.0,
    )
    body.loft([hl_sec.ring(z, 16) for z in hl_sec.z], "main", cap_start="dark", cap_end="main")

    # Sharper spring-coiled martial-arts arms
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((0.175 * side, 0.0, 0.71))
        el = Vector((0.33 * side, -0.10, 0.64))
        wr = Vector((0.29 * side, -0.26, 0.78 if side == 1 else 0.55))
        spring_coil_limb(body, [sh, el, wr], 0.044, 0.068, 12, "main", "hi")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.048, "main", "main", fingers=3)

    # Planted right spring-coil leg + dynamic forward-kicking left spring-coil leg with yellow heel pads
    body.tag = "leg_r"
    rx = -0.135
    spring_coil_limb(
        body,
        [(rx * 0.85, 0.0, hip_z + 0.02), (rx * 1.06, -0.05, 0.25), (rx, 0.01, 0.06)],
        0.054,
        0.084,
        13,
        "main",
        "hi",
    )
    body.sphere((rx, 0.04, 0.042), 0.038, 0.036, 0.032, "hi", segs=7, rings=4)
    arched_paw(body, rx, -0.05, 0.0, 0.135, 0.180, 0.058, "main", pal_claw="horn", claw_count=3)

    body.tag = "leg_l"
    l_hip = (0.13, -0.02, hip_z + 0.02)
    l_knee = (0.31, -0.11, 0.36)
    l_ank = (0.44, -0.22, 0.24)
    spring_coil_limb(body, [l_hip, l_knee, l_ank], 0.054, 0.084, 13, "main", "hi")
    body.sphere((l_ank[0], l_ank[1] + 0.03, l_ank[2] - 0.02), 0.036, 0.034, 0.030, "hi", segs=7, rings=4)
    arched_paw(body, l_ank[0] + 0.03, l_ank[1] - 0.06, l_ank[2] - 0.05, 0.130, 0.175, 0.056, "main", pal_claw="horn", claw_count=3)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, fc[2] + 0.16)),
        ("Head", "Body", (0.0, -0.02, fc[2]), (0.0, -0.02, fc[2] + fr[2])),
        ("Tail", "Body", (0.0, 0.18, 0.48), (0.0, 0.34, 0.50)),
        ("Arm.L", "Body", (0.20, 0.0, 0.70), (0.31, -0.26, 0.77)),
        ("Arm.R", "Body", (-0.20, 0.0, 0.70), (-0.31, -0.26, 0.54)),
        ("Leg.L", "Root", l_hip, (l_ank[0] + 0.03, l_ank[1] - 0.06, l_ank[2] - 0.03)),
        ("Leg.R", "Root", (rx, 0.0, hip_z), (rx, -0.04, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=fc)


def build_hitmonchan_late(spec: dict):
    head_c = (0.0, -0.07, 0.85)
    head_r = (0.150, 0.142, 0.128)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tunic": "#d2c8e8", "belt": "#1e293b", "tights": "#3c3048"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="horn",
        sculpt_rim=None,
        sculpt_scale=(0.80, 0.76),
    )
    # 5 bolder crisp tan 5-point crown head-fins
    body.tag = "head"
    for ang_deg, h_p in ((-46, 0.19), (-23, 0.24), (0, 0.26), (23, 0.24), (46, 0.19)):
        a = math.radians(ang_deg)
        b = (math.sin(a) * 0.060, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.76)
        m = (math.sin(a) * 0.115, head_c[1] + 0.03, head_c[2] + head_r[2] * 0.76 + h_p * 0.52)
        t = (math.sin(a) * 0.172, head_c[1] + 0.06, head_c[2] + head_r[2] * 0.76 + h_p)
        curved_blade(body, b, m, t, 0.048, 0.058, 0.026, "horn", "horn", up_hint=Vector((0, -1, 0.2)))

    # Crisper pleated lilac boxer tunic + dark waist belt + tailored kilt skirt
    body.tag = "body"
    hip_z, top_z = 0.34, 0.70
    tunic = core.Sec(
        [
            (hip_z - 0.10, 0.02, 0.255, 0.225, 0.235),
            (hip_z + 0.04, 0.01, 0.138, 0.128, 0.138),
            (hip_z + 0.16, 0.00, 0.205, 0.175, 0.185),
            (top_z - 0.06, -0.02, 0.195, 0.165, 0.175),
            (top_z, -0.05, 0.105, 0.095, 0.105),
        ],
        pf=0.90,
        pb=1.0,
    )
    t_rings = [tunic.ring(z, 20) for z in tunic.z]
    for i, v in enumerate(t_rings[0]):
        fl = 1.15 if i % 2 == 0 else 0.88
        v.x *= fl
        v.y *= fl
    with mat_slot(body, "matte"):
        body.loft(t_rings, lambda k, _i: "belt" if k == 1 else "tunic", cap_start="tunic", cap_end="tunic")
    neck_bridge(body, (0.0, -0.04, top_z - 0.02), 0.098, 0.092, head_c, (1, 1, 1), "horn", head_r=head_r)

    # Dynamic boxing guard & jab arms + solid sculpted boxer shoulder pads + BIG glossy crimson boxing gloves
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        # Solid sculpted boxer shoulder pad attached cleanly to upper torso
        body.bevel_plate(
            [
                (0.11 * side, -0.08, 0.69),
                (0.32 * side, -0.09, 0.63),
                (0.35 * side, 0.08, 0.61),
                (0.12 * side, 0.08, 0.69),
            ],
            (0.02 * side, 0.0, 0.055),
            "horn",
            "tunic",
            "horn",
            bevel=0.22,
        )
        body.tag = tag
        sh = Vector((0.20 * side, -0.01, 0.64))
        el = Vector((0.30 * side, -0.12, 0.54 if side == 1 else 0.58))
        wr = Vector((0.22 * side, -0.30 if side == 1 else -0.44, 0.76 if side == 1 else 0.68))
        catmull_tube(body, [sh, el, wr], [(0.052, 0.052), (0.046, 0.046), (0.044, 0.044)], segs=8, samples=2, pal_fn="horn", cap_start="horn", cap_end="dark")
        with mat_slot(body, "gloss"):
            gc = wr + Vector((0.0, -0.06, 0.02))
            body.sphere(gc, 0.115, 0.134, 0.108, "dark", segs=12, rings=7)
            body.sphere(gc + Vector((-0.082 * side, 0.01, 0.036)), 0.054, 0.066, 0.050, "dark", segs=8, rings=5)

    # Dark tights on legs + flared pink-lavender boxing shoes
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.125, hip_z, 0.052, 0.038, "tights", "tunic", claw_count=0, foot_size=(0.115, 0.165, 0.056))

    bones = [
        ("Root", None, (0.0, 0.0, 0.12), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.05, top_z)),
        ("Head", "Body", (0.0, -0.05, top_z), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.16, 0.36), (0.0, 0.30, 0.36)),
        ("Arm.L", "Body", (0.20, -0.01, 0.64), (0.25, -0.28, 0.67)),
        ("Arm.R", "Body", (-0.20, -0.01, 0.64), (-0.25, -0.28, 0.60)),
        ("Leg.L", "Root", (0.125, 0.0, hip_z), (0.125, -0.04, 0.02)),
        ("Leg.R", "Root", (-0.125, 0.0, hip_z), (-0.125, -0.04, 0.02)),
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
    front_mid = {0, 1, 15}
    # Slight U-chevron dip at center front (-Y) so the integrated cream bands arc upward like Lickitung's chevrons
    for k_r in (1, 2, 3, 4, 5):
        for i, v in enumerate(lk_rings[k_r]):
            if i in front_wide:
                v.z -= 0.022 if i == 0 else (0.012 if i in (1, 15) else 0.0)
    body.loft(
        lk_rings,
        lambda k, i: "hi" if ((k in (1, 3, 5) and i in front_wide) or (k == 0 and i in front_mid)) else "main",
        cap_start="main",
        cap_end="main",
    )
    neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.13, 0.12, head_c, (1, 1, 1), "main", pal_front="hi", head_r=head_r)

    # Thick sculpted 3D rolling pink tongue curling forward & down from under Joe's chin
    with mat_slot(body, "gloss"):
        body.tag = "head"
        t_pal = "tongue" if "tongue" in pal else "dark"
        catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.50, head_c[2] - head_r[2] * 0.86),
                (0.0, head_c[1] - 0.25, head_c[2] - 0.20),
                (0.0, head_c[1] - 0.36, 0.30),
                (0.0, head_c[1] - 0.44, 0.15),
                (0.0, head_c[1] - 0.58, 0.12),
            ],
            [(0.095, 0.045), (0.135, 0.055), (0.150, 0.052), (0.138, 0.046), (0.082, 0.032)],
            segs=12,
            samples=3,
            pal_fn=t_pal,
            cap_start=t_pal,
            cap_end=t_pal,
        )
        body.sphere((0.0, head_c[1] - 0.58, 0.12), 0.082, 0.048, 0.034, t_pal, segs=10, rings=5)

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
    # Bolder sculpted white bone skull-helmet with brow contours, nasal snout below chin & rear skull horns
    body.tag = "head"
    hc_v = Vector(head_c)
    rx, ry, rz = head_r
    with mat_slot(body, "gloss"):
        # Sculpted overhanging dinosaur skull brow visor + central brow ridge
        body.bevel_plate(
            [
                (hc_v.x - rx * 1.02, hc_v.y - ry * 0.42, hc_v.z + rz * 0.52),
                (hc_v.x, hc_v.y - ry * 0.96, hc_v.z + rz * 0.48),
                (hc_v.x + rx * 1.02, hc_v.y - ry * 0.42, hc_v.z + rz * 0.52),
                (hc_v.x + rx * 0.88, hc_v.y + ry * 0.52, hc_v.z + rz * 1.08),
                (hc_v.x, hc_v.y - ry * 0.30, hc_v.z + rz * 1.22),
                (hc_v.x - rx * 0.88, hc_v.y + ry * 0.52, hc_v.z + rz * 1.08),
            ],
            (0.0, 0.018, 0.036),
            "skull",
            "horn",
            "skull",
            bevel=0.18,
        )
        # Flared cheekbone skull plates + bolder rear skull horns framing Joe's face
        for side in (1, -1):
            body.bevel_plate(
                [
                    (hc_v.x + rx * 0.84 * side, hc_v.y - ry * 0.45, hc_v.z + rz * 0.46),
                    (hc_v.x + rx * 1.24 * side, hc_v.y - ry * 0.14, hc_v.z - rz * 0.46),
                    (hc_v.x + rx * 0.88 * side, hc_v.y + ry * 0.68, hc_v.z - rz * 0.42),
                    (hc_v.x + rx * 0.96 * side, hc_v.y + ry * 0.60, hc_v.z + rz * 0.64),
                ],
                (0.032 * side, 0.0, 0.0),
                "skull",
                "horn",
                "skull",
                bevel=0.16,
            )
            catmull_tube(
                body,
                [
                    (hc_v.x + rx * 0.62 * side, hc_v.y + ry * 0.18, hc_v.z + rz * 0.78),
                    (hc_v.x + rx * 0.98 * side, hc_v.y + ry * 0.72, hc_v.z + rz * (1.42 if is_marowak else 1.28)),
                    (hc_v.x + rx * 1.26 * side, hc_v.y + ry * 1.22, hc_v.z + rz * (2.05 if is_marowak else 1.78)),
                ],
                [(0.052, 0.048), (0.036, 0.034), (0.010, 0.010)],
                segs=7,
                samples=2,
                pal_fn="horn",
                cap_start="skull",
                cap_end="horn",
            )
            # Small skull fang tooth at lower cheek rim (clear of face!)
            body.cone((hc_v.x + 0.088 * side, hc_v.y - ry * 0.68, hc_v.z - rz * 0.52), (hc_v.x + 0.088 * side, hc_v.y - ry * 0.74, hc_v.z - rz * 0.92), 0.024, "horn", segs=5)
        # Sculpted bone nasal snout strictly below Joe's chin
        sn_len = 0.135 if is_marowak else 0.095
        curved_blade(
            body,
            (hc_v.x, hc_v.y - ry * 0.62, hc_v.z - rz * 0.72),
            (hc_v.x, hc_v.y - ry * 0.85 - sn_len * 0.5, hc_v.z - rz * 0.86),
            (hc_v.x, hc_v.y - ry * 0.95 - sn_len, hc_v.z - rz * 0.96),
            0.092,
            0.072,
            0.042,
            "skull",
            "horn",
            up_hint=Vector((0, 0, 1)),
        )

    # Clean FLUSH INTEGRATED torso belly panels (chunkier warm-brown dino body + cream belly)
    body.tag = "body"
    hip_z = 0.24 if is_marowak else 0.20
    top_z = 0.66 if is_marowak else 0.55
    r_b = 0.265 if is_marowak else 0.240
    segs = 16
    dino = core.Sec(
        [
            (hip_z - 0.03, 0.03, r_b * 0.90, r_b * 0.84, r_b * 0.88),
            (hip_z + 0.09, 0.01, r_b * 1.08, r_b * 0.98, r_b * 1.00),
            (hip_z + 0.20, 0.00, r_b * 1.04, r_b * 0.95, r_b * 0.96),
            (top_z - 0.10, -0.02, r_b * 0.88, r_b * 0.78, r_b * 0.82),
            (top_z, -0.05, 0.115, 0.105, 0.115),
        ],
        pf=0.92,
        pb=1.0,
    )
    wide_i = {0, 1, 2, 14, 15}
    narrow_i = {0, 1, 15}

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
        body.tag = tag
        sh = Vector((r_b * 0.92 * side, -0.01, top_z - 0.08))
        el = Vector(((r_b + 0.09) * side, -0.09, top_z - 0.18))
        wr = Vector(((r_b + 0.07) * side, -0.20, top_z - 0.14 if side == 1 else top_z - 0.24))
        body.sphere(sh, 0.052, 0.050, 0.048, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.044, 0.042), (0.038, 0.036), (0.034, 0.032)], segs=7, samples=2, pal_fn="main", cap_start="main", cap_end="main")
        body.sculpted_claw_hand(wr, Vector((0, -1, 0)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.032, "main", "horn", fingers=3)

    # Chunky dual-condyle bone club held clearly in left hand
    body.tag = "arm_l"
    with mat_slot(body, "gloss"):
        wr_l = Vector((r_b + 0.07, -0.20, top_z - 0.14))
        c_end = wr_l + Vector((0.06, -0.24, 0.28))
        c_bot = wr_l + Vector((-0.03, 0.08, -0.09))
        body.cone(c_bot, c_end, 0.036, "horn", segs=8, r_tip=0.040)
        for pt_kn, r_kn in ((c_end, 0.050), (c_bot, 0.040)):
            for kn_dx, kn_dz in ((0.032, 0.026), (-0.032, -0.016)):
                body.sphere(pt_kn + Vector((kn_dx, 0.0, kn_dz)), r_kn, r_kn, r_kn, "horn", segs=8, rings=5)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        biped_leg(body, side, tag, 0.155, hip_z, 0.070, 0.052, "main", "main", pal_claw="horn", claw_count=2, foot_size=(0.115, 0.155, 0.052))

    body.tag = "tail"
    catmull_tube(body, [(0.0, 0.20, hip_z + 0.02), (0.0, 0.42, hip_z), (0.0, 0.62, hip_z + 0.14)], [(0.088, 0.084), (0.058, 0.054), (0.018, 0.018)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
    # Dorsal tail spikes (bolder on Marowak)
    for sp_y, sp_z, sp_h in ((0.36, hip_z + 0.05, 0.085), (0.50, hip_z + 0.09, 0.075)):
        body.cone((0.0, sp_y, sp_z), (0.0, sp_y + 0.04, sp_z + sp_h * (1.25 if is_marowak else 0.9)), 0.030, "horn", segs=5)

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
    head_c = (0.0, -0.09, 0.92 if is_hypno else 0.72)
    head_r = (0.160, 0.150, 0.136) if is_hypno else (0.168, 0.158, 0.138)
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
    hip_z = 0.33 if is_hypno else 0.22
    top_z = 0.78 if is_hypno else 0.60
    r_b = 0.245 if is_hypno else 0.295
    pend_top_tup = (r_b + 0.15, -0.34, top_z - 0.03)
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
        # Prominent curved tapir nose clearly visible below Joe's chin
        catmull_tube(
            body,
            [
                (0.0, head_c[1] - head_r[1] * 0.56, head_c[2] - head_r[2] * 0.84),
                (0.0, head_c[1] - head_r[1] * 1.32, head_c[2] - head_r[2] * 0.96),
                (0.0, head_c[1] - head_r[1] * 1.60, head_c[2] - head_r[2] * 1.34),
            ],
            [(0.046, 0.040), (0.036, 0.032), (0.020, 0.018)],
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
        # Larger curved downward ribbed tapir trunk strictly below Joe's smile/chin
        t_pts = [
            (0.0, head_c[1] - head_r[1] * 0.56, head_c[2] - head_r[2] * 0.90),
            (0.0, head_c[1] - head_r[1] * 1.42, head_c[2] - head_r[2] * 1.02),
            (0.0, head_c[1] - head_r[1] * 1.82, head_c[2] - head_r[2] * 1.46),
            (0.0, head_c[1] - head_r[1] * 1.56, head_c[2] - head_r[2] * 1.94),
        ]
        catmull_tube(
            body,
            t_pts,
            [(0.082, 0.068), (0.076, 0.064), (0.064, 0.058), (0.050, 0.046)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    # Hunched two-tone pear-shaped tapir Drowzee OR wider athletic yellow Hypno + fuller white furry ruff
    body.tag = "body"
    segs = 20
    if is_hypno:
        t_sec = core.Sec(
            [
                (hip_z - 0.03, 0.02, r_b * 0.82, r_b * 0.78, r_b * 0.82),
                (hip_z + 0.12, 0.01, r_b * 0.94, r_b * 0.88, r_b * 0.90),
                (hip_z + 0.26, 0.00, r_b * 1.06, r_b * 0.92, r_b * 0.94),
                (hip_z + 0.36, -0.02, r_b * 0.98, r_b * 0.84, r_b * 0.86),
                (top_z, -0.06, 0.135, 0.115, 0.125),
            ],
            pf=0.92,
            pb=1.0,
        )
    else:
        t_sec = core.Sec(
            [
                (hip_z - 0.05, 0.04, r_b * 0.68, r_b * 0.66, r_b * 0.70),
                (hip_z + 0.02, 0.03, r_b * 0.96, r_b * 0.94, r_b * 0.98),
                (hip_z + 0.12, 0.01, r_b * 1.08, r_b * 1.04, r_b * 1.08),
                (hip_z + 0.22, -0.01, r_b * 1.00, r_b * 0.96, r_b * 1.00),
                (hip_z + 0.31, -0.03, r_b * 0.82, r_b * 0.78, r_b * 0.82),
                (top_z, -0.07, 0.135, 0.122, 0.132),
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
    neck_bridge(body, (0.0, -0.05, top_z - 0.02), 0.115, 0.10, head_c, (1, 1, 1), "main", head_r=head_r)

    if is_hypno:
        # Fuller two-tier white furry neck ruff that frames shoulders cleanly without hiding the nose
        fluffy_collar(body, (0.0, -0.05, top_z - 0.015), 0.165, 0.155, "hi", "hi", plumes=22, plume_len=0.165, flare=1.18, droop=-0.055)
        fluffy_collar(body, (0.0, -0.05, top_z - 0.065), 0.180, 0.168, "hi", "hi", plumes=18, plume_len=0.135, flare=1.08, droop=-0.095)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = tag
        sh = Vector((r_b * 0.90 * side, -0.02, top_z - 0.08))
        if is_hypno:
            el = Vector(((r_b + 0.14) * side, -0.10, top_z - 0.12))
            wr = Vector(((r_b + 0.15 if side == 1 else r_b + 0.12) * side, -0.32 if side == 1 else -0.22, top_z - 0.01 if side == 1 else top_z + 0.05))
        else:
            el = Vector(((r_b + 0.08) * side, -0.10, top_z - 0.04 if side == 1 else top_z + 0.04))
            wr = Vector(((r_b + 0.13) * side, -0.27 if side == 1 else -0.22, top_z + 0.06 if side == 1 else top_z + 0.16))
        body.sphere(sh, 0.068, 0.064, 0.064, "main", segs=8, rings=5)
        catmull_tube(body, [sh, el, wr], [(0.062, 0.058), (0.054, 0.052), (0.044, 0.042)], segs=8, samples=2, pal_fn="main", cap_start="main", cap_end="main")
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
        ("Arm.L", "Body", (r_b * 0.90, -0.02, top_z - 0.08), (r_b + 0.15, -0.32, top_z - 0.01)),
        ("Arm.R", "Body", (-r_b * 0.90, -0.02, top_z - 0.08), (-r_b - 0.12, -0.22, top_z + 0.05)),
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
    # Sleek triangular cat ears
    body.tag = "head"
    for side in (1, -1):
        body.cone((0.105 * side, head_c[1] + 0.01, head_c[2] + head_r[2] * 0.74), (0.17 * side, head_c[1] + 0.04, head_c[2] + head_r[2] * 0.74 + 0.15), 0.046, "main", segs=6)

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
    # v6: sharp triangular horned silhouette (broad swept-back side spikes fused to head),
    # tapering jagged ghost tail, two large detached floating clawed ghost hands in front.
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
    body.sphere(hc, hr[0], hr[1], hr[2], "main", segs=16, rings=10)
    for side in (1, -1):
        # Broad triangular upper ear-horns
        body.cone(
            (0.095 * side, hc[1] + 0.04, hc[2] + hr[2] * 0.45),
            (0.24 * side, hc[1] + 0.20, hc[2] + hr[2] * 0.45 + 0.30),
            (0.088, 0.115),
            "main",
            segs=6,
            up_hint=Vector((0, 1, 0)),
        )
        # 3 broad swept-back triangular side spikes per side (not thin needles)
        for dz_s, dy_s, len_s, rb in (
            (0.11, 0.24, 0.36, 0.072),
            (0.01, 0.28, 0.38, 0.078),
            (-0.09, 0.24, 0.31, 0.068),
        ):
            body.cone(
                (0.15 * side, hc[1] + 0.04, hc[2] + dz_s),
                ((0.17 + len_s * 0.85) * side, hc[1] + dy_s + 0.08, hc[2] + dz_s + 0.03),
                (rb, rb * 1.35),
                "main" if dz_s >= 0 else "dark",
                segs=6,
                up_hint=Vector((0, 0, 1)),
            )

    # Tapering jagged ghost tail (broad conical body tapering to 3 jagged tips)
    body.tag = "tail"
    catmull_tube(
        body,
        [(0.0, 0.06, 0.46), (0.0, 0.16, 0.32), (0.0, 0.26, 0.16), (0.0, 0.34, 0.05)],
        [(0.165, 0.145), (0.120, 0.105), (0.065, 0.055), (0.012, 0.012)],
        segs=8,
        samples=2,
        pal_fn="main",
        cap_start="main",
        cap_end="dark",
    )
    for dx_w, dy_w, dz_w, rw in (
        (0.0, 0.32, 0.02, 0.075),
        (0.10, 0.28, 0.08, 0.068),
        (-0.10, 0.28, 0.08, 0.068),
    ):
        body.cone((dx_w * 0.4, 0.12, 0.34), (dx_w, dy_w, dz_w), (rw, rw * 1.25), "dark" if dx_w != 0 else "main", segs=6)

    # Two large detached floating clawed ghost hands in front (clear of face)
    for side, tag, dz_h, dy_h in ((1, "arm_l", 0.02, -0.32), (-1, "arm_r", -0.05, -0.30)):
        body.tag = tag
        wr = Vector((0.34 * side, dy_h, 0.46 + dz_h))
        body.sculpted_claw_hand(wr, Vector((-0.20 * side, -1.0, 0.12 * side)).normalized(), Vector((0, 0, 1)), Vector((side, 0, 0)), 0.112, "main", "hi", fingers=3)

    bones = [
        ("Root", None, (0.0, 0.0, 0.14), (0.0, 0.0, 0.30)),
        ("Body", "Root", (0.0, 0.0, 0.30), (0.0, -0.02, 0.46)),
        ("Head", "Body", (0.0, -0.02, 0.46), (0.0, -0.02, hc[2] + hr[2])),
        ("Tail", "Head", (0.0, 0.12, 0.34), (0.0, 0.28, 0.10)),
        ("Arm.L", "Body", (0.28, -0.22, 0.44), (0.42, -0.34, 0.44)),
        ("Arm.R", "Body", (-0.28, -0.22, 0.44), (-0.42, -0.34, 0.44)),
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
        j = i if i <= half else segs - i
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


def build_late_creature(spec: dict):
    """Dispatch a Batch 4-6 spec to its dedicated high-detail builder, falling back cleanly if needed."""
    builder = CUSTOM_LATE_BUILDERS.get(spec.get("id"))
    if builder is not None:
        return builder(spec)
    return _fallback_build_gen1(spec)
