// Piksel sanatı arka planlar: küçük tuvale çizilir, 4 kat büyütülür
export const PX = 4;
const W = 240, H = 135;   // 960x540 ekranın 4'te biri

const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));

function newCanvas(scene, key, w, h) {
    if (scene.textures.exists(key)) return null;
    const tex = scene.textures.createCanvas(key, w, h);
    return { tex, ctx: tex.getContext() };
}

// Kademeli gökyüzü + bant sınırlarında dama deseni (piksel sanatı geçişi)
function bandedSky(ctx, w, y0, h, colors) {
    const band = h / colors.length;
    colors.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(0, Math.floor(y0 + i * band), w, Math.ceil(band) + 1);
    });
    for (let i = 1; i < colors.length; i++) {
        const y = Math.floor(y0 + i * band);
        ctx.fillStyle = colors[i];
        for (let x = 0; x < w; x += 2) ctx.fillRect(x, y - 1, 1, 1);
        ctx.fillStyle = colors[i - 1];
        for (let x = 1; x < w; x += 2) ctx.fillRect(x, y, 1, 1);
    }
}

// Yatay ince bulut: altı koyu, üstü açık
function cloud(ctx, x, y, len, light, dark) {
    for (let r = 0; r < 3; r++) {
        const l = Math.max(4, Math.floor(len - r * irand(4, 8)));
        ctx.fillStyle = r === 0 ? dark : light;
        ctx.fillRect(Math.floor(x + r * irand(2, 5)), y - r, l, 1);
    }
}

// Sivri kaya: solda ışık, sağda gölge. Kenarlarda kesintisiz tekrar için 3 kez çizilir
function spire(ctx, w, cx, baseY, hgt, wid, body, light, shade) {
    for (const dx of [-w, 0, w]) {
        for (let y = 0; y < hgt; y++) {
            const hw = Math.max(0.5, (wid / 2) * Math.pow(1 - y / hgt, 0.8));
            const left = Math.round(cx + dx - hw);
            const width = Math.max(1, Math.round(hw * 2));
            const yy = baseY - y;
            ctx.fillStyle = body; ctx.fillRect(left, yy, width, 1);
            ctx.fillStyle = light; ctx.fillRect(left, yy, Math.max(1, Math.round(width * 0.25)), 1);
            const sw = Math.max(1, Math.round(width * 0.3));
            ctx.fillStyle = shade; ctx.fillRect(left + width - sw, yy, sw, 1);
        }
    }
}

// Girintili kaya şeridi (kesintisiz tekrar eder)
function rockBand(ctx, w, y, h, color) {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
        const top = y - Math.round(
            Math.sin(Math.PI * 2 * 12 * x / w) * 1.5 + Math.sin(Math.PI * 2 * 3 * x / w) * 2
        );
        ctx.fillRect(x, top, 1, h + (y - top));
    }
}

// Sarkıtlı mağara tavanı
function ceiling(ctx, w, color, edge, maxLen) {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
        ctx.fillRect(x, 0, 1, 5 + Math.round(2 + Math.sin(Math.PI * 2 * 9 * x / w) * 2));
    }
    let x = 0;
    while (x < w) {
        const len = irand(6, maxLen), wid = irand(3, 9);
        for (const dx of [-w, 0, w]) {
            for (let y = 0; y < len; y++) {
                const hw = (wid / 2) * (1 - y / len);
                ctx.fillStyle = y === len - 1 ? edge : color;
                ctx.fillRect(Math.round(x + dx - hw), 5 + y, Math.max(1, Math.round(hw * 2)), 1);
            }
        }
        x += wid + irand(2, 14);
    }
}

function pixelCircle(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let y = -r; y <= r; y++) {
        const hw = Math.round(Math.sqrt(r * r - y * y));
        ctx.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
    }
}

// ---------- OYUN EKRANI: temaya göre gökyüzü + iki kat kaya + sarkıtlı tavan ----------
// theme: src/levels/themes.js'teki temalardan biri. Dokular temaya özel isimle saklanır.
export function makeGameBackground(scene, theme) {
  const id = theme.id;

  // Gökyüzü (sabit)
  const sky = newCanvas(scene, `bg-game-sky-${id}`, W, H);
  if (sky) {
    const { ctx, tex } = sky;
    bandedSky(ctx, W, 0, H, theme.sky);
    for (let i = 0; i < 14; i++) {
      cloud(ctx, rand(-20, W), irand(14, H - 30), irand(20, 70), theme.clouds.light, theme.clouds.dark);
    }
    const sx = Math.round(W * 0.62), sy = Math.round(H * (theme.sun.moon ? 0.28 : 0.7));
    pixelCircle(ctx, sx, sy, theme.sun.moon ? 11 : 14, theme.sun.color);
    pixelCircle(ctx, sx, sy, theme.sun.moon ? 8 : 10, theme.sun.core);
    if (theme.sun.moon) {
      // Ay: üstünde birkaç krater
      ctx.fillStyle = theme.sun.color;
      ctx.fillRect(sx - 3, sy - 2, 2, 2);
      ctx.fillRect(sx + 2, sy + 2, 3, 2);
      // Yıldızlar
      ctx.fillStyle = theme.sun.core;
      for (let i = 0; i < 40; i++) ctx.fillRect(irand(0, W), irand(0, Math.round(H * 0.6)), 1, 1);
    }
    tex.refresh();
  }

  // Uzak kayalar: açık tonda, sık ve kısa
  const far = newCanvas(scene, `bg-game-far-${id}`, W * 2, H);
  if (far) {
    const { ctx, tex } = far;
    let x = 0;
    while (x < W * 2) {
      spire(ctx, W * 2, x, Math.round(H * 0.8), irand(25, 60), irand(8, 18),
            theme.far.body, theme.far.light, theme.far.shade);
      x += irand(6, 16);
    }
    rockBand(ctx, W * 2, Math.round(H * 0.8), H, theme.far.shade);
    tex.refresh();
  }

  // Yakın kayalar: koyu, seyrek ve uzun
  const near = newCanvas(scene, `bg-game-near-${id}`, W * 2, H);
  if (near) {
    const { ctx, tex } = near;
    let x = 0;
    while (x < W * 2) {
      spire(ctx, W * 2, x, Math.round(H * 0.9), irand(45, 95), irand(14, 26),
            theme.near.body, theme.near.light, theme.near.shade);
      x += irand(30, 70);
    }
    rockBand(ctx, W * 2, Math.round(H * 0.88), H, theme.near.band);
    tex.refresh();
  }

  // Sarkıtlı tavan
  const ceil = newCanvas(scene, `bg-game-ceiling-${id}`, W * 2, 40);
  if (ceil) {
    const { ctx, tex } = ceil;
    ceiling(ctx, W * 2, theme.ceiling.body, theme.ceiling.edge, 30);
    tex.refresh();
  }

  return {
    sky: `bg-game-sky-${id}`, far: `bg-game-far-${id}`,
    near: `bg-game-near-${id}`, ceiling: `bg-game-ceiling-${id}`
  };
}

// ---------- GİRİŞ EKRANI: mağara ağzından denize batan güneş ----------
export function makeMenuBackground(scene) {
    const c = newCanvas(scene, 'bg-menu', W, H);
    if (!c) return;
    const { ctx, tex } = c;
    const horizon = Math.round(H * 0.64);
    const dark = '#1c0d12';

    // Gökyüzü ve bulutlar
    bandedSky(ctx, W, 0, horizon, ['#3d0f12', '#5e1a14', '#8a2a16', '#b53e1c',
        '#d9581f', '#ee7a2a', '#f9a03c']);
    for (let i = 0; i < 12; i++) {
        cloud(ctx, rand(-20, W), irand(14, horizon - 10), irand(20, 60), '#ffb85c', '#a83a1c');
    }

    // Güneş, yarısı denizin arkasında
    const sx = Math.round(W * 0.6);
    pixelCircle(ctx, sx, horizon - 2, 16, '#ffd98a');
    pixelCircle(ctx, sx, horizon - 2, 12, '#fff3cc');

    // Deniz ve güneşin yansıması
    bandedSky(ctx, W, horizon, H - horizon, ['#e0662a', '#b8441f', '#8a301c', '#5a1f18']);
    ctx.fillStyle = '#ffd27a';
    for (let y = horizon + 2; y < H - 10; y += 3) {
        const half = Math.max(2, 14 - (y - horizon) / 2);
        ctx.fillRect(Math.round(sx - half + rand(-2, 2)), y, Math.round(half * 2), 1);
    }

    // Kuşlar
    ctx.fillStyle = '#3a1414';
    for (let i = 0; i < 7; i++) {
        const bx = irand(W * 0.35, W * 0.8), by = irand(horizon - 40, horizon - 12);
        ctx.fillRect(bx, by, 1, 1);
        ctx.fillRect(bx - 1, by - 1, 1, 1);
        ctx.fillRect(bx + 1, by - 1, 1, 1);
    }

    // Mağara ağzı: kemerin dışı koyu, kenarları hafif aydınlık
    const cx = Math.round(W * 0.56), cy = Math.round(H * 0.78);
    const rx = W * 0.44, ry = H * 0.72;
    for (let y = 0; y < H; y++) {
        const t = (y - cy) / ry;
        ctx.fillStyle = dark;
        if (Math.abs(t) >= 1) { ctx.fillRect(0, y, W, 1); continue; }
        const hw = rx * Math.sqrt(1 - t * t);
        const left = Math.round(cx - hw + Math.sin(y * 0.7) * 1.5 + Math.sin(y * 0.23) * 2);
        const right = Math.round(cx + hw + Math.cos(y * 0.6) * 1.5 + Math.sin(y * 0.31) * 2);
        ctx.fillRect(0, y, Math.max(0, left), 1);
        ctx.fillRect(right, y, W - right, 1);
        ctx.fillStyle = '#4a1f22';
        ctx.fillRect(left, y, 1, 1);
        ctx.fillRect(right - 1, y, 1, 1);
    }

    // Tavandaki sarkıtlar
    ceiling(ctx, W, dark, '#4a1f22', 22);

    // Ortada yükselen kaya sütunu
    const px = Math.round(W * 0.3);
    ctx.fillStyle = dark;
    for (let y = 0; y < horizon + 30; y++) {
        const hw = 6 + Math.round(Math.sin(y * 0.3) * 1.5);
        ctx.fillRect(px - hw, y, hw * 2, 1);
    }

    // Ön plandaki kayalar
    rockBand(ctx, W, H - 10, 10, '#140a0e');
    spire(ctx, W, Math.round(W * 0.82), H, 34, 16, '#1c0d12', '#3d1a1f', '#120709');
    spire(ctx, W, Math.round(W * 0.12), H, 26, 14, '#1c0d12', '#3d1a1f', '#120709');

    tex.refresh();
}