import Phaser from 'phaser';
import { t } from '../i18n.js';
import { addAtmosphere } from '../fx/effects.js';
import { playSfx } from '../audio.js';
import { buildCharacter, loadLook, normalizeLook, FRAME, FOOT_Y } from '../character.js';

/**
 * NASIL OYNANIR? — karakter seçildikten sonra, bölüm seçiminden önce açılan kısa tutorial.
 * 5 sayfa; her sayfada oyuncunun kendi karakteriyle oynayan küçük bir canlı sahne var.
 * İlk kez bir kere gösterilir (localStorage 'olk-tutorial'), bölüm seçimindeki "?" ile tekrar açılır.
 */
const FONT = '"Press Start 2P", monospace';
export const TUTORIAL_KEY = 'olk-tutorial';

// Canlı sahne kutusu
const BX = 250, BY = 110, BW = 460, BH = 200;
const GY = BY + 172;            // zemin çizgisi
const CX = BX + BW / 2;
const SCALE = 1.5;
const PAGES = ['move', 'bridge', 'world', 'hazards', 'goal'];

export default class TutorialScene extends Phaser.Scene {
    constructor() { super('Tutorial'); }

    init(data) {
        this.next = data?.next ?? 'LevelSelect';
    }

    create() {
        const { width, height } = this.scale;
        this.pageIndex = 0;
        this.leaving = false;
        this.demoTweens = [];
        this.demoTimers = [];

        addAtmosphere(this, 'menu');
        this.add.rectangle(0, 0, width, height, 0x0d0608, 0.6).setOrigin(0);

        // Oyuncunun kendi karakteri
        buildCharacter(this, normalizeLook(this.registry.get('look') ?? loadLook()), 'tut');
        this.makeTextures();

        this.add.text(width / 2, 30, t('tutHeader'), {
            fontFamily: FONT, fontSize: '10px', color: '#ffd9a8', stroke: '#1c0d12', strokeThickness: 4
        }).setOrigin(0.5);
        this.titleText = this.add.text(width / 2, 70, '', {
            fontFamily: FONT, fontSize: '22px', color: '#fff1d6', stroke: '#1c0d12', strokeThickness: 7,
            shadow: { offsetX: 0, offsetY: 0, color: '#ff8a3d', blur: 14, fill: true }
        }).setOrigin(0.5);

        // Sahne kutusu
        const box = this.add.graphics();
        box.fillStyle(0x140a0c, 0.9).fillRoundedRect(BX - 6, BY - 6, BW + 12, BH + 12, 12);
        box.lineStyle(3, 0xff8a3d, 1).strokeRoundedRect(BX - 6, BY - 6, BW + 12, BH + 12, 12);
        this.demo = this.add.container(0, 0);
        const maskG = this.make.graphics({ add: false }).fillRect(BX, BY, BW, BH);
        try { this.demo.setMask(maskG.createGeometryMask()); } catch (e) { }

        this.bodyText = this.add.text(width / 2, 378, '', {
            fontFamily: FONT, fontSize: '11px', color: '#fff1d6', align: 'center', lineSpacing: 10,
            stroke: '#1c0d12', strokeThickness: 4, wordWrap: { width: 820 }
        }).setOrigin(0.5);

        this.dots = PAGES.map((_, i) => this.add.circle(width / 2 + (i - 2) * 22, 446, 5, 0xffffff));

        // Butonlar
        const btn = (x, label, color, fn) => {
            const b = this.add.text(x, 496, label, {
                fontFamily: FONT, fontSize: '13px', color, stroke: '#1c0d12', strokeThickness: 5,
                padding: { x: 10, y: 8 }
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });
            b.on('pointerover', () => b.setScale(1.08));
            b.on('pointerout', () => b.setScale(1));
            b.on('pointerdown', fn);
            return b;
        };
        btn(80, t('tutSkip'), '#9a8a7a', () => this.finish());
        this.backBtn = btn(width / 2 - 150, t('tutBack'), '#ffd9a8', () => this.go(-1));
        this.nextBtn = btn(width / 2 + 150, t('tutNext'), '#ffd27a', () => this.go(1));

        const kb = this.input.keyboard;
        kb?.on('keydown-LEFT', () => this.go(-1));
        kb?.on('keydown-RIGHT', () => this.go(1));
        kb?.on('keydown-ENTER', () => this.go(1));
        kb?.on('keydown-SPACE', () => this.go(1));
        kb?.on('keydown-ESC', () => this.finish());
        this.input.on('pointerup', p => {
            const dx = p.upX - p.downX;
            if (Math.abs(dx) > 80) this.go(dx < 0 ? 1 : -1);
        });

        this.events.once('shutdown', () => this.clearDemo());
        this.showPage(0);
    }

    // ---------- yardımcılar
    makeTextures() {
        const tex = (key, w, h, draw) => {
            if (this.textures.exists(key)) return;
            const g = this.make.graphics({ add: false });
            draw(g); g.generateTexture(key, w, h); g.destroy();
        };
        tex('tut-coin', 14, 14, g => {
            g.fillStyle(0x8a5a10).fillCircle(7, 7, 7);
            g.fillStyle(0xffd23a).fillCircle(7, 7, 5.5);
            g.fillStyle(0xfff3b0).fillRect(5, 3, 2, 6);
        });
        tex('tut-dot', 6, 6, g => g.fillStyle(0xffffff).fillCircle(3, 3, 3));
    }

    d(obj) { this.demo.add(obj); return obj; }
    tw(cfg) { const x = this.tweens.add(cfg); this.demoTweens.push(x); return x; }
    later(ms, fn) { const e = this.time.delayedCall(ms, fn); this.demoTimers.push(e); return e; }

    clearDemo() {
        this.demoTweens.forEach(x => { try { x.stop(); } catch (e) { } });
        this.demoTimers.forEach(e => { try { e.remove(false); } catch (e2) { } });
        this.demoTweens = []; this.demoTimers = [];
        this.demo?.removeAll(true);
    }

    man(x, y = GY) {
        const s = this.d(this.add.sprite(x, y, 'tut', 0).setOrigin(0.5, FOOT_Y / FRAME).setScale(SCALE));
        s.play('tut-idle');
        return s;
    }

    stone(x, y = GY) {
        const frames = this.anims.get('tut-die')?.frames ?? [];
        const s = this.d(this.add.sprite(x, y, 'tut', 0).setOrigin(0.5, FOOT_Y / FRAME).setScale(SCALE));
        if (frames.length) s.setFrame(frames[frames.length - 1].textureFrame);
        s.setTint(0x9c97a2);
        return s;
    }

    ground(x0, x1, color = 0x5a3a2a) {
        const g = this.d(this.add.graphics());
        g.fillStyle(color).fillRect(x0, GY, x1 - x0, BY + BH - GY);
        g.fillStyle(0xc87a3a).fillRect(x0, GY, x1 - x0, 4);
        return g;
    }

    float(x, y, text, color = '#ffd27a') {
        const tx = this.d(this.add.text(x, y, text, {
            fontFamily: FONT, fontSize: '9px', color, stroke: '#1c0d12', strokeThickness: 3, padding: { top: 2, bottom: 2 }
        }).setOrigin(0.5));
        this.tw({ targets: tx, y: y - 22, alpha: 0, duration: 1100, onComplete: () => tx.destroy() });
    }

    walk(s, toX, duration, onComplete) {
        s.play('tut-walk');
        s.setFlipX(toX < s.x);
        return this.tw({ targets: s, x: toX, duration, onComplete: () => { s.play('tut-idle'); onComplete?.(); } });
    }

    hop(s, h = 46) {
        s.play('tut-jump');
        this.tw({
            targets: s, y: s.y - h, duration: 260, yoyo: true, ease: 'Quad.easeOut',
            onComplete: () => s.play('tut-walk')
        });
    }

    // ---------- sayfalar
    go(dir) {
        if (this.leaving) return;
        const n = this.pageIndex + dir;
        if (n < 0) return;
        if (n >= PAGES.length) { this.finish(); return; }
        playSfx('coin');
        this.showPage(n);
    }

    showPage(i) {
        this.pageIndex = i;
        this.clearDemo();
        const id = PAGES[i];
        this.titleText.setText(`${i + 1}/${PAGES.length} · ${t(`tut_${id}_title`)}`);
        this.bodyText.setText(t(`tut_${id}_text`)).setAlpha(0);
        this.tweens.add({ targets: this.bodyText, alpha: 1, duration: 300 });
        this.dots.forEach((dot, k) => dot.setFillStyle(k === i ? 0xff8a3d : 0x5a4a40).setScale(k === i ? 1.3 : 1));
        this.backBtn.setVisible(i > 0);
        this.nextBtn.setText(i === PAGES.length - 1 ? t('tutStart') : t('tutNext'));
        this[`demo_${id}`]();
    }

    // 1) Hareket: yürü + zıpla, basılan tuş yanar
    demo_move() {
        this.ground(BX, BX + BW);
        const cap = (x, label) => this.d(this.add.text(x, BY + 26, label, {
            fontFamily: FONT, fontSize: '10px', color: '#fff1d6', backgroundColor: '#3a2a20',
            padding: { x: 8, y: 6 }
        }).setOrigin(0.5));
        const left = cap(BX + 40, '←'), right = cap(BX + 82, '→');
        const up = cap(BX + BW - 110, '↑'), space = cap(BX + BW - 50, 'SPACE');
        const lit = (c, on) => c.setBackgroundColor(on ? '#ff8a3d' : '#3a2a20');

        const s = this.man(BX + 80);
        const run = toRight => {
            lit(right, toRight); lit(left, !toRight);
            this.walk(s, toRight ? BX + BW - 80 : BX + 80, 2200, () => run(!toRight));
        };
        run(true);
        const jump = () => {
            lit(up, true); lit(space, true);
            this.hop(s);
            this.later(380, () => { lit(up, false); lit(space, false); });
            this.later(1300, jump);
        };
        this.later(700, jump);
    }

    // 2) Öl, köprü ol: dikenli çukura düşer, cesedi taş platform olur, sonraki geçer
    demo_bridge() {
        const P0 = CX - 36, P1 = CX + 36;
        this.ground(BX, P0); this.ground(P1, BX + BW);
        const pit = this.d(this.add.graphics());
        pit.fillStyle(0x0a0406).fillRect(P0, GY, P1 - P0, BY + BH - GY);
        pit.fillStyle(0xd83a3a);
        for (let x = P0 + 2; x < P1 - 8; x += 12) pit.fillTriangle(x, BY + BH, x + 6, BY + BH - 14, x + 12, BY + BH);

        const objs = [];
        const keep = o => { objs.push(o); return o; };
        const cycle = () => {
            objs.splice(0).forEach(o => o.destroy());
            const a = keep(this.man(BX + 40));
            this.walk(a, CX, 1500, () => {
                a.play('tut-fall');
                this.tw({
                    targets: a, y: BY + BH - 6, duration: 320, ease: 'Quad.easeIn', onComplete: () => {
                        a.play('tut-die');
                        for (let k = 0; k < 10; k++) {
                            const p = keep(this.d(this.add.image(CX, BY + BH - 14, 'tut-dot').setTint(0xc8202a).setScale(0.8)));
                            this.tw({ targets: p, x: CX + Phaser.Math.Between(-30, 30), y: p.y - Phaser.Math.Between(10, 40), alpha: 0, duration: 500 });
                        }
                        this.later(600, () => {
                            a.setVisible(false);
                            const slab = keep(this.d(this.add.rectangle(CX, GY + 7, P1 - P0, 14, 0x6b6670).setStrokeStyle(2, 0x8d8894)));
                            const st = keep(this.stone(CX, GY));
                            slab.setScale(1, 0); st.setAlpha(0);
                            this.tw({ targets: slab, scaleY: 1, duration: 250 });
                            this.tw({ targets: st, alpha: 1, duration: 300 });
                            this.float(CX, GY - 30, t('tutBridgeMade'));
                        });
                        this.later(1300, () => {
                            const b = keep(this.man(BX + 40));
                            b.setAlpha(0);
                            this.tw({ targets: b, alpha: 1, duration: 300 });
                            this.walk(b, BX + BW - 40, 2600);
                            this.later(1200, () => this.hop(b, 18));
                            this.later(3500, cycle);
                        });
                    }
                });
            });
        };
        cycle();
    }

    // 3) Dünya seni taşır: başka oyuncuların cesetleri lav gölünü köprüye çevirir
    demo_world() {
        const L0 = CX - 120, L1 = CX + 120;
        this.ground(BX, L0); this.ground(L1, BX + BW);
        const lava = this.d(this.add.rectangle(L0, GY + 6, L1 - L0, BY + BH - GY, 0xff6a1a).setOrigin(0));
        this.tw({ targets: lava, alpha: 0.7, duration: 500, yoyo: true, repeat: -1 });
        this.d(this.add.text(BX + 12, BY + 12, t('tutLive'), {
            fontFamily: FONT, fontSize: '9px', color: '#b8f5a0', stroke: '#1c0d12', strokeThickness: 3
        }));

        const names = ['AZR', 'CAN', 'EFE'], emo = ['💀', '🫡', '🔥'];
        const objs = [];
        const keep = o => { objs.push(o); return o; };
        const cycle = () => {
            objs.splice(0).forEach(o => o.destroy());
            names.forEach((name, i) => this.later(300 + i * 650, () => {
                const x = L0 + 40 + i * 80;
                const slab = keep(this.d(this.add.rectangle(x, GY + 7, 80, 14, 0x6b6670).setStrokeStyle(2, 0x8d8894)));
                const st = keep(this.stone(x, GY));
                const tag = keep(this.d(this.add.text(x, GY - 34, `${name} ${emo[i]}`, {
                    fontFamily: FONT, fontSize: '8px', color: '#fff1d6', stroke: '#1c0d12', strokeThickness: 3, padding: { top: 2, bottom: 2 }
                }).setOrigin(0.5)));
                [slab, st].forEach(o => { o.y -= 60; this.tw({ targets: o, y: o.y + 60, duration: 300, ease: 'Bounce.easeOut' }); });
                tag.setScale(0); this.tw({ targets: tag, scale: 1, duration: 300, delay: 200, ease: 'Back.easeOut' });
            }));
            this.later(2400, () => {
                objs.filter(o => o.type === 'Text').forEach(o => this.tw({ targets: o, alpha: 0.35, duration: 300 }));
                const m = keep(this.man(BX + 30));
                const thanked = new Set();
                const tween = this.walk(m, BX + BW - 30, 3200);
                tween.on?.('update', () => {
                    names.forEach((name, i) => {
                        const x = L0 + 40 + i * 80;
                        if (!thanked.has(i) && Math.abs(m.x - x) < 6) { thanked.add(i); this.float(x, GY - 50, `🙏 ${name}`); }
                    });
                });
                this.later(3900, cycle);
            });
        };
        cycle();
    }

    // 4) Tehlikeler + can barı
    demo_hazards() {
        this.ground(BX, BX + BW);
        // Can barı
        this.d(this.add.text(CX - 118, BY + 22, '❤', { fontFamily: FONT, fontSize: '12px', color: '#ff4a5a', padding: { top: 2, bottom: 2 } }).setOrigin(0.5));
        this.d(this.add.rectangle(CX, BY + 22, 200, 12, 0x2a1418).setStrokeStyle(2, 0x1c0d12));
        const fill = this.d(this.add.rectangle(CX - 100, BY + 22, 200, 12, 0xff4a5a).setOrigin(0, 0.5));
        const chain = this.tweens.chain({
            loop: -1, tweens: [
                { targets: fill, scaleX: 0.65, duration: 250, delay: 900 },
                { targets: fill, scaleX: 0.25, duration: 250, delay: 900 },
                { targets: fill, scaleX: 1, duration: 1600, delay: 500 }
            ]
        });
        this.demoTweens.push(chain);

        const label = (x, text, color) => this.d(this.add.text(x, GY + 16, text, {
            fontFamily: FONT, fontSize: '8px', color, align: 'center', lineSpacing: 4,
            stroke: '#1c0d12', strokeThickness: 3, padding: { top: 2, bottom: 2 }
        }).setOrigin(0.5, 0));
        const cols = [BX + 62, BX + 178, BX + 292, BX + 400];

        // Diken
        const sp = this.d(this.add.graphics());
        sp.fillStyle(0xd83a3a);
        for (let k = -1; k <= 1; k++) sp.fillTriangle(cols[0] + k * 14 - 7, GY, cols[0] + k * 14, GY - 18, cols[0] + k * 14 + 7, GY);
        label(cols[0], t('tutSpike'), '#ff8a8a');

        // Sarkıt: tepeden düşer
        this.d(this.add.rectangle(cols[1], BY + 46, 40, 10, 0x6a5a50));
        const st = this.d(this.add.triangle(cols[1], BY + 60, 0, 0, 16, 0, 8, 22, 0xb8a898));
        this.tw({ targets: st, y: GY - 12, duration: 500, ease: 'Quad.easeIn', repeat: -1, repeatDelay: 900, hold: 200,
            onRepeat: () => st.setAlpha(1) });
        label(cols[1], '-35 ❤', '#ffd27a');

        // Lava
        const lv = this.d(this.add.rectangle(cols[2], GY + 2, 70, 12, 0xff6a1a));
        this.tw({ targets: lv, alpha: 0.6, duration: 400, yoyo: true, repeat: -1 });
        label(cols[2], '-40 ❤', '#ffd27a');

        // Su: baloncuklar
        this.d(this.add.rectangle(cols[3], GY + 2, 70, 12, 0x2a7ad8, 0.9));
        for (let k = 0; k < 4; k++) {
            const b = this.d(this.add.circle(cols[3] - 18 + k * 12, GY - 2, 3).setStrokeStyle(1, 0xbfe6ff));
            this.tw({ targets: b, y: GY - 50, alpha: 0, duration: 1200, delay: k * 300, repeat: -1 });
        }
        label(cols[3], t('tutWater'), '#8fd0ff');
    }

    // 5) Hedef: coin topla, bölüm sonuna ulaş
    demo_goal() {
        this.ground(BX, BX + BW);
        const gx = BX + BW - 46;
        const glow = this.d(this.add.rectangle(gx, GY - 60, 30, 120, 0xffe6a0, 0.35));
        this.tw({ targets: glow, alpha: 0.12, duration: 600, yoyo: true, repeat: -1 });
        this.d(this.add.rectangle(gx, GY - 40, 3, 80, 0xd8d0c0));
        this.d(this.add.triangle(gx + 14, GY - 72, 0, 0, 24, 8, 0, 16, 0xff8a3d));

        const counter = this.d(this.add.text(BX + BW - 14, BY + 14, '🪙 0', {
            fontFamily: FONT, fontSize: '10px', color: '#ffd23a', stroke: '#1c0d12', strokeThickness: 3, padding: { top: 2, bottom: 2 }
        }).setOrigin(1, 0));

        const objs = [];
        const cycle = () => {
            objs.splice(0).forEach(o => o.destroy());
            let got = 0; counter.setText('🪙 0');
            const coins = [];
            for (let k = 0; k < 7; k++) {
                const c = this.d(this.add.image(BX + 110 + k * 36, GY - 22, 'tut-coin'));
                this.tw({ targets: c, scaleX: 0.2, duration: 350, yoyo: true, repeat: -1, delay: k * 80 });
                coins.push(c); objs.push(c);
            }
            const m = this.man(BX + 40); objs.push(m);
            const tween = this.walk(m, gx, 3000, () => {
                const done = this.d(this.add.text(CX - 30, BY + 70, 'LEVEL CLEAR!', {
                    fontFamily: FONT, fontSize: '16px', color: '#ffd27a', stroke: '#1c0d12', strokeThickness: 5
                }).setOrigin(0.5).setScale(0));
                objs.push(done);
                this.tw({ targets: done, scale: 1, duration: 350, ease: 'Back.easeOut' });
                this.later(1600, cycle);
            });
            tween.on?.('update', () => {
                coins.forEach(c => {
                    if (c.active && !c.taken && Math.abs(c.x - m.x) < 8) {
                        c.taken = true; got++; counter.setText(`🪙 ${got}`);
                        this.tw({ targets: c, y: c.y - 18, alpha: 0, duration: 300 });
                    }
                });
            });
        };
        cycle();
    }

    finish() {
        if (this.leaving) return;
        this.leaving = true;
        try { localStorage.setItem(TUTORIAL_KEY, '1'); } catch (e) { }
        playSfx('coin');
        this.cameras.main.flash(250, 255, 230, 200);
        const target = this.scene.get(this.next) ? this.next : 'Game';
        this.time.delayedCall(300, () => this.scene.start(target));
    }
}
