"""Build and export the low-poly faceted Player Trainer (`trainer.glb`) in Blender 5.1.

Height: ~1.58 m, grounded at Z = 0, facing -Y, centered on X = 0.
Features red-and-white peaked cap, dark hair tuft, Joe's exact face, teal adventure jacket over white tee, brown backpack,
navy adventure trousers, and red/white sneakers.
Clips in order: Idle, Walk, Run, Throw.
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


def build_trainer():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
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
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Trainer_Face")

    # Head with Joe's exact unobstructed face
    head_c = (0.0, 0.0, 1.35)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Trainer_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=7, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Trainer_Body")
    # Cap crown & temple sideburns (sits cleanly above forehead/brows)
    body.tag = "head"
    cap_sec = core.Sec(
        [
            (1.45, 0.01, 0.184, 0.162, 0.194),
            (1.53, 0.01, 0.190, 0.168, 0.200),
            (1.61, 0.01, 0.172, 0.152, 0.182),
            (1.66, 0.01, 0.105, 0.095, 0.112),
        ]
    )
    rings = [cap_sec.ring(z, 12) for z in cap_sec.z]
    body.loft(
        rings,
        lambda k, i: "cap_white" if (k == 0 and i in (0, 1, 11)) else "cap_red",
        cap_start="hair",
        cap_end="cap_red",
    )
    # Visor brim (raised cleanly above Joe's brows & angled slightly upward)
    visor = [
        Vector((-0.152, -0.11, 1.458)),
        Vector((-0.105, -0.265, 1.468)),
        Vector((0.0, -0.285, 1.472)),
        Vector((0.105, -0.265, 1.468)),
        Vector((0.152, -0.11, 1.458)),
    ]
    body.plate(visor, Vector((0.0, 0.0, 0.020)), "cap_red")
    # Back hair & clean temple sideburn tufts (zero geometry over forehead, brows, or eyes)
    for side in (1, -1):
        body.cone((0.158 * side, -0.025, 1.445), (0.164 * side, -0.025, 1.375), 0.024, "hair", segs=5)
    body.sphere((0.0, 0.075, 1.33), 0.165, 0.145, 0.130, "hair", segs=10, rings=5)

    # Neck
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07), 0.048, 0.045), ((0.0, 0.0, 1.17), 0.046, 0.044)], "skin", segs=8)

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
        ("Head", "Chest", (0.0, 0.0, 1.12), (0.0, 0.0, 1.62)),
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
        target_z=0.80,
        ortho_scale=1.85,
        face_target=head_c,
        face_ortho=0.60,
    )
    render_joe_portrait(os.path.join(core.PUBLIC_MODELS_DIR, "joe_face_portrait.png"))


def render_joe_portrait(out_png: str) -> None:
    """Render a crisp 256x256 front portrait of Trainer Joe for the Trainer Card UI."""
    import numpy as np

    out_abs = os.path.abspath(out_png)
    os.makedirs(os.path.dirname(out_abs), exist_ok=True)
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
    backdrop = np.array([0.96, 0.94, 0.89], dtype=np.float32)

    world = bpy.data.worlds.new("PortraitWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.92
    scene.world = world

    sun_data = bpy.data.lights.new("PortraitSun", "SUN")
    sun_data.energy = 1.15
    sun = bpy.data.objects.new("PortraitSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("PortraitCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 0.58
    cam = bpy.data.objects.new("PortraitCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(0.0), math.radians(4.0)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0.0, 0.0, 1.38)) + d * 8.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()

    scene.render.resolution_x, scene.render.resolution_y = (256, 256)
    scene.render.resolution_percentage = 100
    tmp_p = out_abs + ".tmp.png"
    scene.render.filepath = tmp_p
    bpy.ops.render.render(write_still=True)
    rgb, alpha = core._load_image_rgba(tmp_p)
    comp = rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])
    core._save_png(comp, out_abs)
    if os.path.exists(tmp_p):
        os.remove(tmp_p)

    for ob in (sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.lights.remove(sun_data)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)


if __name__ == "__main__":
    build_trainer()
