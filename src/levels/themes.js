// Bölüm temaları: her bölüm sıradaki temayı alır, sonra başa dönülür (sonsuz).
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
  }
];

export function getTheme(level = 1) {
  const i = (Math.max(1, level) - 1) % THEMES.length;
  return THEMES[i];
}
