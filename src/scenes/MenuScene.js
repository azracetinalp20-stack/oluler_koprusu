import Phaser from 'phaser';
import { preloadLangs, detectLang, setLang, getLang, t } from '../i18n.js';
import { addAtmosphere } from '../fx/effects.js';
import { playSfx } from '../audio.js';
import '../settings.js';   // kayıtlı ses ayarlarını uygula

const FONT = '"Press Start 2P", monospace';

export default class MenuScene extends Phaser.Scene {
    constructor() { super('Menu'); }

    preload() {
        preloadLangs(this);
    }

    create() {
        this.started = false;
        setLang(this, detectLang());
        document.fonts.load(`16px "Press Start 2P"`).then(() => this.build());
    }

    build() {
        const { width, height } = this.scale;

        // Giriş ekranı: mağara ağzından denize batan güneş
        addAtmosphere(this, 'menu');

        // Başlık: krem renk, koyu dış çizgi, sıcak parıltı
        const title = this.add.text(width / 2, height * 0.22, t('title'), {
            fontFamily: FONT, fontSize: '34px', color: '#fff1d6',
            stroke: '#1c0d12', strokeThickness: 8,
            shadow: { offsetX: 0, offsetY: 0, color: '#ff8a3d', blur: 20, fill: true }
        }).setOrigin(0.5);

        // Hafifçe süzülür
        this.tweens.add({ targets: title, y: title.y - 6, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        // Arada bir atari ekranı gibi kısa bir glitch: kayma + kırmızı/camgöbeği gölge
        const glitch = () => {
            const baseX = width / 2;
            const steps = [[-5, '#ff2a4a'], [4, '#3ad7ff'], [-2, '#ff2a4a'], [0, null]];
            steps.forEach(([dx, color], i) => this.time.delayedCall(i * 55, () => {
                title.setX(baseX + dx);
                title.setShadow(color ? -dx : 0, 0, color ?? '#ff8a3d', color ? 0 : 20, true, true);
            }));
            this.time.delayedCall(Phaser.Math.Between(2500, 5000), glitch);
        };
        this.time.delayedCall(1800, glitch);

        // Alt yazı
        this.add.text(width / 2, height * 0.33, t('tagline'), {
            fontFamily: FONT, fontSize: '12px', color: '#ffd9a8',
            stroke: '#1c0d12', strokeThickness: 5
        }).setOrigin(0.5);

        // INSERT COIN: atari geleneği, her dilde İngilizce
        const isTouch = this.sys.game.device.input.touch;
        const coin = this.add.text(width / 2, height * 0.85,
            isTouch ? 'INSERT COIN - TAP' : 'INSERT COIN - PRESS START', {
            fontFamily: FONT, fontSize: '16px', color: '#ffffff',
            stroke: '#1c0d12', strokeThickness: 6
        }).setOrigin(0.5);
        this.tweens.add({ targets: coin, alpha: 0, duration: 500, yoyo: true, repeat: -1, hold: 300 });

        // Sol üstte ayarlar
        const gear = this.add.text(24, 24, '⚙', {
            fontSize: '26px', color: '#ffd9a8', backgroundColor: '#1c0d12', padding: { x: 8, y: 2 }
        }).setOrigin(0, 0).setInteractive({ useHandCursor: true });
        gear.on('pointerdown', () => {
            this.scene.launch('Settings', { from: 'Menu' });
            this.scene.pause();
        });

        // Sağ üstte dil butonu
        const langBtn = this.add.text(width - 24, 24, getLang().toUpperCase(), {
            fontFamily: FONT, fontSize: '12px', color: '#ffd9a8',
            backgroundColor: '#1c0d12', padding: { x: 8, y: 6 }
        }).setOrigin(1, 0).setInteractive({ useHandCursor: true });

        langBtn.on('pointerdown', () => {
            setLang(this, getLang() === 'tr' ? 'en' : 'tr');
            this.scene.restart();
        });

        // Başlat: ekrana dokun ya da Enter/Space
        const start = () => {
            if (this.started) return;
            this.started = true;
            playSfx('coin');
            this.cameras.main.flash(250, 255, 220, 180);
            this.time.delayedCall(300, () => this.scene.start('Nickname'));
        };
        this.input.on('pointerdown', (pointer, over) => {
            if (over.length === 0) start();
        });
        this.input.keyboard?.on('keydown-ENTER', start);
        this.input.keyboard?.on('keydown-SPACE', start);
    }
}