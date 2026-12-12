/**
 * Coinlerin yeri: haritanın şekline bakılarak her bölümde aynı yere konur
 * (hem elle yapılan 1. bölüm hem üretilen bölümler). Rastgelelik yok.
 *
 *   uzun yürüyüş yolu       ortasına 3'lü sıra
 *   platform, duvar tepesi  üstüne 1-2 coin
 *   kısa boşluk (2-5 kare)  üstünden zıplama yayı (3 coin): zıplayan toplar
 *   sarkıt                  tam altına 1 coin (riskli)
 *   zıplatan kristal        uçuş yoluna 2 coin
 */
const T = 32;
const COIN_H = 20;          // coinin merkezi zeminden bu kadar yukarıda (yürürken alınır)
const MIN_GAP = 22;         // iki coin arası en az (px)

/**
 * @param layer   Phaser tilemap katmanı (çöken taşlar henüz ayrılmamış olmalı)
 * @param objects "objects" katmanındaki nesneler
 * @param goal    bitiş dikdörtgeni (Phaser.Geom.Rectangle)
 * @returns {{x: number, y: number}[]} coin merkezleri (px)
 */
export function planCoins(layer, objects, goal) {
    const W = layer.layer.width;
    const H = layer.layer.height;
    const props = (x, y) => (x < 0 || x >= W || y < 0 || y >= H ? null : layer.getTileAt(x, y)?.properties ?? null);
    const solid = (x, y) => { const p = props(x, y); return !!(p && (p.solid || p.crumble)); };
    const hazard = (x, y) => !!props(x, y)?.hazard;
    const open = (x, y) => y < 0 || (!solid(x, y) && !hazard(x, y));
    const standable = (x, y) => solid(x, y) && open(x, y - 1) && open(x, y - 2);

    // Satır satır üstünde durulabilen yerler
    const runs = [];
    const rowCount = new Map();
    for (let y = 1; y < H; y++) {
        for (let x = 0; x < W; x++) {
            if (!standable(x, y)) continue;
            let b = x;
            while (b + 1 < W && standable(b + 1, y)) b++;
            runs.push({ a: x, b, y });
            rowCount.set(y, (rowCount.get(y) ?? 0) + (b - x + 1));
            x = b;
        }
    }
    const groundRow = [...rowCount.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] ?? H - 4;

    const goalA = goal ? Math.floor(goal.x / T) - 2 : W;
    const coins = [];
    const add = (x, y) => {
        const col = Math.floor(x / T);
        const row = Math.floor(y / T);
        if (!open(col, row)) return;
        if (coins.some(c => Math.abs(c.x - x) < MIN_GAP && Math.abs(c.y - y) < MIN_GAP)) return;
        coins.push({ x, y });
    };
    const named = name => objects.filter(o => o.name === name);
    const nearObject = col => objects.some(o => ['checkpoint', 'bouncer'].includes(o.name) && Math.abs(Math.floor(o.x / T) - col) <= 1);

    // 1) Yürüyüş yolları ve yüksek yerler
    for (const { a, b, y } of runs) {
        if (a < 6 || b >= goalA) continue;
        const len = b - a + 1;
        const top = y * T - COIN_H;
        if (len >= 5) {
            const mid = Math.floor((a + b) / 2);
            for (const c of [mid - 1, mid, mid + 1]) if (!nearObject(c)) add(c * T + T / 2, top);
        } else if (y < groundRow) {
            const cols = len >= 2 ? [a + Math.floor(len / 2) - 1, a + Math.floor(len / 2)] : [a];
            for (const c of cols) add(c * T + T / 2, top);
        }
    }

    // 2) Kısa boşlukların üstünden zıplama yayı (zemin hizasında)
    const ground = runs.filter(r => r.y === groundRow).sort((p, q) => p.a - q.a);
    for (let i = 1; i < ground.length; i++) {
        const from = ground[i - 1].b + 1;
        const to = ground[i].a - 1;
        const gap = to - from + 1;
        if (gap < 2 || gap > 5 || from < 6 || to >= goalA) continue;
        let clear = true;
        for (let x = from - 1; x <= to + 1 && clear; x++) for (let y = groundRow - 5; y < groundRow; y++) if (solid(x, y)) clear = false;
        if (!clear) continue;
        const cx = ((from + to + 1) / 2) * T;
        const base = groundRow * T;
        add(cx - 48, base - 106);
        add(cx, base - 130);
        add(cx + 48, base - 106);
    }

    // 3) Sarkıtların tam altı
    for (const s of named('stalactite')) {
        const col = Math.floor(s.x / T);
        for (let y = Math.floor(s.y / T) + 2; y < H; y++) {
            if (standable(col, y)) { add(s.x, y * T - COIN_H); break; }
            if (solid(col, y) || hazard(col, y)) break;
        }
    }

    // 4) Zıplatan kristalin uçuş yolu
    for (const b of named('bouncer')) {
        add(b.x + 64, b.y - 200);
        add(b.x + 144, b.y - 265);
    }

    return coins.sort((p, q) => p.x - q.x);
}
