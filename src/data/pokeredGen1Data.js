// Auto-generated from pret/pokered (data/pokemon/base_stats/*.asm, evos_moves.asm, data/moves/moves.asm)
// Do not edit manually; regenerate via gen_pokered_dex.py.

export const POKERED_GEN1_DATA = {
  "bulbajoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 45,
      "atk": 49,
      "def": 49,
      "spAtk": 65,
      "spDef": 65,
      "spd": 45
    },
    "catchRate": 45,
    "baseExp": 64,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "leech_seed",
          "name": "Leech Seed",
          "type": "Grass",
          "power": 0,
          "accuracy": 90,
          "maxPp": 10,
          "category": "status",
          "vfx": "Grass",
          "leechSeed": true
        }
      },
      {
        "level": 13,
        "move": {
          "id": "vine_whip",
          "name": "Vine Whip",
          "type": "Grass",
          "power": 35,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass"
        }
      },
      {
        "level": 20,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 27,
        "move": {
          "id": "razor_leaf",
          "name": "Razor Leaf",
          "type": "Grass",
          "power": 55,
          "accuracy": 95,
          "maxPp": 25,
          "category": "special",
          "vfx": "Grass",
          "highCrit": true
        }
      },
      {
        "level": 34,
        "move": {
          "id": "growth",
          "name": "Growth",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "spAtk": 1,
            "spDef": 1
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 1
          }
        }
      },
      {
        "level": 41,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 48,
        "move": {
          "id": "solarbeam",
          "name": "Solar Beam",
          "type": "Grass",
          "power": 120,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass",
          "charge": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 16,
        "speciesId": "ivysaurjoe"
      }
    ]
  },
  "ivysaurjoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 60,
      "atk": 62,
      "def": 63,
      "spAtk": 80,
      "spDef": 80,
      "spd": 60
    },
    "catchRate": 45,
    "baseExp": 141,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "leech_seed",
        "name": "Leech Seed",
        "type": "Grass",
        "power": 0,
        "accuracy": 90,
        "maxPp": 10,
        "category": "status",
        "vfx": "Grass",
        "leechSeed": true
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "leech_seed",
          "name": "Leech Seed",
          "type": "Grass",
          "power": 0,
          "accuracy": 90,
          "maxPp": 10,
          "category": "status",
          "vfx": "Grass",
          "leechSeed": true
        }
      },
      {
        "level": 13,
        "move": {
          "id": "vine_whip",
          "name": "Vine Whip",
          "type": "Grass",
          "power": 35,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass"
        }
      },
      {
        "level": 22,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 30,
        "move": {
          "id": "razor_leaf",
          "name": "Razor Leaf",
          "type": "Grass",
          "power": 55,
          "accuracy": 95,
          "maxPp": 25,
          "category": "special",
          "vfx": "Grass",
          "highCrit": true
        }
      },
      {
        "level": 38,
        "move": {
          "id": "growth",
          "name": "Growth",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "spAtk": 1,
            "spDef": 1
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 1
          }
        }
      },
      {
        "level": 46,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 54,
        "move": {
          "id": "solarbeam",
          "name": "Solar Beam",
          "type": "Grass",
          "power": 120,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass",
          "charge": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 32,
        "speciesId": "florajoe"
      }
    ]
  },
  "florajoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 80,
      "atk": 82,
      "def": 83,
      "spAtk": 100,
      "spDef": 100,
      "spd": 80
    },
    "catchRate": 45,
    "baseExp": 208,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "leech_seed",
        "name": "Leech Seed",
        "type": "Grass",
        "power": 0,
        "accuracy": 90,
        "maxPp": 10,
        "category": "status",
        "vfx": "Grass",
        "leechSeed": true
      },
      {
        "id": "vine_whip",
        "name": "Vine Whip",
        "type": "Grass",
        "power": 35,
        "accuracy": 100,
        "maxPp": 10,
        "category": "special",
        "vfx": "Grass"
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "leech_seed",
          "name": "Leech Seed",
          "type": "Grass",
          "power": 0,
          "accuracy": 90,
          "maxPp": 10,
          "category": "status",
          "vfx": "Grass",
          "leechSeed": true
        }
      },
      {
        "level": 13,
        "move": {
          "id": "vine_whip",
          "name": "Vine Whip",
          "type": "Grass",
          "power": 35,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass"
        }
      },
      {
        "level": 22,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 30,
        "move": {
          "id": "razor_leaf",
          "name": "Razor Leaf",
          "type": "Grass",
          "power": 55,
          "accuracy": 95,
          "maxPp": 25,
          "category": "special",
          "vfx": "Grass",
          "highCrit": true
        }
      },
      {
        "level": 43,
        "move": {
          "id": "growth",
          "name": "Growth",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "spAtk": 1,
            "spDef": 1
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 1
          }
        }
      },
      {
        "level": 55,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 65,
        "move": {
          "id": "solarbeam",
          "name": "Solar Beam",
          "type": "Grass",
          "power": 120,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass",
          "charge": true
        }
      }
    ],
    "evolutions": []
  },
  "pyrojoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 39,
      "atk": 52,
      "def": 43,
      "spAtk": 50,
      "spDef": 50,
      "spd": 65
    },
    "catchRate": 45,
    "baseExp": 65,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 9,
        "move": {
          "id": "ember",
          "name": "Ember",
          "type": "Fire",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 15,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 22,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 30,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 38,
        "move": {
          "id": "flamethrower",
          "name": "Flamethrower",
          "type": "Fire",
          "power": 95,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 46,
        "move": {
          "id": "fire_spin",
          "name": "Fire Spin",
          "type": "Fire",
          "power": 15,
          "accuracy": 70,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "trap": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 16,
        "speciesId": "charmeleonjoe"
      }
    ]
  },
  "charmeleonjoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 58,
      "atk": 64,
      "def": 58,
      "spAtk": 65,
      "spDef": 65,
      "spd": 80
    },
    "catchRate": 45,
    "baseExp": 142,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 9,
        "move": {
          "id": "ember",
          "name": "Ember",
          "type": "Fire",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 15,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 24,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 33,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 42,
        "move": {
          "id": "flamethrower",
          "name": "Flamethrower",
          "type": "Fire",
          "power": 95,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 56,
        "move": {
          "id": "fire_spin",
          "name": "Fire Spin",
          "type": "Fire",
          "power": 15,
          "accuracy": 70,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "trap": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 36,
        "speciesId": "blazojoe"
      }
    ]
  },
  "blazojoe": {
    "type": "Fire",
    "type2": "Flying",
    "baseStats": {
      "hp": 78,
      "atk": 84,
      "def": 78,
      "spAtk": 85,
      "spDef": 85,
      "spd": 100
    },
    "catchRate": 45,
    "baseExp": 209,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 9,
        "move": {
          "id": "ember",
          "name": "Ember",
          "type": "Fire",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 15,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 24,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 46,
        "move": {
          "id": "flamethrower",
          "name": "Flamethrower",
          "type": "Fire",
          "power": 95,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 55,
        "move": {
          "id": "fire_spin",
          "name": "Fire Spin",
          "type": "Fire",
          "power": 15,
          "accuracy": 70,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "trap": true
        }
      }
    ],
    "evolutions": []
  },
  "aquajoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 44,
      "atk": 48,
      "def": 65,
      "spAtk": 50,
      "spDef": 50,
      "spd": 43
    },
    "catchRate": 45,
    "baseExp": 66,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "bubble",
          "name": "Bubble",
          "type": "Water",
          "power": 20,
          "accuracy": 100,
          "maxPp": 30,
          "category": "special",
          "vfx": "Water",
          "targetStatDrop": {
            "spd": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spd",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 15,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 22,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 28,
        "move": {
          "id": "withdraw",
          "name": "Withdraw",
          "type": "Water",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Water",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "skull_bash",
          "name": "Skull Bash",
          "type": "Normal",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "charge": true
        }
      },
      {
        "level": 42,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 16,
        "speciesId": "wartortlejoe"
      }
    ]
  },
  "wartortlejoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 59,
      "atk": 63,
      "def": 80,
      "spAtk": 65,
      "spDef": 65,
      "spd": 58
    },
    "catchRate": 45,
    "baseExp": 143,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "bubble",
          "name": "Bubble",
          "type": "Water",
          "power": 20,
          "accuracy": 100,
          "maxPp": 30,
          "category": "special",
          "vfx": "Water",
          "targetStatDrop": {
            "spd": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spd",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 15,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 24,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "withdraw",
          "name": "Withdraw",
          "type": "Water",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Water",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 39,
        "move": {
          "id": "skull_bash",
          "name": "Skull Bash",
          "type": "Normal",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "charge": true
        }
      },
      {
        "level": 47,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 36,
        "speciesId": "hydrojoe"
      }
    ]
  },
  "hydrojoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 79,
      "atk": 83,
      "def": 100,
      "spAtk": 85,
      "spDef": 85,
      "spd": 78
    },
    "catchRate": 45,
    "baseExp": 210,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "bubble",
          "name": "Bubble",
          "type": "Water",
          "power": 20,
          "accuracy": 100,
          "maxPp": 30,
          "category": "special",
          "vfx": "Water",
          "targetStatDrop": {
            "spd": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spd",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 15,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 24,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "withdraw",
          "name": "Withdraw",
          "type": "Water",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Water",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 42,
        "move": {
          "id": "skull_bash",
          "name": "Skull Bash",
          "type": "Normal",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "charge": true
        }
      },
      {
        "level": 52,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "caterpiejoe": {
    "type": "Bug",
    "type2": null,
    "baseStats": {
      "hp": 45,
      "atk": 30,
      "def": 35,
      "spAtk": 20,
      "spDef": 20,
      "spd": 45
    },
    "catchRate": 255,
    "baseExp": 53,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "string_shot",
        "name": "String Shot",
        "type": "Bug",
        "power": 0,
        "accuracy": 95,
        "maxPp": 40,
        "category": "status",
        "vfx": "Bug",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1
        }
      }
    ],
    "learnset": [],
    "evolutions": [
      {
        "method": "level",
        "level": 7,
        "speciesId": "metapodjoe"
      }
    ]
  },
  "metapodjoe": {
    "type": "Bug",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 20,
      "def": 55,
      "spAtk": 25,
      "spDef": 25,
      "spd": 30
    },
    "catchRate": 120,
    "baseExp": 72,
    "startMoves": [
      {
        "id": "harden",
        "name": "Harden",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [],
    "evolutions": [
      {
        "method": "level",
        "level": 10,
        "speciesId": "butterfreejoe"
      }
    ]
  },
  "butterfreejoe": {
    "type": "Bug",
    "type2": "Flying",
    "baseStats": {
      "hp": 60,
      "atk": 45,
      "def": 50,
      "spAtk": 80,
      "spDef": 80,
      "spd": 70
    },
    "catchRate": 45,
    "baseExp": 160,
    "startMoves": [
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 12,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 15,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 16,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 17,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 21,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 26,
        "move": {
          "id": "whirlwind",
          "name": "Whirlwind",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 32,
        "move": {
          "id": "psybeam",
          "name": "Psybeam",
          "type": "Psychic",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      }
    ],
    "evolutions": []
  },
  "weedlejoe": {
    "type": "Bug",
    "type2": "Poison",
    "baseStats": {
      "hp": 40,
      "atk": 35,
      "def": 30,
      "spAtk": 20,
      "spDef": 20,
      "spd": 50
    },
    "catchRate": 255,
    "baseExp": 52,
    "startMoves": [
      {
        "id": "poison_sting",
        "name": "Poison Sting",
        "type": "Poison",
        "power": 15,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 0.2
      },
      {
        "id": "string_shot",
        "name": "String Shot",
        "type": "Bug",
        "power": 0,
        "accuracy": 95,
        "maxPp": 40,
        "category": "status",
        "vfx": "Bug",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1
        }
      }
    ],
    "learnset": [],
    "evolutions": [
      {
        "method": "level",
        "level": 7,
        "speciesId": "kakunajoe"
      }
    ]
  },
  "kakunajoe": {
    "type": "Bug",
    "type2": "Poison",
    "baseStats": {
      "hp": 45,
      "atk": 25,
      "def": 50,
      "spAtk": 25,
      "spDef": 25,
      "spd": 35
    },
    "catchRate": 120,
    "baseExp": 71,
    "startMoves": [
      {
        "id": "harden",
        "name": "Harden",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [],
    "evolutions": [
      {
        "method": "level",
        "level": 10,
        "speciesId": "beedrilljoe"
      }
    ]
  },
  "beedrilljoe": {
    "type": "Bug",
    "type2": "Poison",
    "baseStats": {
      "hp": 65,
      "atk": 80,
      "def": 40,
      "spAtk": 45,
      "spDef": 45,
      "spd": 75
    },
    "catchRate": 45,
    "baseExp": 159,
    "startMoves": [
      {
        "id": "fury_attack",
        "name": "Fury Attack",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      }
    ],
    "learnset": [
      {
        "level": 12,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 16,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 20,
        "move": {
          "id": "twineedle",
          "name": "Twineedle",
          "type": "Bug",
          "power": 25,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Bug",
          "multiHit": [
            2,
            2
          ],
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 25,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 30,
        "move": {
          "id": "pin_missile",
          "name": "Pin Missile",
          "type": "Bug",
          "power": 14,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Bug",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 35,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "aerojoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 40,
      "atk": 45,
      "def": 40,
      "spAtk": 35,
      "spDef": 35,
      "spd": 56
    },
    "catchRate": 255,
    "baseExp": 55,
    "startMoves": [
      {
        "id": "gust",
        "name": "Gust",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 5,
        "move": {
          "id": "sand_attack",
          "name": "Sand Attack",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 12,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 19,
        "move": {
          "id": "whirlwind",
          "name": "Whirlwind",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 28,
        "move": {
          "id": "wing_attack",
          "name": "Wing Attack",
          "type": "Flying",
          "power": 35,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "mirror_move",
          "name": "Mirror Move",
          "type": "Flying",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Flying"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 18,
        "speciesId": "pidgeottojoe"
      }
    ]
  },
  "pidgeottojoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 63,
      "atk": 60,
      "def": 55,
      "spAtk": 50,
      "spDef": 50,
      "spd": 71
    },
    "catchRate": 120,
    "baseExp": 113,
    "startMoves": [
      {
        "id": "gust",
        "name": "Gust",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 5,
        "move": {
          "id": "sand_attack",
          "name": "Sand Attack",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 12,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 21,
        "move": {
          "id": "whirlwind",
          "name": "Whirlwind",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 31,
        "move": {
          "id": "wing_attack",
          "name": "Wing Attack",
          "type": "Flying",
          "power": 35,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 40,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 49,
        "move": {
          "id": "mirror_move",
          "name": "Mirror Move",
          "type": "Flying",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Flying"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 36,
        "speciesId": "galejoe"
      }
    ]
  },
  "galejoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 83,
      "atk": 80,
      "def": 75,
      "spAtk": 70,
      "spDef": 70,
      "spd": 91
    },
    "catchRate": 45,
    "baseExp": 172,
    "startMoves": [
      {
        "id": "gust",
        "name": "Gust",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      },
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      }
    ],
    "learnset": [
      {
        "level": 5,
        "move": {
          "id": "sand_attack",
          "name": "Sand Attack",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 12,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 21,
        "move": {
          "id": "whirlwind",
          "name": "Whirlwind",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 31,
        "move": {
          "id": "wing_attack",
          "name": "Wing Attack",
          "type": "Flying",
          "power": 35,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 44,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 54,
        "move": {
          "id": "mirror_move",
          "name": "Mirror Move",
          "type": "Flying",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Flying"
        }
      }
    ],
    "evolutions": []
  },
  "rattatajoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 30,
      "atk": 56,
      "def": 35,
      "spAtk": 25,
      "spDef": 25,
      "spd": 72
    },
    "catchRate": 255,
    "baseExp": 57,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 14,
        "move": {
          "id": "hyper_fang",
          "name": "Hyper Fang",
          "type": "Normal",
          "power": 80,
          "accuracy": 90,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 23,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 34,
        "move": {
          "id": "super_fang",
          "name": "Super Fang",
          "type": "Normal",
          "power": 1,
          "accuracy": 90,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 20,
        "speciesId": "raticatejoe"
      }
    ]
  },
  "raticatejoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 55,
      "atk": 81,
      "def": 60,
      "spAtk": 50,
      "spDef": 50,
      "spd": 97
    },
    "catchRate": 90,
    "baseExp": 116,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 14,
        "move": {
          "id": "hyper_fang",
          "name": "Hyper Fang",
          "type": "Normal",
          "power": 80,
          "accuracy": 90,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 27,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 41,
        "move": {
          "id": "super_fang",
          "name": "Super Fang",
          "type": "Normal",
          "power": 1,
          "accuracy": 90,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "spearowjoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 40,
      "atk": 60,
      "def": 30,
      "spAtk": 31,
      "spDef": 31,
      "spd": 70
    },
    "catchRate": 255,
    "baseExp": 58,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 9,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 15,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 22,
        "move": {
          "id": "mirror_move",
          "name": "Mirror Move",
          "type": "Flying",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Flying"
        }
      },
      {
        "level": 29,
        "move": {
          "id": "drill_peck",
          "name": "Drill Peck",
          "type": "Flying",
          "power": 80,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 20,
        "speciesId": "fearowjoe"
      }
    ]
  },
  "fearowjoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 65,
      "atk": 90,
      "def": 65,
      "spAtk": 61,
      "spDef": 61,
      "spd": 100
    },
    "catchRate": 90,
    "baseExp": 162,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 9,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 15,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 25,
        "move": {
          "id": "mirror_move",
          "name": "Mirror Move",
          "type": "Flying",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Flying"
        }
      },
      {
        "level": 34,
        "move": {
          "id": "drill_peck",
          "name": "Drill Peck",
          "type": "Flying",
          "power": 80,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "ekansjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 35,
      "atk": 60,
      "def": 44,
      "spAtk": 40,
      "spDef": 40,
      "spd": 55
    },
    "catchRate": 255,
    "baseExp": 62,
    "startMoves": [
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 17,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 24,
        "move": {
          "id": "glare",
          "name": "Glare",
          "type": "Normal",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 31,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 38,
        "move": {
          "id": "acid",
          "name": "Acid",
          "type": "Poison",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Poison",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1,
            "chance": 0.33
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 22,
        "speciesId": "arbokjoe"
      }
    ]
  },
  "arbokjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 60,
      "atk": 85,
      "def": 69,
      "spAtk": 65,
      "spDef": 65,
      "spd": 80
    },
    "catchRate": 90,
    "baseExp": 147,
    "startMoves": [
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "poison_sting",
        "name": "Poison Sting",
        "type": "Poison",
        "power": 15,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 0.2
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 17,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 27,
        "move": {
          "id": "glare",
          "name": "Glare",
          "type": "Normal",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 36,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 47,
        "move": {
          "id": "acid",
          "name": "Acid",
          "type": "Poison",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Poison",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1,
            "chance": 0.33
          }
        }
      }
    ],
    "evolutions": []
  },
  "voltajoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 35,
      "atk": 55,
      "def": 30,
      "spAtk": 50,
      "spDef": 50,
      "spd": 90
    },
    "catchRate": 190,
    "baseExp": 82,
    "startMoves": [
      {
        "id": "thundershock",
        "name": "Thunder Shock",
        "type": "Electric",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 0.1
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 9,
        "move": {
          "id": "thunder_wave",
          "name": "Thunder Wave",
          "type": "Electric",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 16,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 26,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 33,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 43,
        "move": {
          "id": "thunder",
          "name": "Thunder",
          "type": "Electric",
          "power": 120,
          "accuracy": 70,
          "maxPp": 10,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "thunder_stone",
        "speciesId": "thundajoe"
      }
    ]
  },
  "thundajoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 60,
      "atk": 90,
      "def": 55,
      "spAtk": 90,
      "spDef": 90,
      "spd": 100
    },
    "catchRate": 75,
    "baseExp": 122,
    "startMoves": [
      {
        "id": "thundershock",
        "name": "Thunder Shock",
        "type": "Electric",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 0.1
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "thunder_wave",
        "name": "Thunder Wave",
        "type": "Electric",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 1.0
      }
    ],
    "learnset": [],
    "evolutions": []
  },
  "sandshrewjoe": {
    "type": "Ground",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 75,
      "def": 85,
      "spAtk": 30,
      "spDef": 30,
      "spd": 40
    },
    "catchRate": 255,
    "baseExp": 93,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "sand_attack",
          "name": "Sand Attack",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 17,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 24,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 31,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 38,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 22,
        "speciesId": "sandslashjoe"
      }
    ]
  },
  "sandslashjoe": {
    "type": "Ground",
    "type2": null,
    "baseStats": {
      "hp": 75,
      "atk": 100,
      "def": 110,
      "spAtk": 55,
      "spDef": 55,
      "spd": 65
    },
    "catchRate": 90,
    "baseExp": 163,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "sand_attack",
          "name": "Sand Attack",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 17,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 27,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 36,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 47,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      }
    ],
    "evolutions": []
  },
  "nidoranfjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 55,
      "atk": 47,
      "def": 52,
      "spAtk": 40,
      "spDef": 40,
      "spd": 41
    },
    "catchRate": 235,
    "baseExp": 59,
    "startMoves": [
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "scratch",
          "name": "Scratch",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 14,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 21,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 29,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 36,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 43,
        "move": {
          "id": "double_kick",
          "name": "Double Kick",
          "type": "Fighting",
          "power": 30,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Fighting",
          "multiHit": [
            2,
            2
          ]
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 16,
        "speciesId": "nidorinajoe"
      }
    ]
  },
  "nidorinajoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 70,
      "atk": 62,
      "def": 67,
      "spAtk": 55,
      "spDef": 55,
      "spd": 56
    },
    "catchRate": 120,
    "baseExp": 117,
    "startMoves": [
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "scratch",
          "name": "Scratch",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 14,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 23,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 32,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 41,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 50,
        "move": {
          "id": "double_kick",
          "name": "Double Kick",
          "type": "Fighting",
          "power": 30,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Fighting",
          "multiHit": [
            2,
            2
          ]
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "moon_stone",
        "speciesId": "nidoqueenjoe"
      }
    ]
  },
  "nidoqueenjoe": {
    "type": "Poison",
    "type2": "Ground",
    "baseStats": {
      "hp": 90,
      "atk": 82,
      "def": 87,
      "spAtk": 75,
      "spDef": 75,
      "spd": 76
    },
    "catchRate": 45,
    "baseExp": 194,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "body_slam",
        "name": "Body Slam",
        "type": "Normal",
        "power": 85,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "statusEffect": "paralyze",
        "statusChance": 0.3
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "scratch",
          "name": "Scratch",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 14,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 23,
        "move": {
          "id": "body_slam",
          "name": "Body Slam",
          "type": "Normal",
          "power": 85,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      }
    ],
    "evolutions": []
  },
  "nidoranjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 46,
      "atk": 57,
      "def": 40,
      "spAtk": 40,
      "spDef": 40,
      "spd": 50
    },
    "catchRate": 235,
    "baseExp": 60,
    "startMoves": [
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "horn_attack",
          "name": "Horn Attack",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 14,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 21,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 29,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 36,
        "move": {
          "id": "horn_drill",
          "name": "Horn Drill",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 43,
        "move": {
          "id": "double_kick",
          "name": "Double Kick",
          "type": "Fighting",
          "power": 30,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Fighting",
          "multiHit": [
            2,
            2
          ]
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 16,
        "speciesId": "nidojoe"
      }
    ]
  },
  "nidojoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 61,
      "atk": 72,
      "def": 57,
      "spAtk": 55,
      "spDef": 55,
      "spd": 65
    },
    "catchRate": 120,
    "baseExp": 118,
    "startMoves": [
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "horn_attack",
        "name": "Horn Attack",
        "type": "Normal",
        "power": 65,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "horn_attack",
          "name": "Horn Attack",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 14,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 23,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 32,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 41,
        "move": {
          "id": "horn_drill",
          "name": "Horn Drill",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 50,
        "move": {
          "id": "double_kick",
          "name": "Double Kick",
          "type": "Fighting",
          "power": 30,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Fighting",
          "multiHit": [
            2,
            2
          ]
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "moon_stone",
        "speciesId": "nidokingjoe"
      }
    ]
  },
  "nidokingjoe": {
    "type": "Poison",
    "type2": "Ground",
    "baseStats": {
      "hp": 81,
      "atk": 92,
      "def": 77,
      "spAtk": 75,
      "spDef": 75,
      "spd": 85
    },
    "catchRate": 45,
    "baseExp": 195,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "horn_attack",
        "name": "Horn Attack",
        "type": "Normal",
        "power": 65,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "poison_sting",
        "name": "Poison Sting",
        "type": "Poison",
        "power": 15,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 0.2
      },
      {
        "id": "thrash",
        "name": "Thrash",
        "type": "Normal",
        "power": 90,
        "accuracy": 100,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 8,
        "move": {
          "id": "horn_attack",
          "name": "Horn Attack",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 14,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 23,
        "move": {
          "id": "thrash",
          "name": "Thrash",
          "type": "Normal",
          "power": 90,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "clefairyjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 70,
      "atk": 45,
      "def": 48,
      "spAtk": 60,
      "spDef": 60,
      "spd": 35
    },
    "catchRate": 150,
    "baseExp": 68,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 13,
        "move": {
          "id": "sing",
          "name": "Sing",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 18,
        "move": {
          "id": "doubleslap",
          "name": "Double Slap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 24,
        "move": {
          "id": "minimize",
          "name": "Minimize",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "eva": 1
          },
          "statChange": {
            "target": "self",
            "stat": "eva",
            "stages": 1
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "metronome",
          "name": "Metronome",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 39,
        "move": {
          "id": "defense_curl",
          "name": "Defense Curl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 48,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "moon_stone",
        "speciesId": "clefablejoe"
      }
    ]
  },
  "clefablejoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 95,
      "atk": 70,
      "def": 73,
      "spAtk": 85,
      "spDef": 85,
      "spd": 60
    },
    "catchRate": 25,
    "baseExp": 129,
    "startMoves": [
      {
        "id": "sing",
        "name": "Sing",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "statusEffect": "sleep",
        "statusChance": 1.0
      },
      {
        "id": "doubleslap",
        "name": "Double Slap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 10,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      },
      {
        "id": "minimize",
        "name": "Minimize",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "eva": 1
        },
        "statChange": {
          "target": "self",
          "stat": "eva",
          "stages": 1
        }
      },
      {
        "id": "metronome",
        "name": "Metronome",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 10,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [],
    "evolutions": []
  },
  "vulpixjoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 38,
      "atk": 41,
      "def": 40,
      "spAtk": 65,
      "spDef": 65,
      "spd": 65
    },
    "catchRate": 190,
    "baseExp": 63,
    "startMoves": [
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 16,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 21,
        "move": {
          "id": "roar",
          "name": "Roar",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 28,
        "move": {
          "id": "confuse_ray",
          "name": "Confuse Ray",
          "type": "Ghost",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Ghost",
          "confuseChance": 1.0
        }
      },
      {
        "level": 35,
        "move": {
          "id": "flamethrower",
          "name": "Flamethrower",
          "type": "Fire",
          "power": 95,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 42,
        "move": {
          "id": "fire_spin",
          "name": "Fire Spin",
          "type": "Fire",
          "power": 15,
          "accuracy": 70,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "trap": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "fire_stone",
        "speciesId": "ninetalesjoe"
      }
    ]
  },
  "ninetalesjoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 73,
      "atk": 76,
      "def": 75,
      "spAtk": 100,
      "spDef": 100,
      "spd": 100
    },
    "catchRate": 75,
    "baseExp": 178,
    "startMoves": [
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      },
      {
        "id": "roar",
        "name": "Roar",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [],
    "evolutions": []
  },
  "jigglypuffjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 115,
      "atk": 45,
      "def": 20,
      "spAtk": 25,
      "spDef": 25,
      "spd": 20
    },
    "catchRate": 170,
    "baseExp": 76,
    "startMoves": [
      {
        "id": "sing",
        "name": "Sing",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "statusEffect": "sleep",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 9,
        "move": {
          "id": "pound",
          "name": "Pound",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 14,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 19,
        "move": {
          "id": "defense_curl",
          "name": "Defense Curl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 24,
        "move": {
          "id": "doubleslap",
          "name": "Double Slap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 29,
        "move": {
          "id": "rest",
          "name": "Rest",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Psychic",
          "selfHeal": 1.0
        }
      },
      {
        "level": 34,
        "move": {
          "id": "body_slam",
          "name": "Body Slam",
          "type": "Normal",
          "power": 85,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      },
      {
        "level": 39,
        "move": {
          "id": "double_edge",
          "name": "Double-Edge",
          "type": "Normal",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "moon_stone",
        "speciesId": "wigglytuffjoe"
      }
    ]
  },
  "wigglytuffjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 140,
      "atk": 70,
      "def": 45,
      "spAtk": 50,
      "spDef": 50,
      "spd": 45
    },
    "catchRate": 50,
    "baseExp": 109,
    "startMoves": [
      {
        "id": "sing",
        "name": "Sing",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "statusEffect": "sleep",
        "statusChance": 1.0
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      },
      {
        "id": "defense_curl",
        "name": "Defense Curl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      },
      {
        "id": "doubleslap",
        "name": "Double Slap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 10,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      }
    ],
    "learnset": [],
    "evolutions": []
  },
  "zubatjoe": {
    "type": "Poison",
    "type2": "Flying",
    "baseStats": {
      "hp": 40,
      "atk": 45,
      "def": 35,
      "spAtk": 40,
      "spDef": 40,
      "spd": 55
    },
    "catchRate": 255,
    "baseExp": 54,
    "startMoves": [
      {
        "id": "leech_life",
        "name": "Leech Life",
        "type": "Bug",
        "power": 20,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Bug",
        "drain": 0.5
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 15,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 21,
        "move": {
          "id": "confuse_ray",
          "name": "Confuse Ray",
          "type": "Ghost",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Ghost",
          "confuseChance": 1.0
        }
      },
      {
        "level": 28,
        "move": {
          "id": "wing_attack",
          "name": "Wing Attack",
          "type": "Flying",
          "power": 35,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "haze",
          "name": "Haze",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 22,
        "speciesId": "golbatjoe"
      }
    ]
  },
  "golbatjoe": {
    "type": "Poison",
    "type2": "Flying",
    "baseStats": {
      "hp": 75,
      "atk": 80,
      "def": 70,
      "spAtk": 75,
      "spDef": 75,
      "spd": 90
    },
    "catchRate": 90,
    "baseExp": 171,
    "startMoves": [
      {
        "id": "leech_life",
        "name": "Leech Life",
        "type": "Bug",
        "power": 20,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Bug",
        "drain": 0.5
      },
      {
        "id": "screech",
        "name": "Screech",
        "type": "Normal",
        "power": 0,
        "accuracy": 85,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -2
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -2
        }
      },
      {
        "id": "bite",
        "name": "Bite",
        "type": "Normal",
        "power": 60,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 15,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 21,
        "move": {
          "id": "confuse_ray",
          "name": "Confuse Ray",
          "type": "Ghost",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Ghost",
          "confuseChance": 1.0
        }
      },
      {
        "level": 32,
        "move": {
          "id": "wing_attack",
          "name": "Wing Attack",
          "type": "Flying",
          "power": 35,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "haze",
          "name": "Haze",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      }
    ],
    "evolutions": []
  },
  "oddishjoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 45,
      "atk": 50,
      "def": 55,
      "spAtk": 75,
      "spDef": 75,
      "spd": 30
    },
    "catchRate": 255,
    "baseExp": 78,
    "startMoves": [
      {
        "id": "absorb",
        "name": "Absorb",
        "type": "Grass",
        "power": 20,
        "accuracy": 100,
        "maxPp": 20,
        "category": "special",
        "vfx": "Grass",
        "drain": 0.5
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 17,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 19,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 24,
        "move": {
          "id": "acid",
          "name": "Acid",
          "type": "Poison",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Poison",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 33,
        "move": {
          "id": "petal_dance",
          "name": "Petal Dance",
          "type": "Grass",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Grass"
        }
      },
      {
        "level": 46,
        "move": {
          "id": "solarbeam",
          "name": "Solar Beam",
          "type": "Grass",
          "power": 120,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass",
          "charge": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 21,
        "speciesId": "gloomjoe"
      }
    ]
  },
  "gloomjoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 60,
      "atk": 65,
      "def": 70,
      "spAtk": 85,
      "spDef": 85,
      "spd": 40
    },
    "catchRate": 120,
    "baseExp": 132,
    "startMoves": [
      {
        "id": "absorb",
        "name": "Absorb",
        "type": "Grass",
        "power": 20,
        "accuracy": 100,
        "maxPp": 20,
        "category": "special",
        "vfx": "Grass",
        "drain": 0.5
      },
      {
        "id": "poisonpowder",
        "name": "Poison Powder",
        "type": "Poison",
        "power": 0,
        "accuracy": 75,
        "maxPp": 35,
        "category": "status",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 1.0
      },
      {
        "id": "stun_spore",
        "name": "Stun Spore",
        "type": "Grass",
        "power": 0,
        "accuracy": 75,
        "maxPp": 30,
        "category": "status",
        "vfx": "Grass",
        "statusEffect": "paralyze",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 17,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 19,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 28,
        "move": {
          "id": "acid",
          "name": "Acid",
          "type": "Poison",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Poison",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 38,
        "move": {
          "id": "petal_dance",
          "name": "Petal Dance",
          "type": "Grass",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Grass"
        }
      },
      {
        "level": 52,
        "move": {
          "id": "solarbeam",
          "name": "Solar Beam",
          "type": "Grass",
          "power": 120,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass",
          "charge": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "leaf_stone",
        "speciesId": "vileplumejoe"
      }
    ]
  },
  "vileplumejoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 75,
      "atk": 80,
      "def": 85,
      "spAtk": 100,
      "spDef": 100,
      "spd": 50
    },
    "catchRate": 45,
    "baseExp": 184,
    "startMoves": [
      {
        "id": "stun_spore",
        "name": "Stun Spore",
        "type": "Grass",
        "power": 0,
        "accuracy": 75,
        "maxPp": 30,
        "category": "status",
        "vfx": "Grass",
        "statusEffect": "paralyze",
        "statusChance": 1.0
      },
      {
        "id": "sleep_powder",
        "name": "Sleep Powder",
        "type": "Grass",
        "power": 0,
        "accuracy": 75,
        "maxPp": 15,
        "category": "status",
        "vfx": "Grass",
        "statusEffect": "sleep",
        "statusChance": 1.0
      },
      {
        "id": "acid",
        "name": "Acid",
        "type": "Poison",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Poison",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "petal_dance",
        "name": "Petal Dance",
        "type": "Grass",
        "power": 70,
        "accuracy": 100,
        "maxPp": 20,
        "category": "special",
        "vfx": "Grass"
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 17,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 19,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      }
    ],
    "evolutions": []
  },
  "parasjoe": {
    "type": "Bug",
    "type2": "Grass",
    "baseStats": {
      "hp": 35,
      "atk": 70,
      "def": 55,
      "spAtk": 55,
      "spDef": 55,
      "spd": 25
    },
    "catchRate": 190,
    "baseExp": 70,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 13,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 20,
        "move": {
          "id": "leech_life",
          "name": "Leech Life",
          "type": "Bug",
          "power": 20,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Bug",
          "drain": 0.5
        }
      },
      {
        "level": 27,
        "move": {
          "id": "spore",
          "name": "Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 34,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 41,
        "move": {
          "id": "growth",
          "name": "Growth",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "spAtk": 1,
            "spDef": 1
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 24,
        "speciesId": "parasectjoe"
      }
    ]
  },
  "parasectjoe": {
    "type": "Bug",
    "type2": "Grass",
    "baseStats": {
      "hp": 60,
      "atk": 95,
      "def": 80,
      "spAtk": 80,
      "spDef": 80,
      "spd": 30
    },
    "catchRate": 75,
    "baseExp": 128,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "stun_spore",
        "name": "Stun Spore",
        "type": "Grass",
        "power": 0,
        "accuracy": 75,
        "maxPp": 30,
        "category": "status",
        "vfx": "Grass",
        "statusEffect": "paralyze",
        "statusChance": 1.0
      },
      {
        "id": "leech_life",
        "name": "Leech Life",
        "type": "Bug",
        "power": 20,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Bug",
        "drain": 0.5
      }
    ],
    "learnset": [
      {
        "level": 13,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 20,
        "move": {
          "id": "leech_life",
          "name": "Leech Life",
          "type": "Bug",
          "power": 20,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Bug",
          "drain": 0.5
        }
      },
      {
        "level": 30,
        "move": {
          "id": "spore",
          "name": "Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 39,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 48,
        "move": {
          "id": "growth",
          "name": "Growth",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "spAtk": 1,
            "spDef": 1
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": []
  },
  "venonatjoe": {
    "type": "Bug",
    "type2": "Poison",
    "baseStats": {
      "hp": 60,
      "atk": 55,
      "def": 50,
      "spAtk": 40,
      "spDef": 40,
      "spd": 45
    },
    "catchRate": 190,
    "baseExp": 75,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 24,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 27,
        "move": {
          "id": "leech_life",
          "name": "Leech Life",
          "type": "Bug",
          "power": 20,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Bug",
          "drain": 0.5
        }
      },
      {
        "level": 30,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 35,
        "move": {
          "id": "psybeam",
          "name": "Psybeam",
          "type": "Psychic",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 38,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 43,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 31,
        "speciesId": "venomothjoe"
      }
    ]
  },
  "venomothjoe": {
    "type": "Bug",
    "type2": "Poison",
    "baseStats": {
      "hp": 70,
      "atk": 65,
      "def": 60,
      "spAtk": 90,
      "spDef": 90,
      "spd": 90
    },
    "catchRate": 75,
    "baseExp": 138,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      },
      {
        "id": "poisonpowder",
        "name": "Poison Powder",
        "type": "Poison",
        "power": 0,
        "accuracy": 75,
        "maxPp": 35,
        "category": "status",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 1.0
      },
      {
        "id": "leech_life",
        "name": "Leech Life",
        "type": "Bug",
        "power": 20,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Bug",
        "drain": 0.5
      }
    ],
    "learnset": [
      {
        "level": 24,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 27,
        "move": {
          "id": "leech_life",
          "name": "Leech Life",
          "type": "Bug",
          "power": 20,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Bug",
          "drain": 0.5
        }
      },
      {
        "level": 30,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 38,
        "move": {
          "id": "psybeam",
          "name": "Psybeam",
          "type": "Psychic",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 43,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 50,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      }
    ],
    "evolutions": []
  },
  "diglettjoe": {
    "type": "Ground",
    "type2": null,
    "baseStats": {
      "hp": 10,
      "atk": 55,
      "def": 25,
      "spAtk": 45,
      "spDef": 45,
      "spd": 95
    },
    "catchRate": 255,
    "baseExp": 81,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 19,
        "move": {
          "id": "dig",
          "name": "Dig",
          "type": "Ground",
          "power": 100,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground",
          "charge": true
        }
      },
      {
        "level": 24,
        "move": {
          "id": "sand_attack",
          "name": "Sand Attack",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 40,
        "move": {
          "id": "earthquake",
          "name": "Earthquake",
          "type": "Ground",
          "power": 100,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 26,
        "speciesId": "dugtriojoe"
      }
    ]
  },
  "dugtriojoe": {
    "type": "Ground",
    "type2": null,
    "baseStats": {
      "hp": 35,
      "atk": 80,
      "def": 50,
      "spAtk": 70,
      "spDef": 70,
      "spd": 120
    },
    "catchRate": 50,
    "baseExp": 153,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "dig",
        "name": "Dig",
        "type": "Ground",
        "power": 100,
        "accuracy": 100,
        "maxPp": 10,
        "category": "physical",
        "vfx": "Ground",
        "charge": true
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 19,
        "move": {
          "id": "dig",
          "name": "Dig",
          "type": "Ground",
          "power": 100,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground",
          "charge": true
        }
      },
      {
        "level": 24,
        "move": {
          "id": "sand_attack",
          "name": "Sand Attack",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 47,
        "move": {
          "id": "earthquake",
          "name": "Earthquake",
          "type": "Ground",
          "power": 100,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground"
        }
      }
    ],
    "evolutions": []
  },
  "meowthjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 40,
      "atk": 45,
      "def": 35,
      "spAtk": 40,
      "spDef": 40,
      "spd": 90
    },
    "catchRate": 255,
    "baseExp": 69,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 12,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 17,
        "move": {
          "id": "pay_day",
          "name": "Pay Day",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "payDay": true
        }
      },
      {
        "level": 24,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 33,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 44,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 28,
        "speciesId": "persianjoe"
      }
    ]
  },
  "persianjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 70,
      "def": 60,
      "spAtk": 65,
      "spDef": 65,
      "spd": 115
    },
    "catchRate": 90,
    "baseExp": 148,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "bite",
        "name": "Bite",
        "type": "Normal",
        "power": 60,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.1
      },
      {
        "id": "screech",
        "name": "Screech",
        "type": "Normal",
        "power": 0,
        "accuracy": 85,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -2
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -2
        }
      }
    ],
    "learnset": [
      {
        "level": 12,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 17,
        "move": {
          "id": "pay_day",
          "name": "Pay Day",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "payDay": true
        }
      },
      {
        "level": 24,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 37,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 51,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      }
    ],
    "evolutions": []
  },
  "psyduckjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 52,
      "def": 48,
      "spAtk": 50,
      "spDef": 50,
      "spd": 55
    },
    "catchRate": 190,
    "baseExp": 80,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 28,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 43,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 52,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 33,
        "speciesId": "golduckjoe"
      }
    ]
  },
  "golduckjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 80,
      "atk": 82,
      "def": 78,
      "spAtk": 80,
      "spDef": 80,
      "spd": 85
    },
    "catchRate": 75,
    "baseExp": 174,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 28,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 39,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 48,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 59,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "mankeyjoe": {
    "type": "Fighting",
    "type2": null,
    "baseStats": {
      "hp": 40,
      "atk": 80,
      "def": 35,
      "spAtk": 35,
      "spDef": 35,
      "spd": 70
    },
    "catchRate": 190,
    "baseExp": 74,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "karate_chop",
          "name": "Karate Chop",
          "type": "Normal",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 21,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 27,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 33,
        "move": {
          "id": "seismic_toss",
          "name": "Seismic Toss",
          "type": "Fighting",
          "power": 1,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "specialDamage": true
        }
      },
      {
        "level": 39,
        "move": {
          "id": "thrash",
          "name": "Thrash",
          "type": "Normal",
          "power": 90,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 28,
        "speciesId": "primeapejoe"
      }
    ]
  },
  "primeapejoe": {
    "type": "Fighting",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 105,
      "def": 60,
      "spAtk": 60,
      "spDef": 60,
      "spd": 95
    },
    "catchRate": 75,
    "baseExp": 149,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "karate_chop",
        "name": "Karate Chop",
        "type": "Normal",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "highCrit": true
      },
      {
        "id": "fury_swipes",
        "name": "Fury Swipes",
        "type": "Normal",
        "power": 18,
        "accuracy": 80,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "karate_chop",
          "name": "Karate Chop",
          "type": "Normal",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 21,
        "move": {
          "id": "fury_swipes",
          "name": "Fury Swipes",
          "type": "Normal",
          "power": 18,
          "accuracy": 80,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 27,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 37,
        "move": {
          "id": "seismic_toss",
          "name": "Seismic Toss",
          "type": "Fighting",
          "power": 1,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "specialDamage": true
        }
      },
      {
        "level": 46,
        "move": {
          "id": "thrash",
          "name": "Thrash",
          "type": "Normal",
          "power": 90,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "growlithejoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 55,
      "atk": 70,
      "def": 45,
      "spAtk": 50,
      "spDef": 50,
      "spd": 60
    },
    "catchRate": 190,
    "baseExp": 91,
    "startMoves": [
      {
        "id": "bite",
        "name": "Bite",
        "type": "Normal",
        "power": 60,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.1
      },
      {
        "id": "roar",
        "name": "Roar",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 18,
        "move": {
          "id": "ember",
          "name": "Ember",
          "type": "Fire",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 23,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 30,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      },
      {
        "level": 39,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 50,
        "move": {
          "id": "flamethrower",
          "name": "Flamethrower",
          "type": "Fire",
          "power": 95,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "fire_stone",
        "speciesId": "arcaninejoe"
      }
    ]
  },
  "arcaninejoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 90,
      "atk": 110,
      "def": 80,
      "spAtk": 80,
      "spDef": 80,
      "spd": 95
    },
    "catchRate": 75,
    "baseExp": 213,
    "startMoves": [
      {
        "id": "roar",
        "name": "Roar",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      },
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "take_down",
        "name": "Take Down",
        "type": "Normal",
        "power": 90,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "recoil": 0.25
      }
    ],
    "learnset": [],
    "evolutions": []
  },
  "poliwagjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 40,
      "atk": 50,
      "def": 40,
      "spAtk": 40,
      "spDef": 40,
      "spd": 90
    },
    "catchRate": 255,
    "baseExp": 77,
    "startMoves": [
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      }
    ],
    "learnset": [
      {
        "level": 16,
        "move": {
          "id": "hypnosis",
          "name": "Hypnosis",
          "type": "Psychic",
          "power": 0,
          "accuracy": 60,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 19,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 25,
        "move": {
          "id": "doubleslap",
          "name": "Double Slap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 31,
        "move": {
          "id": "body_slam",
          "name": "Body Slam",
          "type": "Normal",
          "power": 85,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      },
      {
        "level": 38,
        "move": {
          "id": "amnesia",
          "name": "Amnesia",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spAtk": 2,
            "spDef": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 2
          }
        }
      },
      {
        "level": 45,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 25,
        "speciesId": "poliwhirljoe"
      }
    ]
  },
  "poliwhirljoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 65,
      "def": 65,
      "spAtk": 50,
      "spDef": 50,
      "spd": 90
    },
    "catchRate": 120,
    "baseExp": 131,
    "startMoves": [
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "hypnosis",
        "name": "Hypnosis",
        "type": "Psychic",
        "power": 0,
        "accuracy": 60,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic",
        "statusEffect": "sleep",
        "statusChance": 1.0
      },
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      }
    ],
    "learnset": [
      {
        "level": 16,
        "move": {
          "id": "hypnosis",
          "name": "Hypnosis",
          "type": "Psychic",
          "power": 0,
          "accuracy": 60,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 19,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 26,
        "move": {
          "id": "doubleslap",
          "name": "Double Slap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 33,
        "move": {
          "id": "body_slam",
          "name": "Body Slam",
          "type": "Normal",
          "power": 85,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      },
      {
        "level": 41,
        "move": {
          "id": "amnesia",
          "name": "Amnesia",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spAtk": 2,
            "spDef": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 2
          }
        }
      },
      {
        "level": 49,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "water_stone",
        "speciesId": "poliwrathjoe"
      }
    ]
  },
  "poliwrathjoe": {
    "type": "Water",
    "type2": "Fighting",
    "baseStats": {
      "hp": 90,
      "atk": 85,
      "def": 95,
      "spAtk": 70,
      "spDef": 70,
      "spd": 70
    },
    "catchRate": 45,
    "baseExp": 185,
    "startMoves": [
      {
        "id": "hypnosis",
        "name": "Hypnosis",
        "type": "Psychic",
        "power": 0,
        "accuracy": 60,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic",
        "statusEffect": "sleep",
        "statusChance": 1.0
      },
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      },
      {
        "id": "doubleslap",
        "name": "Double Slap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 10,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      },
      {
        "id": "body_slam",
        "name": "Body Slam",
        "type": "Normal",
        "power": 85,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "statusEffect": "paralyze",
        "statusChance": 0.3
      }
    ],
    "learnset": [
      {
        "level": 16,
        "move": {
          "id": "hypnosis",
          "name": "Hypnosis",
          "type": "Psychic",
          "power": 0,
          "accuracy": 60,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 19,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "abrajoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 25,
      "atk": 20,
      "def": 15,
      "spAtk": 105,
      "spDef": 105,
      "spd": 90
    },
    "catchRate": 200,
    "baseExp": 73,
    "startMoves": [
      {
        "id": "teleport",
        "name": "Teleport",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic"
      }
    ],
    "learnset": [],
    "evolutions": [
      {
        "method": "level",
        "level": 16,
        "speciesId": "kadabrajoe"
      }
    ]
  },
  "kadabrajoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 40,
      "atk": 35,
      "def": 30,
      "spAtk": 120,
      "spDef": 120,
      "spd": 105
    },
    "catchRate": 100,
    "baseExp": 145,
    "startMoves": [
      {
        "id": "teleport",
        "name": "Teleport",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic"
      },
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 16,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 20,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 27,
        "move": {
          "id": "psybeam",
          "name": "Psybeam",
          "type": "Psychic",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "recover",
          "name": "Recover",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "selfHeal": 0.5
        }
      },
      {
        "level": 38,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 42,
        "move": {
          "id": "reflect",
          "name": "Reflect",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "screen": "reflect"
        }
      }
    ],
    "evolutions": [
      {
        "method": "trade",
        "stone": "joe_link_cable",
        "speciesId": "psyjoe"
      }
    ]
  },
  "psyjoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 55,
      "atk": 50,
      "def": 45,
      "spAtk": 135,
      "spDef": 135,
      "spd": 120
    },
    "catchRate": 50,
    "baseExp": 186,
    "startMoves": [
      {
        "id": "teleport",
        "name": "Teleport",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic"
      },
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 16,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 20,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 27,
        "move": {
          "id": "psybeam",
          "name": "Psybeam",
          "type": "Psychic",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "recover",
          "name": "Recover",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "selfHeal": 0.5
        }
      },
      {
        "level": 38,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 42,
        "move": {
          "id": "reflect",
          "name": "Reflect",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "screen": "reflect"
        }
      }
    ],
    "evolutions": []
  },
  "machopjoe": {
    "type": "Fighting",
    "type2": null,
    "baseStats": {
      "hp": 70,
      "atk": 80,
      "def": 50,
      "spAtk": 35,
      "spDef": 35,
      "spd": 35
    },
    "catchRate": 180,
    "baseExp": 88,
    "startMoves": [
      {
        "id": "karate_chop",
        "name": "Karate Chop",
        "type": "Normal",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "highCrit": true
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "low_kick",
          "name": "Low Kick",
          "type": "Fighting",
          "power": 50,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "flinchChance": 0.3
        }
      },
      {
        "level": 25,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 32,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 39,
        "move": {
          "id": "seismic_toss",
          "name": "Seismic Toss",
          "type": "Fighting",
          "power": 1,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "specialDamage": true
        }
      },
      {
        "level": 46,
        "move": {
          "id": "submission",
          "name": "Submission",
          "type": "Fighting",
          "power": 80,
          "accuracy": 80,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Fighting",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 28,
        "speciesId": "machokejoe"
      }
    ]
  },
  "machokejoe": {
    "type": "Fighting",
    "type2": null,
    "baseStats": {
      "hp": 80,
      "atk": 100,
      "def": 70,
      "spAtk": 50,
      "spDef": 50,
      "spd": 45
    },
    "catchRate": 90,
    "baseExp": 146,
    "startMoves": [
      {
        "id": "karate_chop",
        "name": "Karate Chop",
        "type": "Normal",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "highCrit": true
      },
      {
        "id": "low_kick",
        "name": "Low Kick",
        "type": "Fighting",
        "power": 50,
        "accuracy": 90,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Fighting",
        "flinchChance": 0.3
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "low_kick",
          "name": "Low Kick",
          "type": "Fighting",
          "power": 50,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "flinchChance": 0.3
        }
      },
      {
        "level": 25,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 36,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 44,
        "move": {
          "id": "seismic_toss",
          "name": "Seismic Toss",
          "type": "Fighting",
          "power": 1,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "specialDamage": true
        }
      },
      {
        "level": 52,
        "move": {
          "id": "submission",
          "name": "Submission",
          "type": "Fighting",
          "power": 80,
          "accuracy": 80,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Fighting",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": [
      {
        "method": "trade",
        "stone": "joe_link_cable",
        "speciesId": "machampjoe"
      }
    ]
  },
  "machampjoe": {
    "type": "Fighting",
    "type2": null,
    "baseStats": {
      "hp": 90,
      "atk": 130,
      "def": 80,
      "spAtk": 65,
      "spDef": 65,
      "spd": 55
    },
    "catchRate": 45,
    "baseExp": 193,
    "startMoves": [
      {
        "id": "karate_chop",
        "name": "Karate Chop",
        "type": "Normal",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "highCrit": true
      },
      {
        "id": "low_kick",
        "name": "Low Kick",
        "type": "Fighting",
        "power": 50,
        "accuracy": 90,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Fighting",
        "flinchChance": 0.3
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "low_kick",
          "name": "Low Kick",
          "type": "Fighting",
          "power": 50,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "flinchChance": 0.3
        }
      },
      {
        "level": 25,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 36,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 44,
        "move": {
          "id": "seismic_toss",
          "name": "Seismic Toss",
          "type": "Fighting",
          "power": 1,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "specialDamage": true
        }
      },
      {
        "level": 52,
        "move": {
          "id": "submission",
          "name": "Submission",
          "type": "Fighting",
          "power": 80,
          "accuracy": 80,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Fighting",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": []
  },
  "bellsproutjoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 50,
      "atk": 75,
      "def": 35,
      "spAtk": 70,
      "spDef": 70,
      "spd": 40
    },
    "catchRate": 255,
    "baseExp": 84,
    "startMoves": [
      {
        "id": "vine_whip",
        "name": "Vine Whip",
        "type": "Grass",
        "power": 35,
        "accuracy": 100,
        "maxPp": 10,
        "category": "special",
        "vfx": "Grass"
      },
      {
        "id": "growth",
        "name": "Growth",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "spAtk": 1,
          "spDef": 1
        },
        "statChange": {
          "target": "self",
          "stat": "spc",
          "stages": 1
        }
      }
    ],
    "learnset": [
      {
        "level": 13,
        "move": {
          "id": "wrap",
          "name": "Wrap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "trap": true
        }
      },
      {
        "level": 15,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 18,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 21,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 26,
        "move": {
          "id": "acid",
          "name": "Acid",
          "type": "Poison",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Poison",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 33,
        "move": {
          "id": "razor_leaf",
          "name": "Razor Leaf",
          "type": "Grass",
          "power": 55,
          "accuracy": 95,
          "maxPp": 25,
          "category": "special",
          "vfx": "Grass",
          "highCrit": true
        }
      },
      {
        "level": 42,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 21,
        "speciesId": "weepinbelljoe"
      }
    ]
  },
  "weepinbelljoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 65,
      "atk": 90,
      "def": 50,
      "spAtk": 85,
      "spDef": 85,
      "spd": 55
    },
    "catchRate": 120,
    "baseExp": 151,
    "startMoves": [
      {
        "id": "vine_whip",
        "name": "Vine Whip",
        "type": "Grass",
        "power": 35,
        "accuracy": 100,
        "maxPp": 10,
        "category": "special",
        "vfx": "Grass"
      },
      {
        "id": "growth",
        "name": "Growth",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "spAtk": 1,
          "spDef": 1
        },
        "statChange": {
          "target": "self",
          "stat": "spc",
          "stages": 1
        }
      },
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      }
    ],
    "learnset": [
      {
        "level": 13,
        "move": {
          "id": "wrap",
          "name": "Wrap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "trap": true
        }
      },
      {
        "level": 15,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 18,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 23,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 29,
        "move": {
          "id": "acid",
          "name": "Acid",
          "type": "Poison",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Poison",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 38,
        "move": {
          "id": "razor_leaf",
          "name": "Razor Leaf",
          "type": "Grass",
          "power": 55,
          "accuracy": 95,
          "maxPp": 25,
          "category": "special",
          "vfx": "Grass",
          "highCrit": true
        }
      },
      {
        "level": 49,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "leaf_stone",
        "speciesId": "victreebeljoe"
      }
    ]
  },
  "victreebeljoe": {
    "type": "Grass",
    "type2": "Poison",
    "baseStats": {
      "hp": 80,
      "atk": 105,
      "def": 65,
      "spAtk": 100,
      "spDef": 100,
      "spd": 70
    },
    "catchRate": 45,
    "baseExp": 191,
    "startMoves": [
      {
        "id": "sleep_powder",
        "name": "Sleep Powder",
        "type": "Grass",
        "power": 0,
        "accuracy": 75,
        "maxPp": 15,
        "category": "status",
        "vfx": "Grass",
        "statusEffect": "sleep",
        "statusChance": 1.0
      },
      {
        "id": "stun_spore",
        "name": "Stun Spore",
        "type": "Grass",
        "power": 0,
        "accuracy": 75,
        "maxPp": 30,
        "category": "status",
        "vfx": "Grass",
        "statusEffect": "paralyze",
        "statusChance": 1.0
      },
      {
        "id": "acid",
        "name": "Acid",
        "type": "Poison",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Poison",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "razor_leaf",
        "name": "Razor Leaf",
        "type": "Grass",
        "power": 55,
        "accuracy": 95,
        "maxPp": 25,
        "category": "special",
        "vfx": "Grass",
        "highCrit": true
      }
    ],
    "learnset": [
      {
        "level": 13,
        "move": {
          "id": "wrap",
          "name": "Wrap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "trap": true
        }
      },
      {
        "level": 15,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 18,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      }
    ],
    "evolutions": []
  },
  "tentacooljoe": {
    "type": "Water",
    "type2": "Poison",
    "baseStats": {
      "hp": 40,
      "atk": 40,
      "def": 35,
      "spAtk": 100,
      "spDef": 100,
      "spd": 70
    },
    "catchRate": 190,
    "baseExp": 105,
    "startMoves": [
      {
        "id": "acid",
        "name": "Acid",
        "type": "Poison",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Poison",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1,
          "chance": 0.33
        }
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 13,
        "move": {
          "id": "wrap",
          "name": "Wrap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "trap": true
        }
      },
      {
        "level": 18,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 22,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 27,
        "move": {
          "id": "constrict",
          "name": "Constrict",
          "type": "Normal",
          "power": 10,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Normal",
          "targetStatDrop": {
            "spd": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spd",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 33,
        "move": {
          "id": "barrier",
          "name": "Barrier",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "def": 2
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 2
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 48,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 30,
        "speciesId": "tentacrueljoe"
      }
    ]
  },
  "tentacrueljoe": {
    "type": "Water",
    "type2": "Poison",
    "baseStats": {
      "hp": 80,
      "atk": 70,
      "def": 65,
      "spAtk": 120,
      "spDef": 120,
      "spd": 100
    },
    "catchRate": 60,
    "baseExp": 205,
    "startMoves": [
      {
        "id": "acid",
        "name": "Acid",
        "type": "Poison",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Poison",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "supersonic",
        "name": "Supersonic",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal",
        "confuseChance": 1.0
      },
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 13,
        "move": {
          "id": "wrap",
          "name": "Wrap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "trap": true
        }
      },
      {
        "level": 18,
        "move": {
          "id": "poison_sting",
          "name": "Poison Sting",
          "type": "Poison",
          "power": 15,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.2
        }
      },
      {
        "level": 22,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 27,
        "move": {
          "id": "constrict",
          "name": "Constrict",
          "type": "Normal",
          "power": 10,
          "accuracy": 100,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Normal",
          "targetStatDrop": {
            "spd": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spd",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "barrier",
          "name": "Barrier",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "def": 2
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 2
          }
        }
      },
      {
        "level": 43,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 50,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "bouldajoe": {
    "type": "Rock",
    "type2": "Ground",
    "baseStats": {
      "hp": 40,
      "atk": 80,
      "def": 100,
      "spAtk": 30,
      "spDef": 30,
      "spd": 20
    },
    "catchRate": 255,
    "baseExp": 86,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 11,
        "move": {
          "id": "defense_curl",
          "name": "Defense Curl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 16,
        "move": {
          "id": "rock_throw",
          "name": "Rock Throw",
          "type": "Rock",
          "power": 50,
          "accuracy": 65,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Rock"
        }
      },
      {
        "level": 21,
        "move": {
          "id": "selfdestruct",
          "name": "Self-Destruct",
          "type": "Normal",
          "power": 130,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      },
      {
        "level": 26,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "earthquake",
          "name": "Earthquake",
          "type": "Ground",
          "power": 100,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "explosion",
          "name": "Explosion",
          "type": "Normal",
          "power": 170,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 25,
        "speciesId": "gravelerjoe"
      }
    ]
  },
  "gravelerjoe": {
    "type": "Rock",
    "type2": "Ground",
    "baseStats": {
      "hp": 55,
      "atk": 95,
      "def": 115,
      "spAtk": 45,
      "spDef": 45,
      "spd": 35
    },
    "catchRate": 120,
    "baseExp": 134,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "defense_curl",
        "name": "Defense Curl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [
      {
        "level": 11,
        "move": {
          "id": "defense_curl",
          "name": "Defense Curl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 16,
        "move": {
          "id": "rock_throw",
          "name": "Rock Throw",
          "type": "Rock",
          "power": 50,
          "accuracy": 65,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Rock"
        }
      },
      {
        "level": 21,
        "move": {
          "id": "selfdestruct",
          "name": "Self-Destruct",
          "type": "Normal",
          "power": 130,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      },
      {
        "level": 29,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 36,
        "move": {
          "id": "earthquake",
          "name": "Earthquake",
          "type": "Ground",
          "power": 100,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "explosion",
          "name": "Explosion",
          "type": "Normal",
          "power": 170,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "trade",
        "stone": "joe_link_cable",
        "speciesId": "titanojoe"
      }
    ]
  },
  "titanojoe": {
    "type": "Rock",
    "type2": "Ground",
    "baseStats": {
      "hp": 80,
      "atk": 110,
      "def": 130,
      "spAtk": 55,
      "spDef": 55,
      "spd": 45
    },
    "catchRate": 45,
    "baseExp": 177,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "defense_curl",
        "name": "Defense Curl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [
      {
        "level": 11,
        "move": {
          "id": "defense_curl",
          "name": "Defense Curl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 16,
        "move": {
          "id": "rock_throw",
          "name": "Rock Throw",
          "type": "Rock",
          "power": 50,
          "accuracy": 65,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Rock"
        }
      },
      {
        "level": 21,
        "move": {
          "id": "selfdestruct",
          "name": "Self-Destruct",
          "type": "Normal",
          "power": 130,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      },
      {
        "level": 29,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 36,
        "move": {
          "id": "earthquake",
          "name": "Earthquake",
          "type": "Ground",
          "power": 100,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "explosion",
          "name": "Explosion",
          "type": "Normal",
          "power": 170,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      }
    ],
    "evolutions": []
  },
  "ponytajoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 85,
      "def": 55,
      "spAtk": 65,
      "spDef": 65,
      "spd": 90
    },
    "catchRate": 190,
    "baseExp": 152,
    "startMoves": [
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 32,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 35,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 39,
        "move": {
          "id": "fire_spin",
          "name": "Fire Spin",
          "type": "Fire",
          "power": 15,
          "accuracy": 70,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "trap": true
        }
      },
      {
        "level": 43,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      },
      {
        "level": 48,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 40,
        "speciesId": "rapidashjoe"
      }
    ]
  },
  "rapidashjoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 100,
      "def": 70,
      "spAtk": 80,
      "spDef": 80,
      "spd": 105
    },
    "catchRate": 60,
    "baseExp": 192,
    "startMoves": [
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "stomp",
        "name": "Stomp",
        "type": "Normal",
        "power": 65,
        "accuracy": 100,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.3
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 32,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 35,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 39,
        "move": {
          "id": "fire_spin",
          "name": "Fire Spin",
          "type": "Fire",
          "power": 15,
          "accuracy": 70,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "trap": true
        }
      },
      {
        "level": 47,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      },
      {
        "level": 55,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "slowpokejoe": {
    "type": "Water",
    "type2": "Psychic",
    "baseStats": {
      "hp": 90,
      "atk": 65,
      "def": 65,
      "spAtk": 40,
      "spDef": 40,
      "spd": 15
    },
    "catchRate": 190,
    "baseExp": 99,
    "startMoves": [
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 18,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 22,
        "move": {
          "id": "headbutt",
          "name": "Headbutt",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 27,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 33,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 40,
        "move": {
          "id": "amnesia",
          "name": "Amnesia",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spAtk": 2,
            "spDef": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 2
          }
        }
      },
      {
        "level": 48,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 37,
        "speciesId": "slowbrojoe"
      }
    ]
  },
  "slowbrojoe": {
    "type": "Water",
    "type2": "Psychic",
    "baseStats": {
      "hp": 95,
      "atk": 75,
      "def": 110,
      "spAtk": 80,
      "spDef": 80,
      "spd": 30
    },
    "catchRate": 75,
    "baseExp": 164,
    "startMoves": [
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      },
      {
        "id": "headbutt",
        "name": "Headbutt",
        "type": "Normal",
        "power": 70,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.3
      }
    ],
    "learnset": [
      {
        "level": 18,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 22,
        "move": {
          "id": "headbutt",
          "name": "Headbutt",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 27,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 33,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 37,
        "move": {
          "id": "withdraw",
          "name": "Withdraw",
          "type": "Water",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Water",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "amnesia",
          "name": "Amnesia",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spAtk": 2,
            "spDef": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 2
          }
        }
      },
      {
        "level": 55,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      }
    ],
    "evolutions": []
  },
  "magnemitejoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 25,
      "atk": 35,
      "def": 70,
      "spAtk": 95,
      "spDef": 95,
      "spd": 45
    },
    "catchRate": 190,
    "baseExp": 89,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 21,
        "move": {
          "id": "sonicboom",
          "name": "Sonic Boom",
          "type": "Normal",
          "power": 1,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "specialDamage": true
        }
      },
      {
        "level": 25,
        "move": {
          "id": "thundershock",
          "name": "Thunder Shock",
          "type": "Electric",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      },
      {
        "level": 29,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 35,
        "move": {
          "id": "thunder_wave",
          "name": "Thunder Wave",
          "type": "Electric",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 41,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 47,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 30,
        "speciesId": "magnetonjoe"
      }
    ]
  },
  "magnetonjoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 60,
      "def": 95,
      "spAtk": 120,
      "spDef": 120,
      "spd": 70
    },
    "catchRate": 60,
    "baseExp": 161,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sonicboom",
        "name": "Sonic Boom",
        "type": "Normal",
        "power": 1,
        "accuracy": 90,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "specialDamage": true
      },
      {
        "id": "thundershock",
        "name": "Thunder Shock",
        "type": "Electric",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 21,
        "move": {
          "id": "sonicboom",
          "name": "Sonic Boom",
          "type": "Normal",
          "power": 1,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "specialDamage": true
        }
      },
      {
        "level": 25,
        "move": {
          "id": "thundershock",
          "name": "Thunder Shock",
          "type": "Electric",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      },
      {
        "level": 29,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 38,
        "move": {
          "id": "thunder_wave",
          "name": "Thunder Wave",
          "type": "Electric",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 46,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 54,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      }
    ],
    "evolutions": []
  },
  "farfetchdjoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 52,
      "atk": 65,
      "def": 55,
      "spAtk": 58,
      "spDef": 58,
      "spd": 60
    },
    "catchRate": 45,
    "baseExp": 94,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 15,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 23,
        "move": {
          "id": "swords_dance",
          "name": "Swords Dance",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "atk": 2
          },
          "statChange": {
            "target": "self",
            "stat": "atk",
            "stages": 2
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 39,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      }
    ],
    "evolutions": []
  },
  "doduojoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 35,
      "atk": 85,
      "def": 45,
      "spAtk": 35,
      "spDef": 35,
      "spd": 75
    },
    "catchRate": 190,
    "baseExp": 96,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 24,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 30,
        "move": {
          "id": "drill_peck",
          "name": "Drill Peck",
          "type": "Flying",
          "power": 80,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 40,
        "move": {
          "id": "tri_attack",
          "name": "Tri Attack",
          "type": "Normal",
          "power": 80,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 44,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 31,
        "speciesId": "dodriojoe"
      }
    ]
  },
  "dodriojoe": {
    "type": "Normal",
    "type2": "Flying",
    "baseStats": {
      "hp": 60,
      "atk": 110,
      "def": 70,
      "spAtk": 60,
      "spDef": 60,
      "spd": 100
    },
    "catchRate": 45,
    "baseExp": 158,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "fury_attack",
        "name": "Fury Attack",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 24,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 30,
        "move": {
          "id": "drill_peck",
          "name": "Drill Peck",
          "type": "Flying",
          "power": 80,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Flying"
        }
      },
      {
        "level": 39,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 45,
        "move": {
          "id": "tri_attack",
          "name": "Tri Attack",
          "type": "Normal",
          "power": 80,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 51,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "seeljoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 45,
      "def": 55,
      "spAtk": 70,
      "spDef": 70,
      "spd": 45
    },
    "catchRate": 190,
    "baseExp": 100,
    "startMoves": [
      {
        "id": "headbutt",
        "name": "Headbutt",
        "type": "Normal",
        "power": 70,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.3
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "aurora_beam",
          "name": "Aurora Beam",
          "type": "Ice",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Ice",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "rest",
          "name": "Rest",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Psychic",
          "selfHeal": 1.0
        }
      },
      {
        "level": 45,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      },
      {
        "level": 50,
        "move": {
          "id": "ice_beam",
          "name": "Ice Beam",
          "type": "Ice",
          "power": 95,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 34,
        "speciesId": "dewgongjoe"
      }
    ]
  },
  "dewgongjoe": {
    "type": "Water",
    "type2": "Ice",
    "baseStats": {
      "hp": 90,
      "atk": 70,
      "def": 80,
      "spAtk": 95,
      "spDef": 95,
      "spd": 70
    },
    "catchRate": 75,
    "baseExp": 176,
    "startMoves": [
      {
        "id": "headbutt",
        "name": "Headbutt",
        "type": "Normal",
        "power": 70,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.3
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "aurora_beam",
        "name": "Aurora Beam",
        "type": "Ice",
        "power": 65,
        "accuracy": 100,
        "maxPp": 20,
        "category": "special",
        "vfx": "Ice",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1,
          "chance": 0.33
        }
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "aurora_beam",
          "name": "Aurora Beam",
          "type": "Ice",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Ice",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "rest",
          "name": "Rest",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Psychic",
          "selfHeal": 1.0
        }
      },
      {
        "level": 50,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      },
      {
        "level": 56,
        "move": {
          "id": "ice_beam",
          "name": "Ice Beam",
          "type": "Ice",
          "power": 95,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": []
  },
  "grimerjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 80,
      "atk": 80,
      "def": 50,
      "spAtk": 40,
      "spDef": 40,
      "spd": 25
    },
    "catchRate": 190,
    "baseExp": 90,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "poison_gas",
          "name": "Poison Gas",
          "type": "Poison",
          "power": 0,
          "accuracy": 55,
          "maxPp": 40,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 33,
        "move": {
          "id": "minimize",
          "name": "Minimize",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "eva": 1
          },
          "statChange": {
            "target": "self",
            "stat": "eva",
            "stages": 1
          }
        }
      },
      {
        "level": 37,
        "move": {
          "id": "sludge",
          "name": "Sludge",
          "type": "Poison",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.4
        }
      },
      {
        "level": 42,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 48,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 55,
        "move": {
          "id": "acid_armor",
          "name": "Acid Armor",
          "type": "Poison",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Poison",
          "statBoost": {
            "def": 2
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 38,
        "speciesId": "mukjoe"
      }
    ]
  },
  "mukjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 105,
      "atk": 105,
      "def": 75,
      "spAtk": 65,
      "spDef": 65,
      "spd": 50
    },
    "catchRate": 75,
    "baseExp": 157,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      },
      {
        "id": "poison_gas",
        "name": "Poison Gas",
        "type": "Poison",
        "power": 0,
        "accuracy": 55,
        "maxPp": 40,
        "category": "status",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "poison_gas",
          "name": "Poison Gas",
          "type": "Poison",
          "power": 0,
          "accuracy": 55,
          "maxPp": 40,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 33,
        "move": {
          "id": "minimize",
          "name": "Minimize",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "eva": 1
          },
          "statChange": {
            "target": "self",
            "stat": "eva",
            "stages": 1
          }
        }
      },
      {
        "level": 37,
        "move": {
          "id": "sludge",
          "name": "Sludge",
          "type": "Poison",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.4
        }
      },
      {
        "level": 45,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 53,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 60,
        "move": {
          "id": "acid_armor",
          "name": "Acid Armor",
          "type": "Poison",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Poison",
          "statBoost": {
            "def": 2
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "shellderjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 30,
      "atk": 65,
      "def": 100,
      "spAtk": 45,
      "spDef": 45,
      "spd": 40
    },
    "catchRate": 190,
    "baseExp": 97,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "withdraw",
        "name": "Withdraw",
        "type": "Water",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Water",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [
      {
        "level": 18,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 23,
        "move": {
          "id": "clamp",
          "name": "Clamp",
          "type": "Water",
          "power": 35,
          "accuracy": 75,
          "maxPp": 10,
          "category": "special",
          "vfx": "Water",
          "trap": true
        }
      },
      {
        "level": 30,
        "move": {
          "id": "aurora_beam",
          "name": "Aurora Beam",
          "type": "Ice",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Ice",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 39,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 50,
        "move": {
          "id": "ice_beam",
          "name": "Ice Beam",
          "type": "Ice",
          "power": 95,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "water_stone",
        "speciesId": "cloysterjoe"
      }
    ]
  },
  "cloysterjoe": {
    "type": "Water",
    "type2": "Ice",
    "baseStats": {
      "hp": 50,
      "atk": 95,
      "def": 180,
      "spAtk": 85,
      "spDef": 85,
      "spd": 70
    },
    "catchRate": 60,
    "baseExp": 203,
    "startMoves": [
      {
        "id": "withdraw",
        "name": "Withdraw",
        "type": "Water",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Water",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      },
      {
        "id": "supersonic",
        "name": "Supersonic",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal",
        "confuseChance": 1.0
      },
      {
        "id": "clamp",
        "name": "Clamp",
        "type": "Water",
        "power": 35,
        "accuracy": 75,
        "maxPp": 10,
        "category": "special",
        "vfx": "Water",
        "trap": true
      },
      {
        "id": "aurora_beam",
        "name": "Aurora Beam",
        "type": "Ice",
        "power": 65,
        "accuracy": 100,
        "maxPp": 20,
        "category": "special",
        "vfx": "Ice",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1,
          "chance": 0.33
        }
      }
    ],
    "learnset": [
      {
        "level": 50,
        "move": {
          "id": "spike_cannon",
          "name": "Spike Cannon",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      }
    ],
    "evolutions": []
  },
  "gastlyjoe": {
    "type": "Ghost",
    "type2": "Poison",
    "baseStats": {
      "hp": 30,
      "atk": 35,
      "def": 30,
      "spAtk": 100,
      "spDef": 100,
      "spd": 80
    },
    "catchRate": 190,
    "baseExp": 95,
    "startMoves": [
      {
        "id": "lick",
        "name": "Lick",
        "type": "Ghost",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Ghost",
        "statusEffect": "paralyze",
        "statusChance": 0.3
      },
      {
        "id": "confuse_ray",
        "name": "Confuse Ray",
        "type": "Ghost",
        "power": 0,
        "accuracy": 100,
        "maxPp": 10,
        "category": "status",
        "vfx": "Ghost",
        "confuseChance": 1.0
      },
      {
        "id": "night_shade",
        "name": "Night Shade",
        "type": "Ghost",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Ghost",
        "specialDamage": true
      }
    ],
    "learnset": [
      {
        "level": 27,
        "move": {
          "id": "hypnosis",
          "name": "Hypnosis",
          "type": "Psychic",
          "power": 0,
          "accuracy": 60,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 35,
        "move": {
          "id": "dream_eater",
          "name": "Dream Eater",
          "type": "Psychic",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Psychic",
          "drain": 0.5
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 25,
        "speciesId": "haunterjoe"
      }
    ]
  },
  "haunterjoe": {
    "type": "Ghost",
    "type2": "Poison",
    "baseStats": {
      "hp": 45,
      "atk": 50,
      "def": 45,
      "spAtk": 115,
      "spDef": 115,
      "spd": 95
    },
    "catchRate": 90,
    "baseExp": 126,
    "startMoves": [
      {
        "id": "lick",
        "name": "Lick",
        "type": "Ghost",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Ghost",
        "statusEffect": "paralyze",
        "statusChance": 0.3
      },
      {
        "id": "confuse_ray",
        "name": "Confuse Ray",
        "type": "Ghost",
        "power": 0,
        "accuracy": 100,
        "maxPp": 10,
        "category": "status",
        "vfx": "Ghost",
        "confuseChance": 1.0
      },
      {
        "id": "night_shade",
        "name": "Night Shade",
        "type": "Ghost",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Ghost",
        "specialDamage": true
      }
    ],
    "learnset": [
      {
        "level": 29,
        "move": {
          "id": "hypnosis",
          "name": "Hypnosis",
          "type": "Psychic",
          "power": 0,
          "accuracy": 60,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 38,
        "move": {
          "id": "dream_eater",
          "name": "Dream Eater",
          "type": "Psychic",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Psychic",
          "drain": 0.5
        }
      }
    ],
    "evolutions": [
      {
        "method": "trade",
        "stone": "joe_link_cable",
        "speciesId": "spectrajoe"
      }
    ]
  },
  "spectrajoe": {
    "type": "Ghost",
    "type2": "Poison",
    "baseStats": {
      "hp": 60,
      "atk": 65,
      "def": 60,
      "spAtk": 130,
      "spDef": 130,
      "spd": 110
    },
    "catchRate": 45,
    "baseExp": 190,
    "startMoves": [
      {
        "id": "lick",
        "name": "Lick",
        "type": "Ghost",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Ghost",
        "statusEffect": "paralyze",
        "statusChance": 0.3
      },
      {
        "id": "confuse_ray",
        "name": "Confuse Ray",
        "type": "Ghost",
        "power": 0,
        "accuracy": 100,
        "maxPp": 10,
        "category": "status",
        "vfx": "Ghost",
        "confuseChance": 1.0
      },
      {
        "id": "night_shade",
        "name": "Night Shade",
        "type": "Ghost",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Ghost",
        "specialDamage": true
      }
    ],
    "learnset": [
      {
        "level": 29,
        "move": {
          "id": "hypnosis",
          "name": "Hypnosis",
          "type": "Psychic",
          "power": 0,
          "accuracy": 60,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 38,
        "move": {
          "id": "dream_eater",
          "name": "Dream Eater",
          "type": "Psychic",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Psychic",
          "drain": 0.5
        }
      }
    ],
    "evolutions": []
  },
  "onixjoe": {
    "type": "Rock",
    "type2": "Ground",
    "baseStats": {
      "hp": 35,
      "atk": 45,
      "def": 160,
      "spAtk": 30,
      "spDef": 30,
      "spd": 70
    },
    "catchRate": 45,
    "baseExp": 108,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "screech",
        "name": "Screech",
        "type": "Normal",
        "power": 0,
        "accuracy": 85,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -2
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -2
        }
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "bind",
          "name": "Bind",
          "type": "Normal",
          "power": 15,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "trap": true
        }
      },
      {
        "level": 19,
        "move": {
          "id": "rock_throw",
          "name": "Rock Throw",
          "type": "Rock",
          "power": 50,
          "accuracy": 65,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Rock"
        }
      },
      {
        "level": 25,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 33,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": []
  },
  "drowzeejoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 60,
      "atk": 48,
      "def": 45,
      "spAtk": 90,
      "spDef": 90,
      "spd": 42
    },
    "catchRate": 190,
    "baseExp": 102,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "hypnosis",
        "name": "Hypnosis",
        "type": "Psychic",
        "power": 0,
        "accuracy": 60,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic",
        "statusEffect": "sleep",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 12,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 17,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 24,
        "move": {
          "id": "headbutt",
          "name": "Headbutt",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 29,
        "move": {
          "id": "poison_gas",
          "name": "Poison Gas",
          "type": "Poison",
          "power": 0,
          "accuracy": 55,
          "maxPp": 40,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 32,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 37,
        "move": {
          "id": "meditate",
          "name": "Meditate",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "atk": 1
          },
          "statChange": {
            "target": "self",
            "stat": "atk",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 26,
        "speciesId": "hypnojoe"
      }
    ]
  },
  "hypnojoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 85,
      "atk": 73,
      "def": 70,
      "spAtk": 115,
      "spDef": 115,
      "spd": 67
    },
    "catchRate": 75,
    "baseExp": 165,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "hypnosis",
        "name": "Hypnosis",
        "type": "Psychic",
        "power": 0,
        "accuracy": 60,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic",
        "statusEffect": "sleep",
        "statusChance": 1.0
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      },
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 12,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 17,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 24,
        "move": {
          "id": "headbutt",
          "name": "Headbutt",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 33,
        "move": {
          "id": "poison_gas",
          "name": "Poison Gas",
          "type": "Poison",
          "power": 0,
          "accuracy": 55,
          "maxPp": 40,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 37,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 43,
        "move": {
          "id": "meditate",
          "name": "Meditate",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "atk": 1
          },
          "statChange": {
            "target": "self",
            "stat": "atk",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": []
  },
  "krabbyjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 30,
      "atk": 105,
      "def": 90,
      "spAtk": 25,
      "spDef": 25,
      "spd": 50
    },
    "catchRate": 225,
    "baseExp": 115,
    "startMoves": [
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "vicegrip",
          "name": "Vice Grip",
          "type": "Normal",
          "power": 55,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 25,
        "move": {
          "id": "guillotine",
          "name": "Guillotine",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 30,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 35,
        "move": {
          "id": "crabhammer",
          "name": "Crabhammer",
          "type": "Water",
          "power": 90,
          "accuracy": 85,
          "maxPp": 10,
          "category": "special",
          "vfx": "Water",
          "highCrit": true
        }
      },
      {
        "level": 40,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 28,
        "speciesId": "kinglerjoe"
      }
    ]
  },
  "kinglerjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 55,
      "atk": 130,
      "def": 115,
      "spAtk": 50,
      "spDef": 50,
      "spd": 75
    },
    "catchRate": 60,
    "baseExp": 206,
    "startMoves": [
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "vicegrip",
        "name": "Vice Grip",
        "type": "Normal",
        "power": 55,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "vicegrip",
          "name": "Vice Grip",
          "type": "Normal",
          "power": 55,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 25,
        "move": {
          "id": "guillotine",
          "name": "Guillotine",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 34,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 42,
        "move": {
          "id": "crabhammer",
          "name": "Crabhammer",
          "type": "Water",
          "power": 90,
          "accuracy": 85,
          "maxPp": 10,
          "category": "special",
          "vfx": "Water",
          "highCrit": true
        }
      },
      {
        "level": 49,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": []
  },
  "voltorbjoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 40,
      "atk": 30,
      "def": 50,
      "spAtk": 55,
      "spDef": 55,
      "spd": 100
    },
    "catchRate": 190,
    "baseExp": 103,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "screech",
        "name": "Screech",
        "type": "Normal",
        "power": 0,
        "accuracy": 85,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -2
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -2
        }
      }
    ],
    "learnset": [
      {
        "level": 17,
        "move": {
          "id": "sonicboom",
          "name": "Sonic Boom",
          "type": "Normal",
          "power": 1,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "specialDamage": true
        }
      },
      {
        "level": 22,
        "move": {
          "id": "selfdestruct",
          "name": "Self-Destruct",
          "type": "Normal",
          "power": 130,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      },
      {
        "level": 29,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      },
      {
        "level": 36,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "explosion",
          "name": "Explosion",
          "type": "Normal",
          "power": 170,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 30,
        "speciesId": "electrodejoe"
      }
    ]
  },
  "electrodejoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 60,
      "atk": 50,
      "def": 70,
      "spAtk": 80,
      "spDef": 80,
      "spd": 140
    },
    "catchRate": 60,
    "baseExp": 150,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "screech",
        "name": "Screech",
        "type": "Normal",
        "power": 0,
        "accuracy": 85,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -2
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -2
        }
      },
      {
        "id": "sonicboom",
        "name": "Sonic Boom",
        "type": "Normal",
        "power": 1,
        "accuracy": 90,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "specialDamage": true
      }
    ],
    "learnset": [
      {
        "level": 17,
        "move": {
          "id": "sonicboom",
          "name": "Sonic Boom",
          "type": "Normal",
          "power": 1,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "specialDamage": true
        }
      },
      {
        "level": 22,
        "move": {
          "id": "selfdestruct",
          "name": "Self-Destruct",
          "type": "Normal",
          "power": 130,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      },
      {
        "level": 29,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      },
      {
        "level": 40,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 50,
        "move": {
          "id": "explosion",
          "name": "Explosion",
          "type": "Normal",
          "power": 170,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      }
    ],
    "evolutions": []
  },
  "exeggcutejoe": {
    "type": "Grass",
    "type2": "Psychic",
    "baseStats": {
      "hp": 60,
      "atk": 40,
      "def": 80,
      "spAtk": 60,
      "spDef": 60,
      "spd": 40
    },
    "catchRate": 90,
    "baseExp": 98,
    "startMoves": [
      {
        "id": "barrage",
        "name": "Barrage",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      },
      {
        "id": "hypnosis",
        "name": "Hypnosis",
        "type": "Psychic",
        "power": 0,
        "accuracy": 60,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic",
        "statusEffect": "sleep",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 25,
        "move": {
          "id": "reflect",
          "name": "Reflect",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "screen": "reflect"
        }
      },
      {
        "level": 28,
        "move": {
          "id": "leech_seed",
          "name": "Leech Seed",
          "type": "Grass",
          "power": 0,
          "accuracy": 90,
          "maxPp": 10,
          "category": "status",
          "vfx": "Grass",
          "leechSeed": true
        }
      },
      {
        "level": 32,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 37,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 42,
        "move": {
          "id": "solarbeam",
          "name": "Solar Beam",
          "type": "Grass",
          "power": 120,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Grass",
          "charge": true
        }
      },
      {
        "level": 48,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "leaf_stone",
        "speciesId": "exeggutorjoe"
      }
    ]
  },
  "exeggutorjoe": {
    "type": "Grass",
    "type2": "Psychic",
    "baseStats": {
      "hp": 95,
      "atk": 95,
      "def": 85,
      "spAtk": 125,
      "spDef": 125,
      "spd": 55
    },
    "catchRate": 45,
    "baseExp": 212,
    "startMoves": [
      {
        "id": "barrage",
        "name": "Barrage",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      },
      {
        "id": "hypnosis",
        "name": "Hypnosis",
        "type": "Psychic",
        "power": 0,
        "accuracy": 60,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic",
        "statusEffect": "sleep",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 28,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      }
    ],
    "evolutions": []
  },
  "cubonejoe": {
    "type": "Ground",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 50,
      "def": 95,
      "spAtk": 40,
      "spDef": 40,
      "spd": 35
    },
    "catchRate": 190,
    "baseExp": 87,
    "startMoves": [
      {
        "id": "bone_club",
        "name": "Bone Club",
        "type": "Ground",
        "power": 65,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Ground",
        "flinchChance": 0.1
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 25,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 38,
        "move": {
          "id": "thrash",
          "name": "Thrash",
          "type": "Normal",
          "power": 90,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "bonemerang",
          "name": "Bonemerang",
          "type": "Ground",
          "power": 50,
          "accuracy": 90,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground",
          "multiHit": [
            2,
            2
          ]
        }
      },
      {
        "level": 46,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 28,
        "speciesId": "marowakjoe"
      }
    ]
  },
  "marowakjoe": {
    "type": "Ground",
    "type2": null,
    "baseStats": {
      "hp": 60,
      "atk": 80,
      "def": 110,
      "spAtk": 50,
      "spDef": 50,
      "spd": 45
    },
    "catchRate": 75,
    "baseExp": 124,
    "startMoves": [
      {
        "id": "bone_club",
        "name": "Bone Club",
        "type": "Ground",
        "power": 65,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Ground",
        "flinchChance": 0.1
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "focus_energy",
        "name": "Focus Energy",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "focusEnergy": true
      }
    ],
    "learnset": [
      {
        "level": 25,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 33,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 41,
        "move": {
          "id": "thrash",
          "name": "Thrash",
          "type": "Normal",
          "power": 90,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 48,
        "move": {
          "id": "bonemerang",
          "name": "Bonemerang",
          "type": "Ground",
          "power": 50,
          "accuracy": 90,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Ground",
          "multiHit": [
            2,
            2
          ]
        }
      },
      {
        "level": 55,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "hitmonleejoe": {
    "type": "Fighting",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 120,
      "def": 53,
      "spAtk": 35,
      "spDef": 35,
      "spd": 87
    },
    "catchRate": 45,
    "baseExp": 139,
    "startMoves": [
      {
        "id": "double_kick",
        "name": "Double Kick",
        "type": "Fighting",
        "power": 30,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Fighting",
        "multiHit": [
          2,
          2
        ]
      },
      {
        "id": "meditate",
        "name": "Meditate",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Psychic",
        "statBoost": {
          "atk": 1
        },
        "statChange": {
          "target": "self",
          "stat": "atk",
          "stages": 1
        }
      }
    ],
    "learnset": [
      {
        "level": 33,
        "move": {
          "id": "rolling_kick",
          "name": "Rolling Kick",
          "type": "Fighting",
          "power": 60,
          "accuracy": 85,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Fighting",
          "flinchChance": 0.3
        }
      },
      {
        "level": 38,
        "move": {
          "id": "jump_kick",
          "name": "Jump Kick",
          "type": "Fighting",
          "power": 70,
          "accuracy": 95,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Fighting"
        }
      },
      {
        "level": 43,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 48,
        "move": {
          "id": "hi_jump_kick",
          "name": "High Jump Kick",
          "type": "Fighting",
          "power": 85,
          "accuracy": 90,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting"
        }
      },
      {
        "level": 53,
        "move": {
          "id": "mega_kick",
          "name": "Mega Kick",
          "type": "Normal",
          "power": 120,
          "accuracy": 75,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "hitmonchanjoe": {
    "type": "Fighting",
    "type2": null,
    "baseStats": {
      "hp": 50,
      "atk": 105,
      "def": 79,
      "spAtk": 35,
      "spDef": 35,
      "spd": 76
    },
    "catchRate": 45,
    "baseExp": 140,
    "startMoves": [
      {
        "id": "comet_punch",
        "name": "Comet Punch",
        "type": "Normal",
        "power": 18,
        "accuracy": 85,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      },
      {
        "id": "agility",
        "name": "Agility",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Psychic",
        "statBoost": {
          "spd": 2
        },
        "statChange": {
          "target": "self",
          "stat": "spd",
          "stages": 2
        }
      }
    ],
    "learnset": [
      {
        "level": 33,
        "move": {
          "id": "fire_punch",
          "name": "Fire Punch",
          "type": "Fire",
          "power": 75,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 38,
        "move": {
          "id": "ice_punch",
          "name": "Ice Punch",
          "type": "Ice",
          "power": 75,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      },
      {
        "level": 43,
        "move": {
          "id": "thunderpunch",
          "name": "Thunder Punch",
          "type": "Electric",
          "power": 75,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      },
      {
        "level": 48,
        "move": {
          "id": "mega_punch",
          "name": "Mega Punch",
          "type": "Normal",
          "power": 80,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 53,
        "move": {
          "id": "counter",
          "name": "Counter",
          "type": "Fighting",
          "power": 1,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "priority": -1
        }
      }
    ],
    "evolutions": []
  },
  "lickitungjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 90,
      "atk": 55,
      "def": 75,
      "spAtk": 60,
      "spDef": 60,
      "spd": 30
    },
    "catchRate": 45,
    "baseExp": 127,
    "startMoves": [
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      },
      {
        "id": "supersonic",
        "name": "Supersonic",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal",
        "confuseChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 7,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 15,
        "move": {
          "id": "disable",
          "name": "Disable",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 23,
        "move": {
          "id": "defense_curl",
          "name": "Defense Curl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 31,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 39,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      }
    ],
    "evolutions": []
  },
  "koffingjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 40,
      "atk": 65,
      "def": 95,
      "spAtk": 60,
      "spDef": 60,
      "spd": 35
    },
    "catchRate": 190,
    "baseExp": 114,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "smog",
        "name": "Smog",
        "type": "Poison",
        "power": 20,
        "accuracy": 70,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 0.4
      }
    ],
    "learnset": [
      {
        "level": 32,
        "move": {
          "id": "sludge",
          "name": "Sludge",
          "type": "Poison",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.4
        }
      },
      {
        "level": 37,
        "move": {
          "id": "smokescreen",
          "name": "Smokescreen",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "selfdestruct",
          "name": "Self-Destruct",
          "type": "Normal",
          "power": 130,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      },
      {
        "level": 45,
        "move": {
          "id": "haze",
          "name": "Haze",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      },
      {
        "level": 48,
        "move": {
          "id": "explosion",
          "name": "Explosion",
          "type": "Normal",
          "power": 170,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 35,
        "speciesId": "weezingjoe"
      }
    ]
  },
  "weezingjoe": {
    "type": "Poison",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 90,
      "def": 120,
      "spAtk": 85,
      "spDef": 85,
      "spd": 60
    },
    "catchRate": 60,
    "baseExp": 173,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "smog",
        "name": "Smog",
        "type": "Poison",
        "power": 20,
        "accuracy": 70,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 0.4
      },
      {
        "id": "sludge",
        "name": "Sludge",
        "type": "Poison",
        "power": 65,
        "accuracy": 100,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Poison",
        "statusEffect": "poison",
        "statusChance": 0.4
      }
    ],
    "learnset": [
      {
        "level": 32,
        "move": {
          "id": "sludge",
          "name": "Sludge",
          "type": "Poison",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.4
        }
      },
      {
        "level": 39,
        "move": {
          "id": "smokescreen",
          "name": "Smokescreen",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 43,
        "move": {
          "id": "selfdestruct",
          "name": "Self-Destruct",
          "type": "Normal",
          "power": 130,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      },
      {
        "level": 49,
        "move": {
          "id": "haze",
          "name": "Haze",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      },
      {
        "level": 53,
        "move": {
          "id": "explosion",
          "name": "Explosion",
          "type": "Normal",
          "power": 170,
          "accuracy": 100,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "explode": true
        }
      }
    ],
    "evolutions": []
  },
  "rhyhornjoe": {
    "type": "Ground",
    "type2": "Rock",
    "baseStats": {
      "hp": 80,
      "atk": 85,
      "def": 95,
      "spAtk": 30,
      "spDef": 30,
      "spd": 25
    },
    "catchRate": 120,
    "baseExp": 135,
    "startMoves": [
      {
        "id": "horn_attack",
        "name": "Horn Attack",
        "type": "Normal",
        "power": 65,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 35,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 45,
        "move": {
          "id": "horn_drill",
          "name": "Horn Drill",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 50,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 55,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 42,
        "speciesId": "rhydonjoe"
      }
    ]
  },
  "rhydonjoe": {
    "type": "Ground",
    "type2": "Rock",
    "baseStats": {
      "hp": 105,
      "atk": 130,
      "def": 120,
      "spAtk": 45,
      "spDef": 45,
      "spd": 40
    },
    "catchRate": 60,
    "baseExp": 204,
    "startMoves": [
      {
        "id": "horn_attack",
        "name": "Horn Attack",
        "type": "Normal",
        "power": 65,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "stomp",
        "name": "Stomp",
        "type": "Normal",
        "power": 65,
        "accuracy": 100,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.3
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "fury_attack",
        "name": "Fury Attack",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      }
    ],
    "learnset": [
      {
        "level": 30,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 35,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 48,
        "move": {
          "id": "horn_drill",
          "name": "Horn Drill",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 55,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 64,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": []
  },
  "chanseyjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 250,
      "atk": 5,
      "def": 5,
      "spAtk": 105,
      "spDef": 105,
      "spd": 50
    },
    "catchRate": 30,
    "baseExp": 255,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "doubleslap",
        "name": "Double Slap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 10,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      }
    ],
    "learnset": [
      {
        "level": 24,
        "move": {
          "id": "sing",
          "name": "Sing",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 30,
        "move": {
          "id": "growl",
          "name": "Growl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "atk": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "atk",
            "stages": -1
          }
        }
      },
      {
        "level": 38,
        "move": {
          "id": "minimize",
          "name": "Minimize",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "eva": 1
          },
          "statChange": {
            "target": "self",
            "stat": "eva",
            "stages": 1
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "defense_curl",
          "name": "Defense Curl",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 48,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      },
      {
        "level": 54,
        "move": {
          "id": "double_edge",
          "name": "Double-Edge",
          "type": "Normal",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": []
  },
  "tangelajoe": {
    "type": "Grass",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 55,
      "def": 115,
      "spAtk": 100,
      "spDef": 100,
      "spd": 60
    },
    "catchRate": 45,
    "baseExp": 166,
    "startMoves": [
      {
        "id": "constrict",
        "name": "Constrict",
        "type": "Normal",
        "power": 10,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "bind",
        "name": "Bind",
        "type": "Normal",
        "power": 15,
        "accuracy": 75,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      }
    ],
    "learnset": [
      {
        "level": 29,
        "move": {
          "id": "absorb",
          "name": "Absorb",
          "type": "Grass",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Grass",
          "drain": 0.5
        }
      },
      {
        "level": 32,
        "move": {
          "id": "poisonpowder",
          "name": "Poison Powder",
          "type": "Poison",
          "power": 0,
          "accuracy": 75,
          "maxPp": 35,
          "category": "status",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 1.0
        }
      },
      {
        "level": 36,
        "move": {
          "id": "stun_spore",
          "name": "Stun Spore",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 30,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 39,
        "move": {
          "id": "sleep_powder",
          "name": "Sleep Powder",
          "type": "Grass",
          "power": 0,
          "accuracy": 75,
          "maxPp": 15,
          "category": "status",
          "vfx": "Grass",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 45,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 49,
        "move": {
          "id": "growth",
          "name": "Growth",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "spAtk": 1,
            "spDef": 1
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 1
          }
        }
      }
    ],
    "evolutions": []
  },
  "kangaskhanjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 105,
      "atk": 95,
      "def": 80,
      "spAtk": 40,
      "spDef": 40,
      "spd": 90
    },
    "catchRate": 45,
    "baseExp": 175,
    "startMoves": [
      {
        "id": "comet_punch",
        "name": "Comet Punch",
        "type": "Normal",
        "power": 18,
        "accuracy": 85,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "multiHit": [
          2,
          5
        ]
      },
      {
        "id": "rage",
        "name": "Rage",
        "type": "Normal",
        "power": 20,
        "accuracy": 100,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 26,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 36,
        "move": {
          "id": "mega_punch",
          "name": "Mega Punch",
          "type": "Normal",
          "power": 80,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 41,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 46,
        "move": {
          "id": "dizzy_punch",
          "name": "Dizzy Punch",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "horseajoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 30,
      "atk": 40,
      "def": 70,
      "spAtk": 70,
      "spDef": 70,
      "spd": 60
    },
    "catchRate": 225,
    "baseExp": 83,
    "startMoves": [
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      }
    ],
    "learnset": [
      {
        "level": 19,
        "move": {
          "id": "smokescreen",
          "name": "Smokescreen",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 24,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 30,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 37,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 45,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 32,
        "speciesId": "seadrajoe"
      }
    ]
  },
  "seadrajoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 55,
      "atk": 65,
      "def": 95,
      "spAtk": 95,
      "spDef": 95,
      "spd": 85
    },
    "catchRate": 75,
    "baseExp": 155,
    "startMoves": [
      {
        "id": "bubble",
        "name": "Bubble",
        "type": "Water",
        "power": 20,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Water",
        "targetStatDrop": {
          "spd": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spd",
          "stages": -1,
          "chance": 0.33
        }
      },
      {
        "id": "smokescreen",
        "name": "Smokescreen",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 19,
        "move": {
          "id": "smokescreen",
          "name": "Smokescreen",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 24,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 30,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 41,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 52,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "goldeenjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 45,
      "atk": 67,
      "def": 60,
      "spAtk": 50,
      "spDef": 50,
      "spd": 63
    },
    "catchRate": 225,
    "baseExp": 111,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 19,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 24,
        "move": {
          "id": "horn_attack",
          "name": "Horn Attack",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 30,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 37,
        "move": {
          "id": "waterfall",
          "name": "Waterfall",
          "type": "Water",
          "power": 80,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 45,
        "move": {
          "id": "horn_drill",
          "name": "Horn Drill",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 54,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 33,
        "speciesId": "seakingjoe"
      }
    ]
  },
  "seakingjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 80,
      "atk": 92,
      "def": 65,
      "spAtk": 80,
      "spDef": 80,
      "spd": 68
    },
    "catchRate": 60,
    "baseExp": 170,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "tail_whip",
        "name": "Tail Whip",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "supersonic",
        "name": "Supersonic",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal",
        "confuseChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 19,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 24,
        "move": {
          "id": "horn_attack",
          "name": "Horn Attack",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 30,
        "move": {
          "id": "fury_attack",
          "name": "Fury Attack",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 39,
        "move": {
          "id": "waterfall",
          "name": "Waterfall",
          "type": "Water",
          "power": 80,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 48,
        "move": {
          "id": "horn_drill",
          "name": "Horn Drill",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 54,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "staryujoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 30,
      "atk": 45,
      "def": 55,
      "spAtk": 70,
      "spDef": 70,
      "spd": 85
    },
    "catchRate": 225,
    "baseExp": 106,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 17,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 22,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 27,
        "move": {
          "id": "recover",
          "name": "Recover",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "selfHeal": 0.5
        }
      },
      {
        "level": 32,
        "move": {
          "id": "swift",
          "name": "Swift",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 37,
        "move": {
          "id": "minimize",
          "name": "Minimize",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "eva": 1
          },
          "statChange": {
            "target": "self",
            "stat": "eva",
            "stages": 1
          }
        }
      },
      {
        "level": 42,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      },
      {
        "level": 47,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "water_stone",
        "speciesId": "starmiejoe"
      }
    ]
  },
  "starmiejoe": {
    "type": "Water",
    "type2": "Psychic",
    "baseStats": {
      "hp": 60,
      "atk": 75,
      "def": 85,
      "spAtk": 100,
      "spDef": 100,
      "spd": 115
    },
    "catchRate": 60,
    "baseExp": 207,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      },
      {
        "id": "harden",
        "name": "Harden",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [],
    "evolutions": []
  },
  "mrmimejoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 40,
      "atk": 45,
      "def": 65,
      "spAtk": 100,
      "spDef": 100,
      "spd": 90
    },
    "catchRate": 45,
    "baseExp": 136,
    "startMoves": [
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      },
      {
        "id": "barrier",
        "name": "Barrier",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Psychic",
        "statBoost": {
          "def": 2
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 2
        }
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "confusion",
          "name": "Confusion",
          "type": "Psychic",
          "power": 50,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 23,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      },
      {
        "level": 31,
        "move": {
          "id": "doubleslap",
          "name": "Double Slap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 39,
        "move": {
          "id": "meditate",
          "name": "Meditate",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "atk": 1
          },
          "statChange": {
            "target": "self",
            "stat": "atk",
            "stages": 1
          }
        }
      },
      {
        "level": 47,
        "move": {
          "id": "substitute",
          "name": "Substitute",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "scytherjoe": {
    "type": "Bug",
    "type2": "Flying",
    "baseStats": {
      "hp": 70,
      "atk": 110,
      "def": 80,
      "spAtk": 55,
      "spDef": 55,
      "spd": 105
    },
    "catchRate": 45,
    "baseExp": 187,
    "startMoves": [
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      }
    ],
    "learnset": [
      {
        "level": 17,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 20,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 24,
        "move": {
          "id": "double_team",
          "name": "Double Team",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "eva": 1
          },
          "statChange": {
            "target": "self",
            "stat": "eva",
            "stages": 1
          }
        }
      },
      {
        "level": 29,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 35,
        "move": {
          "id": "swords_dance",
          "name": "Swords Dance",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "atk": 2
          },
          "statChange": {
            "target": "self",
            "stat": "atk",
            "stages": 2
          }
        }
      },
      {
        "level": 42,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "jynxjoe": {
    "type": "Ice",
    "type2": "Psychic",
    "baseStats": {
      "hp": 65,
      "atk": 50,
      "def": 35,
      "spAtk": 95,
      "spDef": 95,
      "spd": 95
    },
    "catchRate": 45,
    "baseExp": 137,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "lovely_kiss",
        "name": "Lovely Kiss",
        "type": "Normal",
        "power": 0,
        "accuracy": 75,
        "maxPp": 10,
        "category": "status",
        "vfx": "Normal",
        "statusEffect": "sleep",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 18,
        "move": {
          "id": "lick",
          "name": "Lick",
          "type": "Ghost",
          "power": 20,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Ghost",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      },
      {
        "level": 23,
        "move": {
          "id": "doubleslap",
          "name": "Double Slap",
          "type": "Normal",
          "power": 15,
          "accuracy": 85,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 31,
        "move": {
          "id": "ice_punch",
          "name": "Ice Punch",
          "type": "Ice",
          "power": 75,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      },
      {
        "level": 39,
        "move": {
          "id": "body_slam",
          "name": "Body Slam",
          "type": "Normal",
          "power": 85,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      },
      {
        "level": 47,
        "move": {
          "id": "thrash",
          "name": "Thrash",
          "type": "Normal",
          "power": 90,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 58,
        "move": {
          "id": "blizzard",
          "name": "Blizzard",
          "type": "Ice",
          "power": 120,
          "accuracy": 90,
          "maxPp": 5,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": []
  },
  "electabuzzjoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 83,
      "def": 57,
      "spAtk": 85,
      "spDef": 85,
      "spd": 105
    },
    "catchRate": 45,
    "baseExp": 156,
    "startMoves": [
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 34,
        "move": {
          "id": "thundershock",
          "name": "Thunder Shock",
          "type": "Electric",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      },
      {
        "level": 37,
        "move": {
          "id": "screech",
          "name": "Screech",
          "type": "Normal",
          "power": 0,
          "accuracy": 85,
          "maxPp": 40,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -2
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -2
          }
        }
      },
      {
        "level": 42,
        "move": {
          "id": "thunderpunch",
          "name": "Thunder Punch",
          "type": "Electric",
          "power": 75,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      },
      {
        "level": 49,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      },
      {
        "level": 54,
        "move": {
          "id": "thunder",
          "name": "Thunder",
          "type": "Electric",
          "power": 120,
          "accuracy": 70,
          "maxPp": 10,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": []
  },
  "magmajoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 95,
      "def": 57,
      "spAtk": 85,
      "spDef": 85,
      "spd": 93
    },
    "catchRate": 45,
    "baseExp": 167,
    "startMoves": [
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 36,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 39,
        "move": {
          "id": "confuse_ray",
          "name": "Confuse Ray",
          "type": "Ghost",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Ghost",
          "confuseChance": 1.0
        }
      },
      {
        "level": 43,
        "move": {
          "id": "fire_punch",
          "name": "Fire Punch",
          "type": "Fire",
          "power": 75,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 48,
        "move": {
          "id": "smokescreen",
          "name": "Smokescreen",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "acc": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "acc",
            "stages": -1
          }
        }
      },
      {
        "level": 52,
        "move": {
          "id": "smog",
          "name": "Smog",
          "type": "Poison",
          "power": 20,
          "accuracy": 70,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Poison",
          "statusEffect": "poison",
          "statusChance": 0.4
        }
      },
      {
        "level": 55,
        "move": {
          "id": "flamethrower",
          "name": "Flamethrower",
          "type": "Fire",
          "power": 95,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": []
  },
  "pinsirjoe": {
    "type": "Bug",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 125,
      "def": 100,
      "spAtk": 55,
      "spDef": 55,
      "spd": 85
    },
    "catchRate": 45,
    "baseExp": 200,
    "startMoves": [
      {
        "id": "vicegrip",
        "name": "Vice Grip",
        "type": "Normal",
        "power": 55,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 25,
        "move": {
          "id": "seismic_toss",
          "name": "Seismic Toss",
          "type": "Fighting",
          "power": 1,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Fighting",
          "specialDamage": true
        }
      },
      {
        "level": 30,
        "move": {
          "id": "guillotine",
          "name": "Guillotine",
          "type": "Normal",
          "power": 1,
          "accuracy": 30,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "ohko": true
        }
      },
      {
        "level": 36,
        "move": {
          "id": "focus_energy",
          "name": "Focus Energy",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "focusEnergy": true
        }
      },
      {
        "level": 43,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 49,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 54,
        "move": {
          "id": "swords_dance",
          "name": "Swords Dance",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "atk": 2
          },
          "statChange": {
            "target": "self",
            "stat": "atk",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "taurosjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 75,
      "atk": 100,
      "def": 95,
      "spAtk": 70,
      "spDef": 70,
      "spd": 110
    },
    "catchRate": 45,
    "baseExp": 211,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 21,
        "move": {
          "id": "stomp",
          "name": "Stomp",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.3
        }
      },
      {
        "level": 28,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 51,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": []
  },
  "magikarpjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 20,
      "atk": 10,
      "def": 55,
      "spAtk": 20,
      "spDef": 20,
      "spd": 80
    },
    "catchRate": 255,
    "baseExp": 20,
    "startMoves": [
      {
        "id": "splash",
        "name": "Splash",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 15,
        "move": {
          "id": "tackle",
          "name": "Tackle",
          "type": "Normal",
          "power": 35,
          "accuracy": 95,
          "maxPp": 35,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 20,
        "speciesId": "gyaradosjoe"
      }
    ]
  },
  "gyaradosjoe": {
    "type": "Water",
    "type2": "Flying",
    "baseStats": {
      "hp": 95,
      "atk": 125,
      "def": 79,
      "spAtk": 100,
      "spDef": 100,
      "spd": 81
    },
    "catchRate": 45,
    "baseExp": 214,
    "startMoves": [
      {
        "id": "bite",
        "name": "Bite",
        "type": "Normal",
        "power": 60,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.1
      },
      {
        "id": "dragon_rage",
        "name": "Dragon Rage",
        "type": "Dragon",
        "power": 1,
        "accuracy": 100,
        "maxPp": 10,
        "category": "special",
        "vfx": "Dragon",
        "specialDamage": true
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "hydro_pump",
        "name": "Hydro Pump",
        "type": "Water",
        "power": 120,
        "accuracy": 80,
        "maxPp": 5,
        "category": "special",
        "vfx": "Water"
      }
    ],
    "learnset": [
      {
        "level": 20,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 25,
        "move": {
          "id": "dragon_rage",
          "name": "Dragon Rage",
          "type": "Dragon",
          "power": 1,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Dragon",
          "specialDamage": true
        }
      },
      {
        "level": 32,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 41,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 52,
        "move": {
          "id": "hyper_beam",
          "name": "Hyper Beam",
          "type": "Normal",
          "power": 150,
          "accuracy": 90,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "recharge": true
        }
      }
    ],
    "evolutions": []
  },
  "frostajoe": {
    "type": "Water",
    "type2": "Ice",
    "baseStats": {
      "hp": 130,
      "atk": 85,
      "def": 80,
      "spAtk": 95,
      "spDef": 95,
      "spd": 60
    },
    "catchRate": 45,
    "baseExp": 219,
    "startMoves": [
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      },
      {
        "id": "growl",
        "name": "Growl",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "atk": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "atk",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 16,
        "move": {
          "id": "sing",
          "name": "Sing",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 15,
          "category": "status",
          "vfx": "Normal",
          "statusEffect": "sleep",
          "statusChance": 1.0
        }
      },
      {
        "level": 20,
        "move": {
          "id": "mist",
          "name": "Mist",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      },
      {
        "level": 25,
        "move": {
          "id": "body_slam",
          "name": "Body Slam",
          "type": "Normal",
          "power": 85,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      },
      {
        "level": 31,
        "move": {
          "id": "confuse_ray",
          "name": "Confuse Ray",
          "type": "Ghost",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Ghost",
          "confuseChance": 1.0
        }
      },
      {
        "level": 38,
        "move": {
          "id": "ice_beam",
          "name": "Ice Beam",
          "type": "Ice",
          "power": 95,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      },
      {
        "level": 46,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "dittojoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 48,
      "atk": 48,
      "def": 48,
      "spAtk": 48,
      "spDef": 48,
      "spd": 48
    },
    "catchRate": 35,
    "baseExp": 61,
    "startMoves": [
      {
        "id": "transform",
        "name": "Transform",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 10,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [],
    "evolutions": []
  },
  "eeveejoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 55,
      "atk": 55,
      "def": 50,
      "spAtk": 65,
      "spDef": 65,
      "spd": 55
    },
    "catchRate": 45,
    "baseExp": 92,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 27,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 37,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 45,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      }
    ],
    "evolutions": [
      {
        "method": "stone",
        "stone": "fire_stone",
        "speciesId": "flareonjoe"
      },
      {
        "method": "stone",
        "stone": "thunder_stone",
        "speciesId": "jolteonjoe"
      },
      {
        "method": "stone",
        "stone": "water_stone",
        "speciesId": "vaporeonjoe"
      }
    ]
  },
  "vaporeonjoe": {
    "type": "Water",
    "type2": null,
    "baseStats": {
      "hp": 130,
      "atk": 65,
      "def": 60,
      "spAtk": 110,
      "spDef": 110,
      "spd": 65
    },
    "catchRate": 45,
    "baseExp": 196,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      },
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      },
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      }
    ],
    "learnset": [
      {
        "level": 27,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "water_gun",
          "name": "Water Gun",
          "type": "Water",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Water"
        }
      },
      {
        "level": 37,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 42,
        "move": {
          "id": "acid_armor",
          "name": "Acid Armor",
          "type": "Poison",
          "power": 0,
          "accuracy": 100,
          "maxPp": 40,
          "category": "status",
          "vfx": "Poison",
          "statBoost": {
            "def": 2
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 2
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "haze",
          "name": "Haze",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      },
      {
        "level": 48,
        "move": {
          "id": "mist",
          "name": "Mist",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      },
      {
        "level": 54,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "jolteonjoe": {
    "type": "Electric",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 65,
      "def": 60,
      "spAtk": 110,
      "spDef": 110,
      "spd": 130
    },
    "catchRate": 45,
    "baseExp": 197,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      },
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      },
      {
        "id": "thundershock",
        "name": "Thunder Shock",
        "type": "Electric",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 27,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "thundershock",
          "name": "Thunder Shock",
          "type": "Electric",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      },
      {
        "level": 37,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "thunder_wave",
          "name": "Thunder Wave",
          "type": "Electric",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 42,
        "move": {
          "id": "double_kick",
          "name": "Double Kick",
          "type": "Fighting",
          "power": 30,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Fighting",
          "multiHit": [
            2,
            2
          ]
        }
      },
      {
        "level": 44,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 48,
        "move": {
          "id": "pin_missile",
          "name": "Pin Missile",
          "type": "Bug",
          "power": 14,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Bug",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 54,
        "move": {
          "id": "thunder",
          "name": "Thunder",
          "type": "Electric",
          "power": 120,
          "accuracy": 70,
          "maxPp": 10,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": []
  },
  "flareonjoe": {
    "type": "Fire",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 130,
      "def": 60,
      "spAtk": 110,
      "spDef": 110,
      "spd": 65
    },
    "catchRate": 45,
    "baseExp": 198,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sand_attack",
        "name": "Sand Attack",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 15,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "acc": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "acc",
          "stages": -1
        }
      },
      {
        "id": "quick_attack",
        "name": "Quick Attack",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "physical",
        "vfx": "Normal",
        "priority": 1
      },
      {
        "id": "ember",
        "name": "Ember",
        "type": "Fire",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Fire",
        "statusEffect": "burn",
        "statusChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 27,
        "move": {
          "id": "quick_attack",
          "name": "Quick Attack",
          "type": "Normal",
          "power": 40,
          "accuracy": 100,
          "maxPp": 30,
          "category": "physical",
          "vfx": "Normal",
          "priority": 1
        }
      },
      {
        "level": 31,
        "move": {
          "id": "ember",
          "name": "Ember",
          "type": "Fire",
          "power": 40,
          "accuracy": 100,
          "maxPp": 25,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      },
      {
        "level": 37,
        "move": {
          "id": "tail_whip",
          "name": "Tail Whip",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 40,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 42,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "fire_spin",
          "name": "Fire Spin",
          "type": "Fire",
          "power": 15,
          "accuracy": 70,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "trap": true
        }
      },
      {
        "level": 48,
        "move": {
          "id": "rage",
          "name": "Rage",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 54,
        "move": {
          "id": "flamethrower",
          "name": "Flamethrower",
          "type": "Fire",
          "power": 95,
          "accuracy": 100,
          "maxPp": 15,
          "category": "special",
          "vfx": "Fire",
          "statusEffect": "burn",
          "statusChance": 0.1
        }
      }
    ],
    "evolutions": []
  },
  "porygonjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 65,
      "atk": 60,
      "def": 70,
      "spAtk": 75,
      "spDef": 75,
      "spd": 40
    },
    "catchRate": 45,
    "baseExp": 130,
    "startMoves": [
      {
        "id": "tackle",
        "name": "Tackle",
        "type": "Normal",
        "power": 35,
        "accuracy": 95,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "sharpen",
        "name": "Sharpen",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "atk": 1
        },
        "statChange": {
          "target": "self",
          "stat": "atk",
          "stages": 1
        }
      },
      {
        "id": "conversion",
        "name": "Conversion",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 23,
        "move": {
          "id": "psybeam",
          "name": "Psybeam",
          "type": "Psychic",
          "power": 65,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Psychic",
          "confuseChance": 0.1
        }
      },
      {
        "level": 28,
        "move": {
          "id": "recover",
          "name": "Recover",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "selfHeal": 0.5
        }
      },
      {
        "level": 35,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 42,
        "move": {
          "id": "tri_attack",
          "name": "Tri Attack",
          "type": "Normal",
          "power": 80,
          "accuracy": 100,
          "maxPp": 10,
          "category": "physical",
          "vfx": "Normal"
        }
      }
    ],
    "evolutions": []
  },
  "omanytejoe": {
    "type": "Rock",
    "type2": "Water",
    "baseStats": {
      "hp": 35,
      "atk": 40,
      "def": 100,
      "spAtk": 90,
      "spDef": 90,
      "spd": 35
    },
    "catchRate": 45,
    "baseExp": 120,
    "startMoves": [
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      },
      {
        "id": "withdraw",
        "name": "Withdraw",
        "type": "Water",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Water",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [
      {
        "level": 34,
        "move": {
          "id": "horn_attack",
          "name": "Horn Attack",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 39,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 46,
        "move": {
          "id": "spike_cannon",
          "name": "Spike Cannon",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 53,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 40,
        "speciesId": "omastarjoe"
      }
    ]
  },
  "omastarjoe": {
    "type": "Rock",
    "type2": "Water",
    "baseStats": {
      "hp": 70,
      "atk": 60,
      "def": 125,
      "spAtk": 115,
      "spDef": 115,
      "spd": 55
    },
    "catchRate": 45,
    "baseExp": 199,
    "startMoves": [
      {
        "id": "water_gun",
        "name": "Water Gun",
        "type": "Water",
        "power": 40,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Water"
      },
      {
        "id": "withdraw",
        "name": "Withdraw",
        "type": "Water",
        "power": 0,
        "accuracy": 100,
        "maxPp": 40,
        "category": "status",
        "vfx": "Water",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      },
      {
        "id": "horn_attack",
        "name": "Horn Attack",
        "type": "Normal",
        "power": 65,
        "accuracy": 100,
        "maxPp": 25,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 34,
        "move": {
          "id": "horn_attack",
          "name": "Horn Attack",
          "type": "Normal",
          "power": 65,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 39,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 44,
        "move": {
          "id": "spike_cannon",
          "name": "Spike Cannon",
          "type": "Normal",
          "power": 20,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "multiHit": [
            2,
            5
          ]
        }
      },
      {
        "level": 49,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "kabutojoe": {
    "type": "Rock",
    "type2": "Water",
    "baseStats": {
      "hp": 30,
      "atk": 80,
      "def": 90,
      "spAtk": 45,
      "spDef": 45,
      "spd": 55
    },
    "catchRate": 45,
    "baseExp": 119,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "harden",
        "name": "Harden",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      }
    ],
    "learnset": [
      {
        "level": 34,
        "move": {
          "id": "absorb",
          "name": "Absorb",
          "type": "Grass",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Grass",
          "drain": 0.5
        }
      },
      {
        "level": 39,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 44,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 49,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 40,
        "speciesId": "kabutopsjoe"
      }
    ]
  },
  "kabutopsjoe": {
    "type": "Rock",
    "type2": "Water",
    "baseStats": {
      "hp": 60,
      "atk": 115,
      "def": 105,
      "spAtk": 70,
      "spDef": 70,
      "spd": 80
    },
    "catchRate": 45,
    "baseExp": 201,
    "startMoves": [
      {
        "id": "scratch",
        "name": "Scratch",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "harden",
        "name": "Harden",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "statBoost": {
          "def": 1
        },
        "statChange": {
          "target": "self",
          "stat": "def",
          "stages": 1
        }
      },
      {
        "id": "absorb",
        "name": "Absorb",
        "type": "Grass",
        "power": 20,
        "accuracy": 100,
        "maxPp": 20,
        "category": "special",
        "vfx": "Grass",
        "drain": 0.5
      }
    ],
    "learnset": [
      {
        "level": 34,
        "move": {
          "id": "absorb",
          "name": "Absorb",
          "type": "Grass",
          "power": 20,
          "accuracy": 100,
          "maxPp": 20,
          "category": "special",
          "vfx": "Grass",
          "drain": 0.5
        }
      },
      {
        "level": 39,
        "move": {
          "id": "slash",
          "name": "Slash",
          "type": "Normal",
          "power": 70,
          "accuracy": 100,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "highCrit": true
        }
      },
      {
        "level": 46,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 53,
        "move": {
          "id": "hydro_pump",
          "name": "Hydro Pump",
          "type": "Water",
          "power": 120,
          "accuracy": 80,
          "maxPp": 5,
          "category": "special",
          "vfx": "Water"
        }
      }
    ],
    "evolutions": []
  },
  "aerodactyljoe": {
    "type": "Rock",
    "type2": "Flying",
    "baseStats": {
      "hp": 80,
      "atk": 105,
      "def": 65,
      "spAtk": 60,
      "spDef": 60,
      "spd": 130
    },
    "catchRate": 45,
    "baseExp": 202,
    "startMoves": [
      {
        "id": "wing_attack",
        "name": "Wing Attack",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "agility",
        "name": "Agility",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Psychic",
        "statBoost": {
          "spd": 2
        },
        "statChange": {
          "target": "self",
          "stat": "spd",
          "stages": 2
        }
      }
    ],
    "learnset": [
      {
        "level": 33,
        "move": {
          "id": "supersonic",
          "name": "Supersonic",
          "type": "Normal",
          "power": 0,
          "accuracy": 55,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "confuseChance": 1.0
        }
      },
      {
        "level": 38,
        "move": {
          "id": "bite",
          "name": "Bite",
          "type": "Normal",
          "power": 60,
          "accuracy": 100,
          "maxPp": 25,
          "category": "physical",
          "vfx": "Normal",
          "flinchChance": 0.1
        }
      },
      {
        "level": 45,
        "move": {
          "id": "take_down",
          "name": "Take Down",
          "type": "Normal",
          "power": 90,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      },
      {
        "level": 54,
        "move": {
          "id": "hyper_beam",
          "name": "Hyper Beam",
          "type": "Normal",
          "power": 150,
          "accuracy": 90,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "recharge": true
        }
      }
    ],
    "evolutions": []
  },
  "snorlaxjoe": {
    "type": "Normal",
    "type2": null,
    "baseStats": {
      "hp": 160,
      "atk": 110,
      "def": 65,
      "spAtk": 65,
      "spDef": 65,
      "spd": 30
    },
    "catchRate": 25,
    "baseExp": 154,
    "startMoves": [
      {
        "id": "headbutt",
        "name": "Headbutt",
        "type": "Normal",
        "power": 70,
        "accuracy": 100,
        "maxPp": 15,
        "category": "physical",
        "vfx": "Normal",
        "flinchChance": 0.3
      },
      {
        "id": "amnesia",
        "name": "Amnesia",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Psychic",
        "statBoost": {
          "spAtk": 2,
          "spDef": 2
        },
        "statChange": {
          "target": "self",
          "stat": "spc",
          "stages": 2
        }
      },
      {
        "id": "rest",
        "name": "Rest",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 10,
        "category": "status",
        "vfx": "Psychic",
        "selfHeal": 1.0
      }
    ],
    "learnset": [
      {
        "level": 35,
        "move": {
          "id": "body_slam",
          "name": "Body Slam",
          "type": "Normal",
          "power": 85,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "statusEffect": "paralyze",
          "statusChance": 0.3
        }
      },
      {
        "level": 41,
        "move": {
          "id": "harden",
          "name": "Harden",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "statBoost": {
            "def": 1
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 1
          }
        }
      },
      {
        "level": 48,
        "move": {
          "id": "double_edge",
          "name": "Double-Edge",
          "type": "Normal",
          "power": 100,
          "accuracy": 100,
          "maxPp": 15,
          "category": "physical",
          "vfx": "Normal",
          "recoil": 0.25
        }
      },
      {
        "level": 56,
        "move": {
          "id": "hyper_beam",
          "name": "Hyper Beam",
          "type": "Normal",
          "power": 150,
          "accuracy": 90,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "recharge": true
        }
      }
    ],
    "evolutions": []
  },
  "articunojoe": {
    "type": "Ice",
    "type2": "Flying",
    "baseStats": {
      "hp": 90,
      "atk": 85,
      "def": 100,
      "spAtk": 125,
      "spDef": 125,
      "spd": 85
    },
    "catchRate": 3,
    "baseExp": 215,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "ice_beam",
        "name": "Ice Beam",
        "type": "Ice",
        "power": 95,
        "accuracy": 100,
        "maxPp": 10,
        "category": "special",
        "vfx": "Ice",
        "statusEffect": "freeze",
        "statusChance": 0.1
      }
    ],
    "learnset": [
      {
        "level": 51,
        "move": {
          "id": "blizzard",
          "name": "Blizzard",
          "type": "Ice",
          "power": 120,
          "accuracy": 90,
          "maxPp": 5,
          "category": "special",
          "vfx": "Ice",
          "statusEffect": "freeze",
          "statusChance": 0.1
        }
      },
      {
        "level": 55,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 60,
        "move": {
          "id": "mist",
          "name": "Mist",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      }
    ],
    "evolutions": []
  },
  "zapdosjoe": {
    "type": "Electric",
    "type2": "Flying",
    "baseStats": {
      "hp": 90,
      "atk": 90,
      "def": 85,
      "spAtk": 125,
      "spDef": 125,
      "spd": 100
    },
    "catchRate": 3,
    "baseExp": 216,
    "startMoves": [
      {
        "id": "thundershock",
        "name": "Thunder Shock",
        "type": "Electric",
        "power": 40,
        "accuracy": 100,
        "maxPp": 30,
        "category": "special",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 0.1
      },
      {
        "id": "drill_peck",
        "name": "Drill Peck",
        "type": "Flying",
        "power": 80,
        "accuracy": 100,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Flying"
      }
    ],
    "learnset": [
      {
        "level": 51,
        "move": {
          "id": "thunder",
          "name": "Thunder",
          "type": "Electric",
          "power": 120,
          "accuracy": 70,
          "maxPp": 10,
          "category": "special",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 0.1
        }
      },
      {
        "level": 55,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 60,
        "move": {
          "id": "light_screen",
          "name": "Light Screen",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "screen": "lightScreen"
        }
      }
    ],
    "evolutions": []
  },
  "moltresjoe": {
    "type": "Fire",
    "type2": "Flying",
    "baseStats": {
      "hp": 90,
      "atk": 100,
      "def": 90,
      "spAtk": 125,
      "spDef": 125,
      "spd": 90
    },
    "catchRate": 3,
    "baseExp": 217,
    "startMoves": [
      {
        "id": "peck",
        "name": "Peck",
        "type": "Flying",
        "power": 35,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Flying"
      },
      {
        "id": "fire_spin",
        "name": "Fire Spin",
        "type": "Fire",
        "power": 15,
        "accuracy": 70,
        "maxPp": 15,
        "category": "special",
        "vfx": "Fire",
        "trap": true
      }
    ],
    "learnset": [
      {
        "level": 51,
        "move": {
          "id": "leer",
          "name": "Leer",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Normal",
          "targetStatDrop": {
            "def": -1
          },
          "statDropChance": 1.0,
          "statChange": {
            "target": "foe",
            "stat": "def",
            "stages": -1
          }
        }
      },
      {
        "level": 55,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 60,
        "move": {
          "id": "sky_attack",
          "name": "Sky Attack",
          "type": "Flying",
          "power": 140,
          "accuracy": 90,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Flying",
          "charge": true
        }
      }
    ],
    "evolutions": []
  },
  "dratinijoe": {
    "type": "Dragon",
    "type2": null,
    "baseStats": {
      "hp": 41,
      "atk": 64,
      "def": 45,
      "spAtk": 50,
      "spDef": 50,
      "spd": 50
    },
    "catchRate": 45,
    "baseExp": 67,
    "startMoves": [
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "thunder_wave",
          "name": "Thunder Wave",
          "type": "Electric",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 20,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 30,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 40,
        "move": {
          "id": "dragon_rage",
          "name": "Dragon Rage",
          "type": "Dragon",
          "power": 1,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Dragon",
          "specialDamage": true
        }
      },
      {
        "level": 50,
        "move": {
          "id": "hyper_beam",
          "name": "Hyper Beam",
          "type": "Normal",
          "power": 150,
          "accuracy": 90,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "recharge": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 30,
        "speciesId": "dragonairjoe"
      }
    ]
  },
  "dragonairjoe": {
    "type": "Dragon",
    "type2": null,
    "baseStats": {
      "hp": 61,
      "atk": 84,
      "def": 65,
      "spAtk": 70,
      "spDef": 70,
      "spd": 70
    },
    "catchRate": 45,
    "baseExp": 144,
    "startMoves": [
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "thunder_wave",
        "name": "Thunder Wave",
        "type": "Electric",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 1.0
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "thunder_wave",
          "name": "Thunder Wave",
          "type": "Electric",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 20,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 45,
        "move": {
          "id": "dragon_rage",
          "name": "Dragon Rage",
          "type": "Dragon",
          "power": 1,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Dragon",
          "specialDamage": true
        }
      },
      {
        "level": 55,
        "move": {
          "id": "hyper_beam",
          "name": "Hyper Beam",
          "type": "Normal",
          "power": 150,
          "accuracy": 90,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "recharge": true
        }
      }
    ],
    "evolutions": [
      {
        "method": "level",
        "level": 55,
        "speciesId": "dracojoe"
      }
    ]
  },
  "dracojoe": {
    "type": "Dragon",
    "type2": "Flying",
    "baseStats": {
      "hp": 91,
      "atk": 134,
      "def": 95,
      "spAtk": 100,
      "spDef": 100,
      "spd": 80
    },
    "catchRate": 45,
    "baseExp": 218,
    "startMoves": [
      {
        "id": "wrap",
        "name": "Wrap",
        "type": "Normal",
        "power": 15,
        "accuracy": 85,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal",
        "trap": true
      },
      {
        "id": "leer",
        "name": "Leer",
        "type": "Normal",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Normal",
        "targetStatDrop": {
          "def": -1
        },
        "statDropChance": 1.0,
        "statChange": {
          "target": "foe",
          "stat": "def",
          "stages": -1
        }
      },
      {
        "id": "thunder_wave",
        "name": "Thunder Wave",
        "type": "Electric",
        "power": 0,
        "accuracy": 100,
        "maxPp": 20,
        "category": "status",
        "vfx": "Electric",
        "statusEffect": "paralyze",
        "statusChance": 1.0
      },
      {
        "id": "agility",
        "name": "Agility",
        "type": "Psychic",
        "power": 0,
        "accuracy": 100,
        "maxPp": 30,
        "category": "status",
        "vfx": "Psychic",
        "statBoost": {
          "spd": 2
        },
        "statChange": {
          "target": "self",
          "stat": "spd",
          "stages": 2
        }
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "thunder_wave",
          "name": "Thunder Wave",
          "type": "Electric",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Electric",
          "statusEffect": "paralyze",
          "statusChance": 1.0
        }
      },
      {
        "level": 20,
        "move": {
          "id": "agility",
          "name": "Agility",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spd": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spd",
            "stages": 2
          }
        }
      },
      {
        "level": 35,
        "move": {
          "id": "slam",
          "name": "Slam",
          "type": "Normal",
          "power": 80,
          "accuracy": 75,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 45,
        "move": {
          "id": "dragon_rage",
          "name": "Dragon Rage",
          "type": "Dragon",
          "power": 1,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Dragon",
          "specialDamage": true
        }
      },
      {
        "level": 60,
        "move": {
          "id": "hyper_beam",
          "name": "Hyper Beam",
          "type": "Normal",
          "power": 150,
          "accuracy": 90,
          "maxPp": 5,
          "category": "physical",
          "vfx": "Normal",
          "recharge": true
        }
      }
    ],
    "evolutions": []
  },
  "omnijoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 106,
      "atk": 110,
      "def": 90,
      "spAtk": 154,
      "spDef": 154,
      "spd": 130
    },
    "catchRate": 3,
    "baseExp": 220,
    "startMoves": [
      {
        "id": "confusion",
        "name": "Confusion",
        "type": "Psychic",
        "power": 50,
        "accuracy": 100,
        "maxPp": 25,
        "category": "special",
        "vfx": "Psychic",
        "confuseChance": 0.1
      },
      {
        "id": "disable",
        "name": "Disable",
        "type": "Normal",
        "power": 0,
        "accuracy": 55,
        "maxPp": 20,
        "category": "status",
        "vfx": "Normal"
      },
      {
        "id": "swift",
        "name": "Swift",
        "type": "Normal",
        "power": 60,
        "accuracy": 100,
        "maxPp": 20,
        "category": "physical",
        "vfx": "Normal"
      },
      {
        "id": "psychic",
        "name": "Psychic",
        "type": "Psychic",
        "power": 90,
        "accuracy": 100,
        "maxPp": 10,
        "category": "special",
        "vfx": "Psychic",
        "targetStatDrop": {
          "spAtk": -1,
          "spDef": -1
        },
        "statDropChance": 0.33,
        "statChange": {
          "target": "foe",
          "stat": "spc",
          "stages": -1,
          "chance": 0.33
        }
      }
    ],
    "learnset": [
      {
        "level": 63,
        "move": {
          "id": "barrier",
          "name": "Barrier",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "def": 2
          },
          "statChange": {
            "target": "self",
            "stat": "def",
            "stages": 2
          }
        }
      },
      {
        "level": 66,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      },
      {
        "level": 70,
        "move": {
          "id": "recover",
          "name": "Recover",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Normal",
          "selfHeal": 0.5
        }
      },
      {
        "level": 75,
        "move": {
          "id": "mist",
          "name": "Mist",
          "type": "Ice",
          "power": 0,
          "accuracy": 100,
          "maxPp": 30,
          "category": "status",
          "vfx": "Ice"
        }
      },
      {
        "level": 81,
        "move": {
          "id": "amnesia",
          "name": "Amnesia",
          "type": "Psychic",
          "power": 0,
          "accuracy": 100,
          "maxPp": 20,
          "category": "status",
          "vfx": "Psychic",
          "statBoost": {
            "spAtk": 2,
            "spDef": 2
          },
          "statChange": {
            "target": "self",
            "stat": "spc",
            "stages": 2
          }
        }
      }
    ],
    "evolutions": []
  },
  "mewjoe": {
    "type": "Psychic",
    "type2": null,
    "baseStats": {
      "hp": 100,
      "atk": 100,
      "def": 100,
      "spAtk": 100,
      "spDef": 100,
      "spd": 100
    },
    "catchRate": 45,
    "baseExp": 64,
    "startMoves": [
      {
        "id": "pound",
        "name": "Pound",
        "type": "Normal",
        "power": 40,
        "accuracy": 100,
        "maxPp": 35,
        "category": "physical",
        "vfx": "Normal"
      }
    ],
    "learnset": [
      {
        "level": 10,
        "move": {
          "id": "transform",
          "name": "Transform",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 20,
        "move": {
          "id": "mega_punch",
          "name": "Mega Punch",
          "type": "Normal",
          "power": 80,
          "accuracy": 85,
          "maxPp": 20,
          "category": "physical",
          "vfx": "Normal"
        }
      },
      {
        "level": 30,
        "move": {
          "id": "metronome",
          "name": "Metronome",
          "type": "Normal",
          "power": 0,
          "accuracy": 100,
          "maxPp": 10,
          "category": "status",
          "vfx": "Normal"
        }
      },
      {
        "level": 40,
        "move": {
          "id": "psychic",
          "name": "Psychic",
          "type": "Psychic",
          "power": 90,
          "accuracy": 100,
          "maxPp": 10,
          "category": "special",
          "vfx": "Psychic",
          "targetStatDrop": {
            "spAtk": -1,
            "spDef": -1
          },
          "statDropChance": 0.33,
          "statChange": {
            "target": "foe",
            "stat": "spc",
            "stages": -1,
            "chance": 0.33
          }
        }
      }
    ],
    "evolutions": []
  }
};
