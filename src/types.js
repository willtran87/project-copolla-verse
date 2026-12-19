// @ts-check
/*
 * Shared data shapes, as JSDoc typedefs. No runtime code. Use a type from another file with an
 * `import('../types.js').Creature` type expression, either inline in a param/returns tag or
 * once per file in a typedef tag (see the top of src/engine/saveSchema.js for an example).
 *
 * Shapes are derived from the data modules (src/data/*.js), the save schema
 * (src/engine/saveSchema.js) and the code that builds them. Optional (`?`) fields are present on
 * only some entries. When a data module gains a field, add it here too.
 * See docs/ARCHITECTURE.md "Type checking".
 */

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

/**
 * Elemental type name (keys of TYPE_COLORS in src/data/types.js).
 * @typedef {'Normal'|'Fire'|'Water'|'Grass'|'Electric'|'Rock'|'Ground'|'Flying'|'Ice'|'Ghost'|'Psychic'|'Poison'|'Dragon'|'Bug'|'Fighting'} TypeName
 */

/**
 * Major (persistent) status condition. 'toxic' is badly poisoned (battle only).
 * @typedef {'burn'|'paralyze'|'poison'|'freeze'|'sleep'|'toxic'} StatusId
 */

/** @typedef {'physical'|'special'|'status'} MoveCategory */

/** @typedef {'atk'|'def'|'spAtk'|'spDef'|'spd'} BattleStatKey */

/** Base stats of a species (src/data/creatures.js `baseStats`). @typedef {{hp:number, atk:number, def:number, spAtk?:number, spDef?:number, spd:number}} BaseStats */

/** Computed stats (computeStats()). @typedef {{maxHp:number, atk:number, def:number, spAtk:number, spDef:number, spd:number}} StatBlock */

/** Vitamin uses per stat (0..10 each); 'sp' covers both special stats. @typedef {{hp?:number, atk?:number, def?:number, sp?:number, spd?:number}} VitaminUses */

/** @typedef {{x:number, z:number}} Vec2XZ */
/** @typedef {{x:number, z:number, yaw:number}} PoseXZ */

// ---------------------------------------------------------------------------
// Moves and species
// ---------------------------------------------------------------------------

/**
 * A move template (species `moves` / `startMoves` / `learnset[].move`, TM_MOVES[].move).
 * Creature instances carry a copy with `pp` (see MoveInstance).
 * @typedef {object} Move
 * @property {string} id
 * @property {string} name
 * @property {TypeName|string} type
 * @property {number} power
 * @property {number} accuracy
 * @property {number} maxPp
 * @property {MoveCategory} category
 * @property {string} [vfx]            VFX family (usually the type name)
 * @property {string} [desc]
 * @property {StatusId} [statusEffect]
 * @property {number} [statusChance]   0..1
 * @property {number} [confuseChance]  0..1
 * @property {number} [flinchChance]   0..1
 * @property {Partial<Record<string, number>>} [targetStatDrop]
 * @property {number} [statDropChance]
 * @property {Partial<Record<string, number>>} [statChange]
 * @property {Partial<Record<string, number>>} [statBoost]
 * @property {number} [priority]
 * @property {[number, number]|number[]} [multiHit]  [min, max] hits
 * @property {number} [drain]          fraction of damage restored
 * @property {number} [recoil]         fraction of damage taken back
 * @property {number} [selfHeal]       fraction of max HP
 * @property {'reflect'|'lightScreen'|string} [screen]
 * @property {boolean} [highCrit]
 * @property {boolean} [leechSeed]
 * @property {boolean} [charge]
 * @property {boolean} [trap]
 * @property {boolean} [focusEnergy]
 * @property {boolean} [ohko]
 * @property {boolean} [explode]
 * @property {boolean} [specialDamage]
 * @property {boolean} [recharge]
 * @property {boolean} [payDay]
 * @property {boolean} [psywave]
 * @property {boolean} [badlyPoison]
 * @property {boolean} [alwaysHits]
 * @property {boolean} [bide]
 * @property {boolean} [isStruggle]
 */

/** A move on a creature: the template plus current PP. @typedef {Move & {pp:number}} MoveInstance */

/** @typedef {{level:number, move:Move}} LearnsetEntry */

/**
 * @typedef {object} EvolutionLink
 * @property {string} speciesId
 * @property {'level'|'stone'|'trade'|string} [method]
 * @property {number} [level]
 * @property {string} [stone]  item id for stone evolutions
 */

/**
 * A species entry (SPECIES[id] in src/data/creatures.js).
 * @typedef {object} Species
 * @property {string} id
 * @property {string} number          Dex number, zero padded ('001')
 * @property {string} name
 * @property {string} speciesTitle
 * @property {TypeName|string} type   primary type
 * @property {string|null} [type2]
 * @property {(TypeName|string)[]} types
 * @property {BaseStats} baseStats
 * @property {number} baseExp
 * @property {number} catchRate       0..1 fraction or 0..255
 * @property {number} heightM
 * @property {number} weightKg
 * @property {number} targetHeight    model scale target (world units)
 * @property {string} modelUrl
 * @property {string} habitat
 * @property {string} lore
 * @property {boolean} isStarter
 * @property {boolean} [isLegendary]
 * @property {Move[]} moves
 * @property {Move[]} startMoves
 * @property {LearnsetEntry[]} learnset
 * @property {{speciesId:string, level:number}} [evolvesTo]
 * @property {EvolutionLink[]} evolutions
 */

/**
 * A TM / HM entry (TM_MOVES[id]).
 * @typedef {Move & {tmId:string, number:string, move:Move, compatibleTypes?:string[], compatibleSpecies?:string[], compatibleAll?:boolean}} TmEntry
 */

/** @typedef {{id:string, name:string, up:BattleStatKey|null, down:BattleStatKey|null}} Nature */

// ---------------------------------------------------------------------------
// Creature instances
// ---------------------------------------------------------------------------

/**
 * A creature the player (or a trainer, or the wild) owns: createCreatureInstance() /
 * ensureCreatureFields(). Lives in `state.party`, `state.pcBox`, the daycare and battles.
 * @typedef {object} Creature
 * @property {string} uid
 * @property {string} speciesId
 * @property {string} name             species display name
 * @property {string|null} nickname    max 12 chars
 * @property {string} nature           Nature id
 * @property {TypeName|string} type
 * @property {string|null} [type2]
 * @property {(TypeName|string)[]} types
 * @property {string[]} [battleTypes]  temporary types (Conversion / Transform)
 * @property {number} level
 * @property {number} xp
 * @property {number} nextXp
 * @property {number} hp
 * @property {number} maxHp
 * @property {number} atk
 * @property {number} def
 * @property {number} spAtk
 * @property {number} spDef
 * @property {number} spd
 * @property {StatusId|null} status
 * @property {number} statusTurns
 * @property {number} atkStage
 * @property {number} defStage
 * @property {number} spAtkStage
 * @property {number} spDefStage
 * @property {number} spdStage
 * @property {number} accStage
 * @property {number} evaStage
 * @property {boolean} isTraded
 * @property {VitaminUses} [vitaminUses]
 * @property {MoveInstance[]} moves    at most 4
 */

/**
 * Battle-only per-side state (createEmptyVolatiles() in src/battle/engine/battleState.js).
 * @typedef {object} Volatiles
 * @property {number} confused          turns left
 * @property {boolean} leechSeed
 * @property {number} reflect
 * @property {number} lightScreen
 * @property {boolean} focusEnergy
 * @property {boolean} recharge
 * @property {boolean} flinched
 * @property {number} toxicCounter
 * @property {Move|null} chargingMove
 * @property {string|null} semiInvuln
 * @property {number} bideTurns
 * @property {number} bideDamage
 * @property {Move|null} bideMove
 * @property {number} rampageTurns
 * @property {Move|null} rampageMove
 * @property {boolean} rageActive
 * @property {Move|null} rageMove
 * @property {number} trappedTurns
 * @property {string|null} trappedMoveName
 * @property {number|null} disabledMoveIndex
 * @property {number} disabledTurns
 * @property {number} substituteHp
 * @property {number} mist
 * @property {Move|null} lastMoveUsed
 * @property {number} lastDamageTaken
 * @property {string|null} lastDamageType
 * @property {object|null} transformBackup
 */

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

/** @typedef {'ball'|'medicine'|'battle'|'key'|'stone'|'tm'|'treasure'|'vitamin'} ItemCategory */

/**
 * An item (ITEMS[id] in src/data/items.js).
 * @typedef {object} Item
 * @property {string} id
 * @property {string} name
 * @property {ItemCategory|string} category
 * @property {number} price
 * @property {number} [sellPrice]       overrides price / 2
 * @property {string} color
 * @property {string} desc
 * @property {string} modelUrl
 * @property {string} iconUrl
 * @property {string} [icon]
 * @property {boolean} [notForSale]
 * @property {number} [catchMult]       balls
 * @property {number} [heal]            HP restored
 * @property {boolean} [fullRestore]
 * @property {boolean} [curesStatus]
 * @property {StatusId|string} [curesStatusType]
 * @property {number} [restorePp]
 * @property {boolean} [restoreAllMoves]
 * @property {number} [revive]          fraction of max HP
 * @property {number} [repelSteps]
 * @property {boolean} [rareCandy]
 * @property {boolean} [escapeRope]
 * @property {boolean} [escapeWild]
 * @property {string} [tmId]
 * @property {string} [hmId]
 * @property {string} [badgeReq]
 * @property {string} [vitaminStat]
 * @property {string} [battleStat]
 */

/** Item id -> quantity. @typedef {Record<string, number>} Bag */

// ---------------------------------------------------------------------------
// Trainers, NPCs, badges
// ---------------------------------------------------------------------------

/** @typedef {{speciesId:string, level:number}} TrainerPartySlot */

/**
 * A trainer (TRAINERS[id] in src/data/trainers.js). Overworld trainers have x/z/yaw; indoor
 * trainers have `interiorId` and a `pos`.
 * @typedef {object} Trainer
 * @property {string} id
 * @property {string} name
 * @property {string} title
 * @property {string} zone
 * @property {string} [interiorId]
 * @property {{x:number, z:number}|object} [pos]
 * @property {number} [x]
 * @property {number} [z]
 * @property {number} [yaw]
 * @property {number} sightRange
 * @property {string} encounterMusic
 * @property {string} modelUrl
 * @property {number} rewardMoney
 * @property {TrainerPartySlot[]} party
 * @property {Record<string, TrainerPartySlot[]>} [partyByRivalStarter]
 * @property {string[]} dialogueBefore
 * @property {string[]} dialogueAfter
 * @property {string[]} [dialogueLocked]
 * @property {boolean} [isGymLeader]
 * @property {boolean} [isChampion]
 * @property {boolean} [isBoss]
 * @property {boolean} [isLabBattle]
 * @property {string} [badgeId]
 * @property {string} [tmReward]
 * @property {number} [requiresBadges]
 * @property {string} [requiresStoryFlag]
 * @property {string} [storyFlag]
 * @property {string} [giftKeyItemId]
 * @property {boolean} [usesRivalStarter]
 * @property {boolean} [usesRivalEvolvedStarter]
 * @property {boolean} [despawnsOnDefeat]
 * @property {string} [departMode]
 * @property {object} [departDir]
 * @property {Array<{x: number, z: number}>} [departWaypoints]
 * @property {string} [clearedByFlag]
 * @property {string} [clearedByTrainer]
 */

/**
 * @typedef {object} Badge
 * @property {string} id
 * @property {string} name
 * @property {string} gym
 * @property {string} gymId
 * @property {string} leader
 * @property {string} color
 * @property {string} desc
 * @property {string} tmReward
 * @property {string} modelUrl
 * @property {string} iconUrl
 */

/**
 * A static (one-off) encounter (STATIC_ENCOUNTERS).
 * @typedef {object} StaticEncounter
 * @property {string} id
 * @property {string} [aliasId]
 * @property {string} speciesId
 * @property {string} name
 * @property {number} level
 * @property {number} x
 * @property {number} z
 * @property {string} zone
 * @property {string} [interiorId]
 * @property {object} [interiorPos]
 * @property {boolean} [isMewtwo]
 */

// ---------------------------------------------------------------------------
// Interiors (rooms)
// ---------------------------------------------------------------------------

/**
 * @typedef {object} RoomWarp
 * @property {number} idx
 * @property {number} x
 * @property {number} y
 * @property {'stairs'|'exit'|'door'|string} kind
 * @property {string} [warpTo]           target room id
 * @property {string} [spawnKey]         key in the target room's `spawns`
 * @property {string} [exitToOverworld]  overworld door id
 * @property {boolean} [isElevatorTrigger]
 */

/**
 * @typedef {object} RoomObjectEvent
 * @property {number} x
 * @property {number} y
 * @property {string} sprite
 * @property {string} movement
 * @property {string} dir
 * @property {string} textId
 * @property {string} [trainerClass]
 * @property {number} [trainerId]
 * @property {string} [itemId]
 */

/**
 * An interior room (POKERED_INTERIORS[id] in src/data/pokeredInteriorData.js). Tile
 * coordinates are in room tiles (x right, y down).
 * @typedef {object} Room
 * @property {string} id
 * @property {string} map              pokered map name
 * @property {string} complex          building group id
 * @property {string} title
 * @property {string} floor
 * @property {string} tileset
 * @property {number} w
 * @property {number} h
 * @property {string} tilesB64         base64 tile grid, w*h bytes
 * @property {RoomWarp[]} warps
 * @property {Record<string, {x:number, y:number, warpIdx?:number}>} spawns
 * @property {{fromWarpIdx:number, x:number, y:number, toWarpIdx:number, destX:number, destY:number}[]} teleports
 * @property {{id:string, itemId:string, x:number, y:number, textId:string}[]} items
 * @property {{id:string, x:number, y:number}[]} boulders
 * @property {{kind:string, x:number, y:number}[]} props
 * @property {{x:number, y:number, textId:string}[]} bgEvents
 * @property {RoomObjectEvent[]} objectEvents
 */

/** Alias kept for readers who know rooms as "interiors". @typedef {Room} Interior */

// ---------------------------------------------------------------------------
// Options and save state
// ---------------------------------------------------------------------------

/** @typedef {'slow'|'mid'|'fast'} TextSpeed */
/** Options value; 'balanced' is the legacy alias of 'medium'. @typedef {'auto'|'high'|'medium'|'low'|'balanced'} GraphicsOption */

/**
 * Game options (`state.options`; DEFAULT_OPTIONS in src/engine/saveSchema.js). Accessibility
 * settings are separate (A11ySettings, stored per browser).
 * @typedef {object} Options
 * @property {TextSpeed|string} textSpeed
 * @property {boolean} battleAnims
 * @property {'shift'|'set'|string} battleStyle
 * @property {GraphicsOption|string} graphics
 * @property {number} musicVol   0..1
 * @property {number} sfxVol     0..1
 * @property {KeyBindings} [keyBindings]
 */

/** @typedef {{textScale:number, highContrast:boolean, reducedMotion:boolean|null}} A11ySettings */

/** @typedef {{active:true, steps:number, maxSteps:number, balls:number}} SafariSession */

/**
 * Daycare slot: either a bare creature (old saves) or a deposit record.
 * @typedef {Creature | {creature?:Creature, depositLevel?:number, levelsGained?:number, [key:string]:any}} Daycare
 */

/**
 * @typedef {object} HallOfFameEntry
 * @property {Creature[]} team
 * @property {number} [date]
 * @property {string} [playerName]
 * @property {number} [playTimeSec]
 * @property {number} [badges]
 */

/**
 * The persisted part of the game state, as the runtime holds it (Sets for the *Set fields).
 * One property per SAVE_FIELDS entry in src/engine/saveSchema.js; keep the two in sync.
 * @typedef {object} SaveState
 * @property {number} version
 * @property {string} playerName
 * @property {string} rivalName
 * @property {number} trainerId
 * @property {string|null} starterId
 * @property {string|null} rivalStarterId
 * @property {string} locationId          'overworld' or a room id
 * @property {PoseXZ|null} interiorPos
 * @property {string} lastHealCenterDoorId
 * @property {string|null} returnDoorId
 * @property {boolean} bikeActive
 * @property {boolean} surfActive
 * @property {boolean} hasStarter
 * @property {boolean} labRivalDone
 * @property {boolean} bedroomPotionTaken
 * @property {number} repelSteps
 * @property {string[]} visitedLandmarks
 * @property {Creature[]} party
 * @property {Creature[]} pcBox
 * @property {Set<string>} joedexCaught
 * @property {Set<string>} joedexSeen
 * @property {string[]} badges
 * @property {string[]} keyItems
 * @property {boolean} hallOfFame
 * @property {Creature[]} hallOfFameTeam
 * @property {HallOfFameEntry[]} hallOfFameHistory
 * @property {boolean} diplomaEarned
 * @property {number} playTimeSec
 * @property {number} stepCount
 * @property {number} money
 * @property {number} coins
 * @property {Bag} bag
 * @property {Bag} pcItems
 * @property {Daycare|null} daycare
 * @property {Options} options
 * @property {Set<string>} defeatedTrainers
 * @property {Set<string>} defeatedStatics
 * @property {Set<string>} collectedOrbs
 * @property {Set<string>} hiddenItemsFound
 * @property {Set<string>} storyFlags
 * @property {Set<string>} cutBushesCleared
 * @property {Set<string>} pushedBoulders
 * @property {boolean} tradeCompleted
 * @property {SafariSession|null} safari
 * @property {boolean} legendaryCaught
 * @property {Vec2XZ} playerPos
 * @property {number} playerYaw
 * @property {number} savedAt             ms since epoch
 */

/**
 * An untrusted, parsed save as found in storage or an import file (any version). Only read it
 * through the schema's normalizers.
 * @typedef {Record<string, any>} RawSave
 */

/**
 * Live game state (`state` in src/game/state.js): the save fields plus session-only fields.
 * @typedef {SaveState & {mode:string, worldVersion:string, activeWildRef:any, activeBattleMeta:any, returnLocationId:string, returnInteriorPos:PoseXZ|null}} GameState
 */

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

/** @typedef {'confirm'|'cancel'|'up'|'down'|'left'|'right'|'menu'|'bag'|'dex'|'run'|'bike'} InputAction */

/** Action -> bound key codes (KeyboardEvent.code). @typedef {Record<InputAction, string[]>} KeyBindings */

// ---------------------------------------------------------------------------
// Battle UI
// ---------------------------------------------------------------------------

/**
 * Snapshot the battle scene sends to BattleUI on every change (`_emitUI` in
 * src/battle/presentation/pacing.js, plus per-call extras).
 * @typedef {object} BattleUIState
 * @property {'wild'|'trainer'|'legendary'|string} mode
 * @property {Creature|null} player
 * @property {Creature|null} wild
 * @property {Creature|null} opponent
 * @property {Trainer|null} trainer
 * @property {string|null} trainerName
 * @property {Creature[]} [trainerTeam]
 * @property {Creature[]} [opponentTeam]
 * @property {number} [enemyIndex]
 * @property {Volatiles} playerVolatiles
 * @property {Volatiles} enemyVolatiles
 * @property {boolean} hasPokeFlute
 * @property {number} [payDayCoins]
 * @property {boolean} busy
 * @property {string} [turnPhase]
 * @property {string} [log]
 * @property {TextSpeed|string} textSpeed
 * @property {boolean} [awaitingInput]
 * @property {string} [phase]
 * @property {object|null} [hitEvent]
 * @property {object|null} [shiftPrompt]
 * @property {object|null} [levelUpBox]
 * @property {number} [trainerTotal]
 * @property {number} [trainerRemaining]
 * @property {boolean} [blackoutFade]
 * @property {boolean} [blackoutFull]
 */

export {};
