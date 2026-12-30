{
/* ============ Utilidades ============ */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const uid = p => p + '-' + Date.now().toString(36) + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const ICONS = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', hanger: 'M12 9V7.5a2 2 0 1 0-2-2M12 9l9 6.5c1 .8.5 2.5-1 2.5H4c-1.500 0-2-1.700-1-2.500z',
  spark: 'M12 3l1.900 6.100L20 11l-6.100 1.900L12 19l-1.900-6.100L4 11l6.100-1.900zM19 3v4M21 5h-4M5 17v4M7 19H3', layers: 'M4 4h7v9H4zM14 4h6v5h-6zM14 12h6v8h-6zM4 16h7v4H4z',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', heart: 'M12 20s-8-4.800-8-10.500A4.400 4.400 0 0 1 12 7a4.400 4.400 0 0 1 8 2.500C20 15.200 12 20 12 20z', chart: 'M5 20v-7M12 20V5M19 20v-10M3 20h18',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', cam: 'M4 8h4l1.500-3h5L16 8h4v11H4zM12 16.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z', img: 'M4 5h16v14H4zM4 16l5-5 4 4 3-2.500 4 3.500M15.500 9.500h.01',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M4 20l1-4L16 5l3 3L8 19z', x: 'M6 6l12 12M18 6L6 18', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', check: 'M5 12.500l4.500 4.500L19 7.500',
  up: 'M12 20V9M7 13l5-5 5 5M5 4h14', wand: 'M5 19L15 9M17 3v4M15 5h4M19 11v3M17.500 12.500h3M9 4v2M8 5h2'
};
const ic = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n]}"/></svg>`;

/* Fechas siempre en hora local */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d); };
const today = () => iso(new Date());
const cap = s => s[0].toUpperCase() + s.slice(1);
const fmt = (s, o) => cap(day(s).toLocaleDateString('es-ES', o || { weekday: 'long', day: 'numeric', month: 'long' }));

let toastT;
const toastEl = $('#toast');
function toast(msg) {
  const t = toastEl;
  const open = [...document.querySelectorAll('dialog[open]')].pop();
  (open || document.body).append(t);               // visible también sobre un diálogo
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 3400);
}

/* ============ Datos ============ */
let docs = {}, ready = false, broken = false;
const profile = () => docs.profile || { id: 'profile', kind: 'profile' };
// Solo existen prendas con foto propia
const byId = id => { const d = docs[id]; return d && !d.deleted && (d.kind !== 'garment' || d.photo) ? d : null; };
function all(kind) {
  const l = Object.keys(docs).map(byId).filter(d => d && d.kind === kind && (kind === 'garment' || itemsOf(d).length));
  return l.sort((a, b) => (b.created || 0) - (a.created || 0));
}
const garments = () => all('garment'), outfits = () => all('outfit'), plans = () => all('plan').sort((a, b) => a.date < b.date ? -1 : 1);
const planOf = date => { const p = byId('plan-' + date); return p && itemsOf(p).length ? p : null; };
const src = g => Store.engine.photoUrl(g.photo);
const itemsOf = o => (o.items || autoLayout((o.ids || []).map(byId).filter(Boolean))).filter(i => byId(i.g));

async function save(doc) {
  const old = docs[doc.id];
  docs[doc.id] = doc; refresh();
  try { await Store.put(doc); return true; }
  catch (e) {
    console.error(e);
    if (old) docs[doc.id] = old; else delete docs[doc.id];
    refresh();
    toast(e?.code === 'quota_exceeded' ? 'No queda espacio. Elimina alguna prenda y vuelve a probar.' : 'No se ha podido guardar. Revisa la conexión y vuelve a intentarlo.');
    return false;
  }
}
async function remove(id) {
  const old = docs[id]; delete docs[id]; refresh();
  try { await Store.del(id); return true; }
  catch (e) { console.error(e); docs[id] = old; refresh(); toast('No se ha podido eliminar. Vuelve a intentarlo.'); return false; }
}
const patch = (id, p) => { const d = byId(id); return d && save({ ...d, ...p }); };

/* ============ Piezas de interfaz ============ */
const heart = (o, label) => `<button class="icb heart ${o.fav ? 'fill' : ''}" data-act="fav" data-id="${esc(o.id)}" aria-pressed="${!!o.fav}" aria-label="${o.fav ? 'Quitar de favoritos' : 'Añadir a favoritos'}: ${esc(label)}">${ic('heart')}</button>`;
const isPhoto = g => g.photo && !g.cut;
const board = items => `<div class="board">${items.map(i => { const g = byId(i.g); return `<div class="it ${isPhoto(g) ? 'photo' : g.photo ? 'cut' : ''}" style="left:${+i.x}%;top:${+i.y}%;width:${+i.w}%;z-index:${Math.round(i.z * 10) || 1}"><img src="${esc(src(g))}" alt="${esc(g.name)}" draggable="false"></div>`; }).join('')}</div>`;
const swatches = g => (g.colors || []).map(c => COLOR[c]).filter(Boolean).map(c => `<span class="sw" style="background:${c.hex}" title="${c.name}"></span>`).join('');
const gCard = (g, picking) => { const on = picking && ui.sel.has(g.id); return `<article class="g ${on ? 'sel' : ''}"><button class="open" data-act="${picking ? 'sel' : 'edit-g'}" data-id="${esc(g.id)}" ${picking ? `aria-pressed="${on}"` : ''}><div class="ph ${isPhoto(g) ? 'photo' : ''}"><img src="${esc(src(g))}" alt="" loading="lazy"></div><span class="t">${esc(g.name)}</span><span class="m">${swatches(g)} ${CAT[g.cat]?.name || ''}</span></button>${picking ? `<span class="ok">${ic('check')}</span>` : heart(g, g.name)}</article>`; };
const oCard = o => `<article class="o"><button class="open" data-act="open-o" data-id="${esc(o.id)}">${board(itemsOf(o))}<h3>${esc(o.name)}</h3></button>${heart(o, o.name)}<p>${plural(itemsOf(o).length, 'prenda', 'prendas')}</p></article>`;
const btn = (act, label, icon, cls = '', extra = '') => `<button class="btn ${cls}" data-act="${act}" ${extra}>${icon ? ic(icon) : ''}${label}</button>`;
const empty = (t, p, b) => `<div class="empty"><h2>${t}</h2><p>${p}</p><div class="row">${b}</div></div>`;

/* ============ Vistas ============ */
const HOOK = `<svg class="hook" viewBox="0 0 140 74" aria-hidden="true"><path d="M70 40V28c0-5 9-7 9-15a9 9 0 0 0-18-1" fill="none" stroke="#b98f4c" stroke-width="3.500" stroke-linecap="round"/><path d="M70 40L18 64h104z" fill="none" stroke="#b98f4c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const ui = { cat: 'todas', q: '', color: '', sel: null, favTab: 'outfits', month: today().slice(0, 7), date: today() };
let gen = { occasion: 'paseo', style: 'casual', weather: 'suave', looks: null, seen: new Set(), msg: '' };

const VIEWS = {
  inicio() {
    const h = new Date().getHours(), hi = h < 6 || h > 20 ? 'Buenas noches' : h < 14 ? 'Buenos días' : 'Buenas tardes', name = profile().name;
    const order = ['abrigos', 'vestidos', 'camisetas', 'chaquetas', 'faldas', 'pantalones'], pool = order.map(c => garments().filter(g => g.cat === c)), hung = [];
    for (let i = 0; hung.length < 14 && i < 8; i++) for (const l of pool) if (l[i] && hung.length < 14) hung.push(l[i]);
    const p = planOf(today()), last = outfits().slice(0, 4), idea = p ? null : outfits()[new Date().getDate() % (outfits().length || 1)];
    const week = [...Array(7)].map((_, i) => addDays(today(), i));
    return `<section class="hero"><div class="sec"><div class="head"><div><h1>${hi}${name ? ',' : '.'} <button class="hello" data-act="name">${esc(name || '¿Cómo te llamas?')}</button></h1><p>${plural(garments().length, 'prenda', 'prendas')} en tu armario y ${plural(outfits().length, 'outfit guardado', 'outfits guardados')}.</p></div>
      <div class="row">${btn('go', 'Generar outfit', 'spark', 'pri', 'data-to="generar"')}${btn('new-o', 'Crear outfit', 'layers')}${btn('go', 'Mi armario', 'hanger', '', 'data-to="armario"')}</div></div></div>
      <div class="rail"><div class="rail-in" data-keep="rail">${hung.length ? hung.map(g => `<button class="hang ${['pantalones', 'faldas'].includes(g.cat) ? 'low' : ''}" data-act="edit-g" data-id="${esc(g.id)}" aria-label="${esc(g.name)}">${HOOK}<div class="pic ${isPhoto(g) ? 'photo' : ''}"><img src="${esc(src(g))}" alt=""></div></button>`).join('') : `${'<div class="hang free" aria-hidden="true">' + HOOK + '</div>'}<button class="hang free first" data-act="add-g">${HOOK}<span class="add">${ic('plus')}Añade tu primera prenda</span></button>${('<div class="hang free" aria-hidden="true">' + HOOK + '</div>').repeat(4)}`}</div></div></section>
    <section class="sec duo">${p ? `<button class="open o" style="border:0;background:none;padding:0;cursor:pointer" data-act="day" data-id="${today()}" aria-label="Ver el outfit de hoy">${board(itemsOf(p))}</button>` : idea ? `<button class="open o" style="border:0;background:none;padding:0;cursor:pointer" data-act="open-o" data-id="${esc(idea.id)}" aria-label="Ver ${esc(idea.name)}">${board(itemsOf(idea))}</button>` : `<button class="add" data-act="pick-plan" data-id="${today()}">${ic('cal')}<span>Elige el outfit de hoy</span></button>`}
      <div><h2>${p ? 'Hoy llevas «' + esc(p.name) + '»' : idea ? '¿Y si hoy llevas «' + esc(idea.name) + '»?' : 'Tu semana está por vestir'}</h2><p class="muted" style="margin-top:8px">${fmt(today())}</p>
      <div class="week">${week.map(d => { const q = planOf(d); return `<button class="day ${d === today() ? 'today' : ''}" data-act="day" data-id="${d}" aria-label="${fmt(d)}: ${q ? esc(q.name) : 'sin outfit'}"><span>${fmt(d, { weekday: 'short' }).slice(0, 3)}</span><b>${day(d).getDate()}</b>${q ? board(itemsOf(q)) : `<span class="none">${ic('plus')}</span>`}</button>`; }).join('')}</div>
      <div class="row">${idea ? btn('plan-this', 'Llevarlo hoy', 'check', 'pri', `data-id="${esc(idea.id)}" data-date="${today()}"`) + btn('pick-plan', 'Elegir otro', 'layers', '', `data-id="${today()}"`) : ''}${btn('go', 'Abrir el calendario', 'cal', '', 'data-to="calendario"')}</div></div></section>
    <section class="sec"><div class="head"><h2>Últimos conjuntos guardados</h2><a class="link" href="#outfits">Ver todos</a></div>${last.length ? `<div class="outs">${last.map(oCard).join('')}</div>` : empty('Aún no hay conjuntos', 'Combina tus prendas o deja que la aplicación te proponga ideas.', btn('new-o', 'Crear outfit', 'layers', 'pri'))}</section>`;
  },

  armario() {
    const n = {}; garments().forEach(g => n[g.cat] = (n[g.cat] || 0) + 1);
    const cols = COLORS.filter(c => garments().some(g => g.colors?.includes(c.id)));
    return `<section class="sec"><div class="head"><div><h1>Mi armario</h1><p>${plural(garments().length, 'prenda', 'prendas')}, siempre a mano.</p></div><div class="row">${btn('gallery', 'Subir fotos', 'img', 'pri')}${btn('camera', 'Hacer foto', 'cam')}${garments().length ? btn('sel-mode', ui.sel ? 'Cancelar' : 'Seleccionar', ui.sel ? 'x' : 'check') : ''}</div></div>
      ${Store.mode === 'memoria' ? '<div class="note">Este navegador no permite guardar datos (¿modo privado?). Lo que añadas se perderá al cerrar.</div>' : ''}
      <div class="chips scroll" data-keep="cats">${[{ id: 'todas', name: 'Todas' }, ...CATS].map(c => `<button class="chip ${ui.cat === c.id ? 'on' : ''}" data-act="cat" data-id="${c.id}" aria-pressed="${ui.cat === c.id}">${c.name} <small>${c.id === 'todas' ? garments().length : n[c.id] || 0}</small></button>`).join('')}</div>
      <div class="row" style="margin:12px 0 22px;flex-wrap:nowrap"><input type="search" id="q" placeholder="Buscar nombre o etiqueta" aria-label="Buscar prendas" value="${esc(ui.q)}"><select id="color" aria-label="Filtrar por color"><option value="">Todos los colores</option>${cols.map(c => `<option value="${c.id}" ${ui.color === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</select></div>
      <div id="g-grid">${this._grid()}</div>${ui.sel ? `<div class="selbar" role="toolbar" aria-label="Prendas seleccionadas"><b aria-live="polite">${ui.sel.size ? plural(ui.sel.size, 'seleccionada', 'seleccionadas') : 'Toca las prendas'}</b>${btn('sel-all', this._shown().every(g => ui.sel.has(g.id)) ? 'Ninguna' : 'Todas')}${btn('sel-outfit', 'Crear outfit', 'layers', '', ui.sel.size ? '' : 'disabled')}${btn('sel-del', 'Eliminar', 'trash', 'danger', ui.sel.size ? '' : 'disabled')}</div>` : ''}</section>`;
  },
  _shown() {
    const q = ui.q.trim().toLowerCase();
    return garments().filter(g => (ui.cat === 'todas' || g.cat === ui.cat) && (!ui.color || g.colors?.includes(ui.color)) && (!q || (g.name + ' ' + (g.tags || []).join(' ') + ' ' + g.cat).toLowerCase().includes(q)));
  },
  _grid() {
    const l = this._shown();
    if (!l.length) return garments().length ? empty('Nada por aquí', 'No hay prendas que coincidan con lo que buscas.', btn('clear-filters', 'Ver todas las prendas') + btn('add-g', 'Añadir prenda', 'plus')) : empty('Tu armario te espera', 'Haz una foto a tu ropa sobre un fondo liso y con luz natural. La aplicación recorta el fondo y detecta el color.', btn('gallery', 'Subir fotos', 'img', 'pri') + btn('camera', 'Hacer foto', 'cam'));
    return `<div class="grid">${ui.sel ? '' : `<button class="add" data-act="add-g">${ic('plus')}Añadir prenda</button>`}${l.map(g => gCard(g, !!ui.sel)).join('')}</div>`;
  },

  outfits() {
    const l = outfits();
    return `<section class="sec"><div class="head"><div><h1>Mis outfits</h1><p>${plural(l.length, 'conjunto guardado', 'conjuntos guardados')}. Toca uno para editarlo o planificarlo.</p></div><div class="row">${btn('new-o', 'Crear outfit', 'plus', 'pri')}${btn('go', 'Generar', 'spark', '', 'data-to="generar"')}</div></div>
    ${l.length ? `<div class="outs">${l.map(oCard).join('')}</div>` : empty('Crea tu primer conjunto', 'Elige prendas de tu armario y colócalas a tu gusto.', btn('new-o', 'Crear outfit', 'layers', 'pri'))}</section>`;
  },

  generar() {
    const set = (key, title, list) => `<fieldset><legend>${title}</legend><div class="chips">${list.map(([id, n]) => `<button class="chip ${gen[key] === id ? 'on' : ''}" data-act="gen-set" data-key="${key}" data-id="${id}" aria-pressed="${gen[key] === id}">${n}</button>`).join('')}</div></fieldset>`;
    return `<section class="gen"><div class="sec"><h1>¿Qué me pongo?</h1><p style="margin-top:8px">${garments().length ? `Combinaciones hechas solo con tus fotos: ${plural(garments().length, 'prenda', 'prendas')}.` : 'Sube fotos de tu ropa y te propondré conjuntos hechos solo con ella.'}</p>
      <div class="cols">${set('occasion', 'Ocasión', OCCASIONS.map(o => [o.id, o.name]))}${set('style', 'Estilo', STYLES)}${set('weather', 'Tiempo', [['calor', 'Calor'], ['suave', 'Suave'], ['frio', 'Frío']])}</div>
      <button class="btn pri xl" data-act="generate">${ic('spark')}GENERAR MI OUTFIT</button></div></section>
      <section class="sec" id="results" aria-live="polite">${gen.msg ? `<div class="note"><span>${gen.msg}</span></div>` : ''}${gen.looks?.length ? `<div class="head"><h2>${plural(gen.looks.length, 'idea', 'ideas')} para ti</h2>${btn('more', 'Otras ideas', 'wand')}</div><div class="outs one">${gen.looks.map((l, i) => ({ l, i })).filter(({ l }) => l.ids.every(byId)).map(({ l, i }) => `<article class="o">${board(autoLayout(l.ids.map(byId)))}<h3>${esc(l.name)}</h3><p>${esc(l.note)}</p><div class="row">${l.saved && byId(l.saved) ? btn('open-o', 'Guardado', 'check', '', `data-id="${esc(l.saved)}"`) : btn('gen-save', 'Guardar', 'check', 'pri', `data-id="${i}"`)}${btn('gen-edit', 'Retocar', 'edit', '', `data-id="${i}"`)}${btn('gen-plan', 'Planificar', 'cal', '', `data-id="${i}"`)}</div></article>`).join('')}</div>` : gen.looks ? '' : `<p class="muted">Elige ocasión, estilo y tiempo, y pulsa el botón. Podrás guardar, retocar o planificar cada propuesta.</p>`}</section>`;
  },

  calendario() {
    const [y, m] = ui.month.split('-').map(Number), n = new Date(y, m, 0).getDate(), lead = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    const p = planOf(ui.date), l = plans(), next = l.filter(x => x.date > today()).slice(0, 6), past = l.filter(x => x.date <= today()).reverse().slice(0, 30);
    const list = a => `<div class="hist">${a.map(x => `<button data-act="day" data-id="${x.date}">${board(itemsOf(x))}<span><b>${esc(x.name)}</b><small>${fmt(x.date)}</small></span></button>`).join('')}</div>`;
    return `<section class="sec"><div class="head"><h1>${cap(new Date(y, m - 1, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }))}</h1><div class="row"><button class="icb" data-act="month" data-id="-1" aria-label="Mes anterior">${ic('left')}</button>${btn('today', 'Hoy')}<button class="icb" data-act="month" data-id="1" aria-label="Mes siguiente">${ic('right')}</button></div></div>
    <div class="cal"><div class="month">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<div class="wd">${d}</div>`).join('')}${'<div></div>'.repeat(lead)}${[...Array(n)].map((_, i) => { const d = `${ui.month}-${String(i + 1).padStart(2, '0')}`, q = planOf(d); return `<button class="cell ${q ? 'has' : ''} ${d === today() ? 'today' : ''} ${d === ui.date ? 'on' : ''}" data-act="cell" data-id="${d}" aria-label="${fmt(d)}: ${q ? esc(q.name) : 'sin outfit'}"><span>${i + 1}</span>${q ? board(itemsOf(q)) : ''}</button>`; }).join('')}</div>
    <div class="side" id="side"><div><h2>${fmt(ui.date)}</h2>${p ? `<p class="muted" style="margin-top:6px">${esc(p.name)}</p>` : ''}</div>${p ? board(itemsOf(p)) + `<div class="row">${btn('pick-plan', 'Cambiar', 'edit', '', `data-id="${ui.date}"`)}${btn('unplan', 'Quitar', 'trash', 'danger', `data-id="${ui.date}"`)}</div>` : `<p class="muted">${ui.date < today() ? 'No apuntaste ningún outfit este día.' : 'Todavía no has elegido outfit para este día.'}</p><div>${btn('pick-plan', 'Elegir outfit', 'plus', 'pri', `data-id="${ui.date}"`)}</div>`}</div></div></section>
    ${next.length ? `<section class="sec"><div class="head"><h2>Próximos días</h2></div>${list(next)}</section>` : ''}
    <section class="sec"><div class="head"><h2>Lo que ya has llevado</h2></div>${past.length ? list(past) : '<p class="muted">Aquí aparecerán los conjuntos de días anteriores.</p>'}</section>`;
  },

  favoritos() {
    const o = outfits().filter(x => x.fav), g = garments().filter(x => x.fav), t = ui.favTab;
    return `<section class="sec"><div class="head"><div><h1>Favoritos</h1><p>Lo que siempre te funciona.</p></div></div>
    <div class="chips" style="margin-bottom:22px"><button class="chip ${t === 'outfits' ? 'on' : ''}" data-act="fav-tab" data-id="outfits" aria-pressed="${t === 'outfits'}">Conjuntos <small>${o.length}</small></button><button class="chip ${t === 'prendas' ? 'on' : ''}" data-act="fav-tab" data-id="prendas" aria-pressed="${t === 'prendas'}">Prendas <small>${g.length}</small></button></div>
    ${t === 'outfits' ? o.length ? `<div class="outs">${o.map(oCard).join('')}</div>` : empty('Sin conjuntos favoritos', 'Toca el corazón de un conjunto y aparecerá aquí.', btn('go', 'Ver mis outfits', 'layers', '', 'data-to="outfits"')) : g.length ? `<div class="grid">${g.map(g => gCard(g)).join('')}</div>` : empty('Sin prendas favoritas', 'Toca el corazón de una prenda y aparecerá aquí.', btn('go', 'Ver mi armario', 'hanger', '', 'data-to="armario"'))}</section>`;
  },

  estadisticas() {
    const worn = {}, days = plans().filter(p => p.date <= today());
    days.forEach(p => itemsOf(p).forEach(i => worn[i.g] = (worn[i.g] || 0) + 1));
    const gs = garments(), top = gs.filter(g => worn[g.id]).sort((a, b) => worn[b.id] - worn[a.id]).slice(0, 8), max = worn[top[0]?.id] || 1;
    const never = gs.filter(g => !worn[g.id]).slice(0, 6);
    const cats = CATS.map(c => ({ ...c, n: gs.filter(g => g.cat === c.id).length })).filter(c => c.n).sort((a, b) => b.n - a.n), cm = cats[0]?.n || 1;
    return `<section class="sec"><div class="head"><div><h1>Estadísticas</h1><p>Se calculan con los outfits que apuntas en el calendario.</p></div></div>
    <div class="nums"><div><b>${gs.length}</b>prendas</div><div><b>${outfits().length}</b>outfits guardados</div><div><b>${cats.length}</b>categorías</div><div><b>${days.length}</b>días apuntados</div></div></section>
    <section class="sec two"><div><h2>Prendas más utilizadas</h2>${top.length ? `<div class="bars">${top.map(g => `<button class="bar" data-act="edit-g" data-id="${esc(g.id)}"><span class="mini"><img src="${esc(src(g))}" alt=""></span><span>${esc(g.name)}<i style="width:${worn[g.id] / max * 100}%"></i></span><span>${plural(worn[g.id], 'día', 'días')}</span></button>`).join('')}</div>` : `<p class="muted" style="margin:12px 0">Apunta en el calendario lo que llevas cada día y verás aquí tus imprescindibles.</p>${btn('go', 'Ir al calendario', 'cal', '', 'data-to="calendario"')}`}</div>
    <div><h2>Categorías de tu armario</h2>${cats.length ? `<div class="bars">${cats.map(c => `<button class="bar txt" data-act="see-cat" data-id="${c.id}"><span>${c.name}</span><span><i style="width:${c.n / cm * 100}%;margin:0"></i></span><b>${c.n}</b></button>`).join('')}</div>` : '<p class="muted" style="margin-top:12px">Todavía no hay prendas.</p>'}</div></section>
    ${never.length && days.length ? `<section class="sec"><div class="head"><div><h2>Aún sin estrenar</h2><p>Prendas que no aparecen en ningún día apuntado.</p></div></div><div class="grid">${never.map(g => gCard(g)).join('')}</div></section>` : ''}
    <section class="sec"><div class="head"><h2>Outfits guardados</h2><a class="link" href="#outfits">Ver todos</a></div>${outfits().length ? `<div class="outs">${outfits().slice(0, 8).map(oCard).join('')}</div>` : '<p class="muted">Todavía no has guardado ninguno.</p>'}</section>
    <section class="sec"><div class="note"><span>${{ nube: 'Tus fotos y datos se guardan en tu cuenta y se ven en todos tus dispositivos.', dispositivo: 'Tus fotos y datos se guardan en este navegador. No borres los datos del sitio para conservarlos.', memoria: 'Este navegador no permite guardar datos.' }[Store.mode] || ''}</span></div></section>`;
  }
};

/* ============ Navegación y pintado ============ */
const NAV = [['inicio', 'Inicio', 'home'], ['armario', 'Armario', 'hanger'], ['generar', 'Generar', 'spark'], ['outfits', 'Outfits', 'layers'], ['calendario', 'Calendario', 'cal'], ['favoritos', 'Favoritos', 'heart'], ['estadisticas', 'Estadísticas', 'chart']];
$('#nav-top').innerHTML = NAV.map(([h, n]) => `<a href="#${h}">${n}</a>`).join('');
$('#nav-bottom').innerHTML = NAV.slice(0, 5).map(([h, n, i]) => `<a href="#${h}" class="${h === 'generar' ? 'mid' : ''}">${ic(i)}${n}</a>`).join('');
$('#link-fav').innerHTML = ic('heart'); $('#link-stats').innerHTML = ic('chart');
const route = () => { const r = location.hash.slice(1); return r[0] !== '_' && VIEWS[r] ? r : 'inicio'; };
const go = r => { if (route() === r) scrollTo({ top: 0, behavior: 'smooth' }); else location.hash = r; };

function render(enter) {
  if (!ready) return;
  const v = $('#view'), keep = {}, a = document.activeElement;
  v.querySelectorAll('[data-keep]').forEach(e => keep[e.dataset.keep] = e.scrollLeft);
  const f = v.contains(a) && a.dataset.act ? `[data-act="${a.dataset.act}"]` + (a.dataset.id ? `[data-id="${CSS.escape(a.dataset.id)}"]` : '') : null;
  v.classList.toggle('enter', !!enter);
  v.innerHTML = VIEWS[route()]();
  document.querySelectorAll('nav a,.tools a').forEach(l => { const on = l.hash === '#' + route(); l.classList.toggle('on', on); on ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'); });
  if (enter) { scrollTo(0, 0); return; }
  v.querySelectorAll('[data-keep]').forEach(e => e.scrollLeft = keep[e.dataset.keep] || 0);
  if (f) v.querySelector(f)?.focus({ preventScroll: true });
}
// Un cambio de datos no debe interrumpir a quien está escribiendo
let stale = false;
function refresh() {
  if ($('#view').contains(document.activeElement) && document.activeElement.matches('input,select')) {
    stale = true;
    if (route() === 'armario') $('#g-grid').innerHTML = VIEWS._grid();
  } else render();
}
$('#view').addEventListener('focusout', () => setTimeout(() => { if (stale && !document.activeElement.matches('input,select')) { stale = false; render(); } }, 250));
addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); ui.sel = null; render(true); });

/* ============ Diálogos ============ */
const sheet = $('#sheet');
function openSheet(title, html) {
  sheet.innerHTML = `<div class="pad"><div class="dh"><h2>${title}</h2><button class="icb" data-act="close" aria-label="Cerrar">${ic('x')}</button></div>${html}</div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}
let answer = null;
function ask(title, text, yes, cls = 'danger') {
  openSheet(title, `<p style="margin-bottom:20px">${text}</p><div class="row" style="justify-content:flex-end">${btn('close', 'Cancelar')}${btn('yes', yes, '', cls)}</div>`);
  return new Promise(r => { answer = r; });
}
sheet.addEventListener('close', () => { answer?.(false); answer = null; stopCam(); });
document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('pointerdown', e => { d._out = e.target === d; });
  d.addEventListener('click', e => { if (e.target === d && d._out && d.id === 'sheet') d.close(); });
});

/* ============ Cámara y fotos ============ */
let stream = null, camLive = false;
function stopCam() { stream?.getTracks().forEach(t => t.stop()); stream = null; camLive = false; }
async function camera() {
  const touch = matchMedia('(pointer:coarse)').matches;
  if (touch || !navigator.mediaDevices?.getUserMedia) {
    if (touch) return $('#pick-camera').click();       // abre la cámara del móvil
    return noCam();
  }
  openSheet('Hacer foto', '<p class="muted">Pidiendo permiso para usar la cámara…</p>');
  camLive = true;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1600 } } });
    if (!camLive) return s.getTracks().forEach(t => t.stop());
    stream = s;
    openSheet('Hacer foto', `<video id="video" autoplay playsinline muted></video><p class="muted" style="margin:12px 0">Coloca la prenda sobre un fondo liso.</p><div class="row" style="justify-content:center">${btn('shoot', 'Capturar', 'cam', 'pri xl')}</div>`);
    $('#video').srcObject = stream;
  } catch { if (camLive || sheet.open) noCam(); }
}
const noCam = () => openSheet('La cámara no está disponible', `<p style="margin-bottom:18px">Este navegador no da acceso a la cámara aquí. Puedes hacer la foto con el móvil y subirla desde la galería.</p>${btn('gallery', 'Subir fotos', 'img', 'pri')}`);

let queue = [], queueN = 0;
function receive(files) {
  const l = [...files]; if (!l.length) return;
  if (ed && $('#editor').open) return loadPhoto(l[0]);      // cambiar la foto de la prenda abierta
  queue = l; queueN = l.length; nextInQueue();
}
function nextInQueue() {
  const f = queue.shift(); if (!f) return;
  openEditor(null); loadPhoto(f);
}
for (const id of ['#pick-gallery', '#pick-camera']) $(id).addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; sheet.close(); receive(f); });

/* ============ Editor de prendas ============ */
let ed = null;
const editor = $('#editor');
function openEditor(g) {
  ed = { id: g?.id || null, g, name: g?.name || '', cat: g?.cat || '', catSet: !!g, colors: [...(g?.colors || [])], tags: [...(g?.tags || [])], fav: !!g?.fav, cut: g?.cut ?? false, url: g ? src(g) : '', blob: null };
  editor.innerHTML = `<div class="pad"><div class="dh"><h2>${g ? 'Editar prenda' : queueN > 1 ? `Nueva prenda, ${queueN - queue.length} de ${queueN}` : 'Nueva prenda'}</h2><button class="icb" data-act="ed-close" aria-label="Cerrar">${ic('x')}</button></div>
  <div class="ed"><div class="shot"><div id="ed-photo"></div></div>
  <div><fieldset><label class="f" for="ed-name">Nombre</label><input type="text" id="ed-name" maxlength="60" autocomplete="off" placeholder="Por ejemplo, blusa de lino" value="${esc(ed.name)}"></fieldset>
  <fieldset><legend>Categoría</legend><div class="chips" id="ed-cats"></div></fieldset><fieldset><legend>Colores</legend><div class="chips" id="ed-colors"></div></fieldset>
  <fieldset><legend>Etiquetas</legend><p class="muted" style="margin-bottom:9px">El estilo ayuda al generador a acertar.</p><div class="chips" id="ed-tags"></div><form id="ed-tagf" class="row" style="margin-top:10px;flex-wrap:nowrap"><input type="text" id="ed-tag" maxlength="24" autocomplete="off" placeholder="Otra etiqueta" aria-label="Nueva etiqueta"><button class="btn">Añadir</button></form></fieldset></div></div>
  <div class="foot">${g ? btn('ed-del', 'Eliminar', 'trash', 'danger sp') : ''}${btn('ed-close', 'Cancelar')}${btn('ed-save', 'Guardar prenda', 'check', 'pri')}</div></div>`;
  paintEd(); paintPhoto();
  if (!editor.open) editor.showModal();
  editor.scrollTop = 0;
}
function paintEd() {
  $('#ed-cats').innerHTML = CATS.map(c => `<button class="chip ${ed.cat === c.id ? 'on' : ''}" data-act="ed-cat" data-id="${c.id}" aria-pressed="${ed.cat === c.id}">${c.name}</button>`).join('');
  $('#ed-colors').innerHTML = COLORS.map(c => `<button class="chip ${ed.colors.includes(c.id) ? 'on' : ''}" data-act="ed-color" data-id="${c.id}" aria-pressed="${ed.colors.includes(c.id)}"><span class="sw" style="background:${c.hex}"></span>${c.name}</button>`).join('');
  const base = [...STYLES, ...SEASONS].map(s => s[0]);
  $('#ed-tags').innerHTML = [...new Set([...base, ...ed.tags])].map(t => `<button class="chip ${ed.tags.includes(t) ? 'on' : ''}" data-act="ed-tagx" data-id="${esc(t)}" aria-pressed="${ed.tags.includes(t)}">${esc(cap(t))}</button>`).join('');
}
function paintPhoto() {
  $('#ed-photo').innerHTML = `<div class="ph ${ed.cut || !ed.url ? '' : 'photo'}">${ed.busy ? '<p class="muted">Preparando la foto…</p>' : ed.url ? `<img src="${esc(ed.url)}" alt="Foto de la prenda">` : `<p class="muted" style="padding:20px;text-align:center">Añade una foto de la prenda</p>`}</div>
  <div class="row" style="margin-top:12px">${btn('gallery', ed.url ? 'Cambiar foto' : 'Galería', 'img')}${btn('camera', 'Hacer foto', 'cam')}</div>
  ${ed.full ? `<label class="tog" style="margin-top:8px"><input type="checkbox" id="ed-cut" ${ed.cut ? 'checked' : ''} ${ed.cutC ? '' : 'disabled'}><span>Quitar el fondo${ed.cutC ? '' : ' <small>(necesita un fondo liso)</small>'}</span></label>` : ''}
  ${ed.full && Store.ai ? `<div style="margin-top:6px">${btn('ed-ai', ed.ai ? 'Mirando la prenda…' : 'Clasificar automáticamente', 'wand', '', ed.ai ? 'disabled' : '')}</div>` : ''}`;
}
async function loadPhoto(file) {
  const me = ed; ed.busy = true; paintPhoto();
  try {
    const img = await readImage(file);
    if (ed !== me) return;
    ed.full = toCanvas(img, 1200);
    const c = cutout(ed.full);
    ed.cutC = c && c.uniform > .6 ? c.canvas : null;
    ed.cut = !!c && c.uniform > .9 && c.kept > .1;
    await usePhoto();
    if (ed !== me) return;
    if (!ed.colors.length || ed.autoColors) { ed.colors = detectColors(ed.cut ? ed.cutC : ed.full, ed.cut); ed.autoColors = true; }
    if (!ed.cat) { const k = guessCat(file.name || ''); if (k) ed.cat = k; }
    paintEd();
  } catch (e) {
    console.warn(e);
    if (ed === me) toast('No se puede leer esa foto. Prueba con un JPG o PNG.');
  }
  if (ed === me) { ed.busy = false; paintPhoto(); }
}
async function usePhoto() {
  const b = ed.cut ? await toBlob(ed.cutC, 'image/png') : await toBlob(ed.full, 'image/jpeg', .86);
  ed.blob = b;
  if (ed.tmp) URL.revokeObjectURL(ed.tmp);
  ed.url = ed.tmp = URL.createObjectURL(b);
}
async function classify() {
  const me = ed; ed.ai = true; paintPhoto();
  try {
    const small = await toBlob(toCanvas(ed.full, 900), 'image/jpeg', .85);
    const r = await Store.ai.json(`La imagen muestra una prenda de ropa o un complemento. Clasifícala. Responde solo con un objeto JSON:
{"nombre": string corto en español (máximo 5 palabras, p. ej. "Blusa satinada rosa"), "categoria": una de [${CATS.map(c => c.id).join(', ')}], "colores": 1 o 2 de [${COLORS.map(c => c.id).join(', ')}], "etiquetas": 1 a 4 de [casual, elegante, básico, moderno, verano, invierno]}
Las blusas, camisas, jerséis y sudaderas van en "camisetas".`, { images: small, modelTier: 'quick' });
    if (ed !== me) return;
    if (CAT[r.categoria]) { ed.cat = r.categoria; ed.catSet = true; }
    const cs = [].concat(r.colores || []).filter(c => COLOR[c]); if (cs.length) { ed.colors = cs.slice(0, 2); ed.autoColors = false; }
    const ok = [...STYLES, ...SEASONS].map(s => s[0]);
    ed.tags = [...new Set([...ed.tags, ...[].concat(r.etiquetas || []).filter(t => ok.includes(t))])];
    if (!$('#ed-name').value.trim() && r.nombre) $('#ed-name').value = String(r.nombre).slice(0, 60);
    paintEd(); toast('Prenda clasificada. Revisa si todo es correcto.');
  } catch (e) {
    if (['not_granted', 'sampling_disabled', 'not_declared', 'images_unavailable', 'capability_disabled'].includes(e?.code)) Store.ai = null;
    if (ed === me) toast(e?.code === 'rate_limited' ? 'Has llegado al límite de uso por ahora. Elige la categoría a mano.' : 'No se ha podido clasificar. Elige la categoría a mano.');
  }
  if (ed === me) { ed.ai = false; paintPhoto(); }
}
async function saveGarment(b) {
  const name = $('#ed-name').value.trim();
  if (ed.busy) return toast('Un momento, la foto se está preparando.');
  if (!ed.url) return toast('Añade primero una foto de la prenda.');
  if (!ed.cat) { toast('Elige una categoría.'); return $('#ed-cats').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  b.disabled = true;
  const old = ed.g, g = { ...(old || {}), id: ed.id || uid('g'), kind: 'garment', name: name || { camisetas: 'Camiseta', pantalones: 'Pantalón', faldas: 'Falda', vestidos: 'Vestido', chaquetas: 'Chaqueta', abrigos: 'Abrigo', zapatos: 'Zapatos', bolsos: 'Bolso', accesorios: 'Accesorio' }[ed.cat] + (ed.colors[0] ? ' ' + COLOR[ed.colors[0]].name.toLowerCase() : ''), cat: ed.cat, colors: ed.colors, tags: ed.tags, fav: ed.fav, cut: ed.cut, created: old?.created ?? Date.now() };
  try {
    if (ed.blob) { g.photo = await Store.engine.savePhoto(ed.blob); }
  } catch (e) { console.error(e); b.disabled = false; return toast('No se ha podido guardar la foto. Vuelve a intentarlo.'); }
  if (!await save(g)) { if (ed.blob) Store.engine.delPhoto(g.photo).catch(() => {}); b.disabled = false; return; }
  if (ed.blob && old?.photo) Store.engine.delPhoto(old.photo).catch(() => {});
  closeEditor(); toast(old ? 'Cambios guardados' : 'Prenda guardada en tu armario');
  if (queue.length) nextInQueue(); else queueN = 0;
}
function closeEditor() { if (ed?.tmp) { const t = ed.tmp; setTimeout(() => URL.revokeObjectURL(t), 3000); } ed = null; editor.close(); }
editor.addEventListener('cancel', e => { e.preventDefault(); ACT['ed-close'](); });
editor.addEventListener('submit', e => {
  e.preventDefault();
  const i = $('#ed-tag'), t = i.value.trim().toLowerCase();
  if (t && !ed.tags.includes(t)) ed.tags.push(t);
  i.value = ''; paintEd();
});
editor.addEventListener('input', e => {
  if (e.target.id === 'ed-name' && !ed.catSet) { const k = guessCat(e.target.value); if (k && k !== ed.cat) { ed.cat = k; paintEd(); } }
});
editor.addEventListener('change', async e => { if (e.target.id === 'ed-cut') { ed.cut = e.target.checked; await usePhoto(); paintPhoto(); $('#ed-cut')?.focus(); } });

/* ============ Compositor de outfits ============ */
const composer = $('#composer');
let co = null;
function openComposer(o, items, name = '', extra = {}) {
  co = { o, extra, items: items.map(i => ({ ...i })), cat: 'todas', sel: null, name, dirty: !o && items.length > 0 };
  paintComposer();
  if (!composer.open) composer.showModal();
}
function paintComposer() {
  composer.innerHTML = `<div class="comp"><div class="bar0"><button class="icb" data-act="co-close" aria-label="Cerrar">${ic('x')}</button><input type="text" id="co-name" maxlength="60" autocomplete="off" placeholder="Nombre del outfit" aria-label="Nombre del outfit" value="${esc(co.name)}">${btn('co-save', 'Guardar', '', 'pri')}</div><div class="stage" id="co-stage"></div><div class="pick"><div class="chips scroll" id="co-cats"></div><div id="co-grid"></div></div></div>`;
  paintStage(); paintPicker();
}
function paintStage() {
  const s = co.sel !== null && co.items.some(i => i.g === co.sel);
  $('#co-stage').innerHTML = `${board(co.items)}<div class="ctl">${s ? `<button class="icb" data-act="co-size" data-id="-1" aria-label="Hacer más pequeña">${ic('minus')}</button><button class="icb" data-act="co-size" data-id="1" aria-label="Hacer más grande">${ic('plus')}</button><button class="icb" data-act="co-front" aria-label="Traer delante">${ic('up')}</button><button class="icb" data-act="co-rm" aria-label="Quitar del outfit">${ic('trash')}</button>` : co.items.length ? `<button class="chip" data-act="co-auto">${ic('wand')}Colocar automáticamente</button>` : `<span class="muted" style="padding:0 14px">Toca una prenda para añadirla</span>`}</div>`;
  const b = $('#co-stage .board');
  if (!co.items.length) b.innerHTML = `<div class="hint"><h3>Tu lienzo</h3><p>Añade prendas y arrástralas para colocarlas.</p></div>`;
  [...b.querySelectorAll('.it')].forEach((el, k) => { const i = co.items[k]; el.dataset.g = i.g; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', byId(i.g).name + ', mover con las flechas'); el.classList.toggle('on', i.g === co.sel); });
}
function paintPicker() {
  const mine = garments(), extra = co.items.map(i => byId(i.g)).filter(g => !mine.some(m => m.id === g.id)), l = [...mine, ...extra], cats = CATS.filter(c => l.some(g => g.cat === c.id));
  $('#co-cats').innerHTML = [{ id: 'todas', name: 'Todas' }, ...cats].map(c => `<button class="chip ${co.cat === c.id ? 'on' : ''}" data-act="co-cat" data-id="${c.id}" aria-pressed="${co.cat === c.id}">${c.name}</button>`).join('');
  $('#co-grid').innerHTML = l.length ? `<div class="grid">${l.filter(g => co.cat === 'todas' || g.cat === co.cat).map(g => { const on = co.items.some(i => i.g === g.id); return `<div class="g ${on ? 'sel' : ''}"><button class="open" data-act="co-pick" data-id="${esc(g.id)}" aria-pressed="${on}"><div class="ph ${isPhoto(g) ? 'photo' : ''}"><img src="${esc(src(g))}" alt="" loading="lazy"></div><span class="t">${esc(g.name)}</span></button><span class="ok">${ic('check')}</span></div>`; }).join('')}</div>` : `<div class="empty"><p>Tu armario está vacío. Añade prendas para poder combinarlas.</p>${btn('co-toadd', 'Ir a mi armario', 'hanger')}</div>`;
}
// Arrastrar prendas
let drag = null;
composer.addEventListener('pointerdown', e => {
  const el = e.target.closest('.stage .it');
  if (!el) { if (e.target.closest('.stage .board') && co.sel !== null) { co.sel = null; paintStage(); } return; }
  const r = el.parentElement.getBoundingClientRect(), i = co.items.find(x => x.g === el.dataset.g);
  drag = { i, r, x: e.clientX, y: e.clientY, ox: i.x, oy: i.y };
  if (co.sel !== i.g) { co.sel = i.g; paintStage(); }
  drag.el = composer.querySelector(`.it[data-g="${CSS.escape(i.g)}"]`);
  e.preventDefault(); drag.el.focus({ preventScroll: true });
});
addEventListener('pointermove', e => {
  if (!drag) return;
  drag.i.x = Math.min(98, Math.max(2, drag.ox + (e.clientX - drag.x) / drag.r.width * 100));
  drag.i.y = Math.min(98, Math.max(2, drag.oy + (e.clientY - drag.y) / drag.r.height * 100));
  drag.el.style.left = drag.i.x + '%'; drag.el.style.top = drag.i.y + '%'; co.dirty = true; co.manual = true;
});
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { drag = null; });
composer.addEventListener('keydown', e => {
  const el = e.target.closest?.('.stage .it'); if (!el) return;
  const i = co.items.find(x => x.g === el.dataset.g), m = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
  if (m) { i.x = Math.min(98, Math.max(2, i.x + m[0])); i.y = Math.min(98, Math.max(2, i.y + m[1])); co.manual = co.dirty = true; }
  else if (e.key === 'Delete' || e.key === 'Backspace') { co.sel = i.g; e.preventDefault(); return ACT['co-rm'](); }
  else if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault(); co.sel = i.g; paintStage(); composer.querySelector(`.it[data-g="${CSS.escape(i.g)}"]`)?.focus();
});
composer.addEventListener('input', e => { if (e.target.id === 'co-name') { co.name = e.target.value; co.dirty = true; } });
composer.addEventListener('submit', e => e.preventDefault());
composer.addEventListener('cancel', e => { e.preventDefault(); ACT['co-close'](); });

/* ============ Outfits: ficha y planificación ============ */
function outfitSheet(id) {
  const o = byId(id); if (!o) return;
  const used = plans().filter(p => p.outfit === id);
  openSheet(esc(o.name), `${board(itemsOf(o))}${o.note ? `<p style="margin-top:14px">${esc(o.note)}</p>` : ''}<p class="muted" style="margin:10px 0 16px">${itemsOf(o).map(i => esc(byId(i.g).name)).join(', ')}.${used.length ? ' En el calendario: ' + used.slice(-3).map(p => fmt(p.date, { day: 'numeric', month: 'short' }).toLowerCase()).join(', ') + '.' : ''}</p>
  <div class="row">${btn('edit-o', 'Editar', 'edit', '', `data-id="${esc(id)}"`)}${btn('plan-o', 'Planificar', 'cal', 'pri', `data-id="${esc(id)}"`)}${btn('dup-o', 'Duplicar', 'layers', '', `data-id="${esc(id)}"`)}${btn('del-o', 'Eliminar', 'trash', 'danger', `data-id="${esc(id)}"`)}</div>`);
}
const newOutfit = (name, items, extra = {}) => ({ id: uid('o'), kind: 'outfit', name, items, created: Date.now(), ...extra });
const setPlan = (date, o) => save({ id: 'plan-' + date, kind: 'plan', date, outfit: o.id, name: o.name, items: itemsOf(o) });
async function saveLook(i) {
  const l = gen.looks[i];
  if (l.saved && byId(l.saved)) return byId(l.saved);
  const o = newOutfit(l.name, autoLayout(l.ids.map(byId).filter(Boolean)), { note: l.note, occasion: gen.occasion, style: gen.style });
  l.saved = o.id;
  if (await save(o)) return o;
  l.saved = null; render(); return null;
}
const planSheet = o => openSheet('¿Qué día lo llevas?', `<p class="muted" style="margin-bottom:12px">${esc(o.name)}</p><label class="f" for="plan-date">Fecha</label><input type="date" id="plan-date" value="${today()}"><div class="row" style="margin:12px 0 20px">${[['Hoy', 0], ['Mañana', 1], ['Pasado mañana', 2]].map(([n, d]) => `<button class="chip" data-act="plan-quick" data-id="${addDays(today(), d)}">${n}</button>`).join('')}</div>${btn('plan-save', 'Guardar en el calendario', 'check', 'pri', `data-id="${esc(o.id)}"`)}`);

function runGenerator() {
  const r = generateOutfits(garments(), gen, gen.seen);
  if (r.missing) { gen.looks = []; gen.msg = `Para crear un outfit con tus fotos te faltan ${r.missing}. <button class="link" data-act="add-g">Añadir prenda</button>`; }
  else if (!r.looks.length) { gen.seen.clear(); return runGenerator(); }
  else { gen.looks = r.looks; gen.msg = r.lacks.length ? `Aún no tienes ${r.lacks.join(' ni ')}: añádelos para completar los conjuntos.` : ''; }
  render(); $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ============ Acciones ============ */
const ACT = {
  go: (id, b) => go(b.dataset.to), close: () => sheet.close(), yes: () => { const r = answer; answer = null; sheet.close(); r?.(true); },
  gallery: () => { const i = $('#pick-gallery'); i.multiple = !editor.open; i.click(); }, camera,
  'add-g': () => openSheet('Añadir prenda', `<p class="muted" style="margin-bottom:16px">Mejor sobre un fondo liso y con luz natural.</p><div class="row">${btn('gallery', 'Subir de la galería', 'img', 'pri')}${btn('camera', 'Hacer foto', 'cam')}</div>`),
  shoot: async () => {
    const v = $('#video'); if (!v.videoWidth) return toast('La cámara todavía se está abriendo.');
    const b = await toBlob(toCanvas(v, 1600), 'image/jpeg', .92); sheet.close(); receive([b]);
  },
  fav: id => patch(id, { fav: !byId(id).fav }),
  name: () => { openSheet('¿Cómo te llamas?', `<form id="name-f"><label class="f" for="my-name">Tu nombre</label><input type="text" id="my-name" maxlength="30" autocomplete="given-name" value="${esc(profile().name || '')}"><div style="margin-top:16px"><button class="btn pri">Guardar</button></div></form>`); $('#my-name').focus(); },
  cat: id => { ui.cat = id; render(); }, 'see-cat': id => { ui.cat = id; ui.q = ui.color = ''; go('armario'); },
  'clear-filters': () => { ui.cat = 'todas'; ui.q = ui.color = ''; render(); },
  'fav-tab': id => { ui.favTab = id; render(); },

  'sel-mode': () => { ui.sel = ui.sel ? null : new Set(); render(); },
  sel: id => { ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); render(); },
  'sel-all': () => { const l = VIEWS._shown(), full = l.every(g => ui.sel.has(g.id)); l.forEach(g => full ? ui.sel.delete(g.id) : ui.sel.add(g.id)); render(); },
  'sel-outfit': () => { const l = [...ui.sel].map(byId).filter(Boolean); ui.sel = null; render(); openComposer(null, autoLayout(l)); },
  'sel-del': async () => {
    const l = [...ui.sel].map(byId).filter(Boolean), n = outfits().filter(o => itemsOf(o).some(i => l.some(g => g.id === i.g))).length;
    if (!await ask(`Eliminar ${plural(l.length, 'prenda', 'prendas')}`, `Se borrarán con sus fotos: ${l.slice(0, 6).map(g => '«' + esc(g.name) + '»').join(', ')}${l.length > 6 ? ` y ${l.length - 6} más` : ''}.${n ? ` Desaparecerán también de ${plural(n, 'conjunto', 'conjuntos')}.` : ''} No se puede deshacer.`, 'Eliminar')) return;
    let done = 0;
    for (const g of l) { if (!await remove(g.id)) break; done++; ui.sel?.delete(g.id); Store.engine.delPhoto(g.photo).catch(() => {}); }
    if (done === l.length) ui.sel = null;
    render(); toast(done === l.length ? plural(done, 'prenda eliminada', 'prendas eliminadas') : `Se han eliminado ${done} de ${l.length}. Vuelve a intentarlo con el resto.`);
  },

  'edit-g': id => { queue = []; queueN = 0; openEditor(byId(id)); },
  'ed-cat': id => { ed.cat = id; ed.catSet = true; paintEd(); },
  'ed-color': id => { ed.colors = ed.colors.includes(id) ? ed.colors.filter(c => c !== id) : [...ed.colors, id]; ed.autoColors = false; paintEd(); },
  'ed-tagx': id => { ed.tags = ed.tags.includes(id) ? ed.tags.filter(c => c !== id) : [...ed.tags, id]; paintEd(); },
  'ed-ai': classify, 'ed-save': (id, b) => saveGarment(b),
  'ed-close': () => { closeEditor(); if (queue.length) nextInQueue(); else queueN = 0; },
  'ed-del': async () => {
    const g = ed.g, n = outfits().filter(o => itemsOf(o).some(i => i.g === g.id)).length;
    if (!await ask('Eliminar prenda', `«${esc(g.name)}» se borrará con su foto${n ? ` y desaparecerá de ${plural(n, 'conjunto', 'conjuntos')}` : ''}. No se puede deshacer.`, 'Eliminar')) return;
    if (await remove(g.id)) { if (g.photo) Store.engine.delPhoto(g.photo).catch(() => {}); closeEditor(); toast('Prenda eliminada'); }
  },

  'new-o': () => openComposer(null, []), 'open-o': outfitSheet,
  'edit-o': id => { const o = byId(id); sheet.close(); openComposer(o, itemsOf(o), o.name); },
  'dup-o': async id => { const o = byId(id); sheet.close(); if (await save(newOutfit((o.name + ' (copia)').slice(0, 60), itemsOf(o), { note: o.note || '' }))) toast('Conjunto duplicado'); },
  'del-o': async id => { const o = byId(id); if (await ask('Eliminar outfit', `«${esc(o.name)}» se borrará de tus conjuntos. Los días en que ya está planificado lo conservan.`, 'Eliminar') && await remove(id)) toast('Outfit eliminado'); },
  'plan-o': id => planSheet(byId(id)),
  'plan-quick': id => { $('#plan-date').value = id; },
  'plan-save': async id => {
    const d = $('#plan-date').value; if (!d) return toast('Elige una fecha.');
    const old = planOf(d), o = byId(id);
    if (old && old.outfit !== id && !await ask('Ese día ya tiene outfit', `Tienes «${esc(old.name)}» el ${fmt(d).toLowerCase()}. ¿Lo cambias?`, 'Cambiar', 'pri')) return;
    if (await setPlan(d, o)) { sheet.close(); toast('Planificado: ' + fmt(d).toLowerCase()); }
  },

  'co-cat': id => { co.cat = id; paintPicker(); },
  'co-pick': id => {
    co.dirty = true;
    if (co.items.some(i => i.g === id)) { co.items = co.items.filter(i => i.g !== id); if (co.sel === id) co.sel = null; if (!co.manual) relayout(); }
    else if (co.manual) { const l = autoLayout([...co.items.map(i => byId(i.g)), byId(id)]); co.items.push(l[l.length - 1]); }
    else { co.items.push({ g: id }); relayout(); }
    const s = composer.querySelector('.pick').scrollTop;
    paintStage(); paintPicker(); composer.querySelector('.pick').scrollTop = s;
    composer.querySelector(`[data-act="co-pick"][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true });
  },
  'co-size': id => { const i = co.items.find(x => x.g === co.sel); i.w = Math.min(100, Math.max(12, i.w * (id > 0 ? 1.12 : 1 / 1.12))); co.manual = co.dirty = true; paintStage(); },
  'co-front': () => { const i = co.items.find(x => x.g === co.sel); i.z = Math.max(...co.items.map(x => x.z)) + .1; co.manual = co.dirty = true; paintStage(); },
  'co-rm': () => ACT['co-pick'](co.sel),
  'co-auto': () => { co.manual = false; co.dirty = true; relayout(); paintStage(); },
  'co-toadd': () => { co = null; composer.close(); go('armario'); },
  'co-close': async () => { if (co.dirty && co.items.length && !await ask('¿Salir sin guardar?', 'Se perderán los cambios de este outfit.', 'Salir')) return; co = null; composer.close(); },
  'co-save': async (id, b) => {
    if (!co.items.length) return toast('Añade al menos una prenda.');
    b.disabled = true;
    const items = co.items.map(({ g, x, y, w, z }) => ({ g, x, y, w, z })), name = co.name.trim() || 'Outfit del ' + fmt(today(), { day: 'numeric', month: 'long' }).toLowerCase();
    const same = co.o && items.map(i => i.g).sort().join() === itemsOf(co.o).map(i => i.g).sort().join();
    const doc = co.o ? { ...co.o, name, items, note: same ? co.o.note || '' : '' } : newOutfit(name, items, co.extra);
    delete doc.ids;
    if (await save(doc)) { const l = co.look; co = null; composer.close(); toast('Outfit guardado'); if (l) { l.saved = doc.id; render(); } } else b.disabled = false;
  },

  'gen-set': (id, b) => { gen[b.dataset.key] = id; gen.seen.clear(); render(); },
  generate: () => { gen.seen.clear(); runGenerator(); }, more: runGenerator,
  'gen-save': async id => { if (await saveLook(+id)) toast('Guardado en tus outfits'); },
  'gen-edit': id => { const l = gen.looks[id], o = l.saved && byId(l.saved); openComposer(o || null, o ? itemsOf(o) : autoLayout(l.ids.map(byId)), o ? o.name : l.name, { occasion: gen.occasion, style: gen.style }); co.look = l; },
  'gen-plan': async id => { const o = await saveLook(+id); if (o) planSheet(o); },

  month: id => { const [y, m] = ui.month.split('-').map(Number); ui.month = iso(new Date(y, m - 1 + +id, 1)).slice(0, 7); render(); },
  today: () => { ui.date = today(); ui.month = ui.date.slice(0, 7); render(); },
  cell: id => { ui.date = id; render(); if (innerWidth <= 900) $('#side').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); },
  day: id => { ui.date = id; ui.month = id.slice(0, 7); if (route() === 'calendario') { render(); scrollTo({ top: 0, behavior: 'smooth' }); } else go('calendario'); },
  'pick-plan': id => { const l = outfits(); openSheet(fmt(id), l.length ? `<div class="outs" style="grid-template-columns:1fr 1fr;gap:18px 12px">${l.map(o => `<div class="o"><button class="open" data-act="plan-this" data-id="${esc(o.id)}" data-date="${id}">${board(itemsOf(o))}<h3 style="font-size:19px">${esc(o.name)}</h3></button></div>`).join('')}</div>` : `<p style="margin-bottom:16px">Aún no tienes conjuntos guardados.</p><div class="row">${btn('sheet-new', 'Crear outfit', 'layers', 'pri')}${btn('sheet-gen', 'Generar outfit', 'spark')}</div>`); },
  'sheet-new': () => { sheet.close(); openComposer(null, []); }, 'sheet-gen': () => { sheet.close(); go('generar'); },
  'plan-this': async (id, b) => { const d = b.dataset.date; if (await setPlan(d, byId(id))) { sheet.close(); toast('Outfit apuntado'); } },
  unplan: async id => { if (await remove('plan-' + id)) toast('Día liberado'); },
  local: () => Store.openLocal(onDocs)
};
const relayout = () => { co.items = autoLayout(co.items.map(i => byId(i.g))); };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act]?.(b.dataset.id, b); });
document.addEventListener('submit', e => { if (e.target.id !== 'name-f') return; e.preventDefault(); const name = $('#my-name').value.trim(); sheet.close(); save({ ...profile(), name }); });
$('#view').addEventListener('input', e => { if (e.target.id === 'q') { ui.q = e.target.value; $('#g-grid').innerHTML = VIEWS._grid(); } });
$('#view').addEventListener('change', e => { if (e.target.id === 'color') { ui.color = e.target.value; $('#g-grid').innerHTML = VIEWS._grid(); } });

/* ============ Arranque ============ */
let last = '';
function onDocs(d, err) {
  if (err) { if (!broken) { broken = true; toast('Se ha perdido la conexión con tus datos. Recarga la página.'); } return; }
  const s = JSON.stringify(d); if (ready && s === last && s === JSON.stringify(docs)) return;
  last = s; docs = d;
  if (co && composer.open) { co.items = co.items.filter(i => byId(i.g)); if (!drag) { paintStage(); paintPicker(); } }
  if (!ready) { ready = true; render(true); if (boot.co) { const c = boot.co; openComposer(c.id ? byId(c.id) : null, c.items.filter(i => byId(i.g)), c.name, c.extra); co.dirty = true; co.manual = c.manual; } }
  else refresh();
}
let boot = {};
function start(data) {
  boot = data || {};
  if (boot.gen) gen = { ...gen, ...boot.gen };
  Store.open(onDocs, () => { if (!ready) $('#view').innerHTML = `<div class="loading">Tu armario tarda en abrirse<p class="muted" style="font-family:Figtree,sans-serif;margin-top:12px">Seguimos intentándolo.</p>${Store.engine ? '' : btn('local', 'Usarlo solo en este dispositivo')}</div>`; });
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ gen: { occasion: gen.occasion, style: gen.style, weather: gen.weather, looks: gen.looks }, co: co && { id: co.o?.id, items: co.items, name: co.name, extra: co.extra, manual: co.manual } }));
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
}
