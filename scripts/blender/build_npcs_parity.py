"""Build and export 16 sculpted low-poly rigged Gen 1 Trainer-class & NPC .glbs (Blender 5.1).

Matches the rig, Joe face, flat matte PBR craft and Idle/Walk/Talk/Challenge clips of
`build_npcs_trainers.py` / `build_npcs_town.py` (shared `build_npcs` humanoid rig + `joe_face`).

Outputs: public/models/npcs/<id>.glb, models/blend/<id>.blend, models/previews/npcs_parity_sheet.png

  1. sailor_joe        2. gentleman_joe   3. beauty_joe      4. juggler_joe
  5. psychic_joe       6. rocker_joe      7. gambler_joe     8. cue_ball_joe
  9. tamer_joe        10. bird_keeper_joe 11. camper_joe    12. picnicker_joe
 13. pokemaniac_joe   14. youngster_joe   15. silph_president 16. copycat_joe
"""

from __future__ import annotations

import math
import os
import sys

import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import build_npcs, build_npcs_trainers as T, core, joe_face  # noqa: E402

V = Vector
SKIN = joe_face.JOE_SKIN_HEX


# --------------------------------------------------------------------------------------
# Shared helpers
# --------------------------------------------------------------------------------------
def _finish(prefix, out_id, col, mat_pal, body, hs, head_c, seed, target_z, shade=0.77):
    core.finalize(body, mat_pal, col, seed=seed, jitter=0.021, shade_min=shade, faceted=True)
    arm = build_npcs.build_humanoid_rig_and_clips(prefix, col, hs)
    return build_npcs.export_npc(out_id, arm, target_z=target_z, face_target=head_c)


def _dome(body, hs, specs, pal, cap_start, cap_end, n=16):
    """Loft a hat/hood dome from [(z_hs_units, cy, rx, ry), ...] kept above Joe's brows."""
    body.tag = "head"
    rings = [core.ellipse_ring(0.0, cy, z * hs, rx, ry, n) for z, cy, rx, ry in specs]
    body.loft(rings, pal, cap_start=cap_start, cap_end=cap_end)


def _brim(body, hs, z, radii, pal, pal_dk, front_lift=0.012, wave=0.006, cy=0.010, thick=0.012, front_bias=1.0):
    """Closed-thickness wide brim ring (straw / fedora style)."""
    body.tag = "head"
    top, bot = [], []
    for r, rad in enumerate(radii):
        rt, rb = [], []
        for c in range(17):
            ang = -math.pi / 2 + 2 * math.pi * c / 16
            zb = z * hs + wave * math.cos(2 * ang) * (r / max(1, len(radii) - 1))
            zb += front_lift * max(0.0, -math.sin(ang)) * (r / max(1, len(radii) - 1))
            x = rad * math.cos(ang)
            y = cy + rad * math.sin(ang) * (front_bias if math.sin(ang) < 0 else 1.0)
            rt.append(V((x, y, zb + thick)))
            rb.append(V((x, y, zb)))
        top.append(rt)
        bot.append(rb)
    body.shell(top, bot, pal, pal_dk, pal_dk)


def _torus(body, c, R, r, pal, plane="xz", n=14, m=5, ry=None):
    """Closed torus ring. plane 'xz' faces -Y (glasses/handles); 'xy' lies flat (halos/coils)."""
    c = V(c)
    ry = ry if ry is not None else R
    rings = []
    for i in range(n + 1):
        th = 2 * math.pi * (i % n) / n
        row = []
        for j in range(m):
            ph = 2 * math.pi * j / m
            rad = R + r * math.cos(ph)
            if plane == "xz":
                row.append(c + V((rad * math.cos(th), r * math.sin(ph), (ry + r * math.cos(ph)) * math.sin(th))))
            else:
                row.append(c + V((rad * math.cos(th), (ry + r * math.cos(ph)) * math.sin(th), r * math.sin(ph))))
        rings.append(row)
    body.loft(rings, pal)


def _ring_band(body, sec, hs, z0, z1, pal, grow=0.006):
    body.tag = "spine" if z1 <= 0.95 * hs else "chest"
    body.loft([sec.ring(z0 * hs, 16, grow=grow), sec.ring(z1 * hs, 16, grow=grow)], pal, cap_start=pal, cap_end=pal)


def _panel(body, sec, hs, pts_xz, pal, pal_back=None, off=0.009, tag="chest"):
    body.tag = tag
    pts = [V((x, sec.front_y(x, z * hs) - 0.002, z * hs)) for x, z in pts_xz]
    body.plate(pts, V((0.0, -off, 0.0)), pal, pal_back)


def _vest_side(body, sec, hs, side, x_in, x_out, z0, z1, pal, pal_dk, lift=0.011):
    """Curved vest/jacket front panel hugging the chest (hs-unit z)."""
    body.tag = "chest"
    outer, inner = [], []
    for zr in range(4):
        z = (z0 + (z1 - z0) * zr / 3.0) * hs
        ro, ri = [], []
        for c in range(6):
            x = (x_in + (x_out - x_in) * c / 5.0) * side
            fy = sec.front_y(x, z)
            ro.append(V((x, fy - lift, z)))
            ri.append(V((x, fy - 0.001, z)))
        outer.append(ro)
        inner.append(ri)
    body.shell(outer, inner, pal, pal_dk, pal_dk)


def _buttons(body, sec, hs, zs, pal, x=0.0, size=0.011):
    body.tag = "chest"
    for z in zs:
        body.octa((x, sec.front_y(x, z * hs) - 0.012, z * hs), size, size * 0.6, size, pal)


def _skirt(body, hs, pal, pal_dk, z_top, z_bot, flare=1.45, pleat=0.0, rows=3):
    body.tag = "hips"
    rings = []
    for k in range(rows):
        t = k / (rows - 1)
        z = (z_top + (z_bot - z_top) * t) * hs
        sc = 1.0 + (flare - 1.0) * t
        row = []
        for i in range(16):
            ang = -math.pi / 2 + 2 * math.pi * i / 16
            mod = 1.0 + pleat * t * math.cos(8 * ang)
            row.append(V((0.168 * sc * mod * math.cos(ang), 0.002 + 0.124 * sc * mod * math.sin(ang), z)))
        rings.append(row)
    body.loft(rings, lambda k, _i: pal_dk if k == 0 else pal, cap_start=pal_dk, cap_end=pal_dk)


def _glasses(body, hs, pal="frame", gy=-0.168, head_dz=0.0):
    body.tag = "head"
    gz = 1.35 * hs + 0.002 + head_dz
    for side in (1, -1):
        cx = 0.076 * side
        body.box((cx, gy, gz + 0.027), 0.088, 0.005, 0.0038, pal)
        body.box((cx, gy, gz - 0.026), 0.084, 0.005, 0.0036, pal)
        body.box((cx - 0.042, gy, gz), 0.0038, 0.005, 0.054, pal)
        body.box((cx + 0.042, gy, gz), 0.0038, 0.005, 0.054, pal)
        body.limb(
            [
                ((0.118 * side, gy, gz + 0.018), 0.0025, 0.0025),
                ((0.166 * side, -0.090, gz + 0.014), 0.0025, 0.0025),
                ((0.172 * side, -0.005, gz + 0.006), 0.0025, 0.0025),
            ],
            pal,
            segs=4,
            cap_start=pal,
            cap_end=pal,
        )
    body.box((0.0, gy, gz + 0.014), 0.068, 0.005, 0.0038, pal)


def _hand(side, hs):
    return V((0.245 * side, -0.024, 0.708 * hs))


def _club(body, base, tilt_x, tilt_y, pal, pal_dk, tag):
    body.tag = tag
    b = V(base)
    d = V((tilt_x, tilt_y, 1.0)).normalized()
    body.limb(
        [
            (b, 0.013, 0.013),
            (b + d * 0.10, 0.018, 0.018),
            (b + d * 0.20, 0.034, 0.034),
            (b + d * 0.28, 0.028, 0.028),
        ],
        pal,
        segs=8,
        cap_start=pal_dk,
        cap_end=pal,
    )


def _spikes(body, items, pal, r=0.030, segs=5):
    body.tag = "head"
    for base, tip in items:
        body.cone(V(base), V(tip), r, pal, segs=segs)


def _std_head_hair(body, hs, main, dark=None, sideburns=True):
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, main, dark or main, z_start_off=-0.105, z_top_off=0.264)
    if sideburns:
        T._add_sideburns(body, hs, main)


# --------------------------------------------------------------------------------------
# 1. Sailor Joe: white navy-banded cap, blue/white striped shirt, red neckerchief, navy trousers
# --------------------------------------------------------------------------------------
def build_sailor_joe() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": SKIN,
        "hair": "#5b3a24",
        "hair_dk": "#3b2616",
        "white": "#f8fafc",
        "white_dk": "#cbd5e1",
        "navy": "#1e3a8a",
        "navy_dk": "#172554",
        "blue": "#3b82f6",
        "red": "#dc2626",
        "red_dk": "#991b1b",
        "gold": "#facc15",
        "pants": "#1e3a8a",
        "pants_dk": "#172554",
        "shoe": "#111827",
        "shoe_acc": "#334155",
        "sole": "#0b0f19",
    }
    col, mat_pal, head_c, body = T._init_trainer("SailorJoe", pal, hs, seed=401)
    _std_head_hair(body, hs, "hair", "hair_dk")

    _dome(
        body,
        hs,
        [
            (1.452, 0.012, 0.190, 0.176),
            (1.498, 0.012, 0.194, 0.180),
            (1.514, 0.012, 0.202, 0.186),
            (1.560, 0.012, 0.188, 0.172),
            (1.604, 0.012, 0.150, 0.136),
            (1.628, 0.012, 0.090, 0.082),
        ],
        lambda k, _i: "navy" if k < 2 else "white",
        "navy_dk",
        "white",
    )
    body.octa((0.0, -0.190, 1.480 * hs), 0.020, 0.008, 0.020, "gold")
    body.sphere((0.0, 0.012, 1.634 * hs), 0.016, 0.016, 0.010, "navy", segs=8, rings=4)

    sec = build_npcs.add_torso(body, hs, "white", "white", "navy", open_v=False, belt_pal="navy_dk",
                               buckle_pal="gold", pelvis_pal="pants")
    for z0 in (0.80, 0.86, 0.92, 0.98, 1.04):
        _ring_band(body, sec, hs, z0, z0 + 0.026, "blue")
    T._add_dress_collar(body, hs, "navy", "navy_dk")
    # Big square sailor collar flap on the back + front V trim
    body.tag = "chest"
    sc_o, sc_i = [], []
    for rz, rx, ry in ((1.010 * hs, 0.178, 0.138), (1.108 * hs, 0.118, 0.100)):
        ro, ri = [], []
        for s in range(9):
            ang = math.radians(15 + 150 * s / 8) if rz < 1.05 * hs else math.radians(-40 + 260 * s / 8)
            ro.append(V((math.cos(ang) * rx, 0.008 + math.sin(ang) * ry, rz)))
            ri.append(V((math.cos(ang) * (rx - 0.016), 0.008 + math.sin(ang) * (ry - 0.014), rz)))
        sc_o.append(ro)
        sc_i.append(ri)
    body.shell(sc_o, sc_i, "navy", "navy_dk", "white")
    # Neckerchief knot + tails
    fy = sec.front_y(0.0, 1.0 * hs)
    body.octa((0.0, fy - 0.010, 1.006 * hs), 0.024, 0.016, 0.022, "red_dk")
    for sd in (1, -1):
        body.cone((0.008 * sd, fy - 0.010, 1.000 * hs), (0.040 * sd, sec.front_y(0.04, 0.90 * hs) - 0.014, 0.900 * hs),
                  0.020, "red", segs=4)

    build_npcs.add_standard_limbs(body, hs, "white", "white", "skin", "pants", "pants_dk", "shoe", "sole",
                                  cuff_pal="navy", shoe_accent="shoe_acc", shoe_style="dress_shoe")
    return _finish("SailorJoe", "sailor_joe", col, mat_pal, body, hs, head_c, 411, 0.80)


# --------------------------------------------------------------------------------------
# 2. Gentleman Joe: tall silk top hat, charcoal tailcoat, gold cravat, monocle, cane
# --------------------------------------------------------------------------------------
def build_gentleman_joe() -> np.ndarray:
    hs = 1.06
    pal = {
        "skin": SKIN,
        "hair": "#6b7280",
        "hair_dk": "#4b5563",
        "hat": "#18181b",
        "hat_dk": "#09090b",
        "hat_band": "#7f1d1d",
        "coat": "#374151",
        "coat_dk": "#1f2937",
        "vest": "#d6c8a0",
        "shirt": "#f8fafc",
        "gold": "#d4a017",
        "gold_dk": "#a16207",
        "cane": "#3f2a1a",
        "frame": "#d4a017",
        "pants": "#2b2f38",
        "pants_dk": "#1f2937",
        "shoe": "#0b0b0e",
        "shoe_acc": "#27272a",
        "sole": "#050507",
        "glove": "#e5e7eb",
    }
    col, mat_pal, head_c, body = T._init_trainer("GentlemanJoe", pal, hs, seed=402)
    _std_head_hair(body, hs, "hair", "hair_dk")
    # Top hat: brim + tall crown
    _brim(body, hs, 1.452, (0.176, 0.222, 0.258), "hat", "hat_dk", front_lift=0.004, wave=0.010)
    _dome(
        body,
        hs,
        [
            (1.462, 0.010, 0.176, 0.170),
            (1.500, 0.010, 0.170, 0.164),
            (1.520, 0.010, 0.172, 0.166),
            (1.650, 0.010, 0.164, 0.158),
            (1.742, 0.010, 0.172, 0.166),
        ],
        lambda k, _i: "hat_band" if k < 2 else "hat",
        "hat_dk",
        "hat",
    )
    body.box((0.0, -0.1735, 1.485 * hs), 0.040, 0.008, 0.026, "gold")

    sec = build_npcs.add_torso(body, hs, "shirt", "coat", "coat_dk", open_v=True, belt_pal="coat_dk",
                               pelvis_pal="pants")
    T._add_dress_collar(body, hs, "shirt", "coat_dk")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.030, 0.118, 0.86, 1.06, "vest", "coat_dk", lift=0.008)
        _panel(body, sec, hs, [(0.014 * sd, 1.010), (0.100 * sd, 1.082), (0.074 * sd, 1.106), (0.008 * sd, 1.040)],
               "coat_dk", off=0.010)
    _buttons(body, sec, hs, (0.90, 0.95, 1.00), "gold", x=0.0, size=0.010)
    # Gold cravat + pin
    fy = sec.front_y(0.0, 1.05 * hs)
    body.octa((0.0, fy - 0.012, 1.075 * hs), 0.026, 0.014, 0.020, "gold_dk")
    body.plate(
        [V((-0.016, fy - 0.012, 1.060 * hs)), V((0.016, fy - 0.012, 1.060 * hs)),
         V((0.022, sec.front_y(0.0, 0.94 * hs) - 0.008, 0.940 * hs)), V((-0.022, sec.front_y(0.0, 0.94 * hs) - 0.008, 0.940 * hs))],
        V((0.0, -0.006, 0.0)), "gold",
    )
    # Tailcoat tails hanging down the back
    build_npcs.add_cape(body, hs, 0.80 * hs, 0.40 * hs, 0.060, 0.115, "coat", "coat_dk", arch_back=0.060, scalloped=True)
    # Monocle on viewer-right eye + gold chain
    body.tag = "head"
    mx, my, mz = -0.076, -0.170, 1.352 * hs
    for dx, dz, sx, sz in ((0, 0.030, 0.062, 0.004), (0, -0.030, 0.062, 0.004), (-0.031, 0, 0.004, 0.060), (0.031, 0, 0.004, 0.060)):
        body.box((mx + dx, my, mz + dz), sx, 0.005, sz, "gold")


    build_npcs.add_standard_limbs(body, hs, "coat", "coat", "skin", "pants", "pants_dk", "shoe", "sole",
                                  hand_key="glove", finger_key="glove", cuff_pal="shirt",
                                  shoe_accent="shoe_acc", shoe_style="dress_shoe")
    # Walking cane in viewer-right hand (Arm.R side)
    body.tag = "forearm_r"
    h = _hand(-1, hs)
    body.limb([(V((h.x, h.y - 0.01, 0.0)), 0.011, 0.011), (V((h.x, h.y - 0.01, 0.60 * hs)), 0.011, 0.011),
               (V((h.x, h.y - 0.01, 0.74 * hs)), 0.012, 0.012)], "cane", segs=6, cap_start="cane", cap_end="cane")
    body.sphere((h.x, h.y - 0.01, 0.755 * hs), 0.030, 0.030, 0.026, "gold", segs=8, rings=4)
    return _finish("GentlemanJoe", "gentleman_joe", col, mat_pal, body, hs, head_c, 412, 0.84)


# --------------------------------------------------------------------------------------
# 3. Beauty Joe: wavy bob, coral jacket + rose skirt, silk scarf, handbag
# --------------------------------------------------------------------------------------
def build_beauty_joe() -> np.ndarray:
    hs = 0.97
    pal = {
        "skin": SKIN,
        "hair": "#c27a2c",
        "hair_dk": "#8a5320",
        "hair_hi": "#e0a24a",
        "coral": "#fb7185",
        "coral_dk": "#e11d48",
        "rose": "#f9a8d4",
        "rose_dk": "#db2777",
        "cream": "#fff7ed",
        "scarf": "#fde68a",
        "scarf_dk": "#f59e0b",
        "bag": "#be123c",
        "bag_dk": "#881337",
        "gold": "#facc15",
        "socks": "#fff7ed",
        "heel": "#be185d",
        "heel_acc": "#fbcfe8",
        "sole": "#4a0d27",
    }
    col, mat_pal, head_c, body = T._init_trainer("BeautyJoe", pal, hs, seed=403)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.125, z_top_off=0.258)
    body.sphere((0.0, 0.085, 1.250 * hs), 0.160, 0.124, 0.116, "hair_dk", segs=10, rings=5)
    for side in (1, -1):
        # Chin-length wavy bob sides (S-curve)
        body.lock([V((0.158 * side, -0.012, 1.44 * hs)), V((0.176 * side, -0.010, 1.33 * hs)),
                   V((0.150 * side, 0.010, 1.22 * hs)), V((0.176 * side, 0.004, 1.13 * hs))],
                  width=0.066, thick=0.030, center=V((0.0, 0.0, 1.30 * hs)), pal="hair", samples=3, root=0.85, tip_pow=1.2)
        # Side-swept wave bang
        body.lock([V((0.040 * side, -0.112, 1.495 * hs)), V((0.108 * side, -0.146, 1.472 * hs)),
                   V((0.150 * side, -0.140, 1.440 * hs))],
                  width=0.050, thick=0.022, center=V((0.0, 0.0, 1.42 * hs)), pal="hair_hi", samples=2, root=0.80, tip_pow=1.3)
    body.box((0.152, -0.118, 1.470 * hs), 0.030, 0.012, 0.012, "gold", rot_euler=(0, 0, -0.45))

    sec = build_npcs.add_torso(body, hs, "cream", "coral", "coral_dk", open_v=True, pelvis_pal="rose")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.012, 0.100, 0.80, 1.07, "coral_dk", "coral", lift=0.010)
    _buttons(body, sec, hs, (0.84, 0.92), "gold", x=0.0, size=0.010)
    # Silk scarf: wrapped ring + knot + fluttering tail
    body.tag = "chest"
    body.loft([core.ellipse_ring(0.0, 0.008, 1.072 * hs, 0.112, 0.098, 12), core.ellipse_ring(0.0, 0.008, 1.104 * hs, 0.104, 0.092, 12)],
              "scarf", cap_start="scarf_dk", cap_end="scarf_dk")
    fy = sec.front_y(0.04, 1.06 * hs)
    body.octa((0.050, fy - 0.014, 1.064 * hs), 0.022, 0.016, 0.020, "scarf_dk")
    body.cone((0.050, fy - 0.014, 1.050 * hs), (0.074, sec.front_y(0.07, 0.90 * hs) - 0.012, 0.900 * hs), 0.022, "scarf", segs=4)
    _skirt(body, hs, "rose", "rose_dk", 0.745, 0.500, flare=1.55, pleat=0.05)

    build_npcs.add_standard_limbs(body, hs, "coral", "coral", "skin", "skin", "skin", "heel", "sole",
                                  cuff_pal="coral_dk", shoe_accent="heel_acc", shoe_style="loafer", shorts=True)
    # Handbag hanging from viewer-left hand
    body.tag = "forearm_l"
    h = _hand(1, hs)
    _torus(body, (h.x + 0.004, h.y - 0.010, h.z - 0.004), 0.040, 0.0075, "gold", plane="xz", n=10, m=4, ry=0.050)
    body.box((h.x + 0.004, h.y - 0.010, h.z - 0.118), 0.112, 0.050, 0.092, "bag")
    body.box((h.x + 0.004, h.y - 0.036, h.z - 0.102), 0.050, 0.006, 0.030, "bag_dk")
    return _finish("BeautyJoe", "beauty_joe", col, mat_pal, body, hs, head_c, 413, 0.79)


# --------------------------------------------------------------------------------------
# 4. Juggler Joe: jaunty hat, teal harlequin vest, purple shirt, clubs & balls at hands
# --------------------------------------------------------------------------------------
def build_juggler_joe() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": SKIN,
        "hair": "#7c2d12",
        "hair_dk": "#4a1a0b",
        "hat": "#7c3aed",
        "hat_dk": "#5b21b6",
        "hat_band": "#14b8a6",
        "feather": "#f43f5e",
        "vest": "#0d9488",
        "vest_dk": "#115e59",
        "diamond": "#facc15",
        "shirt": "#a855f7",
        "shirt_dk": "#7e22ce",
        "pants": "#6d28d9",
        "pants_dk": "#4c1d95",
        "shoe": "#f59e0b",
        "shoe_acc": "#14b8a6",
        "sole": "#451a03",
        "club_a": "#ef4444",
        "club_b": "#3b82f6",
        "ball_a": "#22c55e",
        "ball_b": "#f97316",
        "ball_c": "#ec4899",
        "glove": "#f8fafc",
    }
    col, mat_pal, head_c, body = T._init_trainer("JugglerJoe", pal, hs, seed=404)
    _std_head_hair(body, hs, "hair", "hair_dk")
    # Jaunty tilted soft cap with feather
    _dome(
        body,
        hs,
        [
            (1.452, 0.012, 0.190, 0.176),
            (1.490, 0.012, 0.196, 0.182),
            (1.552, 0.020, 0.186, 0.170),
            (1.620, 0.030, 0.140, 0.130),
            (1.672, 0.040, 0.070, 0.066),
        ],
        lambda k, _i: "hat_band" if k == 0 else "hat",
        "hat_dk",
        "hat",
    )
    body.cone((0.150, -0.060, 1.545 * hs), (0.250, 0.060, 1.540 * hs), (0.050, 0.040), "hat_dk", segs=6, r_tip=0.002)
    body.cone((0.168, 0.0, 1.560 * hs), (0.215, 0.140, 1.735 * hs), 0.018, "feather", segs=4)
    body.sphere((0.040, 0.042, 1.690 * hs), 0.022, 0.022, 0.018, "diamond", segs=8, rings=4)

    sec = build_npcs.add_torso(body, hs, "shirt", "shirt_dk", "shirt_dk", open_v=True, belt_pal="vest_dk",
                               buckle_pal="diamond", pelvis_pal="pants")
    T._add_dress_collar(body, hs, "shirt", "shirt_dk")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.020, 0.138, 0.80, 1.06, "vest", "vest_dk", lift=0.011)
        for zc in (0.90, 0.99):
            xc = 0.080 * sd
            _panel(body, sec, hs, [(xc, zc + 0.040), (xc + 0.030 * sd, zc), (xc, zc - 0.040), (xc - 0.030 * sd, zc)],
                   "diamond", off=0.017)

    build_npcs.add_standard_limbs(body, hs, "shirt", "shirt", "skin", "pants", "pants_dk", "shoe", "sole",
                                  hand_key="glove", finger_key="glove", cuff_pal="vest",
                                  shoe_accent="shoe_acc", shoe_style="boot")
    # Juggling props: club + ball in viewer-left hand, club + balls in viewer-right hand
    hl, hr = _hand(1, hs), _hand(-1, hs)
    _club(body, (hl.x + 0.004, hl.y - 0.040, hl.z + 0.010), 0.18, -0.10, "club_a", "club_b", "forearm_l")
    body.tag = "forearm_l"
    body.sphere((hl.x + 0.050, hl.y - 0.060, hl.z + 0.150), 0.040, 0.040, 0.040, "ball_a", segs=8, rings=4)
    _club(body, (hr.x - 0.004, hr.y - 0.040, hr.z + 0.010), -0.18, -0.10, "club_b", "club_a", "forearm_r")
    body.tag = "forearm_r"
    body.sphere((hr.x - 0.050, hr.y - 0.060, hr.z + 0.150), 0.040, 0.040, 0.040, "ball_b", segs=8, rings=4)
    body.sphere((hr.x - 0.012, hr.y - 0.090, hr.z + 0.250), 0.036, 0.036, 0.036, "ball_c", segs=8, rings=4)
    return _finish("JugglerJoe", "juggler_joe", col, mat_pal, body, hs, head_c, 414, 0.81)


# --------------------------------------------------------------------------------------
# 5. Psychic Joe: indigo tunic, violet trim, floating halo headband + floating collar ring
# --------------------------------------------------------------------------------------
def build_psychic_joe() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": SKIN,
        "hair": "#1e1b4b",
        "hair_hi": "#4338ca",
        "tunic": "#4338ca",
        "tunic_dk": "#312e81",
        "violet": "#8b5cf6",
        "violet_dk": "#6d28d9",
        "lilac": "#ddd6fe",
        "halo": "#c4b5fd",
        "halo_dk": "#7c3aed",
        "sash": "#a78bfa",
        "pants": "#312e81",
        "pants_dk": "#1e1b4b",
        "shoe": "#6d28d9",
        "shoe_acc": "#ddd6fe",
        "sole": "#1e1b4b",
        "glove": "#ddd6fe",
    }
    col, mat_pal, head_c, body = T._init_trainer("PsychicJoe", pal, hs, seed=405)
    _std_head_hair(body, hs, "hair", "hair")
    # Sleek side-swept haircut
    for path, w, th, pk in (
        ([V((-0.10, -0.060, 1.510 * hs)), V((0.00, -0.130, 1.535 * hs)), V((0.12, -0.140, 1.480 * hs)), V((0.17, -0.100, 1.440 * hs))], 0.100, 0.040, "hair_hi"),
        ([V((0.00, 0.060, 1.500 * hs)), V((0.00, 0.160, 1.470 * hs)), V((0.00, 0.205, 1.400 * hs))], 0.130, 0.050, "hair"),
    ):
        body.lock(path, width=w, thick=th, center=V((0.0, 0.0, 1.42 * hs)), pal=pk, samples=2, root=0.82, tip_pow=1.3)
    # Floating flat-shaded headband halo above the crown
    body.tag = "head"
    _torus(body, (0.0, 0.010, 1.355 * hs + 0.300), 0.150, 0.014, "halo", plane="xy", n=16, m=4, ry=0.140)
    body.octa((0.0, -0.150, 1.355 * hs + 0.300), 0.024, 0.016, 0.030, "halo_dk")

    sec = build_npcs.add_torso(body, hs, "lilac", "tunic", "tunic_dk", open_v=True, belt_pal="sash",
                               buckle_pal="violet", pelvis_pal="pants")
    T._add_dress_collar(body, hs, "violet", "tunic_dk")
    # Floating shoulder collar ring
    body.tag = "chest"
    _torus(body, (0.0, 0.006, 1.128 * hs), 0.218, 0.012, "halo", plane="xy", n=16, m=4, ry=0.172)
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.010, 0.090, 0.84, 1.07, "violet", "violet_dk", lift=0.009)
    # Long tunic front/back skirts to the knee
    _skirt(body, hs, "tunic", "tunic_dk", 0.760, 0.470, flare=1.22)
    _skirt(body, hs, "violet", "violet_dk", 0.500, 0.470, flare=1.26, rows=2)

    build_npcs.add_standard_limbs(body, hs, "tunic", "tunic", "skin", "pants", "pants_dk", "shoe", "sole",
                                  hand_key="skin", cuff_pal="violet", shoe_accent="shoe_acc", shoe_style="loafer")
    return _finish("PsychicJoe", "psychic_joe", col, mat_pal, body, hs, head_c, 415, 0.80)


# --------------------------------------------------------------------------------------
# 6. Rocker Joe: spiky hair, red/black studded leather vest, fingerless gloves, electric-yellow stripe
# --------------------------------------------------------------------------------------
def build_rocker_joe() -> np.ndarray:
    hs = 1.01
    pal = {
        "skin": SKIN,
        "hair": "#18181b",
        "hair_hi": "#dc2626",
        "leather": "#1c1917",
        "leather_hi": "#3f3f46",
        "red": "#dc2626",
        "red_dk": "#991b1b",
        "yellow": "#fde047",
        "yellow_dk": "#ca8a04",
        "stud_silver": "#e5e7eb",
        "glove": "#18181b",
        "pants": "#27272a",
        "pants_dk": "#18181b",
        "boot": "#18181b",
        "boot_cuff": "#dc2626",
        "sole": "#09090b",
        "belt_red": "#dc2626",
    }
    col, mat_pal, head_c, body = T._init_trainer("RockerJoe", pal, hs, seed=406)
    _std_head_hair(body, hs, "hair", "hair")
    spikes = []
    for i, (x, y, tz, lean) in enumerate(
        [(0.00, -0.080, 1.77, (0.0, -0.05)), (0.08, -0.060, 1.74, (0.05, -0.02)), (-0.08, -0.060, 1.74, (-0.05, -0.02)),
         (0.00, 0.030, 1.80, (0.0, 0.04)), (0.13, 0.020, 1.68, (0.10, 0.04)), (-0.13, 0.020, 1.68, (-0.10, 0.04)),
         (0.07, 0.110, 1.72, (0.04, 0.08)), (-0.07, 0.110, 1.72, (-0.04, 0.08)), (0.00, 0.150, 1.64, (0.0, 0.12))]
    ):
        spikes.append(((x, y, 1.560 * hs - 0.04 * abs(x) * 3), (x + lean[0], y + lean[1], tz * hs)))
    _spikes(body, spikes, "hair", r=0.040, segs=5)
    # Hot-red tips on front spikes
    for (b, t) in spikes[:3]:
        body.cone(V((b[0] + (t[0] - b[0]) * 0.72, b[1] + (t[1] - b[1]) * 0.72, b[2] + (t[2] - b[2]) * 0.72)), V(t), 0.012, "hair_hi", segs=5)

    sec = build_npcs.add_torso(body, hs, "skin", "leather", "pants", open_v=True, belt_pal="leather_hi",
                               buckle_pal="stud_silver", pelvis_pal="pants")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.020, 0.150, 0.82, 1.07, "leather", "leather_hi", lift=0.013)
        # Red panel + electric-yellow stripe down each side of the vest
        _panel(body, sec, hs, [(0.100 * sd, 0.830), (0.120 * sd, 0.830), (0.134 * sd, 1.045), (0.108 * sd, 1.060)], "yellow", "yellow_dk", off=0.018)
        _panel(body, sec, hs, [(0.036 * sd, 0.900), (0.066 * sd, 0.900), (0.080 * sd, 1.060), (0.046 * sd, 1.070)], "red", "red_dk", off=0.016)
        for zs in (0.92, 0.98, 1.04):
            body.octa((0.090 * sd, sec.front_y(0.090 * sd, zs * hs) - 0.030, zs * hs), 0.010, 0.008, 0.010, "stud_silver")
    # Electric-yellow stripe + chain on belt
    _ring_band(body, sec, hs, 0.790, 0.806, "yellow", grow=0.011)
    T._add_dress_collar(body, hs, "leather", "leather_hi")

    build_npcs.add_standard_limbs(body, hs, "skin", "skin", "skin", "pants", "pants_dk", "boot", "sole",
                                  hand_key="glove", finger_key="skin", cuff_pal="yellow",
                                  shoe_accent="boot_cuff", shoe_style="boot")
    # Studded wristbands
    for sd, tg in ((1, "forearm_l"), (-1, "forearm_r")):
        body.tag = tg
        body.limb([(V((0.241 * sd, -0.017, 0.768 * hs)), 0.044, 0.045), (V((0.244 * sd, -0.022, 0.744 * hs)), 0.044, 0.045)],
                  "leather", segs=10, cap_start="leather", cap_end="leather")
        body.octa((0.241 * sd, -0.062, 0.756 * hs), 0.008, 0.008, 0.008, "stud_silver")
    return _finish("RockerJoe", "rocker_joe", col, mat_pal, body, hs, head_c, 416, 0.81)


# --------------------------------------------------------------------------------------
# 7. Gambler Joe: fedora, burgundy/green waistcoat, gold coin
# --------------------------------------------------------------------------------------
def build_gambler_joe() -> np.ndarray:
    hs = 1.02
    pal = {
        "skin": SKIN,
        "hair": "#2a1b12",
        "hair_dk": "#1a100a",
        "hat": "#292524",
        "hat_dk": "#1c1917",
        "hat_band": "#166534",
        "burgundy": "#7f1d1d",
        "burgundy_hi": "#991b1b",
        "green": "#15803d",
        "green_dk": "#14532d",
        "shirt": "#f1f5f9",
        "tie": "#15803d",
        "gold": "#d4a017",
        "coin_gold": "#fbbf24",
        "pants": "#14532d",
        "pants_dk": "#052e16",
        "shoe": "#1c1917",
        "shoe_acc": "#44403c",
        "sole": "#0c0a09",
        "belt_dk": "#1c1917",
    }
    col, mat_pal, head_c, body = T._init_trainer("GamblerJoe", pal, hs, seed=407)
    _std_head_hair(body, hs, "hair", "hair_dk")
    _brim(body, hs, 1.456, (0.178, 0.228, 0.292), "hat", "hat_dk", front_lift=0.020, wave=0.012)
    _dome(
        body,
        hs,
        [
            (1.466, 0.010, 0.184, 0.178),
            (1.506, 0.010, 0.180, 0.174),
            (1.560, 0.010, 0.170, 0.162),
            (1.612, 0.010, 0.150, 0.136),
            (1.640, 0.010, 0.118, 0.090),
        ],
        lambda k, _i: "hat_band" if k == 0 else "hat",
        "hat_dk",
        "hat",
    )
    # Fedora centre pinch crease
    body.box((0.0, 0.010, 1.642 * hs), 0.030, 0.150, 0.012, "hat_dk")

    sec = build_npcs.add_torso(body, hs, "shirt", "burgundy", "burgundy_hi", open_v=True, belt_pal="belt_dk",
                               buckle_pal="gold", pelvis_pal="pants")
    T._add_dress_collar(body, hs, "shirt", "burgundy")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.022, 0.150, 0.80, 1.07, "burgundy", "burgundy_hi", lift=0.011)
        _panel(body, sec, hs, [(0.020 * sd, 1.000), (0.096 * sd, 1.074), (0.072 * sd, 1.104), (0.010 * sd, 1.040)], "green", "green_dk", off=0.015)
    _buttons(body, sec, hs, (0.86, 0.92, 0.98), "gold", x=0.0, size=0.010)
    fy = sec.front_y(0.0, 1.05 * hs)
    body.octa((0.0, fy - 0.014, 1.078 * hs), 0.020, 0.012, 0.016, "tie")
    body.plate([V((-0.012, fy - 0.014, 1.064 * hs)), V((0.012, fy - 0.014, 1.064 * hs)), V((0.016, sec.front_y(0, 0.92 * hs) - 0.010, 0.920 * hs)),
                V((-0.016, sec.front_y(0, 0.92 * hs) - 0.010, 0.920 * hs))], V((0.0, -0.006, 0.0)), "tie")
    # Pocket-watch gold chain
    body.limb([(V((0.060, sec.front_y(0.06, 0.96 * hs) - 0.020, 0.960 * hs)), 0.003, 0.003),
               (V((0.010, sec.front_y(0.01, 0.90 * hs) - 0.026, 0.880 * hs)), 0.003, 0.003),
               (V((-0.070, sec.front_y(-0.07, 0.90 * hs) - 0.020, 0.910 * hs)), 0.003, 0.003)], "gold", segs=4, cap_start="gold", cap_end="gold")

    build_npcs.add_standard_limbs(body, hs, "shirt", "shirt", "skin", "pants", "pants_dk", "shoe", "sole",
                                  cuff_pal="burgundy", shoe_accent="shoe_acc", shoe_style="dress_shoe")
    # Gold coin pinched in viewer-left hand (flat disc facing front)
    body.tag = "forearm_l"
    h = _hand(1, hs)
    body.limb([(V((h.x + 0.010, h.y - 0.052, h.z + 0.060)), 0.044, 0.044), (V((h.x + 0.010, h.y - 0.064, h.z + 0.060)), 0.044, 0.044)],
              "coin_gold", segs=12, cap_start="coin_gold", cap_end="coin_gold", up_hint=V((0, 0, 1)))
    return _finish("GamblerJoe", "gambler_joe", col, mat_pal, body, hs, head_c, 417, 0.82)


# --------------------------------------------------------------------------------------
# 8. Cue Ball Joe: shaven head + bandana, white tank, denim vest, jeans, billiard cue on strap
# --------------------------------------------------------------------------------------
def build_cue_ball_joe() -> np.ndarray:
    hs = 1.04
    pal = {
        "skin": SKIN,
        "bandana": "#b91c1c",
        "bandana_dk": "#7f1d1d",
        "bandana_dot": "#fee2e2",
        "tank": "#f1f5f9",
        "denim": "#3b6aa8",
        "denim_dk": "#264a7a",
        "stitch": "#fbbf24",
        "pants": "#2f4f7f",
        "pants_dk": "#1e3a5f",
        "belt_blk": "#1c1917",
        "buckle": "#e5e7eb",
        "boot": "#44403c",
        "boot_acc": "#78716c",
        "sole": "#1c1917",
        "pack": "#78350f",
        "pack_dk": "#451a03",
        "cue_wood": "#d6a05a",
        "cue_tip": "#38bdf8",
        "cue_dk": "#3f2a1a",
        "strap": "#1c1917",
    }
    col, mat_pal, head_c, body = T._init_trainer("CueBallJoe", pal, hs, seed=408)
    body.tag = "head"
    # Shaven scalp (skin dome) + wrapped bandana with rear knot
    _dome(
        body,
        hs,
        [
            (1.452, 0.012, 0.188, 0.172),
            (1.492, 0.012, 0.192, 0.176),
            (1.540, 0.012, 0.188, 0.172),
            (1.600, 0.012, 0.150, 0.138),
            (1.632, 0.012, 0.088, 0.082),
        ],
        lambda k, _i: "bandana" if k < 2 else "bandana_dk",
        "bandana_dk",
        "bandana_dk",
    )
    body.octa((0.0, 0.196, 1.500 * hs), 0.030, 0.026, 0.026, "bandana_dk")
    for sx in (-0.034, 0.034):
        body.cone((sx * 0.4, 0.198, 1.495 * hs), (sx * 1.5, 0.255, 1.395 * hs), 0.020, "bandana", segs=4)
    for dx in (-0.06, 0.0, 0.06):
        body.octa((dx, -0.182 + 0.005 * abs(dx) * 5, 1.510 * hs), 0.008, 0.004, 0.008, "bandana_dot")

    sec = build_npcs.add_torso(body, hs, "tank", "tank", "pants", open_v=True, belt_pal="belt_blk",
                               buckle_pal="buckle", pelvis_pal="pants")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.040, 0.158, 0.80, 1.06, "denim", "denim_dk", lift=0.013)
        _panel(body, sec, hs, [(0.052 * sd, 0.88), (0.090 * sd, 0.88), (0.090 * sd, 0.94), (0.052 * sd, 0.94)], "denim_dk", off=0.016)

    # Billiard cue slung on the back with a diagonal chest strap
    body.tag = "pack"
    body.limb([(V((-0.130, 0.178, 0.520 * hs)), 0.016, 0.016), (V((0.002, 0.182, 1.000 * hs)), 0.013, 0.013),
               (V((0.110, 0.186, 1.380 * hs)), 0.011, 0.011), (V((0.126, 0.186, 1.700 * hs)), 0.009, 0.009)],
              "cue_wood", segs=6, cap_start="cue_dk", cap_end="cue_tip")
    body.limb([(V((-0.140, 0.176, 0.500 * hs)), 0.019, 0.019), (V((-0.132, 0.178, 0.590 * hs)), 0.021, 0.021)],
              "cue_dk", segs=6, cap_start="cue_dk", cap_end="cue_dk")
    build_npcs._add_over_shoulder_strap(body, 1, sec, hs, pal_strap="strap", pal_buckle="buckle", apron_mode=False)

    build_npcs.add_standard_limbs(body, hs, "skin", "skin", "skin", "pants", "pants_dk", "boot", "sole",
                                  cuff_pal="denim_dk", shoe_accent="boot_acc", shoe_style="boot")
    return _finish("CueBallJoe", "cue_ball_joe", col, mat_pal, body, hs, head_c, 418, 0.83)


# --------------------------------------------------------------------------------------
# 9. Tamer Joe: khaki/maroon ringmaster coat, short top hat, belt, boots, coiled whip + baton
# --------------------------------------------------------------------------------------
def build_tamer_joe() -> np.ndarray:
    hs = 1.03
    pal = {
        "skin": SKIN,
        "hair": "#3b2a1c",
        "hair_dk": "#241810",
        "hat": "#7f1d1d",
        "hat_dk": "#450a0a",
        "hat_band": "#c9a35a",
        "maroon": "#9f1239",
        "maroon_dk": "#6b0f27",
        "khaki": "#c9b07a",
        "khaki_dk": "#a38c57",
        "shirt": "#f8fafc",
        "gold": "#d4a017",
        "belt_brn": "#5a3a1e",
        "whip": "#6b4423",
        "whip_dk": "#3f2a1a",
        "pants": "#d9c58f",
        "pants_dk": "#a38c57",
        "boot": "#3f2a1a",
        "boot_cuff": "#c9a35a",
        "sole": "#1c1008",
        "glove": "#f8fafc",
    }
    col, mat_pal, head_c, body = T._init_trainer("TamerJoe", pal, hs, seed=409)
    _std_head_hair(body, hs, "hair", "hair_dk")
    _brim(body, hs, 1.452, (0.176, 0.208, 0.230), "hat", "hat_dk", front_lift=0.008, wave=0.008)
    _dome(
        body,
        hs,
        [
            (1.462, 0.010, 0.176, 0.170),
            (1.505, 0.010, 0.170, 0.164),
            (1.525, 0.010, 0.172, 0.166),
            (1.610, 0.010, 0.168, 0.162),
            (1.652, 0.010, 0.164, 0.158),
        ],
        lambda k, _i: "hat_band" if k < 2 else "hat",
        "hat_dk",
        "hat",
    )

    sec = build_npcs.add_torso(body, hs, "shirt", "maroon", "maroon_dk", open_v=True, belt_pal="belt_brn",
                               buckle_pal="gold", pelvis_pal="pants")
    T._add_dress_collar(body, hs, "maroon_dk", "maroon")
    for sd in (1, -1):
        # Khaki coat lapels + double gold buttons + epaulettes
        _vest_side(body, sec, hs, sd, 0.012, 0.100, 0.80, 1.08, "khaki", "khaki_dk", lift=0.010)
        _buttons(body, sec, hs, (0.84, 0.92, 1.00), "gold", x=0.062 * sd, size=0.009)
        body.tag = "arm_l" if sd == 1 else "arm_r"
        body.box((0.184 * sd, 0.004, 1.092 * hs), 0.078, 0.052, 0.014, "gold")
    # Short coat skirts
    _skirt(body, hs, "maroon", "maroon_dk", 0.760, 0.560, flare=1.25, rows=3)

    build_npcs.add_standard_limbs(body, hs, "maroon", "maroon", "skin", "pants", "pants_dk", "boot", "sole",
                                  hand_key="glove", finger_key="glove", cuff_pal="khaki",
                                  shoe_accent="boot_cuff", shoe_style="boot")
    # Coiled whip on left hip
    body.tag = "hips"
    for k in range(3):
        _torus(body, (0.168, 0.010, (0.700 - 0.020 * k) * hs), 0.044 - 0.003 * k, 0.010, "whip", plane="xy", n=10, m=4, ry=0.040 - 0.003 * k)
    body.limb([(V((0.150, 0.020, 0.720 * hs)), 0.012, 0.012), (V((0.150, 0.040, 0.600 * hs)), 0.011, 0.011)], "whip_dk", segs=6,
              cap_start="whip_dk", cap_end="whip")
    # Baton in viewer-right hand
    body.tag = "forearm_r"
    h = _hand(-1, hs)
    body.limb([(V((h.x - 0.004, h.y - 0.080, h.z - 0.010)), 0.010, 0.010), (V((h.x - 0.004, h.y - 0.080, h.z + 0.180)), 0.011, 0.011)],
              "whip_dk", segs=6, cap_start="gold", cap_end="gold")
    return _finish("TamerJoe", "tamer_joe", col, mat_pal, body, hs, head_c, 419, 0.82)


# --------------------------------------------------------------------------------------
# 10. Bird Keeper Joe: aviator cap w/ goggles, olive feather-trimmed jacket, binoculars
# --------------------------------------------------------------------------------------
def build_bird_keeper_joe() -> np.ndarray:
    hs = 1.01
    pal = {
        "skin": SKIN,
        "hair": "#6b4423",
        "hair_dk": "#43290f",
        "cap": "#92643a",
        "cap_dk": "#5c3d1e",
        "fleece": "#f1e6cf",
        "goggle_band": "#3f2a1a",
        "goggle_rim": "#d4a017",
        "lens": "#7dd3fc",
        "olive": "#65763a",
        "olive_dk": "#454f26",
        "shirt": "#e7dcc0",
        "feather_a": "#f97316",
        "feather_b": "#38bdf8",
        "feather_c": "#f8fafc",
        "bino": "#27272a",
        "bino_lens": "#38bdf8",
        "strap": "#3f2a1a",
        "belt_brn": "#5a3a1e",
        "buckle": "#d4d4d8",
        "pants": "#7a5c36",
        "pants_dk": "#5a4226",
        "boot": "#4a2f18",
        "boot_acc": "#92643a",
        "sole": "#1c1008",
    }
    col, mat_pal, head_c, body = T._init_trainer("BirdKeeperJoe", pal, hs, seed=410)
    _std_head_hair(body, hs, "hair", "hair_dk")
    # Leather aviator cap + fleece ear flaps
    _dome(
        body,
        hs,
        [
            (1.452, 0.012, 0.190, 0.176),
            (1.506, 0.012, 0.194, 0.180),
            (1.570, 0.012, 0.182, 0.168),
            (1.624, 0.012, 0.144, 0.132),
            (1.654, 0.012, 0.080, 0.074),
        ],
        lambda k, _i: "fleece" if k == 0 else "cap",
        "cap_dk",
        "cap",
    )
    for sd in (1, -1):
        body.limb([(V((0.176 * sd, 0.010, 1.455 * hs)), 0.038, 0.050), (V((0.186 * sd, 0.016, 1.380 * hs)), 0.042, 0.054),
                   (V((0.178 * sd, 0.022, 1.310 * hs)), 0.030, 0.040)], "cap", segs=8, cap_start="cap", cap_end="fleece")
    # Aviator goggles resting on the cap above the brows
    gz, gy = 1.35 * hs + 0.094, -0.168
    body.limb([(V((-0.186, 0.000, gz)), 0.007, 0.007), (V((-0.150, -0.130, gz)), 0.007, 0.007), (V((0.150, -0.130, gz)), 0.007, 0.007),
               (V((0.186, 0.000, gz)), 0.007, 0.007)], "goggle_band", segs=4, cap_start="goggle_band", cap_end="goggle_band")
    for sd in (1, -1):
        body.box((0.066 * sd, gy + 0.004, gz), 0.080, 0.014, 0.034, "goggle_rim")
        body.box((0.066 * sd, gy - 0.003, gz), 0.064, 0.008, 0.022, "lens")

    sec = build_npcs.add_torso(body, hs, "shirt", "olive", "olive_dk", open_v=True, belt_pal="belt_brn",
                               buckle_pal="buckle", pelvis_pal="pants")
    # Feather-trimmed collar: ring of tapered feathers around the neckline
    T._add_dress_collar(body, hs, "fleece", "olive_dk")
    body.tag = "chest"
    fcols = ("feather_a", "feather_b", "feather_c")
    for i in range(9):
        ang = math.radians(-60 + 300 * i / 8)
        bx, by = math.cos(ang) * 0.118, 0.008 + math.sin(ang) * 0.100
        tx, ty = math.cos(ang) * 0.172, 0.008 + math.sin(ang) * 0.140
        body.cone(V((bx, by, 1.100 * hs)), V((tx, ty, 1.020 * hs)), 0.022, fcols[i % 3], segs=4)
    # Pockets
    for sd in (1, -1):
        _panel(body, sec, hs, [(0.070 * sd, 0.82), (0.130 * sd, 0.82), (0.130 * sd, 0.88), (0.070 * sd, 0.88)], "olive_dk", off=0.014)
    # Binoculars hanging on the chest
    body.tag = "chest"
    fy = sec.front_y(0.0, 0.93 * hs)
    for sd in (1, -1):
        body.limb([(V((0.030 * sd, fy - 0.014, 0.910 * hs)), 0.026, 0.026), (V((0.030 * sd, fy - 0.070, 0.915 * hs)), 0.030, 0.030)],
                  "bino", segs=8, cap_start="bino", cap_end="bino_lens", up_hint=V((0, 0, 1)))
    body.box((0.0, fy - 0.034, 0.916 * hs), 0.030, 0.024, 0.022, "bino")
    body.limb([(V((-0.050, fy - 0.010, 0.930 * hs)), 0.0035, 0.0035), (V((0.0, 0.0, 1.150 * hs)), 0.0035, 0.0035),
               (V((0.050, fy - 0.010, 0.930 * hs)), 0.0035, 0.0035)], "strap", segs=4, cap_start="strap", cap_end="strap")

    build_npcs.add_standard_limbs(body, hs, "olive", "olive", "skin", "pants", "pants_dk", "boot", "sole",
                                  cuff_pal="olive_dk", shoe_accent="boot_acc", shoe_style="trail_boot")
    return _finish("BirdKeeperJoe", "bird_keeper_joe", col, mat_pal, body, hs, head_c, 420, 0.81)


# --------------------------------------------------------------------------------------
# 11. Camper Joe: forest-green scout cap, tan utility shirt, red neckerchief, backpack
# --------------------------------------------------------------------------------------
def build_camper_joe() -> np.ndarray:
    hs = 0.97
    pal = {
        "skin": SKIN,
        "hair": "#8a4b21",
        "hair_dk": "#5e3214",
        "cap": "#166534",
        "cap_dk": "#14532d",
        "cap_trim": "#fde68a",
        "tan": "#d6b87a",
        "tan_dk": "#b4955a",
        "red": "#dc2626",
        "red_dk": "#991b1b",
        "badge": "#f59e0b",
        "belt_brn": "#5a3a1e",
        "buckle": "#d4d4d8",
        "pants": "#9a7b4a",
        "pants_dk": "#7a5f36",
        "socks": "#f1f5f9",
        "boot": "#4a2f18",
        "boot_acc": "#16a34a",
        "sole": "#1c1008",
        "pack": "#b45309",
        "pack_dk": "#78350f",
        "roll": "#2563eb",
    }
    col, mat_pal, head_c, body = T._init_trainer("CamperJoe", pal, hs, seed=411)
    _std_head_hair(body, hs, "hair", "hair_dk")
    T._add_peaked_cap(body, hs, "cap", "cap_dk", "cap_trim", "cap", badge_pal="badge")

    sec = build_npcs.add_torso(body, hs, "tan", "tan", "tan_dk", open_v=True, belt_pal="belt_brn",
                               buckle_pal="buckle", pelvis_pal="pants")
    T._add_dress_collar(body, hs, "tan_dk", "tan")
    for sd in (1, -1):
        for z0 in (0.90,):
            _panel(body, sec, hs, [(0.056 * sd, z0), (0.108 * sd, z0), (0.108 * sd, z0 + 0.062), (0.056 * sd, z0 + 0.062)], "tan_dk", off=0.013)
    # Red neckerchief (triangle) + woggle
    body.tag = "chest"
    body.loft([core.ellipse_ring(0.0, 0.008, 1.074 * hs, 0.108, 0.094, 12), core.ellipse_ring(0.0, 0.008, 1.108 * hs, 0.100, 0.088, 12)],
              "red", cap_start="red_dk", cap_end="red_dk")
    fy = sec.front_y(0.0, 1.0 * hs)
    body.plate([V((-0.070, sec.front_y(-0.07, 1.070 * hs) - 0.010, 1.070 * hs)), V((0.070, sec.front_y(0.07, 1.070 * hs) - 0.010, 1.070 * hs)),
                V((0.0, fy - 0.014, 0.930 * hs))], V((0.0, -0.007, 0.0)), "red", "red_dk")
    body.octa((0.0, sec.front_y(0.0, 1.0 * hs) - 0.018, 1.006 * hs), 0.014, 0.010, 0.014, "badge")

    # Backpack + sleeping roll + straps
    body.tag = "pack"
    pack_sec = core.Sec([(0.72 * hs, 0.170, 0.108, 0.064, 0.066), (0.84 * hs, 0.180, 0.120, 0.074, 0.076),
                         (0.98 * hs, 0.172, 0.112, 0.070, 0.072), (1.04 * hs, 0.164, 0.074, 0.050, 0.052)], pf=0.82, pb=0.82)
    body.loft([pack_sec.ring(z, 10) for z in pack_sec.z], "pack", cap_start="pack_dk", cap_end="pack_dk")
    body.limb([(V((-0.146, 0.186, 1.052 * hs)), 0.050, 0.050), (V((0.146, 0.186, 1.052 * hs)), 0.050, 0.050)], "roll", segs=10,
              cap_start="pack_dk", cap_end="pack_dk")
    for sd in (1, -1):
        build_npcs._add_over_shoulder_strap(body, sd, sec, hs, pal_strap="pack_dk", pal_buckle="buckle", apron_mode=False)

    build_npcs.add_standard_limbs(body, hs, "tan", "tan", "skin", "pants", "skin", "boot", "sole",
                                  cuff_pal="tan_dk", shoe_accent="boot_acc", shoe_style="trail_boot", shorts=True)
    return _finish("CamperJoe", "camper_joe", col, mat_pal, body, hs, head_c, 421, 0.78)


# --------------------------------------------------------------------------------------
# 12. Picnicker Joe: straw sun hat, yellow camp bodice + mint skirt, woven basket, canteen
# --------------------------------------------------------------------------------------
def build_picnicker_joe() -> np.ndarray:
    hs = 0.96
    pal = {
        "skin": SKIN,
        "hair": "#6b3a1c",
        "hair_dk": "#46250f",
        "hat": "#eccd7c",
        "hat_dk": "#c9a653",
        "hat_band": "#6ee7b7",
        "yellow": "#fde047",
        "yellow_dk": "#eab308",
        "mint": "#86efac",
        "mint_dk": "#34d399",
        "white": "#f8fafc",
        "ribbon": "#f472b6",
        "basket": "#b9854a",
        "basket_dk": "#8a5e2e",
        "check": "#ef4444",
        "canteen": "#4ade80",
        "strap": "#78350f",
        "socks": "#f8fafc",
        "sandal": "#a16207",
        "sandal_acc": "#fde047",
        "sole": "#451a03",
    }
    col, mat_pal, head_c, body = T._init_trainer("PicnickerJoe", pal, hs, seed=412)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.125, z_top_off=0.258)
    for sd in (1, -1):
        body.lock([V((0.150 * sd, 0.040, 1.400 * hs)), V((0.180 * sd, 0.060, 1.250 * hs)), V((0.150 * sd, 0.050, 1.090 * hs)),
                   V((0.170 * sd, 0.040, 0.960 * hs))], width=0.058, thick=0.030, center=V((0.0, 0.0, 1.20 * hs)), pal="hair",
                  samples=3, root=0.85, tip_pow=1.3)
        body.octa((0.160 * sd, 0.046, 1.110 * hs), 0.022, 0.022, 0.016, "ribbon")
    # Straw sun hat with mint band
    _brim(body, hs, 1.460, (0.184, 0.255, 0.336), "hat", "hat_dk", front_lift=0.014, wave=0.008)
    _dome(
        body,
        hs,
        [
            (1.468, 0.010, 0.188, 0.188),
            (1.506, 0.010, 0.184, 0.184),
            (1.572, 0.010, 0.162, 0.162),
            (1.615, 0.010, 0.128, 0.128),
        ],
        lambda k, _i: "hat_band" if k == 0 else "hat",
        "hat_dk",
        "hat",
    )

    sec = build_npcs.add_torso(body, hs, "white", "yellow", "yellow_dk", open_v=True, pelvis_pal="mint")
    T._add_dress_collar(body, hs, "white", "yellow_dk")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.010, 0.120, 0.82, 1.06, "yellow", "yellow_dk", lift=0.008)
    _ring_band(body, sec, hs, 0.746, 0.790, "mint_dk", grow=0.009)
    body.octa((0.0, sec.front_y(0.0, 0.77 * hs) - 0.020, 0.77 * hs), 0.020, 0.010, 0.018, "ribbon")
    _skirt(body, hs, "mint", "mint_dk", 0.750, 0.480, flare=1.42, pleat=0.04)

    build_npcs.add_standard_limbs(body, hs, "yellow", "skin", "skin", "mint_dk", "skin", "sandal", "sole",
                                  cuff_pal="white", shoe_accent="sandal_acc", shoe_style="loafer", shorts=True)
    # Woven basket on viewer-left forearm (handle over hand)
    body.tag = "forearm_l"
    h = _hand(1, hs)
    _torus(body, (h.x + 0.010, h.y - 0.012, h.z - 0.004), 0.050, 0.008, "basket_dk", plane="xz", n=10, m=4, ry=0.058)
    body.loft([core.ellipse_ring(h.x + 0.010, h.y - 0.010, h.z - 0.200, 0.080, 0.062, 10),
               core.ellipse_ring(h.x + 0.010, h.y - 0.010, h.z - 0.130, 0.100, 0.078, 10),
               core.ellipse_ring(h.x + 0.010, h.y - 0.010, h.z - 0.075, 0.104, 0.082, 10)], lambda k, _i: "basket" if k == 0 else "basket_dk",
              cap_start="basket_dk", cap_end="check")
    # Canteen on a strap at the right hip
    body.tag = "hips"
    body.limb([(V((-0.176, 0.000, 0.560 * hs)), 0.046, 0.030), (V((-0.176, 0.012, 0.540 * hs)), 0.050, 0.034)], "canteen", segs=10,
              cap_start="canteen", cap_end="canteen", up_hint=V((0, 0, 1)))
    body.sphere((-0.178, -0.012, 0.600 * hs), 0.014, 0.014, 0.016, "strap", segs=6, rings=3)
    return _finish("PicnickerJoe", "picnicker_joe", col, mat_pal, body, hs, head_c, 422, 0.78)


# --------------------------------------------------------------------------------------
# 13. Pokemaniac Joe: hooded reptile/dinosaur onesie with ears, back spines & tail
# --------------------------------------------------------------------------------------
def build_pokemaniac_joe() -> np.ndarray:
    hs = 1.00
    pal = {
        "skin": SKIN,
        "hood": "#16a34a",
        "hood_dk": "#166534",
        "suit": "#22a06b",
        "suit_dk": "#15803d",
        "belly_cream": "#fef3c7",
        "teal": "#0d9488",
        "teal_dk": "#115e59",
        "fin": "#2dd4bf",
        "spine_c": "#0f766e",
        "bump": "#fde68a",
        "bump_dk": "#a16207",
        "claw_cream": "#fef9c3",
        "sole": "#14532d",
        "shoe": "#15803d",
        "shoe_acc": "#fef9c3",
        "tooth_white": "#f8fafc",
    }
    col, mat_pal, head_c, body = T._init_trainer("PokemaniacJoe", pal, hs, seed=413)
    body.tag = "head"
    # Hood: wraps skull/back/sides (face + brows open) with a front hem band
    build_npcs.add_hair_cap(body, hs, "hood", "hood_dk", z_start_off=-0.110, z_top_off=0.272)
    T._add_sideburns(body, hs, "hood_dk", z_bot=1.345)
    body.loft([core.ellipse_ring(0.0, 0.012, 1.446 * hs, 0.186, 0.168, 16), core.ellipse_ring(0.0, 0.012, 1.472 * hs, 0.190, 0.172, 16)],
              "teal", cap_start="teal_dk", cap_end="teal")
    # Dino snout-ridge bumps + eye bumps on hood crown
    for sd in (1, -1):
        body.sphere((0.072 * sd, -0.040, 1.614 * hs), 0.044, 0.044, 0.036, "bump", segs=8, rings=4)
        body.sphere((0.072 * sd, -0.062, 1.618 * hs), 0.020, 0.012, 0.020, "bump_dk", segs=6, rings=3)
        # Little reptile ears / side fins
        body.cone((0.186 * sd, 0.020, 1.505 * hs), (0.290 * sd, 0.040, 1.560 * hs), (0.044, 0.030), "fin", segs=4)
    # Dorsal spines running over hood and down the back
    for z, y, h in ((1.690, -0.004, 0.060), (1.665, 0.060, 0.058), (1.600, 0.130, 0.060), (1.500, 0.182, 0.056), (1.380, 0.194, 0.050)):
        body.cone(V((0.0, y, z * hs)), V((0.0, y + 0.040, (z + h) * hs)), (0.030, 0.012), "spine_c", segs=4)

    sec = build_npcs.add_torso(body, hs, "belly_cream", "suit", "suit_dk", open_v=True, pelvis_pal="suit_dk")
    # Cream belly plate (zip front) + hood collar ring
    _panel(body, sec, hs, [(-0.062, 0.78), (0.062, 0.78), (0.074, 1.04), (-0.074, 1.04)], "belly_cream", "suit", off=0.010, tag="spine")
    T._add_dress_collar(body, hs, "hood_dk", "teal")
    for i, z in enumerate((0.86, 0.93, 1.00)):
        _panel(body, sec, hs, [(-0.050, z), (0.050, z), (0.054, z + 0.010), (-0.054, z + 0.010)], "suit_dk", off=0.013, tag="chest")
    # Spine row down the back (rig: chest/spine)
    body.tag = "chest"
    for z in (1.050, 0.950):
        body.cone(V((0.0, 0.150, z * hs)), V((0.0, 0.210, (z + 0.040) * hs)), (0.032, 0.012), "spine_c", segs=4)
    body.tag = "spine"
    body.cone(V((0.0, 0.150, 0.860 * hs)), V((0.0, 0.210, 0.900 * hs)), (0.032, 0.012), "spine_c", segs=4)
    # Tail
    body.tag = "hips"
    body.limb([(V((0.0, 0.110, 0.700 * hs)), 0.058, 0.058), (V((0.0, 0.250, 0.600 * hs)), 0.046, 0.046),
               (V((0.0, 0.390, 0.470 * hs)), 0.034, 0.034), (V((0.0, 0.500, 0.360 * hs)), 0.018, 0.018)],
              "suit", segs=8, cap_start="suit", cap_end="teal", up_hint=V((0, 0, 1)))
    for y, z, h in ((0.200, 0.640, 0.050), (0.320, 0.540, 0.044), (0.430, 0.420, 0.036)):
        body.cone(V((0.0, y, z * hs + 0.020)), V((0.0, y + 0.030, z * hs + 0.020 + h)), (0.026, 0.012), "spine_c", segs=4)

    build_npcs.add_standard_limbs(body, hs, "suit", "suit", "skin", "suit", "suit_dk", "shoe", "sole",
                                  hand_key="suit", finger_key="claw_cream", cuff_pal="teal",
                                  shoe_accent="shoe_acc", shoe_style="trail_boot")
    # Claw tips at the toes
    for sd, tg in ((1, "foot_l"), (-1, "foot_r")):
        body.tag = tg
        for dx in (-0.024, 0.0, 0.024):
            body.cone(V((0.098 * sd + dx, -0.108, 0.030)), V((0.098 * sd + dx * 1.2, -0.146, 0.026)), 0.012, "claw_cream", segs=4)
    return _finish("PokemaniacJoe", "pokemaniac_joe", col, mat_pal, body, hs, head_c, 423, 0.82)


# --------------------------------------------------------------------------------------
# 14. Youngster Joe: backwards blue cap, red/white tee, denim shorts, sneakers
# --------------------------------------------------------------------------------------
def build_youngster_joe() -> np.ndarray:
    hs = 0.93
    pal = {
        "skin": SKIN,
        "hair": "#4a2c17",
        "hair_dk": "#2f1a0c",
        "cap": "#2563eb",
        "cap_dk": "#1e3a8a",
        "cap_trim": "#f8fafc",
        "tee_red": "#dc2626",
        "tee_red_dk": "#991b1b",
        "white": "#f8fafc",
        "white_dk": "#cbd5e1",
        "shorts": "#3b6aa8",
        "shorts_dk": "#264a7a",
        "stitch": "#fbbf24",
        "socks": "#f8fafc",
        "shoe": "#f8fafc",
        "shoe_acc": "#dc2626",
        "sole": "#475569",
        "belt_blk": "#1f2937",
        "buckle": "#e5e7eb",
    }
    col, mat_pal, head_c, body = T._init_trainer("YoungsterJoe", pal, hs, seed=414)
    _std_head_hair(body, hs, "hair", "hair_dk")
    # Floppy front tuft peeking above brows (cap is turned backwards)
    body.lock([V((-0.06, -0.110, 1.490 * hs)), V((0.02, -0.150, 1.480 * hs)), V((0.10, -0.150, 1.455 * hs))], width=0.060,
              thick=0.026, center=V((0.0, 0.0, 1.42 * hs)), pal="hair", samples=2, root=0.80, tip_pow=1.3)
    # Backwards cap: dome + curved visor facing the BACK (+Y)
    _dome(
        body,
        hs,
        [
            (1.470, 0.016, 0.186, 0.172),
            (1.516, 0.016, 0.192, 0.178),
            (1.576, 0.016, 0.180, 0.166),
            (1.628, 0.016, 0.142, 0.130),
            (1.664, 0.016, 0.082, 0.076),
        ],
        lambda k, _i: "cap_trim" if k == 0 else "cap",
        "cap_dk",
        "cap",
    )
    body.sphere((0.0, 0.016, 1.668 * hs), 0.018, 0.018, 0.010, "cap_trim", segs=8, rings=4)
    body.octa((0.0, -0.178, 1.540 * hs), 0.026, 0.010, 0.026, "cap_trim")
    vt, vb = [], []
    for r in range(3):
        t = r / 2.0
        rt, rb = [], []
        for c in range(9):
            u = -1.0 + 2.0 * c / 8
            ang = u * math.radians(62)
            reach = 0.150 + 0.126 * t * (1.0 - 0.16 * u * u)
            x = math.sin(ang) * reach * (1.0 - 0.12 * t)
            y = 0.016 + math.cos(ang) * reach
            z = 1.482 * hs - 0.012 * u * u + 0.006 * t
            rt.append(V((x, y, z + 0.013 - 0.004 * t)))
            rb.append(V((x, y, z)))
        vt.append(rt)
        vb.append(rb)
    body.shell(vt, vb, "cap", "cap_dk", "cap_dk")

    sec = build_npcs.add_torso(body, hs, "tee_red", "tee_red", "tee_red_dk", open_v=False, belt_pal="belt_blk",
                               buckle_pal="buckle", pelvis_pal="shorts")
    # Ringer tee: white crew collar + white chest stripe
    _ring_band(body, sec, hs, 0.935, 0.975, "white", grow=0.007)
    T._add_dress_collar(body, hs, "white", "tee_red_dk")
    _panel(body, sec, hs, [(-0.034, 0.84), (0.034, 0.84), (0.034, 0.90), (-0.034, 0.90)], "white", off=0.010)

    build_npcs.add_standard_limbs(body, hs, "tee_red", "skin", "skin", "shorts", "skin", "shoe", "sole",
                                  cuff_pal="white", shoe_accent="shoe_acc", shoe_style="trail_boot", shorts=True)
    return _finish("YoungsterJoe", "youngster_joe", col, mat_pal, body, hs, head_c, 424, 0.76)


# --------------------------------------------------------------------------------------
# 15. Silph President: silver hair, navy executive suit, burgundy tie, glasses
# --------------------------------------------------------------------------------------
def build_silph_president() -> np.ndarray:
    hs = 1.03
    pal = {
        "skin": SKIN,
        "hair": "#cbd5e1",
        "hair_dk": "#94a3b8",
        "navy": "#1e293b",
        "navy_hi": "#334155",
        "navy_dk": "#0f172a",
        "shirt": "#f8fafc",
        "tie": "#7f1d1d",
        "tie_dk": "#450a0a",
        "gold": "#d4a017",
        "frame": "#d4a017",
        "pocket_sq": "#f1f5f9",
        "pants": "#1e293b",
        "pants_dk": "#0f172a",
        "shoe": "#0c0a09",
        "shoe_acc": "#292524",
        "sole": "#050505",
        "belt_blk": "#0c0a09",
    }
    col, mat_pal, head_c, body = T._init_trainer("SilphPresident", pal, hs, seed=415)
    _std_head_hair(body, hs, "hair", "hair_dk")
    # Distinguished swept-back silver quiff + dense back volume
    for path, w, th, pk in (
        ([V((0.00, -0.105, 1.500 * hs)), V((0.00, -0.095, 1.560 * hs)), V((0.00, 0.000, 1.605 * hs)), V((0.00, 0.100, 1.610 * hs))], 0.150, 0.040, "hair"),
        ([V((0.00, 0.100, 1.540 * hs)), V((0.00, 0.190, 1.480 * hs)), V((0.00, 0.215, 1.400 * hs))], 0.150, 0.045, "hair_dk"),
    ):
        body.lock(path, width=w, thick=th, center=V((0.0, 0.0, 1.42 * hs)), pal=pk, samples=2, root=0.82, tip_pow=1.3)
    _glasses(body, hs, "frame")

    sec = build_npcs.add_torso(body, hs, "shirt", "navy", "navy_dk", open_v=True, belt_pal="belt_blk",
                               buckle_pal="gold", pelvis_pal="pants")
    T._add_dress_collar(body, hs, "shirt", "navy")
    for sd in (1, -1):
        _panel(body, sec, hs, [(0.014 * sd, 1.000), (0.100 * sd, 1.074), (0.074 * sd, 1.108), (0.008 * sd, 1.040)], "navy_hi", "navy", off=0.012)
        _vest_side(body, sec, hs, sd, 0.010, 0.060, 0.80, 0.94, "navy_hi", "navy", lift=0.007)
    _buttons(body, sec, hs, (0.80, 0.86), "gold", x=0.0, size=0.010)
    fy = sec.front_y(0.0, 1.05 * hs)
    body.octa((0.0, fy - 0.012, 1.080 * hs), 0.018, 0.012, 0.016, "tie_dk")
    body.plate([V((-0.014, fy - 0.012, 1.066 * hs)), V((0.014, fy - 0.012, 1.066 * hs)), V((0.024, sec.front_y(0, 0.86 * hs) - 0.009, 0.860 * hs)),
                V((0.0, sec.front_y(0, 0.82 * hs) - 0.008, 0.820 * hs)), V((-0.024, sec.front_y(0, 0.86 * hs) - 0.009, 0.860 * hs))],
               V((0.0, -0.006, 0.0)), "tie", "tie_dk")
    # Pocket square + company pin
    _panel(body, sec, hs, [(-0.130, 0.955), (-0.092, 0.955), (-0.092, 0.992), (-0.130, 0.992)], "pocket_sq", off=0.012)
    body.octa((0.108, sec.front_y(0.108, 1.0 * hs) - 0.016, 1.0 * hs), 0.012, 0.006, 0.012, "gold")
    # Suit-jacket skirts
    _skirt(body, hs, "navy", "navy_dk", 0.762, 0.580, flare=1.12, rows=2)

    build_npcs.add_standard_limbs(body, hs, "navy", "navy", "skin", "pants", "pants_dk", "shoe", "sole",
                                  cuff_pal="shirt", shoe_accent="shoe_acc", shoe_style="dress_shoe")
    return _finish("SilphPresident", "silph_president", col, mat_pal, body, hs, head_c, 425, 0.83)


# --------------------------------------------------------------------------------------
# 16. Copycat Joe: twin pigtails + buns, pink/white dress, tiny purple ears headband
# --------------------------------------------------------------------------------------
def build_copycat_joe() -> np.ndarray:
    hs = 0.96
    pal = {
        "skin": SKIN,
        "hair": "#7c3f26",
        "hair_dk": "#5a2b18",
        "hair_hi": "#a15a36",
        "scrunchie": "#f472b6",
        "pink": "#f9a8d4",
        "pink_dk": "#ec4899",
        "white": "#fdf2f8",
        "white_dk": "#e9d5e4",
        "purple": "#a855f7",
        "purple_dk": "#7e22ce",
        "ear_inner": "#f5d0fe",
        "ribbon": "#ec4899",
        "socks": "#fdf2f8",
        "shoe": "#be185d",
        "shoe_acc": "#fbcfe8",
        "sole": "#500724",
        "gold": "#facc15",
    }
    col, mat_pal, head_c, body = T._init_trainer("CopycatJoe", pal, hs, seed=416)
    body.tag = "head"
    build_npcs.add_hair_cap(body, hs, "hair", "hair_dk", z_start_off=-0.120, z_top_off=0.262)
    T._add_sideburns(body, hs, "hair")
    for sd in (1, -1):
        # Twin high buns + scrunchies
        body.sphere((0.100 * sd, 0.092, 1.490 * hs), 0.062, 0.060, 0.058, "hair", segs=10, rings=5)
        body.limb([(V((0.086 * sd, 0.080, 1.448 * hs)), 0.040, 0.040), (V((0.092 * sd, 0.084, 1.460 * hs)), 0.042, 0.042)], "scrunchie", segs=8,
                  cap_start="scrunchie", cap_end="scrunchie", up_hint=V((0, 1, 0)))
        # Playful pigtail dropping from the back-side
        body.lock([V((0.170 * sd, 0.090, 1.360 * hs)), V((0.220 * sd, 0.120, 1.230 * hs)), V((0.230 * sd, 0.100, 1.100 * hs)),
                   V((0.215 * sd, 0.080, 0.990 * hs))], width=0.070, thick=0.040, center=V((0.0, 0.0, 1.25 * hs)), pal="hair", samples=3,
                  root=0.90, tip_pow=1.1)
        body.sphere((0.172 * sd, 0.094, 1.352 * hs), 0.026, 0.026, 0.020, "scrunchie", segs=8, rings=4)
    # Miniature purple ears headband (arch over the crown, clear of the brows)
    arc = [(0.202, 0.075), (0.204, 0.150), (0.190, 0.215), (0.150, 0.265), (0.090, 0.292), (0.0, 0.302)]
    pts = [V((-x, 0.012, 1.35 * hs + dz)) for x, dz in arc] + [V((x, 0.012, 1.35 * hs + dz)) for x, dz in reversed(arc[:-1])]
    body.limb([(p, 0.011, 0.011) for p in pts], "purple", segs=6, cap_start="purple_dk", cap_end="purple_dk", smooth_path=True)
    for sd in (1, -1):
        body.cone((0.070 * sd, -0.010, 1.35 * hs + 0.292), (0.092 * sd, -0.012, 1.35 * hs + 0.390), (0.046, 0.020), "purple", segs=5)
        body.cone((0.071 * sd, -0.026, 1.35 * hs + 0.298), (0.090 * sd, -0.026, 1.35 * hs + 0.366), (0.026, 0.010), "ear_inner", segs=4)

    sec = build_npcs.add_torso(body, hs, "white", "pink", "pink_dk", open_v=True, pelvis_pal="pink_dk")
    T._add_dress_collar(body, hs, "white", "pink_dk")
    for sd in (1, -1):
        _vest_side(body, sec, hs, sd, 0.010, 0.112, 0.82, 1.06, "pink_dk", "pink", lift=0.008)
    _ring_band(body, sec, hs, 0.760, 0.796, "ribbon", grow=0.009)
    body.octa((0.0, sec.front_y(0.0, 0.778 * hs) - 0.022, 0.778 * hs), 0.030, 0.012, 0.022, "ribbon")
    body.octa((0.0, sec.front_y(0.0, 1.000 * hs) - 0.016, 1.000 * hs), 0.016, 0.008, 0.016, "gold")
    _skirt(body, hs, "white", "white_dk", 0.760, 0.470, flare=1.50, pleat=0.04)
    _skirt(body, hs, "pink", "pink_dk", 0.500, 0.465, flare=1.54, rows=2)

    build_npcs.add_standard_limbs(body, hs, "pink", "skin", "skin", "pink_dk", "skin", "shoe", "sole",
                                  cuff_pal="white", shoe_accent="shoe_acc", shoe_style="loafer", shorts=True)
    return _finish("CopycatJoe", "copycat_joe", col, mat_pal, body, hs, head_c, 426, 0.78)


BUILDERS = [
    build_sailor_joe,
    build_gentleman_joe,
    build_beauty_joe,
    build_juggler_joe,
    build_psychic_joe,
    build_rocker_joe,
    build_gambler_joe,
    build_cue_ball_joe,
    build_tamer_joe,
    build_bird_keeper_joe,
    build_camper_joe,
    build_picnicker_joe,
    build_pokemaniac_joe,
    build_youngster_joe,
    build_silph_president,
    build_copycat_joe,
]


def main():
    os.makedirs(core.PREVIEW_DIR, exist_ok=True)
    os.makedirs(build_npcs.NPCS_OUT_DIR, exist_ok=True)
    os.makedirs(core.BLEND_DIR, exist_ok=True)
    only = os.environ.get("NPC_ONLY", "")
    rows = []
    for fn in BUILDERS:
        if only and only not in fn.__name__:
            continue
        rows.append(fn())
    sheet = np.vstack(rows)
    name = "npcs_parity_sheet.png" if not only else f"npcs_parity_{only}.png"
    core._save_png(sheet, os.path.join(core.PREVIEW_DIR, name))
    print(f"{len(rows)} parity NPCs built and previewed successfully.")


if __name__ == "__main__":
    main()
