#!/usr/bin/env python3
"""
Generates 9 high-resolution 3-panel visual comparison PNGs comparing:
  LEFT:   Original Pokémon Red (pret/pokered) raw 16x16 GB tilemaps
  MIDDLE: COPOLLAMON Red live 3D overworld grid (src/data/pokeredWorldGrid.js)
  RIGHT:  Tile-by-Tile Parity Diff Overlay (exact match / gate arch / mismatch)
"""

import argparse
import base64
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT / "scripts" / "pokered_cache"
DEFAULT_OUT_DIR = Path(
    r"C:\Users\Will\.gemini\antigravity\brain\163cb9fd-d872-4573-aac4-b76bbf8ae641\comparisons"
)

# Classic Super Game Boy / Pokémon Red palette for 4-shade tileset PNGs (0, 85, 170, 255)
GB_PALETTE = {
    255: (246, 248, 236),  # lightest cream-white
    170: (174, 190, 162),  # light sage
    85: (88, 106, 90),     # mid moss
    0: (22, 28, 26),       # deep charcoal
}

VOID_BG = (11, 17, 32)       # #0b1120
BANNER_BG = (15, 23, 42)     # #0f172a
PANEL_HDR_BG = (30, 41, 59)  # #1e293b
BORDER_COL = (51, 65, 85)    # #334155
TEXT_MAIN = (248, 250, 252)  # #f8fafc
TEXT_MUTED = (148, 163, 184) # #94a3b8
GREEN_MATCH = (34, 197, 94)  # #22c55e
YELLOW_GATE = (250, 204, 21) # #facc15
RED_DIFF = (239, 68, 68)     # #ef4444

# Vivid cartographic colors for COPOLLAMON Red middle panel
CODE_COLORS = {
    "VOID": (11, 17, 32),
    "GROUND": (116, 196, 101),     # #74c465 meadow grass
    "PATH": (229, 208, 155),       # #e5d09b sandy/cobble road
    "TALL_GRASS": (21, 128, 61),   # #15803d wild encounter grass
    "WATER": (14, 165, 233),       # #0ea5e9 ocean blue
    "TREE": (20, 83, 45),          # #14532d deep pine canopy
    "CLIFF": (120, 113, 108),      # #78716c mountain rock
    "FENCE": (180, 83, 9),         # #b45309 timber fence/sign
    "BUILDING": (148, 163, 184),   # #94a3b8 building footprint
    "LEDGE_DOWN": (180, 100, 20),  # #b46414 directional ledge
    "LEDGE_LEFT": (180, 100, 20),
    "LEDGE_RIGHT": (180, 100, 20),
    "CUT_TREE": (163, 230, 53),    # #a3e635 lime HM01 cut shrub
    "DOOR": (244, 63, 94),         # #f43f5e warp mat / door
    "FLOWER": (244, 114, 182),     # #f472b6 flower bed
    "BRIDGE": (180, 116, 60),      # #b4743c boardwalk / pier
    "GATE_PASS": (250, 204, 21),   # #facc15 carved gatehouse arch
}

SECTIONS = [
    (
        "01_pallet_town_route1.png",
        "01. Pallet Town & Route 1",
        (46, 194, 74, 256),
        32,
    ),
    (
        "02_viridian_route2_pewter.png",
        "02. Viridian City, Route 2 & Pewter City",
        (36, 50, 84, 202),
        16,
    ),
    (
        "03_route3_4_cerulean_cape.png",
        "03. Route 3, Mt. Moon, Route 4, Cerulean & Bill's Cape (R24-25)",
        (78, 0, 312, 82),
        8,
    ),
    (
        "04_saffron_vermilion_r5_8_11.png",
        "04. Saffron City, Vermilion City & Routes 5-8, 11",
        (198, 70, 322, 218),
        12,
    ),
    (
        "05_route9_10_lavender.png",
        "05. Route 9, Route 10, Power Plant & Lavender Town",
        (258, 42, 340, 138),
        16,
    ),
    (
        "06_celadon_cycling_road.png",
        "06. Celadon City & Routes 16-18 Cycling Road",
        (108, 106, 204, 298),
        12,
    ),
    (
        "07_silence_bridge_fuchsia.png",
        "07. Silence Bridge (Routes 12-15) & Fuchsia City",
        (158, 132, 340, 308),
        8,
    ),
    (
        "08_seafoam_cinnabar_indigo.png",
        "08. Seafoam Islands, Cinnabar, Routes 19-23 & Indigo Plateau",
        (0, 6, 194, 360),
        8,
    ),
    (
        "09_full_kanto_overview.png",
        "09. Full Kanto Overworld Overview (340 x 360 Walk Tiles)",
        (0, 0, 340, 360),
        4,
    ),
]


def load_font(size: int, bold: bool = False):
    candidates = (
        [
            r"C:\Windows\Fonts\segoeuib.ttf",
            r"C:\Windows\Fonts\arialbd.ttf",
            r"C:\Windows\Fonts\calibrib.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ]
        if bold
        else [
            r"C:\Windows\Fonts\segoeui.ttf",
            r"C:\Windows\Fonts\arial.ttf",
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


def load_pokered_world_grid():
    js = """
import * as g from './src/data/pokeredWorldGrid.js';
console.log(JSON.stringify({
  W: g.POKERED_W,
  H: g.POKERED_H,
  TILE_CODES: g.TILE_CODES,
  RECTS: g.POKERED_MAP_RECTS,
  GATE_ARCHES: g.POKERED_GATE_ARCHES,
  LEDGES: g.POKERED_LEDGES,
  CUT_TREES: g.POKERED_CUT_TREES,
  RAW_GRID: Buffer.from(g.RAW_POKERED_GRID).toString('base64'),
  GRID: Buffer.from(g.POKERED_GRID).toString('base64'),
}));
"""
    raw = subprocess.check_output(
        ["node", "--input-type=module", "-e", js],
        cwd=str(ROOT),
        text=True,
    )
    data = json.loads(raw)
    data["RAW_BYTES"] = base64.b64decode(data["RAW_GRID"])
    data["GRID_BYTES"] = base64.b64decode(data["GRID"])
    return data


def parse_collision_sets():
    txt = (CACHE_DIR / "data" / "tilesets" / "collision_tile_ids.asm").read_text(
        encoding="utf-8"
    )
    out = {}
    for label, key in [("Overworld_Coll", "OVERWORLD"), ("Plateau_Coll", "PLATEAU")]:
        m = re.search(rf"{label}::[\s\S]*?coll_tiles\s+([^\n]+)", txt)
        if not m:
            raise RuntimeError(f"Missing collision label {label}")
        out[key] = {
            int(tok.strip().lstrip("$"), 16)
            for tok in m.group(1).split(",")
            if tok.strip()
        }
    return out


def build_tileset_block_images(name: str):
    ts_img = Image.open(CACHE_DIR / "gfx" / "tilesets" / f"{name}.png").convert("L")
    bst = (CACHE_DIR / "gfx" / "blocksets" / f"{name}.bst").read_bytes()

    # Colorize tileset once with GB_PALETTE
    rgb_ts = Image.new("RGB", ts_img.size)
    src_px = ts_img.load()
    dst_px = rgb_ts.load()
    for y in range(ts_img.height):
        for x in range(ts_img.width):
            v = src_px[x, y]
            # Snap to nearest standard 4-shade GB gray
            if v >= 212:
                dst_px[x, y] = GB_PALETTE[255]
            elif v >= 128:
                dst_px[x, y] = GB_PALETTE[170]
            elif v >= 42:
                dst_px[x, y] = GB_PALETTE[85]
            else:
                dst_px[x, y] = GB_PALETTE[0]

    subtiles = []
    cols = ts_img.width // 8
    rows = ts_img.height // 8
    for r in range(rows):
        for c in range(cols):
            subtiles.append(rgb_ts.crop((c * 8, r * 8, c * 8 + 8, r * 8 + 8)))

    num_blocks = len(bst) // 16
    blocks = []
    for b in range(num_blocks):
        blk_img = Image.new("RGB", (32, 32))
        base = b * 16
        for ty in range(4):
            for tx in range(4):
                tid = bst[base + ty * 4 + tx]
                if tid < len(subtiles):
                    blk_img.paste(subtiles[tid], (tx * 8, ty * 8))
        blocks.append(blk_img)
    return bst, blocks


def render_full_pokered_layers(world, coll_sets):
    W, H = world["W"], world["H"]
    overworld_bst, overworld_blocks = build_tileset_block_images("overworld")
    plateau_bst, plateau_blocks = build_tileset_block_images("plateau")

    # Full 16x16 GB pixel canvas (5440 x 5760)
    gb_canvas = Image.new("RGB", (W * 16, H * 16), VOID_BG)
    raw_coll = bytearray(W * H)
    in_map = bytearray(W * H)

    for rect in world["RECTS"]:
        key = rect["key"]
        tx0, tz0 = rect["tx"], rect["tz"]
        w_blk = rect["w"] // 2
        h_blk = rect["h"] // 2
        tileset = rect["tileset"]
        blk_bytes = (CACHE_DIR / "maps" / f"{key}.blk").read_bytes()
        bst = plateau_bst if tileset == "PLATEAU" else overworld_bst
        blocks = plateau_blocks if tileset == "PLATEAU" else overworld_blocks
        coll_set = coll_sets[tileset]

        for by in range(h_blk):
            for bx in range(w_blk):
                b = blk_bytes[by * w_blk + bx]
                if b < len(blocks):
                    gb_canvas.paste(blocks[b], ((tx0 + bx * 2) * 16, (tz0 + by * 2) * 16))
                for sub_y in range(2):
                    for sub_x in range(2):
                        tx = tx0 + bx * 2 + sub_x
                        tz = tz0 + by * 2 + sub_y
                        idx = tz * W + tx
                        in_map[idx] = 1
                        row = sub_y * 2
                        col = sub_x * 2
                        s10 = bst[b * 16 + (row + 1) * 4 + col]
                        raw_coll[idx] = 1 if s10 in coll_set else 0

    return gb_canvas, raw_coll, in_map


def render_copollamon_crop(world, x0, z0, x1, z1, tile_px):
    W = world["W"]
    grid = world["GRID_BYTES"]
    TILE_CODES = world["TILE_CODES"]
    code_to_name = {v: k for k, v in TILE_CODES.items()}

    tw, th = x1 - x0, z1 - z0
    img = Image.new("RGB", (tw * tile_px, th * tile_px), VOID_BG)
    draw = ImageDraw.Draw(img)

    for tz in range(z0, z1):
        py = (tz - z0) * tile_px
        row_off = tz * W
        for tx in range(x0, x1):
            code = grid[row_off + tx]
            name = code_to_name[code]
            color = CODE_COLORS[name]
            px = (tx - x0) * tile_px
            x2 = px + tile_px - 1
            y2 = py + tile_px - 1

            draw.rectangle([px, py, x2, y2], fill=color)

            if tile_px >= 8:
                if name == "TALL_GRASS":
                    pad = max(1, tile_px // 5)
                    draw.rectangle(
                        [px + pad, py + pad, x2 - pad, y2 - pad],
                        outline=(13, 86, 40),
                    )
                elif name == "TREE":
                    pad = max(1, tile_px // 4)
                    draw.ellipse(
                        [px + pad, py + pad, x2 - pad, y2 - pad],
                        fill=(16, 65, 35),
                    )
                elif name == "BUILDING":
                    draw.rectangle([px, py, x2, y2], outline=(71, 85, 105))
                elif name == "CLIFF":
                    draw.line([(px, py + 1), (x2, py + 1)], fill=(168, 162, 158))
                elif name == "DOOR":
                    pad = max(1, tile_px // 4)
                    draw.rectangle(
                        [px + pad, py + pad, x2 - pad, y2 - pad],
                        fill=(255, 255, 255),
                    )
                elif name == "FLOWER":
                    cx, cy = px + tile_px // 2, py + tile_px // 2
                    r = max(1, tile_px // 5)
                    draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(253, 224, 71))
                elif name == "BRIDGE":
                    draw.line(
                        [(px, py + tile_px // 2), (x2, py + tile_px // 2)],
                        fill=(120, 72, 32),
                    )
                elif name == "CUT_TREE":
                    pad = max(1, tile_px // 4)
                    draw.line(
                        [(px + pad, py + pad), (x2 - pad, y2 - pad)],
                        fill=(20, 83, 45),
                        width=max(1, tile_px // 8),
                    )
                    draw.line(
                        [(x2 - pad, py + pad), (px + pad, y2 - pad)],
                        fill=(20, 83, 45),
                        width=max(1, tile_px // 8),
                    )
                elif name == "GATE_PASS":
                    draw.rectangle([px, py, x2, y2], outline=(161, 98, 7))
                elif name in ("LEDGE_DOWN", "LEDGE_LEFT", "LEDGE_RIGHT"):
                    cx, cy = px + tile_px // 2, py + tile_px // 2
                    d = max(2, tile_px // 3)
                    if name == "LEDGE_DOWN":
                        pts = [(cx - d, cy - d // 2), (cx + d, cy - d // 2), (cx, cy + d)]
                    elif name == "LEDGE_LEFT":
                        pts = [(cx + d // 2, cy - d), (cx + d // 2, cy + d), (cx - d, cy)]
                    else:
                        pts = [(cx - d // 2, cy - d), (cx - d // 2, cy + d), (cx + d, cy)]
                    draw.polygon(pts, fill=(254, 240, 138))

    # Subtle tile grid when tile_px >= 12
    if tile_px >= 12:
        grid_col = (15, 23, 42)
        for gx in range(1, tw):
            x = gx * tile_px
            draw.line([(x, 0), (x, th * tile_px)], fill=grid_col, width=1)
        for gy in range(1, th):
            y = gy * tile_px
            draw.line([(0, y), (tw * tile_px, y)], fill=grid_col, width=1)

    return img


def render_diff_crop(world, raw_coll, in_map, gb_crop, x0, z0, x1, z1, tile_px):
    W = world["W"]
    grid = world["GRID_BYTES"]
    TILE_CODES = world["TILE_CODES"]
    walkable_codes = {
        TILE_CODES["GROUND"],
        TILE_CODES["PATH"],
        TILE_CODES["TALL_GRASS"],
        TILE_CODES["DOOR"],
        TILE_CODES["FLOWER"],
        TILE_CODES["BRIDGE"],
        TILE_CODES["GATE_PASS"],
    }
    gate_tiles = {
        (tx, tz)
        for arch in world["GATE_ARCHES"]
        for tx, tz in arch["tiles"]
    }

    tw, th = x1 - x0, z1 - z0
    # Start from desaturated dim GB render so map contours remain readable under overlay
    dim_base = gb_crop.convert("L").convert("RGB")
    overlay = Image.new("RGB", (tw * tile_px, th * tile_px), VOID_BG)
    draw = ImageDraw.Draw(overlay)

    stats = {"match": 0, "gate": 0, "mismatch": 0, "map_tiles": 0}

    for tz in range(z0, z1):
        py = (tz - z0) * tile_px
        row_off = tz * W
        for tx in range(x0, x1):
            idx = row_off + tx
            px = (tx - x0) * tile_px
            x2 = px + tile_px - 1
            y2 = py + tile_px - 1

            if not in_map[idx]:
                # Void area outside the 36 maps: verify grid is VOID
                if grid[idx] == TILE_CODES["VOID"]:
                    stats["match"] += 1
                    draw.rectangle([px, py, x2, y2], fill=VOID_BG)
                else:
                    stats["mismatch"] += 1
                    draw.rectangle([px, py, x2, y2], fill=RED_DIFF)
                continue

            stats["map_tiles"] += 1
            grid_walk = 1 if grid[idx] in walkable_codes else 0
            raw_w = raw_coll[idx]

            if (tx, tz) in gate_tiles and grid[idx] == TILE_CODES["GATE_PASS"] and raw_w == 0:
                stats["gate"] += 1
                col = YELLOW_GATE
            elif grid_walk == raw_w:
                stats["match"] += 1
                col = GREEN_MATCH
            else:
                stats["mismatch"] += 1
                col = RED_DIFF

            draw.rectangle([px, py, x2, y2], fill=col)

    blended = Image.blend(dim_base, overlay, 0.58)
    # Re-paint void pixels cleanly so outside void is crisp dark slate
    bdraw = ImageDraw.Draw(blended)
    for tz in range(z0, z1):
        py = (tz - z0) * tile_px
        row_off = tz * W
        for tx in range(x0, x1):
            idx = row_off + tx
            if not in_map[idx] and grid[idx] == TILE_CODES["VOID"]:
                px = (tx - x0) * tile_px
                bdraw.rectangle([px, py, px + tile_px - 1, py + tile_px - 1], fill=VOID_BG)
            elif (tx, tz) in gate_tiles:
                px = (tx - x0) * tile_px
                bdraw.rectangle(
                    [px, py, px + tile_px - 1, py + tile_px - 1],
                    fill=YELLOW_GATE,
                    outline=(113, 63, 18),
                )

    return blended, stats


def compose_comparison_page(
    title,
    x0,
    z0,
    x1,
    z1,
    tile_px,
    left_img,
    mid_img,
    right_img,
    stats,
    global_stats,
):
    panel_w, panel_h = left_img.size
    pad = 24
    gap = 20
    banner_h = 84
    panel_hdr_h = 38
    footer_h = 68

    canvas_w = pad * 2 + panel_w * 3 + gap * 2
    canvas_h = banner_h + panel_hdr_h + panel_h + footer_h + pad

    canvas = Image.new("RGB", (canvas_w, canvas_h), BANNER_BG)
    draw = ImageDraw.Draw(canvas)

    font_title = load_font(28, bold=True)
    font_sub = load_font(17, bold=False)
    font_hdr = load_font(18, bold=True)
    font_legend = load_font(15, bold=False)

    tw, th = x1 - x0, z1 - z0
    total_region = stats["match"] + stats["gate"] + stats["mismatch"]
    raw_match_pct = (
        100.0 * (stats["match"] + stats["gate"]) / total_region if total_region else 100.0
    )
    global_total = (
        global_stats["match"] + global_stats["gate"] + global_stats["mismatch"]
    )
    global_pct = (
        100.0 * (global_stats["match"] + global_stats["gate"]) / global_total
        if global_total
        else 100.0
    )

    # Top Banner
    draw.rectangle([0, 0, canvas_w, banner_h], fill=BANNER_BG)
    draw.text((pad, 14), title, fill=TEXT_MAIN, font=font_title)
    subtitle = (
        f"Crop: tx=[{x0}..{x1}), tz=[{z0}..{z1}) ({tw} x {th} walk tiles @ {tile_px}px/tile)   |   "
        f"Region Collision Parity: {raw_match_pct:.2f}% "
        f"(Match: {stats['match']:,}  |  Gate Arches: {stats['gate']:,}  |  Diffs: {stats['mismatch']})   |   "
        f"Global 340x360: {global_pct:.2f}% Match"
    )
    draw.text((pad, 52), subtitle, fill=(134, 239, 172), font=font_sub)
    draw.line([(0, banner_h - 1), (canvas_w, banner_h - 1)], fill=BORDER_COL, width=2)

    panel_labels = [
        "ORIGINAL POKÉMON RED (pret/pokered)",
        "COPOLLAMON RED (3D OVERWORLD GRID)",
        f"TILE-BY-TILE PARITY DIFF ({raw_match_pct:.2f}% MATCH)",
    ]
    panels = [left_img, mid_img, right_img]

    y_hdr = banner_h + 10
    y_img = y_hdr + panel_hdr_h

    for i, (label, pimg) in enumerate(zip(panel_labels, panels)):
        px = pad + i * (panel_w + gap)
        draw.rectangle(
            [px, y_hdr, px + panel_w, y_hdr + panel_hdr_h],
            fill=PANEL_HDR_BG,
            outline=BORDER_COL,
        )
        draw.text((px + 12, y_hdr + 9), label, fill=TEXT_MAIN, font=font_hdr)
        canvas.paste(pimg, (px, y_img))
        draw.rectangle(
            [px - 1, y_img - 1, px + panel_w, y_img + panel_h],
            outline=BORDER_COL,
            width=1,
        )

    # Color Legend Footer
    y_foot = y_img + panel_h + 14
    draw.line([(pad, y_foot - 6), (canvas_w - pad, y_foot - 6)], fill=BORDER_COL, width=1)
    legend_items = [
        ("Ground", CODE_COLORS["GROUND"]),
        ("Path", CODE_COLORS["PATH"]),
        ("Tall Grass", CODE_COLORS["TALL_GRASS"]),
        ("Water", CODE_COLORS["WATER"]),
        ("Tree", CODE_COLORS["TREE"]),
        ("Cliff", CODE_COLORS["CLIFF"]),
        ("Fence", CODE_COLORS["FENCE"]),
        ("Building", CODE_COLORS["BUILDING"]),
        ("Door", CODE_COLORS["DOOR"]),
        ("Bridge", CODE_COLORS["BRIDGE"]),
        ("Ledge", CODE_COLORS["LEDGE_DOWN"]),
        ("Cut Shrub", CODE_COLORS["CUT_TREE"]),
        ("Gate Arch", CODE_COLORS["GATE_PASS"]),
        ("Parity Match", GREEN_MATCH),
        ("Mismatch", RED_DIFF),
    ]
    lx = pad
    ly = y_foot + 8
    for name, col in legend_items:
        if lx + 120 > canvas_w - pad:
            lx = pad
            ly += 24
        draw.rectangle([lx, ly + 2, lx + 16, ly + 18], fill=col, outline=BORDER_COL)
        draw.text((lx + 22, ly + 1), name, fill=TEXT_MUTED, font=font_legend)
        lx += max(95, len(name) * 8 + 38)

    return canvas


def main():
    parser = argparse.ArgumentParser(
        description="Generate 9 side-by-side Pokered vs COPOLLAMON Red comparison PNGs."
    )
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    args = parser.parse_args()

    out_dir: Path = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)

    world = load_pokered_world_grid()
    coll_sets = parse_collision_sets()
    gb_canvas, raw_coll, in_map = render_full_pokered_layers(world, coll_sets)

    # Compute global parity stats across full 340 x 360
    W, H = world["W"], world["H"]
    grid = world["GRID_BYTES"]
    TILE_CODES = world["TILE_CODES"]
    walkable_codes = {
        TILE_CODES["GROUND"],
        TILE_CODES["PATH"],
        TILE_CODES["TALL_GRASS"],
        TILE_CODES["DOOR"],
        TILE_CODES["FLOWER"],
        TILE_CODES["BRIDGE"],
        TILE_CODES["GATE_PASS"],
    }
    gate_tiles = {(tx, tz) for arch in world["GATE_ARCHES"] for tx, tz in arch["tiles"]}
    global_stats = {"match": 0, "gate": 0, "mismatch": 0}
    for tz in range(H):
        for tx in range(W):
            idx = tz * W + tx
            if not in_map[idx]:
                if grid[idx] == TILE_CODES["VOID"]:
                    global_stats["match"] += 1
                else:
                    global_stats["mismatch"] += 1
                continue
            gw = 1 if grid[idx] in walkable_codes else 0
            rw = raw_coll[idx]
            if (tx, tz) in gate_tiles and grid[idx] == TILE_CODES["GATE_PASS"] and rw == 0:
                global_stats["gate"] += 1
            elif gw == rw:
                global_stats["match"] += 1
            else:
                global_stats["mismatch"] += 1

    print(
        f"[side-by-side] Global 340x360 parity: match={global_stats['match']:,}, "
        f"gate_arches={global_stats['gate']:,}, mismatches={global_stats['mismatch']}"
    )

    for filename, title, (x0, z0, x1, z1), tile_px in SECTIONS:
        tw, th = x1 - x0, z1 - z0
        gb_raw_crop = gb_canvas.crop((x0 * 16, z0 * 16, x1 * 16, z1 * 16))
        left_img = gb_raw_crop.resize((tw * tile_px, th * tile_px), Image.NEAREST)
        mid_img = render_copollamon_crop(world, x0, z0, x1, z1, tile_px)
        right_img, stats = render_diff_crop(
            world, raw_coll, in_map, left_img, x0, z0, x1, z1, tile_px
        )

        page = compose_comparison_page(
            title, x0, z0, x1, z1, tile_px, left_img, mid_img, right_img, stats, global_stats
        )
        out_path = out_dir / filename
        page.save(out_path, optimize=True)
        print(
            f"  -> {out_path.name} ({page.width}x{page.height}) | "
            f"match={stats['match']:,} gate={stats['gate']:,} diff={stats['mismatch']}"
        )


if __name__ == "__main__":
    main()
