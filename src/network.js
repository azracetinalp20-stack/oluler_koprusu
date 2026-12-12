// src/network.js — Firebase gerçek zamanlı ağ katmanı (bölüm bölüm)
// Sahibi: backend ve ses kişisi.
//
// Veri yapısı:
//   levels/{n}/deaths/{id}   : { x, y, type, emoji, name, t }
//   levels/{n}/progress      : o bölümde ulaşılan en uzak x
//   levels/{n}/count         : o bölümdeki toplam ölüm
//   stats/totalDeaths        : tüm bölümlerdeki toplam ölüm
//   stats/highestLevel       : dünyada tamamlanan en yüksek bölüm
//   online/{id}              : bağlı oyuncular
//
// Bölüm numarası verilmezse 1 kabul edilir (eski çağrılar bozulmaz).
import { initializeApp } from "firebase/app";
import {
  getDatabase,
  ref,
  push,
  set,
  onValue,
  onChildAdded,
  onDisconnect,
  runTransaction,
  serverTimestamp,
  query,
  limitToLast,
} from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyCpxiZtbaxrFaiol_uXflrhydfqvLfAIN4",
  authDomain: "oluler-koprusu.firebaseapp.com",
  databaseURL:
    "https://oluler-koprusu-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "oluler-koprusu",
  storageBucket: "oluler-koprusu.firebasestorage.app",
  messagingSenderId: "231965917555",
  appId: "1:231965917555:web:6745a7cff0d4d18e8e8506",
};

const TYPES = ["lava", "spike", "water", "fall"];
const MAX_DEATHS_LOADED = 3000;

let db = null;
let lastDeathAt = 0;
const lastProgressSent = {}; // level -> { x, at }

function lvl(n) {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) && v >= 1 && v <= 9999 ? v : 1;
}

/** Bir kez çağrılır: Firebase'i başlatır ve çevrimiçi sayacına katılır. */
export function initNetwork() {
  if (db) return db;
  const app = initializeApp(firebaseConfig);
  db = getDatabase(app);

  // Çevrimiçi oyuncu sayacı
  onValue(ref(db, ".info/connected"), (snap) => {
    if (snap.val() !== true) return;
    const me = push(ref(db, "online"));
    onDisconnect(me).remove();
    set(me, true).catch(() => {});
  });
  return db;
}

function count(path) {
  return runTransaction(ref(db, path), (cur) => (cur || 0) + 1).catch(() => {});
}

/**
 * Ölümü kaydeder. d: { x, y, type, emoji, name, level? }
 * Saniyede en fazla 1 kayıt yazılır.
 */
export function saveDeath(d) {
  if (!db || !d) return;
  const now = Date.now();
  if (now - lastDeathAt < 1000) return;
  lastDeathAt = now;

  const level = lvl(d.level);
  const type = TYPES.includes(d.type) ? d.type : "fall";
  const name = String(d.name || "???").slice(0, 3).padEnd(3, "?");
  const emoji = d.emoji && String(d.emoji).length <= 8 ? String(d.emoji) : "💀";

  push(ref(db, `levels/${level}/deaths`), {
    x: Math.max(0, Math.round(Number(d.x) || 0)),
    y: Math.max(0, Math.round(Number(d.y) || 0)),
    type,
    emoji,
    name,
    t: serverTimestamp(),
  })
    .then(() => {
      count(`levels/${level}/count`);
      count("stats/totalDeaths");
    })
    .catch(() => {});
}

/** Cesetleri dinler: önce son 3000, sonra yenileri canlı. Dönüş: dinlemeyi bırakma fonksiyonu. */
export function onDeath(cb, level = 1) {
  if (!db) initNetwork();
  const q = query(
    ref(db, `levels/${lvl(level)}/deaths`),
    limitToLast(MAX_DEATHS_LOADED)
  );
  return onChildAdded(q, (snap) => cb({ id: snap.key, ...snap.val() }));
}

/** Bu bölümde ulaşılan en uzak x'i bildirir (yalnızca artıyorsa yazılır). */
export function reportProgress(maxX, level = 1) {
  if (!db) return;
  const l = lvl(level);
  const x = Math.round(Number(maxX) || 0);
  const last = lastProgressSent[l] || { x: 0, at: 0 };
  const now = Date.now();
  if (x <= last.x || now - last.at < 500) return;
  lastProgressSent[l] = { x, at: now };
  runTransaction(ref(db, `levels/${l}/progress`), (cur) =>
    cur == null || x > cur ? x : undefined
  ).catch(() => {});
}

/** İlerlemeyi dinler. cb(maxX). */
export function onProgress(cb, level = 1) {
  if (!db) initNetwork();
  return onValue(ref(db, `levels/${lvl(level)}/progress`), (snap) =>
    cb(snap.val() || 0)
  );
}

/** Bir bölüm tamamlandığında çağrılır: "dünyada tamamlanan en yüksek bölüm" güncellenir. */
export function reportLevelComplete(level) {
  if (!db) return;
  const l = lvl(level);
  runTransaction(ref(db, "stats/highestLevel"), (cur) =>
    cur == null || l > cur ? l : undefined
  ).catch(() => {});
}

/**
 * Sayaçları dinler. cb({ totalDeaths, levelDeaths, online, highestLevel })
 * totalDeaths: tüm bölümler, levelDeaths: verilen bölüm.
 */
export function onStats(cb, level = 1) {
  if (!db) initNetwork();
  const s = { totalDeaths: 0, levelDeaths: 0, online: 0, highestLevel: 0 };
  const emit = () => cb({ ...s });
  const offs = [
    onValue(ref(db, "stats/totalDeaths"), (snap) => {
      s.totalDeaths = snap.val() || 0;
      emit();
    }),
    onValue(ref(db, `levels/${lvl(level)}/count`), (snap) => {
      s.levelDeaths = snap.val() || 0;
      emit();
    }),
    onValue(ref(db, "online"), (snap) => {
      s.online = snap.size;
      emit();
    }),
    onValue(ref(db, "stats/highestLevel"), (snap) => {
      s.highestLevel = snap.val() || 0;
      emit();
    }),
  ];
  return () => offs.forEach((off) => off());
}