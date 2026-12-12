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
  levelcomplete: "assets/sounds/levelcomplete.wav",
};
const MUSIC_FILE = "assets/sounds/music.mp3";

const cache = {};
let music = null;
let musicStarted = false;
let muted = false;
let musicVolume = 1; // 0..1, ayarlar ekranından (settings.js)
let sfxVolume = 1;

function load(name) {
  if (!cache[name]) {
    const a = new Audio(BASE + SOUNDS[name]);
    a.preload = "auto";
    cache[name] = a;
  }
  return cache[name];
}

const VOLUMES = { jump: 1.0, death: 0.9, coin: 0.8, countdown: 0.8, levelcomplete: 1.0 };
const MIN_GAP_MS = 80; // aynı ses bu süreden sık çalmasın
const MAX_PLAYING = 3; // aynı sesten aynı anda en fazla bu kadar
const lastPlayed = {};
const playing = {};

/** Efekt çal. name: "jump" | "death" | "coin" | "countdown" */
export function playSfx(name) {
  if (muted || sfxVolume <= 0 || !SOUNDS[name]) return;
  const now = performance.now();
  if (now - (lastPlayed[name] || 0) < MIN_GAP_MS) return;
  playing[name] = playing[name] || [];
  // Çok fazla üst üste binmişse en eskisini durdur
  while (playing[name].length >= MAX_PLAYING) {
    const old = playing[name].shift();
    old.pause();
  }
  lastPlayed[name] = now;
  try {
    // Üst üste çalabilmesi için kopya kullan
    const node = load(name).cloneNode();
    node.volume = (VOLUMES[name] ?? 0.8) * sfxVolume;
    const done = () => {
      playing[name] = playing[name].filter((n) => n !== node);
    };
    node.addEventListener("ended", done);
    playing[name].push(node);
    node.play().catch(done);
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
  music.volume = 0.35 * musicVolume;
  music.play().catch(() => {
    musicStarted = false; // izin yok ya da dosya yok; sonra tekrar denenebilir
  });
}

// Ölünce müzik durur, yeniden başlayınca devam eder
const DEATH_PAUSE_MS = 3000; // yeniden başlama olayı gelmezse müzik bu süre sonra kendiliğinden döner
const LEVEL_DONE_PAUSE_MS = 1800; // zafer sesi bitince müzik döner
let resumeTimer = null;

export function pauseMusic() {
  if (music) music.pause();
}

export function resumeMusic() {
  clearTimeout(resumeTimer);
  if (music && musicStarted && !muted) music.play().catch(() => {});
}

/** Müzik sesi: 0 (kapalı) .. 1 (tam). */
export function setMusicVolume(v) {
  musicVolume = Math.max(0, Math.min(1, Number(v) || 0));
  if (music) music.volume = 0.35 * musicVolume;
}

/** Efekt sesi: 0 (kapalı) .. 1 (tam). */
export function setSfxVolume(v) {
  sfxVolume = Math.max(0, Math.min(1, Number(v) || 0));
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
  game.events.on("player-died", () => {
    pauseMusic();
    playSfx("death");
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(resumeMusic, DEATH_PAUSE_MS);
  });

  // Bölüm başarıyla bitince: müzik susar, zafer sesi çalar, sonra müzik döner
  const levelDone = () => {
    clearTimeout(resumeTimer);
    pauseMusic();
    playSfx("levelcomplete");
    resumeTimer = setTimeout(resumeMusic, LEVEL_DONE_PAUSE_MS);
  };
  ["level-complete", "level-clear"].forEach((e) => game.events.on(e, levelDone));

  // Oyun yeniden başlayınca müzik geri gelir (hangi olay gönderiliyorsa o çalışır)
  ["player-respawn", "player-restart", "game-restart", "level-start"].forEach(
    (e) => game.events.on(e, resumeMusic)
  );

  // Diğer sahneler için genel kanal: game.events.emit("play-sfx", "coin")
  game.events.on("play-sfx", (name) => playSfx(name));
}