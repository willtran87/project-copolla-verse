"""Build and export Batch 5 of Gen 1 Copollamon (#104-#125) via `blender.gen1_archetypes`.

Creatures (20):
  1.  cubonejoe     (#104 Cubone)
  2.  marowakjoe    (#105 Marowak)
  3.  hitmonleejoe  (#106 Hitmonlee)
  4.  hitmonchanjoe (#107 Hitmonchan)
  5.  lickitungjoe  (#108 Lickitung)
  6.  koffingjoe    (#109 Koffing)
  7.  weezingjoe    (#110 Weezing)
  8.  rhyhornjoe    (#111 Rhyhorn)
  9.  chanseyjoe    (#113 Chansey)
  10. tangelajoe    (#114 Tangela)
  11. kangaskhanjoe (#115 Kangaskhan)
  12. horseajoe     (#116 Horsea)
  13. seadrajoe     (#117 Seadra)
  14. goldeenjoe    (#118 Goldeen)
  15. seakingjoe    (#119 Seaking)
  16. staryujoe     (#120 Staryu)
  17. starmiejoe    (#121 Starmie)
  18. mrmimejoe     (#122 Mr. Mime)
  19. jynxjoe       (#124 Jynx)
  20. electabuzzjoe (#125 Electabuzz)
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
from blender.gen1_custom_late_v23_b5 import V23_B5_BUILDERS  # noqa: E402

# gen1_archetypes passes raw 3-tuples to core.Part.plate, which expects Vectors.
_orig_plate = core.Part.plate


def _plate_compat(self, pts, vec, pal, pal_back=None):
    return _orig_plate(self, [Vector(p) for p in pts], vec, pal, pal_back)


core.Part.plate = _plate_compat

SPECS: list[dict] = [
    {
        "id": "cubonejoe",
        "title": "Cubonejoe",
        "body_type": "biped",
        "body_profile": "biped_small",
        "body_r": 0.21,
        "body_h": 0.38,
        "head_s": (0.88, 0.86, 0.86),
        "features": ["skull_helmet", "belly_plates", "bone_club", "tail_long"],
        "palette": {
            "main": "#c99559",
            "dark": "#8b5c2e",
            "hi": "#f4ede0",
            "horn": "#f7f2e8",
            "skull": "#f5efe4",
        },
        "cowl_main": "skull",
        "cowl_accent": "horn",
        "cowl_extra": 0.032,
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.40,
        "face_ortho": 0.50,
    },
    {
        "id": "marowakjoe",
        "title": "Marowakjoe",
        "body_type": "biped",
        "body_profile": "biped_lean",
        "body_r": 0.23,
        "body_h": 0.46,
        "head_c": (0.0, -0.05, 0.82),
        "head_s": (0.78, 0.76, 0.78),
        "features": ["skull_helmet", "belly_plates", "bone_club", "tail_long"],
        "palette": {
            "main": "#b07a46",
            "dark": "#6d4521",
            "hi": "#f3ecd8",
            "horn": "#faf6ed",
            "skull": "#f5efe4",
        },
        "cowl_main": "skull",
        "cowl_accent": "horn",
        "cowl_extra": 0.034,
        "preview": True,
        "target_z": 0.50,
        "ortho_scale": 1.50,
        "face_ortho": 0.50,
    },
    {
        "id": "hitmonleejoe",
        "title": "Hitmonleejoe",
        "body_type": "humanoid",
        "face_mode": "flush",
        "body_r": 0.21,
        "body_h": 0.50,
        "head_c": (0.0, -0.05, 0.84),
        "head_s": (0.78, 0.76, 0.76),
        "features": ["spring_limbs", "no_tail"],
        "palette": {
            "main": "#c99870",
            "dark": "#6d4528",
            "hi": "#ded0aa",
            "horn": "#ede0c8",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.56,
    },
    {
        "id": "hitmonchanjoe",
        "title": "Hitmonchanjoe",
        "body_type": "humanoid",
        "body_r": 0.22,
        "body_h": 0.50,
        "head_c": (0.0, -0.05, 0.86),
        "head_s": (0.78, 0.76, 0.76),
        "features": ["arms_boxing", "hitmonchan_crest", "no_tail"],
        "palette": {
            "main": "#947092",
            "dark": "#d92b2b",
            "hi": "#e4be9a",
            "horn": "#e4be9a",
            "tights": "#3c3048",
            "tunic": "#eab2cf",
        },
        "cowl_main": "horn",
        "cowl_accent": "main",
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.56,
    },
    {
        "id": "lickitungjoe",
        "title": "Lickitungjoe",
        "body_type": "biped",
        "body_profile": "biped_puff",
        "face_mode": "sculpted",
        "body_r": 0.29,
        "body_h": 0.44,
        "head_c": (0.0, -0.05, 0.68),
        "head_s": (0.84, 0.82, 0.82),
        "features": ["belly_plates", "long_tongue", "tail_long"],
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.74,
        "face_ortho": 0.65,
        "palette": {
            "main": "#f28ca8",
            "dark": "#c95d7b",
            "hi": "#f7e3b5",
            "horn": "#f5ebd6",
            "tongue": "#eb5e88",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "koffingjoe",
        "title": "Koffingjoe",
        "body_type": "floating",
        "face_mode": "flush",
        "body_r": 0.25,
        "features": ["orb_body", "gas_mine", "gas_halo"],
        "palette": {
            "main": "#8f5fa8",
            "dark": "#56326b",
            "hi": "#c4ab58",
            "horn": "#d6ca88",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.50,
    },
    {
        "id": "weezingjoe",
        "title": "Weezingjoe",
        "body_type": "floating",
        "face_mode": "flush",
        "body_r": 0.26,
        "features": ["orb_body", "gas_mine", "twin_mine", "gas_halo"],
        "palette": {
            "main": "#8b549e",
            "dark": "#4f2a61",
            "hi": "#cbb24a",
            "horn": "#d9ca7a",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.65,
    },
    {
        "id": "rhyhornjoe",
        "title": "Rhyhornjoe",
        "body_type": "quadruped",
        "body_profile": "quad_heavy",
        "body_r": 0.26,
        "head_c": (0.0, -0.28, 0.52),
        "head_s": (0.80, 0.78, 0.78),
        "features": ["horn", "armor_rhino", "dorsal_spikes", "tail_spike"],
        "palette": {
            "main": "#8893a0",
            "dark": "#545c66",
            "hi": "#aeb7c2",
            "horn": "#efe8d5",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.36,
        "ortho_scale": 1.68,
    },
    {
        "id": "chanseyjoe",
        "title": "Chanseyjoe",
        "body_type": "biped",
        "body_profile": "biped_puff",
        "face_mode": "flush",
        "body_r": 0.34,
        "body_h": 0.48,
        "head_c": (0.0, -0.04, 0.56),
        "head_s": (0.84, 0.82, 0.84),
        "features": ["egg_pouch", "ears_fin"],
        "palette": {
            "main": "#f7b2c4",
            "dark": "#d97a96",
            "hi": "#faf0e6",
            "horn": "#fce4ec",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.56,
    },
    {
        "id": "tangelajoe",
        "title": "Tangelajoe",
        "body_type": "tangela",
        "face_mode": "flush",
        "body_r": 0.25,
        "body_h": 0.44,
        "features": [],
        "palette": {
            "main": "#3868b8",
            "dark": "#14161e",
            "hi": "#568ae0",
            "horn": "#f2f2f2",
            "shoe": "#e24636",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.44,
        "ortho_scale": 1.45,
    },
    {
        "id": "kangaskhanjoe",
        "title": "Kangaskhanjoe",
        "body_type": "biped",
        "body_profile": "biped_kaiju",
        "body_r": 0.32,
        "body_h": 0.60,
        "head_c": (0.0, -0.06, 0.95),
        "head_s": (0.76, 0.74, 0.74),
        "features": ["belly_plates", "baby_pouch", "short_bear_ears", "dorsal_spikes", "tail_long", "arms_claw"],
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 1.78,
        "face_ortho": 0.88,
        "palette": {
            "main": "#a3764e",
            "dark": "#5e4028",
            "hi": "#f0dfc2",
            "cream": "#f0dfc2",
            "horn": "#f5eedc",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "horseajoe",
        "title": "Horseajoe",
        "body_type": "seahorse",
        "body_r": 0.20,
        "head_s": (0.86, 0.84, 0.84),
        "features": ["belly_plates", "ears_fin"],
        "palette": {
            "main": "#4fb4e8",
            "dark": "#2673a8",
            "hi": "#f7e3a1",
            "horn": "#fcf2cf",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
        "preview": True,
        "target_z": 0.46,
        "ortho_scale": 1.45,
    },
    {
        "id": "seadrajoe",
        "title": "Seadrajoe",
        "body_type": "seahorse",
        "body_r": 0.23,
        "head_s": (0.82, 0.80, 0.80),
        "features": ["dorsal_spikes", "crown_fin", "ears_fin"],
        "palette": {
            "main": "#4294d8",
            "dark": "#245ca0",
            "hi": "#e6dcb6",
            "horn": "#e6dcb6",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.52,
    },
    {
        "id": "goldeenjoe",
        "title": "Goldeenjoe",
        "body_type": "fish",
        "body_r": 0.21,
        "head_s": (0.86, 0.84, 0.84),
        "features": ["horn"],
        "palette": {
            "main": "#f7f8fa",
            "dark": "#eb642b",
            "hi": "#f2884b",
            "horn": "#faf7f0",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.46,
        "ortho_scale": 1.50,
    },
    {
        "id": "seakingjoe",
        "title": "Seakingjoe",
        "body_type": "fish",
        "body_r": 0.24,
        "head_s": (0.82, 0.80, 0.80),
        "features": ["horn", "crown_fin"],
        "palette": {
            "main": "#e85c24",
            "dark": "#1e1e24",
            "hi": "#f7f8fa",
            "horn": "#f5efe0",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.55,
    },
    {
        "id": "staryujoe",
        "title": "Staryujoe",
        "body_type": "starfish",
        "face_mode": "flush",
        "body_r": 0.21,
        "head_c": (0.0, -0.08, 0.38),
        "features": [],
        "palette": {
            "main": "#cfa054",
            "dark": "#bd2438",
            "hi": "#e2bc68",
            "horn": "#edd89a",
            "gem": "#bd2438",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.45,
        "face_ortho": 0.48,
    },
    {
        "id": "starmiejoe",
        "title": "Starmiejoe",
        "body_type": "starfish",
        "face_mode": "flush",
        "body_r": 0.23,
        "head_c": (0.0, -0.08, 0.38),
        "features": ["double_star"],
        "palette": {
            "main": "#6a3ba8",
            "dark": "#c4243e",
            "hi": "#e0b444",
            "horn": "#ebd07c",
            "gem": "#c4243e",
            "layer2": "#542a8c",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.45,
        "face_ortho": 0.50,
    },
    {
        "id": "mrmimejoe",
        "title": "Mrmimejoe",
        "body_type": "humanoid",
        "body_r": 0.21,
        "body_h": 0.45,
        "head_s": (0.82, 0.80, 0.80),
        "features": ["mime_suit", "belly_plates"],
        "palette": {
            "main": "#f7d4df",
            "dark": "#264478",
            "hi": "#f8f9fc",
            "horn": "#e45276",
        },
        "cowl_main": "main",
        "cowl_accent": "horn",
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.56,
    },
    {
        "id": "jynxjoe",
        "title": "Jynxjoe",
        "body_type": "humanoid",
        "body_r": 0.24,
        "body_h": 0.48,
        "head_c": (0.0, -0.05, 0.84),
        "head_s": (0.80, 0.78, 0.78),
        "features": ["jynx_gown"],
        "palette": {
            "main": "#d63648",
            "dark": "#5a3882",
            "hi": "#f4d248",
            "horn": "#f7e68a",
            "hair": "#f4d248",
        },
        "cowl_main": "dark",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.50,
        "ortho_scale": 1.62,
    },
    {
        "id": "electabuzzjoe",
        "title": "Electabuzzjoe",
        "body_type": "biped",
        "body_profile": "biped_kaiju",
        "body_r": 0.26,
        "body_h": 0.54,
        "head_c": (0.0, -0.05, 0.86),
        "head_s": (0.78, 0.76, 0.76),
        "features": ["tiger_stripes", "antennae", "electric_spikes", "tail_long", "belly_plates"],
        "palette": {
            "main": "#eab824",
            "dark": "#1f1d24",
            "hi": "#deb032",
            "spark": "#fde047",
            "horn": "#ede8d8",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
        "preview": True,
        "target_z": 0.54,
        "ortho_scale": 1.66,
    },
]


def main() -> None:
    for spec in SPECS:
        builder = V23_B5_BUILDERS.get(spec["id"])
        if builder is not None:
            builder(spec)
        else:
            build_late_creature(spec)


if __name__ == "__main__":
    main()
