import Phaser from 'phaser';
import { corpseTexture } from './fx/corpseArt.js';

export const TILE = 32;
export const DEATH_TYPES = ['lava', 'spike', 'water', 'fall'];

// Ölüm türü -> ceset görseli. Uçurumdan düşen de sabit platform olur.
export const CORPSE_TEXTURE = {
    spike: 'corpse-spike',
    fall: 'corpse-spike',
    lava: 'corpse-lava',
    water: 'corpse-water'
};

export const CORPSE_FILES = [
    ['corpse-spike', 'assets/sprites/corpse_spike.png'],
    ['corpse-lava', 'assets/sprites/corpse_lava.png'],
    ['corpse-water', 'assets/sprites/corpse_water.png']
];

// ---------------------------------------------------------------------------
// Ağ bağlantısı
//
// src/network.js backend kişisinin dosyası. Dosya henüz yoksa ya da beklenen
// fonksiyonlar eksikse oyun, cesetleri tarayıcının localStorage'ında tutan
// çevrimdışı bir yedekle çalışır. network.js repoya geldiği an kendiliğinden
// gerçek ağa geçilir; bu dosyada bir şey değiştirmek gerekmez.
// ---------------------------------------------------------------------------

const networkModule = Object.values(import.meta.glob('./network.js', { eager: true }))[0];

const LOCAL_DEATHS = 'oluler-koprusu:deaths';
const LOCAL_PROGRESS = 'oluler-koprusu:progress';

function readJSON(key, fallback) {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
}

function writeJSON(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Gizli sekme ya da dolu depolama: sorun değil, sadece kalıcı olmaz.
    }
}

// Çevrimdışı yedek de bölüm bölüm çalışır (network.js ile aynı imzalar: level son parametre).
// Eski kayıtlarda bölüm yok: onlar 1. bölüm sayılır.
function createLocalNetwork() {
    const lvl = n => Math.max(1, Math.floor(Number(n) || 1));
    const levelOf = d => lvl(d.level);
    const deaths = readJSON(LOCAL_DEATHS, []);
    const saved = readJSON(LOCAL_PROGRESS, {});
    const maxX = typeof saved === 'number' ? { 1: saved } : (saved ?? {});
    const deathListeners = new Set();
    const progressListeners = new Set();
    const statsListeners = new Set();
    const listen = (set, cb, level) => {
        const entry = { cb, level: lvl(level) };
        set.add(entry);
        return [entry, () => set.delete(entry)];
    };
    const stats = level => ({
        totalDeaths: deaths.length,
        levelDeaths: deaths.filter(d => levelOf(d) === level).length,
        online: 1,
        highestLevel: 0
    });

    return {
        offline: true,
        initNetwork() {},
        saveDeath(death) {
            const record = { ...death, level: lvl(death.level), t: Date.now() };
            deaths.push(record);
            if (deaths.length > 2000) deaths.splice(0, deaths.length - 2000);
            writeJSON(LOCAL_DEATHS, deaths);
            deathListeners.forEach(e => { if (e.level === record.level) e.cb(record); });
            statsListeners.forEach(e => e.cb(stats(e.level)));
        },
        onDeath(cb, level = 1) {
            const [entry, off] = listen(deathListeners, cb, level);
            deaths.filter(d => levelOf(d) === entry.level).forEach(d => cb(d));
            return off;
        },
        reportProgress(x, level = 1) {
            const l = lvl(level);
            if (x <= (maxX[l] ?? 0)) return;
            maxX[l] = x;
            writeJSON(LOCAL_PROGRESS, maxX);
            progressListeners.forEach(e => { if (e.level === l) e.cb(x); });
        },
        onProgress(cb, level = 1) {
            const [entry, off] = listen(progressListeners, cb, level);
            cb(maxX[entry.level] ?? 0);
            return off;
        },
        onStats(cb, level = 1) {
            const [entry, off] = listen(statsListeners, cb, level);
            cb(stats(entry.level));
            return off;
        },
        reportLevelComplete() {}
    };
}

/** Sadece çevrimdışı modda: bu tarayıcıdaki cesetleri ve ilerlemeyi siler. */
export function clearLocalDeaths() {
    localStorage.removeItem(LOCAL_DEATHS);
    localStorage.removeItem(LOCAL_PROGRESS);
}

const hasApi = m => m && typeof m.saveDeath === 'function' && typeof m.onDeath === 'function';
const backend = hasApi(networkModule) ? networkModule : createLocalNetwork();

if (!hasApi(networkModule)) {
    console.info('[Ölüler Köprüsü] src/network.js yok ya da eksik: cesetler sadece bu tarayıcıda saklanıyor.');
}

// Ağ hatası oyunu asla durdurmasın.
function guard(name) {
    return (...args) => {
        try {
            const result = backend[name]?.(...args);
            if (result && typeof result.catch === 'function') {
                result.catch(err => console.warn(`[network] ${name}`, err));
            }
            return result;
        } catch (err) {
            console.warn(`[network] ${name}`, err);
            return undefined;
        }
    };
}

// ---------------------------------------------------------------------------
// Bölüm: bütün ağ çağrıları o anki bölümün verisiyle yapılır.
// Bölüm değişince (setLevel) açık abonelikler kendiliğinden yeni bölüme taşınır.
// ---------------------------------------------------------------------------

let currentLevel = 1;
const levelResubs = new Set();

function levelAware(name) {
    return cb => {
        let off = guard(name)(cb, currentLevel);
        const resub = () => {
            if (typeof off === 'function') off();
            off = guard(name)(cb, currentLevel);
        };
        levelResubs.add(resub);
        return () => {
            if (typeof off === 'function') off();
            levelResubs.delete(resub);
        };
    };
}

/** Bölüme girmeden önce çağrılır (arayüz: levels/levelgen.js). */
export function setLevel(n) {
    const level = Math.max(1, Math.floor(Number(n) || 1));
    if (level === currentLevel) return;
    currentLevel = level;
    knownDeaths.length = 0;          // önceki bölümün cesetleri unutulur
    levelResubs.forEach(fn => fn());  // ceset, ilerleme ve sayaç abonelikleri yeni bölüme
}

export function getLevel() {
    return currentLevel;
}

export const net = {
    offline: backend.offline === true,
    initNetwork: guard('initNetwork'),
    saveDeath: death => guard('saveDeath')({ ...death, level: currentLevel }),
    onDeath: levelAware('onDeath'),
    reportProgress: x => guard('reportProgress')(x, currentLevel),
    onProgress: levelAware('onProgress'),
    onStats: levelAware('onStats'),
    reportLevelComplete: level => guard('reportLevelComplete')(level ?? currentLevel)
};

// ---------------------------------------------------------------------------
// Ölüm akışı
//
// onDeath'e oyun boyunca tek bir kez abone olunur; sahne yeniden başlasa bile
// aynı ceset iki kez gelmez. Sahneler subscribeDeaths ile bu akışa bağlanır.
// ---------------------------------------------------------------------------

const knownDeaths = [];
const deathListeners = new Set();
let feedStarted = false;

function normalizeDeath(raw) {
    if (!raw) return null;
    const x = Number(raw.x);
    const y = Number(raw.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return {
        x,
        y,
        type: DEATH_TYPES.includes(raw.type) ? raw.type : 'spike',
        name: [...String(raw.name ?? '???')].slice(0, 3).join(''),
        emoji: [...String(raw.emoji ?? '💀')].slice(0, 8).join(''),
        t: Number(raw.t) || 0
    };
}

/** fn(death) önce eski cesetlerin hepsi için, sonra her yeni ceset için çağrılır. Aboneliği bırakan fonksiyonu döndürür. */
export function subscribeDeaths(fn) {
    if (!feedStarted) {
        feedStarted = true;
        net.onDeath(raw => {
            const death = normalizeDeath(raw);
            if (!death) return;
            knownDeaths.push(death);
            deathListeners.forEach(listener => listener(death));
        });
    }
    knownDeaths.slice().forEach(fn);
    deathListeners.add(fn);
    return () => deathListeners.delete(fn);
}

/** Bölüm değişince çağrılır: önceki bölümün cesetleri yeni bölüme taşınmasın. */
export function resetDeathFeed() {
    knownDeaths.length = 0;
}

const deathKey = d => `${Math.round(d.x)}|${Math.round(d.y)}|${d.type}`;

// ---------------------------------------------------------------------------
// Geçici görseller: sprites/corpse_*.png gelene kadar kod çizer.
// ---------------------------------------------------------------------------

function canvasTexture(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h);
    draw(tex.context);
    tex.refresh();
}

export function ensureCorpseTextures(scene) {
    canvasTexture(scene, 'corpse-spike', TILE, TILE, ctx => {
        ctx.fillStyle = '#a98bff';
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = '#3b2a6b';
        ctx.fillRect(2, 2, 28, 28);
        ctx.fillStyle = '#4e3a8c';
        ctx.fillRect(2, 2, 28, 4);
        ctx.fillStyle = '#271a4d';
        ctx.fillRect(2, 26, 28, 4);
        ctx.fillStyle = '#a98bff';
        [[4, 8], [26, 8], [4, 22], [26, 22]].forEach(([x, y]) => ctx.fillRect(x, y, 2, 2));
    });

    canvasTexture(scene, 'corpse-lava', TILE, TILE, ctx => {
        ctx.fillStyle = '#e8ffff';
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = 'rgba(126, 232, 255, 0.92)';
        ctx.fillRect(2, 2, 28, 28);
        ctx.fillStyle = '#4fb8e0';
        ctx.fillRect(2, 24, 28, 6);
        ctx.fillStyle = '#ffffff';
        for (let i = 0; i < 8; i++) ctx.fillRect(6 + i * 2, 18 - i * 2, 2, 2);
        for (let i = 0; i < 4; i++) ctx.fillRect(18 + i * 2, 12 - i * 2, 2, 2);
    });

    canvasTexture(scene, 'corpse-water', TILE, TILE, ctx => {
        for (let i = 0; i < 3; i++) {
            const y = 2 + i * 10;
            ctx.fillStyle = '#5a2f0c';
            ctx.fillRect(0, y, 32, 9);
            ctx.fillStyle = '#c47a35';
            ctx.fillRect(1, y + 1, 30, 6);
            ctx.fillStyle = '#e3a15a';
            ctx.fillRect(1, y + 1, 30, 2);
        }
        ctx.fillStyle = '#f1d08a';
        ctx.fillRect(6, 1, 3, 30);
        ctx.fillRect(23, 1, 3, 30);
    });
}

// ---------------------------------------------------------------------------
// Cesetler: her ceset ızgarada bir kareyi doldurur ve sabit bir fizik
// gövdesidir. Kare dolunca oradaki tehlike (diken, lav, su, uçurum) artık
// kimseyi öldürmez; ceset köprünün bir taşı olur.
// ---------------------------------------------------------------------------

const NAME_COLOR = { spike: '#ffffff', fall: '#ffffff', lava: '#0d0221', water: '#fff3c4' };
const NAME_STROKE = { spike: '#0d0221', fall: '#0d0221', lava: '#e8ffff', water: '#3a1d05' };

export class CorpseManager {
    constructor(scene, map) {
        this.scene = scene;
        this.map = map;
        this.group = scene.physics.add.staticGroup();
        this.cells = new Map();
        this.pendingMine = new Map();
        this.cullTick = 0;
    }

    isFilled(col, row) {
        return this.cells.has(`${col},${row}`);
    }

    /** Kendi ölümümüz ağdan geri geldiğinde ikinci kez çizilmesin diye işaretlenir. */
    markMine(death) {
        const key = deathKey(death);
        this.pendingMine.set(key, (this.pendingMine.get(key) ?? 0) + 1);
    }

    consumeMine(death) {
        const key = deathKey(death);
        const n = this.pendingMine.get(key);
        if (!n) return false;
        if (n === 1) this.pendingMine.delete(key);
        else this.pendingMine.set(key, n - 1);
        return true;
    }

    /** Kare doluysa (aynı anda iki kişi aynı yerde öldüyse) bir üstteki boş kare. */
    freeCell(col, row) {
        col = Phaser.Math.Clamp(col, 0, this.map.width - 1);
        row = Phaser.Math.Clamp(row, 0, this.map.height - 1);
        while (row > 0 && this.isFilled(col, row)) row--;
        return { col, row };
    }

    add(death, { isMine = false, fresh = false } = {}) {
        const { col, row } = this.freeCell(Math.floor(death.x / TILE), Math.floor(death.y / TILE));
        const x = col * TILE + TILE / 2;
        const y = row * TILE + TILE / 2;
        const scene = this.scene;

        // Ölen karakterin taşa/obsidyene/buza dönüşmüş hali (arayüz: fx/corpseArt.js); olmazsa eski görsel
        const texture = corpseTexture(scene, death, isMine) ?? CORPSE_TEXTURE[death.type] ?? 'corpse-spike';
        const sprite = this.group.create(x, y, texture);
        sprite.setDisplaySize(TILE, TILE).setDepth(5);
        sprite.refreshBody();
        sprite.corpseType = death.type;
        sprite.isMine = isMine;
        sprite.cell = { col, row };

        const name = scene.add.text(x, y - 13, death.name, {
            fontFamily: '"Press Start 2P", monospace',
            fontSize: '8px',
            color: NAME_COLOR[death.type],
            stroke: NAME_STROKE[death.type],
            strokeThickness: 2
        }).setOrigin(0.5, 0.5).setDepth(6);

        const emoji = scene.add.text(x, y + 5, death.emoji, {
            fontSize: '13px',
            padding: { top: 2, bottom: 2 }
        }).setOrigin(0.5, 0.5).setDepth(6);

        sprite.labels = [name, emoji];
        this.cells.set(`${col},${row}`, sprite);

        if (death.type === 'water') {
            scene.tweens.add({
                targets: [sprite, name, emoji],
                y: '+=2',
                duration: 900,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut',
                delay: (col * 137) % 900
            });
        }

        if (fresh) {
            const base = sprite.scaleX;
            sprite.setScale(base * 1.35);
            scene.tweens.add({ targets: sprite, scale: base, duration: 260, ease: 'Back.easeOut' });
            [name, emoji].forEach(label => {
                label.setAlpha(0);
                scene.tweens.add({ targets: label, alpha: 1, duration: 300, delay: 150 });
            });
        }

        return sprite;
    }

    /** Ekran dışındaki cesetleri gizler; binlerce ceset olsa da çizim hafif kalır. */
    update(camera) {
        if (++this.cullTick % 6 !== 0) return;
        const view = camera.worldView;
        const minX = view.x - TILE * 2;
        const maxX = view.right + TILE * 2;
        this.group.getChildren().forEach(corpse => {
            const visible = corpse.x > minX && corpse.x < maxX;
            if (corpse.visible === visible) return;
            corpse.setVisible(visible);
            corpse.labels.forEach(label => label.setVisible(visible));
        });
    }
}
