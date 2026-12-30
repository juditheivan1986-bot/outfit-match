/* Lógica sin interfaz: categorías, colores, análisis de fotos y generador de outfits. */
const CATS = [
  ['camisetas', 'Camisetas', 'top'], ['pantalones', 'Pantalones', 'bottom'], ['faldas', 'Faldas', 'bottom'],
  ['vestidos', 'Vestidos', 'dress'], ['chaquetas', 'Chaquetas', 'outer'], ['abrigos', 'Abrigos', 'outer'],
  ['zapatos', 'Zapatos', 'shoes'], ['bolsos', 'Bolsos', 'bag'], ['accesorios', 'Accesorios', 'acc']
].map(([id, name, slot]) => ({ id, name, slot }));
const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));

// fam: null = neutro (combina con todo); si no, tono en grados aproximados
const COLORS = [
  ['blanco', 'Blanco', '#fbfaf8', null], ['crema', 'Crema', '#f1e6d4', null], ['beige', 'Beige', '#d8c3a5', null],
  ['camel', 'Camel', '#bd9163', null], ['marron', 'Marrón', '#6b4636', null], ['gris', 'Gris', '#9b9896', null],
  ['negro', 'Negro', '#2c2728', null], ['vaquero', 'Vaquero', '#7793b0', null], ['marino', 'Azul marino', '#2f3b57', null],
  ['rosa', 'Rosa palo', '#e2b4af', 5], ['fucsia', 'Fucsia', '#cf3f7c', 335], ['rojo', 'Rojo', '#c0303a', 357],
  ['burdeos', 'Burdeos', '#77303d', 350], ['naranja', 'Naranja', '#e0803f', 25], ['amarillo', 'Amarillo', '#ecc95a', 45],
  ['verde', 'Verde', '#6f8f6a', 115], ['azul', 'Azul', '#4a7fc4', 215], ['lila', 'Lila', '#b3a0cf', 265],
  ['champan', 'Champán', '#dcc39b', null], ['dorado', 'Dorado', '#c39a55', null], ['plateado', 'Plateado', '#c4c6ca', null]
].map(([id, name, hex, fam]) => ({ id, name, hex, fam }));
const COLOR = Object.fromEntries(COLORS.map(c => [c.id, c]));

const STYLES = [['casual', 'Casual'], ['elegante', 'Elegante'], ['básico', 'Básico'], ['moderno', 'Moderno']];
const SEASONS = [['verano', 'Verano'], ['invierno', 'Invierno']];
const OCCASIONS = [
  ['colegio', 'Colegio', { casual: 1, básico: 1, moderno: .4, elegante: -.6 }, 'práctico para moverte todo el día'],
  ['paseo', 'Paseo', { casual: 1, básico: .7, moderno: .7, elegante: 0 }, 'cómodo para caminar sin perder estilo'],
  ['evento', 'Evento', { elegante: 1.2, moderno: .6, básico: 0, casual: -.6 }, 'arreglado y seguro para un evento'],
  ['cena', 'Cena', { elegante: 1, moderno: .9, básico: .3, casual: -.3 }, 'cuidado, perfecto con luz de noche'],
  ['especial', 'Día especial', { elegante: 1.3, moderno: .7, básico: -.1, casual: -.8 }, 'pensado para que te sientas protagonista']
].map(([id, name, w, why]) => ({ id, name, w, why }));

/* ---------- Clasificación por el nombre ---------- */
const WORDS = [
  ['vestidos', /vestido|mono largo|\bdress/], ['zapatos', /zapat|bot[ai]n?s?\b|botines|tac[oó]n|sandalia|bailarina|deportiva|mocas|sneaker|shoe|alpargata/],
  ['bolsos', /bolso|mochila|bandolera|cartera|clutch|\bbag|capazo/], ['faldas', /falda|skirt|minifalda/],
  ['abrigos', /abrigo|gabardina|trench|parka|plum[ií]fero|anorak|coat/], ['chaquetas', /chaquet|blazer|americana|cazadora|c[aá]rdigan|rebeca|biker|jacket|bomber|chaleco/],
  ['pantalones', /pantal|vaquero|jean|legging|short|bermuda|palazzo|mallas/], ['accesorios', /collar|pendiente|pulsera|anillo|gafas|pa[ñn]uelo|bufanda|cintur[oó]n|gorro|sombrero|reloj|diadema|fular|gorra/],
  ['camisetas', /camis|blusa|jersey|su[eé]ter|sudadera|\btop\b|polo|body|shirt|tee/]
];
const guessCat = text => { const t = text.toLowerCase(); return WORDS.find(w => w[1].test(t))?.[0] || null; };

/* ---------- Fotos ---------- */
const lab = (r, g, b) => {
  const f = [r, g, b].map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const k = [(.4124 * f[0] + .3576 * f[1] + .1805 * f[2]) / .9505, .2126 * f[0] + .7152 * f[1] + .0722 * f[2], (.0193 * f[0] + .1192 * f[1] + .9505 * f[2]) / 1.089].map(v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * k[1] - 16, 500 * (k[0] - k[1]), 200 * (k[1] - k[2])];
};
const COLOR_LAB = COLORS.filter(c => !['dorado', 'plateado', 'champan'].includes(c.id)).map(c => [c.id, lab(...[1, 3, 5].map(i => parseInt(c.hex.slice(i, i + 2), 16)))]);

async function readImage(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
}
function toCanvas(src, max) {
  const w = src.naturalWidth || src.videoWidth || src.width, h = src.naturalHeight || src.videoHeight || src.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d', { willReadFrequently: true }).drawImage(src, 0, 0, c.width, c.height);
  return c;
}
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('No se pudo procesar la foto')), type, q));

/* Quita un fondo liso rellenando desde los bordes. Devuelve {canvas, kept, uniform} o null. */
function cutout(src) {
  const c = toCanvas(src, 800), ctx = c.getContext('2d'), W = c.width, H = c.height, im = ctx.getImageData(0, 0, W, H), d = im.data;
  const edge = [];
  for (let x = 0; x < W; x += 3) edge.push(x, (H - 1) * W + x);
  for (let y = 0; y < H; y += 3) edge.push(y * W, y * W + W - 1);
  const med = k => edge.map(i => d[i * 4 + k]).sort((a, b) => a - b)[edge.length >> 1];
  const m = [med(0), med(1), med(2)];
  const far = i => Math.hypot(d[i] - m[0], d[i + 1] - m[1], d[i + 2] - m[2]);
  const uniform = edge.filter(i => far(i * 4) < 42).length / edge.length;
  const seen = new Uint8Array(W * H), stack = [];
  const T = 38, T2 = 85;
  for (const i of edge) if (!seen[i] && far(i * 4) < T2) { seen[i] = 1; stack.push(i); }
  while (stack.length) {
    const i = stack.pop(), x = i % W, a = i * 4;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j < 0 || j >= W * H || seen[j]) continue;
      const b = j * 4, f = far(b);
      // sombras suaves: se siguen mientras el cambio sea gradual
      if (f < T || (f < T2 && Math.hypot(d[a] - d[b], d[a + 1] - d[b + 1], d[a + 2] - d[b + 2]) < 9)) { seen[j] = 1; stack.push(j); }
    }
  }
  let kept = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < W * H; i++) {
    if (seen[i]) { d[i * 4 + 3] = 0; continue; }
    const x = i % W, y = (i / W) | 0;
    const n = (x && seen[i - 1]) + (x < W - 1 && seen[i + 1]) + (y && seen[i - W]) + (y < H - 1 && seen[i + W]);
    if (n >= 3) { d[i * 4 + 3] = 0; continue; }
    if (n) d[i * 4 + 3] = 150;
    kept++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  kept /= W * H;
  if (kept < .05 || kept > .93) return null;
  ctx.putImageData(im, 0, 0);
  const o = document.createElement('canvas');
  o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d', { willReadFrequently: true }).drawImage(c, -x0, -y0);
  return { canvas: o, kept, uniform };
}

/* Uno o dos colores principales de la prenda */
function detectColors(canvas, isCut) {
  const s = toCanvas(canvas, 90), W = s.width, H = s.height, d = s.getContext('2d').getImageData(0, 0, W, H).data, n = {};
  let total = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isCut && (x < W * .25 || x > W * .75 || y < H * .2 || y > H * .8)) continue;
    const i = (y * W + x) * 4;
    if (d[i + 3] < 200) continue;
    const p = lab(d[i], d[i + 1], d[i + 2]);
    let best, bd = 1e9;
    for (const [id, q] of COLOR_LAB) { const e = ((p[0] - q[0]) * .8) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (e < bd) { bd = e; best = id; } }
    n[best] = (n[best] || 0) + 1; total++;
  }
  const r = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return r.filter((e, i) => i === 0 || (i === 1 && e[1] / total > .28)).map(e => e[0]);
}

/* ---------- Composición visual ---------- */
/* Coordenadas en % del tablero (4:5). Cada prenda ocupa una caja 5:6 de ancho w. */
function autoLayout(garments) {
  const by = {};
  garments.forEach(g => (by[CAT[g.cat]?.slot || 'acc'] ??= []).push(g));
  const outer = by.outer, main = by.dress || by.top || by.bottom;
  const S = {
    outer: main ? [71, 31, 54, 1] : [50, 42, 74, 1],
    dress: outer ? [35, 40, 62, 3] : [42, 44, 70, 3],
    top: by.bottom ? (outer ? [31, 28, 50, 4] : [40, 28, 54, 4]) : (outer ? [33, 38, 56, 4] : [44, 40, 66, 4]),
    bottom: by.top || by.dress ? (outer ? [36, 69, 50, 2] : [42, 70, 52, 2]) : [42, 48, 66, 2],
    shoes: main || outer ? [79, 84, 31, 6] : [50, 50, 60, 6],
    bag: main || outer ? [83, 60, 29, 5] : [50, 50, 60, 5],
    acc: main || outer ? [outer ? 11 : 82, outer ? 60 : 17, 21, 7] : [50, 50, 50, 7]
  };
  if (by.dress && by.top) S.top = [74, 26, 40, 4];
  const n = {};
  return garments.map(g => {
    const s = CAT[g.cat]?.slot || 'acc', i = n[s] = (n[s] ?? -1) + 1, [x, y, w, z] = S[s];
    const dx = s === 'acc' ? 0 : i * 9 * (x > 50 ? -1 : 1), dy = s === 'acc' ? i * 21 : i * 7;
    return { g: g.id, x: Math.min(92, Math.max(8, x + dx)), y: Math.min(94, (y + dy - 8) % 88 + 8), w, z: z + i * .1 };
  });
}

/* ---------- Generador ---------- */
const stylesOf = g => {
  const t = (g.tags || []).map(x => x.toLowerCase()), s = STYLES.map(x => x[0]).filter(x => t.includes(x));
  if (s.length) return s;
  const n = g.name.toLowerCase();
  if (/tac[oó]n|sat[eé]n|seda|blazer|encaje|perla|fiesta|lencero/.test(n) || g.cat === 'vestidos') return ['elegante'];
  if (/vaquer|zapatilla|deportiv|sudadera|mochila/.test(n)) return ['casual'];
  return ['básico'];
};
const isHeel = g => /tac[oó]n|stiletto|sal[oó]n/i.test(g.name), isSneaker = g => /zapatilla|deportiv|sneaker/i.test(g.name);

function pairHarmony(a, b) {
  let s = 0, n = 0;
  for (const p of a.colors || []) for (const q of b.colors || []) {
    const x = COLOR[p], y = COLOR[q]; if (!x || !y) continue;
    n++;
    if (p === q) s += .7;
    else if (x.fam === null && y.fam === null) s += .8;
    else if (x.fam === null || y.fam === null) s += 1;
    else { const h = Math.min(Math.abs(x.fam - y.fam), 360 - Math.abs(x.fam - y.fam)); s += h < 40 ? .7 : h > 150 && h < 210 ? .1 : -.9; }
  }
  return n ? s / n : .4;
}

function generateOutfits(garments, { occasion, style, weather }, seen = new Set(), count = 6) {
  const occ = OCCASIONS.find(o => o.id === occasion);
  const val = g => {
    const st = stylesOf(g), tags = (g.tags || []).map(t => t.toLowerCase());
    let v = st.reduce((a, s) => a + occ.w[s], 0) / st.length + (st.includes(style) ? 1.6 : 0) + (g.fav ? .3 : 0);
    if (isHeel(g) && ['colegio', 'paseo'].includes(occasion)) v -= 3;
    if (isSneaker(g) && ['evento', 'especial'].includes(occasion)) v -= 3;
    if (weather === 'frio') v += tags.includes('verano') ? -1.2 : tags.includes('invierno') ? .9 : 0;
    if (weather === 'calor') v += tags.includes('invierno') ? -2 : tags.includes('verano') ? .8 : 0;
    return v;
  };
  const S = {}; CATS.forEach(c => S[c.slot] ??= []);
  garments.forEach(g => S[CAT[g.cat]?.slot]?.push({ g, v: val(g) }));
  Object.values(S).forEach(l => l.sort((a, b) => b.v - a.v));

  const bases = [
    ...S.dress.map(d => ({ items: [d.g], s: d.v * 2 + (['especial', 'evento', 'cena'].includes(occasion) ? .6 : -.3) })),
    ...S.top.slice(0, 30).flatMap(t => S.bottom.slice(0, 30).map(b => ({ items: [t.g, b.g], s: t.v + b.v + pairHarmony(t.g, b.g) * 1.4 })))
  ];
  if (!bases.length) return { looks: [], missing: S.top.length ? 'pantalones o faldas' : S.bottom.length ? 'camisetas' : 'camisetas con pantalones o faldas, o bien un vestido' };

  const pick = (list, items, min) => {
    let best = null, bs = min;
    for (const { g, v } of list) { const s = v * .7 + items.reduce((a, i) => a + pairHarmony(g, i), 0) / items.length + Math.random() * .9; if (s > bs) { bs = s; best = g; } }
    return best && { g: best, s: bs };
  };
  const all = bases.map(b => {
    const items = [...b.items]; let s = b.s;
    const add = (r, k = .5) => { if (r) { items.push(r.g); s += r.s * k; } };
    const outers = weather === 'frio' ? (S.outer.some(o => o.g.cat === 'abrigos') ? S.outer.filter(o => o.g.cat === 'abrigos') : S.outer) : S.outer;
    if (weather === 'frio') add(pick(outers, items, -99));
    else if (weather !== 'calor' && Math.random() < .7) add(pick(outers, items, .6));
    add(pick(S.shoes, items, -99), .7);
    add(pick(S.bag, items, -1), .3);
    if (Math.random() < .75) add(pick(S.acc, items, .5), .2);
    const fams = new Set(items.flatMap(i => i.colors || []).filter(c => COLOR[c]?.fam != null));
    if (fams.size > 2) s -= (fams.size - 2) * 1.1;
    return { items, s: s + Math.random() * .8, key: b.items.map(i => i.id).sort().join('+') };
  }).filter(l => !seen.has(l.key));

  const used = {}, looks = [];
  while (looks.length < count && all.length) {
    const score = l => l.s - l.items.reduce((a, i) => a + (used[i.id] || 0) * (['top', 'bottom', 'dress'].includes(CAT[i.cat].slot) ? 1.1 : .35), 0);
    all.sort((a, b) => score(b) - score(a));
    const l = all.shift();
    l.items.forEach(i => used[i.id] = (used[i.id] || 0) + 1);
    seen.add(l.key);
    looks.push({ ids: l.items.map(i => i.id), ...describe(l.items, occ, style) });
  }
  const lacks = [!S.shoes.length && 'zapatos', !S.bag.length && 'bolsos'].filter(Boolean);
  return { looks, more: all.length, lacks };
}

function describe(items, occ, style) {
  const q = g => `«${g.name}»`, slot = s => items.find(i => CAT[i.cat].slot === s);
  const dress = slot('dress'), top = slot('top'), bottom = slot('bottom'), outer = slot('outer');
  const base = dress ? [dress] : [top, bottom];
  const cols = [...new Set(base.flatMap(g => g.colors || []))].map(c => COLOR[c]).filter(Boolean);
  const accents = cols.filter(c => c.fam !== null), neutrals = cols.filter(c => c.fam === null), low = c => c.name.toLowerCase();
  const p = [];
  if (dress) p.push(`${q(dress)} ya es un conjunto completo, así que deja que sea lo primero que se vea.`);
  else if (cols.length === 1) p.push(`${q(top)} y ${q(bottom)} comparten el tono ${low(cols[0])}: el look monocolor alarga la figura.`);
  else if (accents.length && neutrals.length) p.push(`El ${low(accents[0])} pone el color y el ${low(neutrals[0])} lo equilibra: combina ${q(top)} con ${q(bottom)} sin miedo.`);
  else if (!accents.length) p.push(`${q(top)} y ${q(bottom)} son tonos neutros, una base serena que admite cualquier complemento.`);
  else p.push(`${q(top)} y ${q(bottom)} juegan con dos colores; mantén el resto discreto.`);
  if (top && bottom && !outer) p.push(style === 'moderno' ? 'Remete solo la parte delantera para un aire actual.' : style === 'casual' ? 'Llévalo suelto, sin marcar demasiado.' : 'Lleva la parte de arriba por dentro para marcar la cintura.');
  if (outer) p.push(outer.cat === 'abrigos' ? `Abriga el conjunto con ${q(outer)}, mejor abierto para que se vea la combinación.` : `Pon ${q(outer)} por encima, o sobre los hombros si hace bueno.`);
  p.push(`Queda ${occ.why}.`);
  const cn = cols.slice(0, 2).map(low).join(' y ');
  return { name: `${occ.name}${cn ? ' en ' + cn : ''}`, note: p.join(' ') };
}
