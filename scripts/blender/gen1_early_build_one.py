"""Build only selected early-dex species:  blender --background --python scripts/blender/gen1_early_build_one.py -- ivysaurjoe charmeleonjoe

Looks up each id in build_gen1_batch1/2/3 SPECS and builds it through the early-dex dispatcher.
"""

from __future__ import annotations

import os
import sys
import time

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
for p in (SCRIPT_DIR, PARENT_DIR):
    if p not in sys.path:
        sys.path.insert(0, p)

import importlib  # noqa: E402

ids = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
specs = {}
for n in (1, 2, 3):
    mod = importlib.import_module(f"build_gen1_batch{n}")
    for s in getattr(mod, "SPECS", None) or getattr(mod, "CREATURES"):
        specs[s["id"]] = s

from blender.gen1_early_dispatch import build_early_creature  # noqa: E402

for cid in ids:
    t0 = time.time()
    build_early_creature(specs[cid])
    print(f"[build_one] {cid} done in {time.time() - t0:.1f}s")
