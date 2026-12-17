"""Build and export 20 Gen 1 Copollamon creatures (#036-#055, Batch 2) in Blender 5.1.

Creatures:
  1.  clefablejoe   (#036 Clefable)
  2.  vulpixjoe     (#037 Vulpix)
  3.  ninetalesjoe  (#038 Ninetales)   [preview]
  4.  jigglypuffjoe (#039 Jigglypuff)
  5.  wigglytuffjoe (#040 Wigglytuff)
  6.  zubatjoe      (#041 Zubat)
  7.  golbatjoe     (#042 Golbat)
  8.  oddishjoe     (#043 Oddish)
  9.  gloomjoe      (#044 Gloom)
  10. vileplumejoe  (#045 Vileplume)
  11. parasjoe      (#046 Paras)
  12. parasectjoe   (#047 Parasect)
  13. venonatjoe    (#048 Venonat)
  14. venomothjoe   (#049 Venomoth)
  15. diglettjoe    (#050 Diglett)
  16. dugtriojoe    (#051 Dugtrio)     [preview]
  17. meowthjoe     (#052 Meowth)
  18. persianjoe    (#053 Persian)
  19. psyduckjoe    (#054 Psyduck)
  20. golduckjoe    (#055 Golduck)
"""

from __future__ import annotations

import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender.gen1_archetypes import build_gen1_creature  # noqa: E402


CREATURES: list[dict] = [
    {
        "id": "clefablejoe",
        "title": "Clefable",
        "body_type": "biped",
        "body_r": 0.26,
        "body_h": 0.48,
        "head_s": (0.96, 0.92, 0.92),
        "palette": {
            "main": "#f3b8ca",
            "dark": "#c97b96",
            "hi": "#fce0ea",
            "inner": "#4e333c",
            "wing": "#e28faa",
            "horn": "#f9edf2",
        },
        "features": ["ears_tall", "wings_bat", "tail_curly"],
    },
    {
        "id": "vulpixjoe",
        "title": "Vulpix",
        "body_type": "quadruped",
        "body_r": 0.20,
        "body_h": 0.36,
        "head_s": (0.92, 0.90, 0.90),
        "palette": {
            "main": "#c95c34",
            "dark": "#7a311e",
            "hi": "#e68b4e",
            "inner": "#3d231b",
            "flame": "#f0a45d",
            "horn": "#f2d8bd",
        },
        "features": ["ears_tall", "crest_feather", "tail_multi"],
    },
    {
        "id": "ninetalesjoe",
        "title": "Ninetales",
        "body_type": "quadruped",
        "body_r": 0.22,
        "body_h": 0.40,
        "head_s": (0.90, 0.92, 0.92),
        "palette": {
            "main": "#f0d890",
            "dark": "#c79e46",
            "hi": "#fbf0c4",
            "inner": "#a6632b",
            "flame": "#e87838",
            "horn": "#fff7de",
        },
        "features": ["ears_tall", "crest_feather", "tail_multi"],
        "preview": True,
        "target_z": 0.45,
        "ortho_scale": 1.55,
    },
    {
        "id": "jigglypuffjoe",
        "title": "Jigglypuff",
        "body_type": "biped",
        "body_r": 0.30,
        "body_h": 0.46,
        "head_c": (0.0, -0.08, 0.74),
        "head_s": (1.00, 0.95, 0.95),
        "palette": {
            "main": "#f6b4cc",
            "dark": "#d87fa2",
            "hi": "#fce1ec",
            "inner": "#5c3b4a",
            "horn": "#fdeef4",
        },
        "features": ["ears_tall"],
    },
    {
        "id": "wigglytuffjoe",
        "title": "Wigglytuff",
        "body_type": "biped",
        "body_r": 0.28,
        "body_h": 0.56,
        "head_s": (0.96, 0.92, 0.94),
        "palette": {
            "main": "#f5aec7",
            "dark": "#cf7596",
            "hi": "#fbf4e4",
            "inner": "#5a3444",
            "horn": "#fdf7ec",
        },
        "features": ["ears_tall", "belly_plates"],
    },
    {
        "id": "zubatjoe",
        "title": "Zubat",
        "body_type": "floating",
        "body_r": 0.18,
        "body_h": 0.36,
        "head_s": (0.92, 0.88, 0.90),
        "palette": {
            "main": "#4e67b8",
            "dark": "#2e3c78",
            "hi": "#9c56b8",
            "wing": "#a95ec4",
            "inner": "#9c56b8",
            "horn": "#dfe4f5",
        },
        "features": ["ears_tall", "wings_bat"],
    },
    {
        "id": "golbatjoe",
        "title": "Golbat",
        "body_type": "floating",
        "body_r": 0.25,
        "body_h": 0.48,
        "head_s": (0.98, 0.92, 0.94),
        "palette": {
            "main": "#586ec4",
            "dark": "#323f82",
            "hi": "#b065c8",
            "wing": "#a85cc2",
            "inner": "#9f54ba",
            "horn": "#eef2ff",
        },
        "features": ["ears_tall", "wings_bat", "belly_plates"],
    },
    {
        "id": "oddishjoe",
        "title": "Oddish",
        "body_type": "plant",
        "body_r": 0.22,
        "body_h": 0.38,
        "palette": {
            "main": "#3d4c8c",
            "dark": "#273262",
            "hi": "#5a6eb8",
            "leaf": "#44b04e",
            "horn": "#c9d1ea",
        },
        "features": ["palm_crown"],
    },
    {
        "id": "gloomjoe",
        "title": "Gloom",
        "body_type": "plant",
        "body_r": 0.24,
        "body_h": 0.40,
        "palette": {
            "main": "#3f4b87",
            "dark": "#8f3822",
            "hi": "#d66a3c",
            "leaf": "#c9542b",
            "horn": "#e8d5b8",
        },
        "features": ["flower_back"],
    },
    {
        "id": "vileplumejoe",
        "title": "Vileplume",
        "body_type": "plant",
        "body_r": 0.25,
        "body_h": 0.44,
        "palette": {
            "main": "#35427a",
            "dark": "#9c2329",
            "hi": "#f5e4d7",
            "leaf": "#d9343b",
            "horn": "#f7ece4",
        },
        "features": ["flower_back", "neck_frill"],
    },
    {
        "id": "parasjoe",
        "title": "Paras",
        "body_type": "insect",
        "body_r": 0.22,
        "body_h": 0.34,
        "palette": {
            "main": "#e07b39",
            "dark": "#b84224",
            "hi": "#f5d061",
            "horn": "#f7e8c6",
        },
        "features": ["mushroom_caps", "arms_claw"],
    },
    {
        "id": "parasectjoe",
        "title": "Parasect",
        "body_type": "insect",
        "body_r": 0.26,
        "body_h": 0.42,
        "palette": {
            "main": "#e89c5e",
            "dark": "#c92e2a",
            "hi": "#f7e49e",
            "horn": "#f7efd7",
        },
        "features": ["mushroom_caps", "arms_pincer"],
    },
    {
        "id": "venonatjoe",
        "title": "Venonat",
        "body_type": "insect",
        "body_r": 0.27,
        "body_h": 0.44,
        "palette": {
            "main": "#694b96",
            "dark": "#b85c7e",
            "hi": "#ebe8f5",
            "horn": "#e8a0b8",
        },
        "features": ["antennae"],
    },
    {
        "id": "venomothjoe",
        "title": "Venomoth",
        "body_type": "floating",
        "body_r": 0.20,
        "body_h": 0.42,
        "palette": {
            "main": "#b8a3d4",
            "dark": "#6b538a",
            "hi": "#dfd1f0",
            "wing": "#dfd1f0",
            "horn": "#f0e8fa",
        },
        "features": ["wings_bug", "crest_feather", "antennae"],
    },
    {
        "id": "diglettjoe",
        "title": "Diglett",
        "body_type": "plant",
        "body_r": 0.20,
        "body_h": 0.38,
        "head_c": (0.0, -0.04, 0.61),
        "head_s": (0.88, 0.86, 0.88),
        "palette": {
            "main": "#9c6b49",
            "dark": "#593c28",
            "hi": "#c28d67",
            "horn": "#d9a57e",
        },
        "features": ["mound_base"],
    },
    {
        "id": "dugtriojoe",
        "title": "Dugtrio",
        "body_type": "plant",
        "body_r": 0.22,
        "body_h": 0.40,
        "head_c": (0.0, -0.04, 0.62),
        "head_s": (0.86, 0.84, 0.86),
        "palette": {
            "main": "#996644",
            "dark": "#543723",
            "hi": "#bd8660",
            "horn": "#d69f78",
        },
        "features": ["mound_base", "multi_heads"],
        "preview": True,
        "target_z": 0.42,
        "ortho_scale": 1.45,
    },
    {
        "id": "meowthjoe",
        "title": "Meowth",
        "body_type": "biped",
        "body_r": 0.20,
        "body_h": 0.42,
        "head_s": (0.94, 0.90, 0.90),
        "palette": {
            "main": "#f0dec0",
            "dark": "#8c6239",
            "hi": "#e8c248",
            "inner": "#3b2a1d",
            "horn": "#f5e8ce",
        },
        "features": ["ears_tall", "whiskers", "tail_curly", "crown_fin"],
    },
    {
        "id": "persianjoe",
        "title": "Persian",
        "body_type": "quadruped",
        "body_r": 0.21,
        "body_h": 0.38,
        "head_s": (0.92, 0.90, 0.90),
        "palette": {
            "main": "#f0dfc2",
            "dark": "#b89e76",
            "hi": "#d9343b",
            "inner": "#4a3222",
            "horn": "#faf2e3",
        },
        "features": ["ears_round", "whiskers", "tail_curly", "ice_crest"],
    },
    {
        "id": "psyduckjoe",
        "title": "Psyduck",
        "body_type": "biped",
        "body_r": 0.25,
        "body_h": 0.44,
        "head_s": (0.96, 0.92, 0.92),
        "palette": {
            "main": "#f2d244",
            "dark": "#d97526",
            "hi": "#fae57a",
            "horn": "#f5b556",
        },
        "features": ["crest_feather", "tail_long"],
    },
    {
        "id": "golduckjoe",
        "title": "Golduck",
        "body_type": "biped",
        "body_r": 0.22,
        "body_h": 0.48,
        "head_s": (0.92, 0.90, 0.92),
        "palette": {
            "main": "#2e6bc4",
            "dark": "#1d4587",
            "hi": "#d6333b",
            "horn": "#e8d5a8",
        },
        "features": ["crest_feather", "ice_crest", "arms_claw", "tail_fin"],
    },
]


def main() -> None:
    for spec in CREATURES:
        build_gen1_creature(spec)


if __name__ == "__main__":
    main()
