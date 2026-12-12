import * as network from './network.js';

const KEY = 'olk-cleared';   // bu tarayıcıda bitirilen en yüksek bölüm
let globalMax = 0;           // dünyada bitirilen en yüksek bölüm (Ecem ekleyince gelir)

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
    // Ecem'in fonksiyonu varsa dünyaya da bildir
    try { network.reportCleared?.(level); } catch (e) { }
}

// Dünyadaki rekor değişince haber verir (Ecem'in onMaxCleared'ı yoksa sessizce bekler)
export function watchGlobalCleared(callback) {
    if (typeof network.onMaxCleared !== 'function') return () => { };
    try {
        const off = network.onMaxCleared(n => {
            globalMax = Number(n) || 0;
            callback?.(getUnlocked());
        });
        return typeof off === 'function' ? off : () => { };
    } catch (e) {
        return () => { };
    }
}