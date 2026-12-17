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
const G = { TOP: 1, DIRT: 2, BRICK: 3, SPIKE: 4, LAVA_TOP: 5, LAVA_DEEP: 6, WATER_TOP: 7, WATER_DEEP: 8, PIT: 9, CRUMBLE: 10 };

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
    { id: 8, properties: [{ name: 'hazard', type: 'string', value: 'fall' }] },
    { id: 9, properties: [{ name: 'crumble', type: 'bool', value: true }, { name: 'solid', type: 'bool', value: true }] }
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

  // Zorluk: 2. bölümde 0, 11. bölümde 1 (tavan). Sonrası hep zor ama hep farklı.
  const d = Phaser.Math.Clamp((n - 2) / 9, 0, 1);
  // 11. bölümden sonra da zorlaşmaya devam eder (35. bölümde tavan): daha kısa güvenli zemin,
  // daha uzun tehlike, daha sık özel parça, daha çok çöken taş
  const e = Phaser.Math.Clamp((n - 11) / 24, 0, 1);
  const W = Math.min(320, 150 + n * 10);

  const data = new Array(W * H).fill(0);
  const set = (x, y, g) => { if (x >= 0 && x < W && y >= 0 && y < H) data[y * W + x] = g; };
  const get = (x, y) => data[y * W + x];

  // Önce her yer düz zemin
  for (let x = 0; x < W; x++) {
    set(x, GROUND, G.TOP);
    for (let y = GROUND + 1; y < H; y++) set(x, y, G.DIRT);
  }

  // Engel türleri: bölüm ilerledikçe çeşitlenir
  const pool = ['spike', 'pit', 'lava'];
  if (n >= 3) pool.push('water');
  const pickHazard = () => pool[Math.floor(rng() * pool.length)];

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

  // Özel parçalar (sunakskn): kayıt noktası, zıplatan kristalli duvar, sarkıtlı tavan. Kendi zarıyla seçilir.
  const extra = makeRng(n * 7919 + 5);
  const specials = [];
  let lastHigh = -100;   // üstüne çıkılabilen en son yüksek yer (platform, duvar, yükselti)
  const cpGap = Math.round(lerp(40, 65, d));   // kayıt noktaları arası (kare): zorlaştıkça seyrekleşir
  let lastCp = 4;
  let flatUntil = -1;   // alçak tavandan sonra bu sütuna kadar düz zemin (altından çıkıp zıplayabilmek için)

  // Sütun düz ve üstü boş mu (zemin satırı TOP, 8-12 arası boş)
  const flatCol = c => c >= 0 && c < W && get(c, GROUND) === G.TOP && [8, 9, 10, 11, 12].every(y => get(c, y) === 0);

  // Zemini bir sütunda yükseltir (rise: kaç kare yukarı, en fazla 3 = zıplanabilir)
  const raise = (x, rise) => {
    const top = GROUND - rise;
    set(x, top, G.TOP);
    for (let y = top + 1; y < H; y++) set(x, y, G.DIRT);
    if (rise >= 2) lastHigh = Math.max(lastHigh, x);
  };

  // ------------------------------------------------ desenler
  // Her desen x'ten başlar, kapladığı genişliği döndürür.

  // 1) Tehlike şeridi: diken / lav / su / uçurum; tavan ya da yardımcı platformlarla
  const hazardStrip = (x, first) => {
    const len = first ? irand(2, 3) : irand(lerp(2, 5, d), lerp(9, 20, d) + e * 6);
    placeHazard(x, len, pickHazard());
    const lowCeiling = n >= 3 && len >= 4 && chance(lerp(0.15, 0.6, d) + e * 0.15);
    // Yüksek bir yerin (platform, duvar, yükselti) 8 kare yakınına alçak tavan gelmez:
    // oradan tavanın üstüne atlanıp tehlike aşılırdı.
    // Tavanın önünde 2 sütun daha düz olmalı: yükseltiden tavanın altına girilemezdi (62. bölüm hatası)
    if (lowCeiling && x - 2 - lastHigh > 8 && flatCol(x - 3) && flatCol(x - 4)) {
      bricks(x - 2, x + len + 1, 8, 10);       // alçak tavan: ancak cesetlerin üstünden geçilir
      // Üstünde diken: çift zıplamayla tavanın üstüne çıkan ölür (cesedi oraya köprü olur)
      for (let c = x - 2; c <= x + len + 1; c++) set(c, 7, G.SPIKE);
      // Tavandan sonra 4 sütun düz zemin: hemen arkasında basamak olursa altından çıkıp
      // zıplanamıyordu (13. bölüm hatası: tavan biter bitmez 1 karelik basamak)
      flatUntil = x + len + 6;
    } else if (len >= 6 && chance(lerp(0.85, 0.1, d))) {
      for (let px = x + 1; px < x + len - 2; px += irand(5, 7)) { bricks(px, px + 2, 10, 10); lastHigh = px + 2; }
    }
    return len;
  };

  // 2) Yükselti: üstü düz bir tepe; zorlaştıkça üstüne diken
  const plateau = x => {
    const rise = irand(1, d > 0.4 ? 3 : 2);
    const len = irand(4, 9);
    for (let i = 0; i < len; i++) raise(x + i, rise);
    if (n >= 4 && len >= 6 && chance(lerp(0.2, 0.7, d))) {
      const sx = x + irand(2, len - 3);
      const sl = irand(1, 2);
      for (let i = 0; i < sl; i++) set(sx + i, GROUND - rise, G.SPIKE);
    }
    return len;
  };

  // 3) Merdiven: çıkıp inen basamaklar, inişin dibinde bir tehlike olabilir
  const stairs = x => {
    const steps = irand(2, 3), w = irand(2, 3);
    let i = 0;
    for (let s = 1; s <= steps; s++) for (let k = 0; k < w; k++) raise(x + i++, s);
    const topLen = irand(2, 4);
    for (let k = 0; k < topLen; k++) raise(x + i++, steps);
    for (let s = steps - 1; s >= 1; s--) for (let k = 0; k < w; k++) raise(x + i++, s);
    if (n >= 3 && chance(lerp(0.3, 0.8, d))) {
      const len = irand(2, Math.round(lerp(3, 7, d)));
      placeHazard(x + i, len, pickHazard());
      i += len;
    }
    return i;
  };

  // 4) Ada zinciri: tehlikenin ortasında küçük güvenli adalar, hassas zıplamalar
  const islands = x => {
    let i = 0;
    const count = irand(2, Math.round(lerp(3, 5, d)));
    const type = pickHazard();
    for (let c = 0; c < count; c++) {
      const gap = irand(2, Math.round(lerp(3, 5, d)));
      placeHazard(x + i, gap, type);
      i += gap;
      i += Math.max(1, irand(lerp(3, 1, d), lerp(4, 2, d)));   // ada
    }
    const gap = irand(2, 3);
    placeHazard(x + i, gap, type);
    return i + gap;
  };

  // 5) Sütunlar: aralarında diken olan taş sütunlar
  const pillars = x => {
    let i = 0;
    const count = irand(2, 4);
    for (let c = 0; c < count; c++) {
      const h = irand(1, 3), w = irand(1, 2);
      for (let k = 0; k < w; k++) raise(x + i++, h);
      const gap = irand(2, Math.round(lerp(3, 5, d)));
      placeHazard(x + i, gap, chance(0.6) ? 'spike' : pickHazard());
      i += gap;
    }
    for (let k = 0; k < 2; k++) raise(x + i++, irand(1, 2));
    return i;
  };

  // 6) Çöken köprü: derin bir uçurumun üstünde 2 karelik taşlar; zorlaştıkça hepsi çöker
  const crumbleBridge = x => {
    const len = irand(8, Math.round(10 + e * 6));
    placeHazard(x, len, 'pit');
    const crumbleAll = chance(0.3 + e * 0.6);
    for (let px = x + 1; px + 1 < x + len - 1; px += 5) {
      set(px, 10, crumbleAll ? G.CRUMBLE : G.BRICK);
      set(px + 1, 10, crumbleAll ? G.CRUMBLE : G.BRICK);
      lastHigh = px + 1;
    }
    return len;
  };

  // Bölüm ilerledikçe desenler çeşitlenir (ağırlıklı seçim)
  const patterns = [[hazardStrip, 5], [plateau, 2], [stairs, n >= 2 ? 2 : 0],
                    [islands, n >= 3 ? 2 : 0], [pillars, n >= 4 ? 2 : 0],
                    [crumbleBridge, n >= 6 ? (e > 0.5 ? 3 : 2) : 0]];
  const totalWeight = patterns.reduce((sum, [, w]) => sum + w, 0);
  const pickPattern = () => {
    let r = rng() * totalWeight;
    for (const [fn, w] of patterns) { if ((r -= w) < 0) return fn; }
    return hazardStrip;
  };

  let x = 10;          // başlangıçta güvenli alan
  let first = true;
  const end = W - 22;  // bitiş öncesi güvenli alan

  while (x < end) {
    // Güvenli zemin: zorlaştıkça kısalır
    x += Math.max(2, irand(lerp(6, 2, d), lerp(10, 4, d) - e));
    x = Math.max(x, flatUntil);
    if (x >= end) break;

    // Kayıt noktası zamanı geldiyse onun için güvenli yer ayır; yoksa ara sıra özel bir parça
    const sp = x - lastCp >= cpGap ? { type: 'checkpoint', len: 3 } : pickSpecial(n, d, extra, e);
    if (sp && x + sp.len + 2 < end) {
      if (sp.type === 'checkpoint') lastCp = x + 1;
      specials.push({ type: sp.type, x, len: sp.len });
      x += sp.len + 2;
      if (sp.type === 'wall') lastHigh = x - 6;   // duvarın son sütunu (x parçanın sonuna ilerledi)
    }

    const fn = first ? hazardStrip : pickPattern();
    x += fn(x, first);
    first = false;
  }

  // Bitiş öncesini düz ve güvenli yap. Desenler buraya taşabilir: tuğlalar da silinir,
  // yoksa taşan alçak tavan bitiş sunağının üstüne biniyordu (ör. 11. ve 38. bölüm).
  for (let x2 = end; x2 < W; x2++) {
    for (let y = 0; y < GROUND; y++) set(x2, y, 0);
    set(x2, GROUND, G.TOP);
    for (let y = GROUND + 1; y < H; y++) set(x2, y, G.DIRT);
  }

  // Bizim engeller, kayıt noktaları ve süsler (sunakskn)
  const goalCol = W - 8;
  const props = addProps(n, d, data, W, end, goalCol, specials, extra);

  // Ara sıra süs olarak yüzen tuğlalar (düz zeminin üstünde, özel parçaların dışında)
  for (let i = 0; i < W / 40; i++) {
    const px = irand(14, W - 24);
    // Yalnızca geniş düz zeminin üstüne: yükseltinin yanına gelirse yolu tıkıyordu (34. bölüm hatası)
    let roomy = true;
    for (let c = px - 2; c <= px + 4; c++) if (!flatCol(c)) roomy = false;
    if (roomy && chance(0.5) && !props.isReserved(px, px + 2)) {
      bricks(px, px + 2, 9, 9);
    }
  }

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
          { id: 2, name: 'goal', type: '', x: goalCol * T, y: 9 * T, width: 64, height: 128, rotation: 0, visible: true },
          ...props.objects
        ]
      },
      { draworder: 'topdown', id: 3, name: 'decor', opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0, objects: props.decor }
    ]
  };
}

// ---------------------------------------------------------------- engeller ve süsler (oyun: sunakskn)
// Hepsi 1. bölümdeki parçaların aynısı; GameScene onları "objects" ve "decor" katmanlarından kurar.
//   checkpoint  kayıt noktası: ölünce buradan devam
//   bouncer     zıplatan kristal: normal zıplamayla aşılamayan duvarın önünde
//   stalactite  sarkıt: altından geçerken düşer, öldürmez ama iter
//   gid 10      çöken taş: tehlikenin üstündeki yardımcı platformlar zorlaştıkça çöken taşa döner

const WALL_ROWS = 5;   // duvar 5 kare (160 px); normal zıplama ~117 px, zıplatan kristal ~250 px

// Temaya uyan süsler ve atlastaki genişlikleri (kare)
const DECOR_WIDTH = {
  'boulder': 3, 'rocks-big': 4, 'rocks-glow': 4, 'crystals-blue': 3, 'crystal-nest': 3,
  'pillar-orange': 2, 'crystal-pink': 2, 'crystal-frost': 2, 'crystal-orange': 2, 'gem-orange': 2, 'crystal-blue': 1
};
const DECOR_SETS = {
  sunset: ['crystal-orange', 'crystal-pink', 'boulder', 'pillar-orange', 'gem-orange'],
  night: ['crystal-blue', 'crystals-blue', 'crystal-frost', 'crystal-nest', 'boulder'],
  ice: ['crystal-frost', 'crystals-blue', 'crystal-blue', 'crystal-nest', 'boulder'],
  inferno: ['rocks-glow', 'rocks-big', 'crystal-orange', 'gem-orange', 'pillar-orange'],
  swamp: ['boulder', 'crystal-nest', 'crystals-blue', 'crystal-frost'],
  bloodmoon: ['crystal-pink', 'rocks-glow', 'pillar-orange', 'boulder', 'gem-orange'],
  desert: ['boulder', 'rocks-big', 'gem-orange', 'pillar-orange'],
  amethyst: ['crystal-pink', 'crystal-nest', 'crystals-blue', 'crystal-frost'],
  ash: ['rocks-big', 'boulder', 'rocks-glow'],
  aurora: ['crystal-frost', 'crystal-blue', 'crystals-blue', 'crystal-nest'],
  gold: ['gem-orange', 'pillar-orange', 'crystal-orange', 'boulder'],
  sakura: ['crystal-pink', 'boulder', 'crystal-nest', 'gem-orange']
};

/** Döngünün her adımında: özel parça gelsin mi? (zorlaştıkça sıklaşır) */
function pickSpecial(n, d, rng, e = 0) {
  const r = rng();
  const wall = lerp(0.1, 0.16, d) + e * 0.06;
  const stal = n >= 3 ? lerp(0.1, 0.28, d) + e * 0.1 : 0;
  if (r < wall) return { type: 'wall', len: 10 };
  if (r < wall + stal) return { type: 'stalactites', len: 4 + Math.floor(rng() * 3) };
  return null;
}

function addProps(n, d, data, W, end, goalCol, specials, rng) {
  const at = (x, y) => data[y * W + x];
  const put = (x, y, g) => { data[y * W + x] = g; };
  const irand = (a, b) => Math.floor(a + rng() * (b - a + 1));
  const cx = col => col * T + T / 2;
  const groundY = GROUND * T;

  const reserved = new Uint8Array(W);
  const reserve = (a, b) => { for (let x = Math.max(0, a); x <= Math.min(W - 1, b); x++) reserved[x] = 1; };
  const isReserved = (a, b) => { for (let x = Math.max(0, a); x <= Math.min(W - 1, b); x++) if (reserved[x]) return true; return false; };

  const objects = [];
  const decor = [];
  let id = 10;
  const obj = (name, x, y) => objects.push({ id: id++, name, type: '', point: true, x, y, width: 0, height: 0, rotation: 0, visible: true });
  const dec = (name, x, y = groundY + 1) => decor.push({ id: id++, name, type: '', point: true, x, y, width: 0, height: 0, rotation: 0, visible: true });

  // 1) Özel parçalar
  for (const s of specials) {
    reserve(s.x - 1, s.x + s.len);
    if (s.type === 'checkpoint') {
      obj('checkpoint', cx(s.x + 1), groundY);
    } else if (s.type === 'wall') {
      // kristal . . . duvar duvar . . .   (iniş için duvarın arkasında 3 kare)
      const bx = s.x + 1;
      const wx = bx + 4;
      for (let y = GROUND - WALL_ROWS; y < GROUND; y++) { put(wx, y, G.BRICK); put(wx + 1, y, G.BRICK); }
      obj('bouncer', cx(bx), groundY);
    } else {
      // Tavandan sarkan kaya parçası ve altında 1-2 sarkıt
      for (let x = s.x; x < s.x + s.len; x++) { put(x, 0, G.BRICK); put(x, 1, G.BRICK); }
      const count = s.len >= 5 && d > 0.4 ? 2 : 1;
      const cols = count === 1 ? [s.x + Math.floor(s.len / 2)] : [s.x + 1, s.x + s.len - 2];
      for (const c of cols) obj('stalactite', cx(c), 2 * T);
    }
  }

  // 2) Tehlikenin üstündeki yardımcı platformlar: zorlaştıkça çöken taşa döner
  const crumbleChance = Math.min(0.95, lerp(0.35, 0.8, d) + Math.max(0, (n - 11) / 24) * 0.15);
  for (let x = 0; x < W; x++) {
    const isPlatform = c => c < W && at(c, 10) === G.BRICK && at(c, 9) === 0 && at(c, 8) === 0;
    if (!isPlatform(x)) continue;
    let b = x;
    while (isPlatform(b + 1)) b++;
    if (rng() < crumbleChance) for (let c = x; c <= b; c++) put(c, 10, G.CRUMBLE);
    x = b;
  }

  // 3) Süsler: üstü açık güvenli zemine
  const clear = x => at(x, GROUND) === G.TOP && [8, 9, 10, 11, 12].every(y => at(x, y) === 0);
  const runs = [];
  for (let x = 12; x < end; x++) {
    if (!clear(x) || reserved[x]) continue;
    let b = x;
    while (b + 1 < end && clear(b + 1) && !reserved[b + 1]) b++;
    runs.push([x, b]);
    x = b;
  }

  const theme = getTheme(n);
  const decorSet = DECOR_SETS[theme.base ?? theme.id] ?? Object.keys(DECOR_WIDTH);
  for (const [a, b] of runs) {
    // Süsler: her 6-9 karede bir, yer varsa
    for (let x = a; x <= b;) {
      const name = decorSet[Math.floor(rng() * decorSet.length)];
      const w = DECOR_WIDTH[name] ?? 2;
      if (x + w - 1 > b) break;
      if (!isReserved(x, x + w - 1) && rng() < 0.55) {
        dec(name, x * T + (w * T) / 2);
        reserve(x, x + w - 1);
      }
      x += w + irand(4, 7);
    }
  }

  // 4) Başlangıç ve bitiş
  dec(decorSet[0], 2 * T);
  dec('altar', goalCol * T + T);
  reserve(goalCol - 3, goalCol + 4);
  if (goalCol + 6 < W) dec(decorSet[decorSet.length - 1], (goalCol + 6) * T);

  return { objects, decor, isReserved };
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

  // 9: çöken taş: çatlak tuğla, köşeleri kırık (üstüne basınca düşer)
  [x, y] = at(9);
  px(x + 2, y, T - 4, T, th.brick.body);
  px(x, y + 2, T, T - 6, th.brick.body);
  px(x + 2, y, T - 4, 2, th.ground.topLight);
  const crack = [[15, 2], [14, 6], [16, 10], [13, 14], [15, 18], [17, 22], [8, 12], [10, 13], [22, 9], [24, 8], [20, 24], [11, 25]];
  for (const [cx, cy] of crack) px(x + cx, y + cy, 2, 4, th.brick.mortar);
  px(x + 4, y + T - 4, 6, 2, th.brick.mortar);
  px(x + 20, y + T - 6, 8, 2, th.brick.mortar);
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
