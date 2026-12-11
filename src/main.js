import Phaser from 'phaser';
import { net } from './corpse.js';

// Sahneler src/scenes/ klasöründen kendiliğinden toplanır: Azra'nın MenuScene.js ve
// GameOverScene.js'i, backend'in LiveMapScene.js'i klasöre geldiği an oyuna girer,
// bu dosyayı değiştirmek gerekmez. Listede ilk sıradaki sahne açılışta başlar.
//
// Adres sonuna eklenebilenler:
//   ?harita  -> canlı harita (LiveMap) ile aç
//   ?oyun    -> menüyü atlayıp doğrudan bölüme gir (geliştirirken pratik)
//   ?debug   -> fizik gövdelerini göster
const params = new URLSearchParams(window.location.search);

const ORDER = params.has('harita')
    ? ['LiveMapScene', 'MenuScene', 'GameScene', 'GameOverScene']
    : params.has('oyun')
        ? ['GameScene', 'GameOverScene', 'MenuScene', 'LiveMapScene']
        : ['MenuScene', 'GameScene', 'GameOverScene', 'LiveMapScene'];

const rank = name => {
    const i = ORDER.indexOf(name);
    return i === -1 ? ORDER.length : i;
};

const scenes = Object.entries(import.meta.glob('./scenes/*Scene.js', { eager: true }))
    .map(([path, mod]) => ({ name: path.split('/').pop().replace('.js', ''), scene: mod.default }))
    .filter(entry => typeof entry.scene === 'function')
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map(entry => entry.scene);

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
    scene: scenes
};

net.initNetwork();

// Press Start 2P yüklenmeden yazı çizilirse yedek font kalıcı olur: kısa bir süre bekle.
const fontReady = document.fonts?.load('16px "Press Start 2P"') ?? Promise.resolve();
const timeout = new Promise(resolve => setTimeout(resolve, 1500));
Promise.race([fontReady, timeout])
    .catch(() => {})
    .then(() => {
        const game = new Phaser.Game(config);
        // Geliştirirken Console'dan erişmek için: __game.scene.getScene('Game')
        if (import.meta.env.DEV) window.__game = game;
    });
