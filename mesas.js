/* ============================================================
   MESAS
   Lê e converte as mesas salvas neste aparelho. O app não tem mais tela de mapa, mas as posições e os objetos
   que já existiam continuam guardados (D.room, D.objs, D.sectors), sem uso, para nada se perder.
     D.tables mesas: {id, seats, area, occ, blk...}
   Este arquivo só define funções: usa D, S, $, toast etc. do index.html quando é chamado.
   ============================================================ */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rd = (n, p = 1000) => Math.round(n * p) / p;
const DEG = Math.PI / 180;
const fm = n => (Math.round(n * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- catálogo ---------- */
const CATS = { mesa: 'Mesas', ass: 'Assentos', est: 'Estruturas', equ: 'Equipamentos', dec: 'Decoração', are: 'Áreas' };
const MATS = {
  liso: ['Laqueado', '#f1ede4'], madeira: ['Madeira', '#9a6a41'], marmore: ['Mármore', '#e9e6df'], vidro: ['Vidro', '#b5d8e4'],
  metal: ['Metal', '#9aa3ab'], tecido: ['Tecido', '#7f8f84'], couro: ['Couro', '#7a4630'], pedra: ['Pedra', '#97928a'], tijolo: ['Tijolo', '#a9604a']
};
const FLOORS = { madeira: ['Madeira', '#d9c3a1'], marmore: ['Mármore', '#ebe8e1'], ladrilho: ['Ladrilho', '#ddd5c6'], carpete: ['Carpete', '#b9b2a6'], cimento: ['Cimento', '#cfcdc8'] };
/* c categoria · n nome · w,d,h metros · col cor · m material · z camada · flat não ocupa o chão · solid conta como obstáculo */
const K = {
  /* mesas: viram objetos de D.tables */
  m_round: { c: 'mesa', n: 'Redonda', w: .9, d: .9, h: .75, sh: 'round', st: 4 },
  m_square: { c: 'mesa', n: 'Quadrada', w: .8, d: .8, h: .75, sh: 'square', st: 4 },
  m_rect: { c: 'mesa', n: 'Retangular', w: 1.6, d: .9, h: .75, sh: 'rect', st: 6 },
  m_oval: { c: 'mesa', n: 'Oval', w: 1.9, d: 1.05, h: .75, sh: 'oval', st: 6 },
  m_comum: { c: 'mesa', n: 'Comunitária', w: 3.2, d: 1, h: .75, sh: 'rect', st: 12 },
  mbuffet: { c: 'mesa', n: 'Mesa de buffet', w: 2.4, d: .8, h: .85, col: '#f1ede4', m: 'tecido', solid: 1 },
  m_custom: { c: 'mesa', n: 'Personalizada', w: 1.2, d: .8, h: .75, sh: 'soft', st: 4, ask: 1 },
  cadeira: { c: 'ass', n: 'Cadeira', w: .45, d: .47, h: .88, col: '#9a6a41', m: 'madeira', solid: 1 },
  poltrona: { c: 'ass', n: 'Poltrona', w: .78, d: .78, h: .8, col: '#7f8f84', m: 'tecido', solid: 1 },
  sofa: { c: 'ass', n: 'Sofá', w: 1.9, d: .85, h: .8, col: '#8c4a3b', m: 'tecido', solid: 1 },
  banco: { c: 'ass', n: 'Banco', w: 1.5, d: .4, h: .45, col: '#9a6a41', m: 'madeira', solid: 1 },
  banqueta: { c: 'ass', n: 'Banqueta', w: .38, d: .38, h: .75, col: '#7a4630', m: 'couro', solid: 1 },
  assento: { c: 'ass', n: 'Personalizado', w: .6, d: .6, h: .45, col: '#7f8f84', m: 'tecido', solid: 1, ask: 1, sh: 1 },
  parede: { c: 'est', n: 'Parede', w: 3, d: .15, h: 3, col: '#5b6066', m: 'liso', z: 3, solid: 1, tool: 'wall' },
  divisoria: { c: 'est', n: 'Divisória', w: 2, d: .06, h: 1.6, col: '#9a6a41', m: 'madeira', z: 3, solid: 1 },
  porta: { c: 'est', n: 'Porta', w: .9, d: .12, h: 2.1, col: '#9a6a41', m: 'madeira', z: 3.5, open: 1 },
  portad: { c: 'est', n: 'Porta dupla', w: 1.6, d: .12, h: 2.2, col: '#9a6a41', m: 'madeira', z: 3.5, open: 1 },
  janela: { c: 'est', n: 'Janela', w: 1.5, d: .12, h: 1.2, col: '#b5d8e4', m: 'vidro', z: 3.5, open: 1 },
  coluna: { c: 'est', n: 'Coluna', w: .4, d: .4, h: 3, col: '#c9c4ba', m: 'pedra', z: 3, solid: 1, sh: 1, q: 'oval' },
  escada: { c: 'est', n: 'Escada', w: 1.2, d: 2.8, h: 1.8, col: '#b9b2a6', m: 'pedra', solid: 1 },
  corredor: { c: 'est', n: 'Corredor', w: 1.2, d: 5, h: .01, col: '#c9a45c', z: 1, flat: 1 },
  balcao: { c: 'equ', n: 'Balcão', w: 2.4, d: .65, h: 1.05, col: '#7d5535', m: 'madeira', solid: 1, sh: 1 },
  bar: { c: 'equ', n: 'Bar', w: 3.6, d: 1.6, h: 1.1, col: '#5f3f28', m: 'madeira', solid: 1 },
  buffet: { c: 'equ', n: 'Buffet', w: 2.6, d: .9, h: .9, col: '#e9e6df', m: 'marmore', solid: 1 },
  aparador: { c: 'equ', n: 'Aparador', w: 1.5, d: .42, h: .85, col: '#7d5535', m: 'madeira', solid: 1 },
  estacao: { c: 'equ', n: 'Estação de serviço', w: 1, d: .5, h: 1.05, col: '#97928a', m: 'metal', solid: 1 },
  carrinho: { c: 'equ', n: 'Carrinho', w: .8, d: .48, h: .9, col: '#c3a25d', m: 'metal', solid: 1 },
  bebidas: { c: 'equ', n: 'Estação de bebidas', w: 1.2, d: .55, h: 1, col: '#4f5d62', m: 'pedra', solid: 1 },
  planta: { c: 'dec', n: 'Planta', w: .7, d: .7, h: 1.5, col: '#4d8a5c', solid: 1 },
  vaso: { c: 'dec', n: 'Vaso', w: .4, d: .4, h: .7, col: '#b9785a', m: 'pedra', solid: 1 },
  tapete: { c: 'dec', n: 'Tapete', w: 3, d: 2, h: .01, col: '#a98468', m: 'tecido', z: 2, flat: 1, sh: 1 },
  luminaria: { c: 'dec', n: 'Luminária', w: .55, d: .55, h: .4, col: '#d8b25c', m: 'metal', z: 4.5, flat: 1 },
  quadro: { c: 'dec', n: 'Quadro', w: 1, d: .05, h: .7, col: '#c3a25d', m: 'madeira', z: 4, flat: 1 },
  objeto: { c: 'dec', n: 'Escultura', w: .5, d: .5, h: 1.4, col: '#c9c4ba', m: 'marmore', solid: 1 },
  ambiente: { c: 'are', n: 'Ambiente', w: 5, d: 4, h: .01, col: '#0f4c6b', z: 0, flat: 1, sh: 1, lab: 'Novo ambiente' },
  entrada: { c: 'are', n: 'Entrada', w: 2, d: 1, h: .01, col: '#3b7d5b', z: 1.2, flat: 1, lab: 'Entrada', src: 1 },
  saida: { c: 'are', n: 'Saída', w: 2, d: 1, h: .01, col: '#a3473b', z: 1.2, flat: 1, lab: 'Saída', src: 1 },
  cozinha: { c: 'are', n: 'Cozinha', w: 4, d: 3, h: .01, col: '#8a8078', z: 1, flat: 1, sh: 1, lab: 'Cozinha', block: 1 },
  banheiro: { c: 'are', n: 'Banheiros', w: 2.5, d: 2, h: .01, col: '#6d8a9c', z: 1, flat: 1, sh: 1, lab: 'Banheiros', block: 1 },
  recepcao: { c: 'are', n: 'Recepção', w: 3, d: 2, h: .01, col: '#8a6a2c', z: 1, flat: 1, sh: 1, lab: 'Recepção' },
  vip: { c: 'are', n: 'Área VIP', w: 4, d: 3, h: .01, col: '#6a4fa3', z: .5, flat: 1, sh: 1, lab: 'Área VIP' },
  externa: { c: 'are', n: 'Área externa', w: 5, d: 4, h: .01, col: '#1f9d63', z: 0, flat: 1, sh: 1, lab: 'Área externa' },
  texto: { c: 'are', n: 'Texto', w: 2, d: .5, h: .01, col: '#33302b', z: 8, flat: 1, lab: 'Texto' },
  recorte: { c: 'are', n: 'Recorte', w: 3, d: 3, h: .01, col: '#888888', z: 1.1, flat: 1, sh: 1, block: 1 }
};
const ZONES = ['ambiente', 'externa', 'vip'];                       /* definem a área das mesas que estão dentro */
const SHAPES = { rect: 'Retângulo', round: 'Arredondado', oval: 'Oval', tri: 'Triângulo', corner: 'Canto' };
const TSH = { round: 'Redonda', oval: 'Oval', square: 'Quadrada', rect: 'Retangular', soft: 'Arredondada' };
const CHAIRS = { cadeira: 'Cadeira', poltrona: 'Poltrona', banqueta: 'Banqueta' }, SIDES = { t: 'Em cima', r: 'Direita', b: 'Embaixo', l: 'Esquerda' };
const SCOL = ['#b7791f', '#2b6cb0', '#7b4bb3', '#2f855a', '#c05621', '#b83280', '#2c7a7b', '#744210', '#4a5568', '#9b2c2c'];
const isT = o => o && 'ch' in o, kd = o => isT(o) ? { n: 'Mesa', z: 5, solid: 1, col: '#9a6a41', m: 'madeira' } : K[o.k];
const zi = o => kd(o).z ?? 4, colOf = o => o.c || kd(o).col || MATS[o.m]?.[1] || '#999999', matOf = o => o.m || kd(o).m || 'liso';
const items = () => [...D.objs, ...D.tables], byU = u => D.tables.find(t => t.u === u) || D.objs.find(o => o.u === u), nu = () => ++D.nid;
const tnames = t => [t.id, ...(t.parts || []).map(p => p.id)].join(' + '), idUsed = n => D.tables.some(t => t.id === n || (t.parts || []).some(p => p.id === n));
const nextId = () => { let i = 1; while (idUsed('M' + pad(i))) i++; return 'M' + pad(i) };

/* ---------- geometria ---------- */
const rot = (x, y, r) => { const c = Math.cos(r * DEG), s = Math.sin(r * DEG); return [x * c - y * s, x * s + y * c] };
const toW = (o, x, y) => { const p = rot(x, y, o.r || 0); return [o.x + p[0], o.y + p[1]] }, toL = (o, x, y) => rot(x - o.x, y - o.y, -(o.r || 0));
const cur = o => isT(o) ? ['round', 'oval'].includes(o.sh) : o.q === 'oval' || !o.q && ['planta', 'vaso', 'banqueta', 'luminaria', 'objeto'].includes(o.k);
function lpoly(o) {                                                      /* contorno convexo local */
  const a = o.w / 2, b = o.d / 2;
  if (cur(o)) return Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8) * a, Math.sin(i * Math.PI / 8) * b]);
  if (o.q === 'tri') return [[0, -b], [a, b], [-a, b]];
  if (o.q === 'corner') return [[-a, -b], [a, b], [-a, b]];
  return [[-a, -b], [a, -b], [a, b], [-a, b]];
}
const poly = o => lpoly(o).map(p => toW(o, p[0], p[1]));
const bbox = ps => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; ps.forEach(p => { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]) }); return { x0: a, y0: b, x1: c, y1: d } };
const members = t => [t, ...(t.parts || [])];
const aabb = o => bbox(isT(o) ? members(o).flatMap(poly) : poly(o));
const inside = (p, P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], z = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(z) < 1e-9) continue; if (!s) s = Math.sign(z); else if (Math.sign(z) !== s) return false } return true };
const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) };
const ptD = (p, P) => { if (inside(p, P)) return 0; let m = 1e9; for (let i = 0; i < P.length; i++) m = Math.min(m, segD(p, P[i], P[(i + 1) % P.length])); return m };
function pen(A, B) {                                                     /* quanto dois contornos se invadem (0 = não) */
  let m = 1e9;
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    A.forEach(p => { const v = p[0] * nx + p[1] * ny; a0 = Math.min(a0, v); a1 = Math.max(a1, v) }); B.forEach(p => { const v = p[0] * nx + p[1] * ny; b0 = Math.min(b0, v); b1 = Math.max(b1, v) });
    const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return 0; m = Math.min(m, o)
  }
  return m;
}
const polyD = (A, B) => { if (pen(A, B)) return 0; let m = 1e9; A.forEach(p => m = Math.min(m, ptD(p, B))); B.forEach(p => m = Math.min(m, ptD(p, A))); return m };

/* ---------- cadeiras ---------- */
const CHO = .15;                                                         /* distância do centro da cadeira à borda */
const chSize = t => { const k = K[t.cs] || K.cadeira; return [k.w, k.d] };
function genCh(t, n) {
  const w = t.w, d = t.d, o = CHO + (chSize(t)[1] - .47) / 2, P = [], put = (x, y, r, s) => P.push({ x: rd(x), y: rd(y), r: rd(r, 10), s });
  if (cur(t)) { for (let i = 0; i < n; i++) { const a = Math.PI * 2 * i / n - Math.PI / 2, c = Math.cos(a), s = Math.sin(a); put((w / 2 + o) * c, (d / 2 + o) * s, a / DEG + 90, Math.abs(c) > Math.abs(s) + .01 ? (c > 0 ? 'r' : 'l') : (s > 0 ? 'b' : 't')) } return P }
  const hz = w >= d, L = Math.max(w, d), Z = Math.min(w, d), sp = chSize(t)[0] + .1, fit = Math.max(1, Math.floor(L / sp)), end = Math.max(1, Math.floor(Z / sp));
  let a = Math.min(n, 2 * fit), e = Math.min(n - a, 2 * end); a = n - e;
  const row = (k, s) => { for (let i = 0; i < k; i++) { const v = (i + .5) / k; if (s === 't') put(-w / 2 + v * w, -d / 2 - o, 0, s); if (s === 'b') put(-w / 2 + v * w, d / 2 + o, 180, s); if (s === 'l') put(-w / 2 - o, -d / 2 + v * d, 270, s); if (s === 'r') put(w / 2 + o, -d / 2 + v * d, 90, s) } };
  row(Math.ceil(a / 2), hz ? 't' : 'l'); row(Math.floor(a / 2), hz ? 'b' : 'r'); row(Math.ceil(e / 2), hz ? 'l' : 't'); row(Math.floor(e / 2), hz ? 'r' : 'b');
  return P;
}
/* cadeiras que cabem de fato: some a que ficaria dentro de outra mesa do conjunto */
const chVis = (t, all) => t.ch.filter(c => { if (all.length < 2) return true; const p = toW(t, c.x, c.y); return !all.some(o => o !== t && ptD(p, poly(o)) < .12) });
const chPoly = (t, c) => { const [w, d] = chSize(t), o = { r: c.r }; return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(p => { const q = toW({ x: c.x, y: c.y, r: c.r }, p[0], p[1]); return toW(t, q[0], q[1]) }) };
function calcCap(t) {
  const all = members(t), own = m => Math.max(0, Math.min(m.cap ?? m.ch.length, chVis(m, all).length + ((m.cap ?? m.ch.length) > m.ch.length ? m.cap - m.ch.length : 0)));
  t.seats0 = t.cap ?? t.ch.length; t.seats = Math.max(1, all.reduce((s, m) => s + own(m), 0));
}
function mkT(id, x, y, o = {}) {
  const t = { u: nu(), id, x, y, w: .9, d: .9, h: .75, r: 0, sh: 'round', c: '', m: 'madeira', cs: 'cadeira', cc: '', ch: [], sofa: '', seats: 4, area: 'Interno', sector: 'A', waiter: null, occ: null, clean: false, ...o };
  const n = t.st ?? 4; delete t.st; t.ch = genCh(t, n); calcCap(t); return t;
}
const mkO = (k, x, y, o = {}) => ({ u: nu(), k, x, y, w: K[k].w, d: K[k].d, h: K[k].h, r: 0, c: '', m: K[k].m || '', n: K[k].lab || '', ...(K[k].q ? { q: K[k].q } : {}), ...o });
const std = s => s <= 2 ? { w: .7, d: .7, sh: 'round' } : s <= 4 ? { w: .9, d: .9, sh: 'round' } : s <= 6 ? { w: 1.6, d: .9, sh: 'rect' } : { w: Math.max(2, Math.ceil((s - 2) / 2) * .6), d: 1, sh: 'rect' };


const actR = id => D.res.filter(r => r.table === id && ACT.includes(r.status));
const durR = r => (r.dur || D.est) * M, clash = (a, b) => a.ts < b.ts + durR(b) && b.ts < a.ts + durR(a);
/* ---------- áreas e praças ---------- */
const sec = id => D.sectors.find(s => s.id === id), secOf = t => sec(t.sector) || { id: t.sector, n: 'Sem praça', c: '#8a8f94', w: null };
function secFix() {
  if (!Array.isArray(D.sectors)) D.sectors = [];
  [...new Set(D.tables.map(t => t.sector))].forEach(id => { if (id && !sec(id)) D.sectors.push({ id, n: 'Praça ' + id, c: SCOL.find(c => !D.sectors.some(s => s.c === c)) || SCOL[D.sectors.length % SCOL.length], w: null }) });
  D.sectors.forEach(s => { if (s.w && !D.waiters.some(w => w.id === s.w)) s.w = null });
}
const OPF = ['occ', 'clean', 'cleanSince', 'waiter', 'blk'];
const layT = t => { const o = { ...t }; OPF.forEach(k => delete o[k]); if (o.parts) o.parts = o.parts.map(layT); return o };
const layNow = bg => JSON.parse(JSON.stringify({ v: 2, room: D.room, objs: D.objs, tables: D.tables.map(layT), sectors: D.sectors.map(({ w, ...s }) => s), ...(bg === false ? {} : { fbg: D.fbg }) }));
/* refaz o mapa só com campos conhecidos, porque o arquivo pode vir de fora */
function layClean(o) {
  if (!o || typeof o !== 'object') return null; if (o.v !== 2) { o = fromV1(o); if (!o) return null }
  if (!Array.isArray(o.tables) || !Array.isArray(o.objs) || o.tables.length > 400 || o.objs.length > 2000 || !o.room) return null;
  const N = (v, a, b, d) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, b) : d, X = (v, n) => String(v ?? '').replace(/[<>"'&]/g, '').trim().slice(0, n), C = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '', has = (m, k, d) => Object.hasOwn(m, k) ? k : d;
  let u = 0, ok = true; const gm = {}, ids = new Set(), R = o.room, room = { n: X(R.n, 40), w: N(R.w, 2, 100, 15), l: N(R.l, 2, 100, 20), h: N(R.h, 2, 12, 3.5), fm: has(FLOORS, R.fm, 'madeira'), fc: C(R.fc), wc: C(R.wc), per: R.per !== false };
  const base = i => ({ u: ++u, x: N(i.x, -20, 120, 1), y: N(i.y, -20, 120, 1), w: N(i.w, .02, 100, 1), d: N(i.d, .02, 100, 1), h: N(i.h, .005, 12, .8), r: N(i.r, -360, 360, 0), c: C(i.c), m: has(MATS, i.m, ''), ...(i.lock ? { lock: true } : {}), ...(i.g ? { g: gm[i.g] ??= ++u } : {}) });
  const objs = o.objs.filter(i => i && Object.hasOwn(K, i.k) && !i.k.startsWith('m_')).map(i => ({ ...base(i), k: i.k, n: X(i.n, 40), ...(Object.hasOwn(SHAPES, i.q) ? { q: i.q } : {}) }));
  const tab = (t, sub) => {
    const id = X(t && t.id, 8); if (!id || ids.has(id)) { ok = false; return null } ids.add(id);
    const r = { ...base(t), id, n: X(t.n, 40), sh: has(TSH, t.sh, 'round'), cs: has(CHAIRS, t.cs, 'cadeira'), cc: C(t.cc), sofa: [...'trbl'].filter(k => String(t.sofa || '').includes(k)).join(''), area: X(t.area, 40) || 'Interno', sector: X(t.sector, 10) || 'A', ch: (Array.isArray(t.ch) ? t.ch : []).slice(0, 40).map(c => ({ x: N(c.x, -15, 15, 0), y: N(c.y, -15, 15, 0), r: N(c.r, -360, 360, 0), s: has(SIDES, c.s, 't') })) };
    if (t.chm) r.chm = true; if (t.cap !== undefined) r.cap = Math.round(N(t.cap, 1, 60, 4));['vip', 'acc', 'esp'].forEach(k => { if (t[k]) r[k] = true });
    if (sub && t.dx !== undefined) { r.dx = N(t.dx, -100, 100, 0); r.dy = N(t.dy, -100, 100, 0); r.r0 = N(t.r0, -360, 360, 0) } if (!sub) { Object.assign(r, { waiter: null, occ: null, clean: false }); if (Array.isArray(t.parts) && t.parts.length) r.parts = t.parts.map(p => tab(p, true)); if (ok) calcCap(r) } return r
  };
  const tables = o.tables.map(t => tab(t)); if (!ok) return null;
  const sectors = (Array.isArray(o.sectors) ? o.sectors : []).slice(0, 60).map(s => ({ id: X(s.id, 10), n: X(s.n, 30) || 'Praça', c: C(s.c) || SCOL[0], w: null })).filter(s => s.id);
  const b = o.fbg; return { room, objs, tables, sectors, u, fbg: b && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.src) ? { src: b.src, op: N(b.op, .1, 1, .6) } : null };
}
/* versão 1: posições em % da tela, sem medidas. Vira 20 × 15 m (15 × 15,75 m no celular) e pode ser ajustado em Salão */
function fromV1(o, fiel) {                                                /* fiel: mesmas proporções da tela de antes */
  if (!Array.isArray(o.tables) || !Array.isArray(o.floor)) return null;
  const mob = matchMedia('(max-width:600px)').matches, W = fiel ? 13 : mob ? 15 : 20, L1 = fiel ? (mob ? 13.65 : 9.75) : mob ? 15.75 : 15, sw1 = s => s <= 2 ? 9 : s <= 4 ? 10 : 12, ks = .56, WD = ['rect', 'oval', 'soft'];
  const M1 = { area: 'ambiente', wall: 'parede', door: 'porta', win: 'janela', bar3: 'balcao', room: 'cozinha', stair: 'escada', sofa: 'sofa', plant: 'planta', text: 'texto', cut: 'recorte' };
  let u = 0; const objs = [];
  o.floor.forEach(i => {
    if (!i || !Object.hasOwn(M1, i.k)) return; const k = M1[i.k]; let w = i.w / 100 * W, d = i.h / 100 * L1, r = 0; const x = i.x / 100 * W + w / 2, y = i.y / 100 * L1 + d / 2;
    if (['parede', 'porta', 'janela', 'sofa'].includes(k) && d > w) { [w, d] = [d, w]; r = 90 } if (k === 'escada' && w > d) { [w, d] = [d, w]; r = 90 }
    if (k === 'parede') d = Math.min(d, .2); const q = { round: 'round', oval: 'oval', tri: 'tri', corner: 'corner' }[i.s], b = { u: ++u, x, y, w, d, h: k === 'parede' ? 3 : K[k].h, r, c: i.c || '', m: K[k].m || '', n: i.n || '' }; if (q && K[k].sh) { b.q = q; if (i.d) { b.r = i.d * 90; if (i.d % 2) [b.w, b.d] = [b.d, b.w] } }
    if (k === 'cozinha' && /banh|wc|toal/i.test(b.n)) b.k = 'banheiro'; else b.k = k; if (k === 'porta' && /entrada|sa[ií]da/i.test(b.n)) { b.k = /sa[ií]da/i.test(b.n) ? 'saida' : 'entrada'; b.d = Math.max(b.d, .6); b.r = 0; b.w = i.w / 100 * W; b.d = Math.max(.6, i.h / 100 * L1) } if (k === 'porta' && b.k === 'porta') { b.w = clamp(w, .7, 2); b.d = .15; if (b.n === 'Porta') b.n = '' } objs.push(b)
  });
  const tab = (t, sub, main) => {
    const s = +(sub || !t.parts ? t.seats : t.seats0) || 4, sh = TSH[t.sh] ? t.sh : s >= 6 ? 'rect' : s <= 4 && s != 3 ? 'round' : 'square', ow = t.w || sw1(+(t.seats0 || t.seats)), or = t.r || (WD.includes(sh) ? 1.6 : 1), S1 = std(s); let w, d;
    if (t.w || t.sh) { w = ow / 100 * W * ks; d = w / or } else { w = S1.w; d = S1.d } if (fiel) { w = Math.max(.5, ow / 100 * W - 2 * GR); d = Math.max(.5, ow / or / 100 * W - 2 * GR) } const r = { u: ++u, id: t.id, sh, w: rd(w), d: rd(d), h: .75, r: 0, c: '', m: 'madeira', cs: 'cadeira', cc: '', sofa: t.sofa || '', area: t.area, sector: t.sector, seats: s, x: rd(t.x / 100 * W + ow / 200 * W), y: rd(t.y / 100 * L1 + ow / or / 200 * W) };
    if (sub) { r.x = main.x; r.y = main.y } r.ch = genCh(r, s); return r
  };
  const tables = o.tables.map(t => { const r = tab(t); if (t.parts) { r.parts = []; t.parts.forEach(p => { const q = tab(p, true, r), b = bbox(members(r).flatMap(poly)), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; q.x = p.side === 'r' ? b.x1 + q.w / 2 : p.side === 'l' ? b.x0 - q.w / 2 : cx; q.y = p.side === 'b' ? b.y1 + q.d / 2 : p.side === 't' ? b.y0 - q.d / 2 : cy; q.dx = rd((p.x + (p.w || 10) / 2 - t.x - (t.w || 10) / 2) / 100 * W); q.dy = rd((p.y - t.y) / 100 * L1); q.r0 = 0; r.parts.push(q) }) } return r });
  return { v: 2, room: { n: 'Salão', w: W, l: L1, h: 3.5, fm: 'madeira', fc: '', wc: '', per: true }, objs, tables, sectors: [], fbg: o.fbg };
}

/* salão que abre no primeiro uso: 15 × 20 m, com as mesmas 29 mesas de antes */
function layFirst() {
  const O = [], T1 = [], o = (k, x, y, z) => O.push(mkO(k, x, y, z)), t = (x, y, s, z) => T1.push(mkT('M' + pad(T1.length + 1), x, y, { ...std(s), ...(s <= 4 ? { sh: 'square', w: s <= 2 ? .7 : .85, d: s <= 2 ? .7 : .85 } : {}), st: s, ...z }));
  o('ambiente', 7.5, 8.8, { w: 15, d: 12, n: 'Interno' }); o('externa', 7.5, 17.4, { w: 15, d: 5.2, n: 'Varanda' });
  o('cozinha', 2.2, 1.4, { w: 4.4, d: 2.8 }); o('banheiro', 13.6, 1.4, { w: 2.8, d: 2.8 });
  o('parede', 4.4, 1.4, { w: 2.8, r: 90 }); o('parede', 2.2, 2.8, { w: 4.4 }); o('porta', 3.5, 2.8, { d: .15 }); o('parede', 12.2, 1.4, { w: 2.8, r: 90 }); o('parede', 13.6, 2.8, { w: 2.8 }); o('porta', 12.2, 1.7, { d: .15, r: 90 });
  o('parede', 7.5, 14.8, { w: 15 }); o('portad', 7.5, 14.8, { d: .15 }); o('janela', 3.2, 14.8, { w: 2.2, d: .15 }); o('janela', 11.8, 14.8, { w: 2.2, d: .15 });
  o('bar', 8.3, 1, { w: 4.4 }); for (let i = 0; i < 5; i++) o('banqueta', 6.7 + i * .8, 2.15, { r: 180 });
  o('entrada', 7.5, 19.5, { w: 2.2 }); o('portad', 7.5, 20.075, { d: .15 }); o('estacao', .35, 6.9, { r: 270 }); o('aparador', 14.7, 9.4, { r: 90 });
  [[.5, 14.2], [14.5, 14.2], [.6, 19.3], [14.4, 19.3], [5, .5]].forEach(p => o('planta', p[0], p[1])); o('tapete', 7.5, 10.8, { w: 4.6, d: 2.6, c: '#a98468' });[[3.1, 5.3], [9, 5.3], [12, 5.3], [3.1, 9.7], [9.3, 9.7], [12.2, 9.7]].forEach(p => o('luminaria', p[0], p[1]));
  const z = (s, a) => ({ sector: s, area: a || 'Interno' });
  [1.5, 4.5, 7.5, 10.5, 13.4].forEach((x, i) => t(x, 4.25, [2, 2, 4, 4, 4][i], z(i < 3 ? 'A' : 'B')));
  [1.7, 4.6, 7.5, 10.5, 13.3].forEach((x, i) => t(x, 6.4, [4, 2, 6, 4, 4][i], { ...z(i < 3 ? 'A' : 'B') }));
  [1.7, 4.5, 7.5, 10.5, 13.1].forEach((x, i) => t(x, 8.55, [2, 4, 4, 4, 2][i], z(i < 2 ? 'C' : 'B')));
  [1.7, 4.4, 7.5, 11, 13.3].forEach((x, i) => t(x, 10.8, [4, 4, 8, 4, 2][i], { ...z(i < 2 ? 'C' : 'D'), ...(i === 2 ? { sh: 'rect', w: 2.4, d: 1.1, vip: true } : {}) }));
  [1.7, 4.6, 7.5, 10.4, 13.2].forEach((x, i) => t(x, 13.05, [4, 4, 4, 6, 2][i], { ...z(i < 3 ? 'C' : 'D') }));
  [2.2, 4.9, 10.1, 12.8].forEach((x, i) => t(x, 17.2, [4, 4, 2, 2][i], { ...z('E', 'Varanda'), sh: 'square', w: .8, d: .8 }));
  T1[4].acc = true; return { v: 2, room: { n: 'Tiradentes', w: 15, l: 20, h: 3.5, fm: 'madeira', fc: '', wc: '', per: true }, objs: O, tables: T1, sectors: [], fbg: null };
}
const CFG0 = { gap: .4, pass: .9, step: .1, grid: true, snap: true, maxT: 8, maxG: 28 };
/* chamado uma vez ao abrir o app, depois de ler o que estava salvo */
function mapInit(raw) {
  D.cfg = { ...CFG0, ...D.cfg };
  if (D.v !== 2) {
    const old = D.tables, l = layClean(raw && Array.isArray(D.floor) ? { tables: D.tables, floor: D.floor, fbg: D.fbg } : raw && Array.isArray(D.tables) ? { tables: D.tables, floor: [] } : layFirst());
    if (raw) { try { localStorage.setItem('tbsalao_v1', raw) } catch (e) { } if (!l) setTimeout(() => toast('Não consegui converter o mapa antigo. Uma cópia dele ficou guardada neste aparelho'), 800) }
    layPut(l || layClean(layFirst())); D.tables.forEach(t => { const o = raw && old.find(x => x.id === t.id); if (o) OPF.forEach(k => { if (o[k] !== undefined) t[k] = o[k] }) }); delete D.floor; D.v = 2;
    D.proj = 'p' + now(); let ps = [{ id: D.proj, nome: raw ? 'Meu salão' : 'Salão principal', em: now(), vs: [] }]; D.room.n = ps[0].nome;
    try { JSON.parse(localStorage.getItem('tbmaps') || '[]').forEach((m, i) => { const c = layClean(m.mapa); if (c) ps.push({ id: 'p' + (now() + i + 1), nome: m.nome, em: m.em || now(), mapa: layPack({ ...c, room: { ...c.room, n: m.nome } }), vs: [] }) }) } catch (e) { }
    if (!localStorage.getItem('tbproj')) projSet(ps); D.ont = true;
  }
  secFix(); D.sectors.forEach(s => { if (s.w) return; const n = {}; D.tables.forEach(t => { if (t.sector === s.id && t.waiter) n[t.waiter] = (n[t.waiter] || 0) + 1 }); s.w = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null }); D.tables.forEach(calcCap);
}
const layPack = l => ({ v: 2, room: l.room, objs: l.objs, tables: l.tables.map(layT), sectors: l.sectors, fbg: l.fbg });
function layPut(l) { D.room = l.room; D.objs = l.objs; D.tables = l.tables; D.sectors = l.sectors; D.fbg = l.fbg || null; D.nid = Math.max(D.nid || 0, l.u || 0, ...items().map(o => o.u)) }

/* ---------- projetos e versões ---------- */
const projGet = () => { try { const l = JSON.parse(localStorage.getItem('tbproj')); return Array.isArray(l) ? l : [] } catch (e) { return [] } }, projSet = l => { try { localStorage.setItem('tbproj', JSON.stringify(l)); return true } catch (e) { return false } };
