import Phaser from 'phaser';
import { t, getLang } from '../i18n.js';
import { addAtmosphere } from '../fx/effects.js';
import { getUnlocked, getPersonalCleared, watchGlobalCleared } from '../progress.js';
import { playSfx } from '../audio.js';
import * as network from '../network.js';
import { prepareLevel } from '../levels/levelgen.js';
import { buildCharacter, loadLook, normalizeLook } from '../character.js';

const FONT = '"Press Start 2P", monospace';
const COLS = 5, ROWS = 2, PER_PAGE = COLS * ROWS;
const CARD = 120, GAP = 28;

export default class LevelSelectScene extends Phaser.Scene {
    constructor() { super('LevelSelect'); }

    create() {
        const { width, height } = this.scale;
        this.leaving = false;

        addAtmosphere(this, 'menu');
        // Arka planı biraz karart, kartlar öne çıksın
        this.add.rectangle(0, 0, width, height, 0x0d0608, 0.55).setOrigin(0);

        this.add.text(width / 2, 60, t('levelsTitle'), {
            fontFamily: FONT, fontSize: '26px', color: '#fff1d6',
            stroke: '#1c0d12', strokeThickness: 8,
            shadow: { offsetX: 0, offsetY: 0, color: '#ff8a3d', blur: 16, fill: true }
        }).setOrigin(0.5);

        // Açılışta, açık olan en son bölümün sayfası gösterilir
        this.page = Math.floor((getUnlocked() - 1) / PER_PAGE);
        this.cards = this.add.container(0, 0);

        this.pageText = this.add.text(width / 2, height - 40, '', {
            fontFamily: FONT, fontSize: '10px', color: '#ffd9a8', stroke: '#1c0d12', strokeThickness: 4
        }).setOrigin(0.5);

        const arrow = (x, label, dir) => {
            const a = this.add.text(x, height / 2 + 20, label, {
                fontFamily: FONT, fontSize: '28px', color: '#fff1d6', stroke: '#1c0d12', strokeThickness: 6
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });
            a.on('pointerdown', () => this.changePage(dir));
            return a;
        };
        this.prevBtn = arrow(48, '<', -1);
        arrow(width - 48, '>', 1);   // sağa sonsuza kadar gidilir

        this.input.keyboard?.on('keydown-LEFT', () => this.changePage(-1));
        this.input.keyboard?.on('keydown-RIGHT', () => this.changePage(1));
        this.input.keyboard?.on('keydown-ENTER', () => this.play(getUnlocked()));
        this.input.keyboard?.on('keydown-C', () => this.editCharacter());
        this.input.keyboard?.on('keydown-H', () => this.openTutorial());

        this.addCharacterButton();
        this.addTutorialButton();

        // Telefonda sola/sağa kaydırarak sayfa değiştirme
        this.input.on('pointerup', p => {
            const dx = p.upX - p.downX;
            if (Math.abs(dx) > 80) this.changePage(dx < 0 ? 1 : -1);
        });

        this.drawPage();

        // Dünyada biri yeni bir bölüm bitirirse kartlar canlı güncellenir
        const stop = watchGlobalCleared(() => this.drawPage());
        this.events.once('shutdown', () => {
            stop();
            (this.statSubs ?? []).forEach(off => typeof off === 'function' && off());
        });
    }

    changePage(dir) {
        const next = Math.max(0, this.page + dir);
        if (next === this.page) return;
        this.page = next;
        this.drawPage();
    }

    drawPage() {
        this.cards.removeAll(true);
        (this.statSubs ?? []).forEach(off => typeof off === 'function' && off());
        this.statSubs = [];
        const { width } = this.scale;
        const unlocked = getUnlocked();
        const cleared = getPersonalCleared();
        const first = this.page * PER_PAGE + 1;
        const totalW = COLS * CARD + (COLS - 1) * GAP;
        const x0 = (width - totalW) / 2 + CARD / 2;
        const y0 = 180;

        for (let i = 0; i < PER_PAGE; i++) {
            const n = first + i;
            const x = x0 + (i % COLS) * (CARD + GAP);
            const y = y0 + Math.floor(i / COLS) * (CARD + GAP);
            this.cards.add(this.makeCard(x, y, n, n <= unlocked, n <= cleared, n === unlocked));
        }
        this.pageText.setText(`${first} - ${first + PER_PAGE - 1}`);
        this.prevBtn.setVisible(this.page > 0);
    }

    makeCard(x, y, n, open, done, isNext) {
        const c = this.add.container(x, y);
        const g = this.add.graphics();
        const border = done ? 0xc9b37e : open ? 0xff8a3d : 0x3a2a30;
        g.fillStyle(open ? 0x2a1c12 : 0x120a0c, 0.92);
        g.fillRoundedRect(-CARD / 2, -CARD / 2, CARD, CARD, 10);
        g.lineStyle(3, border, 1);
        g.strokeRoundedRect(-CARD / 2, -CARD / 2, CARD, CARD, 10);
        c.add(g);
        c.setSize(CARD, CARD).setInteractive({ useHandCursor: open });

        if (open) {
            c.add(this.add.text(0, -10, String(n), {
                fontFamily: FONT, fontSize: n > 99 ? '22px' : '30px', color: '#fff1d6',
                stroke: '#1c0d12', strokeThickness: 6
            }).setOrigin(0.5));
            // Bu bölümde dünyada kaç kişi öldü (canlı)
            const stat = this.add.text(0, 18, '', {
                fontFamily: FONT, fontSize: '8px', color: '#c8b8a0'
            }).setOrigin(0.5);
            c.add(stat);
            try {
                this.statSubs.push(network.onStats(s => stat.setText(t('cardDeaths', { n: s.levelDeaths ?? 0 })), n));
            } catch (e) { }
            c.add(this.add.text(0, 36, done ? '★' : t('newLevel'), {
                fontFamily: FONT, fontSize: '10px', color: done ? '#ffd27a' : '#ff8a3d'
            }).setOrigin(0.5));

            c.on('pointerover', () => c.setScale(1.06));
            c.on('pointerout', () => c.setScale(1));
            c.on('pointerdown', () => this.play(n));

            // Sıradaki bölüm hafifçe nabız gibi atar
            if (isNext) {
                this.tweens.add({ targets: c, scale: 1.05, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            }
        } else {
            // Kilit simgesi
            const lock = this.add.graphics();
            lock.lineStyle(4, 0x6b5a5e);
            lock.beginPath();
            lock.arc(0, -10, 12, Math.PI, 0);
            lock.strokePath();
            lock.fillStyle(0x6b5a5e);
            lock.fillRoundedRect(-17, -10, 34, 26, 4);
            lock.fillStyle(0x120a0c);
            lock.fillRect(-2, -2, 4, 10);
            c.add(lock);
            c.add(this.add.text(0, 40, String(n), {
                fontFamily: FONT, fontSize: '12px', color: '#5a4a4e'
            }).setOrigin(0.5));

            // Kilitliye basınca "hayır" titremesi
            c.on('pointerdown', () => {
                this.tweens.add({ targets: c, x: x + 6, duration: 50, yoyo: true, repeat: 3 });
            });
        }
        return c;
    }

    /** Sağ üst: karakteri düzenle (karakter ekranı, oradan mağaza). HAZIR deyince buraya döner. */
    addCharacterButton() {
        if (!this.scene.get('Character')) return;
        const { width } = this.scale;
        const x = width - 112, y = 60, w = 176, h = 64;
        const label = t('levelsCharacter') !== 'levelsCharacter'
            ? t('levelsCharacter')
            : (getLang() === 'en' ? 'CHARACTER' : 'KARAKTER');

        const btn = this.add.container(x, y);
        const g = this.add.graphics();
        g.fillStyle(0x2a1c12, 0.92);
        g.fillRoundedRect(-w / 2, -h / 2, w, h, 10);
        g.lineStyle(3, 0xff8a3d, 1);
        g.strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
        btn.add(g);

        // Karakterin kendisi (kayıtlı görünüm), hafifçe nefes alır
        const look = normalizeLook(this.registry.get('look') ?? loadLook());
        buildCharacter(this, look, 'portrait');
        const portrait = this.add.sprite(-w / 2 + 34, 2, 'portrait', 0).setScale(1.25);
        portrait.play('portrait-idle');
        btn.add(portrait);

        btn.add(this.add.text(20, 0, label, {
            fontFamily: FONT, fontSize: '10px', color: '#fff1d6', stroke: '#1c0d12', strokeThickness: 4
        }).setOrigin(0.5));

        btn.setSize(w, h).setInteractive({ useHandCursor: true });
        btn.on('pointerover', () => btn.setScale(1.06));
        btn.on('pointerout', () => btn.setScale(1));
        btn.on('pointerdown', () => this.editCharacter());
    }

    // Sol üst: "? NASIL OYNANIR" — tutorial'ı tekrar açar
    addTutorialButton() {
        if (!this.scene.get('Tutorial')) return;
        const x = 112, y = 60, w = 176, h = 64;
        const btn = this.add.container(x, y);
        const g = this.add.graphics();
        g.fillStyle(0x2a1c12, 0.92).fillRoundedRect(-w / 2, -h / 2, w, h, 10);
        g.lineStyle(3, 0xff8a3d, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 10);
        btn.add(g);
        btn.add(this.add.text(-w / 2 + 30, 0, '?', {
            fontFamily: FONT, fontSize: '26px', color: '#ffd27a', stroke: '#1c0d12', strokeThickness: 5
        }).setOrigin(0.5));
        btn.add(this.add.text(18, 0, t('tutButton'), {
            fontFamily: FONT, fontSize: '9px', color: '#fff1d6', align: 'center', lineSpacing: 6,
            stroke: '#1c0d12', strokeThickness: 4
        }).setOrigin(0.5));
        btn.setSize(w, h).setInteractive({ useHandCursor: true });
        btn.on('pointerover', () => btn.setScale(1.06));
        btn.on('pointerout', () => btn.setScale(1));
        btn.on('pointerdown', () => this.openTutorial());
    }

    openTutorial() {
        if (this.leaving || !this.scene.get('Tutorial')) return;
        this.leaving = true;
        playSfx('coin');
        this.scene.start('Tutorial', { next: 'LevelSelect' });
    }

    editCharacter() {
        if (this.leaving || !this.scene.get('Character')) return;
        this.leaving = true;
        playSfx('coin');
        this.scene.start('Character');
    }

    play(n) {
        if (this.leaving || n > getUnlocked()) return;
        this.leaving = true;
        this.registry.set('level', n);
        playSfx('coin');
        this.cameras.main.flash(250, 255, 220, 180);
        // level: arkadaşının şu anki koduyla uyumlu; levelNumber: bölüm üreticisi için
        this.time.delayedCall(300, () => {
            const key = prepareLevel(this, n);   // haritayı üret, zemini temaya göre boya
            this.scene.start('Game', { level: key, levelNumber: n });
        });
    }
}