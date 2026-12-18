"""Joe face texture, canonical low-poly skull/nose, and beveled cowl builder for Copolla-verse.

Adapted from C:/Users/Will/Projects/project-travquest-models/scripts/joe_opt2/head_hair.py
and core.py (kept read-only). Every collectible creature uses this module so Joe's face
is crisp, upright (-Y forward), and unmistakably recognizable at any creature scale or pose.
"""

from __future__ import annotations

import math
import os

import bpy
import numpy as np
from mathutils import Matrix, Vector

from .core import PAL_IDX, PAL_KEYS, Part, Sec, srgb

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
        opacity=0.46,
        feather=10.0,
    )

    # Forehead highlight, brow-bone glow, & warm cheek/temple/jaw planes
    disc(0.0, 1.572, 0.090, srgb("#fae0c6"), opacity=0.42, feather=18.0, rz=0.036)
    for side in (1, -1):
        # Soft brow-bone warm highlight & subtle temple/jaw contour
        disc(0.068 * side, 1.524, 0.038, srgb("#fbe3ca"), opacity=0.22, feather=14.0, rz=0.013)
        disc(0.118 * side, 1.460, 0.046, srgb("#eeb898"), opacity=0.30, feather=18.0, rz=0.040)
        disc(0.112 * side, 1.365, 0.042, srgb("#e7b090"), opacity=0.22, feather=16.0, rz=0.032)
        # Softer layered cheek blush transition
        disc(0.086 * side, 1.394, 0.066, srgb("#f0bba0"), opacity=0.24, feather=22.0, rz=0.040)
        disc(0.082 * side, 1.396, 0.046, srgb("#efae94"), opacity=0.26, feather=16.0, rz=0.028)
        disc(0.072 * side, 1.438, 0.038, srgb("#ebb99e"), opacity=0.22, feather=14.0, rz=0.020)

    # Realistic stylized 5-o'clock shadow stubble across jaw, chin, and upper lip
    stubble_col = srgb("#cdb09f")
    jaw_mask = poly(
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
        opacity=0.46,
        feather=6.5,
    )
    lip_mask = poly(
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
        opacity=0.42,
        feather=5.5,
    )
    # Deterministic micro-stipple follicle grain inside stubble mask
    rng = np.random.default_rng(42)
    stubble_mask = np.clip(jaw_mask + lip_mask, 0.0, 1.0)
    if np.any(stubble_mask > 0.01):
        sl_st = window(-0.148, 0.148, 1.236, 1.380, pad=0.006)
        sh_st = img[sl_st].shape[:2]
        fine_noise = rng.random(sh_st, dtype=np.float32)
        half_h, half_w = (sh_st[0] + 1) // 2, (sh_st[1] + 1) // 2
        coarse = rng.random((half_h, half_w), dtype=np.float32)
        coarse_up = np.repeat(np.repeat(coarse, 2, axis=0), 2, axis=1)[: sh_st[0], : sh_st[1]]
        grain = 0.55 * fine_noise + 0.45 * coarse_up
        stipple = np.clip((grain - 0.52) / 0.48, 0.0, 1.0) ** 1.35
        blend(sl_st, stipple * 0.46, srgb("#8f7366"), opacity=1.0, clip=stubble_mask)
    disc(0.0, 1.290, 0.028, srgb("#dfc4b3"), opacity=0.44, feather=10.0, rz=0.016)

    # Nose planes, bridge highlight, tip warmth, & nostril-wing ambient shadow
    poly([(-0.011, 1.462), (0.011, 1.462), (0.013, 1.397), (-0.013, 1.397)], srgb("#fbe2ca"), opacity=0.46, feather=5.5)
    stroke([(0.0, 1.464), (0.0, 1.402)], 0.007, srgb("#fde9d4"), opacity=0.38, feather=5.0)
    disc(0.0, 1.397, 0.019, srgb("#eeb59a"), opacity=0.50, feather=6.5, rz=0.012)
    disc(0.0, 1.400, 0.009, srgb("#fde7d1"), opacity=0.34, feather=4.5, rz=0.006)
    poly([(-0.025, 1.387), (0.025, 1.387), (0.014, 1.374), (-0.014, 1.374)], srgb("#c98972"), opacity=0.58, feather=4.2)
    for side in (1, -1):
        disc(0.025 * side, 1.384, 0.011, srgb("#d39880"), opacity=0.34, feather=6.5, rz=0.0085)
        disc(0.019 * side, 1.383, 0.0055, srgb("#a66857"), opacity=0.44, feather=3.0, rz=0.0038)
        stroke(
            [(0.031 * side, 1.379), (0.047 * side, 1.363), (0.058 * side, 1.348)],
            0.0036,
            srgb("#d59c84"),
            opacity=0.46,
            feather=3.5,
        )

    # Warm closed-lip smile with subtle cupid's-bow highlight, lip crease modeling & under-lip AO
    poly([(-0.044, 1.342), (-0.016, 1.352), (0.016, 1.352), (0.044, 1.342), (0.0, 1.339)], srgb("#e8b096"), opacity=0.78, feather=3.0)
    stroke([(-0.020, 1.351), (-0.008, 1.353), (0.0, 1.351), (0.008, 1.353), (0.020, 1.351)], 0.0022, srgb("#fae0c8"), opacity=0.42, feather=2.4)
    lower_lip = poly([(-0.040, 1.340), (0.040, 1.340), (0.022, 1.327), (-0.022, 1.327)], srgb("#ecb499"), opacity=0.84, feather=3.5)
    disc(0.0, 1.3335, 0.024, srgb("#f7cbb2"), opacity=0.45, clip=lower_lip, feather=4.5, rz=0.0055)
    for lx_off in (-0.013, -0.004, 0.004, 0.013):
        stroke([(lx_off, 1.3365), (lx_off * 0.9, 1.3305)], 0.0011, srgb("#cf917b"), opacity=0.11, clip=lower_lip, feather=2.2)
    disc(0.0, 1.323, 0.032, srgb("#c18773"), opacity=0.38, feather=6.0, rz=0.008)
    stroke([(-0.019, 1.325), (0.0, 1.324), (0.019, 1.325)], 0.0034, srgb("#b67f6d"), opacity=0.66, feather=3.0)
    stroke(
        [(-0.054, 1.3450), (-0.034, 1.3400), (0.0, 1.3395), (0.034, 1.3400), (0.054, 1.3450)],
        0.0044,
        srgb("#9a5748"),
        opacity=0.96,
        feather=1.5,
    )
    for side in (1, -1):
        disc(0.052 * side, 1.3445, 0.0032, srgb("#7b4135"), opacity=0.80, feather=1.8)

    # Expressive layered dark-brown eyes and tapered angular eyebrows
    lash_col = srgb("#20140d")
    brow_col = srgb("#36241b")
    brow_hi = srgb("#4b3427")
    brow_dk = srgb("#261811")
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
            srgb("#f5f1ee"),
            feather=1.2,
        )
        # Soft upper lash shadow & subtle corner depth on sclera
        stroke([e(-0.031, 0.0095), e(-0.004, 0.0155), e(0.025, 0.0095)], 0.0075, srgb("#bfb0a8"), 0.85, clip=sclera, feather=2.4)
        disc(*e(-0.029, -0.001), 0.006, srgb("#dfc2b8"), opacity=0.35, clip=sclera, feather=2.5, rz=0.005)
        disc(*e(0.029, -0.001), 0.006, srgb("#dfc2b8"), opacity=0.35, clip=sclera, feather=2.5, rz=0.005)

        # Layered iris depth: dark limbal ring -> warm chestnut outer iris -> honey-amber lower catchlight crescent -> pupil -> dual speculars
        ix, iz = ex - 0.001 * side, ez - 0.0005
        disc(ix, iz, 0.0196, srgb("#1d120b"), clip=sclera, feather=1.1)
        disc(ix, iz, 0.0172, srgb("#492b19"), clip=sclera, feather=1.3)
        disc(ix, iz, 0.0145, srgb("#5c3720"), opacity=0.75, clip=sclera, feather=1.8)
        disc(ix, iz - 0.0046, 0.0114, srgb("#8a552a"), opacity=0.88, clip=sclera, feather=2.2, rz=0.0092)
        disc(ix, iz - 0.0058, 0.0086, srgb("#b5763a"), opacity=0.78, clip=sclera, feather=2.0, rz=0.0058)
        disc(ix, iz + 0.0005, 0.0084, srgb("#100a07"), clip=sclera, feather=1.0)
        disc(ix - 0.0056, iz + 0.0054, 0.0043, srgb("#ffffff"), clip=sclera, feather=1.0)
        disc(ix + 0.0050, iz - 0.0045, 0.0021, srgb("#ffffff"), opacity=0.88, clip=sclera, feather=1.0)

        stroke(
            [e(-0.033, -0.002), e(-0.021, 0.013), e(0.001, 0.0165), e(0.023, 0.012), e(0.033, -0.001)],
            0.0055,
            lash_col,
            feather=1.1,
        )
        # Subtle lower-lid waterline highlight & crease
        stroke([e(-0.021, -0.0110), e(0.000, -0.0133), e(0.021, -0.0110)], 0.0019, srgb("#f7e2d4"), opacity=0.58, feather=1.3)
        stroke([e(-0.021, 0.021), e(0.001, 0.024), e(0.023, 0.019)], 0.0018, srgb("#c48e76"), opacity=0.62, feather=2.0)
        stroke([e(-0.021, -0.0125), e(0.000, -0.0148), e(0.021, -0.0125)], 0.0018, srgb("#9e6d5a"), opacity=0.60, feather=1.5)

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
            opacity=0.62,
            clip=brow_mask,
            feather=1.5,
        )
        stroke(
            [(0.029 * side, 1.488), (0.068 * side, 1.495), (0.102 * side, 1.496), (0.122 * side, 1.495)],
            0.0032,
            brow_dk,
            opacity=0.45,
            clip=brow_mask,
            feather=1.4,
        )
        # Subtle tapered brow hair strokes along arch
        for bx0, bz0, bx1, bz1 in (
            (0.030, 1.490, 0.038, 1.509),
            (0.044, 1.492, 0.056, 1.513),
            (0.060, 1.494, 0.074, 1.515),
            (0.078, 1.494, 0.094, 1.512),
            (0.096, 1.495, 0.114, 1.505),
        ):
            stroke(
                [(bx0 * side, bz0), (bx1 * side, bz1)],
                0.0018,
                brow_dk,
                opacity=0.35,
                clip=brow_mask,
                feather=1.1,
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
    """Build Joe's faceted skull + chiseled 3D nose transformed to `head_center`, returning (Part, uv_fn).

    Vertices are placed in world space, while `uv_fn` inverse-transforms coordinates and face normals
    back into canonical Joe head space so Joe's face texture always maps crisply and upright.
    """
    part = Part(name)
    part.tag = bone_tag
    part.flag = 1

    sx, sy, sz = scale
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


def build_smooth_head_cowl(
    part: Part,
    head_center: tuple[float, float, float],
    scale: tuple[float, float, float],
    pal_main: str,
    pal_accent: str | None = None,
    cowl_extra: float = 0.022,
    tag: str = "head",
    lower_jaw: bool = True,
):
    """Wrap the back, sides, lower jaw, and crown of Joe's head in a crisp low-poly beveled species hood.

    Hugs Joe's skull with zero gaps and keeps the front face (eyes, brows, cheeks, nose, smile, chin)
    100% clear without protruding flat side-temple flaps.
    """
    prev_flag = part.flag
    part.tag = tag
    part.flag = 0
    hc = Vector(head_center)
    sx, sy, sz = scale
    pal_accent = pal_accent or pal_main

    def xform(p: Vector) -> Vector:
        d = p - CANON_CENTER
        return hc + Vector((d.x * sx, d.y * sy, d.z * sz))

    # 1) Crisp low-poly back & side hood wrap (n=14) with clean beveled rim
    n = 14
    a0, a1 = math.radians(-8.0), math.radians(188.0)
    angs = [a0 + (a1 - a0) * i / (n - 1) for i in range(n)]

    if lower_jaw:
        wrap_specs = (
            (1.250, -0.003),
            (1.262, cowl_extra * 0.65),
            (1.292, cowl_extra * 0.95),
            (1.342, cowl_extra),
            (1.405, cowl_extra),
            (1.475, cowl_extra),
            (1.545, cowl_extra),
            (1.595, cowl_extra * 0.96),
            (1.624, cowl_extra * 0.92),
        )
    else:
        wrap_specs = (
            (1.308, -0.003),
            (1.322, cowl_extra * 0.72),
            (1.365, cowl_extra),
            (1.425, cowl_extra),
            (1.488, cowl_extra),
            (1.548, cowl_extra),
            (1.595, cowl_extra * 0.96),
            (1.624, cowl_extra * 0.92),
        )

    wrap_rings = []
    for z, g in wrap_specs:
        if g < 0.0:
            ring = [
                xform(SKULL.pt(a0 - 0.02, z, grow=-0.003)),
                xform(SKULL.pt(a0 - 0.03, z, grow=-0.002)),
                *[xform(SKULL.pt(ang, z, grow=-0.003)) for ang in angs],
                xform(SKULL.pt(a1 + 0.03, z, grow=-0.002)),
                xform(SKULL.pt(a1 + 0.02, z, grow=-0.003)),
                xform(Vector((0.0, SKULL.col(z, 0), z))),
            ]
        else:
            ring = [
                xform(SKULL.pt(a0 - 0.02, z, grow=-0.003)),
                xform(SKULL.pt(a0 - 0.035, z, grow=g * 0.88)),
                *[xform(SKULL.pt(ang, z, grow=g)) for ang in angs],
                xform(SKULL.pt(a1 + 0.035, z, grow=g * 0.88)),
                xform(SKULL.pt(a1 + 0.02, z, grow=-0.003)),
                xform(Vector((0.0, SKULL.col(z, 0), z))),
            ]
        wrap_rings.append(ring)

    def wrap_pal(k: int, i: int) -> str:
        if i <= 1 or (1 + n <= i <= 2 + n):
            return pal_accent
        if k == 0 and i < 3 + n:
            return pal_accent
        return pal_main

    part.loft(wrap_rings, wrap_pal, closed=True, cap_start=pal_main, cap_end=pal_main)

    # 2) Crisp 16-sided crown dome (cap_n=16) above hairline with beveled front brow visor
    cap_n = 16
    cap_specs = (
        (1.602, -0.003, 0.0),
        (1.608, cowl_extra + 0.001, 0.004),
        (1.638, cowl_extra + 0.002, 0.003),
        (1.670, cowl_extra, 0.001),
        (1.694, cowl_extra * 0.55, 0.0),
    )
    cap_rings = []
    for z, extra, front_pad in cap_specs:
        ring = []
        for i in range(cap_n):
            th = -math.pi / 2 + 2 * math.pi * i / cap_n
            front_w = max(0.0, -math.sin(th))
            ring.append(xform(SKULL.pt(th, z, grow=extra + front_pad * front_w)))
        cap_rings.append(ring)

    def cap_pal(k: int, i: int) -> str:
        if k == 0:
            th = -math.pi / 2 + 2 * math.pi * i / cap_n
            if math.sin(th) <= 0.15:
                return pal_accent
        return pal_main

    cap_vr = part.loft(cap_rings, cap_pal, closed=True, cap_start=pal_main)
    part.fan(cap_vr[-1], xform(Vector((0.0, 0.016, 1.704 + cowl_extra * 0.40))), pal_main)
    part.flag = prev_flag


def build_flush_face_plate(
    name: str,
    center: tuple[float, float, float],
    radius_xyz: tuple[float, float, float],
    face_scale: tuple[float, float] = (0.78, 0.78),
    bone_tag: str = "head",
    rim_part: Part | None = None,
    rim_pal: str | None = None,
    rim_width: float = 0.018,
    protrude: float = 0.008,
):
    """Build a faceted low-poly curved Joe face plate + subtle 3D chiseled nose conforming FLUSH
    to the front (-Y) surface of an ellipsoid centered at `center` with semi-axes `radius_xyz`.
    Returns `(part, uv_fn)` compatible with `core.finalize(part, mat_face, col, uv_fn=uv_fn, ...)`.
    If `rim_part` and `rim_pal` are provided, adds a thin crisp faceted bezel frame around the face on `rim_part`.
    """
    cx, cy, cz = float(center[0]), float(center[1]), float(center[2])
    rx = max(1e-4, float(radius_xyz[0]))
    ry = max(1e-4, float(radius_xyz[1]))
    rz = max(1e-4, float(radius_xyz[2]))
    fs_x = max(0.15, float(face_scale[0]))
    fs_z = max(0.15, float(face_scale[1]))

    max_u = min(math.radians(54.0), math.radians(42.0) * fs_x)
    max_v = min(math.radians(54.0), math.radians(44.0) * fs_z)

    def surf_pt(u: float, v: float, offset: float = 0.0) -> Vector:
        su, cu = math.sin(u), math.cos(u)
        sv, cv = math.sin(v), math.cos(v)
        px = cx + rx * su * cv
        py = cy - ry * cu * cv
        pz = cz + rz * sv
        if offset == 0.0:
            return Vector((px, py, pz))
        nx, ny, nz = su * cv / rx, -cu * cv / ry, sv / rz
        nlen = math.sqrt(nx * nx + ny * ny + nz * nz)
        if nlen < 1e-9:
            return Vector((px, py - offset, pz))
        inv = offset / nlen
        return Vector((px + nx * inv, py + ny * inv, pz + nz * inv))

    skin_pal = "skin" if "skin" in PAL_IDX else (PAL_KEYS[0] if PAL_KEYS else "skin")
    part = Part(name)
    part.tag = bone_tag

    n_seg = 16
    thetas = [2.0 * math.pi * i / n_seg for i in range(n_seg)]
    back_offset = -max(0.006, abs(protrude) * 0.85)

    front_rings = [
        [surf_pt(r * max_u * math.cos(th), r * max_v * math.sin(th), protrude) for th in thetas]
        for r in (1.0, 0.72, 0.35)
    ]
    part.flag = 1
    vr_front = part.loft(front_rings, skin_pal, closed=True)
    part.fan(vr_front[-1], surf_pt(0.0, 0.0, protrude), skin_pal, closed=True, flip=False)

    # Seal the plate back inside the ellipsoid so recalc_face_normals keeps front faces pointing -Y.
    part.flag = 0
    back_ring_pts = [surf_pt(0.94 * max_u * math.cos(th), 0.94 * max_v * math.sin(th), back_offset) for th in thetas]
    vr_back = [part.vert(p) for p in back_ring_pts]
    for i in range(n_seg):
        j = (i + 1) % n_seg
        part.face((vr_front[0][j], vr_front[0][i], vr_back[i], vr_back[j]), skin_pal)
    part.fan(vr_back, surf_pt(0.0, 0.0, back_offset), skin_pal, closed=True, flip=True)

    # Subtle 3D chiseled nose ridge aligned with canonical Joe face coordinates.
    span_x = max(1e-5, rx * math.sin(max_u))
    span_z = max(1e-5, rz * math.sin(max_v))
    scale_x = span_x / 0.155
    scale_z = span_z / 0.180
    nose_h = max(0.004, 0.020 * min(rx, rz))
    nose_embed = -min(0.004, max(0.0015, (protrude - back_offset) * 0.35))

    def nose_v(jx: float, jz: float, extra_out: float):
        tx = cx + jx * scale_x
        tz = cz + (jz - 1.445) * scale_z
        sv = max(-0.92, min(0.92, (tz - cz) / rz))
        v = math.asin(sv)
        cv = math.cos(v)
        su = max(-0.92, min(0.92, (tx - cx) / max(1e-5, rx * cv)))
        u = math.asin(su)
        return part.vert(surf_pt(u, v, protrude + extra_out))

    bridge_top = [nose_v(-0.008, 1.464, nose_embed), nose_v(0.008, 1.464, nose_embed)]
    bridge_mid = [nose_v(-0.011, 1.432, nose_h * 0.35), nose_v(0.011, 1.432, nose_h * 0.35)]
    tip_hi = [nose_v(-0.013, 1.400, nose_h), nose_v(0.013, 1.400, nose_h)]
    tip_lo = [nose_v(-0.011, 1.385, nose_h * 0.88), nose_v(0.011, 1.385, nose_h * 0.88)]
    ala_l = nose_v(-0.025, 1.385, nose_embed)
    ala_r = nose_v(0.025, 1.385, nose_embed)
    wing_top_l = nose_v(-0.018, 1.404, nose_embed)
    wing_top_r = nose_v(0.018, 1.404, nose_embed)
    base_l = nose_v(-0.012, 1.375, nose_embed)
    base_r = nose_v(0.012, 1.375, nose_embed)
    side_top_l = nose_v(-0.014, 1.460, nose_embed)
    side_top_r = nose_v(0.014, 1.460, nose_embed)

    part.flag = 1
    part.face((bridge_top[0], bridge_mid[0], bridge_mid[1], bridge_top[1]), skin_pal)
    part.face((bridge_mid[0], tip_hi[0], tip_hi[1], bridge_mid[1]), skin_pal)
    part.face((tip_hi[0], tip_lo[0], tip_lo[1], tip_hi[1]), skin_pal)
    part.face((tip_lo[0], base_l, base_r, tip_lo[1]), skin_pal)
    part.face((tip_lo[0], ala_l, base_l), skin_pal)
    part.face((tip_lo[1], base_r, ala_r), skin_pal)
    part.face((side_top_l, wing_top_l, bridge_mid[0], bridge_top[0]), skin_pal)
    part.face((wing_top_l, tip_hi[0], bridge_mid[0]), skin_pal)
    part.face((wing_top_l, ala_l, tip_lo[0], tip_hi[0]), skin_pal)
    part.face((bridge_top[1], bridge_mid[1], wing_top_r, side_top_r), skin_pal)
    part.face((bridge_mid[1], tip_hi[1], wing_top_r), skin_pal)
    part.face((tip_hi[1], tip_lo[1], ala_r, wing_top_r), skin_pal)
    part.flag = 0
    part.face(
        (bridge_top[0], bridge_top[1], side_top_r, wing_top_r, ala_r, base_r, base_l, ala_l, wing_top_l, side_top_l),
        skin_pal,
    )

    if rim_part is not None and rim_pal is not None:
        prev_tag = rim_part.tag
        prev_flag = rim_part.flag
        rim_part.tag = bone_tag
        rim_part.flag = 0

        du = rim_width / max(0.08, rx)
        dv = rim_width / max(0.08, rz)
        crest_out = protrude + max(0.0035, rim_width * 0.22)
        outer_crest_out = protrude + max(0.0025, rim_width * 0.16)
        inner_hide_out = -max(0.004, abs(protrude) * 0.5)
        outer_hide_out = -max(0.007, abs(protrude) * 0.9)

        u_out = min(math.radians(64.0), max_u + du)
        v_out = min(math.radians(64.0), max_v + dv)
        u_oc = min(math.radians(62.0), max_u + du * 0.65)
        v_oc = min(math.radians(62.0), max_v + dv * 0.65)

        rim_specs = (
            (u_out, v_out, outer_hide_out),
            (u_oc, v_oc, outer_crest_out),
            (max_u * 0.985, max_v * 0.985, crest_out),
            (max_u * 0.94, max_v * 0.94, inner_hide_out),
        )
        rim_vr = [
            [rim_part.vert(surf_pt(ru * math.cos(th), rv * math.sin(th), off)) for th in thetas]
            for ru, rv, off in rim_specs
        ]
        for k in range(len(rim_vr)):
            a = rim_vr[k]
            b = rim_vr[(k + 1) % len(rim_vr)]
            for i in range(n_seg):
                j = (i + 1) % n_seg
                rim_part.face((a[i], a[j], b[j], b[i]), rim_pal)

        rim_part.tag = prev_tag
        rim_part.flag = prev_flag

    def uv_fn(face, co: Vector, flag: int):
        if flag == 1 and face.normal.y <= 0.15:
            jx = max(-0.185, min(0.185, ((co.x - cx) / span_x) * 0.155))
            jz = max(1.240, min(1.660, ((co.z - cz) / span_z) * 0.180 + 1.445))
            return face_uv(jx, jz)
        return SKIN_TEXEL

    return part, uv_fn


def build_sculpted_head_with_face(
    body_part: Part,
    name: str,
    center: tuple[float, float, float],
    radii_xyz: tuple[float, float, float],
    pal_main: str,
    pal_rim: str | None = None,
    face_scale: tuple[float, float] = (0.76, 0.72),
    tag: str = "head",
    segs: int = 12,
    rings: int = 8,
    rim_width: float = 0.015,
    protrude: float = 0.008,
    mat_kind: str = "matte",
):
    """Build a crisp low-poly Pokémon-shaped cranium on `body_part` with a flush curved Joe face plate.

    Avoids the tall human-skull silhouette so wide dino/dragon heads, round mouse/turtle skulls,
    and sleek animal heads carry Joe's crisp upright face seamlessly on their natural cranium.
    """
    cx, cy, cz = float(center[0]), float(center[1]), float(center[2])
    rx = max(1e-4, float(radii_xyz[0]))
    ry = max(1e-4, float(radii_xyz[1]))
    rz = max(1e-4, float(radii_xyz[2]))

    prev_tag = body_part.tag
    prev_flag = body_part.flag
    prev_kind = body_part.mat_kind
    body_part.tag = tag
    body_part.flag = 0
    body_part.mat_kind = mat_kind
    body_part.sphere((cx, cy, cz), rx, ry, rz, pal_main, segs=segs, rings=rings)
    body_part.mat_kind = prev_kind
    body_part.tag = prev_tag
    body_part.flag = prev_flag

    return build_flush_face_plate(
        name,
        (cx, cy, cz),
        (rx, ry, rz),
        face_scale=face_scale,
        bone_tag=tag,
        rim_part=body_part if pal_rim else None,
        rim_pal=pal_rim,
        rim_width=rim_width,
        protrude=protrude,
    )

