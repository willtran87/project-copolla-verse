"""Exact Joe face texture & canonical faceted skull/nose builder for Copolla-verse creatures.

Adapted directly from C:/Users/Will/Projects/project-travquest-models/scripts/joe_opt2/head_hair.py
and core.py (kept read-only). Every collectible creature uses this module so Joe's face
is crisp, upright, and unmistakably recognizable at any creature scale or pose.
"""

from __future__ import annotations

import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

from .core import Part, Sec, ellipse_ring, srgb

FACE_UW = 0.40
FACE_Z0 = 1.20
FACE_ZH = 0.54
SKIN_TEXEL = (0.03, 0.03)
EAR_SHADE_TEXEL = (0.14, 0.03)
JOE_SKIN_HEX = "#f7d6b7"
CANON_CENTER = Vector((0.0, 0.0, 1.465))


def face_uv(x: float, z: float) -> tuple[float, float]:
    return (0.5 + x / FACE_UW, (z - FACE_Z0) / FACE_ZH)


def build_face_texture(size: int = 1024, save_png: str = "") -> bpy.types.Image:
    """Paint Joe's exact eyes, angular brows, nose planes, warm smile, and cool-taupe stubble."""
    w = h = size
    px_m = FACE_UW / w
    xs = ((np.arange(w) + 0.5) / w - 0.5) * FACE_UW
    zs = FACE_Z0 + (np.arange(h) + 0.5) / h * FACE_ZH
    X, Z = np.meshgrid(xs.astype(np.float32), zs.astype(np.float32))
    img = np.empty((h, w, 3), dtype=np.float32)
    img[:] = srgb(JOE_SKIN_HEX)

    def window(xmin: float, xmax: float, zmin: float, zmax: float, pad: float = 0.008):
        c0 = max(0, int((xmin - pad + FACE_UW / 2) / px_m))
        c1 = min(w, int((xmax + pad + FACE_UW / 2) / px_m) + 1)
        r0 = max(0, int((zmin - pad - FACE_Z0) / (FACE_ZH / h)))
        r1 = min(h, int((zmax + pad - FACE_Z0) / (FACE_ZH / h)) + 1)
        return slice(r0, r1), slice(c0, c1)

    def blend(sl, alpha, color, opacity: float = 1.0, clip=None):
        a = np.clip(alpha, 0.0, 1.0) * opacity
        if clip is not None:
            a = a * clip[sl]
        img[sl] = img[sl] * (1.0 - a[..., None]) + np.asarray(color, dtype=np.float32) * a[..., None]
        full = np.zeros((h, w), dtype=np.float32)
        full[sl] = a
        return full

    def seg_dist2(x, z, a, b):
        ex, ez = b[0] - a[0], b[1] - a[1]
        wx, wz = x - a[0], z - a[1]
        t = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez + 1e-12), 0.0, 1.0)
        return (wx - ex * t) ** 2 + (wz - ez * t) ** 2

    def poly(pts, color, opacity: float = 1.0, clip=None, feather: float = 1.2):
        px, pz = [p[0] for p in pts], [p[1] for p in pts]
        sl = window(min(px), max(px), min(pz), max(pz), pad=max(0.008, feather * px_m * 2.0))
        x, z = X[sl], Z[sl]
        d2 = np.full(x.shape, 1e9, dtype=np.float32)
        inside = np.zeros(x.shape, dtype=bool)
        for i in range(len(pts)):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            d2 = np.minimum(d2, seg_dist2(x, z, a, b))
            if abs(b[1] - a[1]) > 1e-9:
                cross = ((a[1] <= z) != (b[1] <= z)) & (x < a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0]))
                inside ^= cross
        sd = np.where(inside, -1.0, 1.0) * np.sqrt(d2)
        return blend(sl, 0.5 - sd / (feather * px_m), color, opacity, clip)

    def stroke(pts, width: float, color, opacity: float = 1.0, clip=None, feather: float = 1.2):
        px, pz = [p[0] for p in pts], [p[1] for p in pts]
        sl = window(
            min(px) - width,
            max(px) + width,
            min(pz) - width,
            max(pz) + width,
            pad=max(0.008, feather * px_m * 2.0),
        )
        x, z = X[sl], Z[sl]
        d2 = np.full(x.shape, 1e9, dtype=np.float32)
        for a, b in zip(pts[:-1], pts[1:]):
            d2 = np.minimum(d2, seg_dist2(x, z, a, b))
        sd = np.sqrt(d2) - width / 2.0
        return blend(sl, 0.5 - sd / (feather * px_m), color, opacity, clip)

    def disc(cx: float, cz: float, r: float, color, opacity: float = 1.0, clip=None, feather: float = 1.2, rz=None):
        rz = rz or r
        sl = window(cx - r, cx + r, cz - rz, cz + rz, pad=max(0.008, feather * px_m * 2.0))
        x, z = X[sl], Z[sl]
        sd = (np.sqrt(((x - cx) / r) ** 2 + ((z - cz) / rz) ** 2) - 1.0) * min(r, rz)
        return blend(sl, 0.5 - sd / (feather * px_m), color, opacity, clip)

    # Safe-corner ear-concha swatch (v < 0.06, well below chin z = 1.250)
    poly([(-0.175, 1.202), (-0.115, 1.202), (-0.115, 1.228), (-0.175, 1.228)], srgb("#d4a088"), 1.0, feather=1.0)

    # Subtle warm hairline shadow
    poly(
        [
            (-0.185, 1.545),
            (-0.145, 1.560),
            (-0.127, 1.608),
            (-0.105, 1.635),
            (-0.068, 1.648),
            (-0.032, 1.635),
            (0.000, 1.622),
            (0.032, 1.635),
            (0.068, 1.648),
            (0.105, 1.635),
            (0.127, 1.608),
            (0.145, 1.560),
            (0.185, 1.545),
            (0.185, 1.720),
            (-0.185, 1.720),
        ],
        srgb("#e8bfa5"),
        opacity=0.55,
        feather=6.0,
    )

    # Forehead highlight & warm cheek/temple planes
    disc(0.0, 1.572, 0.086, srgb("#fae0c6"), opacity=0.42, feather=14.0, rz=0.034)
    for side in (1, -1):
        disc(0.086 * side, 1.394, 0.050, srgb("#f0bba0"), opacity=0.46, feather=13.0, rz=0.030)
        disc(0.118 * side, 1.460, 0.038, srgb("#f0be9f"), opacity=0.34, feather=12.0, rz=0.036)
        disc(0.072 * side, 1.438, 0.036, srgb("#ebb99e"), opacity=0.30, feather=10.0, rz=0.018)

    # Subtle cool-taupe flat-shaded stubble across jaw, chin, and upper lip
    stubble_col = srgb("#cdb09f")
    poly(
        [
            (-0.142, 1.366),
            (-0.110, 1.356),
            (-0.074, 1.344),
            (-0.056, 1.336),
            (-0.026, 1.325),
            (0.000, 1.324),
            (0.026, 1.325),
            (0.056, 1.336),
            (0.074, 1.344),
            (0.110, 1.356),
            (0.142, 1.366),
            (0.132, 1.305),
            (0.092, 1.264),
            (0.036, 1.242),
            (-0.036, 1.242),
            (-0.092, 1.264),
            (-0.132, 1.305),
        ],
        stubble_col,
        opacity=0.60,
        feather=6.0,
    )
    poly(
        [
            (-0.060, 1.344),
            (-0.050, 1.365),
            (-0.016, 1.373),
            (0.000, 1.370),
            (0.016, 1.373),
            (0.050, 1.365),
            (0.060, 1.344),
            (0.042, 1.347),
            (0.000, 1.350),
            (-0.042, 1.347),
        ],
        stubble_col,
        opacity=0.54,
        feather=5.0,
    )
    disc(0.0, 1.290, 0.028, srgb("#dcc1b0"), opacity=0.45, feather=10.0, rz=0.016)

    # Nose planes
    poly([(-0.011, 1.460), (0.011, 1.460), (0.014, 1.396), (-0.014, 1.396)], srgb("#fbe1c8"), opacity=0.45, feather=5.0)
    disc(0.0, 1.397, 0.018, srgb("#eeb59a"), opacity=0.52, feather=6.0, rz=0.012)
    poly([(-0.025, 1.387), (0.025, 1.387), (0.014, 1.374), (-0.014, 1.374)], srgb("#c98972"), opacity=0.58, feather=4.0)
    for side in (1, -1):
        disc(0.019 * side, 1.383, 0.0055, srgb("#a66857"), opacity=0.42, feather=3.0, rz=0.0038)
        stroke(
            [(0.031 * side, 1.379), (0.047 * side, 1.363), (0.058 * side, 1.348)],
            0.0036,
            srgb("#d59c84"),
            opacity=0.48,
            feather=3.5,
        )

    # Warm closed-lip smile
    poly([(-0.044, 1.342), (-0.016, 1.352), (0.016, 1.352), (0.044, 1.342), (0.0, 1.339)], srgb("#e8b096"), opacity=0.78, feather=3.0)
    poly([(-0.040, 1.340), (0.040, 1.340), (0.022, 1.327), (-0.022, 1.327)], srgb("#ecb499"), opacity=0.84, feather=3.5)
    stroke([(-0.019, 1.325), (0.0, 1.324), (0.019, 1.325)], 0.0034, srgb("#b67f6d"), opacity=0.64, feather=3.0)
    stroke(
        [(-0.054, 1.3450), (-0.034, 1.3400), (0.0, 1.3395), (0.034, 1.3400), (0.054, 1.3450)],
        0.0044,
        srgb("#9a5748"),
        opacity=0.96,
        feather=1.5,
    )
    for side in (1, -1):
        disc(0.052 * side, 1.3445, 0.0032, srgb("#7b4135"), opacity=0.80, feather=1.8)

    # Expressive dark-brown eyes and thick angular eyebrows
    lash_col = srgb("#231710")
    brow_col = srgb("#36241b")
    brow_hi = srgb("#473125")
    for side in (1, -1):
        ex, ez = 0.072 * side, 1.467

        def e(dx: float, dz: float, side=side, ex=ex, ez=ez):
            return (ex + dx * side, ez + dz)

        disc(ex, ez + 0.002, 0.043, srgb("#e4b399"), opacity=0.48, feather=8.0, rz=0.026)
        sclera = poly(
            [
                e(-0.032, -0.002),
                e(-0.020, 0.012),
                e(0.001, 0.0155),
                e(0.022, 0.011),
                e(0.032, -0.001),
                e(0.019, -0.012),
                e(0.000, -0.014),
                e(-0.019, -0.011),
            ],
            srgb("#f4f0ed"),
            feather=1.2,
        )
        stroke([e(-0.030, 0.010), e(-0.004, 0.0155), e(0.024, 0.010)], 0.0070, srgb("#c6b8b1"), 0.82, clip=sclera, feather=2.0)

        ix, iz = ex - 0.001 * side, ez - 0.0005
        disc(ix, iz, 0.0195, srgb("#21150e"), clip=sclera, feather=1.1)
        disc(ix, iz, 0.0170, srgb("#3e2619"), clip=sclera, feather=1.2)
        disc(ix, iz - 0.0045, 0.0112, srgb("#5d3c27"), clip=sclera, feather=2.2)
        disc(ix, iz + 0.0005, 0.0084, srgb("#140d09"), clip=sclera, feather=1.0)
        disc(ix - 0.0056, iz + 0.0054, 0.0042, srgb("#ffffff"), clip=sclera, feather=1.0)
        disc(ix + 0.0050, iz - 0.0045, 0.0020, srgb("#ffffff"), opacity=0.85, clip=sclera, feather=1.0)

        stroke(
            [e(-0.033, -0.002), e(-0.021, 0.013), e(0.001, 0.0165), e(0.023, 0.012), e(0.033, -0.001)],
            0.0055,
            lash_col,
            feather=1.1,
        )
        stroke([e(-0.021, 0.021), e(0.001, 0.024), e(0.023, 0.019)], 0.0018, srgb("#c48e76"), opacity=0.62, feather=2.0)
        stroke([e(-0.021, -0.012), e(0.000, -0.0145), e(0.021, -0.012)], 0.0018, srgb("#9e6d5a"), opacity=0.60, feather=1.5)

        brow_pts = [
            (0.026 * side, 1.486),
            (0.028 * side, 1.509),
            (0.072 * side, 1.516),
            (0.107 * side, 1.510),
            (0.126 * side, 1.494),
            (0.102 * side, 1.495),
            (0.068 * side, 1.494),
        ]
        brow_mask = poly(brow_pts, brow_col, feather=1.2)
        stroke(
            [(0.030 * side, 1.508), (0.072 * side, 1.515), (0.106 * side, 1.509)],
            0.0055,
            brow_hi,
            opacity=0.60,
            clip=brow_mask,
            feather=1.5,
        )

    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(img, 0.0, 1.0)
    im = bpy.data.images.new("JoeFace", width=w, height=h, alpha=False)
    im.colorspace_settings.name = "sRGB"
    im.pixels.foreach_set(rgba.ravel())
    im.update()
    if save_png:
        os.makedirs(os.path.dirname(os.path.abspath(save_png)), exist_ok=True)
        im.filepath_raw = save_png
        im.file_format = "PNG"
        im.save()
    im.pack()
    return im


SKULL = Sec(
    [
        # (z,     cy,     rx,    ry_front, ry_back)
        (1.250, -0.056, 0.026, 0.026, 0.030),
        (1.260, -0.048, 0.056, 0.044, 0.046),
        (1.280, -0.036, 0.086, 0.068, 0.072),
        (1.310, -0.024, 0.115, 0.088, 0.096),
        (1.342, -0.014, 0.126, 0.106, 0.118),
        (1.376, -0.005, 0.146, 0.122, 0.138),
        (1.420, 0.002, 0.160, 0.135, 0.156),
        (1.468, 0.006, 0.163, 0.140, 0.166),
        (1.520, 0.008, 0.164, 0.140, 0.172),
        (1.580, 0.010, 0.162, 0.134, 0.168),
        (1.629, 0.012, 0.150, 0.122, 0.156),
        (1.665, 0.014, 0.118, 0.095, 0.125),
        (1.690, 0.016, 0.068, 0.055, 0.075),
    ],
    pf=0.78,
    pb=1.0,
)


def build_joe_head_part(
    name: str,
    head_center: tuple[float, float, float],
    scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
    pitch_deg: float = 0.0,
    include_ears: bool = False,
    bone_tag: str = "head",
):
    """Build Joe's faceted skull + sculpted 3D nose transformed to `head_center`, returning (Part, uv_fn).

    Vertices are placed in world space, while `uv_fn` inverse-transforms coordinates and face normals
    back into canonical Joe head space so Joe's face texture always maps crisply and upright.
    """
    part = Part(name)
    part.tag = bone_tag
    part.flag = 1

    sx, sy, sz = scale
    scale_vec = Vector((sx, sy, sz))
    hc = Vector(head_center)
    rot = Matrix.Rotation(math.radians(pitch_deg), 3, "X")
    rot_inv = rot.inverted()

    def xform(p: Vector) -> Vector:
        d = p - CANON_CENTER
        scaled = Vector((d.x * sx, d.y * sy, d.z * sz))
        return hc + rot @ scaled

    n = 16
    rings = [[xform(p) for p in SKULL.ring(z, n)] for z in SKULL.z]
    vr = part.loft(rings, "skin", cap_start="skin")
    part.fan(vr[-1], xform(Vector((0.0, 0.016, 1.700))), "skin")

    def fy(z: float, x: float = 0.0) -> float:
        return SKULL.front_y(x, z)

    def nv(x: float, y: float, z: float):
        return part.vert(xform(Vector((x, y, z))))

    bridge_top = [nv(-0.008, fy(1.472, -0.008) + 0.004, 1.472), nv(0.008, fy(1.472, 0.008) + 0.004, 1.472)]
    bridge_mid = [nv(-0.011, fy(1.434, -0.011) - 0.007, 1.434), nv(0.011, fy(1.434, 0.011) - 0.007, 1.434)]
    tip_hi = [nv(-0.014, fy(1.400, -0.014) - 0.022, 1.400), nv(0.014, fy(1.400, 0.014) - 0.022, 1.400)]
    tip_lo = [nv(-0.012, fy(1.384, -0.012) - 0.020, 1.384), nv(0.012, fy(1.384, 0.012) - 0.020, 1.384)]
    ala_l = nv(-0.029, fy(1.385, -0.029) + 0.002, 1.385)
    ala_r = nv(0.029, fy(1.385, 0.029) + 0.002, 1.385)
    wing_top_l = nv(-0.020, fy(1.405, -0.020) + 0.002, 1.405)
    wing_top_r = nv(0.020, fy(1.405, 0.020) + 0.002, 1.405)
    base_l = nv(-0.013, fy(1.374, -0.013) + 0.004, 1.374)
    base_r = nv(0.013, fy(1.374, 0.013) + 0.004, 1.374)
    side_top_l = nv(-0.015, fy(1.466, -0.015) + 0.005, 1.466)
    side_top_r = nv(0.015, fy(1.466, 0.015) + 0.005, 1.466)

    part.face((bridge_top[0], bridge_top[1], bridge_mid[1], bridge_mid[0]), "skin")
    part.face((bridge_mid[0], bridge_mid[1], tip_hi[1], tip_hi[0]), "skin")
    part.face((tip_hi[0], tip_hi[1], tip_lo[1], tip_lo[0]), "skin")
    part.face((tip_lo[0], tip_lo[1], base_r, base_l), "skin")
    part.face((tip_lo[0], base_l, ala_l), "skin")
    part.face((tip_lo[1], ala_r, base_r), "skin")
    part.face((side_top_l, bridge_top[0], bridge_mid[0], wing_top_l), "skin")
    part.face((wing_top_l, bridge_mid[0], tip_hi[0]), "skin")
    part.face((wing_top_l, tip_hi[0], tip_lo[0], ala_l), "skin")
    part.face((bridge_top[1], side_top_r, wing_top_r, bridge_mid[1]), "skin")
    part.face((bridge_mid[1], wing_top_r, tip_hi[1]), "skin")
    part.face((tip_hi[1], wing_top_r, ala_r, tip_lo[1]), "skin")
    part.face(
        (side_top_l, wing_top_l, ala_l, base_l, base_r, ala_r, wing_top_r, side_top_r, bridge_top[1], bridge_top[0]),
        "skin",
    )

    if include_ears:
        ear_profile = [
            (-0.006, 1.486),
            (0.016, 1.490),
            (0.032, 1.466),
            (0.028, 1.424),
            (0.016, 1.392),
            (0.003, 1.379),
            (-0.008, 1.396),
            (-0.014, 1.448),
        ]
        for side in (1, -1):
            inner = [xform(Vector((0.148 * side, y, z))) for y, z in ear_profile]
            rim = [xform(Vector(((0.178 + 0.25 * (y + 0.012)) * side, y, z))) for y, z in ear_profile]
            rim[0] = xform(Vector((0.168 * side, -0.006, 1.484)))
            rim[1] = xform(Vector((0.184 * side, 0.016, 1.490)))
            rim[2] = xform(Vector((0.193 * side, 0.032, 1.466)))
            rim[3] = xform(Vector((0.185 * side, 0.028, 1.426)))
            rim[4] = xform(Vector((0.173 * side, 0.016, 1.396)))
            rim[5] = xform(Vector((0.164 * side, 0.003, 1.379)))
            concha = [
                xform(Vector(((0.168 + 0.18 * (y + 0.012)) * side, y * 0.60 + 0.004, 1.436 + (z - 1.436) * 0.56)))
                for y, z in ear_profile
            ]
            part.flag = 0
            part.loft([inner, rim], "skin", cap_start="skin")
            part.flag = 3
            part.loft([rim, concha], "skin", cap_end="skin")

    part.flag = 0

    def uv_fn(face, co: Vector, flag: int):
        if flag == 3:
            return EAR_SHADE_TEXEL
        if flag == 1:
            local_n = rot_inv @ face.normal
            if local_n.y < -0.02:
                d = rot_inv @ (co - hc)
                lx = d.x / sx
                lz = d.z / sz + CANON_CENTER.z
                return face_uv(lx, lz)
        return SKIN_TEXEL

    return part, uv_fn
