/**
 * Cüzdan ve mağaza: kasadaki coinler, alınan yükseltmeler ve bunların oyuncuya etkisi.
 * Bu tarayıcıda saklanır (localStorage).
 *
 * Coin kuralı (kese): bölümde toplanan coin önce kesededir (GameScene tutar).
 * Kayıt noktasına ya da bitişe varınca kasaya girer (addCoins). Ölünce kesedekiler gider.
 *
 * Yükseltmelerin sınırları bölüm tasarımına göre seçildi:
 *   zıplama en fazla ~147 px: 5 karelik duvar (160 px) ve alçak tavan hâlâ aşılamaz.
 *   çift zıplama: tepede kullanılır, sonrasında ileri hız düşer (player.js AIR_JUMP),
 *   boşluk geçme mesafesi pek uzamaz. Tavanların üstünde diken var: oradan geçmek yine ceset ister.
 */
import { MOVE, SWIM } from './player.js';

const KEY_COINS = 'oluler-koprusu:coins';
const KEY_UPGRADES = 'oluler-koprusu:upgrades';

export const UPGRADES = [
    {
        id: 'jump', icon: 'jump',
        tr: 'ZIPLAMA', en: 'JUMP',
        desc: { tr: 'Daha yükseğe zıpla', en: 'Jump higher' },
        prices: [30, 60, 100]
    },
    {
        id: 'speed', icon: 'speed',
        tr: 'HIZ', en: 'SPEED',
        desc: { tr: 'Daha hızlı koş, daha uzağa atla', en: 'Run faster, jump farther' },
        prices: [30, 60, 100]
    },
    {
        id: 'breath', icon: 'breath',
        tr: 'NEFES', en: 'BREATH',
        desc: { tr: 'Suda daha uzun dayan', en: 'Last longer underwater' },
        prices: [20, 40, 70]
    },
    {
        id: 'double', icon: 'double',
        tr: 'ÇİFT ZIPLAMA', en: 'DOUBLE JUMP',
        desc: { tr: 'Tepedeyken bir kez daha zıpla: yükseğe çıkarır, uzağa değil', en: 'Jump again at the top: higher, not farther' },
        prices: [250]
    }
];

// Seviye başına etki
const JUMP_STEP = 0.04;      // zıplama hızı +%4 (460 -> 515)
const SPEED_STEP = 0.06;     // koşu hızı +%6 (190 -> 224)
const BREATH_STEP = 600;     // nefes +0,6 sn (1,6 -> 3,4 sn)

const read = (key, fallback) => {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
};
const write = (key, value) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // gizli sekme: bu oturumluk kalır
    }
};

let coins = Math.max(0, Math.floor(Number(read(KEY_COINS, 0)) || 0));
let owned = read(KEY_UPGRADES, {});
if (typeof owned !== 'object' || owned === null) owned = {};

export function getCoins() {
    return coins;
}

/** Kasaya coin ekler (kayıt noktası, bitiş). */
export function addCoins(n) {
    const add = Math.max(0, Math.floor(Number(n) || 0));
    if (!add) return coins;
    coins += add;
    write(KEY_COINS, coins);
    return coins;
}

export function upgradeLevel(id) {
    const u = UPGRADES.find(x => x.id === id);
    if (!u) return 0;
    return Math.min(u.prices.length, Math.max(0, Math.floor(Number(owned[id]) || 0)));
}

/** Sıradaki seviyenin fiyatı; hepsi alındıysa null. */
export function nextPrice(id) {
    const u = UPGRADES.find(x => x.id === id);
    if (!u) return null;
    return u.prices[upgradeLevel(id)] ?? null;
}

/** Satın alır: { ok: true } ya da { ok: false, reason: 'max' | 'coins' }. */
export function buy(id) {
    const price = nextPrice(id);
    if (price === null) return { ok: false, reason: 'max' };
    if (coins < price) return { ok: false, reason: 'coins' };
    coins -= price;
    owned = { ...owned, [id]: upgradeLevel(id) + 1 };
    write(KEY_COINS, coins);
    write(KEY_UPGRADES, owned);
    return { ok: true, level: owned[id], coins };
}

/** Yükseltmelerle oyuncunun hareket değerleri (Player.stats). */
export function playerStats() {
    return {
        jumpVelocity: MOVE.jumpVelocity * (1 + JUMP_STEP * upgradeLevel('jump')),
        runSpeed: MOVE.runSpeed * (1 + SPEED_STEP * upgradeLevel('speed')),
        drownMs: SWIM.drownMs + BREATH_STEP * upgradeLevel('breath'),
        doubleJump: upgradeLevel('double') > 0
    };
}
