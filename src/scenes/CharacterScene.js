import Phaser from 'phaser';
import { t, detectLang } from '../i18n.js';
import { addAtmosphere } from '../fx/effects.js';
import {
    CATEGORIES, FRAME, FOOT_Y, buildCharacter, loadLook, saveLook, randomLook, normalizeLook
} from '../character.js';
import { getCoins } from '../wallet.js';

const FONT = '"Press Start 2P", monospace';
const PREVIEW = 'player-preview';
const SCALE = 5;

// Önizlemede karaktere dokununca sırayla oynayan animasyonlar.
const SHOWCASE = ['idle', 'walk', 'run', 'jump', 'fall', 'swim', 'die', 'dissolve'];

// Dil dosyasında (assets/lang/*.json) yoksa bunlar kullanılır.
const TEXT = {
    tr: {
        charReady: 'HAZIR', charRandom: 'RASTGELE', charTapHint: 'KARAKTERE DOKUN', charShop: 'MAĞAZA',
        anim_idle: 'BEKLE', anim_walk: 'YÜRÜ', anim_run: 'KOŞ', anim_jump: 'ZIPLA',
        anim_fall: 'DÜŞ', anim_swim: 'YÜZ', anim_die: 'DİKEN', anim_dissolve: 'LAV / SU'
    },
    en: {
        charReady: 'READY', charRandom: 'RANDOM', charTapHint: 'TAP THE CHARACTER', charShop: 'SHOP',
        anim_idle: 'IDLE', anim_walk: 'WALK', anim_run: 'RUN', anim_jump: 'JUMP',
        anim_fall: 'FALL', anim_swim: 'SWIM', anim_die: 'SPIKES', anim_dissolve: 'LAVA / WATER'
    }
};

/**
 * Karakter tasarlama: takma addan sonra, oyundan önce.
 * Seçim registry'de 'look' olarak durur ve tarayıcıda saklanır.
 */
export default class CharacterScene extends Phaser.Scene {
    constructor() { super('Character'); }

    preload() {
        if (!this.textures.exists('coin-big')) this.load.image('coin-big', 'assets/sprites/coin_big.png');
    }

    create() {
        this.lang = this.registry.get('lang') ?? detectLang();
        this.look = normalizeLook(this.registry.get('look') ?? loadLook());
        this.row = 0;
        this.showcase = 0;
        this.leaving = false;

        const { width } = this.scale;
        addAtmosphere(this);

        // Başlık: atari geleneği, her dilde İngilizce
        this.add.text(width / 2, 52, 'CREATE YOUR CHARACTER', {
            fontFamily: FONT, fontSize: '20px', color: '#e8dcc8',
            shadow: { offsetX: 0, offsetY: 0, color: '#c0601a', blur: 16, fill: true }
        }).setOrigin(0.5);

        this.buildPreview();
        this.buildRows();
        this.buildButtons();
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

    // ------------------------------------------------------------------ önizleme

    buildPreview() {
        const cx = 250;
        const floor = 420;

        this.add.ellipse(cx, floor + 2, 170, 26, 0x000000, 0.45);
        const glow = this.add.ellipse(cx, floor, 120, 14, 0xc0601a, 0.25).setBlendMode('ADD');
        this.tweens.add({ targets: glow, alpha: 0.1, duration: 1400, yoyo: true, repeat: -1 });

        // Ayak tabanı zemine otursun: karenin ortası ile ayak arası (FOOT_Y - FRAME/2) piksel.
        const y = floor - (FOOT_Y - FRAME / 2) * SCALE;
        buildCharacter(this, this.look, PREVIEW);
        this.preview = this.add.sprite(cx, y, PREVIEW, 0).setScale(SCALE);
        this.preview.setInteractive({ useHandCursor: true, pixelPerfect: false });
        this.preview.on('pointerdown', () => this.nextShowcase());

        this.add.text(cx, floor + 34, this.registry.get('playerName') ?? '', {
            fontFamily: FONT, fontSize: '14px', color: '#e8dcc8'
        }).setOrigin(0.5);

        this.animLabel = this.add.text(cx, floor + 62, '', {
            fontFamily: FONT, fontSize: '10px', color: '#a08c74'
        }).setOrigin(0.5);

        this.playShowcase();
    }

    nextShowcase() {
        this.showcase = (this.showcase + 1) % SHOWCASE.length;
        this.playShowcase();
    }

    playShowcase() {
        const name = SHOWCASE[this.showcase];
        this.preview.play(`${PREVIEW}-${name}`);
        this.animLabel.setText(`${this.text('charTapHint')}: ${this.text(`anim_${name}`)}`);

        // Tek seferlik (ölüm) animasyonları bitince biraz bekleyip yeniden oynat.
        this.preview.off(Phaser.Animations.Events.ANIMATION_COMPLETE);
        this.preview.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
            this.time.delayedCall(700, () => {
                if (SHOWCASE[this.showcase] === name) this.playShowcase();
            });
        });
    }

    rebuildPreview() {
        const name = SHOWCASE[this.showcase];
        this.preview.anims.stop();
        buildCharacter(this, this.look, PREVIEW);
        this.preview.setTexture(PREVIEW, 0);
        this.preview.play(`${PREVIEW}-${name}`);
    }

    // ------------------------------------------------------------------ seçenekler

    buildRows() {
        const left = 560;
        const right = 900;
        const center = (left + right) / 2;
        const top = 118;
        const gap = Math.min(78, 300 / Math.max(1, CATEGORIES.length - 1));

        this.highlight = this.add.rectangle(center, 0, right - left + 24, 62, 0xc0601a, 0.12)
            .setStrokeStyle(2, 0xc0601a, 0.6);

        this.rows = CATEGORIES.map((cat, i) => {
            const y = top + i * gap;
            const title = this.add.text(center, y, this.label(cat), {
                fontFamily: FONT, fontSize: '10px', color: '#a08c74'
            }).setOrigin(0.5);

            const prev = this.arrow(left + 16, y + 26, '<', () => this.change(i, -1));
            const next = this.arrow(right - 16, y + 26, '>', () => this.change(i, 1));

            const value = this.add.text(center + 12, y + 26, '', {
                fontFamily: FONT, fontSize: '14px', color: '#e8dcc8'
            }).setOrigin(0.5);
            const swatch = this.add.rectangle(0, y + 26, 16, 16, 0xffffff)
                .setStrokeStyle(2, 0x2a1c12).setVisible(Boolean(cat.swatch));

            // Satırın herhangi bir yerine dokununca o satır seçilir.
            const hit = this.add.zone(center, y + 14, right - left - 90, 52).setInteractive();
            hit.on('pointerdown', () => { this.row = i; this.refresh(); });

            return { cat, y, title, prev, next, value, swatch };
        });
    }

    arrow(x, y, label, onPress) {
        const btn = this.add.text(x, y, label, {
            fontFamily: FONT, fontSize: '18px', color: '#e8dcc8',
            backgroundColor: '#2a1c12', padding: { x: 10, y: 8 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        btn.on('pointerdown', () => {
            onPress();
            this.tweens.add({ targets: btn, scale: { from: 1.25, to: 1 }, duration: 140 });
        });
        return btn;
    }

    buildButtons() {
        const random = this.add.text(640, 482, this.text('charRandom'), {
            fontFamily: FONT, fontSize: '12px', color: '#c8b8a0',
            backgroundColor: '#2a1c12', padding: { x: 10, y: 8 }
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        random.on('pointerdown', () => this.randomize());

        const ready = this.add.text(830, 482, this.text('charReady'), {
            fontFamily: FONT, fontSize: '18px', color: '#ffffff'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        this.tweens.add({ targets: ready, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });
        ready.on('pointerdown', () => this.done());

        // Sağ üst: kasadaki coin ve mağaza (ShopScene)
        if (this.scene.get('Shop')) {
            this.add.image(742, 52, 'coin-big').setScale(0.5);
            this.add.text(762, 52, String(getCoins()), {
                fontFamily: FONT, fontSize: '12px', color: '#fff1d6'
            }).setOrigin(0, 0.5);
            const shop = this.add.text(890, 52, this.text('charShop'), {
                fontFamily: FONT, fontSize: '12px', color: '#1a0d10',
                backgroundColor: '#ffd27a', padding: { x: 10, y: 8 }
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });
            shop.on('pointerdown', () => this.openShop());
        }
    }

    openShop() {
        if (this.leaving || !this.scene.get('Shop')) return;
        this.leaving = true;
        saveLook(normalizeLook(this.look));
        this.scene.start('Shop');
    }

    bindKeys() {
        const kb = this.input.keyboard;
        if (!kb) return;
        const on = (keys, fn) => keys.forEach(k => kb.on(`keydown-${k}`, fn));
        on(['UP', 'W'], () => { this.row = (this.row + this.rows.length - 1) % this.rows.length; this.refresh(); });
        on(['DOWN', 'S'], () => { this.row = (this.row + 1) % this.rows.length; this.refresh(); });
        on(['LEFT', 'A'], () => this.change(this.row, -1));
        on(['RIGHT', 'D'], () => this.change(this.row, 1));
        on(['R'], () => this.randomize());
        on(['M'], () => this.openShop());
        on(['ENTER', 'SPACE'], () => this.done());
    }

    change(rowIndex, step) {
        const { cat } = this.rows[rowIndex];
        const items = cat.items;
        const current = Math.max(0, items.findIndex(item => item.id === this.look[cat.id]));
        this.look[cat.id] = items[(current + step + items.length) % items.length].id;
        this.row = rowIndex;
        this.apply();
    }

    randomize() {
        this.look = randomLook();
        this.apply();
        this.cameras.main.flash(120, 255, 230, 200);
    }

    apply() {
        saveLook(this.look);
        this.rebuildPreview();
        this.refresh();
    }

    refresh() {
        for (const [i, row] of this.rows.entries()) {
            const item = row.cat.items.find(it => it.id === this.look[row.cat.id]) ?? row.cat.items[0];
            row.value.setText(this.label(item));
            if (row.cat.swatch) {
                row.swatch.setFillStyle(Phaser.Display.Color.HexStringToColor(row.cat.swatch(item)).color);
                row.swatch.x = row.value.x - row.value.width / 2 - 18;
            }
            const selected = i === this.row;
            row.title.setColor(selected ? '#e8dcc8' : '#a08c74');
            if (selected) this.highlight.setY(row.y + 16);
        }
        this.highlight.setVisible(this.rows.length > 0);
    }

    done() {
        if (this.leaving) return;
        this.leaving = true;
        const look = normalizeLook(this.look);
        this.registry.set('look', look);
        saveLook(look);
        this.cameras.main.flash(250, 255, 230, 200);
        // Bölüm seçim ekranı varsa önce oraya git (arayüz: LevelSelectScene.js)
        const next = this.scene.get('LevelSelect') ? 'LevelSelect' : 'Game';
        // İlk kez oynayana önce kısa tutorial (arayüz: TutorialScene.js)
        let seen = false;
        try { seen = localStorage.getItem('olk-tutorial') === '1'; } catch (e) { }
        this.time.delayedCall(300, () => {
            if (!seen && this.scene.get('Tutorial')) this.scene.start('Tutorial', { next });
            else this.scene.start(next);
        });
    }
}