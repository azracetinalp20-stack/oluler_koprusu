import Phaser from 'phaser';
import { net } from '../corpse.js';
import { preloadLangs, detectLang, setLang, t } from '../i18n.js';

const FONT = '"Press Start 2P", monospace';
const BAR_X = 24, BAR_Y = 34, BAR_W = 280, BAR_H = 10;

// Oyun sırasında üstte duran bilgi şeridi.
// Kendiliğinden başlar, sadece oyun sahnesi açıkken (ve GAME OVER yokken) görünür.
export default class HUDScene extends Phaser.Scene {
    constructor() { super({ key: 'HUD', active: true }); }

    preload() {
        // ?oyun ile menü atlanırsa dil dosyaları yine de yüklensin
        if (!this.cache.json.exists('lang-tr')) preloadLangs(this);
    }

    create() {
        setLang(this, detectLang());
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
        // Beyaz çizgi: senin ulaştığın en uzak nokta
        this.meMark = this.add.rectangle(BAR_X, BAR_Y - 3, 2, BAR_H + 6, 0xffffff).setOrigin(0.5, 0);

        // Sağ: toplam ölüm ve çevrimiçi
        this.deathText = this.add.text(width - 24, 14, '', style('10px', '#ffb3a0')).setOrigin(1, 0);
        this.onlineText = this.add.text(width - 24, 32, '', style('10px', '#b8f5a0')).setOrigin(1, 0);

        this.root.add([this.progressText, barBg, this.barFill, this.barShine,
        this.meMark, this.deathText, this.onlineText]);

        // Canlı veriler (Ecem'in network.js'i, corpse.js'teki güvenli net üzerinden)
        net.onProgress(x => {
            this.maxX = x;
            this.setBar(true);
            this.refreshTexts();
        });

        net.onStats(({ totalDeaths, online }) => {
            const grew = this.totalDeaths !== null && totalDeaths > this.totalDeaths;
            this.totalDeaths = totalDeaths;
            this.online = online;
            // GAME OVER'daki "Cesedin artık N kişi için bir köprü" cümlesi buradan beslenir
            this.registry.set('totalPlayers', Math.max(1, online));
            this.registry.set('totalDeaths', totalDeaths);
            this.refreshTexts();
            if (grew) this.pulse(this.deathText);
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
            this.tweens.add({
                targets: [this.barFill, this.barShine], scaleX: s,
                duration: 700, ease: 'Cubic.easeOut'
            });
        } else {
            this.barFill.scaleX = s;
            this.barShine.scaleX = s;
        }
    }

    refreshTexts() {
        this.progressText.setText(t('hudProgress', { n: this.percent() }));
        this.deathText.setText(t('hudDeaths', { n: this.totalDeaths ?? 0 }));
        this.onlineText.setText(t('hudOnline', { n: this.online }));
    }

    // Sayı değişince kısa bir zıplama
    pulse(obj) {
        this.tweens.add({ targets: obj, scale: { from: 1.35, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    }

    update(time) {
        const show = this.scene.isActive('Game') && !this.scene.isActive('GameOver');
        this.root.setVisible(!!show);
        if (!show) return;

        const lw = this.registry.get('levelWidth');
        if (lw && !this.barReady) {      // bölüm yüklenince çubuğu bir kere doğru yere koy
            this.barReady = true;
            this.setBar(false);
        }

        // Senin konumun: oyun sahnesinin tuttuğu en uzak nokta
        const game = this.scene.get('Game');
        if (lw && typeof game?.maxX === 'number') {
            this.meMark.x = BAR_X + 1 + (BAR_W - 2) * Phaser.Math.Clamp(game.maxX / lw, 0, 1);
        }

        // Saniyede bir yazıları tazele (dil değişirse de yakalanır)
        if (time - (this.lastRefresh || 0) > 1000) {
            this.lastRefresh = time;
            this.refreshTexts();
        }
    }
}