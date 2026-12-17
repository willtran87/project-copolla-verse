"""Build and export Gen 1 Copollamon Batch 4 (20 creatures, #081-#103) in Blender 5.1.

Creatures:
  1.  magnemitejoe  (#081 Magnemite)
  2.  magnetonjoe   (#082 Magneton)
  3.  farfetchdjoe  (#083 Farfetch'd)
  4.  doduojoe      (#084 Doduo)
  5.  dodriojoe     (#085 Dodrio)
  6.  seeljoe       (#086 Seel)
  7.  dewgongjoe    (#087 Dewgong)
  8.  grimerjoe     (#088 Grimer)
  9.  mukjoe        (#089 Muk)
  10. shellderjoe   (#090 Shellder)
  11. cloysterjoe   (#091 Cloyster)
  12. haunterjoe    (#093 Haunter)   [preview]
  13. drowzeejoe    (#096 Drowzee)
  14. hypnojoe      (#097 Hypno)
  15. krabbyjoe     (#098 Krabby)
  16. kinglerjoe    (#099 Kingler)
  17. voltorbjoe    (#100 Voltorb)
  18. electrodejoe  (#101 Electrode)
  19. exeggcutejoe  (#102 Exeggcute)
  20. exeggutorjoe  (#103 Exeggutor) [preview]
"""

from __future__ import annotations

import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender.gen1_archetypes import build_gen1_creature  # noqa: E402


SPECS: list[dict] = [
    {
        "id": "magnemitejoe",
        "title": "Magnemitejoe",
        "body_type": "floating",
        "body_r": 0.20,
        "head_c": (0.0, -0.16, 0.52),
        "head_s": (0.86, 0.84, 0.84),
        "features": ["orb_body", "magnets", "horn"],
        "palette": {
            "main": "#94a3b8",
            "hi": "#ef4444",
            "dark": "#3b82f6",
            "horn": "#cbd5e1",
            "steel_dk": "#64748b",
        },
        "cowl_main": "main",
        "cowl_accent": "steel_dk",
    },
    {
        "id": "magnetonjoe",
        "title": "Magnetonjoe",
        "body_type": "floating",
        "body_r": 0.21,
        "head_c": (0.0, -0.15, 0.56),
        "head_s": (0.88, 0.86, 0.86),
        "features": ["orb_body", "magnets", "multi_heads", "horn"],
        "palette": {
            "main": "#94a3b8",
            "hi": "#ef4444",
            "dark": "#475569",
            "horn": "#cbd5e1",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "farfetchdjoe",
        "title": "Farfetchdjoe",
        "body_type": "biped",
        "body_r": 0.21,
        "body_h": 0.36,
        "head_c": (0.0, -0.05, 0.72),
        "head_s": (0.88, 0.86, 0.86),
        "features": ["crest_feather", "wings_bird", "arms_spoon", "tail_fin"],
        "palette": {
            "main": "#8c5a32",
            "dark": "#4a2c16",
            "hi": "#65a30d",
            "wing": "#f0dfc2",
            "horn": "#f59e0b",
        },
        "cowl_main": "main",
        "cowl_accent": "wing",
    },
    {
        "id": "doduojoe",
        "title": "Doduojoe",
        "body_type": "avian",
        "body_r": 0.21,
        "head_c": (0.0, -0.05, 0.78),
        "head_s": (0.86, 0.84, 0.86),
        "features": ["crest_feather", "tail_fin"],
        "palette": {
            "main": "#9a6338",
            "hi": "#b57c4a",
            "dark": "#5c3a1e",
            "wing": "#c99362",
            "horn": "#eab308",
        },
    },
    {
        "id": "dodriojoe",
        "title": "Dodriojoe",
        "body_type": "avian",
        "body_r": 0.24,
        "head_c": (0.0, -0.06, 0.82),
        "head_s": (0.88, 0.86, 0.86),
        "features": ["crest_feather", "tail_fin", "wings_bird"],
        "palette": {
            "main": "#8b5328",
            "hi": "#a66d3f",
            "dark": "#1e1b18",
            "wing": "#d9b38c",
            "horn": "#eab308",
        },
    },
    {
        "id": "seeljoe",
        "title": "Seeljoe",
        "body_type": "aquatic",
        "body_r": 0.22,
        "head_c": (0.0, -0.20, 0.52),
        "head_s": (0.90, 0.88, 0.88),
        "features": ["horn", "tail_fin", "belly_plates"],
        "palette": {
            "main": "#f1f5f9",
            "hi": "#e2e8f0",
            "dark": "#94a3b8",
            "horn": "#fef3c7",
        },
    },
    {
        "id": "dewgongjoe",
        "title": "Dewgongjoe",
        "body_type": "aquatic",
        "body_r": 0.25,
        "head_c": (0.0, -0.23, 0.55),
        "head_s": (0.92, 0.90, 0.90),
        "features": ["horn", "tail_fin", "belly_plates"],
        "palette": {
            "main": "#f8fafc",
            "hi": "#cbd5e1",
            "dark": "#64748b",
            "horn": "#fef9c3",
        },
    },
    {
        "id": "grimerjoe",
        "title": "Grimerjoe",
        "body_type": "blob",
        "body_r": 0.22,
        "head_c": (0.0, -0.16, 0.36),
        "head_s": (0.92, 0.90, 0.88),
        "features": [],
        "palette": {
            "main": "#8b5cf6",
            "dark": "#5b21b6",
            "hi": "#a78bfa",
        },
    },
    {
        "id": "mukjoe",
        "title": "Mukjoe",
        "body_type": "blob",
        "body_r": 0.27,
        "head_c": (0.0, -0.20, 0.39),
        "head_s": (0.96, 0.92, 0.90),
        "features": [],
        "palette": {
            "main": "#6d28d9",
            "dark": "#3b0764",
            "hi": "#9333ea",
        },
    },
    {
        "id": "shellderjoe",
        "title": "Shellderjoe",
        "body_type": "shell",
        "body_r": 0.22,
        "body_h": 0.36,
        "head_c": (0.0, -0.14, 0.54),
        "head_s": (0.88, 0.86, 0.86),
        "features": ["shell_back", "dorsal_spikes", "horn"],
        "palette": {
            "main": "#7c3aed",
            "dark": "#5b21b6",
            "hi": "#f472b6",
            "horn": "#f472b6",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "cloysterjoe",
        "title": "Cloysterjoe",
        "body_type": "floating",
        "body_r": 0.24,
        "head_c": (0.0, -0.18, 0.52),
        "head_s": (0.88, 0.86, 0.86),
        "features": ["orb_body", "shell_back", "dorsal_spikes", "electric_spikes", "horn"],
        "palette": {
            "main": "#5b21b6",
            "dark": "#3b0764",
            "hi": "#c4b5fd",
            "horn": "#e9d5ff",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "haunterjoe",
        "title": "Haunterjoe",
        "body_type": "floating",
        "body_r": 0.22,
        "head_c": (0.0, -0.15, 0.54),
        "head_s": (0.92, 0.90, 0.90),
        "features": ["ears_tall", "arms_claw", "gas_halo"],
        "palette": {
            "main": "#4c1d95",
            "dark": "#2e1065",
            "hi": "#a855f7",
            "horn": "#f472b6",
            "inner": "#c084fc",
        },
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.48,
    },
    {
        "id": "drowzeejoe",
        "title": "Drowzeejoe",
        "body_type": "biped",
        "body_r": 0.23,
        "body_h": 0.42,
        "head_c": (0.0, -0.05, 0.77),
        "head_s": (0.92, 0.90, 0.90),
        "features": ["ears_round"],
        "palette": {
            "main": "#facc15",
            "dark": "#78350f",
            "hi": "#fde047",
            "horn": "#78350f",
            "inner": "#78350f",
        },
    },
    {
        "id": "hypnojoe",
        "title": "Hypnojoe",
        "body_type": "humanoid",
        "body_r": 0.22,
        "body_h": 0.48,
        "head_c": (0.0, -0.05, 0.82),
        "head_s": (0.92, 0.90, 0.90),
        "features": ["neck_frill", "ears_tall", "arms_spoon"],
        "palette": {
            "main": "#eab308",
            "hi": "#f8fafc",
            "dark": "#cbd5e1",
            "horn": "#fde047",
            "inner": "#78350f",
        },
        "cowl_main": "main",
        "cowl_accent": "main",
    },
    {
        "id": "krabbyjoe",
        "title": "Krabbyjoe",
        "body_type": "insect",
        "body_r": 0.22,
        "body_h": 0.34,
        "head_c": (0.0, -0.13, 0.56),
        "head_s": (0.88, 0.86, 0.86),
        "features": ["arms_pincer", "shell_back"],
        "palette": {
            "main": "#ea580c",
            "hi": "#fef3c7",
            "dark": "#c2410c",
            "horn": "#fde68a",
        },
    },
    {
        "id": "kinglerjoe",
        "title": "Kinglerjoe",
        "body_type": "insect",
        "body_r": 0.26,
        "body_h": 0.38,
        "head_c": (0.0, -0.15, 0.58),
        "head_s": (0.92, 0.88, 0.88),
        "features": ["arms_pincer", "crown_fin", "shell_back", "dorsal_spikes"],
        "palette": {
            "main": "#dc2626",
            "hi": "#fef3c7",
            "dark": "#991b1b",
            "horn": "#fde68a",
        },
    },
    {
        "id": "voltorbjoe",
        "title": "Voltorbjoe",
        "body_type": "floating",
        "body_r": 0.23,
        "head_c": (0.0, -0.16, 0.52),
        "head_s": (0.92, 0.90, 0.90),
        "features": ["orb_body"],
        "palette": {
            "main": "#ef4444",
            "dark": "#f8fafc",
            "hi": "#f8fafc",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "electrodejoe",
        "title": "Electrodejoe",
        "body_type": "floating",
        "body_r": 0.25,
        "head_c": (0.0, -0.17, 0.53),
        "head_s": (0.94, 0.92, 0.92),
        "features": ["orb_body"],
        "palette": {
            "main": "#f8fafc",
            "dark": "#dc2626",
            "hi": "#dc2626",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "exeggcutejoe",
        "title": "Exeggcutejoe",
        "body_type": "plant",
        "body_r": 0.18,
        "body_h": 0.36,
        "head_c": (0.0, -0.05, 0.58),
        "head_s": (0.88, 0.86, 0.92),
        "features": ["egg_cluster"],
        "palette": {
            "main": "#f9a8d4",
            "hi": "#fbcfe8",
            "dark": "#f472b6",
            "horn": "#fde2e4",
        },
    },
    {
        "id": "exeggutorjoe",
        "title": "Exeggutorjoe",
        "body_type": "plant",
        "body_r": 0.23,
        "body_h": 0.63,
        "head_c": (0.0, -0.05, 0.63),
        "head_s": (0.90, 0.88, 0.88),
        "features": ["mound_base", "palm_crown"],
        "palette": {
            "main": "#c29b61",
            "dark": "#166534",
            "bark": "#8b5e34",
            "hi": "#d9b37c",
            "leaf": "#22c55e",
            "horn": "#eab308",
        },
        "cowl_main": "main",
        "cowl_accent": "bark",
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 1.55,
    },
]


def main() -> None:
    for spec in SPECS:
        build_gen1_creature(spec)
    print(f"[batch4] Built {len(SPECS)} creatures cleanly.")


if __name__ == "__main__":
    main()
