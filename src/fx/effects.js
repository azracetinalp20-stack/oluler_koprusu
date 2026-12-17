import Phaser from 'phaser';
import { PX, makeGameBackground, makeMenuBackground } from './backgrounds.js';
import { getTheme } from '../levels/themes.js';
import { getLang } from '../i18n.js';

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

// Baloncuk: şeffaf mavi iç, beyaz kenar, küçük parlama
function ensureBubbleTexture(scene) {
    if (scene.textures.exists('bubble')) return;
    const tex = scene.textures.createCanvas('bubble', 32, 32);
    const ctx = tex.getContext();
    ctx.fillStyle = 'rgba(160, 220, 255, 0.18)';
    ctx.beginPath(); ctx.arc(16, 16, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(230, 248, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(16, 16, 13, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath(); ctx.arc(11, 10, 3, 0, Math.PI * 2); ctx.fill();
    tex.refresh();
    tex.setFilter(LINEAR);
}

// Dikende ölüm: piksel tarzı kan sıçraması, yere düşen damlalar ve birkaç saniyelik lekeler
function spikeBlood(scene, x, y) {
    ensureDotTexture(scene);

    // Kısa kırmızı parlama
    const flash = scene.add.image(x, y, 'soft-dot')
        .setTint(0xff2a2a).setBlendMode('ADD').setScale(3).setAlpha(0.7).setDepth(60);
    scene.tweens.add({ targets: flash, alpha: 0, scale: 5, duration: 300, onComplete: () => flash.destroy() });

    // Yukarı fışkırıp yerçekimiyle düşen damlalar
    const spray = scene.add.particles(x, y - 4, 'soft-dot', {
        emitting: false,
        speed: { min: 90, max: 260 }, angle: { min: 200, max: 340 },
        scale: { start: 0.14, end: 0.06 }, alpha: { start: 1, end: 0.6 },
        tint: [0xb3121f, 0x8a0d18, 0xd41f2c, 0x5e0810],
        gravityY: 900, lifespan: { min: 500, max: 900 }
    }).setDepth(57);
    spray.explode(36);

    // Hafif bir toz bulutu (dikenlerin arasından)
    ensureSmokeTexture(scene);
    const dust = scene.add.particles(x, y, 'smoke', {
        frame: SMOKE_FRAMES, emitting: false,
        speed: { min: 10, max: 50 }, angle: { min: 200, max: 340 },
        scale: { start: 0.3, end: 0.9 }, alpha: { start: 0.35, end: 0 },
        tint: [0x5f5a55, 0x77716a], lifespan: { min: 700, max: 1100 }
    }).setDepth(54);
    dust.explode(6);

    // Yerde kalan küçük kan lekeleri: birkaç saniye sonra solar
    const g = scene.add.graphics().setDepth(4);
    for (let i = 0; i < 6; i++) {
        const sx = x + Phaser.Math.Between(-22, 22);
        const w = Phaser.Math.Between(3, 7);
        g.fillStyle(i % 2 ? 0x8a0d18 : 0xb3121f, 0.9);
        g.fillRect(Math.round(sx), Math.round(y + 10 + Phaser.Math.Between(0, 4)), w, 2);
    }
    scene.tweens.add({ targets: g, alpha: 0, delay: 2500, duration: 1500, onComplete: () => g.destroy() });

    scene.time.delayedCall(2000, () => [spray, dust].forEach(e => e.destroy()));
}

// Suda ölüm: duman yerine yükselen baloncuklar ve sıçrayan su damlaları
function drownBubbles(scene, x, y) {
    ensureBubbleTexture(scene);
    ensureDotTexture(scene);

    // Önce bir kerede büyük bir baloncuk kümesi
    const burst = scene.add.particles(x, y, 'bubble', {
        emitting: false,
        speedX: { min: -50, max: 50 }, speedY: { min: -140, max: -50 },
        scale: { min: 0.2, max: 0.55 }, alpha: { start: 1, end: 0 },
        accelerationY: -60, lifespan: { min: 900, max: 1600 }
    }).setDepth(56);
    burst.explode(14);

    // Sonra bir süre yukarı süzülen küçük baloncuklar (sağa sola salınarak)
    const stream = scene.add.particles(x, y, 'bubble', {
        x: { min: -10, max: 10 },
        speedX: { min: -18, max: 18 }, speedY: { min: -70, max: -35 },
        scale: { start: 0.12, end: 0.3 }, alpha: { start: 0.9, end: 0 },
        lifespan: { min: 1400, max: 2400 }, frequency: 70, quantity: 1
    }).setDepth(56);
    scene.time.delayedCall(1300, () => stream.stop());

    // Sıçrayan su damlaları
    const splash = scene.add.particles(x, y - 6, 'soft-dot', {
        emitting: false,
        speed: { min: 80, max: 200 }, angle: { min: 220, max: 320 },
        scale: { start: 0.1, end: 0 }, alpha: { start: 1, end: 0 },
        tint: [0xbfe9ff, 0x7fc4ff, 0xffffff], gravityY: 500,
        lifespan: { min: 500, max: 900 }
    }).setDepth(57);
    splash.explode(20);

    scene.time.delayedCall(4000, () => [burst, stream, splash].forEach(e => e.destroy()));
}

// ---------- ÖLÜM EFEKTİ ----------
export function deathSmoke(scene, x, y, type = 'spike') {
    if (type === 'water') return drownBubbles(scene, x, y);   // suda: duman yerine baloncuk
    if (type === 'spike') return spikeBlood(scene, x, y);     // dikende: kan sıçraması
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

    installMovementDust(scene);
    installCarriers(scene);
}

// ---------- HAREKET TOZU: koşarken ayaklardan, yere inerken iki yana, zıplarken püf
function installMovementDust(scene) {
    ensureDotTexture(scene);
    const dust = scene.add.particles(0, 0, 'soft-dot', {
        emitting: false,
        speedX: { min: -40, max: 40 }, speedY: { min: -50, max: -10 },
        scale: { start: 0.09, end: 0.02 }, alpha: { start: 0.55, end: 0 },
        tint: [0xc8b8a0, 0xa08c74, 0xe8dcc8],
        gravityY: 60, lifespan: { min: 300, max: 550 }
    }).setDepth(9);

    let wasOnGround = true, lastFallSpeed = 0, nextStep = 0;
    const onGround = b => b.blocked.down || b.touching.down;

    const onUpdate = time => {
        const p = scene.player;
        if (!p?.body || p.dead || p.inWater) return;
        const b = p.body;
        const grounded = onGround(b);
        // Yere iniş: hızlı düşüyorduysa iki yana toz bulutu
        if (grounded && !wasOnGround && lastFallSpeed > 260) {
            dust.explode(Math.min(14, Math.round(lastFallSpeed / 40)), p.x, b.bottom);
        }
        // Koşarken adım tozu
        if (grounded && Math.abs(b.velocity.x) > 120 && time > nextStep) {
            nextStep = time + 90;
            dust.explode(1, p.x - Math.sign(b.velocity.x) * 6, b.bottom);
        }
        if (!grounded) lastFallSpeed = Math.max(0, b.velocity.y);
        wasOnGround = grounded;
    };
    const onJump = ({ x, y } = {}) => dust.explode(6, x, y);

    scene.events.on('update', onUpdate);
    scene.game.events.on('player-jump', onJump);
    scene.events.once('shutdown', () => {
        scene.events.off('update', onUpdate);
        scene.game.events.off('player-jump', onJump);
    });
}

// ---------- SENİ TAŞIYANLAR: başkasının cesedine basınca "🙏 İSİM", bölüm sonunda liste
function installCarriers(scene) {
    const T = 32;
    const carriers = [];               // bu bölümde üstüne basılan cesetlerin sahipleri
    const thanked = new Set();         // aynı cesede ikinci kez teşekkür yok
    scene.registry.set('carriers', carriers);
    const me = () => [...String(scene.registry.get('playerName') ?? '')].slice(0, 3).join('').toUpperCase();

    const onUpdate = () => {
        const p = scene.player;
        const cells = scene.corpses?.cells;
        if (!p?.body || p.dead || !cells) return;
        const b = p.body;
        if (!(b.blocked.down || b.touching.down)) return;
        const col = Math.floor(p.x / T), row = Math.floor((b.bottom + 2) / T);
        const corpse = cells.get(`${col},${row}`);
        if (!corpse || corpse.isMine || thanked.has(corpse)) return;
        thanked.add(corpse);
        const name = corpse.labels?.[0]?.text;
        if (!name || name === me()) return;
        if (!carriers.includes(name)) carriers.push(name);

        // Cesedin üstünde kısa bir teşekkür
        const label = scene.add.text(corpse.x, corpse.y - 26, `🙏 ${name}`, {
            fontFamily: '"Press Start 2P", monospace', fontSize: '8px', color: '#ffd27a',
            stroke: '#1c0d12', strokeThickness: 3, padding: { top: 2, bottom: 2 }
        }).setOrigin(0.5).setDepth(20);
        scene.tweens.add({ targets: label, y: label.y - 18, alpha: 0, duration: 1200, onComplete: () => label.destroy() });
        corpse.setTintFill?.(0xffe6a0);
        scene.time.delayedCall(120, () => corpse.clearTint?.());
    };
    scene.events.on('update', onUpdate);
    scene.events.once('shutdown', () => scene.events.off('update', onUpdate));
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

        // Bölüm başında kısa başlık: "BÖLÜM 13 · GÜN BATIMI II"
        let lang = 'tr';
        try { lang = getLang() === 'en' ? 'en' : 'tr'; } catch (e) { }
        const banner = scene.add.text(width / 2, 120, `${lang === 'en' ? 'LEVEL' : 'BÖLÜM'} ${level} · ${theme.name[lang]}`, {
            fontFamily: '"Press Start 2P", monospace', fontSize: '16px', color: '#fff1d6',
            stroke: '#1c0d12', strokeThickness: 6, padding: { top: 2, bottom: 2 }
        }).setOrigin(0.5).setScrollFactor(0).setDepth(3000).setAlpha(0);
        scene.tweens.add({ targets: banner, alpha: 1, y: 110, duration: 500, delay: 300, ease: 'Quad.easeOut' });
        scene.time.delayedCall(2600, () => {
            if (banner.active) scene.tweens.add({ targets: banner, alpha: 0, duration: 600, onComplete: () => banner.destroy() });
        });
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