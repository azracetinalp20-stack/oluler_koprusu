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

<<<<<<< HEAD
// ---------------------------------------------------------------- bölümler
// Bölüm 1 eski yollarda kalır (deaths, progress, stats).
// Bölüm 2+ kendi klasöründe: levels/<n>/deaths, levels/<n>/progress, levels/<n>/stats
let currentLevel = 1;
const base = () => (currentLevel === 1 ? "" : `levels/${currentLevel}/`);

// Aktif dinleyiciler: bölüm değişince her biri yeni bölümün verisine taşınır
const deathSubs = new Map(); // callback -> Firebase aboneliğini bırakan fonksiyon
const progressSubs = new Map();
const statsSubs = new Map(); // callback -> { offTotal, offOnline, totalDeaths, online }

/** Oyun açılınca bir kere çağrılır. */
=======
function lvl(n) {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) && v >= 1 && v <= 9999 ? v : 1;
}

/** Bir kez çağrılır: Firebase'i başlatır ve çevrimiçi sayacına katılır. */
>>>>>>> d7aa2402058b942b30e384701ba054bf6d6703aa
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

<<<<<<< HEAD
/** Bölüm değişince çağrılır: cesetler, ilerleme ve ölüm sayısı o bölüme geçer. */
export function setLevel(n) {
  const lv = Math.max(1, Math.floor(Number(n) || 1));
  if (lv === currentLevel) return;
  currentLevel = lv;
  lastReportedX = 0;
  if (!db) return;
  for (const [cb, off] of deathSubs) { off(); deathSubs.set(cb, listenDeaths(cb)); }
  for (const [cb, off] of progressSubs) { off(); progressSubs.set(cb, listenProgress(cb)); }
  for (const [cb, st] of statsSubs) { st.offTotal(); listenTotal(cb, st); }
}

export function getLevel() {
  return currentLevel;
}

/** Oyuncu ölünce çağrılır. { x, y, type, emoji, name } */
export function saveDeath({ x, y, type, emoji, name }) {
  if (!db) return;
=======
function count(path) {
  return runTransaction(ref(db, path), (cur) => (cur || 0) + 1).catch(() => {});
}
>>>>>>> d7aa2402058b942b30e384701ba054bf6d6703aa

/**
 * Ölümü kaydeder. d: { x, y, type, emoji, name, level? }
 * Saniyede en fazla 1 kayıt yazılır.
 */
export function saveDeath(d) {
  if (!db || !d) return;
  const now = Date.now();
  if (now - lastDeathAt < 1000) return;
  lastDeathAt = now;

<<<<<<< HEAD
  const cleanType = DEATH_TYPES.includes(type) ? type : "fall";
  const cleanName = String(name || "???").slice(0, 3).toUpperCase();
  const cleanEmoji = String(emoji || "💀").slice(0, 8);
  const b = base();

  const deathRef = push(ref(db, b + "deaths"));
  set(deathRef, {
    x: Math.round(x),
    y: Math.round(y),
    type: cleanType,
    emoji: cleanEmoji,
    name: cleanName,
    t: serverTimestamp(),
  })
    .then(() =>
      runTransaction(ref(db, b + "stats/totalDeaths"), (n) => (n || 0) + 1)
    )
    .catch((err) => console.warn("saveDeath hatası:", err));
}

function listenDeaths(callback) {
  const q = query(ref(db, base() + "deaths"), limitToLast(MAX_DEATHS_LOADED));
  return onChildAdded(q, (snap) => {
    const d = snap.val();
    if (d) callback({ id: snap.key, ...d });
  });
}

/** Her ceset için callback(death): eskiler + yeni gelenler (o anki bölümün). */
export function onDeath(callback) {
  if (!db) return () => {};
  deathSubs.set(callback, listenDeaths(callback));
  return () => {
    deathSubs.get(callback)?.();
    deathSubs.delete(callback);
  };
}

/** Oyuncunun ulaştığı en uzak x. Sadece ilerleyince yazılır. */
export function reportProgress(x) {
  if (!db) return;
  const rx = Math.round(x);
  if (rx < lastReportedX + MIN_PROGRESS_STEP) return;
  lastReportedX = rx;
  runTransaction(ref(db, base() + "progress/maxX"), (cur) =>
    rx > (cur || 0) ? rx : cur
  ).catch(() => {});
}

function listenProgress(callback) {
  return onValue(ref(db, base() + "progress/maxX"), (snap) => {
    callback(snap.val() || 0);
  });
}

/** callback(maxX): o bölümde herkesin ulaştığı en uzak nokta. */
export function onProgress(callback) {
  if (!db) return () => {};
  progressSubs.set(callback, listenProgress(callback));
  return () => {
    progressSubs.get(callback)?.();
    progressSubs.delete(callback);
  };
}

function listenTotal(callback, st) {
  st.totalDeaths = 0;
  st.offTotal = onValue(ref(db, base() + "stats/totalDeaths"), (snap) => {
    st.totalDeaths = snap.val() || 0;
    callback({ totalDeaths: st.totalDeaths, online: st.online });
  });
}

/** callback({ totalDeaths, online }): ölüm sayısı o bölümün, çevrimiçi herkesin. */
export function onStats(callback) {
  if (!db) return () => {};
  const st = { offTotal: () => {}, offOnline: () => {}, totalDeaths: 0, online: 0 };
  listenTotal(callback, st);
  st.offOnline = onValue(ref(db, "online"), (snap) => {
    st.online = snap.size;
    callback({ totalDeaths: st.totalDeaths, online: st.online });
  });
  statsSubs.set(callback, st);
  return () => {
    st.offTotal();
    st.offOnline();
    statsSubs.delete(callback);
  };
}

/** Biri bir bölümü bitirince: dünyada bitirilen en yüksek bölüm güncellenir. */
export function reportCleared(level) {
  if (!db) return;
  const lv = Math.floor(Number(level) || 0);
  if (lv < 1) return;
  runTransaction(ref(db, "stats/maxCleared"), (cur) =>
    lv > (cur || 0) ? lv : cur
  ).catch(() => {});
}

/** callback(n): dünyada bitirilen en yüksek bölüm (kilit açmak için). */
export function onMaxCleared(callback) {
  if (!db) return () => {};
  return onValue(ref(db, "stats/maxCleared"), (snap) => {
    callback(snap.val() || 0);
  });
}
=======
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
>>>>>>> d7aa2402058b942b30e384701ba054bf6d6703aa
