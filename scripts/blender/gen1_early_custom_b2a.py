"""Dedicated v6 high-detail low-poly builders for early Gen-1 'joe' species (batch 2, slice b2a).

Species: clefablejoe, jigglypuffjoe, wigglytuffjoe, zubatjoe, golbatjoe, gloomjoe, vileplumejoe.
Exposes `CUSTOM_BUILDERS = {id: fn(spec)}` consumed by `blender.gen1_early_dispatch`.
"""

from __future__ import annotations

import math
import os
import sys

import bpy  # noqa: F401
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.gen1_custom_late import (  # noqa: E402
    _register_fx,
    arched_paw,
    bat_wing,
    catmull_tube,
    curved_blade,
    finish_late_creature,
    mat_slot,
    neck_bridge,
    quad_leg,
    setup_late_creature,
)

V = Vector


# ======================================================================================
# Shared sculpting helpers
# ======================================================================================
def _sstep(a: float, b: float, x: float) -> float:
    if b == a:
        return 1.0 if x >= b else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def blob_loft(part: core.Part, ells, n_rings: int = 20, segs: int = 28, p: float = 10.0, pal=None, warp=None):
    """Smooth-union lathe of ellipsoids `(cx, cy, cz, rx, ry, rz)` as ONE seamless closed shell.

    pal(z, phi) -> palette name (phi = 0 at the front centre, +/-pi at the back).
    warp(z, phi) -> (sx, sy_front) scale of x and of the front (-Y) depth for dimples / plush bulges.
    """
    zmin = min(e[2] - e[5] for e in ells)
    zmax = max(e[2] + e[5] for e in ells)
    zs, rings = [], []
    for k in range(1, n_rings):
        z = zmin + (zmax - zmin) * (1.0 - math.cos(math.pi * k / n_rings)) / 2.0
        sx = sf = sb = 0.0
        for cx, cy, cz, erx, ery, erz in ells:
            t = (z - cz) / erz
            if abs(t) >= 1.0:
                continue
            f = math.sqrt(1.0 - t * t)
            sx += (erx * f) ** p
            sf += max(1e-4, ery * f - cy) ** p
            sb += max(1e-4, ery * f + cy) ** p
        if sx <= 0.0:
            continue
        rx, df, db = sx ** (1.0 / p), sf ** (1.0 / p), sb ** (1.0 / p)
        ring = []
        for i in range(segs):
            th = -math.pi / 2 + 2.0 * math.pi * i / segs
            c, s = math.cos(th), math.sin(th)
            phi = th + math.pi / 2
            if phi > math.pi:
                phi -= 2.0 * math.pi
            x = rx * c
            y = (df if s < 0 else db) * s
            if warp is not None:
                wx, wy = warp(z, phi)
                x *= wx
                if s < 0:
                    y *= wy
            ring.append(V((x, y, z)))
        zs.append(z)
        rings.append(ring)

    vr = [[part.vert(q) for q in r] for r in rings]
    thetas = [2.0 * math.pi * i / segs for i in range(segs)]

    def _pal(k, i):
        if pal is None:
            return "main"
        zm = 0.5 * (zs[k] + zs[k + 1])
        ph = (i + 0.5) * 2.0 * math.pi / segs
        if ph > math.pi:
            ph -= 2.0 * math.pi
        return pal(zm, ph)

    part.skin(vr, _pal, closed=True)
    lo = part.vert(V((0.0, 0.0, zmin)))
    hi = part.vert(V((0.0, 0.0, zmax)))
    base = pal(zs[0], 0.0) if pal else "main"
    top = pal(zs[-1], 0.0) if pal else "main"
    for i in range(segs):
        j = (i + 1) % segs
        part.face((vr[0][j], vr[0][i], lo), base)
        part.face((vr[-1][i], vr[-1][j], hi), top)
    return rings


def leaf_tube(
    part: core.Part,
    path,
    widths,
    thicks,
    pal_out: str,
    pal_in: str | None = None,
    trough: float = 0.0,
    hint=(0.0, -1.0, 0.0),
    tip_from: float | None = None,
    pal_tip: str | None = None,
    segs: int = 10,
    samples: int = 3,
    cap_start: bool = True,
):
    """Flattened tapered petal/ear/leaf tube. The +hint face is the 'inner' trough (pal_in)."""
    pts = core.catmull([V(q) for q in path], samples=samples)
    ws = core.catmull([V((w, 0.0, 0.0)) for w in widths], samples=samples)
    ts = core.catmull([V((t, 0.0, 0.0)) for t in thicks], samples=samples)
    m = len(pts)
    hint = V(hint).normalized()
    rings = []
    prev_v = hint
    for i, c in enumerate(pts):
        tan = pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)]
        tan.normalize()
        u = tan.cross(prev_v)
        if u.length < 1e-4:
            u = tan.cross(hint)
        u.normalize()
        v = u.cross(tan).normalized()
        prev_v = v
        w, th = max(1e-4, ws[i].x), max(1e-4, ts[i].x)
        tr = trough * min(1.0, th / max(1e-4, thicks[0]))
        ring = []
        for j in range(segs):
            a = 2.0 * math.pi * j / segs
            sa = math.sin(a)
            if sa > 0:
                vv = th * 0.5 * sa - tr * sa * sa
            else:
                vv = th * sa
            ring.append(c + u * (w * math.cos(a)) + v * vv)
        rings.append(ring)
    pal_in = pal_in or pal_out
    front = set(range(1, segs // 2 - 1))
    tip_k = int(tip_from * (m - 1)) if tip_from is not None else None

    def _p(k, j):
        tipped = tip_k is not None and k >= tip_k
        if j in front:
            return (pal_tip or pal_in) if tipped else pal_in
        return (pal_tip or pal_out) if tipped else pal_out

    vr = [[part.vert(q) for q in r] for r in rings]
    part.skin(vr, _p, closed=True)
    if cap_start:
        part.face(vr[0][::-1], pal_out)
    tip = part.vert(pts[-1] + (pts[-1] - pts[-2]).normalized() * 0.01)
    last_pal = pal_tip or pal_out
    for j in range(segs):
        part.face((vr[-1][j], vr[-1][(j + 1) % segs], tip), last_pal)
    return pts


def spiral_curl(part: core.Part, P, N, up, r0: float, turns: float, tube_r: float, pal: str, sgn: float = 1.0, lift: float = 0.008, segs: int = 8):
    """Raised spiral lock seated flush on a surface at point P with outward normal N (forehead curl)."""
    P, N = V(P), V(N).normalized()
    u = (V(up) - N * V(up).dot(N)).normalized()
    w = N.cross(u).normalized()
    pts, rad = [], []
    n = 22
    for i in range(n + 1):
        t = i / n
        a = math.pi * 0.35 + sgn * turns * 2.0 * math.pi * t
        r = r0 * (1.0 - 0.82 * t)
        pts.append(P + N * (lift + 0.012 * (1.0 - t)) + u * (math.cos(a) * r) + w * (math.sin(a) * r))
        rad.append(tube_r * (0.65 + 0.35 * math.sin(math.pi * min(1.0, t * 1.15 + 0.15))) * (1.0 - 0.30 * t))
    catmull_tube(part, pts, [(r, r * 0.85) for r in rad], segs=segs, samples=1, pal_fn=pal, cap_start=pal, cap_end=pal, up_hint=N)


def disc_on_surface(part: core.Part, P, N, r1: float, r2: float, pal: str, h: float = 0.010, segs: int = 7):
    P, N = V(P), V(N).normalized()
    part.cone(P - N * 0.004, P + N * h, (r1, r2), pal, segs=segs, up_hint=V((0.0, 0.0, 1.0)), r_tip=(r1 * 0.62, r2 * 0.62))


def grid_slab(part: core.Part, G, off, pal_top: str, pal_bot: str, pal_rim: str | None = None):
    """Closed thin slab from a quad grid G[u][v] of Vectors offset by `off` (rim = pal_rim)."""
    pal_rim = pal_rim or pal_top
    off = V(off)
    nu, nv = len(G), len(G[0])
    top = [[part.vert(G[u][v]) for v in range(nv)] for u in range(nu)]
    bot = [[part.vert(G[u][v] + off) for v in range(nv)] for u in range(nu)]
    for u in range(nu - 1):
        for v in range(nv - 1):
            part.face((top[u][v], top[u + 1][v], top[u + 1][v + 1], top[u][v + 1]), pal_top)
            part.face((bot[u][v + 1], bot[u + 1][v + 1], bot[u + 1][v], bot[u][v]), pal_bot)
    for u in range(nu - 1):
        part.face((top[u][0], bot[u][0], bot[u + 1][0], top[u + 1][0]), pal_rim)
        part.face((top[u + 1][nv - 1], bot[u + 1][nv - 1], bot[u][nv - 1], top[u][nv - 1]), pal_rim)
    for v in range(nv - 1):
        part.face((top[0][v + 1], bot[0][v + 1], bot[0][v], top[0][v]), pal_rim)
        part.face((top[nu - 1][v], bot[nu - 1][v], bot[nu - 1][v + 1], top[nu - 1][v + 1]), pal_rim)


def mk_bones(extra: list | None = None, hip_z=0.22, top_z=0.62, head=(0.0, 0.0, 0.8), arm_l=((0.3, 0, 0.4), (0.4, -0.1, 0.4)), leg_x=0.15, tail=((0, 0.3, 0.2), (0, 0.45, 0.25))):
    s = lambda p: (-p[0], p[1], p[2])  # noqa: E731
    b = [
        ("Root", None, (0.0, 0.0, 0.08), (0.0, 0.0, hip_z)),
        ("Body", "Root", (0.0, 0.0, hip_z), (0.0, -0.02, top_z)),
        ("Head", "Body", (0.0, -0.02, top_z), head),
        ("Tail", "Body", tail[0], tail[1]),
        ("Arm.L", "Body", arm_l[0], arm_l[1]),
        ("Arm.R", "Body", s(arm_l[0]), s(arm_l[1])),
        ("Leg.L", "Root", (leg_x, -0.05, hip_z * 0.7), (leg_x, -0.09, 0.02)),
        ("Leg.R", "Root", (-leg_x, -0.05, hip_z * 0.7), (-leg_x, -0.09, 0.02)),
    ]
    return b + (extra or [])


def stub_arm(part: core.Part, side: int, tag: str, sh, el, hand, r_sh: float, r_hand: float, pal: str, pal_hand: str | None = None):
    part.tag = tag
    sh, el, hand = [V((q[0] * side, q[1], q[2])) for q in (sh, el, hand)]
    part.sphere(sh, r_sh * 1.1, r_sh * 1.1, r_sh * 1.05, pal, segs=10, rings=6)
    catmull_tube(part, [sh, el, hand], [(r_sh, r_sh * 0.95), ((r_sh + r_hand) * 0.52, (r_sh + r_hand) * 0.5), (r_hand, r_hand * 0.95)], segs=8, samples=2, pal_fn=pal, cap_start=pal, cap_end=pal)
    part.sphere(hand, r_hand * 1.18, r_hand * 1.14, r_hand * 1.08, pal_hand or pal, segs=9, rings=5)


def pad_foot(part: core.Part, side: int, tag: str, x: float, y: float, rx: float, ry: float, rz: float, pal: str, pal_toe: str | None = None):
    part.tag = tag
    c = V((x * side, y, rz))
    part.sphere(c, rx, ry, rz, pal, segs=10, rings=5)
    if pal_toe:
        for dx in (-0.45, 0.45):
            part.sphere(V((c.x + dx * rx, y - ry * 0.72, rz * 0.62)), rx * 0.34, ry * 0.30, rz * 0.62, pal_toe, segs=7, rings=4)


# ======================================================================================
# Jigglypuff / Wigglytuff / Clefable (pink 'puff' family: seamless egg body + flush Joe face)
# ======================================================================================
def build_jigglypuff(spec: dict):
    c = (0.0, 0.0, 0.40)
    r = (0.372, 0.345, 0.350)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#4b3a4d", "curl": "#fbb9d2"},
        face_mode="flush",
        flush_c=c,
        flush_r=(r[0] + 0.006, r[1] + 0.006, r[2] + 0.006),
        flush_scale=(0.80, 0.78),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        blob_loft(body, [(c[0], c[1], c[2], r[0], r[1], r[2])], n_rings=18, segs=28, pal=lambda z, ph: "dark" if z < 0.12 else "main")

    # --- body-tagged ears + forehead curl (continuous single-piece balloon body) ---
    body.tag = "body"
    for side in (1, -1):
        base = V((0.205 * side, 0.01, 0.57))
        path = [base, V((0.255 * side, 0.0, 0.68)), V((0.305 * side, -0.01, 0.79)), V((0.340 * side, -0.01, 0.895))]
        with mat_slot(body, "matte"):
            leaf_tube(body, path, [0.122, 0.112, 0.072, 0.022], [0.056, 0.048, 0.032, 0.012], "main", "earin", trough=0.026, hint=(0.0, -1.0, 0.0), segs=8, samples=2)
    elev = math.radians(60.0)
    nrm = V((0.0, -math.cos(elev), math.sin(elev)))
    P = V(c) + V((nrm.x * r[0] * 0.94, nrm.y * r[1] * 0.96, nrm.z * r[2] * 0.97))
    with mat_slot(body, "matte"):
        spiral_curl(body, P, nrm, (1.0, 0.0, 0.0), 0.095, 1.35, 0.042, "main", sgn=-1.0, lift=0.008)

    # --- stubby arms + round feet ---
    stub_arm(body, 1, "arm_l", (0.32, 0.0, 0.36), (0.40, -0.05, 0.40), (0.46, -0.10, 0.45), 0.068, 0.054, "main")
    stub_arm(body, -1, "arm_r", (0.32, 0.0, 0.36), (0.40, -0.05, 0.40), (0.46, -0.10, 0.45), 0.068, 0.054, "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.150, -0.115, 0.098, 0.125, 0.056, "main", None)
    body.tag = "tail"
    body.sphere((0.0, 0.34, 0.28), 0.05, 0.05, 0.05, "main", segs=7, rings=4)

    bones = mk_bones(hip_z=0.22, top_z=0.58, head=(0.0, 0.0, 0.92), arm_l=((0.32, 0.0, 0.36), (0.46, -0.10, 0.45)), leg_x=0.15, tail=((0.0, 0.30, 0.28), (0.0, 0.38, 0.30)))
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.24, 0.40))


def build_wigglytuff(spec: dict):
    # Plumper, softer tall pastel-pink balloon-bunny silhouette with snow-white belly oval and tall dark-lined bunny ears
    head = (0.0, -0.045, 0.58, 0.295, 0.275, 0.255)
    belly = (0.0, 0.020, 0.27, 0.350, 0.300, 0.280)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"earin": "#4e2c3c", "curl": "#f7b4cc", "belly_white": "#fcf8fa"},
        face_mode="flush",
        flush_c=head[:3],
        flush_r=(head[3] + 0.006, head[4] + 0.006, head[5] + 0.006),
        flush_scale=(0.78, 0.74),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.016,
    )
    body.tag = "body"

    def wpal(z, ph):
        # Smooth strictly symmetric snow-white belly oval covering front torso (top <= 0.42, clear of Joe's chin)
        q = (ph / math.radians(66.0)) ** 2 + ((z - 0.235) / 0.185) ** 2
        return "belly_white" if q < 1.0 else "main"

    def wwarp(z, ph):
        if z >= 0.36:
            return 1.0, 1.0
        q = (ph / math.radians(68.0)) ** 2 + ((z - 0.225) / 0.130) ** 2
        bulge = 0.036 * max(0.0, 1.0 - q) ** 0.5 if q < 1.0 else 0.0
        return 1.0, 1.0 + bulge

    with mat_slot(body, "matte"):
        blob_loft(body, [head, belly], n_rings=24, segs=32, p=8.0, pal=wpal, warp=wwarp)

    body.tag = "body"
    # Tall dark-lined bunny ears rooted deeply in head
    for side in (1, -1):
        path = [
            V((0.140 * side, -0.02, 0.68)),
            V((0.205 * side, -0.025, 0.84)),
            V((0.280 * side, -0.035, 0.98)),
            V((0.350 * side, -0.045, 1.10)),
            V((0.395 * side, -0.052, 1.18)),
        ]
        with mat_slot(body, "matte"):
            leaf_tube(
                body,
                path,
                [0.098, 0.114, 0.110, 0.080, 0.028],
                [0.050, 0.046, 0.042, 0.030, 0.014],
                "main",
                "earin",
                trough=0.036,
                hint=(0.0, -1.0, 0.0),
                segs=10,
                samples=3,
            )
    # Cute swirled forehead tuft
    elev = math.radians(62.0)
    nrm = V((0.0, -math.cos(elev), math.sin(elev)))
    P = V(head[:3]) + V((0.0, nrm.y * head[4] * 0.94, nrm.z * head[5] * 0.96))
    with mat_slot(body, "matte"):
        spiral_curl(body, P, nrm, (1.0, 0.0, 0.0), 0.112, 1.40, 0.048, "main", sgn=-1.0, lift=0.008, segs=8)

    # Cute stubby seated paws & feet
    stub_arm(body, 1, "arm_l", (0.27, 0.0, 0.35), (0.39, -0.05, 0.38), (0.46, -0.10, 0.42), 0.072, 0.056, "main")
    stub_arm(body, -1, "arm_r", (0.27, 0.0, 0.35), (0.39, -0.05, 0.38), (0.46, -0.10, 0.42), 0.072, 0.056, "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        pad_foot(body, side, tag, 0.148, -0.110, 0.096, 0.128, 0.052, "main", "belly_white")
    body.tag = "tail"
    body.sphere((0.0, 0.34, 0.16), 0.062, 0.062, 0.056, "main", segs=8, rings=4)

    bones = mk_bones(
        hip_z=0.18,
        top_z=0.58,
        head=(0.0, 0.0, 0.98),
        arm_l=((0.27, 0.0, 0.35), (0.46, -0.10, 0.42)),
        leg_x=0.148,
        tail=((0.0, 0.30, 0.16), (0.0, 0.39, 0.17)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.30, 0.58))


def build_clefable(spec: dict):
    # Graceful Gen-1 Clefable star-fairy in crisp flat-shaded low-poly facets (NOT smooth blob_loft!):
    # plush tapered pastel-pink torso, curled forehead swirl, tall dark-tipped pointed ears,
    # delicate swept-back 3-lobed fairy wings mounted behind shoulders, soft stubby arms, and curled spiral tail.
    head = (0.0, -0.024, 0.65, 0.258, 0.238, 0.228)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"tip": "#4a3a3f", "wing2": "#d88ea7", "foot": "#f9f1f4"},
        face_mode="flush",
        flush_c=head[:3],
        flush_r=(head[3] + 0.008, head[4] + 0.010, head[5] + 0.008),
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_rim=None,
        flush_protrude=0.022,
    )
    body.tag = "body"
    # Crisp 14-seg x 8-ring smooth-macro pastel-pink star-fairy torso (replacing 24x30 smooth clay blob_loft!)
    clef_sec = core.Sec(
        [
            (0.11, 0.020, 0.215, 0.195, 0.205),
            (0.22, 0.028, 0.315, 0.268, 0.280),
            (0.35, 0.022, 0.328, 0.275, 0.285),
            (0.49, 0.006, 0.292, 0.246, 0.255),
            (0.62, -0.020, 0.262, 0.240, 0.244),
            (0.74, -0.024, 0.232, 0.214, 0.220),
            (0.84, -0.022, 0.152, 0.142, 0.146),
            (0.88, -0.018, 0.068, 0.064, 0.066),
        ],
        pf=0.96,
        pb=1.02,
    )
    with mat_slot(body, "matte"):
        body.loft([clef_sec.ring(z, 14) for z in clef_sec.z], lambda _k, _i: "main", cap_start="main", cap_end="main")

    # Tall sleek pointed pink ears with crisp dark-brown tips rooted cleanly in skull
    for side in (1, -1):
        path = [
            V((0.140 * side, 0.005, 0.76)),
            V((0.225 * side, 0.002, 0.88)),
            V((0.315 * side, -0.004, 0.99)),
            V((0.405 * side, -0.010, 1.09)),
            V((0.470 * side, -0.014, 1.15)),
        ]
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                path,
                [(0.100, 0.062), (0.090, 0.052), (0.068, 0.040), (0.040, 0.024), (0.012, 0.009)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "tip" if k >= 6 else "main",
                cap_start="main",
                cap_end="tip",
                up_hint=V((0.0, -1.0, 0.0)),
            )

    # Crisp curled pink forehead hair-swirl cleanly above Joe's face
    elev = math.radians(68.0)
    nrm = V((0.0, -math.cos(elev), math.sin(elev)))
    P = V(head[:3]) + V((0.0, nrm.y * head[4] * 0.92, nrm.z * head[5] * 0.95))
    with mat_slot(body, "matte"):
        spiral_curl(body, P, nrm, (1.0, 0.0, 0.0), 0.114, 1.38, 0.048, "main", sgn=-1.0, lift=0.008, segs=8)

    # Soft welcoming arms seated cleanly inside shoulder sockets, with rounded 3-fingered nubs
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        stub_arm(body, side, tag, (0.258, -0.01, 0.50), (0.39, -0.07, 0.58), (0.46, -0.11, 0.65), 0.076, 0.054, "main", "main")
        body.tag = tag
        hd = V((0.46 * side, -0.11, 0.65))
        with mat_slot(body, "matte"):
            for dx, dz in ((-0.022, 0.032), (0.014, 0.038), (0.036, 0.012)):
                body.cone(hd, hd + V((dx * side, -0.01, dz)), 0.020, "main", segs=5, r_tip=0.008)

    # Delicate 3-lobed fairy wings mounted behind the back and swept gracefully rearward (NOT wide spiky side fins!)
    body.tag = "body"
    for side in (1, -1):
        with mat_slot(body, "matte"):
            w_root = V((0.125 * side, 0.210, 0.52))
            body.sphere(w_root, 0.076, 0.048, 0.094, "wing", segs=8, rings=5)
            for lobe_pts, lobe_rad in (
                (
                    [w_root, V((0.22 * side, 0.28, 0.61)), V((0.33 * side, 0.35, 0.68)), V((0.39 * side, 0.39, 0.72))],
                    [(0.048, 0.024), (0.068, 0.022), (0.056, 0.018), (0.016, 0.010)],
                ),
                (
                    [w_root, V((0.24 * side, 0.30, 0.52)), V((0.36 * side, 0.37, 0.54)), V((0.43 * side, 0.41, 0.55))],
                    [(0.052, 0.024), (0.072, 0.022), (0.058, 0.018), (0.016, 0.010)],
                ),
                (
                    [w_root, V((0.22 * side, 0.28, 0.43)), V((0.32 * side, 0.34, 0.40)), V((0.37 * side, 0.38, 0.38))],
                    [(0.044, 0.022), (0.062, 0.020), (0.050, 0.016), (0.014, 0.010)],
                ),
            ):
                catmull_tube(
                    body,
                    lobe_pts,
                    lobe_rad,
                    segs=6,
                    samples=1,
                    pal_fn=lambda _k, i: "wing" if i in (0, 1, 5) else "wing2",
                    cap_start="wing",
                    cap_end="wing",
                    up_hint=V((0.0, -1.0, 0.0)),
                )

    # Plump legs seated cleanly inside the pelvis/hip socket + padded 2-toed feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb([(V((0.150 * side, -0.04, 0.22)), 0.084), (V((0.155 * side, -0.085, 0.05)), 0.074)], "main", segs=8, cap_start="main", cap_end="main")
        pad_foot(body, side, tag, 0.155, -0.110, 0.096, 0.128, 0.046, "main", "foot")

    # Crisp curled spiral pink tail seated deep inside the lower back
    body.tag = "tail"
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [(0.0, 0.18, 0.22), (0.08, 0.36, 0.20), (0.20, 0.47, 0.31), (0.23, 0.43, 0.46), (0.14, 0.36, 0.52)],
            [(0.106, 0.100), (0.098, 0.092), (0.084, 0.080), (0.068, 0.064), (0.048, 0.046)],
            segs=8,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )

    bones = mk_bones(
        hip_z=0.22,
        top_z=0.65,
        head=(0.0, 0.0, 1.04),
        arm_l=((0.258, -0.01, 0.50), (0.46, -0.11, 0.65)),
        leg_x=0.150,
        tail=((0.0, 0.18, 0.22), (0.23, 0.43, 0.46)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=(0.0, -0.25, 0.65))


def build_vulpix(spec: dict):
    # Compact sleek fox silhouette, larger rounded ears, lush curled orange bangs,
    # and 6 rounded curling fox tails cascading gracefully from the rump.
    head_c = (0.0, -0.29, 0.47)
    head_r = (0.160, 0.145, 0.140)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"cream": "#f2e4cc", "paw": "#7a311e", "bang": "#e88c4a"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.74, 0.68),
        sculpt_segs=12,
        sculpt_rings=8,
    )
    body.tag = "head"
    # Larger broad fox ears with dark-brown inner/tips
    for side in (1, -1):
        path = [
            V((0.095 * side, head_c[1] + 0.012, head_c[2] + 0.095)),
            V((0.165 * side, head_c[1] + 0.018, head_c[2] + 0.185)),
            V((0.235 * side, head_c[1] + 0.024, head_c[2] + 0.255)),
        ]
        with mat_slot(body, "matte"):
            leaf_tube(
                body,
                path,
                [0.072, 0.062, 0.016],
                [0.032, 0.026, 0.009],
                "main",
                "dark",
                trough=0.016,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.68,
                pal_tip="dark",
                segs=8,
                samples=3,
            )

    # Lush curled orange forehead bangs (3 smooth swept-back curls)
    with mat_slot(body, "matte"):
        for side, bx, bz, r_curl in (
            (0.0, 0.0, 0.122, 0.056),
            (1.0, 0.064, 0.106, 0.046),
            (-1.0, -0.064, 0.106, 0.046),
        ):
            curl_c = V((head_c[0] + bx, head_c[1] - 0.010, head_c[2] + bz))
            p0 = curl_c + V((0.0, -0.032, -0.010))
            p1 = curl_c + V((0.012 * side, -0.005, 0.042))
            p2 = curl_c + V((0.022 * side, 0.048, 0.052))
            p3 = curl_c + V((0.018 * side, 0.072, 0.018))
            p4 = curl_c + V((0.010 * side, 0.052, -0.008))
            catmull_tube(
                body,
                [p0, p1, p2, p3, p4],
                [(r_curl * 0.65, r_curl * 0.60), (r_curl * 0.96, r_curl * 0.90), (r_curl * 0.88, r_curl * 0.82), (r_curl * 0.62, r_curl * 0.58), (r_curl * 0.28, r_curl * 0.26)],
                segs=8,
                samples=2,
                pal_fn="bang",
                cap_start="bang",
                cap_end="bang",
            )

    # Compact sturdy quadruped fox torso with cream chest & belly
    body.tag = "body"
    tz = 0.305
    segs = 12
    rows = [
        (-0.23, tz + 0.03, 0.105, 0.105),
        (-0.15, tz + 0.01, 0.142, 0.142),
        (-0.02, tz - 0.005, 0.144, 0.140),
        (0.11, tz, 0.138, 0.135),
        (0.22, tz + 0.01, 0.142, 0.138),
        (0.29, tz + 0.015, 0.098, 0.100),
    ]
    rings = []
    for cy, cz, rx, rz in rows:
        pts = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            pts.append(V((rx * math.sin(a), cy, cz - rz * math.cos(a))))
        rings.append(pts)

    def fox_pal(k, i):
        return "cream" if (i in core.ring_front_set(segs, 2 if segs >= 12 else 1) and k in (0, 1, 2, 3)) else "main"

    with mat_slot(body, "matte"):
        body.loft(rings, fox_pal, closed=True, cap_start="cream", cap_end="main")
    neck_bridge(body, (0.0, -0.20, tz + 0.045), 0.102, 0.098, head_c, (1, 1, 1), "main", head_r=head_r)
    with mat_slot(body, "matte"):
        body.sphere((0.0, -0.22, tz + 0.01), 0.105, 0.075, 0.102, "cream", segs=8, rings=5)

    # Sturdy compact fox legs with dark brown paws
    for tag, is_f, side, lx, ly in (
        ("arm_l", True, 1, 0.096, -0.15),
        ("arm_r", True, -1, 0.096, -0.15),
        ("leg_l", False, 1, 0.100, 0.19),
        ("leg_r", False, -1, 0.100, 0.19),
    ):
        quad_leg(body, is_f, side, tag, lx, ly, tz - 0.02, 0.052, 0.031, "main", "paw", pal_claw="cream", claw_count=3)

    # 6 smooth gracefully curling fox tails cascading in a wide fan from the rump
    body.tag = "tail"
    rump = V((0.0, 0.27, tz + 0.02))
    fan_specs = (
        (-74.0, 0.36, 0.14, 0.22),
        (-45.0, 0.42, 0.26, 0.28),
        (-16.0, 0.46, 0.36, 0.32),
        (16.0, 0.46, 0.36, 0.32),
        (45.0, 0.42, 0.26, 0.28),
        (74.0, 0.36, 0.14, 0.22),
    )
    with mat_slot(body, "matte"):
        for az_deg, reach, lift, back in fan_specs:
            az = math.radians(az_deg)
            sx, sy = math.sin(az), math.cos(az)
            p0 = rump + V((sx * 0.03, 0.0, 0.0))
            p1 = rump + V((sx * reach * 0.48, sy * back * 0.52, lift * 0.30))
            p2 = rump + V((sx * reach * 0.92, sy * back * 0.96, lift * 0.78))
            p3 = p2 + V((sx * 0.05, 0.02, 0.10))
            p4 = p3 + V((-sx * 0.05, -0.07, 0.03))
            p5 = p4 + V((-sx * 0.04, -0.04, -0.04))
            catmull_tube(
                body,
                [p0, p1, p2, p3, p4, p5],
                [(0.034, 0.034), (0.050, 0.048), (0.064, 0.062), (0.058, 0.056), (0.040, 0.038), (0.020, 0.020)],
                segs=8,
                samples=2,
                pal_fn="bang",
                cap_start="main",
                cap_end="bang",
            )

    bones = [
        ("Root", None, (0.0, 0.02, 0.14), (0.0, 0.02, tz)),
        ("Body", "Root", (0.0, 0.02, tz), (0.0, -0.20, tz + 0.045)),
        ("Head", "Body", (0.0, -0.20, tz + 0.045), (0.0, head_c[1], head_c[2] + head_r[2])),
        ("Tail", "Body", (0.0, 0.27, tz + 0.02), (0.0, 0.55, tz + 0.22)),
        ("Arm.L", "Root", (0.096, -0.15, tz - 0.02), (0.096, -0.15, 0.03)),
        ("Arm.R", "Root", (-0.096, -0.15, tz - 0.02), (-0.096, -0.15, 0.03)),
        ("Leg.L", "Root", (0.100, 0.19, tz - 0.02), (0.100, 0.19, 0.03)),
        ("Leg.R", "Root", (-0.100, 0.19, tz - 0.02), (-0.100, 0.19, 0.03)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quad", face_target=head_c)


def _tri_oriented(part: core.Part, va: int, vb: int, vc: int, pa: Vector, pb: Vector, pc: Vector, outward: Vector, pal: str):
    if (pb - pa).cross(pc - pa).dot(outward) < 0.0:
        part.face((va, vc, vb), pal)
    else:
        part.face((va, vb, vc), pal)


def _quad_oriented(part: core.Part, v0: int, v1: int, v2: int, v3: int, p0: Vector, p1: Vector, p2: Vector, outward: Vector, pal: str):
    if (p1 - p0).cross(p2 - p0).dot(outward) < 0.0:
        part.face((v0, v3, v2, v1), pal)
    else:
        part.face((v0, v1, v2, v3), pal)


def _scalloped_arc(p_start: Vector, p_end: Vector, apex: Vector, arch_lift: float, camber: float, steps: int = 4) -> list[Vector]:
    """Generate a concave upward-scalloped arc between p_start and p_end curving toward apex."""
    chord_mid = (p_start + p_end) * 0.5
    up_dir = (apex - chord_mid)
    if up_dir.length > 1e-5:
        up_dir.normalize()
    else:
        up_dir = Vector((0.0, 0.0, 1.0))
    pts = []
    for k in range(steps + 1):
        t = k / steps
        arch = 4.0 * t * (1.0 - t)
        p = p_start.lerp(p_end, t) + up_dir * (arch_lift * arch) + Vector((0.0, -camber * arch, 0.0))
        pts.append(p)
    return pts


def _wing_fan_manifold(part: core.Part, apex: Vector, arc_pts: list[Vector], thick: float, pal_mem: str):
    """Build a closed manifold scalloped wing-bay fan from apex to arc_pts."""
    n = len(arc_pts)
    if n < 2:
        return
    # Compute consistent front (-Y) normal for the fan
    avg_n = Vector((0.0, 0.0, 0.0))
    for i in range(n - 1):
        fn = (arc_pts[i] - apex).cross(arc_pts[i + 1] - apex)
        if fn.y > 0:
            fn = -fn
        avg_n += fn
    if avg_n.length < 1e-6:
        avg_n = Vector((0.0, -1.0, 0.0))
    else:
        avg_n.normalize()
    if avg_n.y > 0:
        avg_n = -avg_n

    off = avg_n * (thick * 0.5)
    ap_f_p = apex + off
    ap_b_p = apex - off
    ap_f = part.vert(ap_f_p)
    ap_b = part.vert(ap_b_p)
    arc_f_p = [p + off for p in arc_pts]
    arc_b_p = [p - off for p in arc_pts]
    arc_f = [part.vert(p) for p in arc_f_p]
    arc_b = [part.vert(p) for p in arc_b_p]

    for i in range(n - 1):
        _tri_oriented(part, ap_f, arc_f[i], arc_f[i + 1], ap_f_p, arc_f_p[i], arc_f_p[i + 1], avg_n, pal_mem)
        _tri_oriented(part, ap_b, arc_b[i + 1], arc_b[i], ap_b_p, arc_b_p[i + 1], arc_b_p[i], -avg_n, pal_mem)
        edge_mid = (arc_pts[i] + arc_pts[i + 1]) * 0.5
        out_rim = (edge_mid - apex).normalized()
        _quad_oriented(part, arc_f[i], arc_b[i], arc_b[i + 1], arc_f[i + 1], arc_f_p[i], arc_b_p[i], arc_b_p[i + 1], out_rim, pal_mem)

    # Close the two side edges (inside the finger spars) so the bay is 100% manifold
    s0_out = (arc_pts[0] - arc_pts[1]).normalized()
    _quad_oriented(part, ap_f, ap_b, arc_b[0], arc_f[0], ap_f_p, ap_b_p, arc_b_p[0], s0_out, pal_mem)
    s1_out = (arc_pts[-1] - arc_pts[-2]).normalized()
    _quad_oriented(part, ap_f, arc_f[-1], arc_b[-1], ap_b, ap_f_p, arc_f_p[-1], arc_b_p[-1], s1_out, pal_mem)


def _scalloped_bat_wing(
    part: core.Part,
    side: int,
    tag: str,
    sh: tuple[float, float, float],
    el: tuple[float, float, float],
    wr: tuple[float, float, float],
    tp: tuple[float, float, float],
    f1: tuple[float, float, float],
    f2: tuple[float, float, float],
    b_in: tuple[float, float, float],
    pal_strut: str,
    pal_mem: str,
    arch_lift: float = 0.055,
    thick: float = 0.014,
):
    """Build a swept arched bat wing with scalloped curved membrane bays and symmetric finger spars."""
    part.tag = tag
    v_sh = Vector((sh[0] * side, sh[1], sh[2]))
    v_el = Vector((el[0] * side, el[1], el[2]))
    v_wr = Vector((wr[0] * side, wr[1], wr[2]))
    v_tp = Vector((tp[0] * side, tp[1], tp[2]))
    v_f1 = Vector((f1[0] * side, f1[1], f1[2]))
    v_f2 = Vector((f2[0] * side, f2[1], f2[2]))
    v_bi = Vector((b_in[0] * side, b_in[1], b_in[2]))

    with mat_slot(part, "matte"):
        # Leading-edge arm & outer wing spar
        part.sphere(v_sh, 0.038, 0.038, 0.036, pal_strut, segs=7, rings=5)
        part.limb(
            [(v_sh, 0.030, 0.030), (v_el, 0.025, 0.025), (v_wr, 0.022, 0.022), (v_tp, 0.010, 0.010)],
            pal_strut,
            segs=6,
            cap_start=pal_strut,
            cap_end=pal_strut,
            smooth_path=False,
        )
        # Finger spars radiating from wrist apex
        for f_tip in (v_f1, v_f2):
            part.limb([(v_wr, 0.017, 0.017), (f_tip, 0.009, 0.009)], pal_strut, segs=6, cap_start=pal_strut, cap_end=pal_strut)

        # Scalloped curved membrane bays (manifold wedges)
        arc1 = _scalloped_arc(v_tp, v_f1, v_wr, arch_lift * 1.15, 0.010, steps=4)
        _wing_fan_manifold(part, v_wr, arc1, thick, pal_mem)

        arc2 = _scalloped_arc(v_f1, v_f2, v_wr, arch_lift, 0.012, steps=4)
        _wing_fan_manifold(part, v_wr, arc2, thick, pal_mem)

        _wing_fan_manifold(part, v_el, [v_wr, v_f2], thick, pal_mem)

        arc3 = _scalloped_arc(v_f2, v_bi, v_el, arch_lift * 0.85, 0.010, steps=4)
        _wing_fan_manifold(part, v_el, arc3, thick, pal_mem)

        _wing_fan_manifold(part, v_sh, [v_el, v_bi], thick, pal_mem)


def _bat_ear(
    part: core.Part,
    side: int,
    base: tuple[float, float, float],
    mid: tuple[float, float, float],
    tip: tuple[float, float, float],
    w_base: float,
    w_mid: float,
    th_base: float,
    pal_out: str,
    pal_in: str,
):
    """Build a cupped pointed bat ear with strictly symmetric front inner hollow."""
    pts = core.catmull(
        [
            Vector((base[0] * side, base[1], base[2])),
            Vector((mid[0] * side, mid[1], mid[2])),
            Vector((tip[0] * side, tip[1], tip[2])),
        ],
        samples=2,
    )
    ws = [w_base, (w_base + w_mid) * 0.55, w_mid, w_mid * 0.52, 0.008]
    ths = [th_base, th_base * 0.90, th_base * 0.72, th_base * 0.45, 0.007]
    segs = 8
    front_set = core.ring_front_set(segs, 1)
    rings = []
    for k, c in enumerate(pts):
        tan = pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]
        tan.normalize()
        # Use world -Y as front reference so front_set (centered at i=0) always faces -Y
        u = tan.cross(Vector((0.0, -1.0, 0.0)))
        if u.length < 1e-4:
            u = Vector((1.0, 0.0, 0.0))
        u.normalize()
        v = u.cross(tan).normalized()
        if v.y > 0:
            v = -v
            u = -u
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ca, sa = math.cos(a), math.sin(a)
            # Slightly cup the front face (-Y, i.e., ca > 0 along v)
            cup = -0.28 * ths[k] * ca if ca > 0 else 0.0
            ring.append(c + u * (ws[k] * sa) + v * (ths[k] * ca + cup))
        rings.append(ring)

    def _ear_pal(k, i):
        return pal_in if (k >= 1 and i in front_set) else pal_out

    part.loft(rings, _ear_pal, closed=True, cap_start=pal_out, cap_end=pal_out)


def build_zubat(spec: dict):
    head_c = (0.0, -0.055, 0.54)
    head_r = (0.168, 0.154, 0.168)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "bat_mid": "#4c72d0",
            "bat_hi": "#6e94ee",
            "bat_dk": "#3252a6",
            "ear_in": "#9e4ea8",
            "wing_mem": "#8b3f9c",
            "wing_dk": "#5a226c",
        },
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="bat_mid",
        sculpt_scale=(0.80, 0.76),
        sculpt_segs=14,
        sculpt_rings=9,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plump faceted oval cobalt-blue bat torso (14-seg x 9-ring crisp facets)
        body.sphere((0.0, 0.015, 0.42), 0.162, 0.152, 0.195, "bat_mid", segs=14, rings=9)
        body.sphere((0.0, 0.02, 0.30), 0.118, 0.112, 0.102, "bat_dk", segs=12, rings=6)
        # Sculpted larger cupped pointed bat ears with vivid purple inner hollows
        body.tag = "head"
        for side in (1, -1):
            _bat_ear(
                body,
                side,
                (0.088, -0.02, 0.635),
                (0.175, -0.01, 0.785),
                (0.265, 0.03, 0.940),
                w_base=0.082,
                w_mid=0.092,
                th_base=0.044,
                pal_out="bat_mid",
                pal_in="ear_in",
            )

    # Rich sweeping arched bat wings with thick leading spars, finger ribs, wrist thumbs & scalloped purple membranes
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.135 * side, 0.025, 0.48), 0.056, 0.052, 0.054, "bat_dk", segs=9, rings=5)
        _scalloped_bat_wing(
            body,
            side,
            tag,
            sh=(0.13, 0.03, 0.48),
            el=(0.31, 0.05, 0.60),
            wr=(0.50, 0.08, 0.80),
            tp=(0.84, 0.14, 0.92),
            f1=(0.70, 0.11, 0.44),
            f2=(0.47, 0.08, 0.35),
            b_in=(0.13, 0.03, 0.34),
            pal_strut="bat_mid",
            pal_mem="wing_mem",
            arch_lift=0.054,
            thick=0.014,
        )
        # Sculpted bat-wing joint knuckles + wrist thumb claw + flush inner wing rib (strictly mirrored L/R!)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.sphere((0.31 * side, 0.05, 0.60), 0.036, 0.034, 0.034, "bat_hi", segs=8, rings=5)
            body.sphere((0.50 * side, 0.08, 0.80), 0.034, 0.032, 0.032, "bat_hi", segs=8, rings=5)
            body.cone((0.50 * side, 0.07, 0.81), (0.53 * side, 0.05, 0.89), 0.018, "bat_hi", segs=6)
            body.limb(
                [((0.31 * side, 0.05, 0.60), 0.016, 0.016), ((0.33 * side, 0.058, 0.43), 0.009, 0.009)],
                "bat_dk",
                segs=6,
                cap_start="bat_mid",
                cap_end="wing_dk",
            )

    # Twin graceful sculpted ribbon tail streamers curving cleanly below torso
    body.tag = "tail"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            catmull_tube(
                body,
                [
                    V((0.052 * side, 0.03, 0.29)),
                    V((0.082 * side, 0.07, 0.18)),
                    V((0.112 * side, 0.12, 0.07)),
                    V((0.132 * side, 0.16, 0.00)),
                ],
                [(0.032, 0.026), (0.024, 0.020), (0.015, 0.013), (0.006, 0.006)],
                segs=8,
                samples=3,
                pal_fn=lambda k, _i: "bat_dk" if k >= 6 else "bat_mid",
                cap_start="bat_mid",
                cap_end="bat_dk",
            )

    bones = mk_bones(
        hip_z=0.32,
        top_z=0.52,
        head=(0.0, -0.04, 0.82),
        arm_l=((0.13, 0.03, 0.48), (0.84, 0.14, 0.92)),
        leg_x=0.08,
        tail=((0.0, 0.03, 0.29), (0.0, 0.16, 0.00)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=head_c, hover_z=0.20)


def build_golbat(spec: dict):
    # Flush face embedded cleanly onto upper forehead/brow; wide gaping mouth with 4 sharp fangs BELOW face!
    flush_c = (0.0, -0.01, 0.60)
    flush_r = (0.182, 0.160, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"maw": "#2a123a", "maw_rim": "#3a5a96", "tongue": "#c84b7a", "fang": "#f8f6ec", "ear_in": "#8a4298"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.72, 0.64),
        flush_tag="body",
        flush_protrude=0.008,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        # Plump bat torso-head + blended upper cranium so Joe face & ears seat 100% flush
        body.sphere((0.0, 0.04, 0.44), 0.262, 0.220, 0.298, "main", segs=14, rings=9)
        body.sphere((0.0, -0.01, 0.60), 0.184, 0.162, 0.152, "main", segs=12, rings=7)
        # Iconic HUGE wide gaping dark-violet maw & sculpted lip rim below Joe's chin (zero face clip!)
        body.sphere((0.0, -0.115, 0.305), 0.255, 0.088, 0.185, "maw_rim", segs=14, rings=8)
        body.sphere((0.0, -0.145, 0.305), 0.236, 0.076, 0.168, "maw", segs=14, rings=8)
        body.sphere((0.0, -0.172, 0.205), 0.115, 0.044, 0.030, "tongue", segs=10, rings=5)

    # 4 bold sharp white fangs (2 upper pointing down from under chin, 2 lower pointing up)
    with mat_slot(body, "gloss"):
        for side in (1, -1):
            body.cone((0.142 * side, -0.186, 0.448), (0.130 * side, -0.208, 0.335), (0.036, 0.028), "fang", segs=5, r_tip=0.005)
            body.cone((0.130 * side, -0.184, 0.168), (0.120 * side, -0.204, 0.280), (0.034, 0.026), "fang", segs=5, r_tip=0.005)

    body.tag = "body"
    with mat_slot(body, "matte"):
        # Compact pointed cat-bat ears on top of the head (matching Gen 1 Golbat silhouette)
        for side in (1, -1):
            body.sphere((0.105 * side, 0.01, 0.680), 0.048, 0.042, 0.048, "main", segs=8, rings=5)
            _bat_ear(
                body,
                side,
                (0.105, 0.01, 0.680),
                (0.145, 0.015, 0.755),
                (0.175, 0.02, 0.815),
                w_base=0.064,
                w_mid=0.046,
                th_base=0.036,
                pal_out="main",
                pal_in="ear_in",
            )

    # Bolder broader indigo-and-violet sculpted bat wings with crisp wing-fingers seated in torso sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.20 * side, 0.05, 0.46), 0.072, 0.068, 0.070, "main", segs=8, rings=5)
        _scalloped_bat_wing(
            body,
            side,
            tag,
            sh=(0.20, 0.05, 0.46),
            el=(0.40, 0.08, 0.57),
            wr=(0.58, 0.11, 0.82),
            tp=(0.98, 0.18, 0.98),
            f1=(0.82, 0.14, 0.44),
            f2=(0.55, 0.10, 0.32),
            b_in=(0.19, 0.05, 0.31),
            pal_strut="main",
            pal_mem="wing",
            arch_lift=0.074,
            thick=0.016,
        )

    # Sturdy seated clawed bat feet
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.128 * side, 0.02, 0.24), 0.074, 0.072, 0.072, "main", segs=8, rings=5)
        body.tag = tag
        body.sphere((0.128 * side, 0.02, 0.24), 0.066, 0.066, 0.066, "main", segs=8, rings=5)
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.128 * side, 0.02, 0.25), 0.056, 0.058),
                    ((0.132 * side, -0.01, 0.095), 0.046, 0.048),
                    ((0.132 * side, -0.03, 0.025), 0.044, 0.046),
                ],
                "main",
                segs=8,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.132, -0.045, 0.078, 0.112, 0.046, "main", "dark")

    bones = [
        (
            (nm, par, (0.128, 0.02, 0.24), (0.132, -0.03, 0.025))
            if nm == "Leg.L"
            else (nm, par, (-0.128, 0.02, 0.24), (-0.132, -0.03, 0.025))
            if nm == "Leg.R"
            else (nm, par, h, t)
        )
        for nm, par, h, t in mk_bones(
            hip_z=0.24,
            top_z=0.58,
            head=(0.0, -0.02, 0.86),
            arm_l=((0.20, 0.05, 0.46), (0.98, 0.18, 0.98)),
            leg_x=0.132,
            tail=((0.0, 0.22, 0.25), (0.0, 0.34, 0.21)),
        )
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="winged", face_target=flush_c, hover_z=0.12)


def build_gloom(spec: dict):
    # Larger, richer deep-indigo radish body with chubby sturdy limbs, fuller bulbous
    # rust-red-brown rafflesia head bud with pale spots, 4 lush drooping curved
    # orange-rust petal-leaves solidly rooted into crown, and cute pale drool bead.
    flush_c = (0.0, -0.01, 0.345)
    flush_r = (0.282, 0.258, 0.225)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"spot": "#f2df9c", "leaf_dk": "#96361c", "bud": "#a83e22", "drool": "#f4f7fc"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.74, 0.70),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.340), 0.295, 0.268, 0.235, "main", segs=18, rings=11)

    # Cute pale drool bead cleanly below Joe's chin (zero face clip)
    with mat_slot(body, "gloss"):
        drool_pts = [
            V((0.030, -0.255, 0.215)),
            V((0.034, -0.264, 0.186)),
            V((0.036, -0.266, 0.158)),
        ]
        catmull_tube(body, drool_pts, [(0.013, 0.011), (0.012, 0.010), (0.018, 0.015)], segs=8, samples=2, pal_fn="drool", cap_start="drool", cap_end="drool")
        body.sphere((0.036, -0.266, 0.152), 0.022, 0.019, 0.026, "drool", segs=8, rings=5)

    # Fuller bulbous rust-red-brown Rafflesia bud with pale spots + 4 lush drooping petal-leaves
    body.tag = "head"
    with mat_slot(body, "matte"):
        leaf_angles = (38.0, 142.0, 218.0, 322.0)
        for k in range(4):
            ang = math.radians(45.0 + 90.0 * k)
            ca, sa = math.cos(ang), math.sin(ang)
            lobe_c = V((ca * 0.162, sa * 0.162, 0.605))
            body.sphere(lobe_c, 0.182, 0.182, 0.145, "bud", segs=12, rings=8)
            # Smooth low-poly pale spots embedded cleanly on upper/outer dome of each lobe
            for s_az, s_el, sr in ((ang - 0.30, 0.55, 0.042), (ang + 0.35, 0.72, 0.034), (ang, 1.05, 0.038)):
                n_dir = V((math.cos(s_az) * math.cos(s_el), math.sin(s_az) * math.cos(s_el), math.sin(s_el))).normalized()
                sp_pos = lobe_c + V((n_dir.x * 0.172, n_dir.y * 0.172, n_dir.z * 0.136))
                body.sphere(sp_pos, sr, sr, sr * 0.45, "spot", segs=8, rings=4)

            # Lush drooping curved orange-rust petal-leaf solidly rooted into crown (clear of face)
            ang_l = math.radians(leaf_angles[k])
            cx_l, sy_l = math.cos(ang_l), math.sin(ang_l)
            path = [
                V((cx_l * 0.11, sy_l * 0.11, 0.545)),
                V((cx_l * 0.27, sy_l * 0.27, 0.555)),
                V((cx_l * 0.43, sy_l * 0.43, 0.465)),
                V((cx_l * 0.50, sy_l * 0.50, 0.310)),
                V((cx_l * 0.46, sy_l * 0.46, 0.200)),
            ]
            leaf_tube(
                body,
                path,
                [0.095, 0.165, 0.175, 0.112, 0.018],
                [0.032, 0.034, 0.028, 0.018, 0.008],
                "leaf_dk",
                "hi",
                trough=-0.010,
                hint=(0.0, 0.0, 1.0),
                segs=10,
                samples=3,
            )
        body.sphere((0.0, 0.0, 0.655), 0.128, 0.128, 0.102, "hi", segs=10, rings=6)

    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.255 * side, -0.02, 0.330), 0.072, 0.068, 0.068, "main", segs=9, rings=5)
        stub_arm(body, side, tag, (0.255, -0.02, 0.330), (0.34, -0.065, 0.275), (0.39, -0.10, 0.225), 0.068, 0.054, "main", "main")
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.145 * side, 0.0, 0.195), 0.086, 0.086, 0.082, "main", segs=9, rings=5)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.145 * side, 0.0, 0.215), 0.072, 0.072),
                    ((0.145 * side, -0.03, 0.030), 0.060, 0.060),
                ],
                "main",
                segs=10,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.145, -0.060, 0.088, 0.132, 0.052, "main", "main")

    bones = mk_bones(
        hip_z=0.19,
        top_z=0.46,
        head=(0.0, 0.0, 0.72),
        arm_l=((0.255, -0.02, 0.330), (0.39, -0.10, 0.225)),
        leg_x=0.145,
        tail=((0.0, 0.22, 0.21), (0.0, 0.30, 0.19)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_oddish(spec: dict):
    # Plump deep-indigo radish body, 5 lush broad curving tropical leaves with sculpted midribs
    # fanning gracefully outward from the crown, and sturdy seated oval feet.
    flush_c = (0.0, -0.005, 0.315)
    flush_r = (0.282, 0.258, 0.232)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"leaf_dk": "#267430", "leaf_rib": "#3aa648"},
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.78, 0.74),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body.sphere((0.0, 0.01, 0.310), 0.290, 0.264, 0.234, "main", segs=16, rings=10)

    # 5 lush, broad, curving tropical leaves fanning gracefully outward with sculpted midribs
    body.tag = "head"
    crown = V((0.0, 0.0, 0.505))
    with mat_slot(body, "matte"):
        # Crown rosette socket deeply seated into the top of the radish bulb
        body.sphere(crown, 0.110, 0.110, 0.072, "leaf_dk", segs=10, rings=5)
        # Fan angles: 1 tall center-back + symmetric pairs fanning wide & gracefully outward (front face clear)
        leaf_specs = [
            (90.0, 0.38, 0.40, 1.04),   # center-back broad plume
            (32.0, 0.34, 0.46, 0.98),   # right-back-side
            (148.0, 0.34, 0.46, 0.98),  # left-back-side
            (-26.0, 0.28, 0.48, 0.92),  # right-front-side
            (206.0, 0.28, 0.48, 0.92),  # left-front-side
        ]
        for ang_deg, h_max, r_out, w_scale in leaf_specs:
            ang = math.radians(ang_deg)
            ca, sa = math.cos(ang), math.sin(ang)
            path = [
                crown + V((ca * 0.02, sa * 0.02, -0.015)),
                crown + V((ca * (r_out * 0.30), sa * (r_out * 0.30), h_max * 0.52)),
                crown + V((ca * (r_out * 0.64), sa * (r_out * 0.64), h_max * 0.92)),
                crown + V((ca * (r_out * 0.96), sa * (r_out * 0.96), h_max * 1.00)),
                crown + V((ca * (r_out * 1.24), sa * (r_out * 1.24), h_max * 0.78)),
            ]
            leaf_tube(
                body,
                path,
                [w * w_scale for w in (0.056, 0.142, 0.192, 0.142, 0.018)],
                [0.026, 0.030, 0.026, 0.018, 0.006],
                "leaf_dk",
                "leaf",
                trough=0.024,
                hint=(-ca, -sa, 0.72),
                segs=12,
                samples=3,
            )
            # Sculpted central midrib rooted cleanly into the crown socket
            rib_path = [
                crown + V((ca * 0.02, sa * 0.02, -0.015)),
                crown + V((ca * (r_out * 0.30), sa * (r_out * 0.30), h_max * 0.52)),
                crown + V((ca * (r_out * 0.64), sa * (r_out * 0.64), h_max * 0.92)),
                crown + V((ca * (r_out * 0.96), sa * (r_out * 0.96), h_max * 0.99)),
            ]
            body.limb(
                [
                    (rib_path[0], 0.024, 0.020),
                    (rib_path[1], 0.020, 0.016),
                    (rib_path[2], 0.015, 0.012),
                    (rib_path[3], 0.008, 0.007),
                ],
                "leaf_rib",
                segs=6,
                cap_start="leaf_dk",
                cap_end="leaf_rib",
                smooth_path=False,
            )

    # Sturdy seated oval feet solidly attached to the bulb at Z=0
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.122 * side, -0.01, 0.145), 0.062, 0.062),
                    ((0.122 * side, -0.03, 0.048), 0.056, 0.056),
                ],
                "main",
                segs=8,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.122, -0.045, 0.088, 0.128, 0.062, "main", None)

    bones = mk_bones(
        hip_z=0.14,
        top_z=0.42,
        head=(0.0, 0.0, 0.72),
        arm_l=((0.22, 0.0, 0.28), (0.28, 0.0, 0.28)),
        leg_x=0.122,
        tail=((0.0, 0.20, 0.18), (0.0, 0.26, 0.16)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_vileplume(spec: dict):
    # Plump dark-indigo onion/teardrop body with stubby rounded arms & legs,
    # topped by a thick, plump, sculptural 5-petaled domed Rafflesia flower cap
    # with bold raised cream spots solidly seated into the curved petals.
    flush_c = (0.0, -0.015, 0.275)
    flush_r = (0.255, 0.236, 0.202)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={
            "petal": "#d93545",
            "petal_dk": "#961c28",
            "spot": "#faf3e3",
            "bulb": "#d66d24",
            "bulb_dk": "#4a1f08",
            "bulb_mid": "#a84c12",
        },
        face_mode="flush",
        flush_c=flush_c,
        flush_r=flush_r,
        flush_scale=(0.76, 0.72),
        flush_tag="body",
        flush_protrude=0.012,
    )
    body.tag = "body"
    with mat_slot(body, "matte"):
        body_rings = [
            core.ellipse_ring(0.0, 0.01, 0.105, 0.175, 0.165, 12),
            core.ellipse_ring(0.0, 0.01, 0.175, 0.246, 0.228, 12),
            core.ellipse_ring(0.0, 0.005, 0.268, 0.268, 0.246, 12),
            core.ellipse_ring(0.0, 0.005, 0.355, 0.244, 0.224, 12),
            core.ellipse_ring(0.0, 0.005, 0.430, 0.194, 0.182, 12),
            core.ellipse_ring(0.0, 0.005, 0.495, 0.145, 0.142, 12),
        ]
        body.loft(body_rings, "main", closed=True, cap_start="main", cap_end="main")

    # Thick, plump, sculptural 5-petaled domed Rafflesia flower cap seated solidly on crown
    body.tag = "head"
    with mat_slot(body, "matte"):
        # Deeply seated calyx bridge anchoring flower cap into indigo crown
        body.sphere((0.0, 0.0, 0.480), 0.182, 0.182, 0.088, "petal_dk", segs=12, rings=5)
        body.sphere((0.0, 0.0, 0.535), 0.218, 0.218, 0.082, "petal", segs=12, rings=5)

        for k in range(5):
            ang = math.radians(-54.0 + 72.0 * k)
            ca, sa = math.cos(ang), math.sin(ang)
            tx, ty = -sa, ca
            path = [
                V((ca * 0.10, sa * 0.10, 0.545)),
                V((ca * 0.28, sa * 0.28, 0.605)),
                V((ca * 0.48, sa * 0.48, 0.578)),
                V((ca * 0.66, sa * 0.66, 0.498)),
                V((ca * 0.76, sa * 0.76, 0.422)),
            ]
            widths = [0.205, 0.340, 0.385, 0.295, 0.140]
            thicks = [0.095, 0.142, 0.138, 0.102, 0.052]
            leaf_tube(
                body,
                path,
                widths,
                thicks,
                "petal_dk",
                "petal",
                trough=-0.026,
                hint=(0.0, 0.0, 1.0),
                segs=10,
                samples=2,
            )
            # Bold raised cream-white Rafflesia spots seated solidly on top of curved petal dome
            for rad_u, lat_off, sr, z_top in (
                (0.32, -0.10, 0.072, 0.696),
                (0.45, 0.10, 0.072, 0.676),
                (0.56, -0.02, 0.078, 0.624),
            ):
                sx = ca * rad_u + tx * lat_off
                sy = sa * rad_u + ty * lat_off
                body.sphere(
                    (sx, sy, z_top),
                    sr,
                    sr,
                    0.032,
                    "spot",
                    segs=7,
                    rings=3,
                )

        # Sculpted dark-brick / terracotta central calyx bowl
        cup_rings = [
            core.ellipse_ring(0.0, 0.0, 0.560, 0.205, 0.205, 14),
            core.ellipse_ring(0.0, 0.0, 0.640, 0.228, 0.228, 14),
            core.ellipse_ring(0.0, 0.0, 0.715, 0.214, 0.214, 14),
            core.ellipse_ring(0.0, 0.0, 0.742, 0.178, 0.178, 14),
            core.ellipse_ring(0.0, 0.0, 0.715, 0.132, 0.132, 14),
            core.ellipse_ring(0.0, 0.0, 0.630, 0.106, 0.106, 14),
        ]

        def _cup_pal(k, _i):
            if k >= 4:
                return "bulb_dk"
            if k == 0 or k == 3:
                return "bulb_mid"
            return "bulb"

        body.loft(cup_rings, _cup_pal, closed=True, cap_start="bulb_mid", cap_end="bulb_dk")
        body.sphere((0.0, 0.0, 0.630), 0.064, 0.064, 0.044, "bulb_mid", segs=8, rings=4)
        for k in range(5):
            ang = math.radians(k * 72.0)
            body.sphere((math.cos(ang) * 0.064, math.sin(ang) * 0.064, 0.652), 0.026, 0.026, 0.030, "bulb", segs=6, rings=3)

    # Stubby rounded indigo arms seated solidly into shoulder sockets
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.232 * side, -0.02, 0.275), 0.068, 0.064, 0.064, "main", segs=8, rings=4)
        stub_arm(body, side, tag, (0.232, -0.02, 0.275), (0.315, -0.06, 0.228), (0.360, -0.10, 0.185), 0.064, 0.050, "main", "main")

    # Stubby rounded indigo legs & oval feet seated into hip sockets
    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.135 * side, 0.0, 0.165), 0.084, 0.084, 0.078, "main", segs=8, rings=4)
        body.tag = tag
        with mat_slot(body, "matte"):
            body.limb(
                [
                    ((0.135 * side, 0.0, 0.185), 0.068, 0.068),
                    ((0.135 * side, -0.028, 0.028), 0.056, 0.056),
                ],
                "main",
                segs=8,
                cap_start="main",
                cap_end="main",
                smooth_path=False,
            )
        pad_foot(body, side, tag, 0.135, -0.055, 0.086, 0.128, 0.050, "main", "main")

    bones = mk_bones(
        hip_z=0.165,
        top_z=0.40,
        head=(0.0, 0.0, 0.68),
        arm_l=((0.232, -0.02, 0.275), (0.360, -0.10, 0.185)),
        leg_x=0.135,
        tail=((0.0, 0.20, 0.17), (0.0, 0.26, 0.15)),
    )
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="biped", face_target=flush_c)


def build_ninetales(spec: dict):
    # Graceful, ethereal cream-gold mystical kitsune fox with sleeker arched neck,
    # lush sculpted sweeping cream head-crest & fluffy chest mane-ruff, deeply rooted
    # alert fox ears, poised slender fox legs, and 9 undulating sunset-tipped tails.
    head_c = (0.0, -0.32, 0.72)
    head_r = (0.165, 0.155, 0.150)
    col, mat_pal, body, pal = setup_late_creature(
        spec,
        pal_extra={"cream": "#fbf3d4", "gold": "#e2c068", "flame": "#e0702c", "inner": "#8c5628", "horn": "#f7efd8"},
        face_mode="sculpted",
        sculpt_c=head_c,
        sculpt_r=head_r,
        sculpt_main="main",
        sculpt_rim=None,
        sculpt_scale=(0.76, 0.70),
        sculpt_segs=12,
        sculpt_rings=8,
    )

    def fur_plume(base, d_vec, length, width, pal_k="hi", lift=0.02):
        b = Vector(base)
        d = Vector(d_vec).normalized()
        p1 = b + d * (length * 0.35) + V((0.0, 0.0, lift * 0.3))
        p2 = b + d * (length * 0.72) + V((0.0, 0.0, lift * 0.8))
        p3 = b + d * length + V((0.0, 0.0, lift))
        catmull_tube(
            body,
            [b, p1, p2, p3],
            [(width * 0.72, width * 0.66), (width * 0.96, width * 0.88), (width * 0.58, width * 0.52), (width * 0.16, width * 0.14)],
            segs=7,
            samples=1,
            pal_fn=pal_k,
            cap_start=pal_k,
            cap_end=pal_k,
        )

    # --- Head: deeply rooted alert fox ears + lush sweeping cream head-crest ---
    body.tag = "head"
    with mat_slot(body, "matte"):
        for side in (1, -1):
            ear_path = [
                V((0.092 * side, head_c[1] + 0.022, head_c[2] + 0.095)),
                V((0.155 * side, head_c[1] + 0.036, head_c[2] + 0.205)),
                V((0.208 * side, head_c[1] + 0.052, head_c[2] + 0.305)),
            ]
            leaf_tube(
                body,
                ear_path,
                [0.068, 0.056, 0.015],
                [0.032, 0.024, 0.009],
                "main",
                "inner",
                trough=0.016,
                hint=(0.0, -1.0, 0.0),
                tip_from=0.72,
                pal_tip="gold",
                segs=8,
                samples=3,
            )
        # Lush sculpted sweeping cream head-crest (cleanly behind/above Joe's face)
        crest_root = V((0.0, head_c[1] + 0.02, head_c[2] + head_r[2] * 0.82))
        body.sphere(crest_root + V((0.0, 0.03, 0.0)), 0.105, 0.115, 0.078, "hi", segs=10, rings=6)
        fur_plume(crest_root + V((0.0, 0.01, 0.01)), V((0.0, 0.82, 0.56)), 0.24, 0.072, "hi", lift=0.03)
        for side in (1, -1):
            fur_plume(crest_root + V((0.048 * side, 0.02, -0.01)), V((0.36 * side, 0.82, 0.44)), 0.21, 0.056, "hi", lift=0.02)
            fur_plume(crest_root + V((0.076 * side, 0.04, -0.04)), V((0.58 * side, 0.76, 0.22)), 0.17, 0.046, "main", lift=0.01)

    # --- Sleek slender fox torso + graceful arched neck + fluffy chest mane-ruff ---
    body.tag = "body"
    chest_p = V((0.0, -0.17, 0.42))
    mid_p = V((0.0, 0.04, 0.39))
    hip_p = V((0.0, 0.26, 0.40))
    with mat_slot(body, "matte"):
        catmull_tube(
            body,
            [chest_p + V((0.0, -0.03, 0.02)), chest_p, mid_p, hip_p, hip_p + V((0.0, 0.04, 0.0))],
            [(0.125, 0.125), (0.165, 0.158), (0.142, 0.134), (0.156, 0.148), (0.110, 0.105)],
            segs=12,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Sleeker arched mystical fox neck deeply seated into chest and head
        neck_b = chest_p + V((0.0, -0.02, 0.08))
        neck_m = V((0.0, -0.25, 0.56))
        neck_t = V((0.0, head_c[1] + 0.02, head_c[2] - head_r[2] * 0.30))
        catmull_tube(
            body,
            [neck_b, neck_m, neck_t],
            [(0.115, 0.110), (0.092, 0.088), (0.086, 0.082)],
            segs=10,
            samples=2,
            pal_fn="main",
            cap_start="main",
            cap_end="main",
        )
        # Fluffy cream chest mane-ruff (smooth layered fur collar, well below Joe's chin)
        bib_c = V((0.0, -0.23, 0.44))
        body.sphere(bib_c, 0.165, 0.125, 0.130, "hi", segs=10, rings=6)
        body.sphere(bib_c + V((0.0, -0.02, -0.095)), 0.120, 0.095, 0.085, "hi", segs=9, rings=5)
        for side in (1, -1):
            body.sphere(bib_c + V((0.105 * side, 0.04, 0.01)), 0.108, 0.102, 0.105, "hi", segs=9, rings=5)
            body.sphere(bib_c + V((0.075 * side, -0.01, -0.075)), 0.082, 0.078, 0.075, "hi", segs=8, rings=5)
            leaf_tube(
                body,
                [bib_c + V((0.06 * side, -0.02, -0.06)), bib_c + V((0.075 * side, -0.03, -0.14)), bib_c + V((0.04 * side, -0.01, -0.22))],
                [0.078, 0.062, 0.014],
                [0.042, 0.032, 0.010],
                "hi",
                "hi",
                segs=8,
                samples=2,
            )

    # --- Poised slender fox legs seated cleanly in torso sockets ---
    leg_r = 0.044
    for side, tag in ((1, "arm_l"), (-1, "arm_r")):
        body.tag = "body"
        body.sphere((0.092 * side, -0.17, 0.40), 0.068, 0.072, 0.070, "main", segs=9, rings=5)
        body.tag = tag
        body.sphere((0.108 * side, -0.17, 0.40), 0.056, 0.058, 0.058, "main", segs=8, rings=5)
        sh = V((0.108 * side, -0.17, 0.40))
        el = V((0.118 * side, -0.15, 0.22))
        wr = V((0.112 * side, -0.18, 0.035))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [sh, el, wr],
                [(leg_r * 1.15, leg_r * 1.10), (leg_r * 0.86, leg_r * 0.84), (leg_r * 0.72, leg_r * 0.70)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        arched_paw(body, 0.112 * side, -0.195, 0.0, 0.044, 0.062, 0.026, "main", pal_claw="horn", claw_count=3)

    for side, tag in ((1, "leg_l"), (-1, "leg_r")):
        body.tag = "body"
        body.sphere((0.095 * side, 0.24, 0.40), 0.072, 0.078, 0.074, "main", segs=9, rings=5)
        body.tag = tag
        body.sphere((0.112 * side, 0.24, 0.40), 0.060, 0.064, 0.062, "main", segs=8, rings=5)
        hp = V((0.112 * side, 0.24, 0.40))
        kn = V((0.122 * side, 0.21, 0.25))
        hk = V((0.116 * side, 0.28, 0.13))
        an = V((0.114 * side, 0.24, 0.035))
        with mat_slot(body, "matte"):
            catmull_tube(
                body,
                [hp, kn, hk, an],
                [(leg_r * 1.24, leg_r * 1.20), (leg_r * 0.92, leg_r * 0.88), (leg_r * 0.76, leg_r * 0.74), (leg_r * 0.70, leg_r * 0.68)],
                segs=8,
                samples=2,
                pal_fn="main",
                cap_start="main",
                cap_end="main",
            )
        arched_paw(body, 0.114 * side, 0.225, 0.0, 0.044, 0.062, 0.026, "main", pal_claw="horn", claw_count=3)

    # --- 9 lush sweeping undulating golden-cream tails tipped with warm sunset-orange ---
    body.tag = "tail"
    rump = V((0.0, 0.29, 0.41))
    with mat_slot(body, "matte"):
        body.sphere(rump, 0.092, 0.092, 0.088, "main", segs=9, rings=5)
        # 5 lower/outer fan tails + 4 upper/inner raised fan tails in layered 3D depth
        tail_specs = (
            (-68.0, 0.42, 0.26, 0.10, 0.34, -0.05),
            (-34.0, 0.38, 0.40, 0.14, 0.42, -0.03),
            (0.0,   0.00, 0.46, 0.16, 0.46,  0.00),
            (34.0,  0.38, 0.40, 0.14, 0.42,  0.03),
            (68.0,  0.42, 0.26, 0.10, 0.34,  0.05),
            (-50.0, 0.34, 0.30, 0.24, 0.54,  0.04),
            (-17.0, 0.22, 0.36, 0.28, 0.60,  0.02),
            (17.0,  0.22, 0.36, 0.28, 0.60, -0.02),
            (50.0,  0.34, 0.30, 0.24, 0.54, -0.04),
        )
        for az_deg, reach, back, lift_mid, lift_tip, wave_s in tail_specs:
            az = math.radians(az_deg)
            sx, sy = math.sin(az), math.cos(az)
            p0 = rump + V((sx * 0.03, 0.0, 0.0))
            p1 = rump + V((sx * reach * 0.42 + wave_s, sy * back * 0.42, lift_mid * 0.45))
            p2 = rump + V((sx * reach * 0.88 - wave_s, sy * back * 0.90, lift_mid * 1.05))
            p3 = rump + V((sx * reach * 1.04, sy * back * 1.06, lift_tip * 0.82))
            p4 = rump + V((sx * reach * 0.82, sy * back * 0.88, lift_tip * 1.04))
            catmull_tube(
                body,
                [p0, p1, p2, p3, p4],
                [(0.050, 0.050), (0.084, 0.078), (0.090, 0.084), (0.062, 0.058), (0.018, 0.018)],
                segs=8,
                samples=2,
                pal_fn=lambda k, _i: "flame" if k >= 7 else ("hi" if k >= 5 else "main"),
                cap_start="main",
                cap_end="flame",
            )

    bones = [
        ("Root", None, (0.0, 0.03, 0.34), (0.0, 0.03, 0.40)),
        ("Body", "Root", (0.0, 0.03, 0.40), (0.0, -0.17, 0.42)),
        ("Head", "Body", (0.0, -0.17, 0.42), (0.0, head_c[1], head_c[2] + head_r[2] + 0.08)),
        ("Tail", "Body", tuple(rump), (0.0, 0.68, 0.72)),
        ("Arm.L", "Root", (0.108, -0.17, 0.40), (0.112, -0.18, 0.02)),
        ("Arm.R", "Root", (-0.108, -0.17, 0.40), (-0.112, -0.18, 0.02)),
        ("Leg.L", "Root", (0.112, 0.24, 0.40), (0.114, 0.24, 0.02)),
        ("Leg.R", "Root", (-0.112, 0.24, 0.40), (-0.114, 0.24, 0.02)),
    ]
    finish_late_creature(spec, col, mat_pal, body, bones, anim_kind="quadruped", face_target=head_c)


CUSTOM_BUILDERS = {
    "clefablejoe": build_clefable,
    "vulpixjoe": build_vulpix,
    "ninetalesjoe": build_ninetales,
    "jigglypuffjoe": build_jigglypuff,
    "wigglytuffjoe": build_wigglytuff,
    "zubatjoe": build_zubat,
    "golbatjoe": build_golbat,
    "oddishjoe": build_oddish,
    "gloomjoe": build_gloom,
    "vileplumejoe": build_vileplume,
}
