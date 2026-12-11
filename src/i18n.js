const SUPPORTED = ['tr', 'en'];
let strings = {};
let current = 'en';

// Menü sahnesinin preload'unda çağrılır: bütün dil dosyalarını yükler
export function preloadLangs(scene) {
    SUPPORTED.forEach(l => scene.load.json(`lang-${l}`, `assets/lang/${l}.json`));
}

// Kayıtlı dil > telefonun dili > İngilizce
export function detectLang() {
    let saved = null;
    try { saved = localStorage.getItem('lang'); } catch (e) { }
    if (saved && SUPPORTED.includes(saved)) return saved;
    const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return SUPPORTED.includes(nav) ? nav : 'en';
}

export function setLang(scene, lang) {
    strings = scene.cache.json.get(`lang-${lang}`) || {};
    current = lang;
    scene.registry.set('lang', lang);
    try { localStorage.setItem('lang', lang); } catch (e) { }
}

export function getLang() { return current; }

// t('bridge', { n: 48213 }) → "Cesedin artık 48.213 kişi için bir köprü."
export function t(key, vars = {}) {
    let s = strings[key] ?? key;
    for (const [k, v] of Object.entries(vars)) {
        const value = typeof v === 'number' ? new Intl.NumberFormat(current).format(v) : v;
        s = s.replace(`{${k}}`, value);
    }
    return s;
}