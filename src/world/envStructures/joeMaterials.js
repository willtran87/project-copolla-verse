/** Canvas-textured Joe materials (medallion portrait, plaque, cola front, totem face, pennant) for overworld monuments (split from ../envStructures.js) */
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 6. Joe-verse Overworld Monuments, Mt. Rush-Joe, "J" Totems, Vending,
//    Fluttering "J" Pennants & Drifting Joe Sky Cloud
// ---------------------------------------------------------------------------

const _envPortraitCache = new Map();
const _envCanvasMatCache = new Map();
const _envCanvasTexCache = new Map();

function getEnvPortraitEntry(portraitKey = 'prof_joe') {
  const key = portraitKey || 'prof_joe';
  let entry = _envPortraitCache.get(key);
  if (!entry) {
    entry = { img: null, loaded: false, loading: false, callbacks: [] };
    _envPortraitCache.set(key, entry);
  }
  return entry;
}

function drawEnvProceduralJoeFace(ctx, cx, cy, r) {
  ctx.save();
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.1, r * 0.66, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f5cfa0';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.12, r * 0.5, r * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(cx - r * 0.62, cy - r * 0.24, r * 1.24, r * 0.18);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(cx - r * 0.3, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.fillRect(cx + r * 0.12, cy - r * 0.01, r * 0.18, r * 0.06);
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.2, cy + r * 0.14, r * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath();
  ctx.arc(cx, cy + r * 0.3, r * 0.2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();
}

function loadEnvJoePortrait(onReady, portraitKey = 'prof_joe') {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  const entry = getEnvPortraitEntry(portraitKey);
  if (entry.loaded && entry.img) {
    if (typeof onReady === 'function') onReady(entry.img);
    return entry.img;
  }
  if (typeof onReady === 'function') entry.callbacks.push(onReady);
  if (!entry.loading) {
    entry.loading = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      entry.img = img;
      entry.loaded = true;
      while (entry.callbacks.length > 0) {
        const cb = entry.callbacks.shift();
        try { cb(img); } catch { /* ignore */ }
      }
    };
    img.onerror = () => {
      entry.callbacks.length = 0;
    };
    img.src = `${import.meta.env.BASE_URL}models/portraits/${portraitKey || 'prof_joe'}.webp`;
  }
  return null;
}

function getJoeMedallionMaterial(theme = 'bronze', portraitKey = 'prof_joe') {
  const pKey = portraitKey || 'prof_joe';
  const key = `joeMedallion:${theme}:${pKey}`;
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const draw = (img) => {
      ctx.clearRect(0, 0, 256, 256);
      // Outer ring
      ctx.fillStyle = theme === 'stone' ? '#64748b' : '#b45309';
      ctx.beginPath();
      ctx.arc(128, 128, 124, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme === 'stone' ? '#cbd5e1' : '#facc15';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(128, 128, 114, 0, Math.PI * 2);
      ctx.stroke();

      // Inner portrait circle
      if (img) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(128, 128, 102, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = theme === 'stone' ? '#334155' : '#451a03';
        ctx.fillRect(0, 0, 256, 256);
        ctx.drawImage(img, 24, 24, 208, 208);
        if (theme === 'stone') {
          ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.fillRect(0, 0, 256, 256);
        } else {
          ctx.fillStyle = 'rgba(217, 119, 6, 0.14)';
          ctx.fillRect(0, 0, 256, 256);
        }
        ctx.restore();
      } else {
        drawEnvProceduralJoeFace(ctx, 128, 128, 96);
      }

      // Small top "J" laurel badge
      ctx.fillStyle = theme === 'stone' ? '#334155' : '#78350f';
      ctx.beginPath();
      ctx.arc(128, 224, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('J', 128, 225);
    };

    const entry = getEnvPortraitEntry(pKey);
    draw(entry.loaded ? entry.img : null);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);

    loadEnvJoePortrait((img) => {
      draw(img);
      tex.needsUpdate = true;
    }, pKey);
  }

  const mat = new THREE.MeshLambertMaterial({
    map: tex,
  });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoePlaqueMaterial(text, bg = '#1e293b', border = '#facc15', fg = '#fef08a') {
  const key = `joePlaque:${bg}:${text}`;
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 58);
    ctx.fillStyle = fg;
    ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 33);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoeColaFrontMaterial() {
  const key = 'joeColaFront';
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');

    // Red cabinet body
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 192, 320);
    // White stripe + header banner
    ctx.fillStyle = '#fef2f2';
    ctx.fillRect(10, 14, 172, 62);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.strokeRect(10, 14, 172, 62);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 29px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JOE-COLA', 96, 46);

    // Drink display window
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(18, 92, 156, 114);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 92, 156, 114);

    const canColors = ['#ef4444', '#38bdf8', '#facc15', '#22c55e'];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = 30 + col * 36;
        const cy = 104 + row * 50;
        ctx.fillStyle = canColors[(col + row) % canColors.length];
        ctx.fillRect(cx, cy, 24, 34);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx + 2, cy + 12, 20, 6);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(cx, cy + 37, 24, 5);
      }
    }

    // Coin slot & push panel
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(130, 218, 42, 34);
    ctx.fillStyle = '#334155';
    ctx.fillRect(148, 224, 6, 20);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText('J₽100', 72, 236);

    // Dispense chute
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(22, 260, 148, 44);
    ctx.fillStyle = '#475569';
    ctx.fillRect(28, 266, 136, 10);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshLambertMaterial({
    map: tex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex,
    emissiveIntensity: 0.22,
  });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoeTotemFaceMaterial() {
  const key = 'joeTotemJ';
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 240);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 92, 220);

    // Carved glowing gold "J" glyph
    ctx.fillStyle = '#1e293b';
    ctx.font = '900 132px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J', 66, 134);
    ctx.fillStyle = '#facc15';
    ctx.fillText('J', 62, 130);

    // Small chevron runes above/below
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(64, 34); ctx.lineTo(80, 52); ctx.lineTo(48, 52); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(64, 222); ctx.lineTo(80, 204); ctx.lineTo(48, 204); ctx.closePath(); ctx.fill();

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

function getJoePennantMaterial(colorHex = 0xdc2626, accentHex = 0xfacc15) {
  const key = `joePennant:${colorHex}:${accentHex}`;
  if (_envCanvasMatCache.has(key)) return _envCanvasMatCache.get(key);
  let tex = _envCanvasTexCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = 192;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    const bg = '#' + new THREE.Color(colorHex).getHexString();
    const ac = '#' + new THREE.Color(accentHex).getHexString();
    ctx.clearRect(0, 0, 192, 96);

    // Swallowtail/triangular pennant shape
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(188, 48);
    ctx.lineTo(0, 92);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ac;
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.fillStyle = ac;
    ctx.font = '900 46px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('J', 54, 49);

    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    _envCanvasTexCache.set(key, tex);
  }
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.25,
  });
  _envCanvasMatCache.set(key, mat);
  return mat;
}

export { getJoeMedallionMaterial, getJoePlaqueMaterial, getJoeColaFrontMaterial, getJoeTotemFaceMaterial, getJoePennantMaterial };
