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

/**
 * Çift zıplama (mağaza). Yükseğe çıkarır ama boşluk geçme mesafesini uzatmaz,
 * yoksa ceset köprüsü gereken boşluklar tek başına geçilirdi:
 *   power         ikinci zıplamanın gücü (birincinin oranı)
 *   maxFallSpeed  sadece zıplamanın tepesine yakınken kullanılır (bundan hızlı düşerken olmaz;
 *                 o zaman basılan tuş yere inince normal zıplama sayılır)
 *   drift         ikinci zıplamadan sonra yere inene kadar ileri hız bu orana düşer
 * Ölçüm (her basış anı denendi): en uzak atlama 6,0 -> 6,4 kare, yükseklik 114 -> 186 px.
 * Bütün yükseltmelerle 7,9 -> 8,4 kare, 143 -> 234 px.
 */
export const AIR_JUMP = { power: 0.8, maxFallSpeed: 150, drift: 0.35 };

export const SWIM = {
    maxSpeedX: 80,
    accel: 500,
    gravityScale: 0.3,
    maxSink: 70,
    paddleVelocity: 230,
    paddleCooldownMs: 260,
    drownMs: 3200           // suda bu kadar kalınca boğulur (HUD'daki can barı bunu gösterir)
};

// Doku ve animasyonlar character.js'te karakterin görünümünden üretilir
// (buildCharacter): 48x48 kare, karakter ~40 px boyunda.
// Çarpışma kutusu kafanın tepesini biraz affeder: 18x34, ayak tabanı karenin altında.
const BODY = { width: 18, height: 34, offsetX: 15, offsetY: 13 };
/** Sprite merkezinden ayak tabanına uzaklık: spawn noktası ayak hizasıdır. */
const FOOT = BODY.offsetY + BODY.height - 24;

// Hangi ölümde hangi animasyon ve renk (lavda kor, suda soğuk mavi).
const DEATH_ANIM = { spike: 'die', lava: 'dissolve', water: 'dissolve', fall: 'dissolve' };
const DEATH_TINT = { lava: 0xffa060, water: 0x9fd8ff };

// Sersemlemişken (sarkıt çarpınca) tuşlar dinlenmez.
const NO_INPUT = { left: false, right: false, jump: false, jumpPressed: false };

export default class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y - FOOT, 'player', 0);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.setDepth(10);
        this.body.setSize(BODY.width, BODY.height).setOffset(BODY.offsetX, BODY.offsetY);
        this.setCollideWorldBounds(true);

        this.onJump = null;     // GameScene bağlar: player-jump olayı
        // Mağaza yükseltmeleriyle değişen değerler (GameScene wallet.playerStats() ile verir)
        this.stats = {
            jumpVelocity: MOVE.jumpVelocity, runSpeed: MOVE.runSpeed,
            drownMs: SWIM.drownMs, doubleJump: false
        };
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
        this.airJumpUsed = false;
        this.iceUntil = 0;
        this.wasOnGround = true;
        this.airVelocityY = 0;
        this.landUntil = 0;
        this.stunUntil = 0;
        this.body.setGravityY(0);
        this.body.setAllowGravity(true);
    }

    get onGround() {
        return this.body.blocked.down || this.body.touching.down;
    }

    get drowned() {
        return this.waterTime >= this.stats.drownMs;
    }

    respawn(x, y) {
        this.reset();
        this.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.hideAfterDeath, this);
        this.body.enable = true;
        this.body.reset(x, y - FOOT);
        this.setVisible(true).setFlipX(false).clearTint();
        this.play('player-idle');
    }

    /** Ölüm animasyonu oynar, bitince karakter kaybolur (cesedi yerinde kalır). */
    die(type) {
        this.dead = true;
        this.body.setVelocity(0, 0);
        this.body.enable = false;

        const anim = `player-${DEATH_ANIM[type] ?? 'dissolve'}`;
        if (!this.scene.anims.exists(anim)) {
            this.setVisible(false);
            return;
        }
        if (DEATH_TINT[type]) this.setTint(DEATH_TINT[type]);
        this.play(anim);
        this.off(Phaser.Animations.Events.ANIMATION_COMPLETE, this.hideAfterDeath, this);
        this.once(Phaser.Animations.Events.ANIMATION_COMPLETE, this.hideAfterDeath, this);
    }

    hideAfterDeath() {
        if (this.dead) this.setVisible(false);
    }

    freeze() {
        this.frozen = true;
        this.body.setVelocity(0, 0);
        this.body.setAllowGravity(false);
        this.play('player-idle');
    }

    unfreeze() {
        this.frozen = false;
        this.body.setAllowGravity(true);
    }

    /** Zıplatan kristal gibi dışarıdan yukarı fırlatma: tuşu bırakınca kısalmaz. */
    launch(velocity) {
        if (this.dead || this.frozen) return;
        this.body.setVelocityY(-velocity);
        this.canCutJump = false;
        this.lastGroundAt = -Infinity;
        this.jumpPressedAt = -Infinity;
    }

    /** Sarkıt çarpınca: savrulur ve kısa bir süre kontrol edilemez. */
    knockback(vx, vy, ms) {
        if (this.dead || this.frozen) return;
        this.body.setVelocity(vx, vy);
        this.canCutJump = false;
        this.stunUntil = this.scene.time.now + ms;
    }

    /**
     * @param {number} time
     * @param {number} delta
     * @param {{left: boolean, right: boolean, jump: boolean, jumpPressed: boolean}} input
     * @param {{inWater: boolean}} env
     */
    update(time, delta, input, env) {
        if (this.dead || this.frozen) return;
        if (time < this.stunUntil) input = NO_INPUT;

        const dt = delta / 1000;
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const onGround = this.onGround;

        if (onGround) {
            this.lastGroundAt = time;
            this.airJumpUsed = false;
        }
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
        this.animate(time, onGround, env.inWater);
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
            const top = this.stats.runSpeed * (this.airJumpUsed && !onGround ? AIR_JUMP.drift : 1);
            vx = approach(vx, dir * top, rate * dt);
        } else {
            vx = approach(vx, 0, decel * dt);
        }
        body.setVelocityX(vx);

        const buffered = time - this.jumpPressedAt <= MOVE.jumpBufferMs;
        const coyote = time - this.lastGroundAt <= MOVE.coyoteMs;
        if (buffered && coyote) {
            body.setVelocityY(-this.stats.jumpVelocity);
            this.jumpPressedAt = -Infinity;
            this.lastGroundAt = -Infinity;
            this.canCutJump = true;
            this.onJump?.();
        } else if (input.jumpPressed && !onGround && this.stats.doubleJump && !this.airJumpUsed
            && body.velocity.y < AIR_JUMP.maxFallSpeed) {
            // Çift zıplama (mağaza): havada bir kez, tepeye yakınken
            body.setVelocityY(-this.stats.jumpVelocity * AIR_JUMP.power);
            this.airJumpUsed = true;
            this.jumpPressedAt = -Infinity;
            this.canCutJump = true;
            this.onJump?.();
            this.onAirJump?.();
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

    animate(time, onGround, inWater) {
        const vx = Math.abs(this.body.velocity.x);
        const vy = this.body.velocity.y;

        // Hızlı düşüşten yere inince kısa bir çökme.
        if (onGround && !this.wasOnGround && this.airVelocityY > 250) this.landUntil = time + 120;
        this.wasOnGround = onGround;
        if (!onGround) this.airVelocityY = vy;

        let name;
        if (inWater || (this.wet && !onGround)) name = 'swim';
        else if (!onGround) name = vy < -140 ? 'jump' : vy < 140 ? 'apex' : 'fall';
        else if (time < this.landUntil) name = 'land';
        else if (vx > 130) name = 'run';
        else if (vx > 20) name = 'walk';
        else name = 'idle';

        this.anims.play(`player-${name}`, true);
    }
}

function approach(value, target, step) {
    if (value < target) return Math.min(value + step, target);
    if (value > target) return Math.max(value - step, target);
    return value;
}
