import Phaser from 'phaser';
import Player from '../player.js';
import { buildCharacter, loadLook, normalizeLook } from '../character.js';
import Controls from '../controls.js';
import { addAtmosphere, installDeathEffects } from '../fx/effects.js';
import {
    TILE, CORPSE_FILES, CorpseManager, ensureCorpseTextures,
    net, subscribeDeaths, clearLocalDeaths
} from '../corpse.js';

// Tehlike karesine ne kadar girince ölünür (karenin üstünden piksel).
// Diken uçları karenin biraz aşağısında başlar; suya ayak değince yüzmeye başlanır.
const HAZARD_DEPTH = { spike: 10, lava: 8, fall: 10, water: 6 };

const CAMERA_LOOKAHEAD = 120;

/**
 * Bölüm haritası (Tiled, assets/levels/<level>.json):
 *   - "level" katmanı: tileset'teki karelerin özellikleri belirler.
 *       solid: true            -> üstünde durulur
 *       hazard: "spike" | "lava" | "water" | "fall" -> öldürür, ölen oraya ceset bırakır
 *   - "objects" katmanı: "spawn" (nokta, ayak hizası) ve "goal" (dikdörtgen).
 */
export default class GameScene extends Phaser.Scene {
    constructor() {
        super('Game');
    }

    init(data) {
        this.levelKey = data?.level ?? 'level1';
        if (!this.registry.has('playerName')) this.registry.set('playerName', 'AAA');
        if (!this.registry.has('emoji')) this.registry.set('emoji', '💀');
    }

    preload() {
        // Eksik görsel hata değildir (geçici çizilir); tekrar denemekle vakit kaybetme.
        // npm run dev'de eksik dosya için Console'da "Failed to process file" yazar: normaldir.
        this.load.maxRetries = 0;
        this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, file => {
            console.info(`[Game] "${file.key}" yüklenemedi (${file.url}); yerine geçici görsel çiziliyor.`);
        });

        for (const [key, url] of CORPSE_FILES) {
            if (!this.textures.exists(key)) this.load.image(key, url);
        }
        if (!this.textures.exists('tiles')) this.load.image('tiles', 'assets/sprites/tiles.png');
        if (!this.cache.tilemap.exists(this.levelKey)) {
            this.load.tilemapTiledJSON(this.levelKey, `assets/levels/${this.levelKey}.json`);
        }
    }

    create() {
        if (!this.cache.tilemap.exists(this.levelKey)) {
            this.add.text(480, 270, `assets/levels/${this.levelKey}.json\nbulunamadı`, {
                fontFamily: '"Press Start 2P"', fontSize: '14px', color: '#ff2a6d', align: 'center'
            }).setOrigin(0.5);
            return;
        }

        // Karakter tasarlama ekranında seçilen görünüm (?oyun ile gelindiyse kayıtlı olan).
        const look = normalizeLook(this.registry.get('look') ?? loadLook());
        this.registry.set('look', look);
        buildCharacter(this, look);
        ensureCorpseTextures(this);
        this.ensureTilesTexture();

        this.buildLevel();
        installDeathEffects(this);   // arayüz: her ölümde duman ve kıvılcım

        this.corpses = new CorpseManager(this, this.map);
        this.player = new Player(this, this.spawnPoint.x, this.spawnPoint.y);
        this.player.onJump = () => {
            this.game.events.emit('player-jump', { x: this.player.x, y: this.player.body.bottom });
        };

        this.physics.add.collider(this.player, this.layer);
        this.physics.add.collider(this.player, this.corpses.group, (player, corpse) => {
            // Lavda ölenin buz bloğu kaygandır.
            if (corpse.corpseType === 'lava' && player.body.bottom <= corpse.body.top + 2) {
                player.iceUntil = this.time.now + 100;
            }
        });

        this.controls = new Controls(this);
        this.setupCamera();

        this.finished = false;
        this.sessionDeaths = 0;
        this.maxX = this.spawnPoint.x;
        this.reportedX = 0;
        this.lastReportAt = 0;

        // Sahne açılmadan önceki ölümler "eski" sayılır: efekt ve corpse-added olayı çıkarmaz.
        this.createdAt = Date.now();
        this.unsubscribeDeaths = subscribeDeaths(death => this.onNetworkDeath(death));

        const onContinue = () => this.respawn();
        this.game.events.on('continue', onContinue);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.game.events.off('continue', onContinue);
            this.unsubscribeDeaths?.();
            this.controls?.destroy();
        });

        // Geliştirme kısayolu (sadece npm run dev + çevrimdışı mod):
        // Delete tuşu bu tarayıcıdaki cesetleri siler.
        if (import.meta.env.DEV && net.offline) {
            this.input.keyboard?.on('keydown-DELETE', () => {
                clearLocalDeaths();
                window.location.reload();
            });
        }
    }

    // ------------------------------------------------------------------ bölüm

    buildLevel() {
        const map = this.make.tilemap({ key: this.levelKey });
        const tileset = map.addTilesetImage(map.tilesets[0].name, 'tiles');
        const layerName = map.getLayer('level') ? 'level' : map.layers[0].name;
        this.map = map;
        this.layer = map.createLayer(layerName, tileset, 0, 0);
        this.layer.setCollisionByProperty({ solid: true });

        const spawn = map.findObject('objects', o => o.name === 'spawn');
        const goal = map.findObject('objects', o => o.name === 'goal');
        this.spawnPoint = spawn ? { x: spawn.x, y: spawn.y } : { x: TILE * 3, y: TILE * 13 };
        this.goalRect = goal
            ? new Phaser.Geom.Rectangle(goal.x, goal.y, goal.width || TILE, goal.height || TILE * 4)
            : new Phaser.Geom.Rectangle(map.widthInPixels - TILE * 3, 0, TILE * 2, map.heightInPixels);
        this.levelEndX = this.goalRect.x;

        // HUD'un "%37" hesabı için: bölümün bitiş çizgisi (px).
        this.registry.set('levelWidth', this.levelEndX);

        this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels);
        this.physics.world.setBoundsCollision(true, true, true, false);

        // Arka plan bölümün temasından (arayüz: fx/effects.js). Eski mor arka plan: this.drawBackground(map.widthInPixels);
        addAtmosphere(this, 'game', this.registry.get('level') ?? 1);
        this.drawGoal();
    }

    drawBackground(levelWidth) {
        const factor = 0.15;
        const width = Math.ceil(960 + (levelWidth - 960) * factor) + 32;
        const key = `bg-${width}`;
        if (!this.textures.exists(key)) {
            const tex = this.textures.createCanvas(key, width, 540);
            const ctx = tex.context;
            const sky = ctx.createLinearGradient(0, 0, 0, 540);
            sky.addColorStop(0, '#0d0221');
            sky.addColorStop(0.7, '#261447');
            sky.addColorStop(1, '#3b1a5a');
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, width, 540);

            const rnd = new Phaser.Math.RandomDataGenerator(['oluler']);
            for (let i = 0; i < width / 6; i++) {
                ctx.fillStyle = rnd.pick(['#ffffff', '#00f0ff', '#ff9cf0', '#6b5bd6']);
                ctx.globalAlpha = rnd.realInRange(0.3, 0.9);
                ctx.fillRect(rnd.between(0, width), rnd.between(0, 330), 2, 2);
            }
            ctx.globalAlpha = 1;

            // uzak dağ silüetleri
            ctx.fillStyle = '#1a0838';
            ctx.beginPath();
            ctx.moveTo(0, 540);
            let y = 400;
            for (let x = 0; x <= width; x += 16) {
                y = Phaser.Math.Clamp(y + rnd.between(-18, 18), 330, 450);
                ctx.lineTo(x, y);
            }
            ctx.lineTo(width, 540);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 43, 214, 0.35)';
            ctx.lineWidth = 2;
            ctx.stroke();
            tex.refresh();
        }
        this.add.image(0, 0, key).setOrigin(0).setScrollFactor(factor, 0).setDepth(-10);
    }

    drawGoal() {
        const r = this.goalRect;
        const g = this.add.graphics().setDepth(4);
        g.fillStyle(0x39ff14, 0.12);
        g.fillRect(r.x, r.y, r.width, r.height);
        g.lineStyle(2, 0x39ff14, 0.9);
        g.strokeRect(r.x, r.y, r.width, r.height);
        this.tweens.add({ targets: g, alpha: 0.5, duration: 700, yoyo: true, repeat: -1 });
        this.add.text(r.centerX, r.y - 12, 'GOAL', {
            fontFamily: '"Press Start 2P"', fontSize: '10px', color: '#39ff14'
        }).setOrigin(0.5).setDepth(4);
    }

    /** sprites/tiles.png yoksa düz renkli geçici zemin seti (sıra level1.json'daki tileset ile aynı). */
    ensureTilesTexture() {
        if (this.textures.exists('tiles')) return;
        const tex = this.textures.createCanvas('tiles', 256, 64);
        const ctx = tex.context;
        const colors = ['#ff2bd6', '#1b0b3a', '#2d1b69', '#ff2a6d', '#ff6a00', '#c41e00', '#1f7bff', '#0e33a0', '#07020f'];
        colors.forEach((c, i) => {
            ctx.fillStyle = c;
            ctx.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 32, 32);
        });
        ctx.fillStyle = '#1b0b3a';
        ctx.fillRect(0, 4, 32, 28);
        tex.refresh();
    }

    setupCamera() {
        const cam = this.cameras.main;
        cam.setBounds(0, 0, this.map.widthInPixels, this.map.heightInPixels);
        cam.startFollow(this.player, true, 0.12, 0.12);
        cam.setFollowOffset(-CAMERA_LOOKAHEAD, 0);
        cam.centerOn(this.player.x + CAMERA_LOOKAHEAD, this.player.y);
    }

    // ------------------------------------------------------------------ döngü

    update(time, delta) {
        if (!this.player) return;
        this.controls.update();
        this.corpses.update(this.cameras.main);

        const player = this.player;
        if (player.dead || this.finished) return;

        const hazard = this.scanHazards();
        player.update(time, delta, this.controls, { inWater: hazard.water !== null });

        if (hazard.kill) {
            const cell = this.topOfHazard(hazard.kill);
            this.killPlayer(hazard.kill.properties.hazard, cell.col, cell.row);
            return;
        }
        if (player.drowned && hazard.water) {
            const col = this.columnUnder(player, hazard.water);
            this.killPlayer('water', col, this.waterSurfaceRow(col) ?? hazard.water.y);
            return;
        }
        if (player.body.top > this.map.heightInPixels) {
            // Haritada uçurum karesi unutulmuşsa: en alt boş kareye ceset.
            this.killPlayer('fall', Math.floor(player.x / TILE), this.map.height - 1);
            return;
        }

        this.trackProgress(time);
        if (Phaser.Geom.Rectangle.Contains(this.goalRect, player.x, player.y)) this.finish();
    }

    /** Oyuncunun değdiği, cesetle kapanmamış tehlike karelerini bulur. */
    scanHazards() {
        const b = this.player.body;
        const tiles = this.layer.getTilesWithinWorldXY(b.left + 2, b.top + 2, b.width - 4, b.height - 2);
        const footX = b.center.x;
        const footY = b.bottom;
        let kill = null;
        let water = null;
        let best = Infinity;

        for (const tile of tiles) {
            const type = tile.properties?.hazard;
            if (!type || this.corpses.isFilled(tile.x, tile.y)) continue;
            if (b.bottom <= tile.pixelY + (HAZARD_DEPTH[type] ?? 0)) continue;
            if (type === 'water') {
                water ??= tile;
                continue;
            }
            const d = Math.abs(tile.pixelX + TILE / 2 - footX) + Math.abs(tile.pixelY + TILE / 2 - footY);
            if (d < best) {
                best = d;
                kill = tile;
            }
        }
        return { kill, water };
    }

    /** Aynı sütunda üstte boş tehlike karesi varsa ceset oraya: köprü zemin hizasında kalır. */
    topOfHazard(tile) {
        const type = tile.properties.hazard;
        let row = tile.y;
        while (row > 0) {
            const above = this.layer.getTileAt(tile.x, row - 1);
            if (above?.properties?.hazard !== type || this.corpses.isFilled(tile.x, row - 1)) break;
            row--;
        }
        return { col: tile.x, row };
    }

    columnUnder(player, fallbackTile) {
        const col = Math.floor(player.body.center.x / TILE);
        return this.waterSurfaceRow(col) !== null ? col : fallbackTile.x;
    }

    /** Sütundaki en üstteki boş su karesi: sal suyun yüzeyinde durur. */
    waterSurfaceRow(col) {
        for (let row = 0; row < this.map.height; row++) {
            const tile = this.layer.getTileAt(col, row);
            if (tile?.properties?.hazard === 'water' && !this.corpses.isFilled(col, row)) return row;
        }
        return null;
    }

    // ------------------------------------------------------------------ ölüm

    killPlayer(type, col, row) {
        const player = this.player;
        if (player.dead) return;

        const death = {
            x: col * TILE + TILE / 2,
            y: row * TILE + TILE / 2,
            type,
            emoji: this.registry.get('emoji'),
            // Takma ad uzun olabilir; cesette herkes gibi ilk 3 harf görünsün
            // (network.js de 3 harfe kesip kaydediyor).
            name: [...String(this.registry.get('playerName') ?? '???')].slice(0, 3).join('').toUpperCase()
        };

        player.die(type);
        this.controls.setEnabled(false);
        this.sessionDeaths++;
        this.trackProgress(this.time.now, true);

        const corpse = this.corpses.add(death, { isMine: true, fresh: true });
        death.x = corpse.x;
        death.y = corpse.y;
        this.corpses.markMine(death);   // ağdan geri gelince ikinci kez çizilmesin
        net.saveDeath(death);

        const { x, y } = death;
        this.game.events.emit('corpse-added', { x, y, type, isMine: true });
        this.game.events.emit('player-died', { x, y, type });

        // GameOver sahnesi (Azra) varsa üstte katman olarak açılır ve bitince "continue" yollar.
        if (this.scene.manager.keys.GameOver) {
            if (!this.scene.isActive('GameOver')) {
                this.scene.launch('GameOver', { x, y, type, name: death.name, emoji: death.emoji });
            }
        } else {
            // GameOver henüz yok: kısa bir sarsıntı ve otomatik yeniden doğuş.
            this.cameras.main.shake(180, 0.006);
            this.time.delayedCall(1100, () => this.respawn());
        }
    }

    respawn() {
        if (!this.player || (!this.player.dead && !this.finished)) return;
        this.finished = false;
        this.finishText?.destroy();
        this.finishText = null;

        this.player.unfreeze();
        this.player.respawn(this.spawnPoint.x, this.spawnPoint.y);
        this.controls.setEnabled(true);

        // GameOver kamerayı cesede yaklaştırmış olabilir: eski haline getir.
        const cam = this.cameras.main;
        cam.resetFX();
        cam.setZoom(1);
        cam.setRotation(0);
        this.setupCamera();
    }

    onNetworkDeath(death) {
        if (this.corpses.consumeMine(death)) return;
        const fresh = !death.t || death.t >= this.createdAt - 5000;
        const corpse = this.corpses.add(death, { isMine: false, fresh });
        if (fresh) {
            this.game.events.emit('corpse-added', { x: corpse.x, y: corpse.y, type: death.type, isMine: false });
        }
    }

    // ------------------------------------------------------------------ ilerleme

    trackProgress(time, force = false) {
        const x = Math.min(this.player.x, this.levelEndX);
        if (x > this.maxX) this.maxX = x;
        const moved = this.maxX - this.reportedX;
        if (moved > 0 && (force || (moved >= TILE && time - this.lastReportAt > 500))) {
            this.reportedX = this.maxX;
            this.lastReportAt = time;
            net.reportProgress(Math.round(this.maxX));
        }
    }

    finish() {
        this.finished = true;
        this.player.freeze();
        this.controls.setEnabled(false);
        this.maxX = this.levelEndX;
        this.trackProgress(this.time.now, true);
        this.game.events.emit('level-complete', { x: this.player.x, y: this.player.y, deaths: this.sessionDeaths });

        // Geçici bitiş ekranı: Azra'nın sahnesi gelince kaldırılabilir.
        this.finishText = this.add.text(480, 230, 'LEVEL CLEAR', {
            fontFamily: '"Press Start 2P"', fontSize: '36px', color: '#39ff14',
            stroke: '#0d0221', strokeThickness: 6
        }).setOrigin(0.5).setScrollFactor(0).setDepth(2000);
        this.time.delayedCall(4000, () => this.respawn());
    }
}
