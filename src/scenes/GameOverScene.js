import Phaser from 'phaser';
import { t } from '../i18n.js';
import { deathSmoke } from '../fx/effects.js';
import { playSfx as audioSfx } from '../audio.js';

const FONT = '"Press Start 2P", monospace';

export default class GameOverScene extends Phaser.Scene {
    constructor() { super('GameOver'); }

    init(data) {
        this.deathData = data || {};   // { x, y, type } oyun sahnesinden gelir
        this.done = false;
    }

    // Belli bir süre bekle
    wait(ms) {
        return new Promise(resolve => this.time.delayedCall(ms, resolve));
    }

    // Daktilo efekti: harf harf yazar
    typeText(textObj, full, speed = 45) {
        return new Promise(resolve => {
            let i = 0;
            this.time.addEvent({
                delay: speed,
                repeat: full.length - 1,
                callback: () => {
                    i++;
                    textObj.setText(full.slice(0, i));
                    if (i >= full.length) resolve();
                }
            });
        });
    }

    // Ses dosyası eklendiyse çal, yoksa sessiz geç
    playSfx(key) {
        const name = String(key).replace('sfx-', '');
        if (name !== 'death') audioSfx(name);   // ölüm sesini audio.js zaten çalıyor
    }

    async create() {
        const { width, height } = this.scale;
        const cam = this.cameras.main;

        // 1) Ekranı karart, kırmızı flaş ve sarsıntı
        const shade = this.add.rectangle(0, 0, width, height, 0x000000).setOrigin(0).setAlpha(0);
        this.tweens.add({ targets: shade, alpha: 0.75, duration: 400 });
        cam.flash(300, 139, 0, 0);
        cam.shake(400, 0.02);
        this.playSfx('sfx-death');

        // Duman: oyun sahnesi varsa orada cesedin üstünde çıkar; yoksa (test) burada
        if (!this.scene.get('Game')) {
            deathSmoke(this, width / 2, height / 2, this.deathData.type ?? 'lava');
        }

        // 2) GAME OVER yukarıdan zıplayarak düşer
        const over = this.add.text(width / 2, -60, 'GAME OVER', {
            fontFamily: FONT, fontSize: '48px', color: '#c0392b',
            shadow: { offsetX: 0, offsetY: 0, color: '#ff0000', blur: 20, fill: true }
        }).setOrigin(0.5);
        this.tweens.add({ targets: over, y: height * 0.3, duration: 900, ease: 'Bounce.easeOut' });
        await this.wait(1100);

        // 3) CONTINUE? 9... 8... 7...
        const cont = this.add.text(width / 2, height * 0.5, '', {
            fontFamily: FONT, fontSize: '20px', color: '#d8d8d8'
        }).setOrigin(0.5);

        for (const n of [9, 8, 7]) {
            cont.setText(`CONTINUE? ${n}`);
            this.playSfx('sfx-countdown');
            this.tweens.add({ targets: cont, scale: { from: 1.3, to: 1 }, duration: 300 });
            await this.wait(800);
        }

        // 4) Sürpriz: geri sayım aniden kesilir
        cam.flash(120, 255, 255, 255);
        cam.shake(150, 0.01);
        cont.destroy();
        this.tweens.add({ targets: over, alpha: 0.25, duration: 400 });

        // 5) "Ama kaybetmedin." + köprü cümlesi
        const line1 = this.add.text(width / 2, height * 0.5, '', {
            fontFamily: FONT, fontSize: '18px', color: '#ffffff'
        }).setOrigin(0.5);
        await this.typeText(line1, t('notLost'));
        await this.wait(500);

        const players = this.registry.get('totalPlayers') ?? 1;   // backend dolduracak
        const line2 = this.add.text(width / 2, height * 0.6, '', {
            fontFamily: FONT, fontSize: '12px', color: '#c9b37e',
            align: 'center', wordWrap: { width: width * 0.8 }
        }).setOrigin(0.5);
        await this.typeText(line2, t('bridge', { n: players }), 35);
        await this.wait(700);

        // 6) Devam etmek için dokun
        const tap = this.add.text(width / 2, height * 0.8, t('tapContinue'), {
            fontFamily: FONT, fontSize: '12px', color: '#9a9a9a'
        }).setOrigin(0.5);
        this.tweens.add({ targets: tap, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

        const next = () => {
            if (this.done) return;
            this.done = true;
            if (this.scene.get('Game')) {
                this.game.events.emit('continue');   // oyun sahnesi karakteri yeniden doğurur
                this.scene.stop();
            } else {
                this.scene.start('Menu');            // test modu: menüye dön
            }
        };
        this.input.once('pointerdown', next);
        this.input.keyboard?.once('keydown', next);
    }
}