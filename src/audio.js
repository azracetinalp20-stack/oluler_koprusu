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

const VOLUMES = { jump: 1.0, death: 0.9, coin: 0.8, countdown: 0.8 };
const MIN_GAP_MS = 80; // aynı ses bu süreden sık çalmasın
const MAX_PLAYING = 3; // aynı sesten aynı anda en fazla bu kadar
const lastPlayed = {};
const playing = {};
