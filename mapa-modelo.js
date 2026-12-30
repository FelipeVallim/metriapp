/* ============================================================
   MAPA · MODELO
   Uma única estrutura alimenta o 2D, o 3D, as verificações e a operação:
     D.room   {n,w,l,h,fm,fc,wc,per}  salão em metros (largura, comprimento, altura), piso e paredes
     D.objs   itens que não são mesa: {u,k,x,y,w,d,h,r,c,m,n,s,q,lock,g}
     D.tables mesas: os mesmos campos + id, seats, cap, ch (cadeiras), sector, area, occ, clean...
   x,y = centro em metros; r = graus no sentido horário; u = identificador único; g = grupo.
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
function setCh(t, n) { t.ch = genCh(t, clamp(n, 0, 40)); delete t.chm; delete t.cap; calcCap(t) }
function resizeT(t, w, d) {
  const o = CHO, ow = t.w, od = t.d; if (['round', 'square'].includes(t.sh)) w = d = Math.max(w, d);
  t.w = rd(clamp(w, .3, 12)); t.d = rd(clamp(d, .3, 12));
  if (t.chm) t.ch.forEach(c => { c.x = rd(c.x * (t.w / 2 + o) / (ow / 2 + o)); c.y = rd(c.y * (t.d / 2 + o) / (od / 2 + o)) }); else t.ch = genCh(t, t.ch.length);
  calcCap(t);
}
function mkT(id, x, y, o = {}) {
  const t = { u: nu(), id, x, y, w: .9, d: .9, h: .75, r: 0, sh: 'round', c: '', m: 'madeira', cs: 'cadeira', cc: '', ch: [], sofa: '', seats: 4, area: 'Interno', sector: 'A', waiter: null, occ: null, clean: false, ...o };
  const n = t.st ?? 4; delete t.st; t.ch = genCh(t, n); calcCap(t); return t;
}
const mkO = (k, x, y, o = {}) => ({ u: nu(), k, x, y, w: K[k].w, d: K[k].d, h: K[k].h, r: 0, c: '', m: K[k].m || '', n: K[k].lab || '', ...(K[k].q ? { q: K[k].q } : {}), ...o });
const std = s => s <= 2 ? { w: .7, d: .7, sh: 'round' } : s <= 4 ? { w: .9, d: .9, sh: 'round' } : s <= 6 ? { w: 1.6, d: .9, sh: 'rect' } : { w: Math.max(2, Math.ceil((s - 2) / 2) * .6), d: 1, sh: 'rect' };

/* mover, girar: mesas juntas acompanham a principal */
const mvO = (o, dx, dy) => (isT(o) ? members(o) : [o]).forEach(m => { m.x = rd(m.x + dx); m.y = rd(m.y + dy) });
const rtO = (o, cx, cy, a) => (isT(o) ? members(o) : [o]).forEach(m => { const p = rot(m.x - cx, m.y - cy, a); m.x = rd(cx + p[0]); m.y = rd(cy + p[1]); m.r = rd(((m.r || 0) + a) % 360 + (((m.r || 0) + a) % 360 < 0 ? 360 : 0), 10) });

/* ---------- juntar e separar mesas ---------- */
const actR = id => D.res.filter(r => r.table === id && ACT.includes(r.status));
const clash = (a, b) => a.ts < b.ts + durR(b) && b.ts < a.ts + durR(a);
function joinT(a, b) {
  if (b.occ) { toast('Libere a ' + b.id + ' antes de juntar'); return false }
  const A1 = actR(a.id), B = actR(b.id);
  if (B.some(r => A1.some(q => clash(r, q)) || a.occ && r.ts < a.occ.since + a.occ.est * M)) { toast('As duas mesas têm reserva no mesmo horário. Mude uma delas antes de juntar'); return false }
  const l = toL(a, b.x, b.y), bx = bbox(members(a).flatMap(poly).map(p => toL(a, p[0], p[1]))), bm = members(b);
  const dr = a.r - b.r, off = { dx: rd(b.x - a.x), dy: rd(b.y - a.y), r0: b.r };
  rtO(b, b.x, b.y, dr);
  const bb = bbox(bm.flatMap(poly).map(p => toL(a, p[0], p[1]))), hx = (bx.x1 - bx.x0) / 2, hy = (bx.y1 - bx.y0) / 2, cx = (bx.x0 + bx.x1) / 2, cy = (bx.y0 + bx.y1) / 2, side = Math.abs(l[0] - cx) / hx >= Math.abs(l[1] - cy) / hy;
  const bw = bb.x1 - bb.x0, bd = bb.y1 - bb.y0, bcx = (bb.x0 + bb.x1) / 2, bcy = (bb.y0 + bb.y1) / 2;
  const tx = side ? (l[0] >= cx ? bx.x1 + bw / 2 : bx.x0 - bw / 2) : cx, ty = side ? cy : (l[1] >= cy ? bx.y1 + bd / 2 : bx.y0 - bd / 2), v = rot(tx - bcx, ty - bcy, a.r);
  mvO(b, v[0], v[1]);
  const flat = (b.parts || []).map(p => ({ ...p })), n = { ...b, ...off }; ['parts', 'occ', 'clean', 'cleanSince', 'waiter', 'blk'].forEach(k => delete n[k]);
  a.parts = [...(a.parts || []), n, ...flat]; calcCap(a);
  B.forEach(r => { r.table = a.id; r.tj = b.id }); D.tables = D.tables.filter(x => x !== b); return true;
}
function splitT(a) {
  if (a.occ) { toast('Libere a mesa antes de separar'); return [] }
  const ps = a.parts || [], out = []; delete a.parts; calcCap(a);
  ps.forEach(p => {
    const n = { ...p, occ: null, clean: false, waiter: a.waiter }; if (p.dx !== undefined) { n.x = rd(a.x + p.dx); n.y = rd(a.y + p.dy); n.r = p.r0 || 0 } delete n.dx; delete n.dy; delete n.r0; calcCap(n); D.tables.push(n); out.push(n);
    D.res.forEach(r => { if (r.table === a.id && r.tj === n.id) { if (ACT.includes(r.status)) r.table = n.id; delete r.tj } })
  });
  D.tables.sort((x, y) => x.id.localeCompare(y.id)); return out;
}

/* ---------- áreas e praças ---------- */
const zoneAt = (x, y) => D.objs.filter(o => ZONES.includes(o.k) && inside([x, y], poly(o))).sort((a, b) => a.w * a.d - b.w * b.d)[0];
const areaFix = ts => (ts || D.tables).forEach(t => { const z = zoneAt(t.x, t.y); if (z && z.n) t.area = z.n });
const sec = id => D.sectors.find(s => s.id === id), secOf = t => sec(t.sector) || { id: t.sector, n: 'Sem praça', c: '#8a8f94', w: null };
function secFix() {
  if (!Array.isArray(D.sectors)) D.sectors = [];
  [...new Set(D.tables.map(t => t.sector))].forEach(id => { if (id && !sec(id)) D.sectors.push({ id, n: 'Praça ' + id, c: SCOL.find(c => !D.sectors.some(s => s.c === c)) || SCOL[D.sectors.length % SCOL.length], w: null }) });
  D.sectors.forEach(s => { if (s.w && !D.waiters.some(w => w.id === s.w)) s.w = null });
}
const newSec = () => { let i = 0; while (sec(String.fromCharCode(65 + i % 26) + (i > 25 ? Math.floor(i / 26) : ''))) i++; const id = String.fromCharCode(65 + i % 26) + (i > 25 ? Math.floor(i / 26) : ''), s = { id, n: 'Praça ' + id, c: SCOL.find(c => !D.sectors.some(z => z.c === c)) || SCOL[i % SCOL.length], w: null }; D.sectors.push(s); return s };
const setSecW = (s, w) => { s.w = w || null; D.tables.forEach(t => { if (t.sector === s.id) t.waiter = s.w }) };
const wload = w => { const ts = D.tables.filter(t => t.waiter === w.id), oc = ts.filter(t => t.occ); return { ts, oc, seats: ts.reduce((s, t) => s + t.seats, 0), g: oc.reduce((s, t) => s + t.occ.party, 0), over: ts.length > D.cfg.maxT || oc.reduce((s, t) => s + t.occ.party, 0) > D.cfg.maxG } };
/* uma praça por garçom ativo, com mesas vizinhas e lugares equilibrados */
function autoSectors() {
  const a = D.waiters.filter(w => w.active); if (!a.length) { toast('Nenhum garçom ativo'); return false }
  const ar = [...new Set(D.tables.map(t => t.area))], n = Math.min(a.length, D.tables.length), out = [];
  const cutS = (l, k) => {                                               /* divide pelo lado mais comprido, em partes iguais de lugares */
    if (k <= 1 || l.length <= 1) return out.push(l); const b = bbox(l.map(t => [t.x, t.y])), ax = b.x1 - b.x0 > b.y1 - b.y0 ? 'x' : 'y', o = ax === 'x' ? 'y' : 'x', s = [...l].sort((p, q) => Math.round((p[ax] - q[ax]) * 2) || p[o] - q[o]), tot = s.reduce((v, t) => v + t.seats, 0), k1 = Math.floor(k / 2); let c = 0, i = 0;
    while (i < s.length - (k - k1) && (i < k1 || c + s[i].seats / 2 < tot * k1 / k)) c += s[i++].seats; cutS(s.slice(0, i), k1); cutS(s.slice(i), k - k1)
  };
  const tot = D.tables.reduce((s, t) => s + t.seats, 0), g = ar.map(x => D.tables.filter(t => t.area === x)).sort((p, q) => q.length - p.length);
  if (g.length > n) cutS(D.tables, n); else { const ks = g.map(l => Math.max(1, Math.round(l.reduce((s, t) => s + t.seats, 0) / tot * n))); let df = n - ks.reduce((s, k) => s + k, 0); for (let i = 0; df && i < 99; i++) { const j = i % ks.length; if (df > 0) { ks[j]++; df-- } else if (ks[j] > 1) { ks[j]--; df++ } } g.forEach((l, i) => cutS(l, ks[i])) }
  D.sectors = []; out.filter(l => l.length).forEach((l, i) => { const s = newSec(); l.forEach(t => { t.sector = s.id; (t.parts || []).forEach(p => p.sector = s.id) }); setSecW(s, a[i % a.length].id) }); return true;
}
/* mantém as praças e só troca os responsáveis */
function distribute(q) {
  secFix(); const a = D.waiters.filter(w => w.active); if (!a.length) return toast('Nenhum garçom ativo');
  const ld = Object.fromEntries(a.map(w => [w.id, 0])), size = s => D.tables.filter(t => t.sector === s.id).reduce((v, t) => v + t.seats, 0);
  D.sectors.forEach(s => { if (ld[s.w] !== undefined) ld[s.w] += size(s) });
  [...D.sectors].sort((x, y) => size(y) - size(x)).forEach(s => { if (ld[s.w] !== undefined) return; const w = a.slice().sort((x, y) => ld[x.id] - ld[y.id])[0]; ld[w.id] += size(s); setSecW(s, w.id) });
  D.tables.forEach(t => { if (ld[t.waiter] === undefined) t.waiter = secOf(t).w }); if (!q) toast('Praças distribuídas');
}

/* ---------- verificações ---------- */
const obst = () => D.objs.filter(o => K[o.k].solid);
function checks() {
  const C = D.cfg, R = D.room, out = [], name = o => isT(o) ? 'Mesa ' + o.id : (o.n || K[o.k].n), add = (t, m, us, sv = 1) => out.push({ t, m, us, sv });
  const T = D.tables.map(t => { const all = members(t); return { o: t, tp: all.map(poly), cp: all.flatMap(m => chVis(m, all).map(c => chPoly(m, c))) } }), O = obst().map(o => ({ o, tp: [poly(o)], cp: [] })), A1 = [...T, ...O].map(e => ({ ...e, b: bbox([...e.tp, ...e.cp].flat()) }));
  for (let i = 0; i < A1.length; i++) for (let j = i + 1; j < A1.length; j++) {
    const a = A1[i], b = A1[j], g = C.gap; if (a.b.x0 - g > b.b.x1 || b.b.x0 - g > a.b.x1 || a.b.y0 - g > b.b.y1 || b.b.y0 - g > a.b.y1) continue;
    if (['parede', 'divisoria'].includes(a.o.k) && ['parede', 'divisoria'].includes(b.o.k) || a.o.g && a.o.g === b.o.g) continue;
    const seat = o => !isT(o) && K[o.k].c === 'ass', P = a.tp.concat(a.cp), Q = b.tp.concat(b.cp);
    if (P.some(p => Q.some(q => pen(p, q) > .04)) && !(seat(a.o) && !isT(b.o) || seat(b.o) && !isT(a.o))) { add('Itens sobrepostos', `${name(a.o)} e ${name(b.o)}`, [a.o.u, b.o.u], 2); continue }
    if (isT(a.o) && isT(b.o)) { let m = 1e9; P.forEach(p => Q.forEach(q => m = Math.min(m, polyD(p, q)))); if (m < g - .005) add('Mesas muito próximas', `${a.o.id} e ${b.o.id}: ${fm(m)} m entre elas (mínimo ${fm(g)} m)`, [a.o.u, b.o.u]) }
  }
  A1.forEach(e => { const b = bbox(e.tp.flat()); if (b.x0 < -.12 || b.y0 < -.12 || b.x1 > R.w + .12 || b.y1 > R.l + .12) add('Fora do salão', name(e.o), [e.o.u], 2) });
  D.objs.filter(o => o.k === 'porta' || o.k === 'portad').forEach(o => { const f = [{ ...o, d: .8, y: 0, x: 0 }].map(() => [[-o.w / 2 + .05, -.8], [o.w / 2 - .05, -.8], [o.w / 2 - .05, .8], [-o.w / 2 + .05, .8]].map(p => toW(o, p[0], p[1])))[0]; A1.forEach(e => { if (['parede', 'divisoria'].includes(e.o.k)) return; if ([...e.tp, ...e.cp].some(p => pen(p, f) > .08)) add('Porta obstruída', `${name(e.o)} está na frente de ${name(o)}`, [o.u, e.o.u], 2) }) });
  const G = flow(A1); G.shut.forEach(t => add('Corredor bloqueado', `Não há passagem de ${fm(C.pass)} m até a mesa ${t.id}`, [t.u], 2));
  G.idle.forEach(z => add('Área pouco usada', `Cerca de ${Math.round(z.a)} m² livres perto de ${fm(z.x)} × ${fm(z.y)} m`, [], 0));
  return { list: out.sort((a, b) => b.sv - a.sv), idle: G.idle, src: G.src };
}
/* percorre o piso a partir das entradas, com a largura mínima de passagem */
function flow(A1) {
  const R = D.room, s = .2, nx = Math.ceil(R.w / s), ny = Math.ceil(R.l / s), B = new Uint8Array(nx * ny), E = new Float32Array(nx * ny).fill(9), h = D.cfg.pass / 2;
  const paint = (P, own) => { const b = bbox(P), m = 1.6; for (let j = Math.max(0, Math.floor((b.y0 - m) / s)); j < Math.min(ny, (b.y1 + m) / s); j++) for (let i = Math.max(0, Math.floor((b.x0 - m) / s)); i < Math.min(nx, (b.x1 + m) / s); i++) { const d = ptD([(i + .5) * s, (j + .5) * s], P), k = j * nx + i; if (d < E[k]) E[k] = d; if (d < h - s * .3) B[k] = 1 } };
  const doors = D.objs.filter(o => o.k === 'porta' || o.k === 'portad'), walls = D.objs.filter(o => o.k === 'parede' || o.k === 'divisoria');
  A1.forEach(e => { if (walls.includes(e.o)) wallSegs(e.o, doors).forEach(g => { const c = toW(e.o, (g[0] + g[1]) / 2, 0); paint(poly({ ...e.o, x: c[0], y: c[1], w: g[1] - g[0] })) }); else[...e.tp, ...e.cp].forEach(p => paint(p)) });
  D.objs.filter(o => K[o.k].block).forEach(o => paint(poly(o)));
  let src = D.objs.filter(o => K[o.k].src); if (!src.length) src = doors;
  const V = new Uint8Array(nx * ny), q = [];
  src.forEach(o => { let best = null, bd = 1.6; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (B[k]) continue; const d = ptD([(i + .5) * s, (j + .5) * s], poly(o)); if (d < bd) { bd = d; best = k } } if (best !== null && !V[best]) { V[best] = 1; q.push(best) } });
  for (let n = 0; n < q.length; n++) { const k = q[n], i = k % nx, j = (k - i) / nx;[[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].forEach(([a, b]) => { if (a < 0 || b < 0 || a >= nx || b >= ny) return; const z = b * nx + a; if (!V[z] && !B[z]) { V[z] = 1; q.push(z) } }) }
  const shut = !q.length ? [] : D.tables.filter(t => { const e = A1.find(z => z.o === t), P = [...e.tp, ...e.cp], b = e.b, m = h + .35; for (let j = Math.max(0, Math.floor((b.y0 - m) / s)); j < Math.min(ny, (b.y1 + m) / s); j++) for (let i = Math.max(0, Math.floor((b.x0 - m) / s)); i < Math.min(nx, (b.x1 + m) / s); i++) if (V[j * nx + i] && P.some(p => ptD([(i + .5) * s, (j + .5) * s], p) < m)) return false; return true });
  const seen = new Uint8Array(nx * ny), idle = [];                       /* manchas longe de tudo */
  for (let k0 = 0; k0 < nx * ny; k0++) { if (seen[k0] || E[k0] < 1.3) continue; const st = [k0]; seen[k0] = 1; let n = 0, sx = 0, sy = 0; while (st.length) { const k = st.pop(), i = k % nx, j = (k - i) / nx; n++; sx += i; sy += j;[[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].forEach(([a, b]) => { if (a < 0 || b < 0 || a >= nx || b >= ny) return; const z = b * nx + a; if (!seen[z] && E[z] >= 1.3) { seen[z] = 1; st.push(z) } }) } const a = n * s * s; if (a > 5) idle.push({ a, x: sx / n * s, y: sy / n * s }) }
  return { shut, idle, src: src.length };
}
/* paredes do contorno, tratadas como paredes comuns para portas, janelas e 3D */
const perim = () => { const R = D.room, t = .15; return [{ x: R.w / 2, y: -t / 2, w: R.w + 2 * t, r: 0, e: 0 }, { x: R.w + t / 2, y: R.l / 2, w: R.l, r: 90, e: 1 }, { x: R.w / 2, y: R.l + t / 2, w: R.w + 2 * t, r: 0, e: 2 }, { x: -t / 2, y: R.l / 2, w: R.l, r: 90, e: 3 }].map(p => ({ k: 'parede', d: t, h: R.h, c: '', m: 'liso', ...p })) };
const onWall = (w, o) => { const p = toL(w, o.x, o.y), a = Math.abs((((o.r || 0) - (w.r || 0)) % 180 + 180) % 180); return Math.abs(p[1]) < w.d / 2 + .15 && Math.abs(p[0]) < w.w / 2 && (a < 8 || a > 172) ? p[0] : null };
function wallSegs(w, ops) {                                              /* trechos cheios da parede, sem as aberturas */
  const cut = ops.map(o => { const p = onWall(w, o); return p === null ? null : [p - o.w / 2, p + o.w / 2] }).filter(Boolean).sort((a, b) => a[0] - b[0]); let x = -w.w / 2; const o = [];
  cut.forEach(c => { if (c[0] > x + .01) o.push([x, c[0]]); x = Math.max(x, c[1]) }); if (x < w.w / 2 - .01) o.push([x, w.w / 2]); return o;
}
function snapWall(o) {
  let best = null, bd = .55;[...D.objs.filter(w => w.k === 'parede' && w !== o), ...(D.room.per ? perim() : [])].forEach(w => { const p = toL(w, o.x, o.y); if (Math.abs(p[0]) > w.w / 2) return; if (Math.abs(p[1]) < bd) { bd = Math.abs(p[1]); best = [w, p[0]] } });
  if (!best) return false; const w = best[0], p = toW(w, clamp(best[1], -w.w / 2 + o.w / 2, w.w / 2 - o.w / 2), 0); o.x = rd(p[0]); o.y = rd(p[1]); const fl = Math.abs(((o.r - w.r) % 360 + 360) % 360 - 180) < 60; o.r = (w.r + (fl ? 180 : 0)) % 360; if (o.k !== 'quadro') o.d = Math.max(.08, w.d); return true;
}

/* ---------- guardar, limpar e converter ---------- */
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

/* ---------- modelos prontos ---------- */
const TPL = { zero: ['Começar do zero', 'Salão vazio, só com a entrada'], cafe: ['Café da manhã', 'Mesas de 2 e 4 em volta do buffet'], almoco: ['Almoço', 'Mais lugares, mesas de 4'], jantar: ['Jantar', 'Mesas espaçadas, bar e área VIP'], evento: ['Evento', 'Redondas de 8 e palco'], casamento: ['Casamento', 'Mesa dos noivos e pista de dança'], recepcao: ['Recepção', 'Coquetel com bistrôs e lounge'], especial: ['Reunião em U', 'Mesa em U para grupos'] };
function tplMake(k, n, w, l, h) {
  const keep = { nid: D.nid, objs: D.objs, room: D.room }, O = [], T1 = [], room = { n, w, l, h, fm: { evento: 'carpete', casamento: 'marmore', recepcao: 'marmore', especial: 'carpete' }[k] || 'madeira', fc: '', wc: '', per: true };
  const o = (kk, x, y, z) => { const q = mkO(kk, x, y, z); O.push(q); return q }, blk = [], hit = P => blk.some(b => polyD(P, b) < .95), R4 = (x, y, a, b) => [[x - a / 2, y - b / 2], [x + a / 2, y - b / 2], [x + a / 2, y + b / 2], [x - a / 2, y + b / 2]];
  const put = (kk, x, y, z) => { const q = o(kk, x, y, z); blk.push(poly(q)); return q };
  const grid = (f, gx, gy, box = {}) => {                                /* malha centralizada que desvia do que já foi colocado */
    const x0 = box.x0 ?? .5, x1 = box.x1 ?? w - .5, y0 = box.y0 ?? .5, y1 = box.y1 ?? l - 1.7, nx = Math.floor((x1 - x0) / gx), ny = Math.floor((y1 - y0) / gy); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (x0 + x1) / 2 + (i - (nx - 1) / 2) * gx, y = (y0 + y1) / 2 + (j - (ny - 1) / 2) * gy, s = f(i, j, nx, ny); if (!s || hit(R4(x, y, s.w + .8, s.d + .8))) continue; T1.push(mkT('M' + pad(T1.length + 1), rd(x), rd(y), { area: n, sector: String.fromCharCode(65 + Math.floor(j / Math.max(1, ny / 4))), ...s })) }
  };
  o('entrada', w / 2, l - .5, { w: Math.min(2, w / 3) }); const pd = o('portad', w / 2, l + .075, { w: Math.min(1.6, w / 3), d: .15 }), R = (s, z) => ({ ...std(s), st: s, ...z });
  if (k === 'cafe') { put('buffet', w / 2 - .1, 1.1, { w: Math.min(4, w * .4) }); put('bebidas', w - 1.2, .6); put('bebidas', 1.2, .6); grid((i, j) => (i + j) % 3 ? R(2, { sh: 'square' }) : R(4, { sh: 'square', w: .8, d: .8 }), 2.55, 2.05) }
  else if (k === 'almoco') { put('aparador', 1.2, .4); put('estacao', w - 1, .45); grid(() => R(4, { sh: 'square', w: .85, d: .85 }), 2.6, 2.1) }
  else if (k === 'jantar') { const bw = Math.min(3.6, w * .35); put('bar', bw / 2 + .4, 1, { w: bw }); for (let i = 0; i < Math.floor(bw / .75); i++) o('banqueta', .4 + .4 + i * .75, 2.1); put('aparador', w - 1.2, .4); if (w > 9 && l > 10) { o('vip', w - 2.4, 3.2, { w: 4.2, d: 3.6 }); T1.push(mkT('M01', w - 2.4, 3.2, { ...R(8), sh: 'oval', w: 2.4, d: 1.1, vip: true, area: 'Área VIP' })); blk.push(R4(w - 2.4, 3.2, 2.4, 1.9)) } put('planta', .5, l - .6); put('planta', w - .5, l - .6); grid((i, j) => (i + j) % 3 === 0 ? R(2) : (j % 3 === 2 && i % 3 === 1) ? R(6) : R(4), 2.9, 2.6) }
  else if (k === 'evento') { put('ambiente', w / 2, 1.3, { w: w * .5, d: 2.2, n: 'Palco', c: '#7a4630' }); grid(() => ({ sh: 'round', w: 1.6, d: 1.6, st: 8 }), 3.5, 3.5, { y0: 2.8 }); put('mbuffet', 1.6, .6) }
  else if (k === 'casamento') { const f = Math.min(w, l) * .3; T1.push(mkT('NOIVOS', w / 2, 1.3, { sh: 'rect', w: 2.4, d: .8, st: 0, vip: true, area: n, sector: 'A' })); T1[0].ch = [{ x: -.55, y: -.55, r: 0, s: 't' }, { x: .55, y: -.55, r: 0, s: 't' }]; T1[0].chm = true; calcCap(T1[0]); blk.push(R4(w / 2, 1.2, 2.6, 1.6)); put('ambiente', w / 2, 3 + f / 2 + .3, { w: f, d: f, n: 'Pista de dança', c: '#8a6a2c' }); grid(() => ({ sh: 'round', w: 1.6, d: 1.6, st: 8 }), 3.4, 3.4, { y0: .6 }); put('mbuffet', 1.7, l - .7) }
  else if (k === 'recepcao') { put('bar', w / 2, 1.1); o('tapete', 2.4, 3.6, { w: 3.4, d: 2.8 }); put('sofa', 2.4, 2.6); put('poltrona', 1.5, 4.5, { r: 180 }); put('poltrona', 3.3, 4.5, { r: 180 }); put('planta', .6, .6); put('planta', w - .6, .6); grid((i, j) => (i + j) % 2 ? null : { sh: 'round', w: .6, d: .6, h: 1.1, st: 3, cs: 'banqueta' }, 1.9, 1.9, { y0: 2.5 }) }
  else if (k === 'especial') { const a = Math.max(2.4, w - 6), b = Math.max(2.4, Math.min(8, l - 6)), y = 2; const mk = (id, x, yy, ww, r, sd) => { const t = mkT(id, x, yy, { sh: 'rect', w: ww, d: .8, r, st: 0, area: n, sector: 'A' }), c = Math.floor(ww / .65); t.ch = Array.from({ length: c }, (_, i) => ({ x: rd((i + .5) / c * ww - ww / 2), y: sd * (.4 + CHO), r: sd < 0 ? 0 : 180, s: sd < 0 ? 't' : 'b' })); t.chm = true; t.g = 1; calcCap(t); T1.push(t) }; mk('U1', w / 2, y, a, 0, -1); mk('U2', w / 2 - a / 2 + .4, y + .4 + b / 2, b, 90, 1); mk('U3', w / 2 + a / 2 - .4, y + .4 + b / 2, b, 90, -1); put('mbuffet', 1.6, l - .7) }
  const r = { v: 2, room, objs: O, tables: T1, sectors: [], fbg: null }; D.nid = keep.nid + 4000; return r;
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
    const old = D.tables, l = layClean(raw && Array.isArray(D.floor) ? { tables: D.tables, floor: D.floor, fbg: D.fbg } : raw && Array.isArray(D.tables) ? { tables: D.tables, floor: [] } : { ...layOntem(), v: 2 });
    if (raw) { try { localStorage.setItem('tbsalao_v1', raw) } catch (e) { } if (!l) setTimeout(() => toast('Não consegui converter o mapa antigo. Uma cópia dele ficou guardada neste aparelho'), 800) }
    layPut(l || layClean(layFirst())); D.tables.forEach(t => { const o = raw && old.find(x => x.id === t.id); if (o) OPF.forEach(k => { if (o[k] !== undefined) t[k] = o[k] }) }); delete D.floor; D.v = 2;
    D.proj = 'p' + now(); let ps = [{ id: D.proj, nome: raw ? 'Meu salão' : 'Mapa de 23/12', em: now(), vs: [] }]; D.room.n = ps[0].nome;
    try { JSON.parse(localStorage.getItem('tbmaps') || '[]').forEach((m, i) => { const c = layClean(m.mapa); if (c) ps.push({ id: 'p' + (now() + i + 1), nome: m.nome, em: m.em || now(), mapa: layPack({ ...c, room: { ...c.room, n: m.nome } }), vs: [] }) }) } catch (e) { }
    if (!localStorage.getItem('tbproj')) projSet(ps); D.ont = true;
  }
  secFix(); D.sectors.forEach(s => { if (s.w) return; const n = {}; D.tables.forEach(t => { if (t.sector === s.id && t.waiter) n[t.waiter] = (n[t.waiter] || 0) + 1 }); s.w = Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null }); D.tables.forEach(calcCap);
}
/* ---------- mapa de 23/12 ----------
   Usa a cópia do mapa que estava neste aparelho antes da versão nova. Sem ela, usa o mapa de fábrica daquele dia. */
function layOntem(img) {                                                 /* img: traz também a planta que estava de fundo */
  let o = null; try { const b = JSON.parse(localStorage.getItem('tbsalao_v1')); if (b && Array.isArray(b.tables) && b.tables.length && Array.isArray(b.floor)) o = { tables: b.tables, floor: b.floor, fbg: !img && b.fbg && D.fbg && b.fbg.src === D.fbg.src ? null : b.fbg } } catch (e) { }
  if (o) { const l = layClean(fromV1(o, true)); if (l) return l }
  const w = s => s <= 2 ? 9 : s <= 4 ? 10 : 12, y = r => 6.5 + r * 18.5, t = (i, x, r, s, area, sector) => ({ id: 'M' + pad(i), x: x + (12 - w(s)) / 2, y: y(r), seats: s, area, sector });
  return layClean(fromV1({ floor: [{ k: 'area', x: 0, y: 0, w: 70, h: 100, n: 'Interno', c: '#0f4c6b' }, { k: 'area', x: 72, y: 0, w: 28, h: 100, n: 'Varanda', c: '#1f9d63' }, { k: 'door', x: 28, y: 95, w: 14, h: 5, n: 'Entrada' }], tables: [...[2, 2, 4, 4, 4, 4, 2, 6, 4, 4, 2, 4, 6, 4, 4, 2, 4, 4, 8, 2, 4, 6, 4, 4, 2].map((s, i) => t(i + 1, 1.5 + i % 5 * 13.7, Math.floor(i / 5), s, 'Interno', 'AABBC'[Math.floor(i / 5)])), ...[[4, 0, 0], [4, 1, 0], [2, 0, 1], [2, 1, 1]].map((v, i) => t(26 + i, 73 + v[1] * 13.5, v[2], v[0], 'Varanda', 'D'))] }, true))
}
/* abre o mapa de 23/12 como projeto próprio; o que estava em uso continua em Projetos, com a foto */
function usarOntem(img) {
  if (D.tables.some(t => t.occ)) { toast('Libere as mesas ocupadas antes de trocar de mapa'); return false }
  const ps = projGet(), id = 'p' + now(), n = 'Mapa de 23/12', m = layOntem(img); if (!m) return false; m.v = 2; m.room.n = n;
  if (!projSet([...ps, { id, nome: n, em: now(), vs: [] }])) { toast('Falta espaço neste aparelho. Apague um projeto antigo'); return false } if (!layOpen(m, id)) { projSet(ps); return false } save(); return true
}
/* pedido do dono em 30/12: o mapa de 23/12 é o mapa do app. Troca uma única vez por aparelho; o que estava em uso fica em Projetos */
function mapa23() {
  if (ls('tbm23') || D.tables.some(t => t.occ)) return;
  if (D.room.n === 'Mapa de 23/12') { const m = D.fbg ? null : layOntem(true); if (m && m.fbg) { D.fbg = m.fbg; save() } }
  else if (!usarOntem(true)) return;
  ls('tbm23', '1');
}
const layPack = l => ({ v: 2, room: l.room, objs: l.objs, tables: l.tables.map(layT), sectors: l.sectors, fbg: l.fbg });
function layPut(l) { D.room = l.room; D.objs = l.objs; D.tables = l.tables; D.sectors = l.sectors; D.fbg = l.fbg || null; D.nid = Math.max(D.nid || 0, l.u || 0, ...items().map(o => o.u)) }

/* ---------- desfazer e refazer (não mexe em ocupação nem em clientes) ---------- */
const HU = [], HR = [];
const snap = () => ({ l: JSON.stringify(layNow(false)), bg: D.fbg, r: D.res.map(r => [r.id, r.table, r.tj]), w: D.sectors.map(s => [s.id, s.w]) });
function unsnap(s) {
  const l = JSON.parse(s.l), has = new Set(l.tables.flatMap(members).map(t => t.u)); if (D.tables.some(t => t.occ && !l.tables.some(x => x.u === t.u))) { toast('Libere as mesas ocupadas antes de desfazer esta mudança'); return false }
  const op = {}; D.tables.forEach(t => members(t).forEach(m => op[m.u] = m === t ? t : { waiter: t.waiter })); l.tables.forEach(t => { Object.assign(t, { waiter: null, occ: null, clean: false }); const o = op[t.u]; if (o) OPF.forEach(k => { if (o[k] !== undefined) t[k] = o[k] }) });
  Object.assign(D, { room: l.room, objs: l.objs, tables: l.tables, fbg: s.bg, sectors: l.sectors.map(x => ({ ...x, w: (s.w.find(z => z[0] === x.id) || [])[1] || null })) }); s.r.forEach(a => { const r = D.res.find(x => x.id === a[0]); if (r) { r.table = a[1]; a[2] ? r.tj = a[2] : delete r.tj } }); D.res.forEach(r => { if (r.table && !tb(r.table)) r.table = null }); return true;
}
function ed(fn) { const s = snap(), r = fn(); if (r === false) return false; const n = snap(); if (n.l !== s.l || n.bg !== s.bg) { HU.push(s); if (HU.length > 60) HU.shift(); HR.length = 0 } return r }
const undo = () => { const s = HU[HU.length - 1]; if (!s) return; const c = snap(); if (unsnap(s)) { HU.pop(); HR.push(c) } }, redo = () => { const s = HR[HR.length - 1]; if (!s) return; const c = snap(); if (unsnap(s)) { HR.pop(); HU.push(c) } };

/* ---------- projetos e versões ---------- */
const projGet = () => { try { const l = JSON.parse(localStorage.getItem('tbproj')); return Array.isArray(l) ? l : [] } catch (e) { return [] } }, projSet = l => { try { localStorage.setItem('tbproj', JSON.stringify(l)); return true } catch (e) { return false } };
const projCur = l => (l || projGet()).find(p => p.id === D.proj);
function layOpen(o, id) {                                                /* troca o mapa em uso; reservas seguem o nome da mesa */
  const l = layClean(o); if (!l) { toast('Este mapa está incompleto ou não é do app'); return false } if (D.tables.some(t => t.occ)) { toast('Libere as mesas ocupadas antes de trocar de mapa'); return false }
  if (id && id !== D.proj) { const ps = projGet(), c = projCur(ps); if (c) { c.mapa = layNow(); c.em = now(); if (!projSet(ps)) { toast('Sem espaço para guardar o mapa atual. Apague um projeto antigo e tente de novo'); return false } } D.proj = id }
  layPut(l); HU.length = HR.length = 0; let k = 0; const A1 = D.res.filter(r => ACT.includes(r.status)).sort((a, b) => a.ts - b.ts);
  A1.forEach((r, i) => { const w = r.tj || r.table || r.was; delete r.tj; let g = tb(w); if (!g) { g = D.tables.find(t => (t.parts || []).some(p => p.id === w)); if (g) r.tj = w } if (g && A1.slice(0, i).some(q => q.table === g.id && clash(q, r))) g = null; r.table = g ? g.id : null; if (g) delete r.was; else { delete r.tj; if (w) { r.was = w; k++ } } });
  secFix(); S.sel = []; S.area = 'Todas'; if (k) toast(k + ' reserva(s) ficaram sem mesa: escolha outra em Reservas'); return true;
}
function saveVer(nota) { const ps = projGet(), p = projCur(ps); if (!p) return false; p.vs = [{ em: now(), nota: nota || '', mapa: layNow(false) }, ...(p.vs || [])].slice(0, 20); p.em = now(); return projSet(ps) }
