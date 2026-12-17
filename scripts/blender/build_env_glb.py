"""Build and export 11 upgraded nature, biome & route environmental props in Blender 5.1.

Outputs:
  - models/blend/<id>.blend
  - public/models/props/<id>.glb
  - models/previews/env_props_sheet.png

Models (grounded at Z = 0, front faces -Y, closed manifold solids):
  1-mesh (instanced draw-call budget):
    - tree_oak       (~2.6m W x 3.6-3.8m H, ~600-1,000 tris)
    - tree_pine      (~2.4m W x 4.3-4.6m H, ~500-900 tris)
    - pine_snow      (~2.5m W x 4.4-4.6m H, ~600-1,000 tris)
    - tall_grass     (~0.9m W x 0.7m H, ~160-280 tris)
    - rock_prop      (~1.6m W x 0.85m H, ~350-650 tris)
    - route_sign     (~1.25m W x 1.65m H, ~400-800 tris)
    - bridge         (4.0m X x 2.4m Y x ~1.1m H, ~600-1,100 tris)
    - fence          (3.0m X x ~1.25m H, ~300-600 tris)
  2-mesh (1 opaque + 1 emissive):
    - crystal_pillar (~1.4m W x 2.6m H, ~450-800 tris)
    - cactus_ember   (~1.35m W x 2.4m H, ~500-850 tris)
    - item_orb       (~0.55m H, ~450-750 tris)
"""

from __future__ import annotations

import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.build_world_props import make_glow_material  # noqa: E402

PROPS_OUT_DIR = os.path.join(core.PUBLIC_MODELS_DIR, "props")

def _finalize_faceted(part, mat, col, **kwargs):
    import inspect
    if "faceted" in inspect.signature(core.finalize).parameters:
        kwargs.setdefault("faceted", True)
    return core.finalize(part, mat, col, **kwargs)


def _limb(part, pts_radii, pal, **kwargs):
    import inspect
    if "smooth_path" in inspect.signature(part.limb).parameters:
        kwargs.setdefault("smooth_path", False)
    return part.limb(pts_radii, pal, **kwargs)



# --------------------------------------------------------------------------------------
# Shared procedural geometry helpers (all producing closed manifold 3D solids)
# --------------------------------------------------------------------------------------
def add_perturbed_blob(
    part: core.Part,
    center,
    rx: float,
    ry: float,
    rz: float,
    pal: str | tuple[str, str, str],
    segs: int = 7,
    rings: int = 4,
    noise_amp: float = 0.14,
    seed: int = 0,
    flatten_bottom: bool = False,
) -> None:
    """Create a closed organically faceted boulder / foliage cluster."""
    rng = random.Random(seed)
    c = Vector(center)
    if isinstance(pal, tuple):
        pal_bot, pal_mid, pal_top = pal
    else:
        pal_bot = pal_mid = pal_top = pal

    ring_pts: list[list[Vector]] = []
    # Bottom ring/pole
    bot_z = -rz * (0.72 if flatten_bottom else 1.0)
    bot_v = part.vert(c + Vector((0.0, 0.0, bot_z)))
    top_v = part.vert(c + Vector((0.0, 0.0, rz * rng.uniform(0.92, 1.08))))

    for r in range(1, rings):
        phi = -math.pi / 2 + math.pi * (r / rings)
        cp, sp = math.cos(phi), math.sin(phi)
        if flatten_bottom and sp < -0.35:
            sp = -0.35 + (sp + 0.35) * 0.25
        row = []
        phase = rng.uniform(0.0, 2.0 * math.pi)
        for s in range(segs):
            th = 2.0 * math.pi * s / segs
            jit = 1.0 + rng.uniform(-noise_amp, noise_amp) + 0.06 * math.sin(2.0 * th + phase)
            px = rx * cp * math.cos(th) * jit
            py = ry * cp * math.sin(th) * jit
            pz = rz * sp * (1.0 + rng.uniform(-noise_amp * 0.45, noise_amp * 0.45))
            if flatten_bottom and pz < -rz * 0.68:
                pz = -rz * 0.68
            row.append(part.vert(c + Vector((px, py, pz))))
        ring_pts.append(row)

    for s in range(segs):
        sn = (s + 1) % segs
        part.face((bot_v, ring_pts[0][sn], ring_pts[0][s]), pal_bot)
        part.face((ring_pts[-1][s], ring_pts[-1][sn], top_v), pal_top)

    for r in range(len(ring_pts) - 1):
        a, b = ring_pts[r], ring_pts[r + 1]
        pk = pal_bot if r == 0 else (pal_top if r == len(ring_pts) - 2 else pal_mid)
        for s in range(segs):
            sn = (s + 1) % segs
            part.face((a[s], a[sn], b[sn], b[s]), pk)


def add_chiseled_rock(
    part: core.Part,
    center,
    rx: float,
    ry: float,
    rz: float,
    segs: int = 8,
    levels: int = 4,
    seed: int = 0,
    pal_bot: str = "stone_dk",
    pal_mid: str = "stone",
    pal_top: str = "stone_hi",
    ground_z: float | None = None,
) -> None:
    """Create an angular, stratified granite/basalt rock grounded cleanly."""
    rng = random.Random(seed)
    c = Vector(center)
    rings: list[list[Vector]] = []
    # Angular facet multipliers per angle
    ang_scales = [1.0 + rng.uniform(-0.22, 0.24) for _ in range(segs)]
    rot_off = rng.uniform(0.0, 2.0 * math.pi)

    z_profiles = [0.0, 0.34, 0.72, 0.94] if levels == 4 else [i / max(1, levels - 1) for i in range(levels)]
    r_profiles = [0.98, 1.04, 0.78, 0.44] if levels == 4 else [1.0 - 0.55 * (t**1.6) for t in z_profiles]

    for lv, (zt, rt) in enumerate(zip(z_profiles, r_profiles)):
        z_local = zt * rz
        ring = []
        twist = lv * 0.14
        for s in range(segs):
            th = rot_off + twist + 2.0 * math.pi * s / segs
            sc = rt * ang_scales[s] * rng.uniform(0.91, 1.08)
            x = c.x + rx * sc * math.cos(th)
            y = c.y + ry * sc * math.sin(th)
            z = (ground_z if (lv == 0 and ground_z is not None) else (c.z + z_local + rng.uniform(-0.04, 0.04) * rz))
            if lv == 0 and ground_z is not None:
                z = ground_z
            ring.append(Vector((x, y, z)))
        rings.append(ring)

    def rock_pal(k: int, _i: int) -> str:
        if k == 0:
            return pal_bot
        if k >= len(rings) - 2:
            return pal_top
        return pal_mid

    part.loft(rings, rock_pal, closed=True, cap_start=pal_bot, cap_end=pal_top)


def add_curved_blade(
    part: core.Part,
    base_pos,
    yaw_rad: float,
    height: float,
    lean: float,
    width: float,
    segs_v: int,
    pal_base: str,
    pal_mid: str,
    pal_tip: str,
) -> None:
    """Create a closed 3D curved wedge grass blade with 2-3 vertical segments."""
    bx, by, bz = base_pos
    dx, dy = math.cos(yaw_rad), math.sin(yaw_rad)
    sx, sy = -dy, dx  # side vector perpendicular to lean direction

    rings_v = []
    for k in range(segs_v):
        t = k / segs_v
        w = width * (1.0 - 0.65 * (t**1.3))
        thick = w * 0.42
        rad = lean * (t**1.65)
        z = bz + height * (t * (1.12 - 0.24 * t))
        cx = bx + dx * rad
        cy = by + dy * rad
        p0 = part.vert(Vector((cx + dx * (thick * 0.65), cy + dy * (thick * 0.65), z)))
        p1 = part.vert(Vector((cx - dx * (thick * 0.40) + sx * (w * 0.5), cy - dy * (thick * 0.40) + sy * (w * 0.5), z)))
        p2 = part.vert(Vector((cx - dx * (thick * 0.40) - sx * (w * 0.5), cy - dy * (thick * 0.40) - sy * (w * 0.5), z)))
        rings_v.append((p0, p1, p2))

    # Bottom cap
    b0, b1, b2 = rings_v[0]
    part.face((b2, b1, b0), pal_base)

    # Vertical segments
    for k in range(len(rings_v) - 1):
        a = rings_v[k]
        b = rings_v[k + 1]
        pk = pal_base if k == 0 else pal_mid
        for i in range(3):
            j = (i + 1) % 3
            part.face((a[i], a[j], b[j], b[i]), pk)

    # Tip pyramid
    tip_pos = Vector((bx + dx * lean, by + dy * lean, bz + height))
    tv = part.vert(tip_pos)
    top_r = rings_v[-1]
    for i in range(3):
        j = (i + 1) % 3
        part.face((top_r[i], top_r[j], tv), pal_tip)


def add_beveled_beam(
    part: core.Part,
    p0,
    p1,
    half_w: float,
    half_h: float,
    chamfer: float,
    pal: str,
    pal_cap: str | None = None,
) -> None:
    """Create a chamfered octagonal-section beam from p0 to p1."""
    a, b = Vector(p0), Vector(p1)
    u, v = core.ortho_frame(b - a, Vector((0.0, 0.0, 1.0)))
    cw = max(0.002, half_w - chamfer)
    ch = max(0.002, half_h - chamfer)
    offsets = [
        (-cw, -half_h),
        (cw, -half_h),
        (half_w, -ch),
        (half_w, ch),
        (cw, half_h),
        (-cw, half_h),
        (-half_w, ch),
        (-half_w, -ch),
    ]
    r0 = [a + u * ox + v * oy for ox, oy in offsets]
    r1 = [b + u * ox + v * oy for ox, oy in offsets]
    part.loft([r0, r1], pal, closed=True, cap_start=pal_cap or pal, cap_end=pal_cap or pal)


def fluted_ring(
    center: Vector,
    u: Vector,
    v: Vector,
    r_ridge: float,
    r_groove: float,
    n_ribs: int,
    phase: float = 0.0,
) -> list[Vector]:
    """Build a star/fluted ring alternating ridge and groove radii."""
    pts = []
    n = n_ribs * 2
    for i in range(n):
        th = phase + 2.0 * math.pi * i / n
        r = r_ridge if i % 2 == 0 else r_groove
        pts.append(center + u * (r * math.cos(th)) + v * (r * math.sin(th)))
    return pts


def scalloped_bough_ring(
    z_base: float,
    r_outer: float,
    r_inner: float,
    n_lobes: int,
    droop: float,
    phase: float,
    rng: random.Random,
    irregular: float = 0.10,
) -> list[Vector]:
    """Create a scalloped evergreen branch-skirt ring with alternating drooping lobes."""
    pts = []
    n = n_lobes * 2
    for i in range(n):
        th = phase + 2.0 * math.pi * i / n
        if i % 2 == 0:
            r = r_outer * rng.uniform(1.0 - irregular, 1.0 + irregular)
            z = z_base - droop * rng.uniform(0.85, 1.15)
        else:
            r = r_inner * rng.uniform(1.0 - irregular * 0.6, 1.0 + irregular * 0.6)
            z = z_base + droop * 0.35
        pts.append(Vector((r * math.cos(th), r * math.sin(th), z)))
    return pts


# --------------------------------------------------------------------------------------
# Preview rendering & verification
# --------------------------------------------------------------------------------------
def render_prop_tile(
    prop_id: str,
    target_z: float,
    ortho_scale: float,
    azim: float = 34.0,
    elev: float = 19.0,
    res: tuple[int, int] = (420, 420),
) -> np.ndarray:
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

    world = bpy.data.worlds.new("EnvPropWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg is not None:
        bg.inputs[0].default_value = (1.0, 1.0, 1.0, 1.0)
        bg.inputs[1].default_value = 0.92
    scene.world = world

    sun_data = bpy.data.lights.new("EnvPropSun", "SUN")
    sun_data.energy = 1.18
    sun = bpy.data.objects.new("EnvPropSun", sun_data)
    scene.collection.objects.link(sun)
    sun.rotation_euler = Vector((0.42, 0.58, -0.70)).to_track_quat("-Z", "Y").to_euler()

    cam_data = bpy.data.cameras.new("EnvPropCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = ortho_scale
    cam = bpy.data.objects.new("EnvPropCam", cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    a, e = math.radians(azim), math.radians(elev)
    d = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    cam.location = Vector((0.0, 0.0, target_z)) + d * 16.0
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100

    tmp_path = os.path.join(core.PREVIEW_DIR, f"_tmp_env_{prop_id}.png")
    scene.render.filepath = tmp_path
    bpy.ops.render.render(write_still=True)
    rgb, alpha = core._load_image_rgba(tmp_path)
    if os.path.exists(tmp_path):
        os.remove(tmp_path)

    for ob in (sun, cam):
        bpy.data.objects.remove(ob, do_unlink=True)
    bpy.data.lights.remove(sun_data)
    bpy.data.cameras.remove(cam_data)
    scene.world = None
    bpy.data.worlds.remove(world)
    return rgb * alpha[..., None] + backdrop * (1.0 - alpha[..., None])


def inspect_and_export(
    prop_id: str,
    expected_meshes: int,
    target_z: float,
    ortho_scale: float,
    azim: float = 34.0,
    elev: float = 19.0,
) -> tuple[np.ndarray, dict]:
    bpy.context.view_layer.update()
    mesh_count = len(core.OBJECTS)
    assert mesh_count == expected_meshes, f"{prop_id}: expected {expected_meshes} mesh(es), got {mesh_count}"

    total_tris = 0
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    boundary_edges = 0

    for ob in core.OBJECTS:
        total_tris += len(ob.data.polygons)
        bm_chk = bmesh.new()
        bm_chk.from_mesh(ob.data)
        for v in bm_chk.verts:
            min_co.x = min(min_co.x, v.co.x)
            min_co.y = min(min_co.y, v.co.y)
            min_co.z = min(min_co.z, v.co.z)
            max_co.x = max(max_co.x, v.co.x)
            max_co.y = max(max_co.y, v.co.y)
            max_co.z = max(max_co.z, v.co.z)
        boundary_edges += sum(1 for e in bm_chk.edges if e.is_boundary)
        bm_chk.free()

    size = max_co - min_co
    assert boundary_edges == 0, f"{prop_id}: found {boundary_edges} open boundary edges!"
    assert -0.02 <= min_co.z <= 0.02, f"{prop_id}: not grounded at Z=0 (min_z={min_co.z:.4f})"

    print(
        f"[{prop_id}] meshes={mesh_count} tris={total_tris} "
        f"size=({size.x:.2f}W x {size.y:.2f}D x {size.z:.2f}H) z=[{min_co.z:.3f}, {max_co.z:.3f}]"
    )
    core.export_model(
        None,
        core.OBJECTS,
        os.path.join(core.BLEND_DIR, f"{prop_id}.blend"),
        os.path.join(PROPS_OUT_DIR, f"{prop_id}.glb"),
    )
    tile = render_prop_tile(prop_id, target_z=target_z, ortho_scale=ortho_scale, azim=azim, elev=elev)
    stats = {
        "id": prop_id,
        "meshes": mesh_count,
        "tris": total_tris,
        "w": size.x,
        "d": size.y,
        "h": size.z,
    }
    return tile, stats


# --------------------------------------------------------------------------------------
# 1. tree_oak (~2.6m W x 3.6-3.8m H, ~600-1,000 tris, 1 mesh)
# --------------------------------------------------------------------------------------
def build_tree_oak() -> tuple[np.ndarray, dict]:
    pal = {
        "bark": "#6e472b",
        "bark_dk": "#4a2e1a",
        "bark_hi": "#875a38",
        "moss": "#4ea84f",
        "leaf_dk": "#266f35",
        "leaf": "#3aa14a",
        "leaf_hi": "#5cc458",
        "leaf_sun": "#84db63",
        "blossom": "#f472b6",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_TreeOak", roughness=0.72, metallic=0.02)
    p = core.Part("TreeOak")

    # Gnarled fluted trunk rising from Z=0 to Z=2.05
    trunk_specs = [
        (0.00, 0.00, 0.00, 0.36, 0.25, 0.00),
        (0.02, -0.01, 0.50, 0.29, 0.21, 0.14),
        (-0.02, 0.02, 1.08, 0.25, 0.18, 0.30),
        (0.01, 0.01, 1.58, 0.22, 0.16, 0.45),
        (0.00, 0.00, 2.08, 0.16, 0.12, 0.58),
    ]
    trunk_rings = []
    for cx, cy, cz, r_out, r_in, ph in trunk_specs:
        trunk_rings.append(
            fluted_ring(Vector((cx, cy, cz)), Vector((1.0, 0.0, 0.0)), Vector((0.0, 1.0, 0.0)), r_out, r_in, 4, phase=ph)
        )
    p.loft(
        trunk_rings,
        lambda k, i: "bark_dk" if (k == 0 or i % 2 == 1) else ("bark_hi" if k >= 2 else "bark"),
        closed=True,
        cap_start="bark_dk",
        cap_end="bark",
    )

    # 5 spreading root buttresses grounded at Z=0
    for ang_deg, r_len, h_top, r_w in [
        (18.0, 0.56, 0.46, 0.13),
        (92.0, 0.52, 0.40, 0.12),
        (162.0, 0.58, 0.48, 0.13),
        (238.0, 0.53, 0.42, 0.12),
        (308.0, 0.54, 0.44, 0.12),
    ]:
        a = math.radians(ang_deg)
        dx, dy = math.cos(a), math.sin(a)
        _limb(p, 
            [
                ((dx * 0.16, dy * 0.16, h_top), r_w * 0.72, r_w * 0.90),
                ((dx * 0.36, dy * 0.36, 0.16), r_w * 0.85, r_w * 0.72),
                ((dx * r_len, dy * r_len, 0.06), r_w * 0.45, r_w * 0.30),
            ],
            "bark_dk",
            segs=4,
            cap_start="bark_dk",
            cap_end="bark_dk",
        )

    # Mossy base collar nestled between roots
    for ang_deg, dist, r_m in [(54.0, 0.31, 0.14), (198.0, 0.32, 0.15), (274.0, 0.30, 0.13)]:
        a = math.radians(ang_deg)
        add_perturbed_blob(
            p, (math.cos(a) * dist, math.sin(a) * dist, 0.06), r_m * 1.15, r_m, 0.08, "moss", segs=5, rings=3, seed=int(ang_deg), flatten_bottom=True
        )

    # 4 visible forked structural limbs
    limb_defs = [
        [((0.06, -0.04, 1.38), 0.12, 0.12), ((0.40, -0.24, 1.82), 0.09, 0.09), ((0.68, -0.40, 2.18), 0.06, 0.06)],
        [((-0.05, -0.05, 1.48), 0.12, 0.12), ((-0.42, -0.20, 1.88), 0.09, 0.09), ((-0.66, -0.30, 2.24), 0.06, 0.06)],
        [((0.04, 0.06, 1.54), 0.11, 0.11), ((0.35, 0.32, 1.96), 0.08, 0.08), ((0.58, 0.52, 2.30), 0.05, 0.05)],
        [((-0.04, 0.06, 1.62), 0.11, 0.11), ((-0.32, 0.36, 2.02), 0.08, 0.08), ((-0.48, 0.56, 2.32), 0.05, 0.05)],
    ]
    for pts in limb_defs:
        _limb(p, pts, "bark_dk", segs=5, cap_start="bark_dk", cap_end="bark")

    # 11 organically varied faceted foliage clusters (tiered shaded bottom -> sunlit crown)
    clusters = [
        # Deep shaded lower skirt clusters
        ((0.64, -0.34, 2.18), 0.58, 0.56, 0.46, ("leaf_dk", "leaf", "leaf_hi"), 11),
        ((-0.62, -0.26, 2.20), 0.56, 0.58, 0.46, ("leaf_dk", "leaf", "leaf"), 12),
        ((0.52, 0.48, 2.26), 0.56, 0.54, 0.46, ("leaf_dk", "leaf", "leaf_hi"), 13),
        ((-0.48, 0.52, 2.28), 0.56, 0.54, 0.46, ("leaf_dk", "leaf_dk", "leaf"), 14),
        ((0.02, -0.60, 2.26), 0.62, 0.54, 0.48, ("leaf_dk", "leaf", "leaf_hi"), 15),
        # Rich mid-green volume
        ((0.00, 0.04, 2.55), 0.84, 0.80, 0.68, ("leaf_dk", "leaf", "leaf_hi"), 16),
        ((0.50, 0.08, 2.68), 0.58, 0.58, 0.52, ("leaf", "leaf", "leaf_hi"), 17),
        ((-0.50, 0.06, 2.66), 0.58, 0.56, 0.50, ("leaf_dk", "leaf", "leaf_hi"), 18),
        ((0.04, 0.48, 2.70), 0.56, 0.54, 0.50, ("leaf", "leaf", "leaf_hi"), 19),
        # Light sunlit crown tips (reaching ~3.72m H)
        ((-0.22, -0.24, 3.06), 0.56, 0.54, 0.48, ("leaf", "leaf_hi", "leaf_sun"), 20),
        ((0.16, 0.08, 3.24), 0.54, 0.52, 0.50, ("leaf_hi", "leaf_hi", "leaf_sun"), 21),
    ]
    for c_pos, rx, ry, rz, pals, sd in clusters:
        add_perturbed_blob(p, c_pos, rx, ry, rz, pals, segs=7, rings=4, noise_amp=0.14, seed=sd)

    # Subtle tiny blossom/berry accents
    for bp in [
        (0.78, -0.56, 2.42),
        (-0.72, -0.42, 2.40),
        (0.16, -0.94, 2.46),
        (0.58, -0.18, 2.95),
        (-0.32, -0.46, 3.28),
        (0.24, 0.22, 3.46),
    ]:
        p.octa(bp, 0.072, 0.072, 0.072, "blossom")

    _finalize_faceted(p, mat, col, seed=401, jitter=0.035, shade_min=0.72)
    return inspect_and_export("tree_oak", expected_meshes=1, target_z=1.85, ortho_scale=4.3)


# --------------------------------------------------------------------------------------
# 2. tree_pine (~2.4m W x 4.3-4.6m H, ~500-900 tris, 1 mesh)
# --------------------------------------------------------------------------------------
def build_tree_pine() -> tuple[np.ndarray, dict]:
    pal = {
        "bark": "#5a3922",
        "bark_dk": "#3c2414",
        "pine_dk": "#15462b",
        "pine": "#226842",
        "pine_hi": "#348957",
        "pine_tip": "#4aa869",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_TreePine", roughness=0.72, metallic=0.02)
    p = core.Part("TreePine")
    rng = random.Random(402)

    # Tapered rough-bark trunk + flared roots
    trunk_rings = [
        fluted_ring(Vector((0.0, 0.0, 0.00)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.30, 0.22, 4, phase=0.0),
        fluted_ring(Vector((0.0, 0.0, 0.55)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.23, 0.18, 4, phase=0.18),
        fluted_ring(Vector((0.0, 0.0, 1.35)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.17, 0.14, 4, phase=0.35),
        fluted_ring(Vector((0.0, 0.0, 2.35)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.11, 0.09, 4, phase=0.50),
    ]
    p.loft(
        trunk_rings,
        lambda k, i: "bark_dk" if i % 2 == 1 else "bark",
        closed=True,
        cap_start="bark_dk",
        cap_end="bark_dk",
    )

    for ang_deg in (25.0, 115.0, 205.0, 295.0):
        a = math.radians(ang_deg)
        dx, dy = math.cos(a), math.sin(a)
        _limb(p, 
            [
                ((dx * 0.15, dy * 0.15, 0.34), 0.10, 0.11),
                ((dx * 0.44, dy * 0.44, 0.05), 0.06, 0.04),
            ],
            "bark_dk",
            segs=4,
            cap_start="bark_dk",
            cap_end="bark_dk",
        )

    # 6 overlapping scalloped/drooping evergreen bough tiers
    tiers = [
        # (z_skirt, z_top, r_outer, n_lobes, droop, pk_low, pk_hi)
        (0.82, 1.72, 1.20, 7, 0.16, "pine_dk", "pine"),
        (1.42, 2.32, 1.05, 7, 0.15, "pine_dk", "pine"),
        (2.00, 2.90, 0.88, 6, 0.13, "pine", "pine_hi"),
        (2.58, 3.45, 0.72, 6, 0.11, "pine", "pine_hi"),
        (3.14, 3.96, 0.54, 6, 0.09, "pine_hi", "pine_tip"),
        (3.68, 4.46, 0.36, 5, 0.06, "pine_hi", "pine_tip"),
    ]
    for idx, (z0, z1, r_out, n_lobes, droop, pk_lo, pk_hi) in enumerate(tiers):
        ph = idx * 0.43
        h = z1 - z0
        ring_bot = scalloped_bough_ring(z0, r_out, r_out * 0.66, n_lobes, droop, ph, rng, irregular=0.09)
        ring_mid = scalloped_bough_ring(z0 + h * 0.44, r_out * 0.64, r_out * 0.48, n_lobes, droop * 0.45, ph + 0.06, rng, irregular=0.06)

        bv = [p.vert(pt) for pt in ring_bot]
        mv = [p.vert(pt) for pt in ring_mid]
        n = len(bv)

        # Shaded recessed underside needle cone
        under_c = p.vert(Vector((0.0, 0.0, z0 + h * 0.20)))
        for i in range(n):
            j = (i + 1) % n
            p.face((bv[j], bv[i], under_c), "pine_dk")

        # Lower scalloped skirt -> mid
        for i in range(n):
            j = (i + 1) % n
            pk = pk_lo if i % 2 == 1 else pk_hi
            p.face((bv[i], bv[j], mv[j], mv[i]), pk)

        if idx < len(tiers) - 1:
            ring_top = scalloped_bough_ring(z1, r_out * 0.22, r_out * 0.17, n_lobes, 0.0, ph + 0.10, rng, irregular=0.02)
            tv = [p.vert(pt) for pt in ring_top]
            for i in range(n):
                j = (i + 1) % n
                p.face((mv[i], mv[j], tv[j], tv[i]), pk_hi)
            p.face(tv, pk_hi)
        else:
            apex = p.vert(Vector((0.0, 0.0, z1)))
            for i in range(n):
                j = (i + 1) % n
                p.face((mv[i], mv[j], apex), pk_hi)

    _finalize_faceted(p, mat, col, seed=402, jitter=0.035, shade_min=0.72)
    return inspect_and_export("tree_pine", expected_meshes=1, target_z=2.20, ortho_scale=4.9)


# --------------------------------------------------------------------------------------
# 3. pine_snow (~2.5m W x 4.4-4.6m H, ~600-1,000 tris, 1 mesh)
# --------------------------------------------------------------------------------------
def build_pine_snow() -> tuple[np.ndarray, dict]:
    pal = {
        "bark": "#5a3922",
        "bark_dk": "#3a2213",
        "pine_dk": "#123c2d",
        "pine": "#1e5642",
        "pine_frost": "#4d7c73",
        "snow": "#f3f7fc",
        "snow_ice": "#c6dcf4",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_PineSnow", roughness=0.68, metallic=0.02)
    p = core.Part("PineSnow")
    rng = random.Random(403)

    # Snowy drift mound around the roots (grounded at Z=0)
    add_chiseled_rock(
        p,
        (0.0, 0.0, 0.0),
        0.74,
        0.70,
        0.24,
        segs=9,
        levels=4,
        seed=4030,
        pal_bot="snow_ice",
        pal_mid="snow",
        pal_top="snow",
        ground_z=0.0,
    )

    # Rough-bark trunk + roots emerging through snow mound
    trunk_rings = [
        fluted_ring(Vector((0.0, 0.0, 0.04)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.28, 0.21, 4, phase=0.0),
        fluted_ring(Vector((0.0, 0.0, 0.65)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.22, 0.17, 4, phase=0.20),
        fluted_ring(Vector((0.0, 0.0, 1.50)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.16, 0.13, 4, phase=0.40),
        fluted_ring(Vector((0.0, 0.0, 2.40)), Vector((1, 0, 0)), Vector((0, 1, 0)), 0.11, 0.09, 4, phase=0.55),
    ]
    p.loft(
        trunk_rings,
        lambda _k, i: "bark_dk" if i % 2 == 1 else "bark",
        closed=True,
        cap_start="bark_dk",
        cap_end="bark_dk",
    )

    for ang_deg in (35.0, 155.0, 275.0):
        a = math.radians(ang_deg)
        dx, dy = math.cos(a), math.sin(a)
        _limb(p, 
            [
                ((dx * 0.15, dy * 0.15, 0.36), 0.09, 0.10),
                ((dx * 0.44, dy * 0.44, 0.06), 0.06, 0.05),
            ],
            "bark_dk",
            segs=4,
            cap_start="bark_dk",
            cap_end="bark_dk",
        )

    # 6 overlapping scalloped evergreen bough tiers + thick organic snow mantles
    tiers = [
        (0.84, 1.76, 1.24, 6, 0.16),
        (1.44, 2.36, 1.07, 6, 0.15),
        (2.04, 2.94, 0.90, 6, 0.13),
        (2.62, 3.48, 0.72, 5, 0.11),
        (3.16, 4.00, 0.54, 5, 0.09),
        (3.70, 4.50, 0.36, 5, 0.06),
    ]
    for idx, (z0, z1, r_out, n_lobes, droop) in enumerate(tiers):
        ph = idx * 0.48
        h = z1 - z0
        ring_bot = scalloped_bough_ring(z0, r_out, r_out * 0.66, n_lobes, droop, ph, rng, irregular=0.09)
        ring_top = scalloped_bough_ring(z1, r_out * 0.22, r_out * 0.17, n_lobes, 0.0, ph + 0.06, rng, irregular=0.03)

        bv = [p.vert(pt) for pt in ring_bot]
        n = len(bv)
        under_c = p.vert(Vector((0.0, 0.0, z0 + h * 0.20)))
        for i in range(n):
            j = (i + 1) % n
            p.face((bv[j], bv[i], under_c), "pine_dk")

        if idx < len(tiers) - 1:
            tv = [p.vert(pt) for pt in ring_top]
            for i in range(n):
                j = (i + 1) % n
                p.face((bv[i], bv[j], tv[j], tv[i]), "pine_frost" if i % 2 == 0 else "pine")
            p.face(tv, "pine")
        else:
            apex = p.vert(Vector((0.0, 0.0, z1)))
            for i in range(n):
                j = (i + 1) % n
                p.face((bv[i], bv[j], apex), "pine_frost")

        # Thick organic snow mantle draped over the upper 60% of the bough tier
        sz_lip = z0 + h * 0.34
        sz_shelf = z0 + h * 0.46
        sr_lip = r_out * 0.78
        sr_in = r_out * 0.56
        snow_lip = scalloped_bough_ring(sz_lip, sr_lip, sr_in, n_lobes, droop * 0.90, ph, rng, irregular=0.07)
        snow_sh = scalloped_bough_ring(sz_shelf, sr_lip * 1.03, sr_in * 1.02, n_lobes, droop * 0.65, ph, rng, irregular=0.05)

        slv = [p.vert(pt) for pt in snow_lip]
        ssv = [p.vert(pt) for pt in snow_sh]
        s_under = p.vert(Vector((0.0, 0.0, sz_lip + 0.06)))
        for i in range(n):
            j = (i + 1) % n
            p.face((slv[j], slv[i], s_under), "snow_ice")
            p.face((slv[i], slv[j], ssv[j], ssv[i]), "snow_ice")

        if idx < len(tiers) - 1:
            snow_top = scalloped_bough_ring(z1 + 0.05, r_out * 0.25, r_out * 0.20, n_lobes, 0.0, ph + 0.05, rng, irregular=0.02)
            stv = [p.vert(pt) for pt in snow_top]
            for i in range(n):
                j = (i + 1) % n
                p.face((ssv[i], ssv[j], stv[j], stv[i]), "snow")
            p.face(stv, "snow")
        else:
            s_apex = p.vert(Vector((0.0, 0.0, z1 + 0.08)))
            for i in range(n):
                j = (i + 1) % n
                p.face((ssv[i], ssv[j], s_apex), "snow")

    _finalize_faceted(p, mat, col, seed=403, jitter=0.03, shade_min=0.73)
    return inspect_and_export("pine_snow", expected_meshes=1, target_z=2.25, ortho_scale=5.0)


# --------------------------------------------------------------------------------------
# 4. tall_grass (~0.9m W x 0.7m H, ~160-280 tris, 1 mesh — instanced 198x!)
# --------------------------------------------------------------------------------------
def build_tall_grass() -> tuple[np.ndarray, dict]:
    pal = {
        "grass_sh": "#1d6331",
        "grass_dk": "#2a843d",
        "grass": "#44b349",
        "grass_hi": "#7fd94d",
        "bud": "#fde047",
        "bud_w": "#fef9c3",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_TallGrass", roughness=0.68, metallic=0.02)
    p = core.Part("TallGrass")

    # 13 curved 3D wedge blades fanning from a cohesive root tuft
    # (bx, by, yaw_deg, height, lean, width, segs_v, pal_base, pal_mid, pal_tip)
    blades = [
        # Center tall hero blades (3 segs)
        (0.00, 0.00, -72.0, 0.70, 0.16, 0.105, 3, "grass_sh", "grass", "grass_hi"),
        (-0.05, 0.03, 150.0, 0.66, 0.18, 0.095, 3, "grass_sh", "grass", "grass_hi"),
        (0.06, 0.02, 32.0, 0.65, 0.18, 0.095, 3, "grass_sh", "grass_dk", "grass"),
        (0.02, -0.05, -110.0, 0.62, 0.20, 0.090, 3, "grass_dk", "grass", "grass_hi"),
        (-0.02, 0.06, 85.0, 0.63, 0.19, 0.090, 3, "grass_sh", "grass_dk", "grass"),
        # Mid ring arching blades (3 segs)
        (0.10, -0.06, -28.0, 0.57, 0.26, 0.090, 3, "grass_dk", "grass", "grass_hi"),
        (-0.11, -0.05, -155.0, 0.58, 0.25, 0.090, 3, "grass_dk", "grass", "grass_hi"),
        # Outer sweeping blades (2 segs)
        (0.12, 0.08, 24.0, 0.50, 0.29, 0.085, 2, "grass_dk", "grass", "grass"),
        (-0.12, 0.08, 148.0, 0.51, 0.28, 0.085, 2, "grass_dk", "grass", "grass_hi"),
        (0.04, -0.11, -76.0, 0.48, 0.28, 0.085, 2, "grass_dk", "grass", "grass_hi"),
        (-0.04, 0.12, 102.0, 0.50, 0.27, 0.085, 2, "grass_dk", "grass", "grass"),
        (0.14, 0.00, 2.0, 0.44, 0.28, 0.080, 2, "grass_dk", "grass", "grass_hi"),
        (-0.14, 0.01, 178.0, 0.45, 0.28, 0.080, 2, "grass_dk", "grass", "grass"),
    ]
    for bx, by, yaw_deg, h, lean, w, segs_v, pb, pm, pt in blades:
        add_curved_blade(p, (bx, by, 0.0), math.radians(yaw_deg), h, lean, w, segs_v, pb, pm, pt)

    # 3 tiny wildflower/seed buds tucked on slender shoots among the blades
    for sx, sy, yaw_d, h, lean, pk in [
        (0.04, -0.05, -62.0, 0.55, 0.14, "bud"),
        (-0.07, -0.04, -142.0, 0.51, 0.14, "bud_w"),
        (0.09, 0.04, 18.0, 0.47, 0.15, "bud"),
    ]:
        yr = math.radians(yaw_d)
        add_curved_blade(p, (sx, sy, 0.0), yr, h, lean, 0.032, 2, "grass_sh", "grass_dk", "grass")
        p.octa((sx + math.cos(yr) * lean, sy + math.sin(yr) * lean, h + 0.015), 0.036, 0.036, 0.042, pk)

    _finalize_faceted(p, mat, col, seed=404, jitter=0.035, shade_min=0.74)
    return inspect_and_export("tall_grass", expected_meshes=1, target_z=0.35, ortho_scale=1.18)


# --------------------------------------------------------------------------------------
# 5. rock_prop (~1.6m W x 0.85m H, ~350-650 tris, 1 mesh)
# --------------------------------------------------------------------------------------
def build_rock_prop() -> tuple[np.ndarray, dict]:
    pal = {
        "stone_dk": "#4b525c",
        "stone": "#727a87",
        "stone_hi": "#9ba4b2",
        "moss_dk": "#367b3b",
        "moss": "#4ea84f",
        "moss_hi": "#74c95e",
        "grass": "#44b349",
        "grass_hi": "#84db4b",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_RockProp", roughness=0.80, metallic=0.03)
    p = core.Part("RockProp")

    # Main chiseled angular granite boulder with stepped strata
    add_chiseled_rock(
        p,
        (-0.06, 0.04, 0.0),
        0.64,
        0.54,
        0.82,
        segs=8,
        levels=4,
        seed=4051,
        pal_bot="stone_dk",
        pal_mid="stone",
        pal_top="stone_hi",
        ground_z=0.0,
    )
    # 3 interlocking satellite stones grounded at Z=0
    add_chiseled_rock(
        p,
        (0.48, -0.22, 0.0),
        0.34,
        0.30,
        0.48,
        segs=7,
        levels=4,
        seed=4052,
        pal_bot="stone_dk",
        pal_mid="stone_dk",
        pal_top="stone",
        ground_z=0.0,
    )
    add_chiseled_rock(
        p,
        (-0.48, 0.24, 0.0),
        0.32,
        0.28,
        0.42,
        segs=7,
        levels=4,
        seed=4053,
        pal_bot="stone_dk",
        pal_mid="stone",
        pal_top="stone_hi",
        ground_z=0.0,
    )
    add_chiseled_rock(
        p,
        (-0.34, -0.34, 0.0),
        0.24,
        0.22,
        0.26,
        segs=6,
        levels=3,
        seed=4054,
        pal_bot="stone_dk",
        pal_mid="stone",
        pal_top="stone_hi",
        ground_z=0.0,
    )

    # Gravel pebbles around the base
    for gx, gy, gr, gh, pk in [
        (0.68, 0.14, 0.11, 0.09, "stone_dk"),
        (0.22, -0.46, 0.10, 0.08, "stone"),
        (-0.68, -0.06, 0.12, 0.09, "stone_hi"),
        (0.06, 0.52, 0.11, 0.08, "stone"),
    ]:
        add_chiseled_rock(p, (gx, gy, 0.0), gr, gr * 0.85, gh, segs=5, levels=2, seed=int((gx + gy) * 100), pal_bot="stone_dk", pal_mid=pk, pal_top=pk, ground_z=0.0)

    # Draped lush moss pads hugging top shoulder, front ledge & satellite stone
    add_perturbed_blob(p, (-0.12, 0.08, 0.74), 0.34, 0.28, 0.10, ("moss_dk", "moss", "moss_hi"), segs=6, rings=3, noise_amp=0.14, seed=4055)
    add_perturbed_blob(p, (0.42, -0.18, 0.44), 0.18, 0.16, 0.07, ("moss_dk", "moss", "moss_hi"), segs=5, rings=3, noise_amp=0.14, seed=4056)
    add_perturbed_blob(p, (-0.30, -0.32, 0.23), 0.16, 0.14, 0.06, ("moss_dk", "moss", "moss_hi"), segs=5, rings=3, noise_amp=0.14, seed=4057)

    # Visible tuft of cliff grass tucked into the front crevice
    for yaw_deg, h, lean in [(-80.0, 0.30, 0.11), (-115.0, 0.26, 0.10), (-45.0, 0.24, 0.10), (-95.0, 0.22, 0.08)]:
        add_curved_blade(p, (0.14, -0.45, 0.03), math.radians(yaw_deg), h, lean, 0.055, 2, "moss_dk", "grass", "grass_hi")

    _finalize_faceted(p, mat, col, seed=405, jitter=0.04, shade_min=0.70)
    return inspect_and_export("rock_prop", expected_meshes=1, target_z=0.40, ortho_scale=1.95)


# --------------------------------------------------------------------------------------
# 6. crystal_pillar (~1.4m W x 2.6m H, ~450-800 tris, 2 meshes)
# --------------------------------------------------------------------------------------
def add_quartz_crystal(
    part: core.Part,
    base_pos,
    tip_pos,
    r_base: float,
    r_top: float,
    segs: int,
    pal_shaft: str,
    pal_shoulder: str,
    pal_tip: str,
    asym_shift: tuple[float, float] = (0.04, -0.03),
    seed: int = 0,
) -> None:
    """Build a faceted crystal prism with asymmetric chiseled quartz termination."""
    rng = random.Random(seed)
    bp = Vector(base_pos)
    tp = Vector(tip_pos)
    axis = tp - bp
    length = axis.length
    u, v = core.ortho_frame(axis, Vector((0.0, 1.0, 0.0)))
    shoulder = bp + axis * 0.74
    mid_ring = bp + axis * 0.34

    # Slight facet radius variation for natural crystal growth look
    ang_mul = [rng.uniform(0.88, 1.12) for _ in range(segs)]
    phase = rng.uniform(0.0, 2.0 * math.pi)

    def make_ring(center: Vector, rad: float) -> list[Vector]:
        pts = []
        for i in range(segs):
            th = phase + 2.0 * math.pi * i / segs
            r = rad * ang_mul[i]
            pts.append(center + u * (r * math.cos(th)) + v * (r * math.sin(th)))
        return pts

    rb = make_ring(bp, r_base)
    rm = make_ring(mid_ring, r_base * 0.88 + r_top * 0.12)
    rs = make_ring(shoulder, r_top)
    # Asymmetric termination bevel ring before tip
    chisel_center = shoulder + axis.normalized() * (length * 0.14) + u * asym_shift[0] + v * asym_shift[1]
    rc = make_ring(chisel_center, r_top * 0.42)

    vb = [part.vert(pt) for pt in rb]
    vm = [part.vert(pt) for pt in rm]
    vs = [part.vert(pt) for pt in rs]
    vc = [part.vert(pt) for pt in rc]
    vtip = part.vert(tp + u * (asym_shift[0] * 1.4) + v * (asym_shift[1] * 1.4))

    part.face(vb[::-1], pal_shaft)
    for i in range(segs):
        j = (i + 1) % segs
        part.face((vb[i], vb[j], vm[j], vm[i]), pal_shaft)
        part.face((vm[i], vm[j], vs[j], vs[i]), pal_shoulder)
        part.face((vs[i], vs[j], vc[j], vc[i]), pal_tip)
        part.face((vc[i], vc[j], vtip), pal_tip)


def build_crystal_pillar() -> tuple[np.ndarray, dict]:
    pal = {
        "obsidian": "#1e2430",
        "slate": "#364152",
        "slate_hi": "#526075",
        "amethyst": "#6b21a8",
        "purple": "#9333ea",
        "violet": "#c084fc",
        "cyan": "#22d3ee",
        "cyan_hi": "#a5f3fc",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_CrystalStone", roughness=0.72, metallic=0.08)
    mat_glow = make_glow_material("Mat_CrystalGlow", strength=0.95, roughness=0.22)

    # Mesh 1: Jagged obsidian/slate rock plinth
    p = core.Part("CrystalBase")
    add_chiseled_rock(
        p, (0.0, 0.0, 0.0), 0.66, 0.62, 0.42, segs=8, levels=4, seed=4061, pal_bot="obsidian", pal_mid="slate", pal_top="slate_hi", ground_z=0.0
    )
    add_chiseled_rock(
        p, (0.44, -0.26, 0.0), 0.34, 0.28, 0.34, segs=6, levels=3, seed=4062, pal_bot="obsidian", pal_mid="obsidian", pal_top="slate", ground_z=0.0
    )
    add_chiseled_rock(
        p, (-0.44, 0.20, 0.0), 0.32, 0.30, 0.30, segs=6, levels=3, seed=4063, pal_bot="obsidian", pal_mid="slate", pal_top="slate_hi", ground_z=0.0
    )
    add_chiseled_rock(
        p, (-0.18, -0.44, 0.0), 0.26, 0.24, 0.24, segs=5, levels=3, seed=4064, pal_bot="obsidian", pal_mid="obsidian", pal_top="slate", ground_z=0.0
    )
    _finalize_faceted(p, mat, col, seed=406, jitter=0.035, shade_min=0.72)

    # Mesh 2: Glowing crystal veins, master spire, 6 satellite needles, & hovering shards
    g = core.Part("CrystalSpire")
    # Glowing crystal vein cracks embedded along plinth ridges
    add_beveled_beam(g, (0.14, -0.50, 0.08), (0.28, -0.24, 0.36), 0.035, 0.035, 0.012, "cyan")
    add_beveled_beam(g, (-0.34, -0.26, 0.08), (-0.16, -0.10, 0.38), 0.032, 0.032, 0.010, "violet")
    add_beveled_beam(g, (0.04, 0.48, 0.08), (0.06, 0.22, 0.36), 0.032, 0.032, 0.010, "cyan")

    # Tall faceted hexagonal master spire (~2.60m H)
    add_quartz_crystal(
        g,
        (0.0, 0.0, 0.14),
        (0.05, -0.04, 2.58),
        r_base=0.35,
        r_top=0.24,
        segs=6,
        pal_shaft="amethyst",
        pal_shoulder="purple",
        pal_tip="cyan",
        asym_shift=(0.05, -0.04),
        seed=4065,
    )

    # 6 angled satellite crystal needles of varied heights & amethyst/violet/cyan colors
    needles = [
        ((0.20, -0.14, 0.14), (0.52, -0.34, 1.54), 0.18, 0.12, 5, "amethyst", "violet", "cyan"),
        ((-0.22, -0.10, 0.14), (-0.54, -0.22, 1.32), 0.17, 0.11, 5, "purple", "cyan", "cyan_hi"),
        ((-0.08, 0.22, 0.14), (-0.16, 0.56, 1.68), 0.19, 0.13, 6, "amethyst", "purple", "violet"),
        ((0.22, 0.18, 0.16), (0.48, 0.36, 1.18), 0.15, 0.10, 5, "purple", "violet", "cyan"),
        ((-0.30, 0.16, 0.14), (-0.48, 0.36, 0.96), 0.14, 0.09, 5, "amethyst", "purple", "cyan"),
        ((0.02, -0.26, 0.14), (0.04, -0.52, 1.05), 0.15, 0.10, 5, "purple", "violet", "cyan_hi"),
    ]
    for idx, (bc, tp, rb, rt, sg, p1, p2, p3) in enumerate(needles):
        add_quartz_crystal(g, bc, tp, rb, rt, sg, p1, p2, p3, asym_shift=(0.02, -0.02), seed=4070 + idx)

    # 3 small hovering/nested shard accents
    g.octa((0.40, -0.16, 1.98), 0.07, 0.06, 0.14, "cyan_hi")
    g.octa((-0.34, -0.08, 1.82), 0.06, 0.06, 0.12, "violet")
    g.octa((0.10, 0.34, 2.18), 0.06, 0.05, 0.11, "cyan")

    _finalize_faceted(g, mat_glow, col, seed=407, jitter=0.02, shade_min=0.88)
    return inspect_and_export("crystal_pillar", expected_meshes=2, target_z=1.30, ortho_scale=3.3)


# --------------------------------------------------------------------------------------
# 7. cactus_ember (~1.35m W x 2.4m H, ~500-850 tris, 2 meshes)
# --------------------------------------------------------------------------------------
def add_thorn(part: core.Part, base_pos, out_dir: Vector, length: float = 0.075, r: float = 0.014) -> None:
    bp = Vector(base_pos)
    part.cone(bp, bp + out_dir.normalized() * length, r, "thorn", segs=3)


def build_cactus_ember() -> tuple[np.ndarray, dict]:
    pal = {
        "basalt_dk": "#231c1b",
        "basalt": "#3c2c29",
        "basalt_hi": "#57413c",
        "cactus_dk": "#1b4933",
        "cactus": "#2d6e4c",
        "cactus_hi": "#439166",
        "thorn": "#fef3c7",
        "lava": "#dc2626",
        "ember": "#f97316",
        "ember_hi": "#fb923c",
        "glow": "#fde047",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_CactusEmber", roughness=0.72, metallic=0.04)
    mat_glow = make_glow_material("Mat_CactusEmberGlow", strength=0.95, roughness=0.25)

    p = core.Part("CactusEmber")
    # Cracked basalt/obsidian rocky mound grounded at Z=0
    add_chiseled_rock(
        p, (0.0, 0.0, 0.0), 0.56, 0.52, 0.24, segs=8, levels=3, seed=4081, pal_bot="basalt_dk", pal_mid="basalt", pal_top="basalt_hi", ground_z=0.0
    )
    add_chiseled_rock(
        p, (0.40, -0.22, 0.0), 0.24, 0.22, 0.16, segs=6, levels=3, seed=4082, pal_bot="basalt_dk", pal_mid="basalt_dk", pal_top="basalt", ground_z=0.0
    )
    add_chiseled_rock(
        p, (-0.38, 0.18, 0.0), 0.24, 0.22, 0.15, segs=6, levels=3, seed=4083, pal_bot="basalt_dk", pal_mid="basalt", pal_top="basalt_hi", ground_z=0.0
    )

    # 8-ribbed fluted cactus trunk (Z=0.10 to Z=2.08)
    u_x, v_y = Vector((1.0, 0.0, 0.0)), Vector((0.0, 1.0, 0.0))
    trunk_stations = [
        (0.10, 0.24, 0.18),
        (0.55, 0.26, 0.19),
        (1.15, 0.25, 0.18),
        (1.75, 0.23, 0.17),
        (2.08, 0.19, 0.14),
    ]
    trunk_rings = [fluted_ring(Vector((0.0, 0.0, z)), u_x, v_y, ro, ri, 8) for z, ro, ri in trunk_stations]
    p.loft(
        trunk_rings,
        lambda _k, i: "cactus_hi" if i % 2 == 0 else "cactus_dk",
        closed=True,
        cap_start="cactus_dk",
        cap_end="cactus",
    )

    # Right (+X) 6-ribbed fluted arm
    arm_r_pts = [
        (Vector((0.16, 0.0, 0.90)), 0.13, 0.10),
        (Vector((0.40, 0.0, 0.96)), 0.13, 0.10),
        (Vector((0.54, 0.0, 1.15)), 0.13, 0.10),
        (Vector((0.56, 0.0, 1.48)), 0.12, 0.09),
        (Vector((0.56, 0.0, 1.66)), 0.10, 0.08),
    ]
    arm_r_rings = []
    for idx, (pos, ro, ri) in enumerate(arm_r_pts):
        tan = (arm_r_pts[min(idx + 1, len(arm_r_pts) - 1)][0] - arm_r_pts[max(idx - 1, 0)][0]).normalized()
        u, v = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
        arm_r_rings.append(fluted_ring(pos, u, v, ro, ri, 6))
    p.loft(arm_r_rings, lambda _k, i: "cactus_hi" if i % 2 == 0 else "cactus_dk", closed=True, cap_start="cactus_dk", cap_end="cactus")

    # Left (-X) 6-ribbed fluted arm
    arm_l_pts = [
        (Vector((-0.16, 0.0, 0.68)), 0.12, 0.09),
        (Vector((-0.38, 0.0, 0.74)), 0.12, 0.09),
        (Vector((-0.50, 0.0, 0.94)), 0.12, 0.09),
        (Vector((-0.52, 0.0, 1.24)), 0.11, 0.08),
        (Vector((-0.52, 0.0, 1.38)), 0.09, 0.07),
    ]
    arm_l_rings = []
    for idx, (pos, ro, ri) in enumerate(arm_l_pts):
        tan = (arm_l_pts[min(idx + 1, len(arm_l_pts) - 1)][0] - arm_l_pts[max(idx - 1, 0)][0]).normalized()
        u, v = core.ortho_frame(tan, Vector((0.0, -1.0, 0.0)))
        arm_l_rings.append(fluted_ring(pos, u, v, ro, ri, 6))
    p.loft(arm_l_rings, lambda _k, i: "cactus" if i % 2 == 0 else "cactus_dk", closed=True, cap_start="cactus_dk", cap_end="cactus")

    # Small thorn clusters along the trunk and arm ribs
    for rib_i in (0, 2, 4, 6):
        th = 2.0 * math.pi * rib_i / 8.0
        dx, dy = math.cos(th), math.sin(th)
        for tz in (0.48, 1.05, 1.62):
            add_thorn(p, (dx * 0.24, dy * 0.24, tz), Vector((dx, dy, 0.22)), length=0.068, r=0.014)
    add_thorn(p, (0.56, -0.11, 1.35), Vector((0.3, -1.0, 0.2)), length=0.055, r=0.012)
    add_thorn(p, (-0.52, -0.10, 1.12), Vector((-0.3, -1.0, 0.2)), length=0.055, r=0.012)

    _finalize_faceted(p, mat, col, seed=408, jitter=0.03, shade_min=0.73)

    # Mesh 2: Glowing lava seams nestled inside basalt cracks + volcanic ember-flower crowns
    g = core.Part("CactusEmberGlow")
    add_beveled_beam(g, (-0.16, -0.36, 0.06), (0.04, -0.22, 0.17), 0.026, 0.020, 0.006, "lava")
    add_beveled_beam(g, (0.20, -0.32, 0.05), (0.12, -0.18, 0.16), 0.024, 0.018, 0.006, "ember")
    add_beveled_beam(g, (-0.24, 0.24, 0.06), (-0.08, 0.16, 0.17), 0.024, 0.018, 0.006, "lava")

    def add_ember_crown(cx: float, cy: float, cz: float, scale: float, n_petals: int) -> None:
        # Glowing central ember core
        g.octa((cx, cy, cz + 0.14 * scale), 0.12 * scale, 0.12 * scale, 0.18 * scale, "glow")
        # Multi-faceted glowing volcanic petals around core
        for i in range(n_petals):
            th = 2.0 * math.pi * i / n_petals
            dx, dy = math.cos(th), math.sin(th)
            b = Vector((cx + dx * 0.09 * scale, cy + dy * 0.09 * scale, cz))
            tip = Vector((cx + dx * 0.24 * scale, cy + dy * 0.24 * scale, cz + 0.26 * scale))
            g.cone(b, tip, (0.075 * scale, 0.045 * scale), "ember_hi" if i % 2 == 0 else "ember", segs=4)

    add_ember_crown(0.0, 0.0, 2.04, scale=1.05, n_petals=6)
    add_ember_crown(0.56, 0.0, 1.62, scale=0.62, n_petals=5)
    add_ember_crown(-0.52, 0.0, 1.34, scale=0.56, n_petals=5)

    _finalize_faceted(g, mat_glow, col, seed=409, jitter=0.02, shade_min=0.88)
    return inspect_and_export("cactus_ember", expected_meshes=2, target_z=1.20, ortho_scale=3.0)


# --------------------------------------------------------------------------------------
# 8. route_sign (~1.25m W x 1.65m H, ~400-800 tris, 1 mesh)
# --------------------------------------------------------------------------------------
def build_route_sign() -> tuple[np.ndarray, dict]:
    pal = {
        "stone_dk": "#525866",
        "stone": "#78808f",
        "wood_dk": "#59371d",
        "wood": "#8a5932",
        "wood_hi": "#ad7648",
        "roof": "#4f321e",
        "shingle": "#6e472b",
        "board": "#f4e6ca",
        "ink": "#6b4c35",
        "iron": "#3f4959",
        "lantern_glow": "#fde047",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_RouteSign", roughness=0.70, metallic=0.08)
    p = core.Part("RouteSign")

    # Stacked cobblestone base grounded at Z=0
    for ang_deg, dist, rx, ry, rz, pk in [
        (0.0, 0.16, 0.13, 0.11, 0.14, "stone"),
        (60.0, 0.17, 0.12, 0.11, 0.12, "stone_dk"),
        (120.0, 0.16, 0.13, 0.12, 0.15, "stone"),
        (180.0, 0.17, 0.12, 0.11, 0.13, "stone_dk"),
        (240.0, 0.16, 0.13, 0.11, 0.14, "stone"),
        (300.0, 0.17, 0.12, 0.10, 0.12, "stone_dk"),
    ]:
        a = math.radians(ang_deg)
        add_chiseled_rock(
            p, (math.cos(a) * dist, math.sin(a) * dist, 0.0), rx, ry, rz, segs=5, levels=2, seed=int(ang_deg) + 4100, pal_bot="stone_dk", pal_mid=pk, pal_top=pk, ground_z=0.0
        )

    # Sturdy beveled timber post + mortised cross-beam (extending +X for lantern) + knee braces
    add_beveled_beam(p, (0.0, 0.0, 0.02), (0.0, 0.0, 1.50), 0.095, 0.095, 0.02, "wood_dk")
    add_beveled_beam(p, (-0.54, 0.0, 1.38), (0.78, 0.0, 1.38), 0.050, 0.055, 0.014, "wood_dk")
    p.box((-0.20, -0.02, 0.92), 0.06, 0.06, 0.34, "wood", rot_euler=(0.0, 0.65, 0.0))
    p.box((0.20, -0.02, 0.92), 0.06, 0.06, 0.34, "wood", rot_euler=(0.0, -0.65, 0.0))

    # Main framed wooden signboard (facing -Y)
    p.box((0.0, -0.08, 1.22), 1.12, 0.08, 0.54, "wood_dk")
    p.box((0.0, -0.11, 1.22), 0.98, 0.05, 0.40, "board")
    # Carved wooden border rails around signboard
    p.box((0.0, -0.12, 1.46), 1.16, 0.06, 0.07, "wood")
    p.box((0.0, -0.12, 0.98), 1.16, 0.06, 0.07, "wood")
    p.box((-0.54, -0.12, 1.22), 0.07, 0.06, 0.44, "wood")
    p.box((0.54, -0.12, 1.22), 0.07, 0.06, 0.44, "wood")
    # Subtle carved text relief lines on parchment face
    p.box((-0.06, -0.14, 1.29), 0.72, 0.02, 0.035, "ink")
    p.box((-0.12, -0.14, 1.20), 0.58, 0.02, 0.030, "ink")
    p.box((0.04, -0.14, 1.12), 0.64, 0.02, 0.030, "ink")
    # Iron corner brackets & nail heads
    for sx in (-0.52, 0.52):
        for sz in (0.99, 1.45):
            p.box((sx, -0.145, sz), 0.09, 0.03, 0.07, "iron")
            p.cone((sx * 0.96, -0.16, sz), (sx * 0.96, -0.18, sz), 0.018, "iron", segs=4)

    # Pitched shingled mini-roof cap over signboard
    p.box((0.0, -0.14, 1.56), 1.26, 0.24, 0.06, "roof", rot_euler=(0.45, 0.0, 0.0))
    p.box((0.0, 0.04, 1.56), 1.26, 0.24, 0.06, "shingle", rot_euler=(-0.45, 0.0, 0.0))
    p.box((0.0, -0.05, 1.63), 1.28, 0.09, 0.06, "wood_hi")

    # Dual angled directional arrow planks underneath
    # Arrow 1 pointing +X
    p.box((0.14, -0.07, 0.78), 0.68, 0.07, 0.16, "wood_hi", rot_euler=(0.0, -0.04, 0.06))
    p.cone((0.48, -0.07, 0.79), (0.64, -0.05, 0.80), (0.04, 0.11), "wood_hi", segs=4)
    p.cone((0.0, -0.11, 0.78), (0.0, -0.13, 0.78), 0.018, "iron", segs=4)
    # Arrow 2 pointing -X
    p.box((-0.14, 0.06, 0.56), 0.64, 0.07, 0.15, "wood", rot_euler=(0.0, 0.05, -0.08))
    p.cone((-0.46, 0.06, 0.57), (-0.61, 0.03, 0.58), (0.04, 0.10), "wood", segs=4)

    # Small hanging iron trail lantern suspended from the right (+X) cross-beam extension
    p.box((0.72, -0.02, 1.38), 0.07, 0.07, 0.09, "iron")
    p.box((0.72, -0.02, 1.29), 0.025, 0.025, 0.11, "iron")
    p.cone((0.72, -0.02, 1.18), (0.72, -0.02, 1.25), 0.095, "iron", segs=6, r_tip=0.03)
    p.cone((0.72, -0.02, 1.03), (0.72, -0.02, 1.18), 0.068, "lantern_glow", segs=6, r_tip=0.078)
    p.cone((0.72, -0.02, 0.98), (0.72, -0.02, 1.03), 0.042, "iron", segs=6, r_tip=0.078)

    _finalize_faceted(p, mat, col, seed=410, jitter=0.028, shade_min=0.74)
    return inspect_and_export("route_sign", expected_meshes=1, target_z=0.84, ortho_scale=2.25)


# --------------------------------------------------------------------------------------
# 9. bridge (4.0m X x 2.4m Y x ~1.1m H, ~600-1,100 tris, 1 mesh)
# --------------------------------------------------------------------------------------
def build_bridge() -> tuple[np.ndarray, dict]:
    pal = {
        "stone_dk": "#58606e",
        "stone": "#7d8696",
        "stone_hi": "#a2abb8",
        "beam": "#543419",
        "post": "#6b4222",
        "post_hi": "#8a5a34",
        "plank_dk": "#754b27",
        "plank": "#a46d3d",
        "plank_hi": "#c08852",
        "iron": "#3f4959",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_Bridge", roughness=0.72, metallic=0.06)
    p = core.Part("Bridge")
    rng = random.Random(411)

    def arch_z(x: float) -> float:
        t = x / 1.95
        return 0.22 * max(0.0, 1.0 - t * t)

    # Stone abutment footing blocks at both ends (grounded at Z=0)
    for sx in (-1.90, 1.90):
        p.box((sx, 0.0, 0.08), 0.22, 2.38, 0.16, "stone_dk")
        for sy in (-1.08, 1.08):
            p.box((sx, sy, 0.20), 0.28, 0.24, 0.24, "stone")

    # 3 sturdy arched underside timber stringers (4 X-segments each)
    xs_arch = [-1.92, -0.64, 0.64, 1.92]
    for sy in (-0.98, 0.0, 0.98):
        rings = []
        for x in xs_arch:
            zc = arch_z(x) + 0.10
            rings.append(
                [
                    Vector((x, sy - 0.075, zc - 0.08)),
                    Vector((x, sy + 0.075, zc - 0.08)),
                    Vector((x, sy + 0.075, zc + 0.08)),
                    Vector((x, sy - 0.075, zc + 0.08)),
                ]
            )
        p.loft(rings, "beam", closed=True, cap_start="beam", cap_end="beam")

    # 14 slightly varied chamfered wooden deck planks with bolt accents
    n_planks = 14
    for i in range(n_planks):
        px = -1.78 + (3.56 * i / (n_planks - 1))
        pz = arch_z(px) + 0.21 + rng.uniform(-0.006, 0.006)
        slope = -0.22 * 2.0 * px / (1.95 * 1.95)
        tilt = -math.atan(slope)
        pk = "plank_hi" if i % 3 == 0 else ("plank_dk" if i % 3 == 2 else "plank")

        # 6-point chamfered plank cross-section lofted along Y
        pw = 0.115
        ph = 0.045
        ch = 0.015
        rot_y = Euler((0.0, tilt, rng.uniform(-0.015, 0.015)), "XYZ").to_matrix()
        sec_pts = [
            Vector((-pw, -ph)),
            Vector((pw, -ph)),
            Vector((pw, ph - ch)),
            Vector((pw - ch, ph)),
            Vector((-pw + ch, ph)),
            Vector((-pw, ph - ch)),
        ]
        c_pos = Vector((px, 0.0, pz))
        r_front = [c_pos + rot_y @ Vector((pt.x, -1.18, pt.y)) for pt in sec_pts]
        r_back = [c_pos + rot_y @ Vector((pt.x, 1.18, pt.y)) for pt in sec_pts]
        p.loft([r_front, r_back], pk, closed=True, cap_start=pk, cap_end=pk)

        # Iron bolt accents on every 3rd plank
        if i % 3 == 0:
            for sy in (-0.98, 0.98):
                bz = pz + ph + 0.002
                p.cone((px, sy, bz), (px, sy, bz + 0.024), 0.026, "iron", segs=4)

    # Turned/beveled railing posts with pyramid caps + continuous arched rails + diagonal X-bracing
    post_xs = [-1.72, -0.58, 0.58, 1.72]
    for sy in (-1.12, 1.12):
        for px in post_xs:
            zb = arch_z(px) + 0.04
            p.cone((px, sy, zb), (px, sy, zb + 0.72), 0.095, "post", segs=6, r_tip=0.078)
            p.cone((px, sy, zb + 0.72), (px, sy, zb + 0.88), 0.078, "post_hi", segs=6, r_tip=0.072)
            p.cone((px, sy, zb + 0.88), (px, sy, zb + 0.99), 0.088, "plank_hi", segs=4)

        # Double continuous arched handrails (top & mid)
        for z_off, hw, hh, pk in [(0.80, 0.052, 0.045, "plank_hi"), (0.48, 0.036, 0.032, "plank")]:
            rail_rings = []
            for px in post_xs:
                rz = arch_z(px) + 0.04 + z_off
                rail_rings.append(
                    [
                        Vector((px, sy - hw, rz - hh)),
                        Vector((px, sy + hw, rz - hh)),
                        Vector((px, sy + hw, rz + hh)),
                        Vector((px, sy - hw, rz + hh)),
                    ]
                )
            p.loft(rail_rings, pk, closed=True, cap_start=pk, cap_end=pk)

        # Diagonal X-bracing between posts (slim 4-sided timber struts)
        for x0, x1 in zip(post_xs[:-1], post_xs[1:]):
            z0_lo, z0_hi = arch_z(x0) + 0.24, arch_z(x0) + 0.74
            z1_lo, z1_hi = arch_z(x1) + 0.24, arch_z(x1) + 0.74
            for pa, pb in [
                ((x0, sy, z0_lo), (x1, sy, z1_hi)),
                ((x0, sy, z0_hi), (x1, sy, z1_lo)),
            ]:
                va, vb = Vector(pa), Vector(pb)
                mid = (va + vb) * 0.5
                ang_y = -math.atan2(vb.z - va.z, vb.x - va.x)
                p.box(mid, (vb - va).length, 0.042, 0.046, "beam", rot_euler=(0.0, ang_y, 0.0))

    _finalize_faceted(p, mat, col, seed=411, jitter=0.028, shade_min=0.74)
    return inspect_and_export("bridge", expected_meshes=1, target_z=0.55, ortho_scale=5.2, azim=38.0, elev=24.0)


# --------------------------------------------------------------------------------------
# 10. fence (3.0m X x ~1.25m H, ~300-600 tris, 1 mesh)
# --------------------------------------------------------------------------------------
def build_fence() -> tuple[np.ndarray, dict]:
    pal = {
        "stone_dk": "#565e6b",
        "stone": "#7d8594",
        "post_dk": "#59371d",
        "post": "#724725",
        "post_hi": "#915f38",
        "rail_dk": "#84552e",
        "rail": "#a87243",
        "rail_hi": "#c08955",
        "iron": "#3f4959",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_Fence", roughness=0.72, metallic=0.05)
    p = core.Part("Fence")

    # 3 beveled timber posts with stone ground collars & chamfered pyramid caps
    for px in (-1.30, 0.0, 1.30):
        # Stone ground collar grounded at Z=0
        p.cone((px, 0.0, 0.00), (px, 0.0, 0.16), 0.15, "stone_dk", segs=6, r_tip=0.11)
        # Beveled post shaft
        add_beveled_beam(p, (px, 0.0, 0.02), (px, 0.0, 0.96), 0.088, 0.088, 0.020, "post")
        add_beveled_beam(p, (px, 0.0, 0.96), (px, 0.0, 1.12), 0.072, 0.072, 0.016, "post_hi")
        p.cone((px, 0.0, 1.12), (px, 0.0, 1.25), 0.105, "post_hi", segs=4)

    # Mortised double horizontal rails (spanning full 3.00m width)
    for x0, x1, pk_lo, pk_hi in [
        (-1.50, -0.02, "rail_dk", "rail"),
        (0.02, 1.50, "rail", "rail_hi"),
    ]:
        add_beveled_beam(p, (x0, 0.0, 0.40), (x1, 0.0, 0.40), 0.042, 0.068, 0.012, pk_lo)
        add_beveled_beam(p, (x0, 0.0, 0.86), (x1, 0.0, 0.86), 0.042, 0.068, 0.012, pk_hi)

    # Decorative diagonal braces + vertical picket accents + iron bolt pins
    add_beveled_beam(p, (-1.26, 0.0, 0.42), (-0.04, 0.0, 0.84), 0.028, 0.036, 0.008, "post_dk")
    add_beveled_beam(p, (0.04, 0.0, 0.84), (1.26, 0.0, 0.42), 0.028, 0.036, 0.008, "post_dk")

    for px in (-0.65, 0.65):
        p.box((px, -0.035, 0.63), 0.09, 0.035, 0.62, "rail_hi")
        p.cone((px, -0.035, 0.94), (px, -0.035, 1.02), (0.045, 0.018), "rail_hi", segs=4)

    for px in (-1.30, 0.0, 1.30):
        for pz in (0.40, 0.86):
            p.cone((px, -0.088, pz), (px, -0.108, pz), 0.020, "iron", segs=4)

    _finalize_faceted(p, mat, col, seed=412, jitter=0.03, shade_min=0.74)
    return inspect_and_export("fence", expected_meshes=1, target_z=0.62, ortho_scale=3.6, azim=26.0, elev=16.0)


# --------------------------------------------------------------------------------------
# 11. item_orb (~0.55m H, ~450-750 tris, 2 meshes)
# --------------------------------------------------------------------------------------
def build_item_orb() -> tuple[np.ndarray, dict]:
    pal = {
        "metal_dk": "#1e293b",
        "metal": "#475569",
        "gold_dk": "#d97706",
        "gold": "#fbbf24",
        "white": "#f5f7fa",
        "white_sh": "#cbd5e1",
        "red": "#e12d39",
        "red_hi": "#f45560",
        "glow_seam": "#fef08a",
        "jewel": "#38bdf8",
    }
    col = core.reset_scene_state(pal)
    mat = core.make_palette_material("Mat_ItemOrb", roughness=0.35, metallic=0.14)
    mat_glow = make_glow_material("Mat_ItemOrbGlow", strength=0.95, roughness=0.22)

    p = core.Part("ItemOrb")
    r = 0.215
    cz = 0.295
    segs = 16

    # Stepped ornate dark-metal + golden pedestal ring grounded at Z=0
    ped_rings = [
        core.ellipse_ring(0.0, 0.0, 0.000, 0.275, 0.275, segs),
        core.ellipse_ring(0.0, 0.0, 0.042, 0.235, 0.235, segs),
        core.ellipse_ring(0.0, 0.0, 0.088, 0.185, 0.185, segs),
    ]
    p.loft(
        ped_rings,
        lambda k, _i: "metal_dk" if k == 0 else "gold",
        closed=True,
        cap_start="metal_dk",
        cap_end="gold_dk",
    )
    # 4 ornate golden cradle tabs gripping lower shell
    for ang_deg in (45.0, 135.0, 225.0, 315.0):
        a = math.radians(ang_deg)
        p.box((math.cos(a) * 0.185, math.sin(a) * 0.185, 0.115), 0.045, 0.045, 0.065, "gold", rot_euler=(0.0, 0.0, a))

    # 16-segment dual-tone white/red shell with recessed equatorial groove
    lo_rings = []
    for k in range(4):
        ang = -math.pi / 2 + (math.pi / 2 - 0.12) * (k / 3)
        rad = max(0.025, r * math.cos(ang))
        lo_rings.append(core.ellipse_ring(0.0, 0.0, cz + r * math.sin(ang), rad, rad, segs))
    p.loft(lo_rings, lambda k, _i: "white_sh" if k == 0 else "white", closed=True, cap_start="white_sh", cap_end="metal_dk")

    hi_rings = []
    for k in range(4):
        ang = 0.12 + (math.pi / 2 - 0.12) * (k / 3)
        rad = max(0.025, r * math.cos(ang))
        hi_rings.append(core.ellipse_ring(0.0, 0.0, cz + r * math.sin(ang), rad, rad, segs))
    p.loft(hi_rings, lambda k, _i: "red_hi" if k >= 1 else "red", closed=True, cap_start="metal_dk", cap_end="red_hi")

    # Recessed dark-metal equatorial collar (slightly inset so glowing seam peeks out)
    p.loft(
        [
            core.ellipse_ring(0.0, 0.0, cz - 0.024, r * 0.96, r * 0.96, segs),
            core.ellipse_ring(0.0, 0.0, cz + 0.024, r * 0.96, r * 0.96, segs),
        ],
        "metal_dk",
        closed=True,
        cap_start="metal_dk",
        cap_end="metal_dk",
    )

    # Front metallic clasp ring bezel (-Y)
    p.sphere((0.0, -r * 0.96, cz), 0.068, 0.028, 0.068, "metal_dk", segs=10, rings=3)
    p.sphere((0.0, -r * 0.99, cz), 0.056, 0.024, 0.056, "gold", segs=10, rings=3)

    # Top golden crown crest accent (~0.55m total height)
    p.cone((0.0, 0.0, cz + r - 0.01), (0.0, 0.0, cz + r + 0.045), 0.052, "gold", segs=6, r_tip=0.015)
    _finalize_faceted(p, mat, col, seed=413, jitter=0.015, shade_min=0.78)

    # Mesh 2: Emissive glowing jewel button, energy seam & crown gem
    g = core.Part("ItemOrbGlow")
    g.sphere((0.0, -r * 1.03, cz), 0.040, 0.026, 0.040, "jewel", segs=8, rings=3)
    g.loft(
        [
            core.ellipse_ring(0.0, 0.0, cz - 0.010, r * 1.005, r * 1.005, segs),
            core.ellipse_ring(0.0, 0.0, cz + 0.010, r * 1.005, r * 1.005, segs),
        ],
        "glow_seam",
        closed=True,
        cap_start="glow_seam",
        cap_end="glow_seam",
    )
    g.octa((0.0, -0.02, cz + r + 0.048), 0.024, 0.024, 0.028, "glow_seam")
    _finalize_faceted(g, mat_glow, col, seed=414, jitter=0.012, shade_min=0.92)

    return inspect_and_export("item_orb", expected_meshes=2, target_z=0.28, ortho_scale=0.80)


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(PROPS_OUT_DIR, exist_ok=True)
    builders = [
        build_tree_oak,
        build_tree_pine,
        build_pine_snow,
        build_tall_grass,
        build_rock_prop,
        build_crystal_pillar,
        build_cactus_ember,
        build_route_sign,
        build_bridge,
        build_fence,
        build_item_orb,
    ]
    tiles = []
    all_stats = []
    for fn in builders:
        tile, stats = fn()
        tiles.append(tile)
        all_stats.append(stats)

    # Pad 12th slot in 3x4 grid with matching backdrop
    blank_tile = np.full_like(tiles[0], 1.0)
    blank_tile[:, :, 0] = 0.92
    blank_tile[:, :, 1] = 0.94
    blank_tile[:, :, 2] = 0.97
    tiles.append(blank_tile)

    rows = [np.hstack(tiles[i : i + 4]) for i in range(0, 12, 4)]
    sheet_path = os.path.join(core.PREVIEW_DIR, "env_props_sheet.png")
    core._save_png(np.vstack(rows), sheet_path)

    print("\n=== ENV PROPS SUMMARY ===")
    for s in all_stats:
        print(f"  {s['id']:16s} | meshes={s['meshes']} | tris={s['tris']:4d} | {s['w']:.2f}W x {s['d']:.2f}D x {s['h']:.2f}H")
    print(f"Preview sheet saved: {sheet_path}")


if __name__ == "__main__":
    main()
