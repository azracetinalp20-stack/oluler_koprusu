// src/scenes/LiveMapScene.js — Sunumda dev ekranda canlı ölüm haritası
// Sahibi: backend ve ses kişisi. Adres sonuna ?harita yazılınca açılır.
import Phaser from "phaser";
import { initNetwork, onDeath, onProgress, onStats } from "../network.js";
import { addJoinQr } from "../fx/qr.js";

// level1.json: 176 x 17 kare, kare boyutu 32 px
const LEVEL_LENGTH = 5632; // 176 * 32 — bölümün piksel olarak uzunluğu (x)
const LEVEL_HEIGHT = 544; // 17 * 32 — bölümün piksel olarak yüksekliği (y)
const GOAL_X = 5376; // bitiş bölgesinin x konumu: ilerleme %100 burada olur

const FONT = '"Press Start 2P", monospace';
const COLORS = {
  lava: 0x7df9ff, // buz bloğu
  spike: 0xff2a6d, // sabit platform
  water: 0x3a86ff, // yüzen sal
  fall: 0xffe66d, // uçurum
};
const TYPE_TEXT = {
  lava: "LAVDA",
  spike: "DİKENDE",
  water: "SUDA",
  fall: "UÇURUMDA",
};

export default class LiveMapScene extends Phaser.Scene {
  constructor() {
    super("LiveMap");
  }

  create() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor("#0d0221");

    this.deaths = [];
    this.dirty = false;
    this.maxX = 0;
    this.unsubs = [];

    // Harita alanı
    this.area = { x: 40, y: 150, w: width - 80, h: height - 230 };

    // Çerçeve
    const frame = this.add.graphics();
    frame.lineStyle(2, 0xff2a6d, 1);
    frame.strokeRect(this.area.x, this.area.y, this.area.w, this.area.h);
    frame.lineStyle(1, 0x2a1a5e, 1);
    for (let i = 1; i < 10; i++) {
      const gx = this.area.x + (this.area.w / 10) * i;
      frame.lineBetween(gx, this.area.y, gx, this.area.y + this.area.h);
    }

    // Cesetlerin çizildiği katman
    this.corpseLayer = this.add.graphics();

    // Başlık
    this.add
      .text(width / 2, 28, "ÖLÜLER KÖPRÜSÜ", {
        fontFamily: FONT,
        fontSize: "28px",
        color: "#ff2a6d",
      })
      .setOrigin(0.5);

    // İlerleme çubuğu (yazı çubuğun ÜSTÜNDE, çakışma yok)
    this.barBg = this.add.graphics();
    this.barFill = this.add.graphics();
    this.progressText = this.add
      .text(width / 2, 60, "", {
        fontFamily: FONT,
        fontSize: "16px",
        color: "#7df9ff",
      })
      .setOrigin(0.5);

    // Sayaçlar
    this.statsText = this.add
      .text(width / 2, 118, "", {
        fontFamily: FONT,
        fontSize: "12px",
        color: "#ffe66d",
      })
      .setOrigin(0.5);

    // Son ölüm bilgisi
    this.lastText = this.add
      .text(width / 2, height - 36, "", {
        fontFamily: FONT,
        fontSize: "14px",
        color: "#ffffff",
      })
      .setOrigin(0.5);

    this.drawBar(0);
    this.updateProgressText(0);
    this.levelNo = 1;
    this.updateStats({ totalDeaths: 0, levelDeaths: 0, online: 0, highestLevel: 0 });

    // Ağ bağlantısı
    // ?harita&bolum=2 gibi: hangi bölümün haritası gösterilecek (varsayılan 1)
    const params = new URLSearchParams(window.location.search);
    this.levelNo = Math.max(1, parseInt(params.get("bolum"), 10) || 1);

    initNetwork();
    this.unsubs.push(onDeath((d) => this.addDeath(d), this.levelNo));
    this.unsubs.push(
      onProgress((maxX) => {
        this.maxX = maxX;
        this.drawBar(maxX);
        this.updateProgressText(maxX);
      }, this.levelNo)
    );
    this.unsubs.push(onStats((s) => this.updateStats(s), this.levelNo));

    // Sağ üstte oyunun QR kodu: jüri okutup katılır (arayüz: fx/qr.js)
    try {
      addJoinQr(this, width - 60, 54, 88);
    } catch (e) {
      console.warn("QR kod çizilemedi", e);
    }

    // Sahne kapanınca dinleyicileri bırak
    this.events.once("shutdown", () => {
      this.unsubs.forEach((off) => typeof off === "function" && off());
    });
  }

  addDeath(d) {
    this.deaths.push(d);
    this.dirty = true;

    const { px, py } = this.toScreen(d.x, d.y);
    const isFresh = d.t && Date.now() - d.t < 10000;
    if (isFresh) {
      this.flashRing(px, py, COLORS[d.type] || 0xffffff);
      this.lastText.setText(
        `${d.name} ${d.emoji} ${TYPE_TEXT[d.type] || ""} ÖLDÜ`
      );
    }
  }

  toScreen(x, y) {
    const a = this.area;
    return {
      px: a.x + Phaser.Math.Clamp(x / LEVEL_LENGTH, 0, 1) * a.w,
      py: a.y + Phaser.Math.Clamp(y / LEVEL_HEIGHT, 0, 1) * a.h,
    };
  }

  flashRing(px, py, color) {
    const ring = this.add.circle(px, py, 6, color, 0).setStrokeStyle(3, color);
    this.tweens.add({
      targets: ring,
      radius: 40,
      alpha: 0,
      duration: 900,
      ease: "Cubic.easeOut",
      onComplete: () => ring.destroy(),
    });
  }

  drawBar(maxX) {
    const { width } = this.scale;
    const bw = width - 160;
    const bx = 80;
    const by = 96;
    const bh = 14;
    const ratio = Phaser.Math.Clamp(maxX / GOAL_X, 0, 1);

    this.barBg.clear();
    this.barBg.lineStyle(2, 0x7df9ff, 1);
    this.barBg.strokeRect(bx, by - 18, bw, bh);

    this.barFill.clear();
    this.barFill.fillStyle(0x7df9ff, 1);
    this.barFill.fillRect(bx + 2, by - 16, Math.max(0, (bw - 4) * ratio), bh - 4);
  }

  updateProgressText(maxX) {
    const pct = Math.floor(Phaser.Math.Clamp(maxX / GOAL_X, 0, 1) * 100);
    this.progressText.setText(`İNSANLIK BU BÖLÜMÜN %${pct}'İNİ GEÇTİ`);
  }

  updateStats({ totalDeaths, levelDeaths, online, highestLevel }) {
    const deaths = levelDeaths ?? totalDeaths;
    this.statsText.setText(
      `BÖLÜM ${this.levelNo}   ÖLÜM: ${deaths}   ÇEVRİMİÇİ: ${online}   REKOR BÖLÜM: ${highestLevel || 0}`
    );
  }

  update() {
    if (!this.dirty) return;
    this.dirty = false;

    const size = Math.max(3, (32 * this.area.w) / LEVEL_LENGTH);
    this.corpseLayer.clear();
    for (const d of this.deaths) {
      const { px, py } = this.toScreen(d.x, d.y);
      this.corpseLayer.fillStyle(COLORS[d.type] || 0xffffff, 0.9);
      this.corpseLayer.fillRect(px - size / 2, py - size / 2, size, size);
    }
  }
}