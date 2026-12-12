import Phaser from 'phaser';
import { getSettings } from '../settings.js';

export default class CRTScene extends Phaser.Scene {
    constructor() { super({ key: 'CRT', active: true }); }   // oyun açılınca kendiliğinden başlar

    create() {
        const { width, height } = this.scale;

        // Tarama çizgileri: 2 piksel koyu, 2 piksel boş (hafif)
        if (!this.textures.exists('scanline')) {
            const g = this.make.graphics({ x: 0, y: 0, add: false });
            g.fillStyle(0x000000, 0.08);
            g.fillRect(0, 0, 4, 2);
            g.generateTexture('scanline', 4, 4);
            g.destroy();
        }
        this.add.tileSprite(0, 0, width, height, 'scanline').setOrigin(0);

        // Kenar karartması (vignette)
        if (!this.textures.exists('vignette')) {
            const tex = this.textures.createCanvas('vignette', width, height);
            const ctx = tex.getContext();
            const grd = ctx.createRadialGradient(
                width / 2, height / 2, height * 0.35,
                width / 2, height / 2, width * 0.7
            );
            grd.addColorStop(0, 'rgba(0,0,0,0)');
            grd.addColorStop(1, 'rgba(0,0,0,0.75)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, width, height);
            tex.refresh();
        }
        this.add.image(0, 0, 'vignette').setOrigin(0);

        // Belli belirsiz ekran titremesi
        const flicker = this.add.rectangle(0, 0, width, height, 0xffffff).setOrigin(0).setAlpha(0);
        this.time.addEvent({
            delay: 120, loop: true,
            callback: () => flicker.setAlpha(Math.random() * 0.02)
        });

        // Ayarlardan kapatıldıysa görünmez başla
        if (!getSettings().crt) this.scene.setVisible(false);
    }
}