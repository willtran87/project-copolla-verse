"""Build and export 7 low-poly faceted rigged NPCs in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/npcs/<id>.glb
  - models/previews/npcs_sheet.png

NPCs (~1.58-1.66 m, grounded at Z = 0, facing -Y, 3 NLA clips: Idle, Talk, Challenge):
  1. prof_copolla       (white lab coat, glasses, grey-streaked hair)
  2. rival              (spiky dark hair, purple/black jacket, confident smirk)
  3. gym_leader_flora   (emerald botanical cape & flower hat)
  4. gym_leader_volt    (amber-black visor & lightning jacket)
  5. gym_leader_draco   (crimson/gold champion cloak & crown)
  6. trainer_scout      (khaki explorer hat & vest)
  7. mart_clerk         (blue apron & cap)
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


def build_npc_face_texture(
    name: str,
    skin_hex: str = "#ffe0c4",
    eye_hex: str = "#1d3557",
    brow_hex: str = "#2a1d17",
    cheek_hex: str = "#f79b8e",
    cheek_alpha: float = 0.45,
    mouth_style: str = "smile",
    mustache_hex: str | None = None,
    freckles: bool = False,
    size: int = 512,
) -> bpy.types.Image:
    """Paint a stylized friendly chibi face distinct from Joe."""
    w = h = size
    xs = ((np.arange(w) + 0.5) / w - 0.5) * joe_face.FACE_UW
    zs = joe_face.FACE_Z0 + (np.arange(h) + 0.5) / h * joe_face.FACE_ZH
    X, Z = np.meshgrid(xs.astype(np.float32), zs.astype(np.float32))
    img = np.empty((h, w, 3), dtype=np.float32)
    img[:] = core.srgb(skin_hex)

    def disc(cx: float, cz: float, rx: float, rz: float, col, alpha: float = 1.0):
        d = ((X - cx) / rx) ** 2 + ((Z - cz) / rz) ** 2
        m = np.clip(1.0 - (np.sqrt(d) - 1.0) * 18.0, 0.0, 1.0) * alpha
        img[:] = img * (1.0 - m[..., None]) + np.asarray(col, dtype=np.float32) * m[..., None]

    def seg_band(x0: float, z0: float, x1: float, z1: float, radius: float, col, alpha: float = 1.0):
        ex, ez = x1 - x0, z1 - z0
        wx, wz = X - x0, Z - z0
        t = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez + 1e-12), 0.0, 1.0)
        dist = np.sqrt((wx - ex * t) ** 2 + (wz - ez * t) ** 2)
        m = np.clip(1.0 - (dist - radius) * 320.0, 0.0, 1.0) * alpha
        img[:] = img * (1.0 - m[..., None]) + np.asarray(col, dtype=np.float32) * m[..., None]

    for side in (1, -1):
        if cheek_alpha > 0.0:
            disc(0.088 * side, 1.402, 0.030, 0.017, core.srgb(cheek_hex), cheek_alpha)
        if freckles:
            for fx, fz in ((0.078, 1.410), (0.095, 1.404), (0.084, 1.394)):
                disc(fx * side, fz, 0.004, 0.004, core.srgb("#b8754d"), 0.65)

        # Bright expressive anime/chibi eyes
        disc(0.068 * side, 1.466, 0.024, 0.027, core.srgb("#ffffff"), 1.0)
        disc(0.066 * side, 1.465, 0.018, 0.022, core.srgb(eye_hex), 1.0)
        disc(0.066 * side, 1.466, 0.0095, 0.012, core.srgb("#0d1522"), 1.0)
        disc(0.059 * side, 1.474, 0.0058, 0.0058, core.srgb("#ffffff"), 1.0)
        disc(0.072 * side, 1.456, 0.0030, 0.0030, core.srgb("#ffffff"), 0.8)

        # Expressive eyebrows
        if mouth_style == "smirk":
            seg_band(0.036 * side, 1.503 if side > 0 else 1.508, 0.098 * side, 1.514 if side > 0 else 1.506, 0.0055, core.srgb(brow_hex), 0.95)
        elif mouth_style == "determined":
            seg_band(0.035 * side, 1.500, 0.098 * side, 1.514, 0.006, core.srgb(brow_hex), 0.95)
        else:
            disc(0.068 * side, 1.508, 0.031, 0.0052, core.srgb(brow_hex), 0.95)

    if mustache_hex:
        mc = core.srgb(mustache_hex)
        for side in (1, -1):
            seg_band(0.005 * side, 1.372, 0.054 * side, 1.360, 0.011, mc, 1.0)
            seg_band(0.048 * side, 1.360, 0.068 * side, 1.364, 0.006, mc, 0.95)

    # Stylized mouth
    if mouth_style == "smirk":
        seg_band(-0.026, 1.348, 0.012, 1.346, 0.0042, core.srgb("#7a2e2e"), 0.95)
        seg_band(0.012, 1.346, 0.040, 1.358, 0.0042, core.srgb("#7a2e2e"), 0.95)
    elif mouth_style == "gentle":
        seg_band(-0.025, 1.354, 0.0, 1.347, 0.0038, core.srgb("#9e4747"), 0.95)
        seg_band(0.0, 1.347, 0.025, 1.354, 0.0038, core.srgb("#9e4747"), 0.95)
    elif mouth_style == "determined":
        disc(0.0, 1.352, 0.028, 0.011, core.srgb("#9c3535"), 1.0)
        disc(0.0, 1.358, 0.024, 0.0045, core.srgb("#ffffff"), 1.0)
    elif mouth_style == "mentor":
        seg_band(-0.024, 1.346, 0.0, 1.340, 0.0038, core.srgb("#8c4a42"), 0.95)
        seg_band(0.0, 1.340, 0.024, 1.346, 0.0038, core.srgb("#8c4a42"), 0.95)
    else:  # "smile" / cheerful
        disc(0.0, 1.355, 0.032, 0.013, core.srgb("#b23b3b"), 1.0)
        disc(0.0, 1.362, 0.026, 0.0055, core.srgb("#ffffff"), 1.0)

    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(img, 0.0, 1.0)
    im = bpy.data.images.new(name, width=w, height=h, alpha=False)
    im.colorspace_settings.name = "sRGB"
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    im.pack()
    return im


def build_humanoid_rig_and_clips(name: str, col, height_scale: float = 1.0):
    hs = height_scale
    bones = [
        ("Hips", None, (0.0, 0.0, 0.68 * hs), (0.0, 0.0, 0.82 * hs)),
        ("Spine", "Hips", (0.0, 0.0, 0.82 * hs), (0.0, 0.0, 0.96 * hs)),
        ("Chest", "Spine", (0.0, 0.0, 0.96 * hs), (0.0, 0.0, 1.10 * hs)),
        ("Head", "Chest", (0.0, 0.0, 1.12 * hs), (0.0, 0.0, 1.50 * hs)),
        ("Arm.L", "Chest", (0.16, 0.0, 1.04 * hs), (0.24, 0.0, 0.89 * hs)),
        ("Forearm.L", "Arm.L", (0.24, 0.0, 0.89 * hs), (0.31, -0.03, 0.68 * hs)),
        ("Arm.R", "Chest", (-0.16, 0.0, 1.04 * hs), (-0.24, 0.0, 0.89 * hs)),
        ("Forearm.R", "Arm.R", (-0.24, 0.0, 0.89 * hs), (-0.31, -0.03, 0.68 * hs)),
        ("Leg.L", "Hips", (0.095, 0.0, 0.68 * hs), (0.105, 0.0, 0.40 * hs)),
        ("Shin.L", "Leg.L", (0.105, 0.0, 0.40 * hs), (0.105, 0.0, 0.06)),
        ("Leg.R", "Hips", (-0.095, 0.0, 0.68 * hs), (-0.105, 0.0, 0.40 * hs)),
        ("Shin.R", "Leg.R", (-0.105, 0.0, 0.40 * hs), (-0.105, 0.0, 0.06)),
    ]
    arm = core.build_armature_from_spec(name, bones, col)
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
        c = math.cos(2 * math.pi * t)
        return (
            {
                "Chest": [((1, 0, 0), 2.5 * s)],
                "Head": [((0, 0, 1), 4.0 * c), ((1, 0, 0), 1.5 * s)],
                "Arm.L": [((0, 1, 0), 3.0 * s)],
                "Arm.R": [((0, 1, 0), -3.0 * s)],
            },
            (0.0, 0.0, 0.010 * abs(s)),
        )

    def talk(t):
        s = math.sin(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        return (
            {
                "Spine": [((0, 0, 1), 4.5 * s)],
                "Chest": [((1, 0, 0), 4.0 + 3.0 * abs(s2))],
                "Head": [((1, 0, 0), 7.5 * s2), ((0, 0, 1), 6.0 * s)],
                "Arm.R": [((1, 0, 0), 28.0 + 14.0 * s2), ((0, 1, 0), -10.0)],
                "Forearm.R": [((1, 0, 0), 34.0 + 12.0 * s)],
                "Arm.L": [((1, 0, 0), 14.0 - 10.0 * s2), ((0, 1, 0), 8.0)],
                "Forearm.L": [((1, 0, 0), 22.0)],
            },
            (0.0, 0.0, 0.014 * abs(s2)),
        )

    def challenge(t):
        p = math.sin(math.pi * t)
        thrust = math.sin(math.pi * min(1.0, max(0.0, (t - 0.15) / 0.65)))
        return (
            {
                "Hips": [((0, 0, 1), -12.0 * thrust)],
                "Chest": [((1, 0, 0), 10.0 * thrust), ((0, 0, 1), 16.0 * thrust)],
                "Head": [((1, 0, 0), -5.0 * thrust), ((0, 0, 1), -4.0 * thrust)],
                "Arm.R": [((1, 0, 0), 78.0 * thrust), ((0, 1, 0), -14.0 * p)],
                "Forearm.R": [((1, 0, 0), 18.0 * thrust)],
                "Arm.L": [((1, 0, 0), -20.0 * thrust), ((0, 1, 0), 14.0 * thrust)],
                "Leg.L": [((1, 0, 0), 14.0 * thrust)],
                "Leg.R": [((1, 0, 0), -14.0 * thrust)],
            },
            (0.0, -0.05 * thrust, 0.018 * p),
        )

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in [("Idle", 2.4, idle), ("Talk", 1.4, talk), ("Challenge", 1.1, challenge)]:
        act, frames = core.bake_clip(arm, cname, secs, fn, root_bone="Hips")
        clips.append((cname, act, frames))

    core.assign_action(arm, None)
    core.reset_pose(arm)
    scene.frame_set(0)
    core.stash_clips(arm, clips)
    return arm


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
    shorts: bool = False,
):
    hand = hand_key or skin_key
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.limb(
            [
                ((0.16 * side, 0.0, 1.04 * hs), 0.052, 0.052),
                ((0.24 * side, 0.0, 0.89 * hs), 0.044, 0.044),
            ],
            sleeve_top,
            segs=8,
            cap_start=sleeve_top,
            cap_end=sleeve_top,
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.24 * side, 0.0, 0.89 * hs), 0.043, 0.043),
                ((0.30 * side, -0.02, 0.72 * hs), 0.036, 0.036),
            ],
            sleeve_bot,
            segs=8,
            cap_start=sleeve_bot,
            cap_end=hand,
        )
        body.sphere((0.31 * side, -0.03, 0.68 * hs), 0.040, 0.040, 0.048, hand, segs=7, rings=4)

    for side, tag_l, tag_s in ((1, "leg_l", "shin_l"), (-1, "leg_r", "shin_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.095 * side, 0.0, 0.68 * hs), 0.076, 0.080),
                ((0.105 * side, 0.0, 0.40 * hs), 0.064 if shorts else 0.062, 0.068),
            ],
            pants_top,
            segs=8,
            cap_start=pants_top,
            cap_end=pants_top,
        )
        body.tag = tag_s
        body.limb(
            [
                ((0.105 * side, 0.0, 0.40 * hs), 0.052 if shorts else 0.060, 0.055 if shorts else 0.064),
                ((0.105 * side, 0.0, 0.12), 0.046, 0.050),
            ],
            pants_bot,
            segs=8,
            cap_start=pants_bot,
            cap_end=pants_bot,
        )
        body.box((0.105 * side, -0.03, 0.065), 0.096, 0.185, 0.086, shoe_main)
        body.box((0.105 * side, -0.03, 0.018), 0.102, 0.195, 0.036, shoe_sole)


def add_torso(body: core.Part, hs: float, center_pal: str, main_pal: str, lower_pal: str):
    torso_sec = core.Sec(
        [
            (0.68 * hs, 0.0, 0.155, 0.105, 0.115),
            (0.84 * hs, 0.0, 0.150, 0.102, 0.112),
            (0.98 * hs, 0.0, 0.172, 0.115, 0.125),
            (1.09 * hs, 0.0, 0.150, 0.098, 0.108),
        ]
    )
    t_rings = [torso_sec.ring(z, 12) for z in torso_sec.z]
    for k, r in enumerate(t_rings):
        body.tag = "hips" if k == 0 else ("spine" if k == 1 else "chest")
        t_rings[k] = [body.vert(p) for p in r]
    for k, (a, b) in enumerate(zip(t_rings[:-1], t_rings[1:])):
        for i in range(12):
            j = (i + 1) % 12
            if i in (0, 11):
                pk = center_pal(k) if callable(center_pal) else center_pal
            else:
                pk = lower_pal if k == 0 else main_pal
            body.face((a[i], a[j], b[j], b[i]), pk)
    body.face(t_rings[0][::-1], lower_pal)
    body.face(t_rings[-1], main_pal)


def add_cape(body: core.Part, hs: float, z_top: float, z_bot: float, w_top: float, w_bot: float, pal_outer: str, pal_inner: str, arch_back: float = 0.09):
    """Build a clean faceted cape/cloak hanging down the back (+Y) attached to Chest/Spine/Hips."""
    rows_n = 4
    cols_n = 5
    zs = [z_top - (z_top - z_bot) * (r / (rows_n - 1)) for r in range(rows_n)]
    outer_grid = []
    inner_grid = []
    for r, z in enumerate(zs):
        t = r / (rows_n - 1)
        w = w_top + (w_bot - w_top) * t
        y_back = 0.125 + arch_back * t + 0.02 * math.sin(t * math.pi)
        body.tag = "chest" if r <= 1 else ("spine" if r == 2 else "hips")
        o_row = []
        i_row = []
        for c in range(cols_n):
            u = -1.0 + 2.0 * c / (cols_n - 1)
            x = w * u
            curve_y = y_back - 0.065 * (u * u) * (1.0 - 0.35 * t)
            o_row.append(Vector((x, curve_y + 0.018, z)))
            i_row.append(Vector((x * 0.96, curve_y, z)))
        outer_grid.append(o_row)
        inner_grid.append(i_row)
    body.shell(outer_grid, inner_grid, pal_outer, pal_inner, pal_outer)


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
        shot("face", 12.0, 4.0, face_target, 0.54),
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
# 1. Prof. Copolla (~1.64 m): white lab coat, glasses, grey-streaked hair
# --------------------------------------------------------------------------------------
def build_prof_copolla() -> np.ndarray:
    hs = 1.04
    pal = {
        "skin": "#f5cfb2",
        "hair_dk": "#3a3f47",
        "hair_grey": "#b8c0cc",
        "coat": "#f3f5f8",
        "coat_dk": "#d7dde6",
        "vest": "#2a6270",
        "tie": "#b93848",
        "pants": "#3c4452",
        "pants_dk": "#2a303b",
        "shoe": "#5a3c28",
        "sole": "#2c1d13",
        "frame": "#2b303a",
        "pen": "#dc2626",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_palette_material("Mat_ProfCopolla")
    face_img = build_npc_face_texture(
        "ProfFace",
        skin_hex="#f5cfb2",
        eye_hex="#2b4c5e",
        brow_hex="#6c757d",
        cheek_alpha=0.25,
        mouth_style="mentor",
        mustache_hex="#b0b8c4",
    )
    mat_face = core.make_face_material(face_img, "Mat_ProfFace")

    head_c = (0.0, 0.0, 1.32 * hs)
    head_s = (0.90, 0.88, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Prof_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=201, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Prof_Body")
    body.tag = "head"
    # Grey-streaked hair (swept back + side temples, leaving eyes/glasses clean)
    body.sphere((0.0, 0.012, 1.415 * hs), 0.168, 0.168, 0.122, "hair_dk", segs=12, rings=5)
    body.sphere((0.0, 0.078, 1.33 * hs), 0.155, 0.135, 0.115, "hair_dk", segs=10, rings=5)
    for side in (1, -1):
        # Grey temple streaks
        body.box((0.145 * side, -0.005, 1.37 * hs), 0.045, 0.11, 0.10, "hair_grey")
        body.cone((0.08 * side, -0.08, 1.44 * hs), (0.135 * side, -0.10, 1.385 * hs), 0.036, "hair_grey", segs=5)
    # Swept top wave with silver highlight
    body.cone((0.0, -0.095, 1.45 * hs), (0.02, 0.04, 1.56 * hs), 0.082, "hair_grey", segs=6, r_tip=0.04)

    # Rectangular glasses frames (open around eyes so eyes remain visible!)
    gz = 1.324 * hs
    gy = -0.145
    for side in (1, -1):
        cx = 0.058 * side
        body.box((cx, gy, gz + 0.025), 0.074, 0.012, 0.010, "frame")
        body.box((cx, gy, gz - 0.025), 0.074, 0.012, 0.010, "frame")
        body.box((cx - 0.033, gy, gz), 0.010, 0.012, 0.052, "frame")
        body.box((cx + 0.033, gy, gz), 0.010, 0.012, 0.052, "frame")
        # Temple arms
        body.box((0.125 * side, -0.065, gz + 0.01), 0.010, 0.16, 0.010, "frame")
    body.box((0.0, gy, gz + 0.008), 0.044, 0.012, 0.010, "frame")

    # Neck
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07 * hs), 0.048, 0.045), ((0.0, 0.0, 1.15 * hs), 0.046, 0.044)], "skin", segs=8)

    # Torso: vest + tie + open white lab coat
    add_torso(body, hs, lambda k: "tie" if k == 2 else "vest", "coat", "coat_dk")
    # Lab coat lapels & pocket pen
    body.tag = "chest"
    for side in (1, -1):
        body.box((0.08 * side, -0.115, 0.99 * hs), 0.07, 0.024, 0.17, "coat_dk", rot_euler=(0.0, 0.16 * side, 0.0))
    body.box((-0.10, -0.122, 0.95 * hs), 0.055, 0.018, 0.06, "coat_dk")
    body.box((-0.10, -0.125, 0.99 * hs), 0.012, 0.014, 0.035, "pen")

    # Lower lab coat skirt (open front)
    for side in (1, -1):
        body.tag = "hips"
        body.box((0.11 * side, 0.02, 0.56 * hs), 0.12, 0.21, 0.26, "coat")
    body.tag = "hips"
    body.box((0.0, 0.095, 0.56 * hs), 0.26, 0.07, 0.26, "coat_dk")

    add_standard_limbs(body, hs, "coat", "coat_dk", "skin", "pants", "pants_dk", "shoe", "sole")

    core.finalize(body, mat_pal, col, seed=211, jitter=0.022, shade_min=0.76)
    arm = build_humanoid_rig_and_clips("ProfCopolla", col, hs)
    return export_npc("prof_copolla", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 2. Rival (~1.61 m): spiky dark hair, purple/black jacket, confident smirk
# --------------------------------------------------------------------------------------
def build_rival() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": "#f7d8be",
        "hair": "#1b1824",
        "hair_hi": "#2d283c",
        "purple": "#6d28d9",
        "purple_hi": "#8b5cf6",
        "black": "#1c1926",
        "trim": "#c4b5fd",
        "pants": "#22202d",
        "pants_dk": "#15141c",
        "boot": "#3b1d6e",
        "sole": "#111018",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_palette_material("Mat_Rival")
    face_img = build_npc_face_texture(
        "RivalFace",
        skin_hex="#f7d8be",
        eye_hex="#6d28d9",
        brow_hex="#1b1824",
        cheek_alpha=0.18,
        mouth_style="smirk",
    )
    mat_face = core.make_face_material(face_img, "Mat_RivalFace")

    head_c = (0.0, 0.0, 1.32 * hs)
    head_s = (0.90, 0.88, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Rival_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=202, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Rival_Body")
    body.tag = "head"
    # Spiky dark hair crown + outward faceted spikes (keeping front bangs above brows)
    body.sphere((0.0, 0.010, 1.415 * hs), 0.168, 0.165, 0.118, "hair", segs=12, rings=5)
    body.sphere((0.0, 0.08, 1.33 * hs), 0.155, 0.13, 0.11, "hair", segs=10, rings=5)
    spikes = [
        ((0.0, -0.02, 1.48 * hs), (0.02, -0.08, 1.66 * hs), 0.065, "hair"),
        ((0.09, -0.02, 1.46 * hs), (0.21, -0.06, 1.61 * hs), 0.055, "hair_hi"),
        ((-0.09, -0.02, 1.46 * hs), (-0.21, -0.06, 1.61 * hs), 0.055, "hair_hi"),
        ((0.12, 0.05, 1.41 * hs), (0.25, 0.12, 1.50 * hs), 0.055, "hair"),
        ((-0.12, 0.05, 1.41 * hs), (-0.25, 0.12, 1.50 * hs), 0.055, "hair"),
        ((0.0, 0.08, 1.42 * hs), (0.0, 0.24, 1.53 * hs), 0.065, "hair_hi"),
        ((0.08, 0.09, 1.34 * hs), (0.19, 0.20, 1.37 * hs), 0.050, "hair"),
        ((-0.08, 0.09, 1.34 * hs), (-0.19, 0.20, 1.37 * hs), 0.050, "hair"),
        # Short forehead spikes above brows
        ((-0.075, -0.115, 1.43 * hs), (-0.095, -0.155, 1.375 * hs), 0.024, "hair"),
        ((0.075, -0.115, 1.43 * hs), (0.095, -0.155, 1.375 * hs), 0.024, "hair"),
        ((0.0, -0.12, 1.44 * hs), (0.015, -0.16, 1.39 * hs), 0.022, "hair_hi"),
    ]
    for bc, tp, rad, pk in spikes:
        body.cone(bc, tp, rad, pk, segs=5)

    # Neck + high popped jacket collar
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07 * hs), 0.048, 0.045), ((0.0, 0.0, 1.15 * hs), 0.046, 0.044)], "skin", segs=8)
    collar = [core.ellipse_ring(0.0, 0.01, 1.08 * hs, 0.115, 0.10, 10), core.ellipse_ring(0.0, 0.02, 1.17 * hs, 0.135, 0.115, 10)]
    body.loft(collar, "purple", cap_start="black", cap_end="purple_hi")

    add_torso(body, hs, "black", "purple", "black")
    # Shoulder pads & purple chest stripe
    body.tag = "chest"
    for side in (1, -1):
        body.box((0.16 * side, 0.0, 1.05 * hs), 0.09, 0.12, 0.06, "black")
    body.box((0.0, -0.112, 0.92 * hs), 0.05, 0.02, 0.28, "trim")

    add_standard_limbs(body, hs, "black", "purple", "skin", "pants", "pants_dk", "boot", "sole")

    core.finalize(body, mat_pal, col, seed=212, jitter=0.024, shade_min=0.75)
    arm = build_humanoid_rig_and_clips("Rival", col, hs)
    return export_npc("rival", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 3. Gym Leader Flora (~1.59 m): emerald botanical cape & flower hat
# --------------------------------------------------------------------------------------
def build_gym_leader_flora() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": "#ffe2cc",
        "hair": "#7c3f26",
        "hat": "#e6be6a",
        "hat_band": "#15803d",
        "flower": "#f43f5e",
        "flower_ctr": "#facc15",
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
    mat_pal = core.make_palette_material("Mat_Flora")
    face_img = build_npc_face_texture(
        "FloraFace",
        skin_hex="#ffe2cc",
        eye_hex="#15803d",
        brow_hex="#5c2d1b",
        cheek_alpha=0.55,
        mouth_style="gentle",
    )
    mat_face = core.make_face_material(face_img, "Mat_FloraFace")

    head_c = (0.0, 0.0, 1.32 * hs)
    head_s = (0.89, 0.87, 0.87)
    head_part, uv_fn = joe_face.build_joe_head_part("Flora_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=203, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Flora_Body")
    body.tag = "head"
    # Side locks, neat bangs under hat, & back hair
    body.sphere((0.0, 0.05, 1.33 * hs), 0.152, 0.142, 0.13, "hair", segs=10, rings=5)
    body.sphere((0.0, 0.005, 1.40 * hs), 0.155, 0.145, 0.085, "hair", segs=12, rings=4)
    for side in (1, -1):
        body.cone((0.122 * side, -0.02, 1.38 * hs), (0.132 * side, -0.03, 1.15 * hs), 0.042, "hair", segs=6, r_tip=0.020)
        body.cone((0.055 * side, -0.105, 1.41 * hs), (0.105 * side, -0.125, 1.365 * hs), 0.034, "hair", segs=5)
    # Wide-brimmed botanical hat sitting cleanly on crown (z=1.40+)
    brim_rings = [
        core.ellipse_ring(0.0, 0.01, 1.40 * hs, 0.15, 0.15, 14),
        core.ellipse_ring(0.0, 0.01, 1.41 * hs, 0.29, 0.29, 14),
    ]
    body.loft(brim_rings, "hat", cap_start="hat")
    crown_rings = [
        core.ellipse_ring(0.0, 0.01, 1.41 * hs, 0.16, 0.16, 12),
        core.ellipse_ring(0.0, 0.01, 1.45 * hs, 0.155, 0.155, 12),
        core.ellipse_ring(0.0, 0.01, 1.54 * hs, 0.12, 0.12, 12),
    ]
    body.loft(crown_rings, lambda k, _i: "hat_band" if k == 0 else "hat", cap_end="hat")

    # Large faceted flower + leaves on left side of hat
    fx, fy, fz = 0.18, -0.07, 1.45 * hs
    for k in range(5):
        a = 2 * math.pi * k / 5
        body.octa((fx + math.cos(a) * 0.055, fy - 0.01, fz + math.sin(a) * 0.055), 0.038, 0.022, 0.038, "flower")
    body.sphere((fx, fy - 0.02, fz), 0.032, 0.024, 0.032, "flower_ctr", segs=7, rings=4)
    body.cone((fx - 0.05, fy, fz - 0.02), (fx - 0.14, fy - 0.02, fz + 0.03), 0.035, "emerald_hi", segs=4)

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07 * hs), 0.045, 0.043), ((0.0, 0.0, 1.15 * hs), 0.043, 0.041)], "skin", segs=8)

    add_torso(body, hs, "tunic", "emerald", "emerald_hi")
    # Botanical cape & shoulder leaf mantle
    add_cape(body, hs, z_top=1.08 * hs, z_bot=0.34 * hs, w_top=0.19, w_bot=0.33, pal_outer="emerald", pal_inner="cape_in")
    body.tag = "chest"
    for side in (1, -1):
        body.octa((0.14 * side, -0.09, 1.06 * hs), 0.055, 0.035, 0.035, "emerald_hi")
    body.octa((0.0, -0.11, 1.04 * hs), 0.035, 0.025, 0.035, "flower")

    add_standard_limbs(body, hs, "emerald", "emerald_hi", "skin", "pants", "pants_dk", "boot", "sole")

    core.finalize(body, mat_pal, col, seed=213, jitter=0.024, shade_min=0.76)
    arm = build_humanoid_rig_and_clips("GymLeaderFlora", col, hs)
    return export_npc("gym_leader_flora", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 4. Gym Leader Volt (~1.62 m): amber-black visor & lightning jacket
# --------------------------------------------------------------------------------------
def build_gym_leader_volt() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": "#f4caa6",
        "hair": "#facc15",
        "hair_dk": "#1f2937",
        "visor_amber": "#fbbf24",
        "visor_blk": "#111827",
        "jacket": "#18181b",
        "amber": "#f59e0b",
        "bolt": "#fde047",
        "pants": "#27272a",
        "pants_dk": "#18181b",
        "shoe": "#f59e0b",
        "sole": "#111827",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_palette_material("Mat_Volt")
    face_img = build_npc_face_texture(
        "VoltFace",
        skin_hex="#f4caa6",
        eye_hex="#d97706",
        brow_hex="#3b2810",
        cheek_alpha=0.25,
        mouth_style="determined",
    )
    mat_face = core.make_face_material(face_img, "Mat_VoltFace")

    head_c = (0.0, 0.0, 1.32 * hs)
    head_s = (0.90, 0.88, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Volt_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=204, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Volt_Body")
    body.tag = "head"
    # Undercut dark base + golden lightning hair spikes
    body.sphere((0.0, 0.04, 1.34 * hs), 0.155, 0.145, 0.12, "hair_dk", segs=10, rings=5)
    body.sphere((0.0, 0.00, 1.425 * hs), 0.162, 0.160, 0.112, "hair", segs=12, rings=5)
    for side in (1, -1):
        body.cone((0.065 * side, -0.105, 1.42 * hs), (0.115 * side, -0.13, 1.37 * hs), 0.030, "hair", segs=5)
    for bx, bz, tx, tz, rad in (
        (0.0, 1.48 * hs, 0.04, 1.66 * hs, 0.065),
        (0.09, 1.46 * hs, 0.20, 1.61 * hs, 0.055),
        (-0.09, 1.46 * hs, -0.20, 1.61 * hs, 0.055),
        (0.0, 1.43 * hs, 0.0, 1.56 * hs, 0.06),
    ):
        body.cone((bx, 0.02, bz), (tx, -0.02, tz), rad, "hair", segs=5)

    # Amber-black futuristic brow visor (angled cleanly above eyes at brow level z=1.355 so eyes show beneath!)
    visor_pts = [
        Vector((-0.145, -0.04, 1.355 * hs)),
        Vector((-0.135, -0.145, 1.350 * hs)),
        Vector((0.0, -0.168, 1.346 * hs)),
        Vector((0.135, -0.145, 1.350 * hs)),
        Vector((0.145, -0.04, 1.355 * hs)),
    ]
    body.plate(visor_pts, Vector((0.0, 0.0, 0.032)), "visor_amber")
    # Black visor frame & side ear pods
    body.box((0.0, -0.150, 1.384 * hs), 0.26, 0.025, 0.014, "visor_blk")
    for side in (1, -1):
        body.box((0.158 * side, -0.01, 1.34 * hs), 0.036, 0.065, 0.065, "visor_blk")
        body.octa((0.175 * side, -0.01, 1.34 * hs), 0.014, 0.022, 0.022, "visor_amber")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07 * hs), 0.048, 0.045), ((0.0, 0.0, 1.15 * hs), 0.046, 0.044)], "skin", segs=8)

    add_torso(body, hs, "amber", "jacket", "jacket")
    # Lightning bolt emblem & amber collar/shoulders
    body.tag = "chest"
    body.box((0.0, 0.01, 1.10 * hs), 0.24, 0.19, 0.065, "amber")
    body.octa((0.0, -0.115, 0.96 * hs), 0.065, 0.02, 0.075, "bolt")
    for side in (1, -1):
        body.box((0.16 * side, 0.0, 1.05 * hs), 0.095, 0.125, 0.055, "amber")

    add_standard_limbs(body, hs, "jacket", "amber", "skin", "pants", "pants_dk", "shoe", "sole")

    core.finalize(body, mat_pal, col, seed=214, jitter=0.024, shade_min=0.75)
    arm = build_humanoid_rig_and_clips("GymLeaderVolt", col, hs)
    return export_npc("gym_leader_volt", arm, target_z=0.82, face_target=head_c)


# --------------------------------------------------------------------------------------
# 5. Gym Leader Draco (~1.66 m): crimson/gold champion cloak & crown
# --------------------------------------------------------------------------------------
def build_gym_leader_draco() -> np.ndarray:
    hs = 1.05
    pal = {
        "skin": "#f6d2b5",
        "hair": "#2d1a24",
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
    mat_pal = core.make_palette_material("Mat_Draco")
    face_img = build_npc_face_texture(
        "DracoFace",
        skin_hex="#f6d2b5",
        eye_hex="#b91c1c",
        brow_hex="#2d1a24",
        cheek_alpha=0.15,
        mouth_style="determined",
    )
    mat_face = core.make_face_material(face_img, "Mat_DracoFace")

    head_c = (0.0, 0.0, 1.32 * hs)
    head_s = (0.90, 0.88, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Draco_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=205, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Draco_Body")
    body.tag = "head"
    # Full lush hair crown + swept-back mane + dramatic bangs framing the crown
    body.sphere((0.0, 0.008, 1.412 * hs), 0.168, 0.166, 0.122, "hair", segs=12, rings=5)
    body.sphere((0.0, 0.068, 1.33 * hs), 0.156, 0.140, 0.122, "hair", segs=10, rings=5)
    body.cone((0.0, 0.09, 1.34 * hs), (0.0, 0.21, 1.16 * hs), 0.125, "hair", segs=6, r_tip=0.045)
    for ox, tx, tz in ((-0.07, -0.11, 1.375 * hs), (0.0, 0.0, 1.385 * hs), (0.07, 0.11, 1.375 * hs)):
        body.cone((ox, -0.11, 1.435 * hs), (tx, -0.145, tz), 0.032, "hair", segs=5)

    # Golden Dragon Champion Crown
    crown_rings = [
        core.ellipse_ring(0.0, 0.0, 1.44 * hs, 0.155, 0.155, 10),
        core.ellipse_ring(0.0, 0.0, 1.50 * hs, 0.165, 0.165, 10),
    ]
    body.loft(crown_rings, "gold", cap_start="gold_dk")
    for k in range(6):
        a = -math.pi / 2 + 2 * math.pi * k / 6
        rad = 0.155
        bx, by = rad * math.cos(a), rad * math.sin(a)
        h_pt = 1.60 * hs if k in (0, 1, 5) else 1.56 * hs
        body.cone((bx, by, 1.49 * hs), (bx * 1.12, by * 1.12, h_pt), 0.032, "gold_dk", segs=4)
    body.octa((0.0, -0.165, 1.47 * hs), 0.028, 0.018, 0.032, "crimson_hi")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07 * hs), 0.050, 0.047), ((0.0, 0.0, 1.15 * hs), 0.048, 0.045)], "skin", segs=8)

    add_torso(body, hs, "gold_dk", "tunic", "tunic")
    # Grand crimson/gold champion cloak + armored pauldrons
    add_cape(body, hs, z_top=1.10 * hs, z_bot=0.26 * hs, w_top=0.22, w_bot=0.38, pal_outer="crimson", pal_inner="cloak_in", arch_back=0.12)
    body.tag = "chest"
    for side in (1, -1):
        body.cone((0.16 * side, 0.0, 1.04 * hs), (0.25 * side, 0.0, 1.12 * hs), 0.085, "gold", segs=6, r_tip=0.04)
        body.octa((0.12 * side, -0.105, 1.04 * hs), 0.032, 0.02, 0.032, "gold")
    body.box((0.0, -0.11, 1.02 * hs), 0.18, 0.02, 0.025, "gold_dk")

    add_standard_limbs(body, hs, "crimson_hi", "tunic", "skin", "pants", "pants_dk", "boot", "sole")

    core.finalize(body, mat_pal, col, seed=215, jitter=0.024, shade_min=0.75)
    arm = build_humanoid_rig_and_clips("GymLeaderDraco", col, hs)
    return export_npc("gym_leader_draco", arm, target_z=0.84, face_target=head_c)


# --------------------------------------------------------------------------------------
# 6. Trainer Scout (~1.59 m): khaki explorer hat & vest
# --------------------------------------------------------------------------------------
def build_trainer_scout() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": "#f0c49e",
        "hair": "#4a3222",
        "hat": "#c8ad7a",
        "hat_band": "#6b4c2e",
        "vest": "#b89b64",
        "vest_dk": "#8c7244",
        "shirt": "#eef2e6",
        "shorts": "#735f3e",
        "socks": "#e5e7eb",
        "boot": "#5c3d24",
        "sole": "#2b1c10",
        "pack": "#6b4c2e",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_palette_material("Mat_Scout")
    face_img = build_npc_face_texture(
        "ScoutFace",
        skin_hex="#f0c49e",
        eye_hex="#4d7c0f",
        brow_hex="#4a3222",
        cheek_alpha=0.40,
        mouth_style="smile",
        freckles=True,
    )
    mat_face = core.make_face_material(face_img, "Mat_ScoutFace")

    head_c = (0.0, 0.0, 1.32 * hs)
    head_s = (0.90, 0.88, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Scout_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=206, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Scout_Body")
    body.tag = "head"
    body.sphere((0.0, 0.04, 1.33 * hs), 0.150, 0.142, 0.115, "hair", segs=10, rings=5)
    for side in (1, -1):
        body.cone((0.115 * side, -0.05, 1.39 * hs), (0.135 * side, -0.09, 1.35 * hs), 0.030, "hair", segs=5)
    # Khaki explorer brimmed hat
    brim = [
        core.ellipse_ring(0.0, 0.01, 1.39 * hs, 0.145, 0.145, 14),
        core.ellipse_ring(0.0, 0.01, 1.40 * hs, 0.26, 0.27, 14),
    ]
    body.loft(brim, "hat", cap_start="hat")
    crown = [
        core.ellipse_ring(0.0, 0.01, 1.40 * hs, 0.155, 0.155, 12),
        core.ellipse_ring(0.0, 0.01, 1.44 * hs, 0.15, 0.15, 12),
        core.ellipse_ring(0.0, 0.01, 1.54 * hs, 0.115, 0.12, 12),
    ]
    body.loft(crown, lambda k, _i: "hat_band" if k == 0 else "hat", cap_end="hat")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07 * hs), 0.047, 0.044), ((0.0, 0.0, 1.15 * hs), 0.045, 0.042)], "skin", segs=8)

    add_torso(body, hs, "shirt", "vest", "vest_dk")
    body.tag = "chest"
    for side in (1, -1):
        body.box((0.095 * side, -0.115, 0.83 * hs), 0.075, 0.025, 0.08, "vest_dk")
    # Explorer pack + rolled sleeping mat
    body.box((0.0, 0.165, 0.90 * hs), 0.24, 0.12, 0.28, "pack")
    body.cone((-0.14, 0.18, 1.07 * hs), (0.14, 0.18, 1.07 * hs), 0.05, "hat_band", segs=8, r_tip=0.05)

    add_standard_limbs(body, hs, "shirt", "skin", "skin", "shorts", "skin", "boot", "sole", shorts=True)

    core.finalize(body, mat_pal, col, seed=216, jitter=0.024, shade_min=0.76)
    arm = build_humanoid_rig_and_clips("TrainerScout", col, hs)
    return export_npc("trainer_scout", arm, target_z=0.81, face_target=head_c)


# --------------------------------------------------------------------------------------
# 7. Mart Clerk (~1.58 m): blue apron & cap
# --------------------------------------------------------------------------------------
def build_mart_clerk() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": "#ffe0c4",
        "hair": "#3b2a22",
        "cap_blue": "#1d4ed8",
        "cap_white": "#f8fafc",
        "shirt": "#f8fafc",
        "apron": "#2563eb",
        "apron_dk": "#1e40af",
        "apron_hi": "#60a5fa",
        "pants": "#1e293b",
        "pants_dk": "#0f172a",
        "shoe": "#f1f5f9",
        "sole": "#2563eb",
    }
    col = core.reset_scene_state(pal, HUMANOID_TAGS)
    mat_pal = core.make_palette_material("Mat_MartClerk")
    face_img = build_npc_face_texture(
        "MartFace",
        skin_hex="#ffe0c4",
        eye_hex="#0284c7",
        brow_hex="#3b2a22",
        cheek_alpha=0.45,
        mouth_style="smile",
    )
    mat_face = core.make_face_material(face_img, "Mat_MartFace")

    head_c = (0.0, 0.0, 1.32 * hs)
    head_s = (0.90, 0.88, 0.88)
    head_part, uv_fn = joe_face.build_joe_head_part("Mart_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=207, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Mart_Body")
    body.tag = "head"
    body.sphere((0.0, 0.04, 1.32 * hs), 0.150, 0.142, 0.115, "hair", segs=10, rings=5)
    for side in (1, -1):
        body.cone((0.115 * side, -0.05, 1.37 * hs), (0.135 * side, -0.09, 1.33 * hs), 0.028, "hair", segs=5)
    # Blue Joe-Mart cap with white emblem
    cap_sec = core.Sec(
        [
            (1.37 * hs, 0.01, 0.155, 0.145, 0.165),
            (1.44 * hs, 0.01, 0.160, 0.150, 0.170),
            (1.52 * hs, 0.01, 0.145, 0.135, 0.155),
            (1.57 * hs, 0.01, 0.090, 0.085, 0.098),
        ]
    )
    rings = [cap_sec.ring(z, 12) for z in cap_sec.z]
    body.loft(
        rings,
        lambda k, i: "cap_white" if (k == 0 and i in (0, 1, 11)) else "cap_blue",
        cap_start="hair",
        cap_end="cap_blue",
    )
    visor = [
        Vector((-0.125, -0.10, 1.375 * hs)),
        Vector((-0.085, -0.235, 1.362 * hs)),
        Vector((0.0, -0.255, 1.358 * hs)),
        Vector((0.085, -0.235, 1.362 * hs)),
        Vector((0.125, -0.10, 1.375 * hs)),
    ]
    body.plate(visor, Vector((0.0, 0.0, 0.018)), "cap_blue")

    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07 * hs), 0.047, 0.044), ((0.0, 0.0, 1.15 * hs), 0.045, 0.042)], "skin", segs=8)

    add_torso(body, hs, lambda k: "apron" if k <= 2 else "shirt", "shirt", "apron_dk")
    # Blue front apron bib + pocket + waist wrap
    body.tag = "chest"
    body.box((0.0, -0.108, 0.96 * hs), 0.21, 0.024, 0.20, "apron")
    body.tag = "hips"
    body.box((0.0, -0.112, 0.72 * hs), 0.25, 0.026, 0.26, "apron")
    body.box((0.0, -0.122, 0.72 * hs), 0.16, 0.018, 0.11, "apron_hi")
    body.box((0.0, 0.0, 0.78 * hs), 0.32, 0.24, 0.04, "apron_dk")

    add_standard_limbs(body, hs, "shirt", "shirt", "skin", "pants", "pants_dk", "shoe", "sole")

    core.finalize(body, mat_pal, col, seed=217, jitter=0.022, shade_min=0.76)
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
