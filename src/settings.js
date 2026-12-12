// Oyuncu ayarları: tarayıcıda saklanır, açılışta kendiliğinden uygulanır.
import * as audio from './audio.js';

const KEY = 'olk-settings';
const DEFAULTS = { music: 7, sfx: 8, crt: true };

let settings = load();

function load() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch (e) {
    return { ...DEFAULTS };
  }
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { }
}

// Ses seviyelerini ses sistemine (audio.js) aktar
function apply() {
  audio.setMusicVolume?.(settings.music / 10);
  audio.setSfxVolume?.(settings.sfx / 10);
}

export function getSettings() {
  return { ...settings };
}

export function setSetting(key, value) {
  settings[key] = value;
  save();
  apply();
}

apply();
