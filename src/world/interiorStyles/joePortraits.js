/** Joe portrait loading, reactive canvas textures, framed portrait presets and Joe TV/OS screen textures (split from ../interiorStyles.js) */
import * as THREE from 'three';
import { getCachedGeo, getBoxGeo, getCylGeo, roundedRectPath, getStdMat } from './materials.js';

// ============================================================================
// Joe Copolla-Verse Interior Assets (Portraits, TV/OS Screens, Busts, Crests)
// ============================================================================

const PORTRAITS_BASE_URL = `${import.meta.env ? import.meta.env.BASE_URL : '/'}models/portraits/`;
const _portraitCache = new Map();
const _joeCanvasTexCache = new Map();

function getPortraitEntry(portraitKey = 'prof_joe') {
  const key = portraitKey || 'prof_joe';
  let entry = _portraitCache.get(key);
  if (!entry) {
    entry = { img: null, loaded: false, started: false, callbacks: [] };
    _portraitCache.set(key, entry);
  }
  return entry;
}

function ensureJoePortraitLoading(portraitKey = 'prof_joe') {
  const entry = getPortraitEntry(portraitKey);
  if (entry.started || typeof Image === 'undefined') return;
  entry.started = true;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    entry.img = img;
    entry.loaded = true;
    for (const cb of entry.callbacks) {
      try {
        cb(img);
      } catch {
        // Ignore individual redraw errors
      }
    }
    entry.callbacks.length = 0;
  };
  img.onerror = () => {
    entry.loaded = false;
  };
  img.src = `${PORTRAITS_BASE_URL}${portraitKey || 'prof_joe'}.webp`;
}

/**
 * Draws the loaded setting-specific NPC Joe portrait inside (x, y, w, h), or a crisp procedural Joe fallback.
 */
function drawJoePortraitInto(ctx, x, y, w, h, bgHex = '#1e293b', portraitKey = 'prof_joe') {
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, Math.min(w, h) * 0.08);
  ctx.clip();
  ctx.fillStyle = bgHex;
  ctx.fillRect(x, y, w, h);

  const entry = getPortraitEntry(portraitKey);
  if (entry.loaded && entry.img) {
    const iw = entry.img.naturalWidth || entry.img.width || 1;
    const ih = entry.img.naturalHeight || entry.img.height || 1;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    // Slight subtle radial studio vignette behind transparent NPC bust
    const rad = ctx.createRadialGradient(
      x + w * 0.5, y + h * 0.44, Math.min(w, h) * 0.08,
      x + w * 0.5, y + h * 0.5, Math.max(w, h) * 0.72
    );
    rad.addColorStop(0, 'rgba(255,255,255,0.22)');
    rad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = rad;
    ctx.fillRect(x, y, w, h);
    ctx.drawImage(entry.img, x + (w - dw) * 0.5, y + (h - dh) * 0.12, dw, dh);
  } else {
    // Crisp procedural Joe portrait fallback until PNG finishes loading
    const cx = x + w * 0.5;
    const cy = y + h * 0.46;
    const r = Math.min(w, h) * 0.32;
    const grad = ctx.createRadialGradient(cx, cy - r * 0.2, r * 0.2, cx, cy, Math.max(w, h) * 0.65);
    grad.addColorStop(0, '#fde68a');
    grad.addColorStop(0.55, '#f59e0b');
    grad.addColorStop(1, bgHex);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Shoulders
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.96, r * 1.45, r * 0.9, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Face oval
    ctx.fillStyle = '#f2c19b';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.78, r * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hair tuft
    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 0.58, r * 0.85, r * 0.48, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Sunglasses / confident eyes + smile
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - r * 0.56, cy - r * 0.16, r * 0.44, r * 0.22);
    ctx.fillRect(cx + r * 0.12, cy - r * 0.16, r * 0.44, r * 0.22);
    ctx.fillRect(cx - r * 0.16, cy - r * 0.1, r * 0.32, r * 0.08);
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.2, r * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    // Initial monogram badge
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `900 ${Math.round(r * 0.65)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J', cx, y + h * 0.86);
  }
  ctx.restore();
}

function getJoeReactiveCanvasTexture(key, width, height, drawFn, portraitKey = 'prof_joe') {
  let tex = _joeCanvasTexCache.get(key);
  if (tex) return tex;

  if (typeof document === 'undefined') {
    const data = new Uint8Array(4 * 4 * 4);
    for (let i = 0; i < 16; i++) {
      data[i * 4] = 240;
      data[i * 4 + 1] = 200;
      data[i * 4 + 2] = 90;
      data[i * 4 + 3] = 255;
    }
    tex = new THREE.DataTexture(data, 4, 4, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _joeCanvasTexCache.set(key, tex);
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);

  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const entry = getPortraitEntry(portraitKey);
  if (!entry.loaded) {
    entry.callbacks.push(() => {
      drawFn(ctx, width, height);
      tex.needsUpdate = true;
    });
    ensureJoePortraitLoading(portraitKey);
  }

  _joeCanvasTexCache.set(key, tex);
  return tex;
}

const PORTRAIT_PRESETS = {
  nurse_joe: {
    portraitKey: 'nurse_joe',
    w: 0.96, h: 1.18,
    frameColor: 0xf43f5e, trimColor: 0xfacc15,
    bg: '#fff1f2', portraitBg: '#fda4af',
    topBanner: 'EMPLOYEE OF THE MONTH', topBg: '#e11d48', topFg: '#ffffff',
    bottomTitle: 'NURSE JOE', bottomSub: '100% HEALTH · 0% WAIT', bottomBg: '#ffffff', bottomFg: '#9f1239',
    isTapestry: false,
  },
  prof_joe: {
    portraitKey: 'prof_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x78350f, trimColor: 0xeab308,
    bg: '#f8fafc', portraitBg: '#1e3a5f',
    topBanner: 'FOUNDER & RESEARCH LEAD', topBg: '#0f172a', topFg: '#facc15',
    bottomTitle: 'PROF. JOE', bottomSub: 'COPOLLA-VERSE LABS', bottomBg: '#fef3c7', bottomFg: '#78350f',
    isTapestry: false,
  },
  scientist_joe: {
    portraitKey: 'scientist_joe',
    w: 1.02, h: 1.22,
    frameColor: 0x334155, trimColor: 0x38bdf8,
    bg: '#f0f9ff', portraitBg: '#0c4a6e',
    topBanner: 'CHIEF RESEARCHER', topBg: '#0369a1', topFg: '#e0f2fe',
    bottomTitle: 'DR. JOE', bottomSub: 'CINNABAR LABS', bottomBg: '#ffffff', bottomFg: '#0c4a6e',
    isTapestry: false,
  },
  museum_curator: {
    portraitKey: 'scientist_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x57534e, trimColor: 0xd97706,
    bg: '#fafaf9', portraitBg: '#292524',
    topBanner: 'CURATOR & ARCHIVES', topBg: '#44403c', topFg: '#fde68a',
    bottomTitle: 'CURATOR JOE', bottomSub: 'PEWTER MUSEUM', bottomBg: '#fef3c7', bottomFg: '#44403c',
    isTapestry: false,
  },
  mart_clerk: {
    portraitKey: 'mart_clerk',
    w: 0.96, h: 1.18,
    frameColor: 0x1d4ed8, trimColor: 0xfacc15,
    bg: '#eff6ff', portraitBg: '#1e40af',
    topBanner: 'FRIENDLY SERVICE', topBg: '#1d4ed8', topFg: '#fef9c3',
    bottomTitle: 'CLERK JOE', bottomSub: 'COPOLLA JOE-MART', bottomBg: '#ffffff', bottomFg: '#1e3a8a',
    isTapestry: false,
  },
  wanted_giovanni: {
    portraitKey: 'giovanni_joe',
    w: 1.02, h: 1.32,
    frameColor: 0x1e293b, trimColor: 0xef4444,
    bg: '#fef2f2', portraitBg: '#450a0a',
    topBanner: 'WANTED: GIOVANNI JOE', topBg: '#991b1b', topFg: '#fde047',
    bottomTitle: 'TEAM JOE-ROCKET', bottomSub: 'REWARD: J₽ 999,999', bottomBg: '#0f172a', bottomFg: '#f87171',
    isTapestry: false,
  },
  brock_joe: {
    portraitKey: 'brock_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x57534e, trimColor: 0xa8a29e,
    bg: '#f5f5f4', portraitBg: '#44403c',
    topBanner: 'PEWTER GYM LEADER', topBg: '#57534e', topFg: '#fef3c7',
    bottomTitle: 'BROCK JOE', bottomSub: 'BOULDER BADGE', bottomBg: '#e7e5e4', bottomFg: '#292524',
    isTapestry: false,
  },
  misty_joe: {
    portraitKey: 'misty_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x0284c7, trimColor: 0x38bdf8,
    bg: '#f0f9ff', portraitBg: '#0369a1',
    topBanner: 'CERULEAN GYM LEADER', topBg: '#0284c7', topFg: '#fef08a',
    bottomTitle: 'MISTY JOE', bottomSub: 'CASCADE BADGE', bottomBg: '#e0f2fe', bottomFg: '#0c4a6e',
    isTapestry: false,
  },
  lt_surge_joe: {
    portraitKey: 'lt_surge_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x713f12, trimColor: 0xfacc15,
    bg: '#fefce8', portraitBg: '#365314',
    topBanner: 'VERMILION GYM LEADER', topBg: '#854d0e', topFg: '#fef08a',
    bottomTitle: 'LT. SURGE JOE', bottomSub: 'THUNDER BADGE', bottomBg: '#fef9c3', bottomFg: '#422006',
    isTapestry: false,
  },
  erika_joe: {
    portraitKey: 'erika_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x166534, trimColor: 0x4ade80,
    bg: '#f0fdf4', portraitBg: '#14532d',
    topBanner: 'CELADON GYM LEADER', topBg: '#15803d', topFg: '#fef9c3',
    bottomTitle: 'ERIKA JOE', bottomSub: 'RAINBOW BADGE', bottomBg: '#dcfce7', bottomFg: '#14532d',
    isTapestry: false,
  },
  koga_joe: {
    portraitKey: 'koga_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x581c87, trimColor: 0xc084fc,
    bg: '#faf5ff', portraitBg: '#3b0764',
    topBanner: 'FUCHSIA GYM LEADER', topBg: '#6b21a8', topFg: '#f5d0fe',
    bottomTitle: 'KOGA JOE', bottomSub: 'SOUL BADGE', bottomBg: '#f3e8ff', bottomFg: '#3b0764',
    isTapestry: false,
  },
  sabrina_joe: {
    portraitKey: 'sabrina_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x9d174d, trimColor: 0xf472b6,
    bg: '#fdf2f8', portraitBg: '#500724',
    topBanner: 'SAFFRON GYM LEADER', topBg: '#be185d', topFg: '#fde68a',
    bottomTitle: 'SABRINA JOE', bottomSub: 'MARSH BADGE', bottomBg: '#fce7f3', bottomFg: '#831843',
    isTapestry: false,
  },
  blaine_joe: {
    portraitKey: 'blaine_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x9a3412, trimColor: 0xfb923c,
    bg: '#fff7ed', portraitBg: '#7c2d12',
    topBanner: 'CINNABAR GYM LEADER', topBg: '#c2410c', topFg: '#fef08a',
    bottomTitle: 'BLAINE JOE', bottomSub: 'VOLCANO BADGE', bottomBg: '#ffedd5', bottomFg: '#7c2d12',
    isTapestry: false,
  },
  viridian_giovanni: {
    portraitKey: 'giovanni_joe',
    w: 1.04, h: 1.24,
    frameColor: 0x1e293b, trimColor: 0xeab308,
    bg: '#f1f5f9', portraitBg: '#1e1b4b',
    topBanner: 'VIRIDIAN GYM LEADER', topBg: '#0f172a', topFg: '#facc15',
    bottomTitle: 'GIOVANNI JOE', bottomSub: 'EARTH BADGE', bottomBg: '#e2e8f0', bottomFg: '#0f172a',
    isTapestry: false,
  },
  lorelei_joe: {
    portraitKey: 'lorelei_joe',
    w: 1.18, h: 1.48,
    frameColor: 0x0c4a6e, trimColor: 0x7dd3fc,
    bg: '#082f49', portraitBg: '#0ea5e9',
    topBanner: 'ELITE FOUR · ICE', topBg: '#bae6fd', topFg: '#0c4a6e',
    bottomTitle: 'LORELEI JOE', bottomSub: 'INDIGO LEAGUE', bottomBg: '#0c4a6e', bottomFg: '#e0f2fe',
    isTapestry: true,
  },
  bruno_joe: {
    portraitKey: 'bruno_joe',
    w: 1.18, h: 1.48,
    frameColor: 0x7c2d12, trimColor: 0xfb923c,
    bg: '#431407', portraitBg: '#9a3412',
    topBanner: 'ELITE FOUR · FIGHTING', topBg: '#fdba74', topFg: '#431407',
    bottomTitle: 'BRUNO JOE', bottomSub: 'INDIGO LEAGUE', bottomBg: '#7c2d12', bottomFg: '#ffedd5',
    isTapestry: true,
  },
  agatha_joe: {
    portraitKey: 'agatha_joe',
    w: 1.18, h: 1.48,
    frameColor: 0x3b0764, trimColor: 0xc084fc,
    bg: '#2e1065', portraitBg: '#581c87',
    topBanner: 'ELITE FOUR · GHOST', topBg: '#d8b4fe', topFg: '#2e1065',
    bottomTitle: 'AGATHA JOE', bottomSub: 'INDIGO LEAGUE', bottomBg: '#3b0764', bottomFg: '#f3e8ff',
    isTapestry: true,
  },
  lance_joe: {
    portraitKey: 'lance_joe',
    w: 1.18, h: 1.48,
    frameColor: 0x7f1d1d, trimColor: 0xfacc15,
    bg: '#450a0a', portraitBg: '#991b1b',
    topBanner: 'ELITE FOUR · DRAGON', topBg: '#facc15', topFg: '#450a0a',
    bottomTitle: 'LANCE JOE', bottomSub: 'INDIGO LEAGUE', bottomBg: '#450a0a', bottomFg: '#fde68a',
    isTapestry: true,
  },
  rival_joe: {
    portraitKey: 'rival_joe',
    w: 1.22, h: 1.54,
    frameColor: 0x1e3a8a, trimColor: 0xfacc15,
    bg: '#172554', portraitBg: '#1d4ed8',
    topBanner: 'REIGNING CHAMPION', topBg: '#facc15', topFg: '#172554',
    bottomTitle: 'RIVAL JOE', bottomSub: 'INDIGO PLATEAU', bottomBg: '#0f172a', bottomFg: '#fde047',
    isTapestry: true,
  },
  indigo_league: {
    portraitKey: 'lance_joe',
    w: 1.22, h: 1.56,
    frameColor: 0x1e3a8a, trimColor: 0xfacc15,
    bg: '#1e1b4b', portraitBg: '#312e81',
    topBanner: 'COPOLLA LEAGUE', topBg: '#facc15', topFg: '#1e1b4b',
    bottomTitle: 'INDIGO PLATEAU', bottomSub: 'ELITE FOUR HALL', bottomBg: '#0f172a', bottomFg: '#fde68a',
    isTapestry: true,
  },
  hall_of_fame: {
    portraitKey: 'prof_joe',
    w: 1.22, h: 1.56,
    frameColor: 0x991b1b, trimColor: 0xfacc15,
    bg: '#7f1d1d', portraitBg: '#3b0764',
    topBanner: 'HALL OF FAME', topBg: '#facc15', topFg: '#451a03',
    bottomTitle: 'PROF. JOE', bottomSub: 'COPOLLA JOE LEAGUE', bottomBg: '#450a0a', bottomFg: '#fde68a',
    isTapestry: true,
  },
  silph_president: {
    portraitKey: 'silph_president',
    w: 1.04, h: 1.26,
    frameColor: 0x0f172a, trimColor: 0x38bdf8,
    bg: '#f0f9ff', portraitBg: '#0c4a6e',
    topBanner: 'FOUNDER & CEO', topBg: '#0f172a', topFg: '#38bdf8',
    bottomTitle: 'PRESIDENT JOE', bottomSub: 'SILPH JOE CO.', bottomBg: '#e0f2fe', bottomFg: '#0f172a',
    isTapestry: false,
  },
  captain_joe: {
    portraitKey: 'captain_joe',
    w: 1.04, h: 1.26,
    frameColor: 0x1e3a8a, trimColor: 0xfacc15,
    bg: '#eff6ff', portraitBg: '#172554',
    topBanner: 'MASTER & COMMANDER', topBg: '#1e3a8a', topFg: '#fef08a',
    bottomTitle: 'CAPTAIN JOE', bottomSub: 'S.S. JOE-ANNE', bottomBg: '#dbeafe', bottomFg: '#1e3a8a',
    isTapestry: false,
  },
  blackbelt_joe: {
    portraitKey: 'blackbelt_joe',
    w: 1.02, h: 1.24,
    frameColor: 0x7f1d1d, trimColor: 0xf59e0b,
    bg: '#fef2f2', portraitBg: '#450a0a',
    topBanner: 'KARATE MASTER', topBg: '#991b1b', topFg: '#fde68a',
    bottomTitle: 'MASTER JOE', bottomSub: 'SAFFRON DOJO', bottomBg: '#ffffff', bottomFg: '#7f1d1d',
    isTapestry: false,
  },
  bill_joe: {
    portraitKey: 'bill_joe',
    w: 1.02, h: 1.22,
    frameColor: 0x0f766e, trimColor: 0x2dd4bf,
    bg: '#f0fdfa', portraitBg: '#134e4a',
    topBanner: 'STORAGE INVENTOR', topBg: '#0f766e', topFg: '#ccfbf1',
    bottomTitle: 'BILL JOE', bottomSub: 'SEA COTTAGE LAB', bottomBg: '#ccfbf1', bottomFg: '#134e4a',
    isTapestry: false,
  },
  mr_fuji: {
    portraitKey: 'mr_fuji',
    w: 1.02, h: 1.24,
    frameColor: 0x4c1d95, trimColor: 0xc4b5fd,
    bg: '#f5f3ff', portraitBg: '#3b0764',
    topBanner: 'HOUSE OF MEMORIES', topBg: '#4c1d95', topFg: '#ede9fe',
    bottomTitle: 'MR. FUJI JOE', bottomSub: 'LAVENDER TOWN', bottomBg: '#ede9fe', bottomFg: '#2e1065',
    isTapestry: false,
  },
  safari_warden: {
    portraitKey: 'safari_warden',
    w: 1.02, h: 1.24,
    frameColor: 0x365314, trimColor: 0xfacc15,
    bg: '#f7fee7', portraitBg: '#1a2e05',
    topBanner: 'SAFARI WARDEN', topBg: '#3f6212', topFg: '#fef08a',
    bottomTitle: 'WARDEN JOE', bottomSub: 'FUCHSIA SAFARI', bottomBg: '#ecfccb', bottomFg: '#365314',
    isTapestry: false,
  },
  mama_joe: {
    portraitKey: 'mama_joe',
    w: 0.96, h: 1.18,
    frameColor: 0xb45309, trimColor: 0xfde68a,
    bg: '#fffbeb', portraitBg: '#92400e',
    topBanner: 'HOME SWEET HOME', topBg: '#b45309', topFg: '#fef9c3',
    bottomTitle: 'MAMA JOE', bottomSub: 'PALLET TOWN', bottomBg: '#fef3c7', bottomFg: '#78350f',
    isTapestry: false,
  },
  daisy_joe: {
    portraitKey: 'daisy_joe',
    w: 0.96, h: 1.18,
    frameColor: 0x0e7490, trimColor: 0x67e8f9,
    bg: '#ecfeff', portraitBg: '#155e75',
    topBanner: 'TOWN MAPMAKER', topBg: '#0e7490', topFg: '#fef9c3',
    bottomTitle: 'DAISY JOE', bottomSub: 'PALLET TOWN', bottomBg: '#cffafe', bottomFg: '#164e63',
    isTapestry: false,
  },
  fan_club_chair: {
    portraitKey: 'gentleman_joe',
    w: 1.02, h: 1.24,
    frameColor: 0x92400e, trimColor: 0xfacc15,
    bg: '#fffbeb', portraitBg: '#451a03',
    topBanner: 'FAN CLUB CHAIR', topBg: '#78350f', topFg: '#fde047',
    bottomTitle: 'CHAIRMAN JOE', bottomSub: 'VERMILION CITY', bottomBg: '#fef3c7', bottomFg: '#451a03',
    isTapestry: false,
  },
  hotel_host: {
    portraitKey: 'gentleman_joe',
    w: 1.02, h: 1.24,
    frameColor: 0x1e3a8a, trimColor: 0xfbbf24,
    bg: '#f8fafc', portraitBg: '#1e293b',
    topBanner: 'GRAND HOSPITALITY', topBg: '#1e3a8a', topFg: '#fde68a',
    bottomTitle: 'HOST JOE', bottomSub: 'CELADON HOTEL', bottomBg: '#fef9c3', bottomFg: '#1e3a8a',
    isTapestry: false,
  },
};

export function createFramedJoePortraitTexture(variant = 'prof_joe') {
  const p = PORTRAIT_PRESETS[variant] || PORTRAIT_PRESETS.prof_joe;
  const pKey = p.portraitKey || 'prof_joe';
  return getJoeReactiveCanvasTexture(`joe_portrait:${variant}`, 256, 320, (ctx, w, h) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle border frame
    ctx.strokeStyle = p.topBg;
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Top banner
    ctx.fillStyle = p.topBg;
    ctx.fillRect(10, 10, w - 20, 42);
    ctx.fillStyle = p.topFg;
    ctx.font = p.topBanner.length > 18 ? '900 14px system-ui, sans-serif' : '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.topBanner, w * 0.5, 31);

    // Portrait center
    drawJoePortraitInto(ctx, 24, 62, w - 48, 178, p.portraitBg, pKey);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 62, w - 48, 178);

    // Variant accent badge
    if (variant === 'wanted_giovanni') {
      ctx.save();
      ctx.translate(w - 46, 86);
      ctx.rotate(0.22);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-30, -14, 60, 28);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.strokeRect(-30, -14, 60, 28);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.fillText('R-J', 0, 1);
      ctx.restore();
    } else if (variant === 'nurse_joe') {
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(w - 58, 70, 28, 10);
      ctx.fillRect(w - 49, 61, 10, 28);
    } else if (p.isTapestry) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(w * 0.5, 52);
      ctx.lineTo(w * 0.5 + 14, 70);
      ctx.lineTo(w * 0.5 - 14, 70);
      ctx.closePath();
      ctx.fill();
    }

    // Bottom plaque
    ctx.fillStyle = p.bottomBg;
    ctx.fillRect(10, 250, w - 20, 60);
    ctx.fillStyle = p.bottomFg;
    ctx.font = p.bottomTitle.length > 12 ? '900 19px system-ui, sans-serif' : '900 22px system-ui, sans-serif';
    ctx.fillText(p.bottomTitle, w * 0.5, 272);
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.globalAlpha = 0.9;
    ctx.fillText(p.bottomSub, w * 0.5, 296);
    ctx.globalAlpha = 1;
  }, pKey);
}

/**
 * Framed low-poly wall portrait, wanted poster, or royal tapestry facing +Z.
 */
export function createFramedJoePortrait(variant = 'prof_joe', opts = {}) {
  const p = PORTRAIT_PRESETS[variant] || PORTRAIT_PRESETS.prof_joe;
  const scale = opts.scale ?? 1.0;
  const w = p.w * scale;
  const h = p.h * scale;
  const grp = new THREE.Group();

  const frameMat = getStdMat(p.frameColor, { roughness: 0.58, metalness: 0.14, flatShading: true });
  const trimMat = getStdMat(p.trimColor, { roughness: 0.36, metalness: 0.45, flatShading: true });
  const tex = createFramedJoePortraitTexture(variant);
  const artMat = getStdMat(0xffffff, {
    map: tex,
    emissive: variant === 'wanted_giovanni' ? 0x330808 : 0x222222,
    emissiveMap: tex,
    emissiveIntensity: opts.emissiveIntensity ?? (variant === 'hall_of_fame' ? 0.38 : 0.25),
    roughness: 0.65,
    flatShading: false,
  });

  if (p.isTapestry) {
    // Royal wall tapestry with gold rod, finials & bottom fringe
    const rod = new THREE.Mesh(getCylGeo(0.032, 0.032, w + 0.26, 8), trimMat);
    rod.rotation.z = Math.PI * 0.5;
    rod.position.set(0, h * 0.5 + 0.04, 0.035);
    grp.add(rod);

    for (const side of [-1, 1]) {
      const finial = new THREE.Mesh(
        getCachedGeo('tapFinial', () => new THREE.OctahedronGeometry(0.055, 0)),
        trimMat
      );
      finial.position.set(side * (w * 0.5 + 0.14), h * 0.5 + 0.04, 0.035);
      grp.add(finial);
    }

    const backing = new THREE.Mesh(getBoxGeo(w + 0.08, h + 0.06, 0.03), frameMat);
    backing.position.set(0, 0, 0.015);
    grp.add(backing);

    const art = new THREE.Mesh(
      getCachedGeo(`tapArt:${w.toFixed(2)}_${h.toFixed(2)}`, () => new THREE.PlaneGeometry(w, h)),
      artMat
    );
    art.position.set(0, 0, 0.034);
    grp.add(art);

    // Bottom gold fringe bar
    const fringe = new THREE.Mesh(getBoxGeo(w + 0.06, 0.075, 0.036), trimMat);
    fringe.position.set(0, -h * 0.5 - 0.045, 0.02);
    grp.add(fringe);
  } else {
    // Beveled wooden/metal picture frame
    const back = new THREE.Mesh(getBoxGeo(w + 0.14, h + 0.14, 0.05), frameMat);
    back.position.set(0, 0, 0.025);
    grp.add(back);

    const innerRim = new THREE.Mesh(getBoxGeo(w + 0.04, h + 0.04, 0.058), trimMat);
    innerRim.position.set(0, 0, 0.029);
    grp.add(innerRim);

    const art = new THREE.Mesh(
      getCachedGeo(`portArt:${w.toFixed(2)}_${h.toFixed(2)}`, () => new THREE.PlaneGeometry(w, h)),
      artMat
    );
    art.position.set(0, 0, 0.061);
    grp.add(art);
  }

  return grp;
}

/**
 * Glowing "JOE NEWS LIVE" / "STAND BY JOE" CRT TV screen texture with portrait & ticker.
 */
export function createJoeTvScreenTexture(variant = 'news') {
  const isStandby = variant === 'standby';
  const portraitKey = isStandby ? 'bill_joe' : 'gentleman_joe';
  return getJoeReactiveCanvasTexture(`joe_tv:${variant}`, 256, 168, (ctx, w, h) => {
    // Studio gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, isStandby ? '#1e1b4b' : '#0c4a6e');
    grad.addColorStop(1, isStandby ? '#312e81' : '#0369a1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle scanlines
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);

    // LIVE pill badge
    ctx.fillStyle = isStandby ? '#f59e0b' : '#ef4444';
    roundedRectPath(ctx, 12, 10, 62, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isStandby ? 'STANDBY' : '● LIVE', 43, 21);

    // Channel header
    ctx.fillStyle = '#fde047';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isStandby ? 'STAND BY JOE' : 'JOE NEWS LIVE', 82, 22);

    // Anchor Joe portrait (Gentleman News Anchor / Bill on Standby)
    drawJoePortraitInto(ctx, 14, 42, 86, 86, '#1e293b', portraitKey);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 42, 86, 86);

    // Graphic bars next to anchor
    ctx.fillStyle = 'rgba(15,23,42,0.72)';
    roundedRectPath(ctx, 110, 46, 134, 78, 6);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText('COPOLLA WEATHER', 120, 66);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('100% CHANCE OF', 120, 88);
    ctx.fillStyle = '#facc15';
    ctx.font = '900 14px system-ui, sans-serif';
    ctx.fillText('EPIC JOE VIBES!', 120, 108);

    // Bottom breaking ticker bar
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, h - 28, w, 28);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BREAKING: PROF. JOE DISCOVERS 151 NEW JOES  ★', w * 0.5, h - 14);
  }, portraitKey);
}

/**
 * Glowing cyan "JOE-OS v1.0" PC monitor terminal texture.
 */
export function createJoeOsScreenTexture(accentHex = '#22d3ee') {
  return getJoeReactiveCanvasTexture(`joe_os:${accentHex}`, 256, 176, (ctx, w, h) => {
    ctx.fillStyle = '#041926';
    ctx.fillRect(0, 0, w, h);

    // Top OS window bar
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, w, 28);
    ctx.fillStyle = '#041926';
    ctx.font = '900 15px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('JOE-OS v1.0', 10, 14);
    ctx.textAlign = 'right';
    ctx.fillText('[_][□][X]', w - 8, 14);

    // Mini portrait avatar icon (Storage Inventor Bill Joe)
    drawJoePortraitInto(ctx, 12, 40, 56, 56, '#083344', 'bill_joe');
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 2;
    ctx.strokeRect(12, 40, 56, 56);

    // Terminal text
    ctx.fillStyle = '#a5f3fc';
    ctx.font = '700 12px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('> BOOT: JOE-KERNEL OK', 78, 50);
    ctx.fillText('> DEX : 151 JOES READY', 78, 70);
    ctx.fillText('> BOX : STORAGE ONLINE', 78, 90);

    ctx.fillStyle = accentHex;
    ctx.fillRect(12, 108, w - 24, 2);
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 12px monospace';
    ctx.fillText('C:\\COPOLLA> RUN ADVENTURE.EXE', 12, 130);
    ctx.fillStyle = '#fde047';
    ctx.fillText('READY █', 12, 152);
  }, 'bill_joe');
}

export { drawJoePortraitInto, getJoeReactiveCanvasTexture };
