/**
 * Asset loader: per-instance applySkillBonePose (bone-level poses for skill "juice" kinds).
 * The closure body is moved verbatim out of instantiateModel(); instantiateModel builds one per
 * instance with createApplySkillBonePose({ cachedBones, findBone, setBoneScale }).
 */
import { addBoneRot, holdEnv, phaseHold } from './poseMath.js';

function createApplySkillBonePose({ cachedBones, findBone, setBoneScale }) {
  const applySkillBonePose = (kind, u, env, opts = {}) => {
    if (cachedBones.length === 0) return;
    const intenRaw = Number(opts.intensity);
    const inten = Number.isFinite(intenRaw) && intenRaw > 0 ? Math.min(1.6, intenRaw) : 1.0;

    const bBody = findBone('Body', 'Mid');
    const bHead = findBone('Head');
    const bNeck = findBone('Neck');
    const bArmL = findBone('Arm.L', 'ArmL', 'Vine.L', 'Fin.L');
    const bArmR = findBone('Arm.R', 'ArmR', 'Vine.R', 'Fin.R');
    const bVineL = findBone('Vine.L', 'VineL');
    const bVineR = findBone('Vine.R', 'VineR');
    const bFinL = findBone('Fin.L', 'FinL');
    const bFinR = findBone('Fin.R', 'FinR');
    const bWingL = findBone('Wing.L', 'WingL');
    const bWingR = findBone('Wing.R', 'WingR');
    const bLegL = findBone('Leg.L', 'LegL', 'LegFL');
    const bLegR = findBone('Leg.R', 'LegR', 'LegFR');
    const bLegBL = findBone('LegBL');
    const bLegBR = findBone('LegBR');
    const bTail = findBone('Tail', 'Tail1');
    const bTail2 = findBone('Tail2');
    const bEarL = findBone('Ear.L', 'EarL');
    const bEarR = findBone('Ear.R', 'EarR');
    const bCanL = findBone('Cannon.L', 'CannonL');
    const bCanR = findBone('Cannon.R', 'CannonR');
    const bBulb = findBone('Bulb');

    const bFxA = findBone('FxA');
    const bFxB = findBone('FxB');
    const bFlameA = findBone('FlameA', 'ManeFlameA', 'FlameCollarA');
    const bFlameB = findBone('FlameB', 'ManeFlameB', 'FlameCollarB', 'FlameTail', 'TailFlame');
    const bBoltFx = findBone('BoltFx');
    const bGasA = findBone('GasA');
    const bGasB = findBone('GasB');
    const bWisps = findBone('Wisps');
    const bSplash = findBone('Splash');

    const extArmL = bVineL && bVineL !== bArmL ? bVineL : (bFinL && bFinL !== bArmL ? bFinL : null);
    const extArmR = bVineR && bVineR !== bArmR ? bVineR : (bFinR && bFinR !== bArmR ? bFinR : null);

    if (kind === 'tail_whip') {
      const wag = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, 0.10 * env, wag * 0.52, wag * 0.26);
      addBoneRot(bHead, 0, -wag * 0.24, 0);
      addBoneRot(bArmL, -0.35 * env, 0, 0.55 * env);
      addBoneRot(bArmR, -0.35 * env, 0, -0.55 * env);
      addBoneRot(bTail, -0.18 * env, wag * 1.35, 0);
      addBoneRot(bTail2, -0.15 * env, wag * 1.25, 0);
    } else if (kind === 'wing_sweep') {
      const flap = Math.sin(u * Math.PI * 3) * env * inten;
      const wL = bWingL || bArmL;
      const wR = bWingR || bArmR;
      addBoneRot(bBody, -0.18 * env + 0.26 * flap, 0, 0);
      addBoneRot(bNeck, -0.14 * env, 0, 0);
      addBoneRot(bHead, -0.18 * env, 0, 0);
      addBoneRot(wL, 0.34 * flap, 0.42 * flap, 1.00 * env + 0.54 * flap);
      addBoneRot(wR, 0.34 * flap, -0.42 * flap, -1.00 * env - 0.54 * flap);
      addBoneRot(bFxA, 0.20 * flap, 0, 0.45 * env);
      addBoneRot(bFxB, 0.20 * flap, 0, -0.45 * env);
      if (bFxA) setBoneScale(bFxA, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten, 1 + 0.24 * env * inten);
    } else if (kind === 'head_snap' || kind === 'chomp_lunge' || kind === 'ram_charge') {
      const cock = u < 0.22 ? Math.sin((u / 0.22) * Math.PI) : 0;
      const snap = phaseHold(u, 0.22, 1.0);
      const pitch = (-0.52 * cock + 0.68 * snap) * inten;
      addBoneRot(bHead, pitch, 0, 0);
      addBoneRot(bNeck, (-0.34 * cock + 0.40 * snap) * inten, 0, 0);
      addBoneRot(bBody, (-0.20 * cock + 0.30 * snap) * inten, 0, 0);
      addBoneRot(bArmL, 0.48 * snap, 0, 0.36 * snap);
      addBoneRot(bArmR, 0.48 * snap, 0, -0.36 * snap);
      addBoneRot(bEarL, -0.32 * snap, 0, 0);
      addBoneRot(bEarR, -0.32 * snap, 0, 0);
    } else if (kind === 'claw_swipe' || kind === 'slash_combo') {
      const hits = Math.max(2, Math.min(5, Number(opts.hits) || 2));
      const sw = Math.sin(u * Math.PI * hits * 2) * env * inten;
      addBoneRot(bBody, 0.20 * env, sw * 0.26, 0);
      addBoneRot(bArmL, -0.65 * env + sw * 1.12, 0, 0.42 * env);
      addBoneRot(bArmR, -0.65 * env - sw * 1.12, 0, -0.42 * env);
      addBoneRot(bHead, 0.12 * env, -sw * 0.18, 0);
    } else if (kind === 'punch_flurry') {
      const hits = Math.max(1, Math.min(5, Number(opts.hits) || 3));
      if (hits === 1) {
        const cock = u < 0.26 ? Math.sin((u / 0.26) * Math.PI) : 0;
        const drive = phaseHold(u, 0.26, 1.0);
        addBoneRot(bBody, 0.26 * drive * inten, (-0.96 * cock + 1.13 * drive) * inten, -0.18 * drive);
        addBoneRot(bHead, (-0.16 * cock + 0.14 * drive) * inten, (0.32 * cock - 0.42 * drive) * inten, 0);
        addBoneRot(bArmR, (0.85 * cock - 1.48 * drive) * inten, 0, (0.28 * cock - 0.35 * drive));
        addBoneRot(bArmL, (-0.30 * cock + 0.52 * drive) * inten, 0, 0.65 * env);
        if (bFxA) setBoneScale(bFxA, 1 + 0.48 * drive * inten);
        if (bFxB) setBoneScale(bFxB, 1 + 0.48 * drive * inten);
      } else {
        const jab = Math.sin(u * Math.PI * hits * 2) * env * inten;
        addBoneRot(bBody, 0.22 * env, jab * 0.72, -jab * 0.18);
        addBoneRot(bHead, 0.10 * env, -jab * 0.34, 0);
        addBoneRot(bArmR, -0.85 * env - jab * 1.45, 0, -0.38 * env);
        addBoneRot(bArmL, -0.85 * env + jab * 1.45, 0, 0.38 * env);
        if (bFxA) setBoneScale(bFxA, 1 + 0.42 * env * inten);
        if (bFxB) setBoneScale(bFxB, 1 + 0.42 * env * inten);
      }
    } else if (kind === 'kick_strike' || kind === 'kick_spin') {
      const alt = Math.sin(u * Math.PI * 2);
      const kickL = Math.max(0, alt) * env * inten;
      const kickR = Math.max(0, -alt) * env * inten;
      const isSpin = kind === 'kick_spin';
      addBoneRot(bBody, (isSpin ? -0.32 : -0.24) * env, isSpin ? 0.38 * env : 0, isSpin ? 0.26 * env : 0);
      addBoneRot(bHead, -0.24 * env, isSpin ? -0.28 * env : 0, 0);
      addBoneRot(bLegL, (isSpin ? -1.45 * env * inten : -1.25 * kickL), 0, 0.32 * env);
      addBoneRot(bLegR, (isSpin ? -0.45 * env : -1.25 * kickR), 0, -0.32 * env);
      addBoneRot(bLegBL, isSpin ? 0.56 * env : 0.42 * kickL, 0, 0);
      addBoneRot(bLegBR, isSpin ? -0.32 * env : 0.42 * kickR, 0, 0);
      addBoneRot(bArmL, -0.58 * env, 0, (isSpin ? 1.05 : 0.70) * env);
      addBoneRot(bArmR, -0.58 * env, 0, -(isSpin ? 1.05 : 0.70) * env);
      addBoneRot(bWingL, 0, 0, (isSpin ? 1.10 : 0.65) * env);
      addBoneRot(bWingR, 0, 0, -(isSpin ? 1.10 : 0.65) * env);
      if (isSpin && bFxA) setBoneScale(bFxA, 1 + 0.44 * env * inten);
      if (isSpin && bFxB) setBoneScale(bFxB, 1 + 0.44 * env * inten);
    } else if (kind === 'beam_brace' || kind === 'cannon_brace') {
      const inhale = u < 0.24 ? Math.sin((u / 0.24) * Math.PI) : 0;
      const fire = u >= 0.24 ? Math.sin(((u - 0.24) / 0.76) * Math.PI) : 0;
      const tremor = Math.sin(u * Math.PI * 20) * 0.07 * fire;
      addBoneRot(bBody, (-0.22 * inhale - 0.15 * fire) * inten + tremor, 0, 0);
      addBoneRot(bNeck, (-0.24 * inhale + 0.10 * fire) * inten, 0, 0);
      addBoneRot(bHead, (-0.36 * inhale + 0.12 * fire) * inten, 0, 0);
      addBoneRot(bArmL, -0.36 * fire, 0, 0.85 * env * inten);
      addBoneRot(bArmR, -0.36 * fire, 0, -0.85 * env * inten);
      addBoneRot(bWingL, 0, 0, 0.78 * env * inten);
      addBoneRot(bWingR, 0, 0, -0.78 * env * inten);
      addBoneRot(bCanL, 0.38 * fire + tremor * 1.8, 0, 0);
      addBoneRot(bCanR, 0.38 * fire + tremor * 1.8, 0, 0);
      addBoneRot(bLegBL, 0.24 * fire, 0, 0);
      addBoneRot(bLegBR, 0.24 * fire, 0, 0);
      const fxSc = 1 + (0.14 * inhale + 0.36 * fire) * inten;
      if (bFlameA) setBoneScale(bFlameA, fxSc, fxSc * 1.08, fxSc);
      if (bFlameB) setBoneScale(bFlameB, fxSc, fxSc * 1.08, fxSc);
      if (bFxA) setBoneScale(bFxA, fxSc, fxSc, fxSc);
      if (bFxB) setBoneScale(bFxB, fxSc, fxSc, fxSc);
      if (bBulb) setBoneScale(bBulb, 1 + 0.22 * fire * inten);
    } else if (kind === 'metronome_wag') {
      const wag = Math.sin(u * Math.PI * 6) * env * inten;
      addBoneRot(bArmR, -1.35 * env, 0, -0.45 * env + wag * 1.05);
      addBoneRot(bArmL, 0.25 * env, 0, 0.45 * env);
      addBoneRot(bHead, 0.14 * Math.abs(wag), wag * 0.34, wag * 0.32);
      addBoneRot(bBody, 0, wag * 0.24, wag * 0.18);
    } else if (kind === 'sleep_rest') {
      const breath = Math.sin(u * Math.PI * 2) * 0.08;
      const sway = Math.sin(u * Math.PI * 2) * 0.10 * env;
      addBoneRot(bBody, 0.10 * env + breath * 0.5, 0, sway);
      addBoneRot(bNeck, 0.12 * env, 0, 0);
      addBoneRot(bHead, 0.32 * env + breath * 0.8, 0, 0.18 * env + sway);
      addBoneRot(bArmL, 0.26 * env, 0, -0.28 * env);
      addBoneRot(bArmR, 0.26 * env, 0, 0.28 * env);
    } else if (kind === 'fortify_tuck' || (kind === 'spin_vortex' && opts.tuck)) {
      addBoneRot(bHead, 0.38 * env * inten, 0, 0);
      addBoneRot(bBody, 0.14 * env, 0, 0);
      addBoneRot(bArmL, -0.45 * env, 0.55 * env, -0.48 * env);
      addBoneRot(bArmR, -0.45 * env, -0.55 * env, 0.48 * env);
      addBoneRot(bWingL, 0, 0, -0.55 * env);
      addBoneRot(bWingR, 0, 0, 0.55 * env);
    } else if (kind === 'psychic_levitate') {
      const sway = Math.sin(u * Math.PI * 2) * env;
      addBoneRot(bBody, -0.14 * env, sway * 0.22, sway * 0.14);
      addBoneRot(bHead, -0.26 * env, sway * 0.28, -sway * 0.14);
      addBoneRot(bArmL, -0.85 * env, 0, 0.95 * env);
      addBoneRot(bArmR, -0.85 * env, 0, -0.95 * env);
      addBoneRot(bWingL, 0, 0, 0.85 * env);
      addBoneRot(bWingR, 0, 0, -0.85 * env);
      if (bWisps) {
        addBoneRot(bWisps, 0, u * Math.PI * 2, sway * 0.30);
        setBoneScale(bWisps, 1 + 0.34 * env * inten);
      }
      if (bFxA) setBoneScale(bFxA, 1 + 0.32 * env * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.32 * env * inten);
    } else if (kind === 'roar_shout' || kind === 'taunt_wiggle') {
      const osc = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bHead, (-0.34 * env + 0.22 * osc) * inten, osc * 0.24, 0);
      addBoneRot(bBody, -0.14 * env, osc * 0.18, osc * 0.10);
      addBoneRot(bArmL, -0.35 * env, 0, 0.45 * env);
      addBoneRot(bArmR, -0.35 * env, 0, -0.45 * env);
      addBoneRot(bTail, 0, osc * 0.48, 0);
    } else if (kind === 'power_up' || kind === 'sky_call' || kind === 'drain_siphon') {
      if (opts.shrink) {
        addBoneRot(bHead, 0.30 * env, 0, 0);
        addBoneRot(bArmL, 0, 0, -0.35 * env);
        addBoneRot(bArmR, 0, 0, 0.35 * env);
      } else {
        const isSky = kind === 'sky_call';
        addBoneRot(bHead, (isSky ? -0.48 : -0.34) * env * inten, 0, 0);
        addBoneRot(bNeck, (isSky ? -0.34 : -0.20) * env * inten, 0, 0);
        addBoneRot(bBody, (isSky ? -0.26 : -0.18) * env * inten, 0, 0);
        addBoneRot(bArmL, (isSky ? -1.35 : -1.05) * env * inten, 0, (isSky ? 0.78 : 0.70) * env);
        addBoneRot(bArmR, (isSky ? -1.35 : -1.05) * env * inten, 0, -(isSky ? 0.78 : 0.70) * env);
        addBoneRot(bWingL, 0, 0, (isSky ? 1.05 : 0.78) * env);
        addBoneRot(bWingR, 0, 0, -(isSky ? 1.05 : 0.78) * env);
      }
    } else if (kind === 'heavy_slam' || kind === 'seismic_quake' || kind === 'seismic_toss') {
      const lift = phaseHold(u, 0.0, 0.44);
      const slam = phaseHold(u, 0.44, 1.0);
      addBoneRot(bBody, (-0.34 * lift + 0.38 * slam) * inten, 0, 0);
      addBoneRot(bNeck, (-0.22 * lift + 0.22 * slam) * inten, 0, 0);
      addBoneRot(bHead, (-0.30 * lift + 0.28 * slam) * inten, 0, 0);
      addBoneRot(bArmL, (-1.38 * lift + 0.68 * slam) * inten, 0, (0.76 * lift + 0.38 * slam) * inten);
      addBoneRot(bArmR, (-1.38 * lift + 0.68 * slam) * inten, 0, (-0.76 * lift - 0.38 * slam) * inten);
      addBoneRot(bWingL, 0, 0, (1.02 * lift - 0.40 * slam) * inten);
      addBoneRot(bWingR, 0, 0, (-1.02 * lift + 0.40 * slam) * inten);
      addBoneRot(bLegL, (-0.58 * lift + 0.24 * slam), 0, 0);
      addBoneRot(bLegR, (-0.58 * lift + 0.24 * slam), 0, 0);
      addBoneRot(bLegBL, (-0.48 * lift + 0.24 * slam), 0, 0);
      addBoneRot(bLegBR, (-0.48 * lift + 0.24 * slam), 0, 0);
      if (bFxA) setBoneScale(bFxA, 1 + (0.24 * lift + 0.58 * slam) * inten);
      if (bFxB) setBoneScale(bFxB, 1 + (0.24 * lift + 0.58 * slam) * inten);
    } else if (kind === 'growth_swell') {
      addBoneRot(bHead, -0.35 * env * inten, 0, 0);
      addBoneRot(bBody, -0.16 * env * inten, 0, 0);
      addBoneRot(bArmL, -0.85 * env * inten, 0, 0.65 * env);
      addBoneRot(bArmR, -0.85 * env * inten, 0, -0.65 * env);
      addBoneRot(bWingL, 0, 0, 0.70 * env);
      addBoneRot(bWingR, 0, 0, -0.70 * env);
      if (bBulb) setBoneScale(bBulb, 1 + 0.36 * env * inten, 1 + 0.42 * env * inten, 1 + 0.36 * env * inten);
    } else if (kind === 'splash_flop') {
      const hop3 = Math.sin(u * Math.PI * 6) * env * inten;
      addBoneRot(bBody, 0.26 * hop3, hop3 * 0.34, hop3 * 0.48);
      addBoneRot(bHead, -0.24 * env, -hop3 * 0.30, 0);
      addBoneRot(bArmL, -0.62 * env, 0, 1.02 * env + hop3 * 0.62);
      addBoneRot(bArmR, -0.62 * env, 0, -1.02 * env - hop3 * 0.62);
      addBoneRot(extArmL, 0, 0, 0.95 * env + hop3 * 0.62);
      addBoneRot(extArmR, 0, 0, -0.95 * env - hop3 * 0.62);
      addBoneRot(bTail, 0, hop3 * 1.05, 0);
      if (bSplash) {
        addBoneRot(bSplash, 0, hop3 * 0.52, hop3 * 0.42);
        setBoneScale(bSplash, 1 + 0.55 * env * inten, 1 + 0.34 * Math.abs(hop3), 1 + 0.55 * env * inten);
      }
    } else if (kind === 'acid_melt') {
      const wob = Math.sin(u * Math.PI * 6) * env;
      addBoneRot(bHead, 0.35 * env, 0, wob * 0.22);
      addBoneRot(bBody, 0.22 * env, 0, wob * 0.16);
      addBoneRot(bArmL, 0.35 * env, 0, -0.45 * env);
      addBoneRot(bArmR, 0.35 * env, 0, 0.45 * env);
    } else if (kind === 'shell_tuck') {
      addBoneRot(bBody, 0.16 * env, 0, 0);
      addBoneRot(bNeck, 0.18 * env, 0, 0);
      addBoneRot(bHead, 0.36 * env * inten, 0, 0);
      addBoneRot(bArmL, -0.52 * env, 0.60 * env, -0.58 * env);
      addBoneRot(bArmR, -0.52 * env, -0.60 * env, 0.58 * env);
      addBoneRot(bLegL, -0.45 * env, 0, 0);
      addBoneRot(bLegR, -0.45 * env, 0, 0);
    } else if (kind === 'mirror_guard') {
      addBoneRot(bHead, 0.16 * env, 0, 0);
      addBoneRot(bBody, 0.12 * env, 0, 0);
      addBoneRot(bArmL, -0.85 * env * inten, 0.70 * env, -0.42 * env);
      addBoneRot(bArmR, -0.85 * env * inten, -0.70 * env, 0.42 * env);
    } else if (kind === 'low_sweep') {
      const sw = Math.sin(u * Math.PI * 2) * env;
      addBoneRot(bBody, 0.24 * env, sw * 0.35, 0);
      addBoneRot(bLegR, -0.85 * env * inten, 0, -0.55 * env);
      addBoneRot(bArmL, -0.35 * env, sw * 0.65, 0.75 * env);
      addBoneRot(bArmR, -0.35 * env, sw * 0.65, -0.75 * env);
    } else if (kind === 'sky_drop') {
      const tuck = u < 0.48 ? Math.sin((u / 0.48) * Math.PI) : 0;
      const dive = u >= 0.48 ? Math.sin(((u - 0.48) / 0.52) * Math.PI) : 0;
      addBoneRot(bHead, 0.42 * tuck - 0.22 * dive, 0, 0);
      addBoneRot(bArmL, -0.80 * tuck + 0.45 * dive, 0, 0.55 * env);
      addBoneRot(bArmR, -0.80 * tuck + 0.45 * dive, 0, -0.55 * env);
      addBoneRot(bLegL, -0.65 * dive, 0, 0);
      addBoneRot(bLegR, -0.65 * dive, 0, 0);
    } else if (kind === 'spit_lob') {
      const inh = u < 0.34 ? Math.sin((u / 0.34) * Math.PI) : 0;
      const spit = u >= 0.34 ? Math.sin(((u - 0.34) / 0.66) * Math.PI) : 0;
      addBoneRot(bBody, (-0.24 * inh + 0.28 * spit) * inten, 0, 0);
      addBoneRot(bNeck, (-0.34 * inh + 0.38 * spit) * inten, 0, 0);
      addBoneRot(bHead, (-0.52 * inh + 0.62 * spit) * inten, 0, 0);
      addBoneRot(bArmL, 0.32 * inh - 0.45 * spit, 0, 0.56 * spit);
      addBoneRot(bArmR, 0.32 * inh - 0.45 * spit, 0, -0.56 * spit);
      if (bHead && inh > 0.05) setBoneScale(bHead, 1 + 0.22 * inh * inten, 1 + 0.14 * inh * inten, 1 + 0.22 * inh * inten);
      if (bSplash) setBoneScale(bSplash, 1 + 0.42 * spit * inten);
      if (bFxA) setBoneScale(bFxA, 1 + 0.40 * spit * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.40 * spit * inten);
    } else if (kind === 'arm_throw') {
      const wind = u < 0.36 ? Math.sin((u / 0.36) * Math.PI) : 0;
      const heave = u >= 0.36 ? Math.sin(((u - 0.36) / 0.64) * Math.PI) : 0;
      addBoneRot(bBody, 0.15 * heave, (-0.45 * wind + 0.48 * heave) * inten, 0);
      addBoneRot(bArmR, (0.75 * wind - 1.25 * heave) * inten, 0, -0.30 * wind);
      addBoneRot(bArmL, 0.35 * heave, 0, 0.35 * env);
      addBoneRot(bHead, 0.12 * heave, 0.22 * wind - 0.20 * heave, 0);
    } else if (kind === 'ear_glare') {
      addBoneRot(bBody, 0.22 * env, 0, 0);
      addBoneRot(bHead, -0.24 * env, 0, 0);
      addBoneRot(bEarL, -0.30 * env, 0, 0);
      addBoneRot(bEarR, -0.30 * env, 0, 0);
      addBoneRot(bArmL, -0.25 * env, 0, 0.25 * env);
      addBoneRot(bArmR, -0.25 * env, 0, -0.25 * env);
    } else if (kind === 'sing_sway') {
      const sw = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bHead, -0.10 * env, sw * 0.28, sw * 0.34);
      addBoneRot(bBody, 0, sw * 0.24, sw * 0.22);
      addBoneRot(bArmL, -0.62 * env + sw * 0.45, 0, 0.68 * env);
      addBoneRot(bArmR, -0.62 * env - sw * 0.45, 0, -0.68 * env);
      addBoneRot(bTail, 0, sw * 0.62, 0);
    } else if (kind === 'berserk_thrash') {
      const fl = Math.sin(u * Math.PI * 8) * env * inten;
      addBoneRot(bBody, 0.14 * env, fl * 0.30, Math.sin(u * Math.PI * 6) * 0.18 * env);
      addBoneRot(bHead, Math.sin(u * Math.PI * 10) * 0.42 * env, fl * 0.22, 0);
      addBoneRot(bArmL, -0.75 * env + fl * 0.90, 0, 0.50 * env);
      addBoneRot(bArmR, -0.75 * env - fl * 0.90, 0, -0.50 * env);
      addBoneRot(bLegL, -0.55 * Math.max(0, fl), 0, 0);
      addBoneRot(bLegR, -0.55 * Math.max(0, -fl), 0, 0);
    } else if (kind === 'dream_cower') {
      const wave = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, 0.20 * env * inten, Math.sin(u * Math.PI * 2) * 0.14 * env, 0);
      addBoneRot(bHead, 0.14 * env, Math.sin(u * Math.PI * 2) * 0.16 * env, Math.cos(u * Math.PI * 2) * 0.10 * env);
      addBoneRot(bArmL, -0.72 * env + wave * 0.48, 0, 0.42 * env);
      addBoneRot(bArmR, -0.72 * env - wave * 0.48, 0, -0.42 * env);
    } else if (kind === 'web_spit') {
      const beat4 = Math.sin(u * Math.PI * 8) * env * inten;
      addBoneRot(bBody, 0.16 * beat4, 0, 0);
      addBoneRot(bHead, 0.36 * beat4, 0, 0);
      addBoneRot(bArmL, -0.30 * env, 0, 0.32 * env);
      addBoneRot(bArmR, -0.30 * env, 0, -0.32 * env);
    } else if (kind === 'kiss_blow') {
      const w = u < 0.38 ? Math.sin((u / 0.38) * Math.PI) : 0;
      const sw = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
      addBoneRot(bBody, (-0.10 * w + 0.20 * sw) * inten, 0, -0.14 * w + 0.16 * sw);
      addBoneRot(bHead, (-0.10 * w + 0.16 * sw) * inten, 0, (-0.22 * w + 0.26 * sw) * inten);
      addBoneRot(bArmR, (-1.10 * w - 0.85 * sw) * inten, 0.55 * w - 0.35 * sw, 0.42 * w - 0.45 * sw);
      addBoneRot(bArmL, 0.30 * sw, 0, 0.48 * sw);
    } else if (kind === 'shadow_clone') {
      const s = Math.sin(u * Math.PI * 6);
      const dart = Math.sign(s) * Math.pow(Math.abs(s), 0.55) * env * inten;
      addBoneRot(bBody, 0.22 * env, dart * 0.22, -dart * 0.18);
      addBoneRot(bHead, -0.14 * env, -dart * 0.18, 0);
      addBoneRot(bArmL, 0.55 * env, 0, 0.40 * env);
      addBoneRot(bArmR, 0.55 * env, 0, -0.40 * env);
      addBoneRot(bLegL, -0.55 * dart, 0, 0);
      addBoneRot(bLegR, 0.55 * dart, 0, 0);
    } else if (kind === 'dig_drill') {
      const dive = u < 0.68 ? Math.sin((u / 0.68) * Math.PI) : 0;
      addBoneRot(bHead, 0.48 * dive * inten, 0, 0);
      addBoneRot(bBody, 0.26 * dive * inten, 0, 0);
      addBoneRot(bArmL, -0.95 * dive * inten, 0, -0.40 * dive);
      addBoneRot(bArmR, -0.95 * dive * inten, 0, 0.40 * dive);
    } else if (kind === 'warp_stretch') {
      addBoneRot(bHead, -0.20 * env, 0, 0);
      addBoneRot(bArmL, -0.55 * env, 0, 0.55 * env);
      addBoneRot(bArmR, -0.55 * env, 0, -0.55 * env);
    } else if (kind === 'beam_recoil_blast') {
      const brace = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) : 0;
      const blast = phaseHold(u, 0.20, 1.0);
      const tremor = Math.sin(u * Math.PI * 24) * 0.11 * blast;
      addBoneRot(bBody, (0.26 * brace - 0.38 * blast) * inten + tremor * 0.6, 0, 0);
      addBoneRot(bNeck, (-0.28 * brace - 0.34 * blast) * inten, 0, 0);
      addBoneRot(bHead, (-0.34 * brace - 0.42 * blast) * inten + tremor, 0, 0);
      addBoneRot(bArmL, (0.45 * brace - 0.72 * blast) * inten, 0, 1.15 * blast * inten);
      addBoneRot(bArmR, (0.45 * brace - 0.72 * blast) * inten, 0, -1.15 * blast * inten);
      addBoneRot(bWingL, 0, 0, 1.15 * blast * inten);
      addBoneRot(bWingR, 0, 0, -1.15 * blast * inten);
      addBoneRot(bLegL, -0.45 * blast, 0, 0);
      addBoneRot(bLegR, -0.45 * blast, 0, 0);
      addBoneRot(bLegBL, 0.42 * blast, 0, 0);
      addBoneRot(bLegBR, 0.42 * blast, 0, 0);
      addBoneRot(bCanL, (-0.36 * brace + 0.85 * blast) * inten + tremor * 2.2, 0, 0);
      addBoneRot(bCanR, (-0.36 * brace + 0.85 * blast) * inten + tremor * 2.2, 0, 0);
      const bFxSc = 1 + (0.32 * brace + 0.74 * blast) * inten;
      if (bFlameA) {
        addBoneRot(bFlameA, tremor * 2.4, tremor * 2.0, 0);
        setBoneScale(bFlameA, bFxSc, bFxSc * 1.18, bFxSc);
      }
      if (bFlameB) {
        addBoneRot(bFlameB, tremor * 2.4, -tremor * 2.0, 0);
        setBoneScale(bFlameB, bFxSc, bFxSc * 1.18, bFxSc);
      }
      if (bFxA) setBoneScale(bFxA, bFxSc, bFxSc, bFxSc);
      if (bFxB) setBoneScale(bFxB, bFxSc, bFxSc, bFxSc);
      if (bBoltFx) setBoneScale(bBoltFx, 1 + 0.58 * blast * inten);
      if (bBulb) setBoneScale(bBulb, 1 + (0.28 * brace + 0.46 * blast) * inten);
    } else if (kind === 'breath_sweep') {
      const inh = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) : 0;
      const p = u >= 0.20 ? (u - 0.20) / 0.80 : 0;
      const exh = phaseHold(u, 0.20, 1.0);
      const sweep = u >= 0.20 ? Math.sin(p * Math.PI * 2 - Math.PI * 0.5) * exh : 0;
      addBoneRot(bBody, (-0.24 * inh + 0.24 * exh) * inten, sweep * 0.46 * inten, -sweep * 0.14);
      addBoneRot(bNeck, (-0.38 * inh + 0.40 * exh) * inten, sweep * 0.52 * inten, 0);
      addBoneRot(bHead, (-0.46 * inh + 0.26 * exh) * inten, sweep * 0.72 * inten, sweep * 0.24 * inten);
      addBoneRot(bArmL, -0.46 * exh, 0, 0.88 * exh * inten);
      addBoneRot(bArmR, -0.46 * exh, 0, -0.88 * exh * inten);
      addBoneRot(bWingL, 0, 0, 0.90 * exh * inten);
      addBoneRot(bWingR, 0, 0, -0.90 * exh * inten);
      const swSc = 1 + 0.58 * exh * inten;
      if (bFlameA) {
        addBoneRot(bFlameA, 0.24 * exh, sweep * 0.80, 0);
        setBoneScale(bFlameA, swSc, swSc * 1.15, swSc);
      }
      if (bFlameB) {
        addBoneRot(bFlameB, 0.24 * exh, sweep * 0.80, 0);
        setBoneScale(bFlameB, swSc, swSc * 1.15, swSc);
      }
      if (bFxA) setBoneScale(bFxA, swSc);
      if (bFxB) setBoneScale(bFxB, swSc);
      if (bGasA) setBoneScale(bGasA, swSc);
      if (bGasB) setBoneScale(bGasB, swSc);
    } else if (kind === 'electric_surge') {
      const ch = u < 0.40 ? Math.sin((u / 0.40) * Math.PI * 0.85) : 0;
      const rel = u >= 0.40 ? Math.sin(((u - 0.40) / 0.60) * Math.PI) : 0;
      const jit = Math.sin(u * Math.PI * 28) * (ch + rel) * 0.18;
      addBoneRot(bBody, (0.24 * ch - 0.18 * rel) * inten, 0, jit * 0.6);
      addBoneRot(bHead, (-0.22 * ch - 0.30 * rel) * inten, jit, jit * 0.9);
      addBoneRot(bArmL, (0.25 * ch - 0.72 * rel) * inten, 0, (-0.32 * ch + 1.05 * rel) * inten);
      addBoneRot(bArmR, (0.25 * ch - 0.72 * rel) * inten, 0, (0.32 * ch - 1.05 * rel) * inten);
      addBoneRot(bWingL, 0, 0, (-0.28 * ch + 0.88 * rel) * inten);
      addBoneRot(bWingR, 0, 0, (0.28 * ch - 0.88 * rel) * inten);
      addBoneRot(bLegL, -0.40 * ch, 0, 0);
      addBoneRot(bLegR, -0.40 * ch, 0, 0);
      addBoneRot(bLegBL, -0.32 * ch, 0, 0);
      addBoneRot(bLegBR, -0.32 * ch, 0, 0);
      addBoneRot(bEarL, -0.42 * rel, 0, 0.25 * rel);
      addBoneRot(bEarR, -0.42 * rel, 0, -0.25 * rel);
      addBoneRot(bTail, -0.55 * rel, jit * 2.2, 0);
      addBoneRot(bTail2, -0.40 * rel, -jit * 2.2, 0);
      const elSc = 1 + (0.22 * ch + 0.56 * rel) * inten;
      if (bBoltFx) {
        addBoneRot(bBoltFx, jit * 2.5, rel * 0.85, jit * 2.0);
        setBoneScale(bBoltFx, elSc, elSc * 1.12, elSc);
      }
      if (bFxA) {
        addBoneRot(bFxA, jit * 2.0, 0, 0.45 * rel);
        setBoneScale(bFxA, elSc);
      }
      if (bFxB) {
        addBoneRot(bFxB, -jit * 2.0, 0, -0.45 * rel);
        setBoneScale(bFxB, elSc);
      }
    } else if (kind === 'thunder_summon') {
      const rise = phaseHold(u, 0.0, 0.62);
      const slam = phaseHold(u, 0.62, 1.0);
      addBoneRot(bBody, (-0.30 * rise + 0.36 * slam) * inten, 0, 0);
      addBoneRot(bNeck, (-0.34 * rise + 0.22 * slam) * inten, 0, 0);
      addBoneRot(bHead, (-0.48 * rise + 0.28 * slam) * inten, 0, 0);
      addBoneRot(bArmL, (-1.35 * rise + 0.58 * slam) * inten, 0, (0.72 * rise + 0.45 * slam) * inten);
      addBoneRot(bArmR, (-1.35 * rise + 0.58 * slam) * inten, 0, (-0.72 * rise - 0.45 * slam) * inten);
      addBoneRot(bWingL, 0, 0, 1.12 * rise * inten);
      addBoneRot(bWingR, 0, 0, -1.12 * rise * inten);
      addBoneRot(bLegL, -0.42 * slam, 0, 0);
      addBoneRot(bLegR, -0.42 * slam, 0, 0);
      addBoneRot(bLegBL, -0.35 * slam, 0, 0);
      addBoneRot(bLegBR, -0.35 * slam, 0, 0);
      const thSc = 1 + (0.42 * rise + 0.62 * slam) * inten;
      if (bBoltFx) setBoneScale(bBoltFx, thSc, thSc * 1.18, thSc);
      if (bFxA) setBoneScale(bFxA, thSc);
      if (bFxB) setBoneScale(bFxB, thSc);
      if (bSplash) setBoneScale(bSplash, thSc, 1 + 0.42 * slam * inten, thSc);
    } else if (kind === 'whip_snap') {
      const hits = Math.max(1, Math.min(4, Number(opts.hits) || 2));
      const sw = Math.sin(u * Math.PI * hits * 2) * env * inten;
      const crack = Math.sign(sw) * Math.pow(Math.abs(sw), 0.55);
      addBoneRot(bBody, 0.22 * env, crack * 0.60, -crack * 0.24);
      addBoneRot(bHead, 0.12 * env, -crack * 0.34, 0);
      addBoneRot(bArmL, -0.82 * env + crack * 1.40, crack * 0.52, 0.75 * env + crack * 0.40);
      addBoneRot(bArmR, -0.82 * env - crack * 1.40, crack * 0.52, -0.75 * env + crack * 0.40);
      addBoneRot(extArmL, -0.82 * env + crack * 1.40, crack * 0.52, 0.75 * env + crack * 0.40);
      addBoneRot(extArmR, -0.82 * env - crack * 1.40, crack * 0.52, -0.75 * env + crack * 0.40);
      addBoneRot(bTail, -0.32 * env, crack * 1.42, 0);
      addBoneRot(bTail2, -0.26 * env, crack * 1.32, 0);
    } else if (kind === 'coil_constrict') {
      const sq = 0.65 + 0.35 * Math.sin(u * Math.PI * 6);
      const pulse = env * sq * inten;
      addBoneRot(bBody, 0.26 * pulse, Math.sin(u * Math.PI * 3) * 0.28 * env, 0);
      addBoneRot(bHead, 0.20 * pulse, 0, 0);
      addBoneRot(bArmL, -0.62 * pulse, 0.85 * pulse, -0.65 * pulse);
      addBoneRot(bArmR, -0.62 * pulse, -0.85 * pulse, 0.65 * pulse);
      addBoneRot(extArmL, -0.58 * pulse, 0.80 * pulse, -0.60 * pulse);
      addBoneRot(extArmR, -0.58 * pulse, -0.80 * pulse, 0.60 * pulse);
      addBoneRot(bTail, 0.45 * pulse, 0.95 * pulse, 0);
      addBoneRot(bTail2, 0.45 * pulse, 0.85 * pulse, 0);
    } else if (kind === 'pincer_clamp') {
      const hits = Math.max(1, Math.min(3, Number(opts.hits) || 1));
      const c = (u * hits) % 1;
      const cEnv = Math.sin(c * Math.PI);
      const open = c < 0.42 ? Math.sin((c / 0.42) * Math.PI) : 0;
      const clamp = c >= 0.42 ? Math.sin(((c - 0.42) / 0.58) * Math.PI) : 0;
      addBoneRot(bBody, (-0.18 * open + 0.30 * clamp) * inten, 0, 0);
      addBoneRot(bHead, (-0.20 * open + 0.22 * clamp) * inten, 0, 0);
      addBoneRot(bArmL, -0.65 * cEnv * inten, (-0.55 * open + 0.95 * clamp) * inten, (0.95 * open - 0.72 * clamp) * inten);
      addBoneRot(bArmR, -0.65 * cEnv * inten, (0.55 * open - 0.95 * clamp) * inten, (-0.95 * open + 0.72 * clamp) * inten);
    } else if (kind === 'uppercut_drive') {
      const coil = u < 0.26 ? Math.sin((u / 0.26) * Math.PI) : 0;
      const drive = phaseHold(u, 0.26, 1.0);
      addBoneRot(bBody, (0.36 * coil - 0.32 * drive) * inten, (-0.96 * coil + 1.13 * drive) * inten, -0.26 * drive);
      addBoneRot(bHead, (-0.22 * coil - 0.34 * drive) * inten, (0.42 * coil - 0.48 * drive) * inten, 0);
      addBoneRot(bArmR, (0.76 * coil - 1.52 * drive) * inten, 0, (0.32 * coil - 0.34 * drive) * inten);
      addBoneRot(bArmL, (-0.45 * coil + 0.62 * drive) * inten, 0, 0.75 * drive);
      addBoneRot(bWingL, 0, 0, 0.82 * drive);
      addBoneRot(bWingR, 0, 0, -0.82 * drive);
      addBoneRot(bLegL, -0.58 * coil, 0, 0);
      addBoneRot(bLegR, -0.58 * coil, 0, 0);
      if (bFxA) setBoneScale(bFxA, 1 + 0.56 * drive * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.56 * drive * inten);
    } else if (kind === 'chop_cleave') {
      const lift = u < 0.48 ? Math.sin(Math.min(1, u / 0.34) * Math.PI * 0.5) * (1 - Math.max(0, (u - 0.34) / 0.14) * 0.15) : 0;
      const cleave = u >= 0.46 ? Math.sin(((u - 0.46) / 0.54) * Math.PI) : 0;
      addBoneRot(bBody, (-0.24 * lift + 0.44 * cleave) * inten, (-0.22 * lift + 0.28 * cleave) * inten, 0);
      addBoneRot(bHead, (-0.20 * lift + 0.24 * cleave) * inten, 0, 0);
      addBoneRot(bArmR, (-1.52 * lift + 0.92 * cleave) * inten, 0, (-0.25 * lift + 0.22 * cleave) * inten);
      addBoneRot(bArmL, (-0.40 * lift + 0.35 * cleave) * inten, 0, 0.45 * env);
    } else if (kind === 'slap_combo') {
      const hits = Math.max(2, Math.min(5, Number(opts.hits) || 3));
      const sw = Math.sin(u * Math.PI * hits * 2) * env * inten;
      const snap = Math.sign(sw) * Math.pow(Math.abs(sw), 0.55);
      addBoneRot(bBody, 0.18 * env, snap * 0.42, -snap * 0.14);
      addBoneRot(bHead, 0.10 * env, -snap * 0.38, snap * 0.16);
      addBoneRot(bArmL, -0.68 * env + snap * 0.85, snap * 0.55, 0.78 * env + snap * 0.45);
      addBoneRot(bArmR, -0.68 * env - snap * 0.85, snap * 0.55, -0.78 * env + snap * 0.45);
    } else if (kind === 'horn_skew') {
      const cock = u < 0.20 ? Math.sin((u / 0.20) * Math.PI) : 0;
      const p = u >= 0.20 ? (u - 0.20) / 0.80 : 0;
      const thrust = phaseHold(u, 0.20, 1.0);
      const roll = opts.drill ? p * Math.PI * 4 : Math.sin(p * Math.PI * 2) * 0.72;
      addBoneRot(bBody, (0.14 * cock + 0.36 * thrust) * inten, 0, roll * 0.32 * thrust);
      addBoneRot(bNeck, (0.22 * cock + 0.52 * thrust) * inten, 0, 0);
      addBoneRot(bHead, (0.26 * cock + 0.62 * thrust) * inten, 0, roll * 0.48 * thrust);
      addBoneRot(bArmL, 0.72 * env, 0, -0.32 * env);
      addBoneRot(bArmR, 0.72 * env, 0, 0.32 * env);
      addBoneRot(bWingL, 0, 0, -0.48 * env);
      addBoneRot(bWingR, 0, 0, 0.48 * env);
    } else if (kind === 'dive_tuck') {
      const flare = u < 0.30 ? Math.sin((u / 0.30) * Math.PI) : 0;
      const dive = u >= 0.30 ? Math.sin(((u - 0.30) / 0.70) * Math.PI) : 0;
      addBoneRot(bBody, (-0.22 * flare + 0.54 * dive) * inten, 0, 0);
      addBoneRot(bNeck, (-0.20 * flare + 0.34 * dive) * inten, 0, 0);
      addBoneRot(bHead, (-0.28 * flare + 0.42 * dive) * inten, 0, 0);
      addBoneRot(bWingL, 0.55 * dive, 0, (1.05 * flare - 0.52 * dive) * inten);
      addBoneRot(bWingR, 0.55 * dive, 0, (-1.05 * flare + 0.52 * dive) * inten);
      addBoneRot(bArmL, 0.65 * dive, 0, (0.80 * flare - 0.35 * dive) * inten);
      addBoneRot(bArmR, 0.65 * dive, 0, (-0.80 * flare + 0.35 * dive) * inten);
      addBoneRot(bLegL, 0.68 * dive, 0, 0);
      addBoneRot(bLegR, 0.68 * dive, 0, 0);
      addBoneRot(bLegBL, 0.68 * dive, 0, 0);
      addBoneRot(bLegBR, 0.68 * dive, 0, 0);
    } else if (kind === 'boulder_heave') {
      const reach = u < 0.34 ? Math.sin((u / 0.34) * Math.PI * 0.85) : 0;
      const lift = u >= 0.34 && u < 0.62 ? Math.sin(((u - 0.34) / 0.28) * Math.PI * 0.85) : 0;
      const heave = u >= 0.62 ? Math.sin(((u - 0.62) / 0.38) * Math.PI) : 0;
      const strain = Math.sin(u * Math.PI * 24) * 0.08 * lift;
      addBoneRot(bBody, (0.42 * reach - 0.22 * lift + 0.38 * heave) * inten + strain, 0, 0);
      addBoneRot(bHead, (0.25 * reach - 0.28 * lift + 0.20 * heave) * inten, 0, 0);
      addBoneRot(bArmL, (0.78 * reach - 1.45 * lift - 0.35 * heave) * inten, 0, (-0.20 * reach + 0.25 * lift + 0.45 * heave));
      addBoneRot(bArmR, (0.78 * reach - 1.45 * lift - 0.35 * heave) * inten, 0, (0.20 * reach - 0.25 * lift - 0.45 * heave));
      addBoneRot(bLegL, -0.55 * reach, 0, 0);
      addBoneRot(bLegR, -0.55 * reach, 0, 0);
      addBoneRot(bLegBL, -0.45 * reach, 0, 0);
      addBoneRot(bLegBR, -0.45 * reach, 0, 0);
    } else if (kind === 'bone_boomerang') {
      const wind = u < 0.36 ? Math.sin((u / 0.36) * Math.PI) : 0;
      const snap = u >= 0.36 ? Math.sin(((u - 0.36) / 0.64) * Math.PI) : 0;
      addBoneRot(bBody, 0.20 * snap, (-0.68 * wind + 0.85 * snap) * inten, 0.16 * wind);
      addBoneRot(bHead, 0.10 * snap, (0.38 * wind - 0.35 * snap) * inten, 0);
      addBoneRot(bArmR, (-0.45 * wind - 0.95 * snap) * inten, (-0.82 * wind + 0.95 * snap) * inten, (-0.88 * wind - 0.65 * snap));
      addBoneRot(bArmL, 0.35 * snap, 0, 0.55 * snap);
    } else if (kind === 'claw_x_slash') {
      const hits = Math.max(1, Math.min(4, Number(opts.hits) || 1));
      const c = (u * hits) % 1;
      const cEnv = holdEnv(c);
      const cross = c < 0.30 ? Math.sin((c / 0.30) * Math.PI) : 0;
      const rip = phaseHold(c, 0.30, 1.0);
      addBoneRot(bBody, (0.18 * cross - 0.26 * rip) * inten, Math.sin(u * Math.PI * hits * 2) * 0.28 * cEnv, 0);
      addBoneRot(bHead, (0.22 * cross - 0.28 * rip) * inten, 0, 0);
      addBoneRot(bArmL, (-0.98 * cross - 0.55 * rip) * inten, (1.02 * cross - 0.62 * rip) * inten, (-0.82 * cross + 1.25 * rip) * inten);
      addBoneRot(bArmR, (-0.98 * cross - 0.55 * rip) * inten, (-1.02 * cross + 0.62 * rip) * inten, (0.82 * cross - 1.25 * rip) * inten);
      if (bFxA) setBoneScale(bFxA, 1 + 0.45 * rip * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.45 * rip * inten);
    } else if (kind === 'bubble_puff') {
      const puff = u < 0.30 ? Math.sin((u / 0.30) * Math.PI) : 0;
      const p = u >= 0.30 ? (u - 0.30) / 0.70 : 0;
      const spit = u >= 0.30 ? Math.abs(Math.sin(p * Math.PI * 3)) : 0;
      const bob = u >= 0.30 ? Math.sin(p * Math.PI * 6) * (1 - p * 0.3) : 0;
      addBoneRot(bBody, (-0.18 * puff + 0.24 * bob) * inten, 0, 0);
      addBoneRot(bNeck, (-0.24 * puff + 0.28 * bob) * inten, 0, 0);
      addBoneRot(bHead, (-0.32 * puff + 0.42 * bob) * inten, 0, 0);
      addBoneRot(bArmL, -0.45 * env, 0, 0.85 * env + 0.35 * bob);
      addBoneRot(bArmR, -0.45 * env, 0, -0.85 * env - 0.35 * bob);
      addBoneRot(extArmL, 0, 0, 0.85 * env + 0.40 * bob);
      addBoneRot(extArmR, 0, 0, -0.85 * env - 0.40 * bob);
      const cheekSc = 1 + (0.32 * puff + 0.18 * spit) * inten;
      if (bHead) setBoneScale(bHead, cheekSc, 1 + (0.20 * puff + 0.12 * spit) * inten, cheekSc);
      if (bBody && puff > 0.05) setBoneScale(bBody, 1 + 0.18 * puff * inten, 1 + 0.10 * puff, 1 + 0.18 * puff * inten);
      if (bSplash) {
        addBoneRot(bSplash, 0.35 * bob, 0, 0.45 * bob);
        setBoneScale(bSplash, 1 + 0.52 * spit * inten);
      }
      if (bFxA) setBoneScale(bFxA, 1 + 0.48 * spit * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.48 * spit * inten);
    } else if (kind === 'sludge_heave') {
      const hunch = u < 0.38 ? Math.sin((u / 0.38) * Math.PI) : 0;
      const retch = u >= 0.38 ? Math.sin(((u - 0.38) / 0.62) * Math.PI) : 0;
      const wob = Math.sin(u * Math.PI * 8) * env;
      addBoneRot(bBody, (0.34 * hunch + 0.42 * retch) * inten, 0, wob * 0.22);
      addBoneRot(bNeck, (0.20 * hunch + 0.30 * retch) * inten, 0, 0);
      addBoneRot(bHead, (-0.22 * hunch + 0.48 * retch) * inten, 0, -wob * 0.18);
      addBoneRot(bArmL, (0.35 * hunch - 0.55 * retch) * inten, 0, 0.38 * env);
      addBoneRot(bArmR, (0.35 * hunch - 0.55 * retch) * inten, 0, -0.38 * env);
      const gSc = 1 + 0.40 * retch * inten;
      if (bGasA) {
        addBoneRot(bGasA, 0, wob * 0.6, 0);
        setBoneScale(bGasA, gSc, 1 + 0.24 * retch, gSc);
      }
      if (bGasB) {
        addBoneRot(bGasB, 0, -wob * 0.6, 0);
        setBoneScale(bGasB, gSc, 1 + 0.24 * retch, gSc);
      }
      if (bWisps) setBoneScale(bWisps, gSc);
      if (bFxA) setBoneScale(bFxA, gSc);
      if (bFxB) setBoneScale(bFxB, gSc);
    } else if (kind === 'spore_shake') {
      const sh = Math.sin(u * Math.PI * 10) * env * inten;
      const hop = Math.abs(Math.sin(u * Math.PI * 3)) * env;
      addBoneRot(bBody, 0.14 * env, sh * 0.32, sh * 0.34);
      addBoneRot(bHead, 0.10 * env, sh * 0.38, -sh * 0.38);
      addBoneRot(bArmL, -0.45 * env, 0, 0.75 * env + sh * 0.42);
      addBoneRot(bArmR, -0.45 * env, 0, -0.75 * env + sh * 0.42);
      addBoneRot(extArmL, -0.40 * env, 0, 0.75 * env + sh * 0.42);
      addBoneRot(extArmR, -0.40 * env, 0, -0.75 * env + sh * 0.42);
      if (bBulb) {
        addBoneRot(bBulb, sh * 0.34, sh * 0.48, sh * 0.44);
        setBoneScale(bBulb, 1 + 0.36 * env * inten, 1 + 0.28 * hop * inten, 1 + 0.36 * env * inten);
      }
      const spSc = 1 + 0.48 * env * inten;
      if (bGasA) {
        addBoneRot(bGasA, 0, sh * 0.65, 0);
        setBoneScale(bGasA, spSc);
      }
      if (bGasB) {
        addBoneRot(bGasB, 0, -sh * 0.65, 0);
        setBoneScale(bGasB, spSc);
      }
      if (bWisps) setBoneScale(bWisps, spSc);
      if (bFxA) setBoneScale(bFxA, spSc);
      if (bFxB) setBoneScale(bFxB, spSc);
    } else if (kind === 'petal_pirouette') {
      const bob = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bBody, -0.14 * env, Math.sin(u * Math.PI * 2) * 0.22 * env, 0.24 * env);
      addBoneRot(bHead, -0.18 * env, 0, -0.24 * env);
      addBoneRot(bArmL, -0.42 * env, 0, (1.24 * env + 0.24 * bob) * inten);
      addBoneRot(bArmR, -0.42 * env, 0, (-1.24 * env - 0.24 * bob) * inten);
      addBoneRot(bWingL, 0, 0, (1.22 * env + 0.26 * bob) * inten);
      addBoneRot(bWingR, 0, 0, (-1.22 * env - 0.26 * bob) * inten);
      if (bBulb) {
        addBoneRot(bBulb, 0, u * Math.PI * 2, 0);
        setBoneScale(bBulb, 1 + 0.42 * env * inten);
      }
      const pSc = 1 + 0.45 * env * inten;
      if (bFlameA) setBoneScale(bFlameA, pSc);
      if (bFlameB) setBoneScale(bFlameB, pSc);
      if (bFxA) setBoneScale(bFxA, pSc);
      if (bFxB) setBoneScale(bFxB, pSc);
    } else if (kind === 'psychic_pulse') {
      const gather = u < 0.34 ? Math.sin((u / 0.34) * Math.PI) : 0;
      const push = phaseHold(u, 0.34, 1.0);
      addBoneRot(bBody, (-0.26 * gather + 0.26 * push) * inten, 0, 0);
      addBoneRot(bHead, (-0.42 * gather + 0.22 * push) * inten, 0, 0);
      addBoneRot(bArmL, (-1.05 * gather - 1.32 * push) * inten, 0, (0.95 * gather + 0.30 * push) * inten);
      addBoneRot(bArmR, (-1.05 * gather - 1.32 * push) * inten, 0, (-0.95 * gather - 0.30 * push) * inten);
      addBoneRot(bWingL, 0, 0, (0.85 * gather + 1.02 * push) * inten);
      addBoneRot(bWingR, 0, 0, (-0.85 * gather - 1.02 * push) * inten);
      const psSc = 1 + (0.34 * gather + 0.58 * push) * inten;
      if (bWisps) {
        addBoneRot(bWisps, 0, u * Math.PI * 2, 0);
        setBoneScale(bWisps, psSc);
      }
      if (bGasA) setBoneScale(bGasA, psSc);
      if (bGasB) setBoneScale(bGasB, psSc);
      if (bFxA) setBoneScale(bFxA, psSc);
      if (bFxB) setBoneScale(bFxB, psSc);
    } else if (kind === 'shadow_loom') {
      const sway = Math.sin(u * Math.PI * 3) * env;
      addBoneRot(bBody, 0.20 * env * inten, sway * 0.32, sway * 0.24);
      addBoneRot(bHead, 0.24 * env * inten, -sway * 0.28, 0);
      addBoneRot(bArmL, -0.95 * env * inten, 0.30 * env, 0.88 * env);
      addBoneRot(bArmR, -0.95 * env * inten, -0.30 * env, -0.88 * env);
      addBoneRot(bWingL, 0, 0, 0.88 * env);
      addBoneRot(bWingR, 0, 0, -0.88 * env);
      const shSc = 1 + 0.54 * env * inten;
      if (bGasA) {
        addBoneRot(bGasA, sway * 0.4, u * Math.PI * 2, -sway * 0.4);
        setBoneScale(bGasA, shSc, 1 + 0.62 * env * inten, shSc);
      }
      if (bGasB) {
        addBoneRot(bGasB, -sway * 0.4, -u * Math.PI * 2, sway * 0.4);
        setBoneScale(bGasB, shSc, 1 + 0.62 * env * inten, shSc);
      }
      if (bWisps) {
        addBoneRot(bWisps, sway * 0.3, u * Math.PI * 3, 0);
        setBoneScale(bWisps, shSc, 1 + 0.62 * env * inten, shSc);
      }
      if (bFxA) setBoneScale(bFxA, shSc);
      if (bFxB) setBoneScale(bFxB, shSc);
    } else if (kind === 'dragon_roar') {
      const rear = u < 0.30 ? Math.sin((u / 0.30) * Math.PI) : 0;
      const roar = u >= 0.30 ? Math.sin(((u - 0.30) / 0.70) * Math.PI) : 0;
      const tremor = Math.sin(u * Math.PI * 26) * 0.14 * roar;
      addBoneRot(bBody, (-0.28 * rear + 0.24 * roar) * inten + tremor * 0.5, 0, 0);
      addBoneRot(bNeck, (-0.42 * rear + 0.30 * roar) * inten, 0, 0);
      addBoneRot(bHead, (-0.46 * rear - 0.28 * roar) * inten + tremor * 1.5, Math.sin(u * Math.PI * 6) * 0.16 * roar, 0);
      addBoneRot(bArmL, (-0.35 * rear - 0.30 * roar) * inten, 0, (0.50 * rear + 0.95 * roar) * inten);
      addBoneRot(bArmR, (-0.35 * rear - 0.30 * roar) * inten, 0, (-0.50 * rear - 0.95 * roar) * inten);
      addBoneRot(bWingL, 0, 0, (0.45 * rear + 0.95 * roar) * inten);
      addBoneRot(bWingR, 0, 0, (-0.45 * rear - 0.95 * roar) * inten);
      const rSc = 1 + 0.48 * roar * inten;
      if (bFlameA) {
        addBoneRot(bFlameA, tremor * 1.8, 0, 0);
        setBoneScale(bFlameA, rSc, rSc * 1.15, rSc);
      }
      if (bFlameB) {
        addBoneRot(bFlameB, tremor * 1.8, 0, 0);
        setBoneScale(bFlameB, rSc, rSc * 1.15, rSc);
      }
      if (bFxA) setBoneScale(bFxA, rSc);
      if (bFxB) setBoneScale(bFxB, rSc);
      if (bGasA) setBoneScale(bGasA, rSc);
      if (bGasB) setBoneScale(bGasB, rSc);
    } else if (kind === 'shell_fortress') {
      addBoneRot(bBody, 0.16 * env * inten, 0, 0);
      addBoneRot(bNeck, 0.20 * env * inten, 0, 0);
      addBoneRot(bHead, 0.36 * env * inten, 0, 0);
      addBoneRot(bArmL, -0.52 * env, 0.72 * env, -0.68 * env);
      addBoneRot(bArmR, -0.52 * env, -0.72 * env, 0.68 * env);
      addBoneRot(bWingL, 0, 0, -0.72 * env);
      addBoneRot(bWingR, 0, 0, 0.72 * env);
      addBoneRot(bLegL, -0.55 * env, 0, 0);
      addBoneRot(bLegR, -0.55 * env, 0, 0);
      addBoneRot(bLegBL, -0.55 * env, 0, 0);
      addBoneRot(bLegBR, -0.55 * env, 0, 0);
      addBoneRot(bTail, 0.65 * env, 0, 0);
      addBoneRot(bTail2, 0.55 * env, 0, 0);
    } else if (kind === 'heal_bloom') {
      const pulse = Math.sin(u * Math.PI * 4) * env;
      addBoneRot(bBody, -0.14 * env, 0, Math.sin(u * Math.PI * 2) * 0.08 * env);
      addBoneRot(bNeck, -0.22 * env, 0, 0);
      addBoneRot(bHead, -0.32 * env * inten + 0.08 * pulse, 0, 0);
      addBoneRot(bArmL, -0.82 * env * inten, 0, 0.68 * env + 0.14 * pulse);
      addBoneRot(bArmR, -0.82 * env * inten, 0, -0.68 * env - 0.14 * pulse);
      addBoneRot(bWingL, 0, 0, 0.65 * env + 0.16 * pulse);
      addBoneRot(bWingR, 0, 0, -0.65 * env - 0.16 * pulse);
      if (bBulb) {
        setBoneScale(
          bBulb,
          1 + (0.28 * env + 0.10 * pulse) * inten,
          1 + (0.34 * env + 0.12 * pulse) * inten,
          1 + (0.28 * env + 0.10 * pulse) * inten
        );
      }
      const hSc = 1 + 0.30 * env * inten;
      if (bWisps) setBoneScale(bWisps, hSc);
      if (bFxA) setBoneScale(bFxA, hSc);
      if (bFxB) setBoneScale(bFxB, hSc);
    } else if (kind === 'taunt_pose') {
      const sway = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, 0.22 * env, sway * 0.44, sway * 0.34);
      addBoneRot(bHead, -0.18 * env, -sway * 0.32, -sway * 0.28);
      addBoneRot(bArmL, -0.52 * env, 0, 0.78 * env + sway * 0.32);
      addBoneRot(bArmR, -0.52 * env, 0, -0.78 * env + sway * 0.32);
      addBoneRot(bTail, -0.40 * env, sway * 1.10, 0);
      addBoneRot(bTail2, -0.30 * env, sway * 1.00, 0);
      addBoneRot(bEarL, 0, 0, 0.28 * env + sway * 0.24);
      addBoneRot(bEarR, 0, 0, -0.28 * env + sway * 0.24);
    } else if (kind === 'hit_burn_flail') {
      const fl = Math.sin(u * Math.PI * 10) * env * inten;
      addBoneRot(bBody, -0.18 * env, fl * 0.26, fl * 0.22);
      addBoneRot(bHead, -0.22 * env, -fl * 0.36, fl * 0.28);
      addBoneRot(bArmL, -0.75 * env + fl * 0.85, 0, 0.72 * env + fl * 0.35);
      addBoneRot(bArmR, -0.75 * env - fl * 0.85, 0, -0.72 * env + fl * 0.35);
      addBoneRot(bLegL, -0.45 * Math.max(0, fl), 0, 0);
      addBoneRot(bLegR, -0.45 * Math.max(0, -fl), 0, 0);
      if (bFlameA) setBoneScale(bFlameA, 1 + 0.28 * env * inten);
      if (bFlameB) setBoneScale(bFlameB, 1 + 0.28 * env * inten);
      if (bFxA) setBoneScale(bFxA, 1 + 0.24 * env * inten);
      if (bFxB) setBoneScale(bFxB, 1 + 0.24 * env * inten);
    } else if (kind === 'hit_splash_stagger') {
      const push = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : 0;
      const sh = u >= 0.45 ? Math.sin(((u - 0.45) / 0.55) * Math.PI * 6) * (1 - u) : 0;
      addBoneRot(bBody, -0.36 * push * inten, sh * 0.28, sh * 0.32);
      addBoneRot(bHead, -0.32 * push * inten, sh * 0.45, -sh * 0.42);
      addBoneRot(bArmL, -0.45 * push, 0, 0.55 * push + sh * 0.35);
      addBoneRot(bArmR, -0.45 * push, 0, -0.55 * push + sh * 0.35);
      addBoneRot(bEarL, 0, 0, sh * 0.40);
      addBoneRot(bEarR, 0, 0, sh * 0.40);
      if (bSplash) setBoneScale(bSplash, 1 + 0.26 * env * inten);
    } else if (kind === 'hit_gust_blown') {
      const flut = Math.sin(u * Math.PI * 14) * env * inten;
      addBoneRot(bBody, -0.46 * env * inten, 0, flut * 0.12);
      addBoneRot(bHead, -0.34 * env * inten, flut * 0.18, 0);
      addBoneRot(bArmL, 0.52 * env + flut * 0.30, 0, 0.62 * env);
      addBoneRot(bArmR, 0.52 * env - flut * 0.30, 0, -0.62 * env);
      addBoneRot(bWingL, 0.45 * env, 0, 0.82 * env + flut * 0.35);
      addBoneRot(bWingR, 0.45 * env, 0, -0.82 * env - flut * 0.35);
      addBoneRot(bEarL, 0.48 * env, 0, 0);
      addBoneRot(bEarR, 0.48 * env, 0, 0);
    } else if (kind === 'hit_poison_hunch') {
      const shud = Math.sin(u * Math.PI * 16) * env * inten;
      addBoneRot(bBody, 0.16 * env * inten, shud * 0.14, shud * 0.18);
      addBoneRot(bNeck, 0.16 * env * inten, 0, 0);
      addBoneRot(bHead, 0.32 * env * inten, shud * 0.22, -shud * 0.16);
      addBoneRot(bArmL, -0.62 * env, 0.58 * env, -0.55 * env);
      addBoneRot(bArmR, -0.62 * env, -0.58 * env, 0.55 * env);
      if (bGasA) setBoneScale(bGasA, 1 + 0.32 * env * inten);
      if (bGasB) setBoneScale(bGasB, 1 + 0.32 * env * inten);
      if (bWisps) setBoneScale(bWisps, 1 + 0.28 * env * inten);
    } else if (kind === 'hit_sleep_nod') {
      const sway = Math.sin(u * Math.PI * 3) * env;
      addBoneRot(bBody, 0.14 * env * inten, sway * 0.16, sway * 0.22);
      addBoneRot(bNeck, 0.16 * env * inten, 0, 0);
      addBoneRot(bHead, (0.26 * env + 0.08 * Math.sin(u * Math.PI * 4)) * inten, sway * 0.20, sway * 0.28);
      addBoneRot(bArmL, 0.34 * env, 0, -0.26 * env);
      addBoneRot(bArmR, 0.34 * env, 0, 0.26 * env);
    } else if (kind === 'hit_drain_wilt') {
      const trem = Math.sin(u * Math.PI * 18) * env * 0.10;
      addBoneRot(bBody, 0.16 * env * inten, 0, trem * 1.4);
      addBoneRot(bNeck, 0.18 * env * inten, 0, 0);
      addBoneRot(bHead, 0.34 * env * inten, trem * 1.6, trem * 1.4);
      addBoneRot(bArmL, 0.44 * env, 0, -0.35 * env);
      addBoneRot(bArmR, 0.44 * env, 0, 0.35 * env);
      addBoneRot(bWingL, 0.32 * env, 0, -0.45 * env);
      addBoneRot(bWingR, 0.32 * env, 0, 0.45 * env);
      if (bBulb) setBoneScale(bBulb, Math.max(0.65, 1 - 0.24 * env * inten), Math.max(0.6, 1 - 0.30 * env * inten), Math.max(0.65, 1 - 0.24 * env * inten));
    } else if (kind === 'hit_slash_reel') {
      addBoneRot(bBody, -0.26 * env * inten, 0.52 * env * inten, -0.36 * env * inten);
      addBoneRot(bHead, -0.24 * env, -0.34 * env, -0.24 * env);
      addBoneRot(bArmL, -0.65 * env, 0, 0.85 * env);
      addBoneRot(bArmR, 0.35 * env, 0, -0.52 * env);
    } else if (kind === 'hit_launch_up') {
      const air = u < 0.72 ? Math.sin((u / 0.72) * Math.PI) : 0;
      const land = u >= 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) : 0;
      addBoneRot(bBody, (-0.42 * air + 0.34 * land) * inten, 0, 0);
      addBoneRot(bHead, (-0.36 * air + 0.28 * land) * inten, 0, 0);
      addBoneRot(bArmL, (-0.85 * air + 0.30 * land) * inten, 0, 0.88 * air);
      addBoneRot(bArmR, (-0.85 * air + 0.30 * land) * inten, 0, -0.88 * air);
      addBoneRot(bLegL, 0.55 * air, 0, 0);
      addBoneRot(bLegR, 0.55 * air, 0, 0);
      addBoneRot(bLegBL, 0.55 * air, 0, 0);
      addBoneRot(bLegBR, 0.55 * air, 0, 0);
    } else if (kind === 'hit_cower_glare') {
      const shuf = Math.sin(u * Math.PI * 6) * env;
      addBoneRot(bBody, 0.14 * env * inten, shuf * 0.18, 0);
      addBoneRot(bNeck, 0.14 * env * inten, 0, 0);
      addBoneRot(bHead, 0.26 * env * inten, -shuf * 0.16, 0);
      addBoneRot(bArmL, -0.88 * env, 0.65 * env, -0.45 * env);
      addBoneRot(bArmR, -0.88 * env, -0.65 * env, 0.45 * env);
      addBoneRot(bEarL, 0.45 * env, 0, 0);
      addBoneRot(bEarR, 0.45 * env, 0, 0);
    } else if (kind === 'hit_bite_recoil') {
      const jerk = Math.sin(u * Math.PI * 4) * env * inten;
      addBoneRot(bBody, -0.22 * env, -0.45 * env + jerk * 0.35, 0.38 * env - jerk * 0.25);
      addBoneRot(bHead, -0.28 * env, 0.30 * env - jerk * 0.40, 0);
      addBoneRot(bArmL, -0.68 * env + jerk * 0.65, 0, 0.82 * env);
      addBoneRot(bArmR, -0.68 * env - jerk * 0.65, 0, -0.82 * env);
      addBoneRot(bLegL, -0.40 * env, 0, 0);
      addBoneRot(bLegR, -0.40 * env, 0, 0);
    } else if (kind === 'hit_pierce_jolt') {
      const jolt = Math.pow(Math.abs(Math.sin(u * Math.PI * 3)), 0.5) * env * inten;
      addBoneRot(bBody, -0.34 * jolt, 0, 0);
      addBoneRot(bHead, -0.38 * jolt, Math.sin(u * Math.PI * 6) * 0.24 * env, 0);
      addBoneRot(bArmL, -0.45 * jolt, 0, 0.62 * jolt);
      addBoneRot(bArmR, -0.45 * jolt, 0, -0.62 * jolt);
    } else if (kind === 'hit_confuse_spin') {
      const wob = Math.sin(u * Math.PI * 4) * env;
      const tilt = Math.cos(u * Math.PI * 3) * env;
      addBoneRot(bBody, 0.16 * env, wob * 0.42, tilt * 0.32);
      addBoneRot(bHead, 0.34 * env, -wob * 0.48, -tilt * 0.38);
      addBoneRot(bArmL, -0.30 * env + wob * 0.45, 0, 0.55 * env);
      addBoneRot(bArmR, -0.30 * env - wob * 0.45, 0, -0.55 * env);
    } else if (kind === 'hit_trip') {
      addBoneRot(bBody, -0.48 * env, 0, 0.38 * env);
      addBoneRot(bHead, -0.30 * env, 0, 0.28 * env);
      addBoneRot(bLegL, -0.65 * env, 0, 0.25 * env);
      addBoneRot(bLegR, -0.65 * env, 0, -0.25 * env);
      addBoneRot(bArmL, -0.45 * env, 0, 0.65 * env);
      addBoneRot(bArmR, -0.45 * env, 0, -0.65 * env);
    } else if (kind === 'hit_daze') {
      const wob = Math.sin(u * Math.PI * 3) * env;
      const tilt = Math.cos(u * Math.PI * 4) * env;
      addBoneRot(bHead, 0.38 * env, wob * 0.32, tilt * 0.28);
      addBoneRot(bBody, 0.12 * env, wob * 0.24, tilt * 0.16);
      addBoneRot(bArmL, 0.20 * env, 0, wob * 0.25);
      addBoneRot(bArmR, 0.20 * env, 0, -wob * 0.25);
    } else if (kind === 'hit_crush') {
      addBoneRot(bHead, 0.25 * env, 0, 0);
      addBoneRot(bBody, 0.18 * env, 0, 0);
      addBoneRot(bArmL, 0.20 * env, 0, -0.50 * env);
      addBoneRot(bArmR, 0.20 * env, 0, 0.50 * env);
    } else if (kind === 'hit_bind') {
      const wig = Math.sin(u * Math.PI * 12) * env;
      addBoneRot(bBody, 0.10 * env, wig * 0.16, wig * 0.12);
      addBoneRot(bHead, 0.16 * env, -wig * 0.18, 0);
      addBoneRot(bArmL, -0.30 * env, 0.40 * env, -0.45 * env);
      addBoneRot(bArmR, -0.30 * env, -0.40 * env, 0.45 * env);
    } else if (kind === 'hit_heavy' || kind === 'hit_shock' || kind === 'hit_psychic' || kind === 'hit_freeze' || kind === 'hit_flinch' || kind === 'hit') {
      const spasm = kind === 'hit_shock' ? Math.sin(u * Math.PI * 18) * (1 - u) * 0.25 : 0;
      addBoneRot(bHead, -0.32 * env + spasm, kind === 'hit_flinch' ? 0.35 * env : 0, spasm);
      addBoneRot(bBody, -0.22 * env, 0, spasm);
      addBoneRot(bArmL, -0.40 * env, 0, 0.45 * env);
      addBoneRot(bArmR, -0.40 * env, 0, -0.45 * env);
      if (kind === 'hit_shock' && bBoltFx) {
        addBoneRot(bBoltFx, spasm * 2.0, 0, spasm * 2.0);
        setBoneScale(bBoltFx, 1 + 0.32 * env * inten);
      }
      if (kind === 'hit_psychic' && bWisps) {
        addBoneRot(bWisps, 0, u * Math.PI * 3, 0);
        setBoneScale(bWisps, 1 + 0.25 * env * inten);
      }
    }
  };
  return applySkillBonePose;
}

export { createApplySkillBonePose };
