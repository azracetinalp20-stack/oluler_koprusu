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

/** Oyuncu ölünce çağrılır. { x, y, type, emoji, name } */
export function saveDeath({ x, y, type, emoji, name }) {
  if (!db) return;

  const now = Date.now();
  if (now - lastDeathAt < MIN_DEATH_GAP_MS) return; // spam: çok sık ölüm yazma
  lastDeathAt = now;

  const cleanType = DEATH_TYPES.includes(type) ? type : "fall";
  const cleanName = String(name || "???").slice(0, 3).toUpperCase();
  const cleanEmoji = String(emoji || "💀").slice(0, 8);

  const deathRef = push(ref(db, "deaths"));
  set(deathRef, {
    x: Math.round(x),
    y: Math.round(y),
    type: cleanType,
    emoji: cleanEmoji,
    name: cleanName,
    t: serverTimestamp(),
  })
    .then(() =>
      runTransaction(ref(db, "stats/totalDeaths"), (n) => (n || 0) + 1)
    )
    .catch((err) => console.warn("saveDeath hatası:", err));
}

/** Her ceset için callback(death): eskiler + yeni gelenler. */
export function onDeath(callback) {
  if (!db) return () => {};
  const q = query(ref(db, "deaths"), limitToLast(MAX_DEATHS_LOADED));
  return onChildAdded(q, (snap) => {
    const d = snap.val();
    if (d) callback({ id: snap.key, ...d });
  });
}

/** Oyuncunun ulaştığı en uzak x. Sadece ilerleyince yazılır. */
export function reportProgress(x) {
  if (!db) return;
  const rx = Math.round(x);
  if (rx < lastReportedX + MIN_PROGRESS_STEP) return;
  lastReportedX = rx;
  runTransaction(ref(db, "progress/maxX"), (cur) =>
    rx > (cur || 0) ? rx : cur
  ).catch(() => {});
}

/** callback(maxX): herkesin ulaştığı en uzak nokta. */
export function onProgress(callback) {
  if (!db) return () => {};
  return onValue(ref(db, "progress/maxX"), (snap) => {
    callback(snap.val() || 0);
  });
}

/** callback({ totalDeaths, online }) */
export function onStats(callback) {
  if (!db) return () => {};
  let totalDeaths = 0;
  let online = 0;
  const emit = () => callback({ totalDeaths, online });

  const offDeaths = onValue(ref(db, "stats/totalDeaths"), (snap) => {
    totalDeaths = snap.val() || 0;
    emit();
  });
  const offOnline = onValue(ref(db, "online"), (snap) => {
    online = snap.size;
    emit();
  });
  return () => {
    offDeaths();
    offOnline();
  };
}
