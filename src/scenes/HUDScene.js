import Phaser from 'phaser';
import { net } from '../corpse.js';
import { preloadLangs, detectLang, setLang, t } from '../i18n.js';

const FONT = '"Press Start 2P", monospace';
const BAR_X = 24, BAR_Y = 34, BAR_W = 280, BAR_H = 10;

// Oyun sırasında üstte duran bilgi şeridi.
// Kendiliğinden başlar, sadece oyun oynanırken görünür.
export default class HUDScene extends Phaser.Scene {
    constructor() { super({ key: 'HUD', active: true }); }

    preload() {
        if (!this.cache.json.exists('lang-tr')) preloadLangs(this);
    }

    create() {
        setLang(this, detectLang());

        // Ekran geçişleri: her ana sahne açılırken kısa bir kararıp açılma
        const FADE_SCENES = ['Menu', 'Nickname', 'Character', 'LevelSelect', 'Game', 'LiveMap', 'Tutorial'];
        for (const key of FADE_SCENES) {
            const sc = this.scene.get(key);
            sc?.sys.events.on('create', () => sc.cameras.main.fadeIn(350, 13, 6, 8));
        }
        const { width } = this.scale;
        this.maxX = 0;
        this.totalDeaths = null;
        this.online = 0;
        this.barReady = false;

        const style = (size, color = '#fff1d6') => ({
            fontFamily: FONT, fontSize: size, color, stroke: '#1c0d12', strokeThickness: 5
        });

        this.root = this.add.container(0, 0).setVisible(false);

        // Sol: insanlığın ilerlemesi
        this.progressText = this.add.text(BAR_X, 14, '', style('10px'));
        const barBg = this.add.rectangle(BAR_X, BAR_Y, BAR_W, BAR_H, 0x1c0d12)
            .setOrigin(0).setStrokeStyle(2, 0xffd9a8);
        this.barFill = this.add.rectangle(BAR_X + 1, BAR_Y + 1, BAR_W - 2, BAR_H - 2, 0xff8a3d)
            .setOrigin(0).setScale(0, 1);
        this.barShine = this.add.rectangle(BAR_X + 1, BAR_Y + 1, BAR_W - 2, 2, 0xffe0a0)
            .setOrigin(0).setScale(0, 1);
        this.meMark = this.add.rectangle(BAR_X, BAR_Y - 3, 2, BAR_H + 6, 0xffffff).setOrigin(0.5, 0);

        // Orta: bölüm numarası
        this.levelText = this.add.text(width / 2, 14, '', style('12px', '#ffd27a')).setOrigin(0.5, 0);

        // Orta: can barı (suda azalır, karada dolar)
        const HP_W = 150, HP_X = width / 2 - HP_W / 2 + 12, HP_Y = 36;
        this.heart = this.add.text(HP_X - 14, HP_Y + 5, '❤', { fontSize: '14px', color: '#ff4a4a' }).setOrigin(0.5);
        const hpBg = this.add.rectangle(HP_X, HP_Y, HP_W, 10, 0x1c0d12).setOrigin(0).setStrokeStyle(2, 0xffd9a8);
        this.hpFill = this.add.rectangle(HP_X + 1, HP_Y + 1, HP_W - 2, 8, 0x5ad45a).setOrigin(0);
        this.hpShine = this.add.rectangle(HP_X + 1, HP_Y + 1, HP_W - 2, 2, 0xffffff, 0.35).setOrigin(0);

        // Sağ: toplam ölüm ve çevrimiçi
        this.deathText = this.add.text(width - 24, 14, '', style('10px', '#ffb3a0')).setOrigin(1, 0);
        this.onlineText = this.add.text(width - 24, 32, '', style('10px', '#b8f5a0')).setOrigin(1, 0);

        // Ayarlar (oyun duraklar): ⚙ ya da ESC
        const gear = this.add.text(width - 24, 52, '⚙', {
            fontSize: '20px', color: '#ffd9a8', backgroundColor: '#1c0d12', padding: { x: 6, y: 1 }
        }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
        // ESC her ekranda ayarları açar (menü, bölüm seçimi, karakter, oyun)
        const openSettings = () => {
            if (!this.scene.get('Settings') || this.scene.isActive('Settings')) return;
            if (this.scene.isActive('GameOver') || this.scene.isActive('LevelClear')) return;
            const from = ['Game', 'Menu', 'LevelSelect', 'Character'].find(k => this.scene.isActive(k));
            if (!from) return;
            this.scene.pause(from);
            this.scene.launch('Settings', { from });
        };
        gear.on('pointerdown', openSettings);
        this.input.keyboard?.on('keydown-ESC', openSettings);

        this.root.add([this.heart, hpBg, this.hpFill, this.hpShine]);
        this.root.add([this.progressText, barBg, this.barFill, this.barShine,
        this.meMark, this.levelText, this.deathText, this.onlineText, gear]);

        // Canlı veriler
        net.onProgress(x => {
            this.maxX = x;
            this.setBar(true);
            this.refreshTexts();
        });

        net.onStats(({ totalDeaths: allDeaths, levelDeaths, online }) => {
            const totalDeaths = levelDeaths ?? allDeaths ?? 0;   // bu bölümdeki ölümler
            const grew = this.totalDeaths !== null && totalDeaths > this.totalDeaths;
            this.totalDeaths = totalDeaths;
            this.online = online;
            this.registry.set('totalPlayers', Math.max(1, online));
            this.registry.set('totalDeaths', totalDeaths);
            this.refreshTexts();
            if (grew) this.pulse(this.deathText);
        });

        // Canlı ölüm bildirimleri: başka biri ölünce sol üstte kısa bir yazı
        this.toasts = [];
        this.game.events.on('corpse-added', d => {
            if (d?.isMine || !this.root.visible) return;
            this.toast(`${d.emoji ?? '💀'} ${d.name ?? '???'} ${t(`died_${d.type}`)}`);
        });

        // Bölüm bitince: oyunu durdur, bitiş ekranını aç
        this.game.events.on('level-complete', d => {
            if (!this.scene.get('LevelClear') || this.scene.isActive('LevelClear')) return;
            this.scene.pause('Game');
            this.scene.launch('LevelClear', {
                level: this.registry.get('level') ?? 1,
                deaths: d?.deaths ?? 0
            });
        });
    }

    percent() {
        const lw = this.registry.get('levelWidth');
        if (!lw) return 0;
        return Phaser.Math.Clamp(Math.floor((this.maxX / lw) * 100), 0, 100);
    }

    setBar(animate) {
        const s = this.percent() / 100;
        this.tweens.killTweensOf([this.barFill, this.barShine]);
        if (animate) {
            this.tweens.add({ targets: [this.barFill, this.barShine], scaleX: s, duration: 700, ease: 'Cubic.easeOut' });
        } else {
            this.barFill.scaleX = s;
            this.barShine.scaleX = s;
        }
    }

    refreshTexts() {
        this.progressText.setText(t('hudProgress', { n: this.percent() }));
        this.levelText.setText(t('levelN', { n: this.registry.get('level') ?? 1 }));
        this.deathText.setText(t('hudDeaths', { n: this.totalDeaths ?? 0 }));
        this.onlineText.setText(t('hudOnline', { n: this.online }));
    }

    pulse(obj) {
        this.tweens.add({ targets: obj, scale: { from: 1.35, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    }

    // Can: oyun sahnesindeki hp (0-100). Sarkıt, lav ve su azaltır; ölünce sıfır
    updateHealth(time, game) {
        const player = game?.player;
        if (!player) return;
        const hp = player.dead ? 0 : Phaser.Math.Clamp((game.hp ?? 100) / 100, 0, 1);
        if (this.lastHp !== undefined && hp < this.lastHp - 0.05) {
            this.tweens.add({ targets: this.heart, scale: { from: 1.6, to: 1 }, duration: 250 });
        }
        this.lastHp = hp;
        this.hpFill.scaleX = hp;
        this.hpShine.scaleX = hp;
        const color = hp > 0.5 ? 0x5ad45a : hp > 0.25 ? 0xf2c14e : 0xff4a4a;
        this.hpFill.setFillStyle(color);
        // Az kaldıysa kalp ve çubuk yanıp söner
        const low = hp > 0 && hp <= 0.25;
        const blink = low && Math.floor(time / 150) % 2 === 0;
        this.hpFill.setAlpha(blink ? 0.4 : 1);
        this.heart.setScale(low ? 1 + 0.25 * Math.abs(Math.sin(time / 120)) : 1);
    }

    // Kayan bildirim: en fazla 3 tane, birkaç saniye sonra kaybolur
    toast(text) {
        const label = this.add.text(-400, 0, text, {
            fontFamily: FONT, fontSize: '9px', color: '#ffd9a8',
            stroke: '#1c0d12', strokeThickness: 4
        });
        this.toasts.unshift(label);
        while (this.toasts.length > 3) this.toasts.pop().destroy();
        this.toasts.forEach((l, i) => l.setY(60 + i * 16));
        this.tweens.add({ targets: label, x: BAR_X, duration: 250, ease: 'Cubic.easeOut' });
        this.tweens.add({
            targets: label, alpha: 0, delay: 3500, duration: 500,
            onComplete: () => {
                this.toasts = this.toasts.filter(l => l !== label);
                label.destroy();
            }
        });
    }

    // İlk bölümde oyunun fikrini anlatan kısa ipucu (oturumda bir kez)
    showHint() {
        const { width } = this.scale;
        const box = this.add.container(width / 2, 130).setAlpha(0);
        const bg = this.add.rectangle(0, 0, 640, 70, 0x1c0d12, 0.85).setStrokeStyle(2, 0xff8a3d);
        const style = color => ({ fontFamily: FONT, fontSize: '11px', color, align: 'center' });
        const l1 = this.add.text(0, -14, t('hint1'), style('#fff1d6')).setOrigin(0.5);
        const l2 = this.add.text(0, 14, t('hint2'), style('#ffd27a')).setOrigin(0.5);
        box.add([bg, l1, l2]);
        this.tweens.add({ targets: box, alpha: 1, duration: 400 });
        this.tweens.add({ targets: box, alpha: 0, delay: 6500, duration: 600, onComplete: () => box.destroy() });
    }

    update(time) {
        // Oyun duraklatılınca (bölüm bitti) isActive false olur, HUD da gizlenir
        const show = this.scene.isActive('Game') && !this.scene.isActive('GameOver');
        this.root.setVisible(!!show);
        this.toasts?.forEach(l => l.setVisible(!!show));
        if (!show) return;

        if (!this.hintShown && (this.registry.get('level') ?? 1) === 1) {
            this.hintShown = true;
            this.showHint();
        }

        const lw = this.registry.get('levelWidth');
        if (lw && !this.barReady) {
            this.barReady = true;
            this.setBar(false);
        }

        const game = this.scene.get('Game');
        this.updateHealth(time, game);
        if (lw && typeof game?.maxX === 'number') {
            this.meMark.x = BAR_X + 1 + (BAR_W - 2) * Phaser.Math.Clamp(game.maxX / lw, 0, 1);
        }

        if (time - (this.lastRefresh || 0) > 1000) {
            this.lastRefresh = time;
            this.refreshTexts();
        }
    }
}