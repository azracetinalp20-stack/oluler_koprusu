// Sonsuz bölüm üretici.
// Aynı bölüm numarası her bilgisayarda birebir aynı haritayı üretir (tohumlu rastgelelik),
// böylece herkesin cesetleri doğru yere düşer.
// Harita, level1.json ile aynı Tiled biçiminde üretilir; GameScene farkı anlamaz.
import Phaser from 'phaser';
import { getTheme } from './themes.js';
import { setLevel, getLevel } from '../corpse.js';

const T = 32;          // kare boyutu (px)
const H = 17;          // harita yüksekliği (kare)
const GROUND = 13;     // zeminin üst satırı

// level1.json'daki tileset ile aynı numaralar (gid = id + 1)
const G = { TOP: 1, DIRT: 2, BRICK: 3, SPIKE: 4, LAVA_TOP: 5, LAVA_DEEP: 6, WATER_TOP: 7, WATER_DEEP: 8, PIT: 9 };

const TILESET = {
  columns: 8, firstgid: 1, image: '../sprites/tiles.png', imageheight: 64, imagewidth: 256,
  margin: 0, name: 'tiles', spacing: 0, tilecount: 16, tileheight: 32, tilewidth: 32,
  tiles: [
    { id: 0, properties: [{ name: 'solid', type: 'bool', value: true }] },
    { id: 1, properties: [{ name: 'solid', type: 'bool', value: true }] },
    { id: 2, properties: [{ name: 'solid', type: 'bool', value: true }] },
    { id: 3, properties: [{ name: 'hazard', type: 'string', value: 'spike' }] },
    { id: 4, properties: [{ name: 'hazard', type: 'string', value: 'lava' }] },
    { id: 5, properties: [{ name: 'hazard', type: 'string', value: 'lava' }] },
    { id: 6, properties: [{ name: 'hazard', type: 'string', value: 'water' }] },
    { id: 7, properties: [{ name: 'hazard', type: 'string', value: 'water' }] },
    { id: 8, properties: [{ name: 'hazard', type: 'string', value: 'fall' }] }
  ]
};

// Tohumlu rastgele sayı üreteci (mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a, b, k) => a + (b - a) * k;

/** n. bölümün haritasını üretir (Tiled JSON). */
export function generateLevel(n) {
  const rng = makeRng(n * 9973 + 17);
  const irand = (a, b) => Math.floor(a + rng() * (Math.floor(b) - Math.floor(a) + 1));
  const chance = p => rng() < p;

  // Zorluk: 2. bölümde 0, 15. bölümde 1 (tavan). Sonrası hep zor ama hep farklı.
  const d = Phaser.Math.Clamp((n - 2) / 13, 0, 1);
  const W = Math.min(300, 150 + n * 8);

  const data = new Array(W * H).fill(0);
  const set = (x, y, g) => { if (x >= 0 && x < W && y >= 0 && y < H) data[y * W + x] = g; };

  // Önce her yer düz zemin
  for (let x = 0; x < W; x++) {
    set(x, GROUND, G.TOP);
    for (let y = GROUND + 1; y < H; y++) set(x, y, G.DIRT);
  }

  // Engel türleri: bölüm ilerledikçe çeşitlenir
  const pool = ['spike', 'pit', 'lava'];
  if (n >= 3) pool.push('water');

  const placeHazard = (x0, len, type) => {
    for (let x = x0; x < x0 + len; x++) {
      if (type === 'spike') { set(x, GROUND, G.SPIKE); }
      if (type === 'lava') { set(x, GROUND, G.LAVA_TOP); set(x, GROUND + 1, G.LAVA_DEEP); }
      if (type === 'water') { set(x, GROUND, G.WATER_TOP); set(x, GROUND + 1, G.WATER_DEEP); set(x, GROUND + 2, G.WATER_DEEP); }
      if (type === 'pit') { for (let y = GROUND; y < H; y++) set(x, y, G.PIT); }
    }
  };

  const bricks = (x0, x1, y0, y1) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) set(x, y, G.BRICK);
  };

  let x = 10;          // başlangıçta güvenli alan
  let first = true;
  const end = W - 18;  // bitiş öncesi güvenli alan

  while (x < end) {
    // Güvenli zemin: zorlaştıkça kısalır
    x += Math.max(2, irand(lerp(7, 2, d), lerp(11, 5, d)));

    // Engel uzunluğu: zorlaştıkça uzar (uzunlar ancak cesetlerle geçilir)
    let len = first ? irand(2, 3) : irand(lerp(2, 5, d), lerp(9, 20, d));
    first = false;
    if (x + len > end) break;

    const type = pool[Math.floor(rng() * pool.length)];
    placeHazard(x, len, type);

    if (n >= 3 && len >= 4 && chance(lerp(0.15, 0.6, d))) {
      // Alçak tavan: üstünden atlanamaz, ancak cesetlerin üstünden geçilir
      bricks(x - 2, x + len + 1, 8, 10);
    } else if (len >= 6 && chance(lerp(0.85, 0.15, d))) {
      // Yardımcı yüzen platformlar: ilk bölümlerde bol, sonra azalır
      for (let px = x + 1; px < x + len - 2; px += irand(5, 7)) bricks(px, px + 2, 10, 10);
    }

    x += len;
  }

  // Ara sıra süs olarak yüzen tuğlalar (güvenli zeminin üstünde)
  for (let i = 0; i < W / 40; i++) {
    const px = irand(14, W - 24);
    if (data[GROUND * W + px] === G.TOP && data[10 * W + px] === 0 && chance(0.5)) bricks(px, px + 2, 9, 9);
  }

  const goalCol = W - 8;
  return {
    compressionlevel: -1, height: H, width: W, infinite: false,
    nextlayerid: 3, nextobjectid: 3, orientation: 'orthogonal', renderorder: 'right-down',
    tiledversion: '1.11.0', tileheight: T, tilewidth: T, type: 'map', version: '1.10',
    tilesets: [TILESET],
    layers: [
      { data, height: H, id: 1, name: 'level', opacity: 1, type: 'tilelayer', visible: true, width: W, x: 0, y: 0 },
      {
        draworder: 'topdown', id: 2, name: 'objects', opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0,
        objects: [
          { id: 1, name: 'spawn', type: '', point: true, x: 144, y: GROUND * T, width: 0, height: 0, rotation: 0, visible: true },
          { id: 2, name: 'goal', type: '', x: goalCol * T, y: 9 * T, width: 64, height: 128, rotation: 0, visible: true }
        ]
      }
    ]
  };
}

// ---------------------------------------------------------------- temalı zemin karoları

function drawTiles(ctx, th) {
  const at = id => [(id % 8) * T, Math.floor(id / 8) * T];
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
  ctx.clearRect(0, 0, 256, 64);

  // 0: zemin üstü
  let [x, y] = at(0);
  px(x, y, T, T, th.ground.dirt);
  px(x, y, T, 8, th.ground.top);
  px(x, y, T, 2, th.ground.topLight);
  for (let i = 0; i < T; i += 4) px(x + i, y + 8, 2, 2 + (i % 3), th.ground.top);
  for (let i = 3; i < T; i += 7) px(x + i, y + 16 + (i % 9), 2, 2, th.ground.dirtDark);

  // 1: toprak
  [x, y] = at(1);
  px(x, y, T, T, th.ground.dirt);
  for (let i = 0; i < 9; i++) px(x + (i * 11) % 30, y + (i * 7) % 30, 2, 2, th.ground.dirtDark);

  // 2: tuğla
  [x, y] = at(2);
  px(x, y, T, T, th.brick.body);
  px(x, y + 15, T, 2, th.brick.mortar);
  px(x, y + 30, T, 2, th.brick.mortar);
  px(x + 15, y, 2, 15, th.brick.mortar);
  px(x + 4, y + 17, 2, 13, th.brick.mortar);
  px(x + 24, y + 17, 2, 13, th.brick.mortar);
  px(x, y, T, 1, th.ground.topLight);

  // 3: diken (üst yarı boş, altta toprak)
  [x, y] = at(3);
  px(x, y + 24, T, 8, th.ground.dirt);
  for (let s = 0; s < 4; s++) {
    const sx = x + s * 8;
    for (let row = 0; row < 16; row++) {
      const half = Math.floor((row + 1) / 4);
      px(sx + 4 - half, y + 8 + row, half * 2 || 1, 1, th.spike.metal);
      if (half > 0) px(sx + 4, y + 8 + row, half, 1, th.spike.dark);
    }
  }

  // 4: lav yüzeyi, 5: derin lav
  [x, y] = at(4);
  px(x, y, T, T, '#e8451a');
  px(x, y, T, 4, '#ffd27a');
  for (let i = 0; i < T; i += 8) px(x + i, y + 4, 4, 2, '#ff9a3d');
  px(x + 6, y + 14, 3, 3, '#ffb347'); px(x + 20, y + 22, 2, 2, '#ffb347');
  [x, y] = at(5);
  px(x, y, T, T, '#b02a0c');
  for (let i = 0; i < 6; i++) px(x + (i * 13) % 30, y + (i * 9) % 30, 3, 2, '#e8451a');

  // 6: su yüzeyi, 7: derin su
  [x, y] = at(6);
  px(x, y, T, T, '#2a6ad0');
  px(x, y, T, 3, '#bfe9ff');
  for (let i = 0; i < T; i += 8) px(x + i + 2, y + 3, 4, 2, '#7fc4ff');
  [x, y] = at(7);
  px(x, y, T, T, '#173f8a');
  for (let i = 0; i < 5; i++) px(x + (i * 13) % 30, y + (i * 11) % 30, 4, 1, '#2a6ad0');

  // 8: uçurum: boş bırakılır, arka plan görünür
}

// Bizim çizdiğimiz karolar varsa kaldır; GameScene tiles.png'yi yeniden yükler
function useTeamTiles(scene) {
  const tm = scene.textures;
  if (tm.exists('tiles') && tm.get('tiles').oluTheme) tm.remove('tiles');
}

function makeThemedTiles(scene, theme) {
  const tm = scene.textures;
  if (tm.exists('tiles')) {
    const old = tm.get('tiles');
    if (old.oluTheme === theme.id) return;
    if (old.oluTheme) {
      // Kendi çizdiğimiz doku: aynı tuvale yeni temayı çiz (silmeden)
      drawTiles(old.getContext(), theme);
      old.refresh();
      old.oluTheme = theme.id;
      return;
    }
    tm.remove('tiles');   // ilk sefer: tiles.png yerine temalı karolar
  }
  const tex = tm.createCanvas('tiles', 256, 64);
  drawTiles(tex.getContext(), theme);
  tex.refresh();
  tex.oluTheme = theme.id;
}

/**
 * Bölüme girmeden hemen önce çağrılır (oyun sahnesi kapalıyken).
 * 2+ bölümler için haritayı üretip önbelleğe koyar, zemin karolarını temaya göre boyar.
 */
export function prepareLevel(scene, n) {
  const key = `level${n}`;

  // Bölüm değiştiyse: eski bölümün cesetlerini unut, ceset/ilerleme/sayaç yeni bölüme geçsin
  if (getLevel() !== n) setLevel(n);

  if (n > 1 && !scene.cache.tilemap.exists(key)) {
    scene.cache.tilemap.add(key, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: generateLevel(n) });
  }
  if (n === 1) useTeamTiles(scene);        // 1. bölüm: takımın tiles.png'si
  else makeThemedTiles(scene, getTheme(n)); // 2+: temaya göre boyanmış karolar
  return key;
}
