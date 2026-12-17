"""Build and export Gen 1 Copollamon Batch 6 (20 creatures, #127-#151) in Blender 5.1.

Creatures built:
  1.  pinsirjoe     (#127 Pinsir)
  2.  taurosjoe     (#128 Tauros)
  3.  gyaradosjoe   (#130 Gyarados, preview)
  4.  eeveejoe      (#133 Eevee)
  5.  vaporeonjoe   (#134 Vaporeon)
  6.  jolteonjoe    (#135 Jolteon)
  7.  flareonjoe    (#136 Flareon)
  8.  porygonjoe    (#137 Porygon)
  9.  omanytejoe    (#138 Omanyte)
  10. omastarjoe    (#139 Omastar)
  11. kabutojoe     (#140 Kabuto)
  12. kabutopsjoe   (#141 Kabutops)
  13. aerodactyljoe (#142 Aerodactyl)
  14. snorlaxjoe    (#143 Snorlax, preview)
  15. articunojoe   (#144 Articuno)
  16. zapdosjoe     (#145 Zapdos)
  17. moltresjoe    (#146 Moltres)
  18. dratinijoe    (#147 Dratini)
  19. dragonairjoe  (#148 Dragonair)
  20. mewjoe        (#151 Mew, preview)
"""

from __future__ import annotations

import os
import sys

from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender import core  # noqa: E402
from blender.gen1_archetypes import build_gen1_creature  # noqa: E402

_ORIG_PLATE = core.Part.plate


def _safe_plate(self, pts, vec, pal, pal_back=None):
    return _ORIG_PLATE(self, [Vector(p) for p in pts], vec, pal, pal_back)


core.Part.plate = _safe_plate


SPECS: list[dict] = [
    {
        "id": "pinsirjoe",
        "title": "Pinsirjoe",
        "body_type": "insect",
        "body_r": 0.25,
        "body_h": 0.48,
        "head_s": (0.96, 0.92, 0.92),
        "features": ["stag_pincers", "arms_claw", "dorsal_spikes"],
        "palette": {
            "main": "#9c7858",
            "dark": "#6c4e36",
            "hi": "#d8c09c",
            "horn": "#f2eee4",
            "inner": "#523a28",
        },
    },
    {
        "id": "taurosjoe",
        "title": "Taurosjoe",
        "body_type": "quadruped",
        "body_r": 0.26,
        "body_h": 0.44,
        "features": ["neck_frill", "twin_horns", "three_whip_tails"],
        "palette": {
            "main": "#c48a48",
            "dark": "#4d311c",
            "hi": "#7a5230",
            "horn": "#d6dce4",
            "flame": "#4d311c",
        },
    },
    {
        "id": "gyaradosjoe",
        "title": "Gyaradosjoe",
        "body_type": "serpent",
        "body_r": 0.25,
        "body_h": 0.50,
        "head_c": (0.0, -0.10, 0.78),
        "head_s": (1.00, 0.96, 0.94),
        "features": ["belly_plates", "crown_fin", "whiskers", "dorsal_spikes", "tail_fin"],
        "palette": {
            "main": "#2874c8",
            "dark": "#17488a",
            "hi": "#f2e7c4",
            "horn": "#f5f2e8",
        },
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.65,
    },
    {
        "id": "eeveejoe",
        "title": "Eeveejoe",
        "body_type": "quadruped",
        "body_r": 0.20,
        "body_h": 0.38,
        "cowl_main": "main",
        "cowl_accent": "hi",
        "features": ["neck_frill", "ears_tall", "fluffy_tail"],
        "palette": {
            "main": "#b67c46",
            "dark": "#7a4c26",
            "hi": "#f3e6c8",
            "horn": "#f3e6c8",
            "inner": "#5a371d",
        },
    },
    {
        "id": "vaporeonjoe",
        "title": "Vaporeonjoe",
        "body_type": "quadruped",
        "body_r": 0.21,
        "body_h": 0.40,
        "features": ["neck_frill", "ears_fin", "dorsal_spikes", "tail_fin"],
        "palette": {
            "main": "#4ca8dc",
            "dark": "#235e94",
            "hi": "#f2f6fa",
            "horn": "#e8f2f8",
        },
    },
    {
        "id": "jolteonjoe",
        "title": "Jolteonjoe",
        "body_type": "quadruped",
        "body_r": 0.21,
        "body_h": 0.40,
        "features": ["neck_frill", "ears_tall", "electric_spikes", "tail_spike"],
        "palette": {
            "main": "#f4d032",
            "dark": "#c49818",
            "hi": "#f7f7f2",
            "horn": "#f7f7f2",
            "inner": "#4a3810",
        },
    },
    {
        "id": "flareonjoe",
        "title": "Flareonjoe",
        "body_type": "quadruped",
        "body_r": 0.22,
        "body_h": 0.40,
        "features": ["neck_frill", "ears_tall", "crest_feather", "fluffy_tail"],
        "palette": {
            "main": "#e86428",
            "dark": "#b43a18",
            "hi": "#f7d068",
            "flame": "#ffaa30",
            "horn": "#f7d068",
            "inner": "#6e2210",
        },
    },
    {
        "id": "porygonjoe",
        "title": "Porygonjoe",
        "body_type": "porygon",
        "body_r": 0.22,
        "body_h": 0.40,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "features": [],
        "palette": {
            "main": "#e65282",
            "dark": "#34c8d8",
            "hi": "#56dce8",
            "horn": "#34c8d8",
        },
        "preview": True,
        "target_z": 0.50,
        "ortho_scale": 1.40,
    },
    {
        "id": "omanytejoe",
        "title": "Omanytejoe",
        "body_type": "aquatic",
        "body_r": 0.22,
        "body_h": 0.40,
        "head_c": (0.0, -0.18, 0.48),
        "head_s": (0.90, 0.88, 0.88),
        "cowl_main": "hi",
        "cowl_accent": "dark",
        "features": ["shell_spiral", "tentacles"],
        "palette": {
            "main": "#3ca4e0",
            "dark": "#a88a5e",
            "hi": "#e2cf9e",
            "horn": "#f2ead4",
        },
    },
    {
        "id": "omastarjoe",
        "title": "Omastarjoe",
        "body_type": "aquatic",
        "body_r": 0.24,
        "body_h": 0.44,
        "head_c": (0.0, -0.20, 0.50),
        "head_s": (0.96, 0.92, 0.92),
        "cowl_main": "hi",
        "cowl_accent": "dark",
        "features": ["shell_spiral", "tentacles", "horn", "dorsal_spikes"],
        "palette": {
            "main": "#348cd0",
            "dark": "#9c7e52",
            "hi": "#f0e2be",
            "horn": "#f6f0dc",
        },
    },
    {
        "id": "kabutojoe",
        "title": "Kabutojoe",
        "body_type": "quadruped",
        "body_r": 0.26,
        "body_h": 0.34,
        "head_c": (0.0, -0.24, 0.38),
        "head_s": (0.88, 0.84, 0.82),
        "cowl_main": "dark",
        "cowl_accent": "main",
        "features": ["shell_back", "belly_plates"],
        "palette": {
            "main": "#9c5c2c",
            "dark": "#6b3818",
            "hi": "#efe0be",
            "horn": "#5c3014",
        },
    },
    {
        "id": "kabutopsjoe",
        "title": "Kabutopsjoe",
        "body_type": "biped",
        "body_r": 0.22,
        "body_h": 0.46,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "features": ["arms_scythe", "crown_fin", "shell_back", "tail_spike"],
        "palette": {
            "main": "#986c42",
            "dark": "#5c3e24",
            "hi": "#e6d8b8",
            "horn": "#f2ecd8",
        },
    },
    {
        "id": "aerodactyljoe",
        "title": "Aerodactyljoe",
        "body_type": "avian",
        "body_r": 0.23,
        "body_h": 0.46,
        "features": ["wings_dragon", "twin_horns", "crest_feather", "tail_spike"],
        "palette": {
            "main": "#9a8ca8",
            "dark": "#665874",
            "wing": "#7e5ca4",
            "hi": "#b4a6c4",
            "horn": "#ece6dc",
        },
    },
    {
        "id": "snorlaxjoe",
        "title": "Snorlaxjoe",
        "body_type": "snorlax",
        "body_r": 0.34,
        "body_h": 0.56,
        "head_c": (0.0, -0.12, 0.90),
        "head_s": (1.06, 0.98, 0.98),
        "features": ["short_bear_ears"],
        "palette": {
            "main": "#2a5c6c",
            "dark": "#193b48",
            "hi": "#f2e8cc",
            "horn": "#f2e8cc",
            "inner": "#193b48",
        },
        "preview": True,
        "target_z": 0.55,
        "ortho_scale": 1.70,
        "face_ortho": 0.58,
    },
    {
        "id": "articunojoe",
        "title": "Articunojoe",
        "body_type": "avian",
        "body_r": 0.23,
        "body_h": 0.48,
        "features": ["ice_crest", "neck_frill", "wings_bird", "ribbon_tail"],
        "palette": {
            "main": "#4ea4e4",
            "dark": "#2c6ca8",
            "hi": "#dceeff",
            "wing": "#7bc2f4",
            "horn": "#d6ecff",
        },
    },
    {
        "id": "zapdosjoe",
        "title": "Zapdosjoe",
        "body_type": "avian",
        "body_r": 0.23,
        "body_h": 0.48,
        "features": ["spiky_wings", "electric_spikes", "crest_feather", "tail_spike"],
        "palette": {
            "main": "#f6d428",
            "dark": "#2c2a2e",
            "hi": "#ffe658",
            "wing": "#f6d428",
            "horn": "#e0a820",
        },
    },
    {
        "id": "moltresjoe",
        "title": "Moltresjoe",
        "body_type": "avian",
        "body_r": 0.23,
        "body_h": 0.48,
        "features": ["wings_flame", "flames", "crest_feather", "tail_flame"],
        "palette": {
            "main": "#e88c24",
            "dark": "#d84818",
            "hi": "#f8c848",
            "flame": "#ff6618",
            "horn": "#e88c24",
        },
    },
    {
        "id": "dratinijoe",
        "title": "Dratinijoe",
        "body_type": "serpent",
        "body_r": 0.20,
        "body_h": 0.44,
        "head_c": (0.0, -0.08, 0.72),
        "head_s": (0.94, 0.90, 0.90),
        "features": ["belly_plates", "ears_fin"],
        "palette": {
            "main": "#5496d8",
            "dark": "#3568a8",
            "hi": "#f4f6fc",
            "horn": "#f4f6fc",
        },
    },
    {
        "id": "dragonairjoe",
        "title": "Dragonairjoe",
        "body_type": "serpent",
        "body_r": 0.22,
        "body_h": 0.48,
        "head_c": (0.0, -0.08, 0.76),
        "head_s": (0.96, 0.92, 0.92),
        "features": ["ears_fin", "horn", "dragonair_pearls", "belly_plates"],
        "palette": {
            "main": "#3f82cf",
            "dark": "#25589e",
            "hi": "#f4f8ff",
            "horn": "#f4f8ff",
            "orb": "#2b6ed8",
        },
    },
    {
        "id": "mewjoe",
        "title": "Mewjoe",
        "body_type": "floating",
        "body_r": 0.18,
        "body_h": 0.36,
        "head_c": (0.0, -0.08, 0.70),
        "head_s": (0.90, 0.88, 0.88),
        "features": ["mew_pose", "ears_tall", "tail_long"],
        "palette": {
            "main": "#f6a6c1",
            "dark": "#da809c",
            "hi": "#fce0ea",
            "inner": "#c86c8a",
            "horn": "#fce0ea",
        },
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.35,
    },
]


def main() -> None:
    for spec in SPECS:
        build_gen1_creature(spec)
    print(f"Built {len(SPECS)} Gen 1 Batch 6 creatures cleanly.")


if __name__ == "__main__":
    main()
