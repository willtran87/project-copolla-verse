"""Build and export the high-detail sculpted low-poly Player Trainer (`trainer.glb`) in Blender 5.1.

Height: ~1.58 m, grounded at Z = 0, facing -Y, centered on X = 0.
Features red-and-white 16-seg peaked cap with curved visor and crown button, layered hair,
Joe's exact 1024px unobstructed face, anatomical 6-ring teal adventure jacket with upturned collar,
open lapels, zipper accents, white tee, belted waist with gold buckle, contoured adventure backpack
with chest straps and brass clasps, sculpted hands, and multi-part sculpted sneakers.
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


def _add_sculpted_hand(body: core.Part, side: float, wrist_pos: tuple[float, float, float], skin_key: str) -> None:
    """Build a sculpted low-poly hand (palm + curled fingers + thumb) at wrist_pos."""
    wx, wy, wz = wrist_pos
    # Palm: tapered 3-ring flattened loft
    palm_rings = [
        core.ellipse_ring(wx, wy, wz, 0.019, 0.028, 8),
        core.ellipse_ring(wx + 0.002 * side, wy - 0.003, wz - 0.021, 0.020, 0.032, 8),
        core.ellipse_ring(wx + 0.001 * side, wy - 0.005, wz - 0.042, 0.017, 0.029, 8),
    ]
    body.loft(palm_rings, skin_key, cap_start=skin_key, cap_end=skin_key)

    # Curled finger block (tapered inward toward -X*side for natural relaxed curl)
    finger_rings = [
        core.ellipse_ring(wx + 0.001 * side, wy - 0.006, wz - 0.040, 0.016, 0.027, 8),
        core.ellipse_ring(wx - 0.005 * side, wy - 0.009, wz - 0.062, 0.014, 0.024, 8),
        core.ellipse_ring(wx - 0.014 * side, wy - 0.006, wz - 0.077, 0.010, 0.018, 8),
    ]
    body.loft(finger_rings, skin_key, cap_end=skin_key)

    # Sculpted thumb extending forward and slightly inward
    body.limb(
        [
            ((wx - 0.005 * side, wy - 0.022, wz - 0.015), 0.011, 0.011),
            ((wx - 0.012 * side, wy - 0.036, wz - 0.034), 0.009, 0.009),
            ((wx - 0.018 * side, wy - 0.040, wz - 0.049), 0.007, 0.007),
        ],
        skin_key,
        segs=6,
        cap_start=skin_key,
        cap_end=skin_key,
    )


def _add_backpack_strap(body: core.Part, side: float, torso_sec: core.Sec) -> None:
    """Build a twist-free contoured flat backpack strap arching cleanly over the shoulder."""
    def th(d_deg: float) -> float:
        ang = math.radians(d_deg)
        return -math.pi * 0.5 + ang if side > 0 else -math.pi * 0.5 - ang

    def surf(d_deg: float, z: float, grow: float = 0.004) -> tuple[Vector, Vector]:
        t_ang = th(d_deg)
        p = torso_sec.pt(t_ang, z, grow=grow)
        n = torso_sec.normal(t_ang, z)
        return p, n

    c1_p, c1_n = surf(44.0, 1.005, grow=0.0045)
    c2_p, c2_n = surf(44.0, 0.920, grow=0.0045)
    c3_p, c3_n = surf(64.0, 0.845, grow=0.0045)
    u_p, u_n = surf(92.0, 0.805, grow=0.0045)
    r_p, r_n = surf(130.0, 0.785, grow=0.0045)

    # Waypoints: (position, outward_normal, half_width, half_thick)
    waypoints = [
        (Vector((0.086 * side, 0.145, 1.035)), Vector((0.15 * side, 0.78, 0.60)).normalized(), 0.020, 0.0075),
        (Vector((0.112 * side, 0.080, 1.092)), Vector((0.22 * side, 0.44, 0.87)).normalized(), 0.021, 0.0085),
        (Vector((0.125 * side, 0.002, 1.108)), Vector((0.22 * side, 0.00, 0.97)).normalized(), 0.022, 0.0090),
        (Vector((0.130 * side, -0.076, 1.076)), Vector((0.30 * side, -0.56, 0.77)).normalized(), 0.021, 0.0085),
        (c1_p, c1_n, 0.020, 0.0080),
        (c2_p, c2_n, 0.019, 0.0075),
        (c3_p, c3_n, 0.018, 0.0070),
        (u_p, u_n, 0.016, 0.0065),
        (r_p, r_n, 0.016, 0.0065),
        (Vector((0.098 * side, 0.150, 0.778)), Vector((0.40 * side, 0.88, -0.25)).normalized(), 0.016, 0.0065),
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
        if n.length < 1e-5:
            n = Vector((side, -0.2, 0.8)).normalized()
        else:
            n.normalize()
        side_v = tan.cross(n).normalized()
        hw = max(0.006, sm_szs[i].x)
        ht = max(0.003, sm_szs[i].y)
        rings.append([pos + side_v * (hw * sw) + n * (ht * sh) for sw, sh in prof])

    body.loft(rings, "strap", closed=True, cap_start="strap", cap_end="strap")

    # Chest adjuster clasp & keeper loop aligned to the chest surface tangent
    rot_z = (math.pi * 0.5 - abs(th(44.0))) * side
    body.mat_kind = "metal"
    body.box(
        (c2_p.x + c2_n.x * 0.006, c2_p.y + c2_n.y * 0.006, 0.922),
        0.044,
        0.015,
        0.025,
        "buckle",
        rot_euler=(0.0, 0.0, rot_z),
    )
    body.mat_kind = None
    body.box(
        (c2_p.x + c2_n.x * 0.006, c2_p.y + c2_n.y * 0.006, 0.892),
        0.042,
        0.014,
        0.013,
        "strap",
        rot_euler=(0.0, 0.0, rot_z),
    )

    # Build-time clearance check (shoulder apex & upper chest outside torso_sec)
    apex_pt = waypoints[2][0]
    torso_top_z = torso_sec.z[-1] - ((abs(apex_pt.x) - torso_sec.col(torso_sec.z[-1], 1)) / max(1e-5, torso_sec.col(torso_sec.z[-2], 1) - torso_sec.col(torso_sec.z[-1], 1))) * (torso_sec.z[-1] - torso_sec.z[-2])
    chest_front = torso_sec.front_y(abs(c1_p.x), c1_p.z)
    print(
        f"[trainer strap side={side:+d}] apex_z={apex_pt.z:.4f} (torso_slope_z={torso_top_z:.4f}), "
        f"chest_y={c1_p.y:.4f} (torso_front_y={chest_front:.4f})"
    )


def _footprint_ring(cx: float, side: float, z: float, sx: float = 1.0, sy: float = 1.0, y_shift: float = 0.0, toe_z: float = 0.0, heel_z: float = 0.0, arch_z: float = 0.0):
    """Return a 12-point anatomical shoe footprint ring grounded around Z."""
    # Canonical local (dx, dy) around foot center (dy < 0 is toe, dy > 0 is heel)
    pts_2d = [
        (0.000, -0.138),   # 0: toe tip center
        (0.030, -0.128),   # 1: toe outer-left
        (0.048, -0.092),   # 2: ball left
        (0.046, -0.038),   # 3: mid-foot left
        (0.040, 0.012),    # 4: arch/quarter left
        (0.036, 0.050),    # 5: heel left
        (0.000, 0.064),    # 6: heel back center
        (-0.036, 0.050),   # 7: heel right
        (-0.038, 0.012),   # 8: arch/quarter right
        (-0.044, -0.038),  # 9: mid-foot right
        (-0.048, -0.092),  # 10: ball right
        (-0.030, -0.128),  # 11: toe outer-right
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
        else:
            dz += arch_z
        ring.append(Vector((x, y, z + dz)))
    # Ensure consistent CCW winding in XY regardless of `side`
    if side < 0:
        ring = [ring[0], *ring[:0:-1]]
    return ring


def _add_sculpted_sneaker(body: core.Part, side: float, cx: float, main_pal: str, accent_pal: str, white_pal: str, dark_pal: str) -> None:
    """Build a multi-part sculpted sneaker (beveled sole, toe cap, arched upper, heel counter, tongue, collar)."""
    # 1. Beveled white outsole & midsole (Z = 0.000 .. 0.030)
    sole_rings = [
        _footprint_ring(cx, side, 0.000, sx=0.96, sy=0.97),
        _footprint_ring(cx, side, 0.012, sx=1.04, sy=1.02, toe_z=0.004),
        _footprint_ring(cx, side, 0.028, sx=1.02, sy=1.00, toe_z=0.007),
    ]
    body.loft(sole_rings, white_pal, cap_start=dark_pal, cap_end=white_pal)

    # 2. Arched sneaker upper + rounded toe cap (Z = 0.027 .. 0.088)
    upper_r0 = _footprint_ring(cx, side, 0.027, sx=0.98, sy=0.98, toe_z=0.006)
    upper_r1 = [
        Vector((cx, -0.128, 0.048)),
        Vector((cx + 0.028 * side, -0.116, 0.048)),
        Vector((cx + 0.045 * side, -0.082, 0.054)),
        Vector((cx + 0.045 * side, -0.030, 0.072)),
        Vector((cx + 0.040 * side, 0.014, 0.072)),
        Vector((cx + 0.036 * side, 0.048, 0.068)),
        Vector((cx, 0.060, 0.068)),
        Vector((cx - 0.036 * side, 0.048, 0.068)),
        Vector((cx - 0.039 * side, 0.014, 0.072)),
        Vector((cx - 0.044 * side, -0.030, 0.072)),
        Vector((cx - 0.045 * side, -0.082, 0.054)),
        Vector((cx - 0.028 * side, -0.116, 0.048)),
    ]
    if side < 0:
        upper_r1 = [upper_r1[0], *upper_r1[:0:-1]]

    upper_r2 = [
        Vector((cx, -0.088, 0.064)),
        Vector((cx + 0.022 * side, -0.080, 0.064)),
        Vector((cx + 0.038 * side, -0.054, 0.072)),
        Vector((cx + 0.042 * side, -0.018, 0.088)),
        Vector((cx + 0.039 * side, 0.018, 0.090)),
        Vector((cx + 0.034 * side, 0.046, 0.092)),
        Vector((cx, 0.056, 0.094)),
        Vector((cx - 0.034 * side, 0.046, 0.092)),
        Vector((cx - 0.038 * side, 0.018, 0.090)),
        Vector((cx - 0.041 * side, -0.018, 0.088)),
        Vector((cx - 0.038 * side, -0.054, 0.072)),
        Vector((cx - 0.022 * side, -0.080, 0.064)),
    ]
    if side < 0:
        upper_r2 = [upper_r2[0], *upper_r2[:0:-1]]

    upper_r3 = core.ellipse_ring(cx, 0.006, 0.104, 0.046, 0.056, 12)

    def upper_pal(k: int, i: int) -> str:
        # White rubberized toe cap on lower front faces, white ankle collar rim at top
        if k == 0 and i in (0, 1, 10, 11):
            return white_pal
        if k == 2 and i in (4, 5, 6, 7):
            return accent_pal
        return main_pal

    body.loft([upper_r0, upper_r1, upper_r2, upper_r3], upper_pal, cap_end=dark_pal)

    # 3. Sculpted heel counter wrap around back
    heel_outer = []
    heel_inner = []
    for z_row, rad_s in ((0.030, 1.04), (0.062, 1.05), (0.086, 1.01)):
        o_pts = []
        i_pts = []
        for s_i in range(5):
            ang = math.radians(15 + 150 * s_i / 4)
            dx = math.cos(ang) * 0.043 * rad_s
            dy = 0.018 + math.sin(ang) * 0.048 * rad_s
            o_pts.append(Vector((cx + dx, dy, z_row)))
            i_pts.append(Vector((cx + dx * 0.86, dy - 0.006, z_row)))
        heel_outer.append(o_pts)
        heel_inner.append(i_pts)
    body.shell(heel_outer, heel_inner, accent_pal, dark_pal, accent_pal)

    # 4. Padded ankle collar ring
    collar_rings = [
        core.ellipse_ring(cx, 0.006, 0.096, 0.052, 0.062, 12),
        core.ellipse_ring(cx, 0.006, 0.116, 0.054, 0.064, 12),
        core.ellipse_ring(cx, 0.006, 0.122, 0.048, 0.058, 12),
    ]
    body.loft(collar_rings, lambda k, _i: white_pal if k == 0 else main_pal, cap_end=dark_pal)

    # 5. Sculpted tongue + 3 angled lace bars
    tongue_pts = [
        Vector((cx - 0.022, -0.058, 0.068)),
        Vector((cx + 0.022, -0.058, 0.068)),
        Vector((cx + 0.024, -0.036, 0.122)),
        Vector((cx - 0.024, -0.036, 0.122)),
    ]
    body.plate(tongue_pts, Vector((0.0, 0.012, -0.004)), main_pal, white_pal)
    for l_i in range(3):
        t = l_i / 2.0
        ly = -0.076 + 0.022 * t
        lz = 0.064 + 0.022 * t
        w = 0.026 - 0.002 * t
        lace_pts = [
            Vector((cx - w, ly - 0.004, lz)),
            Vector((cx + w, ly - 0.004, lz)),
            Vector((cx + w, ly + 0.005, lz + 0.006)),
            Vector((cx - w, ly + 0.005, lz + 0.006)),
        ]
        body.plate(lace_pts, Vector((0.0, 0.005, -0.005)), white_pal)


def build_trainer():
    pal = {
        "skin": joe_face.JOE_SKIN_HEX,
        "hair": "#252028",
        "hair_dk": "#18141c",
        "cap_red": "#e12d39",
        "cap_dk": "#b81d28",
        "cap_white": "#f5f7fa",
        "jacket": "#1e888d",
        "jacket_dk": "#135f63",
        "jacket_hi": "#2aa6ac",
        "tee": "#f2f4f8",
        "zipper": "#cbd5e1",
        "buckle": "#f59e0b",
        "strap": "#4a2c16",
        "pack": "#8d5b34",
        "pack_dk": "#633d20",
        "pants": "#2c3d59",
        "pants_dk": "#1e2a3f",
        "shoe_red": "#d92b3a",
        "shoe_dk": "#9b1c28",
        "shoe_white": "#f1f3f5",
    }
    tags = [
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
    col = core.reset_scene_state(pal, tags)
    mat_pal = core.make_pbr_materials("Mat_Trainer")
    face_img = joe_face.build_face_texture(size=1024)
    mat_face = core.make_face_material(face_img, "Mat_Trainer_Face")

    # Head with Joe's exact 1024px unobstructed face
    head_c = (0.0, 0.0, 1.35)
    head_s = (1.06, 1.00, 1.04)
    head_part, uv_fn = joe_face.build_joe_head_part("Trainer_Head", head_c, head_s, include_ears=True, bone_tag="head")
    core.finalize(head_part, mat_face, col, seed=7, uv_fn=uv_fn, jitter=0.012, shade_min=0.86, base_override="#ffffff")

    body = core.Part("Trainer_Body")

    # ------------------------------------------------------------------
    # Cap (16-seg crown + curved visor + white front panel + button) & Hair
    # ------------------------------------------------------------------
    body.tag = "head"
    cap_sec = core.Sec(
        [
            (1.452, 0.012, 0.184, 0.160, 0.194),
            (1.505, 0.012, 0.190, 0.166, 0.200),
            (1.568, 0.012, 0.180, 0.158, 0.190),
            (1.622, 0.012, 0.146, 0.130, 0.154),
            (1.662, 0.012, 0.082, 0.074, 0.088),
        ],
        pf=0.90,
        pb=0.96,
    )
    cap_rings = [cap_sec.ring(z, 16) for z in cap_sec.z]
    body.loft(
        cap_rings,
        lambda k, i: "cap_white" if (k in (0, 1) and i in (0, 1, 14, 15)) else ("cap_dk" if k == 0 else "cap_red"),
        cap_start="hair",
        cap_end="cap_red",
    )
    # Stitched crown button on top of cap
    body.sphere((0.0, 0.012, 1.666), 0.018, 0.018, 0.009, "cap_white", segs=8, rings=4)

    # Curved contoured visor (cleanly above Joe's brows at z~1.403, angled upward)
    v_cols = 9
    v_rows = 3
    v_top = []
    v_bot = []
    for r in range(v_rows):
        t = r / (v_rows - 1)  # 0=crown rim, 1=bill tip
        row_top = []
        row_bot = []
        for c in range(v_cols):
            u = -1.0 + 2.0 * c / (v_cols - 1)
            ang = u * math.radians(66)
            reach = 0.152 + 0.145 * t * (1.0 - 0.16 * u * u)
            x = math.sin(ang) * reach * (1.0 - 0.12 * t)
            y = 0.012 - math.cos(ang) * reach
            # Slight center arch higher than sides, and slight upward rake toward tip
            arch_z = 1.466 - 0.014 * (u * u) + 0.008 * t
            thick = 0.015 - 0.004 * t
            row_top.append(Vector((x, y, arch_z + thick)))
            row_bot.append(Vector((x, y, arch_z)))
        v_top.append(row_top)
        v_bot.append(row_bot)
    body.shell(v_top, v_bot, "cap_red", "cap_dk", "cap_dk")

    # Full sculpted wrap-around hair (covers sides behind temples and nape cleanly, zero brow overlap)
    hair_sec = core.Sec(
        [
            (1.245, 0.055, 0.132, 0.080, 0.125),
            (1.335, 0.032, 0.168, 0.105, 0.154),
            (1.410, 0.022, 0.178, 0.115, 0.172),
            (1.462, 0.016, 0.180, 0.120, 0.182),
        ]
    )
    # Half-ring around back & sides (theta from -15 deg around +90 back to +195 deg)
    hair_rings = [hair_sec.ring(z, 11, a0=math.radians(-18), a1=math.radians(198)) for z in hair_sec.z]
    vr_hair = [[body.vert(p) for p in r] for r in hair_rings]
    body.skin(vr_hair, lambda k, _i: "hair_dk" if k == 0 else "hair", closed=False)
    # Cap bottom of back hair cleanly
    body.face(vr_hair[0][::-1], "hair_dk")
    # Layered nape hair tufts
    for ox, tx, tz in ((-0.075, -0.095, 1.215), (0.0, 0.0, 1.200), (0.075, 0.095, 1.215)):
        body.cone((ox, 0.145, 1.285), (tx, 0.165, tz), 0.036, "hair_dk", segs=5)
    # Sculpted sideburn hair layers in front of ears
    for side in (1, -1):
        body.lock(
            [
                Vector((0.155 * side, -0.022, 1.454)),
                Vector((0.164 * side, -0.030, 1.415)),
                Vector((0.158 * side, -0.026, 1.368)),
            ],
            width=0.036,
            thick=0.016,
            center=Vector((0.0, 0.0, 1.40)),
            pal="hair",
            samples=2,
            root=0.80,
            tip_pow=1.4,
        )

    # ------------------------------------------------------------------
    # Neck & White Tee Crew-Neck Collar
    # ------------------------------------------------------------------
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.075), 0.058, 0.054), ((0.0, 0.0, 1.20), 0.048, 0.046)], "skin", segs=10)
    tee_neck_rings = [
        core.ellipse_ring(0.0, 0.002, 1.088, 0.072, 0.066, 12),
        core.ellipse_ring(0.0, 0.002, 1.112, 0.064, 0.060, 12),
    ]
    body.loft(tee_neck_rings, "tee", cap_end="tee")

    # ------------------------------------------------------------------
    # Anatomical 6-ring segs=16 Torso + Collar + Lapels + Zippers + Belt + Pelvis
    # ------------------------------------------------------------------
    torso_sec = core.Sec(
        [
            (0.700, 0.002, 0.160, 0.114, 0.122),
            (0.790, 0.002, 0.148, 0.106, 0.114),
            (0.900, 0.000, 0.168, 0.124, 0.128),
            (0.990, -0.002, 0.184, 0.132, 0.134),
            (1.055, 0.000, 0.180, 0.118, 0.124),
            (1.105, 0.004, 0.116, 0.088, 0.092),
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
            if i in (0, 15) or (k >= 3 and i in (1, 14)):
                pal_k = "tee"
            elif k == 4 and i in (3, 4, 5, 10, 11, 12):
                pal_k = "jacket_hi"  # Shoulder seam yoke highlight
            elif k == 0:
                pal_k = "jacket_dk"
            else:
                pal_k = "jacket"
            body.face((a[i], a[j], b[j], b[i]), pal_k)
    body.face(t_rings[0][::-1], "jacket_dk")
    body.face(t_rings[-1], "tee")

    # Dark-teal jacket hem band around sides/back just above the hip belt
    body.tag = "hips"
    hem_rings = [
        torso_sec.ring(0.715, 13, grow=0.005, a0=math.radians(-62), a1=math.radians(242)),
        torso_sec.ring(0.752, 13, grow=0.004, a0=math.radians(-62), a1=math.radians(242)),
    ]
    body.loft(hem_rings, "jacket_dk", closed=False)

    # Folded upturned jacket collar hugging torso top (open front U-wrap)
    body.tag = "chest"
    c_out = []
    c_in = []
    for rz, rx, ry in ((1.095, 0.098, 0.086), (1.145, 0.112, 0.098)):
        row_o = []
        row_i = []
        for s_i in range(9):
            ang = math.radians(-48 + 276 * s_i / 8)
            row_o.append(Vector((math.cos(ang) * rx, 0.008 + math.sin(ang) * ry, rz)))
            row_i.append(Vector((math.cos(ang) * (rx - 0.016), 0.008 + math.sin(ang) * (ry - 0.014), rz)))
        c_out.append(row_o)
        c_in.append(row_i)
    body.shell(c_out, c_in, "jacket_dk", "jacket", "jacket_hi")

    # Open front lapels (kept strictly within |x| <= 0.095 to clear shoulder straps) + metallic zippers + welt pockets
    for side in (1, -1):
        lapel_pts = [
            Vector((0.042 * side, torso_sec.front_y(0.042, 0.960) - 0.002, 0.960)),
            Vector((0.068 * side, torso_sec.front_y(0.068, 0.985) - 0.004, 0.985)),
            Vector((0.095 * side, torso_sec.front_y(0.095, 1.092) - 0.003, 1.092)),
            Vector((0.062 * side, torso_sec.front_y(0.062, 1.102) - 0.002, 1.102)),
        ]
        body.plate(lapel_pts, Vector((0.0, -0.012, 0.0)), "jacket_hi", "jacket_dk")

        body.tag = "spine"
        body.mat_kind = "metal"
        zip_pts = [
            Vector((0.036 * side, torso_sec.front_y(0.036, 0.735) - 0.002, 0.735)),
            Vector((0.047 * side, torso_sec.front_y(0.047, 0.735) - 0.002, 0.735)),
            Vector((0.052 * side, torso_sec.front_y(0.052, 0.960) - 0.002, 0.960)),
            Vector((0.041 * side, torso_sec.front_y(0.041, 0.960) - 0.002, 0.960)),
        ]
        body.plate(zip_pts, Vector((0.0, -0.007, 0.0)), "zipper")
        body.mat_kind = None

        pock_pts = [
            Vector((0.072 * side, torso_sec.front_y(0.072, 0.775) - 0.002, 0.775)),
            Vector((0.132 * side, torso_sec.front_y(0.132, 0.785) - 0.002, 0.785)),
            Vector((0.136 * side, torso_sec.front_y(0.136, 0.850) - 0.002, 0.850)),
            Vector((0.075 * side, torso_sec.front_y(0.075, 0.842) - 0.002, 0.842)),
        ]
        body.plate(pock_pts, Vector((0.0, -0.010, 0.0)), "jacket_dk")
        body.mat_kind = "metal"
        body.box((0.092 * side, torso_sec.front_y(0.092, 0.838) - 0.010, 0.838), 0.020, 0.009, 0.009, "zipper")
        body.mat_kind = None
        body.tag = "chest"

    # Sculpted Pelvis bridging waist into thighs + True Pants Waist Belt & Gold Buckle
    body.tag = "hips"
    pelvis_sec = core.Sec(
        [
            (0.605, 0.002, 0.072, 0.068, 0.074),
            (0.640, 0.002, 0.146, 0.098, 0.108),
            (0.680, 0.002, 0.156, 0.108, 0.116),
            (0.718, 0.002, 0.158, 0.112, 0.120),
        ],
        pf=0.86,
        pb=0.90,
    )
    body.loft([pelvis_sec.ring(z, 16) for z in pelvis_sec.z], "pants", cap_start="pants_dk", cap_end="pants")

    belt_rings = [
        pelvis_sec.ring(0.695, 16, grow=0.008),
        pelvis_sec.ring(0.735, 16, grow=0.008, zout=0.735),
    ]
    body.loft(belt_rings, "strap", cap_start="strap", cap_end="strap")
    body.mat_kind = "metal"
    body.box((0.0, -0.118, 0.715), 0.054, 0.018, 0.044, "buckle")
    body.mat_kind = None
    body.box((0.0, -0.122, 0.715), 0.024, 0.015, 0.022, "strap")

    # ------------------------------------------------------------------
    # Snug Adventure Backpack + Over-Shoulder Straps + Brass Clasps
    # ------------------------------------------------------------------
    body.tag = "pack"
    pack_sec = core.Sec(
        [
            (0.755, 0.174, 0.106, 0.068, 0.068),
            (0.835, 0.184, 0.124, 0.078, 0.082),
            (0.950, 0.184, 0.122, 0.076, 0.080),
            (1.032, 0.176, 0.102, 0.064, 0.068),
            (1.065, 0.170, 0.068, 0.044, 0.048),
        ],
        pf=0.80,
        pb=0.82,
    )
    pack_rings = [pack_sec.ring(z, 12) for z in pack_sec.z]
    body.loft(pack_rings, "pack", cap_start="pack_dk", cap_end="pack_dk")

    # Top grab-handle loop
    body.limb(
        [
            ((-0.036, 0.168, 1.058), 0.008, 0.008),
            ((-0.024, 0.170, 1.084), 0.008, 0.008),
            ((0.024, 0.170, 1.084), 0.008, 0.008),
            ((0.036, 0.168, 1.058), 0.008, 0.008),
        ],
        "strap",
        segs=6,
        cap_start="strap",
        cap_end="strap",
        up_hint=Vector((0.0, 0.0, 1.0)),
    )

    # Rounded upper flap arching over top & down back face
    flap_sec = core.Sec(
        [
            (0.960, 0.200, 0.116, 0.072, 0.082),
            (1.025, 0.190, 0.118, 0.074, 0.082),
            (1.068, 0.174, 0.088, 0.056, 0.062),
            (1.080, 0.166, 0.048, 0.032, 0.036),
        ],
        pf=0.82,
        pb=0.84,
    )
    flap_rings = [flap_sec.ring(z, 12) for z in flap_sec.z]
    body.loft(flap_rings, "pack_dk", cap_start="pack_dk", cap_end="pack_dk")

    # Contoured lower rear pouch + metallic zipper
    pouch_sec = core.Sec(
        [
            (0.768, 0.254, 0.076, 0.032, 0.034),
            (0.815, 0.258, 0.084, 0.038, 0.038),
            (0.868, 0.256, 0.078, 0.034, 0.034),
        ],
        pf=0.82,
        pb=0.82,
    )
    body.loft([pouch_sec.ring(z, 10) for z in pouch_sec.z], "pack_dk", cap_start="pack_dk", cap_end="pack_dk")
    body.mat_kind = "metal"
    body.box((0.0, 0.289, 0.855), 0.115, 0.012, 0.012, "zipper")
    body.mat_kind = None

    # Dual side utility pockets
    for side in (1, -1):
        body.limb(
            [
                ((0.126 * side, 0.180, 0.785), 0.028, 0.036),
                ((0.130 * side, 0.180, 0.855), 0.030, 0.038),
                ((0.126 * side, 0.180, 0.885), 0.024, 0.030),
            ],
            "pack_dk",
            segs=8,
            cap_start="pack_dk",
            cap_end="pack",
        )

    # Vertical flap straps & brass buckle clasps
    for side in (1, -1):
        strap_pts = [
            Vector((0.062 * side, 0.262, 0.90)),
            Vector((0.072 * side, 0.262, 0.90)),
            Vector((0.072 * side, 0.252, 1.032)),
            Vector((0.062 * side, 0.252, 1.032)),
        ]
        body.plate(strap_pts, Vector((0.0, 0.014, 0.0)), "strap")
        body.mat_kind = "metal"
        body.box((0.067 * side, 0.269, 0.955), 0.026, 0.016, 0.024, "buckle")
        body.mat_kind = None

    # Twist-free contoured shoulder straps wrapping cleanly OVER shoulders, down chest, and under arms
    for side in (1, -1):
        _add_backpack_strap(body, side, torso_sec)

    # ------------------------------------------------------------------
    # Natural Relaxed Arms (segs=12, cohesive jacket sleeves, folded cuffs, sculpted hands)
    # ------------------------------------------------------------------
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        body.sphere((0.184 * side, 0.002, 1.036), 0.054, 0.056, 0.052, "jacket_hi", segs=12, rings=5)
        body.limb(
            [
                ((0.184 * side, 0.002, 1.036), 0.053, 0.054),
                ((0.212 * side, 0.002, 0.955), 0.046, 0.048),
                ((0.228 * side, 0.002, 0.875), 0.042, 0.044),
            ],
            "jacket",
            segs=12,
            cap_start="jacket",
            cap_end="jacket",
        )
        body.tag = tag_f
        body.limb(
            [
                ((0.228 * side, 0.002, 0.875), 0.043, 0.044),
                ((0.238 * side, -0.010, 0.800), 0.040, 0.042),
                ((0.244 * side, -0.024, 0.728), 0.035, 0.036),
            ],
            "jacket",
            segs=12,
            cap_start="jacket",
            cap_end="jacket",
        )
        # Folded sleeve cuff ring
        body.limb(
            [
                ((0.243 * side, -0.021, 0.738), 0.040, 0.041),
                ((0.245 * side, -0.025, 0.715), 0.039, 0.040),
            ],
            "jacket_dk",
            segs=12,
            cap_start="jacket_hi",
            cap_end="jacket_dk",
        )
        # Wrist skin & sculpted hand
        body.limb(
            [
                ((0.244 * side, -0.024, 0.722), 0.024, 0.026),
                ((0.245 * side, -0.024, 0.706), 0.021, 0.024),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        _add_sculpted_hand(body, side, (0.245 * side, -0.024, 0.708), "skin")

    # ------------------------------------------------------------------
    # Cohesive Denim Legs (segs=12, tapered thighs & calves, pant cuffs, sculpted sneakers)
    # ------------------------------------------------------------------
    for side, tag_l, tag_s, tag_ft in ((1, "leg_l", "shin_l", "foot_l"), (-1, "leg_r", "shin_r", "foot_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.088 * side, 0.002, 0.680), 0.074, 0.080),
                ((0.096 * side, -0.004, 0.540), 0.068, 0.074),
                ((0.098 * side, -0.002, 0.400), 0.060, 0.064),
            ],
            "pants",
            segs=12,
            cap_start="pants",
            cap_end="pants",
        )

        body.tag = tag_s
        body.limb(
            [
                ((0.098 * side, -0.002, 0.400), 0.059, 0.063),
                ((0.098 * side, 0.010, 0.305), 0.058, 0.065),
                ((0.098 * side, 0.004, 0.122), 0.047, 0.051),
            ],
            "pants",
            segs=12,
            cap_start="pants",
            cap_end="pants_dk",
        )
        # Folded denim ankle cuff
        body.limb(
            [
                ((0.098 * side, 0.004, 0.148), 0.054, 0.058),
                ((0.098 * side, 0.004, 0.114), 0.053, 0.057),
            ],
            "pants_dk",
            segs=12,
            cap_start="pants",
            cap_end="pants_dk",
        )
        # Multi-part sculpted sneaker (tagged per foot)
        body.tag = tag_ft
        _add_sculpted_sneaker(body, side, 0.098 * side, "shoe_red", "shoe_dk", "shoe_white", "shoe_dk")

    core.finalize(body, mat_pal, col, seed=77, jitter=0.022, shade_min=0.76, faceted=True)

    bones = [
        ("Hips", None, (0.0, 0.0, 0.68), (0.0, 0.0, 0.82)),
        ("Spine", "Hips", (0.0, 0.0, 0.82), (0.0, 0.0, 0.96)),
        ("Chest", "Spine", (0.0, 0.0, 0.96), (0.0, 0.0, 1.10)),
        ("Head", "Chest", (0.0, 0.0, 1.12), (0.0, 0.0, 1.62)),
        ("Arm.L", "Chest", (0.180, 0.002, 1.036), (0.228, 0.002, 0.875)),
        ("Forearm.L", "Arm.L", (0.228, 0.002, 0.875), (0.245, -0.024, 0.675)),
        ("Arm.R", "Chest", (-0.180, 0.002, 1.036), (-0.228, 0.002, 0.875)),
        ("Forearm.R", "Arm.R", (-0.228, 0.002, 0.875), (-0.245, -0.024, 0.675)),
        ("Leg.L", "Hips", (0.092, 0.0, 0.680), (0.098, -0.002, 0.400)),
        ("Shin.L", "Leg.L", (0.098, -0.002, 0.400), (0.098, 0.004, 0.085)),
        ("Foot.L", "Shin.L", (0.098, 0.004, 0.085), (0.098, -0.115, 0.030)),
        ("Leg.R", "Hips", (-0.092, 0.0, 0.680), (-0.098, -0.002, 0.400)),
        ("Shin.R", "Leg.R", (-0.098, -0.002, 0.400), (-0.098, 0.004, 0.085)),
        ("Foot.R", "Shin.R", (-0.098, 0.004, 0.085), (-0.098, -0.115, 0.030)),
    ]
    arm = core.build_armature_from_spec("Trainer", bones, col)

    def _torso_w(co: Vector) -> dict[str, float]:
        t_hs = core.smooth(0.71, 0.84, co.z)
        t_sc = core.smooth(0.84, 0.98, co.z)
        w_h = 1.0 - t_hs
        w_s = t_hs * (1.0 - t_sc)
        w_c = t_sc
        return {"Hips": w_h, "Spine": w_s, "Chest": w_c}

    def _pack_w(co: Vector) -> dict[str, float]:
        # Keep the backpack shell rigid on Chest while blending lower front/side strap smoothly with torso
        if co.y >= 0.145 or co.z >= 0.98:
            return {"Chest": 1.0}
        b_pack = max(core.smooth(0.11, 0.15, co.y), core.smooth(0.88, 0.98, co.z))
        tw = _torso_w(co)
        return {
            "Hips": tw["Hips"] * (1.0 - b_pack),
            "Spine": tw["Spine"] * (1.0 - b_pack),
            "Chest": tw["Chest"] * (1.0 - b_pack) + b_pack,
        }

    def _arm_w(side_sign: float, up_b: str, low_b: str):
        def _w(co: Vector) -> dict[str, float]:
            ax = abs(co.x)
            if ax < 0.200:
                s = core.smooth(0.155, 0.200, ax)
                return {"Chest": 1.0 - s, up_b: s}
            e = core.smooth(0.905, 0.845, co.z)
            return {up_b: 1.0 - e, low_b: e}
        return _w

    def _leg_w(th_b: str, sh_b: str, ft_b: str):
        def _w(co: Vector) -> dict[str, float]:
            if co.z > 0.62:
                h = core.smooth(0.70, 0.63, co.z)
                return {"Hips": 1.0 - h, th_b: h}
            if co.z >= 0.30:
                k = core.smooth(0.435, 0.365, co.z)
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
            "arm_l": _arm_w(1.0, "Arm.L", "Forearm.L"),
            "forearm_l": _arm_w(1.0, "Arm.L", "Forearm.L"),
            "arm_r": _arm_w(-1.0, "Arm.R", "Forearm.R"),
            "forearm_r": _arm_w(-1.0, "Arm.R", "Forearm.R"),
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

    def idle(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        return (
            {
                "Hips": [((0, 0, 1), 2.0 * s), ((0, 1, 0), 1.4 * c)],
                "Spine": [((0, 0, 1), -1.6 * s), ((1, 0, 0), 1.0 * s)],
                "Chest": [((1, 0, 0), 2.2 * s), ((0, 0, 1), -1.2 * s)],
                "Head": [((0, 0, 1), 3.8 * c), ((1, 0, 0), -1.4 * s), ((0, 1, 0), 1.5 * s)],
                "Arm.L": [((0, 1, 0), -1.5 * s - 1.5), ((1, 0, 0), 2.0 * c)],
                "Forearm.L": [((1, 0, 0), -12.0 - 2.5 * s)],
                "Arm.R": [((0, 1, 0), 1.5 * s + 1.5), ((1, 0, 0), -2.0 * c)],
                "Forearm.R": [((1, 0, 0), -12.0 + 2.5 * s)],
                "Leg.L": [((0, 1, 0), 1.0 * c)],
                "Shin.L": [((1, 0, 0), 2.5)],
                "Foot.L": [((1, 0, 0), -2.5)],
                "Leg.R": [((0, 1, 0), -1.0 * c)],
                "Shin.R": [((1, 0, 0), 2.5)],
                "Foot.R": [((1, 0, 0), -2.5)],
            },
            (0.006 * c, 0.0, -0.002 * (1.0 - s2)),
        )

    def _walk_leg(p: float) -> tuple[float, float, float]:
        # p=0.00 heel-strike, p=0.25 mid-stance, p=0.50 toe-off, p=0.66 mid-swing
        thigh = -21.5 * math.cos(2 * math.pi * p) + 3.0 * math.sin(2 * math.pi * p)
        knee = 3.0 + 8.0 * _periodic_gauss(p, 0.14, 0.08) + 38.0 * _periodic_gauss(p, 0.66, 0.14)
        world_pitch = _periodic_interp(
            p,
            [(0.00, -12.0), (0.10, 0.0), (0.34, 0.0), (0.50, 24.0), (0.68, 8.0), (0.86, -4.0)],
        )
        foot_local = max(-38.0, min(28.0, world_pitch - (thigh + knee)))
        return thigh, knee, foot_local

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        th_l, kn_l, ft_l = _walk_leg(t)
        th_r, kn_r, ft_r = _walk_leg((t + 0.5) % 1.0)
        return (
            {
                "Hips": [((0, 0, 1), -5.5 * c), ((0, 1, 0), -3.5 * s)],
                "Spine": [((0, 0, 1), 5.0 * c), ((0, 1, 0), 3.0 * s)],
                "Chest": [((1, 0, 0), 3.5), ((0, 0, 1), 5.5 * c)],
                "Head": [((0, 0, 1), -4.5 * c), ((1, 0, 0), -2.5)],
                "Leg.L": [((1, 0, 0), th_l)],
                "Shin.L": [((1, 0, 0), kn_l)],
                "Foot.L": [((1, 0, 0), ft_l)],
                "Leg.R": [((1, 0, 0), th_r)],
                "Shin.R": [((1, 0, 0), kn_r)],
                "Foot.R": [((1, 0, 0), ft_r)],
                "Arm.L": [((1, 0, 0), 18.0 * c - 2.0), ((0, 1, 0), -2.0)],
                "Forearm.L": [((1, 0, 0), -17.0 + 9.0 * math.cos(2 * math.pi * t - 0.35))],
                "Arm.R": [((1, 0, 0), -18.0 * c - 2.0), ((0, 1, 0), 2.0)],
                "Forearm.R": [((1, 0, 0), -17.0 - 9.0 * math.cos(2 * math.pi * t - 0.35))],
            },
            (0.016 * s, 0.0, -0.007 - 0.017 * c2),
        )

    def _run_leg(p: float) -> tuple[float, float, float]:
        thigh = -35.0 * math.cos(2 * math.pi * p) + 4.0 * math.sin(2 * math.pi * p) - 3.0
        knee = 8.0 + 14.0 * _periodic_gauss(p, 0.14, 0.09) + 60.0 * _periodic_gauss(p, 0.65, 0.14)
        world_pitch = _periodic_interp(
            p,
            [(0.00, -14.0), (0.08, 0.0), (0.28, 2.0), (0.48, 30.0), (0.66, 6.0), (0.86, -6.0)],
        )
        foot_local = max(-45.0, min(32.0, world_pitch - (thigh + knee)))
        return thigh, knee, foot_local

    def run(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        th_l, kn_l, ft_l = _run_leg(t)
        th_r, kn_r, ft_r = _run_leg((t + 0.5) % 1.0)
        return (
            {
                "Hips": [((0, 0, 1), -8.5 * c), ((0, 1, 0), -4.5 * s)],
                "Spine": [((0, 0, 1), 8.0 * c), ((0, 1, 0), 3.5 * s), ((1, 0, 0), 5.0)],
                "Chest": [((1, 0, 0), 8.0), ((0, 0, 1), 8.5 * c)],
                "Head": [((0, 0, 1), -7.0 * c), ((1, 0, 0), -9.0)],
                "Leg.L": [((1, 0, 0), th_l)],
                "Shin.L": [((1, 0, 0), kn_l)],
                "Foot.L": [((1, 0, 0), ft_l)],
                "Leg.R": [((1, 0, 0), th_r)],
                "Shin.R": [((1, 0, 0), kn_r)],
                "Foot.R": [((1, 0, 0), ft_r)],
                "Arm.L": [((1, 0, 0), 30.0 * c - 8.0), ((0, 1, 0), -3.0)],
                "Forearm.L": [((1, 0, 0), -70.0 + 12.0 * math.cos(2 * math.pi * t - 0.30))],
                "Arm.R": [((1, 0, 0), -30.0 * c - 8.0), ((0, 1, 0), 3.0)],
                "Forearm.R": [((1, 0, 0), -70.0 - 12.0 * math.cos(2 * math.pi * t - 0.30))],
            },
            (0.014 * s, 0.0, -0.010 - 0.028 * c2),
        )

    def throw_clip(t):
        # Smooth athletic Pokeball wind-up (t=0..0.34), whip throw (t=0.34..0.60), follow-through (0.60..1.0)
        wind = math.sin(math.pi * min(1.0, max(0.0, t / 0.42)))
        whip = math.sin(math.pi * min(1.0, max(0.0, (t - 0.28) / 0.56)))
        follow = math.sin(math.pi * min(1.0, max(0.0, (t - 0.45) / 0.55)))
        th_l = -24.0 * whip + 8.0 * wind
        kn_l = 22.0 * whip
        th_r = 20.0 * whip - 8.0 * wind
        kn_r = 14.0 * wind + 8.0 * whip
        return (
            {
                "Hips": [((0, 0, 1), 14.0 * wind - 18.0 * whip), ((0, 1, 0), -3.5 * wind + 3.5 * follow)],
                "Spine": [((0, 0, 1), 14.0 * wind - 20.0 * whip), ((1, 0, 0), -8.0 * wind + 14.0 * follow)],
                "Chest": [((0, 0, 1), 16.0 * wind - 26.0 * whip), ((1, 0, 0), -6.0 * wind + 16.0 * follow)],
                "Head": [((0, 0, 1), -14.0 * wind + 18.0 * whip), ((1, 0, 0), -6.0 * follow)],
                "Arm.R": [
                    ((1, 0, 0), 92.0 * wind - 148.0 * whip),
                    ((0, 1, 0), 26.0 * wind - 14.0 * follow),
                    ((0, 0, 1), -16.0 * wind + 18.0 * whip),
                ],
                "Forearm.R": [((1, 0, 0), -64.0 * wind + 42.0 * follow)],
                "Arm.L": [((1, 0, 0), -32.0 * wind + 34.0 * whip), ((0, 1, 0), -14.0 * wind - 8.0 * follow)],
                "Forearm.L": [((1, 0, 0), -26.0 * wind - 16.0 * follow)],
                "Leg.L": [((1, 0, 0), th_l)],
                "Shin.L": [((1, 0, 0), kn_l)],
                "Foot.L": [((1, 0, 0), -(th_l + kn_l) * 0.85)],
                "Leg.R": [((1, 0, 0), th_r)],
                "Shin.R": [((1, 0, 0), kn_r)],
                "Foot.R": [((1, 0, 0), -(th_r + kn_r) * 0.65)],
            },
            (0.0, -0.085 * whip + 0.025 * wind, 0.014 * wind - 0.026 * whip),
        )

    def bike_idle(t):
        # Seated on the Miracle Cycle saddle: left foot resting on upper pedal, right foot steadying.
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        th_l = -52.0
        kn_l = 62.0
        th_r = -18.0
        kn_r = 24.0
        return (
            {
                "Hips": [((0, 1, 0), 2.5 + 0.8 * s), ((0, 0, 1), 1.0 * c)],
                "Spine": [((1, 0, 0), 8.0 + 1.2 * s), ((0, 1, 0), -1.5)],
                "Chest": [((1, 0, 0), 14.0 + 1.8 * s), ((0, 0, 1), -1.0 * c)],
                "Head": [((1, 0, 0), -12.0 - 1.5 * s), ((0, 0, 1), 2.2 * c)],
                "Arm.L": [((1, 0, 0), -58.0 + 1.2 * s), ((0, 1, 0), -8.0)],
                "Forearm.L": [((1, 0, 0), -24.0 - 1.5 * s)],
                "Arm.R": [((1, 0, 0), -58.0 + 1.2 * s), ((0, 1, 0), 8.0)],
                "Forearm.R": [((1, 0, 0), -24.0 - 1.5 * s)],
                "Leg.L": [((1, 0, 0), th_l), ((0, 1, 0), -6.0)],
                "Shin.L": [((1, 0, 0), kn_l)],
                "Foot.L": [((1, 0, 0), -(th_l + kn_l))],
                "Leg.R": [((1, 0, 0), th_r), ((0, 1, 0), 8.0)],
                "Shin.R": [((1, 0, 0), kn_r)],
                "Foot.R": [((1, 0, 0), -(th_r + kn_r))],
            },
            (0.0, 0.06, -0.105 + 0.004 * s),
        )

    def _bike_leg(p: float) -> tuple[float, float, float]:
        thigh = -46.0 - 24.0 * math.cos(2 * math.pi * p)
        knee = 58.0 + 30.0 * math.cos(2 * math.pi * p - 0.55)
        foot = -(thigh + knee) + 8.0 * math.sin(2 * math.pi * p)
        return thigh, knee, foot

    def bike_ride(t):
        s = math.sin(2 * math.pi * t)
        c2 = math.cos(4 * math.pi * t)
        th_l, kn_l, ft_l = _bike_leg(t)
        th_r, kn_r, ft_r = _bike_leg((t + 0.5) % 1.0)
        return (
            {
                "Hips": [((0, 0, 1), 3.5 * s), ((0, 1, 0), 3.0 * s)],
                "Spine": [((1, 0, 0), 10.0), ((0, 0, 1), -3.0 * s), ((0, 1, 0), -2.5 * s)],
                "Chest": [((1, 0, 0), 14.0), ((0, 0, 1), -3.0 * s)],
                "Head": [((1, 0, 0), -18.0), ((0, 0, 1), 2.5 * s)],
                "Arm.L": [((1, 0, 0), -62.0), ((0, 1, 0), -8.0), ((0, 0, 1), -2.0 * s)],
                "Forearm.L": [((1, 0, 0), -22.0 + 1.5 * s)],
                "Arm.R": [((1, 0, 0), -62.0), ((0, 1, 0), 8.0), ((0, 0, 1), -2.0 * s)],
                "Forearm.R": [((1, 0, 0), -22.0 - 1.5 * s)],
                "Leg.L": [((1, 0, 0), th_l), ((0, 1, 0), -5.0)],
                "Shin.L": [((1, 0, 0), kn_l)],
                "Foot.L": [((1, 0, 0), ft_l)],
                "Leg.R": [((1, 0, 0), th_r), ((0, 1, 0), 5.0)],
                "Shin.R": [((1, 0, 0), kn_r)],
                "Foot.R": [((1, 0, 0), ft_r)],
            },
            (0.008 * s, 0.055, -0.102 + 0.008 * c2),
        )

    def _lerp(a: float, b: float, u: float) -> float:
        return a + (b - a) * u

    def _smoothstep01(u: float) -> float:
        u = max(0.0, min(1.0, u))
        return u * u * (3.0 - 2.0 * u)

    def fish_cast(t):
        # t=0..0.38: wind back behind shoulder; 0.38..0.75: whip cast forward; 0.75..1.0: settle into FishHold neutral.
        if t < 0.38:
            u = _smoothstep01(t / 0.38)
            hips_z = _lerp(0.0, 16.0, u)
            spine_x = _lerp(2.0, -10.0, u)
            spine_z = _lerp(0.0, 14.0, u)
            chest_x = _lerp(2.0, -10.0, u)
            chest_z = _lerp(0.0, 18.0, u)
            head_x = _lerp(-2.0, 4.0, u)
            head_z = _lerp(0.0, -18.0, u)
            arm_r_x = _lerp(-10.0, -138.0, u)
            arm_r_y = _lerp(4.0, 22.0, u)
            arm_r_z = _lerp(0.0, -14.0, u)
            fore_r_x = _lerp(-14.0, -58.0, u)
            arm_l_x = _lerp(-10.0, -28.0, u)
            arm_l_y = _lerp(-4.0, -10.0, u)
            fore_l_x = _lerp(-18.0, -30.0, u)
            leg_x = _lerp(-4.0, -12.0, u)
            shin_x = _lerp(6.0, 18.0, u)
            hips_y = _lerp(0.0, 0.03, u)
            hips_dz = _lerp(0.0, -0.015, u)
        elif t < 0.75:
            u = _smoothstep01((t - 0.38) / 0.37)
            hips_z = _lerp(16.0, -10.0, u)
            spine_x = _lerp(-10.0, 10.0, u)
            spine_z = _lerp(14.0, -10.0, u)
            chest_x = _lerp(-10.0, 12.0, u)
            chest_z = _lerp(18.0, -14.0, u)
            head_x = _lerp(4.0, -8.0, u)
            head_z = _lerp(-18.0, 10.0, u)
            arm_r_x = _lerp(-138.0, -36.0, u)
            arm_r_y = _lerp(22.0, 4.0, u)
            arm_r_z = _lerp(-14.0, 6.0, u)
            fore_r_x = _lerp(-58.0, -18.0, u)
            arm_l_x = _lerp(-28.0, -38.0, u)
            arm_l_y = _lerp(-10.0, -16.0, u)
            fore_l_x = _lerp(-30.0, -52.0, u)
            leg_x = _lerp(-12.0, -14.0, u)
            shin_x = _lerp(18.0, 20.0, u)
            hips_y = _lerp(0.03, -0.035, u)
            hips_dz = _lerp(-0.015, -0.022, u)
        else:
            u = _smoothstep01((t - 0.75) / 0.25)
            hips_z = _lerp(-10.0, 0.0, u)
            spine_x = _lerp(10.0, 4.0, u)
            spine_z = _lerp(-10.0, 0.0, u)
            chest_x = _lerp(12.0, 5.0, u)
            chest_z = _lerp(-14.0, 0.0, u)
            head_x = _lerp(-8.0, -4.0, u)
            head_z = _lerp(10.0, 0.0, u)
            arm_r_x = _lerp(-36.0, -48.0, u)
            arm_r_y = _lerp(4.0, 6.0, u)
            arm_r_z = _lerp(6.0, 0.0, u)
            fore_r_x = _lerp(-18.0, -26.0, u)
            arm_l_x = _lerp(-38.0, -34.0, u)
            arm_l_y = _lerp(-16.0, -14.0, u)
            fore_l_x = _lerp(-52.0, -48.0, u)
            leg_x = _lerp(-14.0, -10.0, u)
            shin_x = _lerp(20.0, 14.0, u)
            hips_y = _lerp(-0.035, 0.0, u)
            hips_dz = _lerp(-0.022, -0.010, u)
        return (
            {
                "Hips": [((0, 0, 1), hips_z)],
                "Spine": [((1, 0, 0), spine_x), ((0, 0, 1), spine_z)],
                "Chest": [((1, 0, 0), chest_x), ((0, 0, 1), chest_z)],
                "Head": [((1, 0, 0), head_x), ((0, 0, 1), head_z)],
                "Arm.R": [((1, 0, 0), arm_r_x), ((0, 1, 0), arm_r_y), ((0, 0, 1), arm_r_z)],
                "Forearm.R": [((1, 0, 0), fore_r_x)],
                "Arm.L": [((1, 0, 0), arm_l_x), ((0, 1, 0), arm_l_y)],
                "Forearm.L": [((1, 0, 0), fore_l_x)],
                "Leg.L": [((1, 0, 0), leg_x)],
                "Shin.L": [((1, 0, 0), shin_x)],
                "Foot.L": [((1, 0, 0), -(leg_x + shin_x))],
                "Leg.R": [((1, 0, 0), leg_x)],
                "Shin.R": [((1, 0, 0), shin_x)],
                "Foot.R": [((1, 0, 0), -(leg_x + shin_x))],
            },
            (0.0, hips_y, hips_dz),
        )

    def fish_hold(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        leg_x = -10.0
        shin_x = 14.0
        return (
            {
                "Hips": [((0, 0, 1), 1.4 * s), ((0, 1, 0), 1.0 * c)],
                "Spine": [((1, 0, 0), 4.0 + 1.0 * s), ((0, 0, 1), -1.0 * s)],
                "Chest": [((1, 0, 0), 5.0 + 1.5 * s), ((0, 0, 1), -0.8 * s)],
                "Head": [((1, 0, 0), -4.0 - 1.2 * s), ((0, 0, 1), 2.0 * c)],
                "Arm.R": [((1, 0, 0), -48.0 + 3.5 * s), ((0, 1, 0), 6.0)],
                "Forearm.R": [((1, 0, 0), -26.0 + 2.5 * c)],
                "Arm.L": [((1, 0, 0), -34.0 + 1.5 * c), ((0, 1, 0), -14.0)],
                "Forearm.L": [((1, 0, 0), -48.0 + 3.0 * s)],
                "Leg.L": [((1, 0, 0), leg_x)],
                "Shin.L": [((1, 0, 0), shin_x)],
                "Foot.L": [((1, 0, 0), -(leg_x + shin_x))],
                "Leg.R": [((1, 0, 0), leg_x)],
                "Shin.R": [((1, 0, 0), shin_x)],
                "Foot.R": [((1, 0, 0), -(leg_x + shin_x))],
            },
            (0.004 * c, 0.0, -0.010 + 0.003 * s),
        )

    def fish_bite(t):
        # Energetic hook-set yank & rapid reel cranking
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        leg_x = -18.0
        shin_x = 28.0
        return (
            {
                "Hips": [((0, 0, 1), 5.0 * s), ((0, 1, 0), 2.0 * c)],
                "Spine": [((1, 0, 0), -10.0 - 6.0 * s), ((0, 0, 1), 4.0 * s)],
                "Chest": [((1, 0, 0), -8.0 - 8.0 * s), ((0, 0, 1), 4.5 * s)],
                "Head": [((1, 0, 0), 8.0 + 4.0 * s), ((0, 0, 1), -3.5 * s)],
                "Arm.R": [((1, 0, 0), -86.0 - 22.0 * s), ((0, 1, 0), 8.0 + 4.0 * c)],
                "Forearm.R": [((1, 0, 0), -44.0 - 14.0 * s)],
                "Arm.L": [((1, 0, 0), -42.0 + 10.0 * s), ((0, 1, 0), -16.0)],
                "Forearm.L": [((1, 0, 0), -58.0 + 14.0 * c)],
                "Leg.L": [((1, 0, 0), leg_x)],
                "Shin.L": [((1, 0, 0), shin_x)],
                "Foot.L": [((1, 0, 0), -(leg_x + shin_x))],
                "Leg.R": [((1, 0, 0), leg_x)],
                "Shin.R": [((1, 0, 0), shin_x)],
                "Foot.R": [((1, 0, 0), -(leg_x + shin_x))],
            },
            (0.008 * s, 0.025 + 0.015 * s, -0.028 + 0.008 * s2),
        )

    bpy.context.view_layer.update()
    total = sum(len(ob.data.polygons) for ob in core.OBJECTS)
    print(f"[trainer] {total} tris | {len(arm.data.bones)} bones")

    scene = bpy.context.scene
    scene.render.fps = core.FPS
    clips = []
    for cname, secs, fn in [
        ("Idle", 2.4, idle),
        ("Walk", 0.80, walk),
        ("Run", 0.56, run),
        ("Throw", 0.85, throw_clip),
        ("BikeIdle", 2.0, bike_idle),
        ("Bike", 0.64, bike_ride),
        ("FishCast", 0.68, fish_cast),
        ("FishHold", 2.0, fish_hold),
        ("FishBite", 0.52, fish_bite),
    ]:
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
