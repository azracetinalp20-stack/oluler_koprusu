import Phaser from 'phaser';

const LINEAR = Phaser.Textures.FilterMode.LINEAR;

// ---------- DOKULAR (resim dosyası gerekmez, kodla üretilir) ----------

// 4 farklı düzensiz duman bulutu: yan yana tek dokuda, her biri ayrı kare
function ensureSmokeTexture(scene) {
    if (scene.textures.exists('smoke')) return;
    const size = 128;
    const tex = scene.textures.createCanvas('smoke', size * 4, size);
    const ctx = tex.getContext();

    for (let v = 0; v < 4; v++) {
        const ox = v * size;
        // Birbirine kaymış yumuşak lekelerden düzensiz bir bulut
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

    // Gren: bulutun içini pürüzlendirir, "daire" görüntüsünü bozar
    const img = ctx.getImageData(0, 0, size * 4, size);
    for (let p = 3; p < img.data.length; p += 4) {
        img.data[p] *= 0.7 + Math.random() * 0.3;
    }
    ctx.putImageData(img, 0, 0);
    tex.refresh();
    tex.setFilter(LINEAR);   // pixelArt açık olsa bile yumuşak kalsın
}

// Toz, kıvılcım ve ışık için yumuşak nokta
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

// type: 'lava' | 'spike' | 'water' | 'fall'
export function deathSmoke(scene, x, y, type = 'spike') {
    ensureSmokeTexture(scene);
    ensureDotTexture(scene);
    const emitters = [];

    // 1) Ani ışık parlaması
    const flashColor = type === 'lava' ? 0xff7a2a : 0xffe2b0;
    const flash = scene.add.image(x, y, 'soft-dot')
        .setTint(flashColor).setBlendMode('ADD').setScale(4).setAlpha(0.9).setDepth(60);
    scene.tweens.add({ targets: flash, alpha: 0, scale: 7, duration: 450, onComplete: () => flash.destroy() });

    // 2) Yoğun koyu çekirdek: patlama gibi dağılır
    const core = scene.add.particles(x, y, 'smoke', {
        frame: SMOKE_FRAMES,
        emitting: false,
        speed: { min: 30, max: 130 },
        angle: { min: 0, max: 360 },
        scale: { start: 0.35, end: 1.4 },
        alpha: { start: 0.85, end: 0 },
        tint: [0x1e1b19, 0x2b2724, 0x3a3531],
        rotate: { min: 0, max: 360 },
        lifespan: { min: 900, max: 1500 },
        accelerationY: -50
    }).setDepth(55);
    core.explode(16);
    emitters.push(core);

    // 3) Yükselen gri tüller: bir süre sürekli üretilir
    const wisps = scene.add.particles(x, y, 'smoke', {
        frame: SMOKE_FRAMES,
        speedX: { min: -25, max: 25 },
        speedY: { min: -80, max: -25 },
        scale: { start: 0.4, end: 2.4 },
        alpha: { start: 0.5, end: 0 },
        tint: [0x5f5a55, 0x77716a, 0x8f877e],
        rotate: { min: 0, max: 360 },
        lifespan: { min: 1800, max: 3000 },
        frequency: 35,
        quantity: 2
    }).setDepth(54);
    emitters.push(wisps);
    scene.time.delayedCall(900, () => wisps.stop());

    // 4) Kül ya da kıvılcım zerreleri
    const isLava = type === 'lava';
    const sparks = scene.add.particles(x, y, 'soft-dot', {
        emitting: false,
        speed: { min: 40, max: isLava ? 220 : 120 },
        angle: { min: 200, max: 340 },
        scale: { start: isLava ? 0.18 : 0.1, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: isLava ? [0xffa040, 0xff6a1a, 0xffd27a] : [0xcfc6b8, 0xa89f92],
        blendMode: isLava ? 'ADD' : 'NORMAL',
        gravityY: isLava ? 120 : -20,
        lifespan: { min: 900, max: 2200 }
    }).setDepth(56);
    sparks.explode(isLava ? 40 : 24);
    emitters.push(sparks);

    // Temizlik
    scene.time.delayedCall(3500, () => emitters.forEach(e => e.destroy()));
}

// Oyun sahnesine bir kere bağlanır: her ölümde duman otomatik çıkar
export function installDeathEffects(scene) {
    const onDeath = ({ x, y, type }) => deathSmoke(scene, x, y, type);
    scene.game.events.on('player-died', onDeath);
    scene.events.once('shutdown', () => scene.game.events.off('player-died', onDeath));
}

// ---------- ATMOSFER ----------

// Gotik kule ve kemer siluetleri (her yüklemede biraz farklı)
function makeSilhouette(scene, key, w, h, color, minH, maxH, windowChance) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();
    let x = -20;
    while (x < w) {
        const bw = 40 + Math.random() * 90;
        const bh = minH + Math.random() * (maxH - minH);
        const top = h - bh;

        ctx.fillStyle = color;
        ctx.fillRect(x, top, bw, bh);                       // kule gövdesi
        ctx.beginPath();                                    // sivri tepe
        ctx.moveTo(x - 6, top);
        ctx.lineTo(x + bw / 2, top - bw * (0.5 + Math.random() * 0.9));
        ctx.lineTo(x + bw + 6, top);
        ctx.fill();

        if (Math.random() < windowChance && bw > 55) {      // loş yanan kemerli pencere
            const ww = bw * 0.32, wh = bh * 0.22;
            const wx = x + (bw - ww) / 2, wy = top + bh * 0.18;
            ctx.fillStyle = 'rgba(217,150,80,0.35)';
            ctx.beginPath();
            ctx.moveTo(wx, wy + wh);
            ctx.lineTo(wx, wy + ww / 2);
            ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
            ctx.lineTo(wx + ww, wy + wh);
            ctx.fill();
        }
        if (Math.random() < 0.25) {                         // tavandan sarkan zincir
            ctx.fillStyle = color;
            ctx.fillRect(x + bw + 12, 0, 3, h * (0.15 + Math.random() * 0.25));
        }
        x += bw + Math.random() * 60;
    }
    tex.refresh();
    tex.setFilter(LINEAR);
}

// Sıcak, puslu arka plan gradyanı
function makeBackdrop(scene, w, h) {
    if (scene.textures.exists('backdrop')) return;
    const tex = scene.textures.createCanvas('backdrop', w, h);
    const ctx = tex.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0b0806');
    g.addColorStop(0.55, '#2a1c12');
    g.addColorStop(1, '#3d2818');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Ortada sıcak bir ışık hüzmesi parıltısı
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.55, 0, w * 0.5, h * 0.55, w * 0.55);
    glow.addColorStop(0, 'rgba(200,130,60,0.35)');
    glow.addColorStop(1, 'rgba(200,130,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
    tex.refresh();
    tex.setFilter(LINEAR);
}

// Yukarıdan sızan ışık huzmesi
function makeLightShaft(scene) {
    if (scene.textures.exists('shaft')) return;
    const w = 220, h = 540;
    const tex = scene.textures.createCanvas('shaft', w, h);
    const ctx = tex.getContext();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,210,150,0.22)');
    g.addColorStop(1, 'rgba(255,210,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.35, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    tex.refresh();
    tex.setFilter(LINEAR);
}

// Bir sahneye bütün atmosferi ekler. Arka planda kalır (negatif derinlik).
export function addAtmosphere(scene) {
    ensureSmokeTexture(scene);
    ensureDotTexture(scene);
    const { width, height } = scene.scale;
    const cam = scene.cameras.main;

    makeBackdrop(scene, width, height);
    makeSilhouette(scene, 'sil-far', 1920, height, '#20160e', 160, 380, 0.5);
    makeSilhouette(scene, 'sil-mid', 1920, height, '#120c08', 90, 260, 0.3);
    makeLightShaft(scene);

    scene.add.image(0, 0, 'backdrop').setOrigin(0).setScrollFactor(0).setDepth(-100);
    const far = scene.add.tileSprite(0, 0, width, height, 'sil-far')
        .setOrigin(0).setScrollFactor(0).setDepth(-90).setAlpha(0.9);

    // Işık huzmeleri: hafifçe nefes alır
    [0.25, 0.6, 0.85].forEach((px, i) => {
        const shaft = scene.add.image(width * px, 0, 'shaft')
            .setOrigin(0.5, 0).setScrollFactor(0).setDepth(-85)
            .setBlendMode('ADD').setAngle(-8 + i * 6).setAlpha(0.5);
        scene.tweens.add({
            targets: shaft, alpha: 0.2, duration: 2500 + i * 700,
            yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
        });
    });

    const mid = scene.add.tileSprite(0, 0, width, height, 'sil-mid')
        .setOrigin(0).setScrollFactor(0).setDepth(-80);

    // Havada süzülen sıcak toz zerreleri
    scene.add.particles(0, 0, 'soft-dot', {
        x: { min: 0, max: width },
        y: { min: 0, max: height },
        speedX: { min: -8, max: 8 },
        speedY: { min: -12, max: 4 },
        scale: { min: 0.03, max: 0.09 },
        alpha: { start: 0, end: 0.8, ease: 'Sine.easeInOut', yoyo: true },
        tint: [0xffcf8a, 0xffb366, 0xfff0d0],
        blendMode: 'ADD',
        lifespan: { min: 4000, max: 8000 },
        frequency: 90
    }).setScrollFactor(0).setDepth(-70);

    // Bulanık ışık lekeleri (bokeh)
    scene.add.particles(0, 0, 'soft-dot', {
        x: { min: 0, max: width },
        y: { min: 0, max: height * 0.8 },
        speedY: { min: -4, max: -1 },
        scale: { min: 0.4, max: 1.1 },
        alpha: { start: 0, end: 0.12, yoyo: true },
        tint: [0xd9963f, 0xe8b070],
        blendMode: 'ADD',
        lifespan: { min: 6000, max: 10000 },
        frequency: 900
    }).setScrollFactor(0).setDepth(-75);

    // Yerde süzülen sis
    scene.add.particles(0, 0, 'smoke', {
        frame: SMOKE_FRAMES,
        x: { min: -100, max: width },
        y: { min: height * 0.6, max: height + 40 },
        speedX: { min: 6, max: 18 },
        scale: { start: 2.5, end: 4.5 },
        alpha: { start: 0, end: 0.18, yoyo: true },
        tint: [0x6b5a4a, 0x8a7663],
        rotate: { min: 0, max: 360 },
        lifespan: 9000,
        frequency: 350
    }).setScrollFactor(0).setDepth(-60);

    // Parallax: kamera kaydıkça uzak katman yavaş, orta katman daha hızlı kayar
    const onUpdate = () => {
        far.tilePositionX = cam.scrollX * 0.15;
        mid.tilePositionX = cam.scrollX * 0.35;
    };
    scene.events.on('update', onUpdate);
    scene.events.once('shutdown', () => scene.events.off('update', onUpdate));
}

// Eski isimle çağıran yerler bozulmasın diye
export const addFog = addAtmosphere;