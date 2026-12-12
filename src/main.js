import Phaser from 'phaser';
import { net } from './corpse.js';

// Ses sistemi (backend/ses: src/audio.js). Dosya henüz bu dalda yoksa oyun sessiz açılır,
// derleme bozulmaz; geldiği an kendiliğinden devreye girer.
const audio = Object.values(import.meta.glob('./audio.js', { eager: true }))[0];

// Sahneler src/scenes/ klasöründen kendiliğinden toplanır: Azra'nın MenuScene.js ve

// bu dosyayı değiştirmek gerekmez. Listede ilk sıradaki sahne açılışta başlar.
//
// Adres sonuna eklenebilenler:
//   ?harita  -> canlı harita (LiveMap) ile aç
//   ?oyun    -> menüyü atlayıp doğrudan bölüme gir (geliştirirken pratik)
//   ?karakter -> doğrudan karakter tasarlama ekranı
//   ?magaza  -> doğrudan mağaza
//   ?debug   -> fizik gövdelerini göster
const params = new URLSearchParams(window.location.search);

const ORDER = params.has('harita')
    ? ['LiveMapScene', 'MenuScene', 'CharacterScene', 'GameScene', 'GameOverScene']
    : params.has('oyun')
        ? ['GameScene', 'GameOverScene', 'MenuScene', 'CharacterScene', 'LiveMapScene']
        : params.has('magaza')
            ? ['ShopScene', 'CharacterScene', 'GameScene', 'GameOverScene', 'MenuScene', 'LiveMapScene']
        : params.has('karakter')
            ? ['CharacterScene', 'GameScene', 'GameOverScene', 'MenuScene', 'LiveMapScene']
            : ['MenuScene', 'CharacterScene', 'GameScene', 'GameOverScene', 'LiveMapScene'];

const rank = name => {
    const i = ORDER.indexOf(name);
    return i === -1 ? ORDER.length : i;
};

const scenes = Object.entries(import.meta.glob('./scenes/*Scene.js', { eager: true }))
    .map(([path, mod]) => ({ name: path.split('/').pop().replace('.js', ''), scene: mod.default }))
    .filter(entry => typeof entry.scene === 'function')
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map(entry => entry.scene);


import CRTScene from './fx/CRTScene.js';

const config = {
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#0d0221',
    pixelArt: true,
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: 960,
        height: 540
    },
    physics: { default: 'arcade', arcade: { gravity: { y: 900 }, debug: params.has('debug') } },
    input: { activePointers: 3 },
    dom: { createContainer: true },
    scene: [...scenes, CRTScene]
};

net.initNetwork();

// Press Start 2P yüklenmeden yazı çizilirse yedek font kalıcı olur: kısa bir süre bekle.
// Google Fonts Türkçe harfleri ayrı bir parçada (latin-ext) yollar; örnek metin onu da yükletir,
// yoksa İ, Ş, Ğ yedek fontla çizilir.
const fontReady = document.fonts?.load('16px "Press Start 2P"', 'AÇĞİÖŞÜçğıöşü') ?? Promise.resolve();
const timeout = new Promise(resolve => setTimeout(resolve, 1500));
Promise.race([fontReady, timeout])
    .catch(() => {})
    .then(() => {
        const game = new Phaser.Game(config);
        audio?.initAudio?.(game);   // zıplama / ölüm sesleri, müzik
        // Geliştirirken Console'dan erişmek için: __game.scene.getScene('Game')
        if (import.meta.env.DEV) window.__game = game;
    });
