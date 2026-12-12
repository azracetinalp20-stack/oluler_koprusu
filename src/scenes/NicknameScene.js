import Phaser from 'phaser';
import { t } from '../i18n.js';

const FONT = '"Press Start 2P", monospace';

export default class NicknameScene extends Phaser.Scene {
    constructor() { super('Nickname'); }

    create() {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('#121216');

        // Başlık: atari geleneği, her dilde İngilizce
        this.add.text(width / 2, height * 0.28, 'ENTER YOUR NAME', {
            fontFamily: FONT, fontSize: '20px', color: '#d8d8d8'
        }).setOrigin(0.5);

        // Daha önce girilen takma adı hatırla
        let saved = '';
        try { saved = localStorage.getItem('nickname') || ''; } catch (e) { }

        // Gerçek HTML input: telefonda klavye açılır
        const form = this.add.dom(width / 2, height * 0.46).createFromHTML(`
      <input type="text" name="nick" maxlength="10" autocomplete="off" spellcheck="false"
        style="font-family:'Press Start 2P', monospace; font-size:18px; width:280px; padding:14px;
               background:#1a1a1f; color:#ffffff; border:2px solid #6b6e75;
               text-align:center; text-transform:uppercase; outline:none;">
    `);
        const input = form.getChildByName('nick');
        input.value = saved;
        input.placeholder = t('nickPlaceholder');
        setTimeout(() => input.focus(), 100);

        // Son söz: cesedinin üstünde görünecek emoji
        const EMOJIS = ['💀', '😭', '🫡', '🙏', '😂', '🔥'];
        let chosen = '💀';
        try { chosen = localStorage.getItem('emoji') || '💀'; } catch (e) { }
        if (!EMOJIS.includes(chosen)) chosen = '💀';
        this.add.text(width / 2, height * 0.555, t('lastWord'), {
            fontFamily: FONT, fontSize: '9px', color: '#a08c74'
        }).setOrigin(0.5);
        const emojiBtns = EMOJIS.map((e, i) => {
            const b = this.add.text(width / 2 + (i - (EMOJIS.length - 1) / 2) * 46, height * 0.615, e, {
                fontSize: '24px', padding: { x: 4, y: 4 }
            }).setOrigin(0.5).setInteractive({ useHandCursor: true });
            b.on('pointerdown', () => { chosen = e; refreshEmoji(); });
            return b;
        });
        const refreshEmoji = () => emojiBtns.forEach(b => {
            const on = b.text === chosen;
            b.setAlpha(on ? 1 : 0.4).setScale(on ? 1.2 : 1);
        });
        refreshEmoji();

        // Uyarı yazısı
        const warn = this.add.text(width / 2, height * 0.67, '', {
            fontFamily: FONT, fontSize: '10px', color: '#c0392b'
        }).setOrigin(0.5);

        // OYNA butonu, yanıp söner
        const btn = this.add.text(width / 2, height * 0.77, t('nickStart'), {
            fontFamily: FONT, fontSize: '18px', color: '#ffffff'
        }).setOrigin(0.5).setInteractive({ useHandCursor: true });
        this.tweens.add({ targets: btn, alpha: 0.3, duration: 500, yoyo: true, repeat: -1 });

        const submit = () => {
            // Sadece İngiliz harfleri ve rakamlar, büyük harf
            const nick = input.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (nick.length < 2) {
                warn.setText(t('nickTooShort'));
                this.cameras.main.shake(150, 0.01);
                return;
            }
            this.registry.set('playerName', nick);
            this.registry.set('emoji', chosen);
            try { localStorage.setItem('emoji', chosen); } catch (e) { }
            try { localStorage.setItem('nickname', nick); } catch (e) { }

            // Oyun sahnesi henüz yoksa (arkadaşın yazıyor) test mesajı göster
            if (this.scene.get('Game')) {
                // Karakter tasarlama ekranı varsa önce o (oyun mekaniği: CharacterScene.js)
                this.scene.start(this.scene.get('Character') ? 'Character' : 'Game');
            } else {
                this.scene.start('GameOver', { x: 480, y: 300, type: 'lava' });   // TEST: oyun sahnesi gelince silinecek
            }
        };

        btn.on('pointerdown', submit);
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    }
}