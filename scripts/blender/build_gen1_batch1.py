"""Build and export 20 Gen 1 Copollamon creatures (Batch 1: #002-#034) in Blender 5.1.

Every creature is built via `blender.gen1_archetypes.build_gen1_creature(spec)` with:
- Joe's exact 512px face texture facing -Y
- Kanto species palette, cowl, body_type, and distinctive features
- Grounded Z=0 placement, 8-bone armature, and 4 baked NLA clips (Idle, Walk, Attack, Hit)
"""

from __future__ import annotations

import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender.gen1_archetypes import build_gen1_creature  # noqa: E402


SPECS = [
    # 1. #002 Ivysaur
    {
        "id": "ivysaurjoe",
        "title": "Ivysaurjoe",
        "body_type": "quadruped",
        "body_r": 0.24,
        "body_h": 0.38,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#4eb3a2",
            "dark": "#2a7560",
            "hi": "#f0a3bc",
            "leaf": "#e85d8e",
            "horn": "#f5f0e0",
            "inner": "#245c52",
        },
        "features": ["flower_back", "bulb_back", "ears_round", "dorsal_spikes"],
    },
    # 2. #005 Charmeleon
    {
        "id": "charmeleonjoe",
        "title": "Charmeleonjoe",
        "body_type": "biped",
        "body_r": 0.22,
        "body_h": 0.44,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#d83828",
            "dark": "#9c221a",
            "hi": "#f3deb0",
            "horn": "#f7f2dc",
            "flame": "#ff7a18",
        },
        "features": ["horn", "belly_plates", "tail_flame", "arms_claw"],
    },
    # 3. #008 Wartortle
    {
        "id": "wartortlejoe",
        "title": "Wartortlejoe",
        "body_type": "biped",
        "body_r": 0.23,
        "body_h": 0.42,
        "cowl_main": "main",
        "cowl_accent": "hi",
        "palette": {
            "main": "#4e8cd6",
            "dark": "#8b5632",
            "hi": "#f0ead8",
            "horn": "#f5f0e0",
            "inner": "#3668a8",
        },
        "features": ["shell_back", "belly_plates", "ears_fin", "fluffy_tail", "arms_claw"],
    },
    # 4. #010 Caterpie
    {
        "id": "caterpiejoe",
        "title": "Caterpiejoe",
        "body_type": "caterpillar",
        "body_r": 0.22,
        "body_h": 0.40,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#4eb84c",
            "dark": "#2f7d30",
            "hi": "#f2d852",
            "horn": "#f2d852",
            "flame": "#d9382e",
        },
        "features": ["horn", "belly_plates"],
    },
    # 5. #011 Metapod
    {
        "id": "metapodjoe",
        "title": "Metapodjoe",
        "body_type": "cocoon",
        "body_r": 0.22,
        "body_h": 0.50,
        "head_c": (0.0, -0.08, 0.58),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#56b847",
            "dark": "#2f7d2d",
            "hi": "#8be068",
            "horn": "#6ed058",
        },
        "features": ["dorsal_spikes"],
    },
    # 6. #012 Butterfree
    {
        "id": "butterfreejoe",
        "title": "Butterfreejoe",
        "body_type": "insect",
        "body_r": 0.20,
        "body_h": 0.40,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#4b458c",
            "dark": "#242048",
            "hi": "#8c84cc",
            "wing": "#f7f8fc",
            "horn": "#b8c8f0",
        },
        "features": ["wings_butterfly", "antennae"],
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.65,
        "face_ortho": 0.50,
    },
    # 7. #014 Kakuna
    {
        "id": "kakunajoe",
        "title": "Kakunajoe",
        "body_type": "cocoon",
        "body_r": 0.21,
        "body_h": 0.50,
        "head_c": (0.0, -0.08, 0.58),
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#e8c442",
            "dark": "#8c6618",
            "hi": "#f5de7a",
            "horn": "#f2e5a8",
        },
        "features": ["tail_spike", "dorsal_spikes"],
    },
    # 8. #015 Beedrill
    {
        "id": "beedrilljoe",
        "title": "Beedrilljoe",
        "body_type": "insect",
        "body_r": 0.20,
        "body_h": 0.42,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#f0c428",
            "dark": "#252329",
            "hi": "#ffe36e",
            "wing": "#e4f2fa",
            "horn": "#f5f2e6",
        },
        "features": ["wasp_body", "arms_lance", "antennae", "tail_spike"],
    },
    # 9. #019 Rattata
    {
        "id": "rattatajoe",
        "title": "Rattatajoe",
        "body_type": "quadruped",
        "body_r": 0.20,
        "body_h": 0.34,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#8f5ca8",
            "dark": "#5c3675",
            "hi": "#f2e5c6",
            "horn": "#f5f0e0",
            "inner": "#d88ca8",
        },
        "features": ["ears_round", "whiskers", "belly_plates", "tail_curly"],
    },
    # 10. #020 Raticate
    {
        "id": "raticatejoe",
        "title": "Raticatejoe",
        "body_type": "quadruped",
        "body_r": 0.25,
        "body_h": 0.40,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#c99452",
            "dark": "#8c5e2a",
            "hi": "#f2dfb4",
            "horn": "#f7f0dc",
            "inner": "#c97b6e",
        },
        "features": ["ears_round", "whiskers", "belly_plates", "tail_long"],
    },
    # 11. #021 Spearow
    {
        "id": "spearowjoe",
        "title": "Spearowjoe",
        "body_type": "avian",
        "body_r": 0.20,
        "body_h": 0.38,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#964b2c",
            "dark": "#612c1a",
            "hi": "#ebd4a7",
            "wing": "#b85038",
            "horn": "#e3a668",
        },
        "features": ["crest_feather", "wings_bird", "tail_fin"],
    },
    # 12. #022 Fearow
    {
        "id": "fearowjoe",
        "title": "Fearowjoe",
        "body_type": "avian",
        "body_r": 0.26,
        "body_h": 0.48,
        "head_c": (0.0, -0.06, 0.84),
        "cowl_main": "main",
        "cowl_accent": "hi",
        "palette": {
            "main": "#6e4730",
            "dark": "#c4322b",
            "hi": "#d9bd8c",
            "wing": "#d9bd8c",
            "horn": "#d99b52",
        },
        "features": ["crest_feather", "wings_bird", "tail_fin"],
    },
    # 13. #023 Ekans
    {
        "id": "ekansjoe",
        "title": "Ekansjoe",
        "body_type": "serpent",
        "body_r": 0.21,
        "body_h": 0.42,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#8e54a2",
            "dark": "#e8c63a",
            "hi": "#ebd15c",
            "horn": "#f5ecd2",
        },
        "features": ["belly_plates"],
    },
    # 14. #024 Arbok
    {
        "id": "arbokjoe",
        "title": "Arbokjoe",
        "body_type": "serpent",
        "body_r": 0.24,
        "body_h": 0.48,
        "cowl_main": "main",
        "cowl_accent": "hi",
        "palette": {
            "main": "#7d4b96",
            "dark": "#3e2252",
            "hi": "#f0cd4a",
            "flame": "#d93434",
            "horn": "#f5f0dc",
        },
        "features": ["cobra_hood", "belly_plates"],
    },
    # 15. #027 Sandshrew
    {
        "id": "sandshrewjoe",
        "title": "Sandshrewjoe",
        "body_type": "biped",
        "body_r": 0.22,
        "body_h": 0.38,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#e2bd5a",
            "dark": "#a88330",
            "hi": "#f5ebc6",
            "horn": "#f5f2e6",
        },
        "features": ["belly_plates", "arms_claw", "tail_long"],
    },
    # 16. #028 Sandslash
    {
        "id": "sandslashjoe",
        "title": "Sandslashjoe",
        "body_type": "biped",
        "body_r": 0.24,
        "body_h": 0.44,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#ebd154",
            "dark": "#8f4a24",
            "hi": "#f7efd0",
            "horn": "#f5f0e0",
        },
        "features": ["dorsal_spikes", "belly_plates", "arms_claw", "tail_spike"],
    },
    # 17. #029 Nidoran♀
    {
        "id": "nidoranfjoe",
        "title": "Nidoranfjoe",
        "body_type": "quadruped",
        "body_r": 0.19,
        "body_h": 0.32,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#9dc4e4",
            "dark": "#608cb3",
            "hi": "#dbeefa",
            "horn": "#f5f2e8",
            "inner": "#547aa0",
        },
        "features": ["ears_tall", "whiskers", "dorsal_spikes"],
    },
    # 18. #030 Nidorina
    {
        "id": "nidorinajoe",
        "title": "Nidorinajoe",
        "body_type": "biped",
        "body_r": 0.22,
        "body_h": 0.40,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#78b4d8",
            "dark": "#3f7399",
            "hi": "#cce6f4",
            "horn": "#f2eee0",
            "inner": "#486b8a",
        },
        "features": ["ears_tall", "dorsal_spikes", "belly_plates", "arms_claw"],
    },
    # 19. #031 Nidoqueen
    {
        "id": "nidoqueenjoe",
        "title": "Nidoqueenjoe",
        "body_type": "biped",
        "body_r": 0.27,
        "body_h": 0.48,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#3d8cb8",
            "dark": "#265c7d",
            "hi": "#f2e2b8",
            "horn": "#f5f0dc",
            "inner": "#42688c",
        },
        "features": ["horn", "ears_tall", "belly_plates", "dorsal_spikes", "tail_long", "arms_claw"],
    },
    # 20. #034 Nidoking
    {
        "id": "nidokingjoe",
        "title": "Nidokingjoe",
        "body_type": "biped",
        "body_r": 0.28,
        "body_h": 0.50,
        "cowl_main": "main",
        "cowl_accent": "dark",
        "palette": {
            "main": "#7e449c",
            "dark": "#52256b",
            "hi": "#f2e2b6",
            "horn": "#f7f3e4",
            "inner": "#4c8f8a",
        },
        "features": ["horn", "ears_tall", "belly_plates", "dorsal_spikes", "arms_claw", "tail_long"],
        "preview": True,
        "target_z": 0.52,
        "ortho_scale": 1.60,
        "face_ortho": 0.52,
    },
]


def main() -> None:
    for spec in SPECS:
        build_gen1_creature(spec)
    print(f"Done: built {len(SPECS)} Gen 1 Batch 1 creatures.")


if __name__ == "__main__":
    main()
