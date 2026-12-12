import * as network from './network.js';

const KEY = 'olk-cleared';   // bu tarayıcıda bitirilen en yüksek bölüm
let globalMax = 0;           // dünyada bitirilen en yüksek bölüm (Firebase: stats/highestLevel)

export function getPersonalCleared() {
    try { return Number(localStorage.getItem(KEY)) || 0; } catch (e) { return 0; }
}

// Açık olan en yüksek bölüm: sen ya da dünyada biri bir öncekini bitirdiyse açık
export function getUnlocked() {
    return Math.max(getPersonalCleared(), globalMax) + 1;
}

export function markCleared(level) {
    if (level > getPersonalCleared()) {
        try { localStorage.setItem(KEY, String(level)); } catch (e) { }
    }
    // Dünyaya da bildir (Ecem'in network.js'i)
    try { network.reportLevelComplete?.(level); } catch (e) { }
}

// Dünyadaki rekor değişince haber verir
export function watchGlobalCleared(callback) {
    if (typeof network.onStats !== 'function') return () => { };
    try {
        const off = network.onStats(s => {
            const n = Number(s?.highestLevel) || 0;
            if (n === globalMax) return;
            globalMax = n;
            callback?.(getUnlocked());
        });
        return typeof off === 'function' ? off : () => { };
    } catch (e) {
        return () => { };
    }
}
