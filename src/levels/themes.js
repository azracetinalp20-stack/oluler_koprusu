// Bölüm temaları: her bölüm sıradaki temayı alır; 12'den sonra temalar renk değiştirerek döner (sonsuz).
// Lav turuncu, su mavi kalır: oyuncu tehlikeyi her temada tanısın.

export const THEMES = [
  {
    id: 'sunset', name: { tr: 'GÜN BATIMI', en: 'SUNSET' },
    sky: ['#5c1a10', '#7f2412', '#a8341a', '#c94c1e', '#e2692a', '#f08a35', '#f7a947', '#fcc766'],
    sun: { color: '#ffd98a', core: '#fff0c4', moon: false },
    clouds: { light: '#ffbe62', dark: '#c2471e' },
    far: { body: '#8a7bb8', light: '#b7a9df', shade: '#6a5c99' },
    near: { body: '#4a3f78', light: '#7d6fb0', shade: '#2e2652', band: '#231c38' },
    ceiling: { body: '#1b1424', edge: '#3a2d4a' },
    ground: { top: '#6a5a9c', topLight: '#9d8cc9', dirt: '#2a2244', dirtDark: '#1b1530' },
    brick: { body: '#4a3f78', mortar: '#231c38' },
    spike: { metal: '#e8dcc8', dark: '#6b5a5e' },
    embers: [0xffcf8a, 0xffb366, 0xff8a3d],
    fog: [0xc77a4a, 0x9a5a3a]
  },
  {
    id: 'night', name: { tr: 'AY IŞIĞI', en: 'MOONLIGHT' },
    sky: ['#05070f', '#0a0d1f', '#111733', '#18204a', '#202a5e', '#2a3670', '#34427f', '#3e4d8a'],
    sun: { color: '#c9d6f5', core: '#f2f6ff', moon: true },
    clouds: { light: '#4a5a95', dark: '#1a2240' },
    far: { body: '#2c3358', light: '#4a5590', shade: '#1e2440' },
    near: { body: '#1a1f38', light: '#33406e', shade: '#10142a', band: '#0b0e1e' },
    ceiling: { body: '#06070f', edge: '#232a4a' },
    ground: { top: '#3a4a7a', topLight: '#6a7cb8', dirt: '#161b33', dirtDark: '#0d1022' },
    brick: { body: '#2a3460', mortar: '#10142a' },
    spike: { metal: '#c9d6f5', dark: '#3a4466' },
    embers: [0xbfd8ff, 0x9fc2ff, 0xffffff],
    fog: [0x4a5a8a, 0x2a3460]
  },
  {
    id: 'ice', name: { tr: 'BUZ MAĞARASI', en: 'ICE CAVE' },
    sky: ['#0b1f2b', '#0e2a3a', '#14394d', '#1d4f66', '#2b6a85', '#4c8fa8', '#7fb8cc', '#bfe9f5'],
    sun: { color: '#d8f4fb', core: '#ffffff', moon: false },
    clouds: { light: '#d8f4fb', dark: '#5a90a6' },
    far: { body: '#7fb8cc', light: '#c8f0fa', shade: '#5a90a6' },
    near: { body: '#3d6f85', light: '#7fb8cc', shade: '#25485a', band: '#13303d' },
    ceiling: { body: '#0b1f2b', edge: '#5aa0b8' },
    ground: { top: '#d8f4fb', topLight: '#ffffff', dirt: '#3d6f85', dirtDark: '#25485a' },
    brick: { body: '#7fb8cc', mortar: '#3d6f85' },
    spike: { metal: '#ffffff', dark: '#5a90a6' },
    embers: [0xffffff, 0xd8f4fb, 0xbfe9f5],
    fog: [0xbfe9f5, 0x7fb8cc]
  },
  {
    id: 'inferno', name: { tr: 'LAV DERİNLİKLERİ', en: 'INFERNO' },
    sky: ['#0d0202', '#1a0505', '#2e0a06', '#4a0f08', '#6e170a', '#9a240c', '#c8380f', '#ff5a1a'],
    sun: { color: '#ff7a2a', core: '#ffd27a', moon: false },
    clouds: { light: '#ff8a3d', dark: '#4a0f08' },
    far: { body: '#4a1a14', light: '#8a2a1a', shade: '#2a0d0a' },
    near: { body: '#2a0d0a', light: '#5a1a10', shade: '#150504', band: '#0d0303' },
    ceiling: { body: '#0d0303', edge: '#5a1a10' },
    ground: { top: '#5a2a1a', topLight: '#a8441f', dirt: '#2a120c', dirtDark: '#170806' },
    brick: { body: '#4a1a14', mortar: '#1a0605' },
    spike: { metal: '#ffb366', dark: '#5a1a10' },
    embers: [0xffa040, 0xff6a1a, 0xffd27a],
    fog: [0x8a2a1a, 0x5a1a10]
  },
  {
    id: 'swamp', name: { tr: 'ZEHİRLİ BATAKLIK', en: 'TOXIC SWAMP' },
    sky: ['#050a04', '#0d1a0a', '#14280e', '#1d3a12', '#2c5217', '#466e1f', '#7a9a2c', '#b8d84a'],
    sun: { color: '#e4f59a', core: '#fbffd8', moon: false },
    clouds: { light: '#b8d84a', dark: '#2c5217' },
    far: { body: '#3a5a2a', light: '#6a8a3a', shade: '#24401a' },
    near: { body: '#1f3316', light: '#3a5a2a', shade: '#10200c', band: '#0a1408' },
    ceiling: { body: '#050a04', edge: '#3a5a2a' },
    ground: { top: '#6a8a3a', topLight: '#a8c858', dirt: '#24301a', dirtDark: '#141c0e' },
    brick: { body: '#3a5a2a', mortar: '#14200c' },
    spike: { metal: '#d8f088', dark: '#3a5a2a' },
    embers: [0xc8f060, 0x9ad84a, 0xe8ff9a],
    fog: [0x6a8a3a, 0x3a5a2a]
  },
  {
    id: 'bloodmoon', name: { tr: 'KANLI AY', en: 'BLOOD MOON' },
    sky: ['#0a0410', '#1a0a24', '#2a0f38', '#40144a', '#5a1a58', '#7a2462', '#a8356e', '#e05a8a'],
    sun: { color: '#ff4a4a', core: '#ffb0a0', moon: true },
    clouds: { light: '#e05a8a', dark: '#40144a' },
    far: { body: '#5a2a6a', light: '#8a4a9a', shade: '#3a1a48' },
    near: { body: '#2e1438', light: '#5a2a6a', shade: '#1a0a22', band: '#100616' },
    ceiling: { body: '#0a0410', edge: '#5a2a6a' },
    ground: { top: '#7a3a6a', topLight: '#b86a9a', dirt: '#2a1030', dirtDark: '#1a0820' },
    brick: { body: '#5a2a6a', mortar: '#1a0a22' },
    spike: { metal: '#ffb0c0', dark: '#5a2a6a' },
    embers: [0xff6a8a, 0xff4a4a, 0xffb0c0],
    fog: [0x7a2462, 0x40144a]
  },
  {
    id: 'desert', name: { tr: 'ÇÖL FIRTINASI', en: 'DUST STORM' },
    sky: ['#3a1f0e', '#5a3214', '#7d4a1c', '#a06628', '#c08636', '#d9a54a', '#ebc266', '#f6dc8e'],
    sun: { color: '#fff2c0', core: '#ffffff', moon: false },
    clouds: { light: '#f6dc8e', dark: '#a06628' },
    far: { body: '#c8945a', light: '#e8b878', shade: '#a0703e' },
    near: { body: '#8a5a30', light: '#b8804a', shade: '#5e3a1c', band: '#3e2412' },
    ceiling: { body: '#2a160a', edge: '#6a4220' },
    ground: { top: '#d8a860', topLight: '#f4d08a', dirt: '#7a4e26', dirtDark: '#4e3016' },
    brick: { body: '#a87444', mortar: '#5e3a1c' },
    spike: { metal: '#fff2d8', dark: '#7a5a3a' },
    embers: [0xf6dc8e, 0xebc266, 0xffffff],
    fog: [0xd9a54a, 0xa06628]
  },
  {
    id: 'amethyst', name: { tr: 'AMETİST MAĞARASI', en: 'AMETHYST CAVE' },
    sky: ['#0c0618', '#160b2a', '#22103e', '#301656', '#421e70', '#58288c', '#7436a8', '#9a4cc8'],
    sun: { color: '#e0b8ff', core: '#fbeeff', moon: true },
    clouds: { light: '#b07ae0', dark: '#301656' },
    far: { body: '#5a3290', light: '#9a6ad0', shade: '#3e2068' },
    near: { body: '#2e1850', light: '#5e3a94', shade: '#1c0e34', band: '#120824' },
    ceiling: { body: '#0c0618', edge: '#6a3aa8' },
    ground: { top: '#8a5ac8', topLight: '#c89aff', dirt: '#2e1850', dirtDark: '#1c0e34' },
    brick: { body: '#5e3a94', mortar: '#1c0e34' },
    spike: { metal: '#f0d8ff', dark: '#5e3a94' },
    embers: [0xe0b8ff, 0xc89aff, 0xffffff],
    fog: [0x7436a8, 0x421e70]
  },
  {
    id: 'ash', name: { tr: 'KÜL VADİSİ', en: 'ASH VALLEY' },
    sky: ['#0e0e10', '#18181b', '#232326', '#302f33', '#3f3d40', '#55504f', '#76655c', '#9a7a64'],
    sun: { color: '#ff8a5a', core: '#ffd0b0', moon: false },
    clouds: { light: '#8a8480', dark: '#302f33' },
    far: { body: '#4a4848', light: '#6e6a68', shade: '#333131' },
    near: { body: '#2a2828', light: '#4a4646', shade: '#1a1919', band: '#101010' },
    ceiling: { body: '#0a0a0b', edge: '#3a3838' },
    ground: { top: '#5a5654', topLight: '#8a8480', dirt: '#242222', dirtDark: '#161515' },
    brick: { body: '#3e3b3a', mortar: '#161515' },
    spike: { metal: '#e0dcd8', dark: '#4a4646' },
    embers: [0xff8a5a, 0xffb08a, 0xd0c8c0],
    fog: [0x6e6a68, 0x3f3d40]
  },
  {
    id: 'aurora', name: { tr: 'KUZEY IŞIKLARI', en: 'AURORA' },
    sky: ['#020a10', '#04141e', '#06202c', '#0a2e3a', '#0e4048', '#145a58', '#1c7a68', '#2aa07a'],
    sun: { color: '#d8fff0', core: '#ffffff', moon: true },
    clouds: { light: '#5affc0', dark: '#0e4048' },
    far: { body: '#1a4a5a', light: '#2a7a8a', shade: '#103440' },
    near: { body: '#0c2a36', light: '#1a4a5a', shade: '#06181f', band: '#030e14' },
    ceiling: { body: '#020a10', edge: '#1a5a6a' },
    ground: { top: '#2a7a8a', topLight: '#6adcc8', dirt: '#0c2a36', dirtDark: '#06181f' },
    brick: { body: '#1a4a5a', mortar: '#06181f' },
    spike: { metal: '#d8fff0', dark: '#1a4a5a' },
    embers: [0x5affc0, 0xa0ffe0, 0xffffff],
    fog: [0x145a58, 0x0a2e3a]
  },
  {
    id: 'gold', name: { tr: 'ALTIN TAPINAK', en: 'GOLDEN TEMPLE' },
    sky: ['#140a02', '#241404', '#3a2006', '#56300a', '#78440e', '#a05e14', '#c88020', '#eeaa30'],
    sun: { color: '#ffe680', core: '#fffbe0', moon: false },
    clouds: { light: '#ffd060', dark: '#78440e' },
    far: { body: '#8a6a2a', light: '#c8a04a', shade: '#5e4818' },
    near: { body: '#4e3a14', light: '#8a6a2a', shade: '#2e220a', band: '#1c1406' },
    ceiling: { body: '#140a02', edge: '#8a6a2a' },
    ground: { top: '#c8a04a', topLight: '#ffe08a', dirt: '#4e3a14', dirtDark: '#2e220a' },
    brick: { body: '#a8842e', mortar: '#4e3a14' },
    spike: { metal: '#fff4c8', dark: '#8a6a2a' },
    embers: [0xffe680, 0xffd060, 0xffffff],
    fog: [0xc88020, 0x78440e]
  },
  {
    id: 'sakura', name: { tr: 'SAKURA ŞAFAĞI', en: 'SAKURA DAWN' },
    sky: ['#1a0a14', '#2e1222', '#4a1c34', '#6a2a48', '#8e3c5e', '#b45678', '#d87a98', '#f4a8c0'],
    sun: { color: '#fff0f4', core: '#ffffff', moon: false },
    clouds: { light: '#ffc8d8', dark: '#8e3c5e' },
    far: { body: '#a8607e', light: '#e090b0', shade: '#7a4058' },
    near: { body: '#5a2a44', light: '#8e4a6a', shade: '#3a1a2c', band: '#24101c' },
    ceiling: { body: '#1a0a14', edge: '#8e4a6a' },
    ground: { top: '#e090b0', topLight: '#ffc8dc', dirt: '#5a2a44', dirtDark: '#3a1a2c' },
    brick: { body: '#8e4a6a', mortar: '#3a1a2c' },
    spike: { metal: '#fff0f6', dark: '#8e4a6a' },
    embers: [0xffc8d8, 0xffa0c0, 0xffffff],
    fog: [0xb45678, 0x6a2a48]
  }
];

// ---------------------------------------------------------------- her bölüme ayrı görünüm
// 12 temanın hepsi bir kez gelir; sonraki turlarda aynı tema renk tonu kaydırılarak,
// güneş/ay değişerek ve numarayla döner (GÜN BATIMI II, III...). Böylece hiçbir bölüm bir öncekine benzemez.
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const roman = k => ROMAN[k] ?? String(k);

function hexToHsl(hex) {
  const v = typeof hex === 'number' ? hex : parseInt(hex.slice(1), 16);
  const r = ((v >> 16) & 255) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const dd = max - min;
    s = l > 0.5 ? dd / (2 - max - min) : dd / (max + min);
    h = max === r ? (g - b) / dd + (g < b ? 6 : 0) : max === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
    h /= 6;
  }
  return [h, s, l];
}
function hslToInt(h, s, l) {
  const f = n => {
    const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}
function shift(color, dh, ds, dl) {
  const [h, s, l] = hexToHsl(color);
  const out = hslToInt((h + dh + 1) % 1, Math.min(1, Math.max(0, s * ds)), Math.min(0.95, Math.max(0.02, l + dl)));
  return typeof color === 'number' ? out : '#' + out.toString(16).padStart(6, '0');
}
function mapColors(obj, fn) {
  if (Array.isArray(obj)) return obj.map(c => mapColors(c, fn));
  if (typeof obj === 'string' && obj[0] === '#') return fn(obj);
  if (typeof obj === 'number') return fn(obj);
  if (obj && typeof obj === 'object') {
    const out = {};
    for (const k in obj) out[k] = typeof obj[k] === 'boolean' ? obj[k] : mapColors(obj[k], fn);
    return out;
  }
  return obj;
}

const variants = new Map();
function variant(base, round) {
  const key = `${base.id}-${round + 1}`;
  if (variants.has(key)) return variants.get(key);
  // Tur başına farklı ton kayması (±70°), doygunluk ve aydınlık oynar
  const dh = (((round * 0.37) % 1) - 0.5) * 0.39;
  const ds = 0.85 + ((round * 0.29) % 1) * 0.35;
  const dl = (((round * 0.53) % 1) - 0.5) * 0.08;
  const { id, name, sun, ...colors } = base;
  const t = {
    ...mapColors(colors, c => shift(c, dh, ds, dl)),
    id: key, base: base.id,
    name: { tr: `${name.tr} ${roman(round + 1)}`, en: `${name.en} ${roman(round + 1)}` },
    sun: { ...mapColors({ color: sun.color, core: sun.core }, c => shift(c, dh, ds, 0)), moon: round % 2 ? !sun.moon : sun.moon }
  };
  variants.set(key, t);
  return t;
}

export function getTheme(level = 1) {
  const n = Math.max(1, Math.floor(level) || 1);
  const base = THEMES[(n - 1) % THEMES.length];
  const round = Math.floor((n - 1) / THEMES.length);
  return round === 0 ? base : variant(base, round);
}
