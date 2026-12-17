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
        core.ellipse_ring(wx, wy, wz, 0.020, 0.029, 8),
        core.ellipse_ring(wx + 0.002 * side, wy - 0.003, wz - 0.022, 0.021, 0.034, 8),
        core.ellipse_ring(wx + 0.001 * side, wy - 0.005, wz - 0.044, 0.018, 0.031, 8),
    ]
    body.loft(palm_rings, skin_key, cap_start=skin_key, cap_end=skin_key)

    # Curled finger block (tapered inward toward -X*side for natural relaxed curl)
    finger_rings = [
        core.ellipse_ring(wx + 0.001 * side, wy - 0.006, wz - 0.042, 0.017, 0.029, 8),
        core.ellipse_ring(wx - 0.006 * side, wy - 0.009, wz - 0.064, 0.015, 0.026, 8),
        core.ellipse_ring(wx - 0.016 * side, wy - 0.006, wz - 0.080, 0.011, 0.020, 8),
    ]
    body.loft(finger_rings, skin_key, cap_end=skin_key)

    # Sculpted thumb extending forward and slightly inward
    body.limb(
        [
            ((wx - 0.006 * side, wy - 0.024, wz - 0.016), 0.012, 0.012),
            ((wx - 0.014 * side, wy - 0.038, wz - 0.036), 0.010, 0.010),
            ((wx - 0.020 * side, wy - 0.042, wz - 0.052), 0.008, 0.008),
        ],
        skin_key,
        segs=6,
        cap_start=skin_key,
        cap_end=skin_key,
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
            thick = 0.014 - 0.005 * t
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
    # Neck
    # ------------------------------------------------------------------
    body.tag = "chest"
    body.limb([((0.0, 0.0, 1.07), 0.048, 0.045), ((0.0, 0.0, 1.18), 0.046, 0.044)], "skin", segs=10)

    # ------------------------------------------------------------------
    # Anatomical 6-ring segs=16 Torso + Collar + Lapels + Zippers + Belt + Pockets
    # ------------------------------------------------------------------
    torso_sec = core.Sec(
        [
            (0.68, 0.002, 0.164, 0.110, 0.120),
            (0.78, 0.002, 0.146, 0.098, 0.108),
            (0.89, 0.000, 0.168, 0.116, 0.122),
            (0.99, -0.002, 0.184, 0.126, 0.130),
            (1.06, 0.000, 0.178, 0.112, 0.120),
            (1.11, 0.004, 0.118, 0.084, 0.090),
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

    # Folded upturned jacket collar (open front U-wrap)
    body.tag = "chest"
    collar_r0 = core.ellipse_ring(0.0, 0.008, 1.095, 0.095, 0.086, 12, start=math.radians(-45))
    collar_r1 = core.ellipse_ring(0.0, 0.012, 1.150, 0.112, 0.098, 12, start=math.radians(-50))
    collar_r2 = core.ellipse_ring(0.0, 0.014, 1.138, 0.122, 0.106, 12, start=math.radians(-52))
    # Keep only the arc from -50 deg around back (+90) to +230 deg
    c_out = []
    c_in = []
    for rz, rx, ry in ((1.095, 0.096, 0.086), (1.148, 0.114, 0.098)):
        row_o = []
        row_i = []
        for s_i in range(9):
            ang = math.radians(-48 + 276 * s_i / 8)
            row_o.append(Vector((math.cos(ang) * rx, 0.010 + math.sin(ang) * ry, rz)))
            row_i.append(Vector((math.cos(ang) * (rx - 0.018), 0.010 + math.sin(ang) * (ry - 0.016), rz)))
        c_out.append(row_o)
        c_in.append(row_i)
    body.shell(c_out, c_in, "jacket_dk", "jacket", "jacket_hi")

    # Open front lapels + metallic zipper accents framing the white tee
    for side in (1, -1):
        # Upper lapel fold
        lapel_pts = [
            Vector((0.044 * side, -0.108, 0.96)),
            Vector((0.072 * side, -0.122, 0.98)),
            Vector((0.108 * side, -0.104, 1.095)),
            Vector((0.068 * side, -0.092, 1.105)),
        ]
        body.plate(lapel_pts, Vector((0.0, -0.014, 0.0)), "jacket_hi", "jacket_dk")

        # Metallic zipper track running vertically along open jacket edges
        zip_pts = [
            Vector((0.036 * side, -0.106, 0.72)),
            Vector((0.048 * side, -0.106, 0.72)),
            Vector((0.056 * side, -0.122, 0.96)),
            Vector((0.044 * side, -0.122, 0.96)),
        ]
        body.plate(zip_pts, Vector((0.0, -0.008, 0.0)), "zipper")

        # Front jacket welt pockets with zipper tab
        pock_pts = [
            Vector((0.075 * side, -0.104, 0.77)),
            Vector((0.140 * side, -0.078, 0.78)),
            Vector((0.144 * side, -0.084, 0.85)),
            Vector((0.078 * side, -0.112, 0.84)),
        ]
        body.plate(pock_pts, Vector((0.0, -0.012, 0.0)), "jacket_dk")
        body.box((0.096 * side, -0.114, 0.835), 0.022, 0.010, 0.010, "zipper")

    # Sculpted waist belt + gold buckle
    body.tag = "spine"
    belt_rings = [
        torso_sec.ring(0.745, 16, grow=0.008),
        torso_sec.ring(0.790, 16, grow=0.008),
    ]
    body.loft(belt_rings, "strap", cap_start="strap", cap_end="strap")
    # Gold belt buckle + center tongue
    body.box((0.0, -0.112, 0.768), 0.056, 0.018, 0.050, "buckle")
    body.box((0.0, -0.117, 0.768), 0.026, 0.016, 0.026, "strap")

    # ------------------------------------------------------------------
    # Contoured Sculpted Adventure Backpack + Chest Straps + Brass Clasps
    # ------------------------------------------------------------------
    body.tag = "chest"
    pack_sec = core.Sec(
        [
            (0.750, 0.190, 0.105, 0.068, 0.068),
            (0.830, 0.198, 0.125, 0.078, 0.082),
            (0.950, 0.198, 0.122, 0.076, 0.080),
            (1.035, 0.190, 0.102, 0.064, 0.068),
            (1.068, 0.184, 0.068, 0.044, 0.048),
        ],
        pf=0.80,
        pb=0.82,
    )
    pack_rings = [pack_sec.ring(z, 12) for z in pack_sec.z]
    body.loft(pack_rings, "pack", cap_start="pack_dk", cap_end="pack_dk")

    # Rounded upper flap arching over top & down back face
    flap_sec = core.Sec(
        [
            (0.960, 0.215, 0.116, 0.072, 0.082),
            (1.025, 0.205, 0.118, 0.074, 0.082),
            (1.072, 0.188, 0.088, 0.056, 0.062),
            (1.084, 0.180, 0.048, 0.032, 0.036),
        ],
        pf=0.82,
        pb=0.84,
    )
    flap_rings = [flap_sec.ring(z, 12) for z in flap_sec.z]
    body.loft(flap_rings, "pack_dk", cap_start="pack_dk", cap_end="pack_dk")

    # Contoured lower rear pouch + zipper
    pouch_sec = core.Sec(
        [
            (0.768, 0.270, 0.076, 0.032, 0.034),
            (0.815, 0.274, 0.084, 0.038, 0.038),
            (0.868, 0.272, 0.078, 0.034, 0.034),
        ],
        pf=0.82,
        pb=0.82,
    )
    body.loft([pouch_sec.ring(z, 10) for z in pouch_sec.z], "pack_dk", cap_start="pack_dk", cap_end="pack_dk")
    body.box((0.0, 0.305, 0.855), 0.115, 0.012, 0.012, "zipper")

    # Dual side utility pockets
    for side in (1, -1):
        body.limb(
            [
                ((0.128 * side, 0.195, 0.785), 0.028, 0.036),
                ((0.132 * side, 0.195, 0.855), 0.030, 0.038),
                ((0.128 * side, 0.195, 0.885), 0.024, 0.030),
            ],
            "pack_dk",
            segs=8,
            cap_start="pack_dk",
            cap_end="pack",
        )

    # Vertical flap straps & brass buckle clasps
    for side in (1, -1):
        strap_pts = [
            Vector((0.062 * side, 0.278, 0.90)),
            Vector((0.072 * side, 0.278, 0.90)),
            Vector((0.072 * side, 0.268, 1.035)),
            Vector((0.062 * side, 0.268, 1.035)),
        ]
        body.plate(strap_pts, Vector((0.0, 0.014, 0.0)), "strap")
        body.box((0.067 * side, 0.285, 0.955), 0.026, 0.016, 0.024, "buckle")

    # Contoured shoulder straps wrapping over chest + brass chest clasps
    for side in (1, -1):
        body.limb(
            [
                ((0.078 * side, 0.135, 1.045), 0.018, 0.008),
                ((0.105 * side, 0.055, 1.088), 0.020, 0.009),
                ((0.118 * side, -0.045, 1.072), 0.020, 0.009),
                ((0.115 * side, -0.124, 0.995), 0.020, 0.009),
                ((0.118 * side, -0.118, 0.895), 0.019, 0.009),
                ((0.138 * side, -0.020, 0.820), 0.017, 0.008),
                ((0.112 * side, 0.130, 0.785), 0.017, 0.008),
            ],
            "strap",
            segs=6,
            cap_start="strap",
            cap_end="strap",
            up_hint=Vector((0.0, -1.0, 0.0)),
        )
        body.box((0.117 * side, -0.126, 0.925), 0.032, 0.016, 0.024, "buckle")

    # ------------------------------------------------------------------
    # Arms (segs=12, shoulder caps, elbow contours, folded cuffs, sculpted hands)
    # ------------------------------------------------------------------
    for side, tag_u, tag_f in ((1, "arm_l", "forearm_l"), (-1, "arm_r", "forearm_r")):
        body.tag = tag_u
        # Sculpted shoulder cap + upper arm
        body.sphere((0.168 * side, 0.0, 1.036), 0.058, 0.060, 0.056, "jacket_hi", segs=12, rings=5)
        body.limb(
            [
                ((0.170 * side, 0.0, 1.035), 0.056, 0.056),
                ((0.208 * side, 0.002, 0.960), 0.048, 0.050),
                ((0.242 * side, 0.004, 0.885), 0.044, 0.045),
            ],
            "jacket",
            segs=12,
            cap_start="jacket",
            cap_end="jacket",
        )
        body.tag = tag_f
        # Elbow joint contour + forearm + folded sleeve cuff
        body.limb(
            [
                ((0.242 * side, 0.004, 0.885), 0.045, 0.045),
                ((0.272 * side, -0.008, 0.815), 0.043, 0.044),
                ((0.296 * side, -0.018, 0.745), 0.036, 0.037),
            ],
            "jacket_dk",
            segs=12,
            cap_start="jacket_dk",
            cap_end="jacket_dk",
        )
        # Folded sleeve cuff ring
        body.limb(
            [
                ((0.292 * side, -0.017, 0.752), 0.042, 0.043),
                ((0.300 * side, -0.020, 0.722), 0.041, 0.042),
            ],
            "jacket_hi",
            segs=12,
            cap_start="jacket_hi",
            cap_end="jacket_dk",
        )
        # Wrist skin & sculpted hand
        body.limb(
            [
                ((0.299 * side, -0.020, 0.726), 0.026, 0.028),
                ((0.304 * side, -0.022, 0.706), 0.023, 0.026),
            ],
            "skin",
            segs=10,
            cap_start="skin",
            cap_end="skin",
        )
        _add_sculpted_hand(body, side, (0.305 * side, -0.022, 0.710), "skin")

    # ------------------------------------------------------------------
    # Legs (segs=12, thighs, knee contours, pant cuffs, multi-part sneakers)
    # ------------------------------------------------------------------
    for side, tag_l, tag_s in ((1, "leg_l", "shin_l"), (-1, "leg_r", "shin_r")):
        body.tag = tag_l
        body.limb(
            [
                ((0.092 * side, 0.0, 0.685), 0.078, 0.084),
                ((0.100 * side, -0.002, 0.540), 0.072, 0.076),
                ((0.105 * side, 0.0, 0.400), 0.062, 0.066),
            ],
            "pants",
            segs=12,
            cap_start="pants",
            cap_end="pants",
        )
        # Sculpted kneecap contour
        body.sphere((0.105 * side, -0.046, 0.408), 0.044, 0.028, 0.042, "pants_dk", segs=10, rings=4)

        body.tag = tag_s
        body.limb(
            [
                ((0.105 * side, 0.0, 0.400), 0.060, 0.064),
                ((0.105 * side, 0.006, 0.285), 0.060, 0.066),
                ((0.105 * side, 0.002, 0.115), 0.048, 0.052),
            ],
            "pants_dk",
            segs=12,
            cap_start="pants_dk",
            cap_end="pants_dk",
        )
        # Folded pant cuff
        body.limb(
            [
                ((0.105 * side, 0.002, 0.145), 0.055, 0.059),
                ((0.105 * side, 0.002, 0.114), 0.054, 0.058),
            ],
            "pants",
            segs=12,
            cap_start="pants",
            cap_end="pants_dk",
        )
        # Multi-part sculpted sneaker (zero plain boxes!)
        _add_sculpted_sneaker(body, side, 0.105 * side, "shoe_red", "shoe_dk", "shoe_white", "shoe_dk")

    core.finalize(body, mat_pal, col, seed=77, jitter=0.022, shade_min=0.76)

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
        c = math.cos(2 * math.pi * t)
        s2 = math.sin(4 * math.pi * t)
        return (
            {
                "Hips": [((0, 0, 1), 2.5 * s), ((0, 1, 0), 1.8 * c)],
                "Spine": [((0, 0, 1), -2.0 * s), ((1, 0, 0), 1.2 * s)],
                "Chest": [((1, 0, 0), 2.6 * s), ((0, 0, 1), -1.5 * s)],
                "Head": [((0, 0, 1), 4.5 * c), ((1, 0, 0), -1.8 * s), ((0, 1, 0), 2.0 * s)],
                "Arm.L": [((0, 1, 0), 3.2 * s + 3.0), ((1, 0, 0), 2.0 * c)],
                "Forearm.L": [((1, 0, 0), 10.0 + 3.0 * s)],
                "Arm.R": [((0, 1, 0), -3.2 * s - 3.0), ((1, 0, 0), -2.0 * c)],
                "Forearm.R": [((1, 0, 0), 10.0 - 3.0 * s)],
                "Leg.L": [((0, 1, 0), -1.2 * c)],
                "Leg.R": [((0, 1, 0), 1.2 * c)],
            },
            (0.008 * c, 0.0, 0.006 * (1.0 - s2)),
        )

    def walk(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        bounce = 0.5 * (1.0 - math.cos(4 * math.pi * t))
        return (
            {
                "Hips": [((0, 0, 1), -5.0 * s), ((0, 1, 0), 3.5 * c)],
                "Spine": [((0, 0, 1), 6.5 * s)],
                "Chest": [((1, 0, 0), 5.5), ((0, 0, 1), 5.0 * s)],
                "Head": [((0, 0, 1), -5.0 * s), ((1, 0, 0), -3.5)],
                "Leg.L": [((1, 0, 0), 30.0 * s)],
                "Shin.L": [((1, 0, 0), -24.0 * max(0.0, -s) - 6.0 * max(0.0, c))],
                "Leg.R": [((1, 0, 0), -30.0 * s)],
                "Shin.R": [((1, 0, 0), -24.0 * max(0.0, s) - 6.0 * max(0.0, -c))],
                "Arm.L": [((1, 0, 0), -24.0 * s), ((0, 1, 0), 4.0)],
                "Forearm.L": [((1, 0, 0), 18.0 + 10.0 * max(0.0, -s))],
                "Arm.R": [((1, 0, 0), 24.0 * s), ((0, 1, 0), -4.0)],
                "Forearm.R": [((1, 0, 0), 18.0 + 10.0 * max(0.0, s))],
            },
            (0.012 * c, 0.0, 0.026 * bounce),
        )

    def run(t):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        bounce = 0.5 * (1.0 - math.cos(4 * math.pi * t))
        return (
            {
                "Hips": [((0, 0, 1), -9.0 * s), ((0, 1, 0), 4.5 * c)],
                "Spine": [((0, 0, 1), 10.0 * s), ((1, 0, 0), 5.0)],
                "Chest": [((1, 0, 0), 11.0), ((0, 0, 1), 9.0 * s)],
                "Head": [((0, 0, 1), -7.0 * s), ((1, 0, 0), -9.0)],
                "Leg.L": [((1, 0, 0), 48.0 * s + 6.0)],
                "Shin.L": [((1, 0, 0), -46.0 * max(0.0, -s) - 10.0 * max(0.0, c))],
                "Leg.R": [((1, 0, 0), -48.0 * s + 6.0)],
                "Shin.R": [((1, 0, 0), -46.0 * max(0.0, s) - 10.0 * max(0.0, -c))],
                "Arm.L": [((1, 0, 0), -44.0 * s), ((0, 1, 0), 6.0)],
                "Forearm.L": [((1, 0, 0), 56.0 + 16.0 * max(0.0, -s))],
                "Arm.R": [((1, 0, 0), 44.0 * s), ((0, 1, 0), -6.0)],
                "Forearm.R": [((1, 0, 0), 56.0 + 16.0 * max(0.0, s))],
            },
            (0.015 * c, 0.0, 0.048 * bounce),
        )

    def throw_clip(t):
        # Smooth athletic Pokéball wind-up (t=0..0.34), whip throw (t=0.34..0.60), follow-through (0.60..1.0)
        wind = math.sin(math.pi * min(1.0, max(0.0, t / 0.42)))
        whip = math.sin(math.pi * min(1.0, max(0.0, (t - 0.28) / 0.56)))
        follow = math.sin(math.pi * min(1.0, max(0.0, (t - 0.45) / 0.55)))
        return (
            {
                "Hips": [((0, 0, 1), -14.0 * wind + 18.0 * whip), ((0, 1, 0), 4.0 * wind - 4.0 * follow)],
                "Spine": [((0, 0, 1), -14.0 * wind + 22.0 * whip), ((1, 0, 0), -8.0 * wind + 14.0 * follow)],
                "Chest": [((0, 0, 1), -18.0 * wind + 28.0 * whip), ((1, 0, 0), -6.0 * wind + 16.0 * follow)],
                "Head": [((0, 0, 1), 16.0 * wind - 20.0 * whip), ((1, 0, 0), -6.0 * follow)],
                "Arm.R": [
                    ((1, 0, 0), -72.0 * wind + 108.0 * whip),
                    ((0, 1, 0), -28.0 * wind + 18.0 * follow),
                    ((0, 0, 1), -18.0 * wind + 20.0 * whip),
                ],
                "Forearm.R": [((1, 0, 0), 48.0 * wind - 28.0 * follow)],
                "Arm.L": [((1, 0, 0), 34.0 * wind - 38.0 * whip), ((0, 1, 0), 16.0 * wind + 10.0 * follow)],
                "Forearm.L": [((1, 0, 0), 28.0 * wind + 18.0 * follow)],
                "Leg.L": [((1, 0, 0), 24.0 * whip - 10.0 * wind)],
                "Shin.L": [((1, 0, 0), -18.0 * whip)],
                "Leg.R": [((1, 0, 0), -20.0 * whip + 8.0 * wind)],
                "Shin.R": [((1, 0, 0), -12.0 * wind)],
            },
            (0.0, -0.095 * whip + 0.025 * wind, 0.022 * wind - 0.032 * whip),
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
