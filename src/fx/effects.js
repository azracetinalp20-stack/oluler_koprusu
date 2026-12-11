// Duman/sis için yumuşak daire dokusu (resim dosyası gerekmez)
function ensureSmokeTexture(scene) {
    if (scene.textures.exists('smoke')) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    for (let r = 16; r > 0; r -= 2) {
        g.fillStyle(0xffffff, 0.08);
        g.fillCircle(16, 16, r);
    }
    g.generateTexture('smoke', 32, 32);
    g.destroy();
}

// Ölüm anında yükselen gri duman
export function deathSmoke(scene, x, y) {
    ensureSmokeTexture(scene);
    const smoke = scene.add.particles(x, y, 'smoke', {
        speed: { min: 10, max: 40 },
        angle: { min: 240, max: 300 },
        scale: { start: 0.6, end: 2.5 },
        alpha: { start: 0.7, end: 0 },
        tint: [0x555555, 0x777777, 0x999999],
        lifespan: { min: 1200, max: 2000 },
        quantity: 3,
        frequency: 40,
        gravityY: -20,
        rotate: { min: 0, max: 360 }
    });
    scene.time.delayedCall(600, () => smoke.stop());
    scene.time.delayedCall(2800, () => smoke.destroy());
}

// Ekranın alt yarısında sürekli süzülen ince sis
export function addFog(scene) {
    ensureSmokeTexture(scene);
    const { width, height } = scene.scale;
    return scene.add.particles(0, 0, 'smoke', {
        x: { min: -50, max: width },
        y: { min: height * 0.45, max: height },
        speedX: { min: 5, max: 20 },
        speedY: { min: -4, max: 4 },
        scale: { start: 3, end: 6 },
        alpha: { start: 0.12, end: 0 },
        tint: [0x6b6e75, 0x8a8d94],
        lifespan: 7000,
        frequency: 250
    }).setScrollFactor(0);
}