// src/audio.js — Ses sistemi (oyun olaylarını dinler, sesleri çalar)
// Sahibi: backend ve ses kişisi. Phaser'a bağlı değil, düz HTML5 Audio kullanır.
// Kullanım (main.js'te, oyun oluşturulduktan sonra):
//   import { initAudio } from "./audio.js";
//   initAudio(game);

const BASE = import.meta.env.BASE_URL || "/";

const SOUNDS = {
  jump: "assets/sounds/jump.wav",
  death: "assets/sounds/death.wav",
  coin: "assets/sounds/coin.wav",
  countdown: "assets/sounds/countdown.wav",
};
const MUSIC_FILE = "assets/sounds/music.mp3";

const cache = {};
let music = null;
let musicStarted = false;
let muted = false;

function load(name) {
  if (!cache[name]) {
    const a = new Audio(BASE + SOUNDS[name]);
    a.preload = "auto";
    cache[name] = a;
  }
  return cache[name];
}

/** Efekt çal. name: "jump" | "death" | "coin" | "countdown" */
export function playSfx(name) {
  if (muted || !SOUNDS[name]) return;
  try {
    // Üst üste çalabilmesi için kopya kullan
    const node = load(name).cloneNode();
    node.volume = name === "death" ? 0.9 : 0.6;
    node.play().catch(() => {});
  } catch (e) {
    /* ses yoksa oyun yine de çalışsın */
  }
}

/** Müziği başlat (tarayıcı kuralı gereği ilk tıklamadan sonra çalışır). */
export function startMusic() {
  if (musicStarted || muted) return;
  musicStarted = true;
  music = new Audio(BASE + MUSIC_FILE);
  music.loop = true;
  music.volume = 0.35;
  music.play().catch(() => {
    musicStarted = false; // izin yok ya da dosya yok; sonra tekrar denenebilir
  });
}

export function setMuted(value) {
  muted = value;
  if (music) music.muted = value;
}

/** Oyun olaylarını dinlemeye başlar. main.js'ten bir kez çağrılır. */
export function initAudio(game) {
  // Ön yükleme
  Object.keys(SOUNDS).forEach(load);

  // Tarayıcı, kullanıcı etkileşimi olmadan ses açmaz: ilk tıkta müziği başlat
  const unlock = () => {
    startMusic();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);

  // Sözleşmedeki olaylar
  game.events.on("player-jump", () => playSfx("jump"));
  game.events.on("player-died", () => playSfx("death"));

  // Diğer sahneler için genel kanal: game.events.emit("play-sfx", "coin")
  game.events.on("play-sfx", (name) => playSfx(name));
}
