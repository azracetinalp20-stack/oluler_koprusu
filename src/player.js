import Phaser from 'phaser';

// Hareket ayarları. Bölüm tasarlarken bu sayılara göre düşün:
// düz zeminde koşarak en fazla ~6 kare (192 px) atlanır, en fazla ~3,5 kare yükselinir.
// 7 kare ve üstü boşluk tek başına geçilemez: köprü için ceset gerekir.
export const MOVE = {
    runSpeed: 190,
    groundAccel: 1600,
    groundDecel: 2000,
    airAccel: 1100,
    airDecel: 500,
    iceAccel: 320,          // buz bloğu (lavda ölenin cesedi) üstünde
    iceDecel: 70,
    jumpVelocity: 460,
    jumpCut: 0.45,          // tuş erken bırakılınca kısa zıplama
    coyoteMs: 90,           // kenardan düştükten sonra hâlâ zıplanabilen süre
    jumpBufferMs: 120,      // yere değmeden az önce basılan zıplama da sayılır
    maxFall: 620
};

export const SWIM = {
    maxSpeedX: 80,
    accel: 500,
    gravityScale: 0.3,
    maxSink: 70,
    paddleVelocity: 230,
    paddleCooldownMs: 260,
    drownMs: 1600           // suda bu kadar kalınca boğulur
};

export const PLAYER_FILE = ['player', 'assets/sprites/player.png'];

/** sprites/player.png gelene kadar 4 karelik geçici neon karakter çizer. */
export function ensurePlayerTexture(scene) {
    if (scene.textures.exists('player')) return;
    const frames = 4;
    const tex = scene.textures.createCanvas('player', 32 * frames, 32);
    const ctx = tex.context;
    // 16x16 mantıksal piksel, 2x büyütülmüş
    const px = (f, x, y, w, h, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(f * 32 + x * 2, y * 2, w * 2, h * 2);
    };
    const legs = [
        [[5, 12, 2, 4], [9, 12, 2, 4]],
        [[4, 12, 2, 3], [10, 12, 2, 4]],
        [[5, 12, 2, 4], [9, 12, 2, 4]],
        [[6, 12, 2, 4], [8, 12, 2, 3]]
    ];
    for (let f = 0; f < frames; f++) {
        const bob = f % 2;
        px(f, 5, 2 + bob, 6, 6, '#00f0ff');
        px(f, 5, 2 + bob, 6, 1, '#b8fbff');
        px(f, 7, 4 + bob, 4, 2, '#0d0221');
        px(f, 9, 4 + bob, 1, 1, '#ff9cf0');
        px(f, 5, 8, 6, 4, '#ff2bd6');
        px(f, 5, 8, 6, 1, '#ff9cf0');
        px(f, f % 2 ? 4 : 11, 9, 1, 2, '#ff2bd6');
        legs[f].forEach(([x, y, w, h]) => px(f, x, y, w, h, '#00f0ff'));
        tex.add(f, 0, f * 32, 0, 32, 32);
    }
    tex.refresh();
}

export function ensurePlayerAnims(scene) {
    if (scene.anims.exists('player-walk')) return;
    const names = scene.textures.get('player').getFrameNames()
        .map(Number)
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
    const frames = (names.length ? names : [0]).map(frame => ({ key: 'player', frame }));
    scene.anims.create({ key: 'player-walk', frames, frameRate: 10, repeat: -1 });
}

export default class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y - 16, 'player', 0);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setDepth(10);
        this.body.setSize(18, 28).setOffset(7, 4);
        this.setCollideWorldBounds(true);

        this.onJump = null;     // GameScene bağlar: player-jump olayı
        this.reset();
    }

    reset() {
        this.dead = false;
        this.frozen = false;
        this.inWater = false;
        this.wet = false;
        this.waterTime = 0;
        this.lastGroundAt = -Infinity;
        this.jumpPressedAt = -Infinity;
        this.lastPaddleAt = -Infinity;
        this.canCutJump = false;
        this.iceUntil = 0;
        this.body.setGravityY(0);
        this.body.setAllowGravity(true);
    }

    get onGround() {
        return this.body.blocked.down || this.body.touching.down;
    }

    get drowned() {
        return this.waterTime >= SWIM.drownMs;
    }

    respawn(x, y) {
        this.reset();
        this.body.enable = true;
        this.body.reset(x, y - 16);
        this.setVisible(true).setFlipX(false);
        this.anims.stop();
        this.setFrame(0);
    }

    die() {
        this.dead = true;
        this.body.setVelocity(0, 0);
        this.body.enable = false;
        this.setVisible(false);
    }

    freeze() {
        this.frozen = true;
        this.body.setVelocity(0, 0);
        this.body.setAllowGravity(false);
        this.anims.stop();
    }

    unfreeze() {
        this.frozen = false;
        this.body.setAllowGravity(true);
    }

    /**
     * @param {number} time
     * @param {number} delta
     * @param {{left: boolean, right: boolean, jump: boolean, jumpPressed: boolean}} input
     * @param {{inWater: boolean}} env
     */
    update(time, delta, input, env) {
        if (this.dead || this.frozen) return;

        const dt = delta / 1000;
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const onGround = this.onGround;

        if (onGround) this.lastGroundAt = time;
        if (input.jumpPressed) this.jumpPressedAt = time;

        // Suya giren, sudan çıkıp sağlam bir yere (kıyı, sal) basana kadar "ıslak"tır:
        // yavaş hareket eder ve nefesi azalmaya devam eder. Böylece yüzeyde zıplaya
        // zıplaya kanal geçilemez. Su dibinde durmak da kurtarmaz.
        if (env.inWater) this.wet = true;
        if (onGround && !env.inWater) {
            this.wet = false;
            this.waterTime = 0;
        }
        if (this.wet) this.waterTime += delta;

        if (env.inWater) this.swim(time, dt, dir, input);
        else if (this.wet) this.splash(dt, dir);
        else this.run(time, dt, dir, input, onGround);

        if (dir !== 0) this.setFlipX(dir < 0);
        this.animate(onGround);
    }

    run(time, dt, dir, input, onGround) {
        const body = this.body;
        if (this.inWater) {
            this.inWater = false;
            body.setGravityY(0);
        }

        const onIce = onGround && time < this.iceUntil;
        const accel = onGround ? (onIce ? MOVE.iceAccel : MOVE.groundAccel) : MOVE.airAccel;
        const decel = onGround ? (onIce ? MOVE.iceDecel : MOVE.groundDecel) : MOVE.airDecel;

        let vx = body.velocity.x;
        if (dir !== 0) {
            const turning = Math.sign(vx) !== 0 && Math.sign(vx) !== dir;
            const rate = turning ? accel + decel : accel;
            vx = approach(vx, dir * MOVE.runSpeed, rate * dt);
        } else {
            vx = approach(vx, 0, decel * dt);
        }
        body.setVelocityX(vx);

        const buffered = time - this.jumpPressedAt <= MOVE.jumpBufferMs;
        const coyote = time - this.lastGroundAt <= MOVE.coyoteMs;
        if (buffered && coyote) {
            body.setVelocityY(-MOVE.jumpVelocity);
            this.jumpPressedAt = -Infinity;
            this.lastGroundAt = -Infinity;
            this.canCutJump = true;
            this.onJump?.();
        }

        if (this.canCutJump && !input.jump && body.velocity.y < 0) {
            body.setVelocityY(body.velocity.y * MOVE.jumpCut);
            this.canCutJump = false;
        }
        if (body.velocity.y >= 0) this.canCutJump = false;
        if (body.velocity.y > MOVE.maxFall) body.setVelocityY(MOVE.maxFall);
    }

    swim(time, dt, dir, input) {
        const body = this.body;
        if (!this.inWater) {
            // Suya girerken hız kesilir (sıçrama).
            this.inWater = true;
            body.setVelocity(body.velocity.x * 0.5, body.velocity.y * 0.3);
            this.canCutJump = false;
        }
        const gravity = this.scene.physics.world.gravity.y;
        body.setGravityY(-gravity * (1 - SWIM.gravityScale));

        body.setVelocityX(approach(body.velocity.x, dir * SWIM.maxSpeedX, SWIM.accel * dt));

        if (input.jumpPressed && time - this.lastPaddleAt >= SWIM.paddleCooldownMs) {
            body.setVelocityY(-SWIM.paddleVelocity);
            this.lastPaddleAt = time;
            this.onJump?.();
        }
        if (body.velocity.y > SWIM.maxSink) body.setVelocityY(SWIM.maxSink);
    }

    /** Kürek çekip yüzeyin üstüne sekti: normal yerçekimi, ama yüzme hızında. */
    splash(dt, dir) {
        const body = this.body;
        if (this.inWater) {
            this.inWater = false;
            body.setGravityY(0);
        }
        body.setVelocityX(approach(body.velocity.x, dir * SWIM.maxSpeedX, SWIM.accel * dt));
        if (body.velocity.y > MOVE.maxFall) body.setVelocityY(MOVE.maxFall);
    }

    animate(onGround) {
        if (onGround && Math.abs(this.body.velocity.x) > 20) {
            this.anims.play('player-walk', true);
        } else {
            this.anims.stop();
            const frameCount = this.texture.frameTotal - 1;
            this.setFrame(onGround || frameCount < 2 ? 0 : 1);
        }
    }
}

function approach(value, target, step) {
    if (value < target) return Math.min(value + step, target);
    if (value > target) return Math.max(value - step, target);
    return value;
}
