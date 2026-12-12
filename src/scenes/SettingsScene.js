import Phaser from 'phaser';
import { t, setLang, getLang } from '../i18n.js';
import { getSettings, setSetting } from '../settings.js';
import { playSfx } from '../audio.js';

const FONT = '"Press Start 2P", monospace';
const PANEL_W = 600, PANEL_H = 500;

// Ayarlar: menüden ya da oyun sırasında açılır. Altındaki sahne duraklatılır, kapanınca devam eder.
export default class SettingsScene extends Phaser.Scene {
  constructor() { super('Settings'); }

  init(data) {
    this.from = data?.from ?? 'Menu';
    this.startLang = data?.startLang ?? getLang();
    this.resetArmed = false;
  }

  create() {
    const { width, height } = this.scale;
    const cx = width / 2, top = (height - PANEL_H) / 2;

    // Karartma ve panel
    this.add.rectangle(0, 0, width, height, 0x0d0608, 0.75).setOrigin(0).setInteractive();
    const g = this.add.graphics();
    g.fillStyle(0x1c0d12, 0.96);
    g.fillRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 12);
    g.lineStyle(3, 0xff8a3d, 1);
    g.strokeRoundedRect(cx - PANEL_W / 2, top, PANEL_W, PANEL_H, 12);

    this.add.text(cx, top + 36, t('settingsTitle'), {
      fontFamily: FONT, fontSize: '20px', color: '#fff1d6',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff8a3d', blur: 12, fill: true }
    }).setOrigin(0.5);

    this.labelX = cx - PANEL_W / 2 + 36;
    this.controlX = cx + 130;
    let y = top + 96;
    const step = 52;

    this.musicRow = this.volumeRow(y, 'setMusic', 'music', false); y += step;
    this.sfxRow = this.volumeRow(y, 'setSfx', 'sfx', true); y += step;
    this.langRow = this.toggleRow(y, 'setLang', () => getLang().toUpperCase(), () => {
      setLang(this, getLang() === 'tr' ? 'en' : 'tr');
      this.scene.restart({ from: this.from, startLang: this.startLang });   // yazılar yeni dilde
    }); y += step;
    this.crtRow = this.toggleRow(y, 'setCrt', () => (getSettings().crt ? t('on') : t('off')), () => {
      const on = !getSettings().crt;
      setSetting('crt', on);
      this.scene.setVisible(on, 'CRT');
    }); y += step;
    this.fullRow = this.toggleRow(y, 'setFull', () => (this.scale.isFullscreen ? t('on') : t('off')), () => {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
      this.time.delayedCall(200, () => this.refresh());
    }); y += step;

    // Karakteri düzenle: karakter tasarlama ekranına gider
    this.button(cx, y + 6, t('editCharacter'), '#ffd27a', () => this.editCharacter());

    // İlerlemeyi sıfırla: yanlışlıkla basılmasın diye iki kez basılır
    this.resetBtn = this.button(cx, y + 54, t('resetProgress'), '#ffb3a0', () => this.onReset());

    // Geri
    this.button(cx, top + PANEL_H - 34, t('back'), '#fff1d6', () => this.close());
    this.input.keyboard?.on('keydown-ESC', () => this.close());

    this.refresh();
  }

  // ------------------------------------------------------------------ satırlar

  label(y, key) {
    this.add.text(this.labelX, y, t(key), { fontFamily: FONT, fontSize: '12px', color: '#ffd9a8' })
      .setOrigin(0, 0.5);
  }

  volumeRow(y, labelKey, settingKey, preview) {
    this.label(y, labelKey);
    const bars = [];
    for (let i = 0; i < 10; i++) {
      bars.push(this.add.rectangle(this.controlX - 75 + i * 15, y, 11, 18, 0xff8a3d).setOrigin(0, 0.5));
    }
    const change = d => {
      const v = Phaser.Math.Clamp(getSettings()[settingKey] + d, 0, 10);
      setSetting(settingKey, v);
      if (preview) playSfx('coin');
      this.refresh();
    };
    this.arrow(this.controlX - 100, y, '<', () => change(-1));
    this.arrow(this.controlX + 100, y, '>', () => change(1));
    return { bars, settingKey };
  }

  toggleRow(y, labelKey, valueFn, onPress) {
    this.label(y, labelKey);
    const value = this.add.text(this.controlX, y, '', {
      fontFamily: FONT, fontSize: '12px', color: '#fff1d6',
      backgroundColor: '#2a1c12', padding: { x: 12, y: 8 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    value.on('pointerdown', () => { onPress(); this.refresh(); });
    return { value, valueFn };
  }

  arrow(x, y, label, onPress) {
    const a = this.add.text(x, y, label, {
      fontFamily: FONT, fontSize: '14px', color: '#fff1d6',
      backgroundColor: '#2a1c12', padding: { x: 8, y: 6 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    a.on('pointerdown', () => {
      onPress();
      this.tweens.add({ targets: a, scale: { from: 1.25, to: 1 }, duration: 120 });
    });
  }

  button(x, y, label, color, onPress) {
    const b = this.add.text(x, y, label, {
      fontFamily: FONT, fontSize: '12px', color,
      backgroundColor: '#2a1c12', padding: { x: 14, y: 10 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    b.on('pointerover', () => b.setAlpha(0.8));
    b.on('pointerout', () => b.setAlpha(1));
    b.on('pointerdown', onPress);
    return b;
  }

  refresh() {
    const s = getSettings();
    for (const row of [this.musicRow, this.sfxRow]) {
      row.bars.forEach((bar, i) => bar.setFillStyle(i < s[row.settingKey] ? 0xff8a3d : 0x3a2a30));
    }
    for (const row of [this.langRow, this.crtRow, this.fullRow]) row.value.setText(row.valueFn());
  }

  onReset() {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.resetBtn.setText(t('resetConfirm')).setColor('#ff5a5a');
      this.time.delayedCall(3000, () => {
        if (!this.resetArmed) return;
        this.resetArmed = false;
        this.resetBtn.setText(t('resetProgress')).setColor('#ffb3a0');
      });
      return;
    }
    this.resetArmed = false;
    try { localStorage.removeItem('olk-cleared'); } catch (e) { }
    this.resetBtn.setText(t('resetDone')).setColor('#b8f5a0');
    this.cameras.main.flash(200, 255, 255, 255);
  }

  editCharacter() {
    if (!this.scene.get('Character')) return;
    this.scene.stop(this.from);
    if (this.from === 'Game') this.scene.stop('Game');
    this.scene.start('Character');   // bu sahneyi kapatıp karakter ekranını açar
  }

  close() {
    const langChanged = getLang() !== this.startLang;
    this.scene.stop();
    if (this.from === 'Menu' && langChanged) {
      this.scene.stop('Menu');
      this.scene.start('Menu');            // menü yeni dilde açılsın
    } else {
      this.scene.resume(this.from);
    }
  }
}
