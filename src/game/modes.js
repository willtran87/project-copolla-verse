/**
 * Mode transitions: opening, professor intro, starter select, interior and overworld entry.
 * (Split out of main.js; shared mutable references live on G in src/game/context.js.)
 */
import { HM_REQUIREMENTS } from '../data/kantoMapData.js';
import { getPokeredMapAt, getPokeredTile, TILE_CODES, worldToTile } from '../data/pokeredWorldGrid.js';
import { audio } from '../engine/audio.js';
import { input } from '../engine/input.js';
import { G } from './context.js';
import { gameState, GS } from './gameState.js';
import {
  applyInteriorSceneAtmosphere,
  applyOverworldSceneAtmosphere,
  setCameraFov,
  setSunShadowBounds,
} from './scene.js';
import {
  addKeyItem,
  ensureStateSet,
  hasBadge,
  hasKeyItem,
  PALLET_FLY_X,
  PALLET_FLY_Z,
  resetLeagueGauntlet,
  state,
} from './state.js';
import { closeAllModals } from './overlays.js';
import { ensureProfIntro, ensureStarterSelect } from './lazyUI.js';
import { getSaveSummary, saveGame } from '../flows/saveFlow.js';
import { recordVisitedLandmark, syncInteriorsState, syncOverworldState } from './worldSync.js';
import { getInteriorTrack, getOverworldTrack } from './music.js';
import { ensureGameplayFlows, getGameplayFlows } from './lazyFlows.js';

export function enterOpening() {
  // Leaving the session: drop any field-script hold (fishing, HM...) and a save that was
  // still waiting for the field to come back.
  gameState.reset({ kinds: [GS.FIELD_SCRIPT] });
  gameState.cancelPendingSave();
  closeAllModals();
  G.dialogueUI?.close();
  G.hud?.setDarkCaveMode?.(false);
  state.mode = 'OPENING';
  applyOverworldSceneAtmosphere();
  setCameraFov(38);
  setSunShadowBounds(38);
  G.overworld?.setActive(false);
  G.interiors?.setActive(false);
  G.battle?.setActive(false);
  G.battleUI?.hide();
  G.hud.hide();
  G.profIntro?.hide();
  G.starterUI?.hide();
  audio.playMusic?.('title');
  G.openingIntro.show(getSaveSummary());
}

export async function enterProfIntro() {
  gameState.reset({ kinds: [GS.FIELD_SCRIPT] });
  gameState.cancelPendingSave();
  closeAllModals();
  G.hud?.setDarkCaveMode?.(false);
  state.mode = 'PROF_INTRO';
  applyOverworldSceneAtmosphere();
  setCameraFov(38);
  setSunShadowBounds(38);
  G.openingIntro.hide();
  G.starterUI?.hide();
  G.overworld?.setActive(false);
  G.interiors?.setActive(false);
  G.battle?.setActive(false);
  G.hud.hide();
  audio.playMusic('meetProfOak');
  const ui = await ensureProfIntro();
  if (state.mode === 'PROF_INTRO') ui.show();
}

async function enterStarterSelect() {
  closeAllModals();
  G.hud?.setDarkCaveMode?.(false);
  state.mode = 'STARTER';
  applyOverworldSceneAtmosphere();
  setCameraFov(38);
  setSunShadowBounds(38);
  G.openingIntro.hide();
  G.profIntro?.hide();
  G.overworld?.setActive(false);
  G.interiors?.setActive(false);
  G.battle?.setActive(false);
  G.hud.hide();
  audio.playMusic('lab');
  const ui = await ensureStarterSelect();
  if (state.mode === 'STARTER') ui.show();
}

function promotePendingFossilsOnExit(prevRoomId) {
  if (prevRoomId !== 'cinnabar_lab_fossil_room') return;
  const flags = ensureStateSet('storyFlags');
  for (const choice of ['amber', 'helix', 'dome']) {
    const pendingKey = `fossil_pending_${choice}`;
    if (flags.has(pendingKey)) {
      flags.delete(pendingKey);
      flags.add(`fossil_ready_${choice}`);
    }
  }
}

export function enterInterior(roomId, spawnKeyOrPos = 'default', returnDoorId = null) {
  const targetRoom = roomId || 'bedroom_2f';
  if (state.locationId && state.locationId !== targetRoom) {
    promotePendingFossilsOnExit(state.locationId);
  }
  input.releaseAll();
  G.overworld?.setActive(false);
  G.openingIntro?.hide();
  G.profIntro?.hide();
  G.starterUI?.hide();
  G.starterUI?.closeLabBallPreview?.();
  G.battle?.setActive(false);
  G.battleUI?.hide();

  if (targetRoom === 'indigo_lobby') {
    resetLeagueGauntlet();
  }
  state.mode = 'INTERIOR';
  state.locationId = targetRoom;
  setCameraFov(34);
  setSunShadowBounds(22);
  G.interiors.setActive(true);
  syncInteriorsState();
  const roomInfo = G.interiors.enterRoom(targetRoom, spawnKeyOrPos, returnDoorId);
  applyInteriorSceneAtmosphere(roomInfo);
  state.returnDoorId = roomInfo?.returnDoorId || G.interiors.getExitReturnDoorId?.() || returnDoorId || null;
  G.hud.zoneName = roomInfo?.label || G.interiors.getRoomLabel(targetRoom) || targetRoom;
  G.hud.interactionPrompt = null;
  G.hud.nearShrine = false;
  G.hud.nearbyLabel = null;
  G.hud.setInteriorMode(true);
  const isDarkRockTunnel =
    Boolean(roomInfo?.isDarkCave || targetRoom.startsWith('rock_tunnel')) &&
    !(hasKeyItem('hm05_flash') && hasBadge(HM_REQUIREMENTS.hm05_flash || 'boulder_badge'));
  G.hud.setDarkCaveMode?.(isDarkRockTunnel);
  G.hud.show(state);

  audio.playMusic(getInteriorTrack(targetRoom));
  const flows = getGameplayFlows();
  if (flows) flows.syncSafariSession(targetRoom);
  else ensureGameplayFlows().then((f) => f.syncSafariSession(targetRoom));

  if (
    targetRoom === 'joe_mart' &&
    (returnDoorId === 'joe_mart' || state.returnDoorId === 'joe_mart') &&
    state.hasStarter &&
    !state.storyFlags.has('got_oaks_parcel') &&
    !state.storyFlags.has('delivered_oaks_parcel')
  ) {
    setTimeout(() => {
      if (state.mode !== 'INTERIOR' || state.locationId !== 'joe_mart') return;
      G.interiors?.playViridianMartParcelScene?.({
        showDialogue: (opts) => G.dialogueUI.show(opts),
        playerName: state.playerName,
        onGiveParcel: () => {
          ensureStateSet('storyFlags').add('got_oaks_parcel');
          addKeyItem('oaks_parcel');
          syncOverworldState();
          syncInteriorsState();
          audio.playCatchSuccess?.() ?? audio.playSelect();
          saveGame(false);
          G.hud.setToast("Received PROF. JOE'S PARCEL! Deliver it to Prof. Joe in Pallet Town.");
          G.hud.render(state);
        },
      });
    }, 140);
  }
}

export function enterOverworld() {
  resetLeagueGauntlet();
  if (state.locationId && state.locationId !== 'overworld') {
    promotePendingFossilsOnExit(state.locationId);
  }
  if (state.safari) {
    state.safari = null;
    G.safariZoneUI?.hideHud();
  }
  input.releaseAll();
  G.interiors?.setActive(false);
  G.hud?.setDarkCaveMode?.(false);
  state.mode = 'OVERWORLD';
  state.locationId = 'overworld';
  state.interiorPos = null;
  state.returnDoorId = null;
  applyOverworldSceneAtmosphere();
  setCameraFov(34);
  setSunShadowBounds(38);
  G.openingIntro?.hide();
  G.profIntro?.hide();
  G.starterUI?.hide();
  G.starterUI?.closeLabBallPreview?.();
  G.battle?.setActive(false);
  G.battleUI?.hide();
  G.overworld?.setActive(true);
  G.hud.setInteriorMode(false);
  const px = G.overworld?.trainerPos?.x ?? PALLET_FLY_X;
  const pz = G.overworld?.trainerPos?.z ?? PALLET_FLY_Z;
  const ovZone =
    G.overworld?._computeZoneLabel?.(G.overworld?._getZoneAt?.(px, pz)) ||
    G.overworld?.currentZoneName ||
    'Pallet Town';
  if (G.overworld) G.overworld.currentZoneName = ovZone;
  G.hud.zoneName = ovZone;
  G.hud.interactionPrompt = null;
  G.hud.nearShrine = false;
  G.hud.nearbyLabel = null;
  recordVisitedLandmark(ovZone, px, pz);
  syncOverworldState();
  G.hud.show(state);
  audio.playMusic(getOverworldTrack(ovZone));
}

export function getBiomeAt(x, z) {
  const { tx, tz } = worldToTile(x, z);
  if (getPokeredTile(tx, tz) === TILE_CODES.WATER) return 'water';
  const mapId = getPokeredMapAt(tx, tz)?.id || '';
  if (mapId === 'indigo_plateau') return 'summit';
  if (mapId === 'route_23' || mapId === 'route_22' || mapId === 'route_3' || mapId === 'route_9' || mapId === 'route_10') return 'cave';
  if (mapId === 'route_19' || mapId === 'route_20' || mapId === 'route_21') return 'water';
  if (mapId === 'lavender_town') return 'frost';
  if (mapId === 'cinnabar_island' || mapId === 'route_16' || mapId === 'route_17' || mapId === 'route_18') return 'ember';
  return 'meadow';
}
