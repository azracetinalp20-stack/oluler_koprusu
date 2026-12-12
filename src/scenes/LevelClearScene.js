import Phaser from 'phaser';
import { t } from '../i18n.js';
import { markCleared } from '../progress.js';
import { playSfx } from '../audio.js';
import { prepareLevel } from '../levels/levelgen.js';

const FONT = '"Press Start 2P", monospace';

export default class LevelClearScene extends Phaser.Scene {
    constructor() { super('LevelClear'); }

    init(data) {
        this.level = data?.level ?? 1;
        this.deaths = data?.deaths ?? 0;
        this.leaving = false;
    }

    wait(ms) {
        return new Promise(resolve => this.time.delayedCall(ms, resolve));
    }

    async create() {
        const { width, height } = this.scale;
        markCleared(this.level);

        // Karart, altın flaş
        const shade = this.add.rectangle(0, 0, width, height, 0x0d0608).setOrigin(0).setAlpha(0);
        this.tweens.add({ targets: shade, alpha: 0.72, duration: 400 });
        this.cameras.main.flash(400, 255, 210, 140);
        playSfx('coin');

        // Altın kıvılcım fıskiyesi
        if (this.textures.exists('soft-dot')) {
            const sparks = this.add.particles(width / 2, height * 0.3, 'soft-dot', {
                emitting: false,
                speed: { min: 120, max: 380 }, angle: { min: 200, max: 340 },
                gravityY: 400, scale: { start: 0.14, end: 0 },
                tint: [0xffd27a, 0xffb347, 0xfff0c4], blendMode: 'ADD',
                lifespan: { min: 900, max: 1600 }
            });
            sparks.explode(70);
        }

        // LEVEL CLEAR yukarıdan düşer
        const title = this.add.text(width / 2, -60, 'LEVEL CLEAR', {
            fontFamily: FONT, fontSize: '44px', color: '#ffd27a',
            stroke: '#1c0d12', strokeThickness: 8,
            shadow: { offsetX: 0, offsetY: 0, color: '#ff8a3d', blur: 22, fill: true }
        }).setOrigin(0.5);
        this.tweens.add({ targets: title, y: height * 0.26, duration: 900, ease: 'Bounce.easeOut' });
        await this.wait(900);

        const style = (size, color) => ({
            fontFamily: FONT, fontSize: size, color, stroke: '#1c0d12', strokeThickness: 5
        });
        this.add.text(width / 2, height * 0.4, t('levelN', { n: this.level }), style('16px', '#fff1d6')).setOrigin(0.5);
        this.add.text(width / 2, height * 0.48, t('clearDeaths', { n: this.deaths }), style('12px', '#ffb3a0')).setOrigin(0.5);
        await this.wait(500);

        // Yeni bölüm açıldı
        const unlock = this.add.text(width / 2, height * 0.6, t('unlocked', { n: this.level + 1 }),
            style('14px', '#b8f5a0')).setOrigin(0.5).setScale(0);
        this.tweens.add({ targets: unlock, scale: 1, duration: 400, ease: 'Back.easeOut' });
        playSfx('coin');
        await this.wait(600);

        // Seni taşıyanlar: bu bölümde üstüne bastığın cesetlerin sahipleri
        const carriers = this.registry.get('carriers') ?? [];
        const line = carriers.length
            ? `${t('carriedBy', { n: carriers.length })}  ${carriers.slice(0, 8).join(' · ')}${carriers.length > 8 ? ' …' : ''}`
            : t('carriedNone');
        const carriedText = this.add.text(width / 2, height * 0.69, line, {
            fontFamily: FONT, fontSize: '10px', color: '#ffd27a', align: 'center',
            stroke: '#1c0d12', strokeThickness: 4, wordWrap: { width: width * 0.85 }
        }).setOrigin(0.5).setAlpha(0);
        this.tweens.add({ targets: carriedText, alpha: 1, duration: 600 });
        await this.wait(500);

        // Butonlar
        this.makeButton(width / 2 - 150, height * 0.8, t('nextLevel'), () => this.goNext());
        this.makeButton(width / 2 + 150, height * 0.8, t('levelsBtn'), () => this.goLevels());
        this.input.keyboard?.once('keydown-ENTER', () => this.goNext());
        this.input.keyboard?.once('keydown-ESC', () => this.goLevels());
    }

    makeButton(x, y, label, onClick) {
        const b = this.add.text(x, y, label, {
            fontFamily: FONT, fontSize: '14px', color: '#fff1d6',
            backgroundColor: '#2a1c12', padding: { x: 16, y: 12 },
            stroke: '#1c0d12', strokeThickness: 4
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        b.on('pointerover', () => b.setColor('#ffd27a'));
        b.on('pointerout', () => b.setColor('#fff1d6'));
        b.on('pointerdown', onClick);
        return b;
    }

    goNext() {
        if (this.leaving) return;
        this.leaving = true;
        const n = this.level + 1;
        this.registry.set('level', n);
        this.scene.stop('Game');
        // Oyun sahnesi tamamen kapansın, sonra yeni bölümü hazırla
        this.time.delayedCall(60, () => {
            const key = prepareLevel(this, n);   // haritayı üret, zemini temaya göre boya
            this.scene.start('Game', { level: key, levelNumber: n });
        });
    }

    goLevels() {
        if (this.leaving) return;
        this.leaving = true;
        this.scene.stop('Game');
        this.scene.start('LevelSelect');
    }
}