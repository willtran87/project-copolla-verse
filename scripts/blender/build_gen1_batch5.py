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
from blender.gen1_archetypes import build_gen1_creature  # noqa: E402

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
        "body_r": 0.21,
        "body_h": 0.38,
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
        "body_r": 0.23,
        "body_h": 0.45,
        "features": ["skull_helmet", "twin_horns", "belly_plates", "bone_club", "tail_long"],
        "palette": {
            "main": "#a87442",
            "dark": "#6d4521",
            "hi": "#f2ebd9",
            "horn": "#faf6ed",
            "skull": "#f5efe4",
        },
        "cowl_main": "skull",
        "cowl_accent": "horn",
        "cowl_extra": 0.034,
    },
    {
        "id": "hitmonleejoe",
        "title": "Hitmonleejoe",
        "body_type": "humanoid",
        "body_r": 0.20,
        "body_h": 0.46,
        "features": ["spring_limbs"],
        "palette": {
            "main": "#c89662",
            "dark": "#6d4528",
            "hi": "#d9b07e",
            "horn": "#ede0c8",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
    },
    {
        "id": "hitmonchanjoe",
        "title": "Hitmonchanjoe",
        "body_type": "humanoid",
        "body_r": 0.21,
        "body_h": 0.45,
        "features": ["arms_boxing", "crest_feather"],
        "palette": {
            "main": "#9e73a8",
            "dark": "#cc2b2b",
            "hi": "#d9b18a",
            "horn": "#f0dec6",
        },
        "cowl_main": "hi",
        "cowl_accent": "hi",
    },
    {
        "id": "lickitungjoe",
        "title": "Lickitungjoe",
        "body_type": "biped",
        "body_r": 0.27,
        "body_h": 0.44,
        "features": ["belly_plates", "long_tongue", "tail_long"],
        "palette": {
            "main": "#f28ca8",
            "dark": "#c95d7b",
            "hi": "#f7e3b5",
            "horn": "#f5ebd6",
            "tongue": "#f07094",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "koffingjoe",
        "title": "Koffingjoe",
        "body_type": "floating",
        "body_r": 0.25,
        "features": ["orb_body", "gas_mine", "gas_halo"],
        "palette": {
            "main": "#8f5fa8",
            "dark": "#56326b",
            "hi": "#c9b565",
            "horn": "#e0d494",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "weezingjoe",
        "title": "Weezingjoe",
        "body_type": "floating",
        "body_r": 0.26,
        "features": ["orb_body", "gas_mine", "twin_mine", "gas_halo"],
        "palette": {
            "main": "#8b549e",
            "dark": "#4f2a61",
            "hi": "#d9c252",
            "horn": "#e6d88a",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "rhyhornjoe",
        "title": "Rhyhornjoe",
        "body_type": "quadruped",
        "body_r": 0.26,
        "features": ["horn", "dorsal_spikes", "tail_spike"],
        "palette": {
            "main": "#7a828c",
            "dark": "#4c5259",
            "hi": "#a6adb8",
            "horn": "#efe8d5",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "chanseyjoe",
        "title": "Chanseyjoe",
        "body_type": "biped",
        "body_r": 0.28,
        "body_h": 0.45,
        "features": ["egg_pouch", "ears_fin"],
        "palette": {
            "main": "#f7b2c4",
            "dark": "#d97a96",
            "hi": "#faeef2",
            "horn": "#fce4ec",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "tangelajoe",
        "title": "Tangelajoe",
        "body_type": "tangela",
        "body_r": 0.25,
        "body_h": 0.44,
        "features": [],
        "palette": {
            "main": "#2b4ea8",
            "dark": "#c93636",
            "hi": "#4b78d6",
            "flame": "#1f3a80",
            "horn": "#f2f2f2",
            "shoe": "#c93636",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
    },
    {
        "id": "kangaskhanjoe",
        "title": "Kangaskhanjoe",
        "body_type": "biped",
        "body_r": 0.28,
        "body_h": 0.52,
        "features": ["belly_plates", "baby_pouch", "short_bear_ears", "dorsal_spikes", "tail_long", "arms_claw"],
        "palette": {
            "main": "#9e734c",
            "dark": "#5e4028",
            "hi": "#efe3c2",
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
        "features": ["belly_plates", "ears_fin"],
        "palette": {
            "main": "#4fb4e8",
            "dark": "#2673a8",
            "hi": "#f7e3a1",
            "horn": "#fcf2cf",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
    },
    {
        "id": "seadrajoe",
        "title": "Seadrajoe",
        "body_type": "seahorse",
        "body_r": 0.23,
        "features": ["dorsal_spikes", "crown_fin"],
        "palette": {
            "main": "#2c64b8",
            "dark": "#183973",
            "hi": "#9be2f5",
            "horn": "#e6f8fc",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
    },
    {
        "id": "goldeenjoe",
        "title": "Goldeenjoe",
        "body_type": "fish",
        "body_r": 0.21,
        "features": ["horn"],
        "palette": {
            "main": "#f7f3eb",
            "dark": "#e86a24",
            "hi": "#f79d42",
            "horn": "#faf7f0",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "seakingjoe",
        "title": "Seakingjoe",
        "body_type": "fish",
        "body_r": 0.24,
        "features": ["horn", "crown_fin"],
        "palette": {
            "main": "#e65c1c",
            "dark": "#1f1d24",
            "hi": "#f5f2eb",
            "horn": "#f7f0dc",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
    {
        "id": "staryujoe",
        "title": "Staryujoe",
        "body_type": "starfish",
        "body_r": 0.21,
        "features": [],
        "palette": {
            "main": "#cfa054",
            "dark": "#cf2136",
            "hi": "#e8c474",
            "horn": "#f5e3aa",
            "gem": "#cf2136",
        },
        "cowl_main": "main",
        "cowl_accent": "hi",
    },
    {
        "id": "starmiejoe",
        "title": "Starmiejoe",
        "body_type": "starfish",
        "body_r": 0.23,
        "features": ["double_star"],
        "palette": {
            "main": "#6a3ba8",
            "dark": "#d6223e",
            "hi": "#f0c446",
            "horn": "#f7de8a",
            "gem": "#d6223e",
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
        "features": ["mime_suit"],
        "palette": {
            "main": "#f4b8cc",
            "dark": "#c82848",
            "hi": "#f8f6fa",
            "horn": "#c82848",
        },
        "cowl_main": "main",
        "cowl_accent": "horn",
    },
    {
        "id": "jynxjoe",
        "title": "Jynxjoe",
        "body_type": "humanoid",
        "body_r": 0.24,
        "body_h": 0.48,
        "features": ["jynx_gown"],
        "palette": {
            "main": "#b82545",
            "dark": "#6b4594",
            "hi": "#f2dc85",
            "horn": "#f7e8a8",
            "hair": "#f5dc78",
        },
        "cowl_main": "dark",
        "cowl_accent": "dark",
    },
    {
        "id": "electabuzzjoe",
        "title": "Electabuzzjoe",
        "body_type": "biped",
        "body_r": 0.23,
        "body_h": 0.46,
        "features": ["tiger_stripes", "antennae", "electric_spikes", "tail_long", "belly_plates"],
        "palette": {
            "main": "#f4d028",
            "dark": "#1f1d24",
            "hi": "#fff08a",
            "horn": "#f5f2e6",
        },
        "cowl_main": "main",
        "cowl_accent": "dark",
    },
]


def main() -> None:
    for spec in SPECS:
        build_gen1_creature(spec)


if __name__ == "__main__":
    main()
