#!/usr/bin/env python3
"""
Builds Copollamon dev atlas sheets, comparison showcases, and the proportional
battle-scale lineup PNG under dev/models/ from dev/models/manifest.json,
dev/models/refs/, and models/previews/.
"""

import argparse
import json
import os
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DEV_MODELS = ROOT / "dev" / "models"
REFS_DIR = DEV_MODELS / "refs"
PREVIEWS_DIR = ROOT / "models" / "previews"
MANIFEST_PATH = DEV_MODELS / "manifest.json"

BG_PAGE = (238, 242, 247)
BG_HEADER = (15, 23, 42)
BG_CARD = (255, 255, 255)
BORDER_CARD = (203, 213, 225)
TEXT_DARK = (15, 23, 42)
TEXT_MUTED = (100, 116, 139)
TEXT_LIGHT = (248, 250, 252)
TEXT_SUB = (148, 163, 184)
BADGE_GEN1 = (30, 64, 175)
BADGE_3D = (22, 101, 52)
TILE_BG = (248, 250, 252)

ATLAS_PAGES = [
    ("atlas_001_030.png", "Copollamon Full Dex Atlas — #001 to #030 (30 Species)", 1, 30),
    ("atlas_031_060.png", "Copollamon Full Dex Atlas — #031 to #060 (30 Species)", 31, 60),
    ("atlas_061_090.png", "Copollamon Full Dex Atlas — #061 to #090 (30 Species)", 61, 90),
    ("atlas_091_120.png", "Copollamon Full Dex Atlas — #091 to #120 (30 Species)", 91, 120),
    ("atlas_121_151.png", "Copollamon Full Dex Atlas — #121 to #151 (31 Species)", 121, 151),
]

SHOWCASES = [
    (
        "comparison_showcase_1.png",
        "Comparison Showcase 1 — Starters & Flagship Evolutions (16 Pairs)",
        [
            "bulbajoe", "florajoe", "pyrojoe", "charmeleonjoe",
            "blazojoe", "aquajoe", "hydrojoe", "voltajoe",
            "thundajoe", "dracojoe", "omnijoe", "psyjoe",
            "frostajoe", "spectrajoe", "rhydonjoe", "scytherjoe",
        ],
    ),
    (
        "comparison_showcase_2.png",
        "Comparison Showcase 2 — Fit & Silhouette Overhauls (16 Pairs)",
        [
            "gyaradosjoe", "onixjoe", "haunterjoe", "gastlyjoe",
            "snorlaxjoe", "cloysterjoe", "porygonjoe", "articunojoe",
            "zapdosjoe", "moltresjoe", "mewjoe", "tentacrueljoe",
            "tangelajoe", "butterfreejoe", "rapidashjoe", "marowakjoe",
        ],
    ),
    (
        "comparison_showcase_3.png",
        "Comparison Showcase 3 — Multi-Joe, Flush-Face & High-Detail (20 Pairs)",
        [
            "exeggcutejoe", "exeggutorjoe", "slowbrojoe", "kangaskhanjoe",
            "weezingjoe", "dugtriojoe", "dodriojoe", "magnetonjoe",
            "jigglypuffjoe", "vileplumejoe", "dittojoe", "kabutojoe",
            "kabutopsjoe", "staryujoe", "starmiejoe", "nidokingjoe",
            "sandslashjoe", "arcaninejoe", "machampjoe", "aerodactyljoe",
        ],
    ),
]

SCALE_LINEUP_IDS = [
    "diglettjoe",
    "caterpiejoe",
    "voltajoe",
    "blazojoe",
    "florajoe",
    "omnijoe",
    "exeggutorjoe",
    "snorlaxjoe",
    "dracojoe",
    "gyaradosjoe",
    "onixjoe",
]


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\calibrib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\arial.ttf",
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\calibri.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ]
    )
    for fp in candidates:
        if os.path.exists(fp):
            try:
                return ImageFont.truetype(fp, size)
            except Exception:
                pass
    return ImageFont.load_default()


def fit_into_box(img: Image.Image, box_w: int, box_h: int, pad: int = 8) -> Image.Image:
    avail_w = max(1, box_w - pad * 2)
    avail_h = max(1, box_h - pad * 2)
    scale = min(avail_w / img.width, avail_h / img.height)
    nw = max(1, int(round(img.width * scale)))
    nh = max(1, int(round(img.height * scale)))
    return img.resize((nw, nh), Image.Resampling.LANCZOS)


def get_preview_panel(species_id: str, panel_idx: int) -> Image.Image:
    """Extract panel 0 (Front), 1 (3/4), 2 (Side), or 3 (Face) from 1680x420 preview."""
    path = PREVIEWS_DIR / f"{species_id}.png"
    if not path.exists():
        placeholder = Image.new("RGBA", (420, 420), (235, 240, 247, 255))
        return placeholder
    im = Image.open(path).convert("RGBA")
    pw = im.width // 4
    ph = im.height
    x0 = panel_idx * pw
    return im.crop((x0, 0, x0 + pw, ph))


def get_ref_image(entry: dict) -> Image.Image:
    ref_rel = entry.get("refPath")
    path = (ROOT / ref_rel) if ref_rel else (REFS_DIR / f"{entry['number']:03d}_{entry['id']}.png")
    if not path.exists():
        return Image.new("RGBA", (475, 475), (248, 250, 252, 255))
    return Image.open(path).convert("RGBA")


def build_grid_sheet(out_path: Path, title: str, entries: list[dict]):
    cols = 2
    rows = (len(entries) + cols - 1) // cols

    page_pad = 24
    header_h = 84
    col_gap = 20
    row_gap = 18
    card_w = 780
    card_h = 264
    canvas_w = page_pad * 2 + cols * card_w + (cols - 1) * col_gap
    canvas_h = header_h + page_pad * 2 + rows * card_h + (rows - 1) * row_gap

    canvas = Image.new("RGB", (canvas_w, canvas_h), BG_PAGE)
    draw = ImageDraw.Draw(canvas)

    # Top header banner
    draw.rectangle([0, 0, canvas_w, header_h], fill=BG_HEADER)
    f_title = load_font(28, bold=True)
    f_sub = load_font(15, bold=False)
    f_card = load_font(16, bold=True)
    f_badge = load_font(12, bold=True)

    draw.text((page_pad, 18), title, fill=TEXT_LIGHT, font=f_title)
    draw.text(
        (page_pad, 52),
        "Left: Official Gen-1 Reference (dev/models/refs)  |  Right: Rebuilt Copollamon 3/4 + Front (models/previews)",
        fill=TEXT_SUB,
        font=f_sub,
    )

    tile_w = 242
    tile_h = 206
    tile_gap = 12

    for idx, entry in enumerate(entries):
        r = idx // cols
        c = idx % cols
        cx = page_pad + c * (card_w + col_gap)
        cy = header_h + page_pad + r * (card_h + row_gap)

        draw.rounded_rectangle(
            [cx, cy, cx + card_w, cy + card_h],
            radius=10,
            fill=BG_CARD,
            outline=BORDER_CARD,
            width=1,
        )

        safe_name = entry["name"].replace("\u2640", "(F)").replace("\u2642", "(M)")
        label = (
            f"#{entry['number']:03d} {safe_name} ({entry['id']})  |  "
            f"{entry['heightM']}m -> {entry['targetHeight']:.2f}"
        )
        draw.text((cx + 14, cy + 12), label, fill=TEXT_DARK, font=f_card)

        ref_img = get_ref_image(entry)
        p_three_quarter = get_preview_panel(entry["id"], 1)
        p_front = get_preview_panel(entry["id"], 0)

        tiles = [
            ("GEN1", BADGE_GEN1, ref_img),
            ("3/4", BADGE_3D, p_three_quarter),
            ("FRONT", BADGE_3D, p_front),
        ]

        ty = cy + 44
        for t_idx, (badge_txt, badge_col, src_img) in enumerate(tiles):
            tx = cx + 14 + t_idx * (tile_w + tile_gap)
            draw.rounded_rectangle(
                [tx, ty, tx + tile_w, ty + tile_h],
                radius=6,
                fill=TILE_BG,
                outline=(226, 232, 240),
                width=1,
            )

            fitted = fit_into_box(src_img, tile_w, tile_h - 14, pad=8)
            px = tx + (tile_w - fitted.width) // 2
            py = ty + 16 + (tile_h - 16 - fitted.height) // 2
            canvas.paste(fitted, (px, py), fitted if fitted.mode == "RGBA" else None)

            # Badge pill
            bw = max(44, len(badge_txt) * 9 + 14)
            draw.rectangle([tx, ty, tx + bw, ty + 20], fill=badge_col)
            draw.text((tx + 7, ty + 2), badge_txt, fill=TEXT_LIGHT, font=f_badge)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = out_path.with_suffix(".tmp.png")
    canvas.save(tmp_path, format="PNG", optimize=True)
    os.replace(tmp_path, out_path)
    print(f"Wrote {out_path.relative_to(ROOT)} ({canvas_w}x{canvas_h})")


def extract_foreground_cutout(img: Image.Image, tol: int = 16) -> Image.Image:
    """Flood-fill studio background from image borders to alpha=0 and crop tightly."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    bg = px[0, 0][:3]

    visited = bytearray(w * h)
    q = deque()

    def close_to_bg(r, g, b):
        return (abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2])) <= tol * 3

    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
    for y in range(h):
        q.append((0, y))
        q.append((w - 1, y))

    while q:
        x, y = q.popleft()
        idx = y * w + x
        if visited[idx]:
            continue
        visited[idx] = 1
        r, g, b, _ = px[x, y]
        if close_to_bg(r, g, b):
            px[x, y] = (r, g, b, 0)
            if x > 0:
                q.append((x - 1, y))
            if x + 1 < w:
                q.append((x + 1, y))
            if y > 0:
                q.append((x, y - 1))
            if y + 1 < h:
                q.append((x, y + 1))

    bbox = rgba.getbbox()
    if not bbox:
        return rgba
    return rgba.crop(bbox)


def build_scale_lineup(out_path: Path, manifest: dict):
    entries = [manifest[sid] for sid in SCALE_LINEUP_IDS if sid in manifest]
    entries.sort(key=lambda e: (e["targetHeight"], e["number"]))

    f_title = load_font(30, bold=True)
    f_sub = load_font(16, bold=False)
    f_axis = load_font(14, bold=True)
    f_name = load_font(15, bold=True)
    f_meta = load_font(13, bold=False)

    px_per_unit = 230
    header_h = 88
    top_pad = 44
    max_units = 2.5
    baseline_y = header_h + top_pad + int(max_units * px_per_unit)
    footer_h = 98
    left_axis_w = 94
    right_pad = 36
    slot_gap = 18

    # Pre-extract cutouts scaled to true proportional targetHeight
    sprites = []
    for e in entries:
        panel = get_preview_panel(e["id"], 1)  # 3/4 view reads best for depth & silhouettes
        cutout = extract_foreground_cutout(panel)
        target_px_h = max(24, int(round(e["targetHeight"] * px_per_unit)))
        aspect = cutout.width / max(1, cutout.height)
        target_px_w = max(24, int(round(target_px_h * aspect)))
        # Cap extreme horizontal width if a winged/wide creature exceeds slot comfort
        max_w = 270
        if target_px_w > max_w:
            # Keep true height! Only note slot width adapts to sprite width
            pass
        scaled = cutout.resize((target_px_w, target_px_h), Image.Resampling.LANCZOS)
        slot_w = max(124, target_px_w + 14)
        sprites.append((e, scaled, slot_w))

    total_slots_w = sum(sw for _, _, sw in sprites) + slot_gap * max(0, len(sprites) - 1)
    canvas_w = left_axis_w + total_slots_w + right_pad
    canvas_h = baseline_y + footer_h

    canvas = Image.new("RGB", (canvas_w, canvas_h), (244, 247, 251))
    draw = ImageDraw.Draw(canvas)

    # Header
    draw.rectangle([0, 0, canvas_w, header_h], fill=BG_HEADER)
    draw.text(
        (28, 16),
        "Copollamon Battle-Scale Lineup — Tiny to Colossal (True Game targetHeight Proportion)",
        fill=TEXT_LIGHT,
        font=f_title,
    )
    draw.text(
        (28, 54),
        "All silhouettes grounded on Z=0 and scaled strictly to src/data targetHeight (1.00u = 230 px) with Gen-1 Pokedex heightM reference",
        fill=TEXT_SUB,
        font=f_sub,
    )

    # Ground floor band
    draw.rectangle([0, baseline_y, canvas_w, canvas_h], fill=(226, 232, 240))

    # Height ruler lines (0.0u to 2.5u)
    for step in [0.0, 0.5, 1.0, 1.5, 2.0, 2.5]:
        ry = baseline_y - int(round(step * px_per_unit))
        is_ground = step == 0.0
        line_col = (51, 65, 85) if is_ground else (203, 213, 225)
        width = 3 if is_ground else 1
        if is_ground:
            draw.line([left_axis_w - 10, ry, canvas_w - 16, ry], fill=line_col, width=width)
        else:
            for dash_x in range(left_axis_w - 6, canvas_w - 16, 14):
                draw.line([dash_x, ry, min(dash_x + 7, canvas_w - 16), ry], fill=line_col, width=1)
        draw.text((16, ry - 9), f"{step:.1f}u", fill=(71, 85, 105), font=f_axis)

    # Paste each creature grounded at baseline_y + draw subtle shadow + labels
    cur_x = left_axis_w
    for idx, (e, scaled, slot_w) in enumerate(sprites):
        cx = cur_x + slot_w // 2
        sx = cx - scaled.width // 2
        sy = baseline_y - scaled.height

        # Ground contact shadow
        sh_rx = max(18, min(slot_w // 2 - 4, int(scaled.width * 0.36)))
        draw.ellipse(
            [cx - sh_rx, baseline_y - 5, cx + sh_rx, baseline_y + 7],
            fill=(186, 197, 211),
        )

        canvas.paste(scaled, (sx, sy), scaled)

        # Height tick pill above sprite
        pill_txt = f"{e['targetHeight']:.2f}u"
        pw = 54
        ph = 20
        py_top = max(header_h + 6, sy - 26)
        draw.rounded_rectangle(
            [cx - pw // 2, py_top, cx + pw // 2, py_top + ph],
            radius=5,
            fill=(30, 41, 59),
        )
        draw.text((cx - pw // 2 + 8, py_top + 2), pill_txt, fill=TEXT_LIGHT, font=f_meta)

        # Bottom label block
        name_txt = e["name"]
        dex_txt = f"#{e['number']:03d}"
        dim_txt = f"Dex {e['heightM']}m"
        scale_txt = f"Game {e['targetHeight']:.2f}u"

        nb = draw.textbbox((0, 0), name_txt, font=f_name)
        db = draw.textbbox((0, 0), dex_txt, font=f_meta)
        hb = draw.textbbox((0, 0), dim_txt, font=f_meta)
        sb = draw.textbbox((0, 0), scale_txt, font=f_meta)

        draw.text((cx - (db[2] - db[0]) // 2, baseline_y + 12), dex_txt, fill=TEXT_MUTED, font=f_meta)
        draw.text((cx - (nb[2] - nb[0]) // 2, baseline_y + 28), name_txt, fill=TEXT_DARK, font=f_name)
        draw.text((cx - (hb[2] - hb[0]) // 2, baseline_y + 50), dim_txt, fill=(71, 85, 105), font=f_meta)
        draw.text((cx - (sb[2] - sb[0]) // 2, baseline_y + 68), scale_txt, fill=(22, 101, 52), font=f_meta)

        cur_x += slot_w + slot_gap

    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = out_path.with_suffix(".tmp.png")
    canvas.save(tmp_path, format="PNG", optimize=True)
    os.replace(tmp_path, out_path)
    print(f"Wrote {out_path.relative_to(ROOT)} ({canvas_w}x{canvas_h})")


def main():
    parser = argparse.ArgumentParser(description="Build Copollamon dev atlas, showcases, and scale lineup.")
    parser.add_argument("--only", choices=["all", "atlas", "showcases", "lineup"], default="all")
    args = parser.parse_args()

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ordered = sorted(manifest.values(), key=lambda e: int(e["number"]))

    if args.only in ("all", "atlas"):
        for filename, title, lo, hi in ATLAS_PAGES:
            subset = [e for e in ordered if lo <= int(e["number"]) <= hi]
            build_grid_sheet(DEV_MODELS / filename, title, subset)

    if args.only in ("all", "showcases"):
        for filename, title, ids in SHOWCASES:
            subset = [manifest[sid] for sid in ids if sid in manifest]
            build_grid_sheet(DEV_MODELS / filename, title, subset)

    if args.only in ("all", "lineup"):
        build_scale_lineup(DEV_MODELS / "scale_lineup.png", manifest)


if __name__ == "__main__":
    main()
