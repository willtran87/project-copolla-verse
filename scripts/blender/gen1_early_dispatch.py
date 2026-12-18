"""Dispatcher for early-dex (#002-#080, Batches 1-3) Gen 1 creatures.

Each `gen1_early_custom_<slice>.py` module exposes `CUSTOM_BUILDERS: dict[str, callable(spec)]`.
Species without a dedicated builder fall back to `gen1_archetypes.build_gen1_creature`.
"""

from __future__ import annotations

import importlib
import os
import sys
import traceback

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PARENT_DIR = os.path.dirname(SCRIPT_DIR)
if PARENT_DIR not in sys.path:
    sys.path.insert(0, PARENT_DIR)

from blender.gen1_archetypes import build_gen1_creature as _fallback  # noqa: E402

_SLICES = ("b1a", "b1b", "b2a", "b2b", "b3a", "b3b")
_REGISTRY: dict | None = None


def _load() -> dict:
    global _REGISTRY
    if _REGISTRY is not None:
        return _REGISTRY
    reg: dict = {}
    for s in _SLICES:
        name = f"blender.gen1_early_custom_{s}"
        try:
            mod = importlib.import_module(name)
        except ModuleNotFoundError as exc:
            if exc.name == name:
                continue
            raise
        reg.update(getattr(mod, "CUSTOM_BUILDERS", {}))
    _REGISTRY = reg
    return reg


def build_early_creature(spec: dict):
    builder = _load().get(spec.get("id"))
    if builder is not None:
        return builder(spec)
    return _fallback(spec)
