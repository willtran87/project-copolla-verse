"""Build and export the low-poly faceted Player Trainer (`trainer.glb`) in Blender 5.1.

Height: ~1.58 m, grounded at Z = 0, facing -Y, centered on X = 0.
Features red-and-white peaked cap, dark hair tuft, bright stylized friendly face
(distinct from Joe), teal adventure jacket over white tee, brown backpack,
navy adventure trousers, and red/white sneakers.
Clips in order: Idle, Walk, Run, Throw.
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


def build_trainer_face_texture(size: int = 512) -> bpy.types.Image:
    """Paint a bright youthful anime/chibi trainer face (distinct from Joe)."""
    w = h = size
    xs = ((np.arange(w) + 0.5) / w - 0.5) * joe_face.FACE_UW
    zs = joe_face.FACE_Z0 + (np.arange(h) + 0.5) / h * joe_face.FACE_ZH
    X, Z = np.meshgrid(xs.astype(np.float32), zs.astype(np.float32))
    img = np.empty((h, w, 3), dtype=np.float32)
    img[:] = core.srgb("#ffe0c4")

    def disc(cx, cz, rx, rz, col, alpha=1.0):
        d = ((X - cx) / rx) ** 2 + ((Z - cz) / rz) ** 2
        m = np.clip(1.0 - (np.sqrt(d) - 1.0) * 18.0, 0.0, 1.0) * alpha
        img[:] = img * (1.0 - m[..., None]) + np.asarray(col, dtype=np.float32) * m[..., None]

    # Rosy cheeks
    for side in (1, -1):
        disc(0.088 * side, 1.405, 0.032, 0.018, core.srgb("#f79b8e"), 0.55)
        # Bright large chibi eyes
        disc(0.068 * side, 1.466, 0.024, 0.028, core.srgb("#ffffff"), 1.0)
        disc(0.066 * side, 1.465, 0.018, 0.023, core.srgb("#1d3557"), 1.0)
        disc(0.066 * side, 1.466, 0.010, 0.013, core.srgb("#0d1522"), 1.0)
        disc(0.059 * side, 1.474, 0.006, 0.006, core.srgb("#ffffff"), 1.0)
        # Thin expressive brows
        disc(0.068 * side, 1.508, 0.032, 0.005, core.srgb("#2a1d17"), 0.95)

    # Cheerful open grin
    disc(0.0, 1.356, 0.036, 0.015, core.srgb("#b23b3b"), 1.0)
    disc(0.0, 1.364, 0.030, 0.006, core.srgb("#ffffff"), 1.0)

    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(img, 0.0, 1.0)
    im = bpy.data.images.new("TrainerFace", width=w, height=h, alpha=False)
    im.colorspace_settings.name = "sRGB"
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    im.pack()
    return im


def build_trainer():
    pal = {
        "skin": "#ffe0c4",
        "hair": "#252028",
        "cap_red": "#e12d39",
        "cap_white": "#f5f7fa",
        "jacket": "#1e888d",
        "jacket_dk": "#135f63",
        "tee": "#f2f4f8",
        "pack": "#8d5b34",
        "pack_dk": "#633d20",
        "pants": "#2c3d59",
        "pants_dk": "#1e2a3f",
        "shoe_red": "#d92b3a",
        "shoe_white": "#f1f3f5",
    }
    tags = [
        "hips",
        "spine",
        "chest",
        "head",
        "arm_l",
        "forearm_l",
        "arm_r",
        "forearm_r",
        "leg_l",
        "shin_l",
        "leg_r",
        "shin_r",
    ]
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_palette_material("Mat_Trainer")
    face_img = build_trainer_face_texture()
    mat_face = core.make_face_material(face_img, "Mat_Trainer_Face")

    # Head with trainer face
    head_c = (0.0, 0.0, 1.32)
    head_s = (0.90, 0.88, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Trainer_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=7, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Trainer_Body")
    # Cap crown & hair bangs
    body.tag = "head"
    cap_sec = core.Sec(
        [
            (1.36, 0.01, 0.155, 0.145, 0.165),
            (1.44, 0.01, 0.160, 0.150, 0.170),
            (1.52, 0.01, 0.145, 0.135, 0.155),
            (1.57, 0.01, 0.090, 0.085, 0.098),
        ]
    )
    rings = [cap_sec.ring(z, 12) for z in cap_sec.z]
    body.loft(
        rings,
        lambda k, i: "cap_white" if (k == 0 and i in (0, 1, 11)) else "cap_red",
        cap_start="hair",
        cap_end="cap_red",
    )
    # Visor brim
    visor = [
        Vector((-0.13, -0.10, 1.365)),
        Vector((-0.09, -0.24, 1.352)),
        Vector((0.0, -0.26, 1.348)),
        Vector((0.09, -0.24, 1.352)),
        Vector((0.13, -0.10, 1.365)),
    ]
    body.plate(visor, Vector((0.0, 0.0, 0.020)), "cap_red")
    # Hair tufts peeking out cleanly beneath the cap visor
    for ox in (-0.065, 0.0, 0.065):
        body.cone((ox, -0.12, 1.355), (ox * 1.15, -0.155, 1.295), 0.026, "hair", segs=5)
    body.sphere((0.0, 0.06, 1.30), 0.14, 0.14, 0.11, "hair", segs=10, rings=5)

    # Neck
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07), 0.048, 0.045), ((0.0, 0.0, 1.15), 0.046, 0.044)], "skin", segs=8)

    # Torso (jacket + white tee strip)
    torso_sec = core.Sec(
        [
            (0.68, 0.0, 0.155, 0.105, 0.115),
            (0.84, 0.0, 0.150, 0.102, 0.112),
            (0.98, 0.0, 0.172, 0.115, 0.125),
            (1.09, 0.0, 0.150, 0.098, 0.108),
        ]
    )
    t_rings = [torso_sec.ring(z, 12) for z in torso_sec.z]
    for k, r in enumerate(t_rings):
        body.tag = "hips" if k == 0 else ("spine" if k == 1 else "chest")
        t_rings[k] = [body.vert(p) for p in r]
    for k, (a, b) in enumerate(zip(t_rings[:-1], t_rings[1:])):
        for i in range(12):
            j = (i + 1) % 12
            pal_k = "tee" if i in (0, 11) else ("jacket_dk" if k == 0 else "jacket")
            body.face((a[i], a[j], b[j], b[i]), pal_k)
    body.face(t_rings[0][::-1], "jacket_dk")
    body.face(t_rings[-1], "jacket")

    # Backpack on chest/spine
    body.tag = "chest"
    body.box((0.0, 0.17, 0.90), 0.24, 0.13, 0.30, "pack")
    body.box((0.0, 0.235, 0.85), 0.18, 0.04, 0.13, "pack_dk")

    # Arms + hands
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.limb(
            [
                ((0.16 * side, 0.0, 1.04), 0.052, 0.052),
                ((0.24 * side, 0.0, 0.89), 0.044, 0.044),
            ],
            "jacket",
            segs=8,
            cap_start="jacket",
            cap_end="jacket",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.24 * side, 0.0, 0.89), 0.044, 0.044),
                ((0.30 * side, -0.02, 0.72), 0.036, 0.036),
            ],
            "jacket_dk",
            segs=8,
            cap_start="jacket_dk",
            cap_end="skin",
        )
        body.sphere((0.31 * side, -0.03, 0.68), 0.040, 0.040, 0.048, "skin", segs=7, rings=4)

    # Legs + shoes
    for side, tag_l, tag_s in ((1, "leg_l", "shin_l"), (-1, "leg_r", "shin_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.095 * side, 0.0, 0.68), 0.075, 0.080),
                ((0.105 * side, 0.0, 0.40), 0.062, 0.068),
            ],
            "pants",
            segs=8,
            cap_start="pants",
            cap_end="pants",
        )
        body.tag = tag_s
        body.limb(
            [
                ((0.105 * side, 0.0, 0.40), 0.060, 0.064),
                ((0.105 * side, 0.0, 0.12), 0.048, 0.052),
            ],
            "pants_dk",
            segs=8,
            cap_start="pants_dk",
            cap_end="pants_dk",
        )
        # Sneaker
        body.box((0.105 * side, -0.03, 0.065), 0.095, 0.18, 0.085, "shoe_red")
        body.box((0.105 * side, -0.03, 0.018), 0.100, 0.19, 0.036, "shoe_white")

    core.finalize(body, mat_pal, col, seed=77, jitter=0.025, shade_min=0.74)

    bones = [
        ("Hips", None, (0.0, 0.0, 0.68), (0.0, 0.0, 0.82)),
        ("Spine", "Hips", (0.0, 0.0, 0.82), (0.0, 0.0, 0.96)),
        ("Chest", "Spine", (0.0, 0.0, 0.96), (0.0, 0.0, 1.10)),
        ("Head", "Chest", (0.0, 0.0, 1.12), (0.0, 0.0, 1.50)),
        ("Arm.L", "Chest", (0.16, 0.0, 1.04), (0.24, 0.0, 0.89)),
        ("Forearm.L", "Arm.L", (0.24, 0.0, 0.89), (0.31, -0.03, 0.68)),
        ("Arm.R", "Chest", (-0.16, 0.0, 1.04), (-0.24, 0.0, 0.89)),
        ("Forearm.R", "Arm.R", (-0.24, 0.0, 0.89), (-0.31, -0.03, 0.68)),
        ("Leg.L", "Hips", (0.095, 0.0, 0.68), (0.105, 0.0, 0.40)),
        ("Shin.L", "Leg.L", (0.105, 0.0, 0.40), (0.105, 0.0, 0.06)),
        ("Leg.R", "Hips", (-0.095, 0.0, 0.68), (-0.105, 0.0, 0.40)),
        ("Shin.R", "Leg.R", (-0.105, 0.0, 0.40), (-0.105, 0.0, 0.06)),
    ]
    arm = core.build_armature_from_spec("Trainer", bones, col)
    core.skin_by_tags(
        arm,
        {
            t: (lambda _co, b=b: {b: 1.0})
            for t, b in {
                "hips": "Hips",
                "spine": "Spine",
                "chest": "Chest",
                "head": "Head",
                "arm_l": "Arm.L",
                "forearm_l": "Forearm.L",
                "arm_r": "Arm.R",
                "forearm_r": "Forearm.R",
                "leg_l": "Leg.L",
                "shin_l": "Shin.L",
                "leg_r": "Leg.R",
                "shin_r": "Shin.R",
            }.items()
        },
    )

    def idle(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Chest": [((1, 0, 0), 2.5 * s)],
                "Head": [((0, 0, 1), 4 * math.cos(2 * math.pi * t))],
                "Arm.L": [((0, 1, 0), 3 * s)],
                "Arm.R": [((0, 1, 0), -3 * s)],
            },
            (0, 0, 0.012 * abs(s)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Spine": [((0, 0, 1), 4 * s)],
                "Chest": [((1, 0, 0), 5)],
                "Leg.L": [((1, 0, 0), 28 * s)],
                "Shin.L": [((1, 0, 0), -18 * max(0.0, -s))],
                "Leg.R": [((1, 0, 0), -28 * s)],
                "Shin.R": [((1, 0, 0), -18 * max(0.0, s))],
                "Arm.L": [((1, 0, 0), -22 * s)],
                "Forearm.L": [((1, 0, 0), 18)],
                "Arm.R": [((1, 0, 0), 22 * s)],
                "Forearm.R": [((1, 0, 0), 18)],
            },
            (0, 0, 0.03 * abs(s)),
        )

    def run(t):
        s = math.sin(2 * math.pi * t)
        return (
            {
                "Spine": [((0, 0, 1), 7 * s)],
                "Chest": [((1, 0, 0), 14)],
                "Leg.L": [((1, 0, 0), 44 * s)],
                "Shin.L": [((1, 0, 0), -36 * max(0.0, -s))],
                "Leg.R": [((1, 0, 0), -44 * s)],
                "Shin.R": [((1, 0, 0), -36 * max(0.0, s))],
                "Arm.L": [((1, 0, 0), -42 * s)],
                "Forearm.L": [((1, 0, 0), 48)],
                "Arm.R": [((1, 0, 0), 42 * s)],
                "Forearm.R": [((1, 0, 0), 48)],
            },
            (0, 0, 0.055 * abs(s)),
        )

    def throw_clip(t):
        p = math.sin(math.pi * t)
        swing = math.sin(math.pi * min(1.0, max(0.0, (t - 0.25) / 0.5)))
        return (
            {
                "Chest": [((0, 0, 1), -24 * p + 42 * swing)],
                "Arm.R": [((1, 0, 0), 85 * swing - 50 * p), ((0, 1, 0), 28 * p)],
                "Forearm.R": [((1, 0, 0), 35 * p)],
                "Arm.L": [((1, 0, 0), -25 * swing)],
            },
            (0, -0.08 * swing, 0.02 * p),
        )

    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[trainer] {total} tris | {len(arm.data.bones)} bones")

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in [("Idle", 2.4, idle), ("Walk", 0.75, walk), ("Run", 0.55, run), ("Throw", 0.85, throw_clip)]:
        act, frames = core.bake_clip(arm, cname, secs, fn, root_bone="Hips")
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)

    core.export_model(
        arm,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, "trainer.blend"),
        os.path.join(core.PUBLIC_MODELS_DIR, "trainer.glb"),
    )
    core.render_preview_sheet(
        os.path.join(core.PREVIEW_DIR, "trainer.png"),
        target_z=0.78,
        ortho_scale=1.75,
        face_target=head_c,
        face_ortho=0.52,
    )


if __name__ == "__main__":
    build_trainer()
