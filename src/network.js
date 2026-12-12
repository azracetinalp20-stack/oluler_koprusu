// src/network.js — Backend: Firebase Realtime Database bağlantısı
// Sahibi: backend ve ses kişisi. Başkası değiştirmeden önce sormalı.
import { initializeApp } from "firebase/app";
import {
  getDatabase,
  ref,
  push,
  set,
  remove,
  onChildAdded,
  onValue,
  runTransaction,
  onDisconnect,
  query,
  limitToLast,
  serverTimestamp,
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

const DEATH_TYPES = ["lava", "spike", "water", "fall"];
const MIN_DEATH_GAP_MS = 1000; // spam koruması: istemci tarafı
const MIN_PROGRESS_STEP = 20; // her piksel için yazmayalım
const MAX_DEATHS_LOADED = 3000; // ilk yüklemede son N ceset

let db = null;
let sessionId = null;
let lastDeathAt = 0;
let lastReportedX = 0;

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
export function initNetwork() {
  if (db) return;
  const app = initializeApp(firebaseConfig);
  db = getDatabase(app);

  // Çevrimiçi sayaç: oturum açık olduğu sürece online/<id> = true
  const sessionRef = push(ref(db, "online"));
  sessionId = sessionRef.key;
  set(sessionRef, true).catch(() => {});
  onDisconnect(sessionRef).remove();
}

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

  const now = Date.now();
  if (now - lastDeathAt < MIN_DEATH_GAP_MS) return; // spam: çok sık ölüm yazma
  lastDeathAt = now;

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
