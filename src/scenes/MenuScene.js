import Phaser from 'phaser';
import { preloadLangs, detectLang, setLang, getLang, t } from '../i18n.js';
import { addAtmosphere } from '../fx/effects.js';

const FONT = '"Press Start 2P", monospace';

export default class MenuScene extends Phaser.Scene {
    constructor() { super('Menu'); }

    preload() {
        preloadLangs(this);
    }

    create() {
        this.started = false;
        setLang(this, detectLang());
        // Piksel font yüklenmeden yazı çizilirse düz fonta düşer; önce fontu bekle
        document.fonts.load(`16px "Press Start 2P"`).then(() => this.build());
    }

    build() {
        const { width, height } = this.scale;

        // Arka plan: sıcak pus, kule siluetleri, ışık huzmeleri, toz, sis
        addAtmosphere(this);

        // Başlık: soluk krem, arkasında sıcak turuncu parıltı
        this.add.text(width / 2, height * 0.3, t('title'), {
            fontFamily: FONT, fontSize: '32px', color: '#e8dcc8',
            shadow: { offsetX: 0, offsetY: 0, color: '#c0601a', blur: 18, fill: true }
        }).setOrigin(0.5);

        // Alt yazı
        this.add.text(width / 2, height * 0.42, t('tagline'), {
            fontFamily: FONT, fontSize: '12px', color: '#a08c74'
        }).setOrigin(0.5);

        // INSERT COIN: atari geleneği, her dilde İngilizce
        const isTouch = this.sys.game.device.input.touch;
        const coin = this.add.text(width / 2, height * 0.7,
            isTouch ? 'INSERT COIN - TAP' : 'INSERT COIN - PRESS START', {
            fontFamily: FONT, fontSize: '16px', color: '#ffffff'
        }).setOrigin(0.5);
        this.tweens.add({ targets: coin, alpha: 0, duration: 500, yoyo: true, repeat: -1, hold: 300 });

        // Sağ üstte dil butonu
        const langBtn = this.add.text(width - 24, 24, getLang().toUpperCase(), {
            fontFamily: FONT, fontSize: '12px', color: '#c8b8a0',
            backgroundColor: '#2a1c12', padding: { x: 8, y: 6 }
        }).setOrigin(1, 0).setInteractive({ useHandCursor: true });

        langBtn.on('pointerdown', () => {
            setLang(this, getLang() === 'tr' ? 'en' : 'tr');
            this.scene.restart();   // yazılar yeni dilde yeniden çizilsin
        });

        // Başlat: ekrana dokun ya da Enter/Space
        const start = () => {
            if (this.started) return;
            this.started = true;
            this.cameras.main.flash(250, 255, 230, 200);
            this.time.delayedCall(300, () => this.scene.start('Nickname'));
        };
        this.input.on('pointerdown', (pointer, over) => {
            if (over.length === 0) start();   // dil butonuna basınca başlamasın
        });
        this.input.keyboard?.on('keydown-ENTER', start);
        this.input.keyboard?.on('keydown-SPACE', start);
    }
}