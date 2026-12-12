import Phaser from 'phaser';
import Player from '../player.js';
import { buildCharacter, loadLook, normalizeLook } from '../character.js';
import Controls from '../controls.js';
import { addAtmosphere, installDeathEffects } from '../fx/effects.js';
import { t, getLang } from '../i18n.js';
import { planCoins } from '../coins.js';
import { addCoins, getCoins, playerStats } from '../wallet.js';
import {
    TILE, CorpseManager, ensureCorpseTextures,
    net, subscribeDeaths, clearLocalDeaths, getLevel
} from '../corpse.js';

// Tehlike karesine ne kadar girince ölünür (karenin üstünden piksel).
// Diken uçları karenin biraz aşağısında başlar; suya ayak değince yüzmeye başlanır.
const HAZARD_DEPTH = { spike: 10, lava: 8, fall: 10, water: 6 };

const CAMERA_LOOKAHEAD = 120;

// Zıplatan kristal: ~8 kare yükseğe fırlatır (normal zıplama ~3.5 kare).
const BOUNCE_VELOCITY = 680;
// Çöken taş: üstüne basınca sallanır, düşer, bir süre sonra geri gelir.
const CRUMBLE = { shakeMs: 450, respawnMs: 3000 };
// Sarkıt: oyuncu yaklaşınca sallanıp düşer. Öldürmez, savurur (uçurumun üstündeysen düşersin).
const STALACTITE = { triggerX: 80, shakeMs: 350, gravity: 1400, maxSpeed: 900, respawnMs: 4000, knockX: 170, knockY: 320, stunMs: 380 };

// Can (0-100). Diken ve uçurum anında öldürür; sarkıt, lav ve su canı azaltır.
const HEALTH = {
    max: 100,
    stalactite: 35,     // sarkıt çarpınca
    lava: 40,           // lava her değişte (zıplatıp kaçma şansı verir)
    lavaHop: 380,       // lava değince yukarı sıçrama hızı
    lavaCooldownMs: 350,
    regenDelayMs: 1500, // son hasardan bu kadar sonra yavaşça dolar
    regenPerSec: 12
};

// Dil dosyasında (assets/lang/*.json) yoksa bunlar kullanılır.
const TEXT = {
    tr: { checkpoint: 'KAYIT NOKTASI', coinsLost: 'BOZOK COIN DÜŞTÜ', coinsBanked: 'BOZOK COIN KASAYA' },
    en: { checkpoint: 'CHECKPOINT', coinsLost: 'BOZOK COINS LOST', coinsBanked: 'BOZOK COINS BANKED' }
};

// Coin: toplanan önce kesede, kayıt noktası/bitişte kasaya (wallet.js); ölünce kesedekiler yerine döner.
const COIN = { radius: 10, size: 24, frames: 8, fps: 10 };

// Süs parçalarının ışığı: [renk, ışığın parçadaki yeri x (0-1), y (0-1, üstten), büyüklük]
const DECOR_GLOW = {
    'crystal-blue': [0x4fc8ff, 0.5, 0.5, 0.9],
    'crystals-blue': [0x4fc8ff, 0.5, 0.45, 1.4],
    'crystal-frost': [0x8fe3ff, 0.5, 0.5, 1.0],
    'crystal-nest': [0x4fc8ff, 0.6, 0.4, 1.3],
    'shard-a': [0x8fe3ff, 0.5, 0.5, 0.7],
    'shard-b': [0x8fe3ff, 0.5, 0.5, 0.7],
    'crystal-orange': [0xffa040, 0.5, 0.45, 0.9],
    'gem-orange': [0xff8a30, 0.5, 0.5, 0.9],
    'pillar-orange': [0xffa040, 0.5, 0.15, 0.9],
    'rocks-glow': [0xff7a2a, 0.5, 0.8, 1.6],
    'rocks-big': [0xff7a2a, 0.5, 0.8, 1.8],
    'crystal-pink': [0xff6aa8, 0.5, 0.35, 1.0],
    'pedestal-purple': [0xb070ff, 0.5, 0.12, 1.0],
    altar: [0x7fe6ff, 0.5, 0.42, 2.2]
};

/**
 * Bölüm haritası (Tiled, assets/levels/<level>.json):
 *   - "level" katmanı: tileset'teki karelerin özellikleri belirler.
 *       solid: true            -> üstünde durulur
 *       hazard: "spike" | "lava" | "water" | "fall" -> öldürür, ölen oraya ceset bırakır
 *   - "objects" katmanı: "spawn" (nokta, ayak hizası) ve "goal" (dikdörtgen).
 *       "checkpoint" (nokta, ayak hizası): değince ölünce oradan doğulur.
 *       "bouncer" (nokta, ayak hizası): zıplatan kristal.
 *       "stalactite" (nokta, sarkıtın tepesi): yaklaşınca düşer.
 *   - Karo özelliği crumble: true -> çöken taş (üstüne basınca düşer, sonra geri gelir).
 *   - "decor" katmanı (isteğe bağlı): süs noktaları. Nesnenin adı sprites/decor.json'daki parçanın adı,
 *       konumu parçanın alt ortası (zemin üstü için y = karenin üstü + 1). Çarpışmaz, sadece görüntü.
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

        if (!this.textures.exists('tiles')) this.load.image('tiles', 'assets/sprites/tiles.png');
        if (!this.textures.exists('cave-bg')) this.load.image('cave-bg', 'assets/sprites/cave_bg.png');
        if (!this.textures.exists('decor')) {
            this.load.atlas('decor', 'assets/sprites/decor.png', 'assets/sprites/decor.json');
        }
        if (!this.textures.exists('coin')) {
            this.load.spritesheet('coin', 'assets/sprites/coin.png', { frameWidth: COIN.size, frameHeight: COIN.size });
        }
        if (!this.textures.exists('coin-big')) this.load.image('coin-big', 'assets/sprites/coin_big.png');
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
        this.hp = HEALTH.max;   // can (HUD'da gösterilir)
        this.player.onJump = () => {
            this.game.events.emit('player-jump', { x: this.player.x, y: this.player.body.bottom });
        };
        this.player.stats = playerStats();      // mağaza yükseltmeleri
        this.player.onAirJump = () => {
            this.burst(this.player.x, this.player.body.bottom, [0xffffff, 0xffd6e8, 0xb8e8ff], 10, 90, 0);
        };

        this.physics.add.collider(this.player, this.layer);
        this.physics.add.collider(this.player, this.corpses.group, (player, corpse) => {
            // Lavda ölenin buz bloğu kaygandır.
            if (corpse.corpseType === 'lava' && player.body.bottom <= corpse.body.top + 2) {
                player.iceUntil = this.time.now + 100;
            }
        });
        this.setupProps();
        this.buildCoinCounter();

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
        this.tileset = tileset;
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

        this.ensureFxTextures();
        // 1. bölüm: takımın mağara resmi. 2+ bölümler: her bölümde farklı tema (arayüz: fx/effects.js)
        const levelNo = this.registry.get('level') ?? 1;
        if (levelNo === 1) this.drawBackground(map.widthInPixels);
        else addAtmosphere(this, 'game', levelNo);
        this.drawDecor(map);
        this.addHazardEffects();
        this.drawGoal();
    }

    drawBackground(levelWidth) {
        if (this.textures.exists('cave-bg')) {
            // Mağara resmi: 2 kat büyütülmüş piksel sanatı. Bölümün başından sonuna kadar
            // resmin solundan sağına yavaşça kayar (uzun bölümde daha yavaş).
            // Hafif koyulaştırma: karakter, zemin ve süsler arka plandan ayrılsın.
            const bg = this.add.image(0, 0, 'cave-bg').setOrigin(0).setScale(2).setDepth(-10).setTint(0xc4b6c2);
            const extra = bg.displayWidth - 960;
            const factor = levelWidth > 960 ? Phaser.Math.Clamp(extra / (levelWidth - 960), 0, 1) : 0;
            bg.setScrollFactor(factor, 0);
            return;
        }

        // Resim yoksa: kodla çizilen geçici gökyüzü ve dağlar.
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

    /** Işık ve kor dokuları (resim dosyası gerekmez). */
    ensureFxTextures() {
        if (!this.textures.exists('glow')) {
            const tex = this.textures.createCanvas('glow', 64, 64);
            const ctx = tex.getContext();
            const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
            g.addColorStop(0, 'rgba(255,255,255,0.9)');
            g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 64, 64);
            tex.refresh();
            tex.setFilter(Phaser.Textures.FilterMode.LINEAR);   // pixelArt açıkken de yumuşak
        }
        if (!this.textures.exists('heat')) {
            // Lavın üstündeki sıcak hava: aşağıda yoğun, yukarı doğru kaybolur
            const tex = this.textures.createCanvas('heat', 8, 64);
            const ctx = tex.getContext();
            const g = ctx.createLinearGradient(0, 0, 0, 64);
            g.addColorStop(0, 'rgba(255,120,40,0)');
            g.addColorStop(1, 'rgba(255,150,60,0.85)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 8, 64);
            tex.refresh();
            tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
        }
        if (!this.textures.exists('abyss')) {
            // Uçurum: üstte saydam, aşağı indikçe mağaranın en koyu rengine döner
            const tex = this.textures.createCanvas('abyss', 8, 64);
            const ctx = tex.getContext();
            const g = ctx.createLinearGradient(0, 0, 0, 64);
            g.addColorStop(0, 'rgba(11,9,20,0.15)');
            g.addColorStop(0.55, 'rgba(11,9,20,0.9)');
            g.addColorStop(1, 'rgba(11,9,20,1)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, 8, 64);
            tex.refresh();
            tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
        }
        if (!this.textures.exists('ember')) {
            const tex = this.textures.createCanvas('ember', 2, 2);
            tex.getContext().fillStyle = '#ffffff';
            tex.getContext().fillRect(0, 0, 2, 2);
            tex.refresh();
        }
    }

    /** "decor" katmanındaki süsleri koyar; kristaller hafifçe parıldar, havadaki kırıklar süzülür. */
    drawDecor(map) {
        this.goalDecor = null;
        const layer = map.getObjectLayer('decor');
        if (!layer || !this.textures.exists('decor')) return;
        const atlas = this.textures.get('decor');

        for (const o of layer.objects) {
            if (!atlas.has(o.name)) continue;
            const img = this.add.image(o.x, o.y, 'decor', o.name).setOrigin(0.5, 1).setDepth(-2);
            const moving = [img];

            const glow = DECOR_GLOW[o.name];
            if (glow) {
                const [color, gx, gy, size] = glow;
                const light = this.add.image(
                    o.x + (gx - 0.5) * img.width, o.y - (1 - gy) * img.height, 'glow'
                ).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(size).setAlpha(0.4).setDepth(-3);
                moving.push(light);
                this.tweens.add({
                    targets: light, alpha: 0.18, scale: size * 0.85,
                    duration: Phaser.Math.Between(1300, 2200), yoyo: true, repeat: -1,
                    ease: 'Sine.easeInOut', delay: Phaser.Math.Between(0, 1000)
                });
            }
            if (o.name.startsWith('shard')) {
                this.tweens.add({
                    targets: moving, y: '-=6', duration: 1600, yoyo: true, repeat: -1,
                    ease: 'Sine.easeInOut', delay: Phaser.Math.Between(0, 800)
                });
            }
            if (o.name === 'altar') this.goalDecor = img;
        }
    }

    /** Lav ve uçurum yüzeylerini yan yana sıralar halinde bulur: [{ hazard, row, start, end }] */
    hazardRuns() {
        const runs = [];
        this.layer.forEachTile(tile => {
            const hazard = tile.properties?.hazard;
            if (hazard !== 'lava' && hazard !== 'fall') return;
            if (this.layer.getTileAt(tile.x, tile.y - 1)?.properties?.hazard === hazard) return;
            const last = runs[runs.length - 1];
            if (last && last.hazard === hazard && last.row === tile.y && last.end === tile.x) last.end++;
            else runs.push({ hazard, row: tile.y, start: tile.x, end: tile.x + 1 });
        });
        return runs;
    }

    /** Lavın üstüne sıcak parıltı ve yükselen korlar; uçurumda aşağı doğru koyulaşan karanlık. */
    addHazardEffects() {
        const tilesFromFile = this.textures.get('tiles').source[0]?.image instanceof HTMLImageElement;

        for (const run of this.hazardRuns()) {
            const x = run.start * TILE;
            const w = (run.end - run.start) * TILE;

            if (run.hazard === 'fall') {
                // Karo saydam (sprites/tiles.png): arka plan görünür, aşağı indikçe kararır.
                if (!tilesFromFile) continue;
                const top = run.row * TILE;
                this.add.image(x, top, 'abyss').setOrigin(0)
                    .setDisplaySize(w, this.map.heightInPixels - top).setDepth(-1);
                continue;
            }

            const surface = run.row * TILE + 4;

            const heat = this.add.image(x, surface + 6, 'heat').setOrigin(0, 1)
                .setDisplaySize(w, 110).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.45).setDepth(-1);
            this.tweens.add({
                targets: heat, alpha: 0.25, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
            });

            // Korlar: turuncu arka planda seçilsin diye açık sarı, koyu kenarsız iri pikseller
            this.add.particles(0, 0, 'ember', {
                x: { min: x + 4, max: x + w - 4 },
                y: surface,
                speedX: { min: -16, max: 16 },
                speedY: { min: -90, max: -30 },
                lifespan: { min: 900, max: 2200 },
                alpha: { start: 1, end: 0 },
                scale: { start: 2, end: 1 },
                tint: [0xfff4c0, 0xffd060, 0xffa040],
                frequency: Math.max(30, 4500 / w)
            }).setDepth(7);
        }
    }

    drawGoal() {
        const r = this.goalRect;
        if (this.goalDecor) {
            // Bitiş sunağı (decor katmanındaki "altar"): üstünden mavi ışık zerreleri yükselir.
            const altar = this.goalDecor;
            this.add.particles(0, 0, 'ember', {
                x: { min: altar.x - 22, max: altar.x + 22 },
                y: { min: altar.y - altar.height * 0.75, max: altar.y - altar.height * 0.3 },
                speedY: { min: -40, max: -15 },
                lifespan: { min: 1200, max: 2400 },
                alpha: { start: 0.9, end: 0 },
                tint: [0x8fe3ff, 0x4fc8ff, 0xe8fbff],
                blendMode: 'ADD',
                frequency: 120
            }).setDepth(4);
            const label = this.add.text(altar.x, altar.y - altar.height - 14, 'GOAL', {
                fontFamily: '"Press Start 2P"', fontSize: '10px', color: '#ffd27a',
                stroke: '#1a0d10', strokeThickness: 4
            }).setOrigin(0.5).setDepth(4);
            this.tweens.add({ targets: label, y: label.y - 4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
            return;
        }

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
        const colors = ['#ff2bd6', '#1b0b3a', '#2d1b69', '#ff2a6d', '#ff6a00', '#c41e00', '#1f7bff', '#0e33a0', '#07020f', '#5a3d8a'];
        colors.forEach((c, i) => {
            ctx.fillStyle = c;
            ctx.fillRect((i % 8) * 32, Math.floor(i / 8) * 32, 32, 32);
        });
        ctx.fillStyle = '#1b0b3a';
        ctx.fillRect(0, 4, 32, 28);
        tex.refresh();
    }

    // ------------------------------------------------------------------ engeller

    text(key) {
        const fromFile = t(key);
        if (fromFile !== key) return fromFile;
        return (TEXT[getLang()] ?? TEXT.en)[key] ?? key;
    }

    hasDecor(frame) {
        return this.textures.exists('decor') && this.textures.get('decor').has(frame);
    }

    /** Küçük parçacık patlaması (kıvılcım, taş kırıntısı). */
    burst(x, y, tint, count = 12, speed = 120, gravityY = 300) {
        const emitter = this.add.particles(x, y, 'ember', {
            speed: { min: speed * 0.3, max: speed },
            angle: { min: 0, max: 360 },
            lifespan: { min: 300, max: 750 },
            alpha: { start: 1, end: 0 },
            scale: { start: 2, end: 0.5 },
            gravityY,
            tint,
            emitting: false
        }).setDepth(8);
        emitter.explode(count);
        this.time.delayedCall(900, () => emitter.destroy());
    }

    setupProps() {
        const objects = this.map.getObjectLayer('objects')?.objects ?? [];
        const named = name => objects.filter(o => o.name === name);
        this.setupCheckpoints(named('checkpoint'));
        this.setupBouncers(named('bouncer'));
        this.setupStalactites(named('stalactite'));
        this.setupCoins(objects);       // çöken taşlar katmandan ayrılmadan önce (yer hesabı karolara bakar)
        this.setupCrumbles();
    }

    // ---- kayıt noktası

    setupCheckpoints(list) {
        this.respawnPoint = null;
        this.checkpoints = list.sort((a, b) => a.x - b.x).map(o => {
            const sprite = this.hasDecor('pedestal-purple')
                ? this.add.image(o.x, o.y + 1, 'decor', 'pedestal-purple').setOrigin(0.5, 1)
                : this.add.rectangle(o.x, o.y, 14, 56, 0x6b5bd6).setOrigin(0.5, 1);
            sprite.setDepth(-2);
            const cp = { x: o.x, y: o.y, sprite, active: false, light: null };
            this.dimCheckpoint(cp);
            return cp;
        });
    }

    dimCheckpoint(cp) {
        cp.active = false;
        if (cp.sprite.setTint) cp.sprite.setTint(0x5d5468);
        else cp.sprite.setAlpha(0.4);
        if (cp.light) {
            this.tweens.killTweensOf(cp.light);
            cp.light.destroy();
            cp.light = null;
        }
    }

    resetCheckpoints() {
        this.respawnPoint = null;
        this.checkpoints?.forEach(cp => this.dimCheckpoint(cp));
    }

    updateCheckpoints() {
        const p = this.player;
        for (const cp of this.checkpoints) {
            if (!cp.active && Math.abs(p.x - cp.x) < 22 && Math.abs(p.body.bottom - cp.y) < 56) {
                this.activateCheckpoint(cp);
            }
        }
    }

    activateCheckpoint(cp) {
        cp.active = true;
        if (!this.respawnPoint || cp.x > this.respawnPoint.x) this.respawnPoint = { x: cp.x, y: cp.y };

        if (cp.sprite.clearTint) cp.sprite.clearTint();
        else cp.sprite.setAlpha(1);
        const top = cp.y - cp.sprite.displayHeight;
        const gemY = top + cp.sprite.displayHeight * 0.12;

        cp.light = this.add.image(cp.x, gemY, 'glow').setTint(0xb070ff)
            .setBlendMode(Phaser.BlendModes.ADD).setScale(0.3).setAlpha(0).setDepth(-3);
        this.tweens.add({
            targets: cp.light, scale: 1.3, alpha: 0.55, duration: 450, ease: 'Back.easeOut',
            onComplete: () => this.tweens.add({
                targets: cp.light, alpha: 0.25, scale: 1.05, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut'
            })
        });
        this.burst(cp.x, gemY, [0xe8c8ff, 0xb070ff, 0xffffff], 20, 140, 60);
        this.bankPouch(cp.x, top - 30);

        const label = this.add.text(cp.x, top - 6, this.text('checkpoint'), {
            fontFamily: '"Press Start 2P"', fontSize: '10px', color: '#e8c8ff',
            stroke: '#1a0d10', strokeThickness: 4
        }).setOrigin(0.5, 1).setDepth(20);
        this.tweens.add({ targets: label, y: label.y - 24, alpha: 0, delay: 600, duration: 1000, onComplete: () => label.destroy() });

        this.game.events.emit('checkpoint', { x: cp.x, y: cp.y });
    }

    // ---- zıplatan kristal

    setupBouncers(list) {
        this.bouncers = this.physics.add.staticGroup();
        for (const o of list) {
            const art = this.hasDecor('bouncer')
                ? this.add.image(o.x, o.y + 1, 'decor', 'bouncer').setOrigin(0.5, 1)
                : this.add.rectangle(o.x, o.y + 1, 30, 14, 0x3d9bd6).setOrigin(0.5, 1);
            art.setDepth(-1);
            const w = art.displayWidth;
            const h = art.displayHeight;

            const light = this.add.image(o.x, o.y - h * 0.6, 'glow').setTint(0x4fc8ff)
                .setBlendMode(Phaser.BlendModes.ADD).setScale(0.9, 0.5).setAlpha(0.35).setDepth(-2);
            this.tweens.add({ targets: light, alpha: 0.15, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

            // Ayaklar bu bölgeye girince fırlatır (yandan yürüyerek gelince de).
            const zone = this.add.zone(o.x, o.y - h / 2 + 2, w - 8, h - 2);
            this.physics.add.existing(zone, true);
            this.bouncers.add(zone);
            zone.art = art;
            zone.light = light;
        }
        this.physics.add.overlap(this.player, this.bouncers, (player, zone) => this.bounce(zone));
    }

    bounce(zone) {
        const p = this.player;
        if (p.dead || p.frozen || p.body.velocity.y < 0) return;
        if (this.time.now < (zone.cooldownUntil ?? 0)) return;
        zone.cooldownUntil = this.time.now + 200;

        p.launch(BOUNCE_VELOCITY);
        this.game.events.emit('player-jump', { x: p.x, y: p.body.bottom });
        this.game.events.emit('bounce', { x: zone.x, y: zone.y });

        this.tweens.add({ targets: zone.art, scaleY: 0.55, scaleX: 1.15, duration: 70, yoyo: true, ease: 'Quad.easeOut' });
        this.tweens.add({ targets: zone.light, alpha: 0.8, scaleX: 1.4, duration: 90, yoyo: true });
        this.burst(zone.x, zone.y - 6, [0xe8fbff, 0x8fe3ff, 0x4fc8ff], 14, 160, 200);
    }

    // ---- çöken taş

    setupCrumbles() {
        this.crumbles = this.physics.add.staticGroup();
        const tex = this.textures.get('tiles');
        const columns = Math.max(1, Math.floor(tex.source[0].width / TILE));

        for (const tile of this.layer.filterTiles(cell => cell.properties?.crumble)) {
            const id = tile.index - this.tileset.firstgid;
            const frame = `crumble-${id}`;
            if (!tex.has(frame)) tex.add(frame, 0, (id % columns) * TILE, Math.floor(id / columns) * TILE, TILE, TILE);

            const x = tile.pixelX + TILE / 2;
            const y = tile.pixelY + TILE / 2;
            this.layer.removeTileAt(tile.x, tile.y);
            const block = this.crumbles.create(x, y, 'tiles', frame);
            block.home = { x, y };
            block.crumbleState = null;
        }

        this.physics.add.collider(this.player, this.crumbles, (player, block) => {
            if (player.body.bottom <= block.body.top + 2) this.crumble(block);
        });
    }

    crumble(block) {
        if (block.crumbleState) return;
        block.crumbleState = 'shaking';
        this.burst(block.x, block.y + TILE / 2, [0x624150, 0x3b2c43, 0x8b5959], 6, 60, 400);
        // Sallanma sadece görüntü; düşme zamanı oyun saatine bağlı (animasyona değil).
        this.tweens.add({ targets: block, x: block.home.x + 1, duration: 40, yoyo: true, repeat: -1 });
        this.time.delayedCall(CRUMBLE.shakeMs, () => this.dropCrumble(block));
    }

    dropCrumble(block) {
        block.crumbleState = 'gone';
        this.tweens.killTweensOf(block);
        block.x = block.home.x;
        block.body.enable = false;
        this.burst(block.x, block.y, [0x624150, 0x3b2c43, 0x2d1b29], 10, 90, 500);
        this.tweens.add({
            targets: block, y: block.home.y + 56, alpha: 0, angle: Phaser.Math.Between(-25, 25),
            duration: 420, ease: 'Quad.easeIn'
        });
        this.time.delayedCall(CRUMBLE.respawnMs, () => this.restoreCrumble(block));
    }

    restoreCrumble(block) {
        // Oyuncu tam o karedeyse içinde kalmasın: biraz sonra tekrar dene.
        const b = this.player.body;
        const cell = new Phaser.Geom.Rectangle(block.home.x - TILE / 2, block.home.y - TILE / 2, TILE, TILE);
        const body = new Phaser.Geom.Rectangle(b.left, b.top, b.width, b.height);
        if (!this.player.dead && Phaser.Geom.Intersects.RectangleToRectangle(cell, body)) {
            this.time.delayedCall(300, () => this.restoreCrumble(block));
            return;
        }
        this.tweens.killTweensOf(block);
        block.setPosition(block.home.x, block.home.y).setAngle(0).setAlpha(0);
        block.refreshBody();
        block.body.enable = true;
        block.crumbleState = null;
        this.tweens.add({ targets: block, alpha: 1, duration: 250 });
    }

    // ---- sarkıt

    setupStalactites(list) {
        this.stalactites = [];
        if (!this.hasDecor('stalactite')) return;
        for (const o of list) {
            const img = this.add.image(o.x, o.y, 'decor', 'stalactite').setOrigin(0.5, 0).setDepth(6);
            this.stalactites.push({ img, home: { x: o.x, y: o.y }, state: 'idle', vy: 0, until: 0 });
        }
    }

    updateStalactites(time, delta) {
        if (!this.stalactites?.length) return;
        const p = this.player;
        const b = p.body;
        const alive = !p.dead && !this.finished;
        const dt = delta / 1000;

        for (const s of this.stalactites) {
            const img = s.img;
            if (s.state === 'idle') {
                if (alive && Math.abs(p.x - img.x) < STALACTITE.triggerX && b.top > img.y + img.height / 2) {
                    s.state = 'shake';
                    s.until = time + STALACTITE.shakeMs;
                }
            } else if (s.state === 'shake') {
                img.x = s.home.x + (Math.floor(time / 40) % 2 ? 1 : -1);
                if (time >= s.until) {
                    img.x = s.home.x;
                    s.state = 'fall';
                    s.vy = 0;
                }
            } else if (s.state === 'fall') {
                s.vy = Math.min(s.vy + STALACTITE.gravity * dt, STALACTITE.maxSpeed);
                img.y += s.vy * dt;
                const tipX = img.x;
                const tipY = img.y + img.height;

                if (alive && tipX > b.left - 4 && tipX < b.right + 4 && tipY > b.top && img.y < b.bottom) {
                    this.hitByStalactite(s);
                    continue;
                }
                const tile = this.layer.getTileAtWorldXY(tipX, tipY);
                const filled = this.corpses.isFilled(Math.floor(tipX / TILE), Math.floor(tipY / TILE));
                if (tile?.collides || filled || tipY > this.map.heightInPixels) this.shatterStalactite(s);
            }
        }
    }

    hitByStalactite(s) {
        const p = this.player;
        const dir = Math.sign(p.x - s.img.x) || (p.flipX ? 1 : -1);
        p.knockback(dir * STALACTITE.knockX, STALACTITE.knockY, STALACTITE.stunMs);
        this.cameras.main.shake(120, 0.004);
        this.tweens.add({
            targets: p, alpha: 0.35, duration: 60, yoyo: true, repeat: 3, onComplete: () => p.setAlpha(1)
        });
        this.game.events.emit('player-hit', { x: p.x, y: p.y, by: 'stalactite' });
        this.shatterStalactite(s);

        // Sarkıt canı azaltır; can biterse taşa dönüşür
        this.hurt(HEALTH.stalactite, this.time.now);
        if (this.hp <= 0) {
            this.killPlayer('spike', Math.floor(p.x / TILE), Math.floor((p.body.bottom - 1) / TILE));
        }
    }

    /** Can azaltır. silent: yazı ve kırmızı flaş olmadan (su gibi sürekli hasarlar). */
    hurt(amount, time, silent = false) {
        if (this.player?.dead) return;
        this.hp = Math.max(0, (this.hp ?? HEALTH.max) - amount);
        this.lastHurtAt = time;
        if (silent) return;
        this.cameras.main.flash(120, 200, 30, 30);
        this.floatText(this.player.x, this.player.y - 40, `-${Math.round(amount)}`, '#ff5a5a');
        this.game.events.emit('player-hurt', { hp: this.hp, amount });
    }

    shatterStalactite(s) {
        const img = s.img;
        this.burst(img.x, img.y + img.height - 6, [0x4b3f5c, 0x352b45, 0x5f5272], 12, 130, 500);
        img.setVisible(false);
        s.state = 'gone';
        this.time.delayedCall(STALACTITE.respawnMs, () => {
            img.setPosition(s.home.x, s.home.y).setVisible(true).setAlpha(0);
            this.tweens.add({ targets: img, alpha: 1, duration: 500 });
            s.state = 'idle';
        });
    }

    // ---- coin

    setupCoins(objects) {
        this.coins = [];
        this.pouch = [];
        if (!this.textures.exists('coin')) return;
        const animated = this.textures.get('coin').frameTotal > COIN.frames;
        if (animated && !this.anims.exists('coin-spin')) {
            this.anims.create({
                key: 'coin-spin', frameRate: COIN.fps, repeat: -1,
                frames: this.anims.generateFrameNumbers('coin', { start: 0, end: COIN.frames - 1 })
            });
        }
        planCoins(this.layer, objects, this.goalRect).forEach(({ x, y }, i) => {
            const sprite = this.add.sprite(x, y, 'coin', 0).setDepth(5);
            if (animated) sprite.play({ key: 'coin-spin', startFrame: (i * 3) % COIN.frames });
            this.coins.push({ x, y, sprite, state: 'idle' });
        });
    }

    updateCoins() {
        const b = this.player.body;
        const r = COIN.radius;
        for (const coin of this.coins) {
            if (coin.state !== 'idle') continue;
            if (coin.x + r > b.left && coin.x - r < b.right && coin.y + r > b.top && coin.y - r < b.bottom) {
                this.collectCoin(coin);
            }
        }
    }

    collectCoin(coin) {
        coin.state = 'pouch';
        this.pouch.push(coin);
        this.tweens.killTweensOf(coin.sprite);
        this.tweens.add({
            targets: coin.sprite, y: coin.y - 22, alpha: 0, scale: 1.4, duration: 260, ease: 'Quad.easeOut',
            onComplete: () => coin.sprite.setVisible(false)
        });
        this.burst(coin.x, coin.y, [0xfff4c0, 0xffd27a, 0xff6a6a], 6, 70, 120);
        this.game.events.emit('play-sfx', 'coin');
        this.game.events.emit('coin-collected', { x: coin.x, y: coin.y, pouch: this.pouch.length });
        this.refreshCoinCounter(true);
    }

    /** Kesedekiler kasaya (kayıt noktası, bitiş). */
    bankPouch(x, y) {
        const n = this.pouch.length;
        if (!n) return;
        this.pouch.forEach(coin => { coin.state = 'banked'; });
        this.pouch = [];
        const total = addCoins(n);
        this.floatText(x, y, `+${n} ${this.text('coinsBanked')}`, '#ffd27a');
        this.game.events.emit('coins-banked', { amount: n, total });
        this.refreshCoinCounter(true);
    }

    /** Ölünce kesedekiler gider: coinler yerlerine geri döner. */
    losePouch(x, y) {
        const n = this.pouch.length;
        if (!n) return;
        for (const coin of this.pouch) {
            coin.state = 'idle';
            this.tweens.killTweensOf(coin.sprite);
            coin.sprite.setPosition(coin.x, coin.y).setScale(1).setAlpha(0).setVisible(true);
            this.tweens.add({ targets: coin.sprite, alpha: 1, delay: 700, duration: 400 });
        }
        this.pouch = [];
        this.floatText(x, y, `-${n} ${this.text('coinsLost')}`, '#ff8a8a');
        this.game.events.emit('coins-lost', { amount: n });
        this.refreshCoinCounter(false);
    }

    floatText(x, y, label, color) {
        const txt = this.add.text(x, y, label, {
            fontFamily: '"Press Start 2P"', fontSize: '10px', color, stroke: '#1a0d10', strokeThickness: 4
        }).setOrigin(0.5, 1).setDepth(20);
        this.tweens.add({ targets: txt, y: y - 28, alpha: 0, delay: 500, duration: 900, onComplete: () => txt.destroy() });
    }

    /**
     * Üstte, HUD'daki ilerleme çubuğunun sağında: kasa ve kese.
     * (Çubuğun altı HUD'un canlı bildirimlerine ayrıldı.) HUD gibi ölünce ve bölüm bitince gizlenir.
     */
    buildCoinCounter() {
        const x = 320;
        const y = 39;
        const icon = this.textures.exists('coin-big')
            ? this.add.image(x + 10, y, 'coin-big').setScale(20 / 48)
            : this.add.circle(x + 10, y, 10, 0xe3101f).setStrokeStyle(2, 0xffffff);
        const style = { fontFamily: '"Press Start 2P"', fontSize: '12px', stroke: '#1a0d10', strokeThickness: 4 };
        this.coinText = this.add.text(x + 26, y, '', { ...style, color: '#fff1d6' }).setOrigin(0, 0.5);
        this.pouchText = this.add.text(0, y, '', { ...style, fontSize: '10px', color: '#ffd27a' }).setOrigin(0, 0.5);
        this.coinIcon = icon;
        icon.baseScale = icon.scale;
        [icon, this.coinText, this.pouchText].forEach(o => o.setScrollFactor(0).setDepth(1500));
        this.refreshCoinCounter(false);
        this.events.on(Phaser.Scenes.Events.PAUSE, () => this.showCoinCounter(false));
        this.events.on(Phaser.Scenes.Events.RESUME, () => this.showCoinCounter(true));
    }

    showCoinCounter(show) {
        [this.coinIcon, this.coinText, this.pouchText].forEach(o => o?.setVisible(show));
    }

    refreshCoinCounter(pulse) {
        if (!this.coinText) return;
        this.coinText.setText(String(getCoins()));
        this.pouchText.setText(this.pouch.length ? `+${this.pouch.length}` : '');
        this.pouchText.x = this.coinText.x + this.coinText.width + 8;
        if (pulse) {
            const base = this.coinIcon.baseScale;
            this.tweens.killTweensOf(this.coinIcon);
            this.tweens.add({ targets: this.coinIcon, scale: { from: base * 1.35, to: base }, duration: 180 });
        }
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
        this.updateStalactites(time, delta);

        const player = this.player;
        if (player.dead || this.finished) return;

        const hazard = this.scanHazards();
        player.update(time, delta, this.controls, { inWater: hazard.water !== null });
        this.updateCheckpoints();
        this.updateCoins();

        const dt = delta / 1000;
        if (hazard.kill) {
            const type = hazard.kill.properties.hazard;
            if (type === 'lava') {
                // Lav: anında öldürmez; yakar ve yukarı sıçratır, can biterse ölür
                if (time - (this.lastLavaAt ?? 0) > HEALTH.lavaCooldownMs) {
                    this.lastLavaAt = time;
                    this.hurt(HEALTH.lava, time);
                    player.body.setVelocityY(-HEALTH.lavaHop);
                    this.burst(player.x, player.body.bottom, [0xff7a2a, 0xffd27a, 0xe8451a], 14, 160, 400);
                }
                if (this.hp <= 0) {
                    const cell = this.topOfHazard(hazard.kill);
                    this.killPlayer('lava', cell.col, cell.row);
                    return;
                }
            } else {
                // Diken ve uçurum: anında
                this.hp = 0;
                const cell = this.topOfHazard(hazard.kill);
                this.killPlayer(type, cell.col, cell.row);
                return;
            }
        }
        if (hazard.water) {
            // Su: nefes azalır (mağazadaki nefes yükseltmesi süreyi uzatır)
            const drownSec = (player.stats?.drownMs || 3200) / 1000;
            this.hurt((HEALTH.max / drownSec) * dt, time, true);
            if (this.hp <= 0) {
                const col = this.columnUnder(player, hazard.water);
                this.killPlayer('water', col, this.waterSurfaceRow(col) ?? hazard.water.y);
                return;
            }
        } else if (!hazard.kill && this.hp < HEALTH.max && time - (this.lastHurtAt ?? 0) > HEALTH.regenDelayMs) {
            this.hp = Math.min(HEALTH.max, this.hp + HEALTH.regenPerSec * dt);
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
        this.losePouch(player.x, player.y - 30);
        this.showCoinCounter(false);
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
        // Bölüm bittiyse baştan başlanır: kayıt noktaları sıfırlanır.
        if (this.finished) this.resetCheckpoints();
        this.finished = false;
        this.finishText?.destroy();
        this.finishText = null;

        const point = this.respawnPoint ?? this.spawnPoint;
        this.hp = HEALTH.max;
        this.lastHurtAt = 0;
        this.showCoinCounter(true);
        this.player.unfreeze();
        this.player.respawn(point.x, point.y);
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
            this.game.events.emit('corpse-added', { x: corpse.x, y: corpse.y, type: death.type, isMine: false, name: death.name, emoji: death.emoji });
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
        this.bankPouch(this.player.x, this.player.y - 50);
        // level: Ecem'in istediği bölüm numarası (ölüm ve ilerleme kayıtlarındakiyle aynı, corpse.js getLevel).
        // Firebase'e "bölüm bitti" bildirimini bitiş ekranı yapar (LevelClearScene -> progress.markCleared).
        this.game.events.emit('level-complete', {
            level: getLevel(), x: this.player.x, y: this.player.y, deaths: this.sessionDeaths
        });

        // Bölüm bitti ekranını HUD açar (arayüz: LevelClearScene). O sahne yoksa eski yedek ekran.
        if (this.scene.get('LevelClear')) return;
        this.finishText = this.add.text(480, 230, 'LEVEL CLEAR', {
            fontFamily: '"Press Start 2P"', fontSize: '36px', color: '#39ff14',
            stroke: '#0d0221', strokeThickness: 6
        }).setOrigin(0.5).setScrollFactor(0).setDepth(2000);
        this.time.delayedCall(4000, () => this.respawn());
    }
}
