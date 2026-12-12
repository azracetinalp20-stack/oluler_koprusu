import Phaser from 'phaser';
import { t, detectLang } from '../i18n.js';
import { addAtmosphere } from '../fx/effects.js';
import { UPGRADES, getCoins, upgradeLevel, nextPrice, buy } from '../wallet.js';

const FONT = '"Press Start 2P", monospace';

const TEXT = {
    tr: {
        shopTitle: 'MAĞAZA', shopBuy: 'SATIN AL', shopOwned: 'ALINDI', shopBack: 'GERİ', shopNoCoins: 'BOZOK COIN YETMİYOR',
        shopBought: 'ALINDI!', shopHint: 'A/D SEÇ   ENTER AL   ESC GERİ',
        shopRule: 'Bozok Coinler kayıt noktasında ve bitişte kasaya girer. Ölünce kesedekiler düşer.'
    },
    en: {
        shopTitle: 'SHOP', shopBuy: 'BUY', shopOwned: 'OWNED', shopBack: 'BACK', shopNoCoins: 'NOT ENOUGH BOZOK COINS',
        shopBought: 'BOUGHT!', shopHint: 'A/D SELECT   ENTER BUY   ESC BACK',
        shopRule: 'Bozok Coins are banked at checkpoints and the finish. Dying drops your pouch.'
    }
};

// Ürün simgeleri (16x16 piksel, 4 kat büyütülür)
const ICON_COLORS = {
    K: '#1a0d10', Y: '#ffd27a', y: '#c98a3a', G: '#9d8cc9', B: '#fff1d6', C: '#7fc4ff', W: '#ffffff'
};
const ICONS = {
    jump: [
        '.......KK.......', '......KYYK......', '.....KYYYYK.....', '....KYYYYYYK....',
        '...KYYYYYYYYK...', '..KKKKYYYYKKKK..', '.....KYyyYK.....', '.....KYyyYK.....',
        '.....KYyyYK.....', '.....KYyyYK.....', '.....KKKKKK.....', '................',
        '.KKKKKKKKKKKKKK.', '.KGGGGGGGGGGGGK.', '.KKKKKKKKKKKKKK.', '................'
    ],
    speed: [
        '................', '................', '..........K.....', '..........KK....',
        '..BBBBB...KYK...', '..........KYYK..', '.KKKKKKKKKKYYYK.', '.KYYYYYYYYYYYYYK',
        '.KyyyyyyyyyyyyyK', '.KKKKKKKKKKyyyK.', '..........KyyK..', '..BBBBB...KyK...',
        '..........KK....', '..........K.....', '....BBBBB.......', '................'
    ],
    breath: [
        '................', '..........KKK...', '.........KCCCK..', '.........KCWCK..',
        '.........KCCCK..', '..KKKK....KKK...', '.KCCCCK.........', 'KCCWWCCK........',
        'KCCWCCCK..KK....', 'KCCCCCCK.KCWK...', 'KCCCCCCK.KCCK...', '.KCCCCK...KK....',
        '..KKKK..........', '................', '................', '................'
    ],
    double: [
        '.......KK.......', '......KYYK......', '.....KYYYYK.....', '....KYYKKYYK....',
        '...KYYK..KYYK...', '...KKK....KKK...', '.......KK.......', '......KyyK......',
        '.....KyyyyK.....', '....KyyKKyyK....', '...KyyK..KyyK...', '...KKK....KKK...',
        '................', '....W.W..W.W....', '.....W....W.....', '................'
    ]
};

const CARD = { w: 200, h: 290, gap: 22, top: 110 };

/**
 * Mağaza: kasadaki coinlerle yükseltme alınır (wallet.js). Karakter ekranından açılır.
 */
export default class ShopScene extends Phaser.Scene {
    constructor() { super('Shop'); }

    preload() {
        if (!this.textures.exists('coin-big')) this.load.image('coin-big', 'assets/sprites/coin_big.png');
    }

    create() {
        this.lang = this.registry.get('lang') ?? detectLang();
        this.selected = 0;
        this.leaving = false;
        const { width } = this.scale;

        addAtmosphere(this);
        this.makeIcons();

        this.add.text(width / 2, 52, this.text('shopTitle'), {
            fontFamily: FONT, fontSize: '24px', color: '#e8dcc8',
            shadow: { offsetX: 0, offsetY: 0, color: '#c0601a', blur: 16, fill: true }
        }).setOrigin(0.5);

        // Kasa
        this.add.image(width - 150, 52, 'coin-big').setScale(0.6);
        this.walletText = this.add.text(width - 124, 52, '', {
            fontFamily: FONT, fontSize: '16px', color: '#fff1d6'
        }).setOrigin(0, 0.5);
        this.add.text(width - 150, 80, 'BOZOK COIN', {
            fontFamily: FONT, fontSize: '8px', color: '#ffd27a', stroke: '#1c0d12', strokeThickness: 3
        }).setOrigin(0.15, 0.5);

        this.cards = UPGRADES.map((u, i) => this.buildCard(u, i));
        this.buildFooter();
        this.bindKeys();
        this.refresh();
    }

    text(key) {
        const fromFile = t(key);
        if (fromFile !== key) return fromFile;
        return (TEXT[this.lang] ?? TEXT.en)[key] ?? key;
    }

    label(item) {
        return item[this.lang] ?? item.en ?? item.id;
    }

    makeIcons() {
        for (const [name, rows] of Object.entries(ICONS)) {
            const key = `shop-icon-${name}`;
            if (this.textures.exists(key)) continue;
            const tex = this.textures.createCanvas(key, 16, 16);
            const ctx = tex.getContext();
            rows.forEach((row, y) => [...row].forEach((ch, x) => {
                if (!ICON_COLORS[ch]) return;
                ctx.fillStyle = ICON_COLORS[ch];
                ctx.fillRect(x, y, 1, 1);
            }));
            tex.refresh();
        }
    }

    // ------------------------------------------------------------------ kartlar

    buildCard(u, i) {
        const total = UPGRADES.length * CARD.w + (UPGRADES.length - 1) * CARD.gap;
        const x = (this.scale.width - total) / 2 + i * (CARD.w + CARD.gap) + CARD.w / 2;
        const top = CARD.top;
        const cx = x;

        const bg = this.add.rectangle(cx, top + CARD.h / 2, CARD.w, CARD.h, 0x1d130c, 0.88)
            .setStrokeStyle(2, 0x5a3a24).setInteractive({ useHandCursor: true });
        bg.on('pointerover', () => { this.selected = i; this.refresh(); });
        bg.on('pointerdown', () => { this.selected = i; this.purchase(); });

        const glow = this.add.ellipse(cx, top + 62, 110, 70, 0xc0601a, 0.18).setBlendMode('ADD');
        const icon = this.add.image(cx, top + 62, `shop-icon-${u.icon}`).setScale(4);

        const name = this.add.text(cx, top + 122, this.label(u), {
            fontFamily: FONT, fontSize: '12px', color: '#e8dcc8', align: 'center'
        }).setOrigin(0.5);

        const desc = this.add.text(cx, top + 152, u.desc[this.lang] ?? u.desc.en, {
            fontFamily: FONT, fontSize: '8px', color: '#bfae96', align: 'center',
            wordWrap: { width: CARD.w - 28 }, lineSpacing: 6
        }).setOrigin(0.5, 0);

        // Seviye kutucukları
        const pips = u.prices.map((_, k) => {
            const n = u.prices.length;
            const px = cx + (k - (n - 1) / 2) * 20;
            return this.add.rectangle(px, top + 206, 12, 12, 0x000000, 0).setStrokeStyle(2, 0xffd27a);
        });

        // Fiyat
        const coin = this.add.image(0, top + 234, 'coin-big').setScale(16 / 48);
        const price = this.add.text(0, top + 234, '', {
            fontFamily: FONT, fontSize: '12px', color: '#fff1d6'
        }).setOrigin(0, 0.5);

        const button = this.add.text(cx, top + 266, '', {
            fontFamily: FONT, fontSize: '10px', color: '#1a0d10',
            backgroundColor: '#ffd27a', padding: { x: 10, y: 6 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        button.on('pointerdown', () => { this.selected = i; this.purchase(); });

        return { u, cx, top, bg, glow, icon, name, desc, pips, coin, price, button };
    }

    buildFooter() {
        const { width } = this.scale;
        // Alt şerit: arka plandaki açık renkli sarkıtların üstünde yazı okunsun
        this.add.rectangle(width / 2, 472, width, 136, 0x0d0807, 0.82);
        this.add.text(width / 2, 422, this.text('shopRule'), {
            fontFamily: FONT, fontSize: '8px', color: '#c8b8a0', align: 'center',
            wordWrap: { width: 820 }, lineSpacing: 6
        }).setOrigin(0.5, 0);

        const back = this.add.text(110, 492, `‹ ${this.text('shopBack')}`, {
            fontFamily: FONT, fontSize: '12px', color: '#c8b8a0',
            backgroundColor: '#2a1c12', padding: { x: 10, y: 8 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        back.on('pointerdown', () => this.leave());

        this.add.text(width - 40, 492, this.text('shopHint'), {
            fontFamily: FONT, fontSize: '8px', color: '#8a7a68'
        }).setOrigin(1, 0.5);
    }

    refresh() {
        const coins = getCoins();
        this.walletText.setText(String(coins));

        this.cards.forEach((c, i) => {
            const level = upgradeLevel(c.u.id);
            const cost = nextPrice(c.u.id);
            const selected = i === this.selected;

            c.bg.setStrokeStyle(selected ? 3 : 2, selected ? 0xffd27a : 0x5a3a24);
            c.glow.setAlpha(selected ? 0.35 : 0.12);
            c.name.setColor(selected ? '#ffffff' : '#e8dcc8');
            c.pips.forEach((pip, k) => pip.setFillStyle(0xffd27a, k < level ? 1 : 0));

            if (cost === null) {
                c.coin.setVisible(false);
                c.price.setText('').setVisible(false);
                c.button.setText(this.text('shopOwned')).setStyle({ backgroundColor: '#3d5a2a', color: '#d8f5c0' });
            } else {
                const afford = coins >= cost;
                c.price.setText(String(cost)).setVisible(true).setColor(afford ? '#fff1d6' : '#ff8a8a');
                const w = 16 + 8 + c.price.width;
                c.coin.setVisible(true).setPosition(c.cx - w / 2 + 8, c.price.y);
                c.price.setX(c.cx - w / 2 + 24);
                c.button.setText(this.text('shopBuy')).setStyle({
                    backgroundColor: afford ? '#ffd27a' : '#4a3a30', color: afford ? '#1a0d10' : '#8a7a6a'
                });
            }
        });
    }

    // ------------------------------------------------------------------ satın alma

    purchase() {
        const card = this.cards[this.selected];
        const result = buy(card.u.id);
        if (result.ok) {
            this.game.events.emit('play-sfx', 'coin');
            this.game.events.emit('upgrade-bought', { id: card.u.id, level: result.level, coins: result.coins });
            this.cameras.main.flash(160, 255, 220, 160);
            this.tweens.add({ targets: card.icon, scale: { from: 5.5, to: 4 }, duration: 260, ease: 'Back.easeOut' });
            this.sparkle(card.cx, card.top + 62);
            this.floatText(card.cx, card.top + 96, this.text('shopBought'), '#ffd27a');
        } else if (result.reason === 'coins') {
            this.tweens.add({ targets: [card.bg], x: card.cx + 6, duration: 50, yoyo: true, repeat: 2, onComplete: () => card.bg.setX(card.cx) });
            this.floatText(card.cx, card.top + 96, this.text('shopNoCoins'), '#ff8a8a');
        }
        this.refresh();
    }

    sparkle(x, y) {
        const key = 'shop-spark';
        if (!this.textures.exists(key)) {
            const tex = this.textures.createCanvas(key, 2, 2);
            tex.getContext().fillStyle = '#ffffff';
            tex.getContext().fillRect(0, 0, 2, 2);
            tex.refresh();
        }
        const p = this.add.particles(x, y, key, {
            emitting: false, speed: { min: 60, max: 200 }, angle: { min: 0, max: 360 },
            scale: { start: 2, end: 0 }, lifespan: { min: 400, max: 800 }, gravityY: 200,
            tint: [0xfff4c0, 0xffd27a, 0xff6a6a]
        });
        p.explode(24);
        this.time.delayedCall(900, () => p.destroy());
    }

    floatText(x, y, label, color) {
        const txt = this.add.text(x, y, label, {
            fontFamily: FONT, fontSize: '10px', color, stroke: '#1a0d10', strokeThickness: 4
        }).setOrigin(0.5).setDepth(20);
        this.tweens.add({ targets: txt, y: y - 26, alpha: 0, delay: 500, duration: 800, onComplete: () => txt.destroy() });
    }

    // ------------------------------------------------------------------ tuşlar

    bindKeys() {
        const kb = this.input.keyboard;
        if (!kb) return;
        const on = (keys, fn) => keys.forEach(k => kb.on(`keydown-${k}`, fn));
        const n = this.cards.length;
        on(['LEFT', 'A'], () => { this.selected = (this.selected + n - 1) % n; this.refresh(); });
        on(['RIGHT', 'D'], () => { this.selected = (this.selected + 1) % n; this.refresh(); });
        on(['ENTER', 'SPACE'], () => this.purchase());
        on(['ESC', 'BACKSPACE', 'M'], () => this.leave());
    }

    leave() {
        if (this.leaving) return;
        this.leaving = true;
        this.scene.start('Character');
    }
}
