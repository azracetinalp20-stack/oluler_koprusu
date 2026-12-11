import Phaser from 'phaser';

// Klavye: ← → / A D ile yürü, ↑ / W / Boşluk / Z ile zıpla.
// Dokunmatik: sol altta ◀ ▶, ekranın sağ yarısının herhangi bir yeri zıplar.
// Tuşlar ilk dokunuşta kendiliğinden belirir.

const W = 960;
const BUTTONS = {
    left: { x: 86, y: 462, r: 50 },
    right: { x: 212, y: 462, r: 50 },
    jump: { x: 862, y: 448, r: 62 }
};

export default class Controls {
    constructor(scene) {
        this.scene = scene;
        this.left = false;
        this.right = false;
        this.jump = false;
        this.jumpPressed = false;
        this.enabled = true;
        this.prevJump = false;
        this.ui = null;
        this.drawnState = '';

        const K = Phaser.Input.Keyboard.KeyCodes;
        this.keys = scene.input.keyboard?.addKeys({
            left: K.LEFT, right: K.RIGHT, up: K.UP,
            a: K.A, d: K.D, w: K.W,
            space: K.SPACE, z: K.Z
        });

        // Aynı anda yürüyüp zıplamak için en az 2 parmak (main.js: input.activePointers).
        if (scene.input.manager.pointersTotal < 3) scene.input.addPointer(3 - scene.input.manager.pointersTotal);
        scene.input.mouse?.disableContextMenu();

        if (scene.sys.game.device.input.touch) this.createTouchUI();
        this.onPointerDown = pointer => {
            if (!this.ui && pointer.wasTouch) this.createTouchUI();
        };
        scene.input.on('pointerdown', this.onPointerDown);
    }

    createTouchUI() {
        const g = this.scene.add.graphics().setScrollFactor(0).setDepth(1000);
        this.ui = { g };
        this.redraw({ left: false, right: false, jump: false });
    }

    redraw(state) {
        const { g } = this.ui;
        g.clear();
        g.setVisible(this.enabled);
        const draw = (btn, pressed, color, arrow) => {
            g.fillStyle(color, pressed ? 0.45 : 0.16);
            g.fillCircle(btn.x, btn.y, btn.r);
            g.lineStyle(3, color, pressed ? 1 : 0.6);
            g.strokeCircle(btn.x, btn.y, btn.r);
            g.fillStyle(0xffffff, pressed ? 1 : 0.75);
            const s = btn.r * 0.38;
            if (arrow === 'left') g.fillTriangle(btn.x - s, btn.y, btn.x + s * 0.7, btn.y - s, btn.x + s * 0.7, btn.y + s);
            if (arrow === 'right') g.fillTriangle(btn.x + s, btn.y, btn.x - s * 0.7, btn.y - s, btn.x - s * 0.7, btn.y + s);
            if (arrow === 'up') g.fillTriangle(btn.x, btn.y - s, btn.x - s, btn.y + s * 0.7, btn.x + s, btn.y + s * 0.7);
        };
        draw(BUTTONS.left, state.left, 0x00f0ff, 'left');
        draw(BUTTONS.right, state.right, 0x00f0ff, 'right');
        draw(BUTTONS.jump, state.jump, 0xff2bd6, 'up');
    }

    /** Ölüyken tuşlar gizlenir ve hiçbir girdi sayılmaz. */
    setEnabled(enabled) {
        this.enabled = enabled;
        this.drawnState = '';
    }

    readTouch() {
        const state = { left: false, right: false, jump: false };
        if (!this.ui) return state;
        for (const p of this.scene.input.manager.pointers) {
            if (!p.isDown) continue;
            if (p.x >= W / 2) state.jump = true;
            else if (p.y > 300 && p.x < 149) state.left = true;
            else if (p.y > 300 && p.x < 330) state.right = true;
        }
        return state;
    }

    update() {
        const k = this.keys;
        const touch = this.readTouch();
        const down = key => key?.isDown === true;

        let left = down(k?.left) || down(k?.a) || touch.left;
        let right = down(k?.right) || down(k?.d) || touch.right;
        let jump = down(k?.up) || down(k?.w) || down(k?.space) || down(k?.z) || touch.jump;
        if (!this.enabled) left = right = jump = false;

        this.left = left;
        this.right = right;
        this.jump = jump;
        this.jumpPressed = jump && !this.prevJump;
        this.prevJump = jump;

        if (this.ui) {
            const key = `${this.enabled}${touch.left}${touch.right}${touch.jump}`;
            if (key !== this.drawnState) {
                this.drawnState = key;
                this.redraw(touch);
            }
        }
    }

    destroy() {
        this.scene.input.off('pointerdown', this.onPointerDown);
        this.ui?.g.destroy();
        this.ui = null;
    }
}
