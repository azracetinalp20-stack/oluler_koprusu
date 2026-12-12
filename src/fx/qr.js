// Oyunun adresine giden QR kod (sunumda canlı haritanın köşesinde).
// Paket: qrcode-generator  (kurulum: npm install qrcode-generator)
import qrcode from 'qrcode-generator';

export function addJoinQr(scene, x, y, size, url = window.location.origin + '/') {
  const key = 'join-qr';
  if (!scene.textures.exists(key)) {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const n = qr.getModuleCount();
    const quiet = 2;                      // kenardaki beyaz boşluk (okunabilirlik için)
    const cells = n + quiet * 2;
    const tex = scene.textures.createCanvas(key, cells, cells);
    const ctx = tex.getContext();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, cells, cells);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(c + quiet, r + quiet, 1, 1);
      }
    }
    tex.refresh();
  }
  const img = scene.add.image(x, y, key).setDisplaySize(size, size);
  const label = scene.add.text(x, y + size / 2 + 12, 'KATIL! / JOIN!', {
    fontFamily: '"Press Start 2P", monospace', fontSize: '9px', color: '#ffe66d'
  }).setOrigin(0.5);
  return { img, label };
}
