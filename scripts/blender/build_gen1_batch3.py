"""Build and export Gen 1 Copollamon Batch 3 (20 creatures: #056-#080) in Blender 5.1.

Creatures:
  1. mankeyjoe      (#056 Mankey)
  2. primeapejoe    (#057 Primeape)
  3. growlithejoe   (#058 Growlithe)
  4. arcaninejoe    (#059 Arcanine, preview)
  5. poliwagjoe     (#060 Poliwag)
  6. poliwhirljoe   (#061 Poliwhirl)
  7. poliwrathjoe   (#062 Poliwrath)
  8. kadabrajoe     (#064 Kadabra)
  9. machopjoe      (#066 Machop)
 10. machokejoe     (#067 Machoke)
 11. machampjoe     (#068 Machamp, preview)
 12. bellsproutjoe  (#069 Bellsprout)
 13. weepinbelljoe  (#070 Weepinbell)
 14. victreebeljoe  (#071 Victreebel)
 15. tentacooljoe   (#072 Tentacool)
 16. tentacrueljoe  (#073 Tentacruel)
 17. gravelerjoe    (#075 Graveler)
 18. rapidashjoe    (#078 Rapidash)
 19. slowpokejoe    (#079 Slowpoke)
 20. slowbrojoe     (#080 Slowbro)
"""

from __future__ import annotations

import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from mathutils import Vector  # noqa: E402

from blender import core  # noqa: E402
from blender.gen1_archetypes import build_gen1_creature  # noqa: E402

# Work around tuple-to-Vector addition in gen1_archetypes.py -> core.Part.plate locally
_orig_plate = core.Part.plate


def _patched_plate(self, pts, vec, pal, pal_back=None):
    return _orig_plate(self, [Vector(p) for p in pts], vec, pal, pal_back)


core.Part.plate = _patched_plate


SPECS: list[dict] = [
    {
        "id": "mankeyjoe",
        "title": "Mankeyjoe",
        "body_type": "biped",
        "body_r": 0.21,
        "body_h": 0.34,
        "head_c": (0.0, -0.06, 0.68),
        "head_s": (0.95, 0.90, 0.90),
        "cowl_main": "main",
        "cowl_accent": "hi",
        "palette": {
            "main": "#f0dec0",
            "dark": "#7a4f32",
            "hi": "#f8eed8",
            "inner": "#d9847c",
            "horn": "#efe3cf",
        },
        "features": ["ears_tall", "tail_curly"],
    },
    {
        "id": "primeapejoe",
        "title": "Primeapejoe",
        "body_type": "biped",
        "body_r": 0.25,
        "body_h": 0.40,
        "head_c": (0.0, -0.06, 0.72),
        "head_s": (0.96, 0.92, 0.92),
        "cowl_main": "main",
        "cowl_accent": "hi",
        "palette": {
            "main": "#e8d3ae",
            "dark": "#2c2a30",
            "hi": "#f5e8ce",
            "inner": "#d47a74",
            "horn": "#f5e8ce",
        },
        "features": ["ears_tall", "crest_feather", "arms_claw"],
    },
    {
        "id": "growlithejoe",
        "title": "Growlithejoe",
        "body_type": "quadruped",
        "body_r": 0.21,
        "body_h": 0.38,
        "head_c": (0.0, -0.24, 0.54),
        "head_s": (0.94, 0.90, 0.90),
        "cowl_main": "main",
        "cowl_accent": "hi",
        "palette": {
            "main": "#e87828",
            "dark": "#282422",
            "hi": "#f7ebd0",
            "cream": "#f7ebd0",
            "inner": "#d6906a",
            "horn": "#f3e6cc",
        },
        "features": ["ears_round", "neck_frill", "tiger_stripes", "fluffy_tail", "crest_feather"],
    },
    {
        "id": "arcaninejoe",
        "title": "Arcaninejoe",
        "body_type": "quadruped",
        "body_r": 0.28,
        "body_h": 0.48,
        "head_c": (0.0, -0.32, 0.64),
        "head_s": (0.96, 0.92, 0.92),
        "cowl_main": "hi",
        "cowl_accent": "cream",
        "cowl_extra": 0.032,
        "palette": {
            "main": "#ea7424",
            "dark": "#262220",
            "hi": "#faf0d8",
            "cream": "#faf0d8",
            "inner": "#d48b66",
            "horn": "#f3e6cc",
        },
        "features": ["ears_round", "neck_frill", "tiger_stripes", "fluffy_tail", "crest_feather"],
        "preview": True,
        "target_z": 0.48,
        "ortho_scale": 1.65,
        "face_ortho": 0.54,
    },
    {
        "id": "poliwagjoe",
        "title": "Poliwagjoe",
        "body_type": "biped",
        "body_r": 0.24,
        "body_h": 0.36,
        "head_c": (0.0, -0.05, 0.64),
        "head_s": (0.92, 0.88, 0.88),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#2f62d8",
            "dark": "#1f439e",
            "hi": "#f4f7fc",
            "swirl": "#182442",
            "horn": "#6ea8f0",
        },
        "features": ["poliwag_swirl", "no_arms", "tail_fin"],
    },
    {
        "id": "poliwhirljoe",
        "title": "Poliwhirljoe",
        "body_type": "biped",
        "body_r": 0.25,
        "body_h": 0.42,
        "head_c": (0.0, -0.05, 0.72),
        "head_s": (0.94, 0.90, 0.90),
        "cowl_main": "main",
        "cowl_accent": "horn",
        "palette": {
            "main": "#2b6ae0",
            "dark": "#f4f7fc",
            "hi": "#ffffff",
            "glove": "#ffffff",
            "swirl": "#1a2540",
            "horn": "#1c48a8",
        },
        "features": ["poliwag_swirl", "arms_boxing"],
    },
    {
        "id": "poliwrathjoe",
        "title": "Poliwrathjoe",
        "body_type": "biped",
        "body_r": 0.30,
        "body_h": 0.48,
        "head_c": (0.0, -0.06, 0.78),
        "head_s": (0.98, 0.92, 0.92),
        "cowl_main": "main",
        "cowl_accent": "horn",
        "palette": {
            "main": "#1f48b5",
            "dark": "#f5f7fc",
            "hi": "#ffffff",
            "glove": "#ffffff",
            "swirl": "#141d38",
            "horn": "#153282",
        },
        "features": ["poliwag_swirl", "arms_boxing"],
    },
    {
        "id": "kadabrajoe",
        "title": "Kadabrajoe",
        "body_type": "biped",
        "body_r": 0.20,
        "body_h": 0.44,
        "head_c": (0.0, -0.05, 0.76),
        "head_s": (0.92, 0.88, 0.90),
        "cowl_main": "main",
        "cowl_accent": "main",
        "palette": {
            "main": "#e8c238",
            "dark": "#7d4f28",
            "armor": "#7d4f28",
            "hi": "#7d4f28",
            "spoon": "#cfd8e3",
            "inner": "#9c6635",
            "horn": "#f0d56e",
        },
        "features": ["ears_tall", "whiskers", "arms_spoon", "tail_long", "belly_plates"],
    },
    {
        "id": "machopjoe",
        "title": "Machopjoe",
        "body_type": "biped",
        "body_r": 0.21,
        "body_h": 0.40,
        "head_c": (0.0, -0.05, 0.74),
        "head_s": (0.92, 0.88, 0.90),
        "cowl_main": "main",
        "cowl_accent": "main",
        "palette": {
            "main": "#7d96a8",
            "dark": "#8b6d46",
            "hi": "#b59d70",
            "horn": "#d9c8a8",
        },
        "features": ["crown_fin", "dorsal_spikes", "tail_long"],
    },
    {
        "id": "machokejoe",
        "title": "Machokejoe",
        "body_type": "biped",
        "body_r": 0.26,
        "body_h": 0.48,
        "head_c": (0.0, -0.05, 0.80),
        "head_s": (0.96, 0.90, 0.92),
        "cowl_main": "main",
        "cowl_accent": "main",
        "palette": {
            "main": "#6e83a6",
            "dark": "#2c2e38",
            "hi": "#eab832",
            "stripe": "#c93b3b",
            "horn": "#e2d8c0",
        },
        "features": ["crown_fin", "belly_plates", "arms_claw"],
    },
    {
        "id": "machampjoe",
        "title": "Machampjoe",
        "body_type": "humanoid",
        "body_r": 0.30,
        "body_h": 0.54,
        "head_c": (0.0, -0.05, 0.86),
        "head_s": (0.98, 0.92, 0.92),
        "cowl_main": "main",
        "cowl_accent": "main",
        "palette": {
            "main": "#647c9e",
            "dark": "#2a303d",
            "hi": "#f0c035",
            "horn": "#e8ddc5",
        },
        "features": ["arms_four", "crown_fin", "belly_plates"],
        "preview": True,
        "target_z": 0.56,
        "ortho_scale": 1.75,
        "face_ortho": 0.54,
    },
    {
        "id": "bellsproutjoe",
        "title": "Bellsproutjoe",
        "body_type": "pitcher",
        "body_r": 0.13,
        "body_h": 0.42,
        "head_c": (0.0, -0.05, 0.68),
        "head_s": (0.92, 0.90, 0.92),
        "cowl_main": "hi",
        "cowl_accent": "dark",
        "palette": {
            "main": "#8f6b3e",
            "dark": "#2e7d32",
            "hi": "#f0cc3c",
            "wing": "#4cb050",
            "leaf": "#4cb050",
            "horn": "#755630",
        },
        "features": ["crown_fin"],
    },
    {
        "id": "weepinbelljoe",
        "title": "Weepinbelljoe",
        "body_type": "pitcher",
        "body_r": 0.23,
        "body_h": 0.40,
        "head_c": (0.0, -0.06, 0.66),
        "head_s": (0.94, 0.92, 0.90),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#ebd042",
            "dark": "#2f7a34",
            "hi": "#f5e46c",
            "wing": "#4aa348",
            "leaf": "#4aa348",
        },
        "features": ["pitcher_lid"],
    },
    {
        "id": "victreebeljoe",
        "title": "Victreebeljoe",
        "body_type": "pitcher",
        "body_r": 0.26,
        "body_h": 0.48,
        "head_c": (0.0, -0.08, 0.72),
        "head_s": (0.96, 0.92, 0.92),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#e8c638",
            "dark": "#2e7832",
            "hi": "#72ba4c",
            "leaf": "#4da844",
            "wing": "#4da844",
            "horn": "#9c7a38",
        },
        "features": ["pitcher_lid", "tail_leaf"],
    },
    {
        "id": "tentacooljoe",
        "title": "Tentacooljoe",
        "body_type": "jellyfish",
        "body_r": 0.22,
        "body_h": 0.40,
        "head_c": (0.0, -0.19, 0.56),
        "head_s": (0.92, 0.88, 0.88),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#4ab8e8",
            "dark": "#1c4a8a",
            "hi": "#e52d52",
            "gem": "#e52d52",
            "horn": "#9eddf7",
        },
        "features": [],
    },
    {
        "id": "tentacrueljoe",
        "title": "Tentacrueljoe",
        "body_type": "jellyfish",
        "body_r": 0.29,
        "body_h": 0.48,
        "head_c": (0.0, -0.25, 0.60),
        "head_s": (0.98, 0.92, 0.92),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#2b8fc4",
            "dark": "#184f7a",
            "hi": "#d91e3a",
            "gem": "#d91e3a",
            "horn": "#7ec8eb",
        },
        "features": ["horn"],
    },
    {
        "id": "gravelerjoe",
        "title": "Gravelerjoe",
        "body_type": "biped",
        "body_r": 0.29,
        "body_h": 0.42,
        "head_c": (0.0, -0.10, 0.64),
        "head_s": (0.96, 0.90, 0.88),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#8e867c",
            "dark": "#61594e",
            "hi": "#aba092",
            "horn": "#c2b7a8",
        },
        "features": ["boulder_arms"],
    },
    {
        "id": "rapidashjoe",
        "title": "Rapidashjoe",
        "body_type": "quadruped",
        "body_r": 0.24,
        "body_h": 0.44,
        "head_c": (0.0, -0.29, 0.64),
        "head_s": (0.90, 0.92, 0.90),
        "cowl_main": "main",
        "cowl_accent": "main",
        "palette": {
            "main": "#f7eed6",
            "dark": "#3b3236",
            "hi": "#ffae2b",
            "flame": "#ff4d1a",
            "horn": "#e8d49c",
            "inner": "#d99a78",
        },
        "features": ["horn", "ears_tall", "horse_flame", "tail_flame"],
    },
    {
        "id": "slowpokejoe",
        "title": "Slowpokejoe",
        "body_type": "quadruped",
        "body_r": 0.25,
        "body_h": 0.38,
        "head_c": (0.0, -0.28, 0.50),
        "head_s": (0.98, 0.92, 0.88),
        "cowl_main": "main",
        "cowl_accent": "main",
        "palette": {
            "main": "#f497b4",
            "dark": "#d97896",
            "hi": "#f8eedc",
            "inner": "#e8b8c8",
            "horn": "#f5efe4",
        },
        "features": ["ears_round", "belly_plates", "tail_long"],
    },
    {
        "id": "slowbrojoe",
        "title": "Slowbrojoe",
        "body_type": "biped",
        "body_r": 0.26,
        "body_h": 0.44,
        "head_c": (0.0, -0.06, 0.74),
        "head_s": (0.96, 0.92, 0.90),
        "cowl_main": "main",
        "cowl_accent": "main",
        "palette": {
            "main": "#f096b0",
            "dark": "#7a7882",
            "shell": "#7a7882",
            "hi": "#f5ebd2",
            "inner": "#e6b2c2",
            "horn": "#f2ede2",
        },
        "features": ["ears_round", "belly_plates", "shellder_tail"],
    },
]


def main() -> None:
    for spec in SPECS:
        build_gen1_creature(spec)


if __name__ == "__main__":
    main()
