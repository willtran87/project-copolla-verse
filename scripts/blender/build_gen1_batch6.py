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
from blender.gen1_custom_late import build_late_creature  # noqa: E402

_ORIG_PLATE = core.Part.plate


def _safe_plate(self, pts, vec, pal, pal_back=None):
    return _ORIG_PLATE(self, [Vector(p) for p in pts], vec, pal, pal_back)


core.Part.plate = _safe_plate


SPECS: list[dict] = [
    {
        "id": "pinsirjoe",
        "title": "Pinsirjoe",
        "body_type": "insect",
        "face_mode": "flush",
        "body_r": 0.27,
        "body_h": 0.52,
        "head_c": (0.0, -0.10, 0.68),
        "head_s": (0.80, 0.78, 0.78),
        "features": ["stag_pincers", "arms_claw"],
        "palette": {
            "main": "#9e7e68",
            "dark": "#6a5040",
            "hi": "#e2d4be",
            "horn": "#f2eee4",
            "inner": "#4a382d",
        },
        "preview": True,
        "target_z": 0.68,
        "ortho_scale": 2.05,
        "face_ortho": 0.64,
    },
    {
        "id": "taurosjoe",
        "title": "Taurosjoe",
        "body_type": "quadruped",
        "body_profile": "quad_equine",
        "body_r": 0.28,
        "body_h": 0.48,
        "head_c": (0.0, -0.26, 0.68),
        "head_s": (0.78, 0.76, 0.76),
        "features": ["neck_frill", "twin_horns", "three_whip_tails"],
        "palette": {
            "main": "#c6904c",
            "dark": "#5e4028",
            "hi": "#5e4028",
            "horn": "#d8dee6",
            "flame": "#5e4028",
        },
        "preview": True,
        "target_z": 0.42,
        "ortho_scale": 1.76,
        "face_ortho": 0.60,
    },
    {
        "id": "magikarpjoe",
        "title": "Magikarpjoe",
        "body_type": "aquatic",
        "body_r": 0.22,
        "body_h": 0.44,
        "head_c": (0.0, -0.20, 0.42),
        "head_s": (0.76, 0.72, 0.72),
        "features": ["dorsal_crown", "whiskers", "tail_fin"],
        "palette": {
            "main": "#ea5c38",
            "dark": "#b8361c",
            "hi": "#f6ecd8",
            "gold": "#f5c438",
            "lip": "#f4989c",
        },
        "preview": True,
        "target_z": 0.42,
        "ortho_scale": 1.65,
    },
    {
        "id": "gyaradosjoe",
        "title": "Gyaradosjoe",
        "body_type": "serpent",
        "body_r": 0.26,
        "body_h": 0.68,
        "head_c": (0.0, -0.10, 0.90),
        "head_s": (0.76, 0.74, 0.74),
        "features": ["belly_plates", "crown_fin", "whiskers", "dorsal_spikes", "tail_fin"],
        "palette": {
            "main": "#2d7ad8",
            "dark": "#1b54a8",
            "hi": "#f2e5bd",
            "horn": "#f5f2e8",
        },
        "preview": True,
        "target_z": 0.58,
        "ortho_scale": 1.82,
    },
    {
        "id": "dittojoe",
        "title": "Dittojoe",
        "body_type": "floating",
        "body_r": 0.24,
        "body_h": 0.42,
        "head_c": (0.0, -0.125, 0.35),
        "head_s": (0.76, 0.72, 0.72),
        "features": ["slime_mound"],
        "palette": {
            "main": "#b88cd8",
            "dark": "#8e62b2",
            "hi": "#d4b4ec",
        },
        "preview": True,
        "target_z": 0.30,
        "ortho_scale": 1.45,
    },
    {
        "id": "eeveejoe",
        "title": "Eeveejoe",
        "body_type": "quadruped",
        "body_profile": "quad_small",
        "body_r": 0.20,
        "body_h": 0.38,
        "head_s": (0.88, 0.86, 0.86),
        "cowl_main": "main",
        "cowl_accent": "hi",
        "features": ["neck_frill", "ears_tall", "fluffy_tail"],
        "palette": {
            "main": "#c88c48",
            "dark": "#7a4c26",
            "hi": "#f6ead0",
            "horn": "#f6ead0",
            "inner": "#5a371d",
        },
        "preview": True,
        "target_z": 0.44,
        "ortho_scale": 1.48,
    },
    {
        "id": "vaporeonjoe",
        "title": "Vaporeonjoe",
        "body_type": "quadruped",
        "body_profile": "quad_small",
        "body_r": 0.21,
        "body_h": 0.40,
        "head_s": (0.82, 0.80, 0.80),
        "features": ["neck_frill", "ears_fin", "dorsal_spikes", "tail_fin"],
        "palette": {
            "main": "#429be0",
            "dark": "#1e5a9e",
            "hi": "#f5f8fc",
            "horn": "#f5f8fc",
        },
        "preview": True,
        "target_z": 0.46,
        "ortho_scale": 1.64,
    },
    {
        "id": "jolteonjoe",
        "title": "Jolteonjoe",
        "body_type": "quadruped",
        "body_profile": "quad_small",
        "body_r": 0.21,
        "body_h": 0.40,
        "head_s": (0.82, 0.80, 0.80),
        "features": ["neck_frill", "ears_tall", "electric_spikes", "tail_spike"],
        "palette": {
            "main": "#f5cd36",
            "dark": "#c49818",
            "hi": "#f7f6ee",
            "spark": "#fde047",
            "horn": "#f7f6ee",
            "inner": "#4a3810",
        },
        "preview": True,
        "target_z": 0.46,
        "ortho_scale": 1.54,
    },
    {
        "id": "flareonjoe",
        "title": "Flareonjoe",
        "body_type": "quadruped",
        "body_profile": "quad_small",
        "body_r": 0.22,
        "body_h": 0.40,
        "head_s": (0.82, 0.80, 0.80),
        "features": ["neck_frill", "ears_tall", "crest_feather", "fluffy_tail"],
        "palette": {
            "main": "#e26828",
            "dark": "#ad3818",
            "hi": "#f5d068",
            "flame": "#e26828",
            "horn": "#f5d068",
            "inner": "#6e2210",
        },
        "preview": True,
        "target_z": 0.46,
        "ortho_scale": 1.56,
    },
    {
        "id": "porygonjoe",
        "title": "Porygonjoe",
        "body_type": "porygon",
        "body_r": 0.22,
        "body_h": 0.40,
        "head_s": (0.84, 0.82, 0.82),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "features": [],
        "palette": {
            "main": "#e0557c",
            "dark": "#3ac4d8",
            "hi": "#6ae0ee",
            "horn": "#3ac4d8",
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
        "head_s": (0.86, 0.84, 0.84),
        "cowl_main": "main",
        "cowl_accent": "hi",
        "features": ["shell_spiral", "tentacles"],
        "palette": {
            "main": "#50b0e6",
            "dark": "#a88a5e",
            "hi": "#e2d6b6",
            "horn": "#f2ead4",
        },
        "preview": True,
        "target_z": 0.44,
        "ortho_scale": 1.56,
    },
    {
        "id": "omastarjoe",
        "title": "Omastarjoe",
        "body_type": "aquatic",
        "body_r": 0.24,
        "body_h": 0.44,
        "head_c": (0.0, -0.20, 0.50),
        "head_s": (0.82, 0.80, 0.80),
        "cowl_main": "main",
        "cowl_accent": "hi",
        "features": ["shell_spiral", "tentacles", "horn", "dorsal_spikes"],
        "palette": {
            "main": "#50b0e6",
            "dark": "#a88a5e",
            "hi": "#e2d6b6",
            "horn": "#f6f0dc",
        },
        "preview": True,
        "target_z": 0.50,
        "ortho_scale": 1.78,
    },
    {
        "id": "kabutojoe",
        "title": "Kabutojoe",
        "body_type": "quadruped",
        "body_profile": "quad_shell",
        "face_mode": "flush",
        "body_r": 0.26,
        "body_h": 0.34,
        "head_c": (0.0, -0.24, 0.24),
        "head_s": (0.74, 0.72, 0.72),
        "cowl_main": "dark",
        "cowl_accent": "main",
        "features": ["shell_back", "belly_plates", "no_tail"],
        "palette": {
            "main": "#9e6632",
            "dark": "#261a14",
            "hi": "#e8c454",
            "horn": "#3b281c",
        },
        "preview": True,
        "target_z": 0.24,
        "ortho_scale": 1.16,
    },
    {
        "id": "kabutopsjoe",
        "title": "Kabutopsjoe",
        "body_type": "biped",
        "body_profile": "kabutops",
        "body_r": 0.24,
        "body_h": 0.56,
        "head_c": (0.0, -0.06, 0.94),
        "head_s": (0.76, 0.74, 0.74),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "features": ["arms_scythe", "crown_fin", "shell_back", "tail_spike"],
        "palette": {
            "main": "#9d6836",
            "dark": "#38251a",
            "hi": "#d6be96",
            "horn": "#f3edd8",
        },
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 1.72,
    },
    {
        "id": "aerodactyljoe",
        "title": "Aerodactyljoe",
        "body_type": "avian",
        "body_profile": "avian_pterosaur",
        "body_r": 0.25,
        "body_h": 0.50,
        "head_c": (0.0, -0.14, 0.74),
        "head_s": (0.76, 0.74, 0.74),
        "features": ["wings_dragon", "twin_horns", "crest_feather", "tail_spike"],
        "palette": {
            "main": "#9d92ab",
            "dark": "#766b84",
            "wing": "#78488c",
            "hi": "#b4a6c4",
            "horn": "#ece6dc",
        },
        "preview": True,
        "target_z": 0.54,
        "ortho_scale": 2.28,
    },
    {
        "id": "snorlaxjoe",
        "title": "Snorlaxjoe",
        "body_type": "snorlax",
        "body_r": 0.36,
        "body_h": 0.58,
        "head_c": (0.0, -0.10, 0.86),
        "head_s": (0.80, 0.78, 0.78),
        "features": ["short_bear_ears"],
        "palette": {
            "main": "#2c5b6e",
            "dark": "#1a3c4a",
            "hi": "#f5ecd4",
            "horn": "#f5ecd4",
            "inner": "#1a3c4a",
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
        "body_profile": "avian_regal",
        "body_r": 0.25,
        "body_h": 0.52,
        "head_c": (0.0, -0.05, 0.84),
        "head_s": (0.76, 0.74, 0.74),
        "features": ["ice_crest", "neck_frill", "wings_bird", "ribbon_tail"],
        "palette": {
            "main": "#58a6e8",
            "dark": "#2464b0",
            "hi": "#e4f4ff",
            "wing": "#9ad4ff",
            "horn": "#9ad4ff",
        },
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 2.10,
    },
    {
        "id": "zapdosjoe",
        "title": "Zapdosjoe",
        "body_type": "avian",
        "body_profile": "avian_regal",
        "body_r": 0.25,
        "body_h": 0.52,
        "head_c": (0.0, -0.05, 0.84),
        "head_s": (0.76, 0.74, 0.74),
        "features": ["spiky_wings", "electric_spikes", "crest_feather", "tail_spike"],
        "palette": {
            "main": "#f6cf33",
            "dark": "#1c1e26",
            "hi": "#fde868",
            "spark": "#fef08a",
            "wing": "#f6cf33",
            "horn": "#d99b16",
        },
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 2.15,
    },
    {
        "id": "moltresjoe",
        "title": "Moltresjoe",
        "body_type": "avian",
        "body_profile": "avian_regal",
        "body_r": 0.25,
        "body_h": 0.52,
        "head_c": (0.0, -0.05, 0.84),
        "head_s": (0.76, 0.74, 0.74),
        "features": ["wings_flame", "flames", "crest_feather", "tail_flame"],
        "palette": {
            "main": "#f2b938",
            "dark": "#c4421e",
            "hi": "#f7cf46",
            "flame": "#df4620",
            "flame_in": "#f7b838",
            "horn": "#d97724",
        },
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 2.15,
    },
    {
        "id": "dratinijoe",
        "title": "Dratinijoe",
        "body_type": "serpent",
        "body_r": 0.20,
        "body_h": 0.44,
        "head_c": (0.0, -0.08, 0.72),
        "head_s": (0.86, 0.84, 0.84),
        "features": ["belly_plates", "ears_fin"],
        "palette": {
            "main": "#6888d4",
            "dark": "#3d5ca8",
            "hi": "#f5f7fa",
            "horn": "#f5f7fa",
        },
        "preview": True,
        "target_z": 0.50,
        "ortho_scale": 1.56,
    },
    {
        "id": "dragonairjoe",
        "title": "Dragonairjoe",
        "body_type": "serpent",
        "body_r": 0.23,
        "body_h": 0.56,
        "head_c": (0.0, -0.08, 0.86),
        "head_s": (0.76, 0.74, 0.74),
        "features": ["ears_fin", "horn", "dragonair_pearls", "belly_plates"],
        "palette": {
            "main": "#528cd8",
            "dark": "#25589e",
            "hi": "#f5f8ff",
            "horn": "#f5f8ff",
            "orb": "#2b6ed8",
        },
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 1.72,
    },
    {
        "id": "mewjoe",
        "title": "Mewjoe",
        "body_type": "floating",
        "body_r": 0.18,
        "body_h": 0.36,
        "head_c": (0.0, -0.08, 0.70),
        "head_s": (0.86, 0.84, 0.84),
        "features": ["mew_pose", "ears_cat", "tail_long"],
        "palette": {
            "main": "#f5a6c2",
            "dark": "#d47c9c",
            "hi": "#fce4ee",
            "inner": "#c46888",
            "horn": "#fce4ee",
        },
        "preview": True,
        "target_z": 0.54,
        "ortho_scale": 1.58,
    },
]


def main() -> None:
    for spec in SPECS:
        build_late_creature(spec)
    print(f"Built {len(SPECS)} Gen 1 Batch 6 creatures cleanly.")


if __name__ == "__main__":
    main()
