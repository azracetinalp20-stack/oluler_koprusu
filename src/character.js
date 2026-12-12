/**
 * Oyuncu karakteri: taban beden + saç + renkler + kıyafet katmanları,
 * ve bunlardan oyun içinde üretilen animasyon kareleri.
 *
 * Her şey 48x48'lik tek bir taban pozdan çıkar: beden parçalara ayrılır (kafa,
 * gövde, kollar, bacaklar, ayaklar) ve her karede bu parçalar birkaç piksel
 * oynatılır. Kıyafet ya da saç eklendiğinde animasyonlar kendiliğinden ona uyar.
 *
 * Kullanım:
 *   buildCharacter(scene, look)                  -> 'player' dokusu + 'player-idle', 'player-run'...
 *   buildCharacter(scene, look, 'player-preview') -> tasarlama ekranındaki önizleme
 */

export const FRAME = 48;
/** Ayak tabanının karedeki satırı (+1 = karenin altı). */
export const FOOT_Y = 47;

// Taban poz. Harfler renk rolleridir (renkleri ten ve göz seçimi belirler):
//   .  boş          o  kontur        s  ten          h  ten gölgesi / allık
//   w  göz beyazı   i  iris koyu     j  iris açık    k  iris parıltısı
const BASE = [
    '................................................',
    '................................................',
    '................................................',
    '................................................',
    '................................................',
    '................................................',
    '................................................',
    '...................ssssssssss...................',
    '.................ssssssssssssss.................',
    '................ssssssssssssssss................',
    '...............ssssssssssssssssss...............',
    '..............ssssssssssssssssssss..............',
    '..............ssssssssssssssssssss..............',
    '..............ssssssssssssssssssss..............',
    '.............ssssssssssssssssssssss.............',
    '.............ssssssssssssssssssssss.............',
    '............osssssssssssssssssssssso............',
    '............osssssssssssssssssssssso............',
    '............ohssssssssssssssssssssho............',
    '............ohssssssssssssssssssssho............',
    '...........oohsssooossssssssooossshoo...........',
    '..........ohhohsooooossssssoooooshohho..........',
    '..........ohhohoowiiissssssiiiwoohohho..........',
    '..........ohhohowwikissssssikiwwohohho..........',
    '...........ohhohwwjkjssssssjkjwwhohho...........',
    '............ooohhwjjjssssssjjjwhhooo............',
    '...............ohhhhsssssssshhhho...............',
    '................oohhsssssssshhoo................',
    '..................oooooooooooo..................',
    '.................osssssssssssso.................',
    '................ossossssssssosso................',
    '...............osssossssssssossso...............',
    '..............osssossssssssssossso..............',
    '.............ossssossssssssssosssso.............',
    '............osssssossssssssssossssso............',
    '............ossssossssssssssssosssso............',
    '............ossssossssssssssssosssso............',
    '.............osssossssssssssssossso.............',
    '..............oooossssssssssssoooo..............',
    '.................osssossssossso.................',
    '.................ossssoooosssso.................',
    '.................osssssoossssso.................',
    '.................osssssoossssso.................',
    '.................osssssoossssso.................',
    '..................ossssoosssso..................',
    '..................ossso..ossso..................',
    '...................ooo....ooo...................',
    '................................................'
];

// ------------------------------------------------------------------ seçenekler
// Yeni seçenek eklemek için listeye bir satır eklemek yeter.
// tr / en: ekranda görünen ad.

export const SKINS = [
    { id: 'pembe', tr: 'PEMBE', en: 'ROSY', s: '#fce1da', h: '#fdc8cf', o: '#71404e' },
    { id: 'bugday', tr: 'BUĞDAY', en: 'WHEAT', s: '#f2c9a1', h: '#e6a587', o: '#6b3a2e' },
    { id: 'esmer', tr: 'ESMER', en: 'TAN', s: '#c98d62', h: '#b06e4c', o: '#4f2a1e' },
    { id: 'koyu', tr: 'KOYU', en: 'DARK', s: '#8a5a3c', h: '#74452d', o: '#2e160d' },
    { id: 'hayalet', tr: 'HAYALET', en: 'GHOST', s: '#dfe7f2', h: '#b8c6de', o: '#3e4a66' },
    { id: 'zombi', tr: 'ZOMBİ', en: 'ZOMBIE', s: '#b9d99f', h: '#93bf7d', o: '#3b5330' }
];

export const EYES = [
    { id: 'pembe', tr: 'PEMBE', en: 'PINK', i: '#b5477d', j: '#f172ba', k: '#fdc8cf' },
    { id: 'mavi', tr: 'MAVİ', en: 'BLUE', i: '#2f5fb3', j: '#5fa8f0', k: '#cfe8ff' },
    { id: 'yesil', tr: 'YEŞİL', en: 'GREEN', i: '#2e7d4a', j: '#5cc77a', k: '#d2f5d9' },
    { id: 'kahve', tr: 'KAHVE', en: 'BROWN', i: '#6b3f1f', j: '#a8693a', k: '#f0d2b0' },
    { id: 'mor', tr: 'MOR', en: 'PURPLE', i: '#6a3cb0', j: '#a77bf0', k: '#e5d5ff' },
    { id: 'kirmizi', tr: 'KIRMIZI', en: 'RED', i: '#a01c2c', j: '#e8454f', k: '#ffd0d0' },
    { id: 'altin', tr: 'ALTIN', en: 'GOLD', i: '#a8741a', j: '#f2c14e', k: '#fff2c4' },
    { id: 'siyah', tr: 'SİYAH', en: 'BLACK', i: '#1c1a22', j: '#4a4652', k: '#b8b4c0' }
];

// o: kontur, d: koyu, m: ana renk, l: parlak
export const HAIR_COLORS = [
    { id: 'siyah', tr: 'SİYAH', en: 'BLACK', o: '#0e0c14', d: '#1e1a26', m: '#3a3346', l: '#6a6080' },
    { id: 'kahve', tr: 'KAHVE', en: 'BROWN', o: '#2a160c', d: '#4a2a18', m: '#7a4a2a', l: '#b07a48' },
    { id: 'sari', tr: 'SARI', en: 'BLOND', o: '#6a4a14', d: '#b8862a', m: '#e8c050', l: '#fff0a0' },
    { id: 'kizil', tr: 'KIZIL', en: 'GINGER', o: '#4a1408', d: '#8a2a14', m: '#c8502a', l: '#f08a50' },
    { id: 'pembe', tr: 'PEMBE', en: 'PINK', o: '#5a1a3a', d: '#b04078', m: '#f070b0', l: '#ffc0e0' },
    { id: 'mavi', tr: 'MAVİ', en: 'BLUE', o: '#101e4a', d: '#284a9a', m: '#4a80e0', l: '#a0d0ff' },
    { id: 'yesil', tr: 'YEŞİL', en: 'GREEN', o: '#0e3a22', d: '#2a7a4a', m: '#50c080', l: '#a8f0c0' },
    { id: 'beyaz', tr: 'BEYAZ', en: 'WHITE', o: '#4a4e5e', d: '#9aa0b0', m: '#d8dce8', l: '#ffffff' }
];

const CX = 23.5;    // kafanın orta ekseni
const ZIGZAG = [0, 1, 2, 1];

const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// fringe(x): saçın o sütunda inebildiği en alt satır (alnın üstü).
// extra(x, y): ana saça eklenen parçalar. back: kafanın arkasında kalan ayrı parçalar
// (topuz, kuyruk): önce onlar çizilir, ana saçın konturu üstlerinden geçer.
export const HAIRS = [
    { id: 'kel', tr: 'KEL', en: 'BALD' },
    {
        id: 'kisa', tr: 'KISA', en: 'SHORT',
        fringe: x => (x <= 13 || x >= 34 ? 18 : 13 + ZIGZAG[(x + 1) % 4])
    },
    {
        id: 'kakul', tr: 'KÜT', en: 'BOB',
        fringe: x => (x <= 14 || x >= 33 ? 26 : 15),
        extra: (x, y) => y >= 16 && y <= 26 && ((x >= 10 && x <= 14) || (x >= 33 && x <= 37))
            && !(y === 26 && (x === 10 || x === 37))
    },
    {
        id: 'uzun', tr: 'UZUN', en: 'LONG',
        fringe: x => (x <= 14 || x >= 33 ? 34 : 9 + Math.floor(Math.abs(x - CX) * 0.6)),
        extra: (x, y) => y >= 14 && ((x >= 9 && x <= 14) || (x >= 33 && x <= 38))
            && y <= 34 - (x % 2)
    },
    {
        id: 'topuz', tr: 'TOPUZ', en: 'BUN',
        fringe: x => (x <= 13 || x >= 34 ? 17 : 13),
        back: [ellipse(CX, 4.2, 4.6, 3.6)]
    },
    {
        id: 'diken', tr: 'DİKEN', en: 'SPIKY',
        fringe: x => (x <= 13 || x >= 34 ? 17 : 12 + ZIGZAG[x % 4]),
        extra: (x, y) => [[14.5, 4], [19, 1], [23.5, 0], [28, 1], [32.5, 4]]
            .some(([sx, tip]) => y >= tip && y <= 10 && Math.abs(x - sx) <= (y - tip) * 0.45)
    },
    {
        id: 'atkuyrugu', tr: 'ATKUYRUĞU', en: 'PONYTAIL',
        fringe: x => (x <= 13 || x >= 34 ? 18 : 12 + Math.floor((34 - x) / 5)),
        back: [ellipse(38.5, 17, 3.6, 9)]
    },
    {
        id: 'orgu', tr: 'İKİ ÖRGÜ', en: 'PIGTAILS',
        fringe: x => (x <= 13 || x >= 34 ? 17 : 13 + ZIGZAG[(x + 2) % 4]),
        back: [ellipse(8.5, 19, 3.2, 7.5), ellipse(38.5, 19, 3.2, 7.5)]
    }
];

// Kıyafetler (senin çizimlerin). Her biri taban pozun üstüne çizilen bir katman:
// sadece dolu satırlar yazılır (rowsFrom), harflerin renkleri colors içinde.
//   o          kontur: tenin kontur rengini alır (başka ten seçilince ona uyar)
//   hideHair   saçı gizler (başlık, kapüşon)
//   skirt      etek/cübbe: 41. satırdan bu satıra kadarki pikseller bacaklarla değil gövdeyle oynar
// Katmanın 28. satıra kadarki kısmı (şapka, bandana, maske) saçın ÜSTÜNE, gerisi saçın altına çizilir.
export const OUTFITS = [
    { id: 'yok', tr: 'YOK', en: 'NONE' },
    {
        id: 'esofman', tr: 'EŞOFMAN', en: 'TRACKSUIT',
        colors: { a: '#2c3e66', b: '#34497a', c: '#1e2a47', d: '#f2f2f2', e: '#d9443a', f: '#ececec', g: '#253553', i: '#18223a', j: '#e2e2e2' },
        layer: rowsFrom(29, [
            '..................aaaaaaaaaaaa..................',
            '.................bacbbdbbdbacba.................',
            '................bbacbbdbbdbacaba................',
            '...............bbacbbbebbebbacbba...............',
            '..............ffffcffffffffffcffff..............',
            '.............aaaaacbbbbbbbbbacaaaaa.............',
            '.............aaaacbbbccccccbbacaaaa.............',
            '..................bbbaaaaaabba..................',
            '..................aaaaaaaaaaaa..................',
            '..................aaaaaaaaaaaa..................',
            '..................gggggggggggg..................',
            '..................egggggggggge..................',
            '..................egggi..gggge..................',
            '..................egggi..gggge..................',
            '..................eiiii..iiiie..................',
            '...................jjjj..jjjj...................',
            '...................eee....eee...................'
        ])
    },
    {
        id: 'tulum', tr: 'TULUM', en: 'OVERALLS',
        colors: { a: '#c9962e', b: '#3d5f98', c: '#2a4473', d: '#e0b54a', e: '#9a7322', f: '#e8d08a', g: '#5f7fb6', i: '#6a4024', j: '#3a2416' },
        layer: rowsFrom(29, [
            '..................aabcddddbcaa..................',
            '.................daebcddddbceda.................',
            '................ddaebcddddbceada................',
            '...............aaaeabcaaaabcaeaaa...............',
            '...................bfbbbbbbfc...................',
            '...................bbbbbbbbbc...................',
            '..................bbbbggggbbbc..................',
            '..................bbbbccccbbbc..................',
            '..................bbbbbbbbbbbc..................',
            '..................cccccccccccc..................',
            '..................bbbbbbbbbbbb..................',
            '..................bbbbbbbbbbbb..................',
            '..................bbbbc..bbbbc..................',
            '..................ccccc..ccccc..................',
            '..................ggggg..ggggg..................',
            '...................iiii..iiii...................',
            '...................jjj....jjj...................'
        ])
    },
    {
        id: 'elbise', tr: 'ELBİSE', en: 'DRESS', skirt: 43,
        colors: { a: '#f4eeee', b: '#cf3050', c: '#9e1d38', d: '#efa3b3', e: '#d9b04a', f: '#e6e2ec', g: '#2a1b2d' },
        layer: rowsFrom(29, [
            '..................aaaaaaaaaaaa..................',
            '.................bccbbaaaabccbc.................',
            '................bbccbbbddbbcccbc................',
            '...............ccccbbbbbbbbbccccc...............',
            '...................bbbbbbbbbc...................',
            '...................bbbbbbbbbc...................',
            '..................bbbbbbbbbbbc..................',
            '..................ccccceeccccc..................',
            '..................bbbbbbbbbbbc..................',
            '..................cccccccccccc..................',
            '...............obbbcbbbccbbbcbbbo...............',
            '..............obbbbcbbbccbbbcbbbbo..............',
            '.............occcccccccccccccccccco.............',
            '.............oaaaaaaaaaaaaaaaaaaaao.............',
            '..............ooo..............ooo..............',
            '...................ffff..ffff...................',
            '...................ggg....ggg...................'
        ])
    },
    {
        id: 'ninja', tr: 'NİNJA', en: 'NINJA', hideHair: true,
        colors: { a: '#23233a', b: '#ff2e4d', c: '#c9d1d9', d: '#ffffff', e: '#c41230', f: '#3a3a5e', g: '#0b0b1a', i: '#15152a' },
        layer: rowsFrom(7, [
            '...................aaaaaaaaaa...................',
            '.................aaaaaaaaaaaaaa.................',
            '................aaaaaaaaaaaaaaaa................',
            '...............aaaaaaaaaaaaaaaaaa...............',
            '..............aaaaaaaaaaaaaaaaaaaa..............',
            '..............aaaaaaaaaaaaaaaaaaaa..............',
            '..............aaaaaaaaaaaaaaaaaaaa..............',
            '.............aaaaaaaaaaaaaaaaaaaaaa.............',
            '.............aaaaaaaaaaaaaaaaaaaaaa.............',
            '.............bbbbbbbbbcddcbbbbbbbbb.ooo.........',
            '.............eeeeeeeeecccceeeeeeeee.bbboo.......',
            '....................................obbbbo......',
            '.....................................oeeeeo.....',
            '......................................ooobo.....',
            '.........................................o......',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '.................aaffffffffffaa.................',
            '..................aaaaaaaaaaaa..................',
            '................................................',
            '..................bbbbbbbbbbbb..................',
            '.................ffgfeeeeeeigff.................',
            '................faigfaaaaaaigiai................',
            '...............aaigfaaaaaaaaigaai...............',
            '..............aaaigfaaaaaaaaigaaai..............',
            '.............aaaaigfaaaaaaaaigiaaai.............',
            '.............bbbbgbbbbbbbbbbbbgbbbb.............',
            '..................eeeeeeeeeeee..................',
            '..................aaaaaaaabbai..................',
            '..................ffiiiiiiibii..................',
            '..................aaaaaaaaaaaa..................',
            '..................aaaaaaaaaaaa..................',
            '..................aaaai..aaaai..................',
            '..................aaaai..aaaai..................',
            '..................bbbbb..bbbbb..................',
            '...................fffa..affa...................',
            '...................aaa....aaa...................'
        ])
    },
    {
        id: 'buyucu', tr: 'BÜYÜCÜ', en: 'WIZARD', skirt: 44,
        colors: { a: '#33279a', b: '#4b3bcb', c: '#ffd23f', d: '#241a6e', e: '#fff3b0', f: '#7a4b2a' },
        layer: rowsFrom(0, [
            '........................ooaao...................',
            '.......................obbaao...................',
            '.....................oobbbbaao..................',
            '....................obbbbbbaao..................',
            '..................oobbbbbbbbaao.................',
            '.................obbbbbbbbbcaao.................',
            '................obbbbcbbbbbbbaao................',
            '...............obbbbcccbbbbbbbaao...............',
            '..............obbbbbbcbbbcbbbbbaao..............',
            '............oobbbcbbbbbbbbbbbbbbaaoo............',
            '..........ooccccccccccccccccccccccccoo..........',
            '.........obbbbbbbbbbbbbbbbbbbbbbbbbbbbo.........',
            '..........oaaaaaaaaaaaaaaaaaaaaaaaaaao..........',
            '...........ooo....................ooo...........',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '................................................',
            '..................aabbcbbcbbaa..................',
            '.................badbbbccbbadba.................',
            '................bbadbcbbbbbadaba................',
            '...............bbadbbbbbbbbcadbba...............',
            '..............bbbadbcbbbbbbbadbbba..............',
            '.............aaaaadbbbbbbbbbadaaaaa.............',
            '.............cccc.bbbbbbbbbbba.cccc.............',
            '..................ccccceeccccc..................',
            '..................bbbbbeebbbba..................',
            '..................aaaaaccaacaa..................',
            '................obbbbbbccbbbbbao................',
            '...............obbbbbbbccbbbbbbao...............',
            '..............obbbbcbbbccbbbcbbbao..............',
            '..............obbbbcbbbccbbbcbbbao..............',
            '.............obbbbbbbbbccbbbbbbbbao.............',
            '.............occcccccccccccccccccco.............',
            '..............oooo.fff....fff.oooo..............'
        ])
    }
];

/** 0xAARRGGBB rengini f katı kadar aydınlatır (f > 1) ya da koyulaştırır (f < 1). */
function tone(c, f) {
    const ch = sh => Math.max(0, Math.min(255, Math.round(((c >>> sh) & 255) * f)));
    return ((c & 0xff000000) | (ch(16) << 16) | (ch(8) << 8) | ch(0)) >>> 0;
}

/**
 * Kıyafetin harf ızgarasını gölgelendirilmiş renk ızgarasına çevirir.
 * Işık sol üstten: üst/sol kenar parlar, alt/sağ kenar gölgede kalır,
 * ortası yanlarına göre hafif aydınlık; üstüne çok hafif bir kumaş dokusu.
 * Kontur ('o') olduğu gibi kalır. Yeni eklenen kıyafetler de kendiliğinden gölgelenir.
 */
function shadeLayer(layer, palette) {
    const filled = (x, y) => x >= 0 && y >= 0 && x < N && y < N
        && layer[y][x] !== '.' && palette[layer[y][x]] !== undefined;
    const out = Array.from({ length: N }, () => new Array(N).fill(0));
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            if (!filled(x, y)) continue;
            const ch = layer[y][x];
            let c = palette[ch];
            if (ch !== 'o') {
                if (!filled(x, y - 1) || !filled(x - 1, y)) c = tone(c, 1.16);        // ışık alan kenar
                else if (!filled(x, y + 1) || !filled(x + 1, y)) c = tone(c, 0.76);   // gölgede kalan kenar
                else c = tone(c, 1.05 - Math.min(1, Math.abs(x - CX) / 12) * 0.14);   // hacim: orta açık, yanlar koyu
                if (((x + y) & 1) === 0) c = tone(c, 0.97);                           // kumaş dokusu
            }
            out[y][x] = c;
        }
    }
    return out;
}

/** Kıyafet katmanı: verilen satırdan başlayan satırlar, gerisi boş. */
function rowsFrom(first, lines) {
    const empty = '.'.repeat(FRAME);
    return Array.from({ length: FRAME }, (_, y) => lines[y - first] ?? empty);
}

/** Tasarlama ekranındaki sıralar. */
export const CATEGORIES = [
    { id: 'hair', tr: 'SAÇ', en: 'HAIR', items: HAIRS },
    { id: 'hairColor', tr: 'SAÇ RENGİ', en: 'HAIR COLOR', items: HAIR_COLORS, swatch: c => c.m },
    { id: 'eyes', tr: 'GÖZ RENGİ', en: 'EYE COLOR', items: EYES, swatch: c => c.j },
    { id: 'skin', tr: 'TEN', en: 'SKIN', items: SKINS, swatch: c => c.s },
    { id: 'outfit', tr: 'KIYAFET', en: 'OUTFIT', items: OUTFITS }
].filter(cat => cat.items.length > 1);

/** Başlangıç karakteri: gönderdiğin taban, olduğu gibi. */
export const DEFAULT_LOOK = Object.freeze({
    hair: 'kel', hairColor: 'kahve', eyes: 'pembe', skin: 'pembe', outfit: 'yok'
});

const LOOK_KEY = 'oluler-koprusu:look';
const LISTS = { hair: HAIRS, hairColor: HAIR_COLORS, eyes: EYES, skin: SKINS, outfit: OUTFITS };

/** Bilinmeyen değerleri varsayılana çevirir (eski kayıt, elle bozulmuş veri...). */
export function normalizeLook(look) {
    const out = { ...DEFAULT_LOOK };
    for (const [key, list] of Object.entries(LISTS)) {
        if (list.some(item => item.id === look?.[key])) out[key] = look[key];
    }
    return out;
}

export function loadLook() {
    try {
        return normalizeLook(JSON.parse(localStorage.getItem(LOOK_KEY) ?? 'null'));
    } catch {
        return { ...DEFAULT_LOOK };
    }
}

export function saveLook(look) {
    try { localStorage.setItem(LOOK_KEY, JSON.stringify(normalizeLook(look))); } catch { /* gizli sekme */ }
}

export function randomLook() {
    const pick = list => list[Math.floor(Math.random() * list.length)].id;
    return normalizeLook({
        hair: pick(HAIRS), hairColor: pick(HAIR_COLORS), eyes: pick(EYES), skin: pick(SKINS), outfit: pick(OUTFITS)
    });
}

// ------------------------------------------------------------------ pikseller

const N = FRAME;
const idx = (x, y) => y * N + x;
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const newBuf = () => new Uint32Array(N * N);

/** '#rrggbb' -> 0xAARRGGBB (opak) */
function rgb(hex, alpha = 255) {
    return ((alpha << 24) | parseInt(hex.slice(1), 16)) >>> 0;
}

const EYE_BOXES = [{ x0: 15, x1: 20 }, { x0: 27, x1: 32 }];
const EYE_Y0 = 20;
const EYE_Y1 = 25;
const EYE_LETTERS = 'owijk';

// Kapalı göz (alt kavis) ve ölü göz (X), sol göz için; sağ göz aynalanır.
const CLOSED_EYE = [[16, 23], [20, 23], [17, 24], [18, 24], [19, 24]];
const DEAD_EYE = [[16, 21], [20, 21], [17, 22], [19, 22], [18, 23], [17, 24], [19, 24], [16, 25], [20, 25]];
const mirror = pts => pts.flatMap(([x, y]) => [[x, y], [N - 1 - x, y]]);

/** Taban pozun harf ızgarası, göz durumuna göre (open / closed / dead) ve bakış yönüyle. */
function baseLetters(eyes, look) {
    const grid = BASE.map(row => row.split(''));
    if (eyes === 'open' && !look) return grid;

    const saved = [];
    for (const box of EYE_BOXES) {
        for (let y = EYE_Y0; y <= EYE_Y1; y++) {
            for (let x = box.x0; x <= box.x1; x++) {
                if (!EYE_LETTERS.includes(grid[y][x])) continue;
                saved.push([x, y, grid[y][x]]);
                grid[y][x] = 's';
            }
        }
    }
    if (eyes === 'open') {
        for (const [x, y, c] of saved) grid[y][x + look] = c;
    } else {
        for (const [x, y] of mirror(eyes === 'dead' ? DEAD_EYE : CLOSED_EYE)) grid[y][x + look] = 'o';
    }
    return grid;
}

/** Saç katmanı: harf ızgarası ('O' kontur, 'D' koyu, 'M' ana, 'L' parlak). */
function hairLetters(style) {
    const grid = Array.from({ length: N }, () => new Array(N).fill('.'));
    if (!style.fringe) return grid;

    // Kafa (kulak hizasının üstü) bir piksel kabartılır, alın çizgisinde kesilir.
    const head = (x, y) => inside(x, y) && y <= 19 && BASE[y][x] !== '.';
    const main = (x, y) => {
        if (style.extra?.(x, y)) return true;
        if (y > style.fringe(x)) return false;
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) if (head(x + dx, y + dy)) return true;
        }
        return false;
    };

    for (const shape of [...(style.back ?? []), main]) {
        const hair = (x, y) => inside(x, y) && shape(x, y);
        // Yukarıdan-soldan ışık: üst kenarın biraz altı parlak, alt ve sağ kenar koyu.
        let minX = N;
        let maxX = 0;
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                if (hair(x, y)) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); }
            }
        }
        const shineX0 = minX + Math.round((maxX - minX) * 0.15);
        const shineX1 = minX + Math.round((maxX - minX) * 0.4);

        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                if (hair(x, y)) {
                    let top = y;
                    while (top > 0 && hair(x, top - 1)) top--;
                    const depth = y - top;
                    if (!hair(x, y + 1) || !hair(x + 1, y)) grid[y][x] = 'D';
                    else if (depth === 1 && x >= shineX0 && x <= shineX1) grid[y][x] = 'L';
                    else if (depth === 2 && x >= shineX0 + 1 && x <= shineX1 - 2) grid[y][x] = 'L';
                    else grid[y][x] = 'M';
                } else if (hair(x + 1, y) || hair(x - 1, y) || hair(x, y + 1) || hair(x, y - 1)) {
                    grid[y][x] = 'O';
                }
            }
        }
    }
    return grid;
}

// Bir pikselin hangi beden parçasına ait olduğu (taban pozdaki yerine göre).
const ARM_L = [19, 19, 18, 18, 18, 17, 17, 17, 17];     // satır 30..38: x < değer -> sol kol
const ARM_R = [28, 28, 29, 29, 29, 30, 30, 30, 30];     // x > değer -> sağ kol
const HEAD_LAST_ROW = 28;
function partOf(x, y) {
    if (y <= HEAD_LAST_ROW) return 'head';
    if (y >= 30 && y <= 38) {
        if (x < ARM_L[y - 30]) return 'armL';
        if (x > ARM_R[y - 30]) return 'armR';
    }
    if (y <= 40) return 'torso';
    const side = x <= 23 ? 'L' : 'R';
    return (y >= 44 ? 'foot' : 'leg') + side;
}
const PART_ORDER = ['legL', 'legR', 'footL', 'footR', 'torso', 'armL', 'armR', 'head'];

/** Seçilen görünümden parçalara ayrılmış katmanlar üretir (göz durumu başına önbellekli). */
function makeRig(look) {
    const skin = SKINS.find(s => s.id === look.skin) ?? SKINS[0];
    const eye = EYES.find(e => e.id === look.eyes) ?? EYES[0];
    const hairColor = HAIR_COLORS.find(h => h.id === look.hairColor) ?? HAIR_COLORS[0];
    const style = HAIRS.find(h => h.id === look.hair) ?? HAIRS[0];
    const outfit = OUTFITS.find(o => o.id === look.outfit);

    const colors = {
        o: rgb(skin.o), s: rgb(skin.s), h: rgb(skin.h), w: rgb('#fbf6f5'),
        i: rgb(eye.i), j: rgb(eye.j), k: rgb(eye.k),
        O: rgb(hairColor.o), D: rgb(hairColor.d), M: rgb(hairColor.m), L: rgb(hairColor.l)
    };
    const hairGrid = hairLetters(style);
    const outfitColors = outfit?.layer && {
        o: colors.o,
        ...Object.fromEntries(Object.entries(outfit.colors).map(([k, v]) => [k, rgb(v)]))
    };
    const outfitShaded = outfitColors && shadeLayer(outfit.layer, outfitColors);
    // Etek/cübbe bacaklarla ikiye bölünmesin: gövdeyle birlikte oynar.
    const outfitPart = (x, y) => (outfit?.skirt && y > 40 && y <= outfit.skirt ? 'torso' : partOf(x, y));
    const cache = new Map();

    return (eyes = 'open', lookDir = 0) => {
        const key = `${eyes}${lookDir}`;
        if (cache.has(key)) return cache.get(key);

        const parts = Object.fromEntries(PART_ORDER.map(p => [p, newBuf()]));
        const put = (grid, palette, part = partOf, rows = () => true) => {
            for (let y = 0; y < N; y++) {
                if (!rows(y)) continue;
                for (let x = 0; x < N; x++) {
                    const c = grid[y][x];
                    if (c === '.' || palette[c] === undefined) continue;
                    parts[part(x, y)][idx(x, y)] = palette[c];
                }
            }
        };
        // Kıyafeti gölgelenmiş renklerle çizer (renk ızgarası: shadeLayer)
        const putShaded = rows => {
            for (let y = 0; y < N; y++) {
                if (!rows(y)) continue;
                for (let x = 0; x < N; x++) {
                    const c = outfitShaded[y][x];
                    if (c) parts[outfitPart(x, y)][idx(x, y)] = c;
                }
            }
        };
        put(baseLetters(eyes, lookDir), colors);
        if (outfitShaded) putShaded(y => y > HEAD_LAST_ROW);   // giysi
        if (!outfit?.hideHair) put(hairGrid, colors, () => 'head');      // saç her zaman kafayla oynar
        if (outfitShaded) putShaded(y => y <= HEAD_LAST_ROW);  // şapka, bandana
        cache.set(key, parts);
        return parts;
    };
}

/**
 * Bir poz: parçaların kaydırılmasıyla bir kare.
 *   up      gövde+kollar+kafa kaç piksel aşağı (çömelme / adım)
 *   hx, hy  kafanın ek kayması
 *   al, ar  kolların dikey kayması (eksi = yukarı); alx, arx yatay
 *   fl, fr  ayağın kalkması (artı = yukarı); ll, lr baldırın kalkması
 *   eyes    'open' | 'closed' | 'dead';  look  gözler 1 piksel ileri (yürürken)
 */
function drawPose(rig, p = {}) {
    const parts = rig(p.eyes ?? 'open', p.look ?? 0);
    const out = newBuf();
    const up = p.up ?? 0;
    const offsets = {
        legL: [0, -(p.ll ?? 0)],
        legR: [0, -(p.lr ?? 0)],
        footL: [0, -Math.max(p.fl ?? 0, p.ll ?? 0)],
        footR: [0, -Math.max(p.fr ?? 0, p.lr ?? 0)],
        torso: [0, up],
        armL: [p.alx ?? 0, up + (p.al ?? 0)],
        armR: [p.arx ?? 0, up + (p.ar ?? 0)],
        head: [p.hx ?? 0, up + (p.hy ?? 0)]
    };
    for (const name of PART_ORDER) {
        const [dx, dy] = offsets[name];
        const src = parts[name];
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const v = src[idx(x, y)];
                if (v && inside(x + dx, y + dy)) out[idx(x + dx, y + dy)] = v;
            }
        }
    }
    return out;
}

/** Üstü sağa doğru yatırır (devrilmenin başı). */
function shear(buf, k) {
    const out = newBuf();
    for (let y = 0; y < N; y++) {
        const dx = Math.round((FOOT_Y - 1 - y) * k);
        for (let x = 0; x < N; x++) {
            const v = buf[idx(x, y)];
            if (v && inside(x + dx, y)) out[idx(x + dx, y)] = v;
        }
    }
    return out;
}

/** Saat yönünde 90° çevirip yere yatırır: kafa sağda, ayaklar solda. */
function lieDown(buf) {
    const out = newBuf();
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            const v = buf[idx(x, y)];
            if (!v) continue;
            const nx = 4 + (FOOT_Y - 1 - y);
            const ny = x + 9;
            if (inside(nx, ny)) out[idx(nx, ny)] = v;
        }
    }
    return out;
}

/** Yukarıdan basılmış gibi: her `every` satırdan birini atar, kalanlar yere oturur. */
function flatten(buf, every) {
    const out = newBuf();
    let ny = N - 1;
    for (let y = N - 1; y >= 0; y--) {
        if ((N - 1 - y) % every === every - 1) continue;
        for (let x = 0; x < N; x++) out[idx(x, ny)] = buf[idx(x, y)];
        ny--;
    }
    return out;
}

/** Ruh gibi zerrelere ayrılıp yukarı süzülür. progress 0..1 */
function dissolve(buf, progress, seed = 7) {
    const out = newBuf();
    let s = seed;
    const rand = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            const v = buf[idx(x, y)];
            const r1 = rand();
            const r2 = rand();
            const r3 = rand();
            if (!v) continue;
            // Önce ayaklardan başlar, kafa en son gider.
            const threshold = r1 * 0.55 + (y / N) * 0.45;
            if (threshold > 1 - progress * 1.15) {
                if (r2 > 0.4) continue;
                const nx = x + Math.round((r3 - 0.5) * 4 * progress);
                const ny = y - Math.round(2 + r2 * 22 * progress);
                if (!inside(nx, ny)) continue;
                const alpha = Math.max(40, Math.round(255 * (1 - progress) + 30));
                out[idx(nx, ny)] = ((alpha << 24) | (lighten(v) & 0xffffff)) >>> 0;
            } else {
                out[idx(x, y)] = v;
            }
        }
    }
    return out;
}

function lighten(v) {
    const r = (v >> 16) & 255;
    const g = (v >> 8) & 255;
    const b = v & 255;
    const mix = c => Math.round(c + (255 - c) * 0.55);
    return (mix(r) << 16) | (mix(g) << 8) | mix(b);
}

// ------------------------------------------------------------------ animasyonlar

// Her animasyon: kareler (poz ya da hazır tampon üreten fonksiyon) + süreler (ms).
function animations(rig) {
    const pose = p => drawPose(rig, p);
    const lying = lieDown(pose({ eyes: 'dead' }));

    return {
        idle: {
            repeat: -1,
            frames: [
                [pose({}), 420], [pose({ hy: 1 }), 420],
                [pose({}), 420], [pose({ hy: 1 }), 420],
                [pose({}), 420], [pose({ eyes: 'closed' }), 110],
                [pose({}), 300], [pose({ hy: 1 }), 420]
            ]
        },
        walk: {
            repeat: -1,
            frames: [
                [pose({ up: 1, look: 1 }), 120],
                [pose({ fl: 2, ar: -1, look: 1 }), 120],
                [pose({ up: 1, look: 1 }), 120],
                [pose({ fr: 2, al: -1, look: 1 }), 120]
            ]
        },
        run: {
            repeat: -1,
            frames: [
                [pose({ up: 1, fr: 1, al: -2, ar: 1, hx: 1, look: 1 }), 70],
                [pose({ fr: 3, lr: 1, al: -2, ar: 1, hx: 1, look: 1 }), 70],
                [pose({ fr: 1, al: -1, hx: 1, look: 1 }), 70],
                [pose({ up: 1, fl: 1, ar: -2, al: 1, hx: 1, look: 1 }), 70],
                [pose({ fl: 3, ll: 1, ar: -2, al: 1, hx: 1, look: 1 }), 70],
                [pose({ fl: 1, ar: -1, hx: 1, look: 1 }), 70]
            ]
        },
        jump: {
            repeat: -1,
            frames: [[pose({ fl: 2, fr: 2, ll: 1, lr: 1, al: -2, ar: -2, look: 1 }), 1000]]
        },
        apex: {
            repeat: -1,
            frames: [[pose({ fl: 1, fr: 1, al: -3, ar: -3, alx: -1, arx: 1, look: 1 }), 1000]]
        },
        fall: {
            repeat: -1,
            frames: [
                [pose({ al: -3, ar: -3, alx: -1, arx: 1, look: 1 }), 110],
                [pose({ al: -2, ar: -3, alx: -1, arx: 1, look: 1 }), 110]
            ]
        },
        land: {
            repeat: 0,
            frames: [[pose({ up: 2, al: 1, ar: 1, look: 1 }), 70], [pose({ up: 1, look: 1 }), 50]]
        },
        swim: {
            repeat: -1,
            frames: [
                [pose({ al: -3, fr: 1, look: 1 }), 140],
                [pose({ al: -1, ar: -1, look: 1 }), 140],
                [pose({ ar: -3, fl: 1, look: 1 }), 140],
                [pose({ al: -1, ar: -1, look: 1 }), 140]
            ]
        },
        // Dikene düşüş: çöker, devrilir, yere yığılır.
        die: {
            repeat: 0,
            frames: [
                [pose({ up: 2, al: 1, ar: 1, eyes: 'closed' }), 90],
                [shear(pose({ up: 1, eyes: 'dead' }), 0.1), 70],
                [shear(pose({ up: 1, eyes: 'dead' }), 0.25), 70],
                [flatten(lying, 5), 90],
                [lying, 90],
                [flatten(lying, 7), 400]
            ]
        },
        // Lav ve su: ruh gibi zerrelere ayrılıp yükselir.
        dissolve: {
            repeat: 0,
            frames: [
                [pose({ up: 1, eyes: 'closed' }), 120],
                ...[0.2, 0.38, 0.55, 0.72, 0.88, 1].map((p, n) => [dissolve(pose({ eyes: 'closed' }), p), n === 5 ? 200 : 90])
            ]
        }
    };
}

export const ANIMATION_NAMES = ['idle', 'walk', 'run', 'jump', 'apex', 'fall', 'land', 'swim', 'die', 'dissolve'];

/**
 * Görünümden doku ve animasyonları (yeniden) üretir.
 * Doku: `key`; animasyonlar: `${key}-idle`, `${key}-run`, ... Kare 0 duruş pozudur.
 */
export function buildCharacter(scene, look, key = 'player') {
    const rig = makeRig(normalizeLook(look));
    const anims = animations(rig);

    const list = [];
    const animFrames = {};
    for (const name of ANIMATION_NAMES) {
        animFrames[name] = anims[name].frames.map(([buf, duration]) => {
            list.push(buf);
            return { index: list.length - 1, duration };
        });
    }

    for (const name of ANIMATION_NAMES) {
        if (scene.anims.exists(`${key}-${name}`)) scene.anims.remove(`${key}-${name}`);
    }
    if (scene.textures.exists(key)) scene.textures.remove(key);

    const tex = scene.textures.createCanvas(key, N * list.length, N);
    const ctx = tex.getContext();
    const image = ctx.createImageData(N * list.length, N);
    list.forEach((buf, f) => {
        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {
                const v = buf[idx(x, y)];
                if (!v) continue;
                const o = (y * N * list.length + f * N + x) * 4;
                image.data[o] = (v >> 16) & 255;
                image.data[o + 1] = (v >> 8) & 255;
                image.data[o + 2] = v & 255;
                image.data[o + 3] = v >>> 24;
            }
        }
        tex.add(f, 0, f * N, 0, N, N);
    });
    ctx.putImageData(image, 0, 0);
    tex.refresh();

    for (const name of ANIMATION_NAMES) {
        scene.anims.create({
            key: `${key}-${name}`,
            frames: animFrames[name].map(({ index, duration }) => ({ key, frame: index, duration })),
            frameRate: 1000,       // süreleri karelerin kendi duration'ı belirler
            repeat: anims[name].repeat
        });
    }
    return key;
}
