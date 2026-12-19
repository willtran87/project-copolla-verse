/**
 * OpeningIntro: timing and staging constants shared by the opening modules.
 */

export const GB_FPS = 59.7275;
export const gbFrames = (n) => n / GB_FPS;

export const STAGE_Y = 120;
export const STINGER_DURATION = gbFrames(20 + 36 + 30 + 144 + 40); // ~4.52s (splash.asm + PlayShootingStar)
export const CLASH_DURATION = gbFrames(561); // ~9.39s (intro.asm PlayIntroScene + GBFadeOutToWhite)
export const SHOWCASE_HOLD_DURATION = gbFrames(200); // ~3.35s (title.asm)
export const SLIDE_OUT_DURATION = gbFrames(18); // ~0.30s (title2.asm TitleScroll_Out)
export const SLIDE_IN_DURATION = gbFrames(17); // ~0.28s (title2.asm TitleScroll_In)
