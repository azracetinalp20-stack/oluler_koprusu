import Phaser from 'phaser';
import { PX, makeGameBackground, makeMenuBackground } from './backgrounds.js';
import { getTheme } from '../levels/themes.js';

const LINEAR = Phaser.Textures.FilterMode.LINEAR;

// ---------- DOKULAR ----------

// 4 farklı düzensiz duman bulutu
function ensureSmokeTexture(scene) {
    if (scene.textures.exists('smoke')) return;
    const size = 128;
    const tex = scene.textures.createCanvas('smoke', size * 4, size);
    const ctx = tex.getContext();
    for (let v = 0; v < 4; v++) {
        const ox = v * size;
        for (let i = 0; i < 10; i++) {
            const x = ox + size / 2 + (Math.random() - 0.5) * size * 0.45;
            const y = size / 2 + (Math.random() - 0.5) * size * 0.45;
            const r = size * (0.15 + Math.random() * 0.22);
            const g = ctx.createRadialGradient(x, y, 0, x, y, r);
            g.addColorStop(0, 'rgba(255,255,255,0.20)');
            g.addColorStop(0.55, 'rgba(255,255,255,0.08)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(ox, 0, size, size);
        }
        tex.add(String(v), 0, ox, 0, size, size);
    }
    const img = ctx.getImageData(0, 0, size * 4, size);
    for (let p = 3; p < img.data.length; p += 4) img.data[p] *= 0.7 + Math.random() * 0.3;
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter(LINEAR);
}

// Yumuşak nokta: toz, kıvılcım, ışık
function ensureDotTexture(scene) {
    if (scene.textures.exists('soft-dot')) return;
    const tex = scene.textures.createCanvas('soft-dot', 64, 64);
    const ctx = tex.getContext();
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    tex.refresh();
    tex.setFilter(LINEAR);
}

const SMOKE_FRAMES = ['0', '1', '2', '3'];

// ---------- ÖLÜM EFEKTİ ----------
export function deathSmoke(scene, x, y, type = 'spike') {
    ensureSmokeTexture(scene);
    ensureDotTexture(scene);
    const emitters = [];

    const flashColor = type === 'lava' ? 0xff7a2a : 0xffe2b0;
    const flash = scene.add.image(x, y, 'soft-dot')
        .setTint(flashColor).setBlendMode('ADD').setScale(4).setAlpha(0.9).setDepth(60);
    scene.tweens.add({ targets: flash, alpha: 0, scale: 7, duration: 450, onComplete: () => flash.destroy() });

    const core = scene.add.particles(x, y, 'smoke', {
        frame: SMOKE_FRAMES, emitting: false,
        speed: { min: 30, max: 130 }, angle: { min: 0, max: 360 },
        scale: { start: 0.35, end: 1.4 }, alpha: { start: 0.85, end: 0 },
        tint: [0x1e1b19, 0x2b2724, 0x3a3531], rotate: { min: 0, max: 360 },
        lifespan: { min: 900, max: 1500 }, accelerationY: -50
    }).setDepth(55);
    core.explode(16);
    emitters.push(core);

    const wisps = scene.add.particles(x, y, 'smoke', {
        frame: SMOKE_FRAMES,
        speedX: { min: -25, max: 25 }, speedY: { min: -80, max: -25 },
        scale: { start: 0.4, end: 2.4 }, alpha: { start: 0.5, end: 0 },
        tint: [0x5f5a55, 0x77716a, 0x8f877e], rotate: { min: 0, max: 360 },
        lifespan: { min: 1800, max: 3000 }, frequency: 35, quantity: 2
    }).setDepth(54);
    emitters.push(wisps);
    scene.time.delayedCall(900, () => wisps.stop());

    const isLava = type === 'lava';
    const sparks = scene.add.particles(x, y, 'soft-dot', {
        emitting: false,
        speed: { min: 40, max: isLava ? 220 : 120 }, angle: { min: 200, max: 340 },
        scale: { start: isLava ? 0.18 : 0.1, end: 0 }, alpha: { start: 1, end: 0 },
        tint: isLava ? [0xffa040, 0xff6a1a, 0xffd27a] : [0xcfc6b8, 0xa89f92],
        blendMode: isLava ? 'ADD' : 'NORMAL',
        gravityY: isLava ? 120 : -20, lifespan: { min: 900, max: 2200 }
    }).setDepth(56);
    sparks.explode(isLava ? 40 : 24);
    emitters.push(sparks);

    scene.time.delayedCall(3500, () => emitters.forEach(e => e.destroy()));
}

// Oyun sahnesine bir kere bağlanır: her ölümde duman otomatik çıkar
export function installDeathEffects(scene) {
    const onDeath = ({ x, y, type }) => {
        deathSmoke(scene, x, y, type);
        try { navigator.vibrate?.(type === 'lava' ? [80, 40, 120] : 150); } catch (e) { }   // telefonda titreşim
    };
    scene.game.events.on('player-died', onDeath);
    scene.events.once('shutdown', () => scene.game.events.off('player-died', onDeath));
}

// ---------- ATMOSFER ----------
// mode: 'game' (oyun ekranı, parallax) | 'menu' (giriş ekranı)
// level: bölüm numarası; arka plan, kor ve sis renkleri o bölümün temasından gelir
export function addAtmosphere(scene, mode = 'game', level = 1) {
    const theme = getTheme(level);
    ensureSmokeTexture(scene);
    ensureDotTexture(scene);
    const { width, height } = scene.scale;
    const cam = scene.cameras.main;

    if (mode === 'menu') {
        makeMenuBackground(scene);
        scene.add.image(0, 0, 'bg-menu').setOrigin(0).setScale(PX)
            .setScrollFactor(0).setDepth(-100);
    } else {
        const keys = makeGameBackground(scene, theme);
        scene.add.image(0, 0, keys.sky).setOrigin(0).setScale(PX)
            .setScrollFactor(0).setDepth(-100);

        const lw = width / PX, lh = height / PX;   // mantıksal (küçük) boyut
        const far = scene.add.tileSprite(0, 0, lw, lh, keys.far)
            .setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(-90);
        const near = scene.add.tileSprite(0, 0, lw, lh, keys.near)
            .setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(-80);
        const ceil = scene.add.tileSprite(0, 0, lw, 40, keys.ceiling)
            .setOrigin(0).setScale(PX).setScrollFactor(0).setDepth(-70);

        // Parallax: uzak katman yavaş, yakın katman ve tavan daha hızlı kayar
        const onUpdate = () => {
            far.tilePositionX = (cam.scrollX * 0.1) / PX;
            near.tilePositionX = (cam.scrollX * 0.3) / PX;
            ceil.tilePositionX = (cam.scrollX * 0.5) / PX;
        };
        scene.events.on('update', onUpdate);
        scene.events.once('shutdown', () => scene.events.off('update', onUpdate));
    }

    // Yükselen sıcak kor zerreleri (gün batımı havası)
    scene.add.particles(0, 0, 'soft-dot', {
        x: { min: 0, max: width },
        y: { min: height * 0.3, max: height },
        speedX: { min: -6, max: 10 },
        speedY: { min: -18, max: -4 },
        scale: { min: 0.03, max: 0.08 },
        alpha: { start: 0, end: 0.9, ease: 'Sine.easeInOut', yoyo: true },
        tint: mode === 'menu' ? [0xffcf8a, 0xffb366, 0xff8a3d] : theme.embers,
        blendMode: 'ADD',
        lifespan: { min: 4000, max: 8000 },
        frequency: 110
    }).setScrollFactor(0).setDepth(-60);

    // Yerde ince, sıcak renkli sis
    scene.add.particles(0, 0, 'smoke', {
        frame: SMOKE_FRAMES,
        x: { min: -100, max: width },
        y: { min: height * 0.7, max: height + 40 },
        speedX: { min: 6, max: 16 },
        scale: { start: 2.5, end: 4.5 },
        alpha: { start: 0, end: 0.12, yoyo: true },
        tint: mode === 'menu' ? [0xc77a4a, 0x9a5a3a] : theme.fog,
        rotate: { min: 0, max: 360 },
        lifespan: 9000,
        frequency: 400
    }).setScrollFactor(0).setDepth(-55);
}

// Eski isimle çağıran yerler bozulmasın diye
export const addFog = addAtmosphere;