// Cesetler: ölen karakterin kendisi, ölüm türüne göre taşa / obsidyene / buza dönüşmüş halde yatar.
// Kendi cesetlerin senin tasarladığın karakterle çıkar. Başkalarının görünümü veritabanında
// olmadığı için isimden türetilir: aynı isim her ekranda aynı karakter olarak görünür.
// Bir şey ters giderse null döner ve oyun eski ceset görselini kullanır.
import Phaser from 'phaser';
import {
  buildCharacter, normalizeLook, ANIMATION_NAMES,
  HAIRS, HAIR_COLORS, EYES, SKINS, OUTFITS
} from '../character.js';

const T = 32;
const SLAB = 5;                       // alttaki kaidenin yüksekliği (px)
const MATERIAL = { spike: 'stone', fall: 'stone', lava: 'obsidian', water: 'ice' };

const PALETTE = {
  stone:    { body: ['#2e2a33', '#55505a', '#8a848e', '#c4bec6'], alpha: 255,
              slab: '#3a3540', slabTop: '#6b6570', mark: '#1a171d' },
  obsidian: { body: ['#0e0a0d', '#1f161c', '#33252d', '#4a3640'], alpha: 255,
              slab: '#1a1014', slabTop: '#33252d', mark: '#ff7a2a', glow: '#ffd27a' },
  ice:      { body: ['#3d7fa6', '#6fb3d4', '#a8e0f0', '#e4f8ff'], alpha: 225,
              slab: '#6fb3d4', slabTop: '#e4f8ff', mark: '#ffffff' }
};

// ---------------------------------------------------------------- yardımcılar

function hash(str) {
  let h = 2166136261;
  for (const ch of String(str)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** İsimden her zaman aynı görünümü üretir. */
export function lookFromName(name) {
  const n = String(name || '???');
  const pick = (list, salt) => list[hash(n + salt) % list.length].id;
  return normalizeLook({
    hair: pick(HAIRS, 'h'), hairColor: pick(HAIR_COLORS, 'c'), eyes: pick(EYES, 'e'),
    skin: pick(SKINS, 's'), outfit: pick(OUTFITS, 'o')
  });
}

const lookId = look => [look.hair, look.hairColor, look.eyes, look.skin, look.outfit].join('.');

// ---------------------------------------------------------------- yatan karakter

const lyingCache = new Map();   // lookId -> { w, h, data } (kırpılmış RGBA)

function lyingPixels(scene, look) {
  const id = lookId(look);
  if (lyingCache.has(id)) return lyingCache.get(id);

  const tmp = `__corpse-src-${id}`;
  buildCharacter(scene, look, tmp);
  try {
    // "die" animasyonunun son karesi: yere yığılmış, yatan karakter
    const anim = scene.anims.get(`${tmp}-die`);
    const last = anim.frames[anim.frames.length - 1];
    const frameName = last.textureFrame ?? last.frame?.name;
    const frame = scene.textures.getFrame(tmp, frameName);
    const ctx = scene.textures.get(tmp).getSourceImage().getContext('2d');
    const img = ctx.getImageData(frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight);

    // Boş kenarları kırp
    let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        if (img.data[(y * img.width + x) * 4 + 3] > 0) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) throw new Error('boş kare');
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const s = ((y + y0) * img.width + (x + x0)) * 4;
        const d = (y * w + x) * 4;
        for (let k = 0; k < 4; k++) data[d + k] = img.data[s + k];
      }
    }
    const result = { w, h, data };
    lyingCache.set(id, result);
    return result;
  } finally {
    // Geçici dokuyu ve animasyonları temizle
    for (const name of ANIMATION_NAMES) {
      if (scene.anims.exists(`${tmp}-${name}`)) scene.anims.remove(`${tmp}-${name}`);
    }
    if (scene.textures.exists(tmp)) scene.textures.remove(tmp);
  }
}

// ---------------------------------------------------------------- malzemeye çevirme

function drawCorpse(ctx, lying, material, seed) {
  const pal = PALETTE[material];
  const body = pal.body.map(hex);
  const rnd = makeRng(seed);
  const out = ctx.createImageData(T, T);
  const put = (x, y, rgb, a = 255) => {
    if (x < 0 || y < 0 || x >= T || y >= T) return;
    const o = (y * T + x) * 4;
    out.data[o] = rgb[0]; out.data[o + 1] = rgb[1]; out.data[o + 2] = rgb[2]; out.data[o + 3] = a;
  };

  // Gövdeyi 32 kareye sığdır (en yakın komşu: pikseller keskin kalır), kaidenin üstüne oturt
  const s = Math.min((T - 2) / lying.w, (T - SLAB - 4) / lying.h, 1);
  const ow = Math.max(1, Math.round(lying.w * s));
  const oh = Math.max(1, Math.round(lying.h * s));
  const ox = Math.floor((T - ow) / 2);
  const oy = T - SLAB - oh;
  const bodyPixels = [];

  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const sx = Math.min(lying.w - 1, Math.floor(x / s));
      const sy = Math.min(lying.h - 1, Math.floor(y / s));
      const i = (sy * lying.w + sx) * 4;
      if (lying.data[i + 3] === 0) continue;
      // Parlaklığa göre malzemenin 4 tonundan birini seç
      const L = (0.3 * lying.data[i] + 0.59 * lying.data[i + 1] + 0.11 * lying.data[i + 2]) / 255;
      const tone = Math.min(3, Math.floor(L * 4.2));
      put(ox + x, oy + y, body[tone], pal.alpha);
      bodyPixels.push([ox + x, oy + y]);
    }
  }

  // Kaide: üstü düz, platform gibi okunsun
  const slab = hex(pal.slab), slabTop = hex(pal.slabTop);
  for (let y = T - SLAB; y < T; y++) {
    for (let x = 1; x < T - 1; x++) put(x, y, y === T - SLAB ? slabTop : slab, pal.alpha);
  }

  // Malzemeye özgü dokunuşlar
  const mark = hex(pal.mark);
  if (material === 'obsidian' && bodyPixels.length) {
    // İçinden sızan lav çatlakları
    const glow = hex(pal.glow);
    for (let c = 0; c < 4; c++) {
      let [x, y] = bodyPixels[Math.floor(rnd() * bodyPixels.length)];
      for (let step = 0; step < 4; step++) {
        put(x, y, step === 1 ? glow : mark);
        x += rnd() < 0.5 ? 1 : -1;
        y += rnd() < 0.6 ? 1 : 0;
      }
    }
    for (let i = 0; i < 4; i++) put(2 + Math.floor(rnd() * (T - 4)), T - SLAB + 1 + Math.floor(rnd() * (SLAB - 1)), mark);
  } else if (material === 'stone' && bodyPixels.length) {
    // Taş çatlakları
    for (let c = 0; c < 3; c++) {
      let [x, y] = bodyPixels[Math.floor(rnd() * bodyPixels.length)];
      for (let step = 0; step < 3; step++) { put(x, y, mark); x += rnd() < 0.5 ? 1 : 0; y += 1; }
    }
  } else if (material === 'ice' && bodyPixels.length) {
    // Buz parıltıları
    for (let g = 0; g < 3; g++) {
      const [x, y] = bodyPixels[Math.floor(rnd() * bodyPixels.length)];
      put(x, y, mark); put(x + 1, y - 1, mark, 180);
    }
  }

  ctx.putImageData(out, 0, 0);
}

// ---------------------------------------------------------------- dışarıya açılan

/**
 * Ceset için doku anahtarı döndürür (gerekirse üretir). Hata olursa null.
 * death: { type, name }, isMine: bu oturumda kendi ölümümüz mü
 */
export function corpseTexture(scene, death, isMine = false) {
  try {
    const material = MATERIAL[death?.type] ?? 'stone';
    const look = isMine
      ? normalizeLook(scene.registry.get('look'))
      : lookFromName(death?.name);
    const id = lookId(look);
    const key = `corpse-${material}-${id}`;
    if (scene.textures.exists(key)) return key;

    const lying = lyingPixels(scene, look);
    const tex = scene.textures.createCanvas(key, T, T);
    drawCorpse(tex.getContext(), lying, material, hash(id + material));
    tex.refresh();
    return key;
  } catch (err) {
    console.warn('[corpseArt] eski ceset görseli kullanılıyor:', err);
    return null;
  }
}
